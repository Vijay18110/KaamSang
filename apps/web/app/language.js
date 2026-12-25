'use client';

import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { Languages } from 'lucide-react';
import hindi from './hi.json';

const LanguageContext = createContext(null);
const key = 'ks-ui-language';

export function LanguageProvider({ children }) {
  const [language, setLanguage] = useState('en');
  useEffect(() => {
    function sync() {
      try { setLanguage(localStorage.getItem(key) === 'hi' ? 'hi' : 'en'); }
      catch { /* Session state still works without storage. */ }
    }
    sync();
    const onStorage = event => { if (!event.key || event.key === key) sync(); };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);
  useEffect(() => { document.documentElement.lang = language; }, [language]);
  const value = useMemo(() => ({
    language,
    tr: text => language === 'hi' && Object.hasOwn(hindi, text) ? hindi[text] : text,
    toggle() {
      const next = language === 'hi' ? 'en' : 'hi';
      setLanguage(next);
      try { localStorage.setItem(key, next); } catch { /* Storage is optional. */ }
    },
  }), [language]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  return useContext(LanguageContext);
}

export function LanguageSwitch() {
  const { language, toggle } = useLanguage();
  const hindiActive = language === 'hi';
  const label = hindiActive ? 'Switch to English' : 'हिन्दी में देखें';
  return (
    <button type="button" className="ks-language-switch" lang={hindiActive ? 'en' : 'hi'}
      onClick={toggle} aria-label={label} title={label}>
      <Languages size={16} aria-hidden="true" />
      {hindiActive ? 'English' : 'हिन्दी'}
    </button>
  );
}
