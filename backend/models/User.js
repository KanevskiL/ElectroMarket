'use strict';
const mongoose = require('mongoose');

// Схема пользователя интернет-магазина (сквозной модуль аутентификации и RBAC)
const userSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: [true, 'Укажите имя и фамилию пользователя'],
      trim: true,
      minlength: [2, 'Имя должно содержать не менее 2 символов'],
      maxlength: [80, 'Имя не должно превышать 80 символов']
    },
    email: {
      type: String,
      required: [true, 'Укажите адрес электронной почты'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Некорректный формат электронной почты']
    },
    passwordHash: {
      type: String,
      required: true,
      select: false
    },
    role: {
      type: String,
      enum: ['customer', 'admin'],
      default: 'customer'
    },
    phone: {
      type: String,
      trim: true,
      default: ''
    },
    city: {
      type: String,
      trim: true,
      default: 'Минск'
    }
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.passwordHash;
        delete ret.__v;
        return ret;
      }
    }
  }
);

module.exports = mongoose.model('User', userSchema);
