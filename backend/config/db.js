'use strict';
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const User = require('../models/User');
const Product = require('../models/Product');
const ComparisonList = require('../models/ComparisonList');
const Order = require('../models/Order');
const ChatMessage = require('../models/ChatMessage');
const seedProducts = require('../data/seedProducts');
const { DEFAULT_ACCOUNTS } = require('../data/fallbackStore');
const logger = require('../utils/logger');

let activeMode = 'fallback';

const SEED_MESSAGES = [
  {
    room: 'general',
    senderName: 'Поддержка ElectroMarket',
    senderRole: 'Консультант',
    senderSocketId: 'system-seed',
    isPrivate: false,
    text: 'Добро пожаловать в ElectroMarket (Docker Compose + MongoDB 7)! Выберите комнату по категории техники или задайте вопрос консультанту.',
    createdAt: new Date(Date.now() - 1000 * 60 * 18)
  },
  {
    room: 'smartphones',
    senderName: 'Поддержка ElectroMarket',
    senderRole: 'Консультант',
    senderSocketId: 'system-seed',
    isPrivate: false,
    text: 'В этой комнате обсуждаем смартфоны Samsung, Xiaomi и Apple, сравниваем экраны AMOLED и автономность.',
    createdAt: new Date(Date.now() - 1000 * 60 * 12)
  },
  {
    room: 'laptops',
    senderName: 'Поддержка ElectroMarket',
    senderRole: 'Консультант',
    senderSocketId: 'system-seed',
    isPrivate: false,
    text: 'Помогаем подобрать ноутбук для разработки, учёбы и графики. Доступна бронь со склада в Минске и регионах.',
    createdAt: new Date(Date.now() - 1000 * 60 * 9)
  }
];

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function seedMongoIfEmpty() {
  const usersCount = await User.countDocuments();
  let studentUser = null;
  if (usersCount === 0) {
    const userDocs = await Promise.all(
      DEFAULT_ACCOUNTS.map(async (acc) => ({
        fullName: acc.fullName,
        email: acc.email,
        passwordHash: await bcrypt.hash(acc.passwordPlain, 10),
        role: acc.role,
        phone: acc.phone,
        city: acc.city
      }))
    );
    const insertedUsers = await User.insertMany(userDocs);
    studentUser = insertedUsers.find((u) => u.role === 'customer');
    logger.info('DB', `Коллекция users проинициализирована (${insertedUsers.length} учётных записей).`);
  } else {
    studentUser = await User.findOne({ role: 'customer' });
  }

  let insertedProducts = [];
  const productsCount = await Product.countDocuments();
  if (productsCount === 0) {
    insertedProducts = await Product.insertMany(seedProducts);
    logger.info('DB', `Коллекция products проинициализирована (${insertedProducts.length} товаров ElectroMarket).`);
  } else {
    insertedProducts = await Product.find();
  }

  const comparisonsCount = await ComparisonList.countDocuments();
  if (comparisonsCount === 0 && studentUser && insertedProducts.length >= 4) {
    const phones = insertedProducts.filter((p) => p.category === 'Смартфоны').slice(0, 3);
    const laptops = insertedProducts.filter((p) => p.category === 'Ноутбуки').slice(0, 3);
    await ComparisonList.insertMany([
      {
        user: studentUser._id,
        title: 'Выбор смартфона до 3000 BYN',
        category: 'Смартфоны',
        notes: 'Сравниваем экран 120 Гц, объём памяти и автономность для учёбы и фото.',
        products: phones.map((p) => p._id),
        isPublic: true
      },
      {
        user: studentUser._id,
        title: 'Ноутбуки для разработки и Docker',
        category: 'Ноутбуки',
        notes: 'Обязательно 16 ГБ ОЗУ, быстрый SSD и малый вес.',
        products: laptops.map((p) => p._id),
        isPublic: false
      }
    ]);
    logger.info('DB', 'Коллекция comparisonlists проинициализирована (2 списка сравнения).');
  }

  const ordersCount = await Order.countDocuments();
  if (ordersCount === 0 && studentUser && insertedProducts.length >= 2) {
    const p1 = insertedProducts[0];
    const p2 = insertedProducts.find((p) => p.sku === 'EM-AC-001') || insertedProducts[1];
    await Order.create({
      orderNumber: 'EM-2026-0001',
      user: studentUser._id,
      customerName: studentUser.fullName,
      customerEmail: studentUser.email,
      items: [
        { product: p1._id, name: p1.name, brand: p1.brand, price: p1.price, quantity: 1, subtotal: p1.price },
        { product: p2._id, name: p2.name, brand: p2.brand, price: p2.price, quantity: 1, subtotal: p2.price }
      ],
      totalAmount: Number((p1.price + p2.price).toFixed(2)),
      currency: 'BYN',
      status: 'confirmed',
      deliveryCity: 'Минск',
      deliveryAddress: 'ул. Петруся Бровки, 6, корп. 1',
      paymentMethod: 'erip',
      comment: 'Позвонить за 30 минут до доставки'
    });
    logger.info('DB', 'Коллекция orders проинициализирована (1 тестовый заказ).');
  }

  const messagesCount = await ChatMessage.countDocuments();
  if (messagesCount === 0) {
    await ChatMessage.insertMany(SEED_MESSAGES);
    logger.info('DB', `Коллекция chatmessages проинициализирована (${SEED_MESSAGES.length} сообщений).`);
  }
}

async function connectDatabase({ maxRetries = 8, retryDelayMs = 2000 } = {}) {
  const mongoUri = process.env.MONGO_URI;
  if (!mongoUri) {
    logger.warn('DB', 'Переменная MONGO_URI не задана. Активировано локальное хранилище (fallback).');
    activeMode = 'fallback';
    return { connected: false, mode: activeMode };
  }

  for (let attempt = 1; attempt <= maxRetries; attempt += 1) {
    try {
      const conn = await mongoose.connect(mongoUri, {
        serverSelectionTimeoutMS: 8000,
        autoIndex: true
      });
      activeMode = 'mongodb';
      logger.info('MongoDB', `Подключено успешно: ${conn.connection.host}:${conn.connection.port}/${conn.connection.name}`);
      await seedMongoIfEmpty();
      return { connected: true, mode: activeMode };
    } catch (err) {
      logger.warn('MongoDB', `Попытка подключения ${attempt}/${maxRetries} не удалась: ${err.message.split('.')[0]}`);
      if (attempt < maxRetries) {
        await sleep(retryDelayMs);
      }
    }
  }

  activeMode = 'fallback';
  logger.warn('MongoDB', 'Превышено число попыток подключения. Включён автономный режим.');
  return { connected: false, mode: activeMode };
}

function isMongoReady() {
  return mongoose.connection.readyState === 1;
}

function getDbMode() {
  return isMongoReady() ? 'mongodb' : activeMode;
}

async function getDbStats() {
  if (!isMongoReady()) {
    const fallbackStore = require('../data/fallbackStore');
    return {
      mode: activeMode,
      connected: false,
      host: 'in-memory',
      name: 'electromarket_fallback',
      usersCount: fallbackStore.getUsers().length,
      productsCount: fallbackStore.getProducts().length,
      ordersCount: fallbackStore.getOrders().length,
      messagesCount: 0
    };
  }

  const [usersCount, productsCount, comparisonsCount, ordersCount, messagesCount] = await Promise.all([
    User.countDocuments(),
    Product.countDocuments(),
    ComparisonList.countDocuments(),
    Order.countDocuments(),
    ChatMessage.countDocuments()
  ]);

  return {
    mode: 'mongodb',
    connected: true,
    host: mongoose.connection.host,
    name: mongoose.connection.name,
    usersCount,
    productsCount,
    comparisonsCount,
    ordersCount,
    messagesCount
  };
}

module.exports = {
  connectDatabase,
  isMongoReady,
  getDbMode,
  getDbStats
};
