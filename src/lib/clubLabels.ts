import { t } from '../i18n';

/** Tipos sugeridos: o VALOR salvo no banco é sempre o português; só o rótulo muda. */
export const SUGGESTED_CLUB_TYPES = ['Livro', 'Cinema', 'Séries', 'Games', 'Música', 'Livre'] as const;

const TYPE_KEYS: Record<string, string> = {
  livro: 'b.type.livro',
  cinema: 'b.type.cinema',
  series: 'b.type.series',
  games: 'b.type.games',
  musica: 'b.type.musica',
  livre: 'b.type.livre',
};

const norm = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();

/** Rótulo do tipo no idioma atual. Tipos digitados à mão ficam como o usuário escreveu. */
export function clubTypeLabel(type?: string | null): string {
  if (!type) return '';
  const key = TYPE_KEYS[norm(type)];
  return key ? t(key) : type;
}

/** Papel do membro. */
export function roleLabel(role?: string | null): string {
  return role === 'admin' ? t('b.role.admin') : t('b.role.member');
}

/** Plural simples: usa as chaves "<base>.one" e "<base>.other". */
export function plural(base: string, n: number, vars?: Record<string, string | number>): string {
  return t(n === 1 ? `${base}.one` : `${base}.other`, { n, ...vars });
}

/** Nome da cor de tema no idioma atual (o valor salvo é o hex). */
export function themeColorName(hex: string): string {
  return t(`b.color.${hex.replace('#', '').toUpperCase()}`);
}

/** Schema do formulário de clube (mensagens no idioma atual — chame dentro de useMemo com useLang). */
export function makeClubSchema(z: typeof import('zod').z, descMax = false) {
  return z.object({
    name: z.string().min(3, t('b.form.nameMin')).max(50, t('b.form.nameMax')),
    type: z.string().min(2, t('b.form.typeReq')),
    current_material: z.string().optional(),
    description: descMax ? z.string().max(400, t('b.form.descMax')).optional() : z.string().optional(),
  });
}
