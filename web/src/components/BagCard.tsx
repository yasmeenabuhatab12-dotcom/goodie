import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { Bag } from '../api/types';
import { bagTitle, pickupWindow, vendorName, savingPct } from '../lib/format';
import { Badge, Price, VendorAvatar } from './ui';
import { IconClock, IconPin } from './Icons';
import { CategoryArt } from './CategoryIcon';
import { Stars } from './Stars';

export function stockLabel(b: Bag, t: (k: string, o?: any) => string) {
  if (!b.isActive) return { text: t('bag.paused'), tone: 'grey' as const };
  if (b.quantityLeft === 0) return { text: t('bag.soldOut'), tone: 'grey' as const };
  if (!b.canReserve) return { text: t('bag.closed'), tone: 'grey' as const };
  return { text: t('bag.left', { count: b.quantityLeft }), tone: b.quantityLeft <= 2 ? ('orange' as const) : ('green' as const) };
}

/** Bag photo, or the category banner when there is none. */
export function BagImage({ bag, className }: { bag: Bag; className: string }) {
  return bag.photoUrl
    ? <img src={bag.photoUrl} alt="" loading="lazy" className={`object-cover ${className}`} />
    : <CategoryArt category={bag.category} className={className} />;
}

export function BagCard({ bag }: { bag: Bag }) {
  const { t } = useTranslation();
  const v = bag.vendor!;
  const stock = stockLabel(bag, t);
  return (
    <Link to={`/bags/${bag.id}`} data-testid="bag-card"
      className={`block overflow-hidden rounded-card bg-white shadow-card transition active:scale-[.99] focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500 ${bag.canReserve ? '' : 'opacity-70 grayscale-[40%]'}`}>
      <div className="relative">
        <BagImage bag={bag} className="h-28 w-full" />
        <div className="absolute start-3 top-3 flex gap-1.5">
          <span className={`rounded-full px-2.5 py-1 text-xs font-bold shadow-sm ${stock.tone === 'grey' ? 'bg-white/90 text-gray-600' : stock.tone === 'orange' ? 'bg-accent-500 text-white' : 'bg-white/95 text-brand-800'}`}>{stock.text}</span>
        </div>
        {bag.canReserve && <span className="absolute end-3 top-3 rounded-full bg-brand-700 px-2.5 py-1 text-xs font-bold text-white shadow-sm">{t('bag.save', { pct: savingPct(bag.originalValue, bag.price) })}</span>}
        <div className="absolute -bottom-6 start-3 rounded-2xl bg-white p-1 shadow-card"><VendorAvatar name={vendorName(v)} logoUrl={v.logoUrl} category={v.category} size={44} /></div>
      </div>
      <div className="px-4 pb-3 pt-2">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1 ps-14">
            <p className="flex items-center gap-1.5 truncate text-sm font-medium text-ink-soft">
              <span className="truncate">{vendorName(v)}</span>
              {v.ratingCount ? <Stars value={v.ratingAvg ?? 0} count={v.ratingCount} compact /> : null}
            </p>
          </div>
          <Price value={bag.originalValue} price={bag.price} />
        </div>
        <h3 className="mt-1 line-clamp-2 font-bold leading-snug text-ink">{bagTitle(bag)}</h3>
        <div className="mt-2 flex items-center justify-between gap-2 text-sm text-ink-soft">
          <span className="flex min-w-0 items-center gap-1.5"><IconClock width={16} height={16} className="shrink-0" /><span className="truncate">{pickupWindow(bag.pickupStart, bag.pickupEnd)}</span></span>
          {bag.distanceKm != null && <span className="flex shrink-0 items-center gap-1"><IconPin width={16} height={16} />{t('bag.km', { km: bag.distanceKm })}</span>}
        </div>
      </div>
    </Link>
  );
}
