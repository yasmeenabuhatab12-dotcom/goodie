import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api, errorText } from '../api/client';
import { Spinner } from './ui';
import { IconX } from './Icons';

/** Resize to fit `max` px on the long side and re-encode as JPEG (keeps uploads small on mobile data). */
async function resize(file: File, max: number): Promise<string> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const i = new Image(); i.onload = () => resolve(i); i.onerror = reject; i.src = URL.createObjectURL(file);
  });
  const scale = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); // flatten transparency
  ctx.drawImage(img, 0, 0, c.width, c.height);
  URL.revokeObjectURL(img.src);
  return c.toDataURL('image/jpeg', 0.82);
}

/** Pick a photo (camera or gallery), upload it, and return its URL. */
export function ImagePicker({ value, onChange, kind, label, hint, shape = 'wide' }: {
  value: string | null | undefined; onChange: (url: string | null) => void; kind: 'logo' | 'bag';
  label: string; hint?: string; shape?: 'square' | 'wide';
}) {
  const { t } = useTranslation();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function pick(file?: File) {
    if (!file) return;
    if (!file.type.startsWith('image/')) { setErr(t('errors.INVALID_IMAGE')); return; }
    setBusy(true); setErr(null);
    try {
      const dataUrl = await resize(file, kind === 'logo' ? 400 : 1000);
      const { url } = await api<{ url: string }>('/uploads', { body: { dataUrl, kind } });
      onChange(url);
    } catch (e) { setErr(errorText(e)); } finally { setBusy(false); if (input.current) input.current.value = ''; }
  }

  const box = shape === 'square' ? 'h-28 w-28' : 'h-40 w-full';
  return (
    <div>
      <p className="mb-1.5 text-sm font-semibold">{label}</p>
      <div className={`relative ${box} overflow-hidden rounded-2xl border-2 border-dashed border-brand-200 bg-white`}>
        {value ? (
          <>
            <img src={value} alt="" className="h-full w-full object-cover" />
            <button type="button" onClick={() => onChange(null)} aria-label={t('photo.remove')}
              className="absolute end-2 top-2 grid h-9 w-9 place-items-center rounded-full bg-black/60 text-white"><IconX width={18} height={18} /></button>
          </>
        ) : (
          <button type="button" onClick={() => input.current?.click()} disabled={busy} data-testid={`pick-${kind}`}
            className="flex h-full w-full flex-col items-center justify-center gap-1 text-brand-700">
            {busy ? <Spinner /> : <>
              <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>
              <span className="text-sm font-semibold">{t('photo.add')}</span>
            </>}
          </button>
        )}
        {busy && value && <div className="absolute inset-0 grid place-items-center bg-white/70 text-brand-700"><Spinner /></div>}
      </div>
      {value && <button type="button" onClick={() => input.current?.click()} className="mt-1 min-h-[36px] text-sm font-semibold text-brand-700">{t('photo.change')}</button>}
      {err ? <p className="mt-1 text-sm text-red-700">{err}</p> : hint && <p className="mt-1 text-sm text-ink-soft">{hint}</p>}
      <input ref={input} type="file" accept="image/*" className="hidden" onChange={(e) => pick(e.target.files?.[0])} data-testid={`file-${kind}`} />
    </div>
  );
}
