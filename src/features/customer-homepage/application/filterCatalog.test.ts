import { describe, expect, it } from 'vitest';
import { filterCatalog } from './filterCatalog';
import { products } from '../data/sampleCatalog';

describe('filterCatalog', () => {
  it('busca sin distinguir mayúsculas y minúsculas', () => {
    expect(filterCatalog(products, { query: 'TALADRO', categoryId: null }).map((item) => item.id))
      .toEqual(['taladro-percutor']);
  });

  it('filtra por categoría', () => {
    const filtered = filterCatalog(products, { query: '', categoryId: 'electricidad' });

    expect(filtered.length).toBeGreaterThan(0);
    expect(filtered.every((product) => product.categoryId === 'electricidad')).toBe(true);
  });

  it('combina la búsqueda con la categoría seleccionada', () => {
    expect(filterCatalog(products, { query: 'cinta', categoryId: 'electricidad' }).map((item) => item.id))
      .toEqual(['cinta-aislante']);
    expect(filterCatalog(products, { query: 'cinta', categoryId: 'plomeria' }).map((item) => item.id))
      .toEqual(['cinta-teflon']);
  });

  it('ignora espacios exteriores y devuelve vacío si no hay coincidencias', () => {
    expect(filterCatalog(products, { query: '  producto inexistente  ', categoryId: null })).toEqual([]);
    expect(filterCatalog(products, { query: '  taladro  ', categoryId: null })).toHaveLength(1);
  });

  it('filtra ofertas por precio anterior y combina oferta con consulta y categoría', () => {
    const offers = filterCatalog(products, { query: '', categoryId: null, mode: 'offers' });

    expect(offers.length).toBeGreaterThan(0);
    expect(offers.every((product) => product.originalPriceCop !== undefined
      && product.originalPriceCop > product.priceCop)).toBe(true);
    expect(filterCatalog(products, { query: '', categoryId: 'herramientas', mode: 'offers' })
      .map((product) => product.id)).toEqual(['taladro-percutor']);
    expect(filterCatalog(products, { query: 'bombillo', categoryId: 'electricidad', mode: 'offers' }))
      .toHaveLength(1);
  });

  it('ordena más buscados descendentemente y conserva consulta y categoría', () => {
    const popular = filterCatalog(products, { query: '', categoryId: null, mode: 'popular' });

    expect(popular.map((product) => product.salesCount)).toEqual(
      [...popular].map((product) => product.salesCount).sort((a, b) => b - a),
    );
    expect(filterCatalog(products, { query: '', categoryId: 'electricidad', mode: 'popular' })
      .map((product) => product.id)).toEqual(['bombillo-led', 'cinta-aislante', 'cable-electrico']);
  });

  it('filtra últimas unidades y conserva búsqueda y categoría', () => {
    const lowStock = filterCatalog(products, { query: '', categoryId: null, mode: 'low-stock' });

    expect(lowStock.length).toBeGreaterThan(0);
    expect(lowStock.every((product) => product.sampleStockCount <= 5)).toBe(true);
    expect(filterCatalog(products, { query: 'taladro', categoryId: 'herramientas', mode: 'low-stock' })
      .map((product) => product.id)).toEqual(['taladro-percutor']);
  });
});
