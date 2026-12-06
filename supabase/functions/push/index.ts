// @ts-nocheck  (roda no Deno do Supabase, fora do tsc do app)
// Cenaculum · Edge Function "push"
// Chamada pelos triggers do banco (via pg_net) e pelo pg_cron.
// Deploy: npx supabase functions deploy push --no-verify-jwt
// Secrets: npx supabase secrets set PUSH_SECRET=<segredo>
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  { auth: { persistSession: false } },
);

type Pref = 'chat' | 'events' | 'polls';

interface Msg {
  to: string;
  title: string;
  body: string;
  data: Record<string, unknown>;
  sound: 'default';
  channelId: 'default';
}

const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { 'Content-Type': 'application/json' } });

/** Tokens dos membros do clube, filtrando por preferência e excluindo `exceptUser`. */
async function tokensFor(
  clubId: string,
  pref: Pref,
  opts: { exceptUser?: string | null; onlyUsers?: string[] } = {},
): Promise<string[]> {
  const { data: members } = await supabase
    .from('club_members')
    .select('user_id, users!inner(push_prefs)')
    .eq('club_id', clubId);

  let ids = (members ?? [])
    .filter((m: any) => (m.users?.push_prefs?.[pref] ?? true) !== false)
    .map((m: any) => m.user_id as string);
  if (opts.exceptUser) ids = ids.filter((id) => id !== opts.exceptUser);
  if (opts.onlyUsers) ids = ids.filter((id) => opts.onlyUsers!.includes(id));
  if (!ids.length) return [];

  const { data: toks } = await supabase.from('push_tokens').select('token').in('user_id', ids);
  return (toks ?? []).map((t: any) => t.token as string);
}

async function send(messages: Msg[]) {
  const dead: string[] = [];
  for (let i = 0; i < messages.length; i += 100) {
    const batch = messages.slice(i, i + 100);
    try {
      const res = await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(batch),
      });
      const out = await res.json();
      (out?.data ?? []).forEach((t: any, idx: number) => {
        if (t?.status === 'error' && t?.details?.error === 'DeviceNotRegistered') {
          dead.push(batch[idx].to);
        }
      });
    } catch (e) {
      console.error('push batch failed', e);
    }
  }
  if (dead.length) await supabase.from('push_tokens').delete().in('token', dead);
}

const make = (
  tokens: string[],
  title: string,
  body: string,
  data: Record<string, unknown>,
): Msg[] => tokens.map((to) => ({ to, title, body, data, sound: 'default', channelId: 'default' }));

const clip = (s: string, n = 120) => (s.length > n ? s.slice(0, n - 1) + '…' : s);

async function clubName(id: string): Promise<string> {
  const { data } = await supabase.from('clubs').select('name').eq('id', id).single();
  return data?.name ?? 'Cenaculum';
}

function fmtWhen(iso: string): string {
  return new Intl.DateTimeFormat('pt-BR', {
    weekday: 'short', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit',
    timeZone: 'America/Sao_Paulo',
  }).format(new Date(iso));
}

async function onMessage(p: any) {
  const { data: m } = await supabase
    .from('messages')
    .select('id, club_id, user_id, content, image_url, kind, users(full_name, nickname)')
    .eq('id', p.message_id)
    .single();
  if (!m) return;
  const tokens = await tokensFor(m.club_id, 'chat', { exceptUser: m.user_id });
  if (!tokens.length) return;
  const who = (m as any).users?.nickname || (m as any).users?.full_name || 'Alguém';
  const text =
    m.kind === 'event' ? 'marcou um encontro'
    : m.kind === 'poll' ? 'abriu uma votação'
    : m.image_url && !m.content ? 'enviou uma foto'
    : clip(m.content ?? '');
  await send(make(tokens, await clubName(m.club_id), `${who}: ${text}`, {
    screen: 'ClubChat', params: { clubId: m.club_id },
  }));
}

async function onPoll(p: any) {
  const { data: poll } = await supabase
    .from('polls').select('id, club_id, question, created_by').eq('id', p.poll_id).single();
  if (!poll) return;
  const tokens = await tokensFor(poll.club_id, 'polls', { exceptUser: poll.created_by });
  await send(make(tokens, `${await clubName(poll.club_id)} · Nova votação`, clip(poll.question), {
    screen: 'PollDetail', params: { pollId: poll.id, clubId: poll.club_id },
  }));
}

async function onEvent(p: any) {
  const { data: ev } = await supabase
    .from('events').select('id, club_id, title, date, created_by').eq('id', p.event_id).single();
  if (!ev) return;
  const tokens = await tokensFor(ev.club_id, 'events', { exceptUser: ev.created_by });
  await send(make(tokens, `${await clubName(ev.club_id)} · Novo encontro`,
    `${clip(ev.title, 60)} — ${fmtWhen(ev.date)}`, {
      screen: 'EventDetail', params: { eventId: ev.id, clubId: ev.club_id },
    }));
}

async function reminders() {
  const now = Date.now();
  const iso = (ms: number) => new Date(ms).toISOString();
  const H = 3600_000;

  const windows = [
    { flag: 'reminded_1d', from: now + 23 * H, to: now + 24 * H, label: 'amanhã' },
    { flag: 'reminded_1h', from: now, to: now + 1 * H, label: 'em menos de 1 hora' },
  ] as const;

  for (const w of windows) {
    const { data: events } = await supabase
      .from('events')
      .select('id, club_id, title, date')
      .eq(w.flag, false)
      .gt('date', iso(w.from))
      .lte('date', iso(w.to));

    for (const ev of events ?? []) {
      // Marca primeiro: se algo falhar, não repete a cada 5 minutos.
      await supabase.from('events').update({ [w.flag]: true }).eq('id', ev.id);

      const { data: declined } = await supabase
        .from('rsvps').select('user_id').eq('event_id', ev.id).eq('status', 'not_going');
      const { data: members } = await supabase
        .from('club_members').select('user_id').eq('club_id', ev.club_id);
      const skip = new Set((declined ?? []).map((r: any) => r.user_id));
      const only = (members ?? []).map((m: any) => m.user_id).filter((id: string) => !skip.has(id));

      const tokens = await tokensFor(ev.club_id, 'events', { onlyUsers: only });
      await send(make(tokens, `${await clubName(ev.club_id)} · Lembrete`,
        `${clip(ev.title, 60)} — ${w.label} (${fmtWhen(ev.date)})`, {
          screen: 'EventDetail', params: { eventId: ev.id, clubId: ev.club_id },
        }));
    }
  }
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  if (req.headers.get('x-push-secret') !== Deno.env.get('PUSH_SECRET')) {
    return json({ error: 'unauthorized' }, 401);
  }
  try {
    const p = await req.json();
    switch (p.type) {
      case 'message': await onMessage(p); break;
      case 'poll': await onPoll(p); break;
      case 'event': await onEvent(p); break;
      case 'reminders': await reminders(); break;
      default: return json({ error: 'unknown type' }, 400);
    }
    return json({ ok: true });
  } catch (e) {
    console.error(e);
    return json({ error: String(e) }, 500);
  }
});
