/** Her first week: the coach leads. One task a day, one reminder, one question after two silent days, then Mondays only. */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../lib/texts.ts';
import { buildRequest, formRequest } from '../lib/whatsapp.ts';
import { A, OWNER, world } from './world.mjs';

const start = async (o = {}) => { const w = await world({ women: 3, firstWeek: true, ...o }); await w.wakeOwner(); return w; }; // Monday 4 Jan 2027, 11:00 in Pakistan
const kinds = async (w, i) => (await w.d.q(`select x.kind from affiliate_coach.messages x join affiliate_coach.members m on m.id = x.member_id where m.affiliate_id = $1 and x.direction = 'out' order by x.id`, [i])).map((x) => x.kind);
const member = async (w, i) => (await w.d.q('select * from affiliate_coach.members where affiliate_id = $1', [i]))[0];
const ticks = async (w, hours) => { for (let h = 0; h < hours; h++) { w.hours(1); await A.tick(w.d); } };
const TITLES = ['Ho gaya', 'Sun lein', 'Call karein'];

test('the day she joins: the welcome names the daily tasks, and the first task follows at once with its three buttons', async () => {
  const w = await start(); await w.join(1);
  assert.deepEqual(await kinds(w, 1), ['ask_lang', 'welcome', 'task']);
  const t = w.last(w.phone(1)).p;
  assert.equal(t.body, 'Aaj ka kaam (1/7): apni Instagram bio mein apna code WOMAN110 likhein. Do minute ka kaam hai.');
  assert.deepEqual(t.buttons, [{ id: 't:done:1', title: 'Ho gaya' }, { id: 't:hear:1', title: 'Sun lein' }, { id: 't:call', title: 'Call karein' }]);
  assert.match(w.to(w.phone(1)).at(-2).p.body, /Pehle hafte roz ek chhota kaam/);
  await w.join(3, 'en'); assert.match(w.last(w.phone(3)).p.body, /^Today's task \(1\/7\): put your code WOMAN310 in your Instagram bio\./); assert.deepEqual(w.last(w.phone(3)).p.buttons.map((b) => b.title), ['Done', 'Listen', 'Call']);
  for (let i = 0; i < 5; i++) await A.tick(w.d); assert.equal((await kinds(w, 1)).filter((k) => k === 'task').length, 1, 'once');
});

test('the same evening one reminder, not before seven, not when she has done it or has written, and never twice', async () => {
  const w = await start(); await w.join(1); await w.join(2); await w.join(3, 'en');
  await w.write(w.phone(2), 'Ho gaya', { button: 't:done:1' }); assert.equal(w.last(w.phone(2)).p.body, 'Zabardast Womanc! Kal subah agla kaam bhejti hoon.');
  w.picks['shukriya'] = { smalltalk: true }; await w.write(w.phone(3), 'shukriya');
  await ticks(w, 7); assert.ok(!(await kinds(w, 1)).includes('evening'), 'six in the evening is too early');
  await ticks(w, 1);
  assert.equal(w.last(w.phone(1)).p.body, 'Salam Womanb! Aaj ka kaam abhi baqi hai: apni Instagram bio mein apna code WOMAN110 likhein. Do minute ka kaam hai. Koi mushkil ho to yahin likh dein, main madad karti hoon.');
  await ticks(w, 1); assert.equal((await kinds(w, 1)).filter((k) => k === 'evening').length, 1);
  assert.ok(!(await kinds(w, 2)).includes('evening'), 'she did it'); assert.ok(!(await kinds(w, 3)).includes('evening'), 'she wrote after the task');
});

test('a new task each morning at ten, one a day; "ho gaya" written out counts as the button', async () => {
  const w = await start(); await w.join(1);
  await w.write(w.phone(1), 'ho gaya'); assert.match(w.last(w.phone(1)).p.body, /^Zabardast/); assert.equal((await member(w, 1)).task_done, 1);
  await ticks(w, 22); assert.equal((await member(w, 1)).week_day, 1, 'nine in the morning: not yet');
  await ticks(w, 1); assert.equal(w.last(w.phone(1)).p.body, T.TEMPLATES.task2.roman); assert.equal((await member(w, 1)).week_day, 2);
  await ticks(w, 10); assert.equal((await kinds(w, 1)).filter((k) => k === 'task').length, 2, 'one a day');
  await w.write(w.phone(1), 'Ho gaya', { button: 't:done:2' }); await ticks(w, 14); assert.equal(w.last(w.phone(1)).p.body, T.TEMPLATES.task3.roman);
});

test('outside her 24 hours a task goes as the approved form, and its buttons come back to us', async () => {
  const w = await start(); await w.join(1); await w.write(w.phone(1), 'Ho gaya', { button: 't:done:1' });
  await w.d.q(`update affiliate_coach.members set last_in_at = last_in_at - interval '3 hours'`); // she last wrote a little earlier, so that tomorrow at ten her 24 hours are over
  await ticks(w, 23);
  const p = w.last(w.phone(1)).p; assert.deepEqual(p, { kind: 'template', name: 'coach_task2_roman_v3', language: 'ur', params: [], quick: ['t:done:2', 't:hear:2', 't:call'] });
  const req = buildRequest({ phone: '92300', userId: null }, p); assert.deepEqual(req.template.components, [0, 1, 2].map((i) => ({ type: 'button', sub_type: 'quick_reply', index: String(i), parameters: [{ type: 'payload', payload: p.quick[i] }] })));
  assert.deepEqual(buildRequest({ phone: '92300', userId: null }, { kind: 'template', name: 'coach_task1_en_v3', language: 'en', params: ['SANA10'], quick: ['a'] }).template.components[0], { type: 'body', parameters: [{ type: 'text', text: 'SANA10' }] });
  assert.deepEqual(buildRequest({ phone: '92300', userId: null }, { kind: 'audio', mediaId: 'm1', body: 'x' }), { messaging_product: 'whatsapp', recipient_type: 'individual', to: '92300', type: 'audio', audio: { id: 'm1' } });
});

test('two silent days: one question with three buttons and no new task; "no time" gets the task once more, and her week goes on', async () => {
  const w = await start(); await w.join(1);
  await ticks(w, 23); assert.equal((await member(w, 1)).week_day, 2, 'day two: the next task');
  await ticks(w, 24);
  const q = w.last(w.phone(1)).p; assert.equal(q.params ? q.name : q.body, 'coach_silent_roman_v3'); assert.deepEqual(q.quick, ['s:time', 's:unclear', 's:parcel']);
  assert.equal((await member(w, 1)).week_day, 2, 'no third task'); await ticks(w, 30); assert.equal((await kinds(w, 1)).filter((k) => k === 'silent').length, 1); assert.equal((await member(w, 1)).week_day, 2);
  await w.write(w.phone(1), 'Waqt nahi mila', { button: 's:time' });
  assert.equal(w.last(w.phone(1)).p.body, 'Koi baat nahi. Jab do minute milein, bas yeh ek kaam kar lein: das logon ke naam likhein jo aap ko jaante hain: cousin, dost, class fellow, ammi ki saheli.');
  await ticks(w, 24); assert.equal((await member(w, 1)).week_day, 3, 'the week goes on'); assert.equal((await member(w, 1)).silent_at, null);
});

test('"not clear" offers the voice note and the call; "parcel or size" goes to Mirza; a woman who never answers gets Mondays only', async () => {
  const w = await start({ calls: true }); await w.join(1); await w.join(2);
  await ticks(w, 47); await w.write(OWNER, 'ok');
  await w.write(w.phone(1), 'Samajh nahi aaya', { button: 's:unclear' });
  assert.match(w.last(w.phone(1)).p.body, /^Main samjha deti hoon\./); assert.deepEqual(w.last(w.phone(1)).p.buttons.map((b) => b.id), ['t:hear:2', 't:call']);
  await w.write(w.phone(1), 'Parcel ya size', { button: 's:parcel' });
  assert.match(w.last(OWNER).p.body, /Question from @woman1:\n"She says her parcel or the size is in the way of her task\."/); assert.equal(w.last(w.phone(1)).p.body, T.FLOW.hold.roman);
  await ticks(w, 24 * 6); const m = await member(w, 2); assert.equal(m.mode, 'monday'); assert.equal(m.week_day, 2);
  const n = w.to(w.phone(2)).length; await ticks(w, 48); assert.equal(w.to(w.phone(2)).length, n, 'nothing more from the first week');
  await w.write(OWNER, 'TASKS'); assert.match(w.last(OWNER).p.body, /@woman2: stopped at task 2, Mondays only, done 0/);
});

test('tasks five to seven wait for her parcel; a woman who has already posted goes straight to the last one; the seventh closes the week', async () => {
  const w = await start(); await w.join(1); await w.join(2);
  await w.post('OLD', 'woman2', 'my honest review', 3);
  const day = async () => { for (const i of [1, 2]) await w.write(w.phone(i), 'Ho gaya', { button: 't:done:' + (await member(w, i)).week_day }); await ticks(w, 24); };
  await day(); await day(); await day();
  assert.equal((await member(w, 1)).week_day, 4); assert.equal((await member(w, 2)).week_day, 4);
  await day(); assert.equal((await member(w, 1)).week_day, 4, 'no parcel yet: the video can wait'); assert.equal((await member(w, 2)).week_day, 7, 'she has posted already');
  assert.equal(w.last(w.phone(2)).p.body, T.TEMPLATES.task7.roman);
  await w.parcel(1, 'Woman1'); await ticks(w, 1); assert.equal((await member(w, 1)).week_day, 5, 'the piece is there: the video, the same morning'); await ticks(w, 6); assert.equal((await member(w, 1)).week_day, 5);
  await w.write(w.phone(2), 'Ho gaya', { button: 't:done:7' });
  assert.equal(w.last(w.phone(2)).p.body, 'Bohat khoob Womanc! Pehla hafta mukammal. Ab har Monday ek post aur hafte ka ek kaam aaye ga. Jab chahein yahin likhein.');
  await ticks(w, 24); assert.equal((await member(w, 2)).mode, 'monday');
});

test('Sun lein: the task in writing until Mirza has heard the seven voice notes; then one recording for everyone, in her language', async () => {
  const w = await start(); await w.join(1); await w.join(3, 'en');
  await w.write(w.phone(1), 'Sun lein', { button: 't:hear:1' });
  assert.equal(w.last(w.phone(1)).p.kind, 'text'); assert.match(w.last(w.phone(1)).p.body, /^Aaj ka kaam \(1\/7\)/); assert.equal(w.spoken, undefined, 'nothing is recorded before his OK');
  await w.write(OWNER, 'HEAR');
  const heard = w.to(OWNER).filter((s) => s.p.kind === 'audio'); assert.equal(heard.length, 7); assert.deepEqual(heard.map((s) => s.p.body), T.WEEK_VOICE.map((t) => t.ur)); assert.match(w.last(OWNER).p.body, /write VOICE OK/);
  assert.ok(!w.to(w.phone(1)).some((s) => s.p.kind === 'audio'));
  await w.write(OWNER, 'VOICE OK');
  await w.write(w.phone(1), 'Sun lein', { button: 't:hear:1' }); await w.write(w.phone(1), 'Sun lein', { button: 't:hear:1' });
  const a = w.to(w.phone(1)).filter((s) => s.p.kind === 'audio'); assert.equal(a.length, 2); assert.equal(a[0].p.mediaId, heard[0].p.mediaId, 'the recording he heard'); assert.equal(w.spoken.length, 7, 'recorded once');
  await w.write(w.phone(3), 'Listen', { button: 't:hear:1' }); assert.equal(w.last(w.phone(3)).p.body, "Today's task: put your code in your Instagram bio. It takes two minutes."); assert.equal(w.spoken.at(-1).lang, 'en');
  for (const t of T.WEEK_VOICE) { assert.ok(!/[A-Za-z0-9{}]/.test(t.ur.replaceAll(T.VOICE_NAME.ur, '')), 'Urdu script only but for the name, no code, no number: ' + t.ur); assert.ok(!/\d|\{/.test(t.en)); assert.ok(!/Posheri|پَوشَری/.test(t.ur + t.en), 'the name as Mirza chose it by ear'); }
  assert.ok(T.WEEK_VOICE[2].ur.includes('میں نے ' + T.VOICE_NAME.ur + ' کا سوٹ')); assert.ok(T.WEEK_VOICE[2].en.includes('this ' + T.VOICE_NAME.en + ' suit'));
  for (const f of A.formDefs()) assert.ok(!/Poch/i.test(f.body), 'the voice spelling never reaches a written message');
  const before = w.uploads; w.move(21 * 86400_000); await w.write(w.phone(1), 'Sun lein', { button: 't:hear:1' });
  assert.equal(w.spoken.length, 8, 'not recorded again: the voice would say it differently'); assert.equal(w.uploads, before + 1, 'handed to WhatsApp again before it forgets the file'); assert.equal(w.uploaded.at(-1), w.uploaded[0], 'the very recording Mirza heard');
});

test('REDO: one task recorded again for Mirza, and that take is what the women get from then on', async () => {
  const w = await start(); await w.join(1); await w.write(OWNER, 'HEAR'); await w.write(OWNER, 'VOICE OK'); assert.equal(w.spoken.length, 7);
  await w.write(OWNER, 'REDO 3'); assert.equal(w.spoken.length, 8); assert.equal(w.spoken.at(-1).text, T.WEEK_VOICE[2].ur);
  const sent = w.to(OWNER).filter((s) => s.p.kind === 'audio'); assert.equal(sent.length, 8); assert.match(w.last(OWNER).p.body, /new recording of task 3 in Urdu\. It replaces the old one\. Not right yet\? Write REDO 3 for another\./);
  await w.d.q(`update affiliate_coach.members set week_day = 3`); await w.write(w.phone(1), 'Sun lein', { button: 't:hear:3' });
  assert.equal(w.to(w.phone(1)).filter((s) => s.p.kind === 'audio').at(-1).p.mediaId, sent.at(-1).p.mediaId, 'the new take, not the old one'); assert.equal(w.spoken.length, 8);
  w.move(21 * 86400_000); await w.write(w.phone(1), 'Sun lein', { button: 't:hear:3' }); assert.equal(w.spoken.length, 8); assert.match(w.uploaded.at(-1), /^take 8: /, 'the new take is the one kept');
  await w.write(OWNER, 'REDO 3 EN'); assert.equal(w.spoken.at(-1).lang, 'en'); assert.match(w.last(OWNER).p.body, /task 3 in English.*REDO 3 EN/);
  await w.write(w.phone(1), 'REDO 3'); assert.equal(w.spoken.length, 9, 'an affiliate cannot');
});

test('Call karein: her call link when the calls are on, a question for Mirza when they are not', async () => {
  const on = await start({ calls: true }); await on.join(1); await on.write(on.phone(1), 'Call karein', { button: 't:call' });
  assert.match(on.last(on.phone(1)).p.body, /https:\/\/coach\.example\/call\/[\w-]+/);
  const off = await start(); await off.join(1); await off.write(off.phone(1), 'Call karein', { button: 't:call' });
  assert.match(off.last(OWNER).p.body, /She tapped "Call karein"/); assert.equal(off.last(off.phone(1)).p.body, T.FLOW.hold.roman);
});

test('she posts: praise and the next step once, with her own link', async () => {
  const w = await start(); await w.join(1); await w.post('NEW', 'woman1', 'love it', 0); await ticks(w, 1); await ticks(w, 1);
  const p = w.to(w.phone(1)).filter((s) => /post dekh li/.test(s.p.body || ''));
  assert.equal(p.length, 1); assert.equal(p[0].p.body, 'Aap ki post dekh li Womanb, zabardast! Ab agla qadam: jis jis ne comment ya tareef ki, har ek ko ek ghantay ke andar apna link DM karein. Link: https://posheri.com/discount/WOMAN110 . Koi sawal ho to yahin likhein.');
});

test('the Monday scoreboard: her rank and the leader in numbers, the first bonus while it is open, and never a name', async () => {
  const w = await start(); 
  assert.equal(await A.scoreLine(w.d, 1, 'roman'), T.SCORE.none.roman);
  await w.order('a', 2); await w.order('b', 2); await w.order('c', 3); await w.order('d', 3, { status: 'void' }); await w.order('e', 1, { flag: 'burst' });
  assert.equal(await A.scoreLine(w.d, 2, 'roman'), 'Is hafte ka scoreboard: aap 1 number par hain, 3 affiliates mein. Sab se aage wali ki 2 sales hain, aap ki 2.');
  assert.equal(await A.scoreLine(w.d, 3, 'en'), "This week's scoreboard: you are number 2 of 3 affiliates. The leader has 2 sales, you have 1.");
  assert.equal(await A.scoreLine(w.d, 1, 'roman'), 'Is hafte ka scoreboard: aap 3 number par hain, 3 affiliates mein. Sab se aage wali ki 2 sales hain, aap ki 0. Rs 500 bonus se aap 1 sale door hain.');
  for (const i of [1, 2, 3]) assert.ok(!/woman/i.test(await A.scoreLine(w.d, i, 'en')));
  w.clock = new Date('2027-03-02T06:00:00Z'); await w.order('f', 2); assert.ok(!/bonus/.test(await A.scoreLine(w.d, 1, 'roman')), 'the bonus is over; a new month counts anew');
});

test('paused, not approved or stopped: no task, no reminder, no question', async () => {
  const w = await start(); await w.join(1); await w.join(2); await w.write(w.phone(2), 'STOP'); await w.write(OWNER, 'PAUSE');
  const n = w.sent.filter((s) => s.to.phone !== OWNER).length; await ticks(w, 80); assert.equal(w.sent.filter((s) => s.to.phone !== OWNER).length, n);
  await w.write(OWNER, 'RESUME'); await ticks(w, 24); assert.ok(w.to(w.phone(1)).length > 3); assert.equal(w.to(w.phone(2)).filter((s) => s.at > w.sent[n - 1].at).length, 0, 'she said STOP');
  const u = await world({ women: 2, firstWeek: true, approved: false }); await u.join(1); await ticks(u, 60); assert.equal(u.sent.filter((s) => s.to.phone !== OWNER).length, 0);
});

test('WhatsApp refuses a task (the form is not approved yet): tried once a day, Mirza told once a day, and the task goes out when it can', async () => {
  const w = await start(); await w.join(1); await w.write(w.phone(1), 'Ho gaya', { button: 't:done:1' });
  await w.d.q(`update affiliate_coach.members set last_in_at = last_in_at - interval '3 hours'`);
  w.waMode = 'refuse'; await ticks(w, 23); await ticks(w, 6);
  const tries = await w.d.q(`select status from affiliate_coach.messages where dedupe_key like 'task:%:2'`); assert.equal(tries.length, 1); assert.equal(tries[0].status, 'failed'); assert.equal((await member(w, 1)).week_day, 1);
  assert.equal((await w.d.q(`select count(*)::int as n from affiliate_coach.messages where kind = 'task_refused'`))[0].n, 1);
  w.waMode = 'ok'; await w.write(w.phone(1), 'salam'); await ticks(w, 24); assert.equal((await member(w, 1)).week_day, 2);
});

test('FORMS: every form of this version goes to Meta once, with its buttons and an example for each blank, and Mirza sees where they stand', async () => {
  const w = await start(); await w.write(OWNER, 'FORMS');
  const all = A.formDefs(); assert.equal(all.length, 1 + Object.keys(T.TEMPLATES).length * 2); assert.equal(w.forms.length, all.length);
  assert.match(w.last(OWNER).p.body, new RegExp(`^Forms for v3: ${all.length} in all\\. Sent to Meta just now: ${all.length}\\.\\nApproved 0, in review ${all.length}, rejected 0\\.`));
  for (const f of all) {
    assert.match(f.name, /^coach_[a-z0-9_]+_v3$/); assert.equal((f.body.match(/\{\{\d+\}\}/g) || []).length, f.examples.length, f.name); assert.ok(f.buttons.every((b) => b.length <= 20));
    const r = formRequest(f); assert.equal(r.components[0].type, 'BODY'); assert.equal(Boolean(r.components[0].example), f.examples.length > 0); assert.equal(r.components.length, f.buttons.length ? 2 : 1);
  }
  assert.deepEqual(formRequest(all.find((f) => f.name === 'coach_silent_roman_v3')).components[1], { type: 'BUTTONS', buttons: ['Waqt nahi mila', 'Samajh nahi aaya', 'Parcel ya size'].map((text) => ({ type: 'QUICK_REPLY', text })) });
  assert.deepEqual(all.find((f) => f.name === 'coach_task4_en_v3').buttons, ['Done', 'Listen', 'Call']);
  for (const f of all) { const en = /_en_v3$/.test(f.name) || f.name === 'coach_owner_v3'; assert.equal(f.language, en ? 'en' : 'ur', f.name + ': filed under the language it is written in'); if (en) assert.ok(!/\b(aap|hai|likhein|kaam|hafte|nahi)\b/i.test(f.examples.join(' ')), f.name + ': an English form with a Roman Urdu example'); }
  w.forms[3].status = 'APPROVED'; w.forms[4].status = 'REJECTED'; await w.write(OWNER, 'FORMS');
  assert.equal(w.forms.length, all.length, 'nothing is sent twice'); assert.match(w.last(OWNER).p.body, /Approved 1, in review \d+, rejected 1\.\nRejected: /); assert.ok(!/Sent to Meta just now/.test(w.last(OWNER).p.body));
  const x = await start(); x.formsRefuse = /task3/; await x.write(OWNER, 'FORMS'); assert.match(x.last(OWNER).p.body, /Meta did not take: coach_task3_roman_v3: 400: refused/);
});

test('FORMS does not run longer than it may: five forms at a time, and what is left goes with the next FORMS', async () => {
  const w = await start(); let now = 0, most = 0; const submit = w.d.wa.forms.submit;
  w.d.wa.forms.submit = async (f) => { most = Math.max(most, ++now); await new Promise((r) => setTimeout(r, 5)); const r = await submit(f); now--; return r; };
  const first = await A.formsText(w.d, 0); assert.equal(w.forms.length, 5); assert.match(first, /Sent to Meta just now: 5\./); assert.match(first, /Still to send: 30\. Write FORMS again and I send them\./);
  const rest = await A.formsText(w.d); assert.equal(w.forms.length, 35); assert.match(rest, /Sent to Meta just now: 30\./); assert.ok(!/Still to send/.test(rest)); assert.equal(most, 5, 'five at a time');
  assert.equal(new Set(w.forms.map((f) => f.name)).size, 35, 'none twice');
});

test('an affiliate cannot use the new commands, and a button she never got does nothing wrong', async () => {
  const w = await start(); await w.join(1);
  for (const c of ['FORMS', 'HEAR', 'VOICE OK', 'TASKS']) await w.write(w.phone(1), c);
  assert.equal(w.forms.length, 0); assert.equal(w.spoken, undefined); assert.equal(await A.setting(w.d, 'tasks_voice'), null);
  await w.write(w.phone(1), 'x', { button: 't:done:7' }); assert.equal((await member(w, 1)).task_done, 1, 'no further than the task she has'); assert.match(w.last(w.phone(1)).p.body, /Kal subah agla kaam/);
  await w.write(w.phone(1), 'x', { button: 't:hear:99' }); assert.match(w.last(w.phone(1)).p.body, /\(7\/7\)/);
});
