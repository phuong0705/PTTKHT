const mongoose = require('mongoose');

const veSchema = new mongoose.Schema(
  {
    maVe: {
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
    datGhe: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'DatGhe',
      required: true,
      unique: true
    },
    maQR: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },
    loaiVe: {
      type: String,
      required: true,
      enum: ['nguoi_lon', 'tre_em', 'hoc_sinh_sinh_vien', 'vip'],
      default: 'nguoi_lon'
    },
    trangThaiThanhToan: {
      type: String,
      required: true,
      enum: ['chua_thanh_toan', 'da_thanh_toan', 'hoan_tien'],
      default: 'chua_thanh_toan'
    },
    trangThaiSuDung: {
      type: String,
      required: true,
      enum: ['chua_su_dung', 'da_su_dung', 'da_huy'],
      default: 'chua_su_dung'
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model('Ve', veSchema);
