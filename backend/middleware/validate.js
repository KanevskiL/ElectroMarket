'use strict';
const mongoose = require('mongoose');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ALLOWED_CATEGORIES = ['Смартфоны', 'Ноутбуки', 'Аудио', 'Планшеты', 'Мониторы', 'Аксессуары'];
const ALLOWED_PAYMENT_METHODS = ['card', 'erip', 'cash'];
const ALLOWED_ORDER_STATUSES = ['new', 'confirmed', 'shipped', 'delivered', 'cancelled'];

function createValidationError(message, details = []) {
  const err = new Error(message);
  err.statusCode = 400;
  err.details = details;
  return err;
}

function validateObjectIdParam(paramName = 'id') {
  return (req, _res, next) => {
    const value = req.params[paramName];
    if (!mongoose.Types.ObjectId.isValid(String(value))) {
      return next(createValidationError(`Некорректный идентификатор ресурса: "${value}"`));
    }
    return next();
  };
}

function validateRegisterPayload(req, _res, next) {
  const { fullName, email, password } = req.body || {};
  const errors = [];

  if (!fullName || String(fullName).trim().length < 2) {
    errors.push('Поле fullName должно содержать минимум 2 символа');
  } else if (String(fullName).trim().length > 80) {
    errors.push('Поле fullName не должно превышать 80 символов');
  }

  if (!email || !EMAIL_RE.test(String(email).trim())) {
    errors.push('Укажите корректный адрес электронной почты');
  }

  if (!password || String(password).length < 6) {
    errors.push('Пароль должен содержать не менее 6 символов');
  } else if (String(password).length > 100) {
    errors.push('Пароль не должен превышать 100 символов');
  }

  if (errors.length > 0) {
    return next(createValidationError(errors[0], errors));
  }
  return next();
}

function validateLoginPayload(req, _res, next) {
  const { email, password } = req.body || {};
  if (!email || !EMAIL_RE.test(String(email).trim()) || !password) {
    return next(createValidationError('Укажите корректный email и пароль'));
  }
  return next();
}

function validateProductPayload(req, _res, next) {
  const { name, brand, category, price } = req.body || {};
  const errors = [];

  if (!name || String(name).trim().length < 2) {
    errors.push('Наименование товара должно содержать минимум 2 символа');
  }
  if (!brand || String(brand).trim().length < 1) {
    errors.push('Укажите бренд товара');
  }
  if (!category || !ALLOWED_CATEGORIES.includes(category)) {
    errors.push(`Категория должна быть одной из: ${ALLOWED_CATEGORIES.join(', ')}`);
  }
  if (price === undefined || Number.isNaN(Number(price)) || Number(price) <= 0) {
    errors.push('Цена товара должна быть положительным числом');
  }

  if (errors.length > 0) {
    return next(createValidationError(errors[0], errors));
  }
  return next();
}

function validateComparisonPayload(req, _res, next) {
  const { title, products } = req.body || {};
  const errors = [];

  if (!title || String(title).trim().length < 2) {
    errors.push('Название списка сравнения должно содержать минимум 2 символа');
  }
  if (!Array.isArray(products) || products.length < 2 || products.length > 4) {
    errors.push('Список сравнения должен содержать от 2 до 4 товаров');
  } else if (products.some((id) => !mongoose.Types.ObjectId.isValid(String(id)))) {
    errors.push('Все идентификаторы товаров в списке сравнения должны быть корректными ObjectId');
  }

  if (errors.length > 0) {
    return next(createValidationError(errors[0], errors));
  }
  return next();
}

function validateOrderPayload(req, _res, next) {
  const { items, deliveryCity, deliveryAddress, paymentMethod } = req.body || {};
  const errors = [];

  if (!Array.isArray(items) || items.length === 0) {
    errors.push('Заказ должен содержать хотя бы один товар');
  } else {
    for (const item of items) {
      if (!item.productId || !mongoose.Types.ObjectId.isValid(String(item.productId))) {
        errors.push('Укажите корректный productId для каждой позиции заказа');
        break;
      }
      if (!Number.isInteger(Number(item.quantity)) || Number(item.quantity) < 1 || Number(item.quantity) > 20) {
        errors.push('Количество товара в позиции заказа должно быть целым числом от 1 до 20');
        break;
      }
    }
  }

  if (!deliveryCity || String(deliveryCity).trim().length < 2) {
    errors.push('Укажите город доставки');
  }
  if (!deliveryAddress || String(deliveryAddress).trim().length < 5) {
    errors.push('Адрес доставки должен содержать не менее 5 символов');
  }
  if (paymentMethod && !ALLOWED_PAYMENT_METHODS.includes(paymentMethod)) {
    errors.push(`Способ оплаты должен быть одним из: ${ALLOWED_PAYMENT_METHODS.join(', ')}`);
  }

  if (errors.length > 0) {
    return next(createValidationError(errors[0], errors));
  }
  return next();
}

module.exports = {
  ALLOWED_CATEGORIES,
  ALLOWED_PAYMENT_METHODS,
  ALLOWED_ORDER_STATUSES,
  validateObjectIdParam,
  validateRegisterPayload,
  validateLoginPayload,
  validateProductPayload,
  validateComparisonPayload,
  validateOrderPayload
};
