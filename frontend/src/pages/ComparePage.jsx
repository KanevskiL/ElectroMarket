import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { comparisonsApi, productsApi } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useShop } from '../context/ShopContext.jsx';

const SPEC_ROWS = [
  { key: 'category', label: 'Категория', get: (p) => p.category, compareType: 'text' },
  { key: 'brand', label: 'Бренд', get: (p) => p.brand, compareType: 'text' },
  { key: 'price', label: 'Цена, BYN', get: (p) => Number(p.price), format: (v) => `${v.toFixed(2)} BYN`, compareType: 'min' },
  { key: 'rating', label: 'Средний рейтинг', get: (p) => Number(p.averageRating || 0), format: (v) => `★ ${v.toFixed(2)}`, compareType: 'max' },
  { key: 'processor', label: 'Процессор / чип', get: (p) => p.specs?.processor || '—', compareType: 'text' },
  { key: 'ramGb', label: 'Оперативная память (ОЗУ)', get: (p) => Number(p.specs?.ramGb || 0), format: (v) => (v ? `${v} ГБ` : '—'), compareType: 'max' },
  { key: 'storageGb', label: 'Накопитель', get: (p) => Number(p.specs?.storageGb || 0), format: (v) => (v ? `${v} ГБ` : '—'), compareType: 'max' },
  { key: 'displayInch', label: 'Диагональ экрана', get: (p) => Number(p.specs?.displayInch || 0), format: (v) => (v ? `${v}″` : '—'), compareType: 'max' },
  { key: 'batteryMah', label: 'Аккумулятор', get: (p) => Number(p.specs?.batteryMah || 0), format: (v) => (v ? `${v} мА·ч` : '—'), compareType: 'max' },
  { key: 'weightGrams', label: 'Масса', get: (p) => Number(p.specs?.weightGrams || 0), format: (v) => (v ? `${v} г` : '—'), compareType: 'min' },
  { key: 'os', label: 'ОС / интерфейс', get: (p) => p.specs?.os || '—', compareType: 'text' },
  { key: 'warrantyMonths', label: 'Гарантия', get: (p) => Number(p.specs?.warrantyMonths || 12), format: (v) => `${v} мес.`, compareType: 'max' },
  { key: 'totalStock', label: 'Остаток на складах', get: (p) => Number(p.totalStock || 0), format: (v) => `${v} шт.`, compareType: 'max' }
];

export default function ComparePage() {
  const { isAuthenticated } = useAuth();
  const { compareItems, toggleCompare, setCompareListProducts, clearCompare, addToCart, showToast } = useShop();

  const [onlyDiff, setOnlyDiff] = useState(false);
  const [savedLists, setSavedLists] = useState([]);
  const [catalogSample, setCatalogSample] = useState([]);
  const [loadingLists, setLoadingLists] = useState(false);

  const [editingId, setEditingId] = useState(null);
  const [listTitle, setListTitle] = useState('');
  const [listNotes, setListNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    productsApi
      .list({ limit: 12 })
      .then((res) => setCatalogSample(res.data || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!isAuthenticated) {
      setSavedLists([]);
      return;
    }
    setLoadingLists(true);
    comparisonsApi
      .list()
      .then((res) => {
        const lists = res.data || [];
        setSavedLists(lists);
        // Если рабочая область сравнения пуста, подгружаем первый сохранённый список
        if (compareItems.length === 0 && lists.length > 0 && lists[0].products?.length >= 2) {
          setCompareListProducts(lists[0].products);
        }
      })
      .catch(() => {})
      .finally(() => setLoadingLists(false));
  }, [isAuthenticated]);

  const rowsWithMeta = useMemo(() => {
    return SPEC_ROWS.map((row) => {
      const values = compareItems.map((p) => row.get(p));
      const uniqueStrings = new Set(values.map((v) => String(v)));
      const hasDifference = uniqueStrings.size > 1;

      let bestValue = null;
      if (compareItems.length >= 2 && (row.compareType === 'min' || row.compareType === 'max')) {
        const numeric = values.filter((v) => typeof v === 'number' && v > 0);
        if (numeric.length >= 2 && new Set(numeric).size > 1) {
          bestValue = row.compareType === 'min' ? Math.min(...numeric) : Math.max(...numeric);
        }
      }

      return { ...row, values, hasDifference, bestValue };
    }).filter((row) => !onlyDiff || row.hasDifference);
  }, [compareItems, onlyDiff]);

  async function handleSaveList(e) {
    e.preventDefault();
    if (compareItems.length < 2) {
      showToast('Выберите не менее 2 товаров для сохранения списка сравнения', 'warn');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        title: listTitle.trim(),
        notes: listNotes.trim(),
        products: compareItems.map((p) => p._id)
      };

      if (editingId) {
        const res = await comparisonsApi.update(editingId, payload);
        setSavedLists((prev) => prev.map((c) => (c._id === editingId ? res.data : c)));
        setEditingId(null);
        showToast('Список сравнения обновлён', 'success');
      } else {
        const res = await comparisonsApi.create(payload);
        setSavedLists((prev) => [res.data, ...prev]);
        showToast('Список сравнения сохранён в личном кабинете', 'success');
      }
      setListTitle('');
      setListNotes('');
    } catch (err) {
      showToast(err.message || 'Не удалось сохранить список сравнения', 'error');
    } finally {
      setSaving(false);
    }
  }

  function handleLoadSaved(list) {
    setCompareListProducts(list.products || []);
    setEditingId(list._id);
    setListTitle(list.title);
    setListNotes(list.notes || '');
    showToast(`Загружен список «${list.title}»`, 'info');
  }

  async function handleDeleteSaved(id) {
    try {
      await comparisonsApi.remove(id);
      setSavedLists((prev) => prev.filter((c) => c._id !== id));
      if (editingId === id) {
        setEditingId(null);
        setListTitle('');
        setListNotes('');
      }
      showToast('Список сравнения удалён', 'info');
    } catch (err) {
      showToast(err.message || 'Ошибка при удалении списка', 'error');
    }
  }

  function handleQuickPreset(category) {
    const picked = catalogSample.filter((p) => p.category === category).slice(0, 3);
    if (picked.length >= 2) {
      setCompareListProducts(picked);
      setEditingId(null);
      showToast(`Выбраны модели категории «${category}»`, 'info');
    }
  }

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1>Сравнение характеристик товаров</h1>
          <p className="muted">
            Автоматическая подсветка лучших показателей (минимальная цена, максимум ОЗУ, накопителя, аккумулятора и
            рейтинга) и сохранение персональных подборок (CRUD-модуль 2).
          </p>
        </div>
        <div className="page-header__actions">
          <button type="button" className="btn btn--outline btn--sm" onClick={() => handleQuickPreset('Смартфоны')}>
            Сравнить смартфоны
          </button>
          <button type="button" className="btn btn--outline btn--sm" onClick={() => handleQuickPreset('Ноутбуки')}>
            Сравнить ноутбуки
          </button>
          {compareItems.length > 0 && (
            <button type="button" className="btn btn--ghost btn--sm" onClick={clearCompare}>
              Очистить таблицу
            </button>
          )}
        </div>
      </div>

      <div className="card">
        <div className="compare-controls">
          <label className="checkbox-field">
            <input type="checkbox" checked={onlyDiff} onChange={(e) => setOnlyDiff(e.target.checked)} />
            <span>Показывать только различающиеся параметры</span>
          </label>
          <span className="muted">Зелёным выделены оптимальные значения среди выбранных моделей</span>
        </div>

        {compareItems.length === 0 ? (
          <div className="state-box">
            <p>Список сравнения пока пуст. Выберите от 2 до 4 моделей в каталоге или используйте быстрый набор выше.</p>
            <Link to="/" className="btn btn--primary btn--sm">
              Перейти в каталог
            </Link>
          </div>
        ) : (
          <div className="table-scroll">
            <table className="compare-table">
              <thead>
                <tr>
                  <th className="compare-table__param">Характеристика</th>
                  {compareItems.map((product) => (
                    <th key={product._id}>
                      <div className="compare-col-head">
                        <Link to={`/products/${product._id}`} className="compare-col-head__name">
                          {product.name}
                        </Link>
                        <div className="compare-col-head__actions">
                          <button
                            type="button"
                            className="btn btn--primary btn--xs"
                            onClick={() => addToCart(product, 1)}
                          >
                            В корзину
                          </button>
                          <button
                            type="button"
                            className="btn btn--ghost btn--xs"
                            onClick={() => toggleCompare(product)}
                          >
                            Убрать
                          </button>
                        </div>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rowsWithMeta.map((row) => (
                  <tr key={row.key} className={row.hasDifference ? 'compare-row--diff' : ''}>
                    <td className="compare-table__param">{row.label}</td>
                    {row.values.map((val, idx) => {
                      const isBest = row.bestValue !== null && val === row.bestValue;
                      const display = row.format ? row.format(val) : String(val);
                      return (
                        <td key={compareItems[idx]._id} className={isBest ? 'compare-cell--best' : ''}>
                          {display}
                          {isBest && <span className="best-tag">Лучший</span>}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <section className="saved-comparisons-grid">
        <div className="card">
          <h2>{editingId ? 'Редактирование списка сравнения' : 'Сохранить текущее сравнение'}</h2>
          {isAuthenticated ? (
            <form onSubmit={handleSaveList}>
              <div className="field">
                <label htmlFor="comp-title">Название подборки</label>
                <input
                  id="comp-title"
                  type="text"
                  placeholder="Например: Ноутбуки до 3000 BYN"
                  value={listTitle}
                  onChange={(e) => setListTitle(e.target.value)}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="comp-notes">Заметки по выбору</label>
                <textarea
                  id="comp-notes"
                  rows="3"
                  placeholder="Ключевые критерии, на которые обратить внимание…"
                  value={listNotes}
                  onChange={(e) => setListNotes(e.target.value)}
                />
              </div>
              <div className="form-actions">
                <button type="submit" className="btn btn--primary" disabled={saving || compareItems.length < 2}>
                  {saving ? 'Сохранение…' : editingId ? 'Обновить подборку' : 'Сохранить подборку'}
                </button>
                {editingId && (
                  <button
                    type="button"
                    className="btn btn--ghost"
                    onClick={() => {
                      setEditingId(null);
                      setListTitle('');
                      setListNotes('');
                    }}
                  >
                    Отмена
                  </button>
                )}
              </div>
            </form>
          ) : (
            <p className="muted">
              <Link to="/login">Авторизуйтесь</Link>, чтобы сохранять, редактировать и удалять персональные списки
              сравнения в базе данных.
            </p>
          )}
        </div>

        <div className="card">
          <h2>Сохранённые списки сравнения ({savedLists.length})</h2>
          {!isAuthenticated ? (
            <p className="muted">Доступно после входа в систему.</p>
          ) : loadingLists ? (
            <p className="muted">Загрузка сохранённых списков…</p>
          ) : savedLists.length === 0 ? (
            <p className="muted">У вас пока нет сохранённых подборок.</p>
          ) : (
            <div className="saved-list">
              {savedLists.map((list) => (
                <div key={list._id} className="saved-list__item">
                  <div>
                    <strong>{list.title}</strong>
                    <div className="muted">
                      Категория: {list.category} · Моделей: {list.products?.length || 0}
                    </div>
                    {list.notes && <p className="saved-list__notes">{list.notes}</p>}
                  </div>
                  <div className="saved-list__actions">
                    <button type="button" className="btn btn--outline btn--xs" onClick={() => handleLoadSaved(list)}>
                      Открыть / изменить
                    </button>
                    <button
                      type="button"
                      className="btn btn--danger btn--xs"
                      onClick={() => handleDeleteSaved(list._id)}
                    >
                      Удалить
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
