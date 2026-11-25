import { getItem, removeItem, setItem } from './storage';

// Where the server runs. Set EXPO_PUBLIC_API_URL in app/.env to change it.
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8080').replace(/\/$/, '');

// Release builds must talk to the server over HTTPS; tokens would otherwise travel in clear text.
if (!__DEV__ && !API_URL.startsWith('https://')) {
  throw new Error('EXPO_PUBLIC_API_URL must be an https:// URL in release builds');
}

export type Role = 'provider' | 'client';
export type Locale = 'zh-TW' | 'en';

export type Me = { id: number; display_name: string; role: Role | null; locale: Locale };

export type BookingStatus =
  | 'pending_approval'
  | 'booked'
  | 'cancel_requested'
  | 'provider_cancelled_unacked'
  | 'cancelled'
  | 'completed';

export type BookingAction =
  | 'approve'
  | 'reject'
  | 'cancel'
  | 'approve_cancel_request'
  | 'reject_cancel_request'
  | 'ack';

export type FeedbackMessage = { from_team: boolean; body: string; created_at: string };
export type FeedbackThread = {
  id: number;
  kind: 'feedback' | 'deletion_request';
  status: 'open' | 'closed';
  /** we answered and they have not looked yet */
  unread: boolean;
  created_at: string;
  updated_at: string;
  messages: FeedbackMessage[];
};

export type Booking = {
  id: number;
  slot_id: number;
  start_at: string;
  end_at: string;
  location: string | null;
  status: BookingStatus;
  cancel_reason: string | null;
  provider_id: number;
  provider_name: string;
  provider_title: string;
  client_id: number;
  client_name: string;
  allowed_actions: BookingAction[];
  is_late_cancel: boolean;
};

export type Slot = {
  id: number;
  start_at: string;
  end_at: string;
  location: string | null;
  available: boolean;
  // provider view
  status?: 'open' | 'held' | 'booked' | 'closed';
  client_name?: string | null;
  booking_id?: number | null;
  // client view
  mine?: boolean;
  /** the coach of another class I already have at this time */
  conflict_with?: string;
};

export type Pairing = {
  id: number;
  user_id: number;
  display_name: string;
  /** null when the coach doesn't track class credits */
  credits_left: number | null;
  cancel_cutoff_hours?: number;
  require_approval?: boolean;
};

export type CreditEntry = {
  kind: 'set' | 'adjust' | 'class' | 'off';
  delta: number;
  balance: number | null;
  note: string | null;
  /** the class that used it (kind = class) */
  class_at: string | null;
  created_at: string;
};
export type Credits = { credits_left: number | null; entries: CreditEntry[] };
export type InviteOwner = { user_id: number; display_name: string; role: Role };

export type ProviderSettings = {
  title: string;
  require_approval: boolean;
  cancel_cutoff_hours: number;
  horizon_days: number;
  timezone: string;
};

export type Template = {
  id: number;
  weekday: number; // 0 = Sunday
  start_time: string;
  end_time: string;
  slot_minutes: number;
  location: string | null;
};

export type Today = {
  date: string;
  action_needed: Booking[];
  today: Booking[];
  next: Booking | null;
  /** the next few classes after today */
  upcoming: Booking[];
};

export type MonthCount = { month: string; count: number };

type Tokens = { access_token: string; refresh_token: string; needs_onboarding?: boolean };

/** An error from the server; `code` maps to a translated message. */
export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
  ) {
    super(code);
  }
}

const ACCESS = 'access_token';
const REFRESH = 'refresh_token';
let access: string | null = null;
let onSignedOut: (() => void) | null = null;

/** Called when the refresh token stops working, so the app returns to login. */
export function setSignedOutHandler(fn: () => void) {
  onSignedOut = fn;
}

export async function loadTokens(): Promise<boolean> {
  access = await getItem(ACCESS);
  return access !== null || (await getItem(REFRESH)) !== null;
}

async function saveTokens(t: Tokens) {
  access = t.access_token;
  await setItem(ACCESS, t.access_token);
  await setItem(REFRESH, t.refresh_token);
}

export async function clearTokens() {
  access = null;
  await removeItem(ACCESS);
  await removeItem(REFRESH);
}

async function raw(method: string, path: string, body?: unknown, token?: string | null): Promise<Response> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  try {
    return await fetch(API_URL + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'network');
  }
}

let refreshing: Promise<boolean> | null = null;

async function refreshAccess(): Promise<boolean> {
  // one refresh at a time; parallel 401s wait for the same one
  refreshing ??= (async () => {
    const rt = await getItem(REFRESH);
    if (!rt) return false;
    const res = await raw('POST', '/v1/auth/refresh', { refresh_token: rt });
    if (!res.ok) return false;
    await saveTokens(await res.json());
    return true;
  })().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

async function parse<T>(res: Response): Promise<T> {
  if (res.status === 204) return undefined as T;
  if (!res.ok) {
    let code = 'internal';
    try {
      code = (await res.json()).error ?? code;
    } catch {}
    throw new ApiError(res.status, code);
  }
  return res.json();
}

/** Calls the API as the signed-in user, refreshing the access token when needed. */
export async function api<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res = await raw(method, path, body, access);
  if (res.status === 401) {
    if (await refreshAccess()) {
      res = await raw(method, path, body, access);
    } else {
      await clearTokens();
      onSignedOut?.();
    }
  }
  return parse<T>(res);
}

/** Sign in with an identity token (Google, LINE) or a dev token. */
export async function signIn(provider: 'google' | 'line' | 'dev', idToken: string): Promise<Tokens> {
  const t = await parse<Tokens>(await raw('POST', `/v1/auth/${provider}`, { id_token: idToken }));
  await saveTokens(t);
  return t;
}

export async function signOut() {
  const rt = await getItem(REFRESH);
  if (rt) {
    await raw('POST', '/v1/auth/logout', { refresh_token: rt }).catch(() => {});
  }
  await clearTokens();
}

/** The API path segment for an action, e.g. approve_cancel_request → approve-cancel-request. */
export function actionPath(a: BookingAction) {
  return a.replace(/_/g, '-');
}
