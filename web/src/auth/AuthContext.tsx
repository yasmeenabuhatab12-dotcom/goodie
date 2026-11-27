import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, getToken, setToken, setUnauthorizedHandler } from '../api/client';
import type { User, Vendor } from '../api/types';
import i18n, { setLang, type Lang } from '../i18n';

interface Session { user: User; vendor: Vendor | null }
interface AuthCtx {
  user: User | null; vendor: Vendor | null; ready: boolean;
  login: (phone: string, password: string) => Promise<Session>;
  signup: (d: { name: string; phone: string; email?: string; password: string; role: 'CUSTOMER' | 'VENDOR' }) => Promise<Session>;
  logout: () => void; refresh: () => Promise<void>; setVendor: (v: Vendor) => void; changeLanguage: (l: Lang) => void;
}
const Ctx = createContext<AuthCtx>(null!);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);

  const logout = useCallback(() => { setToken(null); setSession(null); }, []);
  useEffect(() => setUnauthorizedHandler(logout), [logout]);

  const refresh = useCallback(async () => {
    if (!getToken()) { setReady(true); return; }
    try { setSession(await api<Session>('/auth/me')); } catch { /* handled by 401 handler */ }
    setReady(true);
  }, []);
  useEffect(() => { refresh(); }, [refresh]);

  const accept = (r: Session & { token: string }) => { setToken(r.token); if (r.user.language !== i18n.language) setLang(r.user.language); setSession({ user: r.user, vendor: r.vendor }); return r; };

  const value = useMemo<AuthCtx>(() => ({
    user: session?.user ?? null, vendor: session?.vendor ?? null, ready,
    login: async (phone, password) => accept(await api('/auth/login', { body: { phone, password } })),
    signup: async (d) => accept(await api('/auth/signup', { body: { ...d, language: i18n.language } })),
    logout, refresh,
    setVendor: (v) => setSession((s) => (s ? { ...s, vendor: v } : s)),
    changeLanguage: (l) => {
      setLang(l);
      if (getToken()) api('/auth/me', { method: 'PATCH', body: { language: l } }).catch(() => {});
    },
  }), [session, ready, logout, refresh]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export const useAuth = () => useContext(Ctx);
