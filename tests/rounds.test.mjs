import test from 'node:test';
import assert from 'node:assert/strict';
import { A, OWNER, pick, world } from './world.mjs';

const MON_9 = '2027-01-04T04:00:00Z'; // Monday 09:00 in Pakistan
async function ready(women = 13, o = {}) { const w = await world({ women, at: MON_9, ...o }); for (let i = 1; i <= women; i++) await w.join(i, i % 3 ? 'roman' : 'en'); await w.wakeOwner(); return w; }
const round = (w) => w.to(OWNER).filter((s) => /^Monday message, ready/.test(s.p.body || ''));
const mondays = (w) => w.sent.filter((s) => s.to.phone !== OWNER);

test('Monday: shown to Mirza at ten, sent to all 13 on his tap, never twice', async () => {
  const w = await ready();
  await w.post('A1', 'woman4', 'Dress: Rinkari Buzz. My honest review 10/10');
  await A.tick(w.d); assert.equal(round(w).length, 0, 'not before ten');
  w.hours(1.1); await A.tick(w.d); await A.tick(w.d); assert.equal(round(w).length, 1); assert.equal(mondays(w).length, 0, 'nobody gets anything before his tap');
  assert.match(round(w)[0].p.body, /It goes to 13 women/); assert.match(round(w)[0].p.body, /nobody has sold in the last 7 days/);
  const b = round(w)[0].p.buttons[0].id;
  await w.write(OWNER, 'Send to all', { button: b }); assert.equal(mondays(w).length, 13); assert.match(w.last(OWNER).p.body, /sent to 13 women/);
  const t = w.last(w.phone(1)).p.body;
  assert.equal(t, 'Salam Womanb! Is hafte ki post @woman4 ki hai: https://www.instagram.com/reel/A1/\n\nKya acha hai: apni sachi raaye likhi, dress ka naam likha.\nYeh bhi shamil karein: caption ke aakhir mein "Comment LINK" likhein.\n\nAap ka hisaab: pehli sale abhi baqi hai.\nIs hafte ka scoreboard: abhi tak kisi ki sale nahi hui. Jo pehli sale laye gi, wohi sab se aage hogi.\nIs hafte ka kaam: das jaanne walon ko voice note bhejein.\n\nKisi piece ka link chahiye to naam likh dein. Band karne ke liye STOP.');
  assert.match(w.last(w.phone(3)).p.body, /^Hi Womand! This week's post is by @woman4/);
  await w.write(OWNER, 'Send to all', { button: b }); for (let i = 0; i < 20; i++) { w.move(600_000); await A.tick(w.d); }
  assert.equal(mondays(w).length, 13);
});

test('Monday: outside her 24 hours the approved form is used, with one-line values', async () => {
  const w = await ready(3); await w.post('A1', 'woman1', 'Rinkari Buzz, comment LINK'); w.hours(27); // Tuesday
  await A.prepareMonday(w.d); await w.write(OWNER, 'ok'); await w.write(OWNER, 'Send to all', { button: round(w).at(-1).p.buttons[0].id });
  const s = mondays(w); assert.equal(s.length, 3); assert.ok(s.every((x) => x.p.kind === 'template' && x.p.name === `coach_monday_${x.to.phone.endsWith('3') ? 'en' : 'roman'}_v3` && x.p.params.length === 8 && x.p.params.every((p) => p && !/[\n\t]| {4}/.test(p))));
});

test('Monday: skipped means nobody; a reply changes the task; approved at night waits for ten', async () => {
  const w = await ready(2); await w.post('A1', 'woman1', 'Rinkari Buzz review'); w.hours(1.1); await A.tick(w.d);
  await w.write(OWNER, 'is hafte sirf Rinkari Buzz dikhayein', { replyTo: round(w)[0].waId });
  assert.equal(round(w).length, 2); assert.match(round(w)[1].p.body, /Is hafte ka kaam: is hafte sirf Rinkari Buzz dikhayein\./);
  w.hours(12.5); await w.write(OWNER, 'Send', { button: round(w)[1].p.buttons[0].id }); // 22:36
  assert.equal(mondays(w).length, 0); assert.match(w.last(OWNER).p.body, /at 10 in the morning/);
  w.hours(8); await A.tick(w.d); assert.equal(mondays(w).length, 0); w.hours(4); await A.tick(w.d); assert.equal(mondays(w).length, 2);
  const v = await ready(2); await v.post('A1', 'woman1', 'Rinkari Buzz review'); v.hours(1.1); await A.tick(v.d); await v.write(OWNER, 'Skip', { button: round(v)[0].p.buttons[1].id });
  for (let i = 0; i < 10; i++) { v.move(600_000); await A.tick(v.d); } assert.equal(mondays(v).length, 0);
});

test('post of the week: a sale comes first, then the guide; not the same woman twice; no post, no message', async () => {
  const w = await ready(3); await w.post('A1', 'woman1', 'Rinkari Buzz, height 5\'4 size M, comment LINK'); await w.post('B1', 'woman2', 'Olive Bloom Kurta review'); await w.order('1', 2, { created: new Date(w.clock.getTime() - 86400_000) });
  w.hours(1.1); await A.tick(w.d); assert.match(round(w)[0].p.body, /1 order with her code in the last 7 days/); assert.match(round(w)[0].p.body, /reel\/B1.*\n\n.*(is hafte in ke code se order aaya|an order came in)/s);
  const now = new Date(MON_9), p = (u, id, c, days = 1) => ({ affiliate_id: id, member_id: id, username: u, permalink: 'x', caption: c, posted_at: new Date(now - days * 86400_000), parcel_at: null });
  assert.equal(A.pickPost([p('a', 1, 'comment link, size M'), p('b', 2, 'review')], new Map(), 'a', now, []).post.username, 'b');
  assert.equal(A.pickPost([p('a', 1, 'comment link, size M')], new Map(), 'a', now, []).post.username, 'a', 'better the same woman than nobody');
  assert.equal(A.pickPost([p('a', 1, 'review', 20)], new Map(), null, now, []), null);
  assert.equal(A.pickPost([p('a', 1, '10/10 love it')], new Map(), null, now, []).sure, false, 'no praise that cannot be read from the post');
  const v = await ready(2); v.hours(1.1); await A.tick(v.d); await A.tick(v.d); assert.equal(v.to(OWNER).filter((s) => /No affiliate has posted/.test(s.p.body)).length, 1); assert.equal(mondays(v).length, 0);
});

test('order news: once each, the January bonus on the first and third sale, silence for held orders and old news', async () => {
  const w = await world({ women: 2, at: '2027-01-05T06:00:00Z' });
  await w.order('old', 1, { status: 'delivered', created: new Date('2026-12-20T06:00:00Z'), delivered: new Date('2027-01-04T06:00:00Z') }); // before she joined
  await w.join(1); await w.wakeOwner(); await A.tick(w.d); assert.equal(w.to(w.phone(1)).length, 0);
  for (let i = 1; i <= 4; i++) {
    await w.order('n' + i, 1, { base: 526500 }); await A.tick(w.d); await A.tick(w.d); w.hours(24); await w.write(w.phone(1), 'x', { type: 'sticker' });
    await w.order('n' + i, 1, { status: 'delivered', delivered: w.clock }); await A.tick(w.d); await A.tick(w.d);
  }
  await w.order('own', 1, { flag: 'her own phone number' }); await w.order('look', 1, { flag: 'review: same buyer' }); await A.tick(w.d);
  const t = w.to(w.phone(1)).map(w.text);
  assert.deepEqual(t.map((x) => x.match(/(aaya hai|deliver ho gaya).*?(Rs [\d,]+(?: \+ Rs [\d,]+ January bonus)?)/)?.slice(1).join(' ')), ['aaya hai Rs 527', 'deliver ho gaya Rs 527 + Rs 500 January bonus', 'aaya hai Rs 527', 'deliver ho gaya Rs 527', 'aaya hai Rs 527', 'deliver ho gaya Rs 527 + Rs 1,000 January bonus', 'aaya hai Rs 527', 'deliver ho gaya Rs 527', 'aaya hai Rs 527']);
});

test('parcel news with her own link; a parcel of several pieces gets the shop link', async () => {
  const w = await world({ women: 2, at: '2027-01-05T06:00:00Z' }); await w.join(1); await w.join(2); w.sent.length = 0; w.hours(1);
  await w.live(`insert into posheri.ai_pr_packages (id, creator, product_title, product_handle, delivered_at) values (1, 'Woman1', 'Rinkari Buzz', 'rinkari-buzz', $1), (2, 'woman2', 'Two pieces', 'multi-99', $1)`, [w.clock]);
  await A.tick(w.d); await A.tick(w.d); assert.equal(w.sent.length, 2);
  assert.match(w.last(w.phone(1)).p.body, /discount\/WOMAN110\?redirect=\/products\/rinkari-buzz \./); assert.match(w.last(w.phone(2)).p.body, /discount\/WOMAN210 \./);
});

test('refused by WhatsApp: tried again later. No answer from WhatsApp: never sent twice', async () => {
  const w = await world({ women: 1, at: '2027-01-05T06:00:00Z' }); await w.join(1); w.sent.length = 0; await w.order('1', 1);
  w.waMode = 'refuse'; await A.tick(w.d); assert.equal(w.sent.length, 0); w.waMode = 'timeout'; await A.tick(w.d); assert.equal(w.sent.length, 1);
  w.waMode = 'ok'; for (let i = 0; i < 5; i++) await A.tick(w.d); assert.equal(w.sent.length, 1);
  assert.equal((await w.d.q(`select status from affiliate_coach.messages where kind = 'order_new'`))[0].status, 'unclear');
});

test('a paused affiliate gets no news; an ended one is stopped; a new one gets an invite by itself', async () => {
  const w = await world({ women: 3, at: '2027-01-05T06:00:00Z' }); await w.join(1); await w.join(2); w.sent.length = 0;
  await w.live(`update posheri.ai_affiliates set status = 'paused' where id = 1`); await w.live(`update posheri.ai_affiliates set status = 'ended' where id = 2`);
  await w.live(`insert into posheri.ai_affiliates (id, username, name, code) values (9, 'newone', 'New One', 'NEWONE10')`);
  await w.order('1', 1); await w.order('2', 2); await A.tick(w.d); assert.equal(w.sent.length, 0);
  const inv = await A.invites(w.d); assert.deepEqual(inv.map((x) => x.username).sort(), ['newone', 'woman3']); assert.match(inv[0].roman, /^Salam \w+! .*https:\/\/wa\.me\/923000000099\?text=JOIN%20/s);
});

test('status reports only move forward', async () => {
  const w = await world({ women: 1 }); await w.join(1); const id = w.last(w.phone(1)).waId;
  for (const s of ['read', 'delivered', 'sent']) await A.applyStatuses(w.d, [{ waId: id, status: s, error: null }]);
  assert.equal((await w.d.q('select status from affiliate_coach.messages where wa_id = $1', [id]))[0].status, 'read');
  await A.applyStatuses(w.d, [{ waId: id, status: 'failed', error: '131026: undeliverable' }]); await A.applyStatuses(w.d, [{ waId: 'nobody', status: 'read', error: null }]);
  assert.ok(pick({}));
});
