import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { resetCsrfToken } from '../../shared/data/api';
import { PENDING_PAYMENTS_POLL_MS } from '../application/FerroAdminStore';
import { AdminApp } from './AdminApp';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

function order(overrides: Record<string, unknown> = {}) {
  return {
    id: '9', status: 'NEW', createdAtIso: '2026-12-25T10:00:00.000Z',
    customer: { name: 'Ana Pérez', email: 'ana@test.local' },
    items: [{ productId: '1', name: 'Cable', quantity: 1, unitPriceCop: 58900 }],
    history: [], paymentMethod: 'BANK_TRANSFER', paymentStatus: 'PENDING_REVIEW', paymentProofUrl: '/api/orders/9/payment-proof',
    ...overrides,
  };
}

function serve(initial: ReturnType<typeof order>[], conflict = false) {
  const state = { orders: initial, decisions: [] as unknown[] };
  const fallback = globalThis.fetch;
  vi.stubGlobal('fetch', async (input: string, init?: RequestInit) => {
    const url = new URL(input, window.location.origin);
    if (url.pathname === '/api/orders') {
      const status = url.searchParams.get('paymentStatus');
      const items = state.orders.filter((item) => !status || item.paymentStatus === status);
      return json({ items, pagination: { page: 1, limit: 100, total: items.length, totalPages: 1 } });
    }
    if (url.pathname.endsWith('/payment-proof')) return new Response('x', { status: 200 });
    if (url.pathname.endsWith('/payment-decision')) {
      const body = JSON.parse(String(init?.body)) as { decision: string; reason: string };
      state.decisions.push(body);
      const approved = conflict || body.decision === 'APPROVE';
      state.orders = [order({
        paymentStatus: approved ? 'APPROVED' : 'REJECTED',
        status: approved ? 'NEW' : 'CANCELLED',
        paymentAudit: [{ action: body.decision, adminName: 'Camila', reason: body.reason, previousStatus: 'PENDING_REVIEW', newStatus: approved ? 'APPROVED' : 'REJECTED', createdAt: '2026-12-25T11:00:00.000Z' }],
      })];
      return conflict ? json({ message: 'El pago ya fue decidido.' }, 409) : json(state.orders[0]);
    }
    if (url.pathname === '/api/orders/9') return json(state.orders.find((item) => item.id === '9'));
    return fallback(input, init);
  });
  return state;
}

describe('verificación de transferencias', () => {
  beforeEach(() => {
    resetCsrfToken();
    window.history.pushState({}, '', '/panel/orders');
    URL.createObjectURL = () => 'blob:prueba';
    URL.revokeObjectURL = () => undefined;
  });

  it('muestra el contador, filtra, exige motivo y registra el rechazo en la auditoría', async () => {
    const state = serve([order()]);
    const user = userEvent.setup();
    render(<AdminApp />);

    expect(await screen.findByRole('button', { name: /Pedidos\s*,\s*1\s*pagos por verificar/ }, { timeout: 5000 })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Notificaciones: 1 pagos por verificar/ }));
    await user.click(screen.getByRole('button', { name: '1 transferencia por verificar' }));
    expect(screen.getByRole('tab', { name: /Pagos por verificar/ })).toHaveAttribute('aria-selected', 'true');
    expect(screen.queryByRole('button', { name: /Poner en tránsito/ })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Verificar pago' }));
    const dialog = screen.getByRole('dialog');
    expect(await within(dialog).findByRole('img', { name: /Comprobante/ })).toHaveAttribute('src', 'blob:prueba');
    await user.click(within(dialog).getByRole('button', { name: 'Rechazar' }));
    await user.click(within(dialog).getByRole('button', { name: 'Confirmar rechazo' }));
    expect(within(dialog).getByRole('alert')).toHaveTextContent('Escribe el motivo');
    expect(state.decisions).toHaveLength(0);

    await user.type(within(dialog).getByRole('textbox'), 'Foto ilegible');
    await user.click(within(dialog).getByRole('button', { name: 'Confirmar rechazo' }));
    expect(await within(dialog).findByText('Rechazo · Camila')).toBeInTheDocument();
    expect(state.decisions).toEqual([{ decision: 'REJECT', reason: 'Foto ilegible' }]);
    expect(within(dialog).queryByRole('button', { name: 'Aprobar' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Pedidos\s*,\s*1\s*pagos/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Notificaciones: 0 pagos por verificar/ })).toBeInTheDocument();
  }, 15000);

  it('ante un conflicto muestra el estado vigente sin repetir la decisión', async () => {
    serve([order()], true);
    const user = userEvent.setup();
    render(<AdminApp />);
    await user.click(await screen.findByRole('button', { name: 'Verificar pago' }, { timeout: 5000 }));
    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Aprobar' }));
    await user.click(within(dialog).getByRole('button', { name: 'Confirmar aprobación' }));
    expect(await within(dialog).findByText('Pago aprobado', { selector: 'span' })).toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: 'Confirmar aprobación' })).not.toBeInTheDocument();
  });

  it('actualiza el contador sin recargar en menos de 30 s', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const state = serve([]);
    render(<AdminApp />);
    await screen.findByRole('button', { name: /Notificaciones: 0 pagos/ });
    state.orders = [order()];
    await act(async () => { await vi.advanceTimersByTimeAsync(PENDING_PAYMENTS_POLL_MS); });
    expect(PENDING_PAYMENTS_POLL_MS).toBeLessThan(30_000);
    expect(await screen.findByRole('button', { name: /Notificaciones: 1 pagos/ })).toBeInTheDocument();
    expect(screen.getByText('ana@test.local')).toBeInTheDocument();
    vi.useRealTimers();
  });
});

describe('edición de stock con ventas simultáneas', () => {
  beforeEach(() => {
    resetCsrfToken();
    window.history.pushState({}, '', '/panel/products');
  });

  it('envía expectedStock y, ante STOCK_CHANGED, recarga el producto y avisa', async () => {
    const sent: Array<{ stock: number; expectedStock: number }> = [];
    let stock = 5;
    const product = () => ({ id: '1', name: 'Cable', category: 'Electricidad', price: 1000, stock });
    const fallback = globalThis.fetch;
    vi.stubGlobal('fetch', async (input: string, init?: RequestInit) => {
      const url = new URL(input, window.location.origin);
      if (url.pathname === '/api/products') return json({ items: [product()], pagination: { page: 1, limit: 100, total: 1, totalPages: 1 } });
      if (url.pathname === '/api/products/1' && init?.method === 'PUT') {
        sent.push(JSON.parse(String(init.body)) as { stock: number; expectedStock: number });
        if (sent.length === 1) {
          stock = 3;
          return json({ message: 'El stock cambió.', code: 'STOCK_CHANGED' }, 409);
        }
        return json(product());
      }
      return fallback(input, init);
    });
    const user = userEvent.setup();
    render(<AdminApp />);

    await user.click(await screen.findByRole('button', { name: 'Editar Cable' }));
    await user.click(screen.getByRole('button', { name: 'Guardar producto' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/ahora hay 3/);
    expect(screen.getByRole('spinbutton', { name: 'Stock' })).toHaveValue(3);
    await user.click(screen.getByRole('button', { name: 'Guardar producto' }));
    expect(await screen.findByText('Producto actualizado correctamente.')).toBeInTheDocument();
    expect(sent.map((body) => body.expectedStock)).toEqual([5, 3]);
  }, 15000);
});
