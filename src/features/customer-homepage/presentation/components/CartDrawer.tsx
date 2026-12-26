import { Minus, Plus, ShoppingCart, Trash2, X } from 'lucide-react';
import { useRef } from 'react';
import { useModal } from '../../../shared/presentation/useModal';
import type { CartIssue } from '../../application/useCart';
import { getCartRecommendations, getCartSummary, type CartQuantities } from '../../application/cart';
import type { Product } from '../../domain/catalog';
import { formatPriceCop } from '../../domain/catalog';

interface CartDrawerProps {
  open: boolean;
  products: Product[];
  cartProducts: Product[];
  issues: CartIssue[];
  units: number;
  ready: boolean;
  verifyError: string;
  onSetQuantity: (productId: string, quantity: number) => void;
  onRetryVerify: () => void;
  quantities: CartQuantities;
  onClose: () => void;
  onChangeQuantity: (product: Product, difference: number) => void;
  onRemove: (product: Product) => void;
  onOpenProduct: (product: Product) => void;
  onAddProduct: (product: Product) => void;
  onContinueShopping: () => void;
  onCheckout: () => void;
}

export function CartIssues({ issues, onSetQuantity }: { issues: CartIssue[]; onSetQuantity: (productId: string, quantity: number) => void }) {
  if (issues.length === 0) return null;
  return (
    <div className="cart-issues" role="alert">
      <ul>
        {issues.map((issue) => (
          <li key={issue.productId}>
            <p>
              <strong>{issue.name}</strong>{' '}
              {issue.kind === 'unavailable' ? 'ya no está disponible.' : issue.kind === 'out-of-stock' ? 'se agotó.' : `solo tiene ${issue.stock} en existencia.`}
            </p>
            <button
              aria-label={issue.kind === 'exceeds-stock' ? `Ajustar ${issue.name} a ${issue.stock}` : `Quitar ${issue.name}`}
              className="cart-issue-action"
              onClick={() => onSetQuantity(issue.productId, issue.kind === 'exceeds-stock' ? issue.stock : 0)}
              type="button"
            >
              {issue.kind === 'exceeds-stock' ? `Ajustar a ${issue.stock}` : 'Quitar'}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function CartDrawer({
  open,
  products,
  cartProducts,
  issues,
  units,
  ready,
  verifyError,
  onSetQuantity,
  onRetryVerify,
  quantities,
  onClose,
  onChangeQuantity,
  onRemove,
  onOpenProduct,
  onAddProduct,
  onContinueShopping,
  onCheckout,
}: CartDrawerProps) {
  const drawerRef = useRef<HTMLElement>(null);
  const summary = getCartSummary(cartProducts, quantities);
  const recommendations = getCartRecommendations(products, quantities);
  useModal(drawerRef, open, onClose);

  if (!open) return null;

  return (
    <div className="cart-drawer-layer">
      <button aria-label="Cerrar carrito" className="cart-drawer-overlay" onClick={onClose} type="button" />
      <aside
        aria-modal="true"
        aria-labelledby="cart-drawer-title"
        className="cart-drawer"
        ref={drawerRef}
        role="dialog"
      >
        <header className="cart-drawer-header">
          <div>
            <p className="eyebrow">TU SELECCIÓN LOCAL</p>
            <h2 id="cart-drawer-title">Tu carrito <span>{units}</span></h2>
          </div>
          <button aria-label="Cerrar panel del carrito" className="cart-drawer-close" data-autofocus onClick={onClose} type="button">
            <X aria-hidden="true" size={20} />
          </button>
        </header>

        <div className="cart-drawer-body">
          <CartIssues issues={issues} onSetQuantity={onSetQuantity} />
          {verifyError && (
            <div className="cart-issues" role="alert">
              <p>{verifyError}</p>
              <button className="cart-issue-action" onClick={onRetryVerify} type="button">Reintentar</button>
            </div>
          )}
          {summary.lines.length > 0 ? (
            <ul aria-label="Productos en el carrito" className="cart-drawer-list">
              {summary.lines.map(({ product, quantity, subtotalCop }) => (
                <li className="cart-drawer-line" key={product.id}>
                  <img alt="" height="72" src={product.images[0]?.src ?? '/images/demo-product-front.svg'} width="72" />
                  <div className="cart-drawer-line-info">
                    <button className="cart-drawer-product-link" onClick={() => onOpenProduct(product)} type="button">
                      {product.name}
                    </button>
                    <p>{formatPriceCop(product.priceCop)}</p>
                    <div aria-label={`Cantidad de ${product.name}`} className="quantity-control" role="group">
                      <button aria-label={`Disminuir cantidad de ${product.name}`} onClick={() => onChangeQuantity(product, -1)} type="button">
                        <Minus aria-hidden="true" size={15} />
                      </button>
                      <span aria-live="polite" className="quantity-value">{quantity}</span>
                      <button aria-label={`Aumentar cantidad de ${product.name}`} disabled={quantity >= product.sampleStockCount} onClick={() => onChangeQuantity(product, 1)} type="button">
                        <Plus aria-hidden="true" size={15} />
                      </button>
                    </div>
                    {quantity >= product.sampleStockCount && product.sampleStockCount > 0 && (
                      <p className="cart-line-limit" role="status">Máximo disponible: {product.sampleStockCount}</p>
                    )}
                  </div>
                  <div className="cart-drawer-line-end">
                    <button aria-label={`Eliminar ${product.name} del carrito`} className="cart-remove-button" onClick={() => onRemove(product)} type="button">
                      <Trash2 aria-hidden="true" size={16} />
                    </button>
                    <strong>{formatPriceCop(subtotalCop)}</strong>
                  </div>
                </li>
              ))}
            </ul>
          ) : units > 0 ? (
            <p className="cart-loading" role="status">Comprobando tu carrito…</p>
          ) : (
            <section aria-labelledby="cart-empty-title" className="cart-drawer-empty">
              <ShoppingCart aria-hidden="true" size={38} />
              <h3 id="cart-empty-title">Tu carrito está vacío</h3>
              <p>Aún no has agregado productos.</p>
              <button className="reset-button" onClick={onContinueShopping} type="button">VOLVER AL CATÁLOGO</button>
            </section>
          )}

          {recommendations.length > 0 && (
            <section aria-labelledby="drawer-recommendations" className="cart-drawer-recommendations">
              <h3 id="drawer-recommendations">También te puede interesar</h3>
              <div>
                {recommendations.slice(0, 3).map((product) => (
                  <article key={product.id}>
                    <button className="drawer-recommendation-product" onClick={() => onOpenProduct(product)} type="button">
                      <img alt="" height="60" src={product.images[0]?.src ?? '/images/demo-product-front.svg'} width="60" />
                      <span>{product.name}</span>
                    </button>
                    <button aria-label={`Añadir recomendado ${product.name}`} disabled={product.sampleStockCount <= 0} onClick={() => onAddProduct(product)} type="button">+</button>
                  </article>
                ))}
              </div>
            </section>
          )}
        </div>

        {units > 0 && (
          <footer className="cart-drawer-footer">
            <div>
              <p><span>Subtotal</span><strong>{formatPriceCop(summary.totalCop)}</strong></p>
              <p className="cart-drawer-savings"><span>Ahorro estimado</span><strong>{formatPriceCop(summary.estimatedSavingsCop)}</strong></p>
            </div>
            <button
              className="checkout-demo-button"
              disabled={!ready}
              onClick={onCheckout}
              type="button"
            >
              Finalizar compra
            </button>
            {issues.length > 0 && <p className="checkout-message">Ajusta el carrito para finalizar la compra.</p>}
          </footer>
        )}
      </aside>
    </div>
  );
}
