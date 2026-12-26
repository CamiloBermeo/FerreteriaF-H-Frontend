import { ChevronLeft, ChevronRight, MapPin, Phone } from 'lucide-react';
import { useEffect, useState } from 'react';
import { storeConfig } from '../../data/storeConfig';

export const CAROUSEL_INTERVAL_MS = 5000;

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);
  useEffect(() => {
    const query = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!query) return;
    const sync = () => setReduced(query.matches);
    query.addEventListener('change', sync);
    return () => query.removeEventListener('change', sync);
  }, []);
  return reduced;
}

export function StoreInfoCard() {
  const { photos } = storeConfig;
  const [index, setIndex] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const reducedMotion = usePrefersReducedMotion();
  const rotating = !reducedMotion && !hovered && !focused;
  const photo = photos[index] ?? photos[0]!;
  const move = (step: number) => setIndex((current) => (current + step + photos.length) % photos.length);

  useEffect(() => {
    if (!rotating) return;
    const timer = window.setInterval(() => move(1), CAROUSEL_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [rotating, index]);

  return (
    <aside
      aria-labelledby="store-card-title"
      className="store-card"
      onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}
      onFocus={() => setFocused(true)}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <div aria-label="Fotos de la ferretería" aria-roledescription="carrusel" className="store-carousel" role="group">
        <img alt={photo.alt} className="store-photo" height="200" key={photo.src} src={photo.src} width="320" />
        <div className="store-carousel-controls">
          <button aria-label="Foto anterior" onClick={() => move(-1)} type="button"><ChevronLeft aria-hidden="true" size={16} /></button>
          <span>{index + 1} / {photos.length}</span>
          <button aria-label="Foto siguiente" onClick={() => move(1)} type="button"><ChevronRight aria-hidden="true" size={16} /></button>
        </div>
      </div>
      <div className="store-card-body">
        <h2 id="store-card-title">Nuestra ferretería</h2>
        <p><MapPin aria-hidden="true" size={13} /> <span>{storeConfig.address}</span></p>
        <p><Phone aria-hidden="true" size={13} /> <span>{storeConfig.phone}</span></p>
        <p className="store-history">{storeConfig.history}</p>
      </div>
    </aside>
  );
}
