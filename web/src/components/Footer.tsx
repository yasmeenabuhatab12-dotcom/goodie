import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CONTACT_EMAIL } from '../content/pages';

export function Footer() {
  const { t } = useTranslation();
  const links = [['/how-it-works', 'info.how'], ['/partners', 'info.partners'], ['/faq', 'info.faq'], ['/terms', 'info.terms'], ['/privacy', 'info.privacy']] as const;
  return (
    <footer className="mt-8 border-t border-cream-200 px-4 py-6 text-sm text-ink-soft">
      <div className="flex items-center gap-2">
        <img src="/icon.svg" alt="" className="h-7 w-7" />
        <span className="font-['Nunito'] text-lg font-black text-brand-700" dir="ltr">goodie</span>
        <span className="font-bold text-accent-500">قوتي</span>
      </div>
      <p className="mt-1">{t('app.tagline')}</p>
      <nav className="mt-3 flex flex-wrap gap-x-4 gap-y-1" aria-label={t('info.footerNav')}>
        {links.map(([to, k]) => <Link key={to} to={to} className="min-h-[32px] font-semibold text-brand-700">{t(k)}</Link>)}
      </nav>
      {CONTACT_EMAIL && <p className="mt-3"><a href={`mailto:${CONTACT_EMAIL}`} className="text-brand-700" dir="ltr">{CONTACT_EMAIL}</a></p>}
      <p className="mt-3 text-xs">© {new Date().getFullYear()} Goodie · {t('info.madeIn')}</p>
    </footer>
  );
}
