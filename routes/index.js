const express = require('express');
const homeController = require('../controllers/home.controller');
const { getRedirectPathByRole, requireLogin, requireRole } = require('../middlewares/auth.middleware');

const router = express.Router();

router.get('/', homeController.index);

router.get(
  '/nhan-vien',
  requireLogin,
  requireRole('NHAN_VIEN', 'NHAN_VIEN_BAN_VE', 'NHAN_VIEN_SOAT_VE', 'NHAN_VIEN_DICH_VU', 'NHAN_VIEN_QUAN_LY'),
  (req, res) => {
    const staffRedirectPath = getRedirectPathByRole(req.session.role);

    if (staffRedirectPath !== '/nhan-vien') {
      return res.redirect(staffRedirectPath);
    }

    res.render('pages/protected', {
      title: 'Nhan vien',
      eyebrow: 'Nhan vien',
      heading: 'Khu vuc Nhan vien',
      message: 'Khu vuc nay danh cho tai khoan nhan vien. Hay chon nghiep vu phu hop tren thanh dieu huong.'
    });
  }
);

router.get('/ve-cua-toi', requireLogin, requireRole('KHACH_HANG'), (req, res) => {
  res.redirect('/ve');
});

module.exports = router;
