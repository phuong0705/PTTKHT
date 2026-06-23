const express = require('express');
const thanhToanController = require('../controllers/thanhToan.controller');
const { requireLogin, requireRole } = require('../middlewares/auth.middleware');

const router = express.Router();

router.post(
  '/thanh-toan/:donDatVeId/gia-lap',
  requireLogin,
  requireRole('KHACH_HANG'),
  thanhToanController.simulatePayment
);

module.exports = router;
