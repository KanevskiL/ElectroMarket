'use strict';
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const User = require('../models/User');
const Product = require('../models/Product');
const ComparisonList = require('../models/ComparisonList');
const Order = require('../models/Order');
const seedProducts = require('./seedProducts');

// Детерминированные учётные записи для демонстрации и тестирования (Приложение Б)
const DEFAULT_ACCOUNTS = [
  {
    fullName: 'Администратор ElectroMarket',
    email: 'admin@electromarket.by',
    passwordPlain: 'Admin123!',
    role: 'admin',
    phone: '+375 29 100-00-01',
    city: 'Минск'
  },
  {
    fullName: 'Чернов Леонид Андреевич',
    email: 'chernov@bsuir.by',
    passwordPlain: 'Student123!',
    role: 'customer',
    phone: '+375 29 320-60-03',
    city: 'Минск'
  }
];

let users = [];
let products = [];
let comparisons = [];
let orders = [];
let initialized = false;

function ensureObjectId(id) {
  if (!mongoose.Types.ObjectId.isValid(String(id))) {
    const err = new Error(`Некорректный формат ObjectId: "${id}"`);
    err.name = 'CastError';
    err.statusCode = 400;
    throw err;
  }
  return String(id);
}

function hydrateProduct(plain) {
  const doc = new Product(plain);
  if (plain._id && mongoose.Types.ObjectId.isValid(String(plain._id))) {
    doc._id = new mongoose.Types.ObjectId(String(plain._id));
  }
  if (Array.isArray(doc.warehouseStock) && doc.warehouseStock.length > 0) {
    doc.syncAvailability();
  }
  const err = doc.validateSync();
  if (err) throw err;
  const obj = doc.toJSON();
  obj.createdAt = plain.createdAt || new Date().toISOString();
  obj.updatedAt = new Date().toISOString();
  return obj;
}

function hydrateUser(plain) {
  const doc = new User(plain);
  if (plain._id && mongoose.Types.ObjectId.isValid(String(plain._id))) {
    doc._id = new mongoose.Types.ObjectId(String(plain._id));
  }
  const err = doc.validateSync();
  if (err) throw err;
  const obj = doc.toObject();
  obj._id = String(obj._id);
  obj.createdAt = plain.createdAt || new Date().toISOString();
  obj.updatedAt = new Date().toISOString();
  return obj;
}

function hydrateComparison(plain) {
  const doc = new ComparisonList(plain);
  if (plain._id && mongoose.Types.ObjectId.isValid(String(plain._id))) {
    doc._id = new mongoose.Types.ObjectId(String(plain._id));
  }
  const err = doc.validateSync();
  if (err) throw err;
  const obj = doc.toJSON();
  obj._id = String(obj._id);
  obj.user = String(obj.user);
  obj.products = (obj.products || []).map((id) => String(id));
  obj.createdAt = plain.createdAt || new Date().toISOString();
  obj.updatedAt = new Date().toISOString();
  return obj;
}

function hydrateOrder(plain) {
  const doc = new Order(plain);
  if (plain._id && mongoose.Types.ObjectId.isValid(String(plain._id))) {
    doc._id = new mongoose.Types.ObjectId(String(plain._id));
  }
  const err = doc.validateSync();
  if (err) throw err;
  const obj = doc.toJSON();
  obj._id = String(obj._id);
  obj.user = String(obj.user);
  obj.items = (obj.items || []).map((it) => ({ ...it, product: String(it.product) }));
  obj.createdAt = plain.createdAt || new Date().toISOString();
  obj.updatedAt = new Date().toISOString();
  return obj;
}

function initFallbackStore(forceReset = false) {
  if (initialized && !forceReset) return;

  users = DEFAULT_ACCOUNTS.map((acc) =>
    hydrateUser({
      fullName: acc.fullName,
      email: acc.email,
      passwordHash: bcrypt.hashSync(acc.passwordPlain, 10),
      role: acc.role,
      phone: acc.phone,
      city: acc.city
    })
  );

  products = seedProducts.map((item) => hydrateProduct(item));

  const studentUser = users.find((u) => u.role === 'customer');
  const smartphones = products.filter((p) => p.category === 'Смартфоны').slice(0, 3);
  const laptops = products.filter((p) => p.category === 'Ноутбуки').slice(0, 3);

  comparisons = [
    hydrateComparison({
      user: studentUser._id,
      title: 'Выбор смартфона до 3000 BYN',
      category: 'Смартфоны',
      notes: 'Сравниваем экран 120 Гц, объём памяти и автономность для учёбы и фото.',
      products: smartphones.map((p) => p._id),
      isPublic: true
    }),
    hydrateComparison({
      user: studentUser._id,
      title: 'Ноутбуки для разработки и Docker',
      category: 'Ноутбуки',
      notes: 'Обязательно 16 ГБ ОЗУ, быстрый SSD и малый вес.',
      products: laptops.map((p) => p._id),
      isPublic: false
    })
  ];

  const firstProduct = products[0];
  const mouseProduct = products.find((p) => p.sku === 'EM-AC-001') || products[1];
  const sampleItems = [
    {
      product: firstProduct._id,
      name: firstProduct.name,
      brand: firstProduct.brand,
      price: firstProduct.price,
      quantity: 1,
      subtotal: Number(firstProduct.price.toFixed(2))
    },
    {
      product: mouseProduct._id,
      name: mouseProduct.name,
      brand: mouseProduct.brand,
      price: mouseProduct.price,
      quantity: 1,
      subtotal: Number(mouseProduct.price.toFixed(2))
    }
  ];

  orders = [
    hydrateOrder({
      orderNumber: 'EM-2026-0001',
      user: studentUser._id,
      customerName: studentUser.fullName,
      customerEmail: studentUser.email,
      items: sampleItems,
      totalAmount: Number(sampleItems.reduce((s, i) => s + i.subtotal, 0).toFixed(2)),
      currency: 'BYN',
      status: 'confirmed',
      deliveryCity: 'Минск',
      deliveryAddress: 'ул. Петруся Бровки, 6, корп. 1',
      paymentMethod: 'erip',
      comment: 'Позвонить за 30 минут до доставки'
    })
  ];

  initialized = true;
}

function ensureInit() {
  if (!initialized) initFallbackStore();
}

// --- Users ---
function getUsers() {
  ensureInit();
  return users;
}
function findUserByEmail(email) {
  ensureInit();
  return users.find((u) => u.email === String(email).toLowerCase().trim()) || null;
}
function findUserById(id) {
  ensureInit();
  const safeId = ensureObjectId(id);
  return users.find((u) => String(u._id) === safeId) || null;
}
function createUser(payload) {
  ensureInit();
  const created = hydrateUser(payload);
  users.push(created);
  return created;
}
function updateUser(id, patch) {
  ensureInit();
  const existing = findUserById(id);
  if (!existing) return null;
  const updated = hydrateUser({ ...existing, ...patch, _id: existing._id, createdAt: existing.createdAt });
  const idx = users.findIndex((u) => String(u._id) === String(existing._id));
  users[idx] = updated;
  return updated;
}

// --- Products ---
function getProducts() {
  ensureInit();
  return products;
}
function findProductById(id) {
  ensureInit();
  const safeId = ensureObjectId(id);
  return products.find((p) => String(p._id) === safeId) || null;
}
function createProduct(payload) {
  ensureInit();
  const created = hydrateProduct(payload);
  products.unshift(created);
  return created;
}
function updateProduct(id, patch) {
  ensureInit();
  const existing = findProductById(id);
  if (!existing) return null;
  const updated = hydrateProduct({
    ...existing,
    ...patch,
    specs: patch.specs ? { ...existing.specs, ...patch.specs } : existing.specs,
    _id: existing._id,
    createdAt: existing.createdAt
  });
  const idx = products.findIndex((p) => String(p._id) === String(existing._id));
  products[idx] = updated;
  return updated;
}
function deleteProduct(id) {
  ensureInit();
  const safeId = ensureObjectId(id);
  const idx = products.findIndex((p) => String(p._id) === safeId);
  if (idx === -1) return null;
  const [removed] = products.splice(idx, 1);
  return removed;
}

// --- Comparisons ---
function getComparisonsByUser(userId) {
  ensureInit();
  return comparisons
    .filter((c) => String(c.user) === String(userId))
    .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
}
function findComparisonById(id) {
  ensureInit();
  const safeId = ensureObjectId(id);
  return comparisons.find((c) => String(c._id) === safeId) || null;
}
function createComparison(payload) {
  ensureInit();
  const created = hydrateComparison(payload);
  comparisons.unshift(created);
  return created;
}
function updateComparison(id, patch) {
  ensureInit();
  const existing = findComparisonById(id);
  if (!existing) return null;
  const updated = hydrateComparison({ ...existing, ...patch, _id: existing._id, createdAt: existing.createdAt });
  const idx = comparisons.findIndex((c) => String(c._id) === String(existing._id));
  comparisons[idx] = updated;
  return updated;
}
function deleteComparison(id) {
  ensureInit();
  const safeId = ensureObjectId(id);
  const idx = comparisons.findIndex((c) => String(c._id) === safeId);
  if (idx === -1) return null;
  const [removed] = comparisons.splice(idx, 1);
  return removed;
}

// --- Orders ---
function getOrders(filter = {}) {
  ensureInit();
  return orders
    .filter((o) => {
      if (filter.user && String(o.user) !== String(filter.user)) return false;
      if (filter.status && o.status !== filter.status) return false;
      return true;
    })
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}
function findOrderById(id) {
  ensureInit();
  const safeId = ensureObjectId(id);
  return orders.find((o) => String(o._id) === safeId) || null;
}
function createOrder(payload) {
  ensureInit();
  const created = hydrateOrder(payload);
  orders.unshift(created);
  return created;
}
function updateOrder(id, patch) {
  ensureInit();
  const existing = findOrderById(id);
  if (!existing) return null;
  const updated = hydrateOrder({ ...existing, ...patch, _id: existing._id, createdAt: existing.createdAt });
  const idx = orders.findIndex((o) => String(o._id) === String(existing._id));
  orders[idx] = updated;
  return updated;
}
function deleteOrder(id) {
  ensureInit();
  const safeId = ensureObjectId(id);
  const idx = orders.findIndex((o) => String(o._id) === safeId);
  if (idx === -1) return null;
  const [removed] = orders.splice(idx, 1);
  return removed;
}

module.exports = {
  DEFAULT_ACCOUNTS,
  initFallbackStore,
  getUsers,
  findUserByEmail,
  findUserById,
  createUser,
  updateUser,
  getProducts,
  findProductById,
  createProduct,
  updateProduct,
  deleteProduct,
  getComparisonsByUser,
  findComparisonById,
  createComparison,
  updateComparison,
  deleteComparison,
  getOrders,
  findOrderById,
  createOrder,
  updateOrder,
  deleteOrder
};
