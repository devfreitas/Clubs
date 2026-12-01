/**
 * Ponte entre a abertura animada e a primeira tela: a tela registra onde está
 * a logo (em coordenadas da janela) e a abertura "pousa" o emblema ali.
 */
export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

type Measure = () => Promise<Rect | null>;

let current: Measure | null = null;

export function registerIntroTarget(fn: Measure): () => void {
  current = fn;
  return () => {
    if (current === fn) current = null;
  };
}

export async function getIntroTarget(): Promise<Rect | null> {
  try {
    return current ? await current() : null;
  } catch {
    return null;
  }
}
