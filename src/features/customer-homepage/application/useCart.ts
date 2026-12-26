import { useCallback, useEffect, useState } from 'react';
import { ApiError } from '../../shared/data/api';
import { getProducts } from '../../shared/data/catalogApi';
import type { Product } from '../domain/catalog';
import type { CartQuantities } from './cart';

export const CART_STORAGE_KEY = 'ferro-cart-draft-v1';

export interface CartIssue {
  productId: string;
  name: string;
  kind: 'unavailable' | 'out-of-stock' | 'exceeds-stock';
  stock: number;
}

function readStoredCart(): CartQuantities {
  try {
    const saved = JSON.parse(localStorage.getItem(CART_STORAGE_KEY) ?? '{}') as Record<string, unknown>;
    return Object.fromEntries(Object.entries(saved).filter(
      (entry): entry is [string, number] => typeof entry[1] === 'number' && Number.isInteger(entry[1]) && entry[1] > 0,
    ));
  } catch {
    return {};
  }
}

function without(quantities: CartQuantities, ids: string[]): CartQuantities {
  const remaining = { ...quantities };
  ids.forEach((id) => { delete remaining[id]; });
  return remaining;
}

/**
 * Carrito independiente del catálogo visible: conserva una copia de cada producto visto
 * y pide al servidor (por id) los que falten.
 */
export function useCart() {
  const [quantities, setQuantities] = useState<CartQuantities>(readStoredCart);
  const [known, setKnown] = useState<Record<string, Product>>({});
  const [missing, setMissing] = useState<string[]>([]);
  const [verifying, setVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState('');

  useEffect(() => {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(quantities));
  }, [quantities]);

  const remember = useCallback((products: Product[]) => {
    if (products.length === 0) return;
    setKnown((current) => ({ ...current, ...Object.fromEntries(products.map((product) => [product.id, product])) }));
  }, []);

  const ids = Object.keys(quantities);
  const unresolved = ids.filter((id) => !known[id] && !missing.includes(id));
  const unresolvedKey = unresolved.join(',');

  /** Vuelve a consultar precio y existencias de las líneas del carrito. */
  async function verify(targetIds: string[] = ids) {
    if (targetIds.length === 0) return;
    setVerifying(true);
    setVerifyError('');
    try {
      // El servidor admite como máximo 100 identificadores por consulta.
      const batches = Array.from({ length: Math.ceil(targetIds.length / 100) }, (_, index) => targetIds.slice(index * 100, (index + 1) * 100));
      const items = (await Promise.all(batches.map((batch) => getProducts({ ids: batch, limit: 100 })))).flatMap((page) => page.items);
      remember(items);
      const found = new Set(items.map((product) => product.id));
      setMissing((current) => [
        ...current.filter((id) => !targetIds.includes(id)),
        ...targetIds.filter((id) => !found.has(id)),
      ]);
    } catch (error) {
      if (error instanceof ApiError && error.statusCode === 400) {
        // Borradores antiguos con identificadores que el servidor no reconoce.
        setQuantities((current) => without(current, targetIds.filter((id) => !/^\d+$/.test(id))));
      }
      setVerifyError('No pudimos comprobar las existencias de tu carrito.');
    } finally {
      setVerifying(false);
    }
  }

  useEffect(() => {
    if (unresolvedKey) void verify(unresolvedKey.split(','));
  }, [unresolvedKey]);

  const products = ids.flatMap((id) => (known[id] && !missing.includes(id) ? [known[id]] : []));
  const issues: CartIssue[] = ids.flatMap((id): CartIssue[] => {
    const product = known[id];
    const quantity = quantities[id] ?? 0;
    if (missing.includes(id)) return [{ productId: id, name: product?.name ?? 'Un producto guardado', kind: 'unavailable', stock: 0 }];
    if (!product || quantity <= product.sampleStockCount) return [];
    return [{
      productId: id,
      name: product.name,
      kind: product.sampleStockCount <= 0 ? 'out-of-stock' : 'exceeds-stock',
      stock: Math.max(0, product.sampleStockCount),
    }];
  });

  function setQuantity(id: string, quantity: number) {
    setQuantities((current) => (quantity > 0 ? { ...current, [id]: quantity } : without(current, [id])));
  }

  return {
    quantities,
    products,
    known,
    issues,
    units: ids.reduce((total, id) => total + (quantities[id] ?? 0), 0),
    verifying,
    verifyError,
    /** Todas las líneas resueltas y dentro de las existencias. */
    ready: unresolved.length === 0 && issues.length === 0,
    remember,
    verify,
    /** Devuelve false si no quedan unidades disponibles. */
    add(product: Product): boolean {
      remember([product]);
      const next = (quantities[product.id] ?? 0) + 1;
      if (next > product.sampleStockCount) return false;
      setQuantity(product.id, next);
      return true;
    },
    change(product: Product, difference: number) {
      const next = (quantities[product.id] ?? 0) + difference;
      setQuantity(product.id, difference > 0 ? Math.min(next, product.sampleStockCount) : next);
    },
    setQuantity,
    remove: (id: string) => setQuantity(id, 0),
    clear: () => setQuantities({}),
  };
}

export type Cart = ReturnType<typeof useCart>;
