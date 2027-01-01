import { NextRequest, NextResponse, after } from 'next/server';
import { applyIdChanges, applyStatuses, receive, work } from '../../../lib/agent.ts';
import { deps } from '../../../lib/deps.ts';
import { parseWebhook, validSignature } from '../../../lib/whatsapp.ts';

/** FORMS and HEAR talk to Meta and to the voice service many times over; 60 seconds was not enough (2 Jan 2027). */
export const maxDuration = 300;

/** Meta asks once whether this address is ours. */
export function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams, token = process.env.WHATSAPP_VERIFY_TOKEN?.trim();
  if (token && p.get('hub.mode') === 'subscribe' && p.get('hub.verify_token') === token) return new NextResponse(p.get('hub.challenge') || '', { status: 200 });
  return new NextResponse('no', { status: 403 });
}

/** Store first, answer WhatsApp at once, then do the work. If anything fails before storing, WhatsApp delivers it again. */
export async function POST(req: NextRequest) {
  const raw = await req.text();
  if (!validSignature(raw, req.headers.get('x-hub-signature-256'), process.env.WHATSAPP_APP_SECRET?.trim() || '')) return new NextResponse('bad signature', { status: 401 });
  const { incoming, statuses, changes } = parseWebhook(JSON.parse(raw), process.env.WHATSAPP_PHONE_NUMBER_ID?.trim() || '');
  const d = deps();
  await applyIdChanges(d, changes);
  const todo = await receive(d, incoming);
  after(async () => {
    await applyStatuses(d, statuses).catch((e) => d.log?.('statuses', e));
    for (const id of todo) await work(d, id);
    for (const x of incoming) await d.wa.read(x.waId);
  });
  return NextResponse.json({ ok: true });
}
