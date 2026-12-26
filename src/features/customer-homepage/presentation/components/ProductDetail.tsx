import { useState } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight, ShoppingBag, ShoppingCart, Star } from 'lucide-react';
import { getRelatedProducts } from '../../application/cart';
import { formatPriceCop, isLowSampleStock, isSampleOffer, type Category, type Product } from '../../domain/catalog';
import { ProductRecommendations } from './ProductRecommendations';
import { AddToCartButton } from './AddToCartButton';

interface ProductDetailProps {
  product: Product;
  products: Product[];
  categories: Category[];
  onBack: () => void;
  onAddToCart: (product: Product) => boolean | void;
  onBuyNow: (product: Product) => void;
  onOpenProduct: (product: Product) => void;
}

export function ProductDetail({
  product,
  products,
  categories,
  onBack,
  onAddToCart,
  onBuyNow,
  onOpenProduct,
}: ProductDetailProps) {
  const [selectedImage, setSelectedImage] = useState(0);
  const [imageUnavailable, setImageUnavailable] = useState(false);
  const image = product.images[selectedImage];
  const categoryName = categories.find((category) => category.id === product.categoryId)?.name ?? 'Ferretería';
  const isOffer = isSampleOffer(product);
  const isLowStock = isLowSampleStock(product);

  function changeImage(direction: number) {
    setImageUnavailable(false);
    setSelectedImage((current) => (current + direction + product.images.length) % product.images.length);
  }

  return (
    <div className="detail-page page-width">
      <button className="back-button" onClick={onBack} type="button">
        <ArrowLeft aria-hidden="true" size={18} /> Volver al inicio
      </button>
      <div className="detail-layout">
        <section aria-label={`Galería de ${product.name}`} className="product-gallery">
          <div className="gallery-main">
            {product.badge && <span className="product-badge">{product.badge}</span>}
            {imageUnavailable || !image ? (
              <div aria-label={`Imagen de muestra no disponible: ${product.name}`} className="image-fallback" role="img">
                <span aria-hidden="true">{product.icon}</span>
                <p>Imagen local de muestra no disponible</p>
              </div>
            ) : (
              <img
                alt={image.alt}
                height="480"
                onError={() => setImageUnavailable(true)}
                src={image.src}
                width="640"
              />
            )}
            <button aria-label={`Imagen anterior de ${product.name}`} className="gallery-arrow gallery-previous" onClick={() => changeImage(-1)} type="button">
              <ChevronLeft aria-hidden="true" size={22} />
            </button>
            <button aria-label={`Imagen siguiente de ${product.name}`} className="gallery-arrow gallery-next" onClick={() => changeImage(1)} type="button">
              <ChevronRight aria-hidden="true" size={22} />
            </button>
          </div>
          <div aria-label="Elegir imagen del producto; también puedes usar las flechas del teclado" className="gallery-thumbnails" role="group">
            {product.images.map((galleryImage, index) => (
              <button
                aria-label={`Ver imagen ${index + 1} de ${product.name}`}
                aria-pressed={selectedImage === index}
                className={`gallery-thumbnail${selectedImage === index ? ' is-selected' : ''}`}
                key={galleryImage.src}
                onClick={() => {
                  setSelectedImage(index);
                  setImageUnavailable(false);
                }}
                onKeyDown={(event) => {
                  if (event.key === 'ArrowRight') {
                    event.preventDefault();
                    changeImage(1);
                  } else if (event.key === 'ArrowLeft') {
                    event.preventDefault();
                    changeImage(-1);
                  }
                }}
                type="button"
              >
                {imageUnavailable ? (
                  <span aria-hidden="true" className="thumbnail-fallback">{product.icon}</span>
                ) : (
                  <img
                    alt=""
                    height="72"
                    loading="lazy"
                    onError={() => setImageUnavailable(true)}
                    src={galleryImage.src}
                    width="96"
                  />
                )}
              </button>
            ))}
          </div>
          <p className="sample-note">Imágenes ilustrativas de demostración, no corresponden a inventario real.</p>
        </section>

        <section aria-labelledby="product-title" className="product-summary">
          <p className="eyebrow">{categoryName.toLocaleUpperCase('es-CO')} · PRODUCTO DE MUESTRA</p>
          <h1 id="product-title">{product.name}</h1>
          <p aria-label={`Calificación de muestra: ${product.rating} de 5`} className="rating-summary">
            <span aria-hidden="true"><Star fill="currentColor" size={17} /></span>
            <strong>{product.rating.toFixed(1)}</strong>
            <span>· {product.reviewCount} opiniones de muestra</span>
          </p>
          <div className="detail-price-row">
            <p className="detail-price">{formatPriceCop(product.priceCop)}</p>
            {isOffer && (
              <p className="detail-original-price">
                <del>{formatPriceCop(product.originalPriceCop ?? product.priceCop)}</del>
                <span>Precio anterior de muestra</span>
              </p>
            )}
          </div>
          <p className="sample-note">
            {isOffer ? 'Precio y promoción de muestra, no comerciales.' : 'Precio COP de muestra, no es una oferta comercial.'}
          </p>
          {isLowStock && product.sampleStockCount > 0 && <p className="product-stock-alert">Quedan {product.sampleStockCount} unidades (muestra)</p>}
          <p className="detail-description">{product.description}</p>
          <div className="detail-actions">
            <AddToCartButton className="add-to-cart-button detail-add-button" onAdd={() => onAddToCart(product)} stock={product.sampleStockCount}>
              <ShoppingCart aria-hidden="true" size={18} /> Agregar al carrito
            </AddToCartButton>
            <button className="buy-now-button" disabled={product.sampleStockCount <= 0} onClick={() => onBuyNow(product)} type="button">
              <ShoppingBag aria-hidden="true" size={18} /> Comprar ahora
            </button>
          </div>
          <p className="demo-disclaimer">Catálogo de demostración: precios e imágenes de muestra.</p>
        </section>
      </div>

      <section aria-labelledby="reviews-title" className="reviews-section">
        <div className="section-heading">
          <div>
            <p className="eyebrow">CONTENIDO FICTICIO</p>
            <h2 id="reviews-title">Opiniones de muestra</h2>
          </div>
          <p className="catalog-description">Las calificaciones y reseñas solo ilustran esta interfaz.</p>
        </div>
        <div className="review-grid">
          {product.reviews.map((review) => (
            <article className="review-card" key={review.id}>
              <p aria-label={`Calificación de muestra: ${review.rating} de 5`} className="review-rating">
                <Star aria-hidden="true" fill="currentColor" size={15} /> {review.rating.toFixed(1)} · Muestra
              </p>
              <h3>{review.title}</h3>
              <p>{review.comment}</p>
            </article>
          ))}
        </div>
      </section>

      <ProductRecommendations
        categories={categories}
        description="Artículos locales de muestra de la misma selección."
        onAddProduct={onAddToCart}
        onOpenProduct={onOpenProduct}
        products={getRelatedProducts(products, product)}
        title="Productos relacionados"
      />
    </div>
  );
}
