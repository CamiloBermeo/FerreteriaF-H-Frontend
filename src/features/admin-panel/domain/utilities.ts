import type { AdminOrder, OrderStatus } from './types';
import type { Product } from '../../customer-homepage/domain/catalog';

export function formatPriceCop(price: number): string {
  return `${new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(price)} COP`;
}

export function calculateDiscountPercentage(previousPrice: number, currentPrice: number): number | null {
  if (!Number.isFinite(previousPrice) || !Number.isFinite(currentPrice)
    || previousPrice <= 0 || currentPrice <= 0 || currentPrice >= previousPrice) return null;
  const percentage = Math.round(((previousPrice - currentPrice) / previousPrice) * 100);
  return percentage > 0 ? percentage : null;
}

export function calculateOfferPrice(previousPrice: number, percentage: number): number | null {
  if (!Number.isFinite(previousPrice) || previousPrice <= 0
    || !Number.isFinite(percentage) || percentage <= 0 || percentage >= 100) return null;
  return Math.max(1, Math.round(previousPrice * (1 - percentage / 100)));
}

export function orderTotal(order: AdminOrder): number {
  return order.items.reduce((total, item) => total + item.quantity * item.unitPriceCop, 0);
}

export function canTransitionOrder(status: OrderStatus, nextStatus: OrderStatus): boolean {
  if (status === 'new') return nextStatus === 'transit' || nextStatus === 'cancelled';
  if (status === 'transit') return nextStatus === 'delivered';
  return false;
}

export function isLowStock(product: Product, threshold: number): boolean {
  return product.sampleStockCount <= threshold;
}
