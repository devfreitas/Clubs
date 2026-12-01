/**
 * Wrappers tipados para as RPC functions do Supabase.
 * Use estas funções no lugar de chamadas diretas ao supabase.rpc().
 */

import { supabase } from './supabase';

/** Cria um clube e retorna o ID gerado. O usuário vira admin automaticamente. */
export async function createClub(params: {
  name: string;
  description?: string; 
  type?: string;
  color?: string;
  current_material?: string;
}): Promise<string> {
  const { data, error } = await supabase.rpc('create_club', {
    p_name: params.name,
    p_description: params.description ?? null,
    p_type: params.type ?? 'Livre',
    p_color: params.color ?? '#C9A84C',
    p_current_material: params.current_material ?? null,
  });

  if (error) throw new Error(error.message);
  return data as string;
}

/** Entra num clube usando código de convite. Retorna o club_id. */
export async function joinClubByInvite(inviteCode: string): Promise<string> {
  const { data, error } = await supabase.rpc('join_club_by_invite', {
    p_invite_code: inviteCode.trim().toLowerCase(),
  });

  if (error) throw new Error(error.message);
  return data as string;
}

/**
 * Envia a foto do clube e devolve a URL pública. O arquivo sobrescreve
 * `<club_id>/cover.jpg`; o `?v=` evita mostrar a imagem antiga em cache.
 */
export async function uploadClubCover(
  clubId: string,
  uri: string,
  mimeType = 'image/jpeg'
): Promise<string> {
  const response = await fetch(uri);
  const buffer = await response.arrayBuffer();
  const path = `${clubId}/cover.jpg`;

  const { error } = await supabase.storage
    .from('club-covers')
    .upload(path, buffer, { contentType: mimeType, upsert: true });

  if (error) throw new Error(error.message);

  const { data } = supabase.storage.from('club-covers').getPublicUrl(path);
  return `${data.publicUrl}?v=${Date.now()}`;
}

/** Envia a foto e grava a URL em clubs.cover_url. Retorna a URL. */
export async function setClubCover(clubId: string, uri: string): Promise<string> {
  const url = await uploadClubCover(clubId, uri);
  const { error } = await supabase
    .from('clubs')
    .update({ cover_url: url })
    .eq('id', clubId);
  if (error) throw new Error(error.message);
  return url;
}

export type ProfileImageKind = 'avatar' | 'background';

/**
 * Envia a foto de perfil ou o background do usuário e devolve a URL pública.
 * O arquivo sempre sobrescreve `<user_id>/<kind>.jpg`; o `?v=` evita que o
 * app continue mostrando a imagem antiga em cache.
 */
export async function uploadProfileImage(
  userId: string,
  kind: ProfileImageKind,
  uri: string,
  mimeType = 'image/jpeg'
): Promise<string> {
  const response = await fetch(uri);
  const buffer = await response.arrayBuffer();
  const path = `${userId}/${kind}.jpg`;

  const { error } = await supabase.storage
    .from('avatars')
    .upload(path, buffer, { contentType: mimeType, upsert: true });

  if (error) throw new Error(error.message);

  const { data } = supabase.storage.from('avatars').getPublicUrl(path);
  return `${data.publicUrl}?v=${Date.now()}`;
}
