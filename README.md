# Affiliate coach

An AI that coaches Posheri's affiliates one to one: messages, voice notes and a weekly call. It writes and says only approved sentences (`lib/texts.ts`), facts from the shop, or the owner's own words. The AI chooses which sentence fits; it never makes up a sentence of its own.

- `lib/facts.ts` every figure and date · `lib/texts.ts` every sentence, written and spoken · `lib/speech.ts` figures and names as they are read aloud
- `lib/picker.ts` the AI's only job: what did she mean, and which sentence fits
- `lib/agent.ts` what happens with each message, the Monday round, order news, the owner's commands
- `lib/call.ts` the weekly call: what is said next, the record, the summary for the owner · `lib/brain.ts` the address the voice service asks · `lib/voice.ts` the voice service's settings
- `lib/whatsapp.ts` WhatsApp's formats · `lib/products.ts` her link for a piece · `lib/deps.ts` settings
- `app/call/[token]` the page she talks on · `app/page.tsx` the owner's page: chats, calls word for word, invites
- `db/001_affiliate_coach.sql` its own area in the database, with a login that can only read four views of the shop

`npm test` runs everything on a real Postgres engine with a pretend WhatsApp and a pretend voice (about three minutes; `SEEDS=4,5,6` simulates other months).
`node --experimental-strip-types scripts/make-docs.mjs` writes the approval tables, `scripts/voice-agent.mjs` prints the voice settings. Neither sends anything.

## What must be set before anything goes out
Changing a sentence: change `lib/texts.ts`, raise `VERSION`, get the owner's approval, then set `TEXTS_APPROVED` to the new version. Until then nothing is sent.
Calls stay off until `ELEVENLABS_API_KEY`, `VOICE_AGENT_UR`, `VOICE_AGENT_EN`, `CALL_SECRET` are set and `VOICE_APPROVED` is the version the owner has heard.
The lucky draw is spoken only with `DRAW_APPROVED=yes`, and it is never written on WhatsApp.

Design, go-live steps and limits: project doc `claude/AFFILIATE_WHATSAPP_AGENT.md`.
