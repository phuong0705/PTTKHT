const bcrypt = require('bcryptjs');

const ChiTietCombo = require('../models/ChiTietCombo');
const Combo = require('../models/Combo');
const DatGhe = require('../models/DatGhe');
const DonDatVe = require('../models/DonDatVe');
const Ghe = require('../models/Ghe');
const KhachHang = require('../models/KhachHang');
const NhanVien = require('../models/NhanVien');
const Phim = require('../models/Phim');
const PhongChieu = require('../models/PhongChieu');
const SuatChieu = require('../models/SuatChieu');
const ThanhToan = require('../models/ThanhToan');
const TaiKhoanNguoiDung = require('../models/TaiKhoanNguoiDung');
const VaiTro = require('../models/VaiTro');
const Ve = require('../models/Ve');
const Voucher = require('../models/Voucher');
const Quyen = require('../models/Quyen');
const YeuCauHuyHoan = require('../models/YeuCauHuyHoan');

const SALT_ROUNDS = 10;

const movieStatusLabels = {
  sap_chieu: 'Sắp chiếu',
  dang_chieu: 'Đang chiếu',
  ngung_chieu: 'Ngừng chiếu'
};

const roomTypeLabels = {
  '2D': '2D',
  '3D': '3D',
  IMAX: 'IMAX',
  VIP: 'VIP'
};

const seatTypeLabels = {
  thuong: 'Thường',
  vip: 'VIP',
  doi: 'Đôi'
};

const seatStatusLabels = {
  hoat_dong: 'Hoạt động',
  bao_tri: 'Bảo trì',
  ngung_su_dung: 'Ngừng sử dụng'
};

const showtimeStatusLabels = {
  sap_chieu: 'Sắp chiếu',
  dang_chieu: 'Đang chiếu',
  da_chieu: 'Đã chiếu',
  da_huy: 'Đã hủy'
};

const comboStatusLabels = {
  dang_ban: 'Đang bán',
  tam_ngung: 'Tạm ngừng',
  het_hang: 'Hết hàng'
};

const voucherStatusLabels = {
  hoat_dong: 'Hoạt động',
  tam_ngung: 'Tạm ngừng',
  het_han: 'Hết hạn'
};

const refundRequestStatusLabels = {
  cho_duyet: 'Chờ duyệt',
  da_duyet: 'Đã duyệt',
  tu_choi: 'Từ chối'
};

const refundRequestTypeLabels = {
  huy_ve: 'Hủy vé',
  hoan_tien: 'Hoàn tiền'
};

const orderStatusLabels = {
  dang_giu: 'Đang giữ',
  cho_thanh_toan: 'Chờ thanh toán',
  da_thanh_toan: 'Đã thanh toán',
  da_huy: 'Đã hủy',
  hoan_tien: 'Hoàn tiền'
};

const adminLinks = [
  { href: '/admin', label: 'Tổng quan', key: 'dashboard' },
  { href: '/admin/phim', label: 'Phim', key: 'phim' },
  { href: '/admin/phong-chieu', label: 'Phòng chiếu', key: 'phong-chieu' },
  { href: '/admin/suat-chieu', label: 'Suất chiếu', key: 'suat-chieu' },
  { href: '/admin/combo', label: 'Combo', key: 'combo' },
  { href: '/admin/voucher', label: 'Voucher', key: 'voucher' },
  { href: '/admin/doi-ve', label: 'Đổi vé', key: 'doi-ve' },
  { href: '/admin/duyet-hoan-tien', label: 'Hủy/hoàn tiền', key: 'duyet-hoan-tien' },
  { href: '/admin/tai-khoan', label: 'Tài khoản', key: 'tai-khoan' },
  { href: '/admin/nhan-vien', label: 'Nhân viên', key: 'nhan-vien' },
  { href: '/admin/khach-hang', label: 'Khách hàng', key: 'khach-hang' },
  { href: '/admin/vai-tro', label: 'Vai trò', key: 'vai-tro' },
  { href: '/admin/quyen', label: 'Quyền', key: 'quyen' },
  { href: '/admin/bao-cao', label: 'Báo cáo', key: 'bao-cao' }
];

exports.adminLinks = adminLinks;

const trim = (value) => String(value || '').trim();
const upper = (value) => trim(value).toUpperCase();
const toNumber = (value, fallback = 0) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
};

const generateCode = (prefix) => {
  const randomSuffix = Math.floor(Math.random() * 1000000).toString().padStart(6, '0');
  return `${prefix}${randomSuffix}`;
};

const redirectWithSuccess = (res, path, message) => {
  const separator = path.includes('?') ? '&' : '?';
  return res.redirect(`${path}${separator}success=${encodeURIComponent(message)}`);
};

const roomSeatMapPath = (roomId, seatId = null) => {
  const params = new URLSearchParams();

  if (roomId) {
    params.set('room', roomId.toString());
  }

  if (seatId) {
    params.set('seat', seatId.toString());
  }

  const query = params.toString();
  return query ? `/admin/phong-chieu?${query}` : '/admin/phong-chieu';
};

const duplicateMessage = (entityName) => `${entityName} đã tồn tại hoặc trùng mã trong hệ thống.`;

const getErrorMessage = (error, fallback) => {
  if (error?.code === 11000) {
    return fallback;
  }

  return error?.message || 'Không thể thực hiện thao tác.';
};

const formatDateInput = (value) => {
  if (!value) {
    return '';
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return '';
  }

  return date.toISOString().slice(0, 10);
};

const parseDateOnly = (value) => {
  const rawValue = trim(value);

  if (!rawValue) {
    return null;
  }

  const date = new Date(`${rawValue}T00:00:00.000Z`);

  if (Number.isNaN(date.getTime())) {
    return null;
  }

  return date;
};

const parseDateEndOfDay = (value) => {
  const rawValue = trim(value);

  if (!rawValue) {
    return null;
  }

  const date = new Date(`${rawValue}T23:59:59.000Z`);

  if (Number.isNaN(date.getTime())) {
    return null;
  }

  return date;
};

const timeToMinutes = (value) => {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(trim(value));

  if (!match) {
    return null;
  }

  return Number(match[1]) * 60 + Number(match[2]);
};

const nextDay = (date) => {
  const value = new Date(date);
  value.setUTCDate(value.getUTCDate() + 1);
  return value;
};

const renderAdmin = (res, view, options = {}) =>
  res.status(options.status || 200).render(`admin/${view}`, {
    title: options.title,
    activeAdminPage: options.activeAdminPage || view,
    adminLinks,
    error: options.error || null,
    success: options.success || null,
    values: options.values || {},
    formatDateInput,
    movieStatusLabels,
    roomTypeLabels,
    seatTypeLabels,
    seatStatusLabels,
    showtimeStatusLabels,
    comboStatusLabels,
    voucherStatusLabels,
    data: options.data || {},
    ...options.data
  });

const refreshRoomSeatCount = async (roomId) => {
  const count = await Ghe.countDocuments({ phongChieu: roomId });
  await PhongChieu.findByIdAndUpdate(roomId, { soLuongGhe: Math.max(count, 1) });
};

const buildMoviePayload = (body) => ({
  maPhim: upper(body.maPhim) || generateCode('P'),
  tenPhim: trim(body.tenPhim),
  theLoai: trim(body.theLoai),
  thoiLuong: toNumber(body.thoiLuong),
  gioiHanDoTuoi: toNumber(body.gioiHanDoTuoi),
  moTa: trim(body.moTa),
  trangThaiCongChieu: trim(body.trangThaiCongChieu) || 'sap_chieu',
  banner: trim(body.banner),
  poster: trim(body.poster)
});

const getUploadedMovieImagePath = (req, fieldName, folderName) => {
  const file = req.files?.[fieldName]?.[0];
  return file ? `/images/${folderName}/${file.filename}` : null;
};

const getUploadedComboImagePath = (req) => {
  const file = req.files?.hinhAnhFile?.[0];
  return file ? `/images/combos/${file.filename}` : null;
};

const buildRoomPayload = (body) => ({
  maPhong: upper(body.maPhong) || generateCode('PC'),
  tenPhong: trim(body.tenPhong),
  loaiPhong: trim(body.loaiPhong) || '2D',
  soLuongGhe: Math.max(toNumber(body.soLuongGhe, 1), 1)
});

const buildSeatPayload = (body) => ({
  maGhe: upper(body.maGhe),
  phongChieu: trim(body.phongChieu),
  hangGhe: upper(body.hangGhe),
  soGhe: toNumber(body.soGhe),
  loaiGhe: trim(body.loaiGhe) || 'thuong',
  trangThai: trim(body.trangThai) || 'hoat_dong'
});

const buildShowtimePayload = (body) => ({
  maSuatChieu: upper(body.maSuatChieu) || generateCode('SC'),
  phim: trim(body.phim),
  phongChieu: trim(body.phongChieu),
  ngayChieu: parseDateOnly(body.ngayChieu),
  gioBatDau: trim(body.gioBatDau),
  gioKetThuc: trim(body.gioKetThuc),
  giaVe: toNumber(body.giaVe),
  trangThai: trim(body.trangThai) || 'sap_chieu'
});

const buildComboPayload = (body) => ({
  maCombo: upper(body.maCombo) || generateCode('CB'),
  tenCombo: trim(body.tenCombo),
  moTa: trim(body.moTa),
  hinhAnh: trim(body.hinhAnh),
  giaBan: toNumber(body.giaBan),
  soLuongConLai: toNumber(body.soLuongConLai),
  trangThai: trim(body.trangThai) || 'dang_ban'
});

const buildVoucherPayload = (body) => ({
  maVoucher: upper(body.maVoucher) || generateCode('VC'),
  moTa: trim(body.moTa),
  dieuKienApDung: trim(body.dieuKienApDung),
  giaTriGiam: toNumber(body.giaTriGiam),
  ngayHetHan: parseDateEndOfDay(body.ngayHetHan),
  trangThai: trim(body.trangThai) || 'hoat_dong',
  soLuotSuDung: toNumber(body.soLuotSuDung),
  soLuotDaDung: toNumber(body.soLuotDaDung)
});

const validateShowtimePayload = async (payload, excludeId = null) => {
  const startMinutes = timeToMinutes(payload.gioBatDau);
  const endMinutes = timeToMinutes(payload.gioKetThuc);

  if (!payload.ngayChieu) {
    return 'Vui lòng chọn ngày chiếu hợp lệ.';
  }

  if (startMinutes === null || endMinutes === null) {
    return 'Giờ bắt đầu và giờ kết thúc phải đúng định dạng HH:mm.';
  }

  if (startMinutes >= endMinutes) {
    return 'Giờ kết thúc phải lớn hơn giờ bắt đầu.';
  }

  if (payload.trangThai === 'da_huy') {
    return null;
  }

  const query = {
    phongChieu: payload.phongChieu,
    ngayChieu: {
      $gte: payload.ngayChieu,
      $lt: nextDay(payload.ngayChieu)
    },
    trangThai: { $ne: 'da_huy' }
  };

  if (excludeId) {
    query._id = { $ne: excludeId };
  }

  const showtimes = await SuatChieu.find(query).populate('phim').lean();
  const conflict = showtimes.find((showtime) => {
    const existingStart = timeToMinutes(showtime.gioBatDau);
    const existingEnd = timeToMinutes(showtime.gioKetThuc);
    return startMinutes < existingEnd && endMinutes > existingStart;
  });

  if (conflict) {
    return `Trùng lịch với suất ${conflict.maSuatChieu} (${conflict.gioBatDau} - ${conflict.gioKetThuc}).`;
  }

  return null;
};

const getMoviePageData = async () => ({
  items: await Phim.find().sort({ createdAt: -1 }).lean()
});

const getRoomPageData = async () => {
  const [rooms, seats] = await Promise.all([
    PhongChieu.find().sort({ maPhong: 1 }).lean(),
    Ghe.find().sort({ hangGhe: 1, soGhe: 1 }).lean()
  ]);

  const seatsByRoom = seats.reduce((map, seat) => {
    const roomId = seat.phongChieu?.toString();

    if (!roomId) {
      return map;
    }

    if (!map[roomId]) {
      map[roomId] = [];
    }

    map[roomId].push(seat);
    return map;
  }, {});

  return {
    items: rooms.map((room) => ({
      ...room,
      seats: seatsByRoom[room._id.toString()] || []
    }))
  };
};

const getSeatPageData = async () => ({
  items: await Ghe.find().populate('phongChieu').sort({ createdAt: -1 }).lean(),
  rooms: await PhongChieu.find().sort({ maPhong: 1 }).lean()
});

const getShowtimePageData = async () => ({
  items: await SuatChieu.find()
    .populate('phim')
    .populate('phongChieu')
    .sort({ ngayChieu: -1, gioBatDau: 1 })
    .lean(),
  movies: await Phim.find().sort({ tenPhim: 1 }).lean(),
  rooms: await PhongChieu.find().sort({ maPhong: 1 }).lean()
});

const getComboPageData = async () => ({
  items: await Combo.find().sort({ createdAt: -1 }).lean()
});

const getVoucherPageData = async () => ({
  items: await Voucher.find().sort({ createdAt: -1 }).lean()
});

exports.dashboard = async (req, res, next) => {
  try {
    let matchStage = { trangThai: 'da_thanh_toan' };
    let refundMatch = { trangThai: 'cho_duyet' };
    let ticketMatch = { trangThaiThanhToan: 'da_thanh_toan' };
    let orderMatch = {};

    const thang = trim(req.query.thang); // Format: YYYY-MM
    let startDate = null;
    let endDate = null;

    if (thang) {
      const [year, month] = thang.split('-');
      if (year && month) {
        startDate = new Date(year, parseInt(month) - 1, 1);
        endDate = new Date(year, parseInt(month), 0, 23, 59, 59, 999);
        
        const dateFilter = { $gte: startDate, $lte: endDate };
        matchStage.thoiGianDat = dateFilter;
        refundMatch.thoiGianYeuCau = dateFilter;
        ticketMatch.thoiGianTao = dateFilter; // Assuming ticket has thoiGianTao
        orderMatch.thoiGianDat = dateFilter;
      }
    }

    const [totalMovies, totalOrders, revenueResult, soldTickets, pendingRefunds] = await Promise.all([
      Phim.countDocuments(), // Tổng số phim không ảnh hưởng bởi tháng
      DonDatVe.countDocuments(orderMatch),
      DonDatVe.aggregate([
        { $match: matchStage },
        { $group: { _id: null, total: { $sum: '$tongTien' } } }
      ]),
      Ve.countDocuments(ticketMatch),
      YeuCauHuyHoan.countDocuments(refundMatch)
    ]);

    return renderAdmin(res, 'dashboard', {
      title: 'Admin dashboard',
      data: {
        stats: {
          totalMovies,
          totalOrders,
          totalRevenue: revenueResult[0]?.total || 0,
          soldTickets,
          pendingRefunds
        },
        filters: { thang }
      }
    });
  } catch (error) {
    return next(error);
  }
};

exports.listMovies = async (req, res, next) => {
  try {
    return renderAdmin(res, 'phim', {
      title: 'Quản lý phim',
      success: req.query.success,
      data: await getMoviePageData()
    });
  } catch (error) {
    return next(error);
  }
};

exports.createMovie = async (req, res, next) => {
  const values = buildMoviePayload(req.body);

  const bannerPath = getUploadedMovieImagePath(req, 'bannerFile', 'banner');
  const posterPath = getUploadedMovieImagePath(req, 'posterFile', 'posters');

  if (bannerPath) {
    values.banner = bannerPath;
  }

  if (posterPath) {
    values.poster = posterPath;
  }

  try {
    await Phim.create(values);
    return redirectWithSuccess(res, '/admin/phim', 'Đã thêm phim mới.');
  } catch (error) {
    return renderAdmin(res, 'phim', {
      title: 'Quản lý phim',
      status: 400,
      error: getErrorMessage(error, duplicateMessage('Phim')),
      values,
      data: await getMoviePageData()
    });
  }
};

exports.updateMovie = async (req, res, next) => {
  const values = buildMoviePayload(req.body);

  const bannerPath = getUploadedMovieImagePath(req, 'bannerFile', 'banner');
  const posterPath = getUploadedMovieImagePath(req, 'posterFile', 'posters');

  if (bannerPath) {
    values.banner = bannerPath;
  }

  if (posterPath) {
    values.poster = posterPath;
  }

  try {
    await Phim.findByIdAndUpdate(req.params.id, values, { runValidators: true });
    return redirectWithSuccess(res, '/admin/phim', 'Đã cập nhật phim.');
  } catch (error) {
    return renderAdmin(res, 'phim', {
      title: 'Quản lý phim',
      status: 400,
      error: getErrorMessage(error, duplicateMessage('Phim')),
      values,
      data: await getMoviePageData()
    });
  }
};

exports.deleteMovie = async (req, res, next) => {
  try {
    await Phim.findByIdAndDelete(req.params.id);
    return redirectWithSuccess(res, '/admin/phim', 'Đã xóa phim.');
  } catch (error) {
    return next(error);
  }
};

exports.listRooms = async (req, res, next) => {
  try {
    return renderAdmin(res, 'phong-chieu', {
      title: 'Quản lý phòng chiếu',
      success: req.query.success,
      data: await getRoomPageData()
    });
  } catch (error) {
    return next(error);
  }
};

exports.createRoom = async (req, res, next) => {
  const values = buildRoomPayload(req.body);

  try {
    await PhongChieu.create(values);
    return redirectWithSuccess(res, '/admin/phong-chieu', 'Đã thêm phòng chiếu.');
  } catch (error) {
    return renderAdmin(res, 'phong-chieu', {
      title: 'Quản lý phòng chiếu',
      status: 400,
      error: getErrorMessage(error, duplicateMessage('Phòng chiếu')),
      values,
      data: await getRoomPageData()
    });
  }
};

exports.updateRoom = async (req, res, next) => {
  const values = buildRoomPayload(req.body);

  try {
    await PhongChieu.findByIdAndUpdate(req.params.id, values, { runValidators: true });
    return redirectWithSuccess(res, '/admin/phong-chieu', 'Đã cập nhật phòng chiếu.');
  } catch (error) {
    return renderAdmin(res, 'phong-chieu', {
      title: 'Quản lý phòng chiếu',
      status: 400,
      error: getErrorMessage(error, duplicateMessage('Phòng chiếu')),
      values,
      data: await getRoomPageData()
    });
  }
};

exports.deleteRoom = async (req, res, next) => {
  try {
    await PhongChieu.findByIdAndDelete(req.params.id);
    return redirectWithSuccess(res, '/admin/phong-chieu', 'Đã xóa phòng chiếu.');
  } catch (error) {
    return next(error);
  }
};

exports.listSeats = async (req, res, next) => {
  try {
    return res.redirect('/admin/phong-chieu');
  } catch (error) {
    return next(error);
  }
};

exports.createSeat = async (req, res, next) => {
  const values = buildSeatPayload(req.body);

  try {
    if (!values.maGhe) {
      const room = await PhongChieu.findById(values.phongChieu).lean();

      if (!room) {
        throw new Error('Phòng chiếu không hợp lệ.');
      }

      values.maGhe = `${room.maPhong}-${values.hangGhe}${values.soGhe}`;
    }

    const seat = await Ghe.create(values);
    await refreshRoomSeatCount(values.phongChieu);
    return redirectWithSuccess(res, roomSeatMapPath(values.phongChieu, seat._id), 'Đã thêm ghế.');
  } catch (error) {
    return renderAdmin(res, 'phong-chieu', {
      title: 'Quản lý phòng chiếu',
      activeAdminPage: 'phong-chieu',
      status: 400,
      error: getErrorMessage(error, duplicateMessage('Ghế')),
      values,
      data: await getRoomPageData()
    });
  }
};

exports.updateSeat = async (req, res, next) => {
  const values = buildSeatPayload(req.body);

  try {
    const oldSeat = await Ghe.findById(req.params.id).lean();
    await Ghe.findByIdAndUpdate(req.params.id, values, { runValidators: true });
    await refreshRoomSeatCount(values.phongChieu);

    if (oldSeat && oldSeat.phongChieu.toString() !== values.phongChieu) {
      await refreshRoomSeatCount(oldSeat.phongChieu);
    }

    return redirectWithSuccess(res, roomSeatMapPath(values.phongChieu, req.params.id), 'Đã cập nhật ghế.');
  } catch (error) {
    return renderAdmin(res, 'phong-chieu', {
      title: 'Quản lý phòng chiếu',
      activeAdminPage: 'phong-chieu',
      status: 400,
      error: getErrorMessage(error, duplicateMessage('Ghế')),
      values,
      data: await getRoomPageData()
    });
  }
};

exports.deleteSeat = async (req, res, next) => {
  try {
    const seat = await Ghe.findByIdAndDelete(req.params.id).lean();

    if (seat) {
      await refreshRoomSeatCount(seat.phongChieu);
    }

    return redirectWithSuccess(res, roomSeatMapPath(seat?.phongChieu), 'Đã xóa ghế.');
  } catch (error) {
    return next(error);
  }
};

exports.autoCreateSeats = async (req, res, next) => {
  const values = {
    phongChieu: trim(req.body.phongChieu),
    hangGhe: trim(req.body.hangGhe),
    soGheMoiHang: toNumber(req.body.soGheMoiHang),
    loaiGhe: trim(req.body.loaiGhe) || 'thuong'
  };

  try {
    const room = await PhongChieu.findById(values.phongChieu).lean();

    if (!room) {
      throw new Error('Phòng chiếu không hợp lệ.');
    }

    const rows = [
      ...new Set(
        values.hangGhe
          .split(/[\s,;]+/)
          .map((row) => row.trim().toUpperCase())
          .filter(Boolean)
      )
    ];

    if (!rows.length || values.soGheMoiHang <= 0) {
      throw new Error('Vui lòng nhập danh sách hàng ghế và số ghế mỗi hàng hợp lệ.');
    }

    const seatsToCreate = [];
    let skipped = 0;

    for (const row of rows) {
      for (let seatNumber = 1; seatNumber <= values.soGheMoiHang; seatNumber += 1) {
        const exists = await Ghe.exists({
          phongChieu: room._id,
          hangGhe: row,
          soGhe: seatNumber
        });

        if (exists) {
          skipped += 1;
          continue;
        }

        seatsToCreate.push({
          maGhe: `${room.maPhong}-${row}${seatNumber}`,
          phongChieu: room._id,
          hangGhe: row,
          soGhe: seatNumber,
          loaiGhe: values.loaiGhe,
          trangThai: 'hoat_dong'
        });
      }
    }

    if (seatsToCreate.length) {
      await Ghe.insertMany(seatsToCreate);
    }

    await refreshRoomSeatCount(room._id);

    return redirectWithSuccess(
      res,
      roomSeatMapPath(room._id),
      `Đã tạo ${seatsToCreate.length} ghế tự động${skipped ? `, bỏ qua ${skipped} ghế đã tồn tại` : ''}.`
    );
  } catch (error) {
    return renderAdmin(res, 'phong-chieu', {
      title: 'Quản lý phòng chiếu',
      activeAdminPage: 'phong-chieu',
      status: 400,
      error: getErrorMessage(error, duplicateMessage('Ghế')),
      values,
      data: await getRoomPageData()
    });
  }
};

exports.listShowtimes = async (req, res, next) => {
  try {
    return renderAdmin(res, 'suat-chieu', {
      title: 'Quản lý suất chiếu',
      success: req.query.success,
      data: await getShowtimePageData()
    });
  } catch (error) {
    return next(error);
  }
};

exports.createShowtime = async (req, res, next) => {
  const values = buildShowtimePayload(req.body);

  try {
    const conflictMessage = await validateShowtimePayload(values);

    if (conflictMessage) {
      throw new Error(conflictMessage);
    }

    await SuatChieu.create(values);
    return redirectWithSuccess(res, '/admin/suat-chieu', 'Đã thêm suất chiếu.');
  } catch (error) {
    return renderAdmin(res, 'suat-chieu', {
      title: 'Quản lý suất chiếu',
      status: 400,
      error: getErrorMessage(error, duplicateMessage('Suất chiếu')),
      values: req.body,
      data: await getShowtimePageData()
    });
  }
};

exports.updateShowtime = async (req, res, next) => {
  const values = buildShowtimePayload(req.body);

  try {
    const conflictMessage = await validateShowtimePayload(values, req.params.id);

    if (conflictMessage) {
      throw new Error(conflictMessage);
    }

    await SuatChieu.findByIdAndUpdate(req.params.id, values, { runValidators: true });
    return redirectWithSuccess(res, '/admin/suat-chieu', 'Đã cập nhật suất chiếu.');
  } catch (error) {
    return renderAdmin(res, 'suat-chieu', {
      title: 'Quản lý suất chiếu',
      status: 400,
      error: getErrorMessage(error, duplicateMessage('Suất chiếu')),
      values: req.body,
      data: await getShowtimePageData()
    });
  }
};

exports.deleteShowtime = async (req, res, next) => {
  try {
    await SuatChieu.findByIdAndDelete(req.params.id);
    return redirectWithSuccess(res, '/admin/suat-chieu', 'Đã xóa suất chiếu.');
  } catch (error) {
    return next(error);
  }
};

exports.listCombos = async (req, res, next) => {
  try {
    return renderAdmin(res, 'combo', {
      title: 'Quản lý combo',
      success: req.query.success,
      data: await getComboPageData()
    });
  } catch (error) {
    return next(error);
  }
};

exports.createCombo = async (req, res, next) => {
  const values = buildComboPayload(req.body);
  const imagePath = getUploadedComboImagePath(req);

  if (imagePath) {
    values.hinhAnh = imagePath;
  }

  try {
    await Combo.create(values);
    return redirectWithSuccess(res, '/admin/combo', 'Đã thêm combo.');
  } catch (error) {
    return renderAdmin(res, 'combo', {
      title: 'Quản lý combo',
      status: 400,
      error: getErrorMessage(error, duplicateMessage('Combo')),
      values,
      data: await getComboPageData()
    });
  }
};

exports.updateCombo = async (req, res, next) => {
  const values = buildComboPayload(req.body);
  const imagePath = getUploadedComboImagePath(req);

  if (imagePath) {
    values.hinhAnh = imagePath;
  }

  try {
    await Combo.findByIdAndUpdate(req.params.id, values, { runValidators: true });
    return redirectWithSuccess(res, '/admin/combo', 'Đã cập nhật combo.');
  } catch (error) {
    return renderAdmin(res, 'combo', {
      title: 'Quản lý combo',
      status: 400,
      error: getErrorMessage(error, duplicateMessage('Combo')),
      values,
      data: await getComboPageData()
    });
  }
};

exports.deleteCombo = async (req, res, next) => {
  try {
    await Combo.findByIdAndDelete(req.params.id);
    return redirectWithSuccess(res, '/admin/combo', 'Đã xóa combo.');
  } catch (error) {
    return next(error);
  }
};

exports.listVouchers = async (req, res, next) => {
  try {
    return renderAdmin(res, 'voucher', {
      title: 'Quản lý voucher',
      success: req.query.success,
      data: await getVoucherPageData()
    });
  } catch (error) {
    return next(error);
  }
};

exports.createVoucher = async (req, res, next) => {
  const values = buildVoucherPayload(req.body);

  try {
    await Voucher.create(values);
    return redirectWithSuccess(res, '/admin/voucher', 'Đã thêm voucher.');
  } catch (error) {
    return renderAdmin(res, 'voucher', {
      title: 'Quản lý voucher',
      status: 400,
      error: getErrorMessage(error, duplicateMessage('Voucher')),
      values: req.body,
      data: await getVoucherPageData()
    });
  }
};

exports.updateVoucher = async (req, res, next) => {
  const values = buildVoucherPayload(req.body);

  try {
    await Voucher.findByIdAndUpdate(req.params.id, values, { runValidators: true });
    return redirectWithSuccess(res, '/admin/voucher', 'Đã cập nhật voucher.');
  } catch (error) {
    return renderAdmin(res, 'voucher', {
      title: 'Quản lý voucher',
      status: 400,
      error: getErrorMessage(error, duplicateMessage('Voucher')),
      values: req.body,
      data: await getVoucherPageData()
    });
  }
};

exports.deleteVoucher = async (req, res, next) => {
  try {
    await Voucher.findByIdAndDelete(req.params.id);
    return redirectWithSuccess(res, '/admin/voucher', 'Đã xóa voucher.');
  } catch (error) {
    return next(error);
  }
};

const createCode = (prefix, index = 0) => {
  const random = Math.floor(Math.random() * 1000)
    .toString()
    .padStart(3, '0');
  return `${prefix}${Date.now()}${index}${random}`;
};

const getRefundPageData = async (filterStatus) => {
  const query = {};

  if (filterStatus && ['cho_duyet', 'da_duyet', 'tu_choi'].includes(filterStatus)) {
    query.trangThai = filterStatus;
  }

  const items = await YeuCauHuyHoan.find(query)
    .populate({
      path: 'donDatVe',
      populate: { path: 'voucher' }
    })
    .populate('khachHang')
    .populate({
      path: 'nhanVienXuLy',
      populate: { path: 'taiKhoan' }
    })
    .sort({ thoiGianYeuCau: -1 })
    .lean();

  return {
    items: items.map((item) => ({
      ...item,
      trangThaiLabel: refundRequestStatusLabels[item.trangThai] || item.trangThai,
      loaiYeuCauLabel: refundRequestTypeLabels[item.loaiYeuCau] || item.loaiYeuCau,
      donDatVeTrangThaiLabel: item.donDatVe
        ? orderStatusLabels[item.donDatVe.trangThai] || item.donDatVe.trangThai
        : ''
    }))
  };
};

exports.listRefundRequests = async (req, res, next) => {
  try {
    return renderAdmin(res, 'duyet-hoan-tien', {
      title: 'Duyệt hủy/hoàn tiền',
      success: req.query.success,
      data: {
        ...(await getRefundPageData(req.query.trangThai)),
        filterStatus: req.query.trangThai || '',
        refundRequestStatusLabels,
        refundRequestTypeLabels,
        orderStatusLabels
      }
    });
  } catch (error) {
    return next(error);
  }
};

exports.approveRefundRequest = async (req, res, next) => {
  try {
    const requestId = req.params.id;
    const ghiChuXuLy = trim(req.body.ghiChuXuLy);

    const yeuCau = await YeuCauHuyHoan.findById(requestId).populate('donDatVe');

    if (!yeuCau) {
      return renderAdmin(res, 'duyet-hoan-tien', {
        title: 'Duyệt hủy/hoàn tiền',
        status: 404,
        error: 'Không tìm thấy yêu cầu.',
        data: {
          ...(await getRefundPageData(req.query.trangThai)),
          filterStatus: '',
          refundRequestStatusLabels,
          refundRequestTypeLabels,
          orderStatusLabels
        }
      });
    }

    if (yeuCau.trangThai !== 'cho_duyet') {
      return redirectWithSuccess(
        res,
        '/admin/duyet-hoan-tien',
        'Yêu cầu này đã được xử lý trước đó.'
      );
    }

    // Find employee linked to current session
    let nhanVienId = null;
    if (req.session.account?.id) {
      const nv = await NhanVien.findOne({ taiKhoan: req.session.account.id });
      if (nv) nhanVienId = nv._id;
    }

    // 1. Update YeuCauHuyHoan
    yeuCau.trangThai = 'da_duyet';
    yeuCau.nhanVienXuLy = nhanVienId;
    yeuCau.ghiChuXuLy = ghiChuXuLy || 'Đã duyệt hoàn tiền.';
    await yeuCau.save();

    const donDatVeId = yeuCau.donDatVe._id;
    const donDatVe = yeuCau.donDatVe;

    // 2. Update DonDatVe status
    await DonDatVe.findByIdAndUpdate(donDatVeId, { trangThai: 'hoan_tien' });

    // 3. Update all Ve belonging to this order
    await Ve.updateMany(
      { donDatVe: donDatVeId },
      {
        trangThaiThanhToan: 'hoan_tien',
        trangThaiSuDung: 'da_huy'
      }
    );

    // 4. Update all DatGhe belonging to this order
    await DatGhe.updateMany(
      { donDatVe: donDatVeId },
      { trangThaiGhe: 'da_huy' }
    );

    // 5. Create refund ThanhToan record
    await ThanhToan.create({
      maGiaoDich: createCode('GD'),
      donDatVe: donDatVeId,
      phuongThuc: 'hoan_tien',
      soTien: Number(donDatVe.tongTien || 0),
      thoiGian: new Date(),
      trangThai: 'hoan_tien',
      ghiChu: `Hoàn tiền theo yêu cầu ${yeuCau.maYeuCau}. ${ghiChuXuLy || ''}`
    });

    // 6. Restore combo stock if order had combos
    const comboDetails = await ChiTietCombo.find({ donDatVe: donDatVeId }).lean();
    for (const detail of comboDetails) {
      await Combo.updateOne(
        { _id: detail.combo },
        { $inc: { soLuongConLai: detail.soLuong } }
      );
    }

    // 7. Restore voucher usage count if order used a voucher
    if (donDatVe.voucher) {
      await Voucher.updateOne(
        { _id: donDatVe.voucher, soLuotDaDung: { $gt: 0 } },
        { $inc: { soLuotDaDung: -1 } }
      );
    }

    // Gửi email thông báo cho khách hàng
    const khachHang = await KhachHang.findById(yeuCau.khachHang);
    if (khachHang && khachHang.email) {
      const { sendEmail } = require('../utils/email');
      const emailContent = `
        <h2>Thông báo hoàn tiền đơn vé</h2>
        <p>Xin chào ${khachHang.hoTen},</p>
        <p>Yêu cầu hoàn tiền của bạn (Mã: <strong>${yeuCau.maYeuCau}</strong>) đã được duyệt.</p>
        <p>Số tiền <strong>${Number(donDatVe.tongTien || 0).toLocaleString('vi-VN')} VND</strong> của đơn <strong>${donDatVe.maDatVe}</strong> sẽ được hoàn lại qua phương thức bạn đã dùng để thanh toán.</p>
        <p>Ghi chú từ nhân viên: ${ghiChuXuLy || 'Không có'}</p>
        <p>Cảm ơn bạn đã sử dụng dịch vụ của chúng tôi!</p>
      `;
      sendEmail(khachHang.email, 'Đã duyệt yêu cầu hoàn tiền - Rạp Chiếu Phim', emailContent);
    }

    return redirectWithSuccess(
      res,
      '/admin/duyet-hoan-tien',
      `Đã duyệt hoàn tiền cho yêu cầu ${yeuCau.maYeuCau}. Đơn ${donDatVe.maDatVe} đã được hoàn tiền ${Number(donDatVe.tongTien || 0).toLocaleString('vi-VN')} VND.`
    );
  } catch (error) {
    return next(error);
  }
};

exports.rejectRefundRequest = async (req, res, next) => {
  try {
    const requestId = req.params.id;
    const ghiChuXuLy = trim(req.body.ghiChuXuLy);

    const yeuCau = await YeuCauHuyHoan.findById(requestId);

    if (!yeuCau) {
      return renderAdmin(res, 'duyet-hoan-tien', {
        title: 'Duyệt hủy/hoàn tiền',
        status: 404,
        error: 'Không tìm thấy yêu cầu.',
        data: {
          ...(await getRefundPageData(req.query.trangThai)),
          filterStatus: '',
          refundRequestStatusLabels,
          refundRequestTypeLabels,
          orderStatusLabels
        }
      });
    }

    if (yeuCau.trangThai !== 'cho_duyet') {
      return redirectWithSuccess(
        res,
        '/admin/duyet-hoan-tien',
        'Yêu cầu này đã được xử lý trước đó.'
      );
    }

    let nhanVienId = null;
    if (req.session.account?.id) {
      const nv = await NhanVien.findOne({ taiKhoan: req.session.account.id });
      if (nv) nhanVienId = nv._id;
    }

    yeuCau.trangThai = 'tu_choi';
    yeuCau.nhanVienXuLy = nhanVienId;
    yeuCau.ghiChuXuLy = ghiChuXuLy || 'Yêu cầu đã bị từ chối.';
    await yeuCau.save();

    // Gửi email thông báo cho khách hàng
    const khachHang = await KhachHang.findById(yeuCau.khachHang);
    if (khachHang && khachHang.email) {
      const { sendEmail } = require('../utils/email');
      const emailContent = `
        <h2>Thông báo từ chối hoàn tiền</h2>
        <p>Xin chào ${khachHang.hoTen},</p>
        <p>Yêu cầu hoàn tiền của bạn (Mã: <strong>${yeuCau.maYeuCau}</strong>) đã bị từ chối.</p>
        <p>Ghi chú từ nhân viên: <strong>${ghiChuXuLy || 'Không có lý do cụ thể'}</strong></p>
        <p>Vé của bạn vẫn giữ nguyên giá trị sử dụng. Nếu có thắc mắc, vui lòng liên hệ bộ phận CSKH của Rạp Chiếu Phim.</p>
      `;
      sendEmail(khachHang.email, 'Từ chối yêu cầu hoàn tiền - Rạp Chiếu Phim', emailContent);
    }

    return redirectWithSuccess(
      res,
      '/admin/duyet-hoan-tien',
      `Đã từ chối yêu cầu ${yeuCau.maYeuCau}.`
    );
  } catch (error) {
    return next(error);
  }
};

const accountStatusLabels = {
  hoat_dong: 'Hoạt động',
  tam_khoa: 'Tạm khóa',
  vo_hieu_hoa: 'Vô hiệu hóa'
};

const memberRankLabels = {
  thuong: 'Thường',
  bac: 'Bạc',
  vang: 'Vàng',
  kim_cuong: 'Kim cương'
};

// ===================== PHASE 2: CRUD TÀI KHOẢN =====================

const getAccountPageData = async () => ({
  items: await TaiKhoanNguoiDung.find().populate('vaiTro').sort({ createdAt: -1 }).lean(),
  roles: await VaiTro.find().sort({ tenVaiTro: 1 }).lean()
});

exports.listAccounts = async (req, res, next) => {
  try {
    return renderAdmin(res, 'tai-khoan', {
      title: 'Quản lý tài khoản',
      success: req.query.success,
      data: { ...(await getAccountPageData()), accountStatusLabels }
    });
  } catch (error) {
    return next(error);
  }
};

exports.createAccount = async (req, res, next) => {
  const values = {
    tenDangNhap: trim(req.body.tenDangNhap).toLowerCase(),
    vaiTro: trim(req.body.vaiTro),
    trangThai: trim(req.body.trangThai) || 'hoat_dong'
  };
  const matKhau = String(req.body.matKhau || '');

  try {
    if (!values.tenDangNhap || values.tenDangNhap.length < 3) {
      throw new Error('Tên đăng nhập phải có ít nhất 3 ký tự.');
    }
    if (!matKhau || matKhau.length < 6) {
      throw new Error('Mật khẩu phải có ít nhất 6 ký tự.');
    }
    const matKhauHash = await bcrypt.hash(matKhau, SALT_ROUNDS);
    await TaiKhoanNguoiDung.create({ ...values, matKhauHash });
    return redirectWithSuccess(res, '/admin/tai-khoan', 'Đã thêm tài khoản mới.');
  } catch (error) {
    return renderAdmin(res, 'tai-khoan', {
      title: 'Quản lý tài khoản',
      status: 400,
      error: getErrorMessage(error, duplicateMessage('Tài khoản')),
      values,
      data: { ...(await getAccountPageData()), accountStatusLabels }
    });
  }
};

exports.updateAccount = async (req, res, next) => {
  const values = {
    trangThai: trim(req.body.trangThai) || 'hoat_dong',
    vaiTro: trim(req.body.vaiTro)
  };
  const matKhauMoi = String(req.body.matKhauMoi || '').trim();

  try {
    if (matKhauMoi) {
      if (matKhauMoi.length < 6) {
        throw new Error('Mật khẩu mới phải có ít nhất 6 ký tự.');
      }
      values.matKhauHash = await bcrypt.hash(matKhauMoi, SALT_ROUNDS);
    }
    await TaiKhoanNguoiDung.findByIdAndUpdate(req.params.id, values, { runValidators: true });
    return redirectWithSuccess(res, '/admin/tai-khoan', 'Đã cập nhật tài khoản.');
  } catch (error) {
    return renderAdmin(res, 'tai-khoan', {
      title: 'Quản lý tài khoản',
      status: 400,
      error: getErrorMessage(error, duplicateMessage('Tài khoản')),
      values,
      data: { ...(await getAccountPageData()), accountStatusLabels }
    });
  }
};

exports.deleteAccount = async (req, res, next) => {
  try {
    await TaiKhoanNguoiDung.findByIdAndDelete(req.params.id);
    return redirectWithSuccess(res, '/admin/tai-khoan', 'Đã xóa tài khoản.');
  } catch (error) {
    return next(error);
  }
};

// ===================== PHASE 2: CRUD NHÂN VIÊN =====================

const getEmployeePageData = async () => ({
  items: await NhanVien.find().populate('vaiTro').populate('taiKhoan').sort({ createdAt: -1 }).lean(),
  roles: await VaiTro.find().sort({ tenVaiTro: 1 }).lean(),
  accounts: await TaiKhoanNguoiDung.find().sort({ tenDangNhap: 1 }).lean()
});

exports.listEmployees = async (req, res, next) => {
  try {
    return renderAdmin(res, 'nhan-vien', {
      title: 'Quản lý nhân viên',
      success: req.query.success,
      data: await getEmployeePageData()
    });
  } catch (error) {
    return next(error);
  }
};

exports.createEmployee = async (req, res, next) => {
  const values = {
    maNV: upper(req.body.maNV) || generateCode('NV'),
    hoTen: trim(req.body.hoTen),
    email: trim(req.body.email).toLowerCase(),
    soDienThoai: trim(req.body.soDienThoai),
    vaiTro: trim(req.body.vaiTro),
    taiKhoan: trim(req.body.taiKhoan) || undefined
  };

  try {
    // If no account specified, auto-create one
    if (!values.taiKhoan) {
      const matKhau = String(req.body.matKhauMoi || '123456');
      const tenDangNhap = values.maNV.toLowerCase();
      const matKhauHash = await bcrypt.hash(matKhau, SALT_ROUNDS);
      const account = await TaiKhoanNguoiDung.create({
        tenDangNhap,
        matKhauHash,
        vaiTro: values.vaiTro,
        trangThai: 'hoat_dong'
      });
      values.taiKhoan = account._id;
    }

    await NhanVien.create(values);
    return redirectWithSuccess(res, '/admin/nhan-vien', 'Đã thêm nhân viên mới.');
  } catch (error) {
    return renderAdmin(res, 'nhan-vien', {
      title: 'Quản lý nhân viên',
      status: 400,
      error: getErrorMessage(error, duplicateMessage('Nhân viên')),
      values,
      data: await getEmployeePageData()
    });
  }
};

exports.updateEmployee = async (req, res, next) => {
  const values = {
    maNV: upper(req.body.maNV) || generateCode('NV'),
    hoTen: trim(req.body.hoTen),
    email: trim(req.body.email).toLowerCase(),
    soDienThoai: trim(req.body.soDienThoai),
    vaiTro: trim(req.body.vaiTro)
  };

  try {
    await NhanVien.findByIdAndUpdate(req.params.id, values, { runValidators: true });
    return redirectWithSuccess(res, '/admin/nhan-vien', 'Đã cập nhật nhân viên.');
  } catch (error) {
    return renderAdmin(res, 'nhan-vien', {
      title: 'Quản lý nhân viên',
      status: 400,
      error: getErrorMessage(error, duplicateMessage('Nhân viên')),
      values,
      data: await getEmployeePageData()
    });
  }
};

exports.deleteEmployee = async (req, res, next) => {
  try {
    await NhanVien.findByIdAndDelete(req.params.id);
    return redirectWithSuccess(res, '/admin/nhan-vien', 'Đã xóa nhân viên.');
  } catch (error) {
    return next(error);
  }
};

// ===================== PHASE 2: CRUD KHÁCH HÀNG =====================

const getCustomerPageData = async () => ({
  items: await KhachHang.find().populate('taiKhoan').sort({ createdAt: -1 }).lean()
});

exports.listCustomers = async (req, res, next) => {
  try {
    return renderAdmin(res, 'khach-hang', {
      title: 'Quản lý khách hàng',
      success: req.query.success,
      data: { ...(await getCustomerPageData()), memberRankLabels }
    });
  } catch (error) {
    return next(error);
  }
};

exports.createCustomer = async (req, res, next) => {
  const values = {
    maKH: upper(req.body.maKH) || generateCode('KH'),
    hoTen: trim(req.body.hoTen),
    email: trim(req.body.email).toLowerCase(),
    soDienThoai: trim(req.body.soDienThoai),
    laThanhVien: req.body.laThanhVien === 'true',
    diemThuong: toNumber(req.body.diemThuong),
    hangThanhVien: trim(req.body.hangThanhVien) || 'thuong'
  };

  try {
    await KhachHang.create(values);
    return redirectWithSuccess(res, '/admin/khach-hang', 'Đã thêm khách hàng mới.');
  } catch (error) {
    return renderAdmin(res, 'khach-hang', {
      title: 'Quản lý khách hàng',
      status: 400,
      error: getErrorMessage(error, duplicateMessage('Khách hàng')),
      values,
      data: { ...(await getCustomerPageData()), memberRankLabels }
    });
  }
};

exports.updateCustomer = async (req, res, next) => {
  const values = {
    maKH: upper(req.body.maKH) || generateCode('KH'),
    hoTen: trim(req.body.hoTen),
    email: trim(req.body.email).toLowerCase(),
    soDienThoai: trim(req.body.soDienThoai),
    laThanhVien: req.body.laThanhVien === 'true',
    diemThuong: toNumber(req.body.diemThuong),
    hangThanhVien: trim(req.body.hangThanhVien) || 'thuong'
  };

  try {
    await KhachHang.findByIdAndUpdate(req.params.id, values, { runValidators: true });
    return redirectWithSuccess(res, '/admin/khach-hang', 'Đã cập nhật khách hàng.');
  } catch (error) {
    return renderAdmin(res, 'khach-hang', {
      title: 'Quản lý khách hàng',
      status: 400,
      error: getErrorMessage(error, duplicateMessage('Khách hàng')),
      values,
      data: { ...(await getCustomerPageData()), memberRankLabels }
    });
  }
};

exports.deleteCustomer = async (req, res, next) => {
  try {
    await KhachHang.findByIdAndDelete(req.params.id);
    return redirectWithSuccess(res, '/admin/khach-hang', 'Đã xóa khách hàng.');
  } catch (error) {
    return next(error);
  }
};

// ===================== PHASE 2: CRUD VAI TRÒ =====================

const getRolePageData = async () => ({
  items: await VaiTro.find().populate('quyen').sort({ tenVaiTro: 1 }).lean(),
  allPermissions: await Quyen.find().sort({ tenQuyen: 1 }).lean()
});

exports.listRoles = async (req, res, next) => {
  try {
    return renderAdmin(res, 'vai-tro', {
      title: 'Quản lý vai trò',
      success: req.query.success,
      data: await getRolePageData()
    });
  } catch (error) {
    return next(error);
  }
};

exports.createRole = async (req, res, next) => {
  const quyenIds = Array.isArray(req.body.quyen) ? req.body.quyen : req.body.quyen ? [req.body.quyen] : [];
  const values = {
    maVaiTro: upper(req.body.maVaiTro) || generateCode('VT'),
    tenVaiTro: trim(req.body.tenVaiTro),
    moTa: trim(req.body.moTa),
    quyen: quyenIds
  };

  try {
    await VaiTro.create(values);
    return redirectWithSuccess(res, '/admin/vai-tro', 'Đã thêm vai trò mới.');
  } catch (error) {
    return renderAdmin(res, 'vai-tro', {
      title: 'Quản lý vai trò',
      status: 400,
      error: getErrorMessage(error, duplicateMessage('Vai trò')),
      values,
      data: await getRolePageData()
    });
  }
};

exports.updateRole = async (req, res, next) => {
  const quyenIds = Array.isArray(req.body.quyen) ? req.body.quyen : req.body.quyen ? [req.body.quyen] : [];
  const values = {
    maVaiTro: upper(req.body.maVaiTro) || generateCode('VT'),
    tenVaiTro: trim(req.body.tenVaiTro),
    moTa: trim(req.body.moTa),
    quyen: quyenIds
  };

  try {
    await VaiTro.findByIdAndUpdate(req.params.id, values, { runValidators: true });
    return redirectWithSuccess(res, '/admin/vai-tro', 'Đã cập nhật vai trò.');
  } catch (error) {
    return renderAdmin(res, 'vai-tro', {
      title: 'Quản lý vai trò',
      status: 400,
      error: getErrorMessage(error, duplicateMessage('Vai trò')),
      values,
      data: await getRolePageData()
    });
  }
};

exports.deleteRole = async (req, res, next) => {
  try {
    await VaiTro.findByIdAndDelete(req.params.id);
    return redirectWithSuccess(res, '/admin/vai-tro', 'Đã xóa vai trò.');
  } catch (error) {
    return next(error);
  }
};

// ===================== PHASE 2: CRUD QUYỀN =====================

const getPermissionPageData = async () => ({
  items: await Quyen.find().sort({ tenQuyen: 1 }).lean()
});

exports.listPermissions = async (req, res, next) => {
  try {
    return renderAdmin(res, 'quyen', {
      title: 'Quản lý quyền',
      success: req.query.success,
      data: await getPermissionPageData()
    });
  } catch (error) {
    return next(error);
  }
};

exports.createPermission = async (req, res, next) => {
  const values = {
    maQuyen: upper(req.body.maQuyen) || generateCode('Q'),
    tenQuyen: trim(req.body.tenQuyen),
    moTa: trim(req.body.moTa)
  };

  try {
    await Quyen.create(values);
    return redirectWithSuccess(res, '/admin/quyen', 'Đã thêm quyền mới.');
  } catch (error) {
    return renderAdmin(res, 'quyen', {
      title: 'Quản lý quyền',
      status: 400,
      error: getErrorMessage(error, duplicateMessage('Quyền')),
      values,
      data: await getPermissionPageData()
    });
  }
};

exports.updatePermission = async (req, res, next) => {
  const values = {
    maQuyen: upper(req.body.maQuyen) || generateCode('Q'),
    tenQuyen: trim(req.body.tenQuyen),
    moTa: trim(req.body.moTa)
  };

  try {
    await Quyen.findByIdAndUpdate(req.params.id, values, { runValidators: true });
    return redirectWithSuccess(res, '/admin/quyen', 'Đã cập nhật quyền.');
  } catch (error) {
    return renderAdmin(res, 'quyen', {
      title: 'Quản lý quyền',
      status: 400,
      error: getErrorMessage(error, duplicateMessage('Quyền')),
      values,
      data: await getPermissionPageData()
    });
  }
};

exports.deletePermission = async (req, res, next) => {
  try {
    await Quyen.findByIdAndDelete(req.params.id);
    return redirectWithSuccess(res, '/admin/quyen', 'Đã xóa quyền.');
  } catch (error) {
    return next(error);
  }
};

// ===================== PHASE 3: BÁO CÁO DOANH THU =====================

exports.showReport = async (req, res, next) => {
  try {
    const tuNgay = parseDateOnly(req.query.tuNgay);
    const denNgay = parseDateEndOfDay(req.query.denNgay);
    const phimId = trim(req.query.phimId);

    const matchStage = { trangThai: 'da_thanh_toan' };
    if (tuNgay) matchStage.thoiGianDat = { ...matchStage.thoiGianDat, $gte: tuNgay };
    if (denNgay) matchStage.thoiGianDat = { ...matchStage.thoiGianDat, $lte: denNgay };

    // Get all paid orders with filters
    let ordersQuery = DonDatVe.find(matchStage)
      .populate('khachHang')
      .populate('nhanVienLap')
      .populate('voucher')
      .sort({ thoiGianDat: -1 });
    const orders = await ordersQuery.lean();
    const orderIds = orders.map(o => o._id);

    // Get seat holds to find movie/showtime info
    const allSeatHolds = await DatGhe.find({ donDatVe: { $in: orderIds } })
      .populate({
        path: 'suatChieu',
        populate: [
          { path: 'phim' },
          { path: 'phongChieu' }
        ]
      })
      .lean();

    // Map order -> movie info
    const orderMovieMap = {};
    for (const sh of allSeatHolds) {
      const oid = sh.donDatVe.toString();
      if (!orderMovieMap[oid] && sh.suatChieu?.phim) {
        orderMovieMap[oid] = {
          phim: sh.suatChieu.phim,
          suatChieu: sh.suatChieu,
          phongChieu: sh.suatChieu.phongChieu
        };
      }
    }

    // Filter by movie if specified
    let filteredOrders = orders;
    if (phimId) {
      filteredOrders = orders.filter(o => {
        const info = orderMovieMap[o._id.toString()];
        return info && info.phim._id.toString() === phimId;
      });
    }

    // Enrich orders with movie info
    const enrichedOrders = filteredOrders.map(o => ({
      ...o,
      movieInfo: orderMovieMap[o._id.toString()] || null
    }));

    // Calculate summaries
    const tongDoanhThu = enrichedOrders.reduce((s, o) => s + Number(o.tongTien || 0), 0);
    const tongDon = enrichedOrders.length;

    // Revenue by movie
    const revenueByMovie = {};
    for (const o of enrichedOrders) {
      const movieName = o.movieInfo?.phim?.tenPhim || 'Không xác định';
      const movieId = o.movieInfo?.phim?._id?.toString() || 'unknown';
      if (!revenueByMovie[movieId]) {
        revenueByMovie[movieId] = { tenPhim: movieName, tongTien: 0, soDon: 0 };
      }
      revenueByMovie[movieId].tongTien += Number(o.tongTien || 0);
      revenueByMovie[movieId].soDon += 1;
    }

    // Revenue by date
    const revenueByDate = {};
    for (const o of enrichedOrders) {
      const dateKey = new Date(o.thoiGianDat).toLocaleDateString('vi-VN');
      if (!revenueByDate[dateKey]) {
        revenueByDate[dateKey] = { ngay: dateKey, tongTien: 0, soDon: 0 };
      }
      revenueByDate[dateKey].tongTien += Number(o.tongTien || 0);
      revenueByDate[dateKey].soDon += 1;
    }

    // Refund stats
    const refundMatch = { trangThai: 'hoan_tien' };
    if (tuNgay) refundMatch.thoiGianDat = { ...refundMatch.thoiGianDat, $gte: tuNgay };
    if (denNgay) refundMatch.thoiGianDat = { ...refundMatch.thoiGianDat, $lte: denNgay };
    const tongHoanTien = await DonDatVe.aggregate([
      { $match: refundMatch },
      { $group: { _id: null, total: { $sum: '$tongTien' } } }
    ]);

    const movies = await Phim.find().sort({ tenPhim: 1 }).lean();

    return renderAdmin(res, 'bao-cao', {
      title: 'Báo cáo doanh thu',
      data: {
        orders: enrichedOrders,
        tongDoanhThu,
        tongDon,
        tongHoanTien: tongHoanTien[0]?.total || 0,
        revenueByMovie: Object.values(revenueByMovie).sort((a, b) => b.tongTien - a.tongTien),
        revenueByDate: Object.values(revenueByDate),
        movies,
        filters: {
          tuNgay: req.query.tuNgay || '',
          denNgay: req.query.denNgay || '',
          phimId: phimId || ''
        }
      }
    });
  } catch (error) {
    return next(error);
  }
};
