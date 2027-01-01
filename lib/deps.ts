/** Puts the real parts together from the settings in Vercel. Nothing secret is ever written to a log. */
import pg from 'pg';
import type { Deps, Query } from './agent.ts';
import { VERSION, type Lang } from './texts.ts';
import { cloudApi } from './whatsapp.ts';
import { claudeListener, claudePicker, claudeSuggester } from './picker.ts';
import { callPass, speaker, transcriber } from './voice.ts';
import { shopProducts } from './products.ts';

const need = (k: string) => { const v = process.env[k]?.trim(); if (!v) throw new Error('SETTING_MISSING: ' + k); return v; };
pg.types.setTypeParser(20, Number); // counts and ids as numbers

let pool: pg.Pool | null = null;
export const query: Query = async (sql, params = []) => {
  const url = need('DATABASE_URL'), local = /@(localhost|127\.0\.0\.1)[:/]/.test(url); // encrypted and checked everywhere except on a test machine
  pool ??= new pg.Pool({ connectionString: url, max: local ? 1 : 3, idleTimeoutMillis: 10_000, ssl: local ? false : { rejectUnauthorized: true, ca: process.env.DATABASE_CA?.replace(/\\n/g, '\n') } });
  return (await pool.query(sql, params as any[])).rows;
};
export const baseUrl = () => need('APP_BASE_URL').replace(/\/$/, '');

/** Calls are on only when the voice service is set up AND Mirza has heard and approved this version of the words. */
const voiceOn = () => process.env.VOICE_APPROVED?.trim() === VERSION && ['ELEVENLABS_API_KEY', 'VOICE_AGENT_UR', 'VOICE_AGENT_EN', 'CALL_SECRET'].every((k) => process.env[k]?.trim());
export const voicePass = (lang: Lang) => callPass({ apiKey: need('ELEVENLABS_API_KEY'), agentId: need(lang === 'en' ? 'VOICE_AGENT_EN' : 'VOICE_AGENT_UR') });

export function deps(): Deps {
  const apiKey = need('ANTHROPIC_API_KEY'), ear = process.env.ELEVENLABS_API_KEY?.trim();
  return {
    q: query, wa: cloudApi({ token: need('WHATSAPP_TOKEN'), phoneNumberId: need('WHATSAPP_PHONE_NUMBER_ID'), accountId: process.env.WHATSAPP_ACCOUNT_ID?.trim(), version: process.env.META_API_VERSION }),
    pick: claudePicker({ apiKey, model: process.env.PICK_MODEL }), suggest: claudeSuggester({ apiKey, model: process.env.SUGGEST_MODEL }),
    products: () => shopProducts(), now: () => new Date(), ownerPhone: need('OWNER_PHONE').replace(/\D/g, ''), agentPhone: need('AGENT_PHONE').replace(/\D/g, ''),
    approved: process.env.TEXTS_APPROVED?.trim() === VERSION, pageLink: (code) => `${baseUrl()}/open?c=${code}`,
    hear: ear ? transcriber({ apiKey: ear, model: process.env.HEAR_MODEL }) : undefined,
    speak: ear && process.env.VOICE_NOTE_VOICE?.trim() ? speaker({ apiKey: ear, voiceId: process.env.VOICE_NOTE_VOICE.trim(), model: process.env.VOICE_NOTE_MODEL }) : undefined,
    voice: voiceOn() ? { link: (token) => `${baseUrl()}/call/${token}`, listen: claudeListener({ apiKey, model: process.env.PICK_MODEL }), draw: process.env.DRAW_APPROVED?.trim() === 'yes' } : undefined,
    log: (what, e) => console.error('[coach]', what, e instanceof Error ? e.message : 'error'),
  };
}
