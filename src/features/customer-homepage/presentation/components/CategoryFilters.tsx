import { Droplets, Hammer, Paintbrush, ShieldCheck, Wrench, Zap, type LucideIcon } from 'lucide-react';
import type { Category, CategoryId } from '../../domain/catalog';

const categoryIcons: Record<CategoryId, LucideIcon> = {
  herramientas: Wrench,
  electricidad: Zap,
  pinturas: Paintbrush,
  plomeria: Droplets,
  seguridad: ShieldCheck,
  construccion: Hammer,
};

interface CategoryFiltersProps {
  categories: Category[];
  selectedCategory: CategoryId | null;
  onSelect: (categoryId: CategoryId | null) => void;
  className?: string;
  id?: string;
}

export function CategoryFilters({
  categories,
  selectedCategory,
  onSelect,
  className = '',
  id,
}: CategoryFiltersProps) {
  return (
    <div aria-label="Filtrar por categoría" className={`category-list ${className}`.trim()} id={id} role="group">
      <button
        aria-pressed={selectedCategory === null}
        className={`category-chip${selectedCategory === null ? ' is-selected' : ''}`}
        onClick={() => onSelect(null)}
        type="button"
      >
        Todas
      </button>
      {categories.map((category) => {
        const Icon = categoryIcons[category.id] ?? Wrench;
        return (
          <button
            aria-pressed={selectedCategory === category.id}
            className={`category-chip${selectedCategory === category.id ? ' is-selected' : ''}`}
            key={category.id}
            onClick={() => onSelect(category.id)}
            type="button"
          >
            <Icon aria-hidden="true" size={14} />
            {category.name}
          </button>
        );
      })}
    </div>
  );
}
