import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  noteExcerpt,
  noteStats,
  noteToPlainText,
  noteQuotes,
  getNoteTemplates,
} from '../noteText.ts';
import { readableOn } from '../colorUtils.ts';

describe('noteExcerpt', () => {
  it('extrai texto de documento Tiptap JSON e respeita o limite', () => {
    const doc = JSON.stringify({
      type: 'doc',
      content: [
        { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Dom Casmurro' }] },
        { type: 'paragraph', content: [{ type: 'text', text: 'Capítulo inicial sobre Capitu.' }] },
      ],
    });
    const result = noteExcerpt(doc, 200);
    assert.equal(result, 'Dom Casmurro\nCapítulo inicial sobre Capitu.');
  });

  it('retorna string vazia para entrada nula ou vazia', () => {
    assert.equal(noteExcerpt(null), '');
    assert.equal(noteExcerpt(''), '');
  });
});

describe('noteStats', () => {
  it('conta palavras, caracteres e estima minutos de leitura', () => {
    const doc = {
      type: 'doc',
      content: [
        { type: 'paragraph', content: [{ type: 'text', text: 'Uma nota curta com seis palavras' }] },
      ],
    };
    const stats = noteStats(doc);
    assert.equal(stats.words, 6);
    assert.equal(stats.readingMinutes, 1);
  });

  it('retorna zeros para documento vazio', () => {
    const stats = noteStats('{"type":"doc","content":[]}');
    assert.deepEqual(stats, { words: 0, chars: 0, readingMinutes: 0 });
  });
});

describe('noteToPlainText', () => {
  it('formata título, clube, listas de tarefas e post-its', () => {
    const doc = {
      type: 'doc',
      content: [
        {
          type: 'taskList',
          content: [
            { type: 'taskItem', attrs: { checked: true }, content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Ler cap. 1' }] }] },
            { type: 'taskItem', attrs: { checked: false }, content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Anotar dúvidas' }] }] },
          ],
        },
      ],
    };
    const text = noteToPlainText({
      title: 'Pauta',
      docOrJson: doc,
      clubName: 'Clube do Livro',
      stickies: [{ id: '1', text: 'Trazer café', color: '#F6D85F' }],
    });
    assert.ok(text.includes('Pauta'));
    assert.ok(text.includes('Clube: Clube do Livro'));
    assert.ok(text.includes('[x] Ler cap. 1'));
    assert.ok(text.includes('[ ] Anotar dúvidas'));
    assert.ok(text.includes('• Trazer café'));
  });

  it('mantém todos os modelos válidos', () => {
    assert.equal(getNoteTemplates().length, 3);
  });
});

describe('noteQuotes', () => {
  it('extrai blocos de citação do JSON Tiptap', () => {
    const doc = {
      type: 'doc',
      content: [
        { type: 'paragraph', content: [{ type: 'text', text: 'Texto normal' }] },
        {
          type: 'blockquote',
          content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Capitu tinha olhos de ressaca.' }] }],
        },
      ],
    };
    assert.deepEqual(noteQuotes(doc), ['Capitu tinha olhos de ressaca.']);
  });
});

describe('readableOn', () => {
  it('retorna texto escuro sobre amarelo claro e branco sobre fundo escuro', () => {
    assert.equal(readableOn('#F6D85F', '#262D28', '#FFFFFF'), '#262D28');
    assert.equal(readableOn('#2F2C2A', '#262D28', '#FFFFFF'), '#FFFFFF');
  });
});
