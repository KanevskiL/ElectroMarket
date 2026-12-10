import { useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { useShop } from '../context/ShopContext.jsx';

export default function ProfilePage() {
  const { user, updateProfile } = useAuth();
  const { showToast } = useShop();

  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [city, setCity] = useState(user?.city || 'Минск');
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await updateProfile({ fullName, phone, city });
      showToast('Профиль успешно обновлён', 'success');
    } catch (err) {
      showToast(err.message || 'Ошибка сохранения профиля', 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="page-container auth-page">
      <div className="card auth-card">
        <h1>Личный кабинет</h1>
        <p className="muted">
          Email: <strong>{user?.email}</strong> · Роль: <strong>{user?.role === 'admin' ? 'Администратор' : 'Покупатель'}</strong>
        </p>

        <form onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="prof-name">ФИО</label>
            <input id="prof-name" type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
          </div>
          <div className="field">
            <label htmlFor="prof-phone">Контактный телефон</label>
            <input id="prof-phone" type="text" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="prof-city">Город доставки по умолчанию</label>
            <input id="prof-city" type="text" value={city} onChange={(e) => setCity(e.target.value)} />
          </div>
          <button type="submit" className="btn btn--primary" disabled={saving}>
            {saving ? 'Сохранение…' : 'Сохранить изменения'}
          </button>
        </form>
      </div>
    </div>
  );
}
