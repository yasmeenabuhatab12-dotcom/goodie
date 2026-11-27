import type { ReactNode } from 'react';
import { Logo, LangToggle } from '../../components/Layout';
export function AuthShell({ title, sub, children }: { title: string; sub: string; children: ReactNode }) {
  return (
    <div className="min-h-[100dvh] bg-cream">
      <div className="mx-auto flex max-w-md items-center justify-between px-4 pt-4"><Logo /><LangToggle /></div>
      <div className="mx-auto max-w-md px-4 pb-10 pt-8">
        <h1 className="text-2xl font-bold text-ink">{title}</h1>
        <p className="mt-1 text-ink-soft">{sub}</p>
        <div className="mt-6">{children}</div>
      </div>
    </div>
  );
}
export function FormError({ msg }: { msg: string | null }) {
  return msg ? <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-red-800">{msg}</div> : null;
}
