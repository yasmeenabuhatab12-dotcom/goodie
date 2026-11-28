import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { Bag } from '../api/types';
import { bagTitle, pickupWindow, vendorName, savingPct } from '../lib/format';
import { Badge, Price, VendorAvatar } from './ui';
import { IconClock, IconPin } from './Icons';

export function stockLabel(b: Bag, t: (k: string, o?: any) => string) {
  if (!b.isActive) return { text: t('bag.paused'), tone: 'grey' as const };
  if (b.quantityLeft === 0) return { text: t('bag.soldOut'), tone: 'grey' as const };
  if (!b.canReserve) return { text: t('bag.closed'), tone: 'grey' as const };
  return { text: t('bag.left', { count: b.quantityLeft }), tone: b.quantityLeft <= 2 ? ('orange' as const) : ('green' as const) };
}

export function BagCard({ bag }: { bag: Bag }) {
  const { t } = useTranslation();
  const v = bag.vendor!;
  const stock = stockLabel(bag, t);
  return (
    <Link to={`/bags/${bag.id}`} data-testid="bag-card"
      className={`block rounded-card bg-white p-4 shadow-card transition active:scale-[.99] focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500 ${bag.canReserve ? '' : 'opacity-70'}`}>
      <div className="flex items-start gap-3">
        <VendorAvatar name={vendorName(v)} logoUrl={v.logoUrl} category={v.category} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-ink-soft">{vendorName(v)}</p>
          <h3 className="mt-0.5 line-clamp-2 font-bold leading-snug text-ink">{bagTitle(bag)}</h3>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <Badge tone={stock.tone}>{stock.text}</Badge>
            {bag.canReserve && <Badge tone="orange">{t('bag.save', { pct: savingPct(bag.originalValue, bag.price) })}</Badge>}
          </div>
        </div>
        <Price value={bag.originalValue} price={bag.price} />
      </div>
      <div className="mt-3 flex items-center justify-between gap-2 border-t border-cream-100 pt-3 text-sm text-ink-soft">
        <span className="flex min-w-0 items-center gap-1.5"><IconClock width={16} height={16} className="shrink-0" /><span className="truncate">{pickupWindow(bag.pickupStart, bag.pickupEnd)}</span></span>
        {bag.distanceKm != null && (
          <span className="flex shrink-0 items-center gap-1"><IconPin width={16} height={16} />{t('bag.km', { km: bag.distanceKm })}</span>
        )}
      </div>
    </Link>
  );
}
