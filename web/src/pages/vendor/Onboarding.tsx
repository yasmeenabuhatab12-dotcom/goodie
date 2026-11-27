import { lazy, Suspense, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { api, errorText } from '../../api/client';
import { CATEGORIES, HOOD_CENTRES, NEIGHBOURHOODS, type Category, type Neighbourhood, type Vendor } from '../../api/types';
import { useAuth } from '../../auth/AuthContext';
import { serverFieldErrors } from '../../lib/validate';
import { Button, Field, Input, inputCls } from '../../components/ui';
import { FormError } from '../auth/AuthShell';

const LocationPicker = lazy(() => import('../../components/BagMap').then((m) => ({ default: m.LocationPicker })));

export default function Onboarding() {
  const { t } = useTranslation();
  const { setVendor } = useAuth();
  const [f, setF] = useState({ businessName: '', businessNameAr: '', category: 'BAKERY' as Category, neighbourhood: 'JABAL_AMMAN' as Neighbourhood, address: '', cashEnabled: true });
  const [pos, setPos] = useState<[number, number]>(HOOD_CENTRES.JABAL_AMMAN);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [fe, setFe] = useState<Record<string, string>>({});

  async function submit(e: FormEvent) {
    e.preventDefault(); setErr(null);
    const v: Record<string, string> = {};
    if (f.businessName.trim().length < 2) v.businessName = t('errors.required');
    if (f.address.trim().length < 5) v.address = t('errors.required');
    setFe(v); if (Object.keys(v).length) return;
    setBusy(true);
    try {
      const { vendor } = await api<{ vendor: Vendor }>('/vendor/profile', { body: { ...f, lat: pos[0], lng: pos[1] } });
      setVendor(vendor);
    } catch (e) { setErr(errorText(e)); setFe(serverFieldErrors(e)); } finally { setBusy(false); }
  }

  return (
    <form onSubmit={submit} className="space-y-4 px-4 pt-5" noValidate>
      <div><h1 className="text-xl font-bold">{t('onboarding.title')}</h1><p className="text-ink-soft">{t('onboarding.sub')}</p></div>
      <FormError msg={err} />
      <Field label={t('onboarding.businessNameAr')} error={fe.businessNameAr}>
        <Input name="businessNameAr" dir="rtl" value={f.businessNameAr} onChange={(e) => setF({ ...f, businessNameAr: e.target.value })} />
      </Field>
      <Field label={t('onboarding.businessName')} error={fe.businessName}>
        <Input name="businessName" dir="ltr" className="rtl:text-right" value={f.businessName} aria-invalid={!!fe.businessName} onChange={(e) => setF({ ...f, businessName: e.target.value })} />
      </Field>
      <Field label={t('onboarding.category')}>
        <select name="category" className={inputCls} value={f.category} onChange={(e) => setF({ ...f, category: e.target.value as Category })}>
          {CATEGORIES.map((c) => <option key={c} value={c}>{t(`category.${c}`)}</option>)}
        </select>
      </Field>
      <Field label={t('onboarding.neighbourhood')}>
        <select name="neighbourhood" className={inputCls} value={f.neighbourhood}
          onChange={(e) => { const n = e.target.value as Neighbourhood; setF({ ...f, neighbourhood: n }); setPos(HOOD_CENTRES[n]); }}>
          {NEIGHBOURHOODS.map((n) => <option key={n} value={n}>{t(`hood.${n}`)}</option>)}
        </select>
      </Field>
      <Field label={t('onboarding.address')} hint={t('onboarding.addressHint')} error={fe.address}>
        <Input name="address" value={f.address} aria-invalid={!!fe.address} onChange={(e) => setF({ ...f, address: e.target.value })} />
      </Field>
      <div>
        <p className="mb-1.5 text-sm font-semibold">{t('onboarding.location')}</p>
        <Suspense fallback={<div className="h-56 animate-pulse rounded-xl bg-cream-100" />}><LocationPicker value={pos} onChange={setPos} /></Suspense>
        <p className="mt-1 text-sm text-ink-soft">{t('onboarding.locationHint')}</p>
      </div>
      <label className="flex min-h-[52px] items-center gap-3 rounded-xl border-2 border-cream-200 bg-white px-4">
        <input type="checkbox" className="h-5 w-5 accent-brand-700" checked={f.cashEnabled} onChange={(e) => setF({ ...f, cashEnabled: e.target.checked })} />
        <span className="font-semibold">{t('onboarding.cash')}</span>
      </label>
      <Button type="submit" className="w-full" loading={busy} data-testid="submit-onboarding">{t('onboarding.submit')}</Button>
    </form>
  );
}
