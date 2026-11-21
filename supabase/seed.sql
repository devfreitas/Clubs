-- =============================================================================
-- CLUBES — Seed de desenvolvimento
-- Popula o banco com dados de exemplo para testar a UI.
-- NÃO execute em produção.
-- =============================================================================

-- Atenção: substitua os UUIDs pelos IDs reais de usuários criados na sua conta
-- Supabase Auth (veja Authentication → Users no dashboard).

-- Exemplo de seed manual após criar 2 usuários pelo app:
-- user_a_id = 'xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx'
-- user_b_id = 'yyyyyyyy-yyyy-yyyy-yyyy-yyyyyyyyyyyy'

do $$
declare
  v_user_a uuid := '00000000-0000-0000-0000-000000000001'; -- substitua!
  v_user_b uuid := '00000000-0000-0000-0000-000000000002'; -- substitua!
  v_club_id uuid;
  v_event_id uuid;
  v_poll_id uuid;
  v_opt_a uuid;
  v_opt_b uuid;
  v_opt_c uuid;
begin

  -- Perfis (já criados pelo trigger handle_new_user; aqui apenas como fallback)
  insert into public.users (id, email, full_name) values
    (v_user_a, 'alice@example.com', 'Alice Lima'),
    (v_user_b, 'bob@example.com',   'Bob Souza')
  on conflict (id) do nothing;

  -- Clube
  insert into public.clubs (id, name, description, type, color, current_material, created_by)
  values (
    uuid_generate_v4(),
    'Clube do Livro da Esquina',
    'Lendo clássicos da literatura brasileira.',
    'Livro',
    '#C9A84C',
    'A Hora da Estrela — Clarice Lispector',
    v_user_a
  )
  returning id into v_club_id;

  -- Membros
  insert into public.club_members (club_id, user_id, role) values
    (v_club_id, v_user_a, 'admin'),
    (v_club_id, v_user_b, 'member');

  -- Evento
  insert into public.events (id, club_id, title, description, date, location, created_by)
  values (
    uuid_generate_v4(),
    v_club_id,
    '3º Encontro — Capítulos 8 a 15',
    'Vamos discutir o desfecho da Macabéa.',
    now() + interval '7 days',
    'Cafeteria Leitura, Rua das Flores 42',
    v_user_a
  )
  returning id into v_event_id;

  -- RSVPs
  insert into public.rsvps (event_id, user_id, status) values
    (v_event_id, v_user_a, 'going'),
    (v_event_id, v_user_b, 'maybe');

  -- Nota pessoal da Alice
  insert into public.user_notes (club_id, user_id, title, content) values
    (
      v_club_id,
      v_user_a,
      'Impressões — cap. 1-7',
      '{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"A escrita da Clarice é fragmentada propositalmente."}]}]}'
    );

  -- Votação
  insert into public.polls (id, club_id, question, closes_at, created_by) values
    (
      uuid_generate_v4(),
      v_club_id,
      'Qual será o próximo livro?',
      now() + interval '14 days',
      v_user_a
    )
  returning id into v_poll_id;

  -- Opções
  insert into public.poll_options (id, poll_id, text, position) values
    (uuid_generate_v4(), v_poll_id, 'Grande Sertão: Veredas — Guimarães Rosa',  0),
    (uuid_generate_v4(), v_poll_id, 'Dom Casmurro — Machado de Assis',           1),
    (uuid_generate_v4(), v_poll_id, 'O Cortiço — Aluísio Azevedo',               2)
  returning id into v_opt_a;

end;
$$;
