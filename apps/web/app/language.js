'use client';

import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Languages, ChevronDown, Check } from 'lucide-react';
import hindi from './hi.json';

import marathi from './mr.json';
import { localize } from './localize.mjs';

const options = { en: 'English', hi: 'हिन्दी', mr: 'मराठी' };
const labels = { en: {}, hi: hindi, mr: marathi };
const LanguageContext = createContext(null);
const key = 'ks-ui-language';

export function LanguageProvider({ children }) {
  const [language, setLanguage] = useState('en');
  useEffect(() => {
    function sync() {
      try { const saved = localStorage.getItem(key); setLanguage(Object.hasOwn(options, saved) ? saved : 'en'); }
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
    tr: text => Object.hasOwn(labels[language], text) ? labels[language][text] : text,
    localize: text => localize(text, language),
    choose(next) {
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
  const { language, choose, tr } = useLanguage();
  const [open, setOpen] = useState(false);
  const trigger = useRef(null);
  const panel = useRef(null);
  useEffect(() => {
    if (!open) return;
    panel.current.querySelector('[aria-checked=true]').focus();
    function outside(event) {
      if (!trigger.current.parentElement.contains(event.target)) setOpen(false);
    }
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);

  function close() {
    setOpen(false);
    trigger.current.focus();
  }

  function navigate(event) {
    if (event.key === 'Escape') return close();
    if (!['ArrowDown','ArrowUp','Home','End'].includes(event.key)) return;
    event.preventDefault();
    if (!open) return setOpen(true);
    const items = [...panel.current.querySelectorAll('button')];
    const next = items.indexOf(event.target) + (event.key === 'ArrowDown' ? 1 : -1);
    items[event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1 :
      (next + items.length) % items.length].focus();
  }

  return (
    <div className="ks-locale" onKeyDown={navigate}
      onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
      <button type="button" className="ks-language-switch" ref={trigger}
        aria-label={tr("Languages") + ' · ' + options[language]} aria-haspopup="menu"
        aria-expanded={open} onClick={() => setOpen(!open)}>
        <Languages size={16} />{options[language]}<ChevronDown size={14} />
      </button>
      {open && <div role="menu" ref={panel} aria-label={tr("Languages")} className="ks-locale-menu">
        <strong>{tr("Languages")}</strong>
        {Object.entries(options).map(([code, name]) => (
          <button key={code} type="button" role="menuitemradio" lang={code} tabIndex={-1}
            aria-checked={language === code} onClick={() => { choose(code); close(); }}>
            <span aria-hidden="true">{code.toUpperCase()}</span>{name}
            {language === code && <Check size={17} />}
          </button>
        ))}
      </div>}
    </div>
  );
}
