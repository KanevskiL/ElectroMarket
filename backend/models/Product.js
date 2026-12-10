'use strict';
const mongoose = require('mongoose');

// Вложенная схема технических характеристик товара для фильтрации и сравнения
const specificationSchema = new mongoose.Schema(
  {
    processor: { type: String, trim: true, default: '' },
    ramGb: { type: Number, min: 0, default: 0 },
    storageGb: { type: Number, min: 0, default: 0 },
    displayInch: { type: Number, min: 0, default: 0 },
    batteryMah: { type: Number, min: 0, default: 0 },
    weightGrams: { type: Number, min: 0, default: 0 },
    os: { type: String, trim: true, default: '' },
    warrantyMonths: { type: Number, min: 0, default: 12 }
  },
  { _id: false }
);

// Вложенная схема отзывов покупателей
const reviewSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    authorName: { type: String, required: true, trim: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, required: true, trim: true, maxlength: 1000 },
    verifiedPurchase: { type: Boolean, default: true },
    helpfulVotes: { type: Number, default: 0, min: 0 },
    createdAt: { type: Date, default: Date.now }
  },
  { _id: true }
);

// Вложенная схема остатков товара по складам городов Беларуси
const warehouseStockSchema = new mongoose.Schema(
  {
    city: { type: String, required: true, trim: true },
    branchAddress: { type: String, default: '' },
    quantity: { type: Number, required: true, min: 0, default: 0 }
  },
  { _id: true }
);

// Основная схема товара каталога электроники (CRUD-модуль 1)
const productSchema = new mongoose.Schema(
  {
    sku: { type: String, trim: true, uppercase: true, default: '' },
    name: {
      type: String,
      required: [true, 'Укажите наименование товара'],
      trim: true,
      minlength: [2, 'Наименование должно содержать не менее 2 символов'],
      maxlength: [140, 'Наименование не должно превышать 140 символов']
    },
    brand: { type: String, required: [true, 'Укажите бренд'], trim: true, index: true },
    category: {
      type: String,
      required: [true, 'Укажите категорию'],
      enum: ['Смартфоны', 'Ноутбуки', 'Аудио', 'Планшеты', 'Мониторы', 'Аксессуары'],
      index: true
    },
    price: { type: Number, required: [true, 'Укажите цену товара'], min: 0.01 },
    oldPrice: { type: Number, min: 0, default: null },
    currency: { type: String, default: 'BYN' },
    description: { type: String, default: '', maxlength: 2000 },
    available: { type: Boolean, default: true, index: true },
    specs: { type: specificationSchema, default: () => ({}) },
    tags: { type: [String], default: [] },
    reviews: { type: [reviewSchema], default: [] },
    warehouseStock: { type: [warehouseStockSchema], default: [] }
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
  }
);

productSchema.index({ name: 'text', brand: 'text', description: 'text', tags: 'text' });
productSchema.index({ category: 1, price: 1 });

// Виртуальное поле: средний рейтинг товара на основе отзывов
productSchema.virtual('averageRating').get(function () {
  if (!Array.isArray(this.reviews) || this.reviews.length === 0) return 0;
  const sum = this.reviews.reduce((acc, item) => acc + Number(item.rating || 0), 0);
  return Number((sum / this.reviews.length).toFixed(2));
});

// Виртуальное поле: суммарный остаток по всем складам
productSchema.virtual('totalStock').get(function () {
  if (!Array.isArray(this.warehouseStock) || this.warehouseStock.length === 0) return 0;
  return this.warehouseStock.reduce((acc, w) => acc + Number(w.quantity || 0), 0);
});

// Виртуальное поле: размер скидки в процентах
productSchema.virtual('discountPercent').get(function () {
  if (!this.oldPrice || this.oldPrice <= this.price) return 0;
  return Math.round(((this.oldPrice - this.price) / this.oldPrice) * 100);
});

productSchema.methods.syncAvailability = function () {
  this.available = this.totalStock > 0;
  return this.available;
};

productSchema.pre('save', function (next) {
  if (Array.isArray(this.warehouseStock) && this.warehouseStock.length > 0) {
    this.syncAvailability();
  }
  next();
});

// Статический метод сравнения товаров по списку идентификаторов (перенесено из ЛР №6)
productSchema.statics.compareByIds = function (ids) {
  return this.find({ _id: { $in: ids } });
};

module.exports = mongoose.model('Product', productSchema);
