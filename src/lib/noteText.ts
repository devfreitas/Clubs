import type { Sticky } from '../types';
import { t } from '../i18n';

/** Extrai o texto simples de um documento Tiptap (JSON em string) para prévias. */
export function noteExcerpt(content: string | null | undefined, max = 220): string {
  if (!content) return '';
  let doc: any;
  try {
    doc = JSON.parse(content);
  } catch {
    return content.slice(0, max);
  }
  const parts: string[] = [];
  const walk = (node: any) => {
    if (!node || parts.join(' ').length > max) return;
    if (typeof node.text === 'string') parts.push(node.text);
    if (Array.isArray(node.content)) {
      node.content.forEach(walk);
      if (['paragraph', 'heading', 'listItem', 'taskItem', 'blockquote'].includes(node.type)) {
        parts.push('\n');
      }
    }
  };
  walk(doc);
  return parts.join('').replace(/\n{2,}/g, '\n').trim().slice(0, max);
}

/** Extrai todas as citações (blocos `blockquote`) de um documento Tiptap. */
export function noteQuotes(docOrJson: unknown): string[] {
  let doc: any = docOrJson;
  if (typeof docOrJson === 'string') {
    try {
      doc = JSON.parse(docOrJson);
    } catch {
      return [];
    }
  }
  const quotes: string[] = [];
  const collectText = (node: any): string => {
    if (!node) return '';
    if (typeof node.text === 'string') return node.text;
    if (!Array.isArray(node.content)) return '';
    return node.content.map(collectText).join(node.type === 'paragraph' ? '\n' : '');
  };
  const walk = (node: any) => {
    if (!node) return;
    if (node.type === 'blockquote') {
      const q = collectText(node).replace(/\s+/g, ' ').trim();
      if (q) quotes.push(q);
      return;
    }
    if (Array.isArray(node.content)) node.content.forEach(walk);
  };
  walk(doc);
  return quotes;
}

/** Calcula contagem de palavras, caracteres e tempo estimado de leitura a partir do JSON Tiptap. */
export function noteStats(docOrJson: unknown): {
  words: number;
  chars: number;
  readingMinutes: number;
} {
  let doc: any = docOrJson;
  if (typeof docOrJson === 'string') {
    if (!docOrJson.trim()) return { words: 0, chars: 0, readingMinutes: 0 };
    try {
      doc = JSON.parse(docOrJson);
    } catch {
      const text = docOrJson.trim();
      const words = text ? text.split(/\s+/).length : 0;
      return {
        words,
        chars: text.length,
        readingMinutes: words > 0 ? Math.max(1, Math.ceil(words / 200)) : 0,
      };
    }
  }

  const parts: string[] = [];
  const walk = (node: any) => {
    if (!node) return;
    if (typeof node.text === 'string') parts.push(node.text);
    if (Array.isArray(node.content)) {
      node.content.forEach(walk);
      if (['paragraph', 'heading', 'listItem', 'taskItem', 'blockquote'].includes(node.type)) {
        parts.push(' ');
      }
    }
  };
  walk(doc);

  const plain = parts.join('').replace(/\s+/g, ' ').trim();
  if (!plain) return { words: 0, chars: 0, readingMinutes: 0 };

  const words = plain.split(' ').filter(Boolean).length;
  const chars = plain.length;
  const readingMinutes = Math.max(1, Math.ceil(words / 200));
  return { words, chars, readingMinutes };
}

/** Converte uma nota Tiptap completa em texto formatado para copiar ou compartilhar. */
export function noteToPlainText(opts: {
  title: string;
  docOrJson: unknown;
  clubName?: string | null;
  stickies?: Sticky[];
}): string {
  const { title, docOrJson, clubName, stickies } = opts;
  let doc: any = docOrJson;
  if (typeof docOrJson === 'string') {
    try {
      doc = JSON.parse(docOrJson);
    } catch {
      doc = null;
    }
  }

  const lines: string[] = [];
  const walkBlock = (node: any, indent = ''): string => {
    if (!node) return '';
    if (typeof node.text === 'string') return node.text;
    const children = Array.isArray(node.content)
      ? node.content.map((c: any) => walkBlock(c, indent)).join('')
      : '';

    switch (node.type) {
      case 'heading':
        return `\n${children.toUpperCase()}\n`;
      case 'blockquote':
        return children
          .split('\n')
          .filter(Boolean)
          .map((l: string) => `> ${l}`)
          .join('\n') + '\n';
      case 'bulletList':
      case 'orderedList':
      case 'taskList':
        return Array.isArray(node.content)
          ? node.content
              .map((item: any, idx: number) => {
                const prefix =
                  node.type === 'orderedList'
                    ? `${idx + 1}. `
                    : node.type === 'taskList'
                    ? item.attrs?.checked
                      ? '[x] '
                      : '[ ] '
                    : '• ';
                const text = Array.isArray(item.content)
                  ? item.content.map((c: any) => walkBlock(c, `${indent}  `)).join('').trim()
                  : '';
                return `${indent}${prefix}${text}`;
              })
              .join('\n') + '\n'
          : '';
      case 'paragraph':
        return `${children}\n`;
      case 'hardBreak':
        return '\n';
      default:
        return children;
    }
  };

  if (title.trim()) {
    lines.push(title.trim());
    if (clubName) lines.push(t('c.note.clubLine', { name: clubName }));
    lines.push('');
  } else if (clubName) {
    lines.push(t('c.note.clubLine', { name: clubName }));
    lines.push('');
  }

  if (doc) {
    const body = walkBlock(doc).replace(/\n{3,}/g, '\n\n').trim();
    if (body) lines.push(body);
  } else if (typeof docOrJson === 'string' && docOrJson.trim()) {
    lines.push(docOrJson.trim());
  }

  if (stickies && stickies.length > 0) {
    lines.push('');
    lines.push(t('c.note.stickiesHeader'));
    stickies.forEach((s) => lines.push(`• ${s.text}`));
  }

  return lines.join('\n').trim();
}

export interface NoteTemplate {
  id: string;
  label: string;
  icon: 'book-outline' | 'checkbox-outline' | 'chatbox-ellipses-outline';
  defaultTitle: string;
  content: Record<string, unknown>;
}

/** Modelos estruturados para iniciar anotações de clube rapidamente (no idioma atual). */
export function getNoteTemplates(): NoteTemplate[] {
  const h2 = (text: string) => ({ type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text }] });
  const para = (text: string) => ({ type: 'paragraph', content: [{ type: 'text', text }] });
  const li = (text: string) => ({ type: 'listItem', content: [para(text)] });
  const task = (text: string) => ({ type: 'taskItem', attrs: { checked: false }, content: [para(text)] });
  return [
    {
      id: 'review',
      label: t('c.note.tpl.review'),
      icon: 'book-outline',
      defaultTitle: t('c.note.tpl.review.title'),
      content: {
        type: 'doc',
        content: [
          h2(t('c.note.tpl.review.h1')),
          para(''),
          h2(t('c.note.tpl.review.h2')),
          { type: 'blockquote', content: [para(t('c.note.tpl.review.quote'))] },
          h2(t('c.note.tpl.review.h3')),
          { type: 'bulletList', content: [li(t('c.note.tpl.review.q1')), li(t('c.note.tpl.review.q2'))] },
        ],
      },
    },
    {
      id: 'agenda',
      label: t('c.note.tpl.agenda'),
      icon: 'checkbox-outline',
      defaultTitle: t('c.note.tpl.agenda.title'),
      content: {
        type: 'doc',
        content: [
          h2(t('c.note.tpl.agenda.h1')),
          {
            type: 'taskList',
            content: [
              task(t('c.note.tpl.agenda.t1')),
              task(t('c.note.tpl.agenda.t2')),
              task(t('c.note.tpl.agenda.t3')),
            ],
          },
          h2(t('c.note.tpl.agenda.h2')),
          para(''),
        ],
      },
    },
    {
      id: 'quotes',
      label: t('c.note.tpl.quotes'),
      icon: 'chatbox-ellipses-outline',
      defaultTitle: t('c.note.tpl.quotes.title'),
      content: {
        type: 'doc',
        content: [
          h2(t('c.note.tpl.quotes.h1')),
          { type: 'blockquote', content: [para(t('c.note.tpl.quotes.quote'))] },
          para(t('c.note.tpl.quotes.comment')),
        ],
      },
    },
  ];
}
