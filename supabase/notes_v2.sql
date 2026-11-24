-- Cenaculum · Anotações v2: post-its e notas fixadas
-- Rode uma vez no SQL Editor. A política "user_notes: apenas o dono" já cobre as novas colunas.

alter table public.user_notes
  add column if not exists pinned   boolean not null default false,
  add column if not exists stickies jsonb   not null default '[]'::jsonb;

-- Garante que stickies seja sempre uma lista
alter table public.user_notes
  drop constraint if exists user_notes_stickies_is_array;
alter table public.user_notes
  add constraint user_notes_stickies_is_array
  check (jsonb_typeof(stickies) = 'array');
