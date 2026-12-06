import type { ClubCycle, ClubEvent } from '../types';

interface MemberLike { user_id: string; joined_at: string }

function order(members: MemberLike[], last: Record<string, string | undefined>) {
  return [...members].sort((a, b) => {
    const la = last[a.user_id];
    const lb = last[b.user_id];
    if (!la && !lb) return a.joined_at.localeCompare(b.joined_at);
    if (!la) return -1;
    if (!lb) return 1;
    return la.localeCompare(lb);
  });
}

/** Próximo anfitrião: quem está há mais tempo sem sediar (nunca sediou vem primeiro). */
export function nextHost(
  members: MemberLike[],
  events: Pick<ClubEvent, 'host_id' | 'date'>[]
): string | null {
  const last: Record<string, string> = {};
  for (const e of events) {
    if (e.host_id && (!last[e.host_id] || e.date > last[e.host_id])) last[e.host_id] = e.date;
  }
  return order(members, last)[0]?.user_id ?? null;
}

/** Quem escolhe a próxima obra: quem escolheu há mais tempo (nunca escolheu vem primeiro). */
export function nextPicker(
  members: MemberLike[],
  cycles: Pick<ClubCycle, 'picked_by' | 'started_at'>[]
): string | null {
  const last: Record<string, string> = {};
  for (const c of cycles) {
    if (c.picked_by && (!last[c.picked_by] || c.started_at > last[c.picked_by])) {
      last[c.picked_by] = c.started_at;
    }
  }
  return order(members, last)[0]?.user_id ?? null;
}
