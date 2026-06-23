const mongoose = require('mongoose');

const thanhToanSchema = new mongoose.Schema(
  {
    maGiaoDich: {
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
    phuongThuc: {
      type: String,
      required: true,
      trim: true
    },
    soTien: {
      type: Number,
      required: true,
      min: 0
    },
    thoiGian: {
      type: Date,
      default: Date.now
    },
    trangThai: {
      type: String,
      required: true,
      enum: ['that_bai', 'thanh_cong', 'hoan_tien']
    },
    ghiChu: {
      type: String,
      trim: true
    }
  },
  {
    timestamps: true
  }
);

thanhToanSchema.index({ donDatVe: 1, thoiGian: -1 });

module.exports = mongoose.model('ThanhToan', thanhToanSchema);
