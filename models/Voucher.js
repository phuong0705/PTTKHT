const mongoose = require('mongoose');

const voucherSchema = new mongoose.Schema(
  {
    maVoucher: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true
    },
    moTa: {
      type: String,
      trim: true
    },
    dieuKienApDung: {
      type: String,
      trim: true
    },
    giaTriGiam: {
      type: Number,
      required: true,
      min: 0
    },
    ngayHetHan: {
      type: Date,
      required: true
    },
    trangThai: {
      type: String,
      required: true,
      enum: ['hoat_dong', 'tam_ngung', 'het_han'],
      default: 'hoat_dong'
    },
    soLuotSuDung: {
      type: Number,
      required: true,
      min: 0,
      default: 0
    },
    soLuotDaDung: {
      type: Number,
      required: true,
      min: 0,
      default: 0
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model('Voucher', voucherSchema);
