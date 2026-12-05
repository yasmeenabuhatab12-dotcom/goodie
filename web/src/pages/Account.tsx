import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router-dom';
import { api, errorText } from '../api/client';
import type { User, Vendor } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { serverFieldErrors } from '../lib/validate';
import { Button, Field, Input, Toast } from '../components/ui';
import { FormError } from './auth/AuthShell';

/** Account: who you're logged in as, and change your password. */
export default function Account() {
  const { t } = useTranslation();
  const { user, refresh } = useAuth();
  const [f, setF] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [fe, setFe] = useState<Record<string, string>>({});
  const [toast, setToast] = useState<string | null>(null);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  if (!user) return null;

  async function submit(e: FormEvent) {
    e.preventDefault(); setErr(null);
    const v: Record<string, string> = {};
    if (!f.currentPassword) v.currentPassword = t('errors.required');
    if (f.newPassword.length < 8) v.newPassword = t('errors.passwordShort');
    else if (f.confirm !== f.newPassword) v.confirm = t('account.mismatch');
    setFe(v); if (Object.keys(v).length) return;
    setBusy(true);
    try {
      await api<{ user: User; vendor: Vendor | null }>('/auth/password', { body: { currentPassword: f.currentPassword, newPassword: f.newPassword } });
      await refresh();
      setF({ currentPassword: '', newPassword: '', confirm: '' }); setFe({});
      setToast(t('account.changed'));
    } catch (e) { setErr(errorText(e)); setFe(serverFieldErrors(e)); } finally { setBusy(false); }
  }

  return (
    <div className="space-y-4 px-4 pt-5">
      <div className="rounded-card bg-white p-4 shadow-card">
        <h1 className="text-xl font-bold">{user.name}</h1>
        <p className="text-ink-soft" dir="ltr">{user.phone}</p>
      </div>
      <EmailForm onSaved={() => setToast(t('account.emailSaved'))} />
      <h2 className="pt-2 text-lg font-bold">{t('account.changePassword')}</h2>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <FormError msg={err} />
        <Field label={t('account.current')} error={fe.currentPassword}>
          <Input name="currentPassword" type="password" autoComplete="current-password" value={f.currentPassword} onChange={set('currentPassword')} aria-invalid={!!fe.currentPassword} />
        </Field>
        <Field label={t('account.new')} hint={t('auth.passwordHint')} error={fe.newPassword}>
          <Input name="newPassword" type="password" autoComplete="new-password" value={f.newPassword} onChange={set('newPassword')} aria-invalid={!!fe.newPassword} />
        </Field>
        <Field label={t('account.confirm')} error={fe.confirm}>
          <Input name="confirm" type="password" autoComplete="new-password" value={f.confirm} onChange={set('confirm')} aria-invalid={!!fe.confirm} />
        </Field>
        <Button type="submit" className="w-full" loading={busy} data-testid="change-password">{t('account.changePassword')}</Button>
      </form>
      <Toast msg={toast} onDone={() => setToast(null)} />
    </div>
  );
}

/** Add or change the email we send approval news to. */
function EmailForm({ onSaved }: { onSaved: () => void }) {
  const { t } = useTranslation();
  const { user, refresh } = useAuth();
  const [email, setEmail] = useState(user?.email ?? '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function save(e: FormEvent) {
    e.preventDefault(); setErr(null);
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) { setErr(t('errors.emailInvalid')); return; }
    setBusy(true);
    try { await api('/auth/me', { method: 'PATCH', body: { email: email.trim() } }); await refresh(); onSaved(); }
    catch (e) { setErr(errorText(e)); } finally { setBusy(false); }
  }
  return (
    <form onSubmit={save} className="space-y-3" noValidate>
      <Field label={t('account.email')} hint={user?.role === 'VENDOR' ? t('auth.emailBusinessHint') : undefined} error={err ?? undefined}>
        <Input name="accountEmail" type="email" autoComplete="email" dir="ltr" className="rtl:text-right" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={!!err} />
      </Field>
      {email.trim() !== (user?.email ?? '') && <Button type="submit" size="md" variant="outline" className="w-full" loading={busy} data-testid="save-email">{t('app.save')}</Button>}
    </form>
  );
}

/** Red banner for an admin who still uses the public demo password. */
export function DemoPasswordBanner() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const loc = useLocation();
  if (!user?.usesDemoPassword || loc.pathname === '/account') return null;
  return (
    <Link to="/account" className="mx-4 mt-4 block rounded-card border-2 border-red-300 bg-red-50 p-4 text-red-800" data-testid="demo-password-banner">
      <span className="block font-bold">{t('account.demoTitle')}</span>
      <span className="block text-sm">{t('account.demoBody')}</span>
    </Link>
  );
}
