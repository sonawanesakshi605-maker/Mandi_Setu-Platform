import React, { createContext, useContext, useState } from 'react';
import { LangCode, TRANSLATIONS } from '../i18n/translations';

interface LanguageContextValue {
  lang: LangCode;
  setLang: (lang: LangCode) => void;
  t: (key: string) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<LangCode>(() => {
    const saved = localStorage.getItem('mandisetu_lang') as LangCode | null;
    return saved && ['en', 'hi', 'mr'].includes(saved) ? saved : 'en';
  });

  const setLang = (next: LangCode) => {
    localStorage.setItem('mandisetu_lang', next);
    setLangState(next);
  };

  const t = (key: string) => TRANSLATIONS[lang]?.[key] || TRANSLATIONS.en[key] || key;

  return (
    <LanguageContext.Provider value={{ lang, setLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used inside LanguageProvider');
  return ctx;
}
