import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api } from '../../api/client';
import type { Order } from '../../api/types';
import { useAsync } from '../../lib/useAsync';
import { bagTitle, jod, pickupWindow, vendorName } from '../../lib/format';
import { Badge, EmptyState, ErrorState, ListSkeleton, STATUS_TONE, VendorAvatar } from '../../components/ui';
import { IconReceipt } from '../../components/Icons';

function OrderRow({ o }: { o: Order }) {
  const { t } = useTranslation();
  const b = o.bag!; const v = b.vendor!;
  const active = o.status === 'RESERVED' || o.status === 'PAID';
  return (
    <Link to={`/orders/${o.id}`} data-testid="order-row" className="flex items-center gap-3 rounded-card bg-white p-4 shadow-card">
      <VendorAvatar name={vendorName(v)} logoUrl={v.logoUrl} category={v.category} size={48} />
      <div className="min-w-0 flex-1">
        <p className="truncate font-bold">{bagTitle(b)} {o.quantity > 1 && `× ${o.quantity}`}</p>
        <p className="truncate text-sm text-ink-soft">{vendorName(v)}</p>
        <p className="truncate text-sm text-ink-soft">{pickupWindow(b.pickupStart, b.pickupEnd)}</p>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1">
        <Badge tone={STATUS_TONE[o.status]}>{t(`status.${o.status}`)}</Badge>
        {o.status === 'COLLECTED' && !o.review && <span className="rounded-full bg-accent-500 px-2.5 py-0.5 text-xs font-bold text-white">★ {t('rating.rate')}</span>}
        {active ? <span className="font-en text-lg font-bold tracking-widest text-brand-800" dir="ltr">{o.pickupCode}</span>
          : <span className="text-sm text-ink-soft" dir="ltr">{jod(o.total)}</span>}
      </div>
    </Link>
  );
}

export default function MyOrders() {
  const { t } = useTranslation();
  const { data, error, loading, reload } = useAsync(() => api<{ orders: Order[] }>('/orders/mine'), []);
  const orders = data?.orders ?? [];
  const upcoming = orders.filter((o) => (o.status === 'RESERVED' || o.status === 'PAID') && new Date(o.bag!.pickupEnd) > new Date());
  const past = orders.filter((o) => !upcoming.includes(o));

  return (
    <div className="px-4 pt-4">
      <h1 className="text-xl font-bold">{t('orders.title')}</h1>
      <div className="mt-3">
        {error ? <ErrorState message={error} onRetry={reload} />
          : loading && !data ? <ListSkeleton n={3} />
          : orders.length === 0 ? <EmptyState icon={<IconReceipt width={36} height={36} />} title={t('orders.emptyTitle')} body={t('orders.emptyBody')}
              action={<Link to="/explore" className="inline-flex min-h-[44px] items-center rounded-2xl bg-brand-700 px-5 font-semibold text-white">{t("orders.browse")}</Link>} />
          : (
            <div className="space-y-6">
              {upcoming.length > 0 && <section><h2 className="mb-2 font-bold text-ink-soft">{t('orders.upcoming')}</h2><ul className="space-y-3">{upcoming.map((o) => <li key={o.id}><OrderRow o={o} /></li>)}</ul></section>}
              {past.length > 0 && <section><h2 className="mb-2 font-bold text-ink-soft">{t('orders.past')}</h2><ul className="space-y-3">{past.map((o) => <li key={o.id}><OrderRow o={o} /></li>)}</ul></section>}
            </div>
          )}
      </div>
    </div>
  );
}
