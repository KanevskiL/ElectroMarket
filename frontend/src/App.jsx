import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import { ShopProvider, useShop } from './context/ShopContext.jsx';
import Navbar from './components/Navbar.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import CatalogPage from './pages/CatalogPage.jsx';
import ProductDetailPage from './pages/ProductDetailPage.jsx';
import ComparePage from './pages/ComparePage.jsx';
import OrdersPage from './pages/OrdersPage.jsx';
import ChatPage from './pages/ChatPage.jsx';
import AdminPage from './pages/AdminPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';
import ProfilePage from './pages/ProfilePage.jsx';

function ToastHost() {
  const { toast, dismissToast } = useShop();
  if (!toast) return null;
  return (
    <div className={`toast toast--${toast.tone || 'info'}`} role="status">
      <span>{toast.message}</span>
      <button type="button" className="toast__close" onClick={dismissToast} aria-label="Закрыть">
        ×
      </button>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ShopProvider>
          <div className="app-layout">
            <Navbar />
            <main className="app-main">
              <Routes>
                <Route path="/" element={<CatalogPage />} />
                <Route path="/products/:id" element={<ProductDetailPage />} />
                <Route path="/compare" element={<ComparePage />} />
                <Route path="/chat" element={<ChatPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route
                  path="/orders"
                  element={
                    <ProtectedRoute>
                      <OrdersPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/profile"
                  element={
                    <ProtectedRoute>
                      <ProfilePage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin"
                  element={
                    <ProtectedRoute requireAdmin>
                      <AdminPage />
                    </ProtectedRoute>
                  }
                />
              </Routes>
            </main>
            <footer className="app-footer">
              <span>ElectroMarket · Курсовой проект БГУИР (ИТАС, гр. 320603, Чернов Л. А., вариант 73)</span>
              <span>React 19 · Node.js / Express · MongoDB 7 · Socket.IO · Docker Compose</span>
            </footer>
            <ToastHost />
          </div>
        </ShopProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
