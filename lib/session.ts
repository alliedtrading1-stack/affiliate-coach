/** The owner's way in: a link the agent sends to his own WhatsApp, good once and for ten minutes. No password anywhere. */
import { createHmac, timingSafeEqual } from 'node:crypto';
import { setSetting, setting, type Deps } from './agent.ts';

export const COOKIE = 'coach_owner', DAYS = 30;
const sign = (v: string, secret: string) => createHmac('sha256', secret).update(v).digest('base64url');
const same = (a: string, b: string) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); };
export const makeCookie = (now: Date, secret: string) => { const until = String(now.getTime() + DAYS * 86400_000); return `${until}.${sign('owner.' + until, secret)}`; };
export function validCookie(c: string | undefined, now: Date, secret: string) {
  const [until, mac] = String(c || '').split('.');
  return Boolean(secret && until && mac && Number(until) > now.getTime() && same(mac, sign('owner.' + until, secret)));
}
export async function useCode(d: Pick<Deps, 'q' | 'now'>, code: string | null) {
  const [want, until] = String((await setting(d as Deps, 'page_code')) || '').split(' ');
  if (!code || !want || !same(code, want) || Number(until) < d.now().getTime()) return false;
  await setSetting(d as Deps, 'page_code', 'used 0');
  return true;
}
export const sameKey = (a: string | null | undefined, b: string | undefined) => Boolean(a && b && b.length >= 20 && same(a, b));
