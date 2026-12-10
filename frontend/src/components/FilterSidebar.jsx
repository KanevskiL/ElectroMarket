export default function FilterSidebar({ filters, meta, onChange, onReset }) {
  const categories = meta?.categories || ['Смартфоны', 'Ноутбуки', 'Аудио', 'Планшеты', 'Мониторы', 'Аксессуары'];
  const brands = meta?.brands || [];

  return (
    <aside className="filter-panel">
      <div className="filter-panel__head">
        <h2>Фильтры каталога</h2>
        <button type="button" className="btn-link" onClick={onReset}>
          Сбросить
        </button>
      </div>

      <div className="field">
        <label htmlFor="filter-search">Поиск по названию, процессору, тегу</label>
        <input
          id="filter-search"
          type="text"
          placeholder="Например: AMOLED, Ryzen, Apple…"
          value={filters.search}
          onChange={(e) => onChange({ search: e.target.value, page: 1 })}
        />
      </div>

      <div className="field">
        <label htmlFor="filter-category">Категория</label>
        <select
          id="filter-category"
          value={filters.category}
          onChange={(e) => onChange({ category: e.target.value, page: 1 })}
        >
          <option value="all">Все категории</option>
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
      </div>

      <div className="field">
        <label htmlFor="filter-brand">Бренд</label>
        <select
          id="filter-brand"
          value={filters.brand}
          onChange={(e) => onChange({ brand: e.target.value, page: 1 })}
        >
          <option value="all">Все бренды</option>
          {brands.map((b) => (
            <option key={b} value={b}>
              {b}
            </option>
          ))}
        </select>
      </div>

      <div className="field">
        <label>Цена, BYN</label>
        <div className="field-row">
          <input
            type="number"
            min="0"
            placeholder={meta?.priceRange ? `От ${Math.floor(meta.priceRange.min)}` : 'От'}
            value={filters.minPrice}
            onChange={(e) => onChange({ minPrice: e.target.value, page: 1 })}
          />
          <input
            type="number"
            min="0"
            placeholder={meta?.priceRange ? `До ${Math.ceil(meta.priceRange.max)}` : 'До'}
            value={filters.maxPrice}
            onChange={(e) => onChange({ maxPrice: e.target.value, page: 1 })}
          />
        </div>
      </div>

      <div className="field">
        <label htmlFor="filter-ram">Оперативная память (ОЗУ), от</label>
        <select
          id="filter-ram"
          value={filters.minRam}
          onChange={(e) => onChange({ minRam: e.target.value, page: 1 })}
        >
          <option value="">Любой объём</option>
          <option value="6">От 6 ГБ</option>
          <option value="8">От 8 ГБ</option>
          <option value="16">От 16 ГБ</option>
        </select>
      </div>

      <div className="field">
        <label htmlFor="filter-sort">Сортировка</label>
        <select
          id="filter-sort"
          value={filters.sort}
          onChange={(e) => onChange({ sort: e.target.value, page: 1 })}
        >
          <option value="price_asc">Сначала дешевле</option>
          <option value="price_desc">Сначала дороже</option>
          <option value="rating_desc">По рейтингу</option>
          <option value="name_asc">По алфавиту (А–Я)</option>
          <option value="newest">Сначала новинки</option>
        </select>
      </div>

      <label className="checkbox-field">
        <input
          type="checkbox"
          checked={filters.inStock}
          onChange={(e) => onChange({ inStock: e.target.checked, page: 1 })}
        />
        <span>Только товары в наличии</span>
      </label>
    </aside>
  );
}
