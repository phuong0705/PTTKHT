const bcrypt = require('bcryptjs');

const KhachHang = require('../models/KhachHang');
require('../models/Quyen');
const TaiKhoanNguoiDung = require('../models/TaiKhoanNguoiDung');
const VaiTro = require('../models/VaiTro');
const { getRedirectPathByRole } = require('../middlewares/auth.middleware');

const CUSTOMER_ROLE_CODE = 'KHACH_HANG';
const SALT_ROUNDS = 10;

const normalizeUsername = (value) => String(value || '').trim().toLowerCase();
const normalizeEmail = (value) => String(value || '').trim().toLowerCase();
const normalizePhone = (value) => String(value || '').trim();

const renderLogin = (res, options = {}) =>
  res.status(options.status || 200).render('pages/login', {
    title: 'Đăng nhập',
    error: options.error || null,
    values: options.values || {}
  });

const renderRegister = (res, options = {}) =>
  res.status(options.status || 200).render('pages/register', {
    title: 'Đăng ký',
    error: options.error || null,
    values: options.values || {}
  });

const createCustomerCode = () => {
  const suffix = Math.floor(Math.random() * 1000)
    .toString()
    .padStart(3, '0');
  return `KH${Date.now()}${suffix}`;
};

const getCustomerRole = async () =>
  VaiTro.findOneAndUpdate(
    { maVaiTro: CUSTOMER_ROLE_CODE },
    {
      $setOnInsert: {
        maVaiTro: CUSTOMER_ROLE_CODE,
        tenVaiTro: 'Khách hàng',
        moTa: 'Vai trò mặc định cho khách hàng đăng ký trên website.'
      }
    },
    {
      new: true,
      upsert: true,
      setDefaultsOnInsert: true
    }
  ).populate('quyen');

const toSessionPayload = (account) => {
  const role = account.vaiTro || null;
  const permissions = role?.quyen || [];

  return {
    account: {
      id: account._id.toString(),
      tenDangNhap: account.tenDangNhap,
      trangThai: account.trangThai
    },
    role: role
      ? {
          id: role._id.toString(),
          maVaiTro: role.maVaiTro,
          tenVaiTro: role.tenVaiTro
        }
      : null,
    permissions: permissions.map((permission) => ({
      id: permission._id.toString(),
      maQuyen: permission.maQuyen,
      tenQuyen: permission.tenQuyen
    }))
  };
};

const regenerateSession = (req) =>
  new Promise((resolve, reject) => {
    req.session.regenerate((error) => {
      if (error) {
        return reject(error);
      }

      return resolve();
    });
  });

const saveSession = (req) =>
  new Promise((resolve, reject) => {
    req.session.save((error) => {
      if (error) {
        return reject(error);
      }

      return resolve();
    });
  });

const startAuthenticatedSession = async (req, account) => {
  const sessionPayload = toSessionPayload(account);

  await regenerateSession(req);

  req.session.account = sessionPayload.account;
  req.session.role = sessionPayload.role;
  req.session.permissions = sessionPayload.permissions;

  await saveSession(req);

  return sessionPayload.role;
};

exports.showLogin = (req, res) => {
  if (req.session.account) {
    return res.redirect(getRedirectPathByRole(req.session.role));
  }

  return renderLogin(res);
};

exports.login = async (req, res, next) => {
  try {
    const tenDangNhap = normalizeUsername(req.body.tenDangNhap);
    const matKhau = String(req.body.matKhau || '');
    const values = { tenDangNhap };

    if (!tenDangNhap || !matKhau) {
      return renderLogin(res, {
        status: 400,
        error: 'Vui lòng nhập tên đăng nhập và mật khẩu.',
        values
      });
    }

    const account = await TaiKhoanNguoiDung.findOne({ tenDangNhap }).populate({
      path: 'vaiTro',
      populate: {
        path: 'quyen'
      }
    });

    if (!account) {
      return renderLogin(res, {
        status: 400,
        error: 'Thông tin đăng nhập không đúng.',
        values
      });
    }

    if (account.trangThai !== 'hoat_dong') {
      return renderLogin(res, {
        status: 403,
        error: 'Tài khoản hiện không được phép đăng nhập.',
        values
      });
    }

    const passwordMatches = await bcrypt.compare(matKhau, account.matKhauHash);

    if (!passwordMatches) {
      return renderLogin(res, {
        status: 400,
        error: 'Thông tin đăng nhập không đúng.',
        values
      });
    }

    const role = await startAuthenticatedSession(req, account);

    return res.redirect(getRedirectPathByRole(role));
  } catch (error) {
    return next(error);
  }
};

exports.showRegister = (req, res) => {
  if (req.session.account) {
    return res.redirect(getRedirectPathByRole(req.session.role));
  }

  return renderRegister(res);
};

exports.register = async (req, res, next) => {
  try {
    const values = {
      hoTen: String(req.body.hoTen || '').trim(),
      email: normalizeEmail(req.body.email),
      soDienThoai: normalizePhone(req.body.soDienThoai),
      tenDangNhap: normalizeUsername(req.body.tenDangNhap)
    };
    const matKhau = String(req.body.matKhau || '');
    const xacNhanMatKhau = String(req.body.xacNhanMatKhau || '');

    if (!values.hoTen || !values.email || !values.soDienThoai || !values.tenDangNhap || !matKhau) {
      return renderRegister(res, {
        status: 400,
        error: 'Vui lòng nhập đầy đủ thông tin đăng ký.',
        values
      });
    }

    if (values.tenDangNhap.length < 3) {
      return renderRegister(res, {
        status: 400,
        error: 'Tên đăng nhập phải có ít nhất 3 ký tự.',
        values
      });
    }

    if (matKhau.length < 6) {
      return renderRegister(res, {
        status: 400,
        error: 'Mật khẩu phải có ít nhất 6 ký tự.',
        values
      });
    }

    if (matKhau !== xacNhanMatKhau) {
      return renderRegister(res, {
        status: 400,
        error: 'Mật khẩu xác nhận không khớp.',
        values
      });
    }

    const existingAccount = await TaiKhoanNguoiDung.findOne({ tenDangNhap: values.tenDangNhap });

    if (existingAccount) {
      return renderRegister(res, {
        status: 409,
        error: 'Tên đăng nhập đã được sử dụng.',
        values
      });
    }

    const existingCustomer = await KhachHang.findOne({ email: values.email });

    if (existingCustomer) {
      return renderRegister(res, {
        status: 409,
        error: 'Email đã được sử dụng cho khách hàng khác.',
        values
      });
    }

    const role = await getCustomerRole();
    const matKhauHash = await bcrypt.hash(matKhau, SALT_ROUNDS);
    const account = await TaiKhoanNguoiDung.create({
      tenDangNhap: values.tenDangNhap,
      matKhauHash,
      vaiTro: role._id
    });

    await KhachHang.create({
      maKH: createCustomerCode(),
      hoTen: values.hoTen,
      email: values.email,
      soDienThoai: values.soDienThoai,
      taiKhoan: account._id,
      laThanhVien: true
    });

    const populatedAccount = await TaiKhoanNguoiDung.findById(account._id).populate({
      path: 'vaiTro',
      populate: {
        path: 'quyen'
      }
    });
    const sessionRole = await startAuthenticatedSession(req, populatedAccount);

    return res.redirect(getRedirectPathByRole(sessionRole));
  } catch (error) {
    if (error.code === 11000) {
      return renderRegister(res, {
        status: 409,
        error: 'Thông tin đăng ký đã tồn tại trong hệ thống.',
        values: {
          hoTen: req.body.hoTen,
          email: req.body.email,
          soDienThoai: req.body.soDienThoai,
          tenDangNhap: req.body.tenDangNhap
        }
      });
    }

    return next(error);
  }
};

exports.logout = (req, res, next) => {
  req.session.destroy((error) => {
    if (error) {
      return next(error);
    }

    res.clearCookie('connect.sid');
    return res.redirect('/login');
  });
};
