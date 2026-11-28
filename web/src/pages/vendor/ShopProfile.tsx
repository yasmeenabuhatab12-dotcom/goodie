import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api } from '../../api/client';
import type { Vendor } from '../../api/types';
import { useAuth } from '../../auth/AuthContext';
import { vendorName } from '../../lib/format';
import { ShopForm, valuesFromVendor } from '../../components/ShopForm';
import { Badge, STATUS_TONE, Toast, VendorAvatar } from '../../components/ui';
import Onboarding from './Onboarding';
import { Stars } from '../../components/Stars';

/** "My shop": vendor views and edits their own profile. */
export default function ShopProfile() {
  const { t } = useTranslation();
  const { vendor, setVendor } = useAuth();
  const [toast, setToast] = useState<string | null>(null);
  const [formKey, setFormKey] = useState(0);
  if (!vendor) return <Onboarding />;
  return (
    <div className="space-y-4 px-4 pt-5">
      <div className="flex items-center gap-3 rounded-card bg-white p-4 shadow-card">
        <VendorAvatar name={vendorName(vendor)} logoUrl={vendor.logoUrl} category={vendor.category} size={64} />
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-xl font-bold">{vendorName(vendor)}</h1>
          <p className="text-sm text-ink-soft">{t(`category.${vendor.category}`)} · {t(`hood.${vendor.neighbourhood}`)}</p>
          <div className="mt-1 flex items-center gap-2"><Badge tone={STATUS_TONE[vendor.status]}>{t(`status.${vendor.status}`)}</Badge>
            {vendor.ratingCount ? <Stars value={vendor.ratingAvg ?? 0} count={vendor.ratingCount} compact /> : null}</div>
        </div>
      </div>
      {vendor.status === 'APPROVED' && (
        <Link to={`/shops/${vendor.id}`} className="flex min-h-[48px] items-center justify-center rounded-2xl border-2 border-brand-700 bg-white font-semibold text-brand-700" data-testid="view-public">
          {t('profile.viewPublic')}
        </Link>
      )}
      <h2 className="pt-2 text-lg font-bold">{t('profile.edit')}</h2>
      <ShopForm key={formKey} initial={valuesFromVendor(vendor)} submitLabel={t('app.save')}
        onSubmit={async (f) => {
          const { vendor: v } = await api<{ vendor: Vendor }>('/vendor/profile', { method: 'PATCH', body: f });
          setVendor(v); setFormKey((k) => k + 1); setToast(t('profile.saved'));
        }} />
      <Toast msg={toast} onDone={() => setToast(null)} />
    </div>
  );
}
