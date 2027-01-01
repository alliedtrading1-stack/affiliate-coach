/** A small pretend world: a real Postgres with the live tables' shape, a pretend WhatsApp, and a clock we can move. All people are invented. */
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import * as A from '../lib/agent.ts';
import * as C from '../lib/call.ts';
import { cleanSense } from '../lib/picker.ts';
import { readRequest, speak } from '../lib/brain.ts';

export const OWNER = '923000000001', AGENT = '923000000099';
const LIVE = `create schema posheri;
create table posheri.ai_affiliates (id bigint primary key, customer_id text, username text, name text, code text, discount_id text, token text, status text default 'active', payout_method text, payout_name text, payout_account text, payout_phone text, joined_at timestamptz default now(), approved_by text, request_id bigint, note text, welcomed_at timestamptz, follower_pct smallint, fixed_rate_pct numeric);
create table posheri.ai_affiliate_orders (order_id text primary key, affiliate_id bigint, order_name text, created_at timestamptz, base_minor bigint, status text, delivered_at timestamptz, flag text, flag_cleared_by text, rate_pct numeric, commission_minor bigint, payout_id bigint, buyer_key text, updated_at timestamptz);
create table posheri.ai_pr_packages (id bigint primary key, token text, creator text, recipient_id text, product_title text, product_handle text, size text, order_name text, delivered_at timestamptz, kit_sent_at timestamptz, creator_code text, kind text);
create table posheri.ai_collab_comments (media_id text primary key, permalink text, owner text, caption text, media_type text, posted_at timestamptz, comment_text text, status text);`;
export const PRODUCTS = [
  ['Rinkari Buzz', 'rinkari-buzz', '5850.00', 'Extra small,Small,Medium,Large,Extra large'], ['Olive Bloom Kurta', 'olive-bloom-kurta', '2275.00', 'Small,Medium,Large,Extra large'],
  ['Olive Polka Flow Dress', 'olive-polka-flow-dress', '8999.00', 'Small,Medium,Large'], ['Beige Polka Flow Dress', 'beige-polka-flow-dress', '9899.00', 'Small,Medium,Large'],
  ['Noor Silhouette', 'noor-silhouette', '6594.00', 'Small,Medium,Large'], ['Noor Bloom', 'noor-bloom', '4125.00', 'Small,Medium,Large'], ['Mocha Line Flow Dress', 'mocha-line-flow-dress', '6749.00', 'Small,Medium'],
  ['Gilt Trip — Black & Gold Sequinned Varsity Jacket', 'gilt-trip', '11499.00', 'Small,Medium'], ['Latte Lines — Neutral Multitone Crochet Hoodie', 'latte-lines', '9450.00', ''],
].map(([title, handle, price, on]) => ({ title, handle, variants: on ? on.split(',').map((t) => ({ title: t, available: true, price })) : [{ title: 'Default Title', available: false, price }] }));

/** firstWeek: the seven daily tasks are on, as they are live. The older tests leave them off so that each looks at one thing. */
export async function world({ women = 3, approved = true, at = '2027-01-04T06:00:00Z', calls = false, firstWeek = false } = {}) {
  const db = new PGlite();
  await db.exec(LIVE);
  await db.exec(readFileSync(new URL('../db/001_affiliate_coach.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../db/002_first_week.sql', import.meta.url), 'utf8'));
  for (let i = 1; i <= women; i++) await db.query(`insert into posheri.ai_affiliates (id, username, name, code, token, payout_account, payout_phone, status) values ($1, $2, $3, $4, 'SECRET-PAGE-KEY', '0123456789012', '03001234567', 'active')`, [i, `woman${i}`, `Woman${'abcdefghijklmnopqrstuvwxyz'[i]} Test`, `WOMAN${i}10`]);
  const w = {
    db, clock: new Date(at), sent: [], waMode: 'ok', picks: {}, pickFails: false, suggestion: 'Ji, yeh ho sakta hai.', n: 0, logs: [], senses: {}, listenFails: false, heard: {}, forms: [],
    live: (sql, p) => w.asLive(() => db.query(sql, p)),
    async asLive(f) { await db.exec('reset role'); try { return await f(); } finally { await db.exec('set role affiliate_coach_app'); } },
    move(ms) { w.clock = new Date(w.clock.getTime() + ms); }, hours(h) { w.move(h * 3600_000); },
    to(who) { return w.sent.filter((s) => s.to.phone === who || s.to.userId === who); },
    last(who) { return w.to(who).at(-1); },
    text(s) { return s.p.kind === 'audio' ? '🔊 ' + s.p.body : s.p.kind === 'template' ? `[${s.p.name}] ${s.p.params.join(' | ')}` : s.p.kind === 'reaction' ? s.p.emoji : s.p.body; },
  };
  w.d = {
    q: async (sql, p = []) => (await db.query(sql, p)).rows,
    wa: {
      async send(to, p) {
        if (w.waMode === 'refuse') return { ok: false, refused: true, error: '400 131000: refused' };
        const waId = 'out.' + ++w.n; w.sent.push({ to, p, at: w.clock, waId });
        if (w.waMode === 'timeout') return { ok: false, refused: false, error: 'TimeoutError' };
        return { ok: true, waId };
      }, async read() {}, async media(id) { if (id === 'gone') throw new Error('MEDIA_404'); return id; },
      async upload(file) { w.uploads = (w.uploads || 0) + 1; w.uploaded = [...(w.uploaded || []), await file.text()]; return 'media.' + w.uploads; },
      forms: { async list() { return w.forms.map((f) => ({ name: f.name, status: f.status })); }, async submit(f) { if (w.formsRefuse?.test(f.name)) return { ok: false, error: '400: refused' }; w.forms.push({ name: f.name, status: 'PENDING', def: f }); return { ok: true }; } },
    },
    hear: async (audio) => w.heard[audio] ?? null,
    speak: async (text, lang) => { w.spoken = [...(w.spoken || []), { text, lang }]; return new Blob([`take ${w.spoken.length}: ${text}`]); },
    voice: calls ? { link: (t) => 'https://coach.example/call/' + t, draw: false, listen: async (words, said, pieces) => { w.listened = { words, said, pieces }; if (w.listenFails) throw new Error('AI_529'); return cleanSense(w.senses[words] ?? { reply: 'none' }); } } : undefined,
    pick: async (text) => { if (w.pickFails) throw new Error('AI_529'); w.picked = text; return w.picks[text] ?? { ask: true }; },
    suggest: async () => w.suggestion, products: async () => PRODUCTS, now: () => w.clock, ownerPhone: OWNER, agentPhone: AGENT, approved,
    pageLink: (c) => 'https://coach.example/open?c=' + c, log: (a, e) => w.logs.push(a + ': ' + e?.message),
  };
  await db.exec('set role affiliate_coach_app');
  await A.syncMembers(w.d);
  if (!firstWeek) await w.d.q(`update affiliate_coach.members set mode = 'monday'`);

  /** Someone writes to the agent. `who` is a phone number, or {userId} when WhatsApp hides the number. */
  w.write = async (who, text, o = {}) => {
    const p = typeof who === 'string' ? { phone: who, userId: 'PK.' + who } : { phone: null, ...who };
    const x = { ...p, waId: o.waId || 'in.' + ++w.n, at: w.clock, name: 'x', text, button: o.button || null, contextId: o.replyTo || null, type: o.type || 'text', media: o.media || null };
    for (const id of await A.receive(w.d, [x])) await A.work(w.d, id);
    w.move(1000); return x;
  };
  w.phone = (i) => `92311000000${i}`;
  w.key = async (i) => (await w.d.q('select join_key from affiliate_coach.members where affiliate_id = $1', [i]))[0].join_key;
  w.join = async (i, lang = 'roman') => { await w.write(w.phone(i), `JOIN ${await w.key(i)}: Yes, send me Posheri affiliate tips and order news here on WhatsApp.`); if (lang) await w.write(w.phone(i), lang === 'en' ? 'English' : 'Roman Urdu', { button: 'lang:' + lang, type: 'interactive' }); };
  w.wakeOwner = async () => { await w.write(OWNER, 'ok'); w.sent.length = 0; };
  w.order = (id, aff, o = {}) => w.live(`insert into posheri.ai_affiliate_orders (order_id, affiliate_id, order_name, created_at, base_minor, status, delivered_at, flag) values ($1, $2, $3, $4, $5, $6, $7, $8)
    on conflict (order_id) do update set status = excluded.status, delivered_at = excluded.delivered_at`, [id, aff, o.name || '#' + id, o.created || w.clock, o.base ?? 526500, o.status || 'pending', o.delivered || null, o.flag || null]);
  w.parcel = (id, creator, title = 'Olive Bloom Kurta', handle = 'olive-bloom-kurta') => w.live('insert into posheri.ai_pr_packages (id, creator, product_title, product_handle, delivered_at) values ($1, $2, $3, $4, $5) on conflict (id) do nothing', [id, creator, title, handle, w.clock]);
  w.post = (id, owner, caption, daysAgo = 1) => w.live('insert into posheri.ai_collab_comments (media_id, permalink, owner, caption, posted_at) values ($1, $2, $3, $4, $5)', [id, 'https://www.instagram.com/reel/' + id + '/', owner, caption, new Date(w.clock.getTime() - daysAgo * 86400_000)]);
  /** She opens her call link and talks. The voice service is played by its documented format: the whole talk so far, with our key words. */
  w.call = async (i, link) => {
    const url = link ?? await A_offer(w, i), token = url.split('/call/')[1], r = await C.startCall(w.d, token);
    if (!r.ok) return r;
    const talk = [{ role: 'system', content: 'x' }, { role: 'assistant', content: r.say }], c = {
      ok: true, token, visit: r.visit, id: r.id, said: [r.say], talk, over: false,
      async turn(words, o = {}) {
        if (c.over) throw new Error('she speaks after the call has ended');
        if (o.cut !== undefined) talk[talk.length - 1] = { role: 'assistant', content: o.cut };
        const messages = words === null ? talk : [...talk, { role: 'user', content: words }];
        const x = readRequest({ messages, stream: true, elevenlabs_extra_body: { call: token, visit: r.visit } }), t = await C.takeTurn(w.d, x);
        const chunks = speak(t.say, t.ends).trim().split('\n\n'); assert(chunks.at(-1) === 'data: [DONE]', 'the stream must end');
        const got = chunks.slice(0, -1).map((l) => JSON.parse(l.slice(6)).choices[0].delta), text = got.map((g) => g.content || '').join('');
        if (o.replaced) { if (t.call) await C.settle(w.d, t.call, t.ends ? undefined : { visit: r.visit, place: x.place }); return { say: text, ends: t.ends }; } // the app cannot know yet that she will go on
        if (words !== null) talk.push({ role: 'user', content: words });
        if (text) talk.push({ role: 'assistant', content: text });
        c.over = got.some((g) => g.tool_calls?.[0]?.function.name === 'end_call'); c.said.push(text);
        if (t.call) await C.settle(w.d, t.call, c.over ? undefined : { visit: r.visit, place: x.place });
        w.move(9000); return { say: text, ends: c.over };
      },
    };
    w.move(9000); return c;
  };
  return w;
}
const assert = (ok, what) => { if (!ok) throw new Error(what); };
const A_offer = async (w, i) => C.offerCall(w.d, A.toMember((await w.d.q(`${A.MEMBER} where a.id = $1`, [i]))[0]));
export const pick = (o) => ({ answers: [], piece: null, numbers: false, call: false, smalltalk: false, ask: false, urgent: false, ...o });
export { A, C };
