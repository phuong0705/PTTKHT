const mongoose = require('mongoose');

const taiKhoanNguoiDungSchema = new mongoose.Schema(
  {
    tenDangNhap: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      minlength: 3
    },
    matKhauHash: {
      type: String,
      required: true
    },
    trangThai: {
      type: String,
      required: true,
      enum: ['hoat_dong', 'tam_khoa', 'vo_hieu_hoa'],
      default: 'hoat_dong'
    },
    vaiTro: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'VaiTro',
      required: true
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model('TaiKhoanNguoiDung', taiKhoanNguoiDungSchema);
