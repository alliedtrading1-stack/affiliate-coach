/**
 * What the coach does with every message. Three promises are kept here, in code and not by the AI:
 * 1. An affiliate only ever receives an approved text, facts filled in from the shop's data, or Mirza's own words.
 * 2. Nothing goes out twice, and nothing goes out while the texts are not approved or Mirza has paused the agent.
 * 3. Whatever no approved text answers goes to Mirza, not to staff.
 */
import { randomBytes, createHash } from 'node:crypto';
import { FACTS, bonusRunning, bonusSales, callName, numbers, pkDate, pkHour, rs, type Order } from './facts.ts';
import { ADD, ANSWERS, ASK_LANG, BTN, FLOW, FORM_BUTTONS, FORM_EXAMPLES, formLang, GOOD, HER_NUMBERS, INVITE, JOIN_WORDS, NO_NAME, OWNER_FORM, SCORE, TASKS, TEMPLATES, UNKNOWN_SENDER, VERSION, WEEK, WEEK_VOICE, fill, fillNamed, oneLine, renderTemplate, type AnswerId, type Lang, type TemplateId, type Text } from './texts.ts';
import { herLink, linkMessage, findProducts, shortName, type Product } from './products.ts';
import { cleanPick, hideNumbers, type Pick, type Picker, type Suggester, type Turn } from './picker.ts';
import type { Button, FormDef, IdChange, Incoming, Payload, Person, StatusUpdate, WhatsApp } from './whatsapp.ts';
import { callsText, closeCalls, eveningSummary, offerCall, remindCalls, whoIsMissing, type Voice } from './call.ts';

export type Query = (sql: string, params?: unknown[]) => Promise<any[]>;
export type Deps = {
  q: Query; wa: WhatsApp; pick: Picker; suggest: Suggester; products: () => Promise<Product[]>; now: () => Date;
  /** Digits only, with country code. */
  ownerPhone: string; agentPhone: string;
  /** True once Mirza has approved this version of texts.ts. */
  approved: boolean;
  /** The weekly call. Missing until Mirza has heard and approved the voice: then no call is offered to anyone. */
  voice?: Voice;
  /** Writes a voice note down. */
  hear?: (audio: Blob) => Promise<string | null>;
  /** Reads an approved sentence in the chosen voice: the sound for a voice note. */
  speak?: (text: string, lang: Lang) => Promise<Blob>;
  /** Makes a one-time link to the page with all chats. */
  pageLink?: (code: string) => string;
  log?: (what: string, e: unknown) => void;
};
export type Member = {
  id: number; affiliate_id: number; username: string; /** Empty if we do not know what to call her. */ name: string; name_ur: string; asked_name: boolean; code: string; affiliate_status: string; follower_pct: number; fixed_rate_pct: number | null;
  join_key: string; lang: Lang | null; status: 'invited' | 'joined' | 'stopped'; wa_user_id: string | null; wa_phone: string | null; joined_at: Date | null; last_in_at: Date | null;
  /** Her first week: the last task sent, when, the highest task done, the task she was reminded of, when she was asked what is in the way. */
  week_day: number; task_sent_at: Date | null; task_done: number; nudged: number; silent_at: Date | null; mode: 'week' | 'monday';
};
type Outcome = 'sent' | 'duplicate' | 'failed' | 'unclear' | 'blocked';

const WINDOW_MS = 23.5 * 3600_000; // WhatsApp: 24 hours after her last message
const DAY_LIMIT = 40, STRANGERS_A_DAY = 50;
export const MEMBER = `select m.*, a.name, a.code, a.status as affiliate_status, a.follower_pct, a.fixed_rate_pct
  from affiliate_coach.members m join affiliate_coach.v_affiliates a on a.id = m.affiliate_id`;
export const toMember = (r: any): Member => ({ ...r, id: Number(r.id), affiliate_id: Number(r.affiliate_id), fixed_rate_pct: r.fixed_rate_pct === null ? null : Number(r.fixed_rate_pct), name: r.say_name || callName(r.name), name_ur: r.say_name_ur || r.say_name || callName(r.name) });
/** Her name for a form, which may not have an empty place. */
export const formName = (m: { name: string; lang: Lang | null }) => m.name || NO_NAME[m.lang || 'roman'];
/** The approved answer with her own followers' discount, or her own rate if she has one. */
export const answerText = (id: AnswerId, lang: Lang, m: { follower_pct: number; fixed_rate_pct: number | null }) => id === 'commission' && m.fixed_rate_pct !== null ? fill(FLOW.own_rate[lang], { pct: m.fixed_rate_pct }) : fill(ANSWERS[id][lang], { off: m.follower_pct });
const open = (last: Date | null | undefined, now: Date) => !!last && now.getTime() - new Date(last).getTime() < WINDOW_MS;

export async function setting(d: Deps, key: string) { return ((await d.q('select value from affiliate_coach.settings where key = $1', [key]))[0]?.value as string) ?? null; }
export async function setSetting(d: Deps, key: string, value: string) {
  await d.q('insert into affiliate_coach.settings (key, value, updated_at) values ($1, $2, $3) on conflict (key) do update set value = excluded.value, updated_at = excluded.updated_at', [key, value, d.now()]);
}
export const paused = async (d: Deps) => (await setting(d, 'paused')) === 'yes';

/* ---------- sending ---------- */

async function deliver(d: Deps, to: Person, row: { member: number | null; who: 'member' | 'owner' | 'unknown'; kind: string; body: string; source: string; dedupe: string; contextId?: string | null }, payload: Payload): Promise<Outcome> {
  // Claim first, send second: two copies of the app can never both send. Only a message that certainly did not go may be claimed again.
  const got = await d.q(`insert into affiliate_coach.messages (member_id, who, direction, kind, body, source, dedupe_key, context_id, status, at)
    values ($1, $2, 'out', $3, $4, $5, $6, $7, 'claimed', $8)
    on conflict (dedupe_key) do update set status = 'claimed', error = null, at = excluded.at, body = excluded.body, source = excluded.source where affiliate_coach.messages.status = 'failed' returning id`,
  [row.member, row.who, row.kind, row.body, row.source, row.dedupe, row.contextId ?? null, d.now()]);
  if (!got.length) return 'duplicate';
  const r = await d.wa.send(to, payload);
  if (r.ok) { await d.q(`update affiliate_coach.messages set status = 'sent', wa_id = $2 where id = $1`, [got[0].id, r.waId]); return 'sent'; }
  await d.q('update affiliate_coach.messages set status = $2, error = $3 where id = $1', [got[0].id, r.refused ? 'failed' : 'unclear', r.error]);
  return r.refused ? 'failed' : 'unclear';
}

type ToHer = { kind: string; dedupe: string; source?: string; buttons?: Button[] };
/** An answer to something she just wrote. Her window is open by definition. */
export async function reply(d: Deps, m: Member, body: string, o: ToHer): Promise<Outcome> {
  if (!d.approved || (await paused(d))) return 'blocked';
  const [n] = await d.q(`select count(*)::int as n from affiliate_coach.messages where member_id = $1 and direction = 'out' and at >= $2`, [m.id, new Date(d.now().getTime() - 24 * 3600_000)]);
  if (n.n >= DAY_LIMIT) { // two machines answering each other, or something is wrong
    await toOwner(d, `I stopped answering @${m.username} for today: ${DAY_LIMIT} messages in 24 hours. Write CHAT @${m.username} to see why.`, { kind: 'limit', dedupe: `limit:${m.id}:${pkDate(d.now())}` });
    return 'blocked';
  }
  return deliver(d, person(m), { member: m.id, who: 'member', kind: o.kind, body, source: o.source || 'texts ' + VERSION, dedupe: o.dedupe }, { kind: 'text', body, buttons: o.buttons });
}
/** Something we start: only to women who joined, free text inside her window, Meta's approved form outside it. */
export async function start(d: Deps, m: Member, id: TemplateId, params: string[], o: ToHer): Promise<Outcome> {
  if (m.status !== 'joined' || !d.approved || (await paused(d))) return 'blocked';
  const lang = m.lang || 'roman', p = params.map(oneLine), body = renderTemplate(id, lang, p);
  const payload: Payload = open(m.last_in_at, d.now()) ? { kind: 'text', body, buttons: o.buttons } : { kind: 'template', name: formName_(id, lang), language: formLang(lang), params: p, quick: o.buttons?.map((b) => b.id) };
  return deliver(d, person(m), { member: m.id, who: 'member', kind: o.kind, body, source: o.source || 'texts ' + VERSION, dedupe: o.dedupe }, payload);
}
/** The name of a form at Meta. */
export const formName_ = (id: TemplateId, lang: Lang) => `coach_${id}_${lang}_${VERSION}`;
const person = (m: Member): Person => ({ userId: m.wa_user_id, phone: m.wa_phone });

/** To Mirza. Outside his window he first gets a short note; what waits is shown as soon as he answers. */
export async function toOwner(d: Deps, body: string, o: { kind: string; dedupe: string; buttons?: Button[] }): Promise<{ outcome: Outcome | 'waiting'; waId: string | null }> {
  if (!open(asDate(await setting(d, 'owner_last_in')), d.now())) {
    // Questions and Monday messages wait in their own tables; every other note waits here.
    if (o.kind !== 'question' && o.kind !== 'round') await d.q(`insert into affiliate_coach.messages (who, direction, kind, body, source, dedupe_key, status, at) values ('owner', 'out', $1, $2, 'agent', $3, 'waiting', $4) on conflict (dedupe_key) do nothing`, [o.kind, body, o.dedupe, d.now()]);
    await nudgeOwner(d); return { outcome: 'waiting', waId: null };
  }
  const outcome = await deliver(d, await owner(d), { member: null, who: 'owner', kind: o.kind, body, source: 'agent', dedupe: o.dedupe }, { kind: 'text', body, buttons: o.buttons });
  const waId = (await d.q('select wa_id from affiliate_coach.messages where dedupe_key = $1', [o.dedupe]))[0]?.wa_id ?? null;
  return { outcome, waId };
}
/** Written into her chat: free words while her 24 hours are open, the approved form after that. */
export const write = (d: Deps, m: Member, body: string, o: ToHer) => open(m.last_in_at, d.now()) ? reply(d, m, body, o) : start(d, m, 'answer', [formName(m), body], o);
const asDate = (v: string | null) => (v ? new Date(v) : null);
const owner = async (d: Deps): Promise<Person> => ({ userId: await setting(d, 'owner_user_id'), phone: d.ownerPhone || null });
async function nudgeOwner(d: Deps) {
  const slot = Math.floor(d.now().getTime() / (3 * 3600_000)); // at most once in three hours
  const body = 'Affiliate coach: something is waiting for you. Reply OK to see it.';
  await deliver(d, await owner(d), { member: null, who: 'owner', kind: 'nudge', body, source: 'agent', dedupe: `nudge:${slot}` }, { kind: 'template', name: `coach_owner_${VERSION}`, language: 'en', params: ['something is waiting for you'] });
}

/* ---------- receiving ---------- */

/** Stores what came in. Returns the rows that still need work; everything already seen is dropped here. */
export async function receive(d: Deps, incoming: Incoming[]): Promise<number[]> {
  const todo: number[] = [];
  for (const x of incoming) {
    const who = await whoIs(d, x);
    if (who === 'owner') {
      const wasOpen = open(asDate(await setting(d, 'owner_last_in')), d.now());
      if (x.userId) await setSetting(d, 'owner_user_id', x.userId);
      const id = await store(d, x, null, 'owner', x.text);
      if (!id) continue;
      await setSetting(d, 'owner_last_in', x.at.toISOString());
      if (!wasOpen) await setSetting(d, 'owner_show', 'yes');
      todo.push(id);
    } else if (who) {
      const id = await store(d, x, who.id, 'member', hideNumbers(x.text).text); // account and card numbers are never kept
      if (!id) continue;
      await d.q('update affiliate_coach.members set last_in_at = greatest(coalesce(last_in_at, $2), $2), wa_user_id = coalesce($3, wa_user_id), wa_phone = coalesce($4, wa_phone) where id = $1', [who.id, x.at, x.userId, x.phone]);
      todo.push(id);
    } else await fromStranger(d, x);
  }
  return todo;
}
async function store(d: Deps, x: Incoming, member: number | null, who: string, body: string): Promise<number | null> {
  const r = await d.q(`insert into affiliate_coach.messages (member_id, who, direction, wa_id, kind, body, context_id, button, status, at, media) values ($1, $2, 'in', $3, $4, $5, $6, $7, 'new', $8, $9)
    on conflict (wa_id) do nothing returning id`, [member, who, x.waId, x.type, body, x.contextId, x.button, x.at, x.media ?? null]);
  return r.length ? Number(r[0].id) : null;
}
async function whoIs(d: Deps, x: Person): Promise<Member | 'owner' | null> {
  if ((x.phone && x.phone === d.ownerPhone) || (x.userId && x.userId === (await setting(d, 'owner_user_id')))) return 'owner';
  const r = await d.q(`${MEMBER} where (m.wa_user_id = $1 or m.wa_phone = $2) and m.status <> 'invited' limit 1`, [x.userId, x.phone]);
  return r[0] ? toMember(r[0]) : null;
}

/** Someone we do not know: her own invite opens the door, nothing else does. */
async function fromStranger(d: Deps, x: Incoming) {
  const key = x.text.match(/\bJOIN\s+([A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4})\b/i)?.[1]?.toUpperCase();
  const r = key ? await d.q(`${MEMBER} where m.join_key = $1`, [key]) : [];
  if (r[0] && r[0].status === 'invited' && r[0].affiliate_status !== 'ended') {
    // One key, one phone: the first use wins, even if two arrive at the same moment.
    const mine = await d.q(`update affiliate_coach.members set status = 'joined', joined_at = $2, last_in_at = $2, wa_user_id = $3, wa_phone = $4 where id = $1 and status = 'invited' returning id`, [r[0].id, x.at, x.userId, x.phone]);
    if (mine.length) {
      await store(d, x, Number(r[0].id), 'member', x.text);
      await d.q(`update affiliate_coach.messages set status = 'done' where wa_id = $1`, [x.waId]);
      const m = toMember((await d.q(`${MEMBER} where m.id = $1`, [r[0].id]))[0]);
      await reply(d, m, ASK_LANG, { kind: 'ask_lang', dedupe: `lang:${m.id}`, buttons: [{ id: 'lang:roman', title: 'Roman Urdu' }, { id: 'lang:en', title: 'English' }] });
      return;
    }
  }
  if (!(await store(d, x, null, 'unknown', '(not an affiliate chat; text not kept)'))) return;
  await d.q(`update affiliate_coach.messages set status = 'done' where wa_id = $1`, [x.waId]);
  const day = pkDate(d.now());
  const [today] = await d.q(`select count(*)::int as n from affiliate_coach.messages where kind = 'unknown_sender' and dedupe_key like $1`, ['unknown:%:' + day]);
  if (d.approved && today.n < STRANGERS_A_DAY && !(await paused(d))) {
    await deliver(d, x, { member: null, who: 'unknown', kind: 'unknown_sender', body: UNKNOWN_SENDER, source: 'texts ' + VERSION, dedupe: `unknown:${x.userId || x.phone}:${day}` }, { kind: 'text', body: UNKNOWN_SENDER });
  }
  if (r[0]) await toOwner(d, `Someone tried @${r[0].username}'s invite from a second phone. I did not let them in. If she changed her phone, tell Claude to make her a new invite.`, { kind: 'invite_reused', dedupe: `reused:${r[0].id}:${pkDate(d.now())}` });
}

export async function applyStatuses(d: Deps, list: StatusUpdate[]) {
  const rank: Record<string, number> = { sent: 1, delivered: 2, read: 3, failed: 4 };
  for (const s of list) {
    if (!rank[s.status]) continue;
    const r = await d.q(`select id, status from affiliate_coach.messages where wa_id = $1 and direction = 'out'`, [s.waId]);
    if (r[0] && (rank[s.status] > (rank[r[0].status] || 0))) await d.q('update affiliate_coach.messages set status = $2, error = coalesce($3, error) where id = $1', [r[0].id, s.status, s.error]);
  }
}
export async function applyIdChanges(d: Deps, list: IdChange[]) {
  for (const c of list) {
    await d.q('update affiliate_coach.members set wa_user_id = $2, wa_phone = $3 where wa_user_id = $1', [c.oldUserId, c.newUserId, c.phone]);
    if (c.oldUserId === (await setting(d, 'owner_user_id'))) await setSetting(d, 'owner_user_id', c.newUserId);
  }
}

/** Does the work for one stored message. Safe to run again: every reply carries the message's own number. */
export async function work(d: Deps, id: number) {
  const row = (await d.q(`update affiliate_coach.messages set status = 'working' where id = $1 and direction = 'in' and status in ('new', 'working') returning *`, [id]))[0];
  if (!row) return;
  try {
    if (row.media && !row.body) row.body = await writtenDown(d, row);
    if (row.who === 'owner') await fromOwner(d, row);
    else {
      const m = (await d.q(`${MEMBER} where m.id = $1`, [row.member_id]))[0];
      if (m) await fromMember(d, toMember(m), row);
    }
    await d.q(`update affiliate_coach.messages set status = 'done' where id = $1`, [id]);
  } catch (e) {
    d.log?.('work ' + id, e);
    await d.q('update affiliate_coach.messages set error = $2 where id = $1', [id, e instanceof Error ? e.message.slice(0, 300) : 'error']);
  }
}

/** A voice note becomes text once; from then on it is treated like a written message. */
async function writtenDown(d: Deps, row: any): Promise<string> {
  try {
    if (!d.hear || !d.wa.media) return '';
    const text = hideNumbers((await d.hear(await d.wa.media(row.media))) || '').text.slice(0, 3000);
    if (text) await d.q('update affiliate_coach.messages set body = $2 where id = $1', [row.id, text]);
    return text;
  } catch (e) { d.log?.('hear', e); return ''; }
}

/* ---------- an affiliate writes ---------- */

const STOP = /^\s*(stop|unsubscribe|band\s*(karo|karein|kar\s*dein|kar\s*do)|(?:میسج(?:ز)?\s*)?بند\s*(?:کرو|کریں|کر\s*دیں|کر\s*دو)|ا?سٹاپ)\s*[.!۔]*\s*$/i;
const START = /^\s*(start|shuru)\s*[.!]*\s*$/i;
const JOIN = /^\s*JOIN\s+[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}\b/i;
const HELLO = /^\W*(hi+|hello+|hey+|salam|slam|assalam|asalam|assalamu|asalamu|aoa|a\.o\.a)\b/i;

async function fromMember(d: Deps, m: Member, row: any) {
  const key = (n: string) => `re:${row.id}:${n}`;
  const text = String(row.body || '');
  if (row.kind === 'reaction' || row.kind === 'sticker') return;

  if (STOP.test(text)) { await d.q(`update affiliate_coach.members set status = 'stopped' where id = $1`, [m.id]); await reply(d, m, FLOW.stopped[m.lang || 'roman'], { kind: 'stopped', dedupe: key('stop') }); return; }
  if (m.status === 'joined' && m.lang && JOIN.test(text)) { await reply(d, m, fillNamed(FLOW.greet[m.lang], m.name), { kind: 'greet', dedupe: key('join') }); return; }
  if (m.status === 'stopped' && (START.test(text) || JOIN.test(text))) { await d.q(`update affiliate_coach.members set status = 'joined' where id = $1`, [m.id]); await reply(d, m, FLOW.started[m.lang || 'roman'], { kind: 'started', dedupe: key('start') }); return; }

  // Language first. A button decides; if she just starts writing, Roman Urdu it is, and her message is still answered.
  if (!m.lang) {
    const chosen: Lang | null = row.button === 'lang:en' || /^\W*english\W*$/i.test(text) ? 'en' : row.button === 'lang:roman' || /^\W*(roman\s*)?urdu\W*$/i.test(text) ? 'roman' : null;
    m.lang = chosen || 'roman';
    await d.q('update affiliate_coach.members set lang = $2 where id = $1', [m.id, m.lang]);
    await reply(d, m, fillNamed(FLOW.welcome[m.lang], m.name, { call: d.voice ? FLOW.welcome_call[m.lang] : '' }), { kind: 'welcome', dedupe: `welcome:${m.id}` });
    if (chosen && !m.name) { // nothing in her Instagram name tells us: ask her, once
      await d.q('update affiliate_coach.members set asked_name = true where id = $1', [m.id]);
      await reply(d, m, FLOW.ask_name[m.lang], { kind: 'ask_name', dedupe: `name:${m.id}` });
    }
    if (m.week_day < 1 && m.mode === 'week') await sendTask(d, m, 1); // the coach leads from the first minute
    if (chosen) return;
  } else if (row.button === 'lang:en' || row.button === 'lang:roman') {
    m.lang = row.button.slice(5) as Lang;
    await d.q('update affiliate_coach.members set lang = $2 where id = $1', [m.id, m.lang]);
    await reply(d, m, fillNamed(FLOW.greet[m.lang], m.name), { kind: 'greet', dedupe: key('lang') });
    return;
  }
  const lang = m.lang;

  if (await weekButton(d, m, lang, row, key)) return;

  if (!text.trim()) { await reply(d, m, (row.kind === 'audio' ? FLOW.voice_unclear : FLOW.please_type)[lang], { kind: row.kind === 'audio' ? 'voice_unclear' : 'please_type', dedupe: key('type') }); return; }
  if (m.asked_name && !m.name) { // her answer to "what shall I call you?": one to three plain words, else it is something else
    await d.q('update affiliate_coach.members set asked_name = false where id = $1', [m.id]);
    const name = nameIn(text);
    if (name) {
      await d.q('update affiliate_coach.members set say_name = $2 where id = $1', [m.id, name]);
      await reply(d, m, fill(FLOW.name_saved[lang], { name }), { kind: 'name_saved', dedupe: key('name') }); return;
    }
  }
  const hidden = text.includes('[number hidden]');
  if (hidden) await reply(d, m, FLOW.no_details_here[lang], { kind: 'no_details_here', dedupe: key('num') });

  const before = await history(d, m.id, Number(row.id));
  let pick: Pick;
  try { pick = cleanPick(await d.pick(text, before)); } catch (e) { d.log?.('pick', e); pick = cleanPick({ ask: true }); }

  const parts: string[] = [], kinds: string[] = [];
  for (const id of pick.answers) {
    if (id === 'bonus' && !bonusRunning(d.now())) { pick.ask = true; continue; }
    if (id === 'payhow' && hidden) continue; // she was just told
    parts.push(answerText(id, lang, m)); kinds.push(id);
  }
  const orders = pick.numbers || pick.piece ? await herOrders(d, m.affiliate_id) : [];
  if (pick.numbers) {
    const n = numbers(orders, m.fixed_rate_pct, d.now());
    parts.push(n.all ? fill(FLOW.numbers[lang], { delivered: n.delivered, pending: n.pending, earned: rs(n.earnedRs), pct: n.pct }) : FLOW.numbers_none[lang]); kinds.push('numbers');
  }
  if (pick.piece) {
    let msg: string | null = null;
    try { msg = linkMessage(findProducts(pick.piece, await d.products()), { code: m.code, follower_pct: m.follower_pct, pct: numbers(orders, m.fixed_rate_pct, d.now()).pct }, lang); } catch (e) { d.log?.('products', e); }
    if (msg) { parts.push(msg); kinds.push('link'); } else pick.ask = true;
  }
  if (pick.call) {
    const link = await offerCall(d, m);
    if (link) { parts.push(fill(FLOW.call_link[lang], { link })); kinds.push('call_link'); } else pick.ask = true; // no calls yet: Mirza sees that she wants to talk
  }

  if (pick.ask) {
    const first = await askOwner(d, m, text, before, pick.urgent);
    if (parts.length) parts.push(FLOW.hold_rest[lang]); else if (first) parts.push(FLOW.hold[lang]);
    kinds.push('hold');
  }
  if (parts.length) { await reply(d, m, parts.join('\n\n'), { kind: kinds.join('+'), dedupe: key('answer') }); return; }
  if (pick.smalltalk && HELLO.test(text)) { await reply(d, m, fillNamed(FLOW.greet[lang], m.name), { kind: 'greet', dedupe: key('answer') }); return; }
  if (pick.smalltalk && d.approved && !(await paused(d))) {
    await deliver(d, person(m), { member: m.id, who: 'member', kind: 'heart', body: '💕', source: 'texts ' + VERSION, dedupe: key('answer') }, { kind: 'reaction', emoji: '💕', messageId: row.wa_id });
  }
}

/** "Mera naam Sana hai" or "Sana" → "Sana". Anything longer, or with a question, is not an answer to "what shall I call you?". */
export function nameIn(text: string) {
  const t = text.normalize('NFKC').replace(/[\p{Extended_Pictographic}\u200d\ufe0f.!,]+/gu, ' ').trim();
  const w = (t.match(/^(?:(?:mera|my)\s+(?:naam|name)\s+(?:is\s+)?)?([A-Za-z]{2,20}(?:\s+[A-Za-z]{2,20})?)(?:\s+(?:hai|kehlein|keh\s+dein|bulayein))?$/i)?.[1] || '').split(/\s+/)[0];
  return w && !/^(yes|no|ok|okay|ji|jee|nahi|haan|kuch|koi|link|code|price|help|hello|hi|salam|stop|start|kya|kab|call)$/i.test(w) ? w[0].toUpperCase() + w.slice(1).toLowerCase() : '';
}

export async function history(d: Deps, memberId: number, beforeId: number): Promise<Turn[]> {
  const r = await d.q(`select direction, body from affiliate_coach.messages where member_id = $1 and id < $2 and kind <> 'heart' order by id desc limit 8`, [memberId, beforeId]);
  return r.reverse().map((x) => ({ from: x.direction === 'in' ? 'her' as const : 'us' as const, text: x.body }));
}
export async function herOrders(d: Deps, affiliateId: number): Promise<Order[]> {
  return (await d.q('select * from affiliate_coach.v_orders where affiliate_id = $1', [affiliateId]))
    .map((o) => ({ ...o, base_minor: Number(o.base_minor), created_at: new Date(o.created_at), delivered_at: o.delivered_at ? new Date(o.delivered_at) : null }));
}

/* ---------- questions for Mirza ---------- */

/** Returns true if this opened a new question (she then gets the "let me check" line once, not every time). */
export async function askOwner(d: Deps, m: Member, text: string, before: Turn[], urgent: boolean): Promise<boolean> {
  const add = await d.q(`update affiliate_coach.questions set question = question || E'\\n' || $2, suggestion = null, shown_at = null where member_id = $1 and status = 'open' returning id`, [m.id, text]);
  let id: number, isNew = false;
  if (add.length) id = Number(add[0].id);
  else { id = Number((await d.q('insert into affiliate_coach.questions (member_id, question, asked_at) values ($1, $2, $3) returning id', [m.id, text, d.now()]))[0].id); isNew = true; }
  let suggestion: string | null = null;
  try { suggestion = await d.suggest(text, before, m.lang || 'roman'); } catch (e) { d.log?.('suggest', e); }
  if (suggestion) await d.q('update affiliate_coach.questions set suggestion = $2 where id = $1', [id, suggestion]);
  await showQuestion(d, id, urgent);
  return isNew;
}
async function showQuestion(d: Deps, id: number, urgent = false) {
  const x = (await d.q(`select q.*, m.username, array_length(q.notice_wa_ids, 1) as shown_times from affiliate_coach.questions q join affiliate_coach.members m on m.id = q.member_id where q.id = $1 and q.status = 'open'`, [id]))[0];
  if (!x) return;
  const ready = x.suggestion && !/\[mirza/i.test(x.suggestion);
  const body = `${urgent ? '⚠️ URGENT. ' : ''}Question from @${x.username}:\n"${x.question.slice(0, 500)}"${x.suggestion ? `\n\nMy suggestion:\n${x.suggestion.slice(0, 350)}` : ''}\n\nReply to THIS message with your own words and I send them exactly as you write them.`;
  const buttons: Button[] = [...(ready ? [{ id: `q:${id}:send`, title: 'Send suggestion' }] : []), { id: `q:${id}:close`, title: 'No reply needed' }];
  const r = await toOwner(d, body.slice(0, 1024), { kind: 'question', dedupe: `question:${id}:${(x.shown_times || 0) + 1}`, buttons });
  if (r.waId) await d.q('update affiliate_coach.questions set shown_at = $2, notice_wa_ids = array_append(notice_wa_ids, $3) where id = $1', [id, d.now(), r.waId]);
}

async function answerQuestion(d: Deps, id: number, words: string, by: string): Promise<string> {
  // Close it first, so two taps can never send two answers.
  const x = (await d.q(`update affiliate_coach.questions set status = 'answered', answer = $2, answered_at = $3 where id = $1 and status = 'open' returning member_id`, [id, words, d.now()]))[0];
  if (!x) return 'That question is already closed. Nothing was sent.';
  const m = toMember((await d.q(`${MEMBER} where m.id = $1`, [x.member_id]))[0]);
  const o: ToHer = { kind: 'mirza', dedupe: `owner:${id}`, source: by };
  const lang = m.lang || 'roman';
  let r: Outcome;
  if (await paused(d)) r = 'blocked';
  else if (open(m.last_in_at, d.now())) r = await deliver(d, person(m), { member: m.id, who: 'member', kind: o.kind, body: words, source: by, dedupe: o.dedupe }, { kind: 'text', body: words });
  else {
    const p = [formName(m), oneLine(words).slice(0, 800)];
    r = await deliver(d, person(m), { member: m.id, who: 'member', kind: o.kind, body: renderTemplate('answer', lang, p), source: by, dedupe: o.dedupe }, { kind: 'template', name: `coach_answer_${lang}_${VERSION}`, language: formLang(lang), params: p });
  }
  if (r === 'sent') return `Sent to @${m.username}:\n"${words.slice(0, 700)}"`;
  if (r === 'unclear') return `WhatsApp did not confirm the message to @${m.username}. It may or may not have arrived. I will not send it again by myself.`;
  await d.q(`update affiliate_coach.questions set status = 'open', answered_at = null where id = $1 and not exists (select 1 from affiliate_coach.questions o where o.member_id = $2 and o.status = 'open')`, [id, m.id]);
  return r === 'blocked' ? 'The agent is paused, so nothing was sent. Write RESUME, then answer again.' : `WhatsApp refused the message to @${m.username}. The question stays open.`;
}

/* ---------- Mirza writes ---------- */

const HELP = 'Write:\nWAITING: what needs you\nSTATUS: today in numbers\nCALLS: this week\'s calls\nTASKS: each woman\'s first week\nFORMS: send the message forms to Meta, or see their status\nHEAR / HEAR EN: the seven tasks as voice notes; REDO 3 or REDO 3 EN records one again; VOICE OK switches them on\nCHAT @name: her last messages\nNAME @name Sana ثنا: what I call her, written and spoken\nPAGE: a link to all chats and calls\nPAUSE / RESUME: stop or start everything I send and say to affiliates';

async function fromOwner(d: Deps, row: any) {
  const say = (body: string, n = 'a', buttons?: Button[]) => toOwner(d, body.slice(0, buttons ? 1024 : 4000), { kind: 'to_mirza', dedupe: `own:${row.id}:${n}`, buttons });
  const text = String(row.body || '').trim();
  const b = String(row.button || '').split(':');

  if (b[0] === 'q' && b[2] === 'send') {
    const x = (await d.q(`select suggestion from affiliate_coach.questions where id = $1`, [Number(b[1])]))[0];
    await say(x?.suggestion ? await answerQuestion(d, Number(b[1]), x.suggestion, 'mirza (suggestion)') : 'There is no suggestion any more: she wrote again. See the newest notice.'); return;
  }
  if (b[0] === 'q' && b[2] === 'close') {
    const x = await d.q(`update affiliate_coach.questions set status = 'closed', answered_at = $2 where id = $1 and status = 'open' returning id`, [Number(b[1]), d.now()]);
    await say(x.length ? 'Closed. Nothing was sent.' : 'That question was already closed.'); return;
  }
  if (b[0] === 'w') { // "Yes, send" to a sentence he wrote without replying to a notice
    const words = (await d.q(`select body from affiliate_coach.messages where id = $1 and who = 'owner'`, [Number(b[2])]))[0]?.body;
    await say(b[1] === 'no' || !words ? 'Okay, nothing was sent.' : await answerQuestion(d, Number(b[1]), words, 'mirza')); return;
  }
  if (b[0] === 'r') { await say(await decideRound(d, b[1], b[2] === 'send')); return; }
  if (b[0] === 'c') { await say(b[2] === 'remind' ? await remindCalls(d, b[1]) : 'Okay, no reminder.'); return; }

  if ((await setting(d, 'owner_show')) === 'yes') { // his window had closed: show what waited
    await setSetting(d, 'owner_show', 'no');
    const n = await showWaiting(d);
    if (/^\W*(ok|okay|ji|yes|haan|show)\W*$/i.test(text)) { if (!n) await say('Nothing is waiting.'); return; }
  }
  if (row.context_id && text) {
    const x = (await d.q(`select id from affiliate_coach.questions where $1 = any(notice_wa_ids)`, [row.context_id]))[0];
    if (x) { await say(await answerQuestion(d, Number(x.id), text, 'mirza')); return; }
    const r = (await d.q(`select week::text as week from affiliate_coach.rounds where $1 = any(notice_wa_ids) and status in ('draft', 'shown')`, [row.context_id]))[0];
    if (r) { await d.q('update affiliate_coach.rounds set task = $2 where week = $1', [r.week, JSON.stringify({ roman: text, en: text })]); await showRound(d, r.week); return; }
  }
  const cmd = text.toUpperCase().replace(/[^A-Z@ ]/g, '').trim();
  if (cmd === 'PAUSE' || cmd === 'STOP') { await setSetting(d, 'paused', 'yes'); await say('Paused. Affiliates get nothing from me until you write RESUME. What they write is kept.'); return; }
  if (cmd === 'RESUME' || cmd === 'START') { await setSetting(d, 'paused', 'no'); await say('I am on again.'); return; }
  if (cmd === 'WAITING') { if (!(await showWaiting(d))) await say('Nothing is waiting.'); return; }
  if (cmd === 'STATUS') { await say(await statusText(d)); return; }
  if (cmd === 'PAGE') { await say(await pageText(d)); return; }
  if (cmd === 'CALLS') { await say(await callsText(d)); return; }
  if (cmd === 'TASKS') { await say(await tasksText(d)); return; }
  if (cmd === 'FORMS') { await say(await formsText(d)); return; }
  if (cmd === 'HEAR' || cmd === 'HEAR EN') { await say(await hearTasks(d, cmd === 'HEAR' ? 'roman' : 'en', row.id)); return; }
  const redo = text.trim().match(/^redo\s*([1-7])(\s*en)?[.!]?$/i);
  if (redo) { await say(await redoTask(d, Number(redo[1]), redo[2] ? 'en' : 'roman', row.id)); return; }
  if (cmd === 'VOICE OK') { await setSetting(d, 'tasks_voice', 'yes'); await say('The button Sun lein now sends the voice notes you heard.'); return; }
  const named = text.match(/^name\s+@?([\w.]+)\s+([A-Za-z]{2,20})(?:\s+([\u0600-\u06FF ]{2,20}))?$/i);
  if (named) {
    const who = await d.q('update affiliate_coach.members set say_name = $2, say_name_ur = $3 where lower(username) = lower($1) returning username', [named[1], named[2][0].toUpperCase() + named[2].slice(1), named[3]?.trim() || null]);
    await say(who.length ? `I call @${who[0].username} ${named[2]} from now on.${named[3] ? '' : ' If the voice says it wrongly on a call, add the name in Urdu letters.'}` : `I have no affiliate @${named[1]}.`); return;
  }
  const chat = text.match(/^chat\s+@?([\w.]+)$/i);
  if (chat) { await say(await chatText(d, chat[1])); return; }

  const openQ = await d.q(`select q.id, m.username from affiliate_coach.questions q join affiliate_coach.members m on m.id = q.member_id where q.status = 'open' order by q.id`);
  if (openQ.length === 1 && text.length > 3) {
    await say(`Send this to @${openQ[0].username}?\n"${text.slice(0, 800)}"`, 'ask', [{ id: `w:${openQ[0].id}:${row.id}`, title: 'Yes, send' }, { id: `w:no:${row.id}`, title: 'No' }]); return;
  }
  await say(openQ.length > 1 ? `${openQ.length} questions are open. Reply to the notice you mean, so I know who gets your answer. WAITING shows them again.` : HELP);
}

async function showWaiting(d: Deps) {
  const notes = await d.q(`update affiliate_coach.messages set status = 'claimed' where who = 'owner' and status = 'waiting' returning id, body`);
  for (const n of notes) {
    const r = await d.wa.send(await owner(d), { kind: 'text', body: n.body });
    await d.q('update affiliate_coach.messages set status = $2, wa_id = $3, error = $4 where id = $1', [n.id, r.ok ? 'sent' : r.refused ? 'failed' : 'unclear', r.ok ? r.waId : null, r.ok ? null : r.error]);
  }
  const qs = await d.q(`select id from affiliate_coach.questions where status = 'open' order by id`);
  for (const x of qs) await showQuestion(d, Number(x.id));
  const rs = await d.q(`select week::text as week from affiliate_coach.rounds where status in ('draft', 'shown')`);
  for (const r of rs) await showRound(d, r.week);
  return notes.length + qs.length + rs.length;
}
async function statusText(d: Deps) {
  const day = new Date(Date.parse(pkDate(d.now()) + 'T00:00:00+05:00'));
  const [a] = await d.q(`select count(*) filter (where status = 'joined')::int as joined, count(*) filter (where status = 'invited')::int as invited, count(*) filter (where status = 'stopped')::int as stopped from affiliate_coach.members`);
  const [t] = await d.q(`select count(*) filter (where direction = 'in')::int as came, count(distinct member_id) filter (where direction = 'in')::int as women, count(*) filter (where direction = 'out' and status in ('sent', 'delivered', 'read'))::int as went,
    count(*) filter (where direction = 'out' and status in ('failed', 'unclear'))::int as bad from affiliate_coach.messages where who = 'member' and at >= $1`, [day]);
  const [q] = await d.q(`select count(*)::int as n from affiliate_coach.questions where status = 'open'`);
  return `Joined ${a.joined}, invited ${a.invited}, stopped ${a.stopped}.\nToday: ${t.came} messages from ${t.women} women, ${t.went} sent by me${t.bad ? `, ${t.bad} NOT delivered` : ''}.${d.voice ? '\n' + (await callsText(d, true)) : ''}\nWaiting for you: ${q.n}.${(await paused(d)) ? '\nPAUSED: affiliates get nothing.' : ''}${d.approved ? '' : `\nTexts ${VERSION} are not approved yet: affiliates get nothing.`}`;
}
async function chatText(d: Deps, name: string) {
  const m = (await d.q('select id, username from affiliate_coach.members where lower(username) = lower($1)', [name]))[0];
  if (!m) return `I have no affiliate called @${name}.`;
  const r = (await d.q('select direction, body, source, at from affiliate_coach.messages where member_id = $1 order by id desc limit 10', [m.id])).reverse();
  if (!r.length) return `Nothing written with @${m.username} yet.`;
  return `@${m.username}, last ${r.length}:\n` + r.map((x) => `${x.direction === 'in' ? 'She' : /^mirza/.test(x.source || '') ? 'You' : 'Me'}: ${x.body.slice(0, 280)}`).join('\n\n');
}
async function pageText(d: Deps) {
  if (!d.pageLink) return 'The page is not set up.';
  const code = randomBytes(24).toString('base64url');
  await setSetting(d, 'page_code', `${code} ${d.now().getTime() + 10 * 60_000}`);
  return `All chats: ${d.pageLink(code)}\nThe link works once, for 10 minutes. Please don't pass it on.`;
}

/* ---------- Monday ---------- */

type Post = { affiliate_id: number; member_id: number | null; username: string; permalink: string; caption: string; posted_at: Date; parcel_at: Date | null };
const has = { size: /\b(height|qad|size|\d\s?['’]\s?\d{1,2}|\d(\.\d)?\s?(ft|feet|foot)|1\d\d\s?cm)\b/i, link: /comment\W+link/i, honest: /honest|review|sach/i };

/** Best seller of the week first; without a sale, the post that follows the guide best, not the same woman two weeks running. */
export function pickPost(posts: Post[], sales: Map<number, number>, last: string | null, now: Date, names: string[]) {
  const newest = [...posts].sort((a, b) => b.posted_at.getTime() - a.posted_at.getTime());
  const top = [...sales.entries()].sort((a, b) => b[1] - a[1]).find(([id, n]) => n > 0 && newest.some((p) => p.affiliate_id === id));
  const good = (p: Post): Array<keyof typeof GOOD> => [
    ...(has.size.test(p.caption) ? ['size' as const] : []), ...(has.link.test(p.caption) ? ['link' as const] : []), ...(has.honest.test(p.caption) ? ['honest' as const] : []),
    ...(names.some((n) => p.caption.toLowerCase().includes(n.toLowerCase())) ? ['named' as const] : []),
    ...(p.parcel_at && p.posted_at.getTime() - p.parcel_at.getTime() < 2 * 86400_000 ? ['quick' as const] : []),
  ];
  const weight = (p: Post) => { const g = good(p); return (g.includes('size') ? 3 : 0) + (g.includes('link') ? 3 : 0) + g.length; };
  let post: Post | undefined, why = '';
  if (top) { post = newest.find((p) => p.affiliate_id === top[0]); why = `${top[1]} order${top[1] === 1 ? '' : 's'} with her code in the last 7 days`; }
  else {
    const week = newest.filter((p) => now.getTime() - p.posted_at.getTime() < 14 * 86400_000);
    const pool = week.some((p) => p.username !== last) ? week.filter((p) => p.username !== last) : week;
    post = [...pool].sort((a, b) => weight(b) - weight(a) || b.posted_at.getTime() - a.posted_at.getTime())[0];
    why = 'nobody has sold in the last 7 days; this post follows the guide best';
  }
  if (!post) return null;
  const g: Array<keyof typeof GOOD> = top ? ['sold', ...good(post)] : good(post);
  return { post, why, good: g.length ? g.slice(0, 3) : (['named'] as Array<keyof typeof GOOD>), sure: g.length > 0, add: (!g.includes('link') ? 'link' : !g.includes('size') ? 'size' : 'reply') as keyof typeof ADD };
}
/** The Monday of this week in Pakistan. */
export const mondayOf = (now: Date) => { const d = new Date(pkDate(now) + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return d.toISOString().slice(0, 10); };

export async function prepareMonday(d: Deps) {
  const week = mondayOf(d.now());
  if ((await d.q('select 1 from affiliate_coach.rounds where week = $1', [week])).length) return;
  const posts = (await d.q(`select p.*, m.id as member_id, (select max(x.delivered_at) from affiliate_coach.v_parcels x where x.affiliate_id = p.affiliate_id and x.delivered_at <= p.posted_at + interval '1 day') as parcel_at
    from affiliate_coach.v_posts p left join affiliate_coach.members m on m.affiliate_id = p.affiliate_id where p.posted_at > $1`, [new Date(d.now().getTime() - 60 * 86400_000)]))
    .map((p) => ({ ...p, affiliate_id: Number(p.affiliate_id), posted_at: new Date(p.posted_at), parcel_at: p.parcel_at ? new Date(p.parcel_at) : null }));
  const sold = await d.q(`select affiliate_id, count(*)::int as n from affiliate_coach.v_orders where status <> 'void' and not on_hold and created_at > $1 group by affiliate_id`, [new Date(d.now().getTime() - 7 * 86400_000)]);
  const last = (await d.q(`select post_username from affiliate_coach.rounds where status = 'sent' order by week desc limit 1`))[0]?.post_username ?? null;
  let names: string[] = [];
  try { names = (await d.products()).map((p) => shortName(p.title)); } catch (e) { d.log?.('products', e); }
  const c = pickPost(posts, new Map(sold.map((s) => [Number(s.affiliate_id), s.n])), last, d.now(), names);
  if (!c || !c.sure) {
    await toOwner(d, c ? `This week's newest affiliate post is by @${c.post.username}: ${c.post.permalink}\nIts caption gives me nothing I could honestly praise, so there is no Monday message.` : 'No affiliate has posted in the last 14 days, so there is no Monday message this week.', { kind: 'no_round', dedupe: `noround:${week}` });
    return;
  }
  const n = (await d.q('select count(*)::int as n from affiliate_coach.rounds'))[0].n as number;
  await d.q(`insert into affiliate_coach.rounds (week, post_member, post_username, permalink, why, good, add_line, task) values ($1, $2, $3, $4, $5, $6, $7, $8) on conflict (week) do nothing`,
    [week, c.post.member_id, c.post.username, c.post.permalink, c.why, c.good, c.add, JSON.stringify(TASKS[n % TASKS.length])]);
  await showRound(d, week);
}
async function roundParams(d: Deps, r: any, m: Member): Promise<string[]> {
  const lang = m.lang || 'roman', n = numbers(await herOrders(d, m.affiliate_id), m.fixed_rate_pct, d.now());
  const pickText = (t: Text) => t[lang];
  return [formName(m), '@' + r.post_username, r.permalink, r.good.map((g: keyof typeof GOOD) => pickText(GOOD[g])).join(', '), pickText(ADD[r.add_line as keyof typeof ADD]),
    n.all ? fill(pickText(HER_NUMBERS.some), { delivered: n.delivered, pending: n.pending }) : pickText(HER_NUMBERS.none), await scoreLine(d, m.affiliate_id, lang), String(r.task[lang])];
}
/** Where she stands this month among the active affiliates, by orders with her code. Numbers only. */
export async function scoreLine(d: Deps, affiliateId: number, lang: Lang): Promise<string> {
  const rows = await d.q(`select a.id, (select count(*)::int from affiliate_coach.v_orders o where o.affiliate_id = a.id and o.status <> 'void' and not o.on_hold
    and to_char(o.created_at at time zone 'Asia/Karachi', 'YYYY-MM') = $1) as n from affiliate_coach.v_affiliates a where a.status = 'active'`, [pkDate(d.now()).slice(0, 7)]);
  const mine = Number(rows.find((r) => Number(r.id) === affiliateId)?.n ?? 0), top = Math.max(0, ...rows.map((r) => Number(r.n)));
  if (!top) return SCORE.none[lang];
  const rank = 1 + rows.filter((r) => Number(r.n) > mine).length;
  return fill(SCORE.some[lang], { rank, n: rows.length, top, mine }) + (mine === 0 && bonusRunning(d.now()) ? ' ' + SCORE.gap[lang] : '');
}
export const roundOf = async (d: Deps, week: string) => { const r = (await d.q('select *, week::text as week from affiliate_coach.rounds where week = $1', [week]))[0]; if (r && typeof r.task === 'string') r.task = JSON.parse(r.task); return r; };
export const receivers = async (d: Deps) => (await d.q(`${MEMBER} where m.status = 'joined' and a.status = 'active' order by m.id`)).map(toMember);

async function showRound(d: Deps, week: string) {
  const r = await roundOf(d, week), all = await receivers(d);
  const sample = all[0] ?? ({ name: 'Maham', lang: 'roman', affiliate_id: -1, fixed_rate_pct: null } as Member);
  const id = d.voice ? 'monday_call' : 'monday', params = [...(await roundParams(d, r, sample)), ...(d.voice ? ['[her own call link]'] : [])].map(oneLine);
  const body = `Monday message, ready for your OK. It goes to ${all.length} women, each with her own name and numbers.${d.voice ? ' With it I open this week\'s calls.' : ''}\nWhy this post: ${r.why}.\n\n${renderTemplate(id, sample.lang || 'roman', params)}\n\nAnother task? Reply to THIS message with the task.`;
  const x = await toOwner(d, body.slice(0, 1024), { kind: 'round', dedupe: `round:${week}:${(r.notice_wa_ids?.length || 0) + 1}`, buttons: [{ id: `r:${week}:send`, title: 'Send to all' }, { id: `r:${week}:skip`, title: 'Skip this week' }] });
  if (x.waId) await d.q(`update affiliate_coach.rounds set status = 'shown', notice_wa_ids = array_append(notice_wa_ids, $2) where week = $1`, [week, x.waId]);
}
async function decideRound(d: Deps, week: string, send: boolean): Promise<string> {
  const x = await d.q(`update affiliate_coach.rounds set status = $2, approved_at = $3 where week = $1 and status in ('draft', 'shown') returning week`, [week, send ? 'approved' : 'skipped', d.now()]);
  if (!x.length) return 'That Monday message was already decided. Nothing was sent.';
  if (!send) return 'Skipped. Nobody gets a Monday message this week.';
  if (!inHours(d.now())) return 'Approved. It goes out at 10 in the morning.';
  return sendRounds(d);
}
const inHours = (now: Date) => pkHour(now) >= 10 && pkHour(now) < 21;

export async function sendRounds(d: Deps): Promise<string> {
  const week = (await d.q(`select week::text as week from affiliate_coach.rounds where status = 'approved' order by week desc limit 1`))[0]?.week;
  if (!week) return 'No Monday message is waiting.';
  if (await paused(d)) return 'Approved, but the agent is paused. Write RESUME and it goes out.';
  if (!d.approved) return `Approved, but the texts (${VERSION}) are not approved yet, so nothing was sent.`;
  const r = await roundOf(d, week), count: Record<Outcome, number> = { sent: 0, duplicate: 0, failed: 0, unclear: 0, blocked: 0 };
  for (const m of await receivers(d)) {
    const link = await offerCall(d, m, week), p = await roundParams(d, r, m);
    count[await start(d, m, link ? 'monday_call' : 'monday', link ? [...p, link] : p, { kind: 'monday', dedupe: `monday:${week}:${m.id}` })]++;
  }
  await d.q(`update affiliate_coach.rounds set status = 'sent' where week = $1`, [week]);
  return `Monday message sent to ${count.sent} women.${count.failed ? ` WhatsApp refused ${count.failed}.` : ''}${count.unclear ? ` ${count.unclear} not confirmed; I do not repeat those.` : ''}`;
}

/* ---------- news about her parcel and orders ---------- */

export async function news(d: Deps) {
  const since = new Date(d.now().getTime() - 5 * 86400_000); // old news stays unsaid
  for (const m of await receivers(d)) {
    const from = m.joined_at && new Date(m.joined_at) > since ? new Date(m.joined_at) : since;
    for (const p of await d.q('select * from affiliate_coach.v_parcels where affiliate_id = $1 and delivered_at >= $2', [m.affiliate_id, from])) {
      const custom = !p.product_handle || /^(multi|custom)-/.test(p.product_handle);
      await start(d, m, 'parcel', [formName(m), p.product_title, herLink(m.code, custom ? null : p.product_handle)], { kind: 'parcel', dedupe: `parcel:${p.id}` });
    }
    for (const p of await d.q('select media_id from affiliate_coach.v_posts where affiliate_id = $1 and posted_at >= $2', [m.affiliate_id, from])) {
      await start(d, m, 'posted', [formName(m), herLink(m.code)], { kind: 'posted', dedupe: `posted:${p.media_id}` });
    }
    const all = await herOrders(d, m.affiliate_id), good = all.filter((o) => !o.on_hold && o.status !== 'void');
    const forBonus = bonusSales(all);
    for (const o of good) {
      const pct = numbers(all, m.fixed_rate_pct, o.delivered_at && o.status === 'delivered' ? o.delivered_at : d.now()).pct, pay = (o.base_minor / 100) * (pct / 100);
      if (o.status === 'delivered' && o.delivered_at && o.delivered_at >= from) {
        const place = forBonus.findIndex((x) => x.order_id === o.order_id) + 1, b = FACTS.bonus;
        const extra = place === 1 ? b.firstRs : place === 3 ? b.thirdRs : 0;
        await start(d, m, 'order_delivered', [formName(m), o.order_name || '', extra ? `${rs(pay)} + ${rs(extra)} January bonus` : rs(pay)], { kind: 'order_delivered', dedupe: `delivered:${o.order_id}` });
      } else if (o.status === 'pending' && o.created_at >= from) {
        await start(d, m, 'order_new', [formName(m), o.order_name || '', rs(pay)], { kind: 'order_new', dedupe: `order:${o.order_id}` });
      }
    }
  }
}

/* ---------- her first week: the coach leads ---------- */

const SILENT_MS = 40 * 3600_000, GIVE_UP_MS = 5 * 86400_000, NUDGE_AFTER_MS = 6 * 3600_000, VOICE_FRESH_MS = 20 * 86400_000;
const DONE = /^\W*(ho\s*gaya|hogaya|ho\s*gya|done|kar\s*(liya|diya|li|di))\W*$/i;
const taskId = (n: number) => ('task' + n) as TemplateId;
const taskParams = (n: number, m: { code: string }) => (n === 1 ? [m.code] : []);
/** The task without "Aaj ka kaam (n/7): ". */
export const taskBody = (n: number, lang: Lang, m: { code: string }) => renderTemplate(taskId(n), lang, taskParams(n, m)).replace(/^[^:]*:\s*/, '');
const buttons = (lang: Lang, list: Array<[keyof typeof BTN, string]>): Button[] => list.map(([k, id]) => ({ id, title: BTN[k][lang] }));
const taskButtons = (n: number, lang: Lang) => buttons(lang, [['done', `t:done:${n}`], ['hear', `t:hear:${n}`], ['call', 't:call']]);
const col = (c: string) => `update affiliate_coach.members set ${c} where id = $1`;

/** One task, with its three buttons. WhatsApp's refusal (a form not approved yet) is tried again the next day, not every ten minutes. */
export async function sendTask(d: Deps, m: Member, n: number): Promise<Outcome> {
  const r = await start(d, m, taskId(n), taskParams(n, m), { kind: 'task', dedupe: `task:${m.id}:${n}`, buttons: taskButtons(n, m.lang || 'roman') });
  if (r === 'sent' || r === 'unclear' || r === 'duplicate') await d.q(col('week_day = greatest(week_day, $2), task_sent_at = $3'), [m.id, n, d.now()]);
  else if (r === 'failed') {
    await d.q(col('task_sent_at = $2, nudged = week_day'), [m.id, d.now()]); // and no reminder tonight for yesterday's task
    await toOwner(d, `WhatsApp refused today's task for @${m.username}. Most likely Meta has not approved the form yet: write FORMS to see. I try again tomorrow.`, { kind: 'task_refused', dedupe: `taskfail:${pkDate(d.now())}` });
  }
  return r;
}
/** Tasks 5 to 7 need the piece in her hands; a woman who has already posted goes straight to the last one. */
async function nextTask(d: Deps, m: Member): Promise<number | 'wait' | 'over'> {
  let n = m.week_day + 1;
  if (n > 7) return 'over';
  if (n >= 5) {
    const posted = (await d.q('select 1 from affiliate_coach.v_posts where affiliate_id = $1 limit 1', [m.affiliate_id])).length > 0;
    if (posted) n = 7;
    else if (!(await d.q('select 1 from affiliate_coach.v_parcels where affiliate_id = $1 and delivered_at is not null limit 1', [m.affiliate_id])).length) return 'wait';
  }
  return n;
}
/** Each morning the next task; the same evening one reminder; after two silent days one question; after that, Mondays only. */
export async function weekTasks(d: Deps) {
  if (!d.approved || (await paused(d)) || !inHours(d.now())) return;
  const now = d.now(), today = pkDate(now);
  for (const m of await receivers(d)) {
    if (m.mode !== 'week' || !m.lang || m.week_day < 1 || !m.task_sent_at) continue;
    const lang = m.lang, sent = new Date(m.task_sent_at), lastIn = m.last_in_at ? new Date(m.last_in_at) : sent, quiet = lastIn <= sent;
    if (m.silent_at) {
      if (lastIn <= new Date(m.silent_at)) { if (now.getTime() - new Date(m.silent_at).getTime() > GIVE_UP_MS) await d.q(col(`mode = 'monday'`), [m.id]); continue; }
      await d.q(col('silent_at = null, task_sent_at = $2, nudged = week_day'), [m.id, now]); // she answered: her tasks go on tomorrow morning, with no reminder for the old one
      continue;
    }
    if (pkDate(sent) === today) {
      if (pkHour(now) >= 19 && quiet && m.task_done < m.week_day && m.nudged < m.week_day && now.getTime() - sent.getTime() >= NUDGE_AFTER_MS) {
        await d.q(col('nudged = $2'), [m.id, m.week_day]);
        await start(d, m, 'evening', [formName(m), taskBody(m.week_day, lang, m)], { kind: 'evening', dedupe: `evening:${m.id}:${m.week_day}` });
      }
      continue;
    }
    if (now.getTime() - lastIn.getTime() >= SILENT_MS) {
      await d.q(col('silent_at = $2'), [m.id, now]);
      await start(d, m, 'silent', [formName(m)], { kind: 'silent', dedupe: `silent:${m.id}:${m.week_day}`, buttons: buttons(lang, [['time', 's:time'], ['unclear', 's:unclear'], ['parcel', 's:parcel']]) });
      continue;
    }
    if (pkHour(now) >= 13) continue; // a new task belongs to the morning
    const n = await nextTask(d, m);
    if (n === 'over') await d.q(col(`mode = 'monday'`), [m.id]);
    else if (n !== 'wait') await sendTask(d, m, n);
  }
}
/** What she taps under a task or under the question, and "ho gaya" written out. True if that was all she meant. */
async function weekButton(d: Deps, m: Member, lang: Lang, row: any, key: (n: string) => string): Promise<boolean> {
  const b = String(row.button || '').split(':'), text = String(row.body || '');
  const typedDone = !row.button && m.week_day > 0 && m.task_done < m.week_day && DONE.test(text);
  if (b[0] === 't' && b[1] === 'done' || typedDone) {
    const n = Math.min(Math.max(Number(b[2]) || m.week_day, 1), Math.max(m.week_day, 1));
    await d.q(col('task_done = greatest(task_done, $2)'), [m.id, n]);
    await reply(d, m, fillNamed((n >= 7 ? WEEK.week_done : WEEK.task_done)[lang], m.name), { kind: n >= 7 ? 'week_done' : 'task_done', dedupe: key('done') });
    return true;
  }
  if (b[0] === 't' && b[1] === 'hear') {
    const n = Math.min(Math.max(Number(b[2]) || m.week_day || 1, 1), 7);
    let mediaId: string | null = null;
    try { if ((await setting(d, 'tasks_voice')) === 'yes') mediaId = await taskVoice(d, n, lang); } catch (e) { d.log?.('task voice', e); }
    if (mediaId && d.approved && !(await paused(d))) await deliver(d, person(m), { member: m.id, who: 'member', kind: 'task_voice', body: voiceWords(n, lang), source: 'texts ' + VERSION, dedupe: key('hear') }, { kind: 'audio', mediaId, body: voiceWords(n, lang) });
    else await reply(d, m, renderTemplate(taskId(n), lang, taskParams(n, m)), { kind: 'task', dedupe: key('hear'), buttons: taskButtons(n, lang) }); // no sound yet: the task in writing
    return true;
  }
  if (b[0] === 't' && b[1] === 'call') {
    const link = await offerCall(d, m);
    if (link) await reply(d, m, fill(FLOW.call_link[lang], { link }), { kind: 'call_link', dedupe: key('call') });
    else { const first = await askOwner(d, m, 'She tapped "Call karein" under a task. Calls are not switched on.', [], false); if (first) await reply(d, m, FLOW.hold[lang], { kind: 'hold', dedupe: key('call') }); }
    return true;
  }
  if (b[0] === 's' && b[1] === 'time') { await reply(d, m, fill(WEEK.why_time[lang], { task: taskBody(Math.max(m.week_day, 1), lang, m) }), { kind: 'why_time', dedupe: key('why') }); return true; }
  if (b[0] === 's' && b[1] === 'unclear') {
    const n = Math.max(m.week_day, 1);
    await reply(d, m, WEEK.why_unclear[lang], { kind: 'why_unclear', dedupe: key('why'), buttons: buttons(lang, [['hear', `t:hear:${n}`], ['call', 't:call']]) }); return true;
  }
  if (b[0] === 's' && b[1] === 'parcel') {
    const first = await askOwner(d, m, 'She says her parcel or the size is in the way of her task.', await history(d, m.id, Number(row.id)), false);
    if (first) await reply(d, m, FLOW.hold[lang], { kind: 'hold', dedupe: key('why') });
    return true;
  }
  return false;
}
const voiceWords = (n: number, lang: Lang) => WEEK_VOICE[n - 1][lang === 'en' ? 'en' : 'ur'];
/**
 * The sound of one task at WhatsApp. It is recorded once and the recording itself is kept, because the voice never says a sentence
 * the same way twice: what Mirza heard and approved is what every woman hears, also after WhatsApp has forgotten the file and it is
 * handed over again. Only REDO, or a changed sentence, makes a new recording.
 */
export async function taskVoice(d: Deps, n: number, lang: Lang, redo = false): Promise<string | null> {
  if (!d.speak || !d.wa.upload) return null;
  const words = voiceWords(n, lang), k = `voice:${VERSION}:task${n}:${lang}:${createHash('sha256').update(words).digest('hex').slice(0, 8)}`, [id, at] = String((await setting(d, k)) || '').split(' ');
  if (!redo && id && d.now().getTime() - Number(at) < VOICE_FRESH_MS) return id;
  const kept = redo ? null : await setting(d, 'file:' + k);
  const file = kept ? new Blob([Buffer.from(kept, 'base64')], { type: 'audio/mpeg' }) : await d.speak(words, lang);
  if (!kept) await setSetting(d, 'file:' + k, Buffer.from(await file.arrayBuffer()).toString('base64'));
  const fresh = await d.wa.upload(file, 'audio/mpeg');
  await setSetting(d, k, `${fresh} ${d.now().getTime()}`);
  return fresh;
}
/** One task recorded again, when the voice got a word wrong: Mirza hears the new take at once. */
async function redoTask(d: Deps, n: number, lang: Lang, rowId: number): Promise<string> {
  if (!d.speak || !d.wa.upload) return 'Voice notes are not set up: the setting VOICE_NOTE_VOICE is missing.';
  const name = `task ${n} in ${lang === 'en' ? 'English' : 'Urdu'}`, again = `REDO ${n}${lang === 'en' ? ' EN' : ''}`;
  try {
    const mediaId = await taskVoice(d, n, lang, true);
    if (mediaId && (await deliver(d, await owner(d), { member: null, who: 'owner', kind: 'task_voice', body: voiceWords(n, lang), source: 'agent', dedupe: `redo:${rowId}` }, { kind: 'audio', mediaId, body: voiceWords(n, lang) })) === 'sent') return `That is a new recording of ${name}. It replaces the old one. Not right yet? Write ${again} for another.`;
  } catch (e) { d.log?.('redo task', e); }
  return `I could not record ${name} again. Tell Claude.`;
}
/** Mirza hears the seven voice notes before any woman does. */
async function hearTasks(d: Deps, lang: Lang, rowId: number): Promise<string> {
  if (!d.speak || !d.wa.upload) return 'Voice notes are not set up: the setting VOICE_NOTE_VOICE is missing.';
  let n = 0;
  for (let i = 1; i <= 7; i++) {
    try {
      const mediaId = await taskVoice(d, i, lang);
      if (mediaId && (await deliver(d, await owner(d), { member: null, who: 'owner', kind: 'task_voice', body: voiceWords(i, lang), source: 'agent', dedupe: `hear:${rowId}:${i}` }, { kind: 'audio', mediaId, body: voiceWords(i, lang) })) === 'sent') n++;
    } catch (e) { d.log?.('hear tasks', e); }
  }
  return n === 7 ? `Those are the seven tasks in ${lang === 'en' ? 'English' : 'Urdu'}. If they sound right, write VOICE OK and the button Sun lein sends them. Until then it sends the task in writing.` : `I could make ${n} of 7 voice notes. Tell Claude.`;
}
async function tasksText(d: Deps): Promise<string> {
  const all = await receivers(d);
  if (!all.length) return 'Nobody has joined yet.';
  return all.map((m) => `@${m.username}: ${m.mode === 'monday' ? (m.week_day >= 7 ? 'first week over' : `stopped at task ${m.week_day}, Mondays only`) : `task ${m.week_day}/7`}, done ${m.task_done}${m.silent_at ? ', SILENT, asked what is in the way' : ''}`).join('\n').slice(0, 3800);
}

/* ---------- the message forms at Meta ---------- */

/** Every form of this version, as Meta wants it. */
export function formDefs(): FormDef[] {
  const out: FormDef[] = [{ name: `coach_owner_${VERSION}`, language: 'en', category: 'UTILITY', body: OWNER_FORM, examples: ['something is waiting for you'], buttons: [] }];
  for (const id of Object.keys(TEMPLATES) as TemplateId[]) for (const lang of ['roman', 'en'] as Lang[]) {
    out.push({ name: formName_(id, lang), language: formLang(lang), category: TEMPLATES[id].category, body: TEMPLATES[id][lang], examples: FORM_EXAMPLES[id].map((e) => (typeof e === 'string' ? e : e[lang])), buttons: (FORM_BUTTONS[id] || []).map((k) => BTN[k][lang]) });
  }
  return out;
}
/** Sends the forms Meta does not have yet, then says where each one stands. */
/** Forms go to Meta five at a time, and for 40 seconds at most: 35 one after the other took longer than the app may run (2 Jan 2027). What is left goes with the next FORMS. */
export async function formsText(d: Deps, budgetMs = 40_000): Promise<string> {
  if (!d.wa.forms) return 'The forms are not set up: the setting WHATSAPP_ACCOUNT_ID is missing.';
  const want = formDefs();
  let have: Array<{ name: string; status: string }>;
  try { have = await d.wa.forms.list(); } catch (e) { d.log?.('forms', e); return 'Meta did not give me the list of forms. Try again in a minute.'; }
  const failed: string[] = [];
  let sent = 0;
  const missing = want.filter((f) => !have.some((h) => h.name === f.name)), began = Date.now(), forms = d.wa.forms;
  let left = 0;
  for (let i = 0; i < missing.length; i += 5) {
    if (i > 0 && Date.now() - began >= budgetMs) { left = missing.length - i; break; }
    const batch = missing.slice(i, i + 5), rs = await Promise.all(batch.map((f) => forms.submit(f)));
    rs.forEach((r, k) => { if (r.ok) { sent++; have.push({ name: batch[k].name, status: 'PENDING' }); } else failed.push(`${batch[k].name}: ${r.error}`); });
  }
  const mine = have.filter((h) => want.some((f) => f.name === h.name)), count = (s: RegExp) => mine.filter((h) => s.test(h.status)).length;
  const bad = mine.filter((h) => /REJECT|DISABLED|PAUSED/i.test(h.status)).map((h) => h.name.replace(/^coach_/, ''));
  return [`Forms for ${VERSION}: ${want.length} in all.${sent ? ` Sent to Meta just now: ${sent}.` : ''}`, `Approved ${count(/APPROVED/i)}, in review ${count(/PENDING|REVIEW/i)}, rejected ${bad.length}.`,
    bad.length ? 'Rejected: ' + bad.join(', ') : '', failed.length ? 'Meta did not take: ' + failed.slice(0, 5).join(' | ') : '', left ? `Still to send: ${left}. Write FORMS again and I send them.` : 'Write FORMS again to see the latest.'].filter(Boolean).join('\n').slice(0, 3800);
}

/* ---------- every ten minutes ---------- */

/** New affiliates get their own invite key; someone whose affiliation ended gets no more messages. */
export async function syncMembers(d: Deps) {
  const fresh = await d.q(`select a.id, a.username from affiliate_coach.v_affiliates a left join affiliate_coach.members m on m.affiliate_id = a.id where m.id is null and a.status <> 'ended'`);
  for (const a of fresh) await d.q('insert into affiliate_coach.members (affiliate_id, username, join_key, created_at) values ($1, $2, $3, $4) on conflict (affiliate_id) do nothing', [a.id, a.username, newKey(), d.now()]);
  await d.q(`update affiliate_coach.members m set status = 'stopped' from affiliate_coach.v_affiliates a where a.id = m.affiliate_id and a.status = 'ended' and m.status <> 'stopped'`);
  await d.q(`update affiliate_coach.members m set username = a.username from affiliate_coach.v_affiliates a where a.id = m.affiliate_id and a.username <> m.username`);
}
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no 0/O, 1/I/L
export const newKey = () => { const b = randomBytes(12); return Array.from(b, (x, i) => (i && i % 4 === 0 ? '-' : '') + LETTERS[x % LETTERS.length]).join(''); };
export const inviteLink = (agentPhone: string, key: string) => `https://wa.me/${agentPhone}?text=${encodeURIComponent(fill(JOIN_WORDS, { key }))}`;
/** The ready invite for each woman who has not joined yet. Shown to Mirza only; Claude puts them into the Instagram chats on his word. */
export async function invites(d: Deps) {
  return (await d.q(`${MEMBER} where a.status = 'active' order by m.status = 'joined', m.id`)).map(toMember).map((m) => {
    const link = inviteLink(d.agentPhone, m.join_key), t = (lang: Lang) => fillNamed(INVITE[lang], m.name, { link });
    return { username: m.username, status: m.status, roman: m.status === 'invited' ? t('roman') : null, en: m.status === 'invited' ? t('en') : null };
  });
}

async function remind(d: Deps) {
  const now = d.now().getTime();
  for (const x of await d.q(`select q.id, q.asked_at, q.reminded, q.shown_at from affiliate_coach.questions q where q.status = 'open'`)) {
    const hours = (now - new Date(x.asked_at).getTime()) / 3600_000, due = [1, 4, 24][x.reminded];
    if (!x.shown_at) { await showQuestion(d, Number(x.id)); continue; }
    if (due !== undefined && hours >= due && pkHour(d.now()) >= 9 && pkHour(d.now()) < 22) { await d.q('update affiliate_coach.questions set reminded = reminded + 1 where id = $1', [x.id]); await showQuestion(d, Number(x.id)); }
  }
  // Before her window closes she hears once that she is not forgotten.
  for (const x of await d.q(`select q.id as question_id, q.member_id from affiliate_coach.questions q join affiliate_coach.members m on m.id = q.member_id where q.status = 'open' and m.last_in_at between $1 and $2`, [new Date(now - WINDOW_MS), new Date(now - 18 * 3600_000)])) {
    if (!inHours(d.now())) break;
    const m = toMember((await d.q(`${MEMBER} where m.id = $1`, [x.member_id]))[0]);
    await reply(d, m, FLOW.still_waiting[m.lang || 'roman'], { kind: 'still_waiting', dedupe: `wait:${x.question_id}` });
  }
}
/** Messages the app did not finish (a restart, a slow answer): finish them. Replies cannot double, see work(). */
async function sweep(d: Deps) {
  for (const r of await d.q(`select id from affiliate_coach.messages where direction = 'in' and status in ('new', 'working') and at between $1 and $2 order by id limit 20`, [new Date(d.now().getTime() - 20 * 3600_000), new Date(d.now().getTime() - 3 * 60_000)])) await work(d, Number(r.id));
}
export async function tick(d: Deps) {
  const day = new Date(pkDate(d.now()) + 'T00:00:00Z').getUTCDay(), steps: Array<[string, () => Promise<unknown>]> = [
    ['members', () => syncMembers(d)], ['sweep', () => sweep(d)],
    ['monday', async () => { if (day === 1 && inHours(d.now())) await prepareMonday(d); }],
    ['rounds', async () => { if (inHours(d.now()) && d.approved && !(await paused(d))) await sendRounds(d); }],
    ['news', async () => { if (inHours(d.now())) await news(d); }], ['week', () => weekTasks(d)], ['remind', () => remind(d)],
    ['calls', async () => { await closeCalls(d); await eveningSummary(d); await whoIsMissing(d); }],
  ];
  const errors: string[] = [];
  for (const [name, run] of steps) try { await run(); } catch (e) { errors.push(`${name}: ${e instanceof Error ? e.message.slice(0, 200) : 'error'}`); d.log?.(name, e); }
  return errors;
}
