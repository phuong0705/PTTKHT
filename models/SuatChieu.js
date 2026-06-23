const mongoose = require('mongoose');

const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;

const suatChieuSchema = new mongoose.Schema(
  {
    maSuatChieu: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },
    phim: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Phim',
      required: true
    },
    phongChieu: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PhongChieu',
      required: true
    },
    ngayChieu: {
      type: Date,
      required: true
    },
    gioBatDau: {
      type: String,
      required: true,
      match: timePattern
    },
    gioKetThuc: {
      type: String,
      required: true,
      match: timePattern
    },
    giaVe: {
      type: Number,
      required: true,
      min: 0
    },
    trangThai: {
      type: String,
      required: true,
      enum: ['sap_chieu', 'dang_chieu', 'da_chieu', 'da_huy'],
      default: 'sap_chieu'
    }
  },
  {
    timestamps: true
  }
);

suatChieuSchema.index({ phongChieu: 1, ngayChieu: 1, gioBatDau: 1 });

module.exports = mongoose.model('SuatChieu', suatChieuSchema);
