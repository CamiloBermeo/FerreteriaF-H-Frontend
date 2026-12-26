import type { CategoryId, Product } from '../../customer-homepage/domain/catalog';
import type { PaymentAuditEntry, PaymentMethod, PaymentStatus } from '../../shared/domain/orders';

export type AdminView = 'dashboard' | 'products' | 'orders' | 'profile' | 'settings';
export type OrderStatus = 'new' | 'transit' | 'delivered' | 'cancelled';

export interface OrderItem {
  productId: string;
  name: string;
  quantity: number;
  unitPriceCop: number;
}

export interface OrderHistory {
  status: OrderStatus;
  dateIso: string;
  description: string;
}

export interface AdminOrder {
  id: string;
  customerName: string;
  customerEmail: string;
  createdAtIso: string;
  status: OrderStatus;
  items: OrderItem[];
  history: OrderHistory[];
  paymentMethod?: PaymentMethod;
  paymentStatus?: PaymentStatus;
  rejectionReason?: string;
  paymentAudit?: PaymentAuditEntry[];
}

export interface AdminSettings {
  lowStockThreshold: number;
  lowStockAlertsEnabled: boolean;
  storeName: string;
  contactEmail: string;
  deliveryDays: number;
  notifications: {
    newOrders: boolean;
    cancelledOrders: boolean;
    lowStock: boolean;
  };
  minimumDiscountBadge: number;
}

export interface AdminProfile {
  fullName: string;
  email: string;
  phone: string;
  role: 'Administrador';
  avatarInitials: string;
}

export interface FerroSnapshot {
  products: Product[];
  orders: AdminOrder[];
  settings: AdminSettings;
  profile: AdminProfile;
}

export interface CategoryOption {
  id: CategoryId;
  name: string;
}
