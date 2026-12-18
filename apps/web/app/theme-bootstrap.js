'use client';

import { useEffect } from 'react';
import {
  THEME_CHANGE_EVENT,
  THEME_STORAGE_KEY,
  applyThemeToDocument,
  loadSavedTheme,
} from './theme-config';

export default function ThemeBootstrap() {
  useEffect(() => {
    applyThemeToDocument(loadSavedTheme());

    const onThemeChange = (event) => {
      if (event?.detail) {
        applyThemeToDocument(event.detail);
      } else {
        applyThemeToDocument(loadSavedTheme());
      }
    };

    const onStorage = (event) => {
      if (event.key === THEME_STORAGE_KEY) {
        applyThemeToDocument(loadSavedTheme());
      }
    };

    window.addEventListener(THEME_CHANGE_EVENT, onThemeChange);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(THEME_CHANGE_EVENT, onThemeChange);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  return null;
}
