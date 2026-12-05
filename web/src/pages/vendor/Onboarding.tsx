import { useTranslation } from 'react-i18next';
import { api } from '../../api/client';
import type { Vendor } from '../../api/types';
import { useAuth } from '../../auth/AuthContext';
import { ShopForm, valuesFromVendor } from '../../components/ShopForm';

export default function Onboarding() {
  const { t } = useTranslation();
  const { setVendor } = useAuth();
  return (
    <div className="space-y-4 px-4 pt-5">
      <div><h1 className="text-xl font-bold">{t('onboarding.title')}</h1><p className="text-ink-soft">{t('onboarding.sub')}</p></div>
      <ShopForm isNew initial={valuesFromVendor()} submitLabel={t('onboarding.submit')}
        onSubmit={async (f) => { const { vendor } = await api<{ vendor: Vendor }>('/vendor/profile', { body: f }); setVendor(vendor); }} />
    </div>
  );
}
