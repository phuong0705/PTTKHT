const mongoose = require('mongoose');

const chiTietComboSchema = new mongoose.Schema(
  {
    maChiTietCombo: {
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
    combo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Combo',
      required: true
    },
    soLuong: {
      type: Number,
      required: true,
      min: 1
    },
    donGia: {
      type: Number,
      required: true,
      min: 0
    },
    thanhTien: {
      type: Number,
      required: true,
      min: 0
    },
    trangThaiGiao: {
      type: String,
      required: true,
      enum: ['cho_giao', 'da_giao'],
      default: 'cho_giao'
    }
  },
  {
    timestamps: true
  }
);

chiTietComboSchema.index({ donDatVe: 1, combo: 1 });

module.exports = mongoose.model('ChiTietCombo', chiTietComboSchema);
