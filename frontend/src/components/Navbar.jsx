import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useShop } from '../context/ShopContext.jsx';

export default function Navbar() {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const { cartCount, compareItems } = useShop();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate('/');
  }

  return (
    <header className="navbar">
      <div className="navbar__inner">
        <Link to="/" className="navbar__brand">
          <span className="navbar__logo">EM</span>
          <div>
            <div className="navbar__title">
              Electro<span>Market</span>
            </div>
            <div className="navbar__subtitle">Каталог электроники · Вариант 73</div>
          </div>
        </Link>

        <nav className="navbar__nav" aria-label="Основная навигация">
          <NavLink to="/" end className={({ isActive }) => `nav-link ${isActive ? 'nav-link--active' : ''}`}>
            Каталог
          </NavLink>
          <NavLink to="/compare" className={({ isActive }) => `nav-link ${isActive ? 'nav-link--active' : ''}`}>
            Сравнение
            {compareItems.length > 0 && <span className="nav-badge">{compareItems.length}</span>}
          </NavLink>
          <NavLink to="/orders" className={({ isActive }) => `nav-link ${isActive ? 'nav-link--active' : ''}`}>
            Корзина и заказы
            {cartCount > 0 && <span className="nav-badge nav-badge--accent">{cartCount}</span>}
          </NavLink>
          <NavLink to="/chat" className={({ isActive }) => `nav-link ${isActive ? 'nav-link--active' : ''}`}>
            Чат-консультант
          </NavLink>
          {isAdmin && (
            <NavLink to="/admin" className={({ isActive }) => `nav-link nav-link--admin ${isActive ? 'nav-link--active' : ''}`}>
              Админ-панель
            </NavLink>
          )}
        </nav>

        <div className="navbar__actions">
          {isAuthenticated ? (
            <>
              <NavLink to="/profile" className="user-chip" title={user.email}>
                <span className="user-chip__role">{isAdmin ? 'Админ' : 'Покупатель'}</span>
                <span className="user-chip__name">{user.fullName.split(' ')[0]}</span>
              </NavLink>
              <button type="button" className="btn btn--ghost btn--sm" onClick={handleLogout}>
                Выход
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn btn--ghost btn--sm">
                Вход
              </Link>
              <Link to="/register" className="btn btn--primary btn--sm">
                Регистрация
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
