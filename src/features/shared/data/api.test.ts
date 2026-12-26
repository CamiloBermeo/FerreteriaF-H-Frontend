import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiRequest, getSession, mutationRequest, onSessionExpired, resetCsrfToken } from './api';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

function serve(handler: (path: string, init: RequestInit) => Response | undefined) {
  const calls: string[] = [];
  vi.stubGlobal('fetch', async (input: string, init: RequestInit = {}) => {
    const path = input.replace(/^.*\/api/, '');
    calls.push(`${init.method ?? 'GET'} ${path}`);
    if (path === '/auth/csrf') return json({ csrfToken: `csrf-${calls.length}` });
    return handler(path, init) ?? json({});
  });
  return calls;
}

describe('cliente HTTP con sesión renovable', () => {
  beforeEach(() => resetCsrfToken());

  it('renueva una sola vez ante varios 401 simultáneos y reintenta', async () => {
    let renewed = false;
    const calls = serve((path) => {
      if (path === '/auth/refresh') { renewed = true; return json({}); }
      return renewed ? json({ ok: true }) : json({ message: 'Vencida' }, 401);
    });
    await expect(Promise.all([apiRequest('/orders'), apiRequest('/customer/profile')])).resolves.toEqual([{ ok: true }, { ok: true }]);
    expect(calls.filter((call) => call === 'POST /auth/refresh')).toHaveLength(1);
  });

  it('avisa cuando el servidor rechaza la renovación', async () => {
    const expired = vi.fn();
    const unsubscribe = onSessionExpired(expired);
    serve(() => json({ message: 'Sesión no válida' }, 401));
    await expect(apiRequest('/orders')).rejects.toMatchObject({ statusCode: 401 });
    expect(expired).toHaveBeenCalledOnce();
    unsubscribe();
  });

  it('no intenta renovar ante credenciales inválidas', async () => {
    const calls = serve(() => json({ message: 'No' }, 401));
    await expect(mutationRequest('/auth/customer/login', 'POST', {})).rejects.toMatchObject({ statusCode: 401 });
    expect(calls).not.toContain('POST /auth/refresh');
  });

  it('renueva el token CSRF caducado y repite la mutación una vez', async () => {
    let attempts = 0;
    const calls = serve((path) => {
      if (path !== '/customer/profile') return undefined;
      attempts += 1;
      return attempts === 1 ? json({ code: 'CSRF_VALIDATION_FAILED' }, 403) : json({ ok: true });
    });
    await expect(mutationRequest('/customer/profile', 'PUT', {})).resolves.toEqual({ ok: true });
    expect(calls.filter((call) => call === 'GET /auth/csrf')).toHaveLength(2);
  });

  it('recupera la sesión cuando el acceso venció pero el refresco sigue vigente', async () => {
    let renewed = false;
    serve((path) => {
      if (path === '/auth/refresh') { renewed = true; return json({}); }
      return renewed
        ? json({ authenticated: true, user: { id: 1, email: 'a@b.co' } })
        : json({ code: 'ACCESS_TOKEN_EXPIRED' }, 401);
    });
    await expect(getSession()).resolves.toMatchObject({ authenticated: true });
  });

  it('no guarda nada en localStorage', async () => {
    localStorage.clear();
    const calls = serve(() => json({ authenticated: false, user: null }));
    await getSession();
    expect(calls).not.toContain('POST /auth/refresh');
    expect(localStorage.length).toBe(0);
  });
});
