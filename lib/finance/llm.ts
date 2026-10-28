// Model-call layer for the finance team.
//
// One place that knows how to talk to the Claude API for this pipeline:
//   - one shared client, one default model (claude-opus-5-5), effort set per stage
//   - thinking left on (the model decides), progress text never relied upon
//   - structured outputs through output_config.format (our strict schema), validated again here
//   - a manual tool loop for the calculator tools: append-only history, every tool
//     result returned in one user message, thinking blocks passed back unchanged,
//     a moving cache breakpoint on the last tool result
//   - refusal / max_tokens / pause_turn handled explicitly; errors classified for the audit row
//   - server-side refusal fallback on by default (FINANCE_FALLBACKS=off to fail closed); any
//     fallback is recorded in the usage totals so it is never silent
//   - streaming requests (finalMessage()) so long outputs never hit the SDK's non-streaming limit
//
// Nothing here logs content. Errors carry codes, not document text.

import Anthropic from '@anthropic-ai/sdk';
import type { z } from 'zod';
import { outputFormat } from './schema';
import type { InputDocument, UsageTotals } from './types';

export const DEFAULT_MODEL = 'claude-opus-5-5';

export type Effort = 'low' | 'medium' | 'high' | 'xhigh' | 'max';

export interface ModelConfig {
  model: string;
  effort: Effort;
  maxTokens: number;
}

export function stageModel(stage: 'triage' | 'reader' | 'analyst' | 'verifier'): ModelConfig {
  const env = process.env;
  const base = env.FINANCE_MODEL || DEFAULT_MODEL;
  // max_tokens includes thinking tokens on this model family; leave room.
  switch (stage) {
    case 'triage':
      return { model: env.FINANCE_TRIAGE_MODEL || base, effort: (env.FINANCE_TRIAGE_EFFORT as Effort) || 'low', maxTokens: 8000 };
    case 'reader':
      return { model: env.FINANCE_READER_MODEL || base, effort: (env.FINANCE_READER_EFFORT as Effort) || 'medium', maxTokens: 32000 };
    case 'analyst':
      return { model: env.FINANCE_ANALYST_MODEL || base, effort: (env.FINANCE_ANALYST_EFFORT as Effort) || 'high', maxTokens: 32000 };
    case 'verifier':
      return { model: env.FINANCE_VERIFIER_MODEL || base, effort: (env.FINANCE_VERIFIER_EFFORT as Effort) || 'high', maxTokens: 32000 };
  }
}

let cachedClient: Anthropic | null = null;
export function getClient(): Anthropic {
  if (!cachedClient) {
    cachedClient = new Anthropic({
      apiKey: process.env.ANTHROPIC_API_KEY,
      maxRetries: 2,
      timeout: Number(process.env.FINANCE_REQUEST_TIMEOUT_MS || 240_000),
    });
  }
  return cachedClient;
}

export class ModelRefusal extends Error {
  constructor(public readonly category: string | null) {
    super(`model refused (${category ?? 'unspecified'})`);
    this.name = 'ModelRefusal';
  }
}
export class ModelTruncated extends Error {
  constructor() {
    super('model output hit max_tokens');
    this.name = 'ModelTruncated';
  }
}
export class ModelOutputInvalid extends Error {
  constructor(public readonly issues: string) {
    super('model output did not match the schema');
    this.name = 'ModelOutputInvalid';
  }
}

export type RunErrorCode = 'refused' | 'truncated' | 'invalid_output' | 'timeout' | 'rate_limited' | 'error';

/** Map any thrown value to a short, content-free code for the audit row and the LINE message. */
export function classifyRunError(err: unknown): RunErrorCode {
  if (err instanceof ModelRefusal) return 'refused';
  if (err instanceof ModelTruncated) return 'truncated';
  if (err instanceof ModelOutputInvalid) return 'invalid_output';
  if (err instanceof Anthropic.APIUserAbortError || err instanceof Anthropic.APIConnectionTimeoutError) return 'timeout';
  if (err instanceof Anthropic.RateLimitError) return 'rate_limited';
  if (err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError')) return 'timeout';
  return 'error';
}

export function newUsage(): UsageTotals {
  return { input_tokens: 0, output_tokens: 0, cache_read_input_tokens: 0, cache_creation_input_tokens: 0, model_calls: 0, fallback_models: [] };
}

function addUsage(total: UsageTotals, message: Anthropic.Beta.BetaMessage, requestedModel: string): void {
  const u = message.usage;
  total.input_tokens += u.input_tokens ?? 0;
  total.output_tokens += u.output_tokens ?? 0;
  total.cache_read_input_tokens += u.cache_read_input_tokens ?? 0;
  total.cache_creation_input_tokens += u.cache_creation_input_tokens ?? 0;
  total.model_calls += 1;
  // A refusal fallback is never silent: record who actually answered.
  for (const b of message.content) {
    if (b.type === 'fallback') total.fallback_models.push(`${b.from?.model ?? requestedModel}→${b.to?.model ?? message.model}`);
  }
  if (message.model && message.model !== requestedModel && !total.fallback_models.some((f) => f.endsWith(message.model))) {
    total.fallback_models.push(`${requestedModel}→${message.model}`);
  }
}

/** Rough cost in USD at list prices; good enough for a daily cap. */
export function estimateCostUsd(u: UsageTotals, model: string = DEFAULT_MODEL): number {
  const price = model.includes('haiku')
    ? { in: 0.1, out: 0.5, cacheRead: 0.01, cacheWrite: 0.125 }
    : model.includes('sonnet')
      ? { in: 2, out: 10, cacheRead: 0.2, cacheWrite: 2.5 }
      : { in: 4, out: 20, cacheRead: 0.2, cacheWrite: 5 };
  return (
    (u.input_tokens * price.in + u.output_tokens * price.out + u.cache_read_input_tokens * price.cacheRead + u.cache_creation_input_tokens * price.cacheWrite) / 1_000_000
  );
}

function fallbackParams(): { betas?: Anthropic.Beta.AnthropicBeta[]; fallbacks?: 'default' } {
  if ((process.env.FINANCE_FALLBACKS || 'on').toLowerCase() === 'off') return {};
  return { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' };
}

// ---------------------------------------------------------------------------
// Content block helpers
// ---------------------------------------------------------------------------
/**
 * Document or image block. `cache` puts a cache breakpoint on this block; the API allows at
 * most 4 per request, so callers mark only the LAST document block (a breakpoint caches the
 * whole prefix before it, documents included).
 */
export function documentBlock(doc: InputDocument, cache = false): Anthropic.Beta.BetaContentBlockParam {
  const cache_control = cache ? { type: 'ephemeral' as const } : undefined;
  if (doc.mime === 'application/pdf') {
    return { type: 'document', title: doc.label, source: { type: 'base64', media_type: 'application/pdf', data: doc.bytes.toString('base64') }, cache_control };
  }
  if (doc.mime === 'text/plain') {
    return { type: 'document', title: doc.label, source: { type: 'text', media_type: 'text/plain', data: doc.bytes.toString('utf8') }, cache_control };
  }
  return { type: 'image', source: { type: 'base64', media_type: doc.mime, data: doc.bytes.toString('base64') }, cache_control };
}

/** Document blocks for a set of documents with exactly one cache breakpoint (on the last). */
export function documentBlocks(docs: InputDocument[]): Anthropic.Beta.BetaContentBlockParam[] {
  return docs.map((d, i) => documentBlock(d, i === docs.length - 1));
}

function textOf(content: Anthropic.Beta.BetaContentBlock[]): string {
  return content
    .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === 'text')
    .map((b) => b.text)
    .join('');
}

function parseJsonWith<T>(schema: z.ZodType<T>, text: string): { ok: true; value: T } | { ok: false; issues: string } {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    // tolerate a stray code fence
    const m = text.match(/\{[\s\S]*\}/);
    if (!m) return { ok: false, issues: 'no JSON object in output' };
    try {
      raw = JSON.parse(m[0]);
    } catch (e) {
      return { ok: false, issues: `JSON parse error: ${(e as Error).message}` };
    }
  }
  const r = schema.safeParse(raw);
  if (!r.success) return { ok: false, issues: r.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).slice(0, 20).join('; ') };
  return { ok: true, value: r.data };
}

function checkStop(message: Anthropic.Beta.BetaMessage): void {
  if (message.stop_reason === 'refusal') throw new ModelRefusal(message.stop_details?.category ?? null);
  if (message.stop_reason === 'max_tokens') throw new ModelTruncated();
}

/** Remove cache_control from every tool_result block already in the transcript (the breakpoint moves to the newest one). */
export function stripToolResultBreakpoints(messages: Anthropic.Beta.BetaMessageParam[]): number {
  let removed = 0;
  for (const m of messages) {
    if (m.role !== 'user' || !Array.isArray(m.content)) continue;
    for (const block of m.content) {
      if (block.type === 'tool_result' && block.cache_control) {
        delete block.cache_control;
        removed += 1;
      }
    }
  }
  return removed;
}

const SCHEMA_RETRY_PROMPT = (issues: string) => `Your JSON did not match the required schema: ${issues}. Return the complete corrected JSON object and nothing else.`;

// ---------------------------------------------------------------------------
// 1. Single structured call (triage, reader)
// ---------------------------------------------------------------------------
export interface StructuredCallOptions<T> {
  config: ModelConfig;
  system: string;
  content: Anthropic.Beta.BetaContentBlockParam[];
  schema: z.ZodType<T>;
  usage: UsageTotals;
  signal?: AbortSignal;
}

export async function structuredCall<T>(opts: StructuredCallOptions<T>): Promise<T> {
  const client = getClient();
  const format = outputFormat(opts.schema);
  const messages: Anthropic.Beta.BetaMessageParam[] = [{ role: 'user', content: opts.content }];
  for (let attempt = 0; attempt < 2; attempt++) {
    const message = await client.beta.messages
      .stream(
        {
          model: opts.config.model,
          max_tokens: opts.config.maxTokens,
          system: [{ type: 'text', text: opts.system, cache_control: { type: 'ephemeral' } }],
          messages,
          output_config: { effort: opts.config.effort, format },
          ...fallbackParams(),
        },
        { signal: opts.signal },
      )
      .finalMessage();
    addUsage(opts.usage, message, opts.config.model);
    checkStop(message);
    const parsed = parseJsonWith(opts.schema, textOf(message.content));
    if (parsed.ok) return parsed.value;
    if (attempt === 1) throw new ModelOutputInvalid(parsed.issues);
    messages.push({ role: 'assistant', content: message.content });
    messages.push({ role: 'user', content: SCHEMA_RETRY_PROMPT(parsed.issues) });
  }
  throw new ModelOutputInvalid('unreachable');
}

// ---------------------------------------------------------------------------
// 2. Tool loop with a structured final answer (analyst, verifier)
// ---------------------------------------------------------------------------
export interface ToolLoopOptions<T> {
  config: ModelConfig;
  system: string;
  content: Anthropic.Beta.BetaContentBlockParam[];
  tools: Anthropic.Beta.BetaTool[];
  onTool: (name: string, input: unknown) => { content: string; is_error: boolean };
  schema: z.ZodType<T>;
  usage: UsageTotals;
  maxIterations?: number;
  signal?: AbortSignal;
}

export interface ToolLoopResult<T> {
  value: T;
  iterations: number;
  toolCalls: number;
}

export async function toolLoop<T>(opts: ToolLoopOptions<T>): Promise<ToolLoopResult<T>> {
  const client = getClient();
  const maxIterations = opts.maxIterations ?? 12;
  const format = outputFormat(opts.schema);
  const messages: Anthropic.Beta.BetaMessageParam[] = [{ role: 'user', content: opts.content }];
  let schemaRetries = 0;
  let toolCalls = 0;

  for (let iteration = 1; iteration <= maxIterations; iteration++) {
    const message = await client.beta.messages
      .stream(
        {
          model: opts.config.model,
          max_tokens: opts.config.maxTokens,
          system: [{ type: 'text', text: opts.system, cache_control: { type: 'ephemeral' } }],
          tools: opts.tools,
          tool_choice: { type: 'auto' },
          messages,
          output_config: { effort: opts.config.effort, format },
          ...fallbackParams(),
        },
        { signal: opts.signal },
      )
      .finalMessage();
    addUsage(opts.usage, message, opts.config.model);
    checkStop(message);

    if (message.stop_reason === 'pause_turn') {
      messages.push({ role: 'assistant', content: message.content });
      continue;
    }

    const toolUses = message.content.filter((b): b is Anthropic.Beta.BetaToolUseBlock => b.type === 'tool_use');
    if (toolUses.length > 0) {
      // Append-only: the whole assistant turn (thinking blocks included) goes back unchanged,
      // then every tool result in ONE user message. The newest result carries the one moving
      // cache breakpoint so each iteration re-reads the transcript from cache (system + last
      // document + this = 3 of the 4 allowed breakpoints).
      messages.push({ role: 'assistant', content: message.content });
      // The API allows at most 4 cache_control blocks per request: move the breakpoint, never
      // accumulate one per round (round 3 would otherwise 400 the whole run).
      stripToolResultBreakpoints(messages);
      const results: Anthropic.Beta.BetaToolResultBlockParam[] = toolUses.map((tu, i) => {
        toolCalls += 1;
        const r = opts.onTool(tu.name, tu.input);
        return {
          type: 'tool_result',
          tool_use_id: tu.id,
          content: r.content,
          is_error: r.is_error,
          ...(i === toolUses.length - 1 ? { cache_control: { type: 'ephemeral' as const } } : {}),
        };
      });
      messages.push({ role: 'user', content: results });
      continue;
    }

    // Final answer
    const parsed = parseJsonWith(opts.schema, textOf(message.content));
    if (parsed.ok) return { value: parsed.value, iterations: iteration, toolCalls };
    if (schemaRetries++ >= 1) throw new ModelOutputInvalid(parsed.issues);
    messages.push({ role: 'assistant', content: message.content });
    messages.push({ role: 'user', content: SCHEMA_RETRY_PROMPT(parsed.issues) });
  }
  throw new Error('tool loop exceeded the iteration cap');
}
