const mongoose = require('mongoose');

const comboSchema = new mongoose.Schema(
  {
    maCombo: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },
    tenCombo: {
      type: String,
      required: true,
      trim: true
    },
    moTa: {
      type: String,
      trim: true
    },
    hinhAnh: {
      type: String,
      trim: true,
      default: ''
    },
    giaBan: {
      type: Number,
      required: true,
      min: 0
    },
    soLuongConLai: {
      type: Number,
      required: true,
      min: 0,
      default: 0
    },
    trangThai: {
      type: String,
      required: true,
      enum: ['dang_ban', 'tam_ngung', 'het_hang'],
      default: 'dang_ban'
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model('Combo', comboSchema);
