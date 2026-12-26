import { useState, type FormEvent } from 'react';
import { useAuth, type AuthMode } from '../../../shared/application/AuthContext';
import { ApiError } from '../../../shared/data/api';

interface IdentityViewProps {
  title?: string;
  onAuthenticated?: () => void;
  initialMode?: AuthMode;
}

export function IdentityView({ title = 'Accede a tu cuenta', onAuthenticated, initialMode = 'login' }: IdentityViewProps) {
  const { customerLogin, customerRegister } = useAuth();
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  async function submit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setError('');
    setSuccess('');
    try {
      if (mode === 'register') await customerRegister(email, password, fullName, phone);
      else await customerLogin(email, password);
      setSuccess(mode === 'register' ? 'Cuenta creada. Sesión iniciada.' : 'Sesión iniciada.');
      onAuthenticated?.();
    } catch (requestError) {
      // El mensaje de credenciales es genérico: no revela si el correo existe.
      setError(mode === 'login' && requestError instanceof ApiError && requestError.statusCode === 401
        ? 'Correo o contraseña incorrectos.'
        : requestError instanceof Error ? requestError.message : 'No fue posible iniciar sesión.');
    } finally {
      setPending(false);
    }
  }

  function changeMode(nextMode: AuthMode) {
    setMode(nextMode);
    setError('');
    setSuccess('');
  }

  return (
    <section className="identity-panel" aria-labelledby="identity-title">
      <header>
        <p className="eyebrow">CUENTA FERRO</p>
        <h1 id="identity-title">{title}</h1>
      </header>
      <div aria-label="Opciones de cuenta" className="identity-tabs" role="tablist">
        {(['login', 'register'] as const).map((value) => (
          <button
            aria-controls="identity-tabpanel"
            aria-selected={mode === value}
            id={`identity-tab-${value}`}
            key={value}
            onClick={() => changeMode(value)}
            onKeyDown={(event) => {
              if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
              event.preventDefault();
              const next = value === 'login' ? 'register' : 'login';
              changeMode(next);
              document.getElementById(`identity-tab-${next}`)?.focus();
            }}
            role="tab"
            tabIndex={mode === value ? 0 : -1}
            type="button"
          >
            {value === 'login' ? 'Iniciar sesión' : 'Crear cuenta'}
          </button>
        ))}
      </div>
      <div aria-labelledby={`identity-tab-${mode}`} className={`identity-slide from-${mode}`} id="identity-tabpanel" key={mode} role="tabpanel">
      <form className="identity-form" onSubmit={submit}>
        {mode === 'register' && (
          <>
            <label>
              Nombre completo
              <input autoComplete="name" minLength={2} name="fullName" onChange={(event) => setFullName(event.target.value)} required value={fullName} />
            </label>
            <label>
              Teléfono
              <input
                autoComplete="tel"
                inputMode="tel"
                maxLength={30}
                minLength={7}
                name="phone"
                onChange={(event) => setPhone(event.target.value)}
                pattern="(?=(?:\D*\d){7,})[+0-9\(\)\.\s\-]{7,30}"
                required
                title="Incluye al menos 7 dígitos; puedes usar +, espacios, paréntesis o guiones."
                type="tel"
                value={phone}
                aria-describedby="registration-phone-hint"
              />
            </label>
            <span id="registration-phone-hint">Incluye al menos 7 dígitos; puedes usar +, espacios, paréntesis o guiones.</span>
          </>
        )}
        <label>
          Correo electrónico
          <input autoComplete="email" inputMode="email" name="email" onChange={(event) => setEmail(event.target.value)} required type="email" value={email} />
        </label>
        <label>
          Contraseña
          <input autoComplete={mode === 'login' ? 'current-password' : 'new-password'} minLength={8} name="password" onChange={(event) => setPassword(event.target.value)} required type="password" value={password} />
        </label>
        {error && <p className="identity-error" role="alert">{error}</p>}
        {success && <p className="identity-success" role="status">{success}</p>}
        <button className="identity-submit" disabled={pending} type="submit">
          {pending ? 'Procesando…' : mode === 'login' ? 'Iniciar sesión' : 'Crear cuenta'}
        </button>
      </form>
      </div>
    </section>
  );
}
