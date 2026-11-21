-- =============================================================================
-- MIGRATION: Mensagens do Clube (Chat em tempo real)
-- Execute no SQL Editor do Supabase: https://app.supabase.com → SQL Editor
-- =============================================================================

create table if not exists public.messages (
  id         uuid        primary key default uuid_generate_v4(),
  club_id    uuid        not null references public.clubs (id) on delete cascade,
  user_id    uuid        not null references public.users (id) on delete cascade,
  content    text        not null,
  created_at timestamptz not null default now()
);

-- Índice de performance para carregar histórico ordenado
create index if not exists idx_messages_club on public.messages (club_id, created_at);

-- Habilita RLS
alter table public.messages enable row level security;

-- Membros do clube podem ler mensagens
create policy "messages: membros podem ler"
  on public.messages for select
  to authenticated
  using (public.is_club_member(club_id));

-- Membros do clube podem enviar mensagens
create policy "messages: membros podem enviar"
  on public.messages for insert
  to authenticated
  with check (
    user_id = auth.uid()
    and public.is_club_member(club_id)
  );

-- O autor ou o admin do clube pode deletar mensagem
create policy "messages: autor ou admin pode deletar"
  on public.messages for delete
  to authenticated
  using (
    user_id = auth.uid()
    or public.is_club_admin(club_id)
  );

-- Habilita escuta em tempo real (Supabase Realtime)
alter publication supabase_realtime add table public.messages;
