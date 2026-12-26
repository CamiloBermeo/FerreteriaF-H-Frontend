import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../../shared/application/AuthContext';
import { resetCsrfToken } from '../../shared/data/api';
import { products } from '../data/sampleCatalog';
import { CustomerHomepage } from './CustomerHomepage';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);

type Override = (url: URL, init: RequestInit | undefined) => Response | undefined;

/** Sobrescribe solo las rutas indicadas; el resto usa la API simulada de setup.ts. */
function override(handler: Override) {
  const fallback = globalThis.fetch;
  vi.stubGlobal('fetch', async (input: string, init?: RequestInit) => {
    const url = new URL(input, window.location.origin);
    return handler(url, init) ?? fallback(input, init);
  });
}

function signedIn(extra: Override = () => undefined) {
  override((url, init) => extra(url, init) ?? (url.pathname === '/api/auth/session'
    ? json({ authenticated: true, user: { id: '2', email: 'ana@test.local', role: 'CLIENTE' } })
    : url.pathname === '/api/customer/profile' && !init?.method
      ? json({ fullName: 'Ana Pérez', email: 'ana@test.local', phone: '3001234567', address: 'Calle 1 # 2-3', city: 'Bogotá' })
      : undefined));
}

const renderStore = () => render(<AuthProvider><CustomerHomepage /></AuthProvider>);
const storedCart = () => JSON.parse(localStorage.getItem('ferro-cart-draft-v1') ?? '{}') as Record<string, number>;

describe('flujos de la tienda', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    resetCsrfToken();
    window.history.pushState({}, '', '/');
  });

  it('carga por bloques, conserva lo visible si falla y permite reintentar', async () => {
    const many = Array.from({ length: 15 }, (_, index) => ({ ...products[1]!, id: String(index + 1), name: `Producto ${index + 1}` }));
    let failures = 1;
    override((url) => {
      if (url.pathname !== '/api/products') return undefined;
      const page = Number(url.searchParams.get('page'));
      if (page === 2 && failures-- > 0) return json({ message: 'Falló el bloque' }, 500);
      return json({ items: many.slice((page - 1) * 12, page * 12), pagination: { page, limit: 12, total: 15, totalPages: 2 } });
    });
    const user = userEvent.setup();
    renderStore();

    await user.click(await screen.findByRole('button', { name: 'Cargar más productos' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Falló el bloque');
    expect(screen.getByRole('heading', { name: 'Producto 1' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByRole('heading', { name: 'Producto 15' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cargar más productos' })).not.toBeInTheDocument();
  });

  it('mantiene las líneas del carrito al filtrar y marca el acceso activo', async () => {
    const user = userEvent.setup();
    renderStore();
    await user.click(await screen.findByRole('button', { name: 'Añadir Juego de destornilladores x6 al carrito' }));
    const link = screen.getByRole('link', { name: 'Últimas unidades' });
    await user.click(link);
    expect(link).toHaveAttribute('aria-current', 'true');
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Añadir Juego de destornilladores x6 al carrito' })).not.toBeInTheDocument());

    await user.click(screen.getByRole('button', { name: 'Abrir carrito, 1 unidad' }));
    expect(within(screen.getByRole('dialog')).getByRole('group', { name: 'Cantidad de Juego de destornilladores x6' })).toHaveTextContent('1');
  });

  it('no permite superar las existencias y avisa si el stock bajó', async () => {
    localStorage.setItem('ferro-cart-draft-v1', JSON.stringify({ 'gafas-seguridad': 9 }));
    const user = userEvent.setup();
    renderStore();
    await user.click(screen.getByRole('button', { name: 'Abrir carrito, 9 unidades' }));
    const drawer = screen.getByRole('dialog');
    await user.click(await within(drawer).findByRole('button', { name: /Ajustar Gafas de seguridad transparentes a 2/ }));
    expect(storedCart()).toEqual({ 'gafas-seguridad': 2 });
    expect(within(drawer).getByRole('button', { name: 'Aumentar cantidad de Gafas de seguridad transparentes' })).toBeDisabled();
  });

  it('vuelve al inicio desde checkout sin vaciar el carrito', async () => {
    localStorage.setItem('ferro-cart-draft-v1', JSON.stringify({ 'cable-electrico': 1 }));
    window.history.pushState({}, '', '/checkout');
    const user = userEvent.setup();
    renderStore();
    await user.click(await screen.findByRole('button', { name: 'Volver al inicio' }));
    expect(window.location.pathname).toBe('/');
    expect(storedCart()).toEqual({ 'cable-electrico': 1 });
  });

  it('transferencia: autocompleta, valida la foto y reintenta con la misma clave', async () => {
    localStorage.setItem('ferro-cart-draft-v1', JSON.stringify({ 'cable-electrico': 2 }));
    window.history.pushState({}, '', '/checkout');
    const sent: Array<Record<string, unknown>> = [];
    signedIn((url, init) => {
      if (url.pathname !== '/api/orders' || init?.method !== 'POST') return undefined;
      sent.push(JSON.parse(String(init.body)) as Record<string, unknown>);
      return sent.length === 1 ? json({ message: 'Error temporal' }, 500) : json({ id: 7, orderNumber: 'FER-7' });
    });
    const user = userEvent.setup();
    renderStore();

    expect(await screen.findByDisplayValue('Calle 1 # 2-3')).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: /Transferencia bancaria/ }));
    await user.click(await screen.findByRole('button', { name: 'Continuar al pago' }));
    const modal = screen.getByRole('dialog', { name: 'Transfiere y sube la foto' });
    expect(within(modal).getByText('000-000000-00')).toBeInTheDocument();
    expect(within(modal).getByRole('img', { name: /no se puede escanear/ })).toBeInTheDocument();
    await user.click(within(modal).getByRole('button', { name: 'Copiar número de cuenta' }));
    expect(await within(modal).findByText('Número copiado.')).toBeInTheDocument();

    const input = within(modal).getByLabelText(/Foto de la transferencia/);
    fireEvent.change(input, { target: { files: [new File(['no es imagen'], 'x.png', { type: 'image/png' })] } });
    expect(await within(modal).findByRole('alert')).toHaveTextContent(/JPG, PNG o WEBP/);
    fireEvent.change(input, { target: { files: [new File([new Uint8Array(3 * 1024 * 1024 + 1)], 'grande.png', { type: 'image/png' })] } });
    expect(await within(modal).findByRole('alert')).toHaveTextContent(/3 MB/);
    fireEvent.change(input, { target: { files: [new File([PNG], 'pago.png', { type: 'image/png' })] } });
    await within(modal).findByRole('img', { name: 'Vista previa de pago.png' });
    expect(sent).toHaveLength(0);

    const send = within(modal).getByRole('button', { name: 'Enviar foto y crear pedido' });
    await user.click(send);
    expect(await within(modal).findByRole('alert')).toHaveTextContent('Error temporal');
    await user.click(send);
    expect(await screen.findByText('#FER-7')).toBeInTheDocument();

    expect(sent[0]).toMatchObject({ paymentMethod: 'BANK_TRANSFER', paymentProof: { mimeType: 'image/png' } });
    expect(sent[1]?.idempotencyKey).toBe(sent[0]?.idempotencyKey);
    expect(sent[0]?.idempotencyKey).toMatch(/^[0-9a-f-]{36}$/);
    expect(storedCart()).toEqual({});
  }, 15000);

  it('cerrar el modal no crea pedido', async () => {
    localStorage.setItem('ferro-cart-draft-v1', JSON.stringify({ 'cable-electrico': 1 }));
    window.history.pushState({}, '', '/checkout');
    const post = vi.fn();
    signedIn((url, init) => {
      if (url.pathname === '/api/orders' && init?.method === 'POST') post();
      return undefined;
    });
    const user = userEvent.setup();
    renderStore();
    await screen.findByDisplayValue('Bogotá');
    await user.click(screen.getByRole('radio', { name: /Transferencia/ }));
    await user.click(await screen.findByRole('button', { name: 'Continuar al pago' }));
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it('Mi perfil muestra datos personales e historial con el motivo de rechazo', async () => {
    window.history.pushState({}, '', '/mi-perfil');
    signedIn((url) => url.pathname === '/api/orders' ? json({
      items: [{
        id: 3, orderNumber: 'FER-3', status: 'CANCELLED', totalCop: 58900, createdAtIso: '2026-12-20T10:00:00.000Z',
        paymentMethod: 'BANK_TRANSFER', paymentStatus: 'REJECTED', rejectionReason: 'La foto no es legible.',
        items: [{ productId: 1, name: 'Cable', quantity: 1, unitPriceCop: 58900 }],
      }],
      pagination: { page: 1, limit: 5, total: 1, totalPages: 1 },
    }) : undefined);
    renderStore();
    expect(await screen.findByDisplayValue('Calle 1 # 2-3')).toBeInTheDocument();
    expect(await screen.findByText(/La foto no es legible/)).toBeInTheDocument();
    expect(screen.getByText('Transferencia rechazada')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cerrar sesión' })).toBeInTheDocument();
  });

  it('muestra el historial vacío y el login sin alertas al cerrar sesión', async () => {
    window.history.pushState({}, '', '/mi-perfil');
    signedIn((url) => url.pathname === '/api/orders' ? json({ items: [], pagination: { page: 1, limit: 5, total: 0, totalPages: 0 } }) : undefined);
    const user = userEvent.setup();
    renderStore();
    expect(await screen.findByRole('heading', { name: 'Todavía no tienes compras' })).toBeInTheDocument();
    await act(async () => { await user.click(screen.getByRole('button', { name: 'Cerrar sesión' })); });
    expect(await screen.findByRole('tab', { name: 'Iniciar sesión' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('un visitante con servidor que responde 401 no ve errores de sesión', async () => {
    window.history.pushState({}, '', '/mi-perfil');
    override((url) => url.pathname === '/api/auth/session' ? json({ message: 'Se requiere una sesión válida.' }, 401) : undefined);
    renderStore();
    expect(await screen.findByRole('tab', { name: 'Iniciar sesión' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('al entrar otro cliente en el checkout no quedan datos del anterior', async () => {
    localStorage.setItem('ferro-cart-draft-v1', JSON.stringify({ 'cable-electrico': 1 }));
    window.history.pushState({}, '', '/checkout');
    let account: 'ana' | 'beto' | null = 'ana';
    const profiles = {
      ana: { fullName: 'Ana Secreta', email: 'ana@test.local', phone: '3001111111', address: 'Calle Ana 1', city: 'Cali' },
      beto: { fullName: 'Beto Nuevo', email: 'beto@test.local', phone: '3002222222', address: '', city: '' },
    };
    override((url, init) => {
      const path = url.pathname.replace('/api', '');
      if (path === '/auth/session') return json({ authenticated: account !== null, user: account && { id: account, email: profiles[account].email, role: 'CLIENTE' } });
      if (path === '/customer/profile') return account ? json(profiles[account]) : json({}, 401);
      if (path === '/auth/customer/login') { account = 'beto'; return json({}); }
      // El pedido de Ana falla porque su sesión ya venció.
      if (path === '/orders' && init?.method === 'POST') { account = null; return json({ message: 'Sesión vencida' }, 401); }
      return undefined;
    });
    const user = userEvent.setup();
    renderStore();
    await screen.findByDisplayValue('Ana Secreta');
    await user.type(screen.getByLabelText(/Notas de entrega/), 'Portón de Ana');
    await user.click(screen.getByRole('button', { name: 'Confirmar pedido' }));

    await user.type(await screen.findByLabelText('Correo electrónico'), 'beto@test.local');
    expect(sessionStorage.getItem('ferro-checkout-attempt')).not.toMatch(/Ana|Calle|Portón|3001111111/);
    await user.type(screen.getByLabelText('Contraseña'), 'clave-segura-123');
    await user.click(screen.getByRole('button', { name: 'Iniciar sesión' }));

    expect(await screen.findByDisplayValue('Beto Nuevo')).toBeInTheDocument();
    expect(screen.getByLabelText('Dirección')).toHaveValue('');
    expect(screen.getByLabelText('Ciudad')).toHaveValue('');
    expect(screen.getByLabelText(/Notas de entrega/)).toHaveValue('');
    expect(screen.queryByText('ana@test.local')).not.toBeInTheDocument();
    expect(sessionStorage.getItem('ferro-checkout-attempt')).toBeNull();
  }, 15000);

  it('cerrar sesión borra el intento de compra guardado', async () => {
    sessionStorage.setItem('ferro-checkout-attempt', JSON.stringify({ owner: 'CLIENTE:2', fingerprint: 'x', key: 'k' }));
    window.history.pushState({}, '', '/mi-perfil');
    signedIn();
    const user = userEvent.setup();
    renderStore();
    const leave = await screen.findByRole('button', { name: 'Cerrar sesión' });
    expect(sessionStorage.getItem('ferro-checkout-attempt')).not.toBeNull();
    await user.click(leave);
    await screen.findByRole('tab', { name: 'Iniciar sesión' });
    expect(sessionStorage.getItem('ferro-checkout-attempt')).toBeNull();
  });
});
