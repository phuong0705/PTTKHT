const mongoose = require('mongoose');

const vaiTroSchema = new mongoose.Schema(
  {
    maVaiTro: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },
    tenVaiTro: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },
    moTa: {
      type: String,
      trim: true
    },
    quyen: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Quyen'
      }
    ]
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model('VaiTro', vaiTroSchema);
