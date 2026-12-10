'use strict';
const express = require('express');
const router = express.Router();
const productsController = require('../controllers/productsController');
const { authenticate, authorize } = require('../middleware/auth');
const { validateObjectIdParam, validateProductPayload } = require('../middleware/validate');

// Публичные маршруты чтения, фильтрации, сравнения и агрегации (ЛР №1, №6)
router.get('/', productsController.getAllProducts);
router.get('/meta', productsController.getFilterMeta);
router.get('/compare', productsController.compareProductsByIds);
router.get('/stats/categories', productsController.getCategoryStats);
router.get('/:id', validateObjectIdParam('id'), productsController.getProductById);

// Работа со вложенным массивом отзывов ($push, $inc / reviews.$, $pull из ЛР №6)
router.post('/:id/reviews', authenticate, validateObjectIdParam('id'), productsController.addReview);
router.patch('/:id/reviews/:reviewId', authenticate, validateObjectIdParam('id'), validateObjectIdParam('reviewId'), productsController.updateReview);
router.delete('/:id/reviews/:reviewId', authenticate, validateObjectIdParam('id'), validateObjectIdParam('reviewId'), productsController.deleteReview);

// Административные маршруты CRUD управления каталогом и остатками
router.post('/', authenticate, authorize('admin'), validateProductPayload, productsController.createProduct);
router.put('/:id', authenticate, authorize('admin'), validateObjectIdParam('id'), productsController.updateProduct);
router.delete('/:id', authenticate, authorize('admin'), validateObjectIdParam('id'), productsController.deleteProduct);
router.patch('/:id/stock', authenticate, authorize('admin'), validateObjectIdParam('id'), productsController.adjustStock);

module.exports = router;
