import test from 'node:test';
import assert from 'node:assert/strict';
import { ANSWERS, FLOW, ASK_LANG, UNKNOWN_SENDER, renderTemplate } from '../lib/texts.ts';
import { A, AGENT, OWNER, pick, world } from './world.mjs';

test('the login can read four views and nothing else, and can change nothing of the shop', async () => {
  const w = await world();
  for (const sql of ['select * from posheri.ai_affiliates', 'select * from posheri.ai_affiliate_orders', `update affiliate_coach.v_affiliates set code = 'X'`, 'delete from affiliate_coach.v_orders', `insert into affiliate_coach.v_posts (media_id) values ('x')`, 'drop table affiliate_coach.members', 'delete from affiliate_coach.messages'])
    await assert.rejects(w.d.q(sql), /permission denied|must be owner|cannot (update|delete|insert)/i, sql);
  const a = (await w.d.q('select * from affiliate_coach.v_affiliates'))[0];
  assert.ok(!JSON.stringify(a).match(/SECRET|0123456789012|03001234567/), 'no page key, account or phone in what the agent can see');
});

test('her invite lets her in once; she picks a language and is welcomed', async () => {
  const w = await world(); await w.wakeOwner();
  const link = A.inviteLink(AGENT, await w.key(1));
  assert.match(link, /^https:\/\/wa\.me\/923000000099\?text=JOIN%20[A-Z0-9-]{14}%3A/);
  await w.write(w.phone(1), decodeURIComponent(link.split('text=')[1]));
  assert.equal(w.last(w.phone(1)).p.body, ASK_LANG);
  assert.deepEqual(w.last(w.phone(1)).p.buttons.map((b) => b.title), ['Roman Urdu', 'English']);
  await w.write(w.phone(1), 'English', { button: 'lang:en' });
  assert.match(w.last(w.phone(1)).p.body, /^Welcome Womanb!/);
  // the same invite from another phone
  await w.write('923119999999', decodeURIComponent(link.split('text=')[1]));
  assert.equal(w.last('923119999999').p.body, UNKNOWN_SENDER);
  assert.match(w.last(OWNER).p.body, /second phone/);
  const m = (await w.d.q('select wa_phone from affiliate_coach.members where affiliate_id = 1'))[0];
  assert.equal(m.wa_phone, w.phone(1));
});

test('two phones using one invite at the same moment: only one gets in', async () => {
  const w = await world(); const t = 'JOIN ' + await w.key(1);
  await Promise.all([w.write('923110000071', t), w.write('923110000072', t)]);
  assert.equal(w.sent.filter((s) => s.p.body === ASK_LANG).length, 1);
});

test('a stranger gets one pointer a day and nothing about the program; her words are not kept', async () => {
  const w = await world();
  await w.write('923119999999', 'my secret'); await w.write('923119999999', 'hello?'); await w.write('923119999999', 'JOIN AAAA-BBBB-CCCC');
  assert.equal(w.to('923119999999').length, 1);
  assert.equal((await w.d.q(`select count(*)::int as n from affiliate_coach.messages where body like '%secret%'`))[0].n, 0);
  for (let i = 0; i < 60; i++) await w.write('92399' + (1000000 + i), 'x');
  assert.equal(w.sent.filter((s) => s.p.body === UNKNOWN_SENDER).length, 50, 'strangers cannot run up a bill');
});

test('an approved question gets the approved words, two get both, and a repeated delivery gets no second answer', async () => {
  const w = await world(); await w.join(1); w.sent.length = 0;
  w.picks['delivery kitni?'] = pick({ answers: ['delivery'] });
  const x = await w.write(w.phone(1), 'delivery kitni?');
  assert.equal(w.last(w.phone(1)).p.body, ANSWERS.delivery.roman);
  for (let i = 0; i < 3; i++) await w.write(w.phone(1), 'delivery kitni?', { waId: x.waId });
  assert.equal(w.sent.length, 1);
  w.picks['cod aur wapsi?'] = pick({ answers: ['cod', 'returns'] });
  await w.write(w.phone(1), 'cod aur wapsi?');
  assert.equal(w.last(w.phone(1)).p.body, ANSWERS.cod.roman + '\n\n' + ANSWERS.returns.roman);
});

test('what no text covers goes to Mirza: she hears it once, he taps, she gets it once', async () => {
  const w = await world(); await w.join(1); await w.wakeOwner();
  await w.write(w.phone(1), 'mujhe 20% de dein');
  assert.equal(w.last(w.phone(1)).p.body, FLOW.hold.roman);
  const n = w.last(OWNER);
  assert.match(n.p.body, /@woman1:\n"mujhe 20% de dein"/); assert.match(n.p.body, /My suggestion:\nJi, yeh ho sakta hai\./);
  await w.write(w.phone(1), 'please?');
  assert.equal(w.to(w.phone(1)).length, 1, 'no second "let me check"');
  const n2 = w.last(OWNER); assert.match(n2.p.body, /mujhe 20% de dein\nplease\?/);
  await w.write(OWNER, 'Send suggestion', { button: n2.p.buttons[0].id });
  assert.equal(w.last(w.phone(1)).p.body, 'Ji, yeh ho sakta hai.');
  await w.write(OWNER, 'Send suggestion', { button: n2.p.buttons[0].id });
  assert.equal(w.to(w.phone(1)).length, 2, 'a second tap sends nothing');
  assert.match(w.last(OWNER).p.body, /already closed/);
});

test('Mirza answers in his own words: exactly those words go out', async () => {
  const w = await world(); await w.join(1); await w.join(2); await w.wakeOwner();
  await w.write(w.phone(1), 'q one'); await w.write(w.phone(2), 'q two');
  const first = w.to(OWNER).find((s) => /@woman1/.test(s.p.body));
  await w.write(OWNER, 'Nahi, abhi 10% hi hai. Shukriya!', { replyTo: first.waId });
  assert.equal(w.last(w.phone(1)).p.body, 'Nahi, abhi 10% hi hai. Shukriya!');
  assert.equal(w.to(w.phone(2)).at(-1).p.body, FLOW.hold.roman, 'the other woman gets nothing');
  // without replying to a notice he is asked first
  await w.write(OWNER, 'Haan theek hai');
  assert.match(w.last(OWNER).p.body, /Send this to @woman2\?/);
  assert.equal(w.to(w.phone(2)).length, 1);
  await w.write(OWNER, 'Yes, send', { button: w.last(OWNER).p.buttons[0].id });
  assert.equal(w.last(w.phone(2)).p.body, 'Haan theek hai');
});

test('with several open questions a loose sentence is never sent', async () => {
  const w = await world(); await w.join(1); await w.join(2); await w.wakeOwner();
  await w.write(w.phone(1), 'q one'); await w.write(w.phone(2), 'q two'); const before = w.sent.length;
  await w.write(OWNER, 'yes give it to her');
  assert.equal(w.sent.length, before + 1); assert.match(w.last(OWNER).p.body, /2 questions are open/);
});

test('Mirza asleep: one short note, everything waits, and all of it appears when he answers', async () => {
  const w = await world(); await w.join(1); await w.join(2); w.sent.length = 0;
  await w.write(w.phone(1), 'q one'); await w.write(w.phone(2), 'q two');
  await w.write('923119999999', 'JOIN ' + await w.key(1)); // also a note
  assert.deepEqual(w.to(OWNER).map((s) => s.p.kind), ['template']);
  await w.write(OWNER, 'OK');
  const got = w.to(OWNER).slice(1).map((s) => s.p.body);
  assert.equal(got.length, 3); assert.ok(got.some((t) => /second phone/.test(t)) && got.some((t) => /@woman1/.test(t)) && got.some((t) => /@woman2/.test(t)));
});

test('an answer after 24 hours goes out in the approved form, on one line', async () => {
  const w = await world(); await w.join(1); await w.wakeOwner();
  await w.write(w.phone(1), 'q'); w.hours(26); await w.write(OWNER, 'WAITING');
  await w.write(OWNER, 'Line one.\nLine two.', { replyTo: w.to(OWNER).filter((s) => /Question from/.test(s.p.body)).at(-1).waId });
  const s = w.last(w.phone(1)); assert.equal(s.p.kind, 'template'); assert.equal(s.p.name, 'coach_answer_roman_v2'); assert.deepEqual(s.p.params, ['Womanb', 'Line one. / Line two.']);
});

test('she hears once, before her 24 hours end, that her question is not forgotten', async () => {
  const w = await world({ at: '2027-01-05T06:00:00Z' }); await w.join(1); await w.wakeOwner();
  await w.write(w.phone(1), 'q'); // 11:00 in Pakistan
  for (let i = 0; i < 26 * 6; i++) { w.move(600_000); await A.tick(w.d); }
  const late = w.to(w.phone(1)).filter((s) => s.p.body === FLOW.still_waiting.roman);
  assert.deepEqual(late.map((s) => s.at.toISOString().slice(0, 13)), ['2027-01-06T05'], 'her 18th hour is at night, so it goes at ten in the morning');
  const v = await world({ at: '2027-01-05T11:00:00Z' }); await v.join(1); await v.wakeOwner(); await v.write(v.phone(1), 'q'); // 16:00
  for (let i = 0; i < 26 * 6; i++) { v.move(600_000); await A.tick(v.d); }
  assert.equal(v.to(v.phone(1)).filter((s) => s.p.body === FLOW.still_waiting.roman).length, 1);
});

test('STOP stops everything we start; a question is still answered; START brings it back', async () => {
  const w = await world(); await w.join(1); await w.wakeOwner();
  await w.write(w.phone(1), 'Stop'); assert.equal(w.last(w.phone(1)).p.body, FLOW.stopped.roman);
  await w.order('1', 1); await A.tick(w.d); assert.equal(w.to(w.phone(1)).length, 1);
  w.picks['cod?'] = pick({ answers: ['cod'] }); await w.write(w.phone(1), 'cod?'); assert.equal(w.last(w.phone(1)).p.body, ANSWERS.cod.roman);
  await w.write(w.phone(1), 'start'); assert.equal(w.last(w.phone(1)).p.body, FLOW.started.roman);
  await A.tick(w.d); assert.match(w.last(w.phone(1)).p.body, /Aap ke code se order #1 aaya/);
});

test('PAUSE: affiliates get nothing, not even answers; what they write is kept', async () => {
  const w = await world(); await w.join(1); await w.wakeOwner(); await w.write(OWNER, 'pause'); w.picks['cod?'] = pick({ answers: ['cod'] });
  await w.write(w.phone(1), 'cod?'); await w.write(w.phone(1), 'something else'); await w.order('1', 1); await A.tick(w.d);
  assert.equal(w.to(w.phone(1)).length, 0);
  await w.write(OWNER, 'my answer', { replyTo: w.to(OWNER).filter((s) => /Question from/.test(s.p.body)).at(-1).waId });
  assert.equal(w.to(w.phone(1)).length, 0); assert.match(w.last(OWNER).p.body, /paused, so nothing was sent/);
  await w.write(OWNER, 'RESUME'); await w.write(OWNER, 'my answer', { replyTo: w.to(OWNER).filter((s) => /Question from/.test(s.p.body)).at(-1).waId });
  assert.equal(w.last(w.phone(1)).p.body, 'my answer');
});

test('before Mirza has approved the texts, no affiliate receives anything at all', async () => {
  const w = await world({ approved: false }); await w.wakeOwner(); await w.join(1); w.picks['cod?'] = pick({ answers: ['cod'] });
  await w.write(w.phone(1), 'cod?'); await w.order('1', 1); await w.post('p1', 'woman1', 'my honest review, comment LINK'); await A.tick(w.d);
  const r = w.to(OWNER).find((s) => /Monday message/.test(s.p.body)); await w.write(OWNER, 'Send to all', { button: r.p.buttons[0].id });
  assert.equal(w.sent.filter((s) => s.to.phone !== OWNER).length, 0); assert.match(w.last(OWNER).p.body, /not approved yet/);
});

test('the AI being down never means silence: she is told, Mirza is asked', async () => {
  const w = await world(); await w.join(1); await w.wakeOwner(); w.pickFails = true; w.d.suggest = async () => { throw new Error('AI_529'); };
  await w.write(w.phone(1), 'cod?'); assert.equal(w.last(w.phone(1)).p.body, FLOW.hold.roman);
  assert.match(w.last(OWNER).p.body, /"cod\?"/); assert.deepEqual(w.last(OWNER).p.buttons.map((b) => b.title), ['No reply needed']);
});

test('account and card numbers are never stored, and never reach the AI or Mirza', async () => {
  const w = await world(); await w.join(1); await w.wakeOwner();
  for (const t of ['my easypaisa 0300 1234567', 'IBAN PK36SCBL0000001123456702', 'card 4242-4242-4242-4242', '35202-1234567-1']) {
    await w.write(w.phone(1), t); assert.ok(w.to(w.phone(1)).some((s) => s.p.body === FLOW.no_details_here.roman)); assert.match(w.picked, /\[number hidden\]/);
  }
  const all = JSON.stringify(await w.d.q('select * from affiliate_coach.messages')) + JSON.stringify(await w.d.q('select * from affiliate_coach.questions')) + JSON.stringify(w.to(OWNER));
  assert.ok(!/1234567|0000001123456702|4242-4242/.test(all));
  w.sent.length = 0; await w.write(w.phone(1), 'yeh link theek hai? https://posheri.com/cart/44971417731247:1 order #1074 Rs 5,265');
  assert.ok(!w.to(w.phone(1)).some((s) => s.p.body === FLOW.no_details_here.roman), 'a shop link is not an account number');
});

test('voice notes and photos get an honest line; stickers get nothing', async () => {
  const w = await world(); await w.join(1); w.sent.length = 0;
  await w.write(w.phone(1), '', { type: 'image' }); assert.equal(w.last(w.phone(1)).p.body, FLOW.please_type.roman);
  for (const media of ['mumble', 'gone', null]) { await w.write(w.phone(1), '', { type: 'audio', media }); assert.equal(w.last(w.phone(1)).p.body, FLOW.voice_unclear.roman); }
  await w.write(w.phone(1), '', { type: 'sticker' }); await w.write(w.phone(1), '', { type: 'reaction' }); assert.equal(w.sent.length, 4);
});

test('a voice note is written down once and answered like a message; numbers in it are not kept', async () => {
  const w = await world(); await w.join(1); await w.wakeOwner(); w.sent.length = 0;
  w.heard.n1 = 'ڈیلیوری کتنے کی ہے'; w.picks['ڈیلیوری کتنے کی ہے'] = pick({ answers: ['delivery'] });
  const x = await w.write(w.phone(1), '', { type: 'audio', media: 'n1' }); assert.equal(w.last(w.phone(1)).p.body, ANSWERS.delivery.roman);
  await w.write(w.phone(1), '', { type: 'audio', media: 'n1', waId: x.waId }); assert.equal(w.sent.length, 1);
  w.heard.n2 = 'میرا نمبر 0300 1234567 ہے'; await w.write(w.phone(1), '', { type: 'audio', media: 'n2' }); assert.ok(w.to(w.phone(1)).some((s) => s.p.body === FLOW.no_details_here.roman));
  assert.equal((await w.d.q(`select count(*)::int as n from affiliate_coach.messages where body like '%1234567%'`))[0].n, 0); assert.ok(!/1234567/.test(w.last(OWNER).p.body));
  w.heard.n3 = 'میسج بند کر دیں'; await w.write(w.phone(1), '', { type: 'audio', media: 'n3' }); assert.equal(w.last(w.phone(1)).p.body, FLOW.stopped.roman);
});

test('a woman whose Instagram name says nothing is asked once what to call her; Mirza can correct any name', async () => {
  const w = await world(); await w.live(`update posheri.ai_affiliates set name = null where id = 1`); await w.live(`update posheri.ai_affiliates set name = 'UGC with kanwal🦋' where id = 2`);
  await w.join(1); assert.deepEqual(w.to(w.phone(1)).map(w.text).slice(1), [FLOW.welcome.roman.replace(' {name}', '').replace('{call}', ''), FLOW.ask_name.roman]);
  await w.write(w.phone(1), 'mera naam Sana hai'); assert.equal(w.last(w.phone(1)).p.body, 'Shukriya Sana! 💕'); await w.join(2); assert.match(w.last(w.phone(2)).p.body, /^Khush aamdeed Kanwal!/);
  await w.live(`update posheri.ai_affiliates set name = '✨' where id = 3`); await w.join(3); w.picks['delivery?'] = pick({ answers: ['delivery'] }); await w.write(w.phone(3), 'delivery?'); assert.equal(w.last(w.phone(3)).p.body, ANSWERS.delivery.roman, 'a question is answered, not taken for a name');
  await w.order('1', 3); w.hours(30); await A.tick(w.d); assert.match(w.text(w.last(w.phone(3))), /^\[coach_order_new_roman_v2\] ji \|/, 'a form is never sent with an empty name');
  await w.wakeOwner(); await w.write(OWNER, 'NAME @woman3 hina حنا'); assert.match(w.last(OWNER).p.body, /I call @woman3 hina/i); assert.deepEqual((await w.d.q('select say_name, say_name_ur from affiliate_coach.members where affiliate_id = 3'))[0], { say_name: 'Hina', say_name_ur: 'حنا' });
  await w.write(OWNER, 'NAME @nobody Hina'); assert.match(w.last(OWNER).p.body, /no affiliate @nobody/);
});

test('her own terms: her own rate and her followers\' own discount are named, never the standard ones', async () => {
  const w = await world(); await w.live('update posheri.ai_affiliates set fixed_rate_pct = 20, follower_pct = 15 where id = 1'); await w.join(1); await w.join(2);
  w.picks['kitna?'] = pick({ answers: ['commission', 'followers'] }); await w.write(w.phone(1), 'kitna?'); await w.write(w.phone(2), 'kitna?');
  const a = w.last(w.phone(1)).p.body, b = w.last(w.phone(2)).p.body; assert.match(a, /har delivered order par 20%/); assert.match(a, /poore store par 15% off/); assert.ok(!/10%/.test(a)); assert.match(b, /10% milta hai[\s\S]*store par 10% off/);
});

test('she would rather talk: her call link once the calls are on, Mirza before that', async () => {
  const w = await world({ calls: true }), v = await world(); w.picks['call karein'] = v.picks['call karein'] = pick({ call: true });
  await w.join(1); assert.match(w.last(w.phone(1)).p.body, /5 minute ki call/); await w.write(w.phone(1), 'call karein'); const a = w.last(w.phone(1)).p.body; assert.match(a, /https:\/\/coach\.example\/call\/[\w-]{20}$/); await w.write(w.phone(1), 'call karein'); assert.equal(w.last(w.phone(1)).p.body, a, 'the same link');
  await v.join(1); assert.ok(!/call/i.test(v.last(v.phone(1)).p.body)); await v.wakeOwner(); await v.write(v.phone(1), 'call karein'); assert.equal(v.last(v.phone(1)).p.body, FLOW.hold.roman); assert.match(v.last(OWNER).p.body, /call karein/);
});

test('thanks gets a heart, salam gets a greeting', async () => {
  const w = await world(); await w.join(1); w.sent.length = 0; w.picks['shukriya'] = w.picks['Salam'] = pick({ smalltalk: true });
  await w.write(w.phone(1), 'shukriya'); assert.equal(w.last(w.phone(1)).p.kind, 'reaction');
  await w.write(w.phone(1), 'Salam'); assert.match(w.last(w.phone(1)).p.body, /^Walaikum assalam Womanb!/);
});

test('her link: price, her discount, sizes and her earning from the shop list', async () => {
  const w = await world(); await w.join(1); await w.wakeOwner();
  const ask = async (piece) => { w.picks[piece] = pick({ piece }); await w.write(w.phone(1), piece); return w.last(w.phone(1)).p.body; };
  assert.equal(await ask('rinkari buz ka link'), 'Rinkari Buzz\nPrice Rs 5,850, aap ke link se Rs 5,265\nSizes: XS, S, M, L, XL\nEk sale par aap ko Rs 527 milte hain\nhttps://posheri.com/discount/WOMAN110?redirect=/products/rinkari-buzz');
  assert.match(await ask('gilt trip'), /^Gilt Trip\nPrice Rs 11,499/);
  assert.match(await ask('polka dress'), /^Kaunsa piece\? Yeh milte hain: Olive Polka Flow Dress, Beige Polka Flow Dress$/);
  assert.match(await ask('noor bloom'), /^Noor Bloom\n/);
  assert.match(await ask('noor'), /Noor Silhouette, Noor Bloom/);
  assert.match(await ask('latte lines'), /stock mein nahi/);
  assert.equal(await ask('red carpet gown'), FLOW.hold.roman); assert.match(w.last(OWNER).p.body, /red carpet gown/);
  w.d.products = async () => { throw new Error('SHOP_LIST_503'); }; const n = w.to(OWNER).length; w.picks['gilt'] = pick({ piece: 'gilt trip' }); await w.write(w.phone(1), 'gilt'); assert.ok(w.to(OWNER).length > n, 'shop list down: Mirza is asked');
});

test('her numbers, worked out like her private page', async () => {
  const w = await world(); await w.join(1); w.picks['meri sales?'] = pick({ numbers: true });
  await w.write(w.phone(1), 'meri sales?'); assert.equal(w.last(w.phone(1)).p.body, FLOW.numbers_none.roman);
  for (let i = 1; i <= 10; i++) await w.order('d' + i, 1, { status: 'delivered', delivered: w.clock, base: 100000 });
  await w.order('p1', 1); await w.order('h1', 1, { status: 'delivered', delivered: w.clock, flag: 'her own phone number' }); await w.order('v1', 1, { status: 'void' });
  await w.write(w.phone(1), 'meri sales?'); assert.equal(w.last(w.phone(1)).p.body, 'Is mahine: 10 order deliver hue, 1 raaste mein. Is mahine ki kamai: Rs 1,200. Aap ka rate: 12%.');
});

test('two copies working on one message, or a crash half way: still one answer', async () => {
  const w = await world(); await w.join(1); w.sent.length = 0; w.picks['cod?'] = pick({ answers: ['cod'] });
  const [id] = await A.receive(w.d, [{ phone: w.phone(1), userId: null, waId: 'twice', at: w.clock, name: null, text: 'cod?', button: null, contextId: null, type: 'text' }]);
  await Promise.all([A.work(w.d, id), A.work(w.d, id)]); assert.equal(w.sent.length, 1);
  const [id2] = await A.receive(w.d, [{ phone: w.phone(1), userId: null, waId: 'crash', at: w.clock, name: null, text: 'cod?', button: null, contextId: null, type: 'text' }]);
  const good = w.d.pick; w.d.pick = () => new Promise(() => {}); A.work(w.d, id2); await new Promise((r) => setTimeout(r, 30)); w.d.pick = good; // the app was stopped here
  w.move(5 * 60_000); await A.tick(w.d); assert.equal(w.to(w.phone(1)).filter((s) => s.p.body === ANSWERS.cod.roman).length, 2, 'the waiting message was answered by the next round');
  w.move(5 * 60_000); await A.tick(w.d); assert.equal(w.to(w.phone(1)).filter((s) => s.p.body === ANSWERS.cod.roman).length, 2);
});

test('two machines answering each other stop after 40, and Mirza hears of it once', async () => {
  const w = await world(); await w.join(1); await w.wakeOwner(); w.picks['auto reply'] = pick({ answers: ['cod'] });
  for (let i = 0; i < 80; i++) await w.write(w.phone(1), 'auto reply');
  assert.ok(w.to(w.phone(1)).length <= 40); assert.equal(w.to(OWNER).filter((s) => /stopped answering/.test(s.p.body)).length, 1);
});

test('WhatsApp hides her number, or she changes it: she stays the same woman', async () => {
  const w = await world(); await w.write({ userId: 'PK.111' }, 'JOIN ' + await w.key(1)); await w.write({ userId: 'PK.111' }, 'Roman Urdu', { button: 'lang:roman' });
  assert.deepEqual(w.sent.at(-1).to, { userId: 'PK.111', phone: null });
  await A.applyIdChanges(w.d, [{ oldUserId: 'PK.111', newUserId: 'PK.222', phone: null }]); w.picks['cod?'] = pick({ answers: ['cod'] });
  await w.write({ userId: 'PK.222' }, 'cod?'); assert.equal(w.sent.at(-1).p.body, ANSWERS.cod.roman);
});

test('Mirza can read any chat, get numbers and a page link that works once', async () => {
  const { useCode, makeCookie, validCookie } = await import('../lib/session.ts');
  const w = await world(); await w.join(1); await w.wakeOwner(); w.picks['cod?'] = pick({ answers: ['cod'] }); await w.write(w.phone(1), 'cod?');
  await w.write(OWNER, 'chat @woman1'); assert.match(w.last(OWNER).p.body, /She: cod\?\n\nMe: Ji, poore Pakistan/);
  await w.write(OWNER, 'status'); assert.match(w.last(OWNER).p.body, /Joined 1, invited 2, stopped 0\./);
  await w.write(OWNER, 'page'); const code = w.last(OWNER).p.body.match(/c=([\w-]+)/)[1];
  assert.equal(await useCode(w.d, 'x'.repeat(32)), false); assert.equal(await useCode(w.d, code), true); assert.equal(await useCode(w.d, code), false, 'once');
  await w.write(OWNER, 'PAGE'); const c2 = w.last(OWNER).p.body.match(/c=([\w-]+)/)[1]; w.move(11 * 60_000); assert.equal(await useCode(w.d, c2), false, 'ten minutes');
  const s = 's'.repeat(32), c = makeCookie(w.clock, s); assert.ok(validCookie(c, w.clock, s)); assert.ok(!validCookie(c, w.clock, 't'.repeat(32))); assert.ok(!validCookie(c.replace(/^\d/, '9'), w.clock, s)); assert.ok(!validCookie(c, new Date(w.clock.getTime() + 31 * 86400_000), s));
});

test('an affiliate cannot use Mirza\'s commands', async () => {
  const w = await world(); await w.join(1); await w.wakeOwner();
  for (const t of ['PAUSE', 'PAGE', 'CHAT @woman2', 'STATUS']) await w.write(w.phone(1), t);
  await w.write(w.phone(1), 'x', { button: 'r:2027-01-04:send' }); await w.write(w.phone(1), 'x', { button: 'q:1:send' });
  assert.equal(await A.setting(w.d, 'paused'), null); assert.ok(!w.to(w.phone(1)).some((s) => /open\?c=|Joined \d/.test(w.text(s))));
  assert.ok(renderTemplate('answer', 'en', ['a', 'b']).includes('b'));
});
