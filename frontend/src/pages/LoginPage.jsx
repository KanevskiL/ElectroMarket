import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useShop } from '../context/ShopContext.jsx';

export default function LoginPage() {
  const { login } = useAuth();
  const { showToast } = useShop();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from || '/';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await login({ email, password });
      showToast(`Добро пожаловать, ${user.fullName}!`, 'success');
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(err.message || 'Не удалось выполнить вход');
    } finally {
      setSubmitting(false);
    }
  }

  function fillDemo(kind) {
    if (kind === 'admin') {
      setEmail('admin@electromarket.by');
      setPassword('Admin123!');
    } else {
      setEmail('chernov@bsuir.by');
      setPassword('Student123!');
    }
  }

  return (
    <div className="page-container auth-page">
      <div className="card auth-card">
        <h1>Вход в ElectroMarket</h1>
        <p className="muted">Авторизация с использованием JWT-токена и ролевого доступа (покупатель / администратор).</p>

        {error && <div className="state-box state-box--error">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="login-email">Электронная почта</label>
            <input
              id="login-email"
              type="email"
              placeholder="name@example.by"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="login-password">Пароль</label>
            <input
              id="login-password"
              type="password"
              placeholder="Введите пароль"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
          <button type="submit" className="btn btn--primary btn--full" disabled={submitting}>
            {submitting ? 'Выполняется вход…' : 'Войти'}
          </button>
        </form>

        <div className="demo-box">
          <div className="demo-box__title">Тестовые учётные записи для демонстрации:</div>
          <div className="demo-box__buttons">
            <button type="button" className="btn btn--outline btn--xs" onClick={() => fillDemo('customer')}>
              Покупатель (chernov@bsuir.by)
            </button>
            <button type="button" className="btn btn--outline btn--xs" onClick={() => fillDemo('admin')}>
              Администратор (admin@electromarket.by)
            </button>
          </div>
        </div>

        <p className="auth-switch">
          Нет аккаунта? <Link to="/register">Зарегистрироваться</Link>
        </p>
      </div>
    </div>
  );
}
