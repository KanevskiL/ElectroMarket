'use strict';
const mongoose = require('mongoose');

const productRefSchema = new mongoose.Schema(
  {
    productId: { type: String, default: '' },
    name: { type: String, default: '' },
    brand: { type: String, default: '' },
    price: { type: Number, default: 0 },
    currency: { type: String, default: 'BYN' },
    category: { type: String, default: '' },
    totalStock: { type: Number, default: 0 }
  },
  { _id: false }
);

// Схема сообщения онлайн-чата консультанта (модуль реального времени из ЛР №8)
const chatMessageSchema = new mongoose.Schema(
  {
    room: { type: String, required: true, trim: true, index: true },
    senderName: { type: String, required: true, trim: true },
    senderRole: { type: String, default: 'Покупатель', trim: true },
    senderSocketId: { type: String, default: '' },
    isPrivate: { type: Boolean, default: false, index: true },
    recipientName: { type: String, default: '' },
    recipientSocketId: { type: String, default: '' },
    text: { type: String, required: true, trim: true, maxlength: 1000 },
    productRef: { type: productRefSchema, default: null },
    deliveredAt: { type: Date, default: Date.now }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model('ChatMessage', chatMessageSchema);
