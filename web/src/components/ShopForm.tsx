import { lazy, Suspense, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { errorText } from '../api/client';
import { CATEGORIES, HOOD_CENTRES, NEIGHBOURHOODS, type Category, type Neighbourhood, type Vendor } from '../api/types';
import { serverFieldErrors } from '../lib/validate';
import { Button, Field, Input, inputCls } from './ui';
import { CategoryIcon, CATEGORY_STYLE } from './CategoryIcon';
import { FormError } from '../pages/auth/AuthShell';

const LocationPicker = lazy(() => import('./BagMap').then((m) => ({ default: m.LocationPicker })));

export interface ShopFormValues {
  businessName: string; businessNameAr: string; category: Category; neighbourhood: Neighbourhood;
  address: string; logoUrl: string; cashEnabled: boolean; lat: number; lng: number;
}

export const valuesFromVendor = (v?: Vendor | null): ShopFormValues => v
  ? { businessName: v.businessName, businessNameAr: v.businessNameAr ?? '', category: v.category, neighbourhood: v.neighbourhood,
      address: v.address, logoUrl: v.logoUrl ?? '', cashEnabled: v.cashEnabled, lat: v.lat, lng: v.lng }
  : { businessName: '', businessNameAr: '', category: 'BAKERY', neighbourhood: 'JABAL_AMMAN', address: '', logoUrl: '', cashEnabled: true,
      lat: HOOD_CENTRES.JABAL_AMMAN[0], lng: HOOD_CENTRES.JABAL_AMMAN[1] };

/** Shop details form — used for onboarding (create) and "My shop" (edit). */
export function ShopForm({ initial, submitLabel, onSubmit }: {
  initial: ShopFormValues; submitLabel: string; onSubmit: (v: ShopFormValues) => Promise<void>;
}) {
  const { t } = useTranslation();
  const [f, setF] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [fe, setFe] = useState<Record<string, string>>({});
  const set = <K extends keyof ShopFormValues>(k: K, v: ShopFormValues[K]) => setF((x) => ({ ...x, [k]: v }));

  async function submit(e: FormEvent) {
    e.preventDefault(); setErr(null);
    const v: Record<string, string> = {};
    if (f.businessName.trim().length < 2) v.businessName = t('errors.required');
    if (f.address.trim().length < 5) v.address = t('errors.required');
    if (f.logoUrl && !/^https?:\/\/\S+$/.test(f.logoUrl)) v.logoUrl = t('errors.fieldInvalid');
    setFe(v); if (Object.keys(v).length) return;
    setBusy(true);
    try { await onSubmit(f); } catch (e) { setErr(errorText(e)); setFe(serverFieldErrors(e)); } finally { setBusy(false); }
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <FormError msg={err} />
      <div>
        <p className="mb-1.5 text-sm font-semibold">{t('onboarding.category')}</p>
        <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label={t('onboarding.category')}>
          {CATEGORIES.map((c) => {
            const on = f.category === c; const st = CATEGORY_STYLE[c];
            return (
              <button key={c} type="button" role="radio" aria-checked={on} onClick={() => set('category', c)} data-testid={`cat-${c}`}
                className={`flex min-h-[84px] flex-col items-center justify-center gap-1.5 rounded-2xl border-2 bg-white p-2 text-sm font-semibold transition ${on ? 'border-brand-700 ring-2 ring-brand-200' : 'border-cream-200'}`}>
                <span className="grid h-10 w-10 place-items-center rounded-xl" style={{ background: st.bg, color: st.fg }}><CategoryIcon category={c} size={24} /></span>
                {t(`category.${c}`)}
              </button>
            );
          })}
        </div>
      </div>
      <Field label={t('onboarding.businessNameAr')} error={fe.businessNameAr}>
        <Input name="businessNameAr" dir="rtl" value={f.businessNameAr} onChange={(e) => set('businessNameAr', e.target.value)} />
      </Field>
      <Field label={t('onboarding.businessName')} error={fe.businessName}>
        <Input name="businessName" dir="ltr" className="rtl:text-right" value={f.businessName} aria-invalid={!!fe.businessName} onChange={(e) => set('businessName', e.target.value)} />
      </Field>
      <Field label={t('onboarding.neighbourhood')}>
        <select name="neighbourhood" className={inputCls} value={f.neighbourhood}
          onChange={(e) => { const n = e.target.value as Neighbourhood; setF((x) => ({ ...x, neighbourhood: n, lat: HOOD_CENTRES[n][0], lng: HOOD_CENTRES[n][1] })); }}>
          {NEIGHBOURHOODS.map((n) => <option key={n} value={n}>{t(`hood.${n}`)}</option>)}
        </select>
      </Field>
      <Field label={t('onboarding.address')} hint={t('onboarding.addressHint')} error={fe.address}>
        <Input name="address" value={f.address} aria-invalid={!!fe.address} onChange={(e) => set('address', e.target.value)} />
      </Field>
      <div>
        <p className="mb-1.5 text-sm font-semibold">{t('onboarding.location')}</p>
        <Suspense fallback={<div className="h-56 animate-pulse rounded-xl bg-cream-100" />}>
          <LocationPicker value={[f.lat, f.lng]} onChange={([lat, lng]) => setF((x) => ({ ...x, lat, lng }))} />
        </Suspense>
        <p className="mt-1 text-sm text-ink-soft">{t('onboarding.locationHint')}</p>
      </div>
      <Field label={t('profile.logoUrl')} hint={t('profile.logoHint')} error={fe.logoUrl}>
        <Input name="logoUrl" type="url" dir="ltr" className="rtl:text-right" placeholder="https://" value={f.logoUrl} onChange={(e) => set('logoUrl', e.target.value)} aria-invalid={!!fe.logoUrl} />
      </Field>
      <label className="flex min-h-[52px] items-center gap-3 rounded-xl border-2 border-cream-200 bg-white px-4">
        <input type="checkbox" className="h-5 w-5 accent-brand-700" checked={f.cashEnabled} onChange={(e) => set('cashEnabled', e.target.checked)} />
        <span className="font-semibold">{t('onboarding.cash')}</span>
      </label>
      <Button type="submit" className="w-full" loading={busy} data-testid="submit-shop">{submitLabel}</Button>
    </form>
  );
}
