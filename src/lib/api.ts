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

/** Faz upload de uma capa de clube e retorna a URL pública. */
export async function uploadClubCover(
  clubId: string,
  uri: string,
  mimeType = 'image/jpeg'
): Promise<string> {
  const response = await fetch(uri);
  const blob = await response.blob();
  const path = `${clubId}/cover.jpg`;

  const { error } = await supabase.storage
    .from('club-covers')
    .upload(path, blob, { contentType: mimeType, upsert: true });

  if (error) throw new Error(error.message);

  const { data } = supabase.storage.from('club-covers').getPublicUrl(path);
  return data.publicUrl;
}
