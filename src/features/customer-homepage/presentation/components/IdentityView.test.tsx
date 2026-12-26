import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../../../shared/application/AuthContext';
import { resetCsrfToken } from '../../../shared/data/api';
import { IdentityView } from './IdentityView';

const registerRequests: unknown[] = [];
const loginRequests: unknown[] = [];

function renderIdentity(initialMode: 'login' | 'register' = 'register') {
  return render(
    <AuthProvider>
      <IdentityView title="Mi perfil" initialMode={initialMode} />
    </AuthProvider>,
  );
}

describe('IdentityView registration phone contract', () => {
  beforeEach(() => {
    registerRequests.length = 0;
    loginRequests.length = 0;
    resetCsrfToken();

    const fetchRequest = globalThis.fetch;
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = new URL(typeof input === 'string' ? input : input.toString(), window.location.origin);
      const path = url.pathname.replace(/^\/api/, '');
      const body = init?.body ? JSON.parse(String(init.body)) as unknown : undefined;
      if (path === '/auth/customer/register' && init?.method === 'POST') registerRequests.push(body);
      if (path === '/auth/customer/login' && init?.method === 'POST') loginRequests.push(body);
      return fetchRequest(input, init);
    });
  });

  it('envía fullName, email, phone y password al crear la cuenta', async () => {
    const user = userEvent.setup();
    renderIdentity();

    await user.type(screen.getByLabelText('Nombre completo'), 'Ana Pérez');
    await user.type(screen.getByLabelText('Teléfono'), '+57 300 123 4567');
    await user.type(screen.getByLabelText('Correo electrónico'), 'ana@example.com');
    await user.type(screen.getByLabelText('Contraseña'), 'clave-segura-123');
    await user.click(screen.getByRole('button', { name: 'Crear cuenta' }));

    await waitFor(() => expect(registerRequests).toHaveLength(1));
    expect(registerRequests[0]).toEqual({
      email: 'ana@example.com',
      password: 'clave-segura-123',
      fullName: 'Ana Pérez',
      phone: '+57 300 123 4567',
    });
  });

  it('no envía el formulario cuando falta el teléfono', async () => {
    const user = userEvent.setup();
    renderIdentity();
    const phone = screen.getByLabelText('Teléfono');

    await user.type(screen.getByLabelText('Nombre completo'), 'Ana Pérez');
    await user.type(screen.getByLabelText('Correo electrónico'), 'ana@example.com');
    await user.type(screen.getByLabelText('Contraseña'), 'clave-segura-123');
    await user.click(screen.getByRole('button', { name: 'Crear cuenta' }));

    expect(phone).toBeRequired();
    expect(phone).toBeInvalid();
    expect(registerRequests).toHaveLength(0);
  });

  it('rechaza un teléfono con formato inválido', async () => {
    const user = userEvent.setup();
    renderIdentity();
    const phone = screen.getByLabelText('Teléfono');

    await user.type(screen.getByLabelText('Nombre completo'), 'Ana Pérez');
    await user.type(phone, 'telefono-invalido');
    await user.type(screen.getByLabelText('Correo electrónico'), 'ana@example.com');
    await user.type(screen.getByLabelText('Contraseña'), 'clave-segura-123');
    await user.click(screen.getByRole('button', { name: 'Crear cuenta' }));

    expect(phone).toBeInvalid();
    expect(registerRequests).toHaveLength(0);
  });

  it('mantiene el inicio de sesión sin campo ni dato de teléfono', async () => {
    const user = userEvent.setup();
    renderIdentity('login');

    expect(screen.queryByLabelText('Teléfono')).not.toBeInTheDocument();
    await user.type(screen.getByLabelText('Correo electrónico'), 'ana@example.com');
    await user.type(screen.getByLabelText('Contraseña'), 'clave-segura-123');
    await user.click(screen.getByRole('button', { name: 'Iniciar sesión' }));

    await waitFor(() => expect(loginRequests).toHaveLength(1));
    expect(loginRequests[0]).toEqual({ email: 'ana@example.com', password: 'clave-segura-123' });
    expect(registerRequests).toHaveLength(0);
  });
});
