const mongoose = require('mongoose');

const donDatVeSchema = new mongoose.Schema(
  {
    maDatVe: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },
    khachHang: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'KhachHang',
      required: true
    },
    thoiGianDat: {
      type: Date,
      default: Date.now
    },
    hinhThucDat: {
      type: String,
      required: true,
      enum: ['online', 'tai_quay'],
      default: 'online'
    },
    trangThai: {
      type: String,
      required: true,
      enum: ['dang_giu', 'cho_thanh_toan', 'da_thanh_toan', 'da_huy', 'hoan_tien'],
      default: 'dang_giu'
    },
    tongTien: {
      type: Number,
      required: true,
      min: 0,
      default: 0
    },
    voucher: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Voucher',
      default: null
    },
    nhanVienLap: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'NhanVien',
      default: null
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model('DonDatVe', donDatVeSchema);
