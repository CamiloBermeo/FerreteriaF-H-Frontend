import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { products } from '../../data/sampleCatalog';
import { CommercialHighlights } from './CommercialHighlights';

describe('CommercialHighlights', () => {
  it('presenta las ofertas de muestra junto a la tarjeta de la ferretería, sin el panel de pocas unidades', () => {
    render(<CommercialHighlights onOpenProduct={vi.fn()} products={products} />);

    expect(screen.getByRole('heading', { name: 'Ofertas destacadas' })).toBeInTheDocument();
    expect(screen.getByText('PRECIO PROMOCIONAL DE MUESTRA')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Nuestra ferretería' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Pocas unidades' })).not.toBeInTheDocument();
    expect(screen.getByText((content) => content.replace(/\s/g, '') === '$169.900COP')).toBeInTheDocument();
    expect(screen.getByText((content) => content.replace(/\s/g, '') === '$189.900COP')).toBeInTheDocument();
  });

  it('abre el detalle del producto promocionado con su acción accesible', () => {
    const onOpenProduct = vi.fn();
    render(<CommercialHighlights onOpenProduct={onOpenProduct} products={products} />);

    fireEvent.click(within(screen.getByRole('region', { name: 'Ofertas destacadas' }))
      .getByRole('button', { name: 'Ver oferta de Taladro percutor 650 W' }));
    expect(onOpenProduct).toHaveBeenCalledWith(products[0]);
  });
});
