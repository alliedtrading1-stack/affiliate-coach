/** The weekly call, situation by situation. */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../lib/texts.ts';
import { cutOff } from '../lib/call.ts';
import { A, C, OWNER, world } from './world.mjs';

const MON = '2027-01-04T04:00:00Z'; // Monday, 9 in the morning in Pakistan
const L = T.CALL, ur = (...ids) => ids.map((id) => (L[id] ?? T.ANSWERS[id]).ur).join(' ');
/** A Monday with a post of the week, sent to everyone on Mirza's tap, so that every woman has her call link. */
async function monday(o = {}) {
  const w = await world({ women: 4, at: MON, calls: true, ...o }); for (let i = 1; i <= 4; i++) await w.join(i, i === 2 ? 'en' : 'roman'); await w.wakeOwner();
  await w.post('A1', 'woman4', 'Rinkari Buzz, my honest review. Height 5\'4, size M'); w.hours(1.1); await A.tick(w.d);
  await w.write(OWNER, 'Send to all', { button: w.last(OWNER).p.buttons[0].id }); w.link = (i) => w.to(w.phone(i)).map(w.text).join('\n').match(/https:\/\/coach\.example\/call\/[\w-]+/)[0]; return w;
}
const talk = async (c, ...words) => { const out = []; for (const x of words) out.push(await c.turn(x)); return out; };

test('a whole call in Urdu: her numbers, one question, the post, the task, the bonus, her questions, goodbye', async () => {
  const w = await monday(); const c = await w.call(1, w.link(1)); w.senses['ابھی نہیں لکھے'] = { reply: 'no' }; w.senses['ڈیلیوری کتنے کی ہے؟'] = { answers: ['delivery'] };
  assert.equal(c.said[0], 'السلام علیکم Womanb! ' + ur('open').replace('السلام علیکم {name}! ', '') + ' ' + ur('ready'));
  const r = await talk(c, 'جی ہاں', 'ابھی نہیں لکھے', 'جی', 'ڈیلیوری کتنے کی ہے؟', 'نہیں شکریہ');
  assert.equal(r[0].say, ur('numbers_none', 'waiting_ask'));
  assert.equal(r[1].say, ur('waiting_no') + ' اس ہفتے کی پوسٹ Womane کی ہے۔ کیا اچھا ہے: اپنا قد اور سائز بتایا، اپنی سچی رائے لکھی، ڈریس کا نام لکھا۔ یہ بھی شامل کریں: کیپشن کے آخر میں کمنٹ لنک لکھیں۔ لنک آپ کے واٹس ایپ پر ہے۔ اس ہفتے کا کام: دس جاننے والوں کو وائس نوٹ بھیجیں۔ کر لیں گی؟');
  assert.equal(r[2].say, ur('task_yes', 'bonus', 'your_turn')); assert.equal(r[3].say, ur('delivery', 'more'));
  assert.equal(r[4].say, 'بہت شکریہ Womanb! اگلے ہفتے پھر بات کریں گے۔ اللہ حافظ!'); assert.equal(r[4].ends, true);
  w.move(180_000); await A.tick(w.d); await w.write(OWNER, 'CALLS');
  assert.match(w.last(OWNER).p.body, /^Calls this week: 1 of 4 women\.\n• @woman1, 1 min: ten names written: no; task: yes; asked about delivery\nNot yet: @woman2, @woman3, @woman4\.\nPAGE shows every word\.$/);
});
test('the same call in English', async () => {
  const w = await monday(); const c = await w.call(2, w.link(2)), r = await talk(c, 'yes', 'no', 'ok', 'no thanks');
  assert.match(c.said[0], /^Hi Womanc! I'm Posheri's automatic assistant\. .* Do you have five minutes to talk now\?$/); assert.match(r[0].say, /^No order has come in with your code yet\. Have you written down ten people who know you\?$/);
  assert.match(r[1].say, /This week's post is by Womane\. What works: she says her height and size, she gives her honest opinion, she names the dress\. Add this too: end the caption with Comment LINK\./); assert.match(r[2].say, /^Well done! January bonus: 500 rupees for your first sale and 1,000 rupees more/); assert.equal(r[3].say, 'Thank you Womanc! We will talk again next week. Bye!'); assert.ok(r[3].ends);
});
test('the question of the week follows from her own data', async () => {
  const w = await monday(); await w.live(`insert into posheri.ai_pr_packages (id, creator, product_title, product_handle, delivered_at) values (1, 'Woman2', 'Rinkari Buzz', 'rinkari-buzz', $1)`, [w.clock]); await w.order('1', 3, { base: 526500 }); await w.order('2', 3, { base: 200000, status: 'delivered', delivered: w.clock });
  const first = async (i, yes) => (await (await w.call(i, w.link(i))).turn(yes)).say;
  assert.match(await first(1, 'جی'), /دس جاننے والوں کے نام/); assert.match(await first(2, 'yes'), /Your parcel has arrived\. Is your video ready\?/); assert.match(await first(4, 'جی'), /تعریف کی، کیا آپ نے انہیں اپنا لنک بھیجا؟/);
  assert.equal(await first(3, 'جی'), 'اس مہینے ڈیلیور ہونے والے آرڈرز: ایک۔ راستے میں: ایک۔ اس مہینے کی کمائی: دو سو روپے۔ ' + ur('sold_ask'));
  const c = await w.call(4); assert.match((await c.turn('جی')).say, /مبارک ہو، اس ہفتے کی پوسٹ آپ کی ہے! اس ہفتے کا کام/);
});
test('no time now: goodbye, and the same link asks again next time', async () => {
  const w = await monday(); w.senses['بعد میں کرتے ہیں'] = { reply: 'later' }; let c = await w.call(1, w.link(1)); const r = await c.turn('بعد میں کرتے ہیں'); assert.equal(r.say, ur('later')); assert.ok(r.ends);
  w.hours(3); await A.tick(w.d); await w.write(OWNER, 'CALLS'); assert.match(w.last(OWNER).p.body, /0 of 4 women/);
  c = await w.call(1, w.link(1)); assert.equal(c.said[0], 'السلام علیکم Womanb! واپس آنے کا شکریہ۔ ' + ur('ready')); assert.equal((await c.turn('جی')).say, ur('numbers_none', 'waiting_ask'));
});
test('the line breaks: she comes back to the question where it broke; after a finished call only her own questions are left', async () => {
  const w = await monday(); let c = await w.call(1, w.link(1)); await talk(c, 'جی', 'نہیں'); w.move(300_000); await A.tick(w.d);
  assert.equal((await w.d.q('select status from affiliate_coach.calls where id = $1', [c.id]))[0].status, 'broken');
  c = await w.call(1, w.link(1)); assert.match(c.said[0], /^السلام علیکم Womanb! واپس آنے کا شکریہ۔ اس ہفتے کا کام: .* کر لیں گی؟$/); await talk(c, 'جی', 'نہیں'); assert.ok(c.over);
  c = await w.call(1, w.link(1)); assert.equal(c.said[0], 'السلام علیکم Womanb! واپس آنے کا شکریہ۔ ' + ur('your_turn')); assert.ok((await c.turn('نہیں')).ends);
  const told = await w.d.q(`select count(*)::int as n from affiliate_coach.call_turns where 'bonus' = any (ids)`); assert.equal(told[0].n, 1, 'the bonus is told once');
});
test('silence: she is asked once whether she hears us, then the call ends; "yes, I hear you" is no answer to the question before', async () => {
  const w = await monday(); let c = await w.call(1, w.link(1)); await c.turn('جی'); assert.equal((await c.turn(null)).say, ur('silence')); assert.equal((await c.turn('جی')).say, ur('waiting_ask')); assert.match((await c.turn('جی')).say, /^بہت اچھا! اب ہر ایک کو/);
  assert.equal((await c.turn('...')).say, ur('silence')); const r = await c.turn(null); assert.equal(r.say, ur('silence_end')); assert.ok(r.ends);
});
test('"say that again" repeats the question; words without sense are asked for once more, then the talk goes on', async () => {
  const w = await monday(); const c = await w.call(1, w.link(1)); w.senses['کیا کہا؟'] = { repeat: true };
  await c.turn('جی'); assert.equal((await c.turn('کیا کہا؟')).say, ur('waiting_ask')); assert.equal((await c.turn('ہیلو ٹرک')).say, ur('unclear', 'waiting_ask')); assert.match((await c.turn('ٹرک ٹرک')).say, /کر لیں گی؟$/);
});
test('she cuts in before the question is out: her "ji" is not taken for an answer', async () => {
  const w = await monday(); const c = await w.call(1, w.link(1)); await c.turn('جی'); assert.equal((await c.turn('جی', { cut: 'ابھی آپ کے کوڈ' })).say, ur('waiting_ask')); assert.match((await c.turn('جی')).say, /^بہت اچھا!/);
  assert.equal(cutOff('Eins. Kommt das Paket?', 'Eins.'), true); assert.equal(cutOff('Eins. Kommt das Paket?', 'Eins. Kommt das Pak'), false, 'she heard most of it'); assert.equal(cutOff('Eins. Kommt das Paket?', 'Eins, kommt das Paket'), false); assert.equal(cutOff('Eins. Zwei?', 'ganz anderes'), false); assert.equal(cutOff('Eins?', null), false);
});
test('she goes on speaking: the last version counts, and Mirza gets one question, not two', async () => {
  const w = await monday(); const c = await w.call(1, w.link(1)); for (const x of ['مجھے بیس', 'مجھے بیس فیصد چاہیے']) w.senses[x] = { ask: true };
  await talk(c, 'جی', 'جی', 'جی'); await c.turn('مجھے بیس', { replaced: true }); assert.equal((await c.turn('مجھے بیس فیصد چاہیے')).say, ur('hold', 'more')); assert.equal((await c.turn('مجھے بیس فیصد چاہیے')).say, ur('hold', 'more')); await c.turn('نہیں');
  const q = await w.d.q('select question from affiliate_coach.questions'); assert.deepEqual(q.map((x) => x.question), ['(on the call) مجھے بیس فیصد چاہیے\n(on the call) مجھے بیس فیصد چاہیے']);
});
test('what no answer covers goes to Mirza; his own words reach her on WhatsApp, also a day later', async () => {
  const w = await monday(); w.senses['کیا ایک اور سوٹ مل سکتا ہے'] = { ask: true, urgent: false }; const c = await w.call(1, w.link(1)); await talk(c, 'جی', 'جی', 'جی', 'کیا ایک اور سوٹ مل سکتا ہے', 'نہیں');
  const n = w.to(OWNER).filter((s) => /Question from @woman1/.test(s.p.body)).at(-1); assert.match(n.p.body, /\(on the call\) کیا ایک اور سوٹ مل سکتا ہے/); w.hours(26); await w.write(OWNER, 'Nahi, filhal ek hi.', { replyTo: n.waId });
  assert.equal(w.text(w.last(w.phone(1))), '[coach_answer_roman_v2] Womanb | Nahi, filhal ek hi.');
});
test('a link asked for by voice arrives in her chat; an unknown name is not guessed; the email address is written, not only said', async () => {
  const w = await monday(); w.senses['رنکاری بز کا لنک'] = { piece: 'Rinkari Buzz' }; w.senses['وہ نیلا والا'] = { piece: 'nila wala' }; w.senses['واپسی'] = { answers: ['returns'] }; const c = await w.call(1, w.link(1)); await talk(c, 'جی', 'جی', 'جی');
  assert.equal((await c.turn('رنکاری بز کا لنک')).say, ur('link_sent', 'more')); assert.equal((await c.turn('وہ نیلا والا')).say, ur('link_unknown', 'more')); assert.match(w.to(w.phone(1)).map(w.text).join('\n'), /Rinkari Buzz\nPrice Rs 5,850, aap ke link se Rs 5,265[\s\S]*discount\/WOMAN110\?redirect=\/products\/rinkari-buzz/);
  await talk(c, 'واپسی', 'نہیں'); assert.match(w.text(w.last(w.phone(1))), /posheri\.official@gmail\.com/); assert.deepEqual(w.listened.pieces.slice(0, 2), ['Rinkari Buzz', 'Olive Bloom Kurta']);
});
test('she reads out an account number: it is not kept anywhere, and she is told where it belongs', async () => {
  const w = await monday(); const c = await w.call(1, w.link(1)); await talk(c, 'جی', 'جی', 'جی'); assert.match((await c.turn('میرا اکاؤنٹ 0123 4567 8901 2345 ہے')).say, new RegExp('^' + ur('no_details')));
  assert.equal((await w.d.q(`select count(*)::int as n from affiliate_coach.call_turns where her ~ '\\d{4}'`))[0].n, 0); assert.ok(!/4567/.test(w.listened.words));
});
test('"are you a robot?" gets the truth, at any point, and the talk goes on', async () => {
  const w = await monday(); w.senses['آپ کون؟ انسان ہیں؟'] = { who: true }; const c = await w.call(1, w.link(1)); assert.equal((await c.turn('آپ کون؟ انسان ہیں؟')).say, ur('who', 'ready')); await c.turn('جی'); assert.equal((await c.turn('آپ کون؟ انسان ہیں؟')).say, ur('who', 'waiting_ask'));
});
test('the AI is down: yes and no still work, a question reaches Mirza, the call ends properly', async () => {
  const w = await monday(); w.listenFails = true; const c = await w.call(1, w.link(1)), r = await talk(c, 'جی ہاں', 'نہیں', 'جی', 'پیسے کب ملیں گے؟', 'نہیں'); assert.equal(r[3].say, ur('hold', 'more')); assert.ok(r[4].ends); assert.match(w.to(OWNER).map((s) => s.p.body).join('\n'), /پیسے کب ملیں گے؟/);
});
test('she wants to stop, or never stops: both end politely', async () => {
  const w = await monday(); w.senses['مجھے جانا ہے'] = { bye: true }; let c = await w.call(1, w.link(1)); await c.turn('جی'); let r = await c.turn('مجھے جانا ہے'); assert.match(r.say, /^بہت شکریہ Womanb!/); assert.ok(r.ends);
  w.senses['سوال'] = { answers: ['cod'] }; c = await w.call(3, w.link(3)); await talk(c, 'جی', 'جی', 'جی'); let n = 0; while (!c.over && n < 60) { await c.turn('سوال'); n++; } assert.ok(n <= 9, 'questions end after ' + n);
});
test('the lucky draw is not told until it is released; then once on the call, and never in a message', async () => {
  const w = await monday(); w.senses['لکی ڈرا'] = { answers: ['draw'] }; let c = await w.call(1, w.link(1)); await talk(c, 'جی', 'جی', 'جی'); assert.ok(!/لکی/.test(c.said.join(' '))); assert.equal((await c.turn('لکی ڈرا')).say, ur('draw', 'more'));
  w.d.voice.draw = true; c = await w.call(3, w.link(3)); const r = await talk(c, 'جی', 'جی', 'جی', 'لکی ڈرا'); assert.equal(r[2].say, ur('task_yes', 'bonus', 'draw_told', 'your_turn')); assert.equal(r[3].say, ur('draw_told', 'more')); assert.ok(!w.sent.some((s) => /lucky|لکی/i.test(w.text(s))));
});
test('the bonus: told on her first January call, answered while it runs, a matter for Mirza after that', async () => {
  const at = async (iso) => { const w = await world({ women: 1, at: iso, calls: true }); w.senses['بونس'] = { answers: ['bonus'] }; await w.join(1); const c = await w.call(1); await talk(c, 'جی', 'جی'); return [c.said.at(-1).includes(ur('bonus')), (await c.turn('بونس')).say]; };
  assert.deepEqual(await at('2026-12-30T06:00:00Z'), [false, ur('bonus', 'more')]); assert.deepEqual(await at('2027-01-20T06:00:00Z'), [true, ur('bonus', 'more')]); assert.deepEqual(await at('2027-02-10T06:00:00Z'), [false, ur('bonus', 'more')]); assert.deepEqual(await at('2027-03-01T06:00:00Z'), [false, ur('hold', 'more')]);
  const w = await world({ women: 1, at: '2027-01-05T06:00:00Z', calls: true }); await w.join(1); const heard = []; for (let i = 0; i < 3; i++) { const c = await w.call(1); await talk(c, 'جی', 'جی', 'نہیں'); heard.push(c.said.join(' ').includes(ur('bonus'))); w.hours(24 * 7); } assert.deepEqual(heard, [true, false, false], 'told once, not every week');
});
test('Mirza typed his own task: the call points to her chat instead of reading out what nobody has checked', async () => {
  const w = await world({ women: 2, at: MON, calls: true }); await w.join(1); await w.join(2); await w.wakeOwner(); await w.post('A1', 'woman2', 'Rinkari Buzz, comment LINK'); w.hours(1.1); await A.tick(w.d);
  await w.write(OWNER, 'sirf Rinkari Buzz dikhayein', { replyTo: w.last(OWNER).waId }); await w.write(OWNER, 'Send to all', { button: w.last(OWNER).p.buttons[0].id }); const c = await w.call(1); await talk(c, 'جی', 'جی'); assert.match(c.said.at(-1), /اس ہفتے کا کام آپ کے واٹس ایپ پر لکھا ہے۔ کر لیں گی؟$/); assert.match(w.text(w.last(w.phone(1))), /kaam: sirf Rinkari Buzz dikhayein/);
});
test('her own rate is spoken, never the standard one', async () => {
  const w = await monday(); await w.live('update posheri.ai_affiliates set fixed_rate_pct = 20 where id = 1'); w.senses['کمیشن'] = { answers: ['commission'] }; const c = await w.call(1, w.link(1)); await talk(c, 'جی', 'جی', 'جی'); assert.equal((await c.turn('کمیشن')).say, L.more.ur.replace(/^/, T.FLOW.own_rate.ur.replace('{pct}', 'بیس') + ' '));
});
test('a link opens her own call and nothing else', async () => {
  const w = await monday(), url = w.link(1), why = async (u) => (await C.startCall(w.d, u.split('/call/')[1] ?? u)).why; assert.equal(await why('x'), 'closed'); assert.equal(await why('AAAAAAAAAAAAAAAAAAAA'), 'closed'); assert.equal(await why("' or 1=1 --"), 'closed');
  const c = await w.call(1, url); assert.deepEqual(await C.takeTurn(w.d, { token: c.token, visit: 2, place: 2, words: 'جی' }), { say: '', ends: true, call: null }, 'another visit'); assert.equal((await C.takeTurn(w.d, { token: 'AAAAAAAAAAAAAAAAAAAA', visit: 1, place: 2, words: 'جی' })).ends, true);
  const off = async (change, back) => { await change(); assert.equal(await why(url), 'closed'); assert.equal((await C.takeTurn(w.d, { token: c.token, visit: 1, place: 2, words: 'جی' })).say, ''); await back(); };
  await off(() => A.setSetting(w.d, 'paused', 'yes'), () => A.setSetting(w.d, 'paused', 'no')); await off(async () => { w.d.approved = false; }, async () => { w.d.approved = true; }); const v = w.d.voice; await off(async () => { w.d.voice = undefined; }, async () => { w.d.voice = v; });
  await w.write(w.phone(1), 'STOP'); assert.equal(await why(url), 'closed'); await w.write(w.phone(1), 'START'); for (let i = 0; i < 4; i++) assert.equal((await C.startCall(w.d, c.token)).ok, true); assert.equal(await why(url), 'closed', 'five visits are enough'); w.hours(24 * 10); assert.equal(await why(w.link(3)), 'closed', 'last week\'s link');
});
test('two phones press start at the same moment: one call', async () => {
  const w = await monday(), t = w.link(1).split('/call/')[1], r = await Promise.all([C.startCall(w.d, t), C.startCall(w.d, t)]); assert.equal(r.filter((x) => x.ok).length, 1);
});
test('ten hours of talk in a month are enough: then no more calls, and Mirza hears why, once', async () => {
  const w = await monday(); await w.d.q('update affiliate_coach.calls set seconds = 36001 where member_id = 2'); const t = w.link(1).split('/call/')[1]; for (let i = 0; i < 3; i++) assert.equal((await C.startCall(w.d, t)).why, 'busy'); assert.equal(w.to(OWNER).filter((s) => /Calls have used 600 minutes/.test(s.p.body)).length, 1);
});
test('evening summary at eight, once and only on days with calls; Thursday he decides about the reminder', async () => {
  const w = await monday(); const all = (re) => w.to(OWNER).filter((s) => re.test(s.p.body || '')); const c = await w.call(1, w.link(1)); w.senses['سوٹ'] = { ask: true }; await talk(c, 'جی', 'نہیں', 'نہیں', 'سوٹ', 'نہیں');
  const day = async (h) => { for (let i = 0; i < h * 6; i++) { w.move(600_000); await A.tick(w.d); if (i % 100 === 0) await w.write(OWNER, 'ok'); } };
  await day(13); assert.equal(all(/^Calls today/).length, 1); assert.match(all(/^Calls today/)[0].p.body, /^Calls today: 1\.\n• @woman1, 1 min: ten names written: no; task: no; 1 question for you\n\nThis week 1 of 4 women have talked\./); assert.equal((all(/^Calls today/)[0].at.getUTCHours() + 5) % 24, 20);
  await day(24); assert.equal(all(/^Calls today/).length, 1, 'no calls, no summary'); await day(48); const n = all(/have not opened this week's call/); assert.equal(n.length, 1); assert.match(n[0].p.body, /^3 women have not opened this week's call yet: @woman2, @woman3, @woman4\./); assert.equal(n[0].at.getUTCDay(), 4);
  const before = w.sent.length; const w2 = w.to(w.phone(3)).length; w.hours((24 + 12 - ((w.clock.getUTCHours() + 5) % 24)) % 24); await w.write(OWNER, 'Remind them', { button: n[0].p.buttons[0].id }); assert.match(w.last(OWNER).p.body, /Reminder sent to 3 women|That week is over/); await w.write(OWNER, 'Remind them', { button: n[0].p.buttons[0].id });
  assert.equal(w.to(w.phone(3)).length, w2 + 1); assert.match(w.text(w.last(w.phone(3))), /^\[coach_call_roman_v2\] Womand \| https:\/\/coach\.example\/call\//); assert.equal(w.to(w.phone(1)).filter((s) => /call_roman/.test(w.text(s))).length, 0, 'the one who talked is left alone'); assert.ok(w.sent.length > before);
});
test('before the voice is approved there are no calls at all', async () => {
  const w = await monday({ calls: false }); assert.throws(() => w.link(1), TypeError, 'no link in the Monday message'); assert.match(w.text(w.last(w.phone(1))), /Is hafte ka kaam/); const v = await world({ women: 1 }); await v.join(1); await v.wakeOwner(); await v.write(OWNER, 'CALLS'); assert.match(v.last(OWNER).p.body, /not switched on yet/); assert.equal(await C.offerCall(v.d, { id: 1 }), null);
});
test('names are spoken as Mirza spells them in Urdu', async () => {
  const w = await monday(); await w.write(OWNER, 'NAME @woman1 Maham ماہم'); const c = await w.call(1, w.link(1)); assert.match(c.said[0], /^السلام علیکم ماہم! میں پَوشَری کی/); await w.write(w.phone(1), 'x'); await w.write(OWNER, 'CHAT @woman1'); assert.match(w.last(OWNER).p.body, /^@woman1, last/);
});
