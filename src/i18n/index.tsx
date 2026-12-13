import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ru, type Dict } from './ru';
import { ky } from './ky';

export type Lang = 'ru' | 'ky';
const dictionaries: Record<Lang, Dict> = { ru, ky };
const STORAGE_KEY = 'kclinic-lang';
const cap = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

function initialLang(): Lang {
  try {
    const fromUrl = new URLSearchParams(window.location.search).get('lang');
    if (fromUrl === 'ru' || fromUrl === 'ky') return fromUrl;
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'ru' || saved === 'ky') return saved;
  } catch {
    /* localStorage может быть недоступен */
  }
  return 'ru';
}

interface I18nValue {
  lang: Lang;
  t: Dict;
  setLang: (l: Lang) => void;
  /** Выбрать текст на текущем языке из пары полей БД (с запасным вариантом). */
  pick: (ruText: string | null | undefined, kyText: string | null | undefined) => string;
  locale: string;
  formatPrice: (price: number | null | undefined) => string;
  formatDate: (isoDate: string, opts?: Intl.DateTimeFormatOptions) => string;
  /** Точная цена или диапазон: «3 000 сом», «3 000–5 000 сом». */
  formatAmount: (from: number | null | undefined, to?: number | null) => string;
}

const I18nContext = createContext<I18nValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initialLang);

  useEffect(() => {
    document.documentElement.lang = lang === 'ky' ? 'ky' : 'ru';
    try {
      window.localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      /* ignore */
    }
  }, [lang]);

  const setLang = useCallback((l: Lang) => setLangState(l), []);

  const value = useMemo<I18nValue>(() => {
    const t = dictionaries[lang];
    const locale = lang === 'ky' ? 'ky-KG' : 'ru-RU';
    const numberFmt = new Intl.NumberFormat('ru-RU');
    return {
      lang,
      t,
      setLang,
      locale,
      pick: (r, k) => (lang === 'ky' ? k || r || '' : r || k || ''),
      formatPrice: (price) => {
        if (price === null || price === undefined) return t.common.priceOnRequest;
        return [t.common.from, numberFmt.format(Number(price)), t.common.currency].filter(Boolean).join(' ');
      },
      formatAmount: (from, to) => {
        if (from === null || from === undefined) return t.common.priceOnRequest;
        const a = numberFmt.format(Number(from));
        return to !== null && to !== undefined && Number(to) > Number(from)
          ? `${a}–${numberFmt.format(Number(to))} ${t.common.som}`
          : `${a} ${t.common.som}`;
      },
      formatDate: (isoDate, opts = { day: 'numeric', month: 'long', weekday: 'long' }) => {
        const [y, m, d] = isoDate.split('-').map(Number);
        const date = new Date(y, m - 1, d);
        try {
          return cap(new Intl.DateTimeFormat(locale, opts).format(date));
        } catch {
          return cap(new Intl.DateTimeFormat('ru-RU', opts).format(date));
        }
      },
    };
  }, [lang, setLang]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider');
  return ctx;
}
