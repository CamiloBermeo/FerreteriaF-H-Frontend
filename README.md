# Ferro · tienda de muestra

Mockup adaptable de una ferretería, construido con React 19, TypeScript, Vite y Tailwind CSS. El catálogo, imágenes, ventas, calificaciones, opiniones, recomendaciones y carrito son locales y de demostración; no representan inventario, ventas ni precios comerciales confirmados.

## Desarrollo

Desde esta carpeta instala las dependencias con `npm install` y ejecuta `npm run dev`. Para comprobar tipos, pruebas, compilación y dependencias usa `npm run typecheck`, `npm test`, `npm run build` y `npm audit`.

## Organización

- `src/features/customer-homepage/domain`: tipos de categorías, productos, galería y opiniones; formato COP.
- `src/features/customer-homepage/data`: catálogo local y referencias a SVG disponibles en `public/images/`.
- `src/features/customer-homepage/application`: búsqueda combinada y cálculos derivados de carrito/recomendaciones.
- `src/features/customer-homepage/presentation`: header adaptable, catálogo, tarjetas, detalle, carrito y componentes de recomendación.

## Identidad visual y navegación

- Inter se usa para texto de interfaz y Barlow Condensed para títulos de marca y sección. Las fuentes se empaquetan localmente desde `@fontsource`; no se requieren servicios externos.
- La paleta usa arena `#F4F0E8`, piedra `#ECE7DC`, grafito `#1C1917`, naranja ferretero `#EA580C`, verde esmeralda para ahorro y ámbar/rojo controlado para urgencia.
- Los precios COP usan cifras tabulares. Las combinaciones de texto sobre superficies coloreadas mantienen contraste WCAG AA.
- La navegación de categorías usa un único desplegable sin recuadros ni línea divisoria bajo el buscador. El disparador conserva subrayado activo y el menú contiene solo categorías; Ofertas, Últimas unidades y Más buscados son enlaces directos.

## API de presentación

- `CustomerHomepage()` no recibe propiedades; mantiene la vista actual, la búsqueda, categoría, modalidad de catálogo, anuncio accesible y cantidades del carrito en estado local.
- `StoreHeader` recibe categorías, productos locales, búsqueda, categoría/modalidad seleccionadas, total de unidades y callbacks. Presenta sugerencias de combobox/listbox (máximo cinco), filtros compactos y controles de carrito/cuenta; las flechas recorren sugerencias, Enter aplica/elige y Escape las cierra.
- `CategoryNavDropdown({ categories, selectedCategory, onCategorySelect })` representa el menú de categorías. Se abre con clic o teclado, se cierra con Escape/clic exterior y restaura el foco al disparador.
- `FeaturedOffersSection({ products, onOpenProduct, onAddProduct })` reemplaza filas por tarjetas promocionales responsive con porcentaje calculado, precios COP, fallback de imagen, baja existencia y CTA. Conserva un máximo de cuatro ofertas y omite porcentajes inválidos o redondeados a cero.
- `CartDrawer({ open, quantities, products, ... })` edita el carrito como un diálogo lateral modal. Bloquea el scroll, atrapa/restaurá el foco, permite Escape/clic exterior, editar/eliminar líneas y muestra subtotal, ahorro estimado y checkout demostrativo.
- `ProductCard({ product, categoryName, onOpen, onAdd })` presenta el precio vigente/anterior, estrellas con una calificación accesible y avisos de promoción o pocas unidades. El enlace al detalle y el botón de agregar son controles separados.
- `ProductDetail` presenta galería local, información demostrativa, reseñas ficticias, relacionados y las acciones de carrito.
- El carrito ya no tiene vista completa: `CartDrawer` recibe cantidades locales y callbacks; los subtotales, total COP y ahorro estimado se derivan de esas cantidades. Las recomendaciones omiten productos que ya están en el carrito.

## Panel administrativo FERRO

- El administrador vive exclusivamente bajo `/panel` y sus subrutas `/panel/dashboard`, `/panel/products`, `/panel/orders`, `/panel/profile` y `/panel/settings`. La tienda `/` no contiene enlaces ni controles hacia el panel.
- El estado compartido se persiste en `localStorage` con la clave `ferro-admin-snapshot-v1`. Cambios de productos, promociones, stock, pedidos y configuración se aplican al catálogo local al recargar.
- El shell reutiliza Inter, Barlow Condensed, grafito, arena, piedra, naranja FERRO y estados semánticos azul, ámbar, verde y rojo.

Los controles admiten teclado y muestran foco visible. La búsqueda mantiene sus resultados vacíos y anuncia cuando no hay sugerencias; elegir una sugerencia conserva el texto aplicado al catálogo. «Más buscados» ordena ventas locales de muestra de mayor a menor; «Ofertas» solo incluye precios anteriores superiores al precio vigente. Estos modos se excluyen entre sí, son enlaces directos en el header y conservan búsqueda/categoría. La galería responde a las flechas izquierda/derecha; las imágenes incluyen texto alternativo y dimensiones. Los anuncios de carrito usan una región `aria-live`; hay estados vacíos para búsqueda y carrito. «Comprar ahora» agrega una unidad y abre el carrito.

## Verificación ejecutada

- `npm test`: 30 pruebas aprobadas.
- `npm run typecheck`: sin errores.
- `npm run build`: producción compilada correctamente.
- `npm install @fontsource/barlow-condensed @fontsource/inter`: fuentes locales instaladas.
- `npm audit`: 0 vulnerabilidades encontradas.

## Verificación del panel administrativo

- Rutas exclusivas verificadas: `/panel/dashboard`, `/panel/products`, `/panel/orders`, `/panel/profile` y `/panel/settings`.
- Las pruebas Vitest cubren snapshot local, utilidades COP, descuentos, transiciones, CRUD, perfil, contraseña demo y configuración.
- Auditoría Playwright: 375, 768 y 1280 px sin desbordamiento horizontal ni errores de consola; sidebar convertido a drawer hasta 980 px.

## Alcance de las pruebas

Las pruebas unitarias cubren filtros combinados, invariantes de ofertas/stock, integridad de datos, relaciones y cálculos de carrito; las pruebas de componentes cubren sugerencias (teclado, puntero y estado vacío), header/cuenta, calificaciones y destacados comerciales. La validación manual en navegador debe incluir 375, 768 y 1280 px, teclado, consola y overflow horizontal.

## Cuenta, checkout y pagos

La tienda y el panel consumen la API (`/api`, proxy de Vite hacia `http://127.0.0.1:3000`).

### Cuenta destino y código QR

Todos los datos de la ferretería y de la cuenta están en `src/features/customer-homepage/data/storeConfig.ts` y hoy son de demostración. Para poner los reales:

1. Copia la imagen del QR en `public/images/qr-cuenta.png`.
2. En `storeConfig.account`: `qrImageSrc: '/images/qr-cuenta.png'`, completa banco, tipo, número y titular, y pon `isDemo: false`.
3. Reemplaza dirección, teléfono, historia y las fotos de `public/images/store/`.

El marcador `public/images/qr-demostracion.svg` no es un QR escaneable.

### Sesión

El navegador guarda los tokens en cookies HttpOnly; el código no los lee ni usa `localStorage`. `shared/data/api.ts` renueva la sesión ante un 401 (una sola renovación en curso, también entre pestañas), reintenta una vez y renueva el token CSRF si caducó. `localStorage` solo guarda el borrador del carrito (id y cantidad).

### Componentes

- `useCatalog({ query, categoryId, mode })`: bloques de 12, "Cargar más" y reintento.
- `useCart()`: carrito independiente del catálogo visible; `add` devuelve `false` al llegar al stock; `issues` lista líneas agotadas, retiradas o que exceden existencias.
- `AddToCartButton({ stock, onAdd, label, className })`: confirmación de 1,5 s y estado "Agotado".
- `StoreInfoCard()`: carrusel con anterior/siguiente; no rota con movimiento reducido, hover o foco.
- `CheckoutView({ cart, onBackToCart, onHome, onViewOrders })` y `TransferModal({ totalCop, pending, error, blocked, onClose, onSubmit })`.
- `CustomerProfileView({ onHome })` con `OrderHistory({ onBrowse })`.
- Panel: `OrderDetailDrawer({ order, onClose })` (comprobante, decisión y auditoría). El contador de pagos se consulta cada 25 s.
- `useModal(ref, open, onClose)`: foco, Tab, Escape y bloqueo de scroll.

### Lectores de pantalla

Las confirmaciones usan `role="status"` y los errores `role="alert"`; los modales son `dialog` con nombre. No se ha probado todavía con un lector de pantalla real.

### Problemas frecuentes

- "La validación CSRF es requerida" persistente o 404 en `/api/auth/refresh`: el backend en ejecución es anterior a este cambio; reinícialo.
- El botón "Finalizar compra" aparece deshabilitado: ajusta las líneas marcadas en el carrito o reintenta la comprobación de existencias.
