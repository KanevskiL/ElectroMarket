'use strict';
const Order = require('../models/Order');
const { isMongoReady } = require('../config/db');
const fallbackStore = require('../data/fallbackStore');
const { loadProductById, adjustProductStockInternal } = require('./productsController');
const { ALLOWED_ORDER_STATUSES, ALLOWED_PAYMENT_METHODS } = require('../middleware/validate');

function generateOrderNumber() {
  const year = new Date().getFullYear();
  const suffix = Math.floor(1000 + Math.random() * 9000);
  return `EM-${year}-${suffix}`;
}

// GET /api/orders — список заказов (покупатель видит свои, администратор — все заказы)
exports.getOrders = async (req, res, next) => {
  try {
    const filter = {};
    if (req.user.role !== 'admin') {
      filter.user = req.user._id;
    }
    if (req.query.status && ALLOWED_ORDER_STATUSES.includes(req.query.status)) {
      filter.status = req.query.status;
    }

    const orders = isMongoReady()
      ? (await Order.find(filter).sort({ createdAt: -1 })).map((o) => o.toJSON())
      : fallbackStore.getOrders(filter);

    return res.json({
      success: true,
      count: orders.length,
      data: orders
    });
  } catch (err) {
    return next(err);
  }
};

// GET /api/orders/:id — детализация заказа
exports.getOrderById = async (req, res, next) => {
  try {
    const order = isMongoReady()
      ? await Order.findById(req.params.id)
      : fallbackStore.findOrderById(req.params.id);

    if (!order) {
      return res.status(404).json({ success: false, error: 'Заказ не найден' });
    }
    if (String(order.user) !== String(req.user._id) && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, error: 'Нет доступа к чужому заказу' });
    }

    return res.json({ success: true, data: typeof order.toJSON === 'function' ? order.toJSON() : order });
  } catch (err) {
    return next(err);
  }
};

// POST /api/orders — оформление нового заказа с резервированием товаров на складе
exports.createOrder = async (req, res, next) => {
  try {
    const { items, deliveryCity, deliveryAddress, paymentMethod = 'card', comment = '' } = req.body;

    // 1. Валидация наличия всех позиций и расчёт итоговой стоимости по серверным ценам
    const resolvedItems = [];
    for (const rawItem of items) {
      const product = await loadProductById(rawItem.productId);
      if (!product) {
        return res.status(404).json({
          success: false,
          error: `Товар с идентификатором ${rawItem.productId} не найден`
        });
      }
      const qty = Number(rawItem.quantity);
      if (Number(product.totalStock || 0) < qty) {
        return res.status(409).json({
          success: false,
          error: `Недостаточно товара «${product.name}» на складе (доступно: ${product.totalStock} шт.)`
        });
      }

      resolvedItems.push({
        product: product._id,
        name: product.name,
        brand: product.brand,
        price: Number(product.price),
        quantity: qty,
        subtotal: Number((Number(product.price) * qty).toFixed(2))
      });
    }

    // 2. Списание остатков со склада и оповещение клиентов через Socket.IO
    const io = req.app.get('io');
    for (const item of resolvedItems) {
      const stockRes = await adjustProductStockInternal(item.product, deliveryCity, -item.quantity);
      if (io && stockRes) {
        io.emit('stock updated', {
          product: stockRes.product,
          city: stockRes.city,
          delta: -item.quantity,
          actor: req.user.fullName,
          timestamp: new Date().toISOString()
        });
      }
    }

    const totalAmount = Number(resolvedItems.reduce((sum, i) => sum + i.subtotal, 0).toFixed(2));
    const orderPayload = {
      orderNumber: generateOrderNumber(),
      user: req.user._id,
      customerName: req.user.fullName,
      customerEmail: req.user.email,
      items: resolvedItems,
      totalAmount,
      currency: 'BYN',
      status: 'new',
      deliveryCity: String(deliveryCity).trim(),
      deliveryAddress: String(deliveryAddress).trim(),
      paymentMethod,
      comment: String(comment || '').trim()
    };

    const created = isMongoReady()
      ? (await Order.create(orderPayload)).toJSON()
      : fallbackStore.createOrder(orderPayload);

    return res.status(201).json({ success: true, data: created });
  } catch (err) {
    return next(err);
  }
};

// PUT /api/orders/:id — обновление заказа (покупатель: адрес/комментарий, администратор: статус)
exports.updateOrder = async (req, res, next) => {
  try {
    const existing = isMongoReady()
      ? await Order.findById(req.params.id)
      : fallbackStore.findOrderById(req.params.id);

    if (!existing) {
      return res.status(404).json({ success: false, error: 'Заказ не найден' });
    }

    const isOwner = String(existing.user) === String(req.user._id);
    const isAdmin = req.user.role === 'admin';
    if (!isOwner && !isAdmin) {
      return res.status(403).json({ success: false, error: 'Нет прав для изменения данного заказа' });
    }

    const patch = {};
    if (req.body.deliveryCity !== undefined) {
      patch.deliveryCity = String(req.body.deliveryCity).trim();
    }
    if (req.body.deliveryAddress !== undefined) {
      const addr = String(req.body.deliveryAddress).trim();
      if (addr.length < 5) {
        return res.status(400).json({ success: false, error: 'Адрес доставки должен содержать не менее 5 символов' });
      }
      patch.deliveryAddress = addr;
    }
    if (req.body.paymentMethod !== undefined) {
      if (!ALLOWED_PAYMENT_METHODS.includes(req.body.paymentMethod)) {
        return res.status(400).json({ success: false, error: 'Недопустимый способ оплаты' });
      }
      patch.paymentMethod = req.body.paymentMethod;
    }
    if (req.body.comment !== undefined) {
      patch.comment = String(req.body.comment).trim().slice(0, 400);
    }

    if (req.body.status !== undefined) {
      if (!ALLOWED_ORDER_STATUSES.includes(req.body.status)) {
        return res.status(400).json({ success: false, error: 'Недопустимый статус заказа' });
      }
      if (!isAdmin && req.body.status !== 'cancelled') {
        return res.status(403).json({
          success: false,
          error: 'Изменять статус заказа на подтверждённый или доставленный может только администратор'
        });
      }
      patch.status = req.body.status;
    }

    let updated = null;
    if (isMongoReady()) {
      Object.assign(existing, patch);
      await existing.save();
      updated = existing.toJSON();
    } else {
      updated = fallbackStore.updateOrder(req.params.id, patch);
    }

    return res.json({ success: true, data: updated });
  } catch (err) {
    return next(err);
  }
};

// DELETE /api/orders/:id — удаление/отмена заказа с возвратом зарезервированных позиций на склад
exports.deleteOrder = async (req, res, next) => {
  try {
    const existing = isMongoReady()
      ? await Order.findById(req.params.id)
      : fallbackStore.findOrderById(req.params.id);

    if (!existing) {
      return res.status(404).json({ success: false, error: 'Заказ не найден' });
    }
    const isOwner = String(existing.user) === String(req.user._id);
    const isAdmin = req.user.role === 'admin';
    if (!isOwner && !isAdmin) {
      return res.status(403).json({ success: false, error: 'Нет прав для удаления данного заказа' });
    }
    if (!isAdmin && ['shipped', 'delivered'].includes(existing.status)) {
      return res.status(409).json({
        success: false,
        error: 'Нельзя удалить уже отправленный или доставленный заказ'
      });
    }

    // Возврат товаров на склад, если заказ ещё не был отменён
    if (existing.status !== 'cancelled') {
      const io = req.app.get('io');
      for (const item of existing.items || []) {
        try {
          const stockRes = await adjustProductStockInternal(item.product, existing.deliveryCity, item.quantity);
          if (io && stockRes) {
            io.emit('stock updated', {
              product: stockRes.product,
              city: stockRes.city,
              delta: item.quantity,
              actor: req.user.fullName,
              timestamp: new Date().toISOString()
            });
          }
        } catch {
          // Товар мог быть удалён из каталога ранее
        }
      }
    }

    if (isMongoReady()) {
      await Order.findByIdAndDelete(req.params.id);
    } else {
      fallbackStore.deleteOrder(req.params.id);
    }

    return res.json({
      success: true,
      message: `Заказ ${existing.orderNumber} удалён, остатки возвращены на склад`,
      data: { _id: String(existing._id) }
    });
  } catch (err) {
    return next(err);
  }
};
