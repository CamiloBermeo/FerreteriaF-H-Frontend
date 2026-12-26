import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { storeConfig } from '../../data/storeConfig';
import { ADDED_FEEDBACK_MS, AddToCartButton } from './AddToCartButton';
import { CAROUSEL_INTERVAL_MS, StoreInfoCard } from './StoreInfoCard';

const [first, second] = storeConfig.photos;

function preferReducedMotion(matches: boolean) {
  vi.stubGlobal('matchMedia', () => ({ matches, addEventListener: () => {}, removeEventListener: () => {} }));
}

const tick = () => act(() => { vi.advanceTimersByTime(CAROUSEL_INTERVAL_MS); });

describe('tarjeta de la ferretería y confirmación al añadir', () => {
  afterEach(() => vi.useRealTimers());

  it('rota sola y se pausa con el puntero o el foco', () => {
    vi.useFakeTimers();
    preferReducedMotion(false);
    render(<StoreInfoCard />);
    tick();
    expect(screen.getByRole('img', { name: second.alt })).toBeInTheDocument();

    const card = screen.getByRole('complementary');
    fireEvent.mouseEnter(card);
    tick();
    expect(screen.getByRole('img', { name: second.alt })).toBeInTheDocument();
    fireEvent.mouseLeave(card);
    fireEvent.focus(screen.getByRole('button', { name: 'Foto siguiente' }));
    tick();
    expect(screen.getByRole('img', { name: second.alt })).toBeInTheDocument();
  });

  it('con movimiento reducido las fotos solo cambian con los controles', () => {
    vi.useFakeTimers();
    preferReducedMotion(true);
    render(<StoreInfoCard />);
    tick();
    expect(screen.getByRole('img', { name: first.alt })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Foto siguiente' }));
    expect(screen.getByRole('img', { name: second.alt })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Foto anterior' }));
    expect(screen.getByRole('img', { name: first.alt })).toBeInTheDocument();
  });

  it('muestra Agregado solo si se pudo añadir y vuelve al texto original', () => {
    vi.useFakeTimers();
    const onAdd = vi.fn().mockReturnValueOnce(true).mockReturnValueOnce(false);
    render(<AddToCartButton className="x" onAdd={onAdd} stock={2}>Añadir</AddToCartButton>);
    const button = screen.getByRole('button');

    fireEvent.click(button);
    expect(button).toHaveTextContent('✓ Agregado');
    act(() => { vi.advanceTimersByTime(ADDED_FEEDBACK_MS); });
    expect(button).toHaveTextContent('Añadir');
    fireEvent.click(button);
    expect(button).toHaveTextContent('Máximo disponible: 2');
    expect(button).not.toHaveTextContent('Agregado');
  });

  it('deshabilita la acción sin existencias', () => {
    render(<AddToCartButton className="x" onAdd={vi.fn()} stock={0}>Añadir</AddToCartButton>);
    expect(screen.getByRole('button', { name: 'Agotado' })).toBeDisabled();
  });
});
