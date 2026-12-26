import { useEffect, useState } from 'react';
import { useAuth } from '../../shared/application/AuthContext';
import { useCart } from '../application/useCart';
import { useCatalog } from '../application/useCatalog';
import type { CatalogMode } from '../application/filterCatalog';
import { storeConfig } from '../data/storeConfig';
import type { CategoryId, Product } from '../domain/catalog';
import { CartDrawer } from './components/CartDrawer';
import { CatalogView } from './components/CatalogView';
import { CheckoutView } from './components/CheckoutView';
import { CustomerProfileView } from './components/CustomerProfileView';
import { ProductDetail } from './components/ProductDetail';
import { StoreHeader } from './components/StoreHeader';

export function CustomerHomepage() {
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<CategoryId | null>(null);
  const [catalogMode, setCatalogMode] = useState<CatalogMode>(null);
  const [isCartDrawerOpen, setIsCartDrawerOpen] = useState(false);
  const [productId, setProductId] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const [route, setRoute] = useState(window.location.pathname);
  const catalog = useCatalog({ query, categoryId: selectedCategory, mode: catalogMode });
  const cart = useCart();
  const { user } = useAuth();
  const activeProduct = productId ? cart.known[productId] : undefined;
  const isStoreRoute = route !== '/checkout' && route !== '/mi-perfil';

  useEffect(() => {
    cart.remember([...catalog.items, ...(catalog.featured ?? [])]);
  }, [catalog.items, catalog.featured]);

  useEffect(() => {
    function syncRoute() {
      setRoute(window.location.pathname);
    }
    window.addEventListener('popstate', syncRoute);
    return () => window.removeEventListener('popstate', syncRoute);
  }, []);

  function navigate(path: string) {
    if (window.location.pathname !== path) window.history.pushState({}, '', path);
    setRoute(path);
    window.scrollTo?.({ top: 0, behavior: 'instant' });
  }

  /** Vuelve al catálogo desde cualquier vista sin recargar ni tocar el carrito. */
  function goHome() {
    setProductId(null);
    navigate('/');
  }

  function showCatalog() {
    const wasElsewhere = !isStoreRoute || productId !== null;
    setProductId(null);
    if (!isStoreRoute) navigate('/');
    // Tras pintar el catálogo, deja los resultados a la vista.
    if (wasElsewhere || window.scrollY > 0) {
      window.setTimeout(() => document.getElementById('catalogo')?.scrollIntoView?.({ block: 'start' }), 0);
    }
  }

  function openProduct(product: Product) {
    cart.remember([product]);
    setProductId(product.id);
    navigate('/');
  }

  function addProduct(product: Product): boolean {
    const added = cart.add(product);
    setAnnouncement(added
      ? `${product.name}: se agregó una unidad al carrito.`
      : `${product.name}: no hay más unidades disponibles.`);
    return added;
  }

  function changeQuantity(product: Product, difference: number) {
    cart.change(product, difference);
    setAnnouncement(`${product.name}: cantidad del carrito actualizada.`);
  }

  function removeProduct(product: Product) {
    cart.remove(product.id);
    setAnnouncement(`${product.name}: se eliminó del carrito.`);
  }

  function openCart() {
    setIsCartDrawerOpen(true);
    void cart.verify();
  }

  function resetFilters() {
    setQuery('');
    setSelectedCategory(null);
    setCatalogMode(null);
  }

  function renderCatalog() {
    if (!catalog.ready && catalog.loading) {
      return <section aria-busy="true" className="customer-state"><p role="status">Cargando catálogo…</p></section>;
    }
    if (catalog.error) {
      return (
        <section className="customer-state" role="alert">
          <h1>No fue posible cargar el catálogo</h1>
          <p>{catalog.error}</p>
          <button className="reset-button" onClick={catalog.reload} type="button">Reintentar</button>
        </section>
      );
    }
    if (activeProduct) {
      return (
        <ProductDetail
          categories={catalog.categories}
          key={activeProduct.id}
          onAddToCart={addProduct}
          onBack={goHome}
          onBuyNow={(product) => {
            addProduct(product);
            openCart();
          }}
          onOpenProduct={openProduct}
          product={activeProduct}
          products={Object.values(cart.known)}
        />
      );
    }
    return (
      <CatalogView
        busy={catalog.loading}
        categories={catalog.categories}
        hasMore={catalog.hasMore}
        loadingMore={catalog.loadingMore}
        moreError={catalog.moreError}
        offerProducts={catalog.featured ?? catalog.items}
        onAddProduct={addProduct}
        onLoadMore={() => void catalog.loadMore()}
        onOpenProduct={openProduct}
        onResetFilters={resetFilters}
        products={catalog.items}
        total={catalog.total}
      />
    );
  }

  return (
    <>
      <a className="skip-link" href="#contenido">Saltar al contenido</a>
      <div className="announcement">
        <span>{storeConfig.slogan.toLocaleUpperCase('es-CO')}</span>
        <span className="announcement-detail">{storeConfig.address}</span>
      </div>
      <StoreHeader
        cartUnits={cart.units}
        categories={catalog.categories}
        mode={catalogMode}
        onAccount={() => navigate('/mi-perfil')}
        onCategorySelect={(categoryId) => {
          setSelectedCategory(categoryId);
          if (categoryId === null) setCatalogMode(null);
          showCatalog();
        }}
        onHome={goHome}
        onModeChange={(mode) => {
          setCatalogMode(mode);
          showCatalog();
        }}
        onNavigateCatalog={showCatalog}
        onOpenCart={openCart}
        onQueryChange={(nextQuery) => {
          setQuery(nextQuery);
          setProductId(null);
          if (!isStoreRoute) navigate('/');
        }}
        products={catalog.items}
        query={query}
        selectedCategory={selectedCategory}
      />
      <p aria-live="polite" className="visually-hidden" role="status">{announcement}</p>
      <main id="contenido">
        {route === '/mi-perfil' ? (
          <CustomerProfileView onHome={goHome} />
        ) : route === '/checkout' ? (
          <CheckoutView
            // Otra cuenta empieza con el formulario vacío: nada del cliente anterior se conserva.
            key={user?.id ?? 'sin-sesion'}
            cart={cart}
            onBackToCart={() => {
              goHome();
              openCart();
            }}
            onHome={goHome}
            onViewOrders={() => navigate('/mi-perfil')}
          />
        ) : renderCatalog()}
      </main>

      <CartDrawer
        cartProducts={cart.products}
        issues={cart.issues}
        onAddProduct={addProduct}
        onChangeQuantity={changeQuantity}
        onCheckout={() => {
          setIsCartDrawerOpen(false);
          navigate('/checkout');
        }}
        onClose={() => setIsCartDrawerOpen(false)}
        onContinueShopping={() => {
          setIsCartDrawerOpen(false);
          goHome();
        }}
        onOpenProduct={(product) => {
          setIsCartDrawerOpen(false);
          openProduct(product);
        }}
        onRemove={removeProduct}
        onRetryVerify={() => void cart.verify()}
        onSetQuantity={cart.setQuantity}
        open={isCartDrawerOpen}
        products={catalog.items}
        quantities={cart.quantities}
        ready={cart.ready}
        units={cart.units}
        verifyError={cart.verifyError}
      />

      <footer className="site-footer">
        <a
          aria-label="Ferro, volver al inicio"
          className="brand footer-brand"
          href="/"
          onClick={(event) => {
            event.preventDefault();
            goHome();
          }}
        >
          <span aria-hidden="true" className="brand-mark">F</span>
          <span>FERRO<span className="brand-period">.</span><small>FERRETERÍA</small></span>
        </a>
        <p>{storeConfig.address} · {storeConfig.phone}</p>
        <button className="footer-top" onClick={() => window.scrollTo?.({ top: 0 })} type="button">VOLVER ARRIBA ↑</button>
      </footer>
    </>
  );
}
