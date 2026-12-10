'use strict';
// Скрипт принудительного наполнения MongoDB стартовыми данными (из ЛР №6: npm run seed)
require('dotenv').config();
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const User = require('./models/User');
const Product = require('./models/Product');
const ComparisonList = require('./models/ComparisonList');
const Order = require('./models/Order');
const ChatMessage = require('./models/ChatMessage');
const seedProducts = require('./data/seedProducts');
const { DEFAULT_ACCOUNTS } = require('./data/fallbackStore');
const { SEED_MESSAGES } = require('./data/messageStore');

async function runSeed() {
  const mongoUri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/electromarket_kp';
  console.log('Подключение к MongoDB:', mongoUri.replace(/\/\/([^:]+):([^@]+)@/, '//$1:***@'));
  await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 5000 });

  await Promise.all([
    User.deleteMany({}),
    Product.deleteMany({}),
    ComparisonList.deleteMany({}),
    Order.deleteMany({}),
    ChatMessage.deleteMany({})
  ]);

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
  const student = insertedUsers.find((u) => u.role === 'customer');

  const insertedProducts = await Product.insertMany(seedProducts);
  const phones = insertedProducts.filter((p) => p.category === 'Смартфоны').slice(0, 3);
  const laptops = insertedProducts.filter((p) => p.category === 'Ноутбуки').slice(0, 3);

  await ComparisonList.insertMany([
    {
      user: student._id,
      title: 'Выбор смартфона до 3000 BYN',
      category: 'Смартфоны',
      notes: 'Сравниваем экран 120 Гц, объём памяти и автономность.',
      products: phones.map((p) => p._id),
      isPublic: true
    },
    {
      user: student._id,
      title: 'Ноутбуки для разработки и Docker',
      category: 'Ноутбуки',
      notes: 'Обязательно 16 ГБ ОЗУ, быстрый SSD и малый вес.',
      products: laptops.map((p) => p._id),
      isPublic: false
    }
  ]);

  const p1 = insertedProducts[0];
  const p2 = insertedProducts.find((p) => p.sku === 'EM-AC-001') || insertedProducts[1];
  await Order.create({
    orderNumber: 'EM-2026-0001',
    user: student._id,
    customerName: student.fullName,
    customerEmail: student.email,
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

  await ChatMessage.insertMany(SEED_MESSAGES);

  console.log(`Готово! Загружено: ${insertedUsers.length} пользователей, ${insertedProducts.length} товаров, 2 сравнения, 1 заказ, ${SEED_MESSAGES.length} сообщений.`);
  await mongoose.disconnect();
}

runSeed().catch((err) => {
  console.error('Ошибка наполнения MongoDB:', err.message);
  process.exit(1);
});
