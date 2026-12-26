import { cleanup } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, vi } from 'vitest';
import { categories, products as seedProducts } from '../features/customer-homepage/data/sampleCatalog';
import type { Product } from '../features/customer-homepage/domain/catalog';
import type { AdminSettings } from '../features/admin-panel/domain/types';

interface MockOrderDto {
  id: string;
  orderNumber: string;
  status: 'NEW' | 'IN_TRANSIT' | 'DELIVERED' | 'CANCELLED';
  currency: 'COP';
  subtotalCop: number;
  discountCop: number;
  totalCop: number;
  customer: { id: string; name: string; email: string; phone: string };
  delivery: { fullName: string; phone: string; address: string; city: string; notes: string | null };
  items: Array<{
    productId: string;
    sku: string;
    name: string;
    quantity: number;
    regularPriceCop: number;
    unitPriceCop: number;
    discountCop: number;
    lineTotalCop: number;
  }>;
  history: Array<{
    id: string;
    previousStatus: 'NEW' | 'IN_TRANSIT' | 'DELIVERED' | 'CANCELLED' | null;
    status: 'NEW' | 'IN_TRANSIT' | 'DELIVERED' | 'CANCELLED';
    actorType: 'CLIENTE' | 'ADMINISTRADOR';
    actorId: string | null;
    note: string | null;
    dateIso: string;
  }>;
  createdAtIso: string;
  updatedAtIso: string;
}

function initialOrders(): MockOrderDto[] {
  return [{
    id: '1048',
    orderNumber: 'FER-1048',
    status: 'NEW',
    currency: 'COP',
    subtotalCop: 189900,
    discountCop: 20000,
    totalCop: 169900,
    customer: { id: '2', name: 'Carlos Gómez', email: 'carlos@example.com', phone: '3001234567' },
    delivery: { fullName: 'Carlos Gómez', phone: '3001234567', address: 'Calle 1', city: 'Bogotá', notes: null },
    items: [{
      productId: 'taladro-percutor',
      sku: 'FER-TA-650',
      name: 'Taladro percutor 650 W',
      quantity: 1,
      regularPriceCop: 189900,
      unitPriceCop: 169900,
      discountCop: 20000,
      lineTotalCop: 169900,
    }],
    history: [{
      id: '1',
      previousStatus: null,
      status: 'NEW',
      actorType: 'CLIENTE',
      actorId: '2',
      note: 'Pedido agregado',
      dateIso: '2026-12-21T09:30:00.000Z',
    }],
    createdAtIso: '2026-12-21T09:30:00.000Z',
    updatedAtIso: '2026-12-21T09:30:00.000Z',
  }];
}

let products: Product[] = structuredClone(seedProducts);
let orders: MockOrderDto[] = initialOrders();
let settings: AdminSettings = {
  lowStockThreshold: 5,
  lowStockAlertsEnabled: true,
  storeName: 'FERRO · FERRETERÍA',
  contactEmail: 'test@ferro.local',
  deliveryDays: 2,
  notifications: { newOrders: true, cancelledOrders: true, lowStock: true },
  minimumDiscountBadge: 2,
};
let adminProfile = { fullName: 'Prueba FERRO', email: 'test@ferro.local', phone: '3000000000', role: 'ADMINISTRADOR', avatarInitials: 'PF' };
let customerSession = false;

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), { status, headers: { 'Content-Type': 'application/json' } });
}

function productDto(product: Product): Product {
  return structuredClone(product);
}

globalThis.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = new URL(typeof input === 'string' ? input : input.toString(), window.location.origin);
  const path = url.pathname.replace(/^\/api/, '');
  const method = init?.method ?? 'GET';
  const body = init?.body ? JSON.parse(String(init.body)) as Record<string, unknown> : {};

  if (path === '/auth/csrf') return jsonResponse({ csrfToken: 'test-csrf-token' });
  if (path === '/auth/refresh') return jsonResponse({ statusCode: 401, message: 'Sesión no vigente.' }, 401);
  if (path === '/auth/logout') {
    customerSession = false;
    return jsonResponse({ message: 'Sesión cerrada.' });
  }
  if (path === '/auth/session') {
    const admin = window.location.pathname.startsWith('/panel');
    return jsonResponse({
      authenticated: admin || customerSession,
      user: admin
        ? { id: '1', email: adminProfile.email, role: 'ADMINISTRADOR', fullName: adminProfile.fullName }
        : customerSession ? { id: '2', email: 'customer@test.local', role: 'CLIENTE' } : null,
    });
  }
  if (path === '/categories') return jsonResponse({ items: categories.map((category) => ({ ...category, code: category.id })) });
  if (path === '/products/featured-offers') {
    return jsonResponse({ items: products.filter((item) => item.originalPriceCop !== undefined) });
  }
  if (path === '/products' && method === 'GET') {
    const search = (url.searchParams.get('search') ?? '').toLocaleLowerCase('es-CO');
    const category = url.searchParams.get('category') ?? '';
    const offersOnly = url.searchParams.get('offersOnly') === 'true';
    const lowStockOnly = url.searchParams.get('lowStockOnly') === 'true';
    const ids = url.searchParams.get('ids')?.split(',');
    const page = Number(url.searchParams.get('page') ?? '1');
    const limit = Number(url.searchParams.get('limit') ?? '100');
    const items = products.filter((product) =>
      (!search || product.name.toLocaleLowerCase('es-CO').includes(search))
      && (!category || product.categoryId === category)
      && (!offersOnly || product.originalPriceCop !== undefined)
      && (!lowStockOnly || product.sampleStockCount <= settings.lowStockThreshold)
      && (!ids || ids.includes(product.id)),
    );
    if (url.searchParams.get('sort') === 'bestSellers') items.sort((first, second) => second.salesCount - first.salesCount);
    return jsonResponse({
      items: items.slice((page - 1) * limit, page * limit).map(productDto),
      pagination: { page, limit, total: items.length, totalPages: Math.ceil(items.length / limit) },
    });
  }
  if (path.startsWith('/products/') && method === 'DELETE') {
    products = products.filter((item) => item.id !== path.split('/')[2]);
    return jsonResponse(null);
  }
  if (path.startsWith('/products/') && method === 'PUT') {
    const id = path.split('/')[2] ?? '';
    const existing = products.find((item) => item.id === id);
    if (!existing) return jsonResponse({ statusCode: 404, message: 'Producto no encontrado.' }, 404);
    const saved = { ...existing, name: String(body.name ?? existing.name), priceCop: Number(body.price ?? existing.priceCop) };
    products = products.map((item) => item.id === id ? saved : item);
    return jsonResponse(saved);
  }
  if (path === '/products' && method === 'POST') {
    const created: Product = {
      ...seedProducts[0]!,
      id: String(body.id ?? `created-${products.length + 1}`),
      name: String(body.name ?? 'Producto nuevo'),
      categoryId: (body.categoryId as Product['categoryId']) ?? 'herramientas',
      priceCop: Number(body.price ?? 1000),
      sampleStockCount: Number(body.stock ?? 0),
      description: String(body.description ?? ''),
    };
    products = [...products, created];
    return jsonResponse(created);
  }
  if (path === '/orders' && method === 'GET') {
    return jsonResponse({ items: orders, pagination: { page: 1, limit: 100, total: orders.length, totalPages: 1 } });
  }
  if (path.startsWith('/orders/') && path.endsWith('/status') && method === 'PATCH') {
    const id = path.split('/')[2] ?? '';
    const existing = orders.find((item) => item.id === id);
    if (!existing) return jsonResponse({ statusCode: 404, message: 'Pedido no encontrado.' }, 404);
    const status = body.status as MockOrderDto['status'];
    const next: MockOrderDto = {
      ...existing,
      status,
      history: [...existing.history, {
        id: String(existing.history.length + 1),
        previousStatus: existing.status,
        status,
        actorType: 'ADMINISTRADOR',
        actorId: '1',
        note: 'Estado actualizado por prueba.',
        dateIso: new Date().toISOString(),
      }],
      updatedAtIso: new Date().toISOString(),
    };
    orders = orders.map((item) => item.id === id ? next : item);
    return jsonResponse(next);
  }
  if (path === '/admin/settings' && method === 'GET') return jsonResponse(settings);
  if (path === '/admin/settings' && method === 'PUT') {
    settings = body as unknown as AdminSettings;
    return jsonResponse(settings);
  }
  if (path === '/admin/profile' && method === 'GET') return jsonResponse(adminProfile);
  if (path === '/admin/profile' && method === 'PUT') {
    adminProfile = { ...adminProfile, ...body } as typeof adminProfile;
    return jsonResponse(adminProfile);
  }
  if (path === '/admin/dashboard' && method === 'GET') {
    const range = url.searchParams.get('range') ?? '30d';
    const counts = { NEW: 0, IN_TRANSIT: 0, DELIVERED: 0, CANCELLED: 0 };
    let totalValue = 0;
    for (const order of orders) {
      counts[order.status] += 1;
      if (order.status !== 'CANCELLED') totalValue += order.totalCop;
    }
    return jsonResponse({
      range,
      currency: 'COP',
      valueMetricLabel: 'Valor de pedidos no cancelados (no representa pagos cobrados)',
      includesPaidSettlement: false,
      ordersByStatus: counts,
      totalOrders: orders.length,
      activeProductsCount: products.length,
      nonCancelledOrdersValueCop: totalValue,
      series: orders.length > 0 ? [{ label: '2026-12-21', ordersCount: orders.length, orderValueCop: totalValue }] : [],
      topProducts: [],
      lowStockAlerts: settings.lowStockAlertsEnabled
        ? products.filter((p) => p.sampleStockCount <= settings.lowStockThreshold).map((p) => ({
            productId: p.id,
            sku: p.id,
            name: p.name,
            stock: p.sampleStockCount,
            threshold: settings.lowStockThreshold,
          }))
        : [],
      settings: {
        lowStockThreshold: settings.lowStockThreshold,
        lowStockAlertsEnabled: settings.lowStockAlertsEnabled,
        minimumDiscountBadge: settings.minimumDiscountBadge,
      },
    });
  }
  if (path === '/customer/profile' && method === 'GET') return jsonResponse({ fullName: 'Cliente de prueba', email: 'customer@test.local', phone: '' });
  if (path === '/customer/profile' && method === 'PUT') return jsonResponse(body);
  if (path.startsWith('/auth/') && method === 'POST') {
    if (path.includes('/customer/')) customerSession = true;
    return jsonResponse({ id: 'customer-2', email: body.email ?? 'test@ferro.local' });
  }
  if (path === '/orders' && method === 'POST') return jsonResponse({ id: 'FER-NEW', orderNumber: 'FER-NEW' });
  if (path === '/admin/profile/password' && method === 'PATCH') return jsonResponse({ ok: true });

  return jsonResponse({ statusCode: 404, message: `Mock API sin ruta: ${method} ${path}` }, 404);
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  products = structuredClone(seedProducts);
  orders = initialOrders();
  settings = {
    lowStockThreshold: 5,
    lowStockAlertsEnabled: true,
    storeName: 'FERRO · FERRETERÍA',
    contactEmail: 'test@ferro.local',
    deliveryDays: 2,
    notifications: { newOrders: true, cancelledOrders: true, lowStock: true },
    minimumDiscountBadge: 2,
  };
  adminProfile = { fullName: 'Prueba FERRO', email: 'test@ferro.local', phone: '3000000000', role: 'ADMINISTRADOR', avatarInitials: 'PF' };
  customerSession = false;
});
