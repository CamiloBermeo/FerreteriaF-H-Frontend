import { AlertTriangle, ArrowUpRight, Box, CircleDollarSign, PackageCheck, ShoppingCart } from 'lucide-react';
import { useEffect, useState } from 'react';
import { apiRequest } from '../../shared/data/api';
import type { AdminView } from '../domain/types';
import { formatPriceCop } from '../domain/utilities';

type DashboardRange = '7d' | '30d' | '1y';

interface AdminDashboardResponse {
  range: DashboardRange;
  currency: 'COP';
  valueMetricLabel: string;
  includesPaidSettlement: boolean;
  ordersByStatus: {
    NEW: number;
    IN_TRANSIT: number;
    DELIVERED: number;
    CANCELLED: number;
  };
  totalOrders: number;
  activeProductsCount: number;
  nonCancelledOrdersValueCop: number;
  series: Array<{ label: string; ordersCount: number; orderValueCop: number }>;
  topProducts: Array<{ productId: string; sku: string; name: string; unitsSold: number; orderValueCop: number }>;
  lowStockAlerts: Array<{ productId: string; sku: string; name: string; stock: number; threshold: number }>;
  settings: {
    lowStockThreshold: number;
    lowStockAlertsEnabled: boolean;
    minimumDiscountBadge: number;
  };
}

interface DashboardViewProps {
  onViewChange: (view: AdminView) => void;
}

export function DashboardView({ onViewChange }: DashboardViewProps) {
  const [range, setRange] = useState<DashboardRange>('30d');
  const [dashboard, setDashboard] = useState<AdminDashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let ignore = false;
    setLoading(true);
    setError('');
    void apiRequest<AdminDashboardResponse>(`/admin/dashboard?range=${range}`)
      .then((data) => {
        if (ignore) return;
        setDashboard(data);
        setLoading(false);
      })
      .catch((requestError: unknown) => {
        if (ignore) return;
        setError(requestError instanceof Error ? requestError.message : 'No fue posible cargar el dashboard.');
        setLoading(false);
      });
    return () => { ignore = true; };
  }, [range]);

  const maxSeriesValue = dashboard
    ? Math.max(1, ...dashboard.series.map((point) => point.orderValueCop))
    : 1;

  return (
    <div className="admin-dashboard">
      {error && <p className="admin-form-error" role="alert">{error}</p>}
      {loading && !dashboard && <p role="status">Cargando indicadores…</p>}

      {dashboard && (
        <>
          <section aria-label="Indicadores principales" className="admin-kpi-grid">
            <article className="admin-kpi-card">
              <div className="admin-kpi-icon steel"><ShoppingCart aria-hidden="true" size={20} /></div>
              <p>Total pedidos</p><strong>{dashboard.totalOrders}</strong>
              <span>{dashboard.ordersByStatus.NEW} nuevos · {dashboard.ordersByStatus.IN_TRANSIT} tránsito · {dashboard.ordersByStatus.DELIVERED} entregados</span>
            </article>
            <article className="admin-kpi-card">
              <div className="admin-kpi-icon emerald"><Box aria-hidden="true" size={20} /></div>
              <p>Productos activos</p><strong>{dashboard.activeProductsCount}</strong><span>Catálogo sincronizado con API</span>
            </article>
            <article className="admin-kpi-card">
              <div className="admin-kpi-icon amber"><CircleDollarSign aria-hidden="true" size={20} /></div>
              <p>Valor de pedidos</p><strong>{formatPriceCop(dashboard.nonCancelledOrdersValueCop)}</strong><span>No cancelados · no representa pagos cobrados</span>
            </article>
            <article className="admin-kpi-card">
              <div className="admin-kpi-icon red"><AlertTriangle aria-hidden="true" size={20} /></div>
              <p>Por agotarse</p><strong>{dashboard.lowStockAlerts.length}</strong><span>Umbral: {dashboard.settings.lowStockThreshold} unidades</span>
            </article>
          </section>

          <section className="admin-dashboard-grid">
            <article className="admin-panel admin-sales-panel">
              <div className="admin-panel-heading">
                <div><p>Comportamiento</p><h2>Valor de pedidos</h2></div>
                <div aria-label="Periodo del gráfico" className="admin-period-tabs" role="group">
                  {([['7d', '7 días'], ['30d', '30 días'], ['1y', 'Este año']] as const).map(([value, label]) =>
                    <button aria-pressed={range === value} className={range === value ? 'is-active' : ''} key={value} onClick={() => setRange(value)} type="button">{label}</button>,
                  )}
                </div>
              </div>
              {dashboard.series.length > 0 ? (
                <div aria-label={`Serie de pedidos de ${range === '7d' ? '7 días' : range === '30d' ? '30 días' : 'este año'}`} className="admin-bar-chart" role="img">
                  {dashboard.series.map((point) => (
                    <div key={point.label}>
                      <span style={{ height: `${Math.max(8, Math.round((point.orderValueCop / maxSeriesValue) * 100))}%` }} />
                      <small>{point.label.slice(-5)}</small>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="admin-empty">Sin pedidos en el periodo seleccionado.</p>
              )}
              <p className="admin-chart-summary">{dashboard.valueMetricLabel}.</p>
            </article>

            <article className="admin-panel admin-ranking">
              <div className="admin-panel-heading"><div><p>Productos</p><h2>Más vendidos</h2></div></div>
              {dashboard.topProducts.length > 0 ? (
                <ol>
                  {dashboard.topProducts.map((product) => (
                    <li key={product.productId}>
                      <span aria-hidden="true">📦</span>
                      <div><strong>{product.name}</strong><small>{product.unitsSold} unidades</small></div>
                      <b>{formatPriceCop(product.orderValueCop)}</b>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="admin-empty">Aún no hay productos vendidos en este periodo.</p>
              )}
            </article>
          </section>

          <section className="admin-panel admin-low-stock">
            <div className="admin-panel-heading">
              <div><p>Inventario</p><h2>Productos por agotarse</h2></div>
              <button className="admin-text-button" onClick={() => onViewChange('products')} type="button">Ver inventario <ArrowUpRight aria-hidden="true" size={16} /></button>
            </div>
            {dashboard.lowStockAlerts.length > 0 ? (
              <div className="admin-table-scroll">
                <table>
                  <thead><tr><th>Producto</th><th>Stock actual</th><th>Stock mínimo</th><th><span className="visually-hidden">Acción</span></th></tr></thead>
                  <tbody>{dashboard.lowStockAlerts.map((product) => (
                    <tr key={product.productId}><td>{product.name}</td><td><b className="stock-badge danger">{product.stock}</b></td><td>{product.threshold}</td><td><button className="admin-small-button" onClick={() => onViewChange('products')} type="button">Editar stock</button></td></tr>
                  ))}</tbody>
                </table>
              </div>
            ) : <p className="admin-empty"><PackageCheck aria-hidden="true" size={24} /> No hay productos bajo el umbral configurado.</p>}
          </section>
        </>
      )}
    </div>
  );
}
