/**
 * The weekly call, one to one. next() decides what is said, and it can only choose approved lines. The rest keeps the record,
 * does what was promised on the call (a question for Mirza, a link), and tells Mirza how the calls went.
 */
import { randomBytes } from 'node:crypto';
import { FACTS, bonusRunning, numbers, pkDate, pkHour, pkWeekday } from './facts.ts';
import { ADD, ALSO_WRITTEN, ANSWERS, CALL, FLOW, GOOD, TASKS, type AnswerId, type CallLine, type Lang, type Spoken } from './texts.ts';
import { part, type Part, type Slot } from './speech.ts';
import { hideNumbers, quickSense, roughSense, type Listener, type Sense } from './picker.ts';
import { findProducts, linkMessage, shortName } from './products.ts';
import { MEMBER, answerText, askOwner, formName, herOrders, mondayOf, paused, receivers, roundOf, setSetting, setting, start, toMember, toOwner, write, type Deps, type Member } from './agent.ts';

export type Voice = {
  /** Her own link to the call page. */
  link: (token: string) => string;
  listen: Listener;
  /** True once the lawyers have looked at the lucky draw. */
  draw: boolean;
};
type Name = { en: string; roman: string; ur: string };
export type Facts4Call = {
  lang: Lang; name: Name;
  /** Where she stands: the one question of the week depends on it. */
  kind: 'sold' | 'post' | 'parcel' | 'waiting';
  numbers: { all: number; delivered: number; pending: number; earnedRs: number };
  ownRate: number | null; off: number;
  post: { yours: boolean; who: Name | null; good: Array<keyof typeof GOOD>; add: keyof typeof ADD } | null;
  /** Which task of the week; -1 means Mirza typed his own, which stands in her chat. */
  task: number | null;
  /** The January bonus: told on her first call of the month, answered while it runs, otherwise a matter for Mirza. */
  bonus: 'tell' | 'answer' | 'off'; draw: boolean;
};
export type CallState = {
  step: 'ready' | 'progress' | 'task' | 'questions' | 'end';
  /** The words the current question ends with; said again when she asks for it. */
  last: Part[];
  again: number; quiet: number; turns: number; asked: string[]; held: number;
  progress?: 'yes' | 'no'; task?: 'yes' | 'no'; later?: boolean;
};
type Todo = { do: 'ask'; words: string; urgent: boolean } | { do: 'link'; piece: string } | { do: 'write'; id: AnswerId };
export type Next = { say: Part[]; state: CallState; ends: boolean; todo: Todo[] };

/* ---------- what is said ---------- */

const line = (f: Facts4Call, id: CallLine, slots: Record<string, Slot> = {}) => part(id, CALL[id] as Spoken, f.lang, { name: f.name, ...slots });
const list = (xs: Spoken[]): Name => ({ en: xs.map((x) => x.en).join(', '), roman: xs.map((x) => x.roman).join(', '), ur: xs.map((x) => x.ur).join('، ') });
const herNumbers = (f: Facts4Call) => f.numbers.all ? line(f, 'numbers', { delivered: f.numbers.delivered, pending: f.numbers.pending, earned: { rs: f.numbers.earnedRs } }) : line(f, 'numbers_none');
const taskLine = (f: Facts4Call) => f.task === null ? null : f.task < 0 ? line(f, 'task_written') : line(f, 'task', { task: TASKS[f.task] });
/** The question we are waiting on. */
function pending(f: Facts4Call, s: CallState): Part[] {
  if (s.step === 'ready') return [line(f, 'ready')];
  if (s.step === 'progress') return [line(f, `${f.kind}_ask`)];
  if (s.step === 'task') return [taskLine(f)!];
  return [line(f, 'your_turn')];
}

export function opening(f: Facts4Call, before: CallState | null): { say: Part[]; state: CallState } {
  const fresh: CallState = { step: 'ready', last: [], again: 0, quiet: 0, turns: 0, asked: [], held: 0 };
  let state = fresh, say: Part[];
  if (!before || (before.step === 'ready' && !before.turns)) say = [line(f, 'open'), line(f, 'ready')];
  else {
    if (before.later) state = fresh; // she had no time last time
    else state = { ...before, step: before.step === 'end' ? 'questions' : before.step, again: 0, quiet: 0 };
    if (state.step === 'task' && f.task === null) state.step = 'questions';
    say = [line(f, 'back'), ...pending(f, state)];
  }
  return { say, state: { ...state, last: say.slice(-1) } };
}

/** One step of the talk. `k` is what she meant; null means nothing was heard. `known` says whether the shop has the piece she named. */
export function next(f: Facts4Call, before: CallState, k: Sense | null, o: { words?: string; known?: boolean; number?: boolean } = {}): Next {
  const s: CallState = { ...before, asked: [...before.asked], turns: before.turns + 1 }, say: Part[] = [], todo: Todo[] = [];
  const out = (ends = false): Next => { if (ends) s.step = 'end'; return { say, state: s, ends, todo }; };
  const asks = (q: Part[]) => { say.push(...q); s.last = q; return out(); };

  if (!k) { // silence: ask once, then say goodbye
    s.quiet++;
    say.push(line(f, s.quiet > 1 ? 'silence_end' : 'silence'));
    return out(s.quiet > 1);
  }
  const wants = k.answers.length > 0 || Boolean(k.piece) || k.numbers || k.ask || k.who || Boolean(o.number);
  if (before.quiet) { s.quiet = 0; if (!wants && !k.bye) return asks(pending(f, s)); } // "yes, I can hear you" is no answer to the question before
  if (k.repeat && !wants && !k.bye && s.again < 3) { s.again++; say.push(...before.last); return out(); }
  if (s.turns > 40) { say.push(line(f, 'time_up')); return out(true); }

  // What she wants to know comes first, wherever the talk stands.
  if (k.who) say.push(line(f, 'who'));
  if (o.number) say.push(line(f, 'no_details'));
  let ask = k.ask;
  for (const id of k.answers) {
    if (id === 'bonus' && f.bonus === 'off') { ask = true; continue; }
    say.push(id === 'draw' && f.draw ? line(f, 'draw_told') : id === 'commission' && f.ownRate !== null ? part('own_rate', FLOW.own_rate, f.lang, { pct: f.ownRate }) : part(id, ANSWERS[id], f.lang, { off: f.off }));
    s.asked.push(id);
    if (ALSO_WRITTEN.includes(id)) todo.push({ do: 'write', id });
  }
  if (k.numbers) { say.push(herNumbers(f)); s.asked.push('numbers'); }
  if (k.piece) {
    say.push(line(f, o.known ? 'link_sent' : 'link_unknown')); s.asked.push('link');
    if (o.known) todo.push({ do: 'link', piece: k.piece });
  }
  if (ask) { say.push(line(f, 'hold')); s.held++; todo.push({ do: 'ask', words: o.words || '', urgent: k.urgent }); }

  if (k.bye) { s.later = s.step === 'ready'; say.push(line(f, s.later ? 'later' : 'close')); return out(true); }

  // Then the talk goes on from where it was.
  const heard = k.reply !== 'none', stay = () => { s.again++; return asks(pending(f, s)); };
  const move = (step: CallState['step']) => { s.step = step; s.again = 0; };

  if (s.step === 'ready') {
    if (!say.length && (k.reply === 'no' || k.reply === 'later')) { s.later = true; say.push(line(f, 'later')); return out(true); }
    if (k.who && !heard && s.again < 2) return stay();
    if (!k.numbers) say.push(herNumbers(f));
    move('progress');
    return asks(pending(f, s));
  }
  if (s.step === 'progress') {
    if (!heard && s.again < 2) { if (!say.length) say.push(line(f, 'unclear')); return stay(); }
    s.progress = k.reply === 'yes' ? 'yes' : 'no';
    say.push(line(f, `${f.kind}_${s.progress}`));
    if (f.post?.yours) say.push(line(f, 'post_is_yours'));
    else if (f.post?.who) say.push(line(f, 'post_of_week', { who: f.post.who, good: list(f.post.good.map((g) => GOOD[g])), add: ADD[f.post.add] }));
    if (f.task !== null) { move('task'); return asks(pending(f, s)); }
  } else if (s.step === 'task') {
    if (!heard && s.again < 2) { if (!say.length) say.push(line(f, 'unclear')); return stay(); }
    s.task = k.reply === 'yes' ? 'yes' : 'no';
    say.push(line(f, `task_${s.task}`));
  } else {
    if (say.length) {
      if (s.asked.length + s.held >= 8) { say.push(line(f, 'close')); return out(true); }
      s.again = 0; return asks([line(f, 'more')]);
    }
    if (k.reply === 'yes') { s.again = 0; return asks([line(f, 'go_on')]); }
    if (!heard && s.again < 1) { s.again++; return asks([line(f, 'unclear')]); }
    say.push(line(f, 'close')); return out(true);
  }
  // Her turn. The January bonus is told once, on her first call in January.
  if (f.bonus === 'tell' && !s.asked.includes('bonus')) { say.push(part('bonus', ANSWERS.bonus, f.lang)); if (f.draw) say.push(line(f, 'draw_told')); s.asked.push('bonus'); }
  move('questions');
  return asks([line(f, 'your_turn')]);
}

/** She cut in before our question was out: her "ji" cannot be the answer to it. */
export function cutOff(spoken: string, heard: string | null | undefined): boolean {
  const flat = (t: string) => t.replace(/[^\p{L}\p{N}]+/gu, ''), all = flat(spoken), got = flat(heard || '');
  if (!heard || !all || got === all || !all.startsWith(got)) return false; // heard in full, or told to us in another form: take her at her word
  const q = flat(spoken.trim().split(/(?<=[۔.!?؟])\s+/).at(-1) || '');
  return got.length < all.length - q.length * 0.5;
}

/* ---------- the record ---------- */

const LINK_DAYS = 9, VISITS = 5, MONTH_SECONDS = 600 * 60;

/** Her link for this week's call. One call a week and woman; asking again gives the same link. */
export async function offerCall(d: Deps, m: Member, week = mondayOf(d.now())): Promise<string | null> {
  if (!d.voice) return null;
  await d.q('insert into affiliate_coach.calls (member_id, week, token, created_at) values ($1, $2, $3, $4) on conflict (member_id, week) do nothing', [m.id, week, randomBytes(15).toString('base64url'), d.now()]);
  return d.voice.link((await d.q('select token from affiliate_coach.calls where member_id = $1 and week = $2', [m.id, week]))[0].token);
}

async function factsFor(d: Deps, m: Member, week: string): Promise<Facts4Call> {
  const n = numbers(await herOrders(d, m.affiliate_id), m.fixed_rate_pct, d.now()), at = (v: unknown) => (v ? new Date(v as string).getTime() : 0);
  const parcel = at((await d.q('select max(delivered_at) as at from affiliate_coach.v_parcels where affiliate_id = $1', [m.affiliate_id]))[0]?.at);
  const post = at((await d.q('select max(posted_at) as at from affiliate_coach.v_posts where affiliate_id = $1', [m.affiliate_id]))[0]?.at);
  const r = await roundOf(d, week), on = r && ['approved', 'sent'].includes(r.status) ? r : null;
  const by = on?.post_member ? (await d.q(`${MEMBER} where m.id = $1`, [on.post_member]))[0] : null, who = by ? toMember(by) : null;
  const told = (await d.q(`select 1 from affiliate_coach.call_turns t join affiliate_coach.calls c on c.id = t.call_id where c.member_id = $1 and 'bonus' = any (t.ids) limit 1`, [m.id])).length > 0;
  const today = pkDate(d.now()), bonus = !bonusRunning(d.now()) ? 'off' : !told && today >= FACTS.bonus.from && today <= FACTS.bonus.to ? 'tell' : 'answer';
  return {
    lang: m.lang || 'roman', name: { en: m.name, roman: m.name, ur: m.name_ur }, ownRate: m.fixed_rate_pct, off: m.follower_pct,
    kind: n.all ? 'sold' : post && post >= parcel ? 'post' : parcel ? 'parcel' : 'waiting',
    numbers: { all: n.all, delivered: n.delivered, pending: n.pending, earnedRs: n.earnedRs },
    post: on ? { yours: Number(on.post_member) === m.id, who: who?.name ? { en: who.name, roman: who.name, ur: who.name_ur } : null, good: on.good, add: on.add_line } : null,
    task: on ? TASKS.findIndex((t) => t.roman === on.task.roman) : null, bonus, draw: Boolean(d.voice?.draw) && bonus !== 'off',
  };
}
const byToken = async (d: Deps, token: string) => {
  const c = /^[\w-]{16,40}$/.test(token) ? (await d.q('select *, week::text as week from affiliate_coach.calls where token = $1', [token]))[0] : null;
  for (const k of ['facts', 'state']) if (c && typeof c[k] === 'string') c[k] = JSON.parse(c[k]);
  return c;
};
/** Who opened this link, and may she talk now? */
export async function callOf(d: Deps, token: string) {
  const c = await byToken(d, token), row = c ? (await d.q(`${MEMBER} where m.id = $1`, [c.member_id]))[0] : null;
  if (!c || !row) return null;
  const m = toMember(row), age = (d.now().getTime() - Date.parse(c.week + 'T00:00:00+05:00')) / 86400_000;
  const open = Boolean(d.voice) && d.approved && !(await paused(d)) && m.status === 'joined' && m.affiliate_status === 'active' && age < LINK_DAYS && c.visit < VISITS;
  return { c, m, open };
}

export async function startCall(d: Deps, token: string): Promise<{ ok: false; why: 'closed' | 'busy' } | { ok: true; id: number; visit: number; lang: Lang; say: string }> {
  const x = await callOf(d, token);
  if (!x?.open) return { ok: false, why: 'closed' };
  const { c, m } = x;
  const [used] = await d.q(`select coalesce(sum(seconds), 0)::int as s from affiliate_coach.calls where week >= $1`, [pkDate(d.now()).slice(0, 8) + '01']);
  if (used.s > MONTH_SECONDS) {
    await toOwner(d, `Calls have used ${Math.round(used.s / 60)} minutes this month, so I am not taking more until the month ends. Tell Claude if you want the limit raised.`, { kind: 'limit', dedupe: 'minutes:' + pkDate(d.now()).slice(0, 7) });
    return { ok: false, why: 'busy' };
  }
  if (c.visit) await settle(d, Number(c.id)); // whatever the last visit still owed her
  const facts = await factsFor(d, m, c.week), before = c.visit ? (await lastTurn(d, Number(c.id)))?.state ?? c.state : null, o = opening(facts, before);
  const r = await d.q(`update affiliate_coach.calls set status = 'live', visit = visit + 1, facts = $2, state = $3, started_at = $4, last_at = $4, seconds = seconds + $5, told = false where id = $1 and visit = $6 returning visit`,
    [c.id, JSON.stringify(facts), JSON.stringify(o.state), d.now(), c.status === 'live' ? talked(c) : 0, c.visit]);
  if (!r.length) return { ok: false, why: 'busy' }; // two phones pressed at the same moment
  return { ok: true, id: Number(c.id), visit: r[0].visit, lang: facts.lang, say: o.say.map((p) => p.say).join(' ') };
}
const talked = (c: any) => Math.max(0, Math.min(900, Math.round((new Date(c.last_at).getTime() - new Date(c.started_at).getTime()) / 1000)));
const asTurn = (t: any) => { if (t) for (const k of ['state', 'todo']) if (typeof t[k] === 'string') t[k] = JSON.parse(t[k]); return t; };
const lastTurn = async (d: Deps, call: number, visit?: number, before?: number) => asTurn((await d.q(
  `select * from affiliate_coach.call_turns where call_id = $1 and ($2::int is null or visit = $2) and ($3::int is null or place < $3) order by visit desc, place desc limit 1`, [call, visit ?? null, before ?? null]))[0]);

/**
 * Her words in, our words out. `place` is how far the talk has got. The voice service may ask for the same place again, because she
 * went on speaking: then the new words replace the old ones and nothing is done twice.
 */
export async function takeTurn(d: Deps, x: { token: string; visit: number; place: number; words: string; heard?: string | null }): Promise<{ say: string; ends: boolean; call: number | null }> {
  const c = await byToken(d, x.token);
  if (!c || !d.voice || !d.approved || c.status !== 'live' || c.visit !== x.visit || (await paused(d))) return { say: '', ends: true, call: null };
  const call = Number(c.id), hidden = hideNumbers(x.words.slice(0, 2000)), her = /[\p{L}\p{N}]/u.test(hidden.text) ? hidden.text : '';
  const old = asTurn((await d.q('select * from affiliate_coach.call_turns where call_id = $1 and visit = $2 and place = $3', [call, x.visit, x.place]))[0]);
  if (old && (old.her === her || old.done_at)) return { say: old.spoken, ends: old.ends, call };
  const prev = await lastTurn(d, call, x.visit, x.place), state: CallState = prev?.state ?? c.state, f: Facts4Call = c.facts;
  const said = prev ? prev.said : state.last.map((p) => p.read).join(' ');

  let k: Sense | null = null, known = false;
  if (her) {
    const all = await d.products().catch((e) => { d.log?.('products', e); return []; });
    k = quickSense(her) ?? await d.voice.listen(her, said, all.map((p) => shortName(p.title))).catch((e) => { d.log?.('listen', e); return roughSense(her); });
    if (k.piece) known = findProducts(k.piece, all).length === 1;
    const plain = !k.answers.length && !k.piece && !k.numbers && !k.ask && !k.who && !k.bye && !k.repeat;
    if (plain && prev && cutOff(prev.spoken, x.heard)) k = { ...k, repeat: true };
  }
  const n = next(f, state, k, { words: her, known, number: hidden.hidden });
  const spoken = n.say.map((p) => p.say).join(' '), read = n.say.map((p) => p.read).join(' ');
  const r = await d.q(`insert into affiliate_coach.call_turns (call_id, visit, place, her, said, spoken, ids, state, ends, todo, at) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
    on conflict (call_id, visit, place) do update set her = excluded.her, said = excluded.said, spoken = excluded.spoken, ids = excluded.ids, state = excluded.state, ends = excluded.ends, todo = excluded.todo, at = excluded.at
    where affiliate_coach.call_turns.done_at is null returning spoken, ends`, [call, x.visit, x.place, her, read, spoken, n.say.map((p) => p.id), JSON.stringify(n.state), n.ends, JSON.stringify(n.todo), d.now()]);
  await d.q('update affiliate_coach.calls set last_at = $2, state = $3 where id = $1', [call, d.now(), JSON.stringify(n.state)]);
  return r.length ? { say: r[0].spoken, ends: r[0].ends, call } : { say: spoken, ends: n.ends, call };
}

/** Does what was promised on the call. A turn that can still be replaced is left alone until the talk has moved on. */
export async function settle(d: Deps, call: number, upTo?: { visit: number; place: number }) {
  const rows = await d.q(`select t.*, c.member_id from affiliate_coach.call_turns t join affiliate_coach.calls c on c.id = t.call_id where t.call_id = $1 and t.done_at is null
    and ($2::int is null or t.visit < $2 or (t.visit = $2 and t.place < $3)) order by t.visit, t.place`, [call, upTo?.visit ?? null, upTo?.place ?? null]);
  for (const t of rows.map(asTurn)) {
    if (!(await d.q('update affiliate_coach.call_turns set done_at = $4 where call_id = $1 and visit = $2 and place = $3 and done_at is null returning 1', [call, t.visit, t.place, d.now()])).length) continue;
    try {
      const m = toMember((await d.q(`${MEMBER} where m.id = $1`, [t.member_id]))[0]), key = `call:${call}:${t.visit}:${t.place}`;
      for (const x of t.todo as Todo[]) {
        if (x.do === 'ask') await askOwner(d, m, `(on the call) ${x.words}`, [{ from: 'us', text: 'On the call' }], x.urgent);
        else if (x.do === 'write') await write(d, m, answerText(x.id, m.lang || 'roman', m), { kind: x.id, dedupe: `${key}:${x.id}` });
        else {
          const pct = numbers(await herOrders(d, m.affiliate_id), m.fixed_rate_pct, d.now()).pct;
          const text = linkMessage(findProducts(x.piece, await d.products()), { code: m.code, follower_pct: m.follower_pct, pct }, m.lang || 'roman');
          if (text) await write(d, m, text, { kind: 'link', dedupe: `${key}:link` });
        }
      }
    } catch (e) { d.log?.('settle', e); await d.q('update affiliate_coach.call_turns set done_at = null where call_id = $1 and visit = $2 and place = $3', [call, t.visit, t.place]); }
  }
}

/** A call nobody has spoken on for two minutes is over. */
export async function closeCalls(d: Deps) {
  for (const c of await d.q(`select * from affiliate_coach.calls where status = 'live' and last_at < $1`, [new Date(d.now().getTime() - 120_000)])) {
    await settle(d, Number(c.id));
    const s = typeof c.state === 'string' ? JSON.parse(c.state) : c.state;
    await d.q(`update affiliate_coach.calls set status = $2, seconds = seconds + $3 where id = $1 and status = 'live' and visit = $4`, [c.id, s?.step === 'end' ? 'done' : 'broken', talked(c), c.visit]);
  }
}

/* ---------- for Mirza ---------- */

const ASKED = { waiting: 'ten names written', parcel: 'video made', post: 'link sent to those who praised', sold: 'asked her buyer for a photo' } as const;
/** One line about one call, from the record, not from the AI. */
export function callNote(c: any): string {
  const s = c.state as CallState, f = c.facts as Facts4Call, bits: string[] = [];
  if (s.later && !s.progress) return `@${c.username}: had no time, may come back`;
  if (s.progress) bits.push(`${ASKED[f.kind]}: ${s.progress}`);
  if (s.task) bits.push(`task: ${s.task}`);
  const asked = [...new Set(s.asked)].filter((a) => a !== 'bonus').map((a) => a.replace(/_/g, ' '));
  if (asked.length) bits.push('asked about ' + asked.join(', '));
  if (s.held) bits.push(`${s.held} question${s.held > 1 ? 's' : ''} for you`);
  if (c.status === 'broken') bits.push('the call broke off');
  return `@${c.username}, ${Math.max(1, Math.round(c.seconds / 60))} min${bits.length ? ': ' + bits.join('; ') : ''}`;
}
const week = async (d: Deps, w = mondayOf(d.now())) => (await d.q(`select c.*, m.username, m.status as member_status from affiliate_coach.calls c join affiliate_coach.members m on m.id = c.member_id where c.week = $1 order by c.last_at desc nulls last, c.id`, [w]))
  .map((c) => ({ ...c, facts: typeof c.facts === 'string' ? JSON.parse(c.facts) : c.facts, state: typeof c.state === 'string' ? JSON.parse(c.state) : c.state }));
const hasTalked = (c: any) => c.visit > 0 && !(c.state?.later && !c.state?.progress);

export async function callsText(d: Deps, short = false): Promise<string> {
  if (!d.voice) return 'The calls are not switched on yet.';
  const all = (await week(d)).filter((c) => c.member_status === 'joined' || c.visit), done = all.filter(hasTalked), not = all.filter((c) => !hasTalked(c));
  if (short) return `Calls this week: ${done.length} of ${all.length} women.`;
  if (!all.length) return 'No call has been offered this week. The links go out with the Monday message.';
  return `Calls this week: ${done.length} of ${all.length} women.${done.map((c) => '\n• ' + (c.status === 'live' ? `@${c.username}: talking now` : callNote(c))).join('')}${not.length ? `\nNot yet: ${not.map((c) => '@' + c.username).join(', ')}.` : ''}\nPAGE shows every word.`;
}
/** Eight in the evening, only on days with calls. */
export async function eveningSummary(d: Deps) {
  if (pkHour(d.now()) !== 20) return;
  const rows = (await week(d)).concat(pkWeekday(d.now()) === 1 ? await week(d, mondayOf(new Date(d.now().getTime() - 7 * 86400_000))) : []).filter((c) => !c.told && ['done', 'broken'].includes(c.status));
  if (!rows.length) return;
  const all = (await week(d)).filter((c) => c.member_status === 'joined' || c.visit);
  await toOwner(d, `Calls today: ${rows.length}.${rows.map((c) => '\n• ' + callNote(c)).join('')}\n\nThis week ${all.filter(hasTalked).length} of ${all.length} women have talked. PAGE shows every word.`, { kind: 'calls', dedupe: 'calls:' + pkDate(d.now()) });
  for (const c of rows) await d.q('update affiliate_coach.calls set told = true where id = $1 and visit = $2', [c.id, c.visit]);
}
/** Thursday at five: who has not called? Mirza decides whether they are reminded. */
export async function whoIsMissing(d: Deps) {
  if (!d.voice || pkWeekday(d.now()) !== 4 || pkHour(d.now()) < 17 || pkHour(d.now()) > 19) return;
  const w = mondayOf(d.now()); if ((await setting(d, 'missing')) === w) return;
  const not = (await week(d)).filter((c) => !hasTalked(c) && c.member_status === 'joined');
  await setSetting(d, 'missing', w);
  if (not.length) await toOwner(d, `${not.length} women have not opened this week's call yet: ${not.map((c) => '@' + c.username).join(', ')}.\nShall I send them one short reminder?`, { kind: 'missing', dedupe: 'missing:' + w, buttons: [{ id: `c:${w}:remind`, title: 'Remind them' }, { id: `c:${w}:no`, title: 'No' }] });
}
export async function remindCalls(d: Deps, w: string): Promise<string> {
  if (w !== mondayOf(d.now())) return 'That week is over. Nothing was sent.';
  if (await paused(d)) return 'The agent is paused. Write RESUME, then tap again.';
  if (pkHour(d.now()) < 10 || pkHour(d.now()) >= 21) return 'I only write to them between 10 and 21. Tap again in the morning.';
  const not = new Set((await week(d, w)).filter((c) => !hasTalked(c)).map((c) => Number(c.member_id))); let sent = 0;
  for (const m of await receivers(d)) if (not.has(m.id)) { const link = await offerCall(d, m, w); if (link && (await start(d, m, 'call', [formName(m), link], { kind: 'call_reminder', dedupe: `callrem:${w}:${m.id}` })) === 'sent') sent++; }
  return `Reminder sent to ${sent} women.`;
}
