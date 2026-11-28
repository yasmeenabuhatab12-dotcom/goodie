import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { FAQ, HOW, PARTNERS, PRIVACY, TERMS, type InfoPage, type Lang } from '../../content/pages';
import { CATEGORIES } from '../../api/types';
import { CategoryIcon, CATEGORY_STYLE } from '../../components/CategoryIcon';
import { useAuth } from '../../auth/AuthContext';

const useLang = () => (useTranslation().i18n.language === 'en' ? 'en' : 'ar') as Lang;

function Hero({ title, intro }: { title: string; intro: string }) {
  return (
    <div className="bg-brand-700 px-4 pb-8 pt-6 text-white">
      <img src="/icon.svg" alt="" className="h-14 w-14 rounded-2xl ring-2 ring-white/30" />
      <h1 className="mt-3 text-2xl font-bold leading-snug">{title}</h1>
      <p className="mt-2 text-brand-100">{intro}</p>
    </div>
  );
}

export function HowItWorks() {
  const c = HOW[useLang()];
  const { t } = useTranslation();
  return (
    <div className="pb-6">
      <Hero title={c.title} intro={c.intro} />
      <div className="-mt-4 space-y-3 px-4">
        <ol className="space-y-3">
          {c.steps.map((s, i) => (
            <li key={s.t} className="flex items-start gap-3 rounded-card bg-white p-4 shadow-card">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-accent-500 font-en text-lg font-black text-white">{i + 1}</span>
              <div><h2 className="font-bold">{s.t}</h2><p className="text-ink-soft">{s.d}</p></div>
            </li>
          ))}
        </ol>
        <div className="grid grid-cols-3 gap-2 rounded-card bg-white p-4 shadow-card">
          {CATEGORIES.map((cat) => (
            <div key={cat} className="flex flex-col items-center gap-1 text-center text-xs font-semibold">
              <span className="grid h-11 w-11 place-items-center rounded-xl" style={{ background: CATEGORY_STYLE[cat].bg, color: CATEGORY_STYLE[cat].fg }}><CategoryIcon category={cat} size={24} /></span>
              {t(`category.${cat}`)}
            </div>
          ))}
        </div>
        {c.why.map((w) => (
          <section key={w.t} className="rounded-card bg-white p-4 shadow-card"><h2 className="font-bold text-brand-700">{w.t}</h2><p className="text-ink-soft">{w.d}</p></section>
        ))}
        <Link to="/explore" className="flex min-h-[52px] items-center justify-center rounded-2xl bg-accent-500 text-lg font-bold text-white" data-testid="how-cta">{t('info.browseNow')}</Link>
      </div>
    </div>
  );
}

export function Partners() {
  const c = PARTNERS[useLang()];
  const { user } = useAuth();
  return (
    <div className="pb-6">
      <Hero title={c.title} intro={c.intro} />
      <div className="-mt-4 space-y-3 px-4">
        <div className="grid grid-cols-2 gap-3">
          {c.benefits.map((b) => (
            <section key={b.t} className="rounded-card bg-white p-4 shadow-card"><h2 className="font-bold text-brand-700">{b.t}</h2><p className="mt-1 text-sm text-ink-soft">{b.d}</p></section>
          ))}
        </div>
        <ol className="space-y-2 rounded-card bg-white p-4 shadow-card">
          {c.steps.map((s, i) => (
            <li key={s} className="flex items-center gap-3"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand-100 font-en font-black text-brand-800">{i + 1}</span>{s}</li>
          ))}
        </ol>
        <Link to={user?.role === 'VENDOR' ? '/vendor' : '/signup?role=VENDOR'} className="flex min-h-[52px] items-center justify-center rounded-2xl bg-accent-500 text-lg font-bold text-white" data-testid="partner-cta">{c.cta}</Link>
        <p className="text-center text-sm text-ink-soft">{c.note}</p>
      </div>
    </div>
  );
}

export function Faq() {
  const c = FAQ[useLang()];
  const [open, setOpen] = useState<number | null>(0);
  return (
    <div className="px-4 pb-6 pt-5">
      <h1 className="text-2xl font-bold">{c.title}</h1>
      <ul className="mt-4 space-y-2">
        {c.items.map((it, i) => (
          <li key={it.q} className="overflow-hidden rounded-card bg-white shadow-card">
            <button type="button" onClick={() => setOpen(open === i ? null : i)} aria-expanded={open === i}
              className="flex min-h-[56px] w-full items-center justify-between gap-3 px-4 text-start font-bold">
              {it.q}<span className={`shrink-0 text-xl text-brand-700 transition ${open === i ? 'rotate-45' : ''}`} aria-hidden>+</span>
            </button>
            {open === i && <p className="px-4 pb-4 text-ink-soft">{it.a}</p>}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Legal({ page }: { page: InfoPage }) {
  return (
    <article className="px-4 pb-6 pt-5">
      <h1 className="text-2xl font-bold">{page.title}</h1>
      {page.updated && <p className="mt-1 text-sm text-ink-soft">{page.updated}</p>}
      {page.intro && <p className="mt-3">{page.intro}</p>}
      <div className="mt-4 space-y-4 rounded-card bg-white p-4 shadow-card">
        {page.sections.map((s) => (
          <section key={s.h}>
            <h2 className="font-bold">{s.h}</h2>
            {s.p && <p className="mt-1 text-ink-soft">{s.p}</p>}
            {s.list && <ul className="mt-1 list-disc space-y-1 ps-5 text-ink-soft">{s.list.map((l) => <li key={l}>{l}</li>)}</ul>}
          </section>
        ))}
      </div>
    </article>
  );
}
export const Terms = () => <Legal page={TERMS[useLang()]} />;
export const Privacy = () => <Legal page={PRIVACY[useLang()]} />;
