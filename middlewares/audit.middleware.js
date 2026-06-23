const AuditLog = require('../models/AuditLog');
const NhanVien = require('../models/NhanVien');

const auditLogMiddleware = async (req, res, next) => {
  // Only log mutating requests (POST, PUT, DELETE)
  if (req.method === 'GET') {
    return next();
  }

  try {
    let nhanVienId = null;
    
    // Attempt to find the employee corresponding to the current session account
    if (req.session && req.session.account && req.session.account.id) {
      const nhanVien = await NhanVien.findOne({ taiKhoan: req.session.account.id });
      if (nhanVien) {
        nhanVienId = nhanVien._id;
      }
    }

    // Capture the request details asynchronously so it doesn't block
    res.on('finish', () => {
      AuditLog.create({
        nhanVien: nhanVienId,
        hanhDong: `${req.method} ${req.originalUrl}`,
        duLieu: {
          body: req.body,
          query: req.query,
          params: req.params,
          statusCode: res.statusCode
        },
        diaChiIP: req.ip || req.connection.remoteAddress,
        phuongThuc: req.method,
        duongDan: req.originalUrl
      }).catch(err => console.error('Lỗi ghi AuditLog:', err));
    });

  } catch (error) {
    console.error('AuditLog middleware error:', error);
  }

  next();
};

module.exports = { auditLogMiddleware };
