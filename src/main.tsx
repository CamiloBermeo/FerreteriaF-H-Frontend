import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/barlow-condensed/latin-600.css';
import '@fontsource/barlow-condensed/latin-700.css';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-500.css';
import '@fontsource/inter/latin-600.css';
import { CustomerHomepage } from './features/customer-homepage/presentation/CustomerHomepage';
import { AdminApp } from './features/admin-panel/presentation/AdminApp';
import { AuthProvider } from './features/shared/application/AuthContext';
import './styles.css';

const rootElement = document.getElementById('root');

if (!rootElement) {
  throw new Error('No se encontró el elemento raíz de la aplicación.');
}

createRoot(rootElement).render(
  <StrictMode>
    {window.location.pathname.startsWith('/panel') ? <AdminApp /> : (
      <AuthProvider>
        <CustomerHomepage />
      </AuthProvider>
    )}
  </StrictMode>,
);
