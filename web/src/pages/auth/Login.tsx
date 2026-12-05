import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../auth/AuthContext';
import { errorText } from '../../api/client';
import { Button, Field, Input } from '../../components/ui';
import { AuthShell, FormError } from './AuthShell';
import { homeFor } from '../../App';

export default function Login() {
  const { t } = useTranslation();
  const { login } = useAuth();
  const nav = useNavigate();
  const from = (useLocation().state as any)?.from as string | undefined;
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true); setErr(null);
    try {
      const { user } = await login(phone, password);
      const next = from && user.role === 'CUSTOMER' ? from : homeFor(user.role);
      nav(user.mustVerifyEmail ? '/verify-email' : next, { replace: true, state: { from: next } });
    } catch (e) { setErr(errorText(e)); } finally { setBusy(false); }
  }

  return (
    <AuthShell title={t('auth.loginTitle')} sub={t('auth.loginSub')}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <FormError msg={err} />
        <Field label={t('auth.phone')} hint={t('auth.phoneHint')}>
          <Input name="phone" type="tel" inputMode="tel" autoComplete="tel" dir="ltr" className="text-start rtl:text-right" value={phone} onChange={(e) => setPhone(e.target.value)} required />
        </Field>
        <Field label={t('auth.password')}>
          <Input name="password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </Field>
        <Button type="submit" className="w-full" loading={busy}>{t('auth.login')}</Button>
        <p className="text-center text-ink-soft">{t('auth.noAccount')} <Link to="/signup" className="font-semibold text-brand-700 underline">{t('auth.signup')}</Link></p>
      </form>
    </AuthShell>
  );
}
