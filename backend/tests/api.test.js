'use strict';
const jwt = require('jsonwebtoken');
const request = require('supertest');
const { createServerApp } = require('../server');
const fallbackStore = require('../data/fallbackStore');
const messageStore = require('../data/messageStore');
const { JWT_SECRET } = require('../middleware/auth');

describe('ElectroMarket REST API — интеграционное тестирование всех модулей', () => {
  let app;
  let io;
  let customerToken;
  let adminToken;
  let sampleProducts;

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    delete process.env.MONGO_URI;
    fallbackStore.initFallbackStore(true);
    messageStore.initFallbackMessages(true);

    const created = createServerApp();
    app = created.app;
    io = created.io;

    const customerLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'chernov@bsuir.by', password: 'Student123!' });
    customerToken = customerLogin.body.token;

    const adminLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@electromarket.by', password: 'Admin123!' });
    adminToken = adminLogin.body.token;

    const prodRes = await request(app).get('/api/products?limit=20');
    sampleProducts = prodRes.body.data;
  });

  afterAll(async () => {
    if (io) {
      await new Promise((resolve) => io.close(resolve));
    }
  });

  describe('1. Служебные маршруты и безопасность', () => {
    test('GET /health возвращает статус ok и статистику БД', async () => {
      const res = await request(app).get('/health');
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('ok');
      expect(res.body.database.productsCount).toBeGreaterThanOrEqual(12);
    });

    test('Заголовки безопасности Helmet присутствуют в ответе', async () => {
      const res = await request(app).get('/health');
      expect(res.headers['x-content-type-options']).toBe('nosniff');
      expect(res.headers['x-frame-options']).toBeDefined();
    });
  });

  describe('2. Модуль аутентификации и авторизации (JWT + bcrypt + RBAC)', () => {
    test('POST /api/auth/register регистрирует нового покупателя и возвращает JWT', async () => {
      const res = await request(app).post('/api/auth/register').send({
        fullName: 'Тестовый Покупатель',
        email: 'newbuyer@bsuir.by',
        password: 'Password123!',
        city: 'Гродно'
      });
      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.token).toBeTruthy();
      expect(res.body.user.role).toBe('customer');
      expect(res.body.user.passwordHash).toBeUndefined();
    });

    test('POST /api/auth/register отклоняет дублирующийся email (409)', async () => {
      const res = await request(app).post('/api/auth/register').send({
        fullName: 'Дубликат',
        email: 'chernov@bsuir.by',
        password: 'Password123!'
      });
      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
    });

    test('POST /api/auth/register отклоняет некорректный email и короткий пароль (400)', async () => {
      const res = await request(app).post('/api/auth/register').send({
        fullName: 'А',
        email: 'invalid-email',
        password: '123'
      });
      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    test('GET /api/auth/me возвращает профиль при валидном токене', async () => {
      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${customerToken}`);
      expect(res.status).toBe(200);
      expect(res.body.user.email).toBe('chernov@bsuir.by');
    });

    test('GET /api/auth/me отклоняет истёкший JWT-токен (401)', async () => {
      const expiredToken = jwt.sign({ sub: '507f1f77bcf86cd799439011', role: 'customer' }, JWT_SECRET, {
        expiresIn: '-10s'
      });
      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${expiredToken}`);
      expect(res.status).toBe(401);
      expect(res.body.error).toMatch(/истёк/i);
    });

    test('PATCH /api/auth/profile обновляет город и телефон пользователя', async () => {
      const res = await request(app)
        .patch('/api/auth/profile')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({ city: 'Брест', phone: '+375 33 555-44-33' });
      expect(res.status).toBe(200);
      expect(res.body.user.city).toBe('Брест');
    });

    test('POST /api/auth/login блокирует учётную запись после 5 неудачных попыток (429)', async () => {
      const email = 'lockout-test@bsuir.by';
      await request(app).post('/api/auth/register').send({
        fullName: 'Тест Блокировки',
        email,
        password: 'ValidPassword123!'
      });

      for (let i = 0; i < 4; i += 1) {
        const failRes = await request(app)
          .post('/api/auth/login')
          .send({ email, password: 'WrongPassword!' });
        expect(failRes.status).toBe(401);
      }

      const lockRes = await request(app)
        .post('/api/auth/login')
        .send({ email, password: 'WrongPassword!' });
      expect(lockRes.status).toBe(429);
      expect(lockRes.body.error).toMatch(/попыток|заблокирован/i);
    });

    test('GET /api/admin/users и PATCH /api/admin/users/:id/role работают только для администратора', async () => {
      const forbidden = await request(app)
        .get('/api/admin/users')
        .set('Authorization', `Bearer ${customerToken}`);
      expect(forbidden.status).toBe(403);

      const allowed = await request(app)
        .get('/api/admin/users')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(allowed.status).toBe(200);
      expect(allowed.body.data.length).toBeGreaterThanOrEqual(2);

      const targetUser = allowed.body.data.find((u) => u.email === 'newbuyer@bsuir.by');
      const roleRes = await request(app)
        .patch(`/api/admin/users/${targetUser._id}/role`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ role: 'admin' });
      expect(roleRes.status).toBe(200);
      expect(roleRes.body.data.role).toBe('admin');
    });
  });

  describe('3. CRUD-модуль 1: Каталог товаров, фильтрация и отзывы', () => {
    let createdProductId;

    test('GET /api/products поддерживает фильтрацию по категории, цене, ОЗУ и поиск', async () => {
      const res = await request(app).get('/api/products?category=Ноутбуки&minRam=16&maxPrice=3000&sort=price_asc');
      expect(res.status).toBe(200);
      expect(res.body.data.length).toBeGreaterThanOrEqual(2);
      for (const p of res.body.data) {
        expect(p.category).toBe('Ноутбуки');
        expect(p.specs.ramGb).toBeGreaterThanOrEqual(16);
        expect(p.price).toBeLessThanOrEqual(3000);
      }
    });

    test('GET /api/products/meta возвращает списки категорий, брендов и диапазон цен', async () => {
      const res = await request(app).get('/api/products/meta');
      expect(res.status).toBe(200);
      expect(res.body.data.categories).toContain('Смартфоны');
      expect(res.body.data.brands).toContain('Apple');
      expect(res.body.data.priceRange.max).toBeGreaterThan(res.body.data.priceRange.min);
    });

    test('POST /api/products запрещён обычному покупателю (403)', async () => {
      const res = await request(app)
        .post('/api/products')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({ name: 'Тест', brand: 'Sony', category: 'Аудио', price: 100 });
      expect(res.status).toBe(403);
    });

    test('Администратор выполняет полный цикл CRUD для товара (POST -> GET -> PUT -> DELETE)', async () => {
      const createRes = await request(app)
        .post('/api/products')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          sku: 'EM-TEST-999',
          name: 'Смартфон Pixel 9 Pro',
          brand: 'Google',
          category: 'Смартфоны',
          price: 3199,
          description: 'Флагманский смартфон с чипом Tensor G4',
          specs: { processor: 'Tensor G4', ramGb: 16, storageGb: 256, displayInch: 6.3, batteryMah: 4700 },
          initialStock: 7
        });
      expect(createRes.status).toBe(201);
      createdProductId = createRes.body.data._id;

      const getRes = await request(app).get(`/api/products/${createdProductId}`);
      expect(getRes.status).toBe(200);
      expect(getRes.body.data.name).toBe('Смартфон Pixel 9 Pro');

      const updateRes = await request(app)
        .put(`/api/products/${createdProductId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ price: 2999, oldPrice: 3199 });
      expect(updateRes.status).toBe(200);
      expect(updateRes.body.data.price).toBe(2999);

      const deleteRes = await request(app)
        .delete(`/api/products/${createdProductId}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(deleteRes.status).toBe(200);
      expect(deleteRes.body.success).toBe(true);
    });

    test('POST /api/products/:id/reviews добавляет отзыв, PATCH голосует ($inc), DELETE удаляет ($pull)', async () => {
      const targetId = sampleProducts[0]._id;
      const res = await request(app)
        .post(`/api/products/${targetId}/reviews`)
        .set('Authorization', `Bearer ${customerToken}`)
        .send({ rating: 5, comment: 'Проверил в магазине, экран и быстродействие отличные!' });
      expect(res.status).toBe(201);
      expect(res.body.data.reviews.length).toBeGreaterThanOrEqual(2);
      expect(res.body.data.averageRating).toBeGreaterThan(0);

      const addedReview = res.body.data.reviews[0];
      const voteRes = await request(app)
        .patch(`/api/products/${targetId}/reviews/${addedReview._id}`)
        .set('Authorization', `Bearer ${customerToken}`)
        .send({ incrementHelpful: 1 });
      expect(voteRes.status).toBe(200);
      const voted = voteRes.body.data.reviews.find((r) => r._id === addedReview._id);
      expect(voted.helpfulVotes).toBeGreaterThanOrEqual(1);

      const delRes = await request(app)
        .delete(`/api/products/${targetId}/reviews/${addedReview._id}`)
        .set('Authorization', `Bearer ${customerToken}`);
      expect(delRes.status).toBe(200);
      expect(delRes.body.data.reviews.some((r) => r._id === addedReview._id)).toBe(false);
    });

    test('GET /api/products/stats/categories возвращает агрегацию по категориям и популярным тегам', async () => {
      const res = await request(app).get('/api/products/stats/categories');
      expect(res.status).toBe(200);
      expect(res.body.data.byCategory.length).toBeGreaterThanOrEqual(4);
      expect(res.body.data.byCategory[0]).toHaveProperty('avgPrice');
      expect(res.body.data.popularTags.length).toBeGreaterThan(0);
    });

    test('GET /api/products/compare?ids=... возвращает выбранные модели для сравнения', async () => {
      const ids = sampleProducts.slice(0, 2).map((p) => p._id).join(',');
      const res = await request(app).get(`/api/products/compare?ids=${ids}`);
      expect(res.status).toBe(200);
      expect(res.body.count).toBe(2);
    });
  });

  describe('4. CRUD-модуль 2: Списки сравнения товаров', () => {
    let comparisonId;

    test('Полный цикл CRUD для списка сравнения (POST -> GET -> PUT -> DELETE)', async () => {
      const phoneIds = sampleProducts.filter((p) => p.category === 'Смартфоны').slice(0, 3).map((p) => p._id);

      const createRes = await request(app)
        .post('/api/comparisons')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          title: 'Сравнение смартфонов на подарок',
          notes: 'Важна ёмкость батареи и объём памяти',
          products: phoneIds,
          isPublic: true
        });
      expect(createRes.status).toBe(201);
      expect(createRes.body.data.products.length).toBe(phoneIds.length);
      expect(createRes.body.data.highlights.lowestPrice).toBeGreaterThan(0);
      comparisonId = createRes.body.data._id;

      const listRes = await request(app)
        .get('/api/comparisons')
        .set('Authorization', `Bearer ${customerToken}`);
      expect(listRes.status).toBe(200);
      expect(listRes.body.data.some((c) => c._id === comparisonId)).toBe(true);

      const updateRes = await request(app)
        .put(`/api/comparisons/${comparisonId}`)
        .set('Authorization', `Bearer ${customerToken}`)
        .send({ title: 'Обновлённое сравнение смартфонов', notes: 'Добавили критерий цены' });
      expect(updateRes.status).toBe(200);
      expect(updateRes.body.data.title).toBe('Обновлённое сравнение смартфонов');

      const delRes = await request(app)
        .delete(`/api/comparisons/${comparisonId}`)
        .set('Authorization', `Bearer ${customerToken}`);
      expect(delRes.status).toBe(200);
      expect(delRes.body.success).toBe(true);
    });

    test('POST /api/comparisons отклоняет список менее чем из 2 товаров (400)', async () => {
      const res = await request(app)
        .post('/api/comparisons')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({ title: 'Один товар', products: [sampleProducts[0]._id] });
      expect(res.status).toBe(400);
    });
  });

  describe('5. CRUD-модуль 3: Заказы и синхронизация остатков склада', () => {
    let orderId;

    test('Полный цикл CRUD для заказа с проверкой списания и возврата остатков', async () => {
      const targetProduct = sampleProducts[0];
      const beforeRes = await request(app).get(`/api/products/${targetProduct._id}`);
      const stockBefore = beforeRes.body.data.totalStock;

      const createRes = await request(app)
        .post('/api/orders')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          items: [{ productId: targetProduct._id, quantity: 2 }],
          deliveryCity: 'Минск',
          deliveryAddress: 'ул. Гикало, 9, общежитие БГУИР',
          paymentMethod: 'erip',
          comment: 'Доставка после 18:00'
        });
      expect(createRes.status).toBe(201);
      expect(createRes.body.data.totalAmount).toBeCloseTo(targetProduct.price * 2, 2);
      orderId = createRes.body.data._id;

      // Проверяем, что остаток на складе уменьшился на 2 шт.
      const afterOrderRes = await request(app).get(`/api/products/${targetProduct._id}`);
      expect(afterOrderRes.body.data.totalStock).toBe(stockBefore - 2);

      // Покупатель может обновить адрес и комментарий
      const customerEditRes = await request(app)
        .put(`/api/orders/${orderId}`)
        .set('Authorization', `Bearer ${customerToken}`)
        .send({ comment: 'Доставка после 19:00' });
      expect(customerEditRes.status).toBe(200);
      expect(customerEditRes.body.data.comment).toBe('Доставка после 19:00');

      // Покупатель НЕ может сам перевести заказ в статус delivered (403)
      const forbiddenStatusRes = await request(app)
        .put(`/api/orders/${orderId}`)
        .set('Authorization', `Bearer ${customerToken}`)
        .send({ status: 'delivered' });
      expect(forbiddenStatusRes.status).toBe(403);

      // Администратор подтверждает заказ
      const adminStatusRes = await request(app)
        .put(`/api/orders/${orderId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'confirmed' });
      expect(adminStatusRes.status).toBe(200);
      expect(adminStatusRes.body.data.status).toBe('confirmed');

      // Удаление заказа возвращает зарезервированные 2 шт. обратно на склад
      const delRes = await request(app)
        .delete(`/api/orders/${orderId}`)
        .set('Authorization', `Bearer ${customerToken}`);
      expect(delRes.status).toBe(200);

      const afterDeleteRes = await request(app).get(`/api/products/${targetProduct._id}`);
      expect(afterDeleteRes.body.data.totalStock).toBe(stockBefore);
    });
  });
});
