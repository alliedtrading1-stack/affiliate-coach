/**
 * The figures and dates, in one place. Nothing else in this app may state a figure of its own.
 * Sources, all read on 24 and 25 Dec 2026: AFFILIATE_PROGRAM.md (Mirza's terms), the shipping and refund policy on posheri.com,
 * ORDER_CLOSING_RULES.md, and Mirza's decisions of 24 Dec (returns as per website, Rs 350 and 7 to 10 days, January bonus).
 */
export const FACTS = {
  shop: 'https://posheri.com',
  email: 'posheri.official@gmail.com',
  followerPct: 10,
  /** Delivered orders in a calendar month → rate on all of that month's delivered orders. */
  tiers: [
    { min: 25, pct: 15 },
    { min: 10, pct: 12 },
    { min: 0, pct: 10 },
  ],
  payableAfterDays: 14,
  minPayoutRs: 1000,
  deliveryRs: 350,
  /** Suggested by Claude, waits for Mirza's yes. */
  drawRs: 7000,
  bonus: { from: '2027-01-01', to: '2027-01-31', deliveredBy: '2027-02-21', firstRs: 500, thirdRs: 1000, bestRs: 12000 },
} as const;

export const TZ = 'Asia/Karachi';
const PKT_MS = 5 * 3600_000; // Pakistan has no summer time
/** The date in Pakistan as YYYY-MM-DD. */
export const pkDate = (d: Date) => new Date(d.getTime() + PKT_MS).toISOString().slice(0, 10);
export const pkHour = (d: Date) => new Date(d.getTime() + PKT_MS).getUTCHours();
/** 1 = Monday … 7 = Sunday, in Pakistan. */
export const pkWeekday = (d: Date) => new Date(d.getTime() + PKT_MS).getUTCDay() || 7;

export const rs = (n: number) => 'Rs ' + Math.round(n).toLocaleString('en-US');

/** Same rule as the affiliate page: the month of delivery decides the rate; a creator's own fixed rate replaces the steps. */
export function rateFor(deliveredThisMonth: number, fixedPct: number | null) {
  if (fixedPct !== null) return fixedPct;
  return FACTS.tiers.find((t) => deliveredThisMonth >= t.min)!.pct;
}

export type Order = { order_id: string; order_name: string | null; created_at: Date; base_minor: number; status: 'pending' | 'delivered' | 'void'; delivered_at: Date | null; on_hold: boolean };

/** What she has this month, worked out exactly like her private page. */
export function numbers(orders: Order[], fixedPct: number | null, now: Date) {
  const month = now.toISOString().slice(0, 7);
  const live = orders.filter((o) => o.status !== 'void' && !o.on_hold);
  const delivered = live.filter((o) => o.status === 'delivered' && o.delivered_at && o.delivered_at.toISOString().slice(0, 7) === month);
  const pct = rateFor(delivered.length, fixedPct);
  const earned = delivered.reduce((s, o) => s + (o.base_minor / 100) * (pct / 100), 0);
  return { pending: live.filter((o) => o.status === 'pending').length, delivered: delivered.length, all: live.length, pct, earnedRs: Math.round(earned) };
}

/** Sales that count for the January bonus: ordered 1 to 31 January, delivered by 21 February. */
export function bonusSales(orders: Order[]) {
  const b = FACTS.bonus;
  return orders.filter((o) => o.status === 'delivered' && !o.on_hold && o.delivered_at
    && pkDate(o.created_at) >= b.from && pkDate(o.created_at) <= b.to && pkDate(o.delivered_at) <= b.deliveredBy)
    .sort((a, z) => a.delivered_at!.getTime() - z.delivered_at!.getTime());
}
export const bonusRunning = (now: Date) => pkDate(now) >= '2026-12-24' && pkDate(now) <= FACTS.bonus.deliveredBy;

/**
 * What to call her. Instagram names come as "UGC with kanwal🦋", "MariyamKhan" or in ornamental letters, so the first word is not
 * always a name. Empty when there is none: then the texts go without a name, and she is asked once.
 */
const NOT_A_NAME = new Set('ugc with by the and creator creations content official diaries diary fits style styles fashion beauty blog blogger vlogs its iam mrs miss dr syeda syed sayyida'.split(' '));
export function callName(raw: string | null | undefined): string {
  const words = String(raw || '').normalize('NFKC').replace(/([a-z])([A-Z])/g, '$1 $2').split(/[^A-Za-z]+/).filter((w) => w.length >= 3 && !NOT_A_NAME.has(w.toLowerCase()));
  return words[0] ? words[0][0].toUpperCase() + words[0].slice(1).toLowerCase() : '';
}
