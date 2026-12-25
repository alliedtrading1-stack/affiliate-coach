/**
 * The voice service believes it is talking to a language model (OpenAI's chat format). It is talking to this: it hands over what
 * was said so far and gets back one approved text, and the word to hang up.
 */
export type Asked = { token: string; visit: number; place: number; words: string; heard: string | null };

const textOf = (c: unknown): string => typeof c === 'string' ? c : Array.isArray(c) ? c.map((x) => (typeof x?.text === 'string' ? x.text : '')).join(' ') : '';
export function readRequest(body: any): Asked | null {
  const extra = body?.elevenlabs_extra_body ?? body?.extra_body, talk = (Array.isArray(body?.messages) ? body.messages : []).filter((m: any) => m?.role === 'user' || (m?.role === 'assistant' && textOf(m.content)));
  if (typeof extra?.call !== 'string' || !Number.isInteger(extra?.visit)) return null;
  const last = talk.at(-1), before = talk.slice(0, last?.role === 'user' ? -1 : undefined).filter((m: any) => m.role === 'assistant').at(-1);
  return { token: extra.call, visit: extra.visit, place: talk.length, words: last?.role === 'user' ? textOf(last.content) : '', heard: before ? textOf(before.content) : null };
}

/** The answer as a stream of events. */
export function speak(say: string, ends: boolean, now = Date.now()): string {
  const chunk = (delta: unknown, finish: string | null = null) => `data: ${JSON.stringify({ id: 'line-' + now, object: 'chat.completion.chunk', created: Math.floor(now / 1000), model: 'approved-lines', choices: [{ index: 0, delta, finish_reason: finish }] })}\n\n`;
  return (say ? chunk({ role: 'assistant', content: say }) : '')
    + (ends ? chunk({ ...(say ? {} : { role: 'assistant' }), tool_calls: [{ index: 0, id: 'hang-up', type: 'function', function: { name: 'end_call', arguments: JSON.stringify({ reason: 'The talk is finished.' }) } }] }) : '')
    + chunk({}, ends ? 'tool_calls' : 'stop') + 'data: [DONE]\n\n';
}
