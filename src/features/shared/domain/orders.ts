export type ApiOrderStatus = 'NEW' | 'IN_TRANSIT' | 'DELIVERED' | 'CANCELLED';
export type PaymentMethod = 'CASH_ON_DELIVERY' | 'BANK_TRANSFER';
export type PaymentStatus = 'NOT_REQUIRED' | 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED';

export interface PaymentAuditEntry {
  action: string;
  adminName: string | null;
  reason: string | null;
  previousStatus: PaymentStatus | null;
  newStatus: PaymentStatus;
  createdAt: string;
}

export const paymentMethodLabels: Record<PaymentMethod, string> = {
  CASH_ON_DELIVERY: 'Contra entrega',
  BANK_TRANSFER: 'Transferencia bancaria',
};

export const paymentStatusLabels: Record<PaymentStatus, string> = {
  NOT_REQUIRED: 'Pago al recibir',
  PENDING_REVIEW: 'Transferencia en verificación',
  APPROVED: 'Pago aprobado',
  REJECTED: 'Transferencia rechazada',
};
