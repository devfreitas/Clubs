-- =============================================================================
-- Cenaculum · v6 — não lidas, chat rico, ciclos, pauta, ata, convites, funcionalidades
-- Rode UMA vez no SQL Editor do Supabase (depois dos arquivos anteriores).
-- É idempotente: pode rodar de novo sem quebrar.
-- =============================================================================

-- ─────────────────────────────────────────────────────────────────────────────
-- 2. MENSAGENS: resposta, foto, tipo (texto/evento/votação), fixada, reações
-- ─────────────────────────────────────────────────────────────────────────────

alter table public.messages
  add column if not exists reply_to  uuid references public.messages (id) on delete set null,
  add column if not exists image_url text,
  add column if not exists kind      text not null default 'text',
  add column if not exists ref_id    uuid;

alter table public.messages drop constraint if exists messages_kind_check;
alter table public.messages
  add constraint messages_kind_check check (kind in ('text', 'event', 'poll'));

-- Mensagem só-foto não tem texto
alter table public.messages alter column content drop not null;
alter table public.messages alter column content set default '';

alter table public.clubs
  add column if not exists pinned_message_id uuid references public.messages (id) on delete set null;

create table if not exists public.message_reactions (
  message_id uuid        not null references public.messages (id) on delete cascade,
  user_id    uuid        not null references public.users (id)    on delete cascade,
  emoji      text        not null,
  created_at timestamptz not null default now(),
  primary key (message_id, user_id, emoji)
);
create index if not exists idx_reactions_message on public.message_reactions (message_id);
alter table public.message_reactions enable row level security;

drop policy if exists "reactions: membros leem" on public.message_reactions;
create policy "reactions: membros leem" on public.message_reactions
  for select to authenticated
  using (exists (
    select 1 from public.messages m
    where m.id = message_id and public.is_club_member(m.club_id)
  ));

drop policy if exists "reactions: membro reage" on public.message_reactions;
create policy "reactions: membro reage" on public.message_reactions
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.messages m
      where m.id = message_id and public.is_club_member(m.club_id)
    )
  );

drop policy if exists "reactions: remove a própria" on public.message_reactions;
create policy "reactions: remove a própria" on public.message_reactions
  for delete to authenticated using (user_id = auth.uid());

do $$ begin
  alter publication supabase_realtime add table public.message_reactions;
exception when duplicate_object then null; end $$;

-- Qualquer membro pode fixar/desafixar (uma mensagem fixada por clube)
create or replace function public.pin_message(p_club_id uuid, p_message_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_club_member(p_club_id) then
    raise exception 'Você não é membro deste clube';
  end if;
  if p_message_id is not null and not exists (
    select 1 from public.messages where id = p_message_id and club_id = p_club_id
  ) then
    raise exception 'Mensagem inválida';
  end if;
  update public.clubs set pinned_message_id = p_message_id where id = p_club_id;
end;
$$;

-- Bucket das fotos do chat (leitura pública por URL; envio só de membros, na pasta do clube)
insert into storage.buckets (id, name, public)
values ('chat-images', 'chat-images', true)
on conflict (id) do nothing;

drop policy if exists "chat-images: leitura" on storage.objects;
create policy "chat-images: leitura" on storage.objects
  for select using (bucket_id = 'chat-images');

drop policy if exists "chat-images: membro envia" on storage.objects;
create policy "chat-images: membro envia" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'chat-images'
    and public.is_club_member(((storage.foldername(name))[1])::uuid)
  );

-- ─────────────────────────────────────────────────────────────────────────────
-- 3. NÃO LIDAS
-- ─────────────────────────────────────────────────────────────────────────────

create table if not exists public.club_reads (
  club_id      uuid        not null references public.clubs (id) on delete cascade,
  user_id      uuid        not null references public.users (id) on delete cascade,
  last_read_at timestamptz not null default now(),
  primary key (club_id, user_id)
);
alter table public.club_reads enable row level security;

drop policy if exists "club_reads: dono" on public.club_reads;
create policy "club_reads: dono" on public.club_reads
  for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create or replace function public.mark_club_read(p_club_id uuid)
returns timestamptz
language plpgsql
security definer
set search_path = public
as $$
declare
  v_prev timestamptz;
begin
  select last_read_at into v_prev
    from public.club_reads where club_id = p_club_id and user_id = auth.uid();

  insert into public.club_reads (club_id, user_id, last_read_at)
  values (p_club_id, auth.uid(), now())
  on conflict (club_id, user_id) do update set last_read_at = now();

  -- devolve a leitura ANTERIOR (para o marcador "novas mensagens")
  return v_prev;
end;
$$;

-- Quantas mensagens de outras pessoas chegaram desde a última leitura, por clube
create or replace function public.club_unread_counts()
returns table (club_id uuid, unread bigint)
language sql
stable
security definer
set search_path = public
as $$
  select cm.club_id,
         count(m.id) filter (
           where m.user_id <> auth.uid()
             and m.created_at > coalesce(r.last_read_at, cm.joined_at)
         ) as unread
  from public.club_members cm
  left join public.club_reads r
         on r.club_id = cm.club_id and r.user_id = cm.user_id
  left join public.messages m
         on m.club_id = cm.club_id
  where cm.user_id = auth.uid()
  group by cm.club_id;
$$;

-- ─────────────────────────────────────────────────────────────────────────────
-- 4. QUEM SAI DO CLUBE: anotações desvinculam, leitura some
-- ─────────────────────────────────────────────────────────────────────────────

alter table public.user_notes
  add column if not exists shared   boolean not null default false,
  add column if not exists cycle_id uuid;   -- FK adicionada abaixo (depois de club_cycles)

create or replace function public.trg_member_left()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.user_notes
     set club_id = null, cycle_id = null, shared = false
   where club_id = old.club_id and user_id = old.user_id;
  delete from public.club_reads where club_id = old.club_id and user_id = old.user_id;
  delete from public.cycle_progress cp
   using public.club_cycles c
   where cp.cycle_id = c.id and c.club_id = old.club_id and cp.user_id = old.user_id;
  return old;
end;
$$;
-- (a função é recriada depois que club_cycles existir; o trigger fica no fim do arquivo)

-- Notas compartilhadas com o clube podem ser lidas pelos membros
drop policy if exists "user_notes: compartilhadas com o clube" on public.user_notes;
create policy "user_notes: compartilhadas com o clube" on public.user_notes
  for select to authenticated
  using (shared = true and club_id is not null and public.is_club_member(club_id));

-- ─────────────────────────────────────────────────────────────────────────────
-- 5. CICLOS (leituras / filmes), PROGRESSO, SUGESTÕES
-- ─────────────────────────────────────────────────────────────────────────────

create table if not exists public.club_cycles (
  id          uuid        primary key default uuid_generate_v4(),
  club_id     uuid        not null references public.clubs (id) on delete cascade,
  title       text        not null,
  creator     text,                                 -- autor / diretor
  kind        text        not null default 'book',  -- book | film | other
  status      text        not null default 'current'
                          check (status in ('planned', 'current', 'done')),
  total_units integer,                              -- páginas / minutos (opcional)
  unit_label  text        not null default 'páginas',
  picked_by   uuid        references public.users (id) on delete set null,
  started_at  timestamptz not null default now(),
  finished_at timestamptz,
  created_at  timestamptz not null default now()
);
create index if not exists idx_cycles_club on public.club_cycles (club_id, started_at desc);
alter table public.club_cycles enable row level security;

drop policy if exists "cycles: membros veem" on public.club_cycles;
create policy "cycles: membros veem" on public.club_cycles
  for select to authenticated using (public.is_club_member(club_id));
drop policy if exists "cycles: admin escreve" on public.club_cycles;
create policy "cycles: admin escreve" on public.club_cycles
  for all to authenticated
  using (public.is_club_admin(club_id)) with check (public.is_club_admin(club_id));

create table if not exists public.cycle_progress (
  cycle_id   uuid        not null references public.club_cycles (id) on delete cascade,
  user_id    uuid        not null references public.users (id)       on delete cascade,
  current    integer     not null default 0,
  updated_at timestamptz not null default now(),
  primary key (cycle_id, user_id)
);
alter table public.cycle_progress enable row level security;

drop policy if exists "progress: membros veem" on public.cycle_progress;
create policy "progress: membros veem" on public.cycle_progress
  for select to authenticated
  using (exists (select 1 from public.club_cycles c
                 where c.id = cycle_id and public.is_club_member(c.club_id)));
drop policy if exists "progress: cada um atualiza o seu" on public.cycle_progress;
create policy "progress: cada um atualiza o seu" on public.cycle_progress
  for all to authenticated
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.club_cycles c
                where c.id = cycle_id and public.is_club_member(c.club_id))
  );

alter table public.user_notes drop constraint if exists user_notes_cycle_id_fkey;
alter table public.user_notes
  add constraint user_notes_cycle_id_fkey
  foreign key (cycle_id) references public.club_cycles (id) on delete set null;

create table if not exists public.work_suggestions (
  id           uuid        primary key default uuid_generate_v4(),
  club_id      uuid        not null references public.clubs (id) on delete cascade,
  title        text        not null,
  creator      text,
  note         text,
  suggested_by uuid        references public.users (id) on delete set null,
  status       text        not null default 'open' check (status in ('open', 'chosen', 'dismissed')),
  created_at   timestamptz not null default now()
);
create index if not exists idx_suggestions_club on public.work_suggestions (club_id, created_at desc);
alter table public.work_suggestions enable row level security;

drop policy if exists "suggestions: membros veem" on public.work_suggestions;
create policy "suggestions: membros veem" on public.work_suggestions
  for select to authenticated using (public.is_club_member(club_id));
drop policy if exists "suggestions: membro sugere" on public.work_suggestions;
create policy "suggestions: membro sugere" on public.work_suggestions
  for insert to authenticated
  with check (suggested_by = auth.uid() and public.is_club_member(club_id));
drop policy if exists "suggestions: autor ou admin altera" on public.work_suggestions;
create policy "suggestions: autor ou admin altera" on public.work_suggestions
  for update to authenticated
  using (suggested_by = auth.uid() or public.is_club_admin(club_id));
drop policy if exists "suggestions: autor ou admin remove" on public.work_suggestions;
create policy "suggestions: autor ou admin remove" on public.work_suggestions
  for delete to authenticated
  using (suggested_by = auth.uid() or public.is_club_admin(club_id));

create table if not exists public.suggestion_votes (
  suggestion_id uuid not null references public.work_suggestions (id) on delete cascade,
  user_id       uuid not null references public.users (id)           on delete cascade,
  created_at    timestamptz not null default now(),
  primary key (suggestion_id, user_id)
);
alter table public.suggestion_votes enable row level security;

drop policy if exists "sug_votes: membros veem" on public.suggestion_votes;
create policy "sug_votes: membros veem" on public.suggestion_votes
  for select to authenticated
  using (exists (select 1 from public.work_suggestions s
                 where s.id = suggestion_id and public.is_club_member(s.club_id)));
drop policy if exists "sug_votes: membro vota" on public.suggestion_votes;
create policy "sug_votes: membro vota" on public.suggestion_votes
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.work_suggestions s
                where s.id = suggestion_id and public.is_club_member(s.club_id))
  );
drop policy if exists "sug_votes: tira o voto" on public.suggestion_votes;
create policy "sug_votes: tira o voto" on public.suggestion_votes
  for delete to authenticated using (user_id = auth.uid());

-- ─────────────────────────────────────────────────────────────────────────────
-- 6. ENCONTROS: anfitrião, ciclo; PAUTA; ATA
-- ─────────────────────────────────────────────────────────────────────────────

alter table public.events
  add column if not exists host_id      uuid references public.users (id) on delete set null,
  add column if not exists cycle_id     uuid references public.club_cycles (id) on delete set null;

create table if not exists public.event_agenda (
  id           uuid        primary key default uuid_generate_v4(),
  event_id     uuid        not null references public.events (id) on delete cascade,
  club_id      uuid        not null references public.clubs (id)  on delete cascade,
  text         text        not null,
  suggested_by uuid        references public.users (id) on delete set null,
  approved     boolean     not null default false,   -- true = pauta oficial dos organizadores
  position     integer     not null default 0,
  created_at   timestamptz not null default now()
);
create index if not exists idx_agenda_event on public.event_agenda (event_id, position);
alter table public.event_agenda enable row level security;

drop policy if exists "agenda: membros veem" on public.event_agenda;
create policy "agenda: membros veem" on public.event_agenda
  for select to authenticated using (public.is_club_member(club_id));
-- Membro sugere (sempre não aprovada); admin cria já aprovada
drop policy if exists "agenda: membro sugere" on public.event_agenda;
create policy "agenda: membro sugere" on public.event_agenda
  for insert to authenticated
  with check (
    public.is_club_member(club_id)
    and suggested_by = auth.uid()
    and (approved = false or public.is_club_admin(club_id))
  );
drop policy if exists "agenda: admin altera" on public.event_agenda;
create policy "agenda: admin altera" on public.event_agenda
  for update to authenticated using (public.is_club_admin(club_id));
drop policy if exists "agenda: autor ou admin remove" on public.event_agenda;
create policy "agenda: autor ou admin remove" on public.event_agenda
  for delete to authenticated
  using (public.is_club_admin(club_id) or (suggested_by = auth.uid() and approved = false));

create table if not exists public.event_minutes (
  event_id   uuid        primary key references public.events (id) on delete cascade,
  club_id    uuid        not null references public.clubs (id) on delete cascade,
  content    text        not null default '',
  updated_by uuid        references public.users (id) on delete set null,
  updated_at timestamptz not null default now()
);
alter table public.event_minutes enable row level security;

drop policy if exists "minutes: membros veem" on public.event_minutes;
create policy "minutes: membros veem" on public.event_minutes
  for select to authenticated using (public.is_club_member(club_id));
drop policy if exists "minutes: admin escreve" on public.event_minutes;
create policy "minutes: admin escreve" on public.event_minutes
  for all to authenticated
  using (public.is_club_admin(club_id)) with check (public.is_club_admin(club_id));

-- ─────────────────────────────────────────────────────────────────────────────
-- 7. Trigger final: quem sai do clube (precisa de club_cycles/cycle_progress prontos)
-- ─────────────────────────────────────────────────────────────────────────────

drop trigger if exists trg_member_left on public.club_members;
create trigger trg_member_left after delete on public.club_members
  for each row execute function public.trg_member_left();

-- Realtime também para o que mudou de forma útil
do $$ begin
  alter publication supabase_realtime add table public.clubs;
exception when duplicate_object then null; end $$;

-- ─────────────────────────────────────────────────────────────────────────────
-- 9. FUNCIONALIDADES POR CLUBE (null = padrão conforme o tipo do clube)
-- ─────────────────────────────────────────────────────────────────────────────
alter table public.clubs add column if not exists features jsonb;
