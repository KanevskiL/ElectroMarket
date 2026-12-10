'use strict';
const Product = require('../models/Product');
const { isMongoReady } = require('../config/db');
const fallbackStore = require('../data/fallbackStore');

async function loadAllProductsRaw() {
  if (isMongoReady()) {
    const docs = await Product.find();
    return docs.map((d) => d.toJSON());
  }
  return fallbackStore.getProducts();
}

async function loadProductById(id) {
  if (isMongoReady()) {
    const doc = await Product.findById(id);
    return doc ? doc.toJSON() : null;
  }
  return fallbackStore.findProductById(id);
}

// Универсальная корректировка остатка товара (для заказов, админ-панели и WebSocket)
async function adjustProductStockInternal(productId, city = 'Минск', delta = -1) {
  const numericDelta = Number(delta);
  if (Number.isNaN(numericDelta) || numericDelta === 0) {
    const err = new Error('Изменение остатка (delta) должно быть ненулевым числом');
    err.statusCode = 400;
    throw err;
  }

  if (isMongoReady()) {
    const product = await Product.findById(productId);
    if (!product) return null;
    if (!Array.isArray(product.warehouseStock) || product.warehouseStock.length === 0) {
      product.warehouseStock = [{ city, branchAddress: 'Центральный склад', quantity: 0 }];
    }

    let stockItem =
      numericDelta < 0
        ? product.warehouseStock.find((w) => w.city === city && w.quantity >= Math.abs(numericDelta)) ||
          product.warehouseStock.find((w) => w.quantity >= Math.abs(numericDelta))
        : product.warehouseStock.find((w) => w.city === city) || product.warehouseStock[0];

    if (!stockItem) {
      const err = new Error(`Недостаточно товара «${product.name}» на складе`);
      err.statusCode = 409;
      throw err;
    }

    stockItem.quantity = Math.max(0, stockItem.quantity + numericDelta);
    product.syncAvailability();
    await product.save();
    return { product: product.toJSON(), city: stockItem.city };
  }

  const existing = fallbackStore.findProductById(productId);
  if (!existing) return null;
  const warehouses = (existing.warehouseStock || []).map((w) => ({ ...w }));
  if (warehouses.length === 0) {
    warehouses.push({ city, branchAddress: 'Центральный склад', quantity: 0 });
  }

  let idx = -1;
  if (numericDelta < 0) {
    idx = warehouses.findIndex((w) => w.city === city && w.quantity >= Math.abs(numericDelta));
    if (idx === -1) idx = warehouses.findIndex((w) => w.quantity >= Math.abs(numericDelta));
  } else {
    idx = warehouses.findIndex((w) => w.city === city);
    if (idx === -1) idx = 0;
  }

  if (idx === -1) {
    const err = new Error(`Недостаточно товара «${existing.name}» на складе`);
    err.statusCode = 409;
    throw err;
  }

  const chosenCity = warehouses[idx].city;
  warehouses[idx].quantity = Math.max(0, Number(warehouses[idx].quantity) + numericDelta);
  const updated = fallbackStore.updateProduct(productId, { warehouseStock: warehouses });
  return { product: updated, city: chosenCity };
}

// Многокритериальная фильтрация, сортировка и пагинация каталога электроники
function applyFiltersAndSort(allProducts, query) {
  const {
    category,
    brand,
    tag,
    city,
    search,
    minPrice,
    maxPrice,
    minRam,
    minStorage,
    inStock,
    sort = 'price_asc',
    page = 1,
    limit = 12
  } = query;

  let filtered = [...allProducts];

  if (category && category !== 'all') {
    filtered = filtered.filter((p) => p.category === category);
  }
  if (brand && brand !== 'all') {
    const brands = String(brand)
      .split(',')
      .map((b) => b.trim().toLowerCase())
      .filter(Boolean);
    if (brands.length > 0) {
      filtered = filtered.filter((p) => brands.includes(String(p.brand).toLowerCase()));
    }
  }
  if (tag && String(tag).trim()) {
    const t = String(tag).trim().toLowerCase();
    filtered = filtered.filter((p) => (p.tags || []).some((item) => String(item).toLowerCase() === t));
  }
  if (city && city !== 'all') {
    filtered = filtered.filter((p) =>
      (p.warehouseStock || []).some((w) => w.city === city && Number(w.quantity) > 0)
    );
  }
  if (search && String(search).trim()) {
    const needle = String(search).trim().toLowerCase();
    filtered = filtered.filter((p) => {
      const haystack = [
        p.name,
        p.brand,
        p.category,
        p.sku,
        p.description,
        p.specs?.processor,
        ...(p.tags || [])
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(needle);
    });
  }
  if (minPrice !== undefined && minPrice !== '' && !Number.isNaN(Number(minPrice))) {
    filtered = filtered.filter((p) => Number(p.price) >= Number(minPrice));
  }
  if (maxPrice !== undefined && maxPrice !== '' && !Number.isNaN(Number(maxPrice))) {
    filtered = filtered.filter((p) => Number(p.price) <= Number(maxPrice));
  }
  if (minRam !== undefined && minRam !== '' && !Number.isNaN(Number(minRam))) {
    filtered = filtered.filter((p) => Number(p.specs?.ramGb || 0) >= Number(minRam));
  }
  if (minStorage !== undefined && minStorage !== '' && !Number.isNaN(Number(minStorage))) {
    filtered = filtered.filter((p) => Number(p.specs?.storageGb || 0) >= Number(minStorage));
  }
  if (inStock === 'true' || inStock === '1') {
    filtered = filtered.filter((p) => p.available && Number(p.totalStock || 0) > 0);
  }

  // Сортировка результатов
  switch (sort) {
    case 'price_desc':
      filtered.sort((a, b) => b.price - a.price);
      break;
    case 'rating_desc':
      filtered.sort((a, b) => (b.averageRating || 0) - (a.averageRating || 0));
      break;
    case 'newest':
      filtered.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      break;
    case 'name_asc':
      filtered.sort((a, b) => a.name.localeCompare(b.name, 'ru'));
      break;
    case 'price_asc':
    default:
      filtered.sort((a, b) => a.price - b.price);
      break;
  }

  const total = filtered.length;
  const pageSize = Math.min(Math.max(Number(limit) || 12, 1), 50);
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const currentPage = Math.min(Math.max(Number(page) || 1, 1), totalPages);
  const offset = (currentPage - 1) * pageSize;

  return {
    data: filtered.slice(offset, offset + pageSize),
    pagination: {
      total,
      page: currentPage,
      limit: pageSize,
      totalPages
    }
  };
}

// GET /api/products — список товаров с фильтрацией, поиском, сортировкой и пагинацией
exports.getAllProducts = async (req, res, next) => {
  try {
    const allProducts = await loadAllProductsRaw();
    const { data, pagination } = applyFiltersAndSort(allProducts, req.query || {});
    return res.json({
      success: true,
      count: data.length,
      total: pagination.total,
      pagination,
      data
    });
  } catch (err) {
    return next(err);
  }
};

// GET /api/products/meta — справочник доступных категорий, брендов и диапазона цен для фильтров
exports.getFilterMeta = async (_req, res, next) => {
  try {
    const allProducts = await loadAllProductsRaw();
    const categories = Array.from(new Set(allProducts.map((p) => p.category))).sort((a, b) =>
      a.localeCompare(b, 'ru')
    );
    const brands = Array.from(new Set(allProducts.map((p) => p.brand))).sort((a, b) =>
      a.localeCompare(b, 'en')
    );
    const prices = allProducts.map((p) => Number(p.price));
    const minPrice = prices.length ? Math.min(...prices) : 0;
    const maxPrice = prices.length ? Math.max(...prices) : 0;

    return res.json({
      success: true,
      data: {
        categories,
        brands,
        priceRange: { min: minPrice, max: maxPrice },
        totalProducts: allProducts.length
      }
    });
  } catch (err) {
    return next(err);
  }
};

// GET /api/products/:id — карточка одного товара
exports.getProductById = async (req, res, next) => {
  try {
    const product = await loadProductById(req.params.id);
    if (!product) {
      return res.status(404).json({ success: false, error: 'Товар не найден' });
    }
    return res.json({ success: true, data: product });
  } catch (err) {
    return next(err);
  }
};

// POST /api/products — создание нового товара (только администратор)
exports.createProduct = async (req, res, next) => {
  try {
    const body = req.body || {};
    const payload = {
      sku: body.sku || `EM-${Date.now().toString().slice(-5)}`,
      name: String(body.name).trim(),
      brand: String(body.brand).trim(),
      category: body.category,
      price: Number(body.price),
      oldPrice: body.oldPrice ? Number(body.oldPrice) : null,
      currency: body.currency || 'BYN',
      description: String(body.description || '').trim(),
      specs: {
        processor: String(body.specs?.processor || '').trim(),
        ramGb: Number(body.specs?.ramGb || 0),
        storageGb: Number(body.specs?.storageGb || 0),
        displayInch: Number(body.specs?.displayInch || 0),
        batteryMah: Number(body.specs?.batteryMah || 0),
        weightGrams: Number(body.specs?.weightGrams || 0),
        os: String(body.specs?.os || '').trim(),
        warrantyMonths: Number(body.specs?.warrantyMonths || 12)
      },
      tags: Array.isArray(body.tags) ? body.tags : [],
      warehouseStock:
        Array.isArray(body.warehouseStock) && body.warehouseStock.length > 0
          ? body.warehouseStock
          : [{ city: 'Минск', branchAddress: 'пр. Независимости, 58', quantity: Number(body.initialStock ?? 5) }]
    };

    const created = isMongoReady()
      ? (await Product.create(payload)).toJSON()
      : fallbackStore.createProduct(payload);

    return res.status(201).json({ success: true, data: created });
  } catch (err) {
    return next(err);
  }
};

// PUT /api/products/:id — обновление карточки товара (только администратор)
exports.updateProduct = async (req, res, next) => {
  try {
    const patch = { ...req.body };
    delete patch._id;

    let updated = null;
    if (isMongoReady()) {
      const existing = await Product.findById(req.params.id);
      if (!existing) {
        return res.status(404).json({ success: false, error: 'Товар не найден' });
      }
      Object.assign(existing, patch);
      if (patch.specs) {
        existing.specs = { ...existing.specs.toObject(), ...patch.specs };
      }
      await existing.save();
      updated = existing.toJSON();
    } else {
      updated = fallbackStore.updateProduct(req.params.id, patch);
    }

    if (!updated) {
      return res.status(404).json({ success: false, error: 'Товар не найден' });
    }
    return res.json({ success: true, data: updated });
  } catch (err) {
    return next(err);
  }
};

// DELETE /api/products/:id — удаление товара из каталога (только администратор)
exports.deleteProduct = async (req, res, next) => {
  try {
    const deleted = isMongoReady()
      ? await Product.findByIdAndDelete(req.params.id)
      : fallbackStore.deleteProduct(req.params.id);

    if (!deleted) {
      return res.status(404).json({ success: false, error: 'Товар не найден' });
    }
    return res.json({
      success: true,
      message: `Товар «${deleted.name}» удалён из каталога`,
      data: { _id: String(deleted._id) }
    });
  } catch (err) {
    return next(err);
  }
};

// PATCH /api/products/:id/stock — корректировка остатков на складе с уведомлением через Socket.IO
exports.adjustStock = async (req, res, next) => {
  try {
    const { city = 'Минск', delta = -1, actor } = req.body || {};
    const result = await adjustProductStockInternal(req.params.id, city, delta);
    if (!result) {
      return res.status(404).json({ success: false, error: 'Товар не найден' });
    }

    const io = req.app.get('io');
    if (io) {
      io.emit('stock updated', {
        product: result.product,
        city: result.city,
        delta: Number(delta),
        actor: actor || req.user?.fullName || 'Оператор склада',
        timestamp: new Date().toISOString()
      });
    }

    return res.json({ success: true, data: result.product });
  } catch (err) {
    return next(err);
  }
};

// POST /api/products/:id/reviews — добавление отзыва авторизованным пользователем
exports.addReview = async (req, res, next) => {
  try {
    const rating = Number(req.body?.rating);
    const comment = String(req.body?.comment || '').trim();
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return res.status(400).json({ success: false, error: 'Оценка должна быть целым числом от 1 до 5' });
    }
    if (comment.length < 3 || comment.length > 1000) {
      return res.status(400).json({ success: false, error: 'Отзыв должен содержать от 3 до 1000 символов' });
    }

    const newReview = {
      userId: req.user._id,
      authorName: req.user.fullName,
      rating,
      comment,
      verifiedPurchase: true,
      helpfulVotes: 0,
      createdAt: new Date()
    };

    if (isMongoReady()) {
      const product = await Product.findById(req.params.id);
      if (!product) {
        return res.status(404).json({ success: false, error: 'Товар не найден' });
      }
      product.reviews.unshift(newReview);
      await product.save();
      return res.status(201).json({ success: true, data: product.toJSON() });
    }

    const existing = fallbackStore.findProductById(req.params.id);
    if (!existing) {
      return res.status(404).json({ success: false, error: 'Товар не найден' });
    }
    const updated = fallbackStore.updateProduct(req.params.id, {
      reviews: [newReview, ...(existing.reviews || [])]
    });
    return res.status(201).json({ success: true, data: updated });
  } catch (err) {
    return next(err);
  }
};

// PATCH /api/products/:id/reviews/:reviewId — полезность отзыва ($inc) или редактирование (ЛР №6)
exports.updateReview = async (req, res, next) => {
  try {
    const { id, reviewId } = req.params;
    const { comment, rating, incrementHelpful } = req.body || {};

    if (isMongoReady()) {
      const updateOps = {};
      const setFields = {};
      if (comment !== undefined) setFields['reviews.$.comment'] = String(comment).trim();
      if (rating !== undefined) setFields['reviews.$.rating'] = Number(rating);
      if (Object.keys(setFields).length > 0) updateOps.$set = setFields;
      if (incrementHelpful) updateOps.$inc = { 'reviews.$.helpfulVotes': Number(incrementHelpful) };

      const updated = await Product.findOneAndUpdate(
        { _id: id, 'reviews._id': reviewId },
        updateOps,
        { new: true, runValidators: true }
      );
      if (!updated) return res.status(404).json({ success: false, error: 'Товар или отзыв не найден' });
      return res.json({ success: true, data: updated.toJSON() });
    }

    const existing = fallbackStore.findProductById(id);
    if (!existing) return res.status(404).json({ success: false, error: 'Товар не найден' });
    const idx = (existing.reviews || []).findIndex((r) => String(r._id) === String(reviewId));
    if (idx === -1) return res.status(404).json({ success: false, error: 'Отзыв не найден' });

    const nextReviews = [...existing.reviews];
    nextReviews[idx] = {
      ...nextReviews[idx],
      ...(comment !== undefined ? { comment: String(comment).trim() } : {}),
      ...(rating !== undefined ? { rating: Number(rating) } : {}),
      helpfulVotes: Number(nextReviews[idx].helpfulVotes || 0) + (incrementHelpful ? Number(incrementHelpful) : 0)
    };
    const updated = fallbackStore.updateProduct(id, { reviews: nextReviews });
    return res.json({ success: true, data: updated });
  } catch (err) {
    return next(err);
  }
};

// DELETE /api/products/:id/reviews/:reviewId — удаление отзыва через $pull (ЛР №6)
exports.deleteReview = async (req, res, next) => {
  try {
    const { id, reviewId } = req.params;
    if (isMongoReady()) {
      const product = await Product.findById(id);
      if (!product) return res.status(404).json({ success: false, error: 'Товар не найден' });
      const review = product.reviews.id(reviewId);
      if (!review) return res.status(404).json({ success: false, error: 'Отзыв не найден' });
      if (req.user.role !== 'admin' && String(review.userId) !== String(req.user._id)) {
        return res.status(403).json({ success: false, error: 'Удалять можно только собственный отзыв' });
      }
      const updated = await Product.findByIdAndUpdate(
        id,
        { $pull: { reviews: { _id: reviewId } } },
        { new: true }
      );
      return res.json({ success: true, data: updated.toJSON() });
    }

    const existing = fallbackStore.findProductById(id);
    if (!existing) return res.status(404).json({ success: false, error: 'Товар не найден' });
    const review = (existing.reviews || []).find((r) => String(r._id) === String(reviewId));
    if (!review) return res.status(404).json({ success: false, error: 'Отзыв не найден' });
    if (req.user.role !== 'admin' && String(review.userId) !== String(req.user._id)) {
      return res.status(403).json({ success: false, error: 'Удалять можно только собственный отзыв' });
    }
    const updated = fallbackStore.updateProduct(id, {
      reviews: existing.reviews.filter((r) => String(r._id) !== String(reviewId))
    });
    return res.json({ success: true, data: updated });
  } catch (err) {
    return next(err);
  }
};

// GET /api/products/compare?ids=id1,id2 — серверное сравнение моделей (ЛР №6)
exports.compareProductsByIds = async (req, res, next) => {
  try {
    const ids = String(req.query.ids || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (ids.length < 2 || ids.length > 4) {
      return res.status(400).json({
        success: false,
        error: 'Передайте от 2 до 4 идентификаторов в параметре ?ids=id1,id2'
      });
    }
    const items = isMongoReady()
      ? (await Product.compareByIds(ids)).map((d) => d.toJSON())
      : ids.map((id) => fallbackStore.findProductById(id)).filter(Boolean);
    return res.json({ success: true, count: items.length, data: items });
  } catch (err) {
    return next(err);
  }
};

// GET /api/products/stats/categories — агрегация MongoDB ($match, $group, $project, $unwind, ЛР №6)
exports.getCategoryStats = async (_req, res, next) => {
  try {
    if (isMongoReady()) {
      const byCategory = await Product.aggregate([
        { $match: { available: true } },
        {
          $group: {
            _id: '$category',
            productsCount: { $sum: 1 },
            avgPrice: { $avg: '$price' },
            minPrice: { $min: '$price' },
            maxPrice: { $max: '$price' }
          }
        },
        {
          $project: {
            category: '$_id',
            productsCount: 1,
            avgPrice: { $round: ['$avgPrice', 2] },
            minPrice: 1,
            maxPrice: 1,
            _id: 0
          }
        },
        { $sort: { productsCount: -1 } }
      ]);

      const popularTags = await Product.aggregate([
        { $unwind: '$tags' },
        { $group: { _id: '$tags', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 8 }
      ]);

      return res.json({ success: true, data: { byCategory, popularTags } });
    }

    const all = fallbackStore.getProducts().filter((p) => p.available);
    const groups = new Map();
    const tagMap = new Map();
    for (const p of all) {
      const g = groups.get(p.category) || { category: p.category, prices: [] };
      g.prices.push(Number(p.price));
      groups.set(p.category, g);
      for (const t of p.tags || []) {
        tagMap.set(t, (tagMap.get(t) || 0) + 1);
      }
    }
    const byCategory = Array.from(groups.values())
      .map((g) => ({
        category: g.category,
        productsCount: g.prices.length,
        avgPrice: Number((g.prices.reduce((a, b) => a + b, 0) / g.prices.length).toFixed(2)),
        minPrice: Math.min(...g.prices),
        maxPrice: Math.max(...g.prices)
      }))
      .sort((a, b) => b.productsCount - a.productsCount);

    const popularTags = Array.from(tagMap.entries())
      .map(([_id, count]) => ({ _id, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);

    return res.json({ success: true, data: { byCategory, popularTags } });
  } catch (err) {
    return next(err);
  }
};

exports.loadAllProductsRaw = loadAllProductsRaw;
exports.loadProductById = loadProductById;
exports.adjustProductStockInternal = adjustProductStockInternal;
exports.decrementProductStock = adjustProductStockInternal;
