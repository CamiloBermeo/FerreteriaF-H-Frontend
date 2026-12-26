import { isSampleOffer, type Product } from '../../domain/catalog';
import { PromoProductCard } from './PromoProductCard';
import { StoreInfoCard } from './StoreInfoCard';

interface FeaturedOffersSectionProps {
  products: Product[];
  onOpenProduct: (product: Product) => void;
  onAddProduct?: (product: Product) => boolean | void;
  loading?: boolean;
}

export function FeaturedOffersSection({
  products,
  onOpenProduct,
  onAddProduct,
  loading = false,
}: FeaturedOffersSectionProps) {
  const offers = products.filter((product) => isSampleOffer(product) && product.originalPriceCop !== undefined).slice(0, 4);

  if (loading) {
    return (
      <section aria-busy="true" aria-labelledby="commercial-title" className="commercial-highlights page-width" id="inicio">
        <div className="commercial-intro">
          <p className="eyebrow">FERRO · CATÁLOGO DE DEMOSTRACIÓN</p>
          <h1 id="commercial-title">Encuentra lo que necesitas<span>.</span></h1>
        </div>
        <div className="promo-offers-grid">
          {[0, 1, 2, 3].map((item) => <div aria-hidden="true" className="promo-skeleton" key={item} />)}
        </div>
      </section>
    );
  }

  return (
    <section aria-labelledby="commercial-title" className="commercial-highlights page-width" id="inicio">
      <div className="commercial-intro">
        <p className="eyebrow">FERRO · CATÁLOGO DE DEMOSTRACIÓN</p>
        <h1 id="commercial-title">Encuentra lo que necesitas<span>.</span></h1>
        <p>Precios, promociones, ventas y existencias son datos locales de muestra, no disponibilidad comercial.</p>
      </div>
      <div className="commercial-offers-layout">
        <section aria-labelledby="offers-title" className="featured-offers-section">
          <div className="commercial-panel-heading">
            <div>
              <p className="eyebrow">PRECIO PROMOCIONAL DE MUESTRA</p>
              <h2 id="offers-title">Ofertas destacadas</h2>
            </div>
          </div>
          {offers.length > 0 ? (
            <div className="promo-offers-grid">
              {offers.map((product) => (
                <PromoProductCard
                  key={product.id}
                  onAdd={onAddProduct ?? (() => undefined)}
                  onOpen={onOpenProduct}
                  product={product}
                />
              ))}
            </div>
          ) : (
            <p className="commercial-empty" role="status">No hay promociones de muestra disponibles.</p>
          )}
        </section>
        <StoreInfoCard />
      </div>
    </section>
  );
}
