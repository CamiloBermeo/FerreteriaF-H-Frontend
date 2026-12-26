import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { FerroAdminStoreProvider, useFerroAdminStore } from '../application/FerroAdminStore';
import type { ReactNode } from 'react';
import { ProductsAdminView } from './ProductsAdminView';
import { OrdersAdminView } from './OrdersAdminView';
import { AdminSettingsView } from './AdminSettingsView';
import { AdminProfileView } from './AdminProfileView';

function ReadyAdminViews({ children }: { children: ReactNode }) {
  const { loading, error } = useFerroAdminStore();
  if (loading) return <p role="status">Cargando panel de prueba…</p>;
  if (error) return <p role="alert">{error}</p>;
  return <>{children}</>;
}

function renderAdminView(view: ReactNode) {
  return render(<FerroAdminStoreProvider><ReadyAdminViews>{view}</ReadyAdminViews></FerroAdminStoreProvider>);
}

describe('vistas administrativas', () => {
  beforeEach(() => localStorage.clear());

  it('crea un producto válido y rechaza una promoción inválida', async () => {
    const user = userEvent.setup();
    renderAdminView(<ProductsAdminView />);

    await user.click(await screen.findByRole('button', { name: 'Nuevo producto' }));
    const drawer = screen.getByRole('dialog', { name: 'Nuevo producto' });
    await user.type(within(drawer).getByRole('textbox', { name: 'Nombre' }), 'Martillo demo');
    await user.selectOptions(within(drawer).getByRole('combobox', { name: 'Categoría' }), 'herramientas');
    await user.clear(within(drawer).getByRole('spinbutton', { name: 'Stock' }));
    await user.type(within(drawer).getByRole('spinbutton', { name: 'Stock' }), '12');
    await user.clear(within(drawer).getByRole('spinbutton', { name: 'Precio regular COP' }));
    await user.type(within(drawer).getByRole('spinbutton', { name: 'Precio regular COP' }), '50000');
    await user.click(within(drawer).getByRole('checkbox', { name: /Activar promoción/i }));
    await user.clear(within(drawer).getByRole('spinbutton', { name: 'Precio de oferta' }));
    await user.type(within(drawer).getByRole('spinbutton', { name: 'Precio de oferta' }), '55000');
    await user.click(within(drawer).getByRole('button', { name: 'Guardar producto' }));
    expect(within(drawer).getByRole('alert')).toHaveTextContent(/promoción/i);
  }, 15000);

  it('aplica transiciones válidas de pedido', async () => {
    const user = userEvent.setup();
    renderAdminView(<OrdersAdminView />);
    await user.click(await screen.findByRole('button', { name: /Poner en tránsito/i }));
    expect(await screen.findByRole('button', { name: /Marcar entregado/i })).toBeInTheDocument();
  });

  it('guarda un umbral válido de stock bajo', async () => {
    const user = userEvent.setup();
    renderAdminView(<AdminSettingsView />);
    const input = await screen.findByRole('spinbutton', { name: 'Cantidad mínima global de stock' });
    await user.clear(input);
    await user.type(input, '8');
    await user.click(screen.getByRole('button', { name: 'Guardar configuración' }));
    expect(await screen.findByRole('status')).toHaveTextContent(/Configuración guardada/i);
  });

  it('rechaza datos personales incompletos', async () => {
    const user = userEvent.setup();
    renderAdminView(<AdminProfileView />);
    const name = await screen.findByRole('textbox', { name: 'Nombre completo' });
    await user.clear(name);
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));
    expect(screen.getByRole('status')).toHaveTextContent(/Revisa nombre/i);
  });

  it('actualiza una contraseña válida', async () => {
    const user = userEvent.setup();
    renderAdminView(<AdminProfileView />);
    const passwordInputs = await screen.findAllByLabelText(/contraseña/i);
    await user.type(passwordInputs[0]!, 'test-current-password');
    await user.type(passwordInputs[1]!, 'nuevaClave123');
    await user.type(passwordInputs[2]!, 'nuevaClave123');
    await user.click(screen.getByRole('button', { name: 'Actualizar contraseña' }));
    expect(await screen.findByText(/Contraseña actualizada correctamente/i)).toBeInTheDocument();
  });

  it('confirma cancelación antes de eliminar un producto', async () => {
    const user = userEvent.setup();
    renderAdminView(<ProductsAdminView />);
    await user.click(await screen.findByRole('button', { name: 'Eliminar Taladro percutor 650 W' }));
    expect(screen.getByRole('alertdialog', { name: 'Eliminar producto' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByRole('alertdialog', { name: 'Eliminar producto' })).not.toBeInTheDocument();
  });

  it('crea y elimina un producto confirmado mediante la API', async () => {
    const user = userEvent.setup();
    renderAdminView(<ProductsAdminView />);
    await user.click(await screen.findByRole('button', { name: 'Nuevo producto' }));
    const drawer = screen.getByRole('dialog', { name: 'Nuevo producto' });
    await user.type(within(drawer).getByRole('textbox', { name: 'Nombre' }), 'Martillo API');
    await user.selectOptions(within(drawer).getByRole('combobox', { name: 'Categoría' }), 'herramientas');
    await user.clear(within(drawer).getByRole('spinbutton', { name: 'Stock' }));
    await user.type(within(drawer).getByRole('spinbutton', { name: 'Stock' }), '9');
    await user.clear(within(drawer).getByRole('spinbutton', { name: 'Precio regular COP' }));
    await user.type(within(drawer).getByRole('spinbutton', { name: 'Precio regular COP' }), '45000');
    await user.click(within(drawer).getByRole('button', { name: 'Guardar producto' }));
    expect(await screen.findByText('Martillo API')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Eliminar Martillo API' }));
    await user.click(screen.getByRole('button', { name: 'Eliminar' }));
    await waitFor(() => expect(screen.queryByText('Martillo API')).not.toBeInTheDocument());
  }, 15000);
});
