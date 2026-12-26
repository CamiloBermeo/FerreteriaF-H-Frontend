/**
 * Clave de idempotencia del último intento de compra. No guarda datos personales: solo el
 * dueño (rol e id), una huella de la confirmación y la clave.
 */
const KEY_STORAGE = 'ferro-checkout-attempt';

interface Attempt {
  owner: string;
  fingerprint: string;
  key: string;
}

function read(): Attempt | null {
  try {
    return JSON.parse(sessionStorage.getItem(KEY_STORAGE) ?? 'null') as Attempt | null;
  } catch {
    return null;
  }
}

/** Huella no reversible a texto (cyrb53); solo sirve para comparar confirmaciones. */
function fingerprintOf(value: string): string {
  let first = 0xdeadbeef;
  let second = 0x41c6ce57;
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    first = Math.imul(first ^ code, 2654435761);
    second = Math.imul(second ^ code, 1597334677);
  }
  first = Math.imul(first ^ (first >>> 16), 2246822507) ^ Math.imul(second ^ (second >>> 13), 3266489909);
  second = Math.imul(second ^ (second >>> 16), 2246822507) ^ Math.imul(first ^ (first >>> 13), 3266489909);
  return (4294967296 * (2097151 & second) + (first >>> 0)).toString(36);
}

function uuid(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** Reintentar la misma confirmación (incluso tras recargar) reutiliza la misma clave. */
export function idempotencyKeyFor(owner: string, confirmation: string): string {
  const fingerprint = fingerprintOf(confirmation);
  const saved = read();
  if (saved?.owner === owner && saved.fingerprint === fingerprint) return saved.key;
  const key = uuid();
  sessionStorage.setItem(KEY_STORAGE, JSON.stringify({ owner, fingerprint, key }));
  return key;
}

export function clearCheckoutAttempt(): void {
  sessionStorage.removeItem(KEY_STORAGE);
}

/** Al entrar otra cuenta se descarta el intento de la anterior. */
export function keepCheckoutAttemptOf(owner: string): void {
  if (read()?.owner !== owner) clearCheckoutAttempt();
}
