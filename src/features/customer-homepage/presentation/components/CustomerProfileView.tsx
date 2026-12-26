import { ArrowLeft } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { apiRequest, mutationRequest } from '../../../shared/data/api';
import { useAuth } from '../../../shared/application/AuthContext';
import { IdentityView } from './IdentityView';
import { OrderHistory } from './OrderHistory';

export interface CustomerProfile {
  fullName?: string;
  name?: string;
  email: string;
  phone?: string | null;
  address?: string | null;
  city?: string | null;
}

interface ProfileForm {
  fullName: string;
  email: string;
  phone: string;
  address: string;
  city: string;
}

function toForm(value: CustomerProfile): ProfileForm {
  return {
    fullName: value.fullName ?? value.name ?? '',
    email: value.email ?? '',
    phone: value.phone ?? '',
    address: value.address ?? '',
    city: value.city ?? '',
  };
}

type Status = { kind: 'idle' | 'saving' | 'error' | 'success'; text: string };

function ProfileData() {
  const [profile, setProfile] = useState<ProfileForm | null>(null);
  const [loadError, setLoadError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState<Status>({ kind: 'idle', text: '' });

  useEffect(() => {
    let ignore = false;
    setLoadError('');
    apiRequest<CustomerProfile>('/customer/profile')
      .then((value) => { if (!ignore) setProfile(toForm(value)); })
      .catch((error: Error) => { if (!ignore) setLoadError(error.message); });
    return () => { ignore = true; };
  }, [attempt]);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!profile) return;
    setStatus({ kind: 'saving', text: '' });
    try {
      const saved = await mutationRequest<CustomerProfile>('/customer/profile', 'PUT', profile);
      setProfile(toForm(saved));
      setStatus({ kind: 'success', text: 'Perfil actualizado correctamente.' });
    } catch (error) {
      setStatus({ kind: 'error', text: error instanceof Error ? error.message : 'No fue posible guardar el perfil.' });
    }
  }

  const field = (key: keyof ProfileForm, value: string) => setProfile((current) => current && ({ ...current, [key]: value }));

  return (
    <section aria-labelledby="personal-title" className="profile-panel">
      <p className="eyebrow">CUENTA FERRO</p>
      <h2 id="personal-title">Datos personales</h2>
      {!profile && !loadError && <p role="status">Cargando perfil…</p>}
      {loadError && (
        <div>
          <p className="identity-error" role="alert">{loadError}</p>
          <button className="secondary-button" onClick={() => setAttempt((value) => value + 1)} type="button">Reintentar</button>
        </div>
      )}
      {profile && (
        <form className="identity-form" onSubmit={save}>
          <label>Nombre completo<input autoComplete="name" maxLength={160} name="fullName" onChange={(event) => field('fullName', event.target.value)} required value={profile.fullName} /></label>
          <label>Correo electrónico<input autoComplete="email" maxLength={254} name="email" onChange={(event) => field('email', event.target.value)} required type="email" value={profile.email} /></label>
          <label>Teléfono<input autoComplete="tel" maxLength={32} name="phone" onChange={(event) => field('phone', event.target.value)} required type="tel" value={profile.phone} /></label>
          <label>Dirección<input autoComplete="street-address" maxLength={300} name="address" onChange={(event) => field('address', event.target.value)} value={profile.address} /></label>
          <label>Ciudad<input autoComplete="address-level2" maxLength={120} name="city" onChange={(event) => field('city', event.target.value)} value={profile.city} /></label>
          {status.kind === 'error' && <p className="identity-error" role="alert">{status.text}</p>}
          {status.kind === 'success' && <p className="identity-success" role="status">{status.text}</p>}
          <button className="identity-submit" disabled={status.kind === 'saving'} type="submit">{status.kind === 'saving' ? 'Guardando…' : 'Guardar perfil'}</button>
        </form>
      )}
    </section>
  );
}

export function CustomerProfileView({ onHome }: { onHome: () => void }) {
  const { authenticated, loading, error, retrySession, logout } = useAuth();
  const [logoutError, setLogoutError] = useState('');
  const [leaving, setLeaving] = useState(false);

  const home = (
    <button className="back-button" onClick={onHome} type="button"><ArrowLeft aria-hidden="true" size={18} /> Volver al inicio</button>
  );

  if (loading) return <div className="customer-state"><p role="status">Restaurando sesión…</p></div>;

  if (!authenticated) {
    return (
      <div className="customer-account-page">
        {home}
        {error && (
          <div className="identity-error" role="alert">
            <span>No pudimos comprobar tu sesión. {error} </span>
            <button className="secondary-button" onClick={retrySession} type="button">Reintentar</button>
          </div>
        )}
        <IdentityView title="Mi perfil" />
      </div>
    );
  }

  async function leave() {
    setLeaving(true);
    setLogoutError('');
    try {
      await logout();
    } catch (requestError) {
      setLogoutError(requestError instanceof Error ? requestError.message : 'No fue posible cerrar la sesión.');
      setLeaving(false);
    }
  }

  return (
    <div className="profile-page page-width">
      <div className="profile-toolbar">
        {home}
        <h1>Mi perfil</h1>
        <button className="secondary-button" disabled={leaving} onClick={() => void leave()} type="button">Cerrar sesión</button>
      </div>
      {logoutError && <p className="identity-error" role="alert">{logoutError}</p>}
      <div className="profile-grid">
        <ProfileData />
        <OrderHistory onBrowse={onHome} />
      </div>
    </div>
  );
}
