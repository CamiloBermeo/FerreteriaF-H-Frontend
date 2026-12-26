import { Bell, ChevronLeft, LayoutDashboard, LogOut, Menu, Package, Settings, ShoppingBag, UserRound } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import type { AdminView } from '../domain/types';
import { useFerroAdminStore } from '../application/FerroAdminStore';
import { isLowStock } from '../domain/utilities';

const navigation: Array<{ id: AdminView; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'products', label: 'Productos', icon: Package },
  { id: 'orders', label: 'Pedidos', icon: ShoppingBag },
  { id: 'profile', label: 'Perfil', icon: UserRound },
  { id: 'settings', label: 'Configuración', icon: Settings },
];

const titles: Record<AdminView, string> = {
  dashboard: 'Dashboard',
  products: 'Productos',
  orders: 'Pedidos',
  profile: 'Perfil',
  settings: 'Configuración',
};

interface AdminLayoutProps {
  view: AdminView;
  onViewChange: (view: AdminView) => void;
  onLogout: () => Promise<void>;
  children: ReactNode;
}

export function AdminLayout({ view, onViewChange, onLogout, children }: AdminLayoutProps) {
  const [logoutError, setLogoutError] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);
  const { snapshot, pendingPayments, setOrderFilter } = useFerroAdminStore();
  const [noticesOpen, setNoticesOpen] = useState(false);
  const noticesRef = useRef<HTMLDivElement>(null);
  const lowStockCount = snapshot.products.filter((product) =>
    snapshot.settings.lowStockAlertsEnabled
    && isLowStock(product, snapshot.settings.lowStockThreshold),
  ).length;

  useEffect(() => {
    if (!noticesOpen) return;
    function close(event: MouseEvent | KeyboardEvent) {
      if (event instanceof KeyboardEvent) {
        if (event.key !== 'Escape') return;
        noticesRef.current?.querySelector('button')?.focus();
      } else if (noticesRef.current?.contains(event.target as Node)) return;
      setNoticesOpen(false);
    }
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [noticesOpen]);

  useLayoutEffect(() => {
    if (contentRef.current) contentRef.current.scrollTop = 0;
  }, [view]);

  useEffect(() => {
    const content = contentRef.current;
    if (!drawerOpen || !content) return;
    content.style.overflow = 'hidden';
    // Mismo corte que el drawer en styles.css: al pasar a escritorio se cierra y libera el scroll.
    const compactViewport = window.matchMedia?.('(max-width: 980px)');
    function closeOnDesktop(event: MediaQueryListEvent) {
      if (!event.matches) setDrawerOpen(false);
    }
    compactViewport?.addEventListener('change', closeOnDesktop);
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') setDrawerOpen(false);
    }
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      content.style.overflow = '';
      compactViewport?.removeEventListener('change', closeOnDesktop);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [drawerOpen]);

  function navigate(nextView: AdminView) {
    onViewChange(nextView);
    setDrawerOpen(false);
  }

  const sidebar = (
    <aside className="admin-sidebar">
      <div className="admin-brand">
        <span aria-hidden="true" className="admin-brand-mark">F</span>
        <div><strong>FERRO.</strong><small>FERRETERÍA · ADMIN</small></div>
      </div>
      <nav aria-label="Navegación administrativa" className="admin-nav">
        {navigation.map((item) => {
          const Icon = item.icon;
          return (
            <button
              aria-current={view === item.id ? 'page' : undefined}
              className={view === item.id ? 'is-active' : ''}
              key={item.id}
              onClick={() => navigate(item.id)}
              type="button"
            >
              <Icon aria-hidden="true" size={19} />
              <span>{item.label}</span>
              {item.id === 'orders' && pendingPayments > 0 && (
                <span className="admin-nav-badge">
                  <span className="visually-hidden">, </span>{pendingPayments}<span className="visually-hidden"> pagos por verificar</span>
                </span>
              )}
            </button>
          );
        })}
      </nav>
      <button className="admin-back-link" onClick={() => window.location.assign('/')} type="button">
        <ChevronLeft aria-hidden="true" size={18} /> Ir a la tienda
      </button>
      <button
        className="admin-back-link"
        onClick={() => {
          setLogoutError('');
          onLogout().catch(() => setLogoutError('No fue posible cerrar la sesión. Intenta de nuevo.'));
        }}
        type="button"
      >
        <LogOut aria-hidden="true" size={18} /> Cerrar sesión
      </button>
      {logoutError && <p className="admin-form-error" role="alert">{logoutError}</p>}
    </aside>
  );

  return (
    <div className="admin-shell">
      {sidebar}
      {drawerOpen && (
        <div className="admin-mobile-drawer-layer">
          <button aria-label="Cerrar navegación" className="admin-drawer-overlay" onClick={() => setDrawerOpen(false)} type="button" />
          <div className="admin-mobile-drawer">{sidebar}</div>
        </div>
      )}
      <main className="admin-main">
        <header className="admin-topbar">
          <button aria-label="Abrir navegación" className="admin-menu-button" onClick={() => setDrawerOpen(true)} type="button">
            <Menu aria-hidden="true" size={20} />
          </button>
          <div>
            <p>FERRO · PANEL DE ADMINISTRACIÓN</p>
            <h1>{titles[view]}</h1>
          </div>
          <label className="admin-search">
            <span className="visually-hidden">Búsqueda rápida</span>
            <input aria-label="Búsqueda rápida" placeholder="Buscar..." type="search" />
          </label>
          <div className="admin-notices" ref={noticesRef}>
            <button
              aria-expanded={noticesOpen}
              aria-label={`Notificaciones: ${pendingPayments} pagos por verificar, ${lowStockCount} alertas de stock bajo`}
              className="admin-notification"
              onClick={() => setNoticesOpen((open) => !open)}
              type="button"
            >
              <Bell aria-hidden="true" size={19} />
              {pendingPayments + lowStockCount > 0 && <span>{pendingPayments + lowStockCount}</span>}
            </button>
            {noticesOpen && (
              <div className="admin-notices-panel">
                <button
                  onClick={() => {
                    setOrderFilter('pending-payment');
                    setNoticesOpen(false);
                    navigate('orders');
                  }}
                  type="button"
                >
                  {pendingPayments} {pendingPayments === 1 ? 'transferencia por verificar' : 'transferencias por verificar'}
                </button>
                <button onClick={() => { setNoticesOpen(false); navigate('dashboard'); }} type="button">
                  {lowStockCount} alertas de stock bajo
                </button>
              </div>
            )}
          </div>
          <button aria-label="Abrir perfil" className="admin-avatar" onClick={() => navigate('profile')} type="button">
            {snapshot.profile.avatarInitials}
          </button>
        </header>
        <div className="admin-content" ref={contentRef}>{children}</div>
      </main>
    </div>
  );
}
