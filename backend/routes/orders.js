'use strict';
const express = require('express');
const router = express.Router();
const ordersController = require('../controllers/ordersController');
const { authenticate } = require('../middleware/auth');
const { validateObjectIdParam, validateOrderPayload } = require('../middleware/validate');

// Полный цикл CRUD для заказов интернет-магазина
router.use(authenticate);

router.get('/', ordersController.getOrders);
router.get('/:id', validateObjectIdParam('id'), ordersController.getOrderById);
router.post('/', validateOrderPayload, ordersController.createOrder);
router.put('/:id', validateObjectIdParam('id'), ordersController.updateOrder);
router.delete('/:id', validateObjectIdParam('id'), ordersController.deleteOrder);

module.exports = router;
