import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function ProtectedRoute({ children, requireAdmin = false }) {
  const { isAuthenticated, isAdmin, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="page-container">
        <div className="state-box">Проверка сессии авторизации…</div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (requireAdmin && !isAdmin) {
    return (
      <div className="page-container">
        <div className="state-box state-box--error">
          <h3>Доступ ограничен</h3>
          <p>Для работы с панелью администратора требуются права роли «admin».</p>
        </div>
      </div>
    );
  }

  return children;
}
