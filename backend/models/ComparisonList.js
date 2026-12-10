'use strict';
const mongoose = require('mongoose');

// Схема сохранённого списка сравнения товаров (CRUD-модуль 2)
const comparisonListSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    title: {
      type: String,
      required: [true, 'Укажите название списка сравнения'],
      trim: true,
      minlength: [2, 'Название должно содержать не менее 2 символов'],
      maxlength: [100, 'Название не должно превышать 100 символов']
    },
    category: {
      type: String,
      trim: true,
      default: 'Смешанная'
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 500,
      default: ''
    },
    products: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Product',
        required: true
      }
    ],
    isPublic: {
      type: Boolean,
      default: false
    }
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
  }
);

module.exports = mongoose.model('ComparisonList', comparisonListSchema);
