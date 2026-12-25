/**
 * How the approved words are spoken on a call. The voice reads Urdu script, so each approved sentence also stands in Urdu script
 * in texts.ts. Figures are turned into words here, so that the voice can never misread one.
 */
import { fill, type Lang, type Spoken, type Text } from './texts.ts';

// 80 carries its vowel signs, because without them the same letters also mean "this very".
const U = 'صفر ایک دو تین چار پانچ چھ سات آٹھ نو دس گیارہ بارہ تیرہ چودہ پندرہ سولہ سترہ اٹھارہ انیس بیس اکیس بائیس تئیس چوبیس پچیس چھبیس ستائیس اٹھائیس انتیس تیس اکتیس بتیس تینتیس چونتیس پینتیس چھتیس سینتیس اڑتیس انتالیس چالیس اکتالیس بیالیس تینتالیس چوالیس پینتالیس چھیالیس سینتالیس اڑتالیس انچاس پچاس اکیاون باون ترپن چون پچپن چھپن ستاون اٹھاون انسٹھ ساٹھ اکسٹھ باسٹھ تریسٹھ چونسٹھ پینسٹھ چھیاسٹھ سڑسٹھ اڑسٹھ انہتر ستر اکہتر بہتر تہتر چوہتر پچھتر چھہتر ستتر اٹھہتر اناسی اَسّی اکیاسی بیاسی تراسی چوراسی پچاسی چھیاسی ستاسی اٹھاسی نواسی نوے اکانوے بانوے ترانوے چورانوے پچانوے چھیانوے ستانوے اٹھانوے ننانوے'.split(' ');

export function urNumber(x: number): string {
  const n = Math.round(x), rest = (unit: number, word: string) => urNumber(Math.floor(n / unit)) + ' ' + word + (n % unit ? ' ' + urNumber(n % unit) : '');
  if (n < 0 || !Number.isFinite(n)) throw new Error('NUMBER_NOT_SPEAKABLE');
  return n < 100 ? U[n] : n < 1000 ? rest(100, 'سو') : n < 100_000 ? rest(1000, 'ہزار') : rest(100_000, 'لاکھ');
}

/** What goes into a sentence: a plain number, an amount in rupees, or a word with its Urdu spelling. */
export type Slot = number | { rs: number } | { en: string; roman: string; ur: string };
const READ = (v: Slot, lang: Lang) => typeof v === 'number' ? String(v) : 'rs' in v ? 'Rs ' + Math.round(v.rs).toLocaleString('en-US') : v[lang];
const SAY = (v: Slot, lang: Lang) => typeof v === 'number' ? (lang === 'en' ? String(v) : urNumber(v)) : 'rs' in v ? (lang === 'en' ? Math.round(v.rs).toLocaleString('en-US') + ' rupees' : urNumber(v.rs) + ' روپے') : lang === 'en' ? v.en : v.ur;

/** English is written for the eye; a few signs have to be said in words. */
export const enSpeech = (t: string) => t.replace(/💕/gu, '').replace(/^\d+\.\s*/gm, '').replace(/\bRs ([\d,]+)/g, '$1 rupees').replace(/(\d+)%/g, '$1 percent').replace(/([\w.]+)@([\w.]+)/g, (_, a, b) => `${a} at ${b}`.replace(/\./g, ' dot ')).replace(/["“”]/g, '').replace(/\n+/g, ' ').replace(/ {2,}/g, ' ').trim();

export type Part = { id: string; read: string; say: string };
/** One approved sentence, both as it is read in the record and as it is spoken. */
export function part(id: string, line: Spoken & { call?: Text }, lang: Lang, slots: Record<string, Slot> = {}): Part {
  const t: Spoken = line.call ? { ...line.call, ur: line.ur } : line;
  const drop = (s: string) => ('name' in slots && !READ(slots.name, lang) ? s.replace(/ \{name\}/g, '') : s); // no name known: leave it out
  const each = (f: (v: Slot, lang: Lang) => string) => Object.fromEntries(Object.entries(slots).map(([k, v]) => [k, f(v, lang)]));
  return { id, read: fill(drop(t[lang]), each(READ)), say: lang === 'en' ? enSpeech(fill(drop(t.en), each(SAY))) : fill(drop(t.ur), each(SAY)) };
}
