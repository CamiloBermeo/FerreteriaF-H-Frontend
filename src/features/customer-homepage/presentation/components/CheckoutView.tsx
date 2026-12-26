import { ArrowLeft } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useAuth } from '../../../shared/application/AuthContext';
import { apiRequest, ApiError, mutationRequest } from '../../../shared/data/api';
import { paymentMethodLabels, type PaymentMethod } from '../../../shared/domain/orders';
import type { PaymentProof } from '../../application/checkout';
import { clearCheckoutAttempt, idempotencyKeyFor } from '../../../shared/data/checkoutAttempt';
import type { Cart } from '../../application/useCart';
import { formatPriceCop } from '../../domain/catalog';
import { CartIssues } from './CartDrawer';
import type { CustomerProfile } from './CustomerProfileView';
import { IdentityView } from './IdentityView';
import { TransferModal } from './TransferModal';

interface CheckoutViewProps {
  cart: Cart;
  onBackToCart: () => void;
  onHome: () => void;
  onViewOrders: () => void;
}

interface DeliveryDetails {
  fullName: string;
  phone: string;
  address: string;
  city: string;
  notes: string;
}

const EMPTY_DELIVERY: DeliveryDetails = { fullName: '', phone: '', address: '', city: '', notes: '' };

export function CheckoutView({ cart, onBackToCart, onHome, onViewOrders }: CheckoutViewProps) {
  const { authenticated, loading, user } = useAuth();
  const [details, setDetails] = useState<DeliveryDetails>(EMPTY_DELIVERY);
  const [email, setEmail] = useState('');
  const [prefill, setPrefill] = useState<'loading' | 'done' | 'error'>('loading');
  const [method, setMethod] = useState<PaymentMethod>('CASH_ON_DELIVERY');
  const [transferOpen, setTransferOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [confirmation, setConfirmation] = useState<{ number: string; method: PaymentMethod } | null>(null);
  const submitting = useRef(false);
  const confirmationRef = useRef<HTMLHeadingElement>(null);

  const lines = cart.products.map((product) => ({ product, quantity: cart.quantities[product.id] ?? 0 }));
  const total = lines.reduce((sum, line) => sum + line.product.priceCop * line.quantity, 0);

  useEffect(() => {
    // Precio y existencias actualizados antes de confirmar.
    void cart.verify();
  }, []);

  useEffect(() => {
    if (!authenticated) return;
    let ignore = false;
    setPrefill('loading');
    apiRequest<CustomerProfile>('/customer/profile').then((profile) => {
      if (ignore) return;
      setDetails((current) => ({
        fullName: current.fullName || profile.fullName || profile.name || '',
        phone: current.phone || profile.phone || '',
        address: current.address || profile.address || '',
        city: current.city || profile.city || '',
        notes: current.notes,
      }));
      setEmail(profile.email);
      setPrefill('done');
    }).catch(() => { if (!ignore) setPrefill('error'); });
    return () => { ignore = true; };
  }, [authenticated]);

  useEffect(() => {
    if (confirmation) confirmationRef.current?.focus();
  }, [confirmation]);

  async function createOrder(proof?: PaymentProof) {
    if (submitting.current || !cart.ready) return;
    submitting.current = true;
    setPending(true);
    setError('');
    const order = {
      items: lines.map(({ product, quantity }) => ({ productId: product.id, quantity })),
      delivery: details,
      paymentMethod: method,
    };
    try {
      const payload = await mutationRequest<{ id: string | number; orderNumber?: string }>('/orders', 'POST', {
        ...order,
        idempotencyKey: idempotencyKeyFor(`${user?.role ?? 'CLIENTE'}:${user?.id}`, JSON.stringify(order)),
        ...(proof ? { paymentProof: proof } : {}),
      });
      clearCheckoutAttempt();
      setTransferOpen(false);
      setConfirmation({ number: String(payload.orderNumber ?? payload.id), method });
      cart.clear();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'No fue posible crear el pedido.');
      if (requestError instanceof ApiError && requestError.statusCode === 409) void cart.verify();
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    setError('');
    if (method === 'BANK_TRANSFER') setTransferOpen(true);
    else void createOrder();
  }

  const home = (
    <button className="back-button" onClick={onHome} type="button"><ArrowLeft aria-hidden="true" size={18} /> Volver al inicio</button>
  );

  if (loading) return <div className="customer-state"><p role="status">Restaurando sesión…</p></div>;

  if (confirmation) {
    return (
      <div className="customer-account-page">
        {home}
        <section className="checkout-confirmation">
          <p className="eyebrow">PEDIDO CONFIRMADO</p>
          <h1 ref={confirmationRef} tabIndex={-1}>Gracias por tu compra</h1>
          <p role="status">
            Tu pedido <strong>#{confirmation.number}</strong> fue creado correctamente.{' '}
            {confirmation.method === 'BANK_TRANSFER'
              ? 'Revisaremos la foto de tu transferencia antes de despacharlo.'
              : 'Pagarás cuando lo recibas.'}
          </p>
          <button className="identity-submit" onClick={onViewOrders} type="button">Ver mis compras</button>
        </section>
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="customer-account-page">
        {home}
        <IdentityView title="Inicia sesión para continuar" />
        <p className="checkout-retained" role="status">Tu carrito se conserva mientras iniciamos tu sesión.</p>
      </div>
    );
  }

  const field = (key: keyof DeliveryDetails, value: string) => setDetails((current) => ({ ...current, [key]: value }));

  return (
    <div className="checkout-page">
      <div className="checkout-back">{home}</div>
      <section aria-labelledby="checkout-title" className="checkout-form-panel">
        <p className="eyebrow">FINALIZAR COMPRA</p>
        <h1 id="checkout-title">Datos de entrega</h1>
        {cart.units === 0 ? (
          <div className="empty-state"><h2>El carrito está vacío</h2><p>Agrega productos antes de continuar.</p><button className="reset-button" onClick={onHome} type="button">Ver catálogo</button></div>
        ) : (
          <form className="identity-form" onSubmit={submit}>
            {prefill === 'loading' && <p role="status">Cargando tus datos…</p>}
            {prefill === 'error' && <p className="identity-error" role="alert">No pudimos precargar tus datos. Escríbelos para continuar.</p>}
            {email && <p className="checkout-email">Compra a nombre de la cuenta <strong>{email}</strong></p>}
            <label>Nombre de quien recibe<input autoComplete="name" maxLength={160} name="fullName" onChange={(event) => field('fullName', event.target.value)} required value={details.fullName} /></label>
            <label>Teléfono<input autoComplete="tel" inputMode="tel" maxLength={32} name="phone" onChange={(event) => field('phone', event.target.value)} required type="tel" value={details.phone} /></label>
            <label>Dirección<input autoComplete="street-address" maxLength={300} name="address" onChange={(event) => field('address', event.target.value)} required value={details.address} /></label>
            <label>Ciudad<input autoComplete="address-level2" maxLength={120} name="city" onChange={(event) => field('city', event.target.value)} required value={details.city} /></label>
            <label>Notas de entrega (opcional)<textarea maxLength={500} name="notes" onChange={(event) => field('notes', event.target.value)} value={details.notes} /></label>
            <fieldset className="payment-methods">
              <legend>Método de pago</legend>
              {(['CASH_ON_DELIVERY', 'BANK_TRANSFER'] as const).map((value) => (
                <label key={value}>
                  <input checked={method === value} name="paymentMethod" onChange={() => setMethod(value)} type="radio" value={value} />
                  <span>
                    <strong>{paymentMethodLabels[value]}</strong>
                    <small>{value === 'CASH_ON_DELIVERY' ? 'Pagas al recibir el pedido.' : 'Ves la cuenta y el QR, y subes la foto. No pedimos datos bancarios.'}</small>
                  </span>
                </label>
              ))}
            </fieldset>
            <CartIssues issues={cart.issues} onSetQuantity={cart.setQuantity} />
            {cart.verifyError && (
              <div className="cart-issues" role="alert">
                <p>{cart.verifyError}</p>
                <button className="cart-issue-action" onClick={() => void cart.verify()} type="button">Reintentar</button>
              </div>
            )}
            {error && !transferOpen && <p className="identity-error" role="alert">{error}</p>}
            <button className="identity-submit" disabled={pending || !cart.ready} type="submit">
              {pending ? 'Creando pedido…' : method === 'BANK_TRANSFER' ? 'Continuar al pago' : 'Confirmar pedido'}
            </button>
          </form>
        )}
      </section>
      <aside aria-labelledby="checkout-summary-title" className="checkout-summary">
        <h2 id="checkout-summary-title">Resumen</h2>
        <ul>{lines.map(({ product, quantity }) => (
          <li key={product.id}><span>{quantity} × {product.name}</span><strong>{formatPriceCop(product.priceCop * quantity)}</strong></li>
        ))}</ul>
        <p><span>Total</span><strong>{formatPriceCop(total)}</strong></p>
        <button className="secondary-button" onClick={onBackToCart} type="button">Editar carrito</button>
      </aside>
      {transferOpen && (
        <TransferModal
          blocked={!cart.ready}
          error={error}
          onClose={() => { setTransferOpen(false); setError(''); }}
          onSubmit={(proof) => void createOrder(proof)}
          pending={pending}
          totalCop={total}
        />
      )}
    </div>
  );
}
