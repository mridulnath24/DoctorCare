import { create } from 'zustand';
import type { AppLanguage, AppTheme, BanglaFontFamily } from '@shared/types';
import { normalizeBanglaFont } from '@shared/fonts';
import i18n from '../i18n';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

interface AppState {
  language: AppLanguage;
  theme: AppTheme;
  banglaFont: BanglaFontFamily;
  sidebarCollapsed: boolean;
  globalSearch: string;
  toasts: ToastMessage[];
  setLanguage: (lang: AppLanguage) => void;
  setTheme: (theme: AppTheme) => void;
  setBanglaFont: (font: BanglaFontFamily) => void;
  toggleTheme: () => void;
  toggleSidebar: () => void;
  setGlobalSearch: (value: string) => void;
  addToast: (type: ToastMessage['type'], message: string) => void;
  dismissToast: (id: string) => void;
}

function getInitialTheme(): AppTheme {
  try {
    return localStorage.getItem('doctorcare:theme') === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

function getInitialBanglaFont(): BanglaFontFamily {
  try {
    return normalizeBanglaFont(localStorage.getItem('doctorcare:banglaFont'));
  } catch {
    return 'noto-sans';
  }
}

export const useAppStore = create<AppState>((set) => ({
  language: i18n.language === 'bn' ? 'bn' : 'en',
  theme: getInitialTheme(),
  banglaFont: getInitialBanglaFont(),
  sidebarCollapsed: false,
  globalSearch: '',
  toasts: [],
  setLanguage: (lang) => {
    void i18n.changeLanguage(lang);
    try {
      localStorage.setItem('doctorcare:lang', lang);
    } catch {
      // ignore storage errors
    }
    set({ language: lang });
  },
  setTheme: (theme) => {
    try {
      localStorage.setItem('doctorcare:theme', theme);
    } catch {
      // ignore storage errors
    }
    set({ theme });
  },
  setBanglaFont: (banglaFont) => {
    try {
      localStorage.setItem('doctorcare:banglaFont', banglaFont);
    } catch {
      // ignore storage errors
    }
    set({ banglaFont });
  },
  toggleTheme: () =>
    set((state) => {
      const next: AppTheme = state.theme === 'light' ? 'dark' : 'light';
      try {
        localStorage.setItem('doctorcare:theme', next);
      } catch {
        // ignore storage errors
      }
      return { theme: next };
    }),
  toggleSidebar: () => set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
  setGlobalSearch: (value) => set({ globalSearch: value }),
  addToast: (type, message) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    set((state) => ({ toasts: [...state.toasts, { id, type, message }] }));
    setTimeout(() => {
      set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) }));
    }, 4000);
  },
  dismissToast: (id) =>
    set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) })),
}));
