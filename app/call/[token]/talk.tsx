'use client';
import { useEffect, useRef, useState } from 'react';
import type { PAGE } from '../../../lib/texts.ts';

export type At = 'idle' | 'connecting' | 'live' | 'done' | 'no_mic' | 'failed' | 'closed';
type Words = Record<keyof typeof PAGE, string>;

/**
 * One disc in the colours of her own Posheri page. It is the button; once the call is on, it moves with the voices, so she sees
 * that she is heard. Nothing else on the page moves.
 */
export function Screen({ at, words, lang, level = 0, onStart, onEnd }: { at: At; words: Words; lang: 'roman' | 'en'; level?: number; onStart?: () => void; onEnd?: () => void }) {
  const over = at === 'done' || at === 'closed', canStart = at === 'idle' || at === 'no_mic' || at === 'failed', under = { idle: words.mic, connecting: words.connecting, live: words.live, done: words.done, no_mic: words.no_mic, failed: words.failed, closed: words.closed }[at];
  return <main className="call" lang={lang === 'en' ? 'en' : 'ur-Latn'}>
    <style>{CSS}</style>
    <header><h1>{words.hello}</h1><p className="title">{words.title}</p><p className="about" role={over ? 'status' : undefined}>{over ? under : words.about}</p></header>
    {!over && <section>
      <button type="button" className={`disc ${at}`} onClick={canStart ? onStart : undefined} disabled={!canStart} style={{ '--level': Math.min(1, level) } as React.CSSProperties}>
        <span className="halo" aria-hidden="true" /><span className="face">{canStart ? words.start : at === 'connecting' ? '…' : ''}</span>
      </button>
      <p className={`under ${at === 'no_mic' || at === 'failed' ? 'help' : ''}`} role="status" aria-live="polite">{under}</p>
      <button type="button" className="end" onClick={onEnd} hidden={at !== 'live'}>{words.end}</button>
    </section>}
  </main>;
}

export function Talk({ token, words, open, lang }: { token: string; words: Words; open: boolean; lang: 'roman' | 'en' }) {
  const [at, set] = useState<At>(open ? 'idle' : 'closed'), [level, setLevel] = useState(0), talk = useRef<any>(null), wasLive = useRef(false);
  useEffect(() => { // the disc follows the louder of the two voices
    if (at !== 'live') return;
    const t = setInterval(() => { const c = talk.current; if (c) setLevel(Math.max(c.getInputVolume() * 1.6, c.getOutputVolume())); }, 90);
    return () => clearInterval(t);
  }, [at]);
  useEffect(() => () => { talk.current?.endSession?.(); }, []);

  async function start() {
    set('connecting'); wasLive.current = false;
    try { (await navigator.mediaDevices.getUserMedia({ audio: true })).getTracks().forEach((t) => t.stop()); } catch { set('no_mic'); return; }
    try {
      const r = await fetch('/api/call/start', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token }) });
      if (r.status === 410) { set('closed'); return; }
      if (!r.ok) throw new Error('START_' + r.status);
      const x = (await r.json()) as { pass: string; visit: number; say: string }, { Conversation } = await import('@elevenlabs/client');
      talk.current = await Conversation.startSession({
        conversationToken: x.pass, connectionType: 'webrtc', dynamicVariables: { opening: x.say }, customLlmExtraBody: { call: token, visit: x.visit },
        onConnect: () => { wasLive.current = true; set('live'); },
        onDisconnect: () => { talk.current = null; set(wasLive.current ? 'done' : 'failed'); },
        onError: () => { if (!wasLive.current) set('failed'); },
      });
    } catch { talk.current = null; set('failed'); }
  }
  return <Screen at={at} words={words} lang={lang} level={level} onStart={start} onEnd={() => talk.current?.endSession()} />;
}

/** Everything hangs from the top, so the disc never moves when something appears below it. The end button is always within reach. */
const CSS = `
.call{min-height:100svh;box-sizing:border-box;max-width:460px;margin:0 auto;padding:clamp(22px,4svh,34px) 24px calc(18px + env(safe-area-inset-bottom));background:#fbf6f0;color:#1c1917;font:16.5px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
.call h1{font-size:clamp(33px,10vw,40px);line-height:1.05;font-weight:800;letter-spacing:-.02em;margin:0;overflow-wrap:anywhere}
.call .title{font-size:clamp(18px,5.4vw,21px);line-height:1.3;font-weight:600;color:#c2185b;margin:7px 0 0}
.call .about{color:#5b5047;margin:14px 0 0;max-width:36ch}
.call section{display:flex;flex-direction:column;align-items:center;text-align:center;margin-top:clamp(18px,6svh,72px)}
.call button{font:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent}
.call button:focus-visible{outline:3px solid #1c1917;outline-offset:6px}
.call .disc{position:relative;flex:none;width:max(150px,min(62vw,31svh,248px));aspect-ratio:1;border:0;padding:0;background:none;border-radius:50%}
.call .disc:disabled{cursor:default}
.call .face{position:absolute;inset:0;display:grid;place-items:center;padding:0 12%;border-radius:50%;background:linear-gradient(135deg,#e8396f,#f08a24 52%,#8246d6);color:#fff;font-size:clamp(19px,3.2svh,25px);line-height:1.15;font-weight:800;text-shadow:0 1px 10px rgba(70,10,40,.45);transform:scale(calc(1 + var(--level)*.07));transition:transform .1s linear}
.call .halo{position:absolute;inset:0;border-radius:50%;background:#f9c9d9;opacity:0;transform:scale(calc(1.05 + var(--level)*.2));transition:transform .12s linear}
.call .live .halo{opacity:1}
.call .disc:active:not(:disabled) .face{transform:scale(.97)}
.call .connecting .face{filter:saturate(.55)}
.call .under{margin:36px 0 0;color:#5b5047;max-width:32ch}
.call .under.help{color:#8f1343;font-weight:600}
.call .end{position:sticky;bottom:calc(14px + env(safe-area-inset-bottom));margin-top:22px;border:2px solid #c2185b;border-radius:14px;background:#fbf6f0;color:#c2185b;font-weight:700;padding:12px 26px}
@media (prefers-reduced-motion:reduce){.call .face,.call .halo{transition:none;transform:none}.call .live .halo{transform:scale(1.08)}}
`;
