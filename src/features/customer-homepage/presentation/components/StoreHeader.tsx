import { useState, type KeyboardEvent } from 'react';
import { Search, ShoppingCart, UserRound, X } from 'lucide-react';
import type { CatalogMode } from '../../application/filterCatalog';
import type { Category, CategoryId, Product } from '../../domain/catalog';
import { CategoryNavDropdown } from './CategoryNavDropdown';

interface StoreHeaderProps {
  categories: Category[];
  products: Product[];
  query: string;
  selectedCategory: CategoryId | null;
  mode: CatalogMode;
  cartUnits: number;
  onQueryChange: (query: string) => void;
  onCategorySelect: (categoryId: CategoryId | null) => void;
  onModeChange: (mode: CatalogMode) => void;
  onOpenCart: () => void;
  onAccount: () => void;
  onNavigateCatalog: () => void;
  onHome: () => void;
}

const quickLinks: Array<{ mode: Exclude<CatalogMode, null>; label: string }> = [
  { mode: 'offers', label: 'Ofertas' },
  { mode: 'low-stock', label: 'Últimas unidades' },
  { mode: 'popular', label: 'Más buscados' },
];

export function StoreHeader({
  categories,
  products,
  query,
  selectedCategory,
  mode,
  cartUnits,
  onQueryChange,
  onCategorySelect,
  onModeChange,
  onOpenCart,
  onAccount,
  onNavigateCatalog,
  onHome,
}: StoreHeaderProps) {
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [activeSuggestion, setActiveSuggestion] = useState(-1);
  const matchingProducts = query.trim()
    ? products.filter((product) => product.name.toLocaleLowerCase('es-CO')
      .includes(query.trim().toLocaleLowerCase('es-CO'))).slice(0, 5)
    : [];
  const showSuggestions = suggestionsOpen && query.trim().length > 0;

  function applySuggestion(product: Product) {
    onQueryChange(product.name);
    setSuggestionsOpen(false);
    setActiveSuggestion(-1);
  }

  function handleSearchKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown' && matchingProducts.length > 0) {
      event.preventDefault();
      setSuggestionsOpen(true);
      setActiveSuggestion((current) => Math.min(current + 1, matchingProducts.length - 1));
    } else if (event.key === 'ArrowUp' && matchingProducts.length > 0) {
      event.preventDefault();
      setSuggestionsOpen(true);
      setActiveSuggestion((current) => Math.max(current - 1, 0));
    } else if (event.key === 'Escape') {
      event.preventDefault();
      setSuggestionsOpen(false);
      setActiveSuggestion(-1);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (showSuggestions && activeSuggestion >= 0) {
        const selected = matchingProducts[activeSuggestion];
        if (selected) applySuggestion(selected);
      } else {
        setSuggestionsOpen(false);
        onNavigateCatalog();
      }
    }
  }

  return (
    <header className="site-header">
      <div className="header-top-row">
        <a
          aria-label="Ferro, inicio"
          className="brand"
          href="/"
          onClick={(event) => {
            event.preventDefault();
            onHome();
          }}
        >
          <span aria-hidden="true" className="brand-mark">F</span>
          <span>FERRO<span className="brand-period">.</span><small>FERRETERÍA</small></span>
        </a>
        <form
          className="header-search"
          onSubmit={(event) => {
            event.preventDefault();
            setSuggestionsOpen(false);
            onNavigateCatalog();
          }}
          role="search"
        >
          <label className="visually-hidden" htmlFor="catalog-search">Busca por nombre de producto</label>
          <Search aria-hidden="true" className="header-search-icon" size={19} />
          <input
            aria-activedescendant={showSuggestions && activeSuggestion >= 0
              ? `catalog-suggestion-${matchingProducts[activeSuggestion]?.id}`
              : undefined}
            aria-autocomplete="list"
            aria-controls={showSuggestions && matchingProducts.length > 0 ? 'catalog-suggestions' : undefined}
            aria-expanded={showSuggestions && matchingProducts.length > 0}
            autoComplete="off"
            id="catalog-search"
            name="q"
            onChange={(event) => {
              onQueryChange(event.target.value);
              setSuggestionsOpen(true);
              setActiveSuggestion(-1);
            }}
            onFocus={() => {
              if (query.trim()) setSuggestionsOpen(true);
            }}
            onKeyDown={handleSearchKeyDown}
            placeholder="Busca herramientas, materiales…"
            role="combobox"
            type="search"
            value={query}
          />
          {query && (
            <button
              aria-label="Limpiar búsqueda"
              className="clear-search"
              onClick={() => {
                onQueryChange('');
                setSuggestionsOpen(false);
                setActiveSuggestion(-1);
              }}
              type="button"
            >
              <X aria-hidden="true" size={17} />
            </button>
          )}
          {showSuggestions && matchingProducts.length > 0 && (
            <ul className="search-suggestions" id="catalog-suggestions" role="listbox" aria-label="Sugerencias de productos">
              {matchingProducts.map((product, index) => (
                <li
                  aria-selected={activeSuggestion === index}
                  className={activeSuggestion === index ? 'is-active' : ''}
                  id={`catalog-suggestion-${product.id}`}
                  key={product.id}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => applySuggestion(product)}
                  role="option"
                >
                  <span aria-hidden="true">{product.icon}</span>
                  <span>{product.name}</span>
                </li>
              ))}
            </ul>
          )}
          {showSuggestions && matchingProducts.length === 0 && (
            <p className="suggestion-empty" id="catalog-suggestion-status" role="status">
              Sin sugerencias para «{query.trim()}».
            </p>
          )}
        </form>
        <div className="header-actions">
          <button
            aria-label={`Abrir carrito, ${cartUnits} ${cartUnits === 1 ? 'unidad' : 'unidades'}`}
            className="cart-header-button"
            onClick={onOpenCart}
            type="button"
          >
            <ShoppingCart aria-hidden="true" className={cartUnits > 0 ? 'cart-icon is-bumped' : 'cart-icon'} key={`icon-${cartUnits}`} size={20} />
            <span aria-hidden="true" className={`cart-badge${cartUnits > 0 ? ' is-bumped' : ''}`} key={cartUnits}>{cartUnits}</span>
          </button>
          <button aria-label="Abrir cuenta" className="account-header-button" onClick={onAccount} type="button">
            <UserRound aria-hidden="true" size={20} />
          </button>
        </div>
      </div>
      <div className="discovery-filters">
        <CategoryNavDropdown
          categories={categories}
          onCategorySelect={onCategorySelect}
          selectedCategory={selectedCategory}
        />
        <ul aria-label="Accesos rápidos" className="quick-links">
          {quickLinks.map((link) => (
            <li key={link.mode}>
              <a
                aria-current={mode === link.mode ? 'true' : undefined}
                href="#catalogo"
                onClick={(event) => {
                  event.preventDefault();
                  onModeChange(mode === link.mode ? null : link.mode);
                }}
              >
                {link.label}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </header>
  );
}
