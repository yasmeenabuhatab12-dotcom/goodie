import { lazy, Suspense, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api } from '../../api/client';
import { CATEGORIES, NEIGHBOURHOODS, type Bag } from '../../api/types';
import { useAsync } from '../../lib/useAsync';
import { BagCard } from '../../components/BagCard';
import { Button, Chip, EmptyState, ErrorState, ListSkeleton, Spinner, inputCls } from '../../components/ui';
import { IconBag, IconList, IconLocate, IconMap } from '../../components/Icons';
import { CategoryIcon } from '../../components/CategoryIcon';
import { ImpactBanner } from '../../components/ImpactBanner';
import { WelcomeCard } from '../../components/WelcomeCard';
import { useAuth } from '../../auth/AuthContext';

const BagMap = lazy(() => import('../../components/BagMap').then((m) => ({ default: m.BagMap })));

function useMyLocation() {
  const [me, setMe] = useState<{ lat: number; lng: number } | null>(() => {
    try { const s = sessionStorage.getItem('goodie.loc'); return s ? JSON.parse(s) : null; } catch { return null; }
  });
  const [asking, setAsking] = useState(false);
  const ask = () => {
    if (!navigator.geolocation) return;
    setAsking(true);
    navigator.geolocation.getCurrentPosition(
      (p) => { const v = { lat: p.coords.latitude, lng: p.coords.longitude }; setMe(v); try { sessionStorage.setItem('goodie.loc', JSON.stringify(v)); } catch { /* */ } setAsking(false); },
      () => setAsking(false), { timeout: 8000, maximumAge: 300_000 },
    );
  };
  return { me, ask, asking };
}

export default function Browse() {
  const { t } = useTranslation();
  const [sp, setSp] = useSearchParams();
  const view = sp.get('view') === 'map' ? 'map' : 'list';
  const hood = sp.get('hood') ?? '';
  const cat = sp.get('cat') ?? '';
  const now = sp.get('now') === '1';
  const { me, ask, asking } = useMyLocation();
  const { user } = useAuth();

  const update = (k: string, v: string | null) => { const n = new URLSearchParams(sp); v ? n.set(k, v) : n.delete(k); setSp(n, { replace: true }); };

  const qs = new URLSearchParams({ ...(hood && { neighbourhood: hood }), ...(cat && { category: cat }), ...(now && { availableNow: 'true' }), ...(me && { lat: String(me.lat), lng: String(me.lng) }) });
  const { data, error, loading, reload } = useAsync(() => api<{ bags: Bag[] }>(`/bags?${qs}`), [qs.toString()]);
  const bags = data?.bags ?? [];
  const hasFilters = !!(hood || cat || now);

  return (
    <div className="px-4 pt-4">
      {!user && view === 'list' && <WelcomeCard />}
      {view === 'list' && !hasFilters && <div className="mb-4"><ImpactBanner /></div>}
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-xl font-bold">{t('browse.title')}</h1>
        <div className="flex rounded-full border-2 border-cream-200 bg-white p-1" role="tablist">
          {(['list', 'map'] as const).map((v) => (
            <button key={v} role="tab" aria-selected={view === v} onClick={() => update('view', v === 'map' ? 'map' : null)} data-testid={`view-${v}`}
              className={`flex min-h-[36px] items-center gap-1 rounded-full px-3 text-sm font-semibold ${view === v ? 'bg-brand-700 text-white' : 'text-ink-soft'}`}>
              {v === 'list' ? <IconList width={16} height={16} /> : <IconMap width={16} height={16} />}{t(`browse.${v}`)}
            </button>
          ))}
        </div>
      </div>

      {/* Filters */}
      <div className="mt-3 flex gap-2">
        <select aria-label={t('onboarding.neighbourhood')} value={hood} onChange={(e) => update('hood', e.target.value || null)} data-testid="filter-hood"
          className={`${inputCls} !min-h-[44px] flex-1 !px-3 text-[15px]`}>
          <option value="">{t('browse.allAreas')}</option>
          {NEIGHBOURHOODS.map((n) => <option key={n} value={n}>{t(`hood.${n}`)}</option>)}
        </select>
        <button onClick={() => update('now', now ? null : '1')} aria-pressed={now} data-testid="filter-now"
          className={`flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border-2 px-3 text-sm font-semibold ${now ? 'border-accent-500 bg-accent-500 text-white' : 'border-cream-200 bg-white'}`}>
          <span className={`h-2.5 w-2.5 rounded-full ${now ? 'bg-white' : 'bg-accent-500'}`} />{t('browse.availableNow')}
        </button>
      </div>
      <div className="-mx-4 mt-2 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
        <Chip active={!cat} onClick={() => update('cat', null)}>{t('browse.all')}</Chip>
        {CATEGORIES.map((c) => <Chip key={c} active={cat === c} onClick={() => update('cat', cat === c ? null : c)}><span className="flex items-center gap-1.5"><CategoryIcon category={c} size={18} />{t(`category.${c}`)}</span></Chip>)}
      </div>

      <div className="mt-2 flex items-center justify-between text-sm text-ink-soft">
        <span>{loading ? t('app.loading') : t('browse.count', { count: bags.length })} · {me ? t('browse.nearYou') : t('browse.fromCentre')}</span>
        {!me && 'geolocation' in navigator && (
          <button onClick={ask} className="flex min-h-[36px] items-center gap-1 font-semibold text-brand-700" disabled={asking}>
            {asking ? <Spinner className="h-4 w-4" /> : <IconLocate width={16} height={16} />}{t('browse.useLocation')}
          </button>
        )}
      </div>

      <div className="mt-3">
        {error ? <ErrorState message={error} onRetry={reload} />
          : view === 'map' ? (
            <div className="-mx-4 h-[calc(100dvh-300px)] min-h-[360px]">
              <Suspense fallback={<div className="grid h-full place-items-center text-brand-700"><Spinner /></div>}>
                {loading && !data ? <div className="grid h-full place-items-center text-brand-700"><Spinner /></div> : <BagMap bags={bags} me={me} />}
              </Suspense>
            </div>
          )
          : loading && !data ? <ListSkeleton />
          : bags.length === 0 ? (
            <EmptyState icon={<IconBag width={36} height={36} />} title={t('browse.emptyTitle')} body={t('browse.emptyBody')}
              action={hasFilters && <Button variant="outline" size="md" onClick={() => setSp({}, { replace: true })}>{t('browse.clearFilters')}</Button>} />
          ) : (
            <ul className="space-y-3">{bags.map((b) => <li key={b.id}><BagCard bag={b} /></li>)}</ul>
          )}
      </div>
    </div>
  );
}
