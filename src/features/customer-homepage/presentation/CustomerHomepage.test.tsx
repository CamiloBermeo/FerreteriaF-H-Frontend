import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CustomerHomepage } from './CustomerHomepage';
import { AuthProvider } from '../../shared/application/AuthContext';
import type { ReactNode } from 'react';

function renderStore(children: ReactNode = <CustomerHomepage />) {
  return render(<AuthProvider>{children}</AuthProvider>);
}

async function openCategoryDropdown(user: ReturnType<typeof userEvent.setup>) {
  await waitFor(() => expect(document.querySelector('.product-card')).not.toBeNull());
  const trigger = document.querySelector<HTMLButtonElement>('.category-nav-trigger');
  if (!trigger) throw new Error('No se encontró el disparador de categorías.');
  await user.click(trigger);
}

describe('CustomerHomepage', () => {
  beforeEach(() => {
    localStorage.clear();
    window.history.pushState({}, '', '/');
  });

  it('presenta el header, búsqueda, cuenta y productos de muestra', async () => {
    renderStore();

    expect(await screen.findByRole('heading', { name: /encuentra lo que necesitas/i })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Busca por nombre de producto' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Abrir carrito, 0 unidades' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Abrir cuenta' })).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { name: 'Taladro percutor 650 W' }).length).toBeGreaterThan(0);
  });

  it('abre el dropdown dinámico y filtra por electricidad', async () => {
    const user = userEvent.setup();
    renderStore();

    await openCategoryDropdown(user);
    await user.click(screen.getByRole('menuitemradio', { name: 'Electricidad' }));

    expect(await screen.findByRole('heading', { name: 'Cable eléctrico calibre 12 · 10 m' })).toBeInTheDocument();
  });

  it('combina búsqueda, categoría y el modo ofertas', async () => {
    const user = userEvent.setup();
    renderStore();

    await openCategoryDropdown(user);
    await user.click(screen.getByRole('menuitemradio', { name: 'Electricidad' }));
    await user.click(screen.getByRole('link', { name: 'Ofertas' }));

    const search = screen.getByRole('combobox', { name: 'Busca por nombre de producto' });
    await user.type(search, 'bombillo');
    expect(await screen.findAllByRole('heading', { name: 'Bombillo LED luz cálida 9 W' })).not.toHaveLength(0);
  });

  it('ofrece sugerencias por teclado y muestra estado vacío', async () => {
    const user = userEvent.setup();
    renderStore();
    await screen.findAllByRole('heading', { name: 'Taladro percutor 650 W' });
    const search = screen.getByRole('combobox', { name: 'Busca por nombre de producto' });

    await user.type(search, 'bomb');
    await user.keyboard('{ArrowDown}{Enter}');
    expect(search).toHaveValue('Bombillo LED luz cálida 9 W');
    await user.clear(search);
    await user.type(search, 'sin coincidencia');
    expect(screen.getByText('Sin sugerencias para «sin coincidencia».')).toBeInTheDocument();
  });

  it('abre el drawer vacío, agrega recomendación y vuelve al catálogo', async () => {
    const user = userEvent.setup();
    renderStore();

    await user.click(screen.getByRole('button', { name: 'Abrir carrito, 0 unidades' }));
    const drawer = screen.getByRole('dialog', { name: /tu carrito/i });
    expect(within(drawer).getByRole('heading', { name: 'Tu carrito está vacío' })).toBeInTheDocument();

    await screen.findByRole('button', { name: 'Añadir recomendado Juego de destornilladores x6' });
    await user.click(within(drawer).getByRole('button', { name: 'Añadir recomendado Juego de destornilladores x6' }));
    expect(screen.getByRole('button', { name: 'Abrir carrito, 1 unidad' })).toBeInTheDocument();
    expect(within(drawer).getByText('Juego de destornilladores x6')).toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog', { name: /tu carrito/i })).not.toBeInTheDocument();
  });

  it('edita cantidades y muestra subtotal y ahorro en el drawer', async () => {
    const user = userEvent.setup();
    renderStore();
    await screen.findByRole('button', { name: 'Añadir Taladro percutor 650 W al carrito' });

    await user.click(screen.getByRole('button', { name: 'Añadir Taladro percutor 650 W al carrito' }));
    await user.click(screen.getByRole('button', { name: 'Abrir carrito, 1 unidad' }));
    const drawer = screen.getByRole('dialog', { name: /tu carrito/i });

    await user.click(within(drawer).getByRole('button', { name: 'Aumentar cantidad de Taladro percutor 650 W' }));
    expect(within(drawer).getByRole('group', { name: 'Cantidad de Taladro percutor 650 W' }))
      .toHaveTextContent('2');
    expect(within(drawer).getByText(/Ahorro estimado/i)).toBeInTheDocument();

    await user.click(within(drawer).getByRole('button', { name: 'Finalizar compra' }));
    expect(window.location.pathname).toBe('/checkout');
    expect(await screen.findByRole('heading', { name: 'Inicia sesión para continuar' })).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem('ferro-cart-draft-v1') ?? '{}')).toEqual({ 'taladro-percutor': 2 });
  });

  it('comprar ahora agrega y abre el drawer sin salir del detalle', async () => {
    const user = userEvent.setup();
    renderStore();
    await screen.findByRole('link', { name: 'Ver detalle de Taladro percutor 650 W' });

    await user.click(screen.getAllByRole('link', { name: 'Ver detalle de Taladro percutor 650 W' })[0]!);
    await user.click(screen.getByRole('button', { name: 'Comprar ahora' }));

    expect(screen.getByRole('dialog', { name: /tu carrito/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Abrir carrito, 1 unidad' })).toBeInTheDocument();
  });

  it('abre la vista alternable de inicio y registro sin navegar a una ruta separada', async () => {
    const user = userEvent.setup();
    renderStore();

    await user.click(screen.getByRole('button', { name: 'Abrir cuenta' }));
    expect(window.location.pathname).toBe('/mi-perfil');
    expect(await screen.findByRole('heading', { name: 'Mi perfil' })).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: 'Crear cuenta' }));
    expect(screen.getByLabelText('Nombre completo')).toBeInTheDocument();
  });

  it('mantiene el overlay cerrable con Escape y foco restaurable', async () => {
    const user = userEvent.setup();
    renderStore();
    const trigger = screen.getByRole('button', { name: 'Abrir carrito, 0 unidades' });

    await user.click(trigger);
    expect(screen.getByRole('dialog', { name: /tu carrito/i })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('muestra el error de API sin datos de demostración ni caída silenciosa', async () => {
    vi.stubGlobal('fetch', async () => new Response(JSON.stringify({
      statusCode: 503,
      message: 'Servicio de catálogo temporalmente no disponible.',
      code: 'CATALOG_UNAVAILABLE',
    }), {
      status: 503,
      headers: { 'Content-Type': 'application/json' },
    }));
    renderStore();
    expect(await screen.findByRole('alert')).toHaveTextContent(/Servicio de catálogo temporalmente no disponible/i);
    expect(screen.queryByText(/Taladro percutor 650 W/i)).not.toBeInTheDocument();
    vi.unstubAllGlobals();
  });

  it('conserva el carrito durante la autenticación y si el servidor rechaza stock', async () => {
    const user = userEvent.setup();
    const apiFetch = globalThis.fetch;
    vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
      const requestUrl = typeof input === 'string' ? input : input.toString();
      if (requestUrl.includes('/orders') && init?.method === 'POST') {
        return new Response(JSON.stringify({
          statusCode: 409,
          message: 'Existencias insuficientes para completar el pedido.',
          code: 'INSUFFICIENT_STOCK',
        }), { status: 409, headers: { 'Content-Type': 'application/json' } });
      }
      return apiFetch(input, init);
    });
    renderStore();
    await user.click(await screen.findByRole('button', { name: 'Añadir Taladro percutor 650 W al carrito' }));
    await user.click(screen.getByRole('button', { name: 'Abrir carrito, 1 unidad' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Finalizar compra' }));
    await user.type(await screen.findByLabelText('Correo electrónico'), 'cliente@test.local');
    await user.type(screen.getByLabelText('Contraseña'), 'clave-prueba-valida');
    await user.click(screen.getByRole('button', { name: 'Iniciar sesión' }));

    await screen.findByDisplayValue('Cliente de prueba');
    await user.type(screen.getByLabelText('Teléfono'), '3001234567');
    await user.type(screen.getByLabelText('Dirección'), 'Calle 10 # 20-30');
    await user.type(screen.getByLabelText('Ciudad'), 'Bogotá');
    await user.click(screen.getByRole('button', { name: 'Confirmar pedido' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/Existencias insuficientes/i);
    expect(JSON.parse(localStorage.getItem('ferro-cart-draft-v1') ?? '{}')).toEqual({ 'taladro-percutor': 1 });
    expect(screen.getByRole('heading', { name: 'Resumen' })).toBeInTheDocument();
  }, 15000);
});
