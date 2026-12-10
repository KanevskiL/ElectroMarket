'use strict';
const express = require('express');
const router = express.Router();
const comparisonsController = require('../controllers/comparisonsController');
const { authenticate } = require('../middleware/auth');
const { validateObjectIdParam, validateComparisonPayload } = require('../middleware/validate');

// Полный цикл CRUD для персональных списков сравнения товаров
router.use(authenticate);

router.get('/', comparisonsController.getComparisons);
router.get('/:id', validateObjectIdParam('id'), comparisonsController.getComparisonById);
router.post('/', validateComparisonPayload, comparisonsController.createComparison);
router.put('/:id', validateObjectIdParam('id'), comparisonsController.updateComparison);
router.delete('/:id', validateObjectIdParam('id'), comparisonsController.deleteComparison);

module.exports = router;
