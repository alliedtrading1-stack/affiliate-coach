/**
 * Prints the settings of the two voice agents (Urdu and English) exactly as they are sent to ElevenLabs. It creates nothing.
 *   APP_BASE_URL=https://… CALL_SECRET_ID=… VOICE_UR=… VOICE_EN=… node --experimental-strip-types scripts/voice-agent.mjs
 * CALL_SECRET_ID is the name ElevenLabs gives to the stored CALL_SECRET, never the secret itself. VOICE_* are the voices Mirza chose by ear.
 */
import { voiceAgent } from '../lib/voice.ts';
import { shopProducts, shortName } from '../lib/products.ts';

const need = (k) => { const v = process.env[k]?.trim(); if (!v) { console.error(`Set ${k} first.`); process.exit(1); } return v; };
const brainUrl = need('APP_BASE_URL').replace(/\/$/, '') + '/api/call/brain', secretId = need('CALL_SECRET_ID'), voices = { roman: need('VOICE_UR'), en: need('VOICE_EN') };
const pieces = [...new Set((await shopProducts()).map((p) => shortName(p.title)))];
console.log(JSON.stringify(Object.entries(voices).map(([lang, voiceId]) => voiceAgent({ brainUrl, secretId, voiceId, pieces, lang })), null, 2));
