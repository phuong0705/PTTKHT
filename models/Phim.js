const mongoose = require('mongoose');

const phimSchema = new mongoose.Schema(
  {
    maPhim: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },
    tenPhim: {
      type: String,
      required: true,
      trim: true
    },
    theLoai: {
      type: String,
      required: true,
      trim: true
    },
    thoiLuong: {
      type: Number,
      required: true,
      min: 1
    },
    gioiHanDoTuoi: {
      type: Number,
      required: true,
      min: 0
    },
    moTa: {
      type: String,
      trim: true
    },
    trangThaiCongChieu: {
      type: String,
      enum: ['sap_chieu', 'dang_chieu', 'ngung_chieu'],
      default: 'sap_chieu'
    },
    banner: {
      type: String,
      trim: true
    },
    poster: {
      type: String,
      trim: true
    },
    diemDanhGia: {
      type: Number,
      default: 0
    },
    soLuotDanhGia: {
      type: Number,
      default: 0
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model('Phim', phimSchema);
