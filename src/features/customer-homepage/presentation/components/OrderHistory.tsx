import { useEffect, useState } from 'react';
import { apiRequest, type Pagination } from '../../../shared/data/api';
import { paymentMethodLabels, paymentStatusLabels, type ApiOrderStatus, type PaymentMethod, type PaymentStatus } from '../../../shared/domain/orders';
import { formatPriceCop } from '../../domain/catalog';

export interface CustomerOrder {
  id: string | number;
  orderNumber?: string;
  status: ApiOrderStatus;
  totalCop: number;
  createdAtIso: string;
  paymentMethod?: PaymentMethod;
  paymentStatus?: PaymentStatus;
  rejectionReason?: string | null;
  items: Array<{ productId: string | number; name: string; quantity: number; unitPriceCop: number; lineTotalCop?: number }>;
  delivery?: { fullName: string; address: string; city: string };
}

const orderStatusLabels: Record<ApiOrderStatus, string> = {
  NEW: 'Recibido',
  IN_TRANSIT: 'En camino',
  DELIVERED: 'Entregado',
  CANCELLED: 'Cancelado',
};

const PAGE_SIZE = 5;
const dateFormat = new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeStyle: 'short' });

export function OrderHistory({ onBrowse }: { onBrowse: () => void }) {
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function load(nextPage: number, isCurrent: () => boolean = () => true) {
    setLoading(true);
    setError('');
    try {
      const result = await apiRequest<{ items: CustomerOrder[]; pagination: Pagination }>(`/orders?page=${nextPage}&limit=${PAGE_SIZE}`);
      if (!isCurrent()) return;
      setOrders((current) => {
        const previous = nextPage === 1 ? [] : current;
        const seen = new Set(previous.map((order) => String(order.id)));
        return [...previous, ...result.items.filter((order) => !seen.has(String(order.id)))]
          .sort((first, second) => second.createdAtIso.localeCompare(first.createdAtIso));
      });
      setPage(nextPage);
      setTotalPages(result.pagination.totalPages);
    } catch (requestError) {
      if (isCurrent()) setError(requestError instanceof Error ? requestError.message : 'No fue posible cargar tus compras.');
    } finally {
      if (isCurrent()) setLoading(false);
    }
  }

  useEffect(() => {
    let current = true;
    void load(1, () => current);
    return () => { current = false; };
  }, []);

  return (
    <section aria-labelledby="history-title" className="profile-panel order-history">
      <p className="eyebrow">TUS PEDIDOS</p>
      <h2 id="history-title">Historial de compras</h2>
      {orders.length > 0 && (
        <ul className="order-history-list">
          {orders.map((order) => (
            <li key={order.id}>
              <div className="order-history-head">
                <strong>#{order.orderNumber ?? order.id}</strong>
                <strong>{formatPriceCop(order.totalCop)}</strong>
              </div>
              <p className="order-history-date">{dateFormat.format(new Date(order.createdAtIso))}</p>
              <p className="order-history-tags">
                <span className={`order-tag status-${order.status.toLowerCase()}`}>{orderStatusLabels[order.status] ?? order.status}</span>
                {order.paymentMethod && <span className="order-tag">{paymentMethodLabels[order.paymentMethod]}</span>}
                {order.paymentStatus && <span className={`order-tag payment-${order.paymentStatus.toLowerCase()}`}>{paymentStatusLabels[order.paymentStatus]}</span>}
              </p>
              {order.paymentStatus === 'REJECTED' && (
                <p className="order-rejection">
                  {order.rejectionReason
                    ? `Tu pedido fue cancelado porque rechazamos la transferencia. Motivo: ${order.rejectionReason}`
                    : 'El pedido fue cancelado y la transferencia no se aprobó.'}
                </p>
              )}
              <details>
                <summary>Ver productos <span className="visually-hidden">del pedido {order.orderNumber ?? order.id}</span></summary>
                <ul>
                  {order.items.map((item) => (
                    <li key={item.productId}>
                      <span>{item.quantity} × {item.name}</span>
                      <span>{formatPriceCop(item.lineTotalCop ?? item.unitPriceCop * item.quantity)}</span>
                    </li>
                  ))}
                </ul>
                {order.delivery && <p>Entrega: {order.delivery.fullName}, {order.delivery.address}, {order.delivery.city}</p>}
              </details>
            </li>
          ))}
        </ul>
      )}
      {loading && <p role="status">Cargando tus compras…</p>}
      {error && (
        <div>
          <p className="identity-error" role="alert">{error}</p>
          <button className="secondary-button" onClick={() => void load(orders.length === 0 ? 1 : page + 1)} type="button">Reintentar</button>
        </div>
      )}
      {!loading && !error && orders.length === 0 && (
        <div className="empty-state">
          <h3>Todavía no tienes compras</h3>
          <p>Cuando hagas un pedido aparecerá aquí.</p>
          <button className="reset-button" onClick={onBrowse} type="button">Ver el catálogo</button>
        </div>
      )}
      {!loading && !error && page < totalPages && (
        <button className="load-more-button" onClick={() => void load(page + 1)} type="button">Ver compras anteriores</button>
      )}
    </section>
  );
}
