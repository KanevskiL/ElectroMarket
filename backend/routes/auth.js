'use strict';
const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { authenticate } = require('../middleware/auth');
const { validateRegisterPayload, validateLoginPayload } = require('../middleware/validate');

router.post('/register', validateRegisterPayload, authController.register);
router.post('/login', validateLoginPayload, authController.login);
router.get('/me', authenticate, authController.getMe);
router.patch('/profile', authenticate, authController.updateProfile);

module.exports = router;
