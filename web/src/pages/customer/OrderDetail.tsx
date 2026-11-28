import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api, errorText } from '../../api/client';
import type { Order } from '../../api/types';
import { useAsync } from '../../lib/useAsync';
import { bagTitle, dayLabel, jod, pickupWindow, time, vendorName } from '../../lib/format';
import { Badge, Button, ErrorState, Spinner, STATUS_TONE, Toast } from '../../components/ui';
import { QrCode } from '../../components/QrCode';
import { RateOrder } from '../../components/RateOrder';
import { IconCheck, IconClock, IconPin } from '../../components/Icons';

const CANCEL_WINDOW_MS = 2 * 3_600_000;

export default function OrderDetail() {
  const { id } = useParams();
  const isNew = useSearchParams()[0].get('new') === '1';
  const { t } = useTranslation();
  const { data, error, loading, reload, setData } = useAsync(() => api<{ order: Order }>(`/orders/${id}`), [id]);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ msg: string; tone: 'green' | 'red' } | null>(null);

  if (loading && !data) return <div className="grid min-h-[50vh] place-items-center text-brand-700"><Spinner /></div>;
  if (error || !data) return <ErrorState message={error ?? ''} onRetry={reload} />;

  const o = data.order; const b = o.bag!; const v = b.vendor!;
  const active = o.status === 'RESERVED' || o.status === 'PAID';
  const cancelBy = new Date(new Date(b.pickupStart).getTime() - CANCEL_WINDOW_MS);
  const canCancel = active && Date.now() < cancelBy.getTime();

  async function cancel() {
    if (!window.confirm(t('confirm.cancelConfirm'))) return;
    setBusy(true);
    try {
      const r = await api<{ order: Order }>(`/orders/${o.id}/cancel`, { method: 'POST' });
      setData({ order: { ...o, ...r.order } }); setToast({ msg: t('confirm.cancelled'), tone: 'green' });
    } catch (e) { setToast({ msg: errorText(e), tone: 'red' }); } finally { setBusy(false); }
  }

  return (
    <div className="px-4 pt-5">
      {isNew && active && (
        <div className="mb-4 flex items-center gap-3 rounded-card bg-brand-700 p-4 text-white">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white text-brand-700"><IconCheck /></span>
          <div><h1 className="text-lg font-bold">{t('confirm.title')}</h1><p className="text-brand-100">{t('confirm.sub')}</p></div>
        </div>
      )}

      <section className="rounded-card bg-white p-5 text-center shadow-card">
        <div className="flex items-center justify-between text-start">
          <div className="min-w-0"><p className="truncate text-sm text-ink-soft">{vendorName(v)}</p><p className="truncate font-bold">{bagTitle(b)} {o.quantity > 1 && `× ${o.quantity}`}</p></div>
          <Badge tone={STATUS_TONE[o.status]}>{t(`status.${o.status}`)}</Badge>
        </div>
        <div className={`mt-5 ${active ? '' : 'opacity-40 grayscale'}`}>
          <p className="text-sm font-semibold text-ink-soft">{t('confirm.code')}</p>
          <p className="my-1 font-en text-5xl font-bold tracking-[0.3em] text-brand-800" dir="ltr" data-testid="pickup-code">{o.pickupCode}</p>
          <div className="mt-3 flex justify-center"><QrCode value={o.qr ?? o.pickupCode} size={180} label={`${t('confirm.code')} ${o.pickupCode}`} /></div>
        </div>
        {active && o.paymentMethod === 'CASH' && (
          <p className="mt-4 rounded-xl bg-accent-50 px-3 py-2 font-semibold text-accent-600" dir="auto">{t('confirm.pay', { total: jod(o.total) })}</p>
        )}
      </section>

      {o.status === 'COLLECTED' && (
        <div className="mt-3"><RateOrder orderId={o.id} review={o.review} onDone={(r) => { setData({ order: { ...o, review: r } }); setToast({ msg: t('rating.thanks'), tone: 'green' }); }} /></div>
      )}

      <section className="mt-3 space-y-3 rounded-card bg-white p-4 shadow-card">
        <div className="flex items-start gap-2"><IconClock className="mt-0.5 shrink-0 text-brand-700" />
          <div><p className="text-sm text-ink-soft">{t('confirm.when')}</p><p className="font-semibold">{pickupWindow(b.pickupStart, b.pickupEnd)}</p></div></div>
        <div className="flex items-start gap-2"><IconPin className="mt-0.5 shrink-0 text-brand-700" />
          <div><p className="text-sm text-ink-soft">{t('confirm.where')}</p><p className="font-semibold">{vendorName(v)}</p><p className="text-ink-soft">{v.address}</p>
            <a className="mt-1 inline-block font-semibold text-brand-700 underline" target="_blank" rel="noreferrer" href={`https://www.openstreetmap.org/directions?to=${v.lat},${v.lng}#map=16/${v.lat}/${v.lng}`}>{t('bag.directions')}</a></div></div>
      </section>

      {active && (
        <div className="mt-4 space-y-2 text-center">
          {canCancel ? (
            <>
              <Button variant="danger" size="md" className="w-full" onClick={cancel} loading={busy} data-testid="cancel-order">{t('confirm.cancel')}</Button>
              <p className="text-sm text-ink-soft">{t('confirm.cancelUntil', { time: `${dayLabel(cancelBy)} ${time(cancelBy)}` })}</p>
            </>
          ) : <p className="text-sm text-ink-soft">{t('confirm.cancelClosed')}</p>}
        </div>
      )}
      <div className="mt-4 text-center"><Link to="/orders" className="inline-block min-h-[44px] font-semibold text-brand-700 underline">{t('confirm.myOrders')}</Link></div>
      <Toast msg={toast?.msg ?? null} tone={toast?.tone} onDone={() => setToast(null)} />
    </div>
  );
}
