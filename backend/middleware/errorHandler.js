'use strict';
const logger = require('../utils/logger');

function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    error: `Маршрут ${req.method} ${req.originalUrl} не найден`
  });
}

function errorHandler(err, _req, res, _next) {
  logger.error('Express', err.message || 'Внутренняя ошибка сервера');

  if (err.name === 'ValidationError') {
    const details = Object.values(err.errors || {}).map((e) => e.message);
    return res.status(400).json({
      success: false,
      error: details[0] || 'Ошибка валидации входных данных',
      details
    });
  }

  if (err.name === 'CastError') {
    return res.status(400).json({
      success: false,
      error: 'Некорректный формат идентификатора ресурса'
    });
  }

  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0] || 'поле';
    return res.status(409).json({
      success: false,
      error: `Запись с таким значением поля "${field}" уже существует`
    });
  }

  return res.status(err.statusCode || 500).json({
    success: false,
    error: err.message || 'Внутренняя ошибка сервера',
    ...(err.details ? { details: err.details } : {})
  });
}

module.exports = {
  notFoundHandler,
  errorHandler
};
