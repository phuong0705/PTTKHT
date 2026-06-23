const mongoose = require('mongoose');

const auditLogSchema = new mongoose.Schema({
  nhanVien: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'NhanVien'
  },
  hanhDong: {
    type: String,
    required: true
  },
  duLieu: {
    type: mongoose.Schema.Types.Mixed
  },
  diaChiIP: {
    type: String
  },
  phuongThuc: {
    type: String
  },
  duongDan: {
    type: String
  }
}, { timestamps: true });

module.exports = mongoose.model('AuditLog', auditLogSchema);
