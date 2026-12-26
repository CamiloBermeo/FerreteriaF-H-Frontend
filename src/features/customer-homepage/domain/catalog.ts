/** Código de categoría que entrega la API (`categoryId` del producto). Lo define el servidor. */
export type CategoryId = string;

export interface Category {
  id: CategoryId;
  name: string;
}

export interface ProductImage {
  src: string;
  alt: string;
}

export interface SampleReview {
  id: string;
  title: string;
  comment: string;
  rating: number;
}

export interface Product {
  id: string;
  name: string;
  categoryId: CategoryId;
  priceCop: number;
  originalPriceCop?: number;
  sampleStockCount: number;
  icon: string;
  salesCount: number;
  description: string;
  rating: number;
  reviewCount: number;
  images: ProductImage[];
  reviews: SampleReview[];
  relatedProductIds: string[];
  badge?: string;
}

export const LOW_SAMPLE_STOCK_THRESHOLD = 5;

export function isSampleOffer(product: Product): boolean {
  return product.originalPriceCop !== undefined && product.originalPriceCop > product.priceCop;
}

export function isLowSampleStock(product: Product): boolean {
  return product.sampleStockCount <= LOW_SAMPLE_STOCK_THRESHOLD;
}

const priceFormatter = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  maximumFractionDigits: 0,
});

export function formatPriceCop(price: number): string {
  return `${priceFormatter.format(price)} COP`;
}

export function getDiscountPercentage(product: Pick<Product, 'priceCop'> & { originalPriceCop?: number }): number | null {
  const previous = product.originalPriceCop;
  if (typeof previous !== 'number'
    || !Number.isFinite(previous)
    || !Number.isFinite(product.priceCop)
    || previous <= 0
    || product.priceCop <= 0
    || previous <= product.priceCop) {
    return null;
  }

  const percentage = Math.round(((previous - product.priceCop) / previous) * 100);
  return percentage > 0 ? percentage : null;
}
