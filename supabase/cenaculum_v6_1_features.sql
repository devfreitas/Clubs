-- Só esta parte, para quem já rodou o v6 antes:
alter table public.clubs add column if not exists features jsonb;
