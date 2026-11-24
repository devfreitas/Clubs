-- Cenaculum · Anotações no perfil, com vínculo opcional a um clube
-- Rode uma vez no SQL Editor (depois do notes_v2.sql).

-- 1. A anotação pode existir sem clube
alter table public.user_notes
  alter column club_id drop not null;

-- 2. Se o clube for excluído (ou a pessoa sair dele), a anotação continua existindo, sem vínculo.
alter table public.user_notes
  drop constraint if exists user_notes_club_id_fkey;
alter table public.user_notes
  add constraint user_notes_club_id_fkey
  foreign key (club_id) references public.clubs (id) on delete set null;

create index if not exists idx_user_notes_user on public.user_notes (user_id, updated_at desc);

-- A política "user_notes: apenas o dono" continua valendo (filtra por user_id).
