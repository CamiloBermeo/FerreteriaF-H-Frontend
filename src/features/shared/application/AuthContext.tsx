import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ApiError, getSession, mutationRequest, onSessionExpired, resetCsrfToken, type ApiUserDto } from '../data/api';
import { clearCheckoutAttempt, keepCheckoutAttemptOf } from '../data/checkoutAttempt';

export type AuthMode = 'login' | 'register';

interface AuthContextValue {
  authenticated: boolean;
  /** Solo durante la comprobación inicial o un reintento manual. */
  loading: boolean;
  error: string;
  user: ApiUserDto | null;
  refreshSession: () => Promise<void>;
  retrySession: () => void;
  customerLogin: (email: string, password: string) => Promise<void>;
  customerRegister: (email: string, password: string, fullName: string, phone: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [user, setUser] = useState<ApiUserDto | null>(null);

  async function refreshSession() {
    setError('');
    try {
      const session = await getSession();
      if (session.authenticated && session.user) keepCheckoutAttemptOf(`${session.user.role ?? 'CLIENTE'}:${session.user.id}`);
      // La sesión administrativa no habilita la cuenta de cliente.
      setUser(session.authenticated && session.user?.role !== 'ADMINISTRADOR' ? session.user : null);
    } catch (requestError) {
      setUser(null);
      if (!(requestError instanceof ApiError && requestError.statusCode === 401)) {
        setError(requestError instanceof Error ? requestError.message : 'No fue posible restaurar la sesión.');
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refreshSession();
    return onSessionExpired(() => setUser(null));
  }, []);

  async function customerLogin(email: string, password: string) {
    await mutationRequest<ApiUserDto>('/auth/customer/login', 'POST', { email, password });
    await refreshSession();
  }

  async function customerRegister(email: string, password: string, fullName: string, phone: string) {
    await mutationRequest<ApiUserDto>('/auth/customer/register', 'POST', { email, password, fullName, phone });
    await refreshSession();
  }

  async function logout() {
    await mutationRequest<void>('/auth/logout', 'POST');
    resetCsrfToken();
    clearCheckoutAttempt();
    setUser(null);
  }

  const value = useMemo(() => ({
    authenticated: user !== null,
    loading,
    error,
    user,
    refreshSession,
    retrySession: () => {
      setLoading(true);
      void refreshSession();
    },
    customerLogin,
    customerRegister,
    logout,
  }), [loading, error, user]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('AuthProvider no está disponible.');
  return context;
}
