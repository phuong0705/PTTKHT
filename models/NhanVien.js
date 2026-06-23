const mongoose = require('mongoose');

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const phonePattern = /^[0-9]{9,15}$/;

const nhanVienSchema = new mongoose.Schema(
  {
    maNV: {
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
    vaiTro: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'VaiTro',
      required: true
    },
    taiKhoan: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TaiKhoanNguoiDung',
      required: true,
      unique: true
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model('NhanVien', nhanVienSchema);
