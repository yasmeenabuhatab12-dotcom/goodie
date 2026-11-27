import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import ar from './ar.json';
import en from './en.json';

export type Lang = 'ar' | 'en';
const KEY = 'goodie.lang';

function stored(): Lang {
  try { const v = localStorage.getItem(KEY); if (v === 'en' || v === 'ar') return v; } catch { /* private mode */ }
  return 'ar'; // Arabic is the default
}

export function applyDir(lang: Lang) {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
}

export function setLang(lang: Lang) {
  try { localStorage.setItem(KEY, lang); } catch { /* ignore */ }
  applyDir(lang);
  return i18n.changeLanguage(lang);
}

const initial = stored();
applyDir(initial);
i18n.use(initReactI18next).init({
  resources: { ar: { translation: ar }, en: { translation: en } },
  lng: initial, fallbackLng: 'en', interpolation: { escapeValue: false },
});
export default i18n;
