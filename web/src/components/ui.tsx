import { useEffect, useState, type ReactNode, type ButtonHTMLAttributes, type InputHTMLAttributes } from 'react';
import { useTranslation } from 'react-i18next';
import { jod } from '../lib/format';
import type { Category } from '../api/types';
import { CategoryBadge } from './CategoryIcon';

export function Button({ variant = 'primary', size = 'lg', loading, className = '', children, ...p }:
  ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'accent' | 'outline' | 'ghost' | 'danger'; size?: 'lg' | 'md' | 'sm'; loading?: boolean }) {
  const v = {
    primary: 'bg-brand-700 text-white hover:bg-brand-800 active:bg-brand-900 disabled:bg-brand-200',
    accent: 'bg-accent-500 text-white hover:bg-accent-600 disabled:bg-accent-100',
    outline: 'border-2 border-brand-700 text-brand-700 bg-white hover:bg-brand-50 disabled:opacity-50',
    ghost: 'text-brand-700 hover:bg-brand-50 disabled:opacity-50',
    danger: 'border-2 border-red-600 text-red-700 bg-white hover:bg-red-50 disabled:opacity-50',
  }[variant];
  const s = { lg: 'min-h-[52px] px-5 text-base', md: 'min-h-[44px] px-4 text-[15px]', sm: 'min-h-[36px] px-3 text-sm' }[size];
  return (
    <button {...p} disabled={p.disabled || loading}
      className={`inline-flex items-center justify-center gap-2 rounded-2xl font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 ${v} ${s} ${className}`}>
      {loading && <Spinner className="h-5 w-5" />}
      {children}
    </button>
  );
}

export const Spinner = ({ className = 'h-6 w-6' }: { className?: string }) => (
  <svg className={`animate-spin ${className}`} viewBox="0 0 24 24" aria-hidden><circle cx="12" cy="12" r="10" stroke="currentColor" strokeOpacity=".25" strokeWidth="4" fill="none" /><path d="M22 12a10 10 0 0 0-10-10" stroke="currentColor" strokeWidth="4" fill="none" strokeLinecap="round" /></svg>
);

export function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold text-ink">{label}</span>
      {children}
      {error ? <span className="mt-1 block text-sm text-red-700">{error}</span> : hint ? <span className="mt-1 block text-sm text-ink-soft">{hint}</span> : null}
    </label>
  );
}

export const inputCls = 'w-full min-h-[50px] rounded-xl border-2 border-cream-200 bg-white px-4 text-base text-ink placeholder:text-ink-soft/60 focus:border-brand-500 focus:outline-none aria-[invalid=true]:border-red-500';
export const Input = (p: InputHTMLAttributes<HTMLInputElement>) => <input {...p} className={`${inputCls} ${p.className ?? ''}`} />;

export function Price({ value, price, size = 'md' }: { value: number; price: number; size?: 'md' | 'lg' }) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col items-end leading-tight">
      <span className="text-xs text-ink-soft"><span className="sr-only">{t('bag.worth', { value: jod(value) })}</span><s aria-hidden>{jod(value)}</s></span>
      <span className={`font-bold text-brand-700 ${size === 'lg' ? 'text-2xl' : 'text-lg'}`} dir="ltr">{jod(price)}</span>
    </div>
  );
}

export function EmptyState({ icon, title, body, action }: { icon?: ReactNode; title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="mx-auto flex max-w-sm flex-col items-center px-6 py-12 text-center">
      <div className="mb-4 grid h-20 w-20 place-items-center rounded-full bg-brand-50 text-brand-600">{icon}</div>
      <h2 className="text-lg font-bold text-ink">{title}</h2>
      {body && <p className="mt-2 text-ink-soft">{body}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const { t } = useTranslation();
  return (
    <div role="alert" className="mx-4 my-6 rounded-card border border-red-200 bg-red-50 p-5 text-center">
      <p className="text-red-800">{message}</p>
      {onRetry && <Button variant="outline" size="md" className="mt-4" onClick={onRetry}>{t('app.retry')}</Button>}
    </div>
  );
}

export const CardSkeleton = () => (
  <div className="animate-pulse rounded-card bg-white p-4 shadow-card" aria-hidden>
    <div className="flex gap-3"><div className="h-14 w-14 rounded-2xl bg-cream-100" /><div className="flex-1 space-y-2"><div className="h-4 w-2/3 rounded bg-cream-100" /><div className="h-3 w-1/2 rounded bg-cream-100" /></div></div>
    <div className="mt-4 h-3 w-full rounded bg-cream-100" />
  </div>
);
export function ListSkeleton({ n = 4 }: { n?: number }) {
  const { t } = useTranslation();
  return <div className="space-y-3" role="status" aria-label={t('app.loading')}>{Array.from({ length: n }, (_, i) => <CardSkeleton key={i} />)}</div>;
}

export function Chip({ active, onClick, children }: { active?: boolean; onClick?: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active}
      className={`shrink-0 whitespace-nowrap rounded-full border-2 px-4 min-h-[40px] text-sm font-semibold transition-colors ${active ? 'border-brand-700 bg-brand-700 text-white' : 'border-cream-200 bg-white text-ink hover:border-brand-200'}`}>
      {children}
    </button>
  );
}

export function Badge({ tone = 'neutral', children }: { tone?: 'neutral' | 'green' | 'orange' | 'red' | 'grey'; children: ReactNode }) {
  const c = { neutral: 'bg-cream-100 text-ink', green: 'bg-brand-100 text-brand-800', orange: 'bg-accent-100 text-accent-600', red: 'bg-red-100 text-red-800', grey: 'bg-gray-100 text-gray-600' }[tone];
  return <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${c}`}>{children}</span>;
}

export function VendorAvatar({ name, logoUrl, size = 56, category }: { name: string; logoUrl?: string | null; size?: number; category?: Category }) {
  const [broken, setBroken] = useState(false);
  if ((!logoUrl || broken) && category) return <CategoryBadge category={category} size={size} />;
  const initials = name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('');
  if (logoUrl && !broken) return <img src={logoUrl} alt="" onError={() => setBroken(true)} className="shrink-0 rounded-2xl object-cover" style={{ width: size, height: size }} />;
  return <div aria-hidden className="grid shrink-0 place-items-center rounded-2xl bg-brand-100 font-bold text-brand-800" style={{ width: size, height: size, fontSize: size / 2.6 }}>{initials}</div>;
}

/** Simple toast: <Toast msg={..} onDone={..} /> */
export function Toast({ msg, tone = 'green', onDone }: { msg: string | null; tone?: 'green' | 'red'; onDone: () => void }) {
  useEffect(() => { if (!msg) return; const id = setTimeout(onDone, 3500); return () => clearTimeout(id); }, [msg, onDone]);
  if (!msg) return null;
  return (
    <div role="status" aria-live="polite" className={`fixed inset-x-4 bottom-24 z-[1000] mx-auto max-w-md rounded-2xl px-5 py-4 text-center font-semibold text-white shadow-lg ${tone === 'green' ? 'bg-brand-800' : 'bg-red-700'}`}>
      {msg}
    </div>
  );
}

export const STATUS_TONE: Record<string, 'green' | 'orange' | 'red' | 'grey' | 'neutral'> = {
  RESERVED: 'orange', PAID: 'orange', COLLECTED: 'green', NO_SHOW: 'red', CANCELLED: 'grey', REFUNDED: 'grey',
  PENDING: 'orange', APPROVED: 'green', REJECTED: 'red', SUSPENDED: 'red',
};
