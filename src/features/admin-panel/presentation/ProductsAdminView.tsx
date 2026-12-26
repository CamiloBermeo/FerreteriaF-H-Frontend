import { ImageOff, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useFerroAdminStore } from '../application/FerroAdminStore';
import type { Category, CategoryId, Product } from '../../customer-homepage/domain/catalog';
import { PLACEHOLDER_IMAGE } from '../../shared/data/catalogApi';
import { ApiError } from '../../shared/data/api';
import { calculateDiscountPercentage, calculateOfferPrice, formatPriceCop, isLowStock } from '../domain/utilities';

type ProductDraft = Omit<Product, 'id' | 'icon' | 'salesCount' | 'rating' | 'reviewCount' | 'reviews' | 'relatedProductIds' | 'originalPriceCop' | 'badge'> & {
  id: string;
  promotionEnabled: boolean;
  originalPriceCop: number | undefined;
  badge?: string;
  expectedStock?: number;
};

const emptyDraft: ProductDraft = {
  id: '',
  name: '',
  categoryId: '',
  priceCop: 0,
  originalPriceCop: undefined,
  sampleStockCount: 0,
  description: '',
  images: [],
  promotionEnabled: false,
};

export function ProductsAdminView() {
  const { snapshot, categories, saveProduct, reloadProduct, removeProduct } = useFerroAdminStore();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<CategoryId | 'all'>('all');
  const [status, setStatus] = useState<'all' | 'offer' | 'low' | 'out'>('all');
  const [draft, setDraft] = useState<ProductDraft | null>(null);
  const [deleteProduct, setDeleteProduct] = useState<Product | null>(null);
  const [offerPercentage, setOfferPercentage] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const [success, setSuccess] = useState('');

  const filtered = useMemo(() => snapshot.products.filter((product) => {
    const matchesQuery = product.name.toLowerCase().includes(query.trim().toLowerCase());
    const matchesCategory = category === 'all' || product.categoryId === category;
    const matchesStatus = status === 'all'
      || (status === 'offer' && product.originalPriceCop !== undefined && product.originalPriceCop > product.priceCop)
      || (status === 'low' && isLowStock(product, snapshot.settings.lowStockThreshold) && product.sampleStockCount > 0)
      || (status === 'out' && product.sampleStockCount === 0);
    return matchesQuery && matchesCategory && matchesStatus;
  }), [snapshot.products, snapshot.settings.lowStockThreshold, query, category, status]);

  function openCreate() {
    setDraft({ ...emptyDraft, id: `producto-${Date.now()}` });
    setOfferPercentage('');
    setError('');
  }

  function openEdit(product: Product) {
    setDraft({
      ...emptyDraft,
      ...product,
      expectedStock: product.sampleStockCount,
      originalPriceCop: product.originalPriceCop,
      images: product.images.filter((image) => image.src !== PLACEHOLDER_IMAGE),
      promotionEnabled: product.originalPriceCop !== undefined && product.originalPriceCop > product.priceCop,
    });
    setOfferPercentage(product.originalPriceCop
      ? String(calculateDiscountPercentage(product.originalPriceCop, product.priceCop) ?? '')
      : '');
    setError('');
  }

  function updateOfferPrice(priceText: string) {
    if (!draft) return;
    const offerPrice = Number(priceText);
    setOfferPercentage(draft.originalPriceCop
      ? String(calculateDiscountPercentage(draft.originalPriceCop, offerPrice) ?? '')
      : '');
    setDraft({ ...draft, priceCop: offerPrice });
  }

  function changePromotionEnabled(enabled: boolean) {
    if (!draft) return;
    setDraft({
      ...draft,
      promotionEnabled: enabled,
      originalPriceCop: enabled
        ? (draft.originalPriceCop && draft.originalPriceCop > draft.priceCop ? draft.originalPriceCop : draft.priceCop)
        : undefined,
    });
  }

  async function saveDraft() {
    if (!draft) return;
    if (!draft.name.trim()) return setError('El nombre del producto es obligatorio.');
    if (!draft.categoryId) return setError('Elige una categoría.');
    if (!Number.isFinite(draft.priceCop) || draft.priceCop <= 0) return setError('El precio regular debe ser mayor que cero.');
    if (!Number.isInteger(draft.sampleStockCount) || draft.sampleStockCount < 0) return setError('El stock debe ser un entero mayor o igual a cero.');
    if (draft.promotionEnabled) {
      if (!draft.originalPriceCop || draft.originalPriceCop <= draft.priceCop) {
        return setError('La promoción debe tener un precio anterior mayor al precio de oferta.');
      }
    }
    const existing = snapshot.products.find((product) => product.id === draft.id);
    const regularPrice = draft.promotionEnabled && draft.originalPriceCop
      ? draft.originalPriceCop
      : draft.priceCop;
    const offerPrice = draft.promotionEnabled ? draft.priceCop : regularPrice;
    const product: Product = {
      id: draft.id,
      name: draft.name.trim(),
      categoryId: draft.categoryId,
      priceCop: draft.promotionEnabled ? offerPrice : regularPrice,
      ...(draft.promotionEnabled ? { originalPriceCop: regularPrice } : {}),
      sampleStockCount: draft.sampleStockCount,
      icon: existing?.icon ?? '🧰',
      salesCount: existing?.salesCount ?? 0,
      description: draft.description.trim(),
      rating: existing?.rating ?? 4.5,
      reviewCount: existing?.reviewCount ?? 0,
      images: draft.images,
      reviews: existing?.reviews ?? [],
      relatedProductIds: existing?.relatedProductIds ?? [],
      ...(existing?.badge ? { badge: existing.badge } : {}),
    };
    setPending(true);
    setError('');
    setSuccess('');
    try {
      await saveProduct(product, draft.expectedStock);
      setSuccess(existing ? 'Producto actualizado correctamente.' : 'Producto creado correctamente.');
      setDraft(null);
    } catch (requestError) {
      if (requestError instanceof ApiError && requestError.code === 'STOCK_CHANGED') {
        const fresh = await reloadProduct(draft.id).catch(() => undefined);
        if (fresh) {
          setDraft({ ...draft, sampleStockCount: fresh.sampleStockCount, expectedStock: fresh.sampleStockCount });
          setError(`El stock cambió mientras editabas: ahora hay ${fresh.sampleStockCount}. Actualizamos el campo; revísalo y guarda de nuevo.`);
        } else {
          setError('El stock cambió mientras editabas. Cierra el formulario y vuelve a abrirlo.');
        }
        return;
      }
      setError(requestError instanceof Error ? requestError.message : 'No fue posible guardar el producto.');
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="admin-products">
      <div className="admin-toolbar">
        <label className="admin-filter-search"><Search aria-hidden="true" size={18} /><span className="visually-hidden">Buscar producto</span><input aria-label="Buscar producto" onChange={(event) => setQuery(event.target.value)} placeholder="Buscar productos..." value={query} /></label>
        <label><span className="visually-hidden">Categoría</span><select aria-label="Filtrar por categoría" onChange={(event) => setCategory(event.target.value as CategoryId | 'all')} value={category}>
          <option value="all">Todas las categorías</option>{categories.map((option) => <option key={option.id} value={option.id}>{option.name}</option>)}
        </select></label>
        <label><span className="visually-hidden">Estado</span><select aria-label="Filtrar por estado" onChange={(event) => setStatus(event.target.value as typeof status)} value={status}>
          <option value="all">Todos los estados</option><option value="offer">En oferta</option><option value="low">Stock bajo</option><option value="out">Agotado</option>
        </select></label>
        <button className="admin-primary-button" onClick={openCreate} type="button"><Plus aria-hidden="true" size={18} /> Nuevo producto</button>
      </div>
      {success && <p className="admin-success" role="status">{success}</p>}

      <div className="admin-table-panel">
        <div className="admin-table-scroll">
          <table className="admin-products-table">
            <thead><tr><th>Producto</th><th>Categoría</th><th>Precio regular</th><th>Oferta / OFF</th><th>Stock</th><th>Estado</th><th>Acciones</th></tr></thead>
            <tbody>
              {filtered.map((product) => {
                const low = isLowStock(product, snapshot.settings.lowStockThreshold);
                const offer = product.originalPriceCop !== undefined && product.originalPriceCop > product.priceCop;
                const off = offer ? calculateDiscountPercentage(product.originalPriceCop!, product.priceCop) : null;
                return (
                  <tr key={product.id}>
                    <td><div className="admin-product-name"><span className="admin-product-thumb">{product.images[0] ? <img alt="" src={product.images[0].src} /> : <ImageOff aria-hidden="true" />}</span><strong>{product.name}</strong></div></td>
                    <td>{categoryLabel(categories, product.categoryId)}</td>
                    <td>{formatPriceCop(product.originalPriceCop ?? product.priceCop)}</td>
                    <td>{offer ? <><strong>{formatPriceCop(product.priceCop)}</strong>{off && off >= snapshot.settings.minimumDiscountBadge && <span className="admin-discount">-{off}%</span>}</> : '—'}</td>
                    <td><span className={`stock-badge ${product.sampleStockCount === 0 ? 'danger' : low ? 'warning' : 'success'}`}>{product.sampleStockCount}</span></td>
                    <td><span className={`admin-status ${offer ? 'amber' : product.sampleStockCount === 0 ? 'red' : 'green'}`}>{product.sampleStockCount === 0 ? 'Agotado' : offer ? 'En oferta' : low ? 'Stock bajo' : 'En stock'}</span></td>
                    <td><div className="admin-row-actions"><button aria-label={`Editar ${product.name}`} onClick={() => openEdit(product)} type="button"><Pencil aria-hidden="true" size={16} /></button><button aria-label={`Eliminar ${product.name}`} className="danger" onClick={() => setDeleteProduct(product)} type="button"><Trash2 aria-hidden="true" size={16} /></button></div></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {draft && (
        <div className="admin-modal-layer" role="presentation">
          <button aria-label="Cerrar formulario" className="admin-modal-overlay" onClick={() => setDraft(null)} type="button" />
          <aside aria-modal="true" aria-labelledby="product-form-title" className="admin-product-drawer" role="dialog">
            <header><div><p>Inventario</p><h2 id="product-form-title">{snapshot.products.some((product) => product.id === draft.id) ? 'Editar producto' : 'Nuevo producto'}</h2></div><button aria-label="Cerrar" onClick={() => setDraft(null)} type="button"><X aria-hidden="true" size={20} /></button></header>
            <div className="admin-form-body">
              {error && <p className="admin-form-error" role="alert">{error}</p>}
              <label>Nombre<input onChange={(event) => setDraft({ ...draft, name: event.target.value })} value={draft.name} /></label>
              <label>Descripción<textarea onChange={(event) => setDraft({ ...draft, description: event.target.value })} value={draft.description} /></label>
              <div className="admin-form-grid"><label>Categoría<select onChange={(event) => setDraft({ ...draft, categoryId: event.target.value as CategoryId })} value={draft.categoryId}><option value="">Elige una categoría</option>{draft.categoryId && !categories.some((option) => option.id === draft.categoryId) && <option value={draft.categoryId}>{draft.categoryId}</option>}{categories.map((option) => <option key={option.id} value={option.id}>{option.name}</option>)}</select></label><label>Stock<input min="0" onChange={(event) => setDraft({ ...draft, sampleStockCount: Number(event.target.value) })} type="number" value={draft.sampleStockCount} /></label></div>
              <label>URL o ruta de imagen<input onChange={(event) => setDraft({ ...draft, images: event.target.value ? [{ src: event.target.value, alt: `${draft.name}, imagen de demostración` }] : [] })} value={draft.images[0]?.src ?? ''} /></label>
              {draft.images[0] && <img className="admin-image-preview" alt="Vista previa del producto" src={draft.images[0].src} />}
              <label>Precio regular COP<input min="1" onChange={(event) => {
                const regularPrice = Number(event.target.value);
                setDraft(draft.promotionEnabled
                  ? { ...draft, originalPriceCop: regularPrice }
                  : { ...draft, priceCop: regularPrice, originalPriceCop: undefined });
              }} type="number" value={draft.promotionEnabled ? (draft.originalPriceCop ?? draft.priceCop) : draft.priceCop} /></label>
              <section className="admin-promo-block"><label className="admin-toggle-label"><span>Activar promoción / descuento</span><input checked={draft.promotionEnabled} onChange={(event) => changePromotionEnabled(event.target.checked)} type="checkbox" /></label>
                {draft.promotionEnabled && <div className="admin-form-grid"><label>Precio de oferta<input min="1" onChange={(event) => updateOfferPrice(event.target.value)} type="number" value={draft.priceCop} /></label><label>% OFF<input min="1" max="99" onChange={(event) => {
                  const percentage = Number(event.target.value);
                  setOfferPercentage(event.target.value);
                  if (!draft.originalPriceCop) return;
                  const offer = calculateOfferPrice(draft.originalPriceCop, percentage);
                  if (offer !== null) setDraft({ ...draft, priceCop: offer });
                }} type="number" value={offerPercentage} /></label></div>}
              </section>
            </div>
            <footer><button className="admin-secondary-button" disabled={pending} onClick={() => setDraft(null)} type="button">Cancelar</button><button className="admin-primary-button" disabled={pending} onClick={saveDraft} type="button">{pending ? 'Guardando…' : 'Guardar producto'}</button></footer>
          </aside>
        </div>
      )}

      {deleteProduct && (
        <div className="admin-modal-layer" role="presentation"><button aria-label="Cerrar confirmación" className="admin-modal-overlay" onClick={() => setDeleteProduct(null)} type="button" /><section aria-modal="true" aria-labelledby="delete-title" className="admin-confirm-modal" role="alertdialog"><div className="admin-confirm-icon"><Trash2 aria-hidden="true" /></div><h2 id="delete-title">Eliminar producto</h2><p>¿Eliminar <strong>{deleteProduct.name}</strong>? Esta acción también lo quitará del catálogo compartido.</p><footer><button className="admin-secondary-button" onClick={() => setDeleteProduct(null)} type="button">Cancelar</button><button className="admin-danger-button" onClick={() => { removeProduct(deleteProduct.id); setDeleteProduct(null); }} type="button">Eliminar</button></footer></section></div>
      )}
    </div>
  );
}

function categoryLabel(categories: Category[], categoryId: CategoryId): string {
  return categories.find((category) => category.id === categoryId)?.name ?? (categoryId || 'Sin categoría');
}
