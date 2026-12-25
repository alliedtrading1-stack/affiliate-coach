import { NextRequest, NextResponse } from 'next/server';
import { baseUrl, query } from '../../lib/deps.ts';
import { COOKIE, DAYS, makeCookie, useCode } from '../../lib/session.ts';

/** A preview robot may open the link before Mirza does, so opening shows a button and only the button uses the code up. */
const page = (body: string, status = 200) => new NextResponse(`<!doctype html><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex"><title>Affiliate coach</title><body style="font:18px system-ui;max-width:420px;margin:15vh auto;padding:0 20px">${body}`, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' } });
export function GET(req: NextRequest) {
  const c = req.nextUrl.searchParams.get('c') || '';
  if (!/^[\w-]{20,60}$/.test(c)) return page('This link is not complete. Write PAGE to the agent for a new one.', 400);
  return page(`<h1 style="font-size:24px">Affiliate coach</h1><form method="post"><input type="hidden" name="c" value="${c}"><button style="font:inherit;padding:14px 22px;border-radius:12px;border:0;background:#1f6f54;color:#fff">Open all chats</button></form>`);
}
export async function POST(req: NextRequest) {
  const c = String((await req.formData()).get('c') || ''), secret = process.env.SESSION_SECRET?.trim() || '';
  if (secret.length < 20 || !(await useCode({ q: query, now: () => new Date() }, c))) return page('This link was used already or is older than ten minutes. Write PAGE to the agent for a new one.', 403);
  const r = NextResponse.redirect(baseUrl() + '/', 303);
  r.cookies.set(COOKIE, makeCookie(new Date(), secret), { httpOnly: true, secure: true, sameSite: 'lax', path: '/', maxAge: DAYS * 86400 });
  return r;
}
