import { isLowSampleStock, isSampleOffer, type CategoryId, type Product } from '../domain/catalog';

export type CatalogMode = 'popular' | 'offers' | 'low-stock' | null;
export interface CatalogFilters {
  query: string;
  categoryId: CategoryId | null;
  mode?: CatalogMode;
}

export function filterCatalog(products: Product[], filters: CatalogFilters): Product[] {
  const query = filters.query.trim().toLocaleLowerCase('es-CO');

  const filtered = products.filter((product) => {
    const matchesName = product.name.toLocaleLowerCase('es-CO').includes(query);
    const matchesCategory = filters.categoryId === null || product.categoryId === filters.categoryId;
    const matchesMode = filters.mode === 'offers'
      ? isSampleOffer(product)
      : filters.mode === 'low-stock'
        ? isLowSampleStock(product)
        : true;
    return matchesName && matchesCategory && matchesMode;
  });

  return filters.mode === 'popular'
    ? filtered.sort((first, second) => second.salesCount - first.salesCount)
    : filtered;
}
