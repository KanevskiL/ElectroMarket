'use strict';
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const { isMongoReady } = require('../config/db');
const fallbackStore = require('../data/fallbackStore');
const { signAccessToken } = require('../middleware/auth');

// Защита от перебора паролей (перенесено из ЛР №3): блокировка после 5 неудачных попыток на 15 минут
const MAX_FAILED_ATTEMPTS = 5;
const LOCK_DURATION_MS = 15 * 60 * 1000;
const loginAttempts = new Map();

function sanitizeUser(user) {
  if (!user) return null;
  const plain = typeof user.toJSON === 'function' ? user.toJSON() : { ...user };
  delete plain.passwordHash;
  return plain;
}

function recordFailedAttempt(email) {
  const now = Date.now();
  const entry = loginAttempts.get(email) || { count: 0, lockedUntil: 0 };
  entry.count += 1;
  if (entry.count >= MAX_FAILED_ATTEMPTS) {
    entry.lockedUntil = now + LOCK_DURATION_MS;
  }
  loginAttempts.set(email, entry);
  return entry;
}

function resetLoginAttempts(email) {
  if (email) loginAttempts.delete(email);
  else loginAttempts.clear();
}

// POST /api/auth/register — регистрация нового покупателя с хэшированием пароля bcrypt
exports.register = async (req, res, next) => {
  try {
    const fullName = String(req.body.fullName).trim();
    const email = String(req.body.email).toLowerCase().trim();
    const password = String(req.body.password);
    const phone = String(req.body.phone || '').trim();
    const city = String(req.body.city || 'Минск').trim();

    const existing = isMongoReady()
      ? await User.findOne({ email })
      : fallbackStore.findUserByEmail(email);

    if (existing) {
      return res.status(409).json({
        success: false,
        error: 'Пользователь с таким адресом электронной почты уже зарегистрирован'
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const userPayload = { fullName, email, passwordHash, role: 'customer', phone, city };

    const created = isMongoReady()
      ? await User.create(userPayload)
      : fallbackStore.createUser(userPayload);

    const safeUser = sanitizeUser(created);
    const token = signAccessToken(safeUser);

    return res.status(201).json({ success: true, token, user: safeUser });
  } catch (err) {
    return next(err);
  }
};

// POST /api/auth/login — аутентификация с защитой от перебора паролей (5 попыток)
exports.login = async (req, res, next) => {
  try {
    const email = String(req.body.email).toLowerCase().trim();
    const password = String(req.body.password);

    const attempt = loginAttempts.get(email);
    if (attempt && attempt.lockedUntil > Date.now()) {
      const minutesLeft = Math.ceil((attempt.lockedUntil - Date.now()) / 60000);
      return res.status(429).json({
        success: false,
        error: `Учётная запись временно заблокирована после 5 неудачных попыток. Повторите через ${minutesLeft} мин.`
      });
    }

    const user = isMongoReady()
      ? await User.findOne({ email }).select('+passwordHash')
      : fallbackStore.findUserByEmail(email);

    if (!user) {
      recordFailedAttempt(email);
      return res.status(401).json({ success: false, error: 'Неверный адрес электронной почты или пароль' });
    }

    const isValid = await bcrypt.compare(password, user.passwordHash);
    if (!isValid) {
      const updatedAttempt = recordFailedAttempt(email);
      if (updatedAttempt.lockedUntil > Date.now()) {
        return res.status(429).json({
          success: false,
          error: 'Превышено число неудачных попыток входа (5). Повторите через 15 мин.'
        });
      }
      return res.status(401).json({ success: false, error: 'Неверный адрес электронной почты или пароль' });
    }

    resetLoginAttempts(email);
    const safeUser = sanitizeUser(user);
    const token = signAccessToken(safeUser);
    return res.json({ success: true, token, user: safeUser });
  } catch (err) {
    return next(err);
  }
};

// GET /api/auth/me — получение профиля текущего пользователя
exports.getMe = async (req, res) => {
  return res.json({ success: true, user: req.user });
};

// PATCH /api/auth/profile — обновление контактных данных текущего пользователя
exports.updateProfile = async (req, res, next) => {
  try {
    const allowedPatch = {};
    if (req.body.fullName !== undefined) {
      const trimmed = String(req.body.fullName).trim();
      if (trimmed.length < 2 || trimmed.length > 80) {
        return res.status(400).json({ success: false, error: 'Имя должно содержать от 2 до 80 символов' });
      }
      allowedPatch.fullName = trimmed;
    }
    if (req.body.phone !== undefined) allowedPatch.phone = String(req.body.phone).trim().slice(0, 30);
    if (req.body.city !== undefined) allowedPatch.city = String(req.body.city).trim().slice(0, 60);

    const updated = isMongoReady()
      ? await User.findByIdAndUpdate(req.user._id, allowedPatch, { new: true, runValidators: true })
      : fallbackStore.updateUser(req.user._id, allowedPatch);

    if (!updated) {
      return res.status(404).json({ success: false, error: 'Пользователь не найден' });
    }
    return res.json({ success: true, user: sanitizeUser(updated) });
  } catch (err) {
    return next(err);
  }
};

// GET /api/admin/users — список всех пользователей (перенесено из ЛР №3, только admin)
exports.getAllUsers = async (_req, res, next) => {
  try {
    const list = isMongoReady()
      ? (await User.find().sort({ createdAt: -1 })).map(sanitizeUser)
      : fallbackStore.getUsers().map(sanitizeUser);
    return res.json({ success: true, count: list.length, data: list });
  } catch (err) {
    return next(err);
  }
};

// PATCH /api/admin/users/:id/role — изменение роли пользователя администратором
exports.updateUserRole = async (req, res, next) => {
  try {
    const { role } = req.body || {};
    if (!['customer', 'admin'].includes(role)) {
      return res.status(400).json({ success: false, error: 'Допустимые роли: customer, admin' });
    }
    const updated = isMongoReady()
      ? await User.findByIdAndUpdate(req.params.id, { role }, { new: true })
      : fallbackStore.updateUser(req.params.id, { role });
    if (!updated) {
      return res.status(404).json({ success: false, error: 'Пользователь не найден' });
    }
    return res.json({ success: true, data: sanitizeUser(updated) });
  } catch (err) {
    return next(err);
  }
};

exports.resetLoginAttempts = resetLoginAttempts;
