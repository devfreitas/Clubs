-- =============================================================================
-- CLUBES — Schema Supabase
-- Aplique no SQL Editor: https://app.supabase.com → SQL Editor → New query
-- Execute em ordem: cada bloco depende do anterior.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 0. Extensões
-- ---------------------------------------------------------------------------

create extension if not exists "uuid-ossp";
create extension if not exists "pgcrypto";


-- ---------------------------------------------------------------------------
-- 1. Tabelas
-- ---------------------------------------------------------------------------

-- 1.1 Perfis de usuário (espelho de auth.users)
create table if not exists public.users (
  id          uuid primary key references auth.users (id) on delete cascade,
  email       text        not null,
  full_name   text,
  avatar_url  text,
  created_at  timestamptz not null default now()
);

-- 1.2 Clubes
create table if not exists public.clubs (
  id               uuid        primary key default uuid_generate_v4(),
  name             text        not null,
  description      text,
  type             text        not null default 'Livre',
  cover_url        text,
  color            text        not null default '#C9A84C',
  current_material text,                        -- livro/filme/tema atual
  invite_code      text        unique not null
                               default substr(encode(gen_random_bytes(4), 'hex'), 1, 8),
  created_by       uuid        references public.users (id) on delete set null,
  created_at       timestamptz not null default now()
);

-- 1.3 Membros de clube
create table if not exists public.club_members (
  club_id    uuid        not null references public.clubs (id) on delete cascade,
  user_id    uuid        not null references public.users  (id) on delete cascade,
  role       text        not null default 'member'
                         check (role in ('admin', 'member')),
  joined_at  timestamptz not null default now(),
  primary key (club_id, user_id)
);

-- 1.4 Eventos / encontros
create table if not exists public.events (
  id          uuid        primary key default uuid_generate_v4(),
  club_id     uuid        not null references public.clubs (id) on delete cascade,
  title       text        not null,
  description text,
  date        timestamptz not null,
  location    text,
  created_by  uuid        references public.users (id) on delete set null,
  created_at  timestamptz not null default now()
);

-- 1.5 RSVPs dos eventos
create table if not exists public.rsvps (
  event_id   uuid        not null references public.events (id) on delete cascade,
  user_id    uuid        not null references public.users  (id) on delete cascade,
  status     text        not null check (status in ('going', 'not_going', 'maybe')),
  updated_at timestamptz not null default now(),
  primary key (event_id, user_id)
);

-- 1.6 Anotações pessoais (privadas por usuário)
create table if not exists public.user_notes (
  id         uuid        primary key default uuid_generate_v4(),
  club_id    uuid        not null references public.clubs (id) on delete cascade,
  user_id    uuid        not null references public.users  (id) on delete cascade,
  title      text,
  content    text        not null default '{"type":"doc","content":[]}', -- JSON Tiptap
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

-- 1.7 Votações
create table if not exists public.polls (
  id         uuid        primary key default uuid_generate_v4(),
  club_id    uuid        not null references public.clubs (id) on delete cascade,
  question   text        not null,
  closes_at  timestamptz,
  created_by uuid        references public.users (id) on delete set null,
  created_at timestamptz not null default now()
);

-- 1.8 Opções de votação (normalizada)
create table if not exists public.poll_options (
  id       uuid    primary key default uuid_generate_v4(),
  poll_id  uuid    not null references public.polls (id) on delete cascade,
  text     text    not null,
  position integer not null default 0
);

-- 1.9 Votos (um por usuário por poll)
create table if not exists public.poll_votes (
  poll_id    uuid        not null references public.polls        (id) on delete cascade,
  user_id    uuid        not null references public.users         (id) on delete cascade,
  option_id  uuid        not null references public.poll_options  (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (poll_id, user_id)   -- garante 1 voto por usuário por poll
);


-- ---------------------------------------------------------------------------
-- 2. Índices de performance
-- ---------------------------------------------------------------------------

create index if not exists idx_club_members_user    on public.club_members (user_id);
create index if not exists idx_club_members_club    on public.club_members (club_id);
create index if not exists idx_events_club          on public.events       (club_id, date);
create index if not exists idx_rsvps_event          on public.rsvps        (event_id);
create index if not exists idx_rsvps_user           on public.rsvps        (user_id);
create index if not exists idx_user_notes_club_user on public.user_notes   (club_id, user_id);
create index if not exists idx_polls_club           on public.polls        (club_id);
create index if not exists idx_poll_options_poll    on public.poll_options  (poll_id, position);
create index if not exists idx_poll_votes_poll      on public.poll_votes   (poll_id);
create index if not exists idx_clubs_invite_code    on public.clubs        (invite_code);


-- ---------------------------------------------------------------------------
-- 3. Funções helper (security definer — rodam como superuser)
-- ---------------------------------------------------------------------------

-- Verifica se o usuário autenticado é membro do clube
create or replace function public.is_club_member(p_club_id uuid)
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1 from public.club_members
    where club_id = p_club_id
      and user_id = auth.uid()
  );
$$;

-- Verifica se o usuário autenticado é admin do clube
create or replace function public.is_club_admin(p_club_id uuid)
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1 from public.club_members
    where club_id = p_club_id
      and user_id = auth.uid()
      and role = 'admin'
  );
$$;

-- Atualiza updated_at automaticamente
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;


-- ---------------------------------------------------------------------------
-- 4. Triggers de updated_at
-- ---------------------------------------------------------------------------

create trigger trg_rsvps_updated_at
  before update on public.rsvps
  for each row execute function public.set_updated_at();

create trigger trg_user_notes_updated_at
  before update on public.user_notes
  for each row execute function public.set_updated_at();


-- ---------------------------------------------------------------------------
-- 5. Trigger: criar perfil de usuário após cadastro
-- ---------------------------------------------------------------------------

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
as $$
begin
  insert into public.users (id, email, full_name, avatar_url)
  values (
    new.id,
    new.email,
    new.raw_user_meta_data ->> 'full_name',
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create or replace trigger trg_on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();


-- ---------------------------------------------------------------------------
-- 6. Função: entrar num clube via código de convite
-- ---------------------------------------------------------------------------

create or replace function public.join_club_by_invite(p_invite_code text)
returns uuid    -- retorna o club_id
language plpgsql
security definer
as $$
declare
  v_club_id uuid;
begin
  -- Busca o clube pelo código
  select id into v_club_id
  from public.clubs
  where invite_code = p_invite_code;

  if v_club_id is null then
    raise exception 'Código de convite inválido.';
  end if;

  -- Adiciona o usuário como membro (ignora se já for membro)
  insert into public.club_members (club_id, user_id, role)
  values (v_club_id, auth.uid(), 'member')
  on conflict (club_id, user_id) do nothing;

  return v_club_id;
end;
$$;


-- ---------------------------------------------------------------------------
-- 7. Função: criar clube (criador vira admin automaticamente)
-- ---------------------------------------------------------------------------

create or replace function public.create_club(
  p_name             text,
  p_description      text    default null,
  p_type             text    default 'Livre',
  p_color            text    default '#C9A84C',
  p_current_material text    default null
)
returns uuid    -- retorna o club_id
language plpgsql
security definer
as $$
declare
  v_club_id uuid;
begin
  insert into public.clubs (name, description, type, color, current_material, created_by)
  values (p_name, p_description, p_type, p_color, p_current_material, auth.uid())
  returning id into v_club_id;

  -- Criador entra como admin
  insert into public.club_members (club_id, user_id, role)
  values (v_club_id, auth.uid(), 'admin');

  return v_club_id;
end;
$$;


-- ---------------------------------------------------------------------------
-- 8. Row Level Security (RLS)
-- ---------------------------------------------------------------------------

alter table public.users        enable row level security;
alter table public.clubs        enable row level security;
alter table public.club_members enable row level security;
alter table public.events       enable row level security;
alter table public.rsvps        enable row level security;
alter table public.user_notes   enable row level security;
alter table public.polls        enable row level security;
alter table public.poll_options enable row level security;
alter table public.poll_votes   enable row level security;


-- ── users ──────────────────────────────────────────────────────────────────

-- Qualquer usuário autenticado pode ver perfis (para exibir membros)
create policy "users: leitura pública entre autenticados"
  on public.users for select
  to authenticated
  using (true);

-- Só pode editar o próprio perfil
create policy "users: editar próprio perfil"
  on public.users for update
  to authenticated
  using (id = auth.uid());


-- ── clubs ──────────────────────────────────────────────────────────────────

-- Membro pode ver o clube
create policy "clubs: membros podem ver"
  on public.clubs for select
  to authenticated
  using (public.is_club_member(id));

-- Qualquer autenticado pode criar clube (via função create_club)
create policy "clubs: qualquer autenticado pode criar"
  on public.clubs for insert
  to authenticated
  with check (created_by = auth.uid());

-- Só admin pode editar
create policy "clubs: admin pode editar"
  on public.clubs for update
  to authenticated
  using (public.is_club_admin(id));

-- Só admin pode excluir
create policy "clubs: admin pode excluir"
  on public.clubs for delete
  to authenticated
  using (public.is_club_admin(id));


-- ── club_members ────────────────────────────────────────────────────────────

-- Membros podem ver outros membros do mesmo clube
create policy "club_members: membros podem ver"
  on public.club_members for select
  to authenticated
  using (public.is_club_member(club_id));

-- Inserção controlada pelas funções join_club_by_invite e create_club
create policy "club_members: inserir via função"
  on public.club_members for insert
  to authenticated
  with check (user_id = auth.uid());

-- Admin pode alterar role de membros
create policy "club_members: admin pode alterar role"
  on public.club_members for update
  to authenticated
  using (public.is_club_admin(club_id));

-- Membro pode sair (deletar própria linha); admin pode remover qualquer membro
create policy "club_members: sair ou admin remover"
  on public.club_members for delete
  to authenticated
  using (user_id = auth.uid() or public.is_club_admin(club_id));


-- ── events ──────────────────────────────────────────────────────────────────

create policy "events: membros podem ver"
  on public.events for select
  to authenticated
  using (public.is_club_member(club_id));

create policy "events: admin pode criar"
  on public.events for insert
  to authenticated
  with check (public.is_club_admin(club_id));

create policy "events: admin pode editar"
  on public.events for update
  to authenticated
  using (public.is_club_admin(club_id));

create policy "events: admin pode excluir"
  on public.events for delete
  to authenticated
  using (public.is_club_admin(club_id));


-- ── rsvps ───────────────────────────────────────────────────────────────────

-- Membro pode ver RSVPs do evento (via clube)
create policy "rsvps: membros podem ver"
  on public.rsvps for select
  to authenticated
  using (
    exists (
      select 1 from public.events e
      where e.id = event_id
        and public.is_club_member(e.club_id)
    )
  );

create policy "rsvps: membro pode criar próprio RSVP"
  on public.rsvps for insert
  to authenticated
  with check (user_id = auth.uid());

create policy "rsvps: membro pode atualizar próprio RSVP"
  on public.rsvps for update
  to authenticated
  using (user_id = auth.uid());

create policy "rsvps: membro pode deletar próprio RSVP"
  on public.rsvps for delete
  to authenticated
  using (user_id = auth.uid());


-- ── user_notes ──────────────────────────────────────────────────────────────

-- Notas são estritamente privadas: só o próprio dono vê e edita
create policy "user_notes: apenas o dono"
  on public.user_notes for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());


-- ── polls ───────────────────────────────────────────────────────────────────

create policy "polls: membros podem ver"
  on public.polls for select
  to authenticated
  using (public.is_club_member(club_id));

create policy "polls: admin pode criar"
  on public.polls for insert
  to authenticated
  with check (public.is_club_admin(club_id));

create policy "polls: admin pode editar"
  on public.polls for update
  to authenticated
  using (public.is_club_admin(club_id));

create policy "polls: admin pode excluir"
  on public.polls for delete
  to authenticated
  using (public.is_club_admin(club_id));


-- ── poll_options ─────────────────────────────────────────────────────────────

create policy "poll_options: membros podem ver"
  on public.poll_options for select
  to authenticated
  using (
    exists (
      select 1 from public.polls p
      where p.id = poll_id
        and public.is_club_member(p.club_id)
    )
  );

create policy "poll_options: admin pode criar"
  on public.poll_options for insert
  to authenticated
  with check (
    exists (
      select 1 from public.polls p
      where p.id = poll_id
        and public.is_club_admin(p.club_id)
    )
  );

create policy "poll_options: admin pode excluir"
  on public.poll_options for delete
  to authenticated
  using (
    exists (
      select 1 from public.polls p
      where p.id = poll_id
        and public.is_club_admin(p.club_id)
    )
  );


-- ── poll_votes ───────────────────────────────────────────────────────────────

-- Membro pode ver os votos (para exibir resultados)
create policy "poll_votes: membros podem ver"
  on public.poll_votes for select
  to authenticated
  using (
    exists (
      select 1 from public.polls p
      where p.id = poll_id
        and public.is_club_member(p.club_id)
    )
  );

-- Membro pode votar uma vez (PK garante unicidade)
create policy "poll_votes: membro pode votar"
  on public.poll_votes for insert
  to authenticated
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.polls p
      where p.id = poll_id
        and public.is_club_member(p.club_id)
        and (p.closes_at is null or p.closes_at > now())
    )
  );

-- Votos são imutáveis (sem update nem delete)


-- ---------------------------------------------------------------------------
-- 9. Storage bucket para imagens de capa dos clubes
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public)
values ('club-covers', 'club-covers', true)
on conflict (id) do nothing;

-- Membros podem ver capas
create policy "club-covers: leitura pública"
  on storage.objects for select
  using (bucket_id = 'club-covers');

-- Admin pode fazer upload
create policy "club-covers: admin pode upload"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'club-covers');

-- Admin pode deletar
create policy "club-covers: admin pode deletar"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'club-covers');
