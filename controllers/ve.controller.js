const mongoose = require('mongoose');

const DonDatVe = require('../models/DonDatVe');
const KhachHang = require('../models/KhachHang');
const Ve = require('../models/Ve');
const YeuCauHuyHoan = require('../models/YeuCauHuyHoan');
require('../models/DatGhe');
require('../models/Ghe');
require('../models/PhongChieu');
require('../models/Phim');
require('../models/SuatChieu');

const paymentStatusLabels = {
  chua_thanh_toan: 'Chưa thanh toán',
  da_thanh_toan: 'Đã thanh toán',
  hoan_tien: 'Hoàn tiền'
};

const usageStatusLabels = {
  chua_su_dung: 'Chưa sử dụng',
  da_su_dung: 'Đã sử dụng',
  da_huy: 'Đã hủy'
};

const requestStatusLabels = {
  cho_duyet: 'Chờ duyệt',
  da_duyet: 'Đã duyệt',
  tu_choi: 'Từ chối'
};

const MIN_EXCHANGE_MINUTES = 30;

const createCode = (prefix) => {
  const random = Math.floor(Math.random() * 1000)
    .toString()
    .padStart(3, '0');
  return `${prefix}${Date.now()}${random}`;
};

const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

const showtimeStartAt = (showtime) => {
  if (!showtime?.ngayChieu || !showtime?.gioBatDau) {
    return null;
  }

  const date = new Date(showtime.ngayChieu);
  const [hours, minutes] = String(showtime.gioBatDau).split(':').map(Number);

  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) {
    return null;
  }

  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), hours, minutes, 0, 0);
};

const canExchangeTicket = (ticket) => {
  const startAt = showtimeStartAt(ticket.datGhe?.suatChieu);

  return (
    ticket.trangThaiThanhToan === 'da_thanh_toan' &&
    ticket.trangThaiSuDung === 'chua_su_dung' &&
    ticket.donDatVe?.trangThai === 'da_thanh_toan' &&
    startAt &&
    startAt.getTime() - Date.now() >= MIN_EXCHANGE_MINUTES * 60 * 1000
  );
};

const getCustomerBySession = async (req) => {
  if (!req.session.account?.id) {
    return null;
  }

  return KhachHang.findOne({ taiKhoan: req.session.account.id });
};

const ticketPopulate = [
  {
    path: 'donDatVe',
    populate: {
      path: 'voucher'
    }
  },
  {
    path: 'datGhe',
    populate: [
      {
        path: 'suatChieu',
        populate: [
          { path: 'phim' },
          { path: 'phongChieu' }
        ]
      },
      { path: 'ghe' }
    ]
  }
];

const getCustomerTicketQuery = async (req) => {
  const customer = await getCustomerBySession(req);

  if (!customer) {
    return null;
  }

  const orders = await DonDatVe.find({ khachHang: customer._id }).select('_id').lean();

  return {
    customer,
    orderIds: orders.map((order) => order._id)
  };
};

const mapTicket = (ticket) => ({
  ...ticket,
  trangThaiThanhToanLabel: paymentStatusLabels[ticket.trangThaiThanhToan] || ticket.trangThaiThanhToan,
  trangThaiSuDungLabel: usageStatusLabels[ticket.trangThaiSuDung] || ticket.trangThaiSuDung,
  coTheDoiVe: canExchangeTicket(ticket)
});

const getPaidOrderOptions = async (customerId) => {
  const orders = await DonDatVe.find({
    khachHang: customerId,
    trangThai: 'da_thanh_toan'
  })
    .sort({ thoiGianDat: -1 })
    .lean();
  const orderIds = orders.map((order) => order._id);
  const tickets = await Ve.find({ donDatVe: { $in: orderIds } })
    .populate({
      path: 'datGhe',
      populate: {
        path: 'suatChieu',
        populate: { path: 'phim' }
      }
    })
    .lean();
  const ticketMap = tickets.reduce((map, ticket) => {
    const orderId = ticket.donDatVe.toString();

    if (!map[orderId]) {
      map[orderId] = [];
    }

    map[orderId].push(ticket);
    return map;
  }, {});

  return orders.map((order) => {
    const orderTickets = ticketMap[order._id.toString()] || [];
    const firstTicket = orderTickets[0];
    const movieName = firstTicket?.datGhe?.suatChieu?.phim?.tenPhim || 'Đơn đặt vé';

    return {
      ...order,
      label: `${order.maDatVe} - ${movieName} - ${order.tongTien.toLocaleString('vi-VN')} VND`,
      ticketCount: orderTickets.length
    };
  });
};

const renderRequestPage = async (res, options) => {
  const [paidOrders, requests] = await Promise.all([
    getPaidOrderOptions(options.customer._id),
    YeuCauHuyHoan.find({ khachHang: options.customer._id })
      .populate('donDatVe')
      .sort({ thoiGianYeuCau: -1 })
      .lean()
  ]);

  return res.status(options.status || 200).render('khach-hang/yeu-cau-huy-hoan', {
    title: 'Yêu cầu hủy/hoàn',
    error: options.error || null,
    success: options.success || null,
    paidOrders,
    requests: requests.map((request) => ({
      ...request,
      trangThaiLabel: requestStatusLabels[request.trangThai] || request.trangThai
    })),
    values: options.values || {}
  });
};

exports.listTickets = async (req, res, next) => {
  try {
    const context = await getCustomerTicketQuery(req);

    if (!context) {
      return res.status(403).render('error', {
        title: 'Không thể xem vé',
        message: 'Tài khoản hiện tại chưa có thông tin khách hàng.'
      });
    }

    const tickets = await Ve.find({ donDatVe: { $in: context.orderIds } })
      .populate(ticketPopulate)
      .sort({ createdAt: -1 })
      .lean();

    return res.render('ve/danh-sach', {
      title: 'Vé của tôi',
      tickets: tickets.map(mapTicket)
    });
  } catch (error) {
    return next(error);
  }
};

exports.ticketDetail = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(404).render('404', {
        title: 'Không tìm thấy vé'
      });
    }

    const context = await getCustomerTicketQuery(req);

    if (!context) {
      return res.status(403).render('error', {
        title: 'Không thể xem vé',
        message: 'Tài khoản hiện tại chưa có thông tin khách hàng.'
      });
    }

    const ticket = await Ve.findOne({
      _id: req.params.id,
      donDatVe: { $in: context.orderIds }
    })
      .populate(ticketPopulate)
      .lean();

    if (!ticket) {
      return res.status(404).render('404', {
        title: 'Không tìm thấy vé'
      });
    }

    return res.render('ve/chi-tiet', {
      title: ticket.maVe,
      ticket: mapTicket(ticket)
    });
  } catch (error) {
    return next(error);
  }
};

exports.showCancelRefundRequest = async (req, res, next) => {
  try {
    const customer = await getCustomerBySession(req);

    if (!customer) {
      return res.status(403).render('error', {
        title: 'Không thể gửi yêu cầu',
        message: 'Tài khoản hiện tại chưa có thông tin khách hàng.'
      });
    }

    return renderRequestPage(res, { customer });
  } catch (error) {
    return next(error);
  }
};

exports.createCancelRefundRequest = async (req, res, next) => {
  try {
    const customer = await getCustomerBySession(req);

    if (!customer) {
      return res.status(403).render('error', {
        title: 'Không thể gửi yêu cầu',
        message: 'Tài khoản hiện tại chưa có thông tin khách hàng.'
      });
    }

    const donDatVeId = String(req.body.donDatVe || '').trim();
    const lyDo = String(req.body.lyDo || '').trim();
    const loaiYeuCau = String(req.body.loaiYeuCau || 'hoan_tien').trim();
    const values = { donDatVe: donDatVeId, lyDo, loaiYeuCau };

    if (!isValidObjectId(donDatVeId)) {
      return renderRequestPage(res, {
        customer,
        status: 400,
        error: 'Vui lòng chọn đơn đã thanh toán.',
        values
      });
    }

    if (!['huy_ve', 'hoan_tien'].includes(loaiYeuCau)) {
      return renderRequestPage(res, {
        customer,
        status: 400,
        error: 'Loại yêu cầu không hợp lệ.',
        values
      });
    }

    if (!lyDo) {
      return renderRequestPage(res, {
        customer,
        status: 400,
        error: 'Vui lòng nhập lý do hủy/hoàn.',
        values
      });
    }

    const order = await DonDatVe.findOne({
      _id: donDatVeId,
      khachHang: customer._id,
      trangThai: 'da_thanh_toan'
    });

    if (!order) {
      return renderRequestPage(res, {
        customer,
        status: 404,
        error: 'Không tìm thấy đơn đã thanh toán của bạn.',
        values
      });
    }

    const existingPendingRequest = await YeuCauHuyHoan.findOne({
      donDatVe: order._id,
      khachHang: customer._id,
      trangThai: 'cho_duyet'
    });

    if (existingPendingRequest) {
      return renderRequestPage(res, {
        customer,
        status: 409,
        error: 'Đơn này đã có yêu cầu đang chờ duyệt.',
        values
      });
    }

    await YeuCauHuyHoan.create({
      maYeuCau: createCode('YCHH'),
      donDatVe: order._id,
      khachHang: customer._id,
      loaiYeuCau,
      lyDo,
      thoiGianYeuCau: new Date(),
      trangThai: 'cho_duyet'
    });

    return renderRequestPage(res, {
      customer,
      success: 'Đã gửi yêu cầu hủy/hoàn thành công. Nhân viên sẽ xem xét và phản hồi sau.',
      values: {}
    });
  } catch (error) {
    return next(error);
  }
};
