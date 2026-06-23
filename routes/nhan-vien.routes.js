const express = require('express');
const doiVeController = require('../controllers/doiVe.controller');
const nhanVienController = require('../controllers/nhanVien.controller');
const { requireLogin, requireRole } = require('../middlewares/auth.middleware');

const router = express.Router();

router.get(
  '/nhan-vien/ban-ve',
  requireLogin,
  requireRole('ADMIN', 'QUAN_LY_RAP', 'NHAN_VIEN_BAN_VE'),
  nhanVienController.showCounterSale
);

router.post(
  '/nhan-vien/ban-ve',
  requireLogin,
  requireRole('ADMIN', 'QUAN_LY_RAP', 'NHAN_VIEN_BAN_VE'),
  nhanVienController.processCounterSale
);

router.get(
  '/nhan-vien/doi-ve',
  requireLogin,
  requireRole('ADMIN', 'QUAN_LY_RAP', 'NHAN_VIEN_BAN_VE'),
  doiVeController.showStaffExchangeRequests
);

router.post(
  '/nhan-vien/doi-ve/:id/duyet',
  requireLogin,
  requireRole('ADMIN', 'QUAN_LY_RAP', 'NHAN_VIEN_BAN_VE'),
  doiVeController.approveExchangeRequest
);

router.post(
  '/nhan-vien/doi-ve/:id/tu-choi',
  requireLogin,
  requireRole('ADMIN', 'QUAN_LY_RAP', 'NHAN_VIEN_BAN_VE'),
  doiVeController.rejectExchangeRequest
);

router.get(
  '/nhan-vien/soat-ve',
  requireLogin,
  requireRole('ADMIN', 'QUAN_LY_RAP', 'NHAN_VIEN_SOAT_VE'),
  nhanVienController.showTicketCheck
);

router.post(
  '/nhan-vien/soat-ve',
  requireLogin,
  requireRole('ADMIN', 'QUAN_LY_RAP', 'NHAN_VIEN_SOAT_VE'),
  nhanVienController.processTicketCheck
);

router.get(
  '/nhan-vien/giao-combo',
  requireLogin,
  requireRole('ADMIN', 'QUAN_LY_RAP', 'NHAN_VIEN_DICH_VU'),
  nhanVienController.showComboDelivery
);

router.post(
  '/nhan-vien/giao-combo',
  requireLogin,
  requireRole('ADMIN', 'QUAN_LY_RAP', 'NHAN_VIEN_DICH_VU'),
  nhanVienController.processComboDelivery
);

module.exports = router;
