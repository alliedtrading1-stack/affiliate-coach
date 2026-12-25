/** Mirza's view of every chat and every call. Reading only: there is no box to write in, for anyone. */
import { cookies } from 'next/headers';
import { invites } from '../lib/agent.ts';
import { deps, query } from '../lib/deps.ts';
import { COOKIE, validCookie } from '../lib/session.ts';
import { Copy } from './copy.tsx';

export const dynamic = 'force-dynamic';
const time = (d: Date) => new Date(d).toLocaleString('en-GB', { timeZone: 'Asia/Karachi', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const card = { background: '#fff', border: '1px solid #e5ddd2', borderRadius: 16, padding: '12px 16px', margin: '10px 0' } as const;
const small = { fontSize: 13, color: '#6b5f55' } as const;

export default async function Page({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const ok = validCookie((await cookies()).get(COOKIE)?.value, new Date(), process.env.SESSION_SECRET?.trim() || '');
  const wrap = { maxWidth: 640, margin: '0 auto', padding: '20px 16px 60px' } as const;
  if (!ok) return <main style={wrap}><h1>Affiliate coach</h1><p>Write PAGE to the agent on WhatsApp. It sends you a link that opens this page.</p></main>;
  const id = Number((await searchParams).m) || 0;
  if (id) {
    const who = (await query('select username, status from affiliate_coach.members where id = $1', [id]))[0];
    const chat = await query('select direction, body, source, kind, status, error, at from affiliate_coach.messages where member_id = $1 order by id desc limit 300', [id]);
    const said = await query(`select t.call_id, t.visit, t.her, t.said, t.at, c.seconds, c.status from affiliate_coach.call_turns t join affiliate_coach.calls c on c.id = t.call_id where c.member_id = $1 order by t.call_id desc, t.visit desc, t.place limit 400`, [id]);
    const talks = [...Map.groupBy(said, (t) => `${t.call_id}.${t.visit}`).values()];
    const all = [...chat.map((x) => ({ at: new Date(x.at), x, talk: null })), ...talks.map((talk) => ({ at: new Date(talk[0].at), x: null, talk }))].sort((a, b) => a.at.getTime() - b.at.getTime());
    return <main style={wrap}><p><a href="/">← All chats</a></p><h1>@{who?.username}</h1>
      {all.map(({ x, talk, at }, i) => {
        if (talk) return <div key={i} style={{ ...card, borderColor: '#d9a9bd', background: '#fff8fb' }}>
          <b>Call</b> <span style={small}>{time(at)}{talk[0].seconds ? `, ${Math.max(1, Math.round(talk[0].seconds / 60))} min in all` : ''}</span>
          {talk.map((t, j) => <div key={j} style={{ marginTop: 10 }}>{t.her ? <div dir="auto"><b>She:</b> {t.her}</div> : <div style={small}>(silence)</div>}<div style={{ color: '#5b5148' }}><b>Agent:</b> {t.said}</div></div>)}
        </div>;
        const mine = x!.direction === 'out', you = /^mirza/.test(x!.source || '');
        return <div key={i} style={{ ...card, marginLeft: mine ? 40 : 0, marginRight: mine ? 0 : 40, background: mine ? (you ? '#fff4d6' : '#e4f3ea') : '#fff' }}>
          <div dir="auto" style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{x!.kind === 'audio' ? '🎤 ' : ''}{x!.body}</div>
          <div style={{ ...small, fontSize: 12, marginTop: 4 }}>{mine ? (you ? 'You' : `Agent, ${x!.kind}`) : x!.kind === 'audio' ? 'She, voice note' : 'She'}, {time(x!.at)}{mine ? `, ${x!.status}${x!.error ? ': ' + x!.error : ''}` : ''}</div>
        </div>;
      })}</main>;
  }
  const list = await query(`select m.id, m.username, m.status, x.body, x.at, x.direction, (select count(*)::int from affiliate_coach.questions q where q.member_id = m.id and q.status = 'open') as open,
      (select count(*)::int from affiliate_coach.calls c where c.member_id = m.id and c.visit > 0) as calls
    from affiliate_coach.members m left join lateral (select body, at, direction from affiliate_coach.messages where member_id = m.id order by id desc limit 1) x on true order by x.at desc nulls last, m.username`);
  const waiting = (await invites(deps())).filter((m) => m.status === 'invited');
  return <main style={wrap}><h1>All chats and calls</h1><p>{list.filter((m) => m.status === 'joined').length} of {list.length} women have joined. Nobody can write from this page.</p>
    {list.filter((m) => m.status !== 'invited').map((m) => <a key={m.id} href={`/?m=${m.id}`} style={{ textDecoration: 'none', color: 'inherit' }}><div style={card}>
      <b>@{m.username}</b> <span style={small}>{m.status === 'stopped' ? 'stopped' : ''}{m.open ? ' waiting for you' : ''}{m.calls ? ` ${m.calls} call${m.calls > 1 ? 's' : ''}` : ''}{m.at ? ' ' + time(m.at) : ''}</span>
      <div dir="auto" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: '#5b5148' }}>{m.body ? `${m.direction === 'in' ? 'She' : 'We'}: ${m.body}` : 'nothing written yet'}</div>
    </div></a>)}
    {waiting.length > 0 && <><h2>Not joined yet</h2><p>Her invite goes into her own Instagram chat. Each one works for one woman only.</p>
      {waiting.map((m) => <div key={m.username} style={card}><b>@{m.username}</b><div style={{ marginTop: 8 }}><Copy text={m.roman!} label="Copy (Roman Urdu)" /><Copy text={m.en!} label="Copy (English)" /></div></div>)}</>}
  </main>;
}
