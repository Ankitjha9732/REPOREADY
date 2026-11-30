import { useCallback, useSyncExternalStore } from 'react';

export const THEMES = ['dark', 'light'];

const THEME_KEY = 'repoready-theme';
const DEFAULT_THEME = 'dark';

const listeners = new Set();

const readStoredTheme = () => {
  try {
    const value = localStorage.getItem(THEME_KEY);
    return THEMES.includes(value) ? value : DEFAULT_THEME;
  } catch (error) {
    void error;
    return DEFAULT_THEME;
  }
};

const readDomTheme = () => {
  if (typeof document === 'undefined') return DEFAULT_THEME;
  const root = document.documentElement;
  root.dataset.accent = 'violet';
  return THEMES.includes(root.dataset.theme) ? root.dataset.theme : readStoredTheme();
};

let theme = readDomTheme();

if (typeof document !== 'undefined') {
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.dataset.accent = 'violet';
  root.style.colorScheme = theme;
}

const apply = (next) => {
  theme = next;
  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    root.dataset.theme = next;
    root.dataset.accent = 'violet';
    root.style.colorScheme = next;
  }
  try {
    localStorage.setItem(THEME_KEY, next);
  } catch (error) {
    void error;
  }
  listeners.forEach((listener) => listener());
};

const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

const getSnapshot = () => theme;
const getServerSnapshot = () => DEFAULT_THEME;

export function useTheme() {
  const value = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const setTheme = useCallback((next) => {
    if (!THEMES.includes(next) || next === theme) return;
    apply(next);
  }, []);

  const toggleTheme = useCallback(() => {
    apply(theme === DEFAULT_THEME ? 'light' : DEFAULT_THEME);
  }, []);

  return { theme: value, setTheme, toggleTheme };
}
