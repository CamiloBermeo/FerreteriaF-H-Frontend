import type { Product } from '../domain/catalog';
import { getDiscountPercentage } from '../domain/catalog';

export type CartQuantities = Record<string, number>;

export interface CartLine {
  product: Product;
  quantity: number;
  subtotalCop: number;
}

export interface CartSummary {
  lines: CartLine[];
  totalUnits: number;
  totalCop: number;
  estimatedSavingsCop: number;
}

export function getCartSummary(products: Product[], quantities: CartQuantities): CartSummary {
  const lines = products.flatMap((product) => {
    const quantity = quantities[product.id] ?? 0;
    return quantity > 0
      ? [{ product, quantity, subtotalCop: product.priceCop * quantity }]
      : [];
  });

  return {
    lines,
    totalUnits: lines.reduce((total, line) => total + line.quantity, 0),
    totalCop: lines.reduce((total, line) => total + line.subtotalCop, 0),
    estimatedSavingsCop: lines.reduce((total, line) => {
      const percentage = getDiscountPercentage(line.product);
      if (percentage === null || line.product.originalPriceCop === undefined) return total;
      return total + (line.product.originalPriceCop - line.product.priceCop) * line.quantity;
    }, 0),
  };
}

export function getCartRecommendations(products: Product[], quantities: CartQuantities): Product[] {
  return products
    .filter((product) => (quantities[product.id] ?? 0) === 0)
    .slice(0, 4);
}

export function getRelatedProducts(products: Product[], product: Product): Product[] {
  return product.relatedProductIds
    .filter((productId) => productId !== product.id)
    .map((productId) => products.find((candidate) => candidate.id === productId))
    .filter((candidate): candidate is Product => candidate !== undefined);
}
