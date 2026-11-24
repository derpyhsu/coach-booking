import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import * as API from './api';
import { useI18n } from './i18n';
import { unregisterDevice } from './push';

type State =
  | { status: 'loading' }
  | { status: 'signedOut' }
  | { status: 'signedIn'; me: API.Me };

type Ctx = {
  state: State;
  me: API.Me | null;
  signIn: (provider: 'google' | 'line' | 'dev', idToken: string) => Promise<void>;
  onboard: (displayName: string, role: API.Role) => Promise<void>;
  reloadMe: () => Promise<void>;
  signOut: () => Promise<void>;
  /** Deletes the account on the server, then forgets it on this phone. */
  deleteAccount: () => Promise<void>;
};

const SessionContext = createContext<Ctx | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>({ status: 'loading' });
  const { locale, setLocale } = useI18n();

  const reloadMe = useCallback(async () => {
    try {
      const me = await API.api<API.Me>('GET', '/v1/me');
      setState({ status: 'signedIn', me });
      setLocale(me.locale);
    } catch (e) {
      if (e instanceof API.ApiError && e.status === 401) setState({ status: 'signedOut' });
      else throw e;
    }
  }, [setLocale]);

  useEffect(() => {
    API.setSignedOutHandler(() => setState({ status: 'signedOut' }));
    (async () => {
      if (!(await API.loadTokens())) {
        setState({ status: 'signedOut' });
        return;
      }
      try {
        await reloadMe();
      } catch {
        // server unreachable: show login rather than a blank screen
        setState({ status: 'signedOut' });
      }
    })();
  }, [reloadMe]);

  const value = useMemo<Ctx>(
    () => ({
      state,
      me: state.status === 'signedIn' ? state.me : null,
      reloadMe,
      signIn: async (provider, idToken) => {
        await API.signIn(provider, idToken);
        await reloadMe();
      },
      onboard: async (displayName, role) => {
        await API.api('POST', '/v1/me/onboarding', { display_name: displayName, role, locale });
        await reloadMe();
      },
      signOut: async () => {
        await unregisterDevice();
        await API.signOut();
        setState({ status: 'signedOut' });
      },
      deleteAccount: async () => {
        // the server drops this phone's push token itself; forget it here too
        await unregisterDevice();
        await API.api('DELETE', '/v1/me', { confirm: 'delete' });
        await API.clearTokens();
        setState({ status: 'signedOut' });
      },
    }),
    [state, reloadMe, locale],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const c = useContext(SessionContext);
  if (!c) throw new Error('useSession outside SessionProvider');
  return c;
}

/** The signed-in, onboarded user. Only use inside the main app screens. */
export function useMe(): API.Me & { role: API.Role } {
  const { me } = useSession();
  if (!me?.role) throw new Error('useMe before onboarding');
  return me as API.Me & { role: API.Role };
}
