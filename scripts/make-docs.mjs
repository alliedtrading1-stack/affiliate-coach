/** Writes the pages of the approval document from texts.ts, so the document and the agent can never differ. */
import { writeFileSync, mkdirSync } from 'node:fs';
import * as T from '../lib/texts.ts';
import { PICK_SYSTEM, HEAR_SYSTEM } from '../lib/picker.ts';
import { next, opening } from '../lib/call.ts';

const NAMES = { monday: ['name', 'whose post', 'link to the post', 'what she did well', 'what to add', 'her numbers', 'the scoreboard line', 'task of the week'], evening: ['name', 'the task of the day'], silent: ['name'], posted: ['name', 'her link'], task1: ['her code'], call: ['name', 'her call link'], parcel: ['name', 'piece', 'her link'], order_new: ['name', 'order number', 'her commission'], order_delivered: ['name', 'order number', 'her commission, plus bonus if any'], answer: ['name', "Mirza's own words"] };
NAMES.monday_call = [...NAMES.monday, 'her call link'];
const named = (id) => { const o = T.TEMPLATES[id], f = (s) => s.replace(/\{\{(\d+)\}\}/g, (_, n) => `[${(NAMES[id] || [])[n - 1]}]`); return { roman: f(o.roman), en: f(o.en) }; };
/** The first thirteen, as read from their Instagram names on 25 Dec 2026; the Urdu spelling is Claude's and waits for Mirza's check. */
const NAMED = [['@fitsbyfah_', 'Arfah', 'عرفہ'], ['@mariyamkhan77888', 'Mariyam', 'مریم'], ['@anums_core', 'Anum', 'انعم'], ['@kanwal_amir123', 'Kanwal', 'کنول'], ['@alish.bajwa', 'Alishba', 'علیشبہ'], ['@zellea_diaries', 'Zellea', 'زیلیا'], ['@tayyabamalik287', 'Tayyaba', 'طیبہ'], ['@mhm_sheikh11', 'Maham', 'ماہم'], ['@someone_.iykyk', 'not known yet', 'she will be asked'], ['@fatimazaramallick', 'Fatima', 'فاطمہ'], ['@by.eshalaesthetic', 'Eshal', 'ایشال'], ['@uroosaabidali_official', 'Uroosa', 'عروسہ'], ['@noorinabaig', 'Noorina', 'نورینہ']];
const LABEL = { net: 'price with her 10% off', earn: 'her commission', pct: 'rate', who: 'whose post', good: 'what she did well', add: 'what to add', task: 'task of the week' };
const c = (s) => s.replace(/\{(\w+)\}/g, (_, k) => (k === 'off' ? '10' : k === 'call' ? '' : `[${LABEL[k] || k}]`)).replace(/ \. /g, '. ').replace(/\|/g, '/').replace(/\n+/g, ' ');
const table = (head, rows) => `| ${head.join(' | ')} |\n| ${head.map(() => '---').join(' | ')} |\n` + rows.map((r) => `| ${r.map(c).join(' | ')} |`).join('\n');
const x = (w, o) => [w, o.roman, o.en], f = T.FLOW, L = T.CALL, P = T.PAGE, both = (a, b) => ({ roman: a.roman + ' ' + b.roman, en: a.en + ' ' + b.en });

const answers = `# Answers: the only ones the AI gives

The AI picks from these answers in the chat and on the call. If none fits, it says it will ask, and the question goes to Mirza.

${table(['Sawal', 'Roman Urdu', 'English'], Object.values(T.ANSWERS).map((a) => [a.q, a.roman, a.en]))}

A woman with her own rate hears that rate instead of the first answer: “${c(f.own_rate.roman)}”
`;

/** One call from beginning to end, spoken by the real rules of the call. Only her side is made up. */
function example() {
  const none = { reply: 'none', repeat: false, who: false, bye: false, answers: [], piece: null, numbers: false, ask: false, urgent: false }, who = (n) => ({ en: n, roman: n, ur: n });
  const facts = { lang: 'roman', name: who('Sana'), kind: 'post', numbers: { all: 0, delivered: 0, pending: 0, earnedRs: 0 }, ownRate: null, off: 10, post: { yours: false, who: who('Hina'), good: ['size', 'link'], add: 'reply' }, task: 0, bonus: 'answer', draw: false };
  const hers = [['Ji, bolein.', { reply: 'yes' }], ['Nahi, abhi nahi.', { reply: 'no' }], ['Ji, kar loon gi.', { reply: 'yes' }], ['Paisay kab milte hain?', { answers: ['payday'] }], ['Kya meri behan bhi affiliate ban sakti hai?', { ask: true }], ['Nahi, bas shukriya.', { reply: 'no' }]];
  const o = opening(facts, null), rows = [['AI', o.say.map((p) => p.read).join(' ')]]; let state = o.state;
  for (const [words, k] of hers) { const n = next(facts, state, { ...none, ...k }, { words }); rows.push(['Sana', words], ['AI', n.say.map((p) => p.read).join(' ')]); state = n.state; }
  return rows;
}

const call = `# The weekly call: what the AI says

<?claude block asof?> · <?claude block me?>

The AI talks to each woman alone, for about five minutes, whenever she opens her call link. It can say only these lines and the answers in the Answers tab.

## How a call runs

1. Monday’s message brings her call link. She opens it and presses “${P.start.roman}”.
2. The AI tells her where her orders stand and asks one question that fits her.
3. It names the post of the week and this week’s task.
4. She asks, and it answers. What no answer covers goes to Mirza, and his words reach her on WhatsApp.
5. At eight in the evening Mirza gets a summary. Every word of every call stands on his page.

## An example

Sana and her answers are made up. The AI’s side is what the program really says at each point.

${table(['Who', 'Words'], example())}

## The lines

${table(['When', 'Roman Urdu', 'English'], [
  x('Start', both(L.open, L.ready)), x('She has no time now', L.later), x('She comes back after a break', L.back),
  x('No order yet', L.numbers_none), x('She has orders', L.numbers),
  x('Question: her parcel is not there yet', L.waiting_ask), x('She says yes', L.waiting_yes), x('She says no', L.waiting_no),
  x('Question: her parcel has arrived', L.parcel_ask), x('She says yes', L.parcel_yes), x('She says no', L.parcel_no),
  x('Question: she has posted', L.post_ask), x('She says yes', L.post_yes), x('She says no', L.post_no),
  x('Question: she has sold', L.sold_ask), x('She says yes', L.sold_yes), x('She says no', L.sold_no),
  x('Post of the week', L.post_of_week), x('It is her own post', L.post_is_yours),
  x('Task of the week', L.task), x('Mirza typed his own task', L.task_written), x('She says yes', L.task_yes), x('She says no', L.task_no),
  x('First call in January: the bonus', T.ANSWERS.bonus), x('Then the draw, once the lawyers agree', L.draw_told),
  x('Her turn', L.your_turn), x('She says she has a question', L.go_on), ...Object.values(T.ANSWERS).filter((a) => a.call).map((a) => x('Answer on returns, as spoken', a.call)), x('After an answer', L.more),
  x('No answer covers it: Mirza is asked', L.hold), x('She wants a link', L.link_sent), x('The name of the piece is unclear', L.link_unknown),
  x('She asks who is speaking', L.who), x('She reads out an account number', L.no_details), x('It did not understand her', L.unclear), x('It hears nothing', L.silence), x('Still nothing', L.silence_end), x('It needs a moment', L.thinking), x('Ten minutes are over', L.time_up), x('Goodbye', L.close),
])}

The voice reads these sentences from Urdu script. Mirza hears every line before any affiliate does.

## On the call page

${table(['Where', 'Roman Urdu', 'English'], [x('Top of the page', both(P.hello, P.title)), x('Below it', P.about), x('Button', P.start), x('Under the button', P.mic), x('Connecting', P.connecting), x('During the call', P.live), x('Button to stop', P.end), x('After the call', P.done), x('Microphone is off', P.no_mic), x('No connection', P.failed), x('Old link', P.closed)])}

## Their names

The AI takes her name from her Instagram profile. Where it finds none, it greets her without a name and asks once. Mirza can correct a name with “NAME @username Sana ثنا”.

${table(['Instagram', 'Written', 'Spoken'], NAMED)}
`;

const agent = `# What the AI writes on WhatsApp

The AI sends only these messages, the answers in the Answers tab, and whatever Mirza types himself. Words in [ ] are filled in from the shop’s own data.

${table(['When', 'Roman Urdu', 'English'], [
  x('Invite, in her own Instagram chat', T.INVITE), ['She opens the link: language', T.ASK_LANG.split('\n')[0], T.ASK_LANG.split('\n')[1]], x('Welcome', { roman: f.welcome.roman.replace('{call}', f.welcome_call.roman), en: f.welcome.en.replace('{call}', f.welcome_call.en) }), x('Her Instagram name does not tell us her name', f.ask_name), x('She answers', f.name_saved),
  x('Monday', named('monday_call')), x('Reminder on Thursday, only if Mirza taps', named('call')), x('She asks for a call', f.call_link),
  x('Her parcel arrived', named('parcel')), x('An order came in with her code', named('order_new')), x('That order was delivered', named('order_delivered')),
  x('She names a piece', f.link), x('Several pieces fit the name', f.link_which), x('The piece is sold out', f.link_sold_out), x('She asks for her own numbers', f.numbers), x('She has no order yet', f.numbers_none), x('She says salam', f.greet),
  x('No answer covers it: Mirza is asked', f.hold), x('Part of it is not covered', f.hold_rest), x('Mirza has not answered after 18 hours', f.still_waiting), x("Mirza's answer after more than 24 hours", named('answer')), x('She sends an account or card number', f.no_details_here), x('Photo or video', f.please_type), x('A voice note it cannot make out', f.voice_unclear), x('She writes STOP', f.stopped), x('She writes START', f.started),
  ['A stranger writes', T.UNKNOWN_SENDER.split('\n\n')[0], T.UNKNOWN_SENDER.split('\n\n')[1]],
])}

## Her first week

From the day she joins the coach leads: one small task a day for seven days, each with three buttons (${Object.values(T.BTN).slice(0, 3).map((b) => b.roman + ' / ' + b.en).join(', ')}). One reminder the same evening if she was quiet. After two silent days one question with three buttons (${Object.values(T.BTN).slice(3).map((b) => b.roman + ' / ' + b.en).join(', ')}), and no new task until she answers. If she never answers she gets Mondays only. Tasks 5 to 7 wait for her parcel.

${table(['When', 'Roman Urdu', 'English'], [
  ...[1, 2, 3, 4, 5, 6, 7].map((n) => x('Task ' + n, named('task' + n))), x('Same evening, if she was quiet', named('evening')), x('Two silent days', named('silent')),
  x('She taps Ho gaya', T.WEEK.task_done), x('She finishes task 7', T.WEEK.week_done), x('She taps Waqt nahi mila', { roman: T.WEEK.why_time.roman.replace('{task}', '[her task]'), en: T.WEEK.why_time.en.replace('{task}', '[her task]') }), x('She taps Samajh nahi aaya', T.WEEK.why_unclear), x('She posts', named('posted')),
  x('Scoreboard, nobody has a sale yet', T.SCORE.none), x('Scoreboard, she has sales', T.SCORE.some), x('Added while she has no sale and the January bonus is open', T.SCORE.gap),
])}

## The seven tasks as voice notes

She hears these when she taps Sun lein. They are recorded once, and nobody receives one before Mirza has heard all seven (HEAR) and written VOICE OK.

${table(['Task', 'Urdu', 'English'], T.WEEK_VOICE.map((v, i) => [String(i + 1), v.ur, v.en]))}

## Monday’s lines

Monday’s message is put together from these lines. Mirza sees it first, and it goes out only when he taps “Send to all”. He can type another task.

${table(['Line', 'Roman Urdu', 'English'], [...Object.values(T.GOOD).map((o) => x('What she did well', o)), ...Object.values(T.ADD).map((o) => x('What to add', o)), ...T.TASKS.map((o) => x('Task of the week', o)), ...Object.values(T.HER_NUMBERS).map((o) => x('Her numbers', o))])}
`;
const dir = new URL('../out/', import.meta.url); mkdirSync(dir, { recursive: true });
for (const [name, text] of Object.entries({ call, answers, agent })) writeFileSync(new URL(name + '.md', dir), text.replace(/"([^"|\n]*)"/g, '“$1”').replace(/(\w)'(\w)/g, '$1’$2'));
console.log({ call: call.length, answers: answers.length, agent: agent.length, usdPerMessage: +(((PICK_SYSTEM.length + 1900) / 3.3 + 90 * 5) / 1e6).toFixed(5), usdPerTurn: +(((HEAR_SYSTEM.length + 4200) / 3.3 + 90 * 5) / 1e6).toFixed(5) });
