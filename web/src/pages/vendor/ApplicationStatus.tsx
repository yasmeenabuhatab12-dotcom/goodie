import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { api } from '../../api/client';
import type { Vendor } from '../../api/types';
import { useAuth } from '../../auth/AuthContext';
import { ShopForm, valuesFromVendor } from '../../components/ShopForm';
import { Button } from '../../components/ui';
import { IconCheck, IconClock, IconX } from '../../components/Icons';
import { CONTACT_EMAIL, SUPPORT_WHATSAPP } from '../../content/pages';
import { dayLabel } from '../../lib/format';

/** What a shop owner sees until their shop is approved: where the application is, and what to do next. */
export default function ApplicationStatus({ vendor }: { vendor: Vendor }) {
  const { t } = useTranslation();
  const { refresh, setVendor, user } = useAuth();
  const [checking, setChecking] = useState(false);
  const pending = vendor.status === 'PENDING';
  const rejected = vendor.status === 'REJECTED';
  const suspended = vendor.status === 'SUSPENDED';

  // While waiting, check quietly every minute (and when the owner comes back to the tab), so approval shows up by itself.
  useEffect(() => {
    if (!pending) return;
    const id = window.setInterval(() => { if (document.visibilityState === 'visible') refresh(); }, 60_000);
    const onShow = () => { if (document.visibilityState === 'visible') refresh(); };
    document.addEventListener('visibilitychange', onShow);
    return () => { window.clearInterval(id); document.removeEventListener('visibilitychange', onShow); };
  }, [pending, refresh]);

  const steps = [
    { label: t('application.stepSubmitted'), state: 'done' as const, sub: vendor.submittedAt ? dayLabel(vendor.submittedAt) : undefined },
    { label: t('application.stepReview'), state: rejected ? ('failed' as const) : ('current' as const), sub: rejected ? t('application.needsChanges') : t('onboarding.sub') },
    { label: t('application.stepLive'), state: 'todo' as const, sub: t('application.stepLiveSub') },
  ];

  return (
    <div className="space-y-4 px-4 pt-5">
      <div>
        <h1 className="text-xl font-bold" data-testid="application-title">
          {t(suspended ? 'onboarding.suspendedTitle' : rejected ? 'application.rejectedTitle' : 'onboarding.pendingTitle')}
        </h1>
        <p className="text-ink-soft">{t(suspended ? 'onboarding.suspendedBody' : rejected ? 'application.rejectedBody' : 'onboarding.pendingBody')}</p>
      </div>

      {vendor.reviewNote && (rejected || suspended) && (
        <div className="rounded-card border-2 border-red-200 bg-red-50 p-4" data-testid="review-note">
          <p className="text-sm font-semibold text-red-800">{t('application.noteFromGoodie')}</p>
          <p className="mt-1 whitespace-pre-line text-ink">{vendor.reviewNote}</p>
        </div>
      )}

      {!suspended && (
        <ol className="rounded-card bg-white p-4 shadow-card">
          {steps.map((s, i) => (
            <li key={i} className="flex gap-3 pb-4 last:pb-0">
              <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm font-bold ${
                s.state === 'done' ? 'bg-brand-700 text-white' : s.state === 'current' ? 'bg-accent-500 text-white' : s.state === 'failed' ? 'bg-red-600 text-white' : 'bg-cream-100 text-ink-soft'}`}>
                {s.state === 'done' ? <IconCheck width={18} height={18} /> : s.state === 'current' ? <IconClock width={18} height={18} /> : s.state === 'failed' ? <IconX width={18} height={18} /> : i + 1}
              </span>
              <span className="min-w-0">
                <span className={`block font-semibold ${s.state === 'todo' ? 'text-ink-soft' : ''}`}>{s.label}</span>
                {s.sub && <span className="block text-sm text-ink-soft">{s.sub}</span>}
              </span>
            </li>
          ))}
        </ol>
      )}

      {!suspended && (user?.email
        ? <p className="text-sm text-ink-soft" data-testid="email-notice">{t('application.weWillEmail')} <bdi dir="ltr" className="font-semibold text-ink">{user.email}</bdi></p>
        : <Link to="/account" className="block rounded-card border-2 border-accent-100 bg-accent-50 p-4 text-sm font-semibold" data-testid="add-email">{t('application.addEmail')}</Link>)}

      {pending && (
        <Button variant="outline" size="md" className="w-full" loading={checking} data-testid="check-status"
          onClick={async () => { setChecking(true); await refresh(); setChecking(false); }}>{t('onboarding.refresh')}</Button>
      )}

      {(SUPPORT_WHATSAPP || CONTACT_EMAIL) && (
        <div className="rounded-card bg-white p-4 shadow-card">
          <p className="font-semibold">{t('application.questions')}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {SUPPORT_WHATSAPP && <a href={`https://wa.me/${SUPPORT_WHATSAPP.replace(/\D/g, '')}`} target="_blank" rel="noreferrer"
              className="flex min-h-[44px] items-center rounded-2xl border-2 border-[#1E7B43] px-4 font-semibold text-[#1E7B43]">WhatsApp</a>}
            {CONTACT_EMAIL && <a href={`mailto:${CONTACT_EMAIL}`} dir="ltr" className="flex min-h-[44px] items-center rounded-2xl border-2 border-cream-200 px-4 font-semibold">{CONTACT_EMAIL}</a>}
          </div>
        </div>
      )}

      {rejected && (
        <>
          <h2 className="pt-2 text-lg font-bold">{t('application.fixTitle')}</h2>
          <ShopForm initial={valuesFromVendor(vendor)} submitLabel={t('application.resubmit')}
            onSubmit={async (f) => { const { vendor: v } = await api<{ vendor: Vendor }>('/vendor/profile', { method: 'PATCH', body: f }); setVendor(v); window.scrollTo({ top: 0 }); }} />
        </>
      )}
    </div>
  );
}
