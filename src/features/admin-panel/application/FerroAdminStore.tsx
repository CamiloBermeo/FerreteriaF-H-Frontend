import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { AdminOrder, AdminProfile, AdminSettings, FerroSnapshot, OrderStatus } from '../domain/types';
import type { Category, Product } from '../../customer-homepage/domain/catalog';
import { AdminSessionContext } from './adminSession';
import { apiRequest, ApiError, mutationRequest, type ApiProductDto, type Pagination } from '../../shared/data/api';
import type { PaymentAuditEntry, PaymentMethod, PaymentStatus } from '../../shared/domain/orders';
import { getCategories, getProducts, mapProductDto, PLACEHOLDER_IMAGE } from '../../shared/data/catalogApi';
import { canTransitionOrder } from '../domain/utilities';

type ApiOrderStatus = 'NEW' | 'IN_TRANSIT' | 'DELIVERED' | 'CANCELLED';

export interface ApiOrderDto {
  id: string | number;
  orderNumber?: string;
  status: ApiOrderStatus | OrderStatus;
  createdAtIso: string;
  customer?: { id?: string; name?: string; email?: string; phone?: string };
  customerName?: string;
  customerEmail?: string;
  items: Array<{
    productId: string | number;
    name: string;
    quantity: number;
    unitPriceCop: number;
  }>;
  history?: Array<{
    status: ApiOrderStatus | OrderStatus;
    dateIso: string;
    note?: string | null;
    description?: string;
  }>;
  paymentMethod?: PaymentMethod;
  paymentStatus?: PaymentStatus;
  rejectionReason?: string | null;
  paymentAudit?: PaymentAuditEntry[];
}

/** Menor de 30 s para que el contador se vea actualizado dentro del plazo. */
export const PENDING_PAYMENTS_POLL_MS = 25_000;

export type OrderFilter = 'all' | 'pending-payment' | OrderStatus;
export type PaymentDecision = 'APPROVE' | 'REJECT';

const apiToUiStatus: Record<ApiOrderStatus, OrderStatus> = {
  NEW: 'new',
  IN_TRANSIT: 'transit',
  DELIVERED: 'delivered',
  CANCELLED: 'cancelled',
};

const uiToApiStatus: Record<OrderStatus, ApiOrderStatus> = {
  new: 'NEW',
  transit: 'IN_TRANSIT',
  delivered: 'DELIVERED',
  cancelled: 'CANCELLED',
};

function normalizeStatus(status: ApiOrderStatus | OrderStatus): OrderStatus {
  if (status in apiToUiStatus) return apiToUiStatus[status as ApiOrderStatus];
  return status as OrderStatus;
}

function defaultHistoryDescription(status: OrderStatus): string {
  if (status === 'new') return 'Pedido creado';
  if (status === 'transit') return 'Pedido puesto en tránsito';
  if (status === 'delivered') return 'Pedido entregado';
  return 'Pedido cancelado';
}

export function mapOrderDto(dto: ApiOrderDto): AdminOrder {
  const status = normalizeStatus(dto.status);
  return {
    ...(dto.paymentMethod ? { paymentMethod: dto.paymentMethod } : {}),
    ...(dto.paymentStatus ? { paymentStatus: dto.paymentStatus } : {}),
    ...(dto.rejectionReason ? { rejectionReason: dto.rejectionReason } : {}),
    ...(dto.paymentAudit ? { paymentAudit: dto.paymentAudit } : {}),
    id: String(dto.id),
    customerName: dto.customer?.name ?? dto.customerName ?? 'Cliente',
    customerEmail: dto.customer?.email ?? dto.customerEmail ?? '',
    createdAtIso: dto.createdAtIso,
    status,
    items: (dto.items ?? []).map((item) => ({
      productId: String(item.productId),
      name: item.name,
      quantity: item.quantity,
      unitPriceCop: item.unitPriceCop,
    })),
    history: (dto.history ?? []).map((entry) => {
      const entryStatus = normalizeStatus(entry.status);
      return {
        status: entryStatus,
        dateIso: entry.dateIso,
        description: entry.description ?? entry.note ?? defaultHistoryDescription(entryStatus),
      };
    }),
  };
}

interface FerroAdminStoreValue {
  snapshot: FerroSnapshot;
  categories: Category[];
  loading: boolean;
  error: string;
  reload: () => void;
  saveProducts: (products: Product[]) => void;
  /** `expectedStock` es el stock visto al abrir el formulario; evita pisar ventas simultáneas. */
  saveProduct: (product: Product, expectedStock?: number) => Promise<Product>;
  /** Vuelve a leer un producto del servidor. */
  reloadProduct: (productId: string) => Promise<Product | undefined>;
  removeProduct: (productId: string) => void;
  transitionOrder: (orderId: string, nextStatus: OrderStatus) => Promise<boolean>;
  saveSettings: (settings: AdminSettings) => Promise<void>;
  saveProfile: (profile: AdminProfile) => Promise<void>;
  pendingPayments: number;
  pendingPaymentsError: boolean;
  orderFilter: OrderFilter;
  setOrderFilter: (filter: OrderFilter) => void;
  loadOrder: (orderId: string) => Promise<void>;
  /** Devuelve el mensaje de error, o una cadena vacía si la decisión quedó registrada. */
  decidePayment: (orderId: string, decision: PaymentDecision, reason: string) => Promise<string>;
}

const FerroAdminStoreContext = createContext<FerroAdminStoreValue | null>(null);

export function FerroAdminStoreProvider({ children }: { children: ReactNode }) {
  const emptySnapshot: FerroSnapshot = {
    products: [],
    orders: [],
    settings: {
      lowStockThreshold: 5,
      lowStockAlertsEnabled: true,
      storeName: 'FERRO · FERRETERÍA',
      contactEmail: '',
      deliveryDays: 2,
      notifications: { newOrders: true, cancelledOrders: true, lowStock: true },
      minimumDiscountBadge: 2,
    },
    profile: { fullName: '', email: '', phone: '', role: 'Administrador', avatarInitials: '' },
  };
  const [snapshot, setSnapshot] = useState<FerroSnapshot>(emptySnapshot);
  const [categories, setCategories] = useState<Category[]>([]);
  const verifyAdmin = useContext(AdminSessionContext);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadVersion, setReloadVersion] = useState(0);
  const [pendingPayments, setPendingPayments] = useState(0);
  const [pendingPaymentsError, setPendingPaymentsError] = useState(false);
  const [orderFilter, setOrderFilter] = useState<OrderFilter>('all');
  const snapshotRef = useRef(snapshot);
  snapshotRef.current = snapshot;

  function upsertOrders(incoming: AdminOrder[]) {
    setSnapshot((current) => {
      const byId = new Map(incoming.map((order) => [order.id, order]));
      const known = new Set(current.orders.map((order) => order.id));
      return {
        ...current,
        orders: [
          ...incoming.filter((order) => !known.has(order.id)),
          ...current.orders.map((order) => ({ ...order, ...byId.get(order.id) })),
        ],
      };
    });
  }

  async function syncPendingPayments() {
    try {
      const result = await apiRequest<{ items: ApiOrderDto[]; pagination?: Pagination }>('/orders?paymentStatus=PENDING_REVIEW&limit=100');
      const pending = (result.items ?? []).map(mapOrderDto).filter((order) => order.paymentStatus === 'PENDING_REVIEW');
      // Se comprueba después de recibir: con sesión de cliente estos pedidos serían los suyos.
      if (!(await verifyAdmin())) return;
      setPendingPayments(result.pagination && pending.length > 0 ? result.pagination.total : pending.length);
      setPendingPaymentsError(false);
      const ids = new Set(pending.map((order) => order.id));
      const decidedElsewhere = snapshotRef.current.orders.some((order) => order.paymentStatus === 'PENDING_REVIEW' && !ids.has(order.id));
      if (decidedElsewhere) {
        const all = await apiRequest<{ items: ApiOrderDto[] }>('/orders?limit=100');
        if (!(await verifyAdmin())) return;
        upsertOrders((all.items ?? []).map(mapOrderDto));
      }
      upsertOrders(pending);
    } catch {
      setPendingPaymentsError(true);
    }
  }

  async function loadOrder(orderId: string) {
    const dto = await apiRequest<ApiOrderDto>(`/orders/${orderId}`);
    if (!(await verifyAdmin())) return;
    upsertOrders([mapOrderDto(dto)]);
  }

  useEffect(() => {
    // Espera la carga inicial para no perder estos pedidos al reemplazar la instantánea.
    if (loading) return;
    void syncPendingPayments();
    const timer = window.setInterval(() => void syncPendingPayments(), PENDING_PAYMENTS_POLL_MS);
    const onVisible = () => { if (document.visibilityState === 'visible') void syncPendingPayments(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [loading]);

  useEffect(() => {
    let ignore = false;
    setLoading(true);
    setError('');
    Promise.allSettled([
      getProducts({ limit: 100 }),
      apiRequest<{ items: ApiOrderDto[] }>('/orders?limit=100'),
      apiRequest<AdminSettings>('/admin/settings'),
      apiRequest<AdminProfile>('/admin/profile'),
      getCategories(),
    ]).then(async (results) => {
      if (ignore) return;
      const stillAdmin = await verifyAdmin();
      if (ignore) return;
      if (!stillAdmin) {
        // Sin conexión para comprobar la sesión no se aplica nada; si cambió, el acceso ya está en pantalla.
        setError('No fue posible comprobar la sesión. Intenta de nuevo.');
        setLoading(false);
        return;
      }
      const [productsResult, ordersResult, settingsResult, profileResult, categoriesResult] = results;
      if (categoriesResult.status === 'fulfilled') setCategories(categoriesResult.value);
      const next = { ...emptySnapshot };
      if (productsResult.status === 'fulfilled') next.products = productsResult.value.items;
      if (ordersResult.status === 'fulfilled') {
        next.orders = (ordersResult.value.items ?? []).map(mapOrderDto);
      }
      if (settingsResult.status === 'fulfilled') next.settings = settingsResult.value;
      if (profileResult.status === 'fulfilled') {
        const fullName = profileResult.value.fullName ?? '';
        const initials = profileResult.value.avatarInitials || fullName
          .split(/\s+/)
          .filter(Boolean)
          .slice(0, 2)
          .map((part) => part[0]?.toUpperCase() ?? '')
          .join('');
        next.profile = { ...profileResult.value, role: 'Administrador', avatarInitials: initials };
      }
      setSnapshot(next);
      const failure = results.find((result) => result.status === 'rejected');
      if (failure && failure.status === 'rejected') {
        setError(failure.reason instanceof Error ? failure.reason.message : 'No fue posible cargar datos del panel.');
      }
      setLoading(false);
    });
    return () => { ignore = true; };
  }, [reloadVersion]);

  const value = useMemo<FerroAdminStoreValue>(() => ({
    snapshot,
    categories,
    loading,
    error,
    reload: () => setReloadVersion((value) => value + 1),
    saveProducts(products) {
      setSnapshot((current) => ({ ...current, products }));
    },
    async reloadProduct(productId) {
      const fresh = (await getProducts({ ids: [productId], limit: 1 })).items[0];
      if (fresh) {
        setSnapshot((current) => ({ ...current, products: current.products.map((item) => item.id === fresh.id ? fresh : item) }));
      }
      return fresh;
    },
    async saveProduct(product, expectedStock) {
      const exists = snapshot.products.some((item) => item.id === product.id);
      const body = {
        name: product.name,
        categoryId: product.categoryId,
        price: product.priceCop,
        ...(product.originalPriceCop !== undefined ? { originalPrice: product.originalPriceCop } : {}),
        stock: product.sampleStockCount,
        description: product.description,
        images: product.images.filter((image) => image.src !== PLACEHOLDER_IMAGE),
        // Obligatorio al editar: sin él el servidor responde 400.
        ...(exists ? { expectedStock: expectedStock ?? snapshot.products.find((item) => item.id === product.id)!.sampleStockCount } : {}),
      };
      setError('');
      try {
        const saved = await (exists
          ? mutationRequest<ApiProductDto>(`/products/${product.id}`, 'PUT', body)
          : mutationRequest<ApiProductDto>('/products', 'POST', body));
        const mapped = mapProductDto(saved);
        setSnapshot((current) => ({
          ...current,
          products: exists
            ? current.products.map((item) => item.id === mapped.id ? mapped : item)
            : [...current.products, mapped],
        }));
        return mapped;
      } catch (requestError) {
        // El conflicto de stock se resuelve en el formulario, no como error del panel.
        if (requestError instanceof ApiError && requestError.code === 'STOCK_CHANGED') throw requestError;
        const message = requestError instanceof Error ? requestError.message : 'No fue posible guardar el producto.';
        setError(message);
        throw new Error(message);
      }
    },
    removeProduct(productId) {
      setError('');
      void mutationRequest<void>(`/products/${productId}`, 'DELETE')
        .then(() => setSnapshot((current) => ({ ...current, products: current.products.filter((product) => product.id !== productId) })))
        .catch((requestError) => setError(requestError instanceof Error ? requestError.message : 'No fue posible eliminar el producto.'));
    },
    async transitionOrder(orderId, nextStatus) {
      const order = snapshot.orders.find((item) => item.id === orderId);
      if (!order || !canTransitionOrder(order.status, nextStatus)) return false;
      if (nextStatus === 'transit' && (order.paymentStatus === 'PENDING_REVIEW' || order.paymentStatus === 'REJECTED')) return false;
      setError('');
      try {
        const saved = await mutationRequest<ApiOrderDto>(
          `/orders/${orderId}/status`,
          'PATCH',
          { status: uiToApiStatus[nextStatus] },
        );
        const mapped = mapOrderDto(saved);
        setSnapshot((current) => ({
          ...current,
          orders: current.orders.map((item) => item.id === orderId ? { ...item, ...mapped } : item),
        }));
        // Cancelar un pago pendiente cambia el contador.
        void syncPendingPayments();
        return true;
      } catch (requestError) {
        setError(requestError instanceof Error ? requestError.message : 'No fue posible cambiar el estado.');
        return false;
      }
    },
    async saveSettings(settings) {
      setError('');
      try {
        const saved = await mutationRequest<AdminSettings>('/admin/settings', 'PUT', settings);
        setSnapshot((current) => ({ ...current, settings: saved }));
      } catch (requestError) {
        const message = requestError instanceof Error ? requestError.message : 'No fue posible guardar la configuración.';
        setError(message);
        throw new Error(message);
      }
    },
    async saveProfile(profile) {
      setError('');
      try {
        const saved = await mutationRequest<AdminProfile>('/admin/profile', 'PUT', profile);
        setSnapshot((current) => ({
          ...current,
          profile: { ...saved, role: 'Administrador' },
        }));
      } catch (requestError) {
        const message = requestError instanceof Error ? requestError.message : 'No fue posible guardar el perfil.';
        setError(message);
        throw new Error(message);
      }
    },
    pendingPayments,
    pendingPaymentsError,
    orderFilter,
    setOrderFilter,
    loadOrder,
    async decidePayment(orderId, decision, reason) {
      try {
        const saved = await mutationRequest<ApiOrderDto>(`/orders/${orderId}/payment-decision`, 'POST', { decision, reason });
        upsertOrders([mapOrderDto(saved)]);
        await syncPendingPayments();
        return '';
      } catch (requestError) {
        const conflict = requestError instanceof ApiError && requestError.statusCode === 409;
        if (conflict) {
          await loadOrder(orderId).catch(() => undefined);
          await syncPendingPayments();
        }
        return requestError instanceof Error ? requestError.message : 'No fue posible registrar la decisión.';
      }
    },
  }), [snapshot, categories, loading, error, pendingPayments, pendingPaymentsError, orderFilter]);

  return <FerroAdminStoreContext.Provider value={value}>{children}</FerroAdminStoreContext.Provider>;
}

export function useFerroAdminStore(): FerroAdminStoreValue {
  const value = useContext(FerroAdminStoreContext);
  if (!value) throw new Error('FerroAdminStoreProvider no está disponible.');
  return value;
}
