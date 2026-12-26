import { createContext } from 'react';

/**
 * Comprueba que la cookie de sesión siga siendo de un administrador (la tienda usa la misma).
 * Devuelve false si no se debe aplicar lo recibido; el panel ya habrá vuelto al acceso.
 */
export const AdminSessionContext = createContext<() => Promise<boolean>>(async () => true);
