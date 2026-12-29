import React, {createContext, useCallback, useContext, useEffect, useMemo, useState} from 'react';
import type {AuthUser} from '../types';

interface AuthServerStatus {
  loaded: boolean;
  adminUsesEnvPasscode: boolean;
  adminSetupNeeded: boolean;
  citizenAccountCount: number;
}

interface AuthResult {
  ok: boolean;
  error?: string;
  code?: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  status: AuthServerStatus;
  refreshStatus: () => Promise<void>;
  registerCitizen: (name: string, email: string, password: string) => Promise<AuthResult>;
  loginCitizen: (email: string, password: string) => Promise<AuthResult>;
  setupAdmin: (name: string, email: string, password: string) => Promise<AuthResult>;
  loginAdmin: (email: string, password: string) => Promise<AuthResult>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({children}: {children: React.ReactNode}) {
  // Keep auth token strictly in memory (never localStorage or sessionStorage)
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [status, setStatus] = useState<AuthServerStatus>({
    loaded: false,
    adminUsesEnvPasscode: false,
    adminSetupNeeded: false,
    citizenAccountCount: 0,
  });

  const refreshStatus = useCallback(async () => {
    try {
      const response = await fetch('/api/auth/status');
      if (!response.ok) return;
      const data = (await response.json()) as {
        adminUsesEnvPasscode?: boolean;
        adminSetupNeeded?: boolean;
        citizenAccountCount?: number;
      };
      setStatus({
        loaded: true,
        adminUsesEnvPasscode: Boolean(data.adminUsesEnvPasscode),
        adminSetupNeeded: Boolean(data.adminSetupNeeded),
        citizenAccountCount: Number(data.citizenAccountCount ?? 0),
      });
    } catch {
      setStatus((prev) => ({...prev, loaded: true}));
    }
  }, []);

  useEffect(() => {
    void refreshStatus();
  }, [refreshStatus]);

  const registerCitizen = useCallback(
    async (name: string, email: string, password: string): Promise<AuthResult> => {
      try {
        const response = await fetch('/api/auth/user/register', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({name, email, password}),
        });
        const payload = (await response.json().catch(() => ({}))) as {
          user?: AuthUser;
          token?: string;
          error?: string;
        };
        if (!response.ok || !payload.user || !payload.token) {
          return {ok: false, error: payload.error || 'Could not create account.'};
        }
        setUser(payload.user);
        setToken(payload.token);
        void refreshStatus();
        return {ok: true};
      } catch {
        return {ok: false, error: 'Unable to reach authentication server.'};
      }
    },
    [refreshStatus],
  );

  const loginCitizen = useCallback(async (email: string, password: string): Promise<AuthResult> => {
    try {
      const response = await fetch('/api/auth/user/login', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({email, password}),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        user?: AuthUser;
        token?: string;
        error?: string;
      };
      if (!response.ok || !payload.user || !payload.token) {
        return {ok: false, error: payload.error || 'Invalid email or password.'};
      }
      setUser(payload.user);
      setToken(payload.token);
      return {ok: true};
    } catch {
      return {ok: false, error: 'Unable to reach authentication server.'};
    }
  }, []);

  const setupAdmin = useCallback(
    async (name: string, email: string, password: string): Promise<AuthResult> => {
      try {
        const response = await fetch('/api/auth/admin/setup', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({name, email, password}),
        });
        const payload = (await response.json().catch(() => ({}))) as {
          user?: AuthUser;
          token?: string;
          error?: string;
        };
        if (!response.ok || !payload.user || !payload.token) {
          return {ok: false, error: payload.error || 'Could not set up administrator account.'};
        }
        setUser(payload.user);
        setToken(payload.token);
        void refreshStatus();
        return {ok: true};
      } catch {
        return {ok: false, error: 'Unable to reach authentication server.'};
      }
    },
    [refreshStatus],
  );

  const loginAdmin = useCallback(
    async (email: string, password: string): Promise<AuthResult> => {
      try {
        const response = await fetch('/api/auth/admin/login', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({email, password}),
        });
        const payload = (await response.json().catch(() => ({}))) as {
          user?: AuthUser;
          token?: string;
          error?: string;
          code?: string;
        };
        if (!response.ok || !payload.user || !payload.token) {
          return {
            ok: false,
            error: payload.error || 'Invalid administrator credentials.',
            code: payload.code,
          };
        }
        setUser(payload.user);
        setToken(payload.token);
        return {ok: true};
      } catch {
        return {ok: false, error: 'Unable to reach authentication server.'};
      }
    },
    [],
  );

  const logout = useCallback(async () => {
    const activeToken = token;
    setUser(null);
    setToken(null);
    if (activeToken) {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: {Authorization: `Bearer ${activeToken}`},
      }).catch(() => {});
    }
  }, [token]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      status,
      refreshStatus,
      registerCitizen,
      loginCitizen,
      setupAdmin,
      loginAdmin,
      logout,
    }),
    [user, token, status, refreshStatus, registerCitizen, loginCitizen, setupAdmin, loginAdmin, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
