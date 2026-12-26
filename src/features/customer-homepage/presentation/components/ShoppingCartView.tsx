import { ArrowLeft, Minus, Plus, ShoppingCart } from 'lucide-react';
import { getCartSummary, getCartRecommendations, type CartQuantities } from '../../application/cart';
import type { Category, Product } from '../../domain/catalog';
import { formatPriceCop } from '../../domain/catalog';
import { ProductRecommendations } from './ProductRecommendations';

interface ShoppingCartViewProps {
  products: Product[];
  categories: Category[];
  quantities: CartQuantities;
  onBack: () => void;
  onOpenProduct: (product: Product) => void;
  onChangeQuantity: (product: Product, difference: number) => void;
}

export function ShoppingCartView({
  products,
  categories,
  quantities,
  onBack,
  onOpenProduct,
  onChangeQuantity,
}: ShoppingCartViewProps) {
  const summary = getCartSummary(products, quantities);

  return (
    <div className="cart-page page-width">
      <button className="back-button" onClick={onBack} type="button">
        <ArrowLeft aria-hidden="true" size={18} /> Seguir explorando
      </button>
      <div className="cart-heading">
        <div>
          <p className="eyebrow">TU SELECCIÓN LOCAL</p>
          <h1>Tu carrito</h1>
        </div>
        <span className="cart-units-label">{summary.totalUnits} {summary.totalUnits === 1 ? 'unidad' : 'unidades'}</span>
      </div>

      {summary.lines.length > 0 ? (
        <div className="cart-layout">
          <ul aria-label="Productos en el carrito" className="cart-list">
            {summary.lines.map(({ product, quantity, subtotalCop }) => (
              <li className="cart-line" key={product.id}>
                <img
                  alt=""
                  className="cart-line-image"
                  height="96"
                  loading="lazy"
                  src={product.images[0]?.src ?? '/images/demo-product-front.svg'}
                  width="128"
                />
                <div className="cart-line-details">
                  <a
                    className="cart-product-link"
                    href={`#producto-${product.id}`}
                    onClick={(event) => {
                      event.preventDefault();
                      onOpenProduct(product);
                    }}
                  >
                    {product.name}
                  </a>
                  <p className="sample-note">{formatPriceCop(product.priceCop)} · precio de muestra</p>
                  <div aria-label={`Cantidad de ${product.name}`} className="quantity-control" role="group">
                    <button
                      aria-label={`Disminuir cantidad de ${product.name}`}
                      disabled={quantity <= 1}
                      onClick={() => onChangeQuantity(product, -1)}
                      type="button"
                    >
                      <Minus aria-hidden="true" size={16} />
                    </button>
                    <span aria-live="polite" className="quantity-value">{quantity}</span>
                    <button
                      aria-label={`Aumentar cantidad de ${product.name}`}
                      onClick={() => onChangeQuantity(product, 1)}
                      type="button"
                    >
                      <Plus aria-hidden="true" size={16} />
                    </button>
                  </div>
                </div>
                <p className="cart-line-subtotal">
                  <span>Subtotal de línea</span>
                  <strong>{formatPriceCop(subtotalCop)}</strong>
                </p>
              </li>
            ))}
          </ul>
          <aside aria-label="Resumen del carrito" className="cart-total-card">
            <h2>Resumen</h2>
            <p><span>Unidades</span><strong>{summary.totalUnits}</strong></p>
            <p className="cart-grand-total"><span>Total de muestra</span><strong>{formatPriceCop(summary.totalCop)}</strong></p>
            <p className="demo-disclaimer">Este mockup no cobra ni procesa pedidos.</p>
          </aside>
        </div>
      ) : (
        <section aria-labelledby="cart-empty-title" className="cart-empty empty-state">
          <ShoppingCart aria-hidden="true" className="empty-icon" size={36} />
          <h2 id="cart-empty-title">Tu carrito está vacío</h2>
          <p>Aún no has agregado productos. Explora el catálogo de muestra para empezar.</p>
          <button className="reset-button" onClick={onBack} type="button">VOLVER AL CATÁLOGO</button>
        </section>
      )}

      <ProductRecommendations
        categories={categories}
        description="Opciones de muestra que todavía no están en tu carrito."
        onAddProduct={(product) => onChangeQuantity(product, 1)}
        onOpenProduct={onOpenProduct}
        products={getCartRecommendations(products, quantities)}
        title="También te puede interesar"
      />
    </div>
  );
}
