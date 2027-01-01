/**
 * The voice service (ElevenLabs): it hears her, asks our app what to say, and speaks exactly that. Everything in it that could say
 * something of its own is switched off here: no language model of theirs, no backup model, no generated fillers.
 * Formats checked against ElevenLabs' own packages (@elevenlabs/elevenlabs-js 2.86.0, @elevenlabs/client 1.45.0) on 25 Dec 2026.
 */
import { CALL } from './texts.ts';
import { part } from './speech.ts';

const API = 'https://api.elevenlabs.io/v1';
type Fetch = typeof fetch;

/** A pass for one call, handed to her phone. The key itself never leaves the server. */
export async function callPass(o: { apiKey: string; agentId: string; fetchImpl?: Fetch }): Promise<string> {
  const r = await (o.fetchImpl || fetch)(`${API}/convai/conversation/token?agent_id=${encodeURIComponent(o.agentId)}`, { headers: { 'xi-api-key': o.apiKey }, cache: 'no-store', signal: AbortSignal.timeout(10000) });
  const token = r.ok ? ((await r.json()) as { token?: string }).token : null;
  if (!token) throw new Error('VOICE_PASS_' + r.status);
  return token;
}

/** A voice note, written down. Null when nothing could be understood. */
export function transcriber(o: { apiKey: string; model?: string; fetchImpl?: Fetch }) {
  return async (audio: Blob): Promise<string | null> => {
    const body = new FormData();
    body.set('model_id', o.model || 'scribe_v2'); body.set('tag_audio_events', 'false'); body.set('timestamps_granularity', 'none'); body.set('file', audio, 'note.ogg');
    const r = await (o.fetchImpl || fetch)(`${API}/speech-to-text`, { method: 'POST', headers: { 'xi-api-key': o.apiKey }, body, cache: 'no-store', signal: AbortSignal.timeout(40000) });
    if (!r.ok) throw new Error('HEAR_' + r.status);
    return ((await r.json()) as { text?: string }).text?.trim() || null;
  };
}

/** One approved sentence, read in the chosen voice: the sound file for a voice note. */
export function speaker(o: { apiKey: string; voiceId: string; model?: string; fetchImpl?: Fetch }) {
  return async (text: string, lang: 'roman' | 'en'): Promise<Blob> => {
    const r = await (o.fetchImpl || fetch)(`${API}/text-to-speech/${encodeURIComponent(o.voiceId)}?output_format=mp3_44100_128`, {
      method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(40000), headers: { 'xi-api-key': o.apiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, model_id: o.model || 'eleven_v4', language_code: lang === 'en' ? 'en' : 'ur' }),
    });
    if (!r.ok) throw new Error('SPEAK_' + r.status);
    return r.blob();
  };
}

/** The settings of the voice agent, as they are sent to ElevenLabs. scripts/voice-agent.mjs prints them. */
export function voiceAgent(o: { brainUrl: string; secretId: string; voiceId: string; pieces: string[]; lang: 'roman' | 'en' }) {
  const say = (id: keyof typeof CALL) => part(id, CALL[id], o.lang).say;
  return {
    name: `Posheri affiliate call (${o.lang === 'en' ? 'English' : 'Urdu'})`,
    conversation_config: {
      agent: {
        language: o.lang === 'en' ? 'en' : 'ur', first_message: '{{opening}}', disable_first_message_interruptions: true, max_conversation_duration_message: say('time_up'),
        dynamic_variables: { dynamic_variable_placeholders: { opening: say('ready') } },
        prompt: {
          prompt: 'Say exactly what the server returns.', ignore_default_personality: true, llm: 'custom-llm', temperature: 0, max_tokens: 1200, cascade_timeout_seconds: 15,
          custom_llm: { url: o.brainUrl, model_id: 'approved-lines', api_type: 'chat_completions', api_key: { secret_id: o.secretId } },
          backup_llm_config: { preference: 'disabled' },
          built_in_tools: { end_call: { type: 'system', name: 'end_call', params: { system_tool_type: 'end_call' } } },
        },
      },
      asr: { quality: 'high', provider: 'scribe_v3_live', keywords: ['Posheri', 'commission', 'JazzCash', 'Easypaisa', 'cash on delivery', ...o.pieces].slice(0, 100) },
      tts: { model_id: 'eleven_v4_turbo', voice_id: o.voiceId, speed: 0.95, text_normalisation_type: 'elevenlabs' },
      turn: {
        turn_timeout: 12, silence_end_call_timeout: 60, turn_eagerness: 'patient', speculative_turn: false,
        interruption_ignore_terms: ['جی', 'ہاں', 'جی جی', 'اچھا', 'ہمم', 'ٹھیک', 'ji', 'haan', 'acha', 'hmm', 'ok', 'okay'],
        soft_timeout_config: { timeout_seconds: 4, message: say('thinking'), use_llm_generated_message: false, max_soft_timeouts_per_generation: 1 },
        noisy_environment_detection: false,
      },
      conversation: { max_duration_seconds: 600, text_only: false },
    },
    platform_settings: {
      auth: { enable_auth: true },
      call_limits: { agent_concurrency_limit: 5, daily_limit: 60, bursting_enabled: false },
      privacy: { record_voice: false, delete_audio: true, retention_days: 30 },
      overrides: { custom_llm_extra_body: true },
    },
  };
}
