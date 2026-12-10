'use strict';
const mongoose = require('mongoose');

// Вложенная схема товарной позиции заказа (снимок цены на момент оформления)
const orderItemSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true
    },
    name: { type: String, required: true, trim: true },
    brand: { type: String, default: '', trim: true },
    price: { type: Number, required: true, min: 0.01 },
    quantity: { type: Number, required: true, min: 1, max: 20 },
    subtotal: { type: Number, required: true, min: 0.01 }
  },
  { _id: false }
);

// Схема заказа покупателя (CRUD-модуль 3)
const orderSchema = new mongoose.Schema(
  {
    orderNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    customerName: { type: String, required: true, trim: true },
    customerEmail: { type: String, required: true, trim: true },
    items: {
      type: [orderItemSchema],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: 'Заказ должен содержать хотя бы одну товарную позицию'
      }
    },
    totalAmount: { type: Number, required: true, min: 0.01 },
    currency: { type: String, default: 'BYN' },
    status: {
      type: String,
      enum: ['new', 'confirmed', 'shipped', 'delivered', 'cancelled'],
      default: 'new',
      index: true
    },
    deliveryCity: {
      type: String,
      required: [true, 'Укажите город доставки'],
      trim: true,
      default: 'Минск'
    },
    deliveryAddress: {
      type: String,
      required: [true, 'Укажите адрес доставки'],
      trim: true,
      minlength: [5, 'Адрес доставки должен содержать не менее 5 символов'],
      maxlength: 250
    },
    paymentMethod: {
      type: String,
      enum: ['card', 'erip', 'cash'],
      default: 'card'
    },
    comment: {
      type: String,
      trim: true,
      maxlength: 400,
      default: ''
    }
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
  }
);

module.exports = mongoose.model('Order', orderSchema);
