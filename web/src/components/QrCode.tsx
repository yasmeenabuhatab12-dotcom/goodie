import { useEffect, useState } from 'react';
import QR from 'qrcode';
export function QrCode({ value, size = 200, label }: { value: string; size?: number; label: string }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => { QR.toDataURL(value, { width: size * 2, margin: 1, color: { dark: '#2E1550', light: '#FFFFFF' } }).then(setSrc).catch(() => setSrc(null)); }, [value, size]);
  return src ? <img src={src} width={size} height={size} alt={label} className="rounded-xl" /> : <div style={{ width: size, height: size }} className="animate-pulse rounded-xl bg-cream-100" />;
}
