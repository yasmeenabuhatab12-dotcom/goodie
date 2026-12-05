import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../auth/AuthContext';
import { api, ApiError, errorText } from '../../api/client';
import { homeFor } from '../../lib/home';
import { Button, Field, Input, Spinner } from '../../components/ui';
import { AuthShell, FormError } from './AuthShell';

const WAIT = 60;

/** "Check your email": type the 6-digit code we emailed, resend it, or fix a mistyped address. */
export default function VerifyEmail() {
  const { t } = useTranslation();
  const { user, ready, refresh, logout } = useAuth();
  const nav = useNavigate();
  const from = (useLocation().state as any)?.from as string | undefined;
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [wait, setWait] = useState(0);
  const [editing, setEditing] = useState(false);
  const [email, setEmail] = useState('');
  const asked = useRef(false);

  useEffect(() => {
    if (wait <= 0) return;
    const id = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(id);
  }, [wait]);

  async function send(manual: boolean) {
    setErr(null); setInfo(null);
    try {
      await api('/auth/email/send-code', { method: 'POST' });
      setWait(WAIT);
      if (manual) setInfo(t('verify.resent'));
    } catch (e) {
      if (e instanceof ApiError && e.code === 'CODE_TOO_SOON') { setWait(WAIT); if (manual) setErr(errorText(e)); }
      else setErr(errorText(e));
    }
  }

  // A code is emailed at sign-up; coming back later (e.g. after logging in) sends a fresh one.
  useEffect(() => {
    if (!user?.mustVerifyEmail || asked.current) return;
    asked.current = true;
    send(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.mustVerifyEmail]);

  if (!ready) return <div className="grid min-h-[50vh] place-items-center text-brand-700"><Spinner /></div>;
  if (!user) return <Navigate to="/login" replace />;
  if (!user.mustVerifyEmail) return <Navigate to={from ?? homeFor(user.role)} replace />;

  async function confirm(e: FormEvent) {
    e.preventDefault(); setErr(null); setInfo(null);
    if (code.replace(/\D/g, '').length < 6 && !/[٠-٩]/.test(code)) { setErr(t('errors.CODE_WRONG')); return; }
    setBusy(true);
    try {
      await api('/auth/email/verify', { body: { code } });
      await refresh();
      nav(from ?? homeFor(user!.role), { replace: true });
    } catch (e) { setErr(errorText(e)); setCode(''); } finally { setBusy(false); }
  }

  async function saveEmail(e: FormEvent) {
    e.preventDefault(); setErr(null); setInfo(null);
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) { setErr(t('errors.emailInvalid')); return; }
    setBusy(true);
    try {
      await api('/auth/me', { method: 'PATCH', body: { email: email.trim() } });
      await refresh();
      setEditing(false); setCode(''); setWait(WAIT);
    } catch (e) { setErr(errorText(e)); } finally { setBusy(false); }
  }

  return (
    <AuthShell title={t('verify.title')} sub={t('verify.sub', { email: user.email })}>
      {editing ? (
        <form onSubmit={saveEmail} className="space-y-4" noValidate>
          <FormError msg={err} />
          <Field label={t('verify.newEmail')}>
            <Input name="email" type="email" autoComplete="email" dir="ltr" className="rtl:text-right" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
          </Field>
          <Button type="submit" className="w-full" loading={busy}>{t('verify.saveEmail')}</Button>
          <Button type="button" variant="ghost" className="w-full" onClick={() => { setEditing(false); setErr(null); }}>{t('verify.cancel')}</Button>
        </form>
      ) : (
        <form onSubmit={confirm} className="space-y-4" noValidate>
          <FormError msg={err} />
          {info && <div role="status" className="rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-green-800">{info}</div>}
          <Field label={t('verify.code')}>
            <Input name="code" inputMode="numeric" autoComplete="one-time-code" dir="ltr" maxLength={7} data-testid="verify-code"
              className="text-center text-2xl font-bold tracking-[0.5em]" value={code} autoFocus
              onChange={(e) => setCode(e.target.value.replace(/[^\d٠-٩]/g, '').slice(0, 6))} />
          </Field>
          <Button type="submit" className="w-full" loading={busy}>{t('verify.confirm')}</Button>
          <p className="text-center text-sm text-ink-soft">
            {t('verify.noCode')}{' '}
            {wait > 0
              ? <span>{t('verify.resendIn', { s: wait })}</span>
              : <button type="button" className="font-semibold text-brand-700 underline" onClick={() => send(true)}>{t('verify.resend')}</button>}
          </p>
          <p className="text-center text-sm text-ink-soft">
            {t('verify.wrongEmail')}{' '}
            <button type="button" className="font-semibold text-brand-700 underline" onClick={() => { setEmail(user.email ?? ''); setEditing(true); setErr(null); setInfo(null); }}>{t('verify.changeEmail')}</button>
          </p>
          <p className="text-center">
            <button type="button" className="text-sm text-ink-soft underline" onClick={() => { logout(); nav('/'); }}>{t('verify.logout')}</button>
          </p>
        </form>
      )}
    </AuthShell>
  );
}
