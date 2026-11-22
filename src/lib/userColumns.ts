/**
 * Colunas de public.users que o app pode ler.
 * O e-mail fica de fora de propósito: só o próprio usuário o vê (via sessão),
 * e a migration revoga o SELECT dessa coluna.
 */
export const USER_PUBLIC_COLUMNS =
  'id, full_name, nickname, avatar_url, background_url, bio, favorite_genres, club_interests, created_at';

/** Subconjunto leve para listas (membros, chat, RSVPs). */
export const USER_LIST_COLUMNS = 'id, full_name, nickname, avatar_url';
