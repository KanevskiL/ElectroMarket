import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { productsApi } from '../api/client.js';
import { useShop } from '../context/ShopContext.jsx';
import FilterSidebar from '../components/FilterSidebar.jsx';
import ProductCard from '../components/ProductCard.jsx';

const INITIAL_FILTERS = {
  search: '',
  category: 'all',
  brand: 'all',
  minPrice: '',
  maxPrice: '',
  minRam: '',
  inStock: false,
  sort: 'price_asc',
  page: 1,
  limit: 9
};

export default function CatalogPage() {
  const { compareItems, clearCompare } = useShop();
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [meta, setMeta] = useState(null);
  const [products, setProducts] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadTick, setReloadTick] = useState(0);

  // Задержка 300 мс (debounce) для серверного поиска
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(filters.search), 300);
    return () => clearTimeout(timer);
  }, [filters.search]);

  useEffect(() => {
    productsApi
      .meta()
      .then((res) => setMeta(res.data))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');

    productsApi
      .list(
        {
          search: debouncedSearch,
          category: filters.category,
          brand: filters.brand,
          minPrice: filters.minPrice,
          maxPrice: filters.maxPrice,
          minRam: filters.minRam,
          inStock: filters.inStock ? 'true' : undefined,
          sort: filters.sort,
          page: filters.page,
          limit: filters.limit
        },
        controller.signal
      )
      .then((res) => {
        setProducts(res.data || []);
        setPagination(res.pagination || { total: res.count || 0, page: 1, totalPages: 1 });
      })
      .catch((err) => {
        if (err.name !== 'AbortError') {
          setError(err.message || 'Не удалось загрузить каталог товаров');
        }
      })
      .finally(() => setLoading(false));

    return () => controller.abort();
  }, [
    debouncedSearch,
    filters.category,
    filters.brand,
    filters.minPrice,
    filters.maxPrice,
    filters.minRam,
    filters.inStock,
    filters.sort,
    filters.page,
    filters.limit,
    reloadTick
  ]);

  function handleFilterChange(patch) {
    setFilters((prev) => ({ ...prev, ...patch }));
  }

  return (
    <div className="page-container">
      <section className="hero-banner">
        <div>
          <span className="hero-eyebrow">Интернет-магазин электроники · Фильтрация и сравнение характеристик</span>
          <h1>Подбирайте и сравнивайте электронику по точным параметрам</h1>
          <p>
            Серверная фильтрация по категориям, брендам, цене и характеристикам, интерактивная таблица сравнения с
            подсветкой лучших значений, оформление заказов и онлайн-консультант.
          </p>
        </div>
        <div className="hero-stats">
          <div className="stat-card">
            <span className="stat-card__value">{meta?.totalProducts ?? products.length}</span>
            <span className="stat-card__label">моделей в каталоге</span>
          </div>
          <div className="stat-card">
            <span className="stat-card__value">{meta?.categories?.length ?? 6}</span>
            <span className="stat-card__label">категорий техники</span>
          </div>
          <div className="stat-card">
            <span className="stat-card__value">{compareItems.length}/4</span>
            <span className="stat-card__label">в сравнении</span>
          </div>
        </div>
      </section>

      {compareItems.length > 0 && (
        <div className="compare-bar">
          <div className="compare-bar__info">
            <strong>Выбрано к сравнению ({compareItems.length}/4):</strong>{' '}
            <span>{compareItems.map((p) => p.name).join(' · ')}</span>
          </div>
          <div className="compare-bar__actions">
            <Link to="/compare" className="btn btn--primary btn--sm">
              Открыть таблицу сравнения
            </Link>
            <button type="button" className="btn btn--ghost btn--sm" onClick={clearCompare}>
              Очистить
            </button>
          </div>
        </div>
      )}

      <div className="catalog-layout">
        <FilterSidebar
          filters={filters}
          meta={meta}
          onChange={handleFilterChange}
          onReset={() => setFilters(INITIAL_FILTERS)}
        />

        <section className="catalog-content">
          <div className="catalog-toolbar">
            <span>
              Найдено товаров: <strong>{pagination.total}</strong>
            </span>
            <div className="quick-cats">
              {['all', 'Смартфоны', 'Ноутбуки', 'Планшеты', 'Аудио', 'Мониторы'].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`chip-btn ${filters.category === cat ? 'chip-btn--active' : ''}`}
                  onClick={() => handleFilterChange({ category: cat, page: 1 })}
                >
                  {cat === 'all' ? 'Все' : cat}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div className="state-box state-box--error">
              <p>{error}</p>
              <button type="button" className="btn btn--outline btn--sm" onClick={() => setReloadTick((t) => t + 1)}>
                Повторить попытку
              </button>
            </div>
          )}

          {loading ? (
            <div className="state-box">Загрузка каталога товаров с сервера…</div>
          ) : products.length === 0 ? (
            <div className="state-box">
              По заданным параметрам фильтрации товары не найдены. Попробуйте расширить диапазон цены или сбросить фильтры.
            </div>
          ) : (
            <div className="products-grid">
              {products.map((product) => (
                <ProductCard key={product._id} product={product} />
              ))}
            </div>
          )}

          {pagination.totalPages > 1 && (
            <div className="pagination">
              <button
                type="button"
                className="btn btn--outline btn--sm"
                disabled={pagination.page <= 1}
                onClick={() => handleFilterChange({ page: pagination.page - 1 })}
              >
                ← Назад
              </button>
              <span>
                Страница {pagination.page} из {pagination.totalPages}
              </span>
              <button
                type="button"
                className="btn btn--outline btn--sm"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => handleFilterChange({ page: pagination.page + 1 })}
              >
                Вперёд →
              </button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
