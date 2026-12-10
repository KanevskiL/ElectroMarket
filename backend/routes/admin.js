'use strict';
const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { authenticate, authorize } = require('../middleware/auth');
const { validateObjectIdParam } = require('../middleware/validate');

// Административные маршруты управления пользователями (перенесено из ЛР №3)
router.use(authenticate, authorize('admin'));

router.get('/users', authController.getAllUsers);
router.patch('/users/:id/role', validateObjectIdParam('id'), authController.updateUserRole);

module.exports = router;
