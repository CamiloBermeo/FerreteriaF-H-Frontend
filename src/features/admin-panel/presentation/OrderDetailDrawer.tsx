import { X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { apiBlob } from '../../shared/data/api';
import { paymentMethodLabels, paymentStatusLabels } from '../../shared/domain/orders';
import { useModal } from '../../shared/presentation/useModal';
import { useFerroAdminStore, type PaymentDecision } from '../application/FerroAdminStore';
import type { AdminOrder } from '../domain/types';
import { formatPriceCop, orderTotal } from '../domain/utilities';
import { statusLabels } from './OrdersAdminView';

const dateFormat = new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeStyle: 'short' });

const auditActionLabels: Record<string, string> = {
  APPROVE: 'Aprobación',
  REJECT: 'Rechazo',
  CANCEL: 'Cancelación',
};

function PaymentProof({ orderId }: { orderId: string }) {
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let ignore = false;
    let objectUrl = '';
    setError('');
    setUrl('');
    apiBlob(`/orders/${orderId}/payment-proof`).then((blob) => {
      if (ignore) return;
      objectUrl = URL.createObjectURL(blob);
      setUrl(objectUrl);
    }).catch((problem: Error) => { if (!ignore) setError(problem.message); });
    return () => {
      ignore = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [orderId, attempt]);

  if (error) {
    return (
      <div>
        <p className="admin-form-error" role="alert">No se pudo cargar el comprobante. {error}</p>
        <button className="admin-secondary-button" onClick={() => setAttempt((value) => value + 1)} type="button">Reintentar</button>
      </div>
    );
  }
  if (!url) return <p role="status">Cargando comprobante…</p>;
  return (
    <figure className="admin-proof">
      <img alt={`Comprobante de transferencia del pedido ${orderId}`} height="360" src={url} width="360" />
      <figcaption><a href={url} rel="noreferrer" target="_blank">Abrir en tamaño completo</a></figcaption>
    </figure>
  );
}

function PaymentDecisionForm({ order }: { order: AdminOrder }) {
  const { decidePayment } = useFerroAdminStore();
  const [choice, setChoice] = useState<PaymentDecision | null>(null);
  const [reason, setReason] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!choice || pending) return;
    if (choice === 'REJECT' && !reason.trim()) {
      setError('Escribe el motivo del rechazo.');
      return;
    }
    setPending(true);
    setError('');
    const problem = await decidePayment(order.id, choice, reason.trim());
    setPending(false);
    setError(problem);
  }

  return (
    <form className="admin-decision" noValidate onSubmit={submit}>
      <div aria-label="Decisión sobre la transferencia" className="admin-decision-choices" role="group">
        {(['APPROVE', 'REJECT'] as const).map((value) => (
          <button
            aria-pressed={choice === value}
            className={value === 'APPROVE' ? 'admin-small-button success' : 'admin-small-button danger'}
            key={value}
            onClick={() => { setChoice(value); setError(''); }}
            type="button"
          >
            {value === 'APPROVE' ? 'Aprobar' : 'Rechazar'}
          </button>
        ))}
      </div>
      {choice && (
        <>
          <label>
            {choice === 'REJECT' ? 'Motivo del rechazo (lo verá el cliente)' : 'Observación (opcional)'}
            <textarea maxLength={500} name="reason" onChange={(event) => setReason(event.target.value)} required={choice === 'REJECT'} value={reason} />
          </label>
          {choice === 'REJECT' && <p className="admin-helper">El pedido quedará cancelado y el stock se repondrá.</p>}
          <button className={choice === 'REJECT' ? 'admin-danger-button' : 'admin-primary-button'} disabled={pending} type="submit">
            {pending ? 'Registrando…' : choice === 'REJECT' ? 'Confirmar rechazo' : 'Confirmar aprobación'}
          </button>
        </>
      )}
      {error && <p className="admin-form-error" role="alert">{error}</p>}
    </form>
  );
}

export function OrderDetailDrawer({ order, onClose }: { order: AdminOrder; onClose: () => void }) {
  const { loadOrder } = useFerroAdminStore();
  const [loadError, setLoadError] = useState('');
  const ref = useRef<HTMLElement>(null);
  useModal(ref, true, onClose);

  // El detalle trae la auditoría, que el listado puede no incluir.
  useEffect(() => {
    loadOrder(order.id).catch(() => setLoadError('No pudimos actualizar el detalle; se muestran los datos del listado.'));
  }, [order.id]);

  return (
    <div className="admin-modal-layer" role="presentation">
      <button aria-label="Cerrar detalle" className="admin-modal-overlay" onClick={onClose} tabIndex={-1} type="button" />
      <aside aria-labelledby="order-detail-title" aria-modal="true" className="admin-order-drawer" ref={ref} role="dialog">
        <header><div><p>Pedido #{order.id}</p><h2 id="order-detail-title">Detalle del pedido</h2></div><button aria-label="Cerrar" data-autofocus onClick={onClose} type="button"><X aria-hidden="true" size={20} /></button></header>
        <div className="admin-order-detail-body">
          {loadError && <p className="admin-form-error" role="alert">{loadError}</p>}
          <section><p className="admin-detail-label">Cliente</p><strong>{order.customerName}</strong><span>{order.customerEmail}</span></section>
          {order.paymentMethod && (
            <section>
              <p className="admin-detail-label">Pago</p>
              <strong>{paymentMethodLabels[order.paymentMethod]}</strong>
              {order.paymentStatus && <span role="status">{paymentStatusLabels[order.paymentStatus]}</span>}
              {order.rejectionReason && <span>Motivo: {order.rejectionReason}</span>}
              {order.paymentMethod === 'BANK_TRANSFER' && <PaymentProof orderId={order.id} />}
              {order.paymentStatus === 'PENDING_REVIEW' && <PaymentDecisionForm order={order} />}
            </section>
          )}
          {order.paymentAudit && order.paymentAudit.length > 0 && (
            <section>
              <p className="admin-detail-label">Auditoría del pago</p>
              <ul className="admin-audit">
                {order.paymentAudit.map((entry) => (
                  <li key={`${entry.action}-${entry.createdAt}`}>
                    <strong>{auditActionLabels[entry.action] ?? entry.action} · {entry.adminName ?? (entry.action === 'CANCEL' ? 'Cliente' : 'Sin identificar')}</strong>
                    <small>{dateFormat.format(new Date(entry.createdAt))}</small>
                    <small>{entry.previousStatus ? paymentStatusLabels[entry.previousStatus] : 'Sin estado'} → {paymentStatusLabels[entry.newStatus]}</small>
                    {entry.reason && <p>{entry.reason}</p>}
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section><p className="admin-detail-label">Productos</p><ul>{order.items.map((item) => <li key={item.productId}><span><strong>{item.name}</strong><small>{item.quantity} × {formatPriceCop(item.unitPriceCop)}</small></span><b>{formatPriceCop(item.quantity * item.unitPriceCop)}</b></li>)}</ul><div className="admin-order-total"><span>Total</span><strong>{formatPriceCop(orderTotal(order))}</strong></div></section>
          <section><p className="admin-detail-label">Historial de estados</p><ol className="admin-timeline">{order.history.map((item, index) => <li key={`${item.status}-${item.dateIso}`}><span>{index + 1}</span><div><strong>{statusLabels[item.status]}</strong><small>{dateFormat.format(new Date(item.dateIso))}</small><p>{item.description}</p></div></li>)}</ol></section>
        </div>
      </aside>
    </div>
  );
}
