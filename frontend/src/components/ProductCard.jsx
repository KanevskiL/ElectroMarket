import { Link } from 'react-router-dom';
import { useShop } from '../context/ShopContext.jsx';

function formatPrice(value) {
  return Number(value || 0).toLocaleString('ru-RU', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

export default function ProductCard({ product }) {
  const { addToCart, toggleCompare, isInCompare } = useShop();
  const compared = isInCompare(product._id);
  const inStock = product.available && Number(product.totalStock || 0) > 0;

  return (
    <article className={`product-card ${compared ? 'product-card--compared' : ''}`}>
      <div className="product-card__head">
        <span className="pill pill--category">{product.category}</span>
        <span className="product-card__brand">{product.brand}</span>
        {product.discountPercent > 0 && <span className="pill pill--sale">−{product.discountPercent}%</span>}
      </div>

      <Link to={`/products/${product._id}`} className="product-card__title">
        {product.name}
      </Link>

      <p className="product-card__desc">{product.description}</p>

      <div className="spec-chips">
        {product.specs?.processor && <span className="spec-chip">{product.specs.processor}</span>}
        {product.specs?.ramGb > 0 && <span className="spec-chip">ОЗУ {product.specs.ramGb} ГБ</span>}
        {product.specs?.storageGb > 0 && <span className="spec-chip">Память {product.specs.storageGb} ГБ</span>}
        {product.specs?.displayInch > 0 && <span className="spec-chip">Экран {product.specs.displayInch}″</span>}
        {product.specs?.batteryMah > 0 && <span className="spec-chip">{product.specs.batteryMah} мА·ч</span>}
      </div>

      <div className="product-card__meta">
        <span className="rating-badge">★ {Number(product.averageRating || 0).toFixed(1)} ({product.reviews?.length || 0})</span>
        <span className={`stock-badge ${inStock ? 'stock-badge--ok' : 'stock-badge--out'}`}>
          {inStock ? `В наличии: ${product.totalStock} шт.` : 'Нет на складе'}
        </span>
      </div>

      <div className="product-card__footer">
        <div className="price-box">
          <div className="price-box__current">{formatPrice(product.price)} BYN</div>
          {product.oldPrice > product.price && (
            <div className="price-box__old">{formatPrice(product.oldPrice)} BYN</div>
          )}
        </div>

        <div className="product-card__actions">
          <button
            type="button"
            className={`btn btn--sm ${compared ? 'btn--compare-active' : 'btn--outline'}`}
            onClick={() => toggleCompare(product)}
          >
            {compared ? 'В сравнении ✓' : 'Сравнить'}
          </button>
          <button
            type="button"
            className="btn btn--primary btn--sm"
            disabled={!inStock}
            onClick={() => addToCart(product, 1)}
          >
            В корзину
          </button>
        </div>
      </div>
    </article>
  );
}
