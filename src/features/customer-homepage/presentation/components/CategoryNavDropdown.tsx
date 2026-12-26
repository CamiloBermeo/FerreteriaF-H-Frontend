import { ChevronDown, Layers3 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { Category, CategoryId } from '../../domain/catalog';

interface CategoryNavDropdownProps {
  categories: Category[];
  selectedCategory: CategoryId | null;
  onCategorySelect: (categoryId: CategoryId | null) => void;
}

export function CategoryNavDropdown({
  categories,
  selectedCategory,
  onCategorySelect,
}: CategoryNavDropdownProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;

    function closeOutside(event: MouseEvent) {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    }

    document.addEventListener('mousedown', closeOutside);
    return () => document.removeEventListener('mousedown', closeOutside);
  }, [open]);

  function closeAndRestoreFocus() {
    setOpen(false);
    triggerRef.current?.focus();
  }

  function selectCategory(categoryId: CategoryId | null) {
    onCategorySelect(categoryId);
    closeAndRestoreFocus();
  }

  const activeLabel = selectedCategory
    ? categories.find((category) => category.id === selectedCategory)?.name ?? 'Categoría'
    : 'Todas las categorías';

  return (
    <div className="category-nav-dropdown" ref={containerRef}>
      <button
        aria-expanded={open}
        aria-haspopup="menu"
        className={`category-nav-trigger${open || activeLabel !== 'Todas las categorías' ? ' is-active' : ''}`}
        onClick={() => setOpen((current) => !current)}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && open) closeAndRestoreFocus();
        }}
        ref={triggerRef}
        type="button"
      >
        <Layers3 aria-hidden="true" size={16} />
        <span>{activeLabel}</span>
        <ChevronDown aria-hidden="true" className={open ? 'is-open' : ''} size={15} />
      </button>
      {open && (
        <div aria-label="Navegación de categorías" className="category-nav-menu" role="menu">
          <button aria-checked={selectedCategory === null} role="menuitemradio" onClick={() => selectCategory(null)} type="button">
            Todas las categorías
          </button>
          {categories.map((category) => (
            <button
              aria-checked={selectedCategory === category.id}
              key={category.id}
              onClick={() => selectCategory(category.id)}
              role="menuitemradio"
              type="button"
            >
              {category.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
