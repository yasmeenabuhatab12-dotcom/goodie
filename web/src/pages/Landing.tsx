import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { LANDING } from '../content/landing';
import type { Lang } from '../content/pages';
import { CATEGORIES, NEIGHBOURHOODS, type Category } from '../api/types';
import { CategoryArt, CategoryIcon, CATEGORY_STYLE } from '../components/CategoryIcon';
import { LangToggle } from '../components/Layout';
import { api } from '../api/client';
import { useAsync } from '../lib/useAsync';
import { useAuth } from '../auth/AuthContext';
import { homeFor } from '../lib/home';

const n = (x: number) => new Intl.NumberFormat('en').format(x);

function Wordmark({ light }: { light?: boolean }) {
  return (
    <Link to="/" className="flex items-center gap-2" aria-label="Goodie">
      <img src="/icon.svg" alt="" className="h-10 w-10" />
      <span className="flex flex-col leading-none" dir="ltr">
        <span className={`font-['Nunito'] text-[22px] font-black tracking-tight ${light ? 'text-white' : 'text-brand-700'}`}>goodie</span>
        <span className="text-[13px] font-bold text-accent-500" lang="ar">قوتي</span>
      </span>
    </Link>
  );
}

/** Phone mockup showing a mini version of the app. */
function PhoneMock({ c }: { c: (typeof LANDING)['en'] }) {
  const cards: { cat: Category; price: string; was: string }[] = [
    { cat: 'BAKERY', price: '2.000', was: '5.000' },
    { cat: 'SWEETS', price: '3.500', was: '8.000' },
    { cat: 'CAFE', price: '2.500', was: '6.500' },
  ];
  return (
    <div className="relative mx-auto w-[260px] sm:w-[290px]" aria-hidden>
      <div className="absolute -inset-10 -z-10 rounded-full bg-gradient-to-br from-brand-200 via-brand-100 to-accent-100 blur-2xl" />
      <div className="rounded-[44px] border-[10px] border-[#1d1230] bg-cream p-3 shadow-2xl">
        <div className="mx-auto mb-3 h-5 w-24 rounded-full bg-[#1d1230]" />
        <div className="mb-3 flex items-center gap-2 px-1">
          <img src="/icon.svg" alt="" className="h-7 w-7" />
          <span className="font-['Nunito'] text-base font-black text-brand-700" dir="ltr">goodie</span>
        </div>
        <div className="space-y-2.5">
          {cards.map((x, i) => (
            <div key={x.cat} className="overflow-hidden rounded-2xl bg-white shadow-card">
              <div className="relative">
                <CategoryArt category={x.cat} className="h-14 w-full" />
                {i === 0 && <span className="absolute start-2 top-2 rounded-full bg-accent-500 px-2 py-0.5 text-[10px] font-bold text-white">{c.mock.left}</span>}
                <span className="absolute end-2 top-2 rounded-full bg-brand-700 px-2 py-0.5 text-[10px] font-bold text-white">{c.mock.save}</span>
              </div>
              <div className="flex items-center justify-between px-3 py-2">
                <span className="text-[11px] text-ink-soft">{c.mock.today}</span>
                <span className="text-sm font-bold text-brand-700" dir="ltr">{x.price} <s className="text-[10px] font-normal text-ink-soft">{x.was}</s></span>
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="absolute -start-8 top-24 rotate-[-6deg] rounded-2xl bg-white px-3 py-2 shadow-xl">
        <span className="text-2xl">🥐</span>
      </div>
      <div className="absolute -end-6 bottom-20 rotate-[8deg] rounded-2xl bg-white px-3 py-2 shadow-xl">
        <span className="text-2xl">🍰</span>
      </div>
    </div>
  );
}

export default function Landing() {
  const { t, i18n } = useTranslation();
  const lang = (i18n.language === 'en' ? 'en' : 'ar') as Lang;
  const c = LANDING[lang];
  const impact = useAsync(() => api<{ bagsRescued: number; moneySaved: number; co2eKg: number; partnerShops: number }>('/stats/impact'), []);
  const container = 'mx-auto w-full max-w-6xl px-4 sm:px-6';
  const { user } = useAuth();

  return (
    <div className="min-h-[100dvh] bg-white text-ink">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-cream-200/70 bg-white/90 backdrop-blur">
        <div className={`${container} flex h-16 items-center justify-between gap-3`}>
          <Wordmark />
          <nav className="hidden items-center gap-6 font-semibold text-ink md:flex">
            <Link to="/explore" className="hover:text-brand-700">{c.nav.explore}</Link>
            <Link to="/partners" className="hover:text-brand-700">{c.nav.shops}</Link>
            <Link to="/how-it-works" className="hover:text-brand-700">{c.nav.how}</Link>
            <Link to="/faq" className="hover:text-brand-700">{c.nav.faq}</Link>
          </nav>
          <div className="flex items-center gap-2">
            <LangToggle />
            {user ? (
              <Link to={homeFor(user.role)} className="flex min-h-[40px] items-center rounded-full bg-brand-700 px-4 text-sm font-semibold text-white hover:bg-brand-800" data-testid="landing-open">{c.app.cta}</Link>
            ) : (<>
              <Link to="/login" className="hidden min-h-[40px] items-center rounded-full px-4 font-semibold text-brand-700 hover:bg-brand-50 sm:flex">{c.nav.login}</Link>
              <Link to="/signup" className="flex min-h-[40px] items-center rounded-full bg-brand-700 px-4 text-sm font-semibold text-white hover:bg-brand-800" data-testid="landing-start">{c.nav.start}</Link>
            </>)}
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="overflow-hidden">
        <div className={`${container} grid items-center gap-12 py-12 md:grid-cols-2 md:py-20`}>
          <div>
            <span className="inline-flex items-center gap-2 rounded-full bg-brand-50 px-3 py-1.5 text-sm font-semibold text-brand-700">
              <span className="h-2 w-2 animate-pulse rounded-full bg-accent-500" />{c.hero.eyebrow}
            </span>
            <h1 className="mt-5 text-[40px] font-extrabold leading-[1.1] tracking-tight sm:text-6xl">
              {c.hero.title}<br /><span className="text-brand-700">{c.hero.titleAccent}</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-ink-soft">{c.hero.sub}</p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link to="/explore" className="flex min-h-[56px] items-center justify-center rounded-2xl bg-accent-500 px-7 text-lg font-bold text-white shadow-lg shadow-accent-500/25 hover:bg-accent-600" data-testid="landing-explore">{c.hero.cta}</Link>
              <Link to="/partners" className="flex min-h-[56px] items-center justify-center rounded-2xl border-2 border-brand-700 px-7 text-lg font-bold text-brand-700 hover:bg-brand-50">{c.hero.cta2}</Link>
            </div>
            <dl className="mt-10 grid max-w-lg grid-cols-3 gap-4 border-t border-cream-200 pt-6">
              {c.hero.facts.map(([v, l]) => (
                <div key={l}><dt className="text-xl font-extrabold text-brand-700">{v}</dt><dd className="text-sm text-ink-soft">{l}</dd></div>
              ))}
            </dl>
          </div>
          <PhoneMock c={c} />
        </div>
      </section>

      {/* Categories */}
      <section className="bg-cream py-16">
        <div className={container}>
          <h2 className="text-3xl font-extrabold sm:text-4xl">{c.cats.title}</h2>
          <p className="mt-2 text-lg text-ink-soft">{c.cats.sub}</p>
          <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3">
            {CATEGORIES.map((cat) => {
              const st = CATEGORY_STYLE[cat];
              return (
                <Link key={cat} to={`/explore?cat=${cat}`} className="group flex flex-col justify-between rounded-3xl p-5 transition hover:-translate-y-1 hover:shadow-lg sm:min-h-[170px] sm:p-6" style={{ background: st.bg }} data-testid={`landing-cat-${cat}`}>
                  <span className="grid h-14 w-14 place-items-center rounded-2xl bg-white shadow-sm" style={{ color: st.fg }}><CategoryIcon category={cat} size={30} /></span>
                  <span className="mt-6">
                    <span className="block text-lg font-extrabold" style={{ color: st.fg }}>{t(`category.${cat}`)}</span>
                    <span className="block text-sm text-ink-soft">{c.cats.items[cat]}</span>
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="py-16">
        <div className={container}>
          <h2 className="text-center text-3xl font-extrabold sm:text-4xl">{c.how.title}</h2>
          <ol className="mt-10 grid gap-4 md:grid-cols-3">
            {c.how.steps.map((s, i) => (
              <li key={s.t} className="rounded-3xl border border-cream-200 bg-white p-6 text-center shadow-card">
                <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-brand-700 font-en text-2xl font-black text-white">{i + 1}</span>
                <h3 className="mt-4 text-xl font-extrabold">{s.t}</h3>
                <p className="mt-1 text-ink-soft">{s.d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* For shops */}
      <section className="bg-brand-700 py-16 text-white">
        <div className={`${container} grid items-center gap-10 md:grid-cols-2`}>
          <div>
            <span className="text-sm font-bold uppercase tracking-wide text-accent-400">{c.shops.eyebrow}</span>
            <h2 className="mt-2 text-3xl font-extrabold leading-tight sm:text-4xl">{c.shops.title}</h2>
            <ul className="mt-6 space-y-3">
              {c.shops.points.map((p) => (
                <li key={p} className="flex items-center gap-3 text-lg"><span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-accent-500 text-sm">✓</span>{p}</li>
              ))}
            </ul>
            <Link to="/signup?role=VENDOR" className="mt-8 inline-flex min-h-[56px] items-center rounded-2xl bg-white px-7 text-lg font-bold text-brand-700 hover:bg-brand-50">{c.shops.cta}</Link>
          </div>
          <div className="mx-auto w-full max-w-sm rounded-[32px] bg-white/10 p-5 ring-1 ring-white/20" aria-hidden>
            <div className="flex items-center gap-4 rounded-3xl bg-accent-500 p-5">
              <span className="grid h-14 w-14 place-items-center rounded-full bg-white/20 text-3xl">⚡</span>
              <span><span className="block text-xl font-bold">{c.shops.mockTitle}</span><span className="block text-accent-50">{c.shops.mockSub}</span></span>
            </div>
            <div className="mt-4 rounded-3xl bg-white p-5 text-center text-ink">
              <div className="flex items-center justify-center gap-6">
                <span className="grid h-12 w-12 place-items-center rounded-full border-2 border-cream-200 text-xl">−</span>
                <span className="font-en text-4xl font-black">3</span>
                <span className="grid h-12 w-12 place-items-center rounded-full border-2 border-cream-200 text-xl">+</span>
              </div>
              <div className="mt-4 rounded-2xl bg-accent-500 py-3 font-bold text-white">{c.shops.mockBtn}</div>
            </div>
          </div>
        </div>
      </section>

      {/* Impact */}
      <section className="py-16">
        <div className={`${container} text-center`}>
          <h2 className="text-3xl font-extrabold sm:text-4xl">{c.impact.title}</h2>
          <p className="mt-2 text-lg text-ink-soft">{c.impact.sub}</p>
          <div className="mt-10 grid grid-cols-2 gap-4 md:grid-cols-4" data-testid="landing-impact">
            {[
              [impact.data ? n(impact.data.partnerShops) : '—', t('impact.shopsShort')],
              [impact.data ? n(impact.data.bagsRescued) : '—', t('impact.bags')],
              [impact.data ? n(Math.round(impact.data.moneySaved / 1000)) : '—', t('impact.saved')],
              [impact.data ? n(impact.data.co2eKg) : '—', t('impact.co2')],
            ].map(([v, l]) => (
              <div key={l} className="rounded-3xl bg-cream p-6">
                <p className="font-en text-4xl font-black text-brand-700" dir="ltr">{v}</p>
                <p className="mt-1 text-sm text-ink-soft">{l}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Areas */}
      <section className="bg-cream py-16">
        <div className={container}>
          <h2 className="text-3xl font-extrabold sm:text-4xl">{c.areas.title}</h2>
          <p className="mt-2 text-lg text-ink-soft">{c.areas.sub}</p>
          <div className="mt-6 flex flex-wrap gap-2">
            {NEIGHBOURHOODS.map((h) => (
              <Link key={h} to={`/explore?hood=${h}`} className="flex min-h-[44px] items-center rounded-full border-2 border-cream-200 bg-white px-5 font-semibold hover:border-brand-500 hover:text-brand-700">{t(`hood.${h}`)}</Link>
            ))}
          </div>
        </div>
      </section>

      {/* Get the app */}
      <section className="py-16">
        <div className={container}>
          <div className="grid items-center gap-8 rounded-[36px] bg-gradient-to-br from-brand-700 to-brand-900 p-8 text-white sm:p-12 md:grid-cols-[1fr_auto]">
            <div>
              <h2 className="text-3xl font-extrabold sm:text-4xl">{c.app.title}</h2>
              <p className="mt-2 text-lg text-brand-100">{c.app.sub}</p>
              <ul className="mt-5 space-y-2 text-brand-100">
                <li>📱 {c.app.ios}</li>
                <li>🤖 {c.app.android}</li>
              </ul>
            </div>
            <Link to="/explore" className="flex min-h-[56px] items-center justify-center rounded-2xl bg-accent-500 px-8 text-lg font-bold text-white hover:bg-accent-600">{c.app.cta}</Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-[#2E1550] py-12 text-brand-100">
        <div className={`${container} grid gap-8 sm:grid-cols-2 md:grid-cols-4`}>
          <div>
            <Wordmark light />
            <p className="mt-3">{c.footer.tagline}</p>
          </div>
          {[
            [c.footer.customers, [['/explore', c.footer.explore], ['/how-it-works', c.footer.how], ['/faq', c.footer.faq]]],
            [c.footer.shops, [['/partners', c.footer.partner], ['/signup?role=VENDOR', c.nav.start], ['/login', c.footer.shopLogin]]],
            [c.footer.company, [['/terms', c.footer.terms], ['/privacy', c.footer.privacy]]],
          ].map(([title, links]) => (
            <div key={title as string}>
              <h3 className="font-bold text-white">{title as string}</h3>
              <ul className="mt-3 space-y-2">
                {(links as string[][]).map(([to, label]) => <li key={to}><Link to={to} className="hover:text-white">{label}</Link></li>)}
              </ul>
            </div>
          ))}
        </div>
        <div className={`${container} mt-10 border-t border-white/10 pt-6 text-sm`}>© {new Date().getFullYear()} Goodie · {c.footer.rights}</div>
      </footer>
    </div>
  );
}
