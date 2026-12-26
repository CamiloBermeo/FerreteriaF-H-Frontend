import { Check, LockKeyhole } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useFerroAdminStore } from '../application/FerroAdminStore';
import { mutationRequest } from '../../shared/data/api';

export function AdminProfileView() {
  const { snapshot, saveProfile } = useFerroAdminStore();
  const [profile, setProfile] = useState(snapshot.profile);
  const [message, setMessage] = useState('');
  const [passwords, setPasswords] = useState({ current: '', next: '', confirm: '' });
  const [passwordMessage, setPasswordMessage] = useState('');

  useEffect(() => {
    setProfile(snapshot.profile);
  }, [snapshot.profile]);

  return (
    <div className="admin-profile-grid">
      <form className="admin-panel admin-profile-card" onSubmit={async (event) => {
        event.preventDefault();
        if (!profile.fullName.trim() || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(profile.email) || profile.phone.trim().length < 7) {
          setMessage('Revisa nombre, correo y teléfono antes de guardar.');
          return;
        }
        const initials = profile.fullName.split(' ').filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase();
        try {
          await saveProfile({ ...profile, avatarInitials: initials });
          setProfile({ ...profile, avatarInitials: initials });
          setMessage('Perfil actualizado correctamente.');
        } catch (error) {
          setMessage(error instanceof Error ? error.message : 'No fue posible guardar el perfil.');
        }
      }}>
        <div className="admin-profile-heading"><div className="admin-profile-avatar">{profile.avatarInitials}</div><div><p>Cuenta administrativa</p><h2>{profile.fullName}</h2></div></div>
        {message && <p className={message.includes('Revisa') ? 'admin-form-error' : 'admin-success'} role="status">{message}</p>}
        <div className="admin-form-grid">
          <label>Nombre completo<input onChange={(event) => setProfile({ ...profile, fullName: event.target.value })} value={profile.fullName} /></label>
          <label>Correo electrónico<input onChange={(event) => setProfile({ ...profile, email: event.target.value })} type="email" value={profile.email} /></label>
          <label>Teléfono<input onChange={(event) => setProfile({ ...profile, phone: event.target.value })} value={profile.phone} /></label>
          <label>Rol<input readOnly value={profile.role} /></label>
        </div>
        <button className="admin-primary-button" type="submit"><Check aria-hidden="true" size={17} /> Guardar cambios</button>
      </form>

      <form className="admin-panel admin-security-card" onSubmit={(event) => {
        event.preventDefault();
        if (passwords.next.length < 8) {
          setPasswordMessage('La nueva contraseña debe tener al menos 8 caracteres.');
        } else if (passwords.next !== passwords.confirm) {
          setPasswordMessage('La confirmación no coincide.');
        } else {
          void mutationRequest<void>('/admin/profile/password', 'PATCH', {
            currentPassword: passwords.current,
            nextPassword: passwords.next,
          }).then(() => {
            setPasswords({ current: '', next: '', confirm: '' });
            setPasswordMessage('Contraseña actualizada correctamente.');
          }).catch((requestError) => setPasswordMessage(requestError instanceof Error ? requestError.message : 'No fue posible actualizar la contraseña.'));
        }
      }}>
        <div className="admin-section-title"><LockKeyhole aria-hidden="true" size={19} /><div><p>Seguridad</p><h2>Cambiar contraseña</h2></div></div>
        {passwordMessage && <p className={passwordMessage.includes('actualizada') ? 'admin-success' : 'admin-form-error'} role="status">{passwordMessage}</p>}
        <label>Contraseña actual<input autoComplete="current-password" onChange={(event) => setPasswords({ ...passwords, current: event.target.value })} type="password" value={passwords.current} /></label>
        <label>Nueva contraseña<input autoComplete="new-password" onChange={(event) => setPasswords({ ...passwords, next: event.target.value })} type="password" value={passwords.next} /></label>
        <label>Confirmar contraseña<input autoComplete="new-password" onChange={(event) => setPasswords({ ...passwords, confirm: event.target.value })} type="password" value={passwords.confirm} /></label>
        <button className="admin-secondary-button" type="submit">Actualizar contraseña</button>
      </form>
    </div>
  );
}
