import { useTranslation } from 'react-i18next';
import { api } from '../api/client';
import { useAsync } from '../lib/useAsync';

interface Impact { bagsRescued: number; moneySaved: number; co2eKg: number; partnerShops: number }

const n = (x: number) => new Intl.NumberFormat('en').format(x);

/** "Together we've rescued…" banner. Numbers come from real collected orders. */
export function ImpactBanner() {
  const { t } = useTranslation();
  const { data } = useAsync(() => api<Impact>('/stats/impact'), []);
  if (!data) return <div className="h-[92px] animate-pulse rounded-card bg-brand-100" aria-hidden />;
  const items = data.bagsRescued > 0
    ? [
        { v: n(data.bagsRescued), l: t('impact.bags') },
        { v: n(Math.round(data.moneySaved / 1000)), l: t('impact.saved') },
        { v: n(data.co2eKg), l: t('impact.co2') },
      ]
    : [{ v: n(data.partnerShops), l: t('impact.shops') }];
  return (
    <section className="relative overflow-hidden rounded-card bg-brand-700 p-4 text-white" aria-label={t('impact.title')} data-testid="impact">
      <svg className="pointer-events-none absolute -end-10 -top-12 opacity-10" width="110" height="110" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden>
        <circle cx="12" cy="12" r="10" /><path d="M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20" />
      </svg>
      <p className="text-sm font-semibold text-brand-100">{data.bagsRescued > 0 ? t('impact.title') : t('impact.titleNew')}</p>
      <div className="mt-2 flex justify-between gap-2">
        {items.map((i) => (
          <div key={i.l} className="min-w-0 flex-1">
            <p className="font-en text-2xl font-black leading-none" dir="ltr">{i.v}</p>
            <p className="mt-1 text-xs text-brand-100">{i.l}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
