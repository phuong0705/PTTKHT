const mongoose = require('mongoose');

const datGheSchema = new mongoose.Schema(
  {
    maDatGhe: {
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
    suatChieu: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'SuatChieu',
      required: true
    },
    ghe: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Ghe',
      required: true
    },
    trangThaiGhe: {
      type: String,
      required: true,
      enum: ['dang_giu', 'da_dat', 'da_huy'],
      default: 'dang_giu'
    },
    thoiGianGiuDen: {
      type: Date
    }
  },
  {
    timestamps: true
  }
);

// Add a partial unique index to prevent the same seat in the same showtime from being booked or held by multiple users
datGheSchema.index(
  { suatChieu: 1, ghe: 1 },
  {
    unique: true,
    partialFilterExpression: {
      trangThaiGhe: { $in: ['dang_giu', 'da_dat'] }
    }
  }
);

module.exports = mongoose.model('DatGhe', datGheSchema);
