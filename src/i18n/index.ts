import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';

import common from './strings.common';
import base from './strings.base';
import chat from './strings.chat';
import club from './strings.club';
import sa from './strings.a';
import sb from './strings.b';
import sc from './strings.c';
import { ptBR, enUS } from 'date-fns/locale';

export type Lang = 'pt' | 'en';
export type LangPref = 'auto' | Lang;

type Dict = Record<string, string>;
export interface Strings { pt: Dict; en: Dict }

const ALL: Strings = {
  pt: { ...common.pt, ...base.pt, ...chat.pt, ...club.pt, ...sa.pt, ...sb.pt, ...sc.pt },
  en: { ...common.en, ...base.en, ...chat.en, ...club.en, ...sa.en, ...sb.en, ...sc.en },
};

const KEY = 'cenaculum.lang';

function deviceLang(): Lang {
  try {
    const code = getLocales()?.[0]?.languageCode;
    return code === 'en' ? 'en' : 'pt';
  } catch {
    return 'pt';
  }
}

interface LangState {
  pref: LangPref;
  lang: Lang;
  setPref: (p: LangPref) => void;
  hydrate: () => Promise<void>;
}

export const useLangStore = create<LangState>((set) => ({
  pref: 'auto',
  lang: deviceLang(),
  setPref: (pref) => {
    set({ pref, lang: pref === 'auto' ? deviceLang() : pref });
    AsyncStorage.setItem(KEY, pref).catch(() => {});
  },
  hydrate: async () => {
    try {
      const v = (await AsyncStorage.getItem(KEY)) as LangPref | null;
      if (v === 'pt' || v === 'en' || v === 'auto') {
        set({ pref: v, lang: v === 'auto' ? deviceLang() : v });
      }
    } catch {}
  },
}));

function format(str: string, vars?: Record<string, string | number>) {
  if (!vars) return str;
  return str.replace(/\{(\w+)\}/g, (_, k) => (vars[k] != null ? String(vars[k]) : `{${k}}`));
}

/** Tradução fora de componentes (usa o idioma atual). */
export function t(key: string, vars?: Record<string, string | number>): string {
  const lang = useLangStore.getState().lang;
  return format(ALL[lang][key] ?? ALL.pt[key] ?? key, vars);
}

/** Hook: re-renderiza quando o idioma muda. */
export function useT() {
  const lang = useLangStore((s) => s.lang);
  return React.useCallback(
    (key: string, vars?: Record<string, string | number>) =>
      format(ALL[lang][key] ?? ALL.pt[key] ?? key, vars),
    [lang]
  );
}

export function useLang(): Lang {
  return useLangStore((s) => s.lang);
}

import React from 'react';

/** Locale do date-fns conforme o idioma atual (use junto com useT/useLang para re-renderizar). */
export function dateLocale() {
  return useLangStore.getState().lang === 'en' ? enUS : ptBR;
}
