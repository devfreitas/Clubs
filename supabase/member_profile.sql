-- =============================================================================
-- MIGRATION: Perfil Enriquecido de Membro (Bio e Interesses Literários/Culturais)
-- Execute no SQL Editor do Supabase se desejar persistir bio e interesses:
-- https://app.supabase.com → SQL Editor
-- =============================================================================

-- Adiciona campos opcionais de apresentação pessoal na tabela public.users
alter table public.users add column if not exists bio text;
alter table public.users add column if not exists favorite_genres text[];

-- Permite que usuários atualizem seus próprios campos de perfil
create policy if not exists "users: o próprio usuário pode atualizar seu perfil"
  on public.users for update
  to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());
