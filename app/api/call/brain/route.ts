import { NextRequest, NextResponse, after } from 'next/server';
import { settle, takeTurn } from '../../../../lib/call.ts';
import { readRequest, speak } from '../../../../lib/brain.ts';
import { deps } from '../../../../lib/deps.ts';
import { sameKey } from '../../../../lib/session.ts';

export const maxDuration = 60;
/** Only the voice service has the key to this address. */
export async function POST(req: NextRequest) {
  if (!sameKey(req.headers.get('authorization')?.replace(/^Bearer /, ''), process.env.CALL_SECRET?.trim())) return new NextResponse('no', { status: 401 });
  const x = readRequest(await req.json().catch(() => null));
  if (!x) return new NextResponse('no call named', { status: 400 });
  const d = deps(), r = await takeTurn(d, x);
  if (r.call) after(() => settle(d, r.call!, r.ends ? undefined : { visit: x.visit, place: x.place }).catch((e) => d.log?.('settle', e)));
  return new NextResponse(speak(r.say, r.ends), { headers: { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-store' } });
}
