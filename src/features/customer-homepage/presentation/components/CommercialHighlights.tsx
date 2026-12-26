import type { Product } from '../../domain/catalog';
import { FeaturedOffersSection } from './FeaturedOffersSection';

interface CommercialHighlightsProps {
  products: Product[];
  onOpenProduct: (product: Product) => void;
  onAddProduct?: (product: Product) => boolean | void;
}

export function CommercialHighlights({ products, onOpenProduct, onAddProduct }: CommercialHighlightsProps) {
  return (
    <FeaturedOffersSection
      {...(onAddProduct ? { onAddProduct } : {})}
      onOpenProduct={onOpenProduct}
      products={products}
    />
  );
}
