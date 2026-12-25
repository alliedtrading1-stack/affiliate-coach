/** Her own link for a piece, from the shop's public product list. Prices, sizes and stock always come from the shop, never from memory. */
import { FACTS, rs } from './facts.ts';
import { FLOW, fill, type Lang } from './texts.ts';

export type Product = { title: string; handle: string; variants: Array<{ title: string; available: boolean; price: string }> };

export async function shopProducts(fetchImpl: typeof fetch = fetch): Promise<Product[]> {
  const r = await fetchImpl(`${FACTS.shop}/products.json?limit=250`, { cache: 'no-store', signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw new Error('SHOP_LIST_' + r.status);
  return ((await r.json()) as { products: Product[] }).products;
}

/** "Gilt Trip — Black & Gold Sequinned Varsity Jacket" is called "Gilt Trip". */
export const shortName = (t: string) => t.split(/\s+[—–]\s+/)[0].trim();
const words = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean).map((w) => (w.length > 3 ? w.replace(/s$/, '') : w)); // lines = line
/** Words that many names share, or that belong to the sentence around the name. */
const COMMON = new Set('dres dress kurta kurti set co ord coord coat jacket hoodie crochet top shirt pant flow tier the ka ki ke ko link bhejo bhej dein do de send me my mera meri please plz for of a an want chahiye chahye piece suit wala wali price kya hai is what posheri'.split(' '));

/** The pieces a message names. Every telling word of the piece's name must be there; one slip of a letter is forgiven. */
export function findProducts(query: string, products: Product[]): Product[] {
  const q = words(query);
  const near = (a: string, b: string) => a === b || (a.length >= 5 && b.length >= 5 && distance(a, b) <= 1);
  const scored = products.map((p) => {
    const name = words(shortName(p.title)), telling = name.filter((w) => !COMMON.has(w));
    const use = telling.length ? telling : name;
    const hit = use.filter((w) => q.some((x) => near(x, w))).length;
    return { p, full: hit === use.length, hit, exact: name.every((w) => q.includes(w)) };
  });
  const exact = scored.filter((s) => s.exact && s.full);
  if (exact.length) { const most = Math.max(...exact.map((s) => words(shortName(s.p.title)).length)); return exact.filter((s) => words(shortName(s.p.title)).length === most).map((s) => s.p); }
  const full = scored.filter((s) => s.full);
  if (full.length) return full.map((s) => s.p);
  const best = Math.max(0, ...scored.map((s) => s.hit));
  return best ? scored.filter((s) => s.hit === best).map((s) => s.p) : [];
}
function distance(a: string, b: string) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}

export const herLink = (code: string, handle?: string | null) =>
  `${FACTS.shop}/discount/${encodeURIComponent(code)}${handle ? `?redirect=/products/${encodeURIComponent(handle)}` : ''}`;

const SIZES: Record<string, string> = { 'extra small': 'XS', small: 'S', medium: 'M', large: 'L', 'extra large': 'XL', 'default title': 'one size' };
/** The ready message for one piece, or for several names that fit, or null when nothing fits. */
export function linkMessage(found: Product[], who: { code: string; follower_pct: number; pct: number }, lang: Lang): string | null {
  if (!found.length) return null;
  if (found.length > 1) return fill(FLOW.link_which[lang], { list: found.slice(0, 6).map((p) => shortName(p.title)).join(', ') });
  const p = found[0], left = p.variants.filter((v) => v.available), piece = shortName(p.title);
  if (!left.length) return fill(FLOW.link_sold_out[lang], { piece });
  const price = Math.min(...left.map((v) => Number(v.price))), net = price * (1 - who.follower_pct / 100);
  if (!Number.isFinite(price) || price <= 0) return null;
  return fill(FLOW.link[lang], {
    piece, price: rs(price), net: rs(net), earn: rs(net * who.pct / 100), link: herLink(who.code, p.handle),
    sizes: left.map((v) => SIZES[v.title.toLowerCase()] || v.title).join(', '),
  });
}
