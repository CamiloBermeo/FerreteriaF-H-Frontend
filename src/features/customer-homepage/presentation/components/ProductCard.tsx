import type { CSSProperties } from 'react';
import { AddToCartButton } from './AddToCartButton';
import type { Product } from '../../domain/catalog';
import { formatPriceCop, isLowSampleStock, isSampleOffer } from '../../domain/catalog';

interface ProductCardProps {
  product: Product;
  categoryName: string;
  onOpen: () => void;
  onAdd: () => boolean | void;
}

export function ProductCard({ product, categoryName, onOpen, onAdd }: ProductCardProps) {
  const isOffer = isSampleOffer(product);
  const isLowStock = isLowSampleStock(product);

  return (
    <article className={`product-card tone-${product.categoryId}`}>
      <a
        aria-label={`Ver detalle de ${product.name}`}
        className="product-card-link"
        href={`#producto-${product.id}`}
        onClick={(event) => {
          event.preventDefault();
          onOpen();
        }}
      >
        <div aria-hidden="true" className="product-art">
          {product.badge && <span className="product-badge">{product.badge}</span>}
          <span className="product-emoji">{product.icon}</span>
          <span className="art-caption">FERRO · DEMO</span>
        </div>
        <div className="product-details">
          <p className="product-category">{categoryName}</p>
          <h3>{product.name}</h3>
          <div
            aria-label={`Calificación de muestra: ${product.rating.toFixed(1)} de 5, ${product.reviewCount} opiniones de muestra`}
            className="product-rating"
            role="img"
          >
            <span
              aria-hidden="true"
              className="rating-stars"
              style={{ '--rating-fill': `${(product.rating / 5) * 100}%` } as CSSProperties & { '--rating-fill': string }}
            >
              ★★★★★
            </span>
            <strong aria-hidden="true">{product.rating.toFixed(1)}</strong>
            <span className="visually-hidden">{product.reviewCount} opiniones de muestra</span>
          </div>
          <div className="product-price-row">
            <p className={`product-price${isOffer ? ' is-promo-price' : ''}`}>{formatPriceCop(product.priceCop)}</p>
            {isOffer && <del className="product-original-price">{formatPriceCop(product.originalPriceCop ?? product.priceCop)}</del>}
          </div>
          <p className="sample-note">Precio de muestra</p>
          {isOffer && <p className="product-promo-label">Oferta de muestra</p>}
          {isLowStock && product.sampleStockCount > 0 && <p className="product-stock-alert">Quedan {product.sampleStockCount} unidades (muestra)</p>}
          <p className="sample-note">Ventas de muestra: {product.salesCount}</p>
        </div>
      </a>
      <div className="product-card-action">
        <AddToCartButton className="add-to-cart-button" label={`Añadir ${product.name} al carrito`} onAdd={onAdd} stock={product.sampleStockCount}>
          <span aria-hidden="true">+</span> Añadir al carrito
        </AddToCartButton>
      </div>
    </article>
  );
}
