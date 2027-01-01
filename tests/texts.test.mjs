import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import * as T from '../lib/texts.ts';
import { bonusRunning, numbers, pkDate, rateFor } from '../lib/facts.ts';
import { cleanPick, cleanSense, claudeListener, claudePicker, hideNumbers, quickSense, roughSense, HEAR_SYSTEM, PICK_SYSTEM } from '../lib/picker.ts';
import { enSpeech, part, urNumber } from '../lib/speech.ts';
import { callPass, transcriber, voiceAgent } from '../lib/voice.ts';
import { readRequest, speak } from '../lib/brain.ts';
import { callName, FACTS } from '../lib/facts.ts';
import { buildRequest, cloudApi, parseWebhook, validSignature } from '../lib/whatsapp.ts';
import { findProducts, herLink } from '../lib/products.ts';
import { A, PRODUCTS } from './world.mjs';

const groups = { ANSWERS: T.ANSWERS, FLOW: T.FLOW, TEMPLATES: T.TEMPLATES, GOOD: T.GOOD, ADD: T.ADD, HER_NUMBERS: T.HER_NUMBERS, CALL: T.CALL, PAGE: T.PAGE, NO_NAME: { no_name: T.NO_NAME }, INVITE: { invite: T.INVITE }, TASKS: Object.fromEntries(T.TASKS.map((t, i) => [i, t])) };
groups.WEEK = T.WEEK; groups.SCORE = T.SCORE; groups.BTN = T.BTN;
groups.SPOKEN = Object.fromEntries(Object.entries(T.ANSWERS).filter(([, a]) => a.call).map(([id, a]) => [id, a.call]));
const every = Object.entries(groups).flatMap(([g, o]) => Object.entries(o).flatMap(([id, t]) => ['roman', 'en'].map((l) => ({ g, id, l, t: t[l], other: t[l === 'en' ? 'roman' : 'en'] }))));

test('every text exists in both languages with the same figures and the same blanks', () => {
  const fig = (s) => (s.match(/\d+(,\d{3})*/g) || []).sort().join(' '), blanks = (s) => (s.match(/\{\{?\w+\}?\}/g) || []).sort().join(' ');
  for (const x of every) { assert.ok(x.t?.trim(), `${x.g}.${x.id}.${x.l}`); assert.equal(fig(x.t.replace(/START|STOP/g, '')), fig(x.other), `${x.g}.${x.id}: figures differ`); assert.equal(blanks(x.t), blanks(x.other), `${x.g}.${x.id}: blanks differ`); }
});
test('only figures that Mirza has decided appear anywhere', () => {
  const ok = new Set(['10', '12', '15', '25', '1', '14', '1,000', '350', '7', '48', '500', '12,000', '31', '21', '2', '3', '5', '22', '7,000', '4', '6']); // 4 and 6 only as the number of a task, "(4/7)"
  assert.equal(FACTS.drawRs, 7000);
  for (const x of every) for (const n of x.t.replace(/\{\{\d+\}\}/g, '').match(/\d+(,\d{3})*/g) || []) assert.ok(ok.has(n), `${x.g}.${x.id}: ${n}`);
});
test('no text mentions the draw, a price draw word, another brand, LAAM or staff names', () => {
  for (const x of every) if (!/^draw/.test(x.id)) assert.ok(!/lucky|draw|raffle|prize|inaam|berry|scruberie|laam|streetrack|allmed|mirza/i.test(x.t), `${x.g}.${x.id}.${x.l}`);
  assert.ok(!/lucky|draw|raffle|prize|inaam/i.test(T.ANSWERS.draw.roman + T.ANSWERS.draw.en)); assert.match(T.CALL.draw_told.en, /lucky draw/, 'the one line about it, for the call only');
  for (const [id, t] of [...Object.entries(T.ANSWERS), ...Object.entries(T.CALL)]) if (!/^draw/.test(id)) assert.ok(!/لکی|ڈرا|انعام|مرزا|(^| )لام( |$)|بیری|اسکروبیری/.test(t.ur), id);
});
test('lengths WhatsApp accepts; forms do not begin or end with a blank and have no two blanks side by side', () => {
  for (const x of every) {
    assert.ok(x.t.length < 1000, `${x.g}.${x.id}`);
    if (x.g === 'TEMPLATES') { assert.ok(!/^\{\{|\}\}\W*$/.test(x.t), x.id); assert.ok(!/\}\}\s*\{\{/.test(x.t), x.id); const n = (x.t.match(/\{\{\d+\}\}/g) || []).map((v) => +v.slice(2, -2)); assert.deepEqual(n, n.map((_, i) => i + 1), x.id + ': in order'); assert.ok(x.t.replace(/\{\{\d+\}\}/g, '').split(/\s+/).length > n.length * 3, x.id + ': enough words around the blanks'); }
  }
  assert.ok((T.JOIN_WORDS + T.ASK_LANG + T.UNKNOWN_SENDER).length < 1000);
  assert.throws(() => T.fill('Hi {name}', {}), /NOT_FILLED/); assert.throws(() => T.renderTemplate('parcel', 'en', ['a']), /NOT_FILLED/); assert.equal(T.oneLine(' a\n\nb   c\t '), 'a / b c'); assert.equal(T.oneLine(''), '-');
});
test('rates and months as on her private page', () => {
  assert.deepEqual([0, 9, 10, 24, 25, 90].map((n) => rateFor(n, null)), [10, 10, 12, 12, 15, 15]); assert.equal(rateFor(30, 8), 8);
  const o = (d, s = 'delivered') => ({ order_id: d, order_name: d, created_at: new Date(d), base_minor: 100000, status: s, delivered_at: s === 'delivered' ? new Date(d) : null, on_hold: false });
  assert.deepEqual(numbers([o('2027-01-05'), o('2026-12-30'), o('2027-01-06', 'pending')], null, new Date('2027-01-20')), { pending: 1, delivered: 1, all: 3, pct: 10, earnedRs: 100 });
  assert.equal(bonusRunning(new Date('2027-02-21T18:00:00Z')), true); assert.equal(bonusRunning(new Date('2027-02-21T19:30:00Z')), false); assert.equal(pkDate(new Date('2027-01-31T19:00:00Z')), '2027-02-01');
});
test('whatever the AI returns, only known answers survive, and nothing known means ask', () => {
  assert.deepEqual(cleanPick({ answers: ['cod', 'free_dress', 'cod', 7], smalltalk: true }), { answers: ['cod'], piece: null, numbers: false, call: false, smalltalk: false, ask: false, urgent: false });
  for (const x of [null, {}, { answers: 'cod' }, { answers: ['toString', '__proto__'] }, { piece: '  ' }]) assert.equal(cleanPick(x).ask, true);
  assert.equal(cleanPick({ urgent: true, smalltalk: true }).ask, true);
  assert.ok(!/secret|mirza/i.test(PICK_SYSTEM + HEAR_SYSTEM));
});
test('the AI call: forced choice, small model, her words marked as a message', async () => {
  let body; const pick = claudePicker({ apiKey: 'k', fetchImpl: async (_, o) => { body = JSON.parse(o.body); return Response.json({ content: [{ type: 'tool_use', name: 'choose', input: { answers: ['cod'] } }] }); } });
  assert.deepEqual((await pick('cod?', [{ from: 'us', text: 'hi' }])).answers, ['cod']); assert.deepEqual(body.tool_choice, { type: 'tool', name: 'choose' }); assert.match(body.messages[0].content, /We: hi[\s\S]*<message>\ncod\?\n<\/message>/);
  await assert.rejects(claudePicker({ apiKey: 'k', fetchImpl: async () => new Response('x', { status: 529 }) })('a', []), /AI_529/);
});
test('hiding numbers leaves prices, dates, order numbers and shop links alone', () => {
  for (const s of ['order #1074 for Rs 12,000', '5 feet 4, size 38', 'https://posheri.com/cart/44971417731247:1', 'posheri.com/cart/44971417731247:1?discount=X', '24-12-2026']) assert.deepEqual(hideNumbers(s), { text: s, hidden: false });
  for (const s of ['0300-1234567', '+92 300 123 4567', 'PK36SCBL0000001123456702', '1234 5678 9012 3456']) assert.equal(hideNumbers(s).hidden, true, s);
});
test('webhook: signature, our number only, hidden phone numbers, buttons, quoted replies, failures', () => {
  const raw = '{"a":"✨"}', sig = 'sha256=' + createHmac('sha256', 's3').update(raw).digest('hex');
  assert.ok(validSignature(raw, sig, 's3')); for (const [r, h, k] of [[raw + ' ', sig, 's3'], [raw, sig, 'x'], [raw, null, 's3'], [raw, 'sha256=zz', 's3'], [raw, sig, '']]) assert.ok(!validSignature(r, h, k));
  const wrap = (value) => ({ object: 'whatsapp_business_account', entry: [{ id: '1', changes: [{ field: 'messages', value: { messaging_product: 'whatsapp', metadata: { phone_number_id: 'P' }, ...value } }] }] });
  const r = parseWebhook(wrap({
    contacts: [{ profile: { name: 'A' }, user_id: 'PK.1' }],
    messages: [{ from_user_id: 'PK.1', id: 'm1', timestamp: '1798000000', type: 'text', text: { body: 'salam' }, context: { id: 'q1' } }, { from: '92300', from_user_id: 'PK.2', id: 'm2', timestamp: '1798000000', type: 'interactive', interactive: { type: 'button_reply', button_reply: { id: 'lang:en', title: 'English' } } },
      { from: '92300', id: 'm3', timestamp: '1798000000', type: 'button', button: { payload: 'x', text: 'OK' } }, { from: '92300', id: 'm4', timestamp: '1', type: 'audio', audio: { id: '9' } }, { type: 'system', system: { type: 'user_changed_user_id', previous_user_id: 'PK.1', user_id: 'PK.9' } }, { id: 'broken' }],
    statuses: [{ id: 'o1', status: 'failed', errors: [{ code: 131026, title: 'undeliverable' }] }],
  }), 'P');
  assert.deepEqual(r.incoming.map((x) => [x.waId, x.userId, x.phone, x.text, x.button, x.contextId, x.type]), [['m1', 'PK.1', null, 'salam', null, 'q1', 'text'], ['m2', 'PK.2', '92300', 'English', 'lang:en', null, 'interactive'], ['m3', null, '92300', 'OK', 'x', null, 'button'], ['m4', null, '92300', '', null, null, 'audio']].map((x) => (x[0] === 'm3' || x[0] === 'm4' ? [x[0], r.incoming.find((y) => y.waId === x[0]).userId, ...x.slice(2)] : x)));
  assert.deepEqual(r.changes, [{ oldUserId: 'PK.1', newUserId: 'PK.9', phone: null }]); assert.deepEqual(r.statuses, [{ waId: 'o1', status: 'failed', error: '131026: undeliverable' }]);
  assert.equal(parseWebhook(wrap({ messages: [{ from: '1', id: 'x', type: 'text', text: { body: 'a' } }] }), 'OTHER').incoming.length, 0); assert.equal(parseWebhook({}, 'P').incoming.length, 0);
});
test('sending: phone first, WhatsApp id when the phone is hidden; what counts as refused and as unclear', async () => {
  assert.equal(buildRequest({ phone: '92300', userId: 'PK.1' }, { kind: 'text', body: 'a' }).to, '92300'); const b = buildRequest({ phone: null, userId: 'PK.1' }, { kind: 'template', name: 'n', language: 'en', params: ['a'] }); assert.equal(b.recipient, 'PK.1'); assert.ok(!('to' in b)); assert.deepEqual(b.template.components[0].parameters, [{ type: 'text', text: 'a' }]);
  const send = (f) => cloudApi({ token: 't', phoneNumberId: 'P', fetchImpl: f }).send({ phone: '1', userId: null }, { kind: 'text', body: 'a' });
  assert.deepEqual(await send(async () => Response.json({ messages: [{ id: 'w' }] })), { ok: true, waId: 'w' }); assert.equal((await send(async () => Response.json({ error: { code: 131047, message: 'x' } }, { status: 400 }))).refused, true);
  assert.equal((await send(async () => new Response('', { status: 502 }))).refused, false); assert.equal((await send(async () => { throw new Error('timeout'); })).refused, false);
});
test('names of pieces: common words do not count, one wrong letter is forgiven', () => {
  const f = (q) => findProducts(q, PRODUCTS).map((p) => p.handle);
  assert.deepEqual(f('mujhe rinkari buzz ka link bhej dein'), ['rinkari-buzz']); assert.deepEqual(f('olive bloom'), ['olive-bloom-kurta']); assert.deepEqual(f('olive'), ['olive-bloom-kurta', 'olive-polka-flow-dress']); assert.deepEqual(f('mocha lines dress'), ['mocha-line-flow-dress']); assert.deepEqual(f('dress ka link'), []); assert.deepEqual(f(''), []);
  assert.equal(herLink('A B10', null), 'https://posheri.com/discount/A%20B10'); assert.match(A.newKey(), /^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
});

/* ---------- the voice ---------- */

const spoken = [...Object.entries(T.ANSWERS), ...Object.entries(T.CALL), ...Object.entries(T.GOOD), ...Object.entries(T.ADD), ...T.TASKS.map((t, i) => ['task' + i, t]), ['own_rate', T.FLOW.own_rate]];
test('Urdu number words: all from 0 to 99 differ, and the joints are right', () => {
  const all = Array.from({ length: 100 }, (_, i) => urNumber(i)); assert.equal(new Set(all).size, 100); assert.ok(all.every((w) => /^[\u0600-\u06FF]+$/.test(w)));
  assert.equal(urNumber(100), 'ایک سو'); assert.equal(urNumber(527), 'پانچ سو ستائیس'); assert.equal(urNumber(1000), 'ایک ہزار'); assert.equal(urNumber(12050), 'بارہ ہزار پچاس'); assert.equal(urNumber(250000), 'دو لاکھ پچاس ہزار'); assert.throws(() => urNumber(NaN)); assert.throws(() => urNumber(-1));
});
test('everything spoken has an Urdu line in Urdu script, with the figures of the written line', () => {
  const words = new Map(Array.from({ length: 100 }, (_, i) => [urNumber(i), i]));
  for (const [id, t] of spoken) {
    assert.ok(t.ur?.trim(), id + ' has no Urdu line'); assert.ok(!/[A-Za-z0-9]/.test(t.ur.replace(/\{\w+\}/g, '')), id + ': Latin letters or digits in the Urdu line');
    assert.deepEqual((t.ur.match(/\{\w+\}/g) || []).sort(), (t.roman.match(/\{\w+\}/g) || []).sort(), id + ': blanks differ');
    // every figure that is written is also spoken
    for (const n of t.roman.replace(/^\d\. /gm, '').match(/\d[\d,]*/g) || []) assert.ok(` ${t.ur.replace(/[۔،:؟!]/g, ' ')} `.includes(` ${urNumber(Number(n.replace(/,/g, '')))} `), `${id}: ${n} is not spoken`);
    // and no figure is spoken that is not written ("ek" and "do" are also everyday words)
    const written = new Set([...(t.en + ' ' + t.roman).matchAll(/\d[\d,]*/g)].flatMap((m) => { const n = Number(m[0].replace(/,/g, '')); return [n, Math.floor(n / 1000), Math.floor((n % 1000) / 100), n % 100]; }));
    const byName = { three: 3, five: 5, ten: 10, twice: 2, teen: 3, paanch: 5, das: 10 }; for (const w of (t.en + ' ' + t.roman).toLowerCase().split(/[^a-z]+/)) if (byName[w]) written.add(byName[w]);
    for (const w of t.ur.split(/[^\u0600-\u06FF]+/)) if (words.has(w) && words.get(w) > 2) assert.ok(written.has(words.get(w)), `${id}: speaks ${words.get(w)}, which is not written`);
  }
});
test('a line knows how it is read and how it is spoken; without her name the sentence has none', () => {
  const maham = { en: 'Maham', roman: 'Maham', ur: 'ماہم' }, none = { en: '', roman: '', ur: '' };
  assert.deepEqual(part('close', T.CALL.close, 'roman', { name: maham }), { id: 'close', read: 'Bohat shukriya Maham! Agle hafte phir baat karein ge. Allah Hafiz!', say: 'بہت شکریہ ماہم! اگلے ہفتے پھر بات کریں گے۔ اللہ حافظ!' });
  assert.equal(part('close', T.CALL.close, 'en', { name: none }).say, 'Thank you! We will talk again next week. Bye!'); assert.equal(part('open', T.CALL.open, 'roman', { name: none }).say.slice(0, 15), 'السلام علیکم! م');
  assert.equal(part('n', T.CALL.numbers, 'en', { delivered: 2, pending: 1, earned: { rs: 1053.4 } }).say, 'Orders delivered this month: 2. On the way: 1. Earned this month: 1,053 rupees.');
  assert.throws(() => part('n', T.CALL.numbers, 'roman', { delivered: 2 }), /NOT_FILLED/);
  assert.equal(enSpeech('1. Pay Rs 1,000 or 10%.\n2. Write "Comment LINK" to a.b@c.com 💕'), 'Pay 1,000 rupees or 10 percent. Write Comment LINK to a dot b at c dot com');
});
test('what to call her, from the names as they stand on Instagram', () => {
  for (const [raw, name] of [['Arfah_CH', 'Arfah'], ['MariyamKhan', 'Mariyam'], ['UGC with kanwal🦋🫧', 'Kanwal'], ['♡ 🥀𝑨𝒍𝒊𝒔𝒉𝒃𝒂 𐙚 ✨', 'Alishba'], ['zellea', 'Zellea'], ['Tayyaba Malik 💗✨', 'Tayyaba'], ['uroosa ali', 'Uroosa'], [null, ''], ['✨', ''], ['ugc creator', '']]) assert.equal(callName(raw), name);
  for (const [t, name] of [['Sana', 'Sana'], ['mera naam Sana hai', 'Sana'], ['Fatima Zara 💕', 'Fatima'], ['my name is hira', 'Hira'], ['mujhe link chahiye rinkari buzz ka', ''], ['kya?', ''], ['ok', ''], ['paise kab milenge', '']]) assert.equal(A.nameIn(t), name, t);
});
test('on the call: the commonest words need no AI, and without the AI a question is still a question', () => {
  for (const w of ['جی', 'جی ہاں۔', 'ہاں جی!', 'Ji haan', 'OK', 'ٹھیک ہے']) assert.equal(quickSense(w)?.reply, 'yes', w); for (const w of ['نہیں', 'جی نہیں، شکریہ۔', 'بس', 'No, thank you.', 'nahi']) assert.equal(quickSense(w)?.reply, 'no', w);
  for (const w of ['جی نہیں بنی ابھی تک', 'haan lekin paise kab', 'اچھا']) assert.equal(quickSense(w), null, w);
  for (const w of ['پیسے کب ملیں گے', 'commission kitna hai', 'how do I change my code']) assert.equal(roughSense(w).ask, true, w); assert.equal(roughSense('ابھی بن رہی ہے').ask, false);
  assert.deepEqual(cleanSense({ reply: 'perhaps', answers: ['cod', 'x', 'tax', 'base'], bye: 'yes' }), { reply: 'none', repeat: false, who: false, bye: false, answers: ['cod', 'tax'], piece: null, numbers: false, ask: false, urgent: false }); assert.equal(cleanSense(null).ask, false);
});
test('the AI that listens: forced choice, the shop\'s pieces at hand, her words marked, six seconds at most', async () => {
  let body; const listen = claudeListener({ apiKey: 'k', fetchImpl: async (_, o) => { body = JSON.parse(o.body); return Response.json({ content: [{ type: 'tool_use', name: 'heard', input: { reply: 'yes', piece: 'Rinkari Buzz' } }] }); } });
  const r = await listen('رنکاری بز کا لنک', 'Aur kuch?', ['Rinkari Buzz']); assert.equal(r.piece, 'Rinkari Buzz'); assert.deepEqual(body.tool_choice, { type: 'tool', name: 'heard' }); assert.match(body.system[0].text, /Pieces in the shop: Rinkari Buzz$/); assert.match(body.messages[0].content, /just said: Aur kuch\?[\s\S]*<words>\nرنکاری بز کا لنک\n<\/words>/);
  const alive = setTimeout(() => {}, 5000), slow = claudeListener({ apiKey: 'k', timeoutMs: 30, fetchImpl: (_, o) => new Promise((_, no) => o.signal.addEventListener('abort', () => no(o.signal.reason))) }); await assert.rejects(slow('a', 'b', []), /timeout|aborted/i); clearTimeout(alive);
});
test('the voice service is set so that it cannot say a word of its own', () => {
  for (const lang of ['roman', 'en']) {
    const c = voiceAgent({ brainUrl: 'https://x/api/call/brain', secretId: 's', voiceId: 'v', pieces: ['Rinkari Buzz'], lang }), a = c.conversation_config.agent, t = c.conversation_config.turn;
    assert.equal(a.prompt.llm, 'custom-llm'); assert.equal(a.prompt.custom_llm.url, 'https://x/api/call/brain'); assert.deepEqual(a.prompt.backup_llm_config, { preference: 'disabled' }); assert.equal(a.first_message, '{{opening}}'); assert.deepEqual(Object.keys(a.prompt.built_in_tools), ['end_call']);
    const line = (id) => part(id, T.CALL[id], lang).say; assert.equal(a.max_conversation_duration_message, line('time_up')); assert.equal(t.soft_timeout_config.message, line('thinking')); assert.equal(t.soft_timeout_config.use_llm_generated_message, false); assert.equal(t.speculative_turn, false);
    assert.equal(c.platform_settings.auth.enable_auth, true); assert.equal(c.platform_settings.privacy.record_voice, false); assert.equal(c.conversation_config.conversation.max_duration_seconds, 600);
  }
});
test('the voice service\'s format: what it sends is read, what we answer is one approved text and the word to hang up', () => {
  const x = (messages, extra = { call: 'tok', visit: 1 }) => readRequest({ messages, elevenlabs_extra_body: extra }), s = { role: 'system', content: 'p' }, us = (content) => ({ role: 'assistant', content }), her = (content) => ({ role: 'user', content });
  assert.deepEqual(x([s, us('A'), her('B')]), { token: 'tok', visit: 1, place: 2, words: 'B', heard: 'A' }); assert.deepEqual(x([s, us('A'), her('B'), us('C')]), { token: 'tok', visit: 1, place: 3, words: '', heard: 'C' }); assert.deepEqual(x([s, us('A'), her([{ type: 'text', text: 'B' }]), us(null), { role: 'tool', content: 'z' }]), { token: 'tok', visit: 1, place: 2, words: 'B', heard: 'A' });
  assert.equal(x([her('B')], {}), null); assert.equal(readRequest(null), null); assert.equal(readRequest({ messages: [her('a')] }), null);
  const parse = (t) => t.trim().split('\n\n').map((l) => l.replace(/^data: /, '')), a = parse(speak('سلام "x"', false)); assert.equal(a.at(-1), '[DONE]'); assert.equal(JSON.parse(a[0]).choices[0].delta.content, 'سلام "x"'); assert.equal(JSON.parse(a[1]).choices[0].finish_reason, 'stop');
  const b = parse(speak('Bye', true)); assert.deepEqual(JSON.parse(b[1]).choices[0].delta.tool_calls[0].function.name, 'end_call'); assert.equal(JSON.parse(b[2]).choices[0].finish_reason, 'tool_calls'); assert.equal(parse(speak('', true)).length, 3);
});
test('passes and voice notes: the key goes to the voice service only, and a refusal is an error, not a silence', async () => {
  let got; const ok = async (u, o) => { got = { u, h: o.headers['xi-api-key'], b: o.body }; return Response.json({ token: 'pass', text: ' salam ' }); };
  assert.equal(await callPass({ apiKey: 'k', agentId: 'a b', fetchImpl: ok }), 'pass'); assert.equal(got.u, 'https://api.elevenlabs.io/v1/convai/conversation/token?agent_id=a%20b'); assert.equal(got.h, 'k');
  assert.equal(await transcriber({ apiKey: 'k', fetchImpl: ok })(new Blob(['x'])), 'salam'); assert.equal(got.u, 'https://api.elevenlabs.io/v1/speech-to-text'); assert.equal(got.b.get('model_id'), 'scribe_v2');
  const no = async () => Response.json({}, { status: 401 }); await assert.rejects(callPass({ apiKey: 'k', agentId: 'a', fetchImpl: no }), /VOICE_PASS_401/); await assert.rejects(transcriber({ apiKey: 'k', fetchImpl: no })(new Blob(['x'])), /HEAR_401/);
});
test('fetching a voice note: only from Meta\'s own addresses', async () => {
  const api = (url) => cloudApi({ token: 't', phoneNumberId: 'P', fetchImpl: async (u) => /graph\.facebook/.test(u) ? Response.json({ url }) : new Response('AUDIO') });
  assert.equal(await (await api('https://lookaside.fbsbx.com/whatsapp_business/attachments/?mid=1').media('1')).text(), 'AUDIO'); for (const bad of ['https://evil.example/x', 'http://lookaside.fbsbx.com/x', 'https://fbsbx.com.evil.example/', undefined]) await assert.rejects(api(bad).media('1'), /MEDIA_/);
});
