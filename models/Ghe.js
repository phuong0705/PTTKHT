const mongoose = require('mongoose');

const gheSchema = new mongoose.Schema(
  {
    maGhe: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },
    phongChieu: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PhongChieu',
      required: true
    },
    hangGhe: {
      type: String,
      required: true,
      trim: true,
      uppercase: true
    },
    soGhe: {
      type: Number,
      required: true,
      min: 1
    },
    loaiGhe: {
      type: String,
      required: true,
      enum: ['thuong', 'vip', 'doi'],
      default: 'thuong'
    },
    trangThai: {
      type: String,
      required: true,
      enum: ['hoat_dong', 'bao_tri', 'ngung_su_dung'],
      default: 'hoat_dong'
    }
  },
  {
    timestamps: true
  }
);

gheSchema.index({ phongChieu: 1, hangGhe: 1, soGhe: 1 }, { unique: true });

module.exports = mongoose.model('Ghe', gheSchema);
