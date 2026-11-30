'use client';
// Light / Dark / System setting, saved in this browser.
import { useCallback, useEffect, useState } from 'react';

const KEY = 'skillswap_theme';
export const THEMES = ['light', 'dark', 'system'];

// Runs before the page paints so there is no flash of the wrong theme.
export const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem('${KEY}')||'system';var d=t==='dark'||(t==='system'&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',d);}catch(e){}})();`;

const read = () => { try { const t = localStorage.getItem(KEY); return THEMES.includes(t) ? t : 'system'; } catch { return 'system'; } };
const apply = t => {
  const dark = t === 'dark' || (t === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark', dark);
};

export function useTheme() {
  const [theme, setThemeState] = useState('system');
  useEffect(() => { setThemeState(read()); }, []);
  useEffect(() => {
    apply(theme);
    if (theme !== 'system') return undefined;
    const mq = matchMedia('(prefers-color-scheme: dark)');
    const on = () => apply('system');
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [theme]);
  // Keep several open tabs in step.
  useEffect(() => {
    const on = e => { if (e.key === KEY) setThemeState(read()); };
    window.addEventListener('storage', on);
    return () => window.removeEventListener('storage', on);
  }, []);
  const setTheme = useCallback(t => { try { localStorage.setItem(KEY, t); } catch { /* private mode */ } setThemeState(t); }, []);
  return [theme, setTheme];
}
