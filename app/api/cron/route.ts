import { NextRequest, NextResponse } from 'next/server';
import { tick } from '../../../lib/agent.ts';
import { deps } from '../../../lib/deps.ts';
import { sameKey } from '../../../lib/session.ts';

export const maxDuration = 60;
export async function GET(req: NextRequest) {
  if (!sameKey(req.headers.get('authorization')?.replace(/^Bearer /, ''), process.env.CRON_SECRET?.trim())) return new NextResponse('no', { status: 401 });
  const errors = await tick(deps());
  return NextResponse.json({ ok: !errors.length, errors }, { status: errors.length ? 500 : 200 });
}
