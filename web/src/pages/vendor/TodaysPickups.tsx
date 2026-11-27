import { lazy, Suspense, useCallback, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { api, errorText } from '../../api/client';
import type { Order } from '../../api/types';
import { useAsync } from '../../lib/useAsync';
import { bagTitle, jod, time } from '../../lib/format';
import { Badge, Button, EmptyState, ErrorState, ListSkeleton, STATUS_TONE, Toast } from '../../components/ui';
import { IconScan } from '../../components/Icons';

const CodeScanner = lazy(() => import('../../components/CodeScanner').then((m) => ({ default: m.CodeScanner })));

export default function TodaysPickups() {
  const { t } = useTranslation();
  const { data, error, loading, reload } = useAsync(() => api<{ orders: Order[] }>('/vendor/pickups/today'), []);
  const [code, setCode] = useState('');
  const [found, setFound] = useState<Order | null>(null);
  const [scanning, setScanning] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ msg: string; tone: 'green' | 'red' } | null>(null);
  const orders = data?.orders ?? [];
  const waiting = orders.filter((o) => o.status === 'RESERVED' || o.status === 'PAID');
  const done = orders.filter((o) => !waiting.includes(o));

  const lookup = useCallback(async (c: string) => {
    setBusy(true); setFound(null);
    try { const r = await api<{ order: Order }>('/vendor/pickups/lookup', { body: { code: c } }); setFound(r.order); }
    catch (e) { setToast({ msg: errorText(e), tone: 'red' }); } finally { setBusy(false); }
  }, []);
  const onScan = useCallback((text: string) => { setScanning(false); lookup(text); }, [lookup]);
  const onCamErr = useCallback(() => { setScanning(false); setToast({ msg: t('pickups.cameraError'), tone: 'red' }); }, [t]);

  async function act(o: Order, action: 'collect' | 'no-show') {
    setBusy(true);
    try {
      await api(`/vendor/orders/${o.id}/${action}`, { method: 'POST' });
      setToast({ msg: t(action === 'collect' ? 'pickups.collected' : 'pickups.markedNoShow'), tone: 'green' });
      setFound(null); setCode(''); reload(true);
    } catch (e) { setToast({ msg: errorText(e), tone: 'red' }); } finally { setBusy(false); }
  }

  const submit = (e: FormEvent) => { e.preventDefault(); if (code.trim()) lookup(code.trim()); };

  return (
    <div className="px-4 pt-4">
      <h1 className="text-xl font-bold">{t('pickups.title')}</h1>

      <form onSubmit={submit} className="mt-3 rounded-card bg-white p-4 shadow-card">
        <label htmlFor="code" className="text-sm font-semibold">{t('pickups.enterCode')}</label>
        <div className="mt-2 flex gap-2">
          <input id="code" name="code" inputMode="numeric" autoComplete="off" maxLength={4} dir="ltr" placeholder="0000" data-testid="code-input"
            value={code} onChange={(e) => setCode(e.target.value.replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x0660)).replace(/\D/g, '').slice(0, 4))}
            className="min-h-[60px] w-full min-w-0 flex-1 rounded-xl border-2 border-cream-200 text-center font-en text-3xl font-bold tracking-[0.4em] focus:border-brand-500 focus:outline-none" />
          <Button type="submit" disabled={code.length !== 4} loading={busy && !found} className="!min-h-[60px]" data-testid="find-code">{t('pickups.find')}</Button>
        </div>
        <Button type="button" variant="ghost" size="md" className="mt-2 w-full" onClick={() => setScanning((s) => !s)}>
          <IconScan />{scanning ? t('pickups.stopScan') : t('pickups.scan')}
        </Button>
        {scanning && <div className="mt-2"><Suspense fallback={null}><CodeScanner onScan={onScan} onError={onCamErr} /></Suspense></div>}
      </form>

      {found && (
        <div className="mt-3 rounded-card border-2 border-brand-500 bg-brand-50 p-4" data-testid="found-order">
          <OrderLine o={found} />
          {(found.status === 'RESERVED' || found.status === 'PAID') && (
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Button onClick={() => act(found, 'collect')} loading={busy} data-testid="mark-collected">{t('pickups.collect')}</Button>
              <Button variant="danger" onClick={() => act(found, 'no-show')} disabled={busy || Date.now() < new Date(found.bag!.pickupStart).getTime()} data-testid="mark-noshow">{t('pickups.noShow')}</Button>
            </div>
          )}
        </div>
      )}

      <div className="mt-5">
        {error ? <ErrorState message={error} onRetry={reload} />
          : loading && !data ? <ListSkeleton n={3} />
          : orders.length === 0 ? <EmptyState icon={<IconScan width={36} height={36} />} title={t('pickups.emptyTitle')} body={t('pickups.emptyBody')} />
          : (
            <div className="space-y-5">
              {waiting.length > 0 && <section><h2 className="mb-2 font-bold text-ink-soft">{t('pickups.waiting')} ({waiting.length})</h2>
                <ul className="space-y-2">{waiting.map((o) => <li key={o.id}><button className="w-full rounded-card bg-white p-4 text-start shadow-card" onClick={() => setFound(o)}><OrderLine o={o} /></button></li>)}</ul></section>}
              {done.length > 0 && <section><h2 className="mb-2 font-bold text-ink-soft">{t('pickups.done')} ({done.length})</h2>
                <ul className="space-y-2">{done.map((o) => <li key={o.id} className="rounded-card bg-white p-4 opacity-70 shadow-card"><OrderLine o={o} /></li>)}</ul></section>}
            </div>
          )}
      </div>
      <Toast msg={toast?.msg ?? null} tone={toast?.tone} onDone={() => setToast(null)} />
    </div>
  );
}

function OrderLine({ o }: { o: Order }) {
  const { t } = useTranslation();
  return (
    <div className="flex items-center gap-3">
      <span className="font-en text-2xl font-bold tracking-widest text-brand-800" dir="ltr">{o.pickupCode}</span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold"><bdi>{o.customer?.name}</bdi> <span className="text-ink-soft">{t('pickups.qty', { count: o.quantity })}</span></p>
        <p className="truncate text-sm text-ink-soft">{bagTitle(o.bag!)}</p>
        <p className="text-sm text-ink-soft">{time(o.bag!.pickupStart)} – {time(o.bag!.pickupEnd)} · <span dir="ltr" className="whitespace-nowrap">{jod(o.total)}</span></p>
      </div>
      <Badge tone={STATUS_TONE[o.status]}>{t(`status.${o.status}`)}</Badge>
    </div>
  );
}
