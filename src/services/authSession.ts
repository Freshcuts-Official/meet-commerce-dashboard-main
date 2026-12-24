/**
 * Session lifecycle operations (restore / login / logout) — the only code
 * that talks to `/admin/auth/*` and drives `sessionManager` transitions.
 * Framework-agnostic so it can be tested without React.
 */
import type { UserRole } from '../types';
import { apiClient, ApiError, NETWORK_ERROR_MESSAGE } from './apiClient';
import { sessionManager, type SessionUser } from './sessionManager';

const ME_PATH = '/api/v1/admin/auth/me';
const LOGIN_PATH = '/api/v1/admin/auth/login';
/** Never leave the "checking session" splash up forever if the API hangs. */
const RESTORE_TIMEOUT_MS = 10_000;

interface RawUser {
  id?: string;
  email?: string;
  full_name?: string;
  name?: string;
  phone?: string | null;
  platform_role?: string | null;
  platformRole?: string | null;
  force_password_change?: boolean;
}

/** The one active shop assignment for a shop-staff session — `shops[0]`
 * from a login response, or `active_shop` from `/me`. Both share this
 * shape (`sanitizeAssignment` on the backend). */
interface RawShopAssignment {
  shop_id?: string;
  shop_name?: string;
  shop_role?: string;
}

/**
 * Resolves the cosmetic role label from EITHER an HQ `platform_role` OR
 * a shop-staff `shop_role` — exactly one of the two is ever present for
 * a real `/admin/auth/login` or `/admin/auth/me` response (never both,
 * never neither, for an account that can reach this dashboard at all).
 * Before this, a shop-staff session with no `platform_role` fell through
 * to a hardcoded `'HQ Admin'` default — the backend still enforced real
 * permissions per request, but the frontend rendered the full HQ nav for
 * an account that could act on none of it.
 */
export function roleLabelFromPlatformRole(
  platformRole?: string | null,
  shopRole?: string | null,
): UserRole {
  switch (platformRole) {
    case 'HQ_FINANCE':
      return 'Finance Lead';
    case 'HQ_MANAGER':
      return 'Warehouse Manager';
    case 'HQ_SUPPORT':
      return 'Governance Auditor';
  }
  if (platformRole) return 'HQ Admin';
  switch (shopRole) {
    case 'SHOP_ADMIN':
    case 'SHOP_MANAGER':
      return 'Shop Manager';
    case 'SHOP_STAFF':
    case 'SHOP_VIEWER':
      return 'Shop Staff';
  }
  // Neither claim present — should not happen for a real admin-login
  // token; err on the least-privileged real label rather than 'HQ Admin'.
  return 'Shop Staff';
}

/** `HQ_MANAGER` → `HQ Manager`, `SUPER_ADMIN` → `Super Admin`; shop roles
 * get their own human names since they don't follow the `HQ_*` shape. */
function humanizeRole(platformRole?: string | null, shopRole?: string | null): string {
  if (platformRole) {
    return platformRole
      .split('_')
      .map((word) => (word === 'HQ' ? word : word.charAt(0) + word.slice(1).toLowerCase()))
      .join(' ');
  }
  switch (shopRole) {
    case 'SHOP_ADMIN':
      return 'Shop Admin';
    case 'SHOP_MANAGER':
      return 'Shop Manager';
    case 'SHOP_STAFF':
      return 'Shop Staff';
    case 'SHOP_VIEWER':
      return 'Shop Viewer';
    default:
      return 'Store Staff';
  }
}

/** Identity comes from the server only — there are deliberately no placeholder defaults. */
export function toSessionUser(
  raw: RawUser | null | undefined,
  shopAssignment?: RawShopAssignment | null,
): SessionUser {
  const email = raw?.email ?? '';
  const platformRole = raw?.platform_role ?? raw?.platformRole ?? null;
  return {
    id: raw?.id ?? null,
    name: raw?.full_name || raw?.name || email,
    email,
    phone: raw?.phone ?? '',
    designation: humanizeRole(platformRole, shopAssignment?.shop_role ?? null),
    shopId: !platformRole ? (shopAssignment?.shop_id ?? null) : null,
    shopRole: !platformRole ? (shopAssignment?.shop_role ?? null) : null,
    shopName: !platformRole ? (shopAssignment?.shop_name ?? null) : null,
  };
}

// ── restore ────────────────────────────────────────────────────────────────

let restoreInFlight: Promise<void> | null = null;

/**
 * Startup: turn a stored token into a *verified* session (or none).
 * Safe to call repeatedly (React StrictMode double-invokes effects).
 */
export function restoreSession(): Promise<void> {
  if (sessionManager.getSnapshot().status !== 'checking') return Promise.resolve();
  if (restoreInFlight) return restoreInFlight;

  restoreInFlight = (async () => {
    try {
      const res = await apiClient.request<{ user?: RawUser; active_shop?: RawShopAssignment | null }>(
        'GET',
        ME_PATH,
        { timeoutMs: RESTORE_TIMEOUT_MS },
      );
      const user = res.data?.user;
      if (!res.success || !user) {
        sessionManager.end('expired');
        return;
      }
      const platformRole = user.platform_role ?? user.platformRole;
      const activeShop = res.data?.active_shop ?? null;
      sessionManager.confirm(
        toSessionUser(user, activeShop),
        roleLabelFromPlatformRole(platformRole, activeShop?.shop_role),
      );
    } catch (err) {
      // 401 / blocked: apiClient already ended the session and the router is
      // redirecting. Everything else (offline, timeout, 5xx, 429) says nothing
      // about the token, so it must NOT log the user out.
      if (err instanceof ApiError && err.isAuthError) return;
      sessionManager.markUnreachable(err instanceof Error ? err.message : NETWORK_ERROR_MESSAGE);
    } finally {
      restoreInFlight = null;
    }
  })();

  return restoreInFlight;
}

export function retryRestore(): Promise<void> {
  sessionManager.markChecking();
  return restoreSession();
}

// ── login / logout ─────────────────────────────────────────────────────────

interface PendingSignIn {
  token: string;
  user: RawUser;
  shops: RawShopAssignment[];
}

export type LoginResult =
  | { ok: true }
  /** Signed in with a password someone else created: they must choose their own. */
  | { ok: false; kind: 'choose-password'; currentPassword: string; pending: PendingSignIn }
  /** Works at several stores: they must pick one. */
  | { ok: false; kind: 'choose-store'; pending: PendingSignIn }
  | { ok: false; kind: 'credentials' | 'network' | 'server'; message: string };

export const MIN_PASSWORD_LENGTH = 12;

function failure(err: unknown, fallback: string): LoginResult {
  if (err instanceof ApiError) {
    if (err.isNetworkError) return { ok: false, kind: 'network', message: err.message };
    if (err.status !== null && err.status >= 500) {
      return { ok: false, kind: 'server', message: 'The server had a problem signing you in. Please try again shortly.' };
    }
    if (err.code === 'NO_ACTIVE_SHOP_ASSIGNMENTS') {
      return { ok: false, kind: 'credentials', message: 'Your sign-in is off, or your store is paused. Ask your manager.' };
    }
    return { ok: false, kind: 'credentials', message: err.message };
  }
  return { ok: false, kind: 'server', message: fallback };
}

/** Starts the session, or says what the person still has to choose. */
function finishSignIn(pending: PendingSignIn): LoginResult {
  const platformRole = pending.user.platform_role ?? pending.user.platformRole;
  if (!platformRole && pending.shops.length > 1) return { ok: false, kind: 'choose-store', pending };
  const shop = platformRole ? null : (pending.shops[0] ?? null);
  sessionManager.begin(pending.token, toSessionUser(pending.user, shop), roleLabelFromPlatformRole(platformRole, shop?.shop_role));
  return { ok: true };
}

export async function loginWithPassword(email: string, password: string): Promise<LoginResult> {
  try {
    const res = await apiClient.request<{ accessToken?: string; user?: RawUser; shops?: RawShopAssignment[] }>(
      'POST', LOGIN_PATH, { body: { email, password }, skipAuth: true });
    const token = res.data?.accessToken;
    if (!res.success || !token) {
      return { ok: false, kind: 'server', message: 'Sign-in failed. Please try again.' };
    }
    const pending = { token, user: res.data.user ?? { email }, shops: res.data.shops ?? [] };
    if (pending.user.force_password_change) {
      return { ok: false, kind: 'choose-password', currentPassword: password, pending };
    }
    return finishSignIn(pending);
  } catch (err) {
    return failure(err, 'Sign-in failed. Please try again.');
  }
}

// Both calls below run before there is a session, with the token from the
// login reply. `skipAuth` keeps a failure from being treated as a session that
// expired.

export async function choosePassword(pending: PendingSignIn, currentPassword: string, newPassword: string): Promise<LoginResult> {
  try {
    const res = await apiClient.request<{ accessToken: string }>('POST', '/api/v1/admin/auth/change-password', {
      body: { currentPassword, newPassword },
      skipAuth: true,
      headers: { Authorization: `Bearer ${pending.token}` },
    });
    return finishSignIn({ ...pending, token: res.data.accessToken });
  } catch (err) {
    return failure(err, 'Your password was not saved. Please try again.');
  }
}

export async function chooseStore(pending: PendingSignIn, shop: RawShopAssignment): Promise<LoginResult> {
  try {
    const res = await apiClient.request<{ accessToken: string }>('POST', '/api/v1/admin/auth/select-shop', {
      body: { shop_id: shop.shop_id },
      skipAuth: true,
      headers: { Authorization: `Bearer ${pending.token}` },
    });
    return finishSignIn({ ...pending, token: res.data.accessToken, shops: [shop] });
  } catch (err) {
    return failure(err, 'That store could not be opened. Please try again.');
  }
}

/**
 * Purely local, so it works offline and with an already-expired token. The
 * backend's `/admin/auth/logout` only clears cookies this SPA never receives
 * (no `credentials: 'include'`), so there is nothing server-side to call.
 */
export function logout(): void {
  sessionManager.end('signed-out');
}
