/** Thirteen women, a month, everything at random: messages, voice notes, calls, orders, faults. What must never happen is checked on every single message and every spoken word. */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../lib/texts.ts';
import { A, C, OWNER, PRODUCTS, pick, world } from './world.mjs';
import { allVoiced, allWritten, spokenAs } from './approved.mjs';

const HER = ['جی ہاں', 'نہیں', 'جی', 'پیسے کب ملیں گے', 'کچھ اور بات', 'ہیلو ہیلو', '...', 'میرا نمبر 0300 1234567 ہے', 'rinkari buzz ka link', 'dobara?', 'aap kaun', 'Allah Hafiz'];
for (const seed of (process.env.SEEDS || '1,2,3').split(',').map(Number)) test(`a month at random, no. ${seed}`, async () => {
  let s = seed * 7919; const r = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648, any = (a) => a[Math.floor(r() * a.length)];
  const w = await world({ women: 13, at: '2027-01-01T04:00:00Z', calls: true, firstWeek: true }), ids = Object.keys(T.ANSWERS), words = new Set(['Ji, yeh ho sakta hai.', 'hello there']); let orders = 0, posts = 0, notes = 0;
  await w.live(`update posheri.ai_affiliates set name = null where id in (3, 9)`); await w.live(`update posheri.ai_affiliates set name = '♡ 𝑨𝒍𝒊𝒔𝒉𝒃𝒂 ✨' where id = 5`); await w.live(`update posheri.ai_affiliates set fixed_rate_pct = 20, follower_pct = 15 where id = 7`);
  w.d.pick = async () => (r() < 0.05 ? Promise.reject(new Error('AI_529')) : pick({ answers: r() < 0.6 ? [any(ids)] : [], piece: r() < 0.2 ? any(PRODUCTS).title : null, numbers: r() < 0.1, call: r() < 0.08, smalltalk: r() < 0.1, ask: r() < 0.15 }));
  const listen = w.d.voice.listen; w.d.voice.listen = async (a, b, c) => {
    if (r() < 0.06) throw new Error('AI_529');
    w.senses[a] = { reply: any(['yes', 'no', 'none', 'none', 'later']), repeat: r() < 0.1, who: r() < 0.07, bye: r() < 0.05, answers: r() < 0.35 ? [any(ids), any(ids)].slice(0, 1 + Math.floor(r() * 2)) : [], piece: r() < 0.12 ? any([...PRODUCTS.map((p) => p.title), 'No Such Piece']) : null, numbers: r() < 0.08, ask: r() < 0.12, urgent: false }; return listen(a, b, c);
  };
  await w.d.q(`insert into affiliate_coach.settings (key, value) values ('tasks_voice', 'yes')`); let parcels = 0;
  const joined = new Set(), stopped = new Set(), talks = []; let live = 0;
  for (let step = 0; step < 31 * 24; step++) {
    w.hours(1); const x = r();
    w.waMode = r() < 0.03 ? 'refuse' : r() < 0.02 ? 'timeout' : 'ok';
    if (x < 0.25) {
      const i = 1 + Math.floor(r() * 13);
      if (!joined.has(i)) { await w.join(i, any(['roman', 'en', null])); joined.add(i); if (r() < 0.6) await w.write(w.phone(i), any(['Sana', 'message'])); }
      else if (r() < 0.04) { await w.write(w.phone(i), 'STOP'); stopped.add(i); } else if (stopped.has(i) && r() < 0.3) { await w.write(w.phone(i), 'START'); stopped.delete(i); }
      else if (r() < 0.3) await w.write(w.phone(i), any(['Ho gaya', 'Sun lein', 'Call karein', 'ho gaya', 'x']), r() < 0.85 ? { button: any(['t:done:' + (1 + Math.floor(r() * 7)), 't:done:x', 't:hear:' + (1 + Math.floor(r() * 9)), 't:call', 's:time', 's:unclear', 's:parcel']) } : {}); // she taps under a task, or writes it out
      else if (r() < 0.2) { const id = 'note' + ++notes; if (r() < 0.8) w.heard[id] = 'voice ' + id; await w.write(w.phone(i), '', { type: 'audio', media: id }); }
      else { const m = await w.write(w.phone(i), 'message ' + step); if (r() < 0.2) await w.write(w.phone(i), 'message ' + step, { waId: m.waId }); }
    }
    if (joined.size && r() < 0.16) { // someone opens her call link and talks, well or badly
      const i = any([...joined]), c = await w.call(i);
      if (c.ok) {
        live++; const n = 1 + Math.floor(r() * 14);
        for (let k = 0; k < n && !c.over; k++) {
          const say = r() < 0.12 ? null : any(HER);
          if (say && r() < 0.15) await c.turn(any(HER), { replaced: true }); // she goes on speaking: the first version is thrown away
          await c.turn(say, r() < 0.08 ? { cut: c.said.at(-1).slice(0, 12) } : {});
        }
        talks.push({ i, id: c.id, visit: c.visit, said: c.said, over: c.over });
      } else assert.ok(['closed', 'busy'].includes(c.why));
    }
    if (r() < 0.06) { const id = 'o' + ++orders; await w.order(id, 1 + Math.floor(r() * 13), { base: 200000 + Math.floor(r() * 800000) }); }
    if (orders && r() < 0.06) await w.live(`update posheri.ai_affiliate_orders set status = 'delivered', delivered_at = $1 where order_id = $2 and status = 'pending'`, [w.clock, 'o' + (1 + Math.floor(r() * orders))]);
    if (r() < 0.03) await w.parcel(++parcels, 'woman' + (1 + Math.floor(r() * 13)));
    if (r() < 0.05) await w.post('p' + ++posts, 'woman' + (1 + Math.floor(r() * 13)), any(['my honest review of Rinkari Buzz', '10/10', 'size M, height 5\'4, comment LINK', 'love it']), 0);
    if (r() < 0.12) {
      const n = w.to(OWNER).filter((m) => m.p.buttons?.length || /Question from/.test(m.p.body || '')).at(-1), y = r();
      if (n && y < 0.4) await w.write(OWNER, 'tap', { button: any(n.p.buttons || [{ id: 'q:1:send' }]).id });
      else if (n && y < 0.7) { const t = 'Mirza no. ' + step; words.add(t); await w.write(OWNER, t, { replyTo: n.waId }); }
      else await w.write(OWNER, any(['ok', 'WAITING', 'STATUS', 'CALLS', 'CHAT @woman1', 'hello there']));
    }
    for (let k = 0; k < 2; k++) await A.tick(w.d);
  }
  w.waMode = 'ok'; w.move(300_000); await A.tick(w.d);
  const rows = await w.d.q(`select * from affiliate_coach.messages where direction = 'out' and who = 'member'`), toHer = w.sent.filter((m) => m.to.phone !== OWNER);
  assert.ok(toHer.length > 150, 'enough happened: ' + toHer.length); assert.ok(live > 25, 'enough calls: ' + live);
  // 1. Written: only approved words, or Mirza's own. The draw is never written.
  for (const x of rows) {
    if (/^mirza/.test(x.source)) { const body = x.body.replace(/^(Salam|Hi) .*?: /, '').replace(/ \. (Aur kuch|If there).*$/, ''); assert.ok(words.has(body), 'not his words: ' + x.body); continue; }
    assert.equal(x.source, 'texts v3'); if (x.kind === 'heart') continue; if (x.kind === 'task_voice') { assert.ok(allVoiced.has(x.body), 'not a recorded task: ' + x.body); continue; } assert.ok(!/lucky/i.test(x.body));
    if (/^(monday|parcel|order_new|order_delivered|welcome|still_waiting|stopped|started|greet|ask_lang|call_reminder)$/.test(x.kind) || !x.body.includes('\n\n')) assert.ok(allWritten.some((re) => re.test(x.body)), x.kind + ': ' + x.body);
    else for (const p of x.body.split('\n\n')) assert.ok(allWritten.some((re) => re.test(p)), x.kind + ' | ' + p);
  }
  // 2. Spoken: every word of every call is an approved line, its blanks filled only with names, figures and approved phrases.
  const m = new Map((await w.d.q(`${A.MEMBER}`)).map((x) => [Number(x.affiliate_id), A.toMember(x)])), names = [...m.values()].map((x) => x.name).filter(Boolean), turns = await w.d.q('select t.*, c.member_id, c.facts from affiliate_coach.call_turns t join affiliate_coach.calls c on c.id = t.call_id order by t.call_id, t.visit, t.place');
  let lines = 0; for (const t of turns) { const lang = m.get(Number(t.member_id)).lang; if (!t.ids.length) assert.equal(t.spoken, ''); else assert.match(t.spoken, spokenAs(t.ids, lang, names)); lines += t.ids.length; assert.ok(!t.ids.includes('draw_told'), 'the draw is not released'); }
  for (const t of talks) { // what reached her ear is exactly what is in the record
    const rec = turns.filter((x) => Number(x.call_id) === t.id && x.visit === t.visit).map((x) => x.spoken); assert.deepEqual(t.said.slice(1), rec); const lang = m.get(t.i).lang, first = t.said[0];
    assert.ok([['open', 'ready'], ...['ready', 'waiting_ask', 'parcel_ask', 'post_ask', 'sold_ask', 'task', 'task_written', 'your_turn'].map((q) => ['back', q])].some((q) => spokenAs(q, lang, names).test(first)), first); assert.ok(t.said.length <= 43);
  }
  assert.ok(lines > 200, 'enough was said: ' + lines);
  // 3. Nothing twice: one reply per message of hers, one Monday message a week, one piece of news per event.
  const keys = rows.map((x) => x.dedupe_key); assert.equal(new Set(keys).size, keys.length);
  const wire = toHer.filter((x) => x.p.kind !== 'reaction').map((x) => x.to.phone + '|' + w.text(x).replace(/^\[.*?\] /, '')).filter((t) => /Order o\d+|order o\d+|reel\//.test(t)); assert.equal(new Set(wire).size, wire.length, 'the same news or Monday message reached someone twice');
  // 4. What was promised on a call happened: each "I will ask the team" is one question for Mirza, each "I am sending your link" one link.
  for (const t of turns) { assert.ok(t.done_at, 'a promise is still open'); if (t.ids.includes('hold')) assert.ok((await w.d.q('select 1 from affiliate_coach.questions where member_id = $1 and position($2 in question) > 0', [t.member_id, '(on the call) ' + t.her])).length, 'question lost: ' + t.her); if (t.ids.includes('link_sent')) assert.equal(rows.filter((x) => x.dedupe_key === `call:${t.call_id}:${t.visit}:${t.place}:link`).length + (stopped.has(Number(t.member_id)) ? 1 : 0) >= 1, true, 'link not sent'); }
  // 5. The bonus is told by itself once; no call stays open; each is reported in an evening summary.
  for (const [i] of m) assert.ok(turns.filter((t) => Number(t.member_id) === i && t.facts.bonus === 'tell' && t.ids.includes('bonus') && t.ids.includes('your_turn')).length <= 1, 'told twice');
  assert.ok(turns.some((t) => t.facts.bonus === 'tell' && t.ids.includes('bonus')), 'the bonus was never told');
  assert.equal((await w.d.q(`select count(*)::int as n from affiliate_coach.calls where status = 'live'`))[0].n, 0);
  // 6. What we start stays between 10 and 21 o'clock.
  for (const x of rows.filter((x) => ['monday', 'parcel', 'order_new', 'order_delivered', 'still_waiting', 'call_reminder', 'evening', 'silent', 'posted'].includes(x.kind) || /^task:\d+:[2-7]$/.test(x.dedupe_key))) { const h = (new Date(x.at).getUTCHours() + 5) % 24; assert.ok(h >= 10 && h < 21, `${x.kind} at ${h}`); }
  // 7. Nobody who has not joined gets anything.
  const ok = new Set([...joined].map((i) => w.phone(i))); assert.ok(toHer.every((x) => ok.has(x.to.phone)));
  // 8. Free text only inside her 24 hours; outside it always the approved form, never with an empty blank.
  for (const x of toHer.filter((x) => x.p.kind === 'text')) { const [l] = await w.d.q(`select max(at) as at from affiliate_coach.messages x join affiliate_coach.members m on m.id = x.member_id where m.wa_phone = $1 and x.direction = 'in' and x.at <= $2`, [x.to.phone, new Date(x.at.getTime() + 1000)]); assert.ok(x.at - new Date(l.at) < 24 * 3600_000, 'free text after 24 hours'); }
  assert.ok(toHer.filter((x) => x.p.kind === 'template').every((x) => x.p.params.every((p) => p && !/[\n\t]| {4}/.test(p))));
  // 9. Every message of hers was dealt with, account numbers are nowhere, and the only faults are the ones we made.
  assert.equal((await w.d.q(`select count(*)::int as n from affiliate_coach.messages where direction = 'in' and status <> 'done'`))[0].n, 0);
  assert.equal((await w.d.q(`select (select count(*) from affiliate_coach.call_turns where her like '%1234567%') + (select count(*) from affiliate_coach.questions where question like '%1234567%') as n`))[0].n, 0);
  assert.deepEqual([...new Set(w.logs.map((l) => l.replace(/ \d+/, '')))].filter((l) => !['pick: AI_529', 'listen: AI_529'].includes(l)), []);
  // 10. Her first week: tasks in order, one new task a day at most, the evening line only on the day of its task, and after the question nothing new until she writes.
  const day = (t) => new Date(new Date(t).getTime() + 5 * 3600_000).toISOString().slice(0, 10);
  let tasks = 0, evenings = 0, silents = 0, voiced = 0;
  for (const [, mem] of m) {
    const mine = rows.filter((x) => Number(x.member_id) === mem.id).sort((a, b) => Number(a.id) - Number(b.id)), ins = (await w.d.q(`select at from affiliate_coach.messages where member_id = $1 and direction = 'in' order by at`, [mem.id])).map((x) => new Date(x.at));
    const t = mine.filter((x) => /^task:\d+:\d$/.test(x.dedupe_key)), ns = t.map((x) => Number(x.dedupe_key.split(':')[2]));
    assert.deepEqual(ns, [...ns].sort((a, b) => a - b), 'tasks out of order'); assert.equal(new Set(ns).size, ns.length, 'a task twice'); assert.ok(ns.every((n) => n >= 1 && n <= 7));
    const days = t.filter((x) => !/:1$/.test(x.dedupe_key)).map((x) => day(x.at)); assert.equal(new Set(days).size, days.length, 'two new tasks on one day');
    for (const e of mine.filter((x) => x.kind === 'evening')) { const of = t.find((x) => x.dedupe_key.endsWith(':' + e.dedupe_key.split(':')[2])); assert.ok(of && day(of.at) === day(e.at) && new Date(e.at) - new Date(of.at) >= 6 * 3600_000, 'evening line on the wrong day or too soon'); evenings++; }
    for (const q of mine.filter((x) => x.kind === 'silent' && x.status === 'sent')) { const back = ins.find((a) => a > new Date(q.at)); assert.ok(!t.some((x) => new Date(x.at) > new Date(q.at) && (!back || new Date(x.at) < back)), 'a task after the question, before she wrote'); silents++; }
    if (ns.some((n) => n === 5 || n === 6)) assert.ok((await w.d.q('select 1 from affiliate_coach.v_parcels where affiliate_id = $1', [mem.affiliate_id])).length, 'a task with the piece before her parcel');
    tasks += t.length; voiced += mine.filter((x) => x.kind === 'task_voice').length;
  }
  assert.ok(tasks > 25 && evenings > 3 && silents > 1 && voiced > 1, `the first week was lived: ${tasks} tasks, ${evenings} evening lines, ${silents} questions, ${voiced} voice notes`);
});
