import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api, errorText } from '../../api/client';
import type { Bag } from '../../api/types';
import { useAuth } from '../../auth/AuthContext';
import { useAsync } from '../../lib/useAsync';
import { bagTitle, jod, pickupWindow } from '../../lib/format';
import { Badge, Button, EmptyState, ErrorState, ListSkeleton, Toast } from '../../components/ui';
import { IconBag, IconBolt, IconClock, IconMinus, IconPlus } from '../../components/Icons';
import Onboarding from './Onboarding';

export default function VendorHome() {
  const { vendor, refresh } = useAuth();
  const { t } = useTranslation();
  const [checking, setChecking] = useState(false);
  if (!vendor) return <Onboarding />;
  if (vendor.status !== 'APPROVED') {
    const susp = vendor.status === 'SUSPENDED';
    return (
      <EmptyState icon={<IconClock width={36} height={36} />} title={t(susp ? 'onboarding.suspendedTitle' : 'onboarding.pendingTitle')}
        body={t(susp ? 'onboarding.suspendedBody' : 'onboarding.pendingBody')}
        action={!susp && <Button variant="outline" size="md" loading={checking} onClick={async () => { setChecking(true); await refresh(); setChecking(false); }} data-testid="check-status">{t('onboarding.refresh')}</Button>} />
    );
  }
  return <MyBags />;
}

function MyBags() {
  const { t } = useTranslation();
  const { data, error, loading, reload } = useAsync(() => api<{ bags: Bag[] }>('/vendor/bags'), []);
  const [quick, setQuick] = useState(false);
  const [toast, setToast] = useState<{ msg: string; tone: 'green' | 'red' } | null>(null);
  const bags = data?.bags ?? [];
  const now = Date.now();
  const live = bags.filter((b) => new Date(b.pickupEnd).getTime() > now);
  const ended = bags.filter((b) => new Date(b.pickupEnd).getTime() <= now);

  async function toggle(b: Bag) {
    try { await api(`/vendor/bags/${b.id}/active`, { method: 'PATCH', body: { isActive: !b.isActive } }); reload(true); }
    catch (e) { setToast({ msg: errorText(e), tone: 'red' }); }
  }

  return (
    <div className="px-4 pt-4">
      <button onClick={() => setQuick(true)} data-testid="post-now"
        className="flex w-full items-center gap-4 rounded-card bg-accent-500 p-5 text-start text-white shadow-card active:bg-accent-600">
        <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-white/20"><IconBolt width={30} height={30} /></span>
        <span><span className="block text-xl font-bold">{t('vendor.postNow')}</span><span className="block text-accent-50">{t('vendor.postNowSub')}</span></span>
      </button>
      <Link to="/vendor/bags/new" className="mt-2 flex min-h-[48px] items-center justify-center rounded-2xl border-2 border-brand-700 bg-white font-semibold text-brand-700">{t('vendor.newBag')}</Link>

      <h1 className="mt-6 text-xl font-bold">{t('vendor.myBags')}</h1>
      <div className="mt-3">
        {error ? <ErrorState message={error} onRetry={reload} />
          : loading && !data ? <ListSkeleton n={3} />
          : bags.length === 0 ? <EmptyState icon={<IconBag width={36} height={36} />} title={t('vendor.emptyTitle')} body={t('vendor.emptyBody')} />
          : (
            <ul className="space-y-3">
              {live.map((b) => <VendorBagRow key={b.id} b={b} onToggle={() => toggle(b)} />)}
              {ended.map((b) => <VendorBagRow key={b.id} b={b} ended />)}
            </ul>
          )}
      </div>
      {quick && <QuickAdd onClose={() => setQuick(false)} onPosted={() => { setQuick(false); setToast({ msg: t('vendor.quickPosted'), tone: 'green' }); reload(true); }} />}
      <Toast msg={toast?.msg ?? null} tone={toast?.tone} onDone={() => setToast(null)} />
    </div>
  );
}

function VendorBagRow({ b, ended, onToggle }: { b: Bag; ended?: boolean; onToggle?: () => void }) {
  const { t } = useTranslation();
  const sold = b.quantity - b.quantityLeft;
  return (
    <li data-testid="vendor-bag" className={`rounded-card bg-white p-4 shadow-card ${ended ? 'opacity-60' : ''}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate font-bold">{bagTitle(b)}</p>
          <p className="text-sm text-ink-soft">{pickupWindow(b.pickupStart, b.pickupEnd)}</p>
        </div>
        <Badge tone={ended ? 'grey' : b.isActive ? 'green' : 'grey'}>{ended ? t('vendor.ended') : b.isActive ? t('vendor.active') : t('vendor.pausedLabel')}</Badge>
      </div>
      <div className="mt-2 flex items-center justify-between text-sm">
        <span>{t('vendor.sold', { sold, total: b.quantity })}</span>
        <span className="font-bold text-brand-700" dir="ltr">{jod(b.price)} <s className="font-normal text-ink-soft">{jod(b.originalValue)}</s></span>
      </div>
      {!ended && (
        <div className="mt-3 flex gap-2">
          <Link to={`/vendor/bags/${b.id}/edit`} className="flex min-h-[44px] flex-1 items-center justify-center rounded-2xl border-2 border-cream-200 font-semibold">{t('vendor.edit')}</Link>
          <Button variant={b.isActive ? 'ghost' : 'outline'} size="md" className="flex-1 border-2 border-cream-200" onClick={onToggle} data-testid="toggle-bag">
            {b.isActive ? t('vendor.pause') : t('vendor.resume')}
          </Button>
        </div>
      )}
    </li>
  );
}

interface Defaults { titleAr: string; titleEn: string; price: number; originalValue: number; quantity: number; pickupStart: string; pickupEnd: string }

function QuickAdd({ onClose, onPosted }: { onClose: () => void; onPosted: () => void }) {
  const { t } = useTranslation();
  const { data, error, reload } = useAsync(() => api<{ defaults: Defaults }>('/vendor/bags/quick-defaults'), []);
  const [qty, setQty] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const d = data?.defaults; const q = qty ?? d?.quantity ?? 3;

  async function post() {
    setBusy(true); setErr(null);
    try { await api('/vendor/bags/quick', { body: { quantity: q } }); onPosted(); }
    catch (e) { setErr(errorText(e)); } finally { setBusy(false); }
  }

  return (
    <div className="fixed inset-0 z-[900] flex items-end bg-black/40" onClick={onClose} role="dialog" aria-modal aria-label={t('vendor.quickTitle')}>
      <div className="w-full rounded-t-3xl bg-cream p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]" onClick={(e) => e.stopPropagation()}>
        <div className="mx-auto max-w-md">
          <h2 className="text-xl font-bold">{t('vendor.quickTitle')}</h2>
          {error ? <ErrorState message={error} onRetry={reload} /> : !d ? <div className="h-40 animate-pulse" /> : (
            <>
              <div className="mt-3 rounded-card bg-white p-4 shadow-card">
                <p className="font-bold">{bagTitle(d)}</p>
                <p className="text-sm text-ink-soft">{pickupWindow(d.pickupStart, d.pickupEnd)}</p>
                <p className="mt-1 font-bold text-brand-700" dir="ltr">{jod(d.price)} <s className="font-normal text-ink-soft">{jod(d.originalValue)}</s></p>
              </div>
              <p className="mt-4 text-center font-semibold">{t('vendor.quickHow')}</p>
              <div className="mt-2 flex items-center justify-center gap-5">
                <button aria-label="−" onClick={() => setQty(Math.max(1, q - 1))} className="grid h-14 w-14 place-items-center rounded-full border-2 border-cream-200 bg-white"><IconMinus /></button>
                <span className="w-10 text-center text-4xl font-bold" data-testid="quick-qty">{q}</span>
                <button aria-label="+" onClick={() => setQty(Math.min(100, q + 1))} className="grid h-14 w-14 place-items-center rounded-full border-2 border-cream-200 bg-white"><IconPlus /></button>
              </div>
              {err && <p role="alert" className="mt-3 text-center font-semibold text-red-700">{err}</p>}
              <Button variant="accent" className="mt-5 w-full" onClick={post} loading={busy} data-testid="quick-post">{t('vendor.quickPost')}</Button>
              <Link to="/vendor/bags/new" className="mt-2 flex min-h-[44px] items-center justify-center font-semibold text-brand-700">{t('vendor.quickEditFirst')}</Link>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
