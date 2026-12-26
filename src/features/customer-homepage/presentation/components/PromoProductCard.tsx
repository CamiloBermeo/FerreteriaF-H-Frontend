import { ImageOff, Tag } from 'lucide-react';
import { useState } from 'react';
import { AddToCartButton } from './AddToCartButton';
import { formatPriceCop, getDiscountPercentage, isLowSampleStock, type Product } from '../../domain/catalog';

interface PromoProductCardProps {
  product: Product;
  onOpen: (product: Product) => void;
  onAdd: (product: Product) => boolean | void;
}

export function PromoProductCard({ product, onOpen, onAdd }: PromoProductCardProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const discount = getDiscountPercentage(product);
  const lowStock = isLowSampleStock(product);

  return (
    <article className="promo-product-card">
      <button
        aria-label={`Ver oferta de ${product.name}`}
        className="promo-card-image-button"
        onClick={() => onOpen(product)}
        type="button"
      >
        {discount !== null && <span className="promo-discount-badge">-{discount}%</span>}
        {lowStock && <span className="promo-stock-badge">Últimas unidades</span>}
        {product.images[0] && !imageFailed ? (
          <img
            alt={`${product.name}, ilustración de muestra`}
            height="180"
            onError={() => setImageFailed(true)}
            src={product.images[0].src}
            width="240"
          />
        ) : (
          <span aria-label="Imagen de muestra no disponible" className="promo-image-fallback" role="img">
            <ImageOff aria-hidden="true" size={30} />
            <span>Ilustración no disponible</span>
          </span>
        )}
      </button>
      <div className="promo-card-content">
        <p className="promo-card-category"><Tag aria-hidden="true" size={13} /> Oferta de muestra</p>
        <h3>{product.name}</h3>
        <div className="promo-card-prices">
          <strong>{formatPriceCop(product.priceCop)}</strong>
          {product.originalPriceCop && <del>{formatPriceCop(product.originalPriceCop)}</del>}
        </div>
        {lowStock && <p className="promo-low-stock">{product.sampleStockCount} unidades en muestra</p>}
        <AddToCartButton className="promo-add-button" label={`Agregar oferta ${product.name} al carrito`} onAdd={() => onAdd(product)} stock={product.sampleStockCount}>
          Agregar
        </AddToCartButton>
      </div>
    </article>
  );
}
