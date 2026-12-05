import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api, errorText } from '../../api/client';
import type { AdminVendor, VendorStatus } from '../../api/types';
import { useAsync } from '../../lib/useAsync';
import { dayLabel, vendorName } from '../../lib/format';
import { Badge, Button, Chip, EmptyState, ErrorState, ListSkeleton, STATUS_TONE, Toast, VendorAvatar } from '../../components/ui';
import { IconShield } from '../../components/Icons';
import { ReasonSheet } from './RejectDialog';

type Tab = VendorStatus | 'UNFINISHED';
const TABS: Tab[] = ['PENDING', 'UNFINISHED', 'APPROVED', 'REJECTED', 'SUSPENDED'];
interface Unfinished { id: string; name: string; phone: string; email?: string | null; createdAt: string }
const waLink = (phone: string) => `https://wa.me/${phone.replace(/\D/g, '')}`;

export default function VendorApprovals() {
  const { t } = useTranslation();
  const [sp, setSp] = useSearchParams();
  const tab = (TABS.includes(sp.get('tab') as Tab) ? sp.get('tab') : 'PENDING') as Tab;
  const setTab = (x: Tab) => setSp(x === 'PENDING' ? {} : { tab: x }, { replace: true });
  const counts = useAsync(() => api<{ counts: Record<string, number> }>('/admin/vendors/counts'), [tab]);
  const c = counts.data?.counts;

  return (
    <div className="px-4 pt-4">
      <h1 className="text-xl font-bold">{t('admin.title')}</h1>
      <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1">
        {TABS.map((s) => (
          <Chip key={s} active={tab === s} onClick={() => setTab(s)}>
            {t(s === 'UNFINISHED' ? 'admin.unfinished' : `status.${s}`)}{c ? ` (${c[s] ?? 0})` : ''}
          </Chip>
        ))}
      </div>
      {tab === 'APPROVED' && c?.CHANGED ? <p className="mt-2 text-sm text-accent-600">{t('admin.changedCount', { count: c.CHANGED })}</p> : null}
      <div className="mt-3">
        {tab === 'UNFINISHED' ? <UnfinishedList /> : <VendorList key={tab} status={tab} onChanged={() => counts.reload(true)} />}
      </div>
    </div>
  );
}

function VendorList({ status, onChanged }: { status: VendorStatus; onChanged: () => void }) {
  const { t } = useTranslation();
  const { data, error, loading, reload } = useAsync(() => api<{ vendors: AdminVendor[] }>(`/admin/vendors?status=${status}`), [status]);
  const [busy, setBusy] = useState<string | null>(null);
  const [asking, setAsking] = useState<{ v: AdminVendor; mode: 'REJECTED' | 'SUSPENDED' } | null>(null);
  const [toast, setToast] = useState<{ msg: string; tone: 'green' | 'red' } | null>(null);

  async function act(v: AdminVendor, path: string, body?: object, done?: string) {
    setBusy(v.id);
    try {
      await api(path, { method: body ? 'PATCH' : 'POST', body });
      setAsking(null); reload(true); onChanged();
      if (done) setToast({ msg: t(done, { name: vendorName(v) }), tone: 'green' });
    } catch (e) { setToast({ msg: errorText(e), tone: 'red' }); } finally { setBusy(null); }
  }
  const setStatus = (v: AdminVendor, s: VendorStatus, note?: string) =>
    act(v, `/admin/vendors/${v.id}/status`, { status: s, note }, s === 'APPROVED' ? 'admin.approvedToast' : s === 'REJECTED' ? 'admin.rejectedToast' : 'admin.suspendedToast');
  const vendors = data?.vendors ?? [];

  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (loading && !data) return <ListSkeleton n={3} />;
  if (vendors.length === 0) return <EmptyState icon={<IconShield width={36} height={36} />} title={t(status === 'PENDING' ? 'admin.emptyTitle' : 'admin.emptyOther')} body={status === 'PENDING' ? t('admin.emptyBody') : undefined} />;

  return (
    <>
      <ul className="space-y-3">
        {vendors.map((v) => (
          <li key={v.id} className="rounded-card bg-white p-4 shadow-card" data-testid="admin-vendor">
            <Link to={`/admin/vendors/${v.id}`} className="flex items-start gap-3" data-testid="open-review">
              <VendorAvatar name={vendorName(v)} logoUrl={v.logoUrl} category={v.category} size={48} />
              <div className="min-w-0 flex-1">
                <p className="font-bold">{vendorName(v)}</p>
                <p className="text-sm text-ink-soft">{t(`category.${v.category}`)} · {t(`hood.${v.neighbourhood}`)}</p>
                <p className="text-sm text-ink-soft">{v.address}</p>
                <p className="mt-1 text-sm">{t('admin.owner')}: <bdi>{v.owner.name}</bdi> · <span dir="ltr">{v.owner.phone}</span></p>
                <p className="text-xs text-ink-soft">{t('admin.submitted')}: {dayLabel(v.submittedAt ?? v.createdAt)}</p>
                {v.reviewNote && <p className="mt-1 text-xs text-red-700">{t('admin.yourNote')}: {v.reviewNote}</p>}
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                <Badge tone={STATUS_TONE[v.status]}>{t(`status.${v.status}`)}</Badge>
                {v.changedAfterApprovalAt && <Badge tone="orange">{t('admin.changed')}</Badge>}
              </div>
            </Link>
            <div className="mt-3 flex flex-wrap gap-2">
              <Link to={`/admin/vendors/${v.id}`} className="flex min-h-[44px] flex-1 items-center justify-center rounded-2xl border-2 border-cream-200 px-3 font-semibold">{t('admin.review')}</Link>
              {v.changedAfterApprovalAt && (
                <Button size="md" variant="outline" className="flex-1" loading={busy === v.id} onClick={() => act(v, `/admin/vendors/${v.id}/checked`, undefined, 'admin.checkedToast')} data-testid="mark-checked">{t('admin.markChecked')}</Button>
              )}
              {v.status !== 'APPROVED' && <Button size="md" className="flex-1" loading={busy === v.id} onClick={() => setStatus(v, 'APPROVED')} data-testid="approve">{v.status === 'SUSPENDED' ? t('admin.reactivate') : t('admin.approve')}</Button>}
              {v.status === 'PENDING' && <Button size="md" variant="danger" className="flex-1" disabled={busy === v.id} onClick={() => setAsking({ v, mode: 'REJECTED' })} data-testid="reject">{t('admin.reject')}</Button>}
              {v.status === 'APPROVED' && !v.changedAfterApprovalAt && <Button size="md" variant="danger" className="flex-1" disabled={busy === v.id} onClick={() => setAsking({ v, mode: 'SUSPENDED' })}>{t('admin.suspend')}</Button>}
            </div>
          </li>
        ))}
      </ul>
      {asking && <ReasonSheet mode={asking.mode} busy={busy === asking.v.id} onCancel={() => setAsking(null)} onConfirm={(note) => setStatus(asking.v, asking.mode, note)} />}
      <Toast msg={toast?.msg ?? null} tone={toast?.tone} onDone={() => setToast(null)} />
    </>
  );
}

function UnfinishedList() {
  const { t } = useTranslation();
  const { data, error, loading, reload } = useAsync(() => api<{ users: Unfinished[] }>('/admin/unfinished'), []);
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (loading && !data) return <ListSkeleton n={3} />;
  const users = data?.users ?? [];
  return (
    <>
      <p className="mb-3 text-sm text-ink-soft">{t('admin.unfinishedHint')}</p>
      {users.length === 0 ? <EmptyState icon={<IconShield width={36} height={36} />} title={t('admin.emptyOther')} /> : (
        <ul className="space-y-3">
          {users.map((u) => (
            <li key={u.id} className="rounded-card bg-white p-4 shadow-card" data-testid="unfinished">
              <p className="font-bold"><bdi>{u.name}</bdi></p>
              <p className="text-sm text-ink-soft" dir="ltr">{u.phone}</p>
              {u.email && <p className="text-sm text-ink-soft" dir="ltr">{u.email}</p>}
              <p className="text-xs text-ink-soft">{t('admin.signedUp')}: {dayLabel(u.createdAt)}</p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <a href={`tel:${u.phone}`} className="flex min-h-[44px] items-center justify-center rounded-2xl border-2 border-brand-700 font-semibold text-brand-700">{t('review.call')}</a>
                <a href={waLink(u.phone)} target="_blank" rel="noreferrer" className="flex min-h-[44px] items-center justify-center rounded-2xl border-2 border-[#1E7B43] font-semibold text-[#1E7B43]">WhatsApp</a>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
