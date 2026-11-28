import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api, errorText } from '../../api/client';
import type { AdminVendor, VendorStatus } from '../../api/types';
import { useAsync } from '../../lib/useAsync';
import { dayLabel, vendorName } from '../../lib/format';
import { Badge, Button, Chip, EmptyState, ErrorState, ListSkeleton, STATUS_TONE, Toast, VendorAvatar } from '../../components/ui';
import { IconShield } from '../../components/Icons';

export default function VendorApprovals() {
  const { t } = useTranslation();
  const [tab, setTab] = useState<VendorStatus>('PENDING');
  const { data, error, loading, reload } = useAsync(() => api<{ vendors: AdminVendor[] }>(`/admin/vendors?status=${tab}`), [tab]);
  const counts = useAsync(() => api<{ counts: Record<VendorStatus, number> }>('/admin/vendors/counts'), [tab]);
  const [busy, setBusy] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  async function setStatus(v: AdminVendor, status: VendorStatus) {
    setBusy(v.id);
    try { await api(`/admin/vendors/${v.id}/status`, { method: 'PATCH', body: { status } }); reload(true); counts.reload(true); }
    catch (e) { setToast(errorText(e)); } finally { setBusy(null); }
  }
  const vendors = data?.vendors ?? [];

  return (
    <div className="px-4 pt-4">
      <h1 className="text-xl font-bold">{t('admin.title')}</h1>
      <div className="mt-3 flex gap-2 overflow-x-auto">
        {(['PENDING', 'APPROVED', 'SUSPENDED'] as const).map((s) => <Chip key={s} active={tab === s} onClick={() => setTab(s)}>{t(`status.${s}`)}{counts.data ? ` (${counts.data.counts[s]})` : ''}</Chip>)}
      </div>
      <div className="mt-3">
        {error ? <ErrorState message={error} onRetry={reload} />
          : loading && !data ? <ListSkeleton n={3} />
          : vendors.length === 0 ? <EmptyState icon={<IconShield width={36} height={36} />} title={t('admin.emptyTitle')} body={tab === 'PENDING' ? t('admin.emptyBody') : undefined} />
          : (
            <ul className="space-y-3">
              {vendors.map((v) => (
                <li key={v.id} className="rounded-card bg-white p-4 shadow-card" data-testid="admin-vendor">
                  <Link to={`/admin/vendors/${v.id}`} className="flex items-start gap-3" data-testid="open-review">
                    <VendorAvatar name={vendorName(v)} logoUrl={v.logoUrl} category={v.category} size={48} />
                    <div className="min-w-0 flex-1">
                      <p className="font-bold">{vendorName(v)}</p>
                      <p className="text-sm text-ink-soft">{t(`category.${v.category}`)} · {t(`hood.${v.neighbourhood}`)}</p>
                      <p className="text-sm text-ink-soft">{v.address}</p>
                      <p className="mt-1 text-sm">{t('admin.owner')}: {v.owner.name} · <span dir="ltr">{v.owner.phone}</span></p>
                      <p className="text-xs text-ink-soft">{t('admin.submitted')}: {dayLabel(v.createdAt)}</p>
                    </div>
                    <Badge tone={STATUS_TONE[v.status]}>{t(`status.${v.status}`)}</Badge>
                  </Link>
                  <div className="mt-3 flex gap-2">
                    <Link to={`/admin/vendors/${v.id}`} className="flex min-h-[44px] flex-1 items-center justify-center rounded-2xl border-2 border-cream-200 font-semibold">{t('admin.review')}</Link>
                    {v.status !== 'APPROVED' && <Button size="md" className="flex-1" loading={busy === v.id} onClick={() => setStatus(v, 'APPROVED')} data-testid="approve">{v.status === 'SUSPENDED' ? t('admin.reactivate') : t('admin.approve')}</Button>}
                    {v.status !== 'SUSPENDED' && <Button size="md" variant="danger" className="flex-1" disabled={busy === v.id} onClick={() => setStatus(v, 'SUSPENDED')}>{t('admin.suspend')}</Button>}
                  </div>
                </li>
              ))}
            </ul>
          )}
      </div>
      <Toast msg={toast} tone="red" onDone={() => setToast(null)} />
    </div>
  );
}
