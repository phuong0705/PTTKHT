const mongoose = require('mongoose');

const yeuCauDoiVeSchema = new mongoose.Schema(
  {
    maYeuCau: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },
    veCu: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Ve',
      required: true
    },
    donDatVeCu: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'DonDatVe',
      required: true
    },
    khachHang: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'KhachHang',
      required: true
    },
    suatChieuMoi: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'SuatChieu',
      required: true
    },
    gheMoi: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Ghe',
      required: true
    },
    datGheMoi: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'DatGhe',
      default: null
    },
    veMoi: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Ve',
      default: null
    },
    lyDo: {
      type: String,
      required: true,
      trim: true
    },
    thoiGianYeuCau: {
      type: Date,
      default: Date.now
    },
    trangThai: {
      type: String,
      required: true,
      enum: ['cho_duyet', 'da_duyet', 'tu_choi'],
      default: 'cho_duyet'
    },
    nhanVienXuLy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'NhanVien',
      default: null
    },
    thoiGianXuLy: {
      type: Date,
      default: null
    },
    phiChenhLech: {
      type: Number,
      min: 0,
      default: 0
    },
    ghiChuXuLy: {
      type: String,
      trim: true
    }
  },
  {
    timestamps: true
  }
);

yeuCauDoiVeSchema.index({ khachHang: 1, thoiGianYeuCau: -1 });
yeuCauDoiVeSchema.index({ veCu: 1, trangThai: 1 });

module.exports = mongoose.model('YeuCauDoiVe', yeuCauDoiVeSchema);
