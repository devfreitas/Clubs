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
      if (['paragraph', 'heading', 'listItem'].includes(node.type)) parts.push('\n');
    }
  };
  walk(doc);
  return parts.join('').replace(/\n{2,}/g, '\n').trim().slice(0, max);
}
