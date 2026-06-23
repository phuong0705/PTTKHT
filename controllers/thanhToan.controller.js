const QRCode = require('qrcode');

const ChiTietCombo = require('../models/ChiTietCombo');
const Combo = require('../models/Combo');
const DatGhe = require('../models/DatGhe');
const DonDatVe = require('../models/DonDatVe');
const KhachHang = require('../models/KhachHang');
const ThanhToan = require('../models/ThanhToan');
const Ve = require('../models/Ve');
const Voucher = require('../models/Voucher');
require('../models/Ghe');
require('../models/PhongChieu');
require('../models/Phim');
require('../models/SuatChieu');

const paymentMethodLabels = {
  tien_mat: 'Tiền mặt',
  chuyen_khoan: 'Chuyển khoản',
  the: 'Thẻ',
  vi_dien_tu: 'Ví điện tử'
};

const createCode = (prefix, index = 0) => {
  const random = Math.floor(Math.random() * 1000)
    .toString()
    .padStart(3, '0');
  return `${prefix}${Date.now()}${index}${random}`;
};

const getCustomerBySession = async (req) => {
  if (!req.session.account?.id) {
    return null;
  }

  return KhachHang.findOne({ taiKhoan: req.session.account.id });
};

const getOrderForCustomer = async (req, donDatVeId) => {
  const customer = await getCustomerBySession(req);

  if (!customer) {
    return null;
  }

  const order = await DonDatVe.findOne({
    _id: donDatVeId,
    khachHang: customer._id
  }).populate('voucher');

  if (!order) {
    return null;
  }

  return { customer, order };
};

const getPaymentSummary = async (orderId) => {
  const [seatHolds, comboDetails, tickets] = await Promise.all([
    DatGhe.find({ donDatVe: orderId })
      .populate({
        path: 'suatChieu',
        populate: [
          { path: 'phim' },
          { path: 'phongChieu' }
        ]
      })
      .populate('ghe')
      .lean(),
    ChiTietCombo.find({ donDatVe: orderId }).populate('combo').lean(),
    Ve.find({ donDatVe: orderId }).populate({ path: 'datGhe', populate: 'ghe' }).lean()
  ]);

  const activeSeatHolds = seatHolds.filter((seatHold) => ['dang_giu', 'da_dat'].includes(seatHold.trangThaiGhe));
  const showtime = activeSeatHolds[0]?.suatChieu || null;
  const movie = showtime?.phim || null;
  const room = showtime?.phongChieu || null;
  const seats = activeSeatHolds
    .map((seatHold) => seatHold.ghe)
    .filter(Boolean)
    .sort((seatA, seatB) => {
      const rowCompare = seatA.hangGhe.localeCompare(seatB.hangGhe);
      return rowCompare || seatA.soGhe - seatB.soGhe;
    });
  const ticketTotal = activeSeatHolds.reduce((total, seatHold) => total + Number(seatHold.suatChieu?.giaVe || 0), 0);
  const comboTotal = comboDetails.reduce((total, detail) => total + Number(detail.thanhTien || 0), 0);

  return {
    seatHolds: activeSeatHolds,
    comboDetails,
    tickets,
    showtime,
    movie,
    room,
    seats,
    ticketTotal,
    comboTotal
  };
};

const buildResultPayload = async ({ order, payment, status, message }) => {
  const summary = await getPaymentSummary(order._id);
  const voucher = order.voucher || null;
  const discount = voucher ? Math.min(Number(voucher.giaTriGiam || 0), summary.ticketTotal + summary.comboTotal) : 0;
  const payableTotal = Math.max(summary.ticketTotal + summary.comboTotal - discount, 0);

  return {
    title: status === 'success' ? 'Thanh toán thành công' : 'Thanh toán thất bại',
    status,
    message,
    payment,
    paymentMethodLabel: payment ? paymentMethodLabels[payment.phuongThuc] || payment.phuongThuc : '',
    summary: {
      order,
      voucher,
      discount,
      payableTotal,
      ...summary
    }
  };
};

const createTicketsForPaidSeats = async (order, seatHolds) => {
  const existingTickets = await Ve.find({ donDatVe: order._id }).lean();
  const ticketedSeatHoldIds = new Set(existingTickets.map((ticket) => ticket.datGhe.toString()));
  const ticketsToCreate = [];

  for (const seatHold of seatHolds) {
    const seatHoldId = seatHold._id.toString();

    if (ticketedSeatHoldIds.has(seatHoldId)) {
      continue;
    }

    const maVe = createCode('VE', ticketsToCreate.length);
    const qrPayload = JSON.stringify({
      maVe,
      maDatVe: order.maDatVe,
      datGhe: seatHoldId
    });

    ticketsToCreate.push({
      maVe,
      donDatVe: order._id,
      datGhe: seatHold._id,
      maQR: await QRCode.toDataURL(qrPayload),
      loaiVe: 'nguoi_lon',
      trangThaiThanhToan: 'da_thanh_toan',
      trangThaiSuDung: 'chua_su_dung'
    });
  }

  if (ticketsToCreate.length) {
    await Ve.insertMany(ticketsToCreate);
  }
};

const updateComboStock = async (comboDetails) => {
  for (const detail of comboDetails) {
    await Combo.updateOne(
      {
        _id: detail.combo._id || detail.combo,
        soLuongConLai: { $gte: detail.soLuong }
      },
      {
        $inc: { soLuongConLai: -detail.soLuong }
      }
    );
  }
};

const expireOrderSeatHoldsIfNeeded = async (orderId, now = new Date()) => {
  const expiredHoldCount = await DatGhe.countDocuments({
    donDatVe: orderId,
    trangThaiGhe: 'dang_giu',
    thoiGianGiuDen: { $lte: now }
  });

  if (!expiredHoldCount) {
    return 0;
  }

  await DatGhe.updateMany(
    {
      donDatVe: orderId,
      trangThaiGhe: 'dang_giu'
    },
    {
      trangThaiGhe: 'da_huy'
    }
  );

  await DonDatVe.findByIdAndUpdate(orderId, {
    trangThai: 'da_huy'
  });

  return expiredHoldCount;
};

exports.simulatePayment = async (req, res, next) => {
  try {
    const context = await getOrderForCustomer(req, req.params.donDatVeId);

    if (!context) {
      return res.status(404).render('404', {
        title: 'Không tìm thấy đơn đặt vé'
      });
    }

    const { customer, order } = context;
    const phuongThuc = String(req.body.phuongThuc || '').trim();
    const ketQua = String(req.body.ketQua || '').trim();
    if (!Object.keys(paymentMethodLabels).includes(phuongThuc)) {
      return res.status(400).render('error', {
        title: 'Dữ liệu thanh toán không hợp lệ',
        message: 'Vui lòng chọn phương thức thanh toán hợp lệ.'
      });
    }

    if (!['thanh_cong', 'that_bai'].includes(ketQua)) {
      return res.status(400).render('error', {
        title: 'Dữ liệu thanh toán không hợp lệ',
        message: 'Vui lòng chọn kết quả thanh toán.'
      });
    }

    if (order.trangThai === 'da_thanh_toan') {
      const latestPayment = await ThanhToan.findOne({ donDatVe: order._id, trangThai: 'thanh_cong' }).sort({
        thoiGian: -1
      });

      return res.render('dat-ve/ket-qua', await buildResultPayload({
        order,
        payment: latestPayment,
        status: 'success',
        message: 'Đơn đặt vé này đã được thanh toán trước đó.'
      }));
    }

    const expiredHoldCount = await expireOrderSeatHoldsIfNeeded(order._id);

    if (expiredHoldCount) {
      const expiredPayment = await ThanhToan.create({
        maGiaoDich: createCode('GD'),
        donDatVe: order._id,
        phuongThuc,
        soTien: Number(order.tongTien || 0),
        thoiGian: new Date(),
        trangThai: 'that_bai',
        ghiChu: 'Giữ ghế đã quá hạn 10 phút.'
      });
      const expiredOrder = await DonDatVe.findById(order._id).populate('voucher');

      return res.status(409).render('dat-ve/ket-qua', await buildResultPayload({
        order: expiredOrder,
        payment: expiredPayment,
        status: 'failed',
        message: 'Đơn giữ ghế đã quá hạn 10 phút nên ghế đã được mở lại. Vui lòng đặt vé lại.'
      }));
    }

    const summary = await getPaymentSummary(order._id);
    const discount = order.voucher ? Math.min(Number(order.voucher.giaTriGiam || 0), summary.ticketTotal + summary.comboTotal) : 0;
    const payableTotal = Math.max(summary.ticketTotal + summary.comboTotal - discount, 0);

    if (ketQua === 'that_bai') {
      const failedPayment = await ThanhToan.create({
        maGiaoDich: createCode('GD'),
        donDatVe: order._id,
        phuongThuc,
        soTien: payableTotal,
        thoiGian: new Date(),
        trangThai: 'that_bai',
        ghiChu: 'Thanh toán giả lập thất bại.'
      });

      return res.status(400).render('dat-ve/ket-qua', await buildResultPayload({
        order,
        payment: failedPayment,
        status: 'failed',
        message: 'Thanh toán thất bại. Bạn có thể quay lại trang xác nhận để thử lại.'
      }));
    }

    const comboDetails = await ChiTietCombo.find({ donDatVe: order._id }).populate('combo');
    const insufficientCombo = comboDetails.find((detail) => detail.combo.soLuongConLai < detail.soLuong);

    if (insufficientCombo) {
      return res.status(400).render('error', {
        title: 'Combo không đủ số lượng',
        message: `Combo ${insufficientCombo.combo.tenCombo} không còn đủ số lượng để thanh toán.`
      });
    }

    const successPayment = await ThanhToan.create({
      maGiaoDich: createCode('GD'),
      donDatVe: order._id,
      phuongThuc,
      soTien: payableTotal,
      thoiGian: new Date(),
      trangThai: 'thanh_cong',
      ghiChu: 'Thanh toán giả lập thành công.'
    });

    await DonDatVe.findByIdAndUpdate(order._id, {
      trangThai: 'da_thanh_toan',
      tongTien: payableTotal
    });

    await DatGhe.updateMany(
      {
        donDatVe: order._id,
        trangThaiGhe: 'dang_giu'
      },
      {
        trangThaiGhe: 'da_dat'
      }
    );

    const paidSeatHolds = await DatGhe.find({ donDatVe: order._id, trangThaiGhe: 'da_dat' });
    await createTicketsForPaidSeats(order, paidSeatHolds);
    await updateComboStock(comboDetails);

    if (order.voucher) {
      await Voucher.findByIdAndUpdate(order.voucher._id, {
        $inc: { soLuotDaDung: 1 }
      });
    }

    if (customer.laThanhVien) {
      await KhachHang.findByIdAndUpdate(customer._id, {
        $inc: { diemThuong: Math.floor(payableTotal / 10000) }
      });
    }

    const paidOrder = await DonDatVe.findById(order._id).populate('voucher');

    // Gửi email xác nhận
    if (customer && customer.email) {
      const { sendEmail } = require('../utils/email');
      const emailContent = `
        <h2>Cảm ơn bạn đã đặt vé!</h2>
        <p>Mã đơn hàng: <strong>${paidOrder.maDatVe}</strong></p>
        <p>Tổng tiền: <strong>${paidOrder.tongTien.toLocaleString('vi-VN')} VND</strong></p>
        <p>Bạn có thể kiểm tra vé trong mục "Vé của tôi" hoặc dùng mã vé để quét tại quầy.</p>
      `;
      sendEmail(customer.email, 'Xác nhận đặt vé - Rạp Chiếu Phim', emailContent);
    }

    return res.render('dat-ve/ket-qua', await buildResultPayload({
      order: paidOrder,
      payment: successPayment,
      status: 'success',
      message: 'Thanh toán thành công. Vé QR đã được tạo cho các ghế đã đặt.'
    }));
  } catch (error) {
    return next(error);
  }
};
