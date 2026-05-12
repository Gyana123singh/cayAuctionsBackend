const express = require('express');
const router = express.Router();
const authCtrl = require('../controllers/authController');
const { requireAuth } = require('../middleware/auth');

router.post('/register', authCtrl.register);
router.post('/login', authCtrl.login);
router.post('/logout', authCtrl.logout);
router.get('/user', requireAuth, authCtrl.getUser);
router.get('/check-auth', authCtrl.checkAuth);

module.exports = router;
