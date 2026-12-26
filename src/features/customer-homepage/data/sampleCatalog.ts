import type { Category, Product } from '../domain/catalog';

const galleryImages = (name: string) => [
  { src: '/images/demo-product-front.svg', alt: `${name}, vista frontal de muestra` },
  { src: '/images/demo-product-side.svg', alt: `${name}, vista lateral de muestra` },
  { src: '/images/demo-product-detail.svg', alt: `${name}, detalle de muestra` },
];

function createProduct(
  product: Omit<Product, 'images' | 'reviews' | 'reviewCount' | 'rating' | 'salesCount'> & {
    salesCount: number;
    rating: number;
    reviewCount: number;
    relatedProductIds: string[];
  },
): Product {
  return {
    ...product,
    images: galleryImages(product.name),
    reviews: [
      {
        id: `${product.id}-sample-review-1`,
        title: 'Opinión de demostración',
        comment: `Contenido de muestra para ilustrar una opinión sobre ${product.name}.`,
        rating: product.rating,
      },
      {
        id: `${product.id}-sample-review-2`,
        title: 'Reseña de ejemplo',
        comment: 'Esta reseña es ficticia y se incluye únicamente para mostrar el diseño.',
        rating: Math.max(1, product.rating - 0.2),
      },
    ],
  };
}

export const categories: Category[] = [
  { id: 'herramientas', name: 'Herramientas' },
  { id: 'electricidad', name: 'Electricidad' },
  { id: 'pinturas', name: 'Pinturas' },
  { id: 'plomeria', name: 'Plomería' },
  { id: 'seguridad', name: 'Seguridad' },
  { id: 'construccion', name: 'Construcción' },
];

export const products: Product[] = [
  createProduct({ id: 'taladro-percutor', name: 'Taladro percutor 650 W', categoryId: 'herramientas', priceCop: 169900, originalPriceCop: 189900, sampleStockCount: 4, icon: '🔩', salesCount: 128, rating: 4.8, reviewCount: 24, relatedProductIds: ['juego-destornilladores', 'guantes-proteccion'], badge: 'Más buscado', description: 'Taladro de muestra para perforaciones en proyectos de hogar y taller. La ficha y sus características son contenido demostrativo.' }),
  createProduct({ id: 'juego-destornilladores', name: 'Juego de destornilladores x6', categoryId: 'herramientas', priceCop: 42900, sampleStockCount: 18, icon: '🪛', salesCount: 86, rating: 4.6, reviewCount: 17, relatedProductIds: ['taladro-percutor', 'guantes-proteccion'], description: 'Juego de seis destornilladores de muestra para tareas de ajuste y mantenimiento.' }),
  createProduct({ id: 'cable-electrico', name: 'Cable eléctrico calibre 12 · 10 m', categoryId: 'electricidad', priceCop: 58900, sampleStockCount: 12, icon: '〰️', salesCount: 73, rating: 4.7, reviewCount: 12, relatedProductIds: ['cinta-aislante', 'bombillo-led'], description: 'Cable eléctrico de demostración presentado en un tramo de diez metros.' }),
  createProduct({ id: 'bombillo-led', name: 'Bombillo LED luz cálida 9 W', categoryId: 'electricidad', priceCop: 9900, originalPriceCop: 12900, sampleStockCount: 5, icon: '💡', salesCount: 194, rating: 4.9, reviewCount: 31, relatedProductIds: ['cable-electrico', 'cinta-aislante'], description: 'Bombillo LED de muestra con luz cálida para ilustrar la ficha del catálogo.' }),
  createProduct({ id: 'pintura-blanca', name: 'Pintura blanca interior · 1 galón', categoryId: 'pinturas', priceCop: 79900, originalPriceCop: 89900, sampleStockCount: 3, icon: '🎨', salesCount: 52, rating: 4.5, reviewCount: 9, relatedProductIds: ['rodillo-pintura', 'guantes-proteccion'], badge: 'Favorito', description: 'Pintura blanca interior de muestra. La ficha, el volumen y el precio promocional son datos de demostración.' }),
  createProduct({ id: 'rodillo-pintura', name: 'Rodillo para pintar 9 pulgadas', categoryId: 'pinturas', priceCop: 18900, sampleStockCount: 23, icon: '🖌️', salesCount: 61, rating: 4.6, reviewCount: 14, relatedProductIds: ['pintura-blanca', 'guantes-proteccion'], description: 'Rodillo de muestra para representar herramientas de aplicación de pintura.' }),
  createProduct({ id: 'llave-ajustable', name: 'Llave ajustable cromada 10 pulgadas', categoryId: 'plomeria', priceCop: 35900, sampleStockCount: 8, icon: '🔧', salesCount: 45, rating: 4.4, reviewCount: 8, relatedProductIds: ['cinta-teflon', 'juego-destornilladores'], description: 'Llave ajustable cromada de muestra para trabajos de ajuste y plomería.' }),
  createProduct({ id: 'guantes-proteccion', name: 'Guantes de protección reforzados', categoryId: 'seguridad', priceCop: 24900, sampleStockCount: 15, icon: '🧤', salesCount: 97, rating: 4.8, reviewCount: 20, relatedProductIds: ['gafas-seguridad', 'taladro-percutor'], description: 'Guantes de protección de muestra para acompañar proyectos de taller.' }),
  createProduct({ id: 'cemento-gris', name: 'Cemento gris uso general · 25 kg', categoryId: 'construccion', priceCop: 23900, sampleStockCount: 11, icon: '🧱', salesCount: 39, rating: 4.3, reviewCount: 6, relatedProductIds: ['guantes-proteccion', 'taladro-percutor'], description: 'Referencia de cemento gris para ilustrar la categoría de construcción.' }),
  createProduct({ id: 'cinta-aislante', name: 'Cinta aislante profesional', categoryId: 'electricidad', priceCop: 7900, sampleStockCount: 31, icon: '🟠', salesCount: 155, rating: 4.7, reviewCount: 27, relatedProductIds: ['cable-electrico', 'bombillo-led'], description: 'Cinta aislante de muestra incluida para completar el catálogo local.' }),
  createProduct({ id: 'gafas-seguridad', name: 'Gafas de seguridad transparentes', categoryId: 'seguridad', priceCop: 15900, sampleStockCount: 2, icon: '🥽', salesCount: 68, rating: 4.5, reviewCount: 11, relatedProductIds: ['guantes-proteccion', 'taladro-percutor'], description: 'Gafas de seguridad transparentes de muestra para la protección personal.' }),
  createProduct({ id: 'cinta-teflon', name: 'Cinta selladora para tubería', categoryId: 'plomeria', priceCop: 4900, sampleStockCount: 20, icon: '🧵', salesCount: 112, rating: 4.6, reviewCount: 19, relatedProductIds: ['llave-ajustable', 'cable-electrico'], description: 'Cinta selladora de muestra para ilustrar productos de plomería.' }),
];

export function getSharedCatalogProducts(): Product[] {
  try {
    const raw = localStorage.getItem('ferro-admin-snapshot-v1');
    if (!raw) return products;
    const snapshot = JSON.parse(raw) as { products?: Product[] };
    return Array.isArray(snapshot.products) ? snapshot.products : products;
  } catch {
    return products;
  }
}
