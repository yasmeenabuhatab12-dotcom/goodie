import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../auth/AuthContext';
import { errorText } from '../../api/client';
import { isJoPhone, serverFieldErrors } from '../../lib/validate';
import { Button, Field, Input } from '../../components/ui';
import { AuthShell, FormError } from './AuthShell';
import { IconBag, IconSearch } from '../../components/Icons';

export default function Signup() {
  const { t } = useTranslation();
  const { signup } = useAuth();
  const nav = useNavigate();
  const [sp] = useSearchParams();
  const [role, setRole] = useState<'CUSTOMER' | 'VENDOR'>(sp.get('role') === 'VENDOR' ? 'VENDOR' : 'CUSTOMER');
  const [f, setF] = useState({ name: '', phone: '', email: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [fieldErr, setFieldErr] = useState<Record<string, string>>({});
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  async function submit(e: FormEvent) {
    e.preventDefault(); setErr(null);
    const fe: Record<string, string> = {};
    if (f.name.trim().length < 2) fe.name = t('errors.nameShort');
    if (!isJoPhone(f.phone)) fe.phone = t('errors.phoneInvalid');
    if (f.password.length < 8) fe.password = t('errors.passwordShort');
    if (role === 'VENDOR' && !/^\S+@\S+\.\S+$/.test(f.email.trim())) fe.email = t(f.email.trim() ? 'errors.emailInvalid' : 'errors.EMAIL_REQUIRED');
    setFieldErr(fe);
    if (Object.keys(fe).length) return;
    setBusy(true);
    try {
      await signup({ ...f, email: f.email || undefined, role });
      nav(role === 'VENDOR' ? '/vendor' : '/explore', { replace: true });
    } catch (e) {
      setErr(errorText(e));
      setFieldErr(serverFieldErrors(e));
    } finally { setBusy(false); }
  }

  const RoleCard = ({ value, icon, title, sub }: { value: typeof role; icon: React.ReactNode; title: string; sub: string }) => (
    <button type="button" onClick={() => setRole(value)} aria-pressed={role === value} data-testid={`role-${value}`}
      className={`flex w-full items-center gap-3 rounded-card border-2 p-4 text-start transition ${role === value ? 'border-brand-700 bg-brand-50' : 'border-cream-200 bg-white'}`}>
      <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-full ${role === value ? 'bg-brand-700 text-white' : 'bg-cream-100 text-brand-700'}`}>{icon}</span>
      <span><span className="block font-bold">{title}</span><span className="block text-sm text-ink-soft">{sub}</span></span>
    </button>
  );

  return (
    <AuthShell title={t('auth.signupTitle')} sub={t('auth.signupSub')}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <fieldset className="space-y-2">
          <legend className="mb-2 text-sm font-semibold">{t('auth.iAm')}</legend>
          <RoleCard value="CUSTOMER" icon={<IconSearch />} title={t('auth.customer')} sub={t('auth.customerSub')} />
          <RoleCard value="VENDOR" icon={<IconBag />} title={t('auth.vendor')} sub={t('auth.vendorSub')} />
        </fieldset>
        <FormError msg={err} />
        <Field label={t('auth.name')} error={fieldErr.name}>
          <Input name="name" autoComplete="name" value={f.name} onChange={set('name')} aria-invalid={!!fieldErr.name} required />
        </Field>
        <Field label={t('auth.phone')} hint={t('auth.phoneHint')} error={fieldErr.phone}>
          <Input name="phone" type="tel" inputMode="tel" autoComplete="tel" dir="ltr" className="rtl:text-right" value={f.phone} onChange={set('phone')} aria-invalid={!!fieldErr.phone} required />
        </Field>
        <Field label={t(role === 'VENDOR' ? 'auth.emailBusiness' : 'auth.email')} hint={role === 'VENDOR' ? t('auth.emailBusinessHint') : undefined} error={fieldErr.email}>
          <Input name="email" type="email" autoComplete="email" dir="ltr" className="rtl:text-right" value={f.email} onChange={set('email')} aria-invalid={!!fieldErr.email} />
        </Field>
        <Field label={t('auth.password')} hint={t('auth.passwordHint')} error={fieldErr.password}>
          <Input name="password" type="password" autoComplete="new-password" value={f.password} onChange={set('password')} aria-invalid={!!fieldErr.password} required />
        </Field>
        {/* TODO(OTP): verify the phone by SMS here before creating the account (Stage 2). */}
        <p className="text-xs text-ink-soft">{t('auth.otpSoon')}</p>
        <Button type="submit" className="w-full" loading={busy}>{t('auth.signup')}</Button>
        <p className="text-center text-ink-soft">{t('auth.haveAccount')} <Link to="/login" className="font-semibold text-brand-700 underline">{t('auth.login')}</Link></p>
      </form>
    </AuthShell>
  );
}
