import { Bell, PackageSearch, Store } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useFerroAdminStore } from '../application/FerroAdminStore';

export function AdminSettingsView() {
  const { snapshot, saveSettings } = useFerroAdminStore();
  const [draft, setDraft] = useState(snapshot.settings);
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState(false);

  useEffect(() => {
    setDraft(snapshot.settings);
  }, [snapshot.settings]);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!Number.isInteger(draft.lowStockThreshold) || draft.lowStockThreshold < 1) {
      setMessage('La cantidad mínima debe ser un entero mayor o igual a 1.');
      return;
    }
    if (!draft.storeName.trim() || !draft.contactEmail.includes('@') || draft.deliveryDays < 0) {
      setMessage('Revisa el nombre comercial, correo y tiempo de entrega.');
      return;
    }
    if (!Number.isFinite(draft.minimumDiscountBadge) || draft.minimumDiscountBadge < 0 || draft.minimumDiscountBadge > 100) {
      setMessage('El umbral de descuento debe estar entre 0% y 100%.');
      return;
    }
    setPending(true);
    setMessage('Guardando configuración…');
    try {
      await saveSettings(draft);
      setMessage('Configuración guardada. Los indicadores se actualizaron.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'No fue posible guardar la configuración.');
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="admin-settings" onSubmit={save}>
      {message && (
        <p
          className={message.startsWith('Configuración') ? 'admin-success' : message.startsWith('Guardando') ? '' : 'admin-form-error'}
          role={message.startsWith('Configuración') || message.startsWith('Guardando') ? 'status' : 'alert'}
        >
          {message}
        </p>
      )}
      <section className="admin-panel admin-settings-card">
        <div className="admin-section-title"><PackageSearch aria-hidden="true" size={20} /><div><p>Inventario</p><h2>Alertas de inventario</h2></div></div>
        <label>Cantidad mínima global de stock<input min="1" onChange={(event) => setDraft({ ...draft, lowStockThreshold: Number(event.target.value) })} type="number" value={draft.lowStockThreshold} /></label>
        <label className="admin-toggle-row"><span><strong>Alertas visuales de stock bajo</strong><small>Mostrar indicadores en dashboard y productos.</small></span><input checked={draft.lowStockAlertsEnabled} onChange={(event) => setDraft({ ...draft, lowStockAlertsEnabled: event.target.checked })} type="checkbox" /></label>
      </section>

      <section className="admin-panel admin-settings-card">
        <div className="admin-section-title"><Store aria-hidden="true" size={20} /><div><p>Operación</p><h2>Parámetros de tienda</h2></div></div>
        <div className="admin-form-grid">
          <label>Nombre comercial<input onChange={(event) => setDraft({ ...draft, storeName: event.target.value })} value={draft.storeName} /></label>
          <label>Correo de contacto<input onChange={(event) => setDraft({ ...draft, contactEmail: event.target.value })} type="email" value={draft.contactEmail} /></label>
          <label>Moneda<input readOnly value="COP — Peso colombiano" /></label>
          <label>Tiempo estimado de entrega (días)<input min="0" onChange={(event) => setDraft({ ...draft, deliveryDays: Number(event.target.value) })} type="number" value={draft.deliveryDays} /></label>
        </div>
      </section>

      <section className="admin-panel admin-settings-card">
        <div className="admin-section-title"><Bell aria-hidden="true" size={20} /><div><p>Alertas</p><h2>Notificaciones</h2></div></div>
        {([
          ['newOrders', 'Nuevos pedidos'],
          ['cancelledOrders', 'Pedidos cancelados'],
          ['lowStock', 'Alertas de inventario bajo'],
        ] as const).map(([key, label]) => (
          <label className="admin-toggle-row" key={key}><span><strong>{label}</strong></span><input checked={draft.notifications[key]} onChange={(event) => setDraft({ ...draft, notifications: { ...draft.notifications, [key]: event.target.checked } })} type="checkbox" /></label>
        ))}
      </section>

      <section className="admin-panel admin-settings-card">
        <div className="admin-section-title"><PackageSearch aria-hidden="true" size={20} /><div><p>Catálogo</p><h2>Preferencias de promoción</h2></div></div>
        <label>Porcentaje mínimo para mostrar badge OFF<input min="0" max="100" onChange={(event) => setDraft({ ...draft, minimumDiscountBadge: Number(event.target.value) })} type="number" value={draft.minimumDiscountBadge} /></label>
        <p className="admin-helper">Los descuentos menores a este valor quedarán ocultos en la tienda cliente.</p>
      </section>
      <div className="admin-settings-footer"><button className="admin-primary-button" disabled={pending} type="submit">{pending ? 'Guardando…' : 'Guardar configuración'}</button></div>
    </form>
  );
}
