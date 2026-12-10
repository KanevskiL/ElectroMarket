import { useEffect, useState } from 'react';
import { adminApi, ordersApi, productsApi, systemApi } from '../api/client.js';
import { useShop } from '../context/ShopContext.jsx';

const EMPTY_PRODUCT = {
  sku: '',
  name: '',
  brand: '',
  category: 'Смартфоны',
  price: '',
  oldPrice: '',
  description: '',
  processor: '',
  ramGb: '8',
  storageGb: '256',
  displayInch: '6.5',
  batteryMah: '5000',
  weightGrams: '200',
  os: 'Android 14',
  warrantyMonths: '12',
  initialStock: '10'
};

const ORDER_STATUSES = [
  { value: 'new', label: 'Новый' },
  { value: 'confirmed', label: 'Подтверждён' },
  { value: 'shipped', label: 'Отправлен' },
  { value: 'delivered', label: 'Доставлен' },
  { value: 'cancelled', label: 'Отменён' }
];

export default function AdminPage() {
  const { showToast } = useShop();
  const [tab, setTab] = useState('products');

  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [users, setUsers] = useState([]);
  const [stats, setStats] = useState({ byCategory: [], popularTags: [] });
  const [health, setHealth] = useState(null);
  const [logs, setLogs] = useState([]);

  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_PRODUCT);
  const [saving, setSaving] = useState(false);

  async function loadAll() {
    try {
      const [prodRes, ordRes, statsRes, usersRes, healthRes, logsRes] = await Promise.all([
        productsApi.list({ limit: 50 }),
        ordersApi.list(),
        productsApi.stats(),
        adminApi.users(),
        systemApi.health(),
        systemApi.logs(30)
      ]);
      setProducts(prodRes.data || []);
      setOrders(ordRes.data || []);
      setStats(statsRes.data || { byCategory: [], popularTags: [] });
      setUsers(usersRes.data || []);
      setHealth(healthRes);
      setLogs(logsRes.lines || []);
    } catch (err) {
      showToast(err.message || 'Ошибка загрузки данных панели администратора', 'error');
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  function startEditProduct(p) {
    setEditingId(p._id);
    setForm({
      sku: p.sku || '',
      name: p.name || '',
      brand: p.brand || '',
      category: p.category || 'Смартфоны',
      price: String(p.price || ''),
      oldPrice: p.oldPrice ? String(p.oldPrice) : '',
      description: p.description || '',
      processor: p.specs?.processor || '',
      ramGb: String(p.specs?.ramGb ?? 0),
      storageGb: String(p.specs?.storageGb ?? 0),
      displayInch: String(p.specs?.displayInch ?? 0),
      batteryMah: String(p.specs?.batteryMah ?? 0),
      weightGrams: String(p.specs?.weightGrams ?? 0),
      os: p.specs?.os || '',
      warrantyMonths: String(p.specs?.warrantyMonths ?? 12),
      initialStock: String(p.totalStock ?? 5)
    });
  }

  async function handleSaveProduct(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        sku: form.sku,
        name: form.name,
        brand: form.brand,
        category: form.category,
        price: Number(form.price),
        oldPrice: form.oldPrice ? Number(form.oldPrice) : null,
        description: form.description,
        specs: {
          processor: form.processor,
          ramGb: Number(form.ramGb || 0),
          storageGb: Number(form.storageGb || 0),
          displayInch: Number(form.displayInch || 0),
          batteryMah: Number(form.batteryMah || 0),
          weightGrams: Number(form.weightGrams || 0),
          os: form.os,
          warrantyMonths: Number(form.warrantyMonths || 12)
        },
        initialStock: Number(form.initialStock || 5)
      };

      if (editingId) {
        const res = await productsApi.update(editingId, payload);
        setProducts((prev) => prev.map((p) => (p._id === editingId ? res.data : p)));
        showToast(`Товар «${res.data.name}» обновлён`, 'success');
      } else {
        const res = await productsApi.create(payload);
        setProducts((prev) => [res.data, ...prev]);
        showToast(`Товар «${res.data.name}» добавлен в каталог`, 'success');
      }
      setEditingId(null);
      setForm(EMPTY_PRODUCT);
    } catch (err) {
      showToast(err.message || 'Ошибка сохранения товара', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteProduct(id) {
    try {
      await productsApi.remove(id);
      setProducts((prev) => prev.filter((p) => p._id !== id));
      showToast('Товар удалён из каталога', 'info');
    } catch (err) {
      showToast(err.message || 'Ошибка удаления товара', 'error');
    }
  }

  async function handleQuickStock(id, delta) {
    // Оптимистичное обновление остатка с откатом при ошибке (ЛР №5)
    const snapshot = products;
    setProducts((prev) =>
      prev.map((p) => (p._id === id ? { ...p, totalStock: Math.max(0, Number(p.totalStock || 0) + delta) } : p))
    );
    try {
      const res = await productsApi.adjustStock(id, { city: 'Минск', delta });
      setProducts((prev) => prev.map((p) => (p._id === id ? res.data : p)));
      showToast(`Складской остаток изменён (${delta > 0 ? `+${delta}` : delta})`, 'success');
    } catch (err) {
      setProducts(snapshot);
      showToast(err.message || 'Не удалось обновить остаток (выполнен откат)', 'error');
    }
  }

  async function handleUserRoleChange(userId, nextRole) {
    const snapshot = users;
    setUsers((prev) => prev.map((u) => (u._id === userId ? { ...u, role: nextRole } : u)));
    try {
      const res = await adminApi.updateRole(userId, nextRole);
      setUsers((prev) => prev.map((u) => (u._id === userId ? res.data : u)));
      showToast(`Роль пользователя «${res.data.fullName}» изменена на ${nextRole}`, 'success');
    } catch (err) {
      setUsers(snapshot);
      showToast(err.message || 'Не удалось изменить роль пользователя', 'error');
    }
  }

  async function handleOrderStatus(orderId, status) {
    try {
      const res = await ordersApi.update(orderId, { status });
      setOrders((prev) => prev.map((o) => (o._id === orderId ? res.data : o)));
      showToast(`Статус заказа ${res.data.orderNumber} изменён`, 'success');
    } catch (err) {
      showToast(err.message || 'Не удалось изменить статус заказа', 'error');
    }
  }

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1>Панель администратора ElectroMarket</h1>
          <p className="muted">Управление каталогом товаров (CRUD), заказами покупателей и мониторинг состояния сервера.</p>
        </div>
        <div className="tabs">
          <button
            type="button"
            className={`tab-btn ${tab === 'products' ? 'tab-btn--active' : ''}`}
            onClick={() => setTab('products')}
          >
            Товары ({products.length})
          </button>
          <button
            type="button"
            className={`tab-btn ${tab === 'orders' ? 'tab-btn--active' : ''}`}
            onClick={() => setTab('orders')}
          >
            Заказы ({orders.length})
          </button>
          <button
            type="button"
            className={`tab-btn ${tab === 'analytics' ? 'tab-btn--active' : ''}`}
            onClick={() => setTab('analytics')}
          >
            Аналитика
          </button>
          <button
            type="button"
            className={`tab-btn ${tab === 'users' ? 'tab-btn--active' : ''}`}
            onClick={() => setTab('users')}
          >
            Пользователи ({users.length})
          </button>
          <button
            type="button"
            className={`tab-btn ${tab === 'system' ? 'tab-btn--active' : ''}`}
            onClick={() => setTab('system')}
          >
            Мониторинг и логи
          </button>
        </div>
      </div>

      {tab === 'products' && (
        <div className="admin-grid">
          <section className="card">
            <h2>{editingId ? 'Редактирование товара' : 'Добавить новый товар'}</h2>
            <form onSubmit={handleSaveProduct}>
              <div className="field-row">
                <div className="field">
                  <label>Наименование</label>
                  <input
                    type="text"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    required
                  />
                </div>
                <div className="field">
                  <label>Артикул (SKU)</label>
                  <input type="text" value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} />
                </div>
              </div>

              <div className="field-row">
                <div className="field">
                  <label>Бренд</label>
                  <input
                    type="text"
                    value={form.brand}
                    onChange={(e) => setForm({ ...form, brand: e.target.value })}
                    required
                  />
                </div>
                <div className="field">
                  <label>Категория</label>
                  <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                    {['Смартфоны', 'Ноутбуки', 'Аудио', 'Планшеты', 'Мониторы', 'Аксессуары'].map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="field-row">
                <div className="field">
                  <label>Цена, BYN</label>
                  <input
                    type="number"
                    step="0.01"
                    min="1"
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                    required
                  />
                </div>
                <div className="field">
                  <label>Старая цена (опц.)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={form.oldPrice}
                    onChange={(e) => setForm({ ...form, oldPrice: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>Стартовый остаток</label>
                  <input
                    type="number"
                    min="0"
                    value={form.initialStock}
                    onChange={(e) => setForm({ ...form, initialStock: e.target.value })}
                  />
                </div>
              </div>

              <div className="field">
                <label>Процессор / чип</label>
                <input
                  type="text"
                  value={form.processor}
                  onChange={(e) => setForm({ ...form, processor: e.target.value })}
                />
              </div>

              <div className="field-row">
                <div className="field">
                  <label>ОЗУ, ГБ</label>
                  <input type="number" value={form.ramGb} onChange={(e) => setForm({ ...form, ramGb: e.target.value })} />
                </div>
                <div className="field">
                  <label>Память, ГБ</label>
                  <input
                    type="number"
                    value={form.storageGb}
                    onChange={(e) => setForm({ ...form, storageGb: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>Батарея, мА·ч</label>
                  <input
                    type="number"
                    value={form.batteryMah}
                    onChange={(e) => setForm({ ...form, batteryMah: e.target.value })}
                  />
                </div>
              </div>

              <div className="field">
                <label>Описание</label>
                <textarea
                  rows="2"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </div>

              <div className="form-actions">
                <button type="submit" className="btn btn--primary" disabled={saving}>
                  {saving ? 'Сохранение…' : editingId ? 'Сохранить изменения' : 'Создать товар'}
                </button>
                {editingId && (
                  <button
                    type="button"
                    className="btn btn--ghost"
                    onClick={() => {
                      setEditingId(null);
                      setForm(EMPTY_PRODUCT);
                    }}
                  >
                    Отмена
                  </button>
                )}
              </div>
            </form>
          </section>

          <section className="card">
            <h2>Список товаров каталога</h2>
            <div className="table-scroll">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Товар</th>
                    <th>Категория</th>
                    <th>Цена, BYN</th>
                    <th>Склад</th>
                    <th>Действия</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((p) => (
                    <tr key={p._id}>
                      <td>
                        <strong>{p.name}</strong>
                        <div className="muted">{p.brand} · {p.sku}</div>
                      </td>
                      <td>{p.category}</td>
                      <td>{Number(p.price).toFixed(2)}</td>
                      <td>
                        <div className="stock-controls">
                          <button type="button" className="btn btn--outline btn--xs" onClick={() => handleQuickStock(p._id, -1)}>
                            −1
                          </button>
                          <strong>{p.totalStock}</strong>
                          <button type="button" className="btn btn--outline btn--xs" onClick={() => handleQuickStock(p._id, 5)}>
                            +5
                          </button>
                        </div>
                      </td>
                      <td>
                        <div className="stock-controls">
                          <button type="button" className="btn btn--outline btn--xs" onClick={() => startEditProduct(p)}>
                            Изм.
                          </button>
                          <button type="button" className="btn btn--danger btn--xs" onClick={() => handleDeleteProduct(p._id)}>
                            Удал.
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {tab === 'orders' && (
        <section className="card">
          <h2>Все заказы покупателей</h2>
          <div className="table-scroll">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Номер</th>
                  <th>Покупатель</th>
                  <th>Позиции</th>
                  <th>Сумма, BYN</th>
                  <th>Доставка</th>
                  <th>Статус</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((ord) => (
                  <tr key={ord._id}>
                    <td>
                      <strong>{ord.orderNumber}</strong>
                    </td>
                    <td>
                      {ord.customerName}
                      <div className="muted">{ord.customerEmail}</div>
                    </td>
                    <td>{(ord.items || []).map((i) => `${i.name} ×${i.quantity}`).join(', ')}</td>
                    <td>
                      <strong>{Number(ord.totalAmount).toFixed(2)}</strong>
                    </td>
                    <td>
                      {ord.deliveryCity}, {ord.deliveryAddress}
                    </td>
                    <td>
                      <select
                        value={ord.status}
                        onChange={(e) => handleOrderStatus(ord._id, e.target.value)}
                      >
                        {ORDER_STATUSES.map((s) => (
                          <option key={s.value} value={s.value}>
                            {s.label}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === 'analytics' && (
        <div className="admin-grid" style={{ gridTemplateColumns: '1.65fr 1fr' }}>
          <section className="card">
            <h2>Аналитика каталога (MongoDB Aggregation Pipeline)</h2>
            <p className="muted" style={{ marginBottom: 12 }}>
              Сводная статистика по категориям: количество моделей, средняя, минимальная и максимальная цена (BYN).
            </p>
            <div className="table-scroll">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Категория</th>
                    <th>Моделей</th>
                    <th>Средняя, BYN</th>
                    <th>Мин., BYN</th>
                    <th>Макс., BYN</th>
                  </tr>
                </thead>
                <tbody>
                  {(stats.byCategory || []).map((row) => (
                    <tr key={row.category}>
                      <td><strong>{row.category}</strong></td>
                      <td>{row.productsCount}</td>
                      <td>{Number(row.avgPrice).toFixed(2)}</td>
                      <td>{Number(row.minPrice).toFixed(2)}</td>
                      <td>{Number(row.maxPrice).toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="card">
            <h2>Популярные теги товаров ($unwind + $group)</h2>
            <p className="muted" style={{ marginBottom: 12 }}>
              Частота встречаемости ключевых характеристик и тегов в каталоге.
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {(stats.popularTags || []).map((tag) => (
                <span key={tag._id} className="pill" style={{ padding: '6px 12px', fontSize: 13 }}>
                  #{tag._id} — <strong>{tag.count}</strong>
                </span>
              ))}
            </div>
          </section>
        </div>
      )}

      {tab === 'users' && (
        <section className="card">
          <h2>Управление пользователями и ролями (RBAC)</h2>
          <p className="muted" style={{ marginBottom: 12 }}>
            Просмотр зарегистрированных учётных записей и назначение прав доступа (покупатель / администратор).
          </p>
          <div className="table-scroll">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>ФИО</th>
                  <th>E-mail</th>
                  <th>Город</th>
                  <th>Телефон</th>
                  <th>Роль</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u._id}>
                    <td><strong>{u.fullName}</strong></td>
                    <td>{u.email}</td>
                    <td>{u.city || '—'}</td>
                    <td>{u.phone || '—'}</td>
                    <td>
                      <select
                        value={u.role}
                        onChange={(e) => handleUserRoleChange(u._id, e.target.value)}
                      >
                        <option value="customer">Покупатель (customer)</option>
                        <option value="admin">Администратор (admin)</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === 'system' && (
        <div className="admin-grid">
          <section className="card">
            <h2>Состояние серверного узла (/health)</h2>
            {health ? (
              <table className="spec-table">
                <tbody>
                  <tr>
                    <th>Статус</th>
                    <td>{health.status.toUpperCase()}</td>
                  </tr>
                  <tr>
                    <th>Сервис / хост</th>
                    <td>{health.service} ({health.hostname})</td>
                  </tr>
                  <tr>
                    <th>Режим БД</th>
                    <td>{health.database?.mode} ({health.database?.name})</td>
                  </tr>
                  <tr>
                    <th>Товаров / Заказов / Пользователей</th>
                    <td>
                      {health.database?.productsCount} / {health.database?.ordersCount} / {health.database?.usersCount}
                    </td>
                  </tr>
                  <tr>
                    <th>Время работы (uptime)</th>
                    <td>{health.uptimeSec} с</td>
                  </tr>
                </tbody>
              </table>
            ) : (
              <p className="muted">Нет данных о состоянии сервера.</p>
            )}
          </section>

          <section className="card">
            <h2>Последние записи журнала (/api/logs)</h2>
            <pre className="log-box">{logs.length ? logs.join('\n') : 'Журнал пока пуст'}</pre>
          </section>
        </div>
      )}
    </div>
  );
}
