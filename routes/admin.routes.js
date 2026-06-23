const express = require('express');
const adminController = require('../controllers/admin.controller');
const doiVeController = require('../controllers/doiVe.controller');
const { requireLogin, requireRole } = require('../middlewares/auth.middleware');
const { auditLogMiddleware } = require('../middlewares/audit.middleware');

const router = express.Router();

router.use('/admin', requireLogin, requireRole('ADMIN', 'QUAN_LY_RAP'), auditLogMiddleware);

router.get('/admin', adminController.dashboard);

const upload = require('../middlewares/upload.middleware');
const movieImageUpload = upload.fields([
  { name: 'bannerFile', maxCount: 1 },
  { name: 'posterFile', maxCount: 1 }
]);
const comboImageUpload = upload.fields([
  { name: 'hinhAnhFile', maxCount: 1 }
]);

router.get('/admin/phim', adminController.listMovies);
router.post('/admin/phim', movieImageUpload, adminController.createMovie);
router.put('/admin/phim/:id', movieImageUpload, adminController.updateMovie);
router.delete('/admin/phim/:id', adminController.deleteMovie);

router.get('/admin/phong-chieu', adminController.listRooms);
router.post('/admin/phong-chieu', adminController.createRoom);
router.put('/admin/phong-chieu/:id', adminController.updateRoom);
router.delete('/admin/phong-chieu/:id', adminController.deleteRoom);

router.get('/admin/ghe', adminController.listSeats);
router.post('/admin/ghe', adminController.createSeat);
router.post('/admin/ghe/tao-tu-dong', adminController.autoCreateSeats);
router.put('/admin/ghe/:id', adminController.updateSeat);
router.delete('/admin/ghe/:id', adminController.deleteSeat);

router.get('/admin/suat-chieu', adminController.listShowtimes);
router.post('/admin/suat-chieu', adminController.createShowtime);
router.put('/admin/suat-chieu/:id', adminController.updateShowtime);
router.delete('/admin/suat-chieu/:id', adminController.deleteShowtime);

router.get('/admin/combo', adminController.listCombos);
router.post('/admin/combo', comboImageUpload, adminController.createCombo);
router.put('/admin/combo/:id', comboImageUpload, adminController.updateCombo);
router.delete('/admin/combo/:id', adminController.deleteCombo);

router.get('/admin/voucher', adminController.listVouchers);
router.post('/admin/voucher', adminController.createVoucher);
router.put('/admin/voucher/:id', adminController.updateVoucher);
router.delete('/admin/voucher/:id', adminController.deleteVoucher);

router.get('/admin/duyet-hoan-tien', adminController.listRefundRequests);
router.post('/admin/duyet-hoan-tien/:id/duyet', adminController.approveRefundRequest);
router.post('/admin/duyet-hoan-tien/:id/tu-choi', adminController.rejectRefundRequest);

router.get('/admin/doi-ve', doiVeController.showStaffExchangeRequests);
router.post('/admin/doi-ve/:id/duyet', doiVeController.approveExchangeRequest);
router.post('/admin/doi-ve/:id/tu-choi', doiVeController.rejectExchangeRequest);

router.get('/admin/tai-khoan', adminController.listAccounts);
router.post('/admin/tai-khoan', adminController.createAccount);
router.put('/admin/tai-khoan/:id', adminController.updateAccount);
router.delete('/admin/tai-khoan/:id', adminController.deleteAccount);

router.get('/admin/nhan-vien', adminController.listEmployees);
router.post('/admin/nhan-vien', adminController.createEmployee);
router.put('/admin/nhan-vien/:id', adminController.updateEmployee);
router.delete('/admin/nhan-vien/:id', adminController.deleteEmployee);

router.get('/admin/khach-hang', adminController.listCustomers);
router.post('/admin/khach-hang', adminController.createCustomer);
router.put('/admin/khach-hang/:id', adminController.updateCustomer);
router.delete('/admin/khach-hang/:id', adminController.deleteCustomer);

router.get('/admin/vai-tro', adminController.listRoles);
router.post('/admin/vai-tro', adminController.createRole);
router.put('/admin/vai-tro/:id', adminController.updateRole);
router.delete('/admin/vai-tro/:id', adminController.deleteRole);

router.get('/admin/quyen', adminController.listPermissions);
router.post('/admin/quyen', adminController.createPermission);
router.put('/admin/quyen/:id', adminController.updatePermission);
router.delete('/admin/quyen/:id', adminController.deletePermission);

router.get('/admin/bao-cao', adminController.showReport);

module.exports = router;
