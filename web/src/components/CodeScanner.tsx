import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

/** Camera QR scanner. Loads html5-qrcode lazily; reports the decoded text once. */
export function CodeScanner({ onScan, onError }: { onScan: (text: string) => void; onError: () => void }) {
  const { t } = useTranslation();
  const id = useRef(`scan-${Math.random().toString(36).slice(2)}`).current;
  const [starting, setStarting] = useState(true);
  useEffect(() => {
    let scanner: any; let done = false; let cancelled = false;
    import('html5-qrcode').then(({ Html5Qrcode }) => {
      if (cancelled) return;
      scanner = new Html5Qrcode(id, { verbose: false } as any);
      return scanner.start({ facingMode: 'environment' }, { fps: 10, qrbox: 220 }, (text: string) => {
        if (done) return; done = true; onScan(text);
      }, () => {}).then(() => setStarting(false));
    }).catch(() => { if (!cancelled) onError(); });
    return () => { cancelled = true; scanner?.isScanning && scanner.stop().catch(() => {}); };
  }, [id, onScan, onError]);
  return (
    <div className="overflow-hidden rounded-card bg-black" dir="ltr">
      {starting && <p className="p-6 text-center text-white">{t('app.loading')}</p>}
      <div id={id} className="w-full" />
    </div>
  );
}
