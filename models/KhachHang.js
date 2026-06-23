const mongoose = require('mongoose');

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const phonePattern = /^[0-9]{9,15}$/;

const khachHangSchema = new mongoose.Schema(
  {
    maKH: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },
    hoTen: {
      type: String,
      required: true,
      trim: true
    },
    email: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      match: emailPattern
    },
    soDienThoai: {
      type: String,
      required: true,
      trim: true,
      match: phonePattern
    },
    taiKhoan: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TaiKhoanNguoiDung',
      default: null
    },
    laThanhVien: {
      type: Boolean,
      default: false
    },
    diemThuong: {
      type: Number,
      required: true,
      min: 0,
      default: 0
    },
    hangThanhVien: {
      type: String,
      required: true,
      enum: ['thuong', 'bac', 'vang', 'kim_cuong'],
      default: 'thuong'
    }
  },
  {
    timestamps: true
  }
);

khachHangSchema.index({ taiKhoan: 1 }, { unique: true, sparse: true });

module.exports = mongoose.model('KhachHang', khachHangSchema);
