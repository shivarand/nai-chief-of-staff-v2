import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stripToolResultBreakpoints } from '../../lib/finance/llm';
import type Anthropic from '@anthropic-ai/sdk';

test('tool-loop cache breakpoint moves instead of accumulating', () => {
  const messages: Anthropic.Beta.BetaMessageParam[] = [
    { role: 'user', content: [{ type: 'document', title: 'd', source: { type: 'text', media_type: 'text/plain', data: 'x' }, cache_control: { type: 'ephemeral' } }] },
    { role: 'assistant', content: [{ type: 'tool_use', id: 't1', name: 'sum_items', input: {} }] },
    { role: 'user', content: [{ type: 'tool_result', tool_use_id: 't1', content: '1', cache_control: { type: 'ephemeral' } }] },
    { role: 'assistant', content: [{ type: 'tool_use', id: 't2', name: 'sum_items', input: {} }] },
    { role: 'user', content: [{ type: 'tool_result', tool_use_id: 't2', content: '2', cache_control: { type: 'ephemeral' } }] },
  ];
  assert.equal(stripToolResultBreakpoints(messages), 2);
  const withCache = messages.flatMap((m) => (Array.isArray(m.content) ? m.content : [])).filter((b) => 'cache_control' in b && b.cache_control);
  // only the document breakpoint survives; the next tool result gets the moving one
  assert.equal(withCache.length, 1);
  assert.equal(withCache[0].type, 'document');
});
