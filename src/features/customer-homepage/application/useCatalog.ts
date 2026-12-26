import { useEffect, useRef, useState } from 'react';
import { ApiError } from '../../shared/data/api';
import { getCategories, getFeaturedOffers, getProducts } from '../../shared/data/catalogApi';
import type { Category, CategoryId, Product } from '../domain/catalog';
import type { CatalogMode } from './filterCatalog';

export const CATALOG_PAGE_SIZE = 12;

interface CatalogFilters {
  query: string;
  categoryId: CategoryId | null;
  mode: CatalogMode;
}

function message(error: unknown): string {
  return error instanceof ApiError ? error.message : 'No fue posible cargar el catálogo.';
}

export function useCatalog({ query, categoryId, mode }: CatalogFilters) {
  const [categories, setCategories] = useState<Category[]>([]);
  const [featured, setFeatured] = useState<Product[] | null>(null);
  const [items, setItems] = useState<Product[]>([]);
  const [pagination, setPagination] = useState({ page: 0, total: 0, totalPages: 0 });
  const [loading, setLoading] = useState(true);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState('');
  const [reloadVersion, setReloadVersion] = useState(0);
  const [debouncedQuery, setDebouncedQuery] = useState(query);
  const generation = useRef(0);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(query), query ? 200 : 0);
    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    let ignore = false;
    getCategories().then((value) => { if (!ignore) setCategories(value); }).catch(() => undefined);
    getFeaturedOffers().then((value) => { if (!ignore) setFeatured(value); }).catch(() => undefined);
    return () => { ignore = true; };
  }, [reloadVersion]);

  function request(page: number) {
    return getProducts({
      page,
      limit: CATALOG_PAGE_SIZE,
      search: debouncedQuery,
      category: categoryId ?? '',
      offersOnly: mode === 'offers',
      lowStockOnly: mode === 'low-stock',
      ...(mode === 'popular' ? { sort: 'bestSellers' as const } : {}),
    });
  }

  useEffect(() => {
    const current = ++generation.current;
    setLoading(true);
    setError('');
    setMoreError('');
    setLoadingMore(false);
    request(1).then((result) => {
      if (current !== generation.current) return;
      setItems(result.items);
      setPagination(result.pagination);
      setReady(true);
      setLoading(false);
    }).catch((requestError) => {
      if (current !== generation.current) return;
      setItems([]);
      setPagination({ page: 0, total: 0, totalPages: 0 });
      setError(message(requestError));
      setLoading(false);
    });
  }, [debouncedQuery, categoryId, mode, reloadVersion]);

  async function loadMore() {
    if (loading || loadingMore) return;
    const current = generation.current;
    setLoadingMore(true);
    setMoreError('');
    try {
      const result = await request(pagination.page + 1);
      if (current !== generation.current) return;
      setItems((previous) => {
        const seen = new Set(previous.map((product) => product.id));
        return [...previous, ...result.items.filter((product) => !seen.has(product.id))];
      });
      setPagination(result.pagination);
    } catch (requestError) {
      if (current === generation.current) setMoreError(message(requestError));
    } finally {
      if (current === generation.current) setLoadingMore(false);
    }
  }

  return {
    categories,
    featured,
    items,
    total: pagination.total,
    hasMore: !loading && pagination.page < pagination.totalPages,
    loading,
    ready,
    error,
    loadingMore,
    moreError,
    loadMore,
    reload: () => setReloadVersion((value) => value + 1),
  };
}
