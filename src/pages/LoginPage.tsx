import React, { useEffect, useState } from 'react';
import { LockKeyhole, Mail } from 'lucide-react';
import { BrandLogo } from '../components/common/BrandLogo';
import { Navigate, useLocation } from 'react-router-dom';
import { toast } from 'sonner';
import { useAuth } from '../context/AuthContext';
import { SessionLoadingScreen } from '../components/auth/SessionScreens';
import { ChoosePasswordStep, ChooseStoreStep } from '../components/auth/SignInSteps';
import type { LoginResult } from '../services/authSession';
import { SESSION_EXPIRED_MESSAGE } from '../services/apiClient';

/** `from` comes from router state; only ever resume to an in-app path. */
const safeResumePath = (from: unknown): string =>
  typeof from === 'string' && from.startsWith('/') && !from.startsWith('//') && !from.startsWith('/login') ? from : '/';

export const LoginPage: React.FC = () => {
  const location = useLocation();
  const { login, status, sessionEndReason } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [next, setNext] = useState<LoginResult | null>(null);

  // A session that just ended (expired/logout) can leave error toasts from
  // in-flight requests behind; the login screen explains it instead.
  useEffect(() => {
    toast.dismiss();
  }, []);

  // Verifying a stored token: don't flash the form, and never show it to a
  // user who is about to be let straight in.
  if (status === 'checking') return <SessionLoadingScreen />;

  if (status === 'authenticated') {
    return <Navigate to={safeResumePath((location.state as { from?: string } | null)?.from)} replace />;
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);
    const result = await login(email.trim(), password);
    setIsSubmitting(false);
    // On success the session flips to `authenticated` and the redirect above runs.
    if (result.ok) return;
    if ('message' in result) setError(result.message);
    else setNext(result);
  };

  return (
    <main className="min-h-screen bg-white text-ink flex items-center justify-center px-6 py-10">
      <div className="w-full max-w-5xl grid lg:grid-cols-[1.05fr_0.95fr] overflow-hidden rounded-[28px] border border-border bg-white shadow-2xl">
        <section className="relative hidden lg:flex flex-col justify-between p-12 bg-rose-50 overflow-hidden">
          <div className="relative">
            <div className="flex items-center gap-3">
              <BrandLogo className="h-11" />
              <div>
                <p className="text-sm font-black tracking-[0.2em] text-ink">FRESHCUTS</p>
                <p className="text-[10px] font-bold tracking-[0.24em] text-muted-foreground">DASHBOARD</p>
              </div>
            </div>
            <div className="mt-24 max-w-md">
              <p className="text-xs font-black tracking-[0.24em] text-muted-foreground">OPERATIONS CORE</p>
              <h1 className="mt-4 text-5xl font-black leading-[0.96] tracking-tight text-ink">See the whole cold-chain at a glance.</h1>
              <p className="mt-6 text-sm leading-7 text-ink-2">Orders, stock, stores and money in one place.</p>
            </div>
          </div>
        </section>

        <section className="p-8 sm:p-12 bg-white text-ink">
          <div className="lg:hidden flex items-center gap-3 mb-12">
            <BrandLogo className="h-10" />
            <p className="text-sm font-black tracking-[0.18em]">FRESHCUTS</p>
          </div>
          {next && !next.ok && next.kind === 'choose-password' ? (
            <ChoosePasswordStep step={next} onResult={setNext} />
          ) : next && !next.ok && next.kind === 'choose-store' ? (
            <ChooseStoreStep step={next} onResult={setNext} />
          ) : (
          <>
          <p className="text-xs font-black uppercase tracking-[0.22em] text-muted-foreground">FreshCuts dashboard</p>
          <h2 className="mt-3 text-3xl font-black tracking-tight">Sign in</h2>
          <p className="mt-3 text-sm leading-6 text-ink-2">Use the email and password you were given.</p>

          <form onSubmit={handleSubmit} className="mt-9 space-y-5">
            <label className="block">
              <span className="mb-2 block text-xs font-black uppercase tracking-[0.12em] text-muted-foreground">Email</span>
              <span className="flex items-center gap-3 rounded-2xl border border-border bg-white px-4 focus-within:border-rose-400 focus-within:ring-4 focus-within:ring-rose-100">
                <Mail className="h-4 w-4 text-ink-2" />
                <input className="w-full bg-transparent py-3 text-sm outline-none" type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="admin@freshcuts.in" required />
              </span>
            </label>
            <label className="block">
              <span className="mb-2 block text-xs font-black uppercase tracking-[0.12em] text-muted-foreground">Password</span>
              <span className="flex items-center gap-3 rounded-2xl border border-border bg-white px-4 focus-within:border-rose-400 focus-within:ring-4 focus-within:ring-rose-100">
                <LockKeyhole className="h-4 w-4 text-ink-2" />
                <input className="w-full bg-transparent py-3 text-sm outline-none" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Password" required />
              </span>
            </label>
            {sessionEndReason === 'expired' && !error && (
              <p role="status" className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-bold text-amber-800">{SESSION_EXPIRED_MESSAGE}</p>
            )}
            {error && <p role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-bold text-red-700">{error}</p>}
            <button className="w-full rounded-2xl bg-ink px-4 py-3.5 text-sm font-black text-white shadow-sm transition hover:bg-[#2A2C34] disabled:cursor-wait disabled:opacity-60" type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Signing in…' : 'Sign in'}
            </button>
          </form>
          </>
          )}
        </section>
      </div>
    </main>
  );
};
