import { products as seedProducts } from '../../customer-homepage/data/sampleCatalog';
import type { AdminOrder, AdminSettings, FerroSnapshot } from '../domain/types';

export const FERRO_SNAPSHOT_KEY = 'ferro-admin-snapshot-v1';

const seedSettings: AdminSettings = {
  lowStockThreshold: 5,
  lowStockAlertsEnabled: true,
  storeName: 'FERRO · FERRETERÍA',
  contactEmail: 'ventas@ferro.demo',
  deliveryDays: 2,
  notifications: { newOrders: true, cancelledOrders: true, lowStock: true },
  minimumDiscountBadge: 2,
};

const seedOrders: AdminOrder[] = [
  {
    id: 'FER-1048',
    customerName: 'Carlos Gómez',
    customerEmail: 'carlos@example.com',
    createdAtIso: '2026-12-21T09:30:00.000Z',
    status: 'new',
    items: [
      { productId: 'taladro-percutor', name: 'Taladro percutor 650 W', quantity: 1, unitPriceCop: 169900 },
      { productId: 'guantes-proteccion', name: 'Guantes de protección reforzados', quantity: 2, unitPriceCop: 24900 },
    ],
    history: [{ status: 'new', dateIso: '2026-12-21T09:30:00.000Z', description: 'Pedido agregado' }],
  },
  {
    id: 'FER-1047',
    customerName: 'María Pérez',
    customerEmail: 'maria@example.com',
    createdAtIso: '2026-12-19T15:10:00.000Z',
    status: 'transit',
    items: [
      { productId: 'pintura-blanca', name: 'Pintura blanca interior · 1 galón', quantity: 2, unitPriceCop: 79900 },
    ],
    history: [
      { status: 'new', dateIso: '2026-12-19T15:10:00.000Z', description: 'Pedido agregado' },
      { status: 'transit', dateIso: '2026-12-20T08:20:00.000Z', description: 'Pedido puesto en tránsito' },
    ],
  },
  {
    id: 'FER-1046',
    customerName: 'Andrés Ruiz',
    customerEmail: 'andres@example.com',
    createdAtIso: '2026-12-14T12:00:00.000Z',
    status: 'delivered',
    items: [{ productId: 'cable-electrico', name: 'Cable eléctrico calibre 12 · 10 m', quantity: 3, unitPriceCop: 58900 }],
    history: [
      { status: 'new', dateIso: '2026-12-14T12:00:00.000Z', description: 'Pedido agregado' },
      { status: 'transit', dateIso: '2026-12-15T09:15:00.000Z', description: 'Pedido puesto en tránsito' },
      { status: 'delivered', dateIso: '2026-12-17T17:45:00.000Z', description: 'Pedido entregado' },
    ],
  },
];

export function createSeedSnapshot(): FerroSnapshot {
  return {
    products: seedProducts.map((product) => ({ ...product, images: [...product.images], reviews: [...product.reviews] })),
    orders: seedOrders,
    settings: { ...seedSettings, notifications: { ...seedSettings.notifications } },
    profile: {
      fullName: 'Camila Martínez',
      email: 'camila@ferro.demo',
      phone: '300 555 0184',
      role: 'Administrador',
      avatarInitials: 'CM',
    },
  };
}

export function loadFerroSnapshot(): FerroSnapshot {
  const fallback = createSeedSnapshot();
  try {
    const saved = localStorage.getItem(FERRO_SNAPSHOT_KEY);
    if (!saved) return fallback;
    const parsed = JSON.parse(saved) as Partial<FerroSnapshot>;
    if (!Array.isArray(parsed.products) || !Array.isArray(parsed.orders) || !parsed.settings || !parsed.profile) return fallback;
    return parsed as FerroSnapshot;
  } catch {
    return fallback;
  }
}

export function saveFerroSnapshot(snapshot: FerroSnapshot): void {
  localStorage.setItem(FERRO_SNAPSHOT_KEY, JSON.stringify(snapshot));
}
