const mongoose = require('mongoose');
const QRCode = require('qrcode');

const DatGhe = require('../models/DatGhe');
const DonDatVe = require('../models/DonDatVe');
const Ghe = require('../models/Ghe');
const KhachHang = require('../models/KhachHang');
const NhanVien = require('../models/NhanVien');
const Phim = require('../models/Phim');
const SuatChieu = require('../models/SuatChieu');
const ThanhToan = require('../models/ThanhToan');
const Ve = require('../models/Ve');
const YeuCauDoiVe = require('../models/YeuCauDoiVe');
const { sendEmail } = require('../utils/email');
const { adminLinks } = require('./admin.controller');
require('../models/PhongChieu');

const MIN_EXCHANGE_MINUTES = 30;

const requestStatusLabels = {
  cho_duyet: 'Chờ duyệt',
  da_duyet: 'Đã duyệt',
  tu_choi: 'Từ chối'
};

const showtimeStatusLabels = {
  sap_chieu: 'Sắp chiếu',
  dang_chieu: 'Đang chiếu',
  da_chieu: 'Đã chiếu',
  da_huy: 'Đã hủy'
};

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

const toArray = (value) => {
  if (!value) {
    return [];
  }

  return Array.isArray(value) ? value : [value];
};

const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

const isSameId = (left, right) => {
  if (!left || !right) {
    return false;
  }

  return left.toString() === right.toString();
};

const getCustomerBySession = async (req) => {
  if (!req.session.account?.id) {
    return null;
  }

  return KhachHang.findOne({ taiKhoan: req.session.account.id });
};

const getEmployeeBySession = async (req) => {
  if (!req.session.account?.id) {
    return null;
  }

  return NhanVien.findOne({ taiKhoan: req.session.account.id });
};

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

const hasEnoughTimeBeforeShowtime = (showtime, now = new Date()) => {
  const startAt = showtimeStartAt(showtime);

  if (!startAt) {
    return false;
  }

  return startAt.getTime() - now.getTime() >= MIN_EXCHANGE_MINUTES * 60 * 1000;
};

const formatShowtime = (showtime) => {
  if (!showtime) {
    return '';
  }

  return `${new Date(showtime.ngayChieu).toLocaleDateString('vi-VN')} ${showtime.gioBatDau} - ${showtime.gioKetThuc}`;
};

const formatSeat = (seat) => (seat ? `${seat.hangGhe}${seat.soGhe}` : '');

const ticketPopulate = [
  {
    path: 'donDatVe',
    populate: { path: 'khachHang' }
  },
  {
    path: 'datGhe',
    populate: [
      { path: 'ghe' },
      {
        path: 'suatChieu',
        populate: [
          { path: 'phim' },
          { path: 'phongChieu' }
        ]
      }
    ]
  }
];

const exchangeRequestPopulate = [
  {
    path: 'veCu',
    populate: ticketPopulate
  },
  { path: 'donDatVeCu' },
  { path: 'khachHang' },
  {
    path: 'suatChieuMoi',
    populate: [
      { path: 'phim' },
      { path: 'phongChieu' }
    ]
  },
  { path: 'gheMoi' },
  { path: 'veMoi' },
  { path: 'nhanVienXuLy' }
];

const cleanupExpiredSeatHolds = async (suatChieuId, now = new Date()) => {
  await DatGhe.updateMany(
    {
      suatChieu: suatChieuId,
      trangThaiGhe: 'dang_giu',
      thoiGianGiuDen: { $lte: now }
    },
    {
      trangThaiGhe: 'da_huy'
    }
  );
};

const getUnavailableSeatIds = async (suatChieuId, now = new Date()) => {
  await cleanupExpiredSeatHolds(suatChieuId, now);

  const holds = await DatGhe.find({
    suatChieu: suatChieuId,
    $or: [
      { trangThaiGhe: 'da_dat' },
      {
        trangThaiGhe: 'dang_giu',
        thoiGianGiuDen: { $gt: now }
      }
    ]
  }).lean();

  return new Set(holds.map((hold) => hold.ghe.toString()));
};

const buildSeatRows = (seats, unavailableSeatIds, selectedSeatId = '') => {
  const groupedSeats = seats.reduce((groups, seat) => {
    if (!groups[seat.hangGhe]) {
      groups[seat.hangGhe] = [];
    }

    const seatId = seat._id.toString();
    const isUnavailable = unavailableSeatIds.has(seatId);

    groups[seat.hangGhe].push({
      ...seat,
      isAvailable: !isUnavailable,
      isSelected: selectedSeatId === seatId,
      status: isUnavailable ? 'da_dat' : 'trong',
      statusLabel: isUnavailable ? 'Đã đặt hoặc đang giữ' : 'Trống'
    });

    return groups;
  }, {});

  return Object.entries(groupedSeats)
    .sort(([rowA], [rowB]) => rowA.localeCompare(rowB, 'vi', { numeric: true }))
    .map(([rowName, rowSeats]) => ({
      rowName,
      seats: rowSeats.sort((seatA, seatB) => seatA.soGhe - seatB.soGhe)
    }));
};

const getExchangeableTickets = async (customerId) => {
  const orders = await DonDatVe.find({
    khachHang: customerId,
    trangThai: 'da_thanh_toan'
  })
    .select('_id')
    .lean();

  const orderIds = orders.map((order) => order._id);

  if (!orderIds.length) {
    return [];
  }

  const pendingRequests = await YeuCauDoiVe.find({
    khachHang: customerId,
    trangThai: 'cho_duyet'
  })
    .select('veCu')
    .lean();
  const pendingTicketIds = new Set(pendingRequests.map((request) => request.veCu.toString()));

  const tickets = await Ve.find({
    donDatVe: { $in: orderIds },
    trangThaiThanhToan: 'da_thanh_toan',
    trangThaiSuDung: 'chua_su_dung'
  })
    .populate(ticketPopulate)
    .sort({ createdAt: -1 })
    .lean();

  return tickets
    .filter((ticket) => {
      const oldShowtime = ticket.datGhe?.suatChieu;
      return oldShowtime && hasEnoughTimeBeforeShowtime(oldShowtime) && !pendingTicketIds.has(ticket._id.toString());
    })
    .map((ticket) => {
      const oldShowtime = ticket.datGhe.suatChieu;
      const oldSeat = ticket.datGhe.ghe;

      return {
        ...ticket,
        label: `${ticket.maVe} - ${oldShowtime.phim?.tenPhim || 'Phim'} - ${formatShowtime(oldShowtime)} - Ghế ${formatSeat(oldSeat)}`
      };
    });
};

const getCustomerExchangeRequests = async (customerId) => {
  const requests = await YeuCauDoiVe.find({ khachHang: customerId })
    .populate(exchangeRequestPopulate)
    .sort({ thoiGianYeuCau: -1 })
    .lean();

  return requests.map(mapExchangeRequest);
};

const getShowtimesForMovie = async (movieId) => {
  if (!isValidObjectId(movieId)) {
    return [];
  }

  const showtimes = await SuatChieu.find({
    phim: movieId,
    trangThai: { $in: ['sap_chieu', 'dang_chieu'] }
  })
    .populate('phim')
    .populate('phongChieu')
    .sort({ ngayChieu: 1, gioBatDau: 1 })
    .lean();

  return showtimes
    .filter((showtime) => hasEnoughTimeBeforeShowtime(showtime))
    .map((showtime) => ({
      ...showtime,
      trangThaiLabel: showtimeStatusLabels[showtime.trangThai] || showtime.trangThai,
      label: `${formatShowtime(showtime)} - ${showtime.phongChieu?.tenPhong || 'Phòng'} - ${Number(showtime.giaVe || 0).toLocaleString('vi-VN')} VND`
    }));
};

const getSeatRowsForShowtime = async (showtimeId, selectedSeatId = '') => {
  if (!isValidObjectId(showtimeId)) {
    return { showtime: null, seatRows: [] };
  }

  const showtime = await SuatChieu.findById(showtimeId).populate('phim').populate('phongChieu').lean();

  if (!showtime) {
    return { showtime: null, seatRows: [] };
  }

  const [seats, unavailableSeatIds] = await Promise.all([
    Ghe.find({ phongChieu: showtime.phongChieu._id, trangThai: 'hoat_dong' }).sort({ hangGhe: 1, soGhe: 1 }).lean(),
    getUnavailableSeatIds(showtime._id)
  ]);

  return {
    showtime,
    seatRows: buildSeatRows(seats, unavailableSeatIds, selectedSeatId)
  };
};

const getCustomerPageData = async (customer, values = {}) => {
  const selectedTicketId = values.veCu || '';
  const selectedMovieId = values.phim || '';
  const selectedShowtimeId = values.suatChieuMoi || '';
  const selectedSeatId = values.gheMoi || '';

  const [tickets, movies, requests] = await Promise.all([
    getExchangeableTickets(customer._id),
    Phim.find({ trangThaiCongChieu: { $in: ['dang_chieu', 'sap_chieu'] } }).sort({ tenPhim: 1 }).lean(),
    getCustomerExchangeRequests(customer._id)
  ]);

  const selectedTicket = tickets.find((ticket) => ticket._id.toString() === selectedTicketId) || null;
  const showtimes = selectedMovieId ? await getShowtimesForMovie(selectedMovieId) : [];
  const { showtime, seatRows } = selectedShowtimeId
    ? await getSeatRowsForShowtime(selectedShowtimeId, selectedSeatId)
    : { showtime: null, seatRows: [] };

  const oldPrice = Number(selectedTicket?.datGhe?.suatChieu?.giaVe || 0);
  const newPrice = Number(showtime?.giaVe || 0);
  const priceDiff = showtime && selectedTicket ? Math.max(newPrice - oldPrice, 0) : 0;

  return {
    tickets,
    movies,
    showtimes,
    selectedTicket,
    selectedShowtime: showtime,
    seatRows,
    requests,
    priceDiff,
    values: {
      veCu: selectedTicketId,
      phim: selectedMovieId,
      suatChieuMoi: selectedShowtimeId,
      gheMoi: selectedSeatId,
      lyDo: values.lyDo || ''
    }
  };
};

const renderCustomerExchangePage = async (res, options) => {
  const data = await getCustomerPageData(options.customer, options.values || {});

  return res.status(options.status || 200).render('khach-hang/doi-ve', {
    title: 'Đổi vé',
    error: options.error || null,
    success: options.success || null,
    requestStatusLabels,
    ...data
  });
};

const loadTicketForCustomer = async (ticketId, customerId) => {
  if (!isValidObjectId(ticketId)) {
    return null;
  }

  const ticket = await Ve.findById(ticketId).populate(ticketPopulate);

  if (!ticket?.donDatVe?.khachHang || !isSameId(ticket.donDatVe.khachHang._id, customerId)) {
    return null;
  }

  return ticket;
};

const validateExchangeTarget = async ({ ticket, showtimeId, seatId, now = new Date() }) => {
  if (!isValidObjectId(showtimeId) || !isValidObjectId(seatId)) {
    return { error: 'Vui lòng chọn suất chiếu mới và ghế mới hợp lệ.' };
  }

  if (ticket.trangThaiThanhToan !== 'da_thanh_toan' || ticket.donDatVe?.trangThai !== 'da_thanh_toan') {
    return { error: 'Chỉ đổi vé đã thanh toán thành công.' };
  }

  if (ticket.trangThaiSuDung !== 'chua_su_dung') {
    return { error: 'Vé đã sử dụng hoặc đã hủy không thể đổi.' };
  }

  const oldSeatHold = ticket.datGhe;
  const oldShowtime = oldSeatHold?.suatChieu;

  if (!oldSeatHold || !oldShowtime || !oldSeatHold.ghe) {
    return { error: 'Vé cũ thiếu thông tin ghế hoặc suất chiếu.' };
  }

  if (!hasEnoughTimeBeforeShowtime(oldShowtime, now)) {
    return { error: `Vé chỉ được đổi trước giờ chiếu ít nhất ${MIN_EXCHANGE_MINUTES} phút.` };
  }

  const [newShowtime, newSeat] = await Promise.all([
    SuatChieu.findById(showtimeId).populate('phim').populate('phongChieu'),
    Ghe.findById(seatId)
  ]);

  if (!newShowtime) {
    return { error: 'Không tìm thấy suất chiếu mới.' };
  }

  if (!['sap_chieu', 'dang_chieu'].includes(newShowtime.trangThai) || !hasEnoughTimeBeforeShowtime(newShowtime, now)) {
    return { error: 'Suất chiếu mới không còn đủ điều kiện đổi vé.' };
  }

  if (!newSeat || newSeat.trangThai !== 'hoat_dong') {
    return { error: 'Ghế mới không hợp lệ hoặc đang bảo trì.' };
  }

  if (!isSameId(newSeat.phongChieu, newShowtime.phongChieu._id)) {
    return { error: 'Ghế mới không thuộc phòng chiếu của suất đã chọn.' };
  }

  if (isSameId(oldShowtime._id, newShowtime._id) && isSameId(oldSeatHold.ghe._id, newSeat._id)) {
    return { error: 'Vui lòng chọn suất chiếu hoặc ghế khác với vé hiện tại.' };
  }

  await cleanupExpiredSeatHolds(newShowtime._id, now);

  const existingSeatHold = await DatGhe.findOne({
    suatChieu: newShowtime._id,
    ghe: newSeat._id,
    $or: [
      { trangThaiGhe: 'da_dat' },
      {
        trangThaiGhe: 'dang_giu',
        thoiGianGiuDen: { $gt: now }
      }
    ]
  }).lean();

  if (existingSeatHold) {
    return { error: 'Ghế mới vừa được giữ hoặc đã đặt. Vui lòng chọn ghế khác.' };
  }

  return {
    oldSeatHold,
    oldShowtime,
    newShowtime,
    newSeat,
    oldPrice: Number(oldShowtime.giaVe || 0),
    newPrice: Number(newShowtime.giaVe || 0)
  };
};

const mapExchangeRequest = (request) => {
  const oldTicket = request.veCu || null;
  const oldSeatHold = oldTicket?.datGhe || null;
  const oldShowtime = oldSeatHold?.suatChieu || null;
  const oldSeat = oldSeatHold?.ghe || null;
  const newShowtime = request.suatChieuMoi || null;
  const newSeat = request.gheMoi || null;
  const oldPrice = Number(oldShowtime?.giaVe || 0);
  const newPrice = Number(newShowtime?.giaVe || 0);
  const suggestedDiff = Math.max(newPrice - oldPrice, 0);

  return {
    ...request,
    trangThaiLabel: requestStatusLabels[request.trangThai] || request.trangThai,
    oldTicket,
    oldShowtime,
    oldSeat,
    newShowtime,
    newSeat,
    oldInfo: oldShowtime
      ? `${oldShowtime.phim?.tenPhim || 'Phim'} - ${formatShowtime(oldShowtime)} - Ghế ${formatSeat(oldSeat)}`
      : '',
    newInfo: newShowtime
      ? `${newShowtime.phim?.tenPhim || 'Phim'} - ${formatShowtime(newShowtime)} - Ghế ${formatSeat(newSeat)}`
      : '',
    suggestedDiff
  };
};

const getExchangeRequestItems = async (filterStatus = '') => {
  const query = {};

  if (filterStatus && requestStatusLabels[filterStatus]) {
    query.trangThai = filterStatus;
  }

  const requests = await YeuCauDoiVe.find(query)
    .populate(exchangeRequestPopulate)
    .sort({ thoiGianYeuCau: -1 })
    .lean();

  return requests.map(mapExchangeRequest);
};

const getStaffExchangeBasePath = (req) =>
  req.originalUrl.startsWith('/admin/doi-ve') ? '/admin/doi-ve' : '/nhan-vien/doi-ve';

const renderStaffExchangePage = async (req, res, options = {}) => {
  const filterStatus = options.filterStatus ?? req.query.trangThai ?? '';
  const items = await getExchangeRequestItems(filterStatus);
  const actionBasePath = getStaffExchangeBasePath(req);
  const isAdminExchangePage = actionBasePath === '/admin/doi-ve';

  return res.status(options.status || 200).render(isAdminExchangePage ? 'admin/doi-ve' : 'nhan-vien/doi-ve', {
    title: 'Duyệt đổi vé',
    activeAdminPage: 'doi-ve',
    adminLinks,
    actionBasePath,
    error: options.error || null,
    success: options.success || req.query.success || null,
    filterStatus,
    items,
    requestStatusLabels,
    paymentMethodLabels
  });
};

const createTicketForExchange = async (order, seatHold, index = 0) => {
  const maVe = createCode('VE', index);
  const qrPayload = JSON.stringify({
    maVe,
    maDatVe: order.maDatVe,
    datGhe: seatHold._id.toString()
  });

  return Ve.create({
    maVe,
    donDatVe: order._id,
    datGhe: seatHold._id,
    maQR: await QRCode.toDataURL(qrPayload),
    loaiVe: 'nguoi_lon',
    trangThaiThanhToan: 'da_thanh_toan',
    trangThaiSuDung: 'chua_su_dung'
  });
};

exports.showCustomerExchange = async (req, res, next) => {
  try {
    const customer = await getCustomerBySession(req);

    if (!customer) {
      return res.status(403).render('error', {
        title: 'Không thể đổi vé',
        message: 'Tài khoản hiện tại chưa có thông tin khách hàng.'
      });
    }

    return renderCustomerExchangePage(res, {
      customer,
      values: {
        veCu: String(req.query.veId || ''),
        phim: String(req.query.phimId || ''),
        suatChieuMoi: String(req.query.suatChieuId || ''),
        gheMoi: String(req.query.gheId || '')
      }
    });
  } catch (error) {
    return next(error);
  }
};

exports.createCustomerExchange = async (req, res, next) => {
  try {
    const customer = await getCustomerBySession(req);

    if (!customer) {
      return res.status(403).render('error', {
        title: 'Không thể đổi vé',
        message: 'Tài khoản hiện tại chưa có thông tin khách hàng.'
      });
    }

    const values = {
      veCu: String(req.body.veCu || '').trim(),
      phim: String(req.body.phim || '').trim(),
      suatChieuMoi: String(req.body.suatChieuMoi || '').trim(),
      gheMoi: String(req.body.gheMoi || '').trim(),
      lyDo: String(req.body.lyDo || '').trim()
    };

    if (!values.lyDo) {
      return renderCustomerExchangePage(res, {
        customer,
        status: 400,
        error: 'Vui lòng nhập lý do đổi vé.',
        values
      });
    }

    const ticket = await loadTicketForCustomer(values.veCu, customer._id);

    if (!ticket) {
      return renderCustomerExchangePage(res, {
        customer,
        status: 404,
        error: 'Không tìm thấy vé hợp lệ thuộc tài khoản của bạn.',
        values
      });
    }

    const existingPendingRequest = await YeuCauDoiVe.findOne({
      veCu: ticket._id,
      khachHang: customer._id,
      trangThai: 'cho_duyet'
    });

    if (existingPendingRequest) {
      return renderCustomerExchangePage(res, {
        customer,
        status: 409,
        error: 'Vé này đã có yêu cầu đổi đang chờ duyệt.',
        values
      });
    }

    const validation = await validateExchangeTarget({
      ticket,
      showtimeId: values.suatChieuMoi,
      seatId: values.gheMoi
    });

    if (validation.error) {
      return renderCustomerExchangePage(res, {
        customer,
        status: 400,
        error: validation.error,
        values
      });
    }

    await YeuCauDoiVe.create({
      maYeuCau: createCode('YCDV'),
      veCu: ticket._id,
      donDatVeCu: ticket.donDatVe._id,
      khachHang: customer._id,
      suatChieuMoi: validation.newShowtime._id,
      gheMoi: validation.newSeat._id,
      lyDo: values.lyDo,
      phiChenhLech: Math.max(validation.newPrice - validation.oldPrice, 0),
      trangThai: 'cho_duyet'
    });

    return renderCustomerExchangePage(res, {
      customer,
      success: 'Đã gửi yêu cầu đổi vé thành công. Nhân viên sẽ kiểm tra và xử lý yêu cầu của bạn.',
      values: {}
    });
  } catch (error) {
    return next(error);
  }
};

exports.showStaffExchangeRequests = async (req, res, next) => {
  try {
    return renderStaffExchangePage(req, res);
  } catch (error) {
    return next(error);
  }
};

exports.approveExchangeRequest = async (req, res, next) => {
  let newSeatHold = null;
  let newTicket = null;
  let extraPayment = null;
  let orderTotalUpdated = false;
  let oldSeatHoldUpdated = false;
  let oldTicketUpdated = false;

  try {
    const request = await YeuCauDoiVe.findById(req.params.id).populate(exchangeRequestPopulate);

    if (!request) {
      return renderStaffExchangePage(req, res, {
        status: 404,
        error: 'Không tìm thấy yêu cầu đổi vé.'
      });
    }

    if (request.trangThai !== 'cho_duyet') {
      return renderStaffExchangePage(req, res, {
        status: 400,
        error: 'Yêu cầu này đã được xử lý trước đó.'
      });
    }

    const validation = await validateExchangeTarget({
      ticket: request.veCu,
      showtimeId: request.suatChieuMoi._id,
      seatId: request.gheMoi._id
    });

    if (validation.error) {
      return renderStaffExchangePage(req, res, {
        status: 400,
        error: validation.error
      });
    }

    const employee = await getEmployeeBySession(req);
    const order = request.donDatVeCu;
    const priceDiff = Math.max(validation.newPrice - validation.oldPrice, 0);
    const phuongThucChenhLech = String(req.body.phuongThucChenhLech || 'tien_mat').trim();
    const ghiChuXuLy = String(req.body.ghiChuXuLy || '').trim();

    newSeatHold = await DatGhe.create({
      maDatGhe: createCode('DG'),
      donDatVe: order._id,
      suatChieu: validation.newShowtime._id,
      ghe: validation.newSeat._id,
      trangThaiGhe: 'da_dat',
      thoiGianGiuDen: null
    });

    await DatGhe.findByIdAndUpdate(validation.oldSeatHold._id, {
      trangThaiGhe: 'da_huy'
    });
    oldSeatHoldUpdated = true;

    await Ve.findByIdAndUpdate(request.veCu._id, {
      trangThaiSuDung: 'da_huy'
    });
    oldTicketUpdated = true;

    newTicket = await createTicketForExchange(order, newSeatHold);

    if (priceDiff > 0) {
      extraPayment = await ThanhToan.create({
        maGiaoDich: createCode('GD'),
        donDatVe: order._id,
        phuongThuc: paymentMethodLabels[phuongThucChenhLech] ? phuongThucChenhLech : 'tien_mat',
        soTien: priceDiff,
        thoiGian: new Date(),
        trangThai: 'thanh_cong',
        ghiChu: `Thu chênh lệch đổi vé theo yêu cầu ${request.maYeuCau}.`
      });

      await DonDatVe.findByIdAndUpdate(order._id, {
        $inc: { tongTien: priceDiff }
      });
      orderTotalUpdated = true;
    }

    request.trangThai = 'da_duyet';
    request.nhanVienXuLy = employee?._id || null;
    request.thoiGianXuLy = new Date();
    request.datGheMoi = newSeatHold._id;
    request.veMoi = newTicket._id;
    request.phiChenhLech = priceDiff;
    request.ghiChuXuLy = ghiChuXuLy;
    await request.save();

    if (request.khachHang?.email) {
      await sendEmail(
        request.khachHang.email,
        'Yêu cầu đổi vé đã được duyệt - Rạp Chiếu Phim',
        `
          <h2>Yêu cầu đổi vé của bạn đã được duyệt</h2>
          <p>Mã yêu cầu: <strong>${request.maYeuCau}</strong></p>
          <p>Vé cũ: <strong>${request.veCu.maVe}</strong> đã được vô hiệu hóa.</p>
          <p>Vé mới: <strong>${newTicket.maVe}</strong></p>
          <p>Phí chênh lệch: <strong>${priceDiff.toLocaleString('vi-VN')} VND</strong></p>
        `
      );
    }

    return res.redirect(
      `${getStaffExchangeBasePath(req)}?success=${encodeURIComponent(`Đã duyệt đổi vé ${request.maYeuCau}. Vé mới ${newTicket.maVe} đã được tạo.`)}`
    );
  } catch (error) {
    if (newTicket?._id) {
      await Ve.findByIdAndDelete(newTicket._id).catch(() => {});
    }

    if (newSeatHold?._id) {
      await DatGhe.findByIdAndUpdate(newSeatHold._id, { trangThaiGhe: 'da_huy' }).catch(() => {});
    }

    if (extraPayment?._id) {
      await ThanhToan.findByIdAndDelete(extraPayment._id).catch(() => {});
    }

    if (orderTotalUpdated && extraPayment?.donDatVe) {
      await DonDatVe.findByIdAndUpdate(extraPayment.donDatVe, {
        $inc: { tongTien: -Number(extraPayment.soTien || 0) }
      }).catch(() => {});
    }

    if (oldSeatHoldUpdated) {
      const request = await YeuCauDoiVe.findById(req.params.id).populate('veCu').catch(() => null);
      const oldDatGheId = request?.veCu?.datGhe;
      if (oldDatGheId) {
        await DatGhe.findByIdAndUpdate(oldDatGheId, { trangThaiGhe: 'da_dat' }).catch(() => {});
      }
    }

    if (oldTicketUpdated) {
      const request = await YeuCauDoiVe.findById(req.params.id).catch(() => null);
      if (request?.veCu) {
        await Ve.findByIdAndUpdate(request.veCu, { trangThaiSuDung: 'chua_su_dung' }).catch(() => {});
      }
    }

    if (error.code === 11000) {
      return renderStaffExchangePage(req, res, {
        status: 409,
        error: 'Ghế mới vừa được đặt hoặc giữ bởi giao dịch khác. Vui lòng từ chối yêu cầu hoặc yêu cầu khách chọn ghế khác.'
      });
    }

    return next(error);
  }
};

exports.rejectExchangeRequest = async (req, res, next) => {
  try {
    const request = await YeuCauDoiVe.findById(req.params.id).populate('khachHang').populate('veCu');

    if (!request) {
      return renderStaffExchangePage(req, res, {
        status: 404,
        error: 'Không tìm thấy yêu cầu đổi vé.'
      });
    }

    if (request.trangThai !== 'cho_duyet') {
      return renderStaffExchangePage(req, res, {
        status: 400,
        error: 'Yêu cầu này đã được xử lý trước đó.'
      });
    }

    const employee = await getEmployeeBySession(req);
    const ghiChuXuLy = String(req.body.ghiChuXuLy || '').trim();

    request.trangThai = 'tu_choi';
    request.nhanVienXuLy = employee?._id || null;
    request.thoiGianXuLy = new Date();
    request.ghiChuXuLy = ghiChuXuLy || 'Yêu cầu không đủ điều kiện đổi vé.';
    await request.save();

    if (request.khachHang?.email) {
      await sendEmail(
        request.khachHang.email,
        'Yêu cầu đổi vé bị từ chối - Rạp Chiếu Phim',
        `
          <h2>Yêu cầu đổi vé của bạn đã bị từ chối</h2>
          <p>Mã yêu cầu: <strong>${request.maYeuCau}</strong></p>
          <p>Vé: <strong>${request.veCu?.maVe || ''}</strong></p>
          <p>Lý do: ${request.ghiChuXuLy}</p>
        `
      );
    }

    return res.redirect(
      `${getStaffExchangeBasePath(req)}?success=${encodeURIComponent(`Đã từ chối yêu cầu ${request.maYeuCau}.`)}`
    );
  } catch (error) {
    return next(error);
  }
};
