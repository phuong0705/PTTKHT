const mongoose = require('mongoose');

const phongChieuSchema = new mongoose.Schema(
  {
    maPhong: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },
    tenPhong: {
      type: String,
      required: true,
      trim: true
    },
    loaiPhong: {
      type: String,
      required: true,
      enum: ['2D', '3D', 'IMAX', 'VIP'],
      default: '2D'
    },
    soLuongGhe: {
      type: Number,
      required: true,
      min: 1
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model('PhongChieu', phongChieuSchema);
