const DatGhe = require('../models/DatGhe');
const DonDatVe = require('../models/DonDatVe');

const cleanupExpiredSeats = async () => {
  try {
    const now = new Date();
    // 1. Tìm các ghế đã hết hạn giữ
    const expiredHolds = await DatGhe.find({
      trangThaiGhe: 'dang_giu',
      thoiGianGiuDen: { $lte: now }
    }).lean();

    if (!expiredHolds.length) {
      return;
    }

    const expiredSeatIds = expiredHolds.map(hold => hold._id);
    const orderIds = [...new Set(expiredHolds.map(hold => hold.donDatVe.toString()))];

    // 2. Cập nhật trạng thái ghế thành da_huy
    await DatGhe.updateMany(
      { _id: { $in: expiredSeatIds } },
      { trangThaiGhe: 'da_huy' }
    );

    // 3. Kiểm tra và hủy đơn đặt vé nếu tất cả ghế trong đơn đã bị hủy
    for (const orderId of orderIds) {
      const activeSeats = await DatGhe.countDocuments({
        donDatVe: orderId,
        trangThaiGhe: { $in: ['dang_giu', 'da_dat'] }
      });

      if (activeSeats === 0) {
        await DonDatVe.updateOne(
          { _id: orderId, trangThai: 'dang_giu' },
          { trangThai: 'da_huy' }
        );
      }
    }
    
    console.log(`[Job] Đã dọn dẹp ${expiredSeatIds.length} ghế quá hạn từ ${orderIds.length} đơn hàng.`);
  } catch (error) {
    console.error('[Job Error] Lỗi dọn dẹp ghế quá hạn:', error);
  }
};

const startJob = () => {
  // Chạy mỗi 60 giây
  setInterval(cleanupExpiredSeats, 60 * 1000);
  console.log('[Job] Đã khởi động cronjob dọn dẹp ghế quá hạn (chạy mỗi 60s).');
};

module.exports = startJob;
