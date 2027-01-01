/** What may be written and spoken, worked out from texts.ts alone, blank by blank. The tests hold everything the agent says against it. */
import * as T from '../lib/texts.ts';
import { ADD, ANSWERS, CALL, FLOW, GOOD, TASKS } from '../lib/texts.ts';
import { enSpeech, urNumber } from '../lib/speech.ts';

export const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const NUM = `(?:${[...new Set([...Array.from({ length: 100 }, (_, i) => urNumber(i)), 'سو', 'ہزار', 'لاکھ'])].sort((a, b) => b.length - a.length).join('|')})`, WORDS = `${NUM}(?: ${NUM})*`;
const either = (xs) => `(?:${xs.map(esc).join('|')})`;
/** Everything that can stand in a blank on a call, and nothing else. */
const blanks = (names) => {
  const list = (o, sep, l) => { const one = either(Object.values(o).map((x) => x[l])); return `${one}(?:${esc(sep)}${one})*`; };
  return {
    ur: { name: either(names), who: either(names), delivered: WORDS, pending: WORDS, earned: `${WORDS} روپے`, pct: WORDS, off: WORDS, good: list(GOOD, '، ', 'ur'), add: either(Object.values(ADD).map((x) => x.ur)), task: either(TASKS.map((x) => x.ur)) },
    en: { name: either(names), who: either(names), delivered: '\\d+', pending: '\\d+', earned: '[\\d,]+ rupees', pct: '\\d+', off: '\\d+', good: list(Object.fromEntries(Object.entries(GOOD).map(([k, x]) => [k, { en: enSpeech(x.en) }])), ', ', 'en'), add: either(Object.values(ADD).map((x) => enSpeech(x.en))), task: either(TASKS.map((x) => enSpeech(x.en))) },
  };
};
/** The pattern for the approved lines `ids`, spoken one after the other. */
export function spokenAs(ids, lang, names) {
  const b = blanks(names)[lang === 'en' ? 'en' : 'ur'];
  const one = (id) => {
    const t = CALL[id] ?? ANSWERS[id] ?? (id === 'own_rate' ? FLOW.own_rate : null); if (!t) throw new Error('not an approved line: ' + id);
    const raw = lang === 'en' ? enSpeech((t.call ?? t).en.replace(/\}%/g, '} percent')) : t.ur;
    return esc(raw).replace(/ \\\{name\\\}/g, `(?: ${b.name})?`).replace(/\\\{(\w+)\\\}/g, (_, k) => { if (!b[k]) throw new Error('unknown blank ' + k); return b[k]; });
  };
  return new RegExp('^' + ids.map(one).join(' ') + '$');
}
/** The pattern of one written text. */
export const written = (t) => new RegExp('^' + esc(t).replace(/ \\\{name\\\}/g, '(?: [^!]+)?').replace(/\\\{call\\\}/g, '[\\s\\S]*?').replace(/\\\{\\\{\d+\\\}\\\}|\\\{\w+\\\}/g, '[\\s\\S]+?') + '$');
export const allWritten = [...Object.values(T.ANSWERS), ...Object.values(T.FLOW), ...Object.values(T.TEMPLATES), ...Object.values(T.WEEK)].flatMap((t) => [written(t.roman), written(t.en)]).concat(written(T.ASK_LANG));
/** The seven tasks as the voice says them: exactly these, nothing filled in. */
export const allVoiced = new Set(T.WEEK_VOICE.flatMap((t) => [t.ur, t.en]));
