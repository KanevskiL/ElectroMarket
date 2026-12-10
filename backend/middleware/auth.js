'use strict';
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { isMongoReady } = require('../config/db');
const fallbackStore = require('../data/fallbackStore');

const JWT_SECRET = process.env.JWT_SECRET || 'electromarket_course_project_jwt_secret_v73';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '24h';

// Генерация подписанного JWT-токена с полезной нагрузкой пользователя
function signAccessToken(user) {
  return jwt.sign(
    {
      sub: String(user._id),
      email: user.email,
      role: user.role,
      fullName: user.fullName
    },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN }
  );
}

// Извлечение пользователя из БД или fallback-хранилища по идентификатору из JWT
async function resolveUserFromToken(token) {
  const payload = jwt.verify(token, JWT_SECRET);
  const user = isMongoReady()
    ? await User.findById(payload.sub)
    : fallbackStore.findUserById(payload.sub);

  if (!user) {
    const err = new Error('Пользователь, связанный с токеном, не найден');
    err.statusCode = 401;
    throw err;
  }

  return typeof user.toJSON === 'function' ? user.toJSON() : {
    _id: user._id,
    fullName: user.fullName,
    email: user.email,
    role: user.role,
    phone: user.phone,
    city: user.city,
    createdAt: user.createdAt
  };
}

// Middleware обязательной проверки JWT в заголовке Authorization: Bearer <token>
async function authenticate(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    if (!header.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        error: 'Требуется авторизация: передайте заголовок Authorization: Bearer <token>'
      });
    }

    const token = header.slice(7).trim();
    if (!token) {
      return res.status(401).json({ success: false, error: 'Токен авторизации пуст' });
    }

    req.user = await resolveUserFromToken(token);
    return next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ success: false, error: 'Срок действия JWT-токена истёк' });
    }
    if (err.name === 'JsonWebTokenError') {
      return res.status(401).json({ success: false, error: 'Недействительный JWT-токен' });
    }
    return res.status(err.statusCode || 401).json({ success: false, error: err.message });
  }
}

// Middleware ролевой авторизации (RBAC): доступ только указанным ролям
function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, error: 'Пользователь не аутентифицирован' });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        error: `Недостаточно прав доступа. Требуется роль: ${allowedRoles.join(', ')}`
      });
    }
    return next();
  };
}

module.exports = {
  JWT_SECRET,
  JWT_EXPIRES_IN,
  signAccessToken,
  authenticate,
  authorize
};
