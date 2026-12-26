import { describe, expect, it } from 'vitest';
import { categories, products } from '../data/sampleCatalog';
import { formatPriceCop, getDiscountPercentage, isLowSampleStock, isSampleOffer } from './catalog';

describe('catálogo de muestra', () => {
  it('formatea precios como moneda colombiana sin centavos', () => {
    const formattedPrice = formatPriceCop(25000);

    expect(formattedPrice).toContain('$');
    expect(formattedPrice).toContain('25.000');
    expect(formattedPrice).toContain('COP');
  });

  it('asocia todos los productos con una categoría existente y un precio válido', () => {
    const categoryIds = new Set(categories.map((category) => category.id));

    expect(products.length).toBeGreaterThan(0);
    for (const product of products) {
      expect(categoryIds.has(product.categoryId)).toBe(true);
      expect(product.name.trim()).not.toBe('');
      expect(Number.isFinite(product.priceCop)).toBe(true);
      expect(product.priceCop).toBeGreaterThan(0);
    }
  });

  it('incluye datos demostrativos completos y relaciones de catálogo válidas', () => {
    const productIds = new Set(products.map((product) => product.id));

    for (const product of products) {
      expect(product.salesCount).toBeGreaterThan(0);
      expect(product.description).not.toBe('');
      expect(product.rating).toBeGreaterThanOrEqual(1);
      expect(product.rating).toBeLessThanOrEqual(5);
      expect(product.reviews.length).toBeGreaterThan(0);
      expect(product.reviews.every((review) => review.comment.includes('muestra') || review.comment.includes('ficticia'))).toBe(true);
      expect(product.images).toHaveLength(3);
      expect(product.images.every((image) => image.src.startsWith('/images/') && image.alt.includes(product.name))).toBe(true);
      expect(product.relatedProductIds).not.toContain(product.id);
      expect(product.relatedProductIds.every((id) => productIds.has(id))).toBe(true);
    }
  });

  it('solo considera ofertas los precios anteriores mayores al precio actual y valida stock de muestra', () => {
    for (const product of products) {
      expect(product.sampleStockCount).toBeGreaterThanOrEqual(0);
      if (product.originalPriceCop !== undefined) {
        expect(product.originalPriceCop).toBeGreaterThan(product.priceCop);
      }
      expect(isSampleOffer(product)).toBe(product.originalPriceCop !== undefined);
    }
  });

  it('aplica el umbral aislado de pocas unidades en cinco y no por encima', () => {
    const stockBelowThreshold = products.find((product) => product.sampleStockCount === 2);
    const stockAtThreshold = products.find((product) => product.sampleStockCount === 5);
    const stockAboveThreshold = products.find((product) => product.sampleStockCount === 8);

    expect(stockBelowThreshold).toBeDefined();
    expect(stockAtThreshold).toBeDefined();
    expect(stockAboveThreshold).toBeDefined();
    expect(isLowSampleStock(stockBelowThreshold!)).toBe(true);
    expect(isLowSampleStock(stockAtThreshold!)).toBe(true);
    expect(isLowSampleStock(stockAboveThreshold!)).toBe(false);
  });

  it('calcula descuentos válidos y evita cero o porcentajes engañosos', () => {
    expect(getDiscountPercentage({ ...products[0], originalPriceCop: 200000, priceCop: 180000 })).toBe(10);
    expect(getDiscountPercentage({ originalPriceCop: 100, priceCop: 100 })).toBeNull();
    expect(getDiscountPercentage({ ...products[0], originalPriceCop: 100, priceCop: 120 })).toBeNull();
    expect(getDiscountPercentage({ ...products[0], originalPriceCop: Number.NaN, priceCop: 120 })).toBeNull();
  });
});
