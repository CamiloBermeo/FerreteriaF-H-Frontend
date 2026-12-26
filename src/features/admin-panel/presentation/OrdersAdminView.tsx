import { Check, Truck, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useFerroAdminStore, type OrderFilter } from '../application/FerroAdminStore';
import { paymentStatusLabels } from '../../shared/domain/orders';
import { OrderDetailDrawer } from './OrderDetailDrawer';
import type { AdminOrder, OrderStatus } from '../domain/types';
import { formatPriceCop, orderTotal } from '../domain/utilities';

export const statusLabels: Record<OrderStatus, string> = {
  new: 'Nuevo / Agregado',
  transit: 'En tránsito',
  delivered: 'Entregado',
  cancelled: 'Cancelado',
};

export function OrdersAdminView() {
  const { snapshot, transitionOrder, orderFilter: filter, setOrderFilter: setFilter, pendingPayments, pendingPaymentsError } = useFerroAdminStore();
  const [detailId, setDetailId] = useState<string | null>(null);
  const detail = snapshot.orders.find((order) => order.id === detailId);
  const [cancelOrder, setCancelOrder] = useState<AdminOrder | null>(null);

  const filtered = useMemo(
    () => filter === 'all'
      ? snapshot.orders
      : snapshot.orders.filter((order) => filter === 'pending-payment' ? order.paymentStatus === 'PENDING_REVIEW' : order.status === filter),
    [snapshot.orders, filter],
  );

  const counts: Record<OrderFilter, number> = {
    all: snapshot.orders.length,
    'pending-payment': pendingPayments,
    new: snapshot.orders.filter((order) => order.status === 'new').length,
    transit: snapshot.orders.filter((order) => order.status === 'transit').length,
    delivered: snapshot.orders.filter((order) => order.status === 'delivered').length,
    cancelled: snapshot.orders.filter((order) => order.status === 'cancelled').length,
  };

  return (
    <div className="admin-orders">
      <div className="admin-order-tabs" role="tablist" aria-label="Estados de pedido">
        {([['all', 'Todos'], ['pending-payment', 'Pagos por verificar'], ['new', 'Nuevos / Agregados'], ['transit', 'En tránsito'], ['delivered', 'Entregados'], ['cancelled', 'Cancelados']] as const).map(([value, label]) =>
          <button aria-selected={filter === value} key={value} onClick={() => setFilter(value)} role="tab" type="button">{label}<span>{counts[value]}</span></button>,
        )}
      </div>
      {pendingPaymentsError && <p className="admin-form-error" role="alert">No pudimos actualizar los pagos pendientes. Se reintentará solo.</p>}
      <div className="admin-table-panel">
        <div className="admin-table-scroll">
          <table className="admin-orders-table">
            <thead><tr><th>Pedido</th><th>Fecha / hora</th><th>Cliente</th><th>Ítems</th><th>Total</th><th>Estado</th><th>Acciones</th></tr></thead>
            <tbody>{filtered.length === 0 && <tr><td colSpan={7}><div className="admin-empty">{filter === 'pending-payment' ? 'No hay transferencias por verificar.' : 'No hay pedidos en esta vista.'}</div></td></tr>}{filtered.map((order) => (
              <tr key={order.id}>
                <td><button className="admin-order-id" onClick={() => setDetailId(order.id)} type="button">#{order.id}</button></td>
                <td>{new Intl.DateTimeFormat('es-CO', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(order.createdAtIso))}</td>
                <td><strong>{order.customerName}</strong><small>{order.customerEmail}</small></td>
                <td>{order.items.reduce((sum, item) => sum + item.quantity, 0)} productos</td>
                <td><strong>{formatPriceCop(orderTotal(order))}</strong></td>
                <td><span className={`admin-status ${order.status === 'new' ? 'blue' : order.status === 'transit' ? 'amber' : order.status === 'delivered' ? 'green' : 'red'}`}>{statusLabels[order.status]}</span>{order.paymentStatus && order.paymentStatus !== 'NOT_REQUIRED' && <small className={`admin-payment ${order.paymentStatus.toLowerCase()}`}>{paymentStatusLabels[order.paymentStatus]}</small>}</td>
                <td><div className="admin-order-actions">
                  {order.status === 'new' && <>{order.paymentStatus === 'PENDING_REVIEW'
                    ? <button className="admin-small-button" onClick={() => setDetailId(order.id)} type="button">Verificar pago</button>
                    : order.paymentStatus !== 'REJECTED' && <button className="admin-small-button" onClick={() => transitionOrder(order.id, 'transit')} type="button"><Truck aria-hidden="true" size={15} /> Poner en tránsito</button>}<button className="admin-small-button danger" onClick={() => setCancelOrder(order)} type="button">Cancelar</button></>}
                  {order.status === 'transit' && <button className="admin-small-button success" onClick={() => transitionOrder(order.id, 'delivered')} type="button"><Check aria-hidden="true" size={15} /> Marcar entregado</button>}
                  <button className="admin-icon-button" aria-label={`Ver detalle de ${order.id}`} onClick={() => setDetailId(order.id)} type="button">Ver</button>
                </div></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      </div>

      {detail && <OrderDetailDrawer key={detail.id} onClose={() => setDetailId(null)} order={detail} />}
      {cancelOrder && (
        <div className="admin-modal-layer" role="presentation"><button aria-label="Cerrar cancelación" className="admin-modal-overlay" onClick={() => setCancelOrder(null)} type="button" /><section aria-modal="true" aria-labelledby="cancel-title" className="admin-confirm-modal" role="alertdialog"><div className="admin-confirm-icon"><X aria-hidden="true" /></div><h2 id="cancel-title">Cancelar pedido</h2><p>¿Cancelar el pedido <strong>#{cancelOrder.id}</strong>? El cambio quedará registrado en el historial.</p><footer><button className="admin-secondary-button" onClick={() => setCancelOrder(null)} type="button">Volver</button><button className="admin-danger-button" onClick={() => { transitionOrder(cancelOrder.id, 'cancelled'); setCancelOrder(null); }} type="button">Cancelar pedido</button></footer></section></div>
      )}
    </div>
  );
}
