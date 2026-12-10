'use strict';
const ChatMessage = require('../models/ChatMessage');
const { isMongoReady } = require('../config/db');

const SEED_MESSAGES = [
  {
    room: 'general',
    senderName: 'Поддержка ElectroMarket',
    senderRole: 'Консультант',
    senderSocketId: 'system-seed',
    isPrivate: false,
    text: 'Добро пожаловать в ElectroMarket! Выберите комнату по категории техники, прикрепите товар из каталога или задайте вопрос консультанту.',
    createdAt: new Date(Date.now() - 1000 * 60 * 18).toISOString()
  },
  {
    room: 'smartphones',
    senderName: 'Поддержка ElectroMarket',
    senderRole: 'Консультант',
    senderSocketId: 'system-seed',
    isPrivate: false,
    text: 'В этой комнате обсуждаем смартфоны Samsung, Xiaomi и Apple, сравниваем экраны AMOLED и автономность.',
    createdAt: new Date(Date.now() - 1000 * 60 * 12).toISOString()
  },
  {
    room: 'laptops',
    senderName: 'Поддержка ElectroMarket',
    senderRole: 'Консультант',
    senderSocketId: 'system-seed',
    isPrivate: false,
    text: 'Помогаем подобрать ноутбук для разработки, учёбы и графики. Доступна бронь со склада в Минске и регионах.',
    createdAt: new Date(Date.now() - 1000 * 60 * 9).toISOString()
  }
];

let fallbackMessages = [];

function hydrateMessage(payload) {
  const doc = new ChatMessage(payload);
  const err = doc.validateSync();
  if (err) throw err;
  const obj = doc.toJSON();
  obj.createdAt = payload.createdAt || new Date().toISOString();
  obj.deliveredAt = payload.deliveredAt || obj.createdAt;
  return obj;
}

function initFallbackMessages(forceReset = false) {
  if (!forceReset && fallbackMessages.length > 0) return fallbackMessages;
  fallbackMessages = SEED_MESSAGES.map((m) => hydrateMessage(m));
  return fallbackMessages;
}

async function saveMessage(payload) {
  if (isMongoReady()) {
    const doc = new ChatMessage(payload);
    await doc.save();
    return doc.toJSON();
  }
  if (fallbackMessages.length === 0) initFallbackMessages();
  const saved = hydrateMessage(payload);
  fallbackMessages.push(saved);
  if (fallbackMessages.length > 200) fallbackMessages = fallbackMessages.slice(-200);
  return saved;
}

async function getRoomHistory(room, limit = 50) {
  if (isMongoReady()) {
    const docs = await ChatMessage.find({ room, isPrivate: false })
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();
    return docs.reverse();
  }
  if (fallbackMessages.length === 0) initFallbackMessages();
  return fallbackMessages.filter((m) => m.room === room && !m.isPrivate).slice(-limit);
}

async function getAllRecentMessages(limit = 50) {
  if (isMongoReady()) {
    const docs = await ChatMessage.find({ isPrivate: false })
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();
    return docs.reverse();
  }
  if (fallbackMessages.length === 0) initFallbackMessages();
  return fallbackMessages.filter((m) => !m.isPrivate).slice(-limit);
}

module.exports = {
  SEED_MESSAGES,
  initFallbackMessages,
  saveMessage,
  getRoomHistory,
  getAllRecentMessages
};
