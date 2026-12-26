import { Search } from 'lucide-react';
import type { Category, Product } from '../../domain/catalog';
import { CommercialHighlights } from './CommercialHighlights';
import { ProductCard } from './ProductCard';

interface CatalogViewProps {
  products: Product[];
  categories: Category[];
  onOpenProduct: (product: Product) => void;
  onAddProduct: (product: Product) => boolean | void;
  onResetFilters: () => void;
  offerProducts: Product[];
  total: number;
  busy: boolean;
  hasMore: boolean;
  loadingMore: boolean;
  moreError: string;
  onLoadMore: () => void;
}

export function CatalogView({
  products,
  categories,
  onOpenProduct,
  onAddProduct,
  onResetFilters,
  offerProducts,
  total,
  busy,
  hasMore,
  loadingMore,
  moreError,
  onLoadMore,
}: CatalogViewProps) {
  return (
    <>
      <CommercialHighlights onAddProduct={onAddProduct} onOpenProduct={onOpenProduct} products={offerProducts} />
      <section aria-busy={busy} aria-labelledby="catalog-title" className="catalog-section page-width" id="catalogo">
        <div className="catalog-heading">
          <div>
            <p className="eyebrow">SELECCIÓN FERRO · CATÁLOGO DE MUESTRA</p>
            <h2 id="catalog-title">Piezas para <span>hacer más.</span></h2>
          </div>
          <p className="catalog-description">Lo esencial para tus proyectos, reunido en un solo lugar.</p>
        </div>
        <p aria-live="polite" className="results-count" role="status">
          {busy ? 'Actualizando la selección…' : `${total} ${total === 1 ? 'producto' : 'productos'} en esta selección${hasMore ? ` · mostrando ${products.length}` : ''}`}
        </p>
        {products.length > 0 ? (
          <div className="product-grid">
            {products.map((product) => (
              <ProductCard
                categoryName={categories.find((category) => category.id === product.categoryId)?.name ?? 'Ferretería'}
                key={product.id}
                onAdd={() => onAddProduct(product)}
                onOpen={() => onOpenProduct(product)}
                product={product}
              />
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <Search aria-hidden="true" className="empty-icon" size={36} />
            <h3>No encontramos productos</h3>
            <p>Prueba con otro nombre o limpia los filtros para volver a ver el catálogo completo.</p>
            <button className="reset-button" onClick={onResetFilters} type="button">LIMPIAR BÚSQUEDA Y FILTROS</button>
          </div>
        )}
        {hasMore && (
          <div className="load-more">
            {moreError && <p className="identity-error" role="alert">{moreError}</p>}
            <button aria-busy={loadingMore} className="load-more-button" disabled={loadingMore} onClick={onLoadMore} type="button">
              {loadingMore ? 'Cargando…' : moreError ? 'Reintentar' : 'Cargar más productos'}
            </button>
          </div>
        )}
      </section>
    </>
  );
}
