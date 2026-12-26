import { useEffect, useState, type ReactNode } from 'react';

interface AddToCartButtonProps {
  stock: number;
  /** Devuelve false cuando no quedan unidades disponibles. */
  onAdd: () => boolean | void;
  className: string;
  label?: string;
  children: ReactNode;
}

export const ADDED_FEEDBACK_MS = 1500;

export function AddToCartButton({ stock, onAdd, className, label, children }: AddToCartButtonProps) {
  const [result, setResult] = useState<{ added: boolean; at: number } | null>(null);
  const soldOut = stock <= 0;

  useEffect(() => {
    if (!result) return;
    const timer = window.setTimeout(() => setResult(null), ADDED_FEEDBACK_MS);
    return () => window.clearTimeout(timer);
  }, [result]);

  return (
    <button
      aria-label={label && soldOut ? `${label} (agotado)` : label}
      className={`${className}${result?.added ? ' is-added' : ''}${result && !result.added ? ' is-limit' : ''}`}
      disabled={soldOut}
      onClick={() => setResult({ added: onAdd() !== false, at: Date.now() })}
      type="button"
    >
      {soldOut ? 'Agotado' : result ? (result.added ? '✓ Agregado' : `Máximo disponible: ${stock}`) : children}
    </button>
  );
}
