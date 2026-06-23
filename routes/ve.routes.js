const express = require('express');
const doiVeController = require('../controllers/doiVe.controller');
const veController = require('../controllers/ve.controller');
const { requireLogin, requireRole } = require('../middlewares/auth.middleware');

const router = express.Router();

router.get('/ve', requireLogin, requireRole('KHACH_HANG'), veController.listTickets);
router.get('/ve/:id', requireLogin, requireRole('KHACH_HANG'), veController.ticketDetail);
router.get(
  '/khach-hang/doi-ve',
  requireLogin,
  requireRole('KHACH_HANG'),
  doiVeController.showCustomerExchange
);
router.post(
  '/khach-hang/doi-ve',
  requireLogin,
  requireRole('KHACH_HANG'),
  doiVeController.createCustomerExchange
);
router.get(
  '/khach-hang/yeu-cau-huy-hoan',
  requireLogin,
  requireRole('KHACH_HANG'),
  veController.showCancelRefundRequest
);
router.post(
  '/khach-hang/yeu-cau-huy-hoan',
  requireLogin,
  requireRole('KHACH_HANG'),
  veController.createCancelRefundRequest
);

module.exports = router;
