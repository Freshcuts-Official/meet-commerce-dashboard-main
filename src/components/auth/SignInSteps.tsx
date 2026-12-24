import React, { useState } from 'react';
import { choosePassword, chooseStore, MIN_PASSWORD_LENGTH, type LoginResult } from '../../services/authSession';

type Pending<K> = Extract<LoginResult, { kind: K }>;

const buttonClass =
  'w-full rounded-2xl bg-ink px-4 py-3.5 text-sm font-black text-white shadow-sm transition hover:bg-[#2A2C34] disabled:cursor-wait disabled:opacity-60';
const Problem = ({ children }: { children: string }) => (
  <p role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-bold text-red-700">{children}</p>
);

/** First sign-in with a password someone else created. */
export const ChoosePasswordStep: React.FC<{ step: Pending<'choose-password'>; onResult: (r: LoginResult) => void }> = ({ step, onResult }) => {
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (password.length < MIN_PASSWORD_LENGTH) return setError(`You typed ${password.length} characters. Use at least ${MIN_PASSWORD_LENGTH}.`);
    if (password === step.currentPassword) return setError('Choose a password different from the one you were given.');
    if (password !== again) return setError('The two passwords do not match.');
    setError(null);
    setBusy(true);
    const result = await choosePassword(step.pending, step.currentPassword, password);
    setBusy(false);
    if (!result.ok && 'message' in result) setError(result.message);
    else onResult(result);
  };

  const field = (label: string, value: string, set: (v: string) => void) => (
    <label className="block">
      <span className="mb-2 block text-sm font-bold">{label}</span>
      <input
        className="w-full rounded-2xl border border-border px-4 py-3 text-sm outline-none focus:border-rose-400 focus:ring-4 focus:ring-rose-100"
        type={show ? 'text' : 'password'}
        autoComplete="new-password"
        required
        value={value}
        onChange={(e) => { set(e.target.value); setError(null); }}
      />
    </label>
  );

  return (
    <>
      <h2 className="text-3xl font-black tracking-tight">Choose your password</h2>
      <p className="mt-3 text-sm leading-6 text-ink-2">Use at least {MIN_PASSWORD_LENGTH} characters. Only you will know it.</p>
      <form onSubmit={submit} className="mt-9 space-y-5">
        <div>
          {field('New password', password, setPassword)}
          {password && (
            <p className={`mt-2 text-xs font-bold ${password.length >= MIN_PASSWORD_LENGTH ? 'text-emerald-700' : 'text-ink-2'}`}>
              {password.length >= MIN_PASSWORD_LENGTH ? 'Long enough' : `${password.length} of ${MIN_PASSWORD_LENGTH} characters`}
            </p>
          )}
        </div>
        {field('New password again', again, setAgain)}
        <label className="flex items-center gap-2 text-sm font-bold">
          <input type="checkbox" className="h-4 w-4" checked={show} onChange={(e) => setShow(e.target.checked)} />
          Show password
        </label>
        {error && <Problem>{error}</Problem>}
        <button className={buttonClass} type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save and continue'}</button>
      </form>
    </>
  );
};

/** For people who work at more than one store. */
export const ChooseStoreStep: React.FC<{ step: Pending<'choose-store'>; onResult: (r: LoginResult) => void }> = ({ step, onResult }) => {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <>
      <h2 className="text-3xl font-black tracking-tight">Which store?</h2>
      <p className="mt-3 text-sm leading-6 text-ink-2">Sign in again to switch to another one.</p>
      <ul className="mt-9 divide-y divide-border border-y border-border">
        {step.pending.shops.map((shop) => (
          <li key={shop.shop_id}>
            <button
              type="button"
              disabled={busy}
              className="min-h-14 w-full py-3 text-left font-bold hover:bg-rose-50 disabled:opacity-60"
              onClick={async () => {
                setError(null);
                setBusy(true);
                const result = await chooseStore(step.pending, shop);
                setBusy(false);
                if (!result.ok && 'message' in result) setError(result.message);
                else onResult(result);
              }}
            >
              {shop.shop_name}
            </button>
          </li>
        ))}
      </ul>
      {error && <div className="mt-5"><Problem>{error}</Problem></div>}
    </>
  );
};
