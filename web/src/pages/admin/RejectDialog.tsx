import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, inputCls } from '../../components/ui';

/** Bottom sheet asking why a shop is rejected or suspended. The text is shown to the owner. */
export function ReasonSheet({ mode, onCancel, onConfirm, busy }: {
  mode: 'REJECTED' | 'SUSPENDED'; busy?: boolean; onCancel: () => void; onConfirm: (note: string) => void;
}) {
  const { t } = useTranslation();
  const [note, setNote] = useState('');
  const [err, setErr] = useState(false);
  const required = mode === 'REJECTED';
  const quick = t('admin.quickReasons', { returnObjects: true }) as string[];
  return (
    <div className="fixed inset-0 z-[700] flex items-end justify-center bg-black/40 sm:items-center" role="dialog" aria-modal="true" onClick={onCancel}>
      <div className="w-full max-w-lg rounded-t-3xl bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
        <h2 className="text-lg font-bold">{t(required ? 'admin.rejectTitle' : 'admin.suspendTitle')}</h2>
        {!required && <p className="mt-1 text-sm font-semibold text-red-700">{t('review.suspendConfirm')}</p>}
        <p className="text-sm text-ink-soft">{t('admin.reasonHint')}</p>
        {required && Array.isArray(quick) && (
          <div className="mt-3 flex flex-wrap gap-2">
            {quick.map((q) => (
              <button key={q} type="button" onClick={() => { setNote((n) => (n ? `${n}\n${q}` : q)); setErr(false); }}
                className="min-h-[36px] rounded-full border-2 border-cream-200 px-3 text-sm">{q}</button>
            ))}
          </div>
        )}
        <textarea value={note} onChange={(e) => { setNote(e.target.value); setErr(false); }} rows={4} maxLength={500} data-testid="reason"
          className={`${inputCls} mt-3 py-3`} aria-invalid={err} placeholder={t('admin.reasonPlaceholder')} />
        {err && <p className="mt-1 text-sm text-red-700">{t('admin.reasonRequired')}</p>}
        <div className="mt-4 flex gap-2">
          <Button variant="outline" className="flex-1" onClick={onCancel} disabled={busy}>{t('app.cancel')}</Button>
          <Button variant="danger" className="flex-1" loading={busy} data-testid="confirm-reason"
            onClick={() => { if (required && note.trim().length < 3) { setErr(true); return; } onConfirm(note.trim()); }}>
            {t(required ? 'admin.reject' : 'admin.suspend')}
          </Button>
        </div>
      </div>
    </div>
  );
}
