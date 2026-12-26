import { describe, expect, it } from 'vitest';
import { calculateDiscountPercentage, calculateOfferPrice, canTransitionOrder, isLowStock, formatPriceCop } from './utilities';
import type { Product } from '../../customer-homepage/domain/catalog';

const product = {
  id: 'demo',
  name: 'Producto demo',
  categoryId: 'herramientas',
  priceCop: 80000,
  originalPriceCop: 100000,
  sampleStockCount: 3,
  icon: '🧰',
  salesCount: 10,
  description: 'Demostración',
  rating: 4.5,
  reviewCount: 2,
  images: [],
  reviews: [],
  relatedProductIds: [],
} satisfies Product;

describe('utilidades del administrador', () => {
  it('calcula descuentos y precios de oferta válidos', () => {
    expect(calculateDiscountPercentage(100000, 80000)).toBe(20);
    expect(calculateOfferPrice(100000, 20)).toBe(80000);
    expect(calculateDiscountPercentage(100000, 100000)).toBeNull();
    expect(calculateOfferPrice(100000, 100)).toBeNull();
  });

  it('restringe transiciones y calcula stock bajo', () => {
    expect(canTransitionOrder('new', 'transit')).toBe(true);
    expect(canTransitionOrder('new', 'delivered')).toBe(false);
    expect(canTransitionOrder('transit', 'delivered')).toBe(true);
    expect(canTransitionOrder('delivered', 'cancelled')).toBe(false);
    expect(isLowStock(product, 5)).toBe(true);
  });

  it('formatea COP con separador de miles', () => {
    expect(formatPriceCop(169900)).toContain('169');
    expect(formatPriceCop(169900)).toContain('900');
    expect(formatPriceCop(169900)).toContain('COP');
  });
});
