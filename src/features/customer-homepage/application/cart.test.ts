import { describe, expect, it } from 'vitest';
import { getCartRecommendations, getCartSummary, getRelatedProducts } from './cart';
import { products } from '../data/sampleCatalog';

describe('carrito local', () => {
  it('deriva unidades, subtotales y total COP desde las cantidades', () => {
    const summary = getCartSummary(products, {
      'taladro-percutor': 2,
      'cinta-aislante': 3,
      'producto-inexistente': 50,
    });

    expect(summary.totalUnits).toBe(5);
    expect(summary.lines.map((line) => line.subtotalCop)).toEqual([339800, 23700]);
    expect(summary.totalCop).toBe(363500);
  });

  it('excluye del listado de recomendaciones los productos ya agregados', () => {
    const recommendations = getCartRecommendations(products, { 'taladro-percutor': 1 });

    expect(recommendations.map((product) => product.id)).not.toContain('taladro-percutor');
    expect(recommendations).toHaveLength(4);
  });

  it('obtiene relacionados sin incluir el producto actual', () => {
    const currentProduct = products[0];
    expect(currentProduct).toBeDefined();
    if (!currentProduct) return;

    const related = getRelatedProducts(products, currentProduct);
    expect(related.map((product) => product.id)).toEqual(currentProduct.relatedProductIds);
    expect(related.map((product) => product.id)).not.toContain(currentProduct.id);
  });

  it('permite un estado vacío y ningún recomendado cuando todo el catálogo está agregado', () => {
    expect(getCartSummary(products, {}).lines).toEqual([]);
    const allProductsInCart = Object.fromEntries(products.map((product) => [product.id, 1]));
    expect(getCartRecommendations(products, allProductsInCart)).toEqual([]);
  });

  it('calcula ahorro estimado solo para descuentos válidos por cantidad', () => {
    const summary = getCartSummary(products, {
      'taladro-percutor': 2,
      'cable-electrico': 1,
    });

    expect(summary.estimatedSavingsCop).toBe(40000);
  });
});
