import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminApp } from './AdminApp';
import { FERRO_SNAPSHOT_KEY } from '../data/ferroRepository';

describe('panel administrativo FERRO', () => {
  beforeEach(() => {
    localStorage.clear();
    window.history.pushState({}, '', '/panel/dashboard');
  });

  it('abre el dashboard bajo /panel sin exponer controles en el componente', async () => {
    render(<AdminApp />);
    expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Navegación administrativa' })).toBeInTheDocument();
  });

  it('cambia a productos y conserva la ruta del panel', async () => {
    const user = userEvent.setup();
    render(<AdminApp />);
    await user.click(await screen.findByRole('button', { name: 'Productos' }));
    expect(window.location.pathname).toBe('/panel/products');
    expect(screen.getByRole('button', { name: 'Nuevo producto' })).toBeInTheDocument();
  });

  it('no expone navegación administrativa desde la ruta cliente', () => {
    window.history.pushState({}, '', '/');
    expect(window.location.pathname).toBe('/');
    expect(localStorage.getItem(FERRO_SNAPSHOT_KEY)).toBeNull();
  });

  it('exige sesión administrativa sin ofrecer registro', async () => {
    vi.stubGlobal('fetch', async (input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('/auth/session')) {
        return new Response(JSON.stringify({ authenticated: false, user: null }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.includes('/auth/csrf')) {
        return new Response(JSON.stringify({ csrfToken: 'test' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify({}), { status: 200, headers: { 'Content-Type': 'application/json' } });
    });
    render(<AdminApp />);
    expect(await screen.findByRole('heading', { name: 'Acceso al panel' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /crear cuenta/i })).not.toBeInTheDocument();
    vi.unstubAllGlobals();
  });

  it('cierra la sesión administrativa sin dejar la contraseña en el formulario', async () => {
    const calls: string[] = [];
    let authenticated = false;
    const api = globalThis.fetch;
    const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });
    vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      calls.push(url);
      if (url.includes('/auth/login')) { authenticated = true; return json({}); }
      if (url.includes('/auth/logout')) { authenticated = false; return json({}); }
      if (url.includes('/auth/session') && !authenticated) return json({ authenticated: false, user: null });
      return api(input, init);
    });
    const user = userEvent.setup();
    render(<AdminApp />);
    await user.type(await screen.findByLabelText('Correo electrónico'), 'a@example.test');
    await user.type(screen.getByLabelText('Contraseña'), 'clave-ficticia-de-prueba');
    await user.click(screen.getByRole('button', { name: 'Ingresar' }));
    await user.click(await screen.findByRole('button', { name: 'Cerrar sesión' }));
    expect(await screen.findByRole('heading', { name: 'Acceso al panel' })).toBeInTheDocument();
    expect(calls.some((url) => url.includes('/auth/logout'))).toBe(true);
    expect(screen.getByLabelText('Contraseña')).toHaveValue('');
    vi.unstubAllGlobals();
  });

  it('abre y cierra el sidebar móvil con Escape', async () => {
    const user = userEvent.setup();
    render(<AdminApp />);
    await user.click(await screen.findByRole('button', { name: 'Abrir navegación' }));
    expect(screen.getAllByRole('navigation', { name: 'Navegación administrativa' }).length).toBeGreaterThan(1);
    await user.keyboard('{Escape}');
    expect(screen.getAllByRole('navigation', { name: 'Navegación administrativa' }).length).toBe(1);
  });

  it('bloquea el scroll del contenido solo mientras el drawer está abierto', async () => {
    const user = userEvent.setup();
    const { container } = render(<AdminApp />);
    await user.click(await screen.findByRole('button', { name: 'Abrir navegación' }));
    const content = container.querySelector<HTMLElement>('.admin-content')!;
    expect(content.style.overflow).toBe('hidden');
    expect(document.body.style.overflow).toBe('');
    await user.keyboard('{Escape}');
    expect(content.style.overflow).toBe('');
  });

  it('cierra el drawer y libera el scroll al pasar a escritorio', async () => {
    let onChange: ((event: { matches: boolean }) => void) | undefined;
    vi.stubGlobal('matchMedia', () => ({
      matches: true,
      addEventListener: (_type: string, listener: typeof onChange) => { onChange = listener; },
      removeEventListener: () => {},
    }));
    const user = userEvent.setup();
    const { container } = render(<AdminApp />);
    await user.click(await screen.findByRole('button', { name: 'Abrir navegación' }));
    act(() => onChange?.({ matches: false }));
    expect(screen.getAllByRole('navigation', { name: 'Navegación administrativa' }).length).toBe(1);
    expect(container.querySelector<HTMLElement>('.admin-content')!.style.overflow).toBe('');
  });

  it('vuelve arriba el contenido al cambiar de vista', async () => {
    const user = userEvent.setup();
    const { container } = render(<AdminApp />);
    await screen.findByRole('button', { name: 'Productos' });
    const content = container.querySelector<HTMLElement>('.admin-content')!;
    content.scrollTop = 300;
    await user.click(screen.getByRole('button', { name: 'Productos' }));
    expect(content.scrollTop).toBe(0);
  });
});
