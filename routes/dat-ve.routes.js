const express = require('express');
const datVeController = require('../controllers/datVe.controller');
const { requireLogin, requireRole } = require('../middlewares/auth.middleware');

const router = express.Router();

router.get('/dat-ve/phim/:phimId', requireLogin, requireRole('KHACH_HANG'), datVeController.chooseShowtime);
router.get('/dat-ve/suat/:suatChieuId/ghe', requireLogin, requireRole('KHACH_HANG'), datVeController.chooseSeats);
router.post('/dat-ve/chon-ghe', requireLogin, requireRole('KHACH_HANG'), datVeController.submitSeats);
router.get('/dat-ve/:donDatVeId/combo', requireLogin, requireRole('KHACH_HANG'), datVeController.showCombo);
router.post('/dat-ve/:donDatVeId/combo', requireLogin, requireRole('KHACH_HANG'), datVeController.saveCombo);
router.get('/dat-ve/:donDatVeId/xac-nhan', requireLogin, requireRole('KHACH_HANG'), datVeController.showConfirmation);
router.post('/dat-ve/:donDatVeId/ap-dung-voucher', requireLogin, requireRole('KHACH_HANG'), datVeController.applyVoucher);

module.exports = router;
