export class ApiError extends Error {
  statusCode: number;
  code: string | undefined;

  constructor(statusCode: number, message: string, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ApiProductDto {
  id: string | number;
  name: string;
  categoryId?: string;
  category?: { id: string | number; name: string } | string;
  price?: number;
  priceCop?: number;
  originalPrice?: number;
  originalPriceCop?: number;
  stock?: number;
  stockCount?: number;
  sampleStockCount?: number;
  description?: string;
  icon?: string;
  salesCount?: number;
  rating?: number;
  reviewCount?: number;
  images?: Array<{ src: string; alt: string } | string>;
  badge?: string;
  featured?: boolean;
}

export interface ApiCategoryDto {
  id: string | number;
  name: string;
  code?: string;
}

export interface ApiUserDto {
  id: string | number;
  email: string;
  fullName?: string;
  name?: string;
  role?: 'ADMINISTRADOR' | 'CLIENTE' | string;
  phone?: string;
  address?: string | null;
  city?: string | null;
}

export interface SessionDto {
  authenticated: boolean;
  user: ApiUserDto | null;
}

const configuredBase = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '/api';

export const API_BASE_URL = configuredBase.replace(/\/+$/, '');

async function readJson(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new ApiError(response.status, 'La respuesta del servidor no es JSON válido.');
  }
}

/** Rutas donde un 401 es la respuesta esperada y no debe disparar la renovación. */
const WITHOUT_RENEWAL = ['/auth/refresh', '/auth/csrf', '/auth/login', '/auth/customer/login', '/auth/customer/register'];

const expiredListeners = new Set<() => void>();

/** Avisa cuando el servidor rechaza renovar la sesión (hay que volver a identificarse). */
export function onSessionExpired(listener: () => void): () => void {
  expiredListeners.add(listener);
  return () => { expiredListeners.delete(listener); };
}

async function send(path: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      credentials: 'include',
      headers: {
        Accept: 'application/json',
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        ...init.headers,
      },
    });
  } catch {
    throw new ApiError(0, 'No fue posible conectar con el servidor.');
  }
}

async function sendWithSession(path: string, init: RequestInit): Promise<Response> {
  const response = await send(path, init);
  if (response.status !== 401 || WITHOUT_RENEWAL.includes(path)) return response;
  let renewed: boolean;
  try {
    renewed = await renewSession();
  } catch {
    // Fallo de red o del servidor al renovar: la sesión no se da por perdida.
    return response;
  }
  if (renewed) return send(path, init);
  expiredListeners.forEach((listener) => listener());
  return response;
}

async function failure(response: Response): Promise<ApiError> {
  const envelope = (await readJson(response)) as { message?: string; code?: string } | null;
  return new ApiError(response.status, envelope?.message ?? 'La solicitud no pudo completarse.', envelope?.code);
}

export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await sendWithSession(path, init);
  if (!response.ok) throw await failure(response);
  return (await readJson(response)) as T;
}

export async function apiBlob(path: string): Promise<Blob> {
  const response = await sendWithSession(path, { headers: { Accept: 'image/*' } });
  if (!response.ok) throw await failure(response);
  return response.blob();
}

let csrfToken: string | null = null;
let csrfRequest: Promise<string> | null = null;

export async function getCsrfToken(): Promise<string> {
  if (csrfToken) return csrfToken;
  // Una sola petición en curso: cada respuesta reemplaza la cookie CSRF anterior.
  csrfRequest ??= apiRequest<{ csrfToken: string }>('/auth/csrf')
    .then((payload) => {
      csrfToken = payload.csrfToken;
      return payload.csrfToken;
    })
    .finally(() => { csrfRequest = null; });
  return csrfRequest;
}

export async function mutationRequest<T>(path: string, method: 'POST' | 'PUT' | 'PATCH' | 'DELETE', body?: unknown): Promise<T> {
  const attempt = async () => apiRequest<T>(path, {
    method,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    headers: { 'x-csrf-token': await getCsrfToken() },
  });
  try {
    return await attempt();
  } catch (error) {
    if (!(error instanceof ApiError) || error.code !== 'CSRF_VALIDATION_FAILED') throw error;
    resetCsrfToken();
    return attempt();
  }
}

export function resetCsrfToken(): void {
  csrfToken = null;
}

let renewal: Promise<boolean> | null = null;

async function requestRenewal(): Promise<boolean> {
  try {
    await mutationRequest<unknown>('/auth/refresh', 'POST');
    return true;
  } catch (error) {
    if (error instanceof ApiError && error.statusCode >= 400 && error.statusCode < 500) return false;
    throw error;
  }
}

/** Renueva la sesión con la cookie de refresco. Solo hay una renovación en curso. */
export function renewSession(): Promise<boolean> {
  renewal ??= (async () => (navigator.locks
    ? await navigator.locks.request('ferro-session-renewal', requestRenewal)
    : await requestRenewal()))().finally(() => { renewal = null; });
  return renewal;
}

/**
 * Un visitante recibe 200 sin sesión. Con el acceso vencido y el refresco vigente el
 * servidor responde 401 ACCESS_TOKEN_EXPIRED y `apiRequest` renueva y reintenta.
 */
export function getSession(): Promise<SessionDto> {
  return apiRequest<SessionDto>('/auth/session');
}
