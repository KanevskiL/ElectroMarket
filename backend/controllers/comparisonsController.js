'use strict';
const ComparisonList = require('../models/ComparisonList');
const Product = require('../models/Product');
const { isMongoReady } = require('../config/db');
const fallbackStore = require('../data/fallbackStore');

// Построение сводки лучших показателей для матрицы сравнения товаров
function computeComparisonHighlights(products) {
  if (!Array.isArray(products) || products.length === 0) return {};
  const numericMin = (getter) => {
    const vals = products.map(getter).filter((v) => typeof v === 'number' && v > 0);
    return vals.length ? Math.min(...vals) : null;
  };
  const numericMax = (getter) => {
    const vals = products.map(getter).filter((v) => typeof v === 'number' && v > 0);
    return vals.length ? Math.max(...vals) : null;
  };

  return {
    lowestPrice: numericMin((p) => Number(p.price)),
    maxRamGb: numericMax((p) => Number(p.specs?.ramGb || 0)),
    maxStorageGb: numericMax((p) => Number(p.specs?.storageGb || 0)),
    maxBatteryMah: numericMax((p) => Number(p.specs?.batteryMah || 0)),
    maxRating: numericMax((p) => Number(p.averageRating || 0)),
    maxWarrantyMonths: numericMax((p) => Number(p.specs?.warrantyMonths || 0))
  };
}

function hydrateFallbackComparison(comp) {
  const populatedProducts = (comp.products || [])
    .map((pid) => {
      try {
        return fallbackStore.findProductById(pid);
      } catch {
        return null;
      }
    })
    .filter(Boolean);

  return {
    ...comp,
    products: populatedProducts,
    highlights: computeComparisonHighlights(populatedProducts)
  };
}

// GET /api/comparisons — получить все сохранённые списки сравнения текущего пользователя
exports.getComparisons = async (req, res, next) => {
  try {
    if (isMongoReady()) {
      const lists = await ComparisonList.find({ user: req.user._id })
        .populate('products')
        .sort({ updatedAt: -1 });
      const enriched = lists.map((item) => {
        const plain = item.toJSON();
        plain.highlights = computeComparisonHighlights(plain.products || []);
        return plain;
      });
      return res.json({ success: true, count: enriched.length, data: enriched });
    }

    const raw = fallbackStore.getComparisonsByUser(req.user._id);
    const enriched = raw.map(hydrateFallbackComparison);
    return res.json({ success: true, count: enriched.length, data: enriched });
  } catch (err) {
    return next(err);
  }
};

// GET /api/comparisons/:id — получить один список сравнения с подробной матрицей характеристик
exports.getComparisonById = async (req, res, next) => {
  try {
    if (isMongoReady()) {
      const item = await ComparisonList.findById(req.params.id).populate('products');
      if (!item) {
        return res.status(404).json({ success: false, error: 'Список сравнения не найден' });
      }
      if (String(item.user) !== String(req.user._id) && req.user.role !== 'admin' && !item.isPublic) {
        return res.status(403).json({ success: false, error: 'Нет доступа к чужому списку сравнения' });
      }
      const plain = item.toJSON();
      plain.highlights = computeComparisonHighlights(plain.products || []);
      return res.json({ success: true, data: plain });
    }

    const item = fallbackStore.findComparisonById(req.params.id);
    if (!item) {
      return res.status(404).json({ success: false, error: 'Список сравнения не найден' });
    }
    if (String(item.user) !== String(req.user._id) && req.user.role !== 'admin' && !item.isPublic) {
      return res.status(403).json({ success: false, error: 'Нет доступа к чужому списку сравнения' });
    }
    return res.json({ success: true, data: hydrateFallbackComparison(item) });
  } catch (err) {
    return next(err);
  }
};

// POST /api/comparisons — создать новый список сравнения (2–4 товара)
exports.createComparison = async (req, res, next) => {
  try {
    const uniqueIds = Array.from(new Set(req.body.products.map(String)));
    if (uniqueIds.length < 2 || uniqueIds.length > 4) {
      return res.status(400).json({
        success: false,
        error: 'Укажите от 2 до 4 уникальных товаров для сравнения'
      });
    }

    // Проверка существования всех указанных товаров
    const foundProducts = isMongoReady()
      ? await Product.find({ _id: { $in: uniqueIds } })
      : uniqueIds.map((id) => fallbackStore.findProductById(id)).filter(Boolean);

    if (foundProducts.length !== uniqueIds.length) {
      return res.status(404).json({
        success: false,
        error: 'Один или несколько выбранных товаров не найдены в каталоге'
      });
    }

    const categories = new Set(foundProducts.map((p) => p.category));
    const derivedCategory = req.body.category || (categories.size === 1 ? [...categories][0] : 'Смешанная');

    const payload = {
      user: req.user._id,
      title: String(req.body.title).trim(),
      category: derivedCategory,
      notes: String(req.body.notes || '').trim(),
      products: uniqueIds,
      isPublic: Boolean(req.body.isPublic)
    };

    if (isMongoReady()) {
      const created = await ComparisonList.create(payload);
      await created.populate('products');
      const plain = created.toJSON();
      plain.highlights = computeComparisonHighlights(plain.products || []);
      return res.status(201).json({ success: true, data: plain });
    }

    const created = fallbackStore.createComparison(payload);
    return res.status(201).json({ success: true, data: hydrateFallbackComparison(created) });
  } catch (err) {
    return next(err);
  }
};

// PUT /api/comparisons/:id — обновить название, заметки или состав товаров в списке сравнения
exports.updateComparison = async (req, res, next) => {
  try {
    const existing = isMongoReady()
      ? await ComparisonList.findById(req.params.id)
      : fallbackStore.findComparisonById(req.params.id);

    if (!existing) {
      return res.status(404).json({ success: false, error: 'Список сравнения не найден' });
    }
    if (String(existing.user) !== String(req.user._id) && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, error: 'Редактировать можно только собственные списки сравнения' });
    }

    const patch = {};
    if (req.body.title !== undefined) {
      const title = String(req.body.title).trim();
      if (title.length < 2) {
        return res.status(400).json({ success: false, error: 'Название списка должно содержать минимум 2 символа' });
      }
      patch.title = title;
    }
    if (req.body.notes !== undefined) patch.notes = String(req.body.notes).trim().slice(0, 500);
    if (req.body.isPublic !== undefined) patch.isPublic = Boolean(req.body.isPublic);
    if (Array.isArray(req.body.products)) {
      const uniqueIds = Array.from(new Set(req.body.products.map(String)));
      if (uniqueIds.length < 2 || uniqueIds.length > 4) {
        return res.status(400).json({ success: false, error: 'Список сравнения должен содержать от 2 до 4 уникальных товаров' });
      }
      patch.products = uniqueIds;
    }

    if (isMongoReady()) {
      Object.assign(existing, patch);
      await existing.save();
      await existing.populate('products');
      const plain = existing.toJSON();
      plain.highlights = computeComparisonHighlights(plain.products || []);
      return res.json({ success: true, data: plain });
    }

    const updated = fallbackStore.updateComparison(req.params.id, patch);
    return res.json({ success: true, data: hydrateFallbackComparison(updated) });
  } catch (err) {
    return next(err);
  }
};

// DELETE /api/comparisons/:id — удалить сохранённый список сравнения
exports.deleteComparison = async (req, res, next) => {
  try {
    const existing = isMongoReady()
      ? await ComparisonList.findById(req.params.id)
      : fallbackStore.findComparisonById(req.params.id);

    if (!existing) {
      return res.status(404).json({ success: false, error: 'Список сравнения не найден' });
    }
    if (String(existing.user) !== String(req.user._id) && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, error: 'Удалять можно только собственные списки сравнения' });
    }

    if (isMongoReady()) {
      await ComparisonList.findByIdAndDelete(req.params.id);
    } else {
      fallbackStore.deleteComparison(req.params.id);
    }

    return res.json({
      success: true,
      message: `Список сравнения «${existing.title}» удалён`,
      data: { _id: String(existing._id) }
    });
  } catch (err) {
    return next(err);
  }
};
