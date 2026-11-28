import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api, errorText } from '../../api/client';
import { ALLERGENS, DIETARY, type Bag } from '../../api/types';
import { ammanParts, ammanToday, ammanTomorrow, filsToInput, fromAmman, jod, parseJod } from '../../lib/format';
import { serverFieldErrors } from '../../lib/validate';
import { Button, Chip, ErrorState, Field, Input, Spinner } from '../../components/ui';
import { FormError } from '../auth/AuthShell';
import { ImagePicker } from '../../components/ImagePicker';

interface FormState {
  titleAr: string; titleEn: string; descriptionAr: string; descriptionEn: string; originalValue: string; price: string; quantity: string;
  day: string; from: string; to: string; allergens: string[]; dietaryTags: string[]; photoUrl: string | null;
}

const blank = (): FormState => ({ titleAr: '', titleEn: '', descriptionAr: '', descriptionEn: '', originalValue: '6.000', price: '2.500', quantity: '3', day: ammanToday(), from: '18:00', to: '20:00', allergens: [], dietaryTags: [], photoUrl: null });

export default function BagForm() {
  const { id } = useParams();
  const editing = !!id;
  const { t } = useTranslation();
  const nav = useNavigate();
  const [f, setF] = useState<FormState | null>(editing ? null : blank());
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [fe, setFe] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!editing) return;
    api<{ bag: Bag }>(`/vendor/bags/${id}`).then(({ bag: b }) => {
      const s = ammanParts(b.pickupStart), e = ammanParts(b.pickupEnd);
      setF({ titleAr: b.titleAr, titleEn: b.titleEn, descriptionAr: b.descriptionAr ?? '', descriptionEn: b.descriptionEn ?? '',
        originalValue: filsToInput(b.originalValue), price: filsToInput(b.price), quantity: String(b.quantity),
        day: s.day, from: s.time, to: e.time, allergens: b.allergens, dietaryTags: b.dietaryTags, photoUrl: b.photoUrl ?? null });
    }).catch((e) => setLoadErr(errorText(e)));
  }, [id, editing]);

  if (loadErr) return <ErrorState message={loadErr} />;
  if (!f) return <div className="grid min-h-[50vh] place-items-center text-brand-700"><Spinner /></div>;

  const set = (k: keyof FormState) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  const toggle = (k: 'allergens' | 'dietaryTags', v: string) => setF({ ...f, [k]: f[k].includes(v) ? f[k].filter((x) => x !== v) : [...f[k], v] });
  const value = parseJod(f.originalValue);
  const maxPrice = value ? Math.floor(value / 2) : null;

  async function submit(e: FormEvent) {
    e.preventDefault(); setErr(null);
    const v: Record<string, string> = {};
    const price = parseJod(f!.price); const qty = Number(f!.quantity);
    if (f!.titleAr.trim().length < 2) v.titleAr = t('errors.required');
    if (f!.titleEn.trim().length < 2) v.titleEn = t('errors.required');
    if (!value) v.originalValue = t('errors.fieldInvalid');
    if (!price) v.price = t('errors.fieldInvalid');
    else if (value && price * 2 > value) v.price = t('errors.PRICE_TOO_HIGH');
    if (!Number.isInteger(qty) || qty < 1) v.quantity = t('errors.fieldInvalid');
    if (f!.to <= f!.from) v.to = t('errors.INVALID_PICKUP_WINDOW');
    setFe(v); if (Object.keys(v).length) return;
    const body = {
      titleAr: f!.titleAr, titleEn: f!.titleEn, descriptionAr: f!.descriptionAr || undefined, descriptionEn: f!.descriptionEn || undefined,
      originalValue: value, price, quantity: qty, pickupStart: fromAmman(f!.day, f!.from), pickupEnd: fromAmman(f!.day, f!.to),
      allergens: f!.allergens, dietaryTags: f!.dietaryTags, photoUrl: f!.photoUrl,
    };
    setBusy(true);
    try {
      await api(editing ? `/vendor/bags/${id}` : '/vendor/bags', { method: editing ? 'PATCH' : 'POST', body });
      nav('/vendor', { replace: true });
    } catch (e) { setErr(errorText(e)); setFe(serverFieldErrors(e)); } finally { setBusy(false); }
  }

  const days = Array.from(new Set([ammanToday(), ammanTomorrow(), f.day]));

  return (
    <form onSubmit={submit} className="space-y-4 px-4 pt-5" noValidate>
      <h1 className="text-xl font-bold">{t(editing ? 'form.editTitle' : 'form.createTitle')}</h1>
      <FormError msg={err} />
      <ImagePicker kind="bag" label={t('photo.bag')} hint={t('photo.bagHint')} value={f.photoUrl} onChange={(u) => setF({ ...f, photoUrl: u })} />
      <Field label={t('form.titleAr')} error={fe.titleAr}><Input name="titleAr" dir="rtl" value={f.titleAr} onChange={set('titleAr')} aria-invalid={!!fe.titleAr} /></Field>
      <Field label={t('form.titleEn')} error={fe.titleEn}><Input name="titleEn" dir="ltr" className="rtl:text-right" value={f.titleEn} onChange={set('titleEn')} aria-invalid={!!fe.titleEn} /></Field>
      <Field label={t('form.descriptionAr')}><Input name="descriptionAr" dir="rtl" value={f.descriptionAr} onChange={set('descriptionAr')} /></Field>
      <Field label={t('form.descriptionEn')}><Input name="descriptionEn" dir="ltr" className="rtl:text-right" value={f.descriptionEn} onChange={set('descriptionEn')} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t('form.originalValue')} error={fe.originalValue}>
          <Input name="originalValue" inputMode="decimal" dir="ltr" value={f.originalValue} onChange={set('originalValue')} aria-invalid={!!fe.originalValue} />
        </Field>
        <Field label={t('form.price')} error={fe.price} hint={maxPrice ? t('form.priceMax', { max: jod(maxPrice) }) : undefined}>
          <Input name="price" inputMode="decimal" dir="ltr" value={f.price} onChange={set('price')} aria-invalid={!!fe.price} />
        </Field>
      </div>
      <Field label={t('form.quantity')} error={fe.quantity}>
        <Input name="quantity" type="number" min={1} max={100} inputMode="numeric" value={f.quantity} onChange={set('quantity')} aria-invalid={!!fe.quantity} />
      </Field>
      <div>
        <p className="mb-1.5 text-sm font-semibold">{t('form.day')}</p>
        <div className="flex gap-2">{days.map((d) => <Chip key={d} active={f.day === d} onClick={() => setF({ ...f, day: d })}>{d === ammanToday() ? t('bag.today') : d === ammanTomorrow() ? t('bag.tomorrow') : d}</Chip>)}</div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t('form.from')}><Input name="from" type="time" value={f.from} onChange={set('from')} /></Field>
        <Field label={t('form.to')} error={fe.to || fe.pickupEnd}><Input name="to" type="time" value={f.to} onChange={set('to')} aria-invalid={!!(fe.to || fe.pickupEnd)} /></Field>
      </div>
      <div>
        <p className="mb-1.5 text-sm font-semibold">{t('form.allergens')}</p>
        <div className="flex flex-wrap gap-2">{ALLERGENS.map((a) => <Chip key={a} active={f.allergens.includes(a)} onClick={() => toggle('allergens', a)}>{t(`allergen.${a}`)}</Chip>)}</div>
      </div>
      <div>
        <p className="mb-1.5 text-sm font-semibold">{t('form.dietary')}</p>
        <div className="flex flex-wrap gap-2">{DIETARY.map((a) => <Chip key={a} active={f.dietaryTags.includes(a)} onClick={() => toggle('dietaryTags', a)}>{t(`diet.${a}`)}</Chip>)}</div>
      </div>
      <Button type="submit" className="w-full" loading={busy} data-testid="save-bag">{t(editing ? 'form.update' : 'form.create')}</Button>
    </form>
  );
}
