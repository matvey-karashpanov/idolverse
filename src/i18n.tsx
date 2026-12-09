import { createContext, useContext, useState, type ReactNode } from 'react';

type Language = 'ru' | 'en';
const LanguageContext = createContext<{ language: Language; toggle: () => void }>({ language: 'ru', toggle: () => undefined });
export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>(() => (localStorage.getItem('idolverse-language') as Language) || 'ru');
  const toggle = () => setLanguage((current) => { const next = current === 'ru' ? 'en' : 'ru'; localStorage.setItem('idolverse-language', next); return next; });
  return <LanguageContext.Provider value={{ language, toggle }}>{children}</LanguageContext.Provider>;
}
export const useLanguage = () => useContext(LanguageContext);
