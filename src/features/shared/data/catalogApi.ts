import { apiRequest, type ApiCategoryDto, type ApiProductDto, type Pagination } from './api';
import type { CategoryId, Product } from '../../customer-homepage/domain/catalog';

export interface ProductPageDto {
  items: ApiProductDto[];
  pagination: Pagination;
}

/** Relleno solo para mostrar productos sin foto; nunca se guarda en el servidor. */
export const PLACEHOLDER_IMAGE = '/images/demo-product-front.svg';

export function mapProductDto(dto: ApiProductDto): Product {
  const priceCop = dto.priceCop ?? dto.price ?? 0;
  const originalPriceCop = dto.originalPriceCop ?? dto.originalPrice;
  const stock = dto.stock ?? dto.stockCount ?? dto.sampleStockCount ?? 0;
  const images = (dto.images ?? []).map((image, index) =>
    typeof image === 'string'
      ? { src: image, alt: dto.name }
      : { src: image.src, alt: image.alt || `${dto.name}, imagen ${index + 1}` },
  );
  return {
    id: String(dto.id),
    name: dto.name,
    categoryId: dto.categoryId ?? (typeof dto.category === 'string' ? dto.category : ''),
    priceCop,
    ...(typeof originalPriceCop === 'number' && originalPriceCop > priceCop ? { originalPriceCop } : {}),
    sampleStockCount: stock,
    icon: dto.icon ?? '🧰',
    salesCount: dto.salesCount ?? 0,
    description: dto.description ?? '',
    rating: dto.rating ?? 0,
    reviewCount: dto.reviewCount ?? 0,
    images: images.length > 0 ? images : [{ src: PLACEHOLDER_IMAGE, alt: dto.name }],
    reviews: [],
    relatedProductIds: [],
    ...(dto.badge ? { badge: dto.badge } : {}),
  };
}

function codeFromName(name: string): string {
  return name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es-CO').replace(/[^a-z0-9]+/g, '-');
}

/**
 * Categorías identificadas por su código. `/categories` hoy solo entrega id y nombre, así que el
 * código se toma de los productos. El nombre solo se usa para categorías aún sin productos; un
 * código inexistente lo rechaza el servidor, nunca reasigna un producto.
 */
export async function getCategories(): Promise<{ id: CategoryId; name: string }[]> {
  const { items } = await apiRequest<{ items: ApiCategoryDto[] }>('/categories');
  const codes = new Map<string, string>();
  items.forEach((item) => { if (item.code) codes.set(String(item.id), item.code); });
  try {
    for (let page = 1, totalPages = 1; page <= totalPages && codes.size < items.length; page += 1) {
      const payload = await apiRequest<ProductPageDto>(`/products?page=${page}&limit=100`);
      totalPages = payload.pagination.totalPages;
      payload.items.forEach((product) => {
        if (typeof product.category === 'object' && product.categoryId) codes.set(String(product.category.id), product.categoryId);
      });
    }
  } catch {
    // Sin productos se conservan las categorías; el catálogo informa su propio error.
  }
  return items.map((item) => ({ id: codes.get(String(item.id)) ?? codeFromName(item.name), name: item.name }));
}

export async function getProducts(params: {
  page?: number;
  limit?: number;
  search?: string;
  category?: string;
  offersOnly?: boolean;
  lowStockOnly?: boolean;
  sort?: 'bestSellers';
  ids?: string[];
} = {}): Promise<{ items: Product[]; pagination: Pagination }> {
  const query = new URLSearchParams({
    page: String(params.page ?? 1),
    limit: String(params.limit ?? 100),
    search: params.search ?? '',
    category: params.category ?? '',
    offersOnly: params.offersOnly ? 'true' : '',
    lowStockOnly: params.lowStockOnly ? 'true' : '',
  });
  if (params.sort) query.set('sort', params.sort);
  if (params.ids) query.set('ids', params.ids.join(','));
  const payload = await apiRequest<ProductPageDto>(`/products?${query.toString()}`);
  return { items: payload.items.map(mapProductDto), pagination: payload.pagination };
}

export async function getFeaturedOffers(): Promise<Product[]> {
  const payload = await apiRequest<{ items: ApiProductDto[] }>('/products/featured-offers');
  return payload.items.map(mapProductDto);
}
