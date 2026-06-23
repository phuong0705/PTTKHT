const mongoose = require('mongoose');

const yeuCauHuyHoanSchema = new mongoose.Schema(
  {
    maYeuCau: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },
    donDatVe: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'DonDatVe',
      required: true
    },
    khachHang: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'KhachHang',
      required: true
    },
    loaiYeuCau: {
      type: String,
      required: true,
      enum: ['huy_ve', 'hoan_tien']
    },
    lyDo: {
      type: String,
      required: true,
      trim: true
    },
    thoiGianYeuCau: {
      type: Date,
      default: Date.now
    },
    trangThai: {
      type: String,
      required: true,
      enum: ['cho_duyet', 'da_duyet', 'tu_choi'],
      default: 'cho_duyet'
    },
    nhanVienXuLy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'NhanVien',
      default: null
    },
    ghiChuXuLy: {
      type: String,
      trim: true
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model('YeuCauHuyHoan', yeuCauHuyHoanSchema);
