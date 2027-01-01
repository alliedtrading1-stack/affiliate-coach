/** WhatsApp Cloud API: check the signature, read what comes in, send what goes out. Nothing here decides anything. */
import { createHmac, timingSafeEqual } from 'node:crypto';

/** People are identified by WhatsApp's own id (user_id). The phone number can be missing since usernames arrived in 2026. */
export type Person = { userId: string | null; phone: string | null };
export type Incoming = Person & { waId: string; at: Date; name: string | null; text: string; button: string | null; contextId: string | null; type: string; media?: string | null };
export type StatusUpdate = { waId: string; status: string; error: string | null };
export type IdChange = { oldUserId: string; newUserId: string; phone: string | null };
export type Button = { id: string; title: string };
export type Payload =
  | { kind: 'text'; body: string; buttons?: Button[]; replyTo?: string }
  | { kind: 'template'; name: string; language: string; params: string[]; /** What each button sends back, in the order of the form's buttons. */ quick?: string[] }
  | { kind: 'audio'; mediaId: string; /** The words that are spoken, for our record. */ body: string }
  | { kind: 'reaction'; emoji: string; messageId: string };
/** A message form as Meta wants it for approval. */
export type FormDef = { name: string; language: string; category: 'MARKETING' | 'UTILITY'; body: string; examples: string[]; buttons: string[] };
export type Forms = { submit: (f: FormDef) => Promise<{ ok: boolean; error?: string }>; list: () => Promise<Array<{ name: string; status: string }>> };
/** ok: WhatsApp took it. refused: it certainly did not go. unclear: nobody knows, so it is never sent again by itself. */
export type SendResult = { ok: true; waId: string } | { ok: false; refused: boolean; error: string };
export type WhatsApp = { send: (to: Person, p: Payload) => Promise<SendResult>; read: (waId: string) => Promise<void>; media?: (id: string) => Promise<Blob>; /** Hands WhatsApp a sound file and returns its id there. */ upload?: (file: Blob, mime: string) => Promise<string>; forms?: Forms };

export function validSignature(raw: string, header: string | null, appSecret: string) {
  if (!header?.startsWith('sha256=') || !appSecret) return false;
  const want = createHmac('sha256', appSecret).update(raw, 'utf8').digest();
  const got = Buffer.from(header.slice(7), 'hex');
  return got.length === want.length && timingSafeEqual(got, want);
}

const str = (v: unknown) => (typeof v === 'string' && v ? v : null);

/** Everything in one webhook call that is for OUR number. */
export function parseWebhook(body: any, phoneNumberId: string) {
  const incoming: Incoming[] = [], statuses: StatusUpdate[] = [], changes: IdChange[] = [];
  if (body?.object !== 'whatsapp_business_account') return { incoming, statuses, changes };
  for (const e of body.entry || []) for (const c of e.changes || []) {
    const v = c.value;
    if (c.field !== 'messages' || v?.metadata?.phone_number_id !== phoneNumberId) continue;
    for (const m of v.messages || []) {
      if (m.type === 'system') {
        const s = m.system || {};
        if (str(s.previous_user_id) && str(s.user_id)) changes.push({ oldUserId: s.previous_user_id, newUserId: s.user_id, phone: str(s.wa_id) });
        continue;
      }
      const phone = str(m.from), userId = str(m.from_user_id);
      const contact = (v.contacts || []).find((x: any) => (userId && x.user_id === userId) || (phone && x.wa_id === phone)) || (v.contacts || [])[0];
      const reply = m.interactive?.button_reply;
      if (!str(m.id) || (!phone && !userId)) continue;
      incoming.push({
        waId: m.id, userId: userId || str(contact?.user_id), phone, name: str(contact?.profile?.name),
        at: new Date(Number(m.timestamp) * 1000 || Date.now()), type: String(m.type || 'unknown'),
        text: str(m.text?.body) || str(reply?.title) || str(m.button?.text) || str(m.image?.caption) || str(m.video?.caption) || '',
        button: str(reply?.id) || str(m.button?.payload), contextId: str(m.context?.id), media: str(m.audio?.id),
      });
    }
    for (const s of v.statuses || []) {
      const err = s.errors?.[0];
      if (str(s.id) && str(s.status)) statuses.push({ waId: s.id, status: s.status, error: err ? `${err.code}: ${err.error_data?.details || err.title || err.message || ''}`.slice(0, 300) : null });
    }
  }
  return { incoming, statuses, changes };
}

/** The form as Meta's template API takes it. */
export function formRequest(f: FormDef) {
  const components: unknown[] = [{ type: 'BODY', text: f.body, ...(f.examples.length ? { example: { body_text: [f.examples] } } : {}) }];
  if (f.buttons.length) components.push({ type: 'BUTTONS', buttons: f.buttons.map((text) => ({ type: 'QUICK_REPLY', text })) });
  return { name: f.name, language: f.language, category: f.category, components };
}

/** The request body. A phone number is preferred while we have one, because then WhatsApp keeps showing it to us. */
export function buildRequest(to: Person, p: Payload) {
  const base: Record<string, unknown> = { messaging_product: 'whatsapp', recipient_type: 'individual' };
  if (to.phone) base.to = to.phone;
  else if (to.userId) base.recipient = to.userId;
  else throw new Error('NO_RECIPIENT');
  if (p.kind === 'reaction') return { ...base, type: 'reaction', reaction: { message_id: p.messageId, emoji: p.emoji } };
  if (p.kind === 'audio') return { ...base, type: 'audio', audio: { id: p.mediaId } };
  if (p.kind === 'template') {
    const components: unknown[] = p.params.length ? [{ type: 'body', parameters: p.params.map((text) => ({ type: 'text', text })) }] : [];
    (p.quick || []).forEach((payload, i) => components.push({ type: 'button', sub_type: 'quick_reply', index: String(i), parameters: [{ type: 'payload', payload }] }));
    return { ...base, type: 'template', template: { name: p.name, language: { code: p.language }, ...(components.length ? { components } : {}) } };
  }
  const context = p.replyTo ? { context: { message_id: p.replyTo } } : {};
  if (p.buttons?.length) {
    return { ...base, ...context, type: 'interactive', interactive: { type: 'button', body: { text: p.body }, action: { buttons: p.buttons.map((b) => ({ type: 'reply', reply: b })) } } };
  }
  return { ...base, ...context, type: 'text', text: { body: p.body, preview_url: true } };
}

export function cloudApi(o: { token: string; phoneNumberId: string; /** The WhatsApp Business account, for the message forms. */ accountId?: string; version?: string; fetchImpl?: typeof fetch; timeoutMs?: number }): WhatsApp {
  const root = `https://graph.facebook.com/${o.version || 'v26.0'}`, url = `${root}/${o.phoneNumberId}/messages`;
  const auth = { Authorization: 'Bearer ' + o.token };
  const call = async (body: unknown): Promise<{ status: number; json: any }> => {
    const r = await (o.fetchImpl || fetch)(url, {
      method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(o.timeoutMs || 15000),
      headers: { Authorization: 'Bearer ' + o.token, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });
    return { status: r.status, json: await r.json().catch(() => null) };
  };
  return {
    async send(to, p) {
      let r;
      try { r = await call(buildRequest(to, p)); } catch (e) { return { ok: false, refused: e instanceof Error && e.message === 'NO_RECIPIENT', error: e instanceof Error ? e.name + ': ' + e.message.slice(0, 150) : 'network' }; }
      const id = r.json?.messages?.[0]?.id;
      if (r.status < 300 && id) return { ok: true, waId: id };
      const err = r.json?.error;
      return { ok: false, refused: r.status >= 400 && r.status < 500, error: `${r.status} ${err?.code ?? ''}: ${err?.error_data?.details || err?.message || 'no reason given'}`.slice(0, 300) };
    },
    /** A voice note: WhatsApp gives an address that is good for five minutes, and the file only with our key. */
    async media(id) {
      const get = (u: string) => (o.fetchImpl || fetch)(u, { cache: 'no-store', signal: AbortSignal.timeout(o.timeoutMs || 15000), headers: { Authorization: 'Bearer ' + o.token } });
      const info = await get(`https://graph.facebook.com/${o.version || 'v26.0'}/${encodeURIComponent(id)}`), at = info.ok ? ((await info.json()) as { url?: string; file_size?: number }) : null;
      if (!at?.url || !/^https:\/\/[\w.-]+\.(fbsbx|facebook|whatsapp)\.(com|net)\//.test(at.url)) throw new Error('MEDIA_' + info.status);
      if ((at.file_size || 0) > 16_000_000) throw new Error('MEDIA_TOO_LARGE');
      const file = await get(at.url);
      if (!file.ok) throw new Error('MEDIA_FILE_' + file.status);
      return file.blob();
    },
    async read(waId) { try { await call({ messaging_product: 'whatsapp', status: 'read', message_id: waId }); } catch { /* blue ticks are not worth an error */ } },
    async upload(file, mime) {
      const body = new FormData();
      body.set('messaging_product', 'whatsapp'); body.set('type', mime); body.set('file', new Blob([await file.arrayBuffer()], { type: mime }), 'note.' + (mime.includes('ogg') ? 'ogg' : 'mp3'));
      const r = await (o.fetchImpl || fetch)(`${root}/${o.phoneNumberId}/media`, { method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(30000), headers: auth, body });
      const id = r.ok ? ((await r.json()) as { id?: string }).id : null;
      if (!id) throw new Error('UPLOAD_' + r.status);
      return id;
    },
    ...(o.accountId ? { forms: {
      async submit(f: FormDef) {
        try {
          const r = await (o.fetchImpl || fetch)(`${root}/${o.accountId}/message_templates`, { method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(o.timeoutMs || 15000), headers: { ...auth, 'Content-Type': 'application/json' }, body: JSON.stringify(formRequest(f)) });
          const j: any = await r.json().catch(() => null);
          return r.ok && j?.id ? { ok: true } : { ok: false, error: `${r.status}: ${j?.error?.error_user_msg || j?.error?.message || 'no reason given'}`.slice(0, 200) };
        } catch (e) { return { ok: false, error: e instanceof Error ? e.name : 'network' }; }
      },
      async list() {
        const out: Array<{ name: string; status: string }> = [];
        let next: string | null = `${root}/${o.accountId}/message_templates?fields=name,status&limit=100`;
        for (let i = 0; next && i < 5; i++) {
          const r = await (o.fetchImpl || fetch)(next, { cache: 'no-store', signal: AbortSignal.timeout(o.timeoutMs || 15000), headers: auth });
          if (!r.ok) throw new Error('FORMS_' + r.status);
          const j: any = await r.json();
          for (const t of j.data || []) out.push({ name: String(t.name), status: String(t.status) });
          next = typeof j.paging?.next === 'string' && j.paging.next.startsWith(root) ? j.paging.next : null;
        }
        return out;
      },
    } } : {}),
  };
}
