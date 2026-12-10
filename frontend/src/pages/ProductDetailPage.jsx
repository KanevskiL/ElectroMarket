import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { productsApi } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useShop } from '../context/ShopContext.jsx';

export default function ProductDetailPage() {
  const { id } = useParams();
  const { user, isAuthenticated, isAdmin } = useAuth();
  const { addToCart, toggleCompare, isInCompare, showToast } = useShop();

  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setLoading(true);
    productsApi
      .getById(id)
      .then((res) => setProduct(res.data))
      .catch((err) => setError(err.message || 'Товар не найден'))
      .finally(() => setLoading(false));
  }, [id]);

  async function handleReviewSubmit(e) {
    e.preventDefault();
    if (!comment.trim()) return;
    setSubmitting(true);
    try {
      const res = await productsApi.addReview(id, { rating: Number(rating), comment: comment.trim() });
      setProduct(res.data);
      setComment('');
      showToast('Отзыв успешно опубликован', 'success');
    } catch (err) {
      showToast(err.message || 'Не удалось сохранить отзыв', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  // Оптимистичное обновление счётчика полезности отзыва с откатом при ошибке (ЛР №5 + ЛР №6)
  async function handleVoteHelpful(reviewId) {
    if (!isAuthenticated || !product) {
      showToast('Войдите в аккаунт, чтобы оценить отзыв', 'warn');
      return;
    }
    const prevProduct = product;
    setProduct({
      ...product,
      reviews: (product.reviews || []).map((r) =>
        r._id === reviewId ? { ...r, helpfulVotes: Number(r.helpfulVotes || 0) + 1 } : r
      )
    });
    try {
      const res = await productsApi.voteReview(id, reviewId);
      setProduct(res.data);
    } catch (err) {
      setProduct(prevProduct);
      showToast(err.message || 'Не удалось обновить оценку отзыва', 'error');
    }
  }

  async function handleDeleteReview(reviewId) {
    const prevProduct = product;
    setProduct({
      ...product,
      reviews: (product.reviews || []).filter((r) => r._id !== reviewId)
    });
    try {
      const res = await productsApi.deleteReview(id, reviewId);
      setProduct(res.data);
      showToast('Отзыв удалён', 'info');
    } catch (err) {
      setProduct(prevProduct);
      showToast(err.message || 'Не удалось удалить отзыв', 'error');
    }
  }

  if (loading) {
    return (
      <div className="page-container">
        <div className="state-box">Загрузка карточки товара…</div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="page-container">
        <div className="state-box state-box--error">{error || 'Товар не найден'}</div>
        <Link to="/" className="btn btn--outline">
          ← Вернуться в каталог
        </Link>
      </div>
    );
  }

  const compared = isInCompare(product._id);

  return (
    <div className="page-container">
      <div className="breadcrumb">
        <Link to="/">Каталог</Link> / <span>{product.category}</span> / <strong>{product.name}</strong>
      </div>

      <div className="detail-grid">
        <div className="card">
          <div className="product-card__head">
            <span className="pill pill--category">{product.category}</span>
            <span className="product-card__brand">Бренд: {product.brand}</span>
            {product.sku && <span className="pill">Артикул: {product.sku}</span>}
          </div>
          <h1 className="detail-title">{product.name}</h1>
          <p className="detail-desc">{product.description}</p>

          <div className="detail-buy-row">
            <div>
              <div className="price-box__current price-box__current--lg">
                {Number(product.price).toLocaleString('ru-RU', { minimumFractionDigits: 2 })} BYN
              </div>
              {product.oldPrice > product.price && (
                <div className="price-box__old">
                  {Number(product.oldPrice).toLocaleString('ru-RU', { minimumFractionDigits: 2 })} BYN (−
                  {product.discountPercent}%)
                </div>
              )}
            </div>
            <div className="detail-actions">
              <button
                type="button"
                className={`btn ${compared ? 'btn--compare-active' : 'btn--outline'}`}
                onClick={() => toggleCompare(product)}
              >
                {compared ? 'В сравнении ✓' : 'Добавить к сравнению'}
              </button>
              <button
                type="button"
                className="btn btn--primary"
                disabled={!product.available || product.totalStock <= 0}
                onClick={() => addToCart(product, 1)}
              >
                Добавить в корзину
              </button>
            </div>
          </div>

          <h3>Технические характеристики</h3>
          <table className="spec-table">
            <tbody>
              <tr>
                <th>Процессор / чип</th>
                <td>{product.specs?.processor || '—'}</td>
              </tr>
              <tr>
                <th>Оперативная память (ОЗУ)</th>
                <td>{product.specs?.ramGb ? `${product.specs.ramGb} ГБ` : '—'}</td>
              </tr>
              <tr>
                <th>Встроенная память (SSD / Flash)</th>
                <td>{product.specs?.storageGb ? `${product.specs.storageGb} ГБ` : '—'}</td>
              </tr>
              <tr>
                <th>Диагональ дисплея</th>
                <td>{product.specs?.displayInch ? `${product.specs.displayInch}″` : '—'}</td>
              </tr>
              <tr>
                <th>Ёмкость аккумулятора</th>
                <td>{product.specs?.batteryMah ? `${product.specs.batteryMah} мА·ч` : '—'}</td>
              </tr>
              <tr>
                <th>Масса устройства</th>
                <td>{product.specs?.weightGrams ? `${product.specs.weightGrams} г` : '—'}</td>
              </tr>
              <tr>
                <th>Операционная система / интерфейс</th>
                <td>{product.specs?.os || '—'}</td>
              </tr>
              <tr>
                <th>Официальная гарантия</th>
                <td>{product.specs?.warrantyMonths || 12} мес.</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="detail-side">
          <div className="card">
            <h3>Наличие на складах Беларуси</h3>
            <p className="muted">Суммарный остаток: {product.totalStock} шт.</p>
            <ul className="warehouse-list">
              {(product.warehouseStock || []).map((w, idx) => (
                <li key={w._id || idx} className="warehouse-item">
                  <div>
                    <strong>{w.city}</strong>
                    <div className="muted">{w.branchAddress || 'Пункт выдачи'}</div>
                  </div>
                  <span className={`stock-badge ${w.quantity > 0 ? 'stock-badge--ok' : 'stock-badge--out'}`}>
                    {w.quantity} шт.
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="card">
            <h3>
              Отзывы покупателей ({product.reviews?.length || 0}) · ★ {Number(product.averageRating || 0).toFixed(1)}
            </h3>

            {isAuthenticated ? (
              <form className="review-form" onSubmit={handleReviewSubmit}>
                <div className="field">
                  <label htmlFor="review-rating">Оценка</label>
                  <select id="review-rating" value={rating} onChange={(e) => setRating(e.target.value)}>
                    <option value="5">5 — Отлично</option>
                    <option value="4">4 — Хорошо</option>
                    <option value="3">3 — Удовлетворительно</option>
                    <option value="2">2 — Плохо</option>
                    <option value="1">1 — Очень плохо</option>
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="review-comment">Комментарий</label>
                  <textarea
                    id="review-comment"
                    rows="3"
                    placeholder="Опишите достоинства и опыт использования…"
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    required
                  />
                </div>
                <button type="submit" className="btn btn--primary btn--sm" disabled={submitting}>
                  {submitting ? 'Сохранение…' : 'Опубликовать отзыв'}
                </button>
              </form>
            ) : (
              <p className="muted">
                <Link to="/login">Войдите в аккаунт</Link>, чтобы оставить отзыв о товаре.
              </p>
            )}

            <div className="reviews-list">
              {(product.reviews || []).map((rev, idx) => (
                <div key={rev._id || idx} className="review-item">
                  <div className="review-item__head">
                    <strong>{rev.authorName}</strong>
                    <span className="rating-badge">★ {rev.rating}</span>
                  </div>
                  <p>{rev.comment}</p>
                  {rev._id && (
                    <div className="stock-controls" style={{ marginTop: 6 }}>
                      <button
                        type="button"
                        className="btn btn--outline btn--xs"
                        onClick={() => handleVoteHelpful(rev._id)}
                      >
                        Полезно ({rev.helpfulVotes || 0})
                      </button>
                      {(isAdmin || (user && String(rev.userId) === String(user._id))) && (
                        <button
                          type="button"
                          className="btn btn--danger btn--xs"
                          onClick={() => handleDeleteReview(rev._id)}
                        >
                          Удалить
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
