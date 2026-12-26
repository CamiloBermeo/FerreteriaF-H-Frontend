import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CustomerHomepage } from '../../customer-homepage/presentation/CustomerHomepage';
import { AuthProvider } from '../../shared/application/AuthContext';
import { resetCsrfToken } from '../../shared/data/api';
import { PENDING_PAYMENTS_POLL_MS } from '../application/FerroAdminStore';
import { AdminApp } from './AdminApp';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const page = (items: unknown[]) => json({ items, pagination: { page: 1, limit: 100, total: items.length, totalPages: 1 } });

// Forma real de la API: /categories sin código; el código llega en cada producto.
const categories = [{ id: '1', name: 'Herramientas' }, { id: '7', name: 'Jardín y exteriores' }];
const hose = {
  id: '30', name: 'Manguera', categoryId: 'jardin', category: { id: '7', name: 'Jardín y exteriores' },
  priceCop: 1000, stock: 4, images: [] as unknown[],
};

function serveCatalog() {
  const state = { saved: [] as Array<Record<string, unknown>>, queries: [] as string[] };
  const fallback = globalThis.fetch;
  vi.stubGlobal('fetch', async (input: string, init?: RequestInit) => {
    const url = new URL(input, window.location.origin);
    if (url.pathname === '/api/categories') return json({ items: categories });
    if (url.pathname === '/api/products') {
      state.queries.push(url.searchParams.get('category') ?? '');
      return page([hose]);
    }
    if (url.pathname === '/api/products/30' && init?.method === 'PUT') {
      state.saved.push(JSON.parse(String(init.body)) as Record<string, unknown>);
      return json(hose);
    }
    return fallback(input, init);
  });
  return state;
}

describe('categorías e imágenes según la API', () => {
  beforeEach(() => {
    localStorage.clear();
    resetCsrfToken();
  });

  it('editar un producto conserva su categoría y no envía la imagen de relleno', async () => {
    window.history.pushState({}, '', '/panel/products');
    const state = serveCatalog();
    const user = userEvent.setup();
    render(<AdminApp />);

    await user.click(await screen.findByRole('button', { name: 'Editar Manguera' }));
    const drawer = screen.getByRole('dialog', { name: 'Editar producto' });
    const select = within(drawer).getByRole('combobox', { name: 'Categoría' });
    expect(select).toHaveValue('jardin');
    expect(within(select).getByRole('option', { name: 'Jardín y exteriores' })).toHaveValue('jardin');
    expect(within(drawer).getByRole('textbox', { name: 'URL o ruta de imagen' })).toHaveValue('');
    await user.click(within(drawer).getByRole('button', { name: 'Guardar producto' }));
    await screen.findByText('Producto actualizado correctamente.');
    expect(state.saved[0]).toMatchObject({ categoryId: 'jardin', images: [] });
    expect(screen.getByRole('cell', { name: 'Jardín y exteriores' })).toBeInTheDocument();
  }, 15000);

  it('la tienda filtra por el código de la categoría', async () => {
    window.history.pushState({}, '', '/');
    const state = serveCatalog();
    const user = userEvent.setup();
    render(<AuthProvider><CustomerHomepage /></AuthProvider>);
    await screen.findByRole('heading', { name: 'Manguera', level: 3 });
    await user.click(screen.getByRole('button', { name: 'Todas las categorías' }));
    await user.click(await screen.findByRole('menuitemradio', { name: 'Jardín y exteriores' }));
    await vi.waitFor(() => expect(state.queries).toContain('jardin'));
  });
});

describe('el panel exige que la sesión siga siendo de administrador', () => {
  beforeEach(() => {
    resetCsrfToken();
    window.history.pushState({}, '', '/panel/orders');
  });

  function serveSession() {
    const state = { role: 'ADMINISTRADOR' };
    const fallback = globalThis.fetch;
    vi.stubGlobal('fetch', async (input: string, init?: RequestInit) => {
      const url = new URL(input, window.location.origin);
      if (url.pathname === '/api/auth/session') return json({ authenticated: true, user: { id: '1', email: 'x@test.local', role: state.role } });
      if (url.pathname === '/api/orders' && state.role === 'CLIENTE') {
        return page([{ id: '55', status: 'NEW', createdAtIso: '2026-12-25T10:00:00.000Z', customer: { name: 'Cliente Filtrado', email: 'filtrado@test.local' }, items: [], history: [], paymentStatus: 'PENDING_REVIEW' }]);
      }
      return fallback(input, init);
    });
    return state;
  }

  it('lo detecta en el sondeo, sin mostrar los pedidos del cliente', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const state = serveSession();
    render(<AdminApp />);
    await screen.findByText('carlos@example.com', undefined, { timeout: 5000 });
    state.role = 'CLIENTE';
    await act(async () => { await vi.advanceTimersByTimeAsync(PENDING_PAYMENTS_POLL_MS); });
    expect(await screen.findByRole('alert')).toHaveTextContent(/otra cuenta/);
    expect(screen.getByRole('heading', { name: 'Acceso al panel' })).toBeInTheDocument();
    expect(screen.queryByText('filtrado@test.local')).not.toBeInTheDocument();
    vi.useRealTimers();
  });

  it('lo detecta al recuperar el foco', async () => {
    const state = serveSession();
    render(<AdminApp />);
    await screen.findByText('carlos@example.com', undefined, { timeout: 5000 });
    state.role = 'CLIENTE';
    act(() => { window.dispatchEvent(new Event('focus')); });
    expect(await screen.findByRole('alert')).toHaveTextContent(/otra cuenta/);
    expect(screen.queryByText('carlos@example.com')).not.toBeInTheDocument();
  });
});
