const express = require('express');
const phimController = require('../controllers/phim.controller');

const router = express.Router();

const { requireLogin, requireRole } = require('../middlewares/auth.middleware');

router.get('/', phimController.index);
router.get('/:id', phimController.detail);
router.post('/:id/binh-luan', requireLogin, requireRole('KHACH_HANG'), phimController.submitReview);

module.exports = router;
