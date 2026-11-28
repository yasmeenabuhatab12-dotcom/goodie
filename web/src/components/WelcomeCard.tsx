import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { IconX } from './Icons';

const KEY = 'goodie.welcomeDismissed';

/** One-time "New here?" card for first visitors. */
export function WelcomeCard() {
  const { t } = useTranslation();
  const [hidden, setHidden] = useState(() => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } });
  if (hidden) return null;
  const dismiss = () => { setHidden(true); try { localStorage.setItem(KEY, '1'); } catch { /* ignore */ } };
  return (
    <div className="relative mb-4 flex items-center gap-3 rounded-card border-2 border-accent-100 bg-white p-4 shadow-card" data-testid="welcome">
      <img src="/icon.svg" alt="" className="h-12 w-12 shrink-0 rounded-2xl" />
      <div className="min-w-0 flex-1">
        <p className="font-bold">{t('info.welcomeTitle')}</p>
        <Link to="/how-it-works" onClick={dismiss} className="text-sm font-semibold text-brand-700 underline">{t('info.welcomeLink')}</Link>
      </div>
      <button type="button" onClick={dismiss} aria-label={t('app.close')} className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-ink-soft hover:bg-cream-100"><IconX width={18} height={18} /></button>
    </div>
  );
}
