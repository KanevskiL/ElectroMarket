import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ordersApi } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useShop } from '../context/ShopContext.jsx';

const STATUS_LABELS = {
  new: 'Новый',
  confirmed: 'Подтверждён',
  shipped: 'Отправлен',
  delivered: 'Доставлен',
  cancelled: 'Отменён'
};

const PAYMENT_LABELS = {
  card: 'Банковская карта',
  erip: 'Система «Расчёт» (ЕРИП)',
  cash: 'Наличными курьеру'
};

export default function OrdersPage() {
  const { user, isAuthenticated } = useAuth();
  const { cart, cartTotal, updateCartQuantity, removeFromCart, clearCart, showToast } = useShop();

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [deliveryCity, setDeliveryCity] = useState(user?.city || 'Минск');
  const [deliveryAddress, setDeliveryAddress] = useState('ул. Петруся Бровки, 6, корп. 1');
  const [paymentMethod, setPaymentMethod] = useState('erip');
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [editingOrderId, setEditingOrderId] = useState(null);
  const [editAddress, setEditAddress] = useState('');
  const [editComment, setEditComment] = useState('');

  async function fetchOrders() {
    if (!isAuthenticated) return;
    setLoading(true);
    try {
      const res = await ordersApi.list();
      setOrders(res.data || []);
    } catch (err) {
      showToast(err.message || 'Не удалось загрузить заказы', 'error');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchOrders();
  }, [isAuthenticated]);

  async function handleCheckout(e) {
    e.preventDefault();
    if (!isAuthenticated) {
      showToast('Войдите в аккаунт для оформления заказа', 'warn');
      return;
    }
    if (cart.length === 0) return;
    setSubmitting(true);
    try {
      const payload = {
        items: cart.map((it) => ({ productId: it.product._id, quantity: it.quantity })),
        deliveryCity,
        deliveryAddress,
        paymentMethod,
        comment
      };
      const res = await ordersApi.create(payload);
      setOrders((prev) => [res.data, ...prev]);
      clearCart();
      setComment('');
      showToast(`Заказ ${res.data.orderNumber} успешно оформлен`, 'success');
    } catch (err) {
      showToast(err.message || 'Ошибка при оформлении заказа', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  function startEdit(order) {
    setEditingOrderId(order._id);
    setEditAddress(order.deliveryAddress);
    setEditComment(order.comment || '');
  }

  async function handleSaveOrderEdit(orderId) {
    try {
      const res = await ordersApi.update(orderId, {
        deliveryAddress: editAddress,
        comment: editComment
      });
      setOrders((prev) => prev.map((o) => (o._id === orderId ? res.data : o)));
      setEditingOrderId(null);
      showToast('Данные доставки обновлены', 'success');
    } catch (err) {
      showToast(err.message || 'Не удалось обновить заказ', 'error');
    }
  }

  async function handleDeleteOrder(orderId) {
    try {
      await ordersApi.remove(orderId);
      setOrders((prev) => prev.filter((o) => o._id !== orderId));
      showToast('Заказ отменён и удалён, товары возвращены на склад', 'info');
    } catch (err) {
      showToast(err.message || 'Не удалось удалить заказ', 'error');
    }
  }

  return (
    <div className="page-container">
      <h1>Корзина и управление заказами</h1>

      <div className="orders-layout">
        <section className="card">
          <h2>Корзина покупок ({cart.length})</h2>
          {cart.length === 0 ? (
            <div className="state-box">
              <p>Корзина пуста. Выберите технику в каталоге.</p>
              <Link to="/" className="btn btn--primary btn--sm">
                Перейти в каталог
              </Link>
            </div>
          ) : (
            <>
              <div className="cart-list">
                {cart.map(({ product, quantity }) => (
                  <div key={product._id} className="cart-item">
                    <div>
                      <Link to={`/products/${product._id}`} className="cart-item__name">
                        {product.name}
                      </Link>
                      <div className="muted">
                        {Number(product.price).toFixed(2)} BYN × {quantity} ={' '}
                        <strong>{(Number(product.price) * quantity).toFixed(2)} BYN</strong>
                      </div>
                    </div>
                    <div className="cart-item__controls">
                      <button
                        type="button"
                        className="btn btn--outline btn--xs"
                        onClick={() => updateCartQuantity(product._id, quantity - 1)}
                      >
                        −
                      </button>
                      <span>{quantity}</span>
                      <button
                        type="button"
                        className="btn btn--outline btn--xs"
                        onClick={() => updateCartQuantity(product._id, quantity + 1)}
                      >
                        +
                      </button>
                      <button
                        type="button"
                        className="btn btn--ghost btn--xs"
                        onClick={() => removeFromCart(product._id)}
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="cart-total">
                <span>Итого к оплате:</span>
                <strong>{cartTotal.toLocaleString('ru-RU', { minimumFractionDigits: 2 })} BYN</strong>
              </div>

              <form className="checkout-form" onSubmit={handleCheckout}>
                <div className="field-row">
                  <div className="field">
                    <label htmlFor="order-city">Город доставки</label>
                    <select id="order-city" value={deliveryCity} onChange={(e) => setDeliveryCity(e.target.value)}>
                      {['Минск', 'Гродно', 'Брест', 'Гомель', 'Витебск', 'Могилёв'].map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="field">
                    <label htmlFor="order-payment">Способ оплаты</label>
                    <select
                      id="order-payment"
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value)}
                    >
                      <option value="erip">ЕРИП (Система «Расчёт»)</option>
                      <option value="card">Банковская карта</option>
                      <option value="cash">Наличными курьеру</option>
                    </select>
                  </div>
                </div>
                <div className="field">
                  <label htmlFor="order-address">Адрес доставки</label>
                  <input
                    id="order-address"
                    type="text"
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    required
                  />
                </div>
                <div className="field">
                  <label htmlFor="order-comment">Комментарий курьеру</label>
                  <input
                    id="order-comment"
                    type="text"
                    placeholder="Желаемое время доставки или уточнения"
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                  />
                </div>
                <button type="submit" className="btn btn--primary" disabled={submitting}>
                  {submitting ? 'Оформление заказа…' : 'Оформить заказ'}
                </button>
              </form>
            </>
          )}
        </section>

        <section className="card">
          <h2>История заказов ({orders.length})</h2>
          {loading ? (
            <div className="state-box">Загрузка заказов…</div>
          ) : orders.length === 0 ? (
            <div className="state-box">Оформленных заказов пока нет.</div>
          ) : (
            <div className="orders-list">
              {orders.map((order) => (
                <article key={order._id} className="order-card">
                  <div className="order-card__head">
                    <div>
                      <strong>Заказ {order.orderNumber}</strong>
                      <span className="muted"> · {new Date(order.createdAt).toLocaleString('ru-RU')}</span>
                    </div>
                    <span className={`status-pill status-pill--${order.status}`}>
                      {STATUS_LABELS[order.status] || order.status}
                    </span>
                  </div>

                  <ul className="order-items-list">
                    {(order.items || []).map((it, idx) => (
                      <li key={idx}>
                        <span>
                          {it.name} × {it.quantity} шт.
                        </span>
                        <strong>{Number(it.subtotal).toFixed(2)} BYN</strong>
                      </li>
                    ))}
                  </ul>

                  <div className="order-card__meta">
                    <div>
                      Доставка: <strong>{order.deliveryCity}</strong>, {order.deliveryAddress} ·{' '}
                      {PAYMENT_LABELS[order.paymentMethod] || order.paymentMethod}
                    </div>
                    <div className="order-card__total">Итого: {Number(order.totalAmount).toFixed(2)} BYN</div>
                  </div>
                  {order.comment && <div className="muted">Комментарий: {order.comment}</div>}

                  {editingOrderId === order._id ? (
                    <div className="inline-edit">
                      <input
                        type="text"
                        value={editAddress}
                        onChange={(e) => setEditAddress(e.target.value)}
                        placeholder="Адрес доставки"
                      />
                      <input
                        type="text"
                        value={editComment}
                        onChange={(e) => setEditComment(e.target.value)}
                        placeholder="Комментарий"
                      />
                      <div className="form-actions">
                        <button
                          type="button"
                          className="btn btn--primary btn--xs"
                          onClick={() => handleSaveOrderEdit(order._id)}
                        >
                          Сохранить
                        </button>
                        <button
                          type="button"
                          className="btn btn--ghost btn--xs"
                          onClick={() => setEditingOrderId(null)}
                        >
                          Отмена
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="order-card__actions">
                      <button type="button" className="btn btn--outline btn--xs" onClick={() => startEdit(order)}>
                        Изменить доставку
                      </button>
                      <button
                        type="button"
                        className="btn btn--danger btn--xs"
                        onClick={() => handleDeleteOrder(order._id)}
                      >
                        Отменить и удалить
                      </button>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
