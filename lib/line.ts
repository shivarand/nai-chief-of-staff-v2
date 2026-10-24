import crypto from 'crypto';

const LINE_MESSAGING_API = 'https://api.line.me/v2/bot/message';

function authHeaders() {
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${process.env.LINE_CHANNEL_ACCESS_TOKEN}`,
  };
}

export async function replyMessage(replyToken: string, message: string) {
  const messages = splitMessage(message, 2000)
    .slice(0, 5)
    .map((text) => ({ type: 'text', text }));

  const response = await fetch(`${LINE_MESSAGING_API}/reply`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ replyToken, messages }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error('LINE Reply Error:', response.status, errorText.slice(0, 200));
    throw new Error(`LINE Reply failed: ${response.status}`);
  }
}

export async function pushMessage(message: string) {
  await pushMessages(splitMessage(message, 2000));
}

/** Push several text messages in order, at most 5 per LINE request. */
export async function pushMessages(texts: string[], to: string | undefined = process.env.LINE_USER_ID) {
  if (!to) {
    console.error('LINE_USER_ID is not set. Cannot push message.');
    return;
  }
  const flat = texts.flatMap((t) => splitMessage(t, 2000)).filter((t) => t.trim().length > 0);
  for (let i = 0; i < flat.length; i += 5) {
    const batch = flat.slice(i, i + 5).map((text) => ({ type: 'text', text }));
    const response = await fetch(`${LINE_MESSAGING_API}/push`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ to, messages: batch }),
    });
    if (!response.ok) {
      const errorText = await response.text();
      console.error('LINE Push Error:', response.status, errorText.slice(0, 200));
      throw new Error(`LINE Push failed: ${response.status}`);
    }
  }
}

export async function getLineContent(messageId: string): Promise<Buffer> {
  const { buffer } = await getLineContentWithMeta(messageId);
  return buffer;
}

export async function getLineContentWithMeta(messageId: string): Promise<{ buffer: Buffer; contentType: string }> {
  const res = await fetch(`https://api-data.line.me/v2/bot/message/${messageId}/content`, {
    headers: { Authorization: `Bearer ${process.env.LINE_CHANNEL_ACCESS_TOKEN}` },
  });

  if (!res.ok) throw new Error(`Failed to get content: ${res.status}`);
  const arrayBuffer = await res.arrayBuffer();
  return { buffer: Buffer.from(arrayBuffer), contentType: res.headers.get('content-type') || 'application/octet-stream' };
}

export function validateSignature(body: string, signature: string): boolean {
  const secret = process.env.LINE_CHANNEL_SECRET || '';
  if (!secret || !signature) return false;
  const expected = crypto.createHmac('sha256', secret).update(body).digest();
  let given: Buffer;
  try {
    given = Buffer.from(signature, 'base64');
  } catch {
    return false;
  }
  if (given.length !== expected.length) return false;
  return crypto.timingSafeEqual(given, expected);
}

/** LINE user ids allowed to talk to the bot. Defaults to LINE_USER_ID. */
export function allowedUserIds(): Set<string> {
  const raw = process.env.LINE_ALLOWED_USER_IDS || process.env.LINE_USER_ID || '';
  return new Set(
    raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  );
}

export function isAllowedUser(userId: string | undefined): boolean {
  if (!userId) return false;
  const allowed = allowedUserIds();
  if (allowed.size === 0) return false;
  return allowed.has(userId);
}

function splitMessage(text: string, maxLength: number): string[] {
  if (text.length <= maxLength) return [text];
  const chunks: string[] = [];
  let remaining = text;
  while (remaining.length > 0) {
    if (remaining.length <= maxLength) {
      chunks.push(remaining);
      break;
    }
    // Prefer to break at the last newline inside the window.
    let cut = remaining.lastIndexOf('\n', maxLength);
    if (cut < maxLength * 0.5) cut = maxLength;
    chunks.push(remaining.slice(0, cut));
    remaining = remaining.slice(cut).replace(/^\n/, '');
  }
  return chunks;
}
