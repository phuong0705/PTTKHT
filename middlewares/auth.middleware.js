const normalizeKey = (value) =>
  String(value || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '_');

const getRoleKeys = (role = {}) => {
  const safeRole = role || {};
  const keys = [safeRole.maVaiTro, safeRole.tenVaiTro].map(normalizeKey).filter(Boolean);
  return [...new Set(keys)];
};

const getSessionRoleKeys = (req) => getRoleKeys(req.session.role);

const hasRole = (req, roles = []) => {
  const roleKeys = getSessionRoleKeys(req);
  const allowedRoles = roles.map(normalizeKey);

  return allowedRoles.some((role) => roleKeys.includes(role));
};

const isStaffRole = (role = {}) =>
  getRoleKeys(role).some((roleKey) => roleKey === 'NHAN_VIEN' || roleKey.startsWith('NHAN_VIEN_'));

const canAccessStaffFeature = (req, featureRole) =>
  hasRole(req, ['ADMIN', 'QUAN_LY_RAP', featureRole]);

const getRedirectPathByRole = (role = {}) => {
  const roleKeys = getRoleKeys(role);

  if (roleKeys.includes('ADMIN') || roleKeys.includes('QUAN_LY_RAP')) {
    return '/admin';
  }

  if (roleKeys.includes('NHAN_VIEN_BAN_VE')) {
    return '/nhan-vien/ban-ve';
  }

  if (roleKeys.includes('NHAN_VIEN_SOAT_VE')) {
    return '/nhan-vien/soat-ve';
  }

  if (roleKeys.includes('NHAN_VIEN_DICH_VU')) {
    return '/nhan-vien/giao-combo';
  }

  if (isStaffRole(role)) {
    return '/nhan-vien';
  }

  if (roleKeys.includes('KHACH_HANG')) {
    return '/ve';
  }

  return '/';
};

const attachAuthLocals = (req, res, next) => {
  const role = req.session.role || null;

  res.locals.currentAccount = req.session.account || null;
  res.locals.currentUser = req.session.account || null;
  res.locals.currentRole = role;
  res.locals.currentPermissions = req.session.permissions || [];
  res.locals.currentPath = req.path;
  res.locals.isLoggedIn = Boolean(req.session.account);
  res.locals.isAdminRole = hasRole(req, ['ADMIN', 'QUAN_LY_RAP']);
  res.locals.isStaffRole = isStaffRole(role);
  res.locals.isCustomerRole = hasRole(req, ['KHACH_HANG']);
  res.locals.canBanVe = canAccessStaffFeature(req, 'NHAN_VIEN_BAN_VE');
  res.locals.canSoatVe = canAccessStaffFeature(req, 'NHAN_VIEN_SOAT_VE');
  res.locals.canGiaoCombo = canAccessStaffFeature(req, 'NHAN_VIEN_DICH_VU');

  next();
};

const requireLogin = (req, res, next) => {
  if (!req.session.account) {
    return res.redirect('/login');
  }

  return next();
};

const requireRole = (...roles) => (req, res, next) => {
  if (!req.session.account) {
    return res.redirect('/login');
  }

  if (!hasRole(req, roles)) {
    return res.status(403).render('error', {
      title: 'Không có quyền',
      message: 'Bạn không có quyền truy cập trang này.'
    });
  }

  return next();
};

const requirePermission = (permissionName) => (req, res, next) => {
  if (!req.session.account) {
    return res.redirect('/login');
  }

  const permissionKey = normalizeKey(permissionName);
  const permissions = req.session.permissions || [];
  const allowed = permissions.some(
    (permission) =>
      normalizeKey(permission.maQuyen) === permissionKey || normalizeKey(permission.tenQuyen) === permissionKey
  );

  if (!allowed) {
    return res.status(403).render('error', {
      title: 'Không có quyền',
      message: 'Tài khoản của bạn chưa có quyền thực hiện thao tác này.'
    });
  }

  return next();
};

module.exports = {
  attachAuthLocals,
  getRedirectPathByRole,
  requireLogin,
  requirePermission,
  requireRole
};
