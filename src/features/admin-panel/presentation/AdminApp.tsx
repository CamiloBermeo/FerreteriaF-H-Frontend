import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { FerroAdminStoreProvider, useFerroAdminStore } from '../application/FerroAdminStore';
import type { AdminView } from '../domain/types';
import { AdminLayout } from './AdminLayout';
import { DashboardView } from './DashboardView';
import { ProductsAdminView } from './ProductsAdminView';
import { OrdersAdminView } from './OrdersAdminView';
import { AdminProfileView } from './AdminProfileView';
import { AdminSettingsView } from './AdminSettingsView';
import { ApiError, getSession, mutationRequest, onSessionExpired, resetCsrfToken } from '../../shared/data/api';
import { AdminSessionContext } from '../application/adminSession';
import type { SessionDto } from '../../shared/data/api';

const pathToView: Record<string, AdminView> = {
  '/panel/dashboard': 'dashboard',
  '/panel/products': 'products',
  '/panel/orders': 'orders',
  '/panel/profile': 'profile',
  '/panel/settings': 'settings',
};

function viewForPath(): AdminView {
  if (window.location.pathname === '/panel') return 'dashboard';
  return pathToView[window.location.pathname] ?? 'dashboard';
}

const REPLACED_SESSION = 'En este navegador se inició sesión con otra cuenta (por ejemplo, un cliente en otra pestaña), así que cerramos el panel. Ingresa de nuevo como administrador.';
const ENDED_SESSION = 'Tu sesión de administrador terminó. Ingresa de nuevo.';

function AdminLoginGate({ children }: { children: (logout: () => Promise<void>) => ReactNode }) {
  const [session, setSession] = useState<SessionDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [pending, setPending] = useState(false);

  async function checkSession() {
    setLoading(true);
    setError('');
    try {
      const next = await getSession();
      setSession(next.authenticated && next.user?.role === 'ADMINISTRADOR'
        ? next
        : { authenticated: false, user: null });
    } catch (requestError) {
      setSession({ authenticated: false, user: null });
      setError(requestError instanceof Error ? requestError.message : 'No fue posible verificar la sesión.');
    } finally {
      setLoading(false);
    }
  }

  /** La cookie es la misma de la tienda: otra pestaña puede haber cambiado la cuenta. */
  async function verifyAdmin(): Promise<boolean> {
    let notice = ENDED_SESSION;
    try {
      const next = await getSession();
      if (next.authenticated && next.user?.role === 'ADMINISTRADOR') return true;
      if (next.authenticated) notice = REPLACED_SESSION;
    } catch (requestError) {
      // Sin conexión no se cierra el panel, pero tampoco se aplica lo recibido.
      if (!(requestError instanceof ApiError && requestError.statusCode === 401)) return false;
    }
    setSession({ authenticated: false, user: null });
    setError(notice);
    return false;
  }

  const signedIn = Boolean(session?.authenticated);

  useEffect(() => {
    if (!signedIn) return;
    const check = () => { if (document.visibilityState !== 'hidden') void verifyAdmin(); };
    window.addEventListener('focus', check);
    document.addEventListener('visibilitychange', check);
    return () => {
      window.removeEventListener('focus', check);
      document.removeEventListener('visibilitychange', check);
    };
  }, [signedIn]);

  useEffect(() => {
    void checkSession();
    return onSessionExpired(() => setSession({ authenticated: false, user: null }));
  }, []);

  /** Revoca el refresh token en el servidor; si falla, la sesión sigue abierta y se avisa. */
  async function logout() {
    await mutationRequest<void>('/auth/logout', 'POST');
    resetCsrfToken();
    setError('');
    setSession({ authenticated: false, user: null });
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setError('');
    try {
      await mutationRequest<void>('/auth/login', 'POST', { email, password });
      resetCsrfToken();
      // No se conserva en el formulario que reaparece al cerrar o expirar la sesión.
      setPassword('');
      await checkSession();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'No fue posible iniciar sesión.');
    } finally {
      setPending(false);
    }
  }

  if (loading) return <main className="admin-login-page" aria-busy="true"><p role="status">Verificando acceso administrativo…</p></main>;
  if (!session?.authenticated) return (
    <main className="admin-login-page">
      <form className="admin-login-card" onSubmit={submit}>
        <p className="eyebrow">FERRO · ADMINISTRACIÓN</p>
        <h1>Acceso al panel</h1>
        <label>Correo electrónico<input autoComplete="email" name="email" onChange={(event) => setEmail(event.target.value)} required type="email" value={email} /></label>
        <label>Contraseña<input autoComplete="current-password" name="password" onChange={(event) => setPassword(event.target.value)} required type="password" value={password} /></label>
        {error && <p className="admin-form-error" role="alert">{error}</p>}
        <button className="admin-primary-button" disabled={pending} type="submit">{pending ? 'Ingresando…' : 'Ingresar'}</button>
      </form>
    </main>
  );
  return <AdminSessionContext.Provider value={verifyAdmin}>{children(logout)}</AdminSessionContext.Provider>;
}

function AdminAppContent({ onLogout }: { onLogout: () => Promise<void> }) {
  const [view, setView] = useState<AdminView>(() => viewForPath());
  const { loading, error, reload } = useFerroAdminStore();

  useEffect(() => {
    function syncView() {
      setView(viewForPath());
    }

    window.addEventListener('popstate', syncView);
    return () => window.removeEventListener('popstate', syncView);
  }, []);

  function changeView(nextView: AdminView) {
    setView(nextView);
    const nextPath = nextView === 'dashboard' ? '/panel/dashboard' : `/panel/${nextView}`;
    window.history.pushState({}, '', nextPath);
  }

  return (
    <AdminLayout view={view} onLogout={onLogout} onViewChange={changeView}>
      {loading && <p className="admin-api-state" role="status">Cargando datos del panel…</p>}
      {error && <div className="admin-api-state" role="alert"><p>{error}</p><button className="admin-secondary-button" onClick={reload} type="button">Reintentar</button></div>}
      {view === 'dashboard' && <DashboardView onViewChange={changeView} />}
      {view === 'products' && <ProductsAdminView />}
      {view === 'orders' && <OrdersAdminView />}
      {view === 'profile' && <AdminProfileView />}
      {view === 'settings' && <AdminSettingsView />}
    </AdminLayout>
  );
}

export function AdminApp() {
  return (
    <AdminLoginGate>
      {(logout) => (
        <FerroAdminStoreProvider>
          <AdminAppContent onLogout={logout} />
        </FerroAdminStoreProvider>
      )}
    </AdminLoginGate>
  );
}
