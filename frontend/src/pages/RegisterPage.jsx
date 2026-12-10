import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useShop } from '../context/ShopContext.jsx';

export default function RegisterPage() {
  const { register } = useAuth();
  const { showToast } = useShop();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    fullName: '',
    email: '',
    password: '',
    phone: '',
    city: 'Минск'
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await register(form);
      showToast(`Аккаунт ${user.email} успешно создан!`, 'success');
      navigate('/');
    } catch (err) {
      setError(err.message || 'Не удалось завершить регистрацию');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="page-container auth-page">
      <div className="card auth-card">
        <h1>Регистрация покупателя</h1>
        <p className="muted">Создайте учётную запись для сохранения списков сравнения, отзывов и оформления заказов.</p>

        {error && <div className="state-box state-box--error">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="reg-name">ФИО</label>
            <input
              id="reg-name"
              type="text"
              placeholder="Иванов Иван Иванович"
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="reg-email">Электронная почта</label>
            <input
              id="reg-email"
              type="email"
              placeholder="student@bsuir.by"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="reg-password">Пароль (от 6 символов)</label>
            <input
              id="reg-password"
              type="password"
              minLength={6}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              required
            />
          </div>
          <div className="field-row">
            <div className="field">
              <label htmlFor="reg-phone">Телефон</label>
              <input
                id="reg-phone"
                type="text"
                placeholder="+375 29 ..."
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="reg-city">Город</label>
              <input
                id="reg-city"
                type="text"
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
              />
            </div>
          </div>

          <button type="submit" className="btn btn--primary btn--full" disabled={submitting}>
            {submitting ? 'Регистрация…' : 'Создать аккаунт'}
          </button>
        </form>

        <p className="auth-switch">
          Уже есть аккаунт? <Link to="/login">Войти</Link>
        </p>
      </div>
    </div>
  );
}
