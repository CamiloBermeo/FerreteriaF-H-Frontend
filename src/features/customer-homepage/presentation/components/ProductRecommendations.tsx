import { useRef } from 'react';
import type { Category, Product } from '../../domain/catalog';
import { ProductCard } from './ProductCard';

interface ProductRecommendationsProps {
  title: string;
  description: string;
  products: Product[];
  categories: Category[];
  onOpenProduct: (product: Product) => void;
  onAddProduct: (product: Product) => boolean | void;
}

export function ProductRecommendations({
  title,
  description,
  products,
  categories,
  onOpenProduct,
  onAddProduct,
}: ProductRecommendationsProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);

  function addProduct(product: Product) {
    headingRef.current?.focus();
    return onAddProduct(product);
  }

  return (
    <section aria-labelledby="recommendations-title" className="recommendations-section">
      <div className="section-heading">
        <div>
          <p className="eyebrow">SELECCIÓN DE MUESTRA</p>
          <h2 id="recommendations-title" ref={headingRef} tabIndex={-1}>{title}</h2>
        </div>
        <p className="catalog-description">{description}</p>
      </div>
      {products.length > 0 ? (
        <div className="product-grid">
          {products.map((product) => (
            <ProductCard
              categoryName={categories.find((category) => category.id === product.categoryId)?.name ?? 'Ferretería'}
              key={product.id}
              onAdd={() => addProduct(product)}
              onOpen={() => onOpenProduct(product)}
              product={product}
            />
          ))}
        </div>
      ) : (
        <p className="recommendations-empty" role="status">No hay otros productos de muestra para recomendar por ahora.</p>
      )}
    </section>
  );
}
