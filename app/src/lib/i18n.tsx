import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

// Spanish first, with an English switch, like the website. The choice is kept
// under the same key the website uses in localStorage.
export type Lang = 'es' | 'en';
export type Translate = (es: string, en: string) => string;

const KEY = 'revive-lang';

type LangValue = { lang: Lang; L: Translate; setLang: (l: Lang) => void };

const LangContext = createContext<LangValue>({ lang: 'es', L: (es) => es, setLang: () => {} });

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>('es');

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((s) => {
        if (s === 'es' || s === 'en') setLangState(s);
      })
      .catch(() => {});
  }, []);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    AsyncStorage.setItem(KEY, l).catch(() => {});
  }, []);

  const value = useMemo<LangValue>(
    () => ({ lang, setLang, L: (es, en) => (lang === 'es' ? es : en) }),
    [lang, setLang],
  );
  return <LangContext.Provider value={value}>{children}</LangContext.Provider>;
}

export const useLang = () => useContext(LangContext);
