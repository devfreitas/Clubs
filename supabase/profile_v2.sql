-- =============================================================================
-- CENACULUM — Perfil v2: apelido, background, interesses e foto de perfil
-- Rode DEPOIS de migration_correcoes.sql (que restringe as colunas lidas de
-- public.users). Seguro para rodar mais de uma vez.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. Novas colunas em public.users
-- ---------------------------------------------------------------------------

alter table public.users add column if not exists nickname        text;
alter table public.users add column if not exists background_url  text;
alter table public.users add column if not exists club_interests  text[] not null default '{}';

-- Apelido: opcional, 2 a 24 caracteres (aparece só no chat dos clubes)
alter table public.users drop constraint if exists users_nickname_length;
alter table public.users add  constraint users_nickname_length
  check (nickname is null or char_length(btrim(nickname)) between 2 and 24);

-- Interesses: só os tipos de clube suportados
alter table public.users drop constraint if exists users_club_interests_valid;
alter table public.users add  constraint users_club_interests_valid
  check (club_interests <@ array['Games', 'Livros', 'Filmes']::text[]);

-- ---------------------------------------------------------------------------
-- 2. Permissões por coluna (o SELECT/UPDATE de tabela inteira foi revogado)
-- ---------------------------------------------------------------------------

grant select (id, full_name, nickname, avatar_url, background_url, bio,
              favorite_genres, club_interests, created_at)
  on public.users to authenticated;

grant update (full_name, nickname, avatar_url, background_url, bio,
              favorite_genres, club_interests)
  on public.users to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Storage: bucket público "avatars" (foto e background)
--    Leitura pública; cada pessoa escreve só na própria pasta "<user_id>/".
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do update set public = true;

drop policy if exists "avatars: leitura pública"  on storage.objects;
drop policy if exists "avatars: dono envia"       on storage.objects;
drop policy if exists "avatars: dono atualiza"    on storage.objects;
drop policy if exists "avatars: dono remove"      on storage.objects;

create policy "avatars: leitura pública"
  on storage.objects for select
  using (bucket_id = 'avatars');

create policy "avatars: dono envia"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "avatars: dono atualiza"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "avatars: dono remove"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
