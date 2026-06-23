const mongoose = require('mongoose');

const binhLuanSchema = new mongoose.Schema({
  phim: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Phim',
    required: true
  },
  khachHang: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'KhachHang',
    required: true
  },
  soSao: {
    type: Number,
    required: true,
    min: 1,
    max: 5
  },
  noiDung: {
    type: String,
    required: true,
    trim: true,
    maxlength: 1000
  }
}, { timestamps: true });

module.exports = mongoose.model('BinhLuan', binhLuanSchema);
