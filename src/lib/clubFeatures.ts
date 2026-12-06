/**
 * Funcionalidades de cada clube. O padrão vem do tipo do clube; quem organiza pode
 * ligar/desligar cada uma em Configurações do clube (guardado em clubs.features).
 */
export type FeatureKey = 'chat' | 'events' | 'cycles' | 'agenda' | 'polls' | 'notes';
export type ClubFeatures = Record<FeatureKey, boolean>;
export type StoredFeatures = Partial<ClubFeatures> | null | undefined;

export const FEATURE_KEYS: FeatureKey[] = ['chat', 'events', 'cycles', 'agenda', 'polls', 'notes'];

export const FEATURE_ICONS: Record<FeatureKey, string> = {
  chat: 'chatbubbles-outline',
  events: 'calendar-outline',
  cycles: 'library-outline',
  agenda: 'list-outline',
  polls: 'stats-chart-outline',
  notes: 'document-text-outline',
};

const norm = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();

type Kind = 'book' | 'film' | 'series' | 'music' | 'game' | 'other';

export function kindOf(type?: string | null): Kind {
  const t = norm(type || '');
  if (/livro|leitura|literat|book/.test(t)) return 'book';
  if (/cinema|filme|film|movie/.test(t)) return 'film';
  if (/serie|series|tv/.test(t)) return 'series';
  if (/musica|music|album|disco/.test(t)) return 'music';
  if (/game|jogo|rpg|video|board|tabuleiro/.test(t)) return 'game';
  return 'other';
}

/** Sugestão de funcionalidades para cada tipo de clube. */
export function defaultFeatures(type?: string | null): ClubFeatures {
  const base: ClubFeatures = {
    chat: true,
    events: true,
    cycles: false,
    agenda: false,
    polls: true,
    notes: true,
  };
  switch (kindOf(type)) {
    case 'book':
    case 'film':
    case 'series':
      return { ...base, cycles: true, agenda: true };
    case 'music':
      return { ...base, cycles: true };
    case 'game':
    case 'other':
    default:
      return base;
  }
}

/** Tipo + o que o clube personalizou. Valor ausente = padrão do tipo. */
export function resolveFeatures(type?: string | null, stored?: StoredFeatures): ClubFeatures {
  const d = defaultFeatures(type);
  if (!stored || typeof stored !== 'object') return d;
  const out = { ...d };
  for (const k of FEATURE_KEYS) {
    if (typeof stored[k] === 'boolean') out[k] = stored[k] as boolean;
  }
  return out;
}

/** Nome da seção de ciclos conforme o tipo (livros → "Leituras", cinema → "Filmes"…). */
export function cyclesNameKey(type?: string | null): string {
  switch (kindOf(type)) {
    case 'book': return 'club.features.cycles.book';
    case 'film': return 'club.features.cycles.film';
    case 'series': return 'club.features.cycles.series';
    case 'music': return 'club.features.cycles.music';
    case 'game': return 'club.features.cycles.game';
    default: return 'club.features.cycles.other';
  }
}
