import { NextRequest, NextResponse } from 'next/server';
import { callOf, startCall } from '../../../../lib/call.ts';
import { deps, voicePass } from '../../../../lib/deps.ts';

export const maxDuration = 30;
/** She pressed the button: a pass for one call, and the first words. */
export async function POST(req: NextRequest) {
  const no = (why: string, status: number) => NextResponse.json({ why }, { status, headers: { 'cache-control': 'no-store' } });
  const token = String((await req.json().catch(() => null))?.token || ''), d = deps(), who = await callOf(d, token);
  if (!who?.open) return no('closed', 410);
  try {
    const pass = await voicePass(who.m.lang || 'roman'), r = await startCall(d, token); // the pass first: a call that cannot connect is not counted
    return r.ok ? NextResponse.json({ pass, visit: r.visit, say: r.say }, { headers: { 'cache-control': 'no-store' } }) : no(r.why, r.why === 'busy' ? 503 : 410);
  } catch (e) { d.log?.('call start', e); return no('failed', 502); }
}
