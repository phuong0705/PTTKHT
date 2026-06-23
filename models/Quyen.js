const mongoose = require('mongoose');

const quyenSchema = new mongoose.Schema(
  {
    maQuyen: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },
    tenQuyen: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },
    moTa: {
      type: String,
      trim: true
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model('Quyen', quyenSchema);
