const mongoose = require('mongoose');

const ChiTietCombo = require('../models/ChiTietCombo');
const Combo = require('../models/Combo');
const DatGhe = require('../models/DatGhe');
const DonDatVe = require('../models/DonDatVe');
const Ghe = require('../models/Ghe');
const KhachHang = require('../models/KhachHang');
const Phim = require('../models/Phim');
const SuatChieu = require('../models/SuatChieu');
const Voucher = require('../models/Voucher');
require('../models/PhongChieu');

const HOLD_MINUTES = 10;

const movieStatusLabels = {
  dang_chieu: 'Đang chiếu',
  sap_chieu: 'Sắp chiếu',
  ngung_chieu: 'Ngừng chiếu'
};

const showtimeStatusLabels = {
  sap_chieu: 'Sắp chiếu',
  dang_chieu: 'Đang chiếu',
  da_chieu: 'Đã chiếu',
  da_huy: 'Đã hủy'
};

const legacyPosterFallbacks = {
  '/images/posters/thanh-pho-anh-sang.jpg': '/images/posters/poster-thanh-pho-anh-sang.png',
  '/images/posters/thanh-pho-anh-sang.svg': '/images/posters/poster-thanh-pho-anh-sang.png',
  '/images/posters/chuyen-tau-dem.png': '/images/posters/poster-chuyen%20tau%20dem.png',
  '/images/posters/vu-tru-trong-mat-em.jpg': '/images/posters/vu-tru-trong-mat-em.svg'
};

const getPosterUrl = (poster) => {
  if (!poster) {
    return '/images/posters/default.svg';
  }

  return legacyPosterFallbacks[poster] || poster;
};

const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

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

const getOrderForCustomer = async (req, donDatVeId, populateVoucher = false) => {
  if (!isValidObjectId(donDatVeId)) {
    return null;
  }

  const customer = await getCustomerBySession(req);

  if (!customer) {
    return null;
  }

  const query = DonDatVe.findOne({
    _id: donDatVeId,
    khachHang: customer._id,
    trangThai: { $in: ['dang_giu', 'cho_thanh_toan'] }
  });

  if (populateVoucher) {
    query.populate('voucher');
  }

  return query;
};

const extractMinimumAmount = (conditionText = '') => {
  const matches = String(conditionText).match(/\d[\d.]*/g);

  if (!matches) {
    return 0;
  }

  const amounts = matches
    .map((value) => Number(value.replace(/\./g, '')))
    .filter((value) => Number.isFinite(value));

  return amounts.length ? Math.max(...amounts) : 0;
};

const getOrderSummary = async (donDatVeId, populateVoucher = true) => {
  const orderQuery = DonDatVe.findById(donDatVeId);

  if (populateVoucher) {
    orderQuery.populate('voucher');
  }

  const [order, seatHolds, comboDetails] = await Promise.all([
    orderQuery.lean(),
    DatGhe.find({
      donDatVe: donDatVeId,
      trangThaiGhe: 'dang_giu'
    })
      .populate({
        path: 'suatChieu',
        populate: [
          { path: 'phim' },
          { path: 'phongChieu' }
        ]
      })
      .populate('ghe')
      .lean(),
    ChiTietCombo.find({ donDatVe: donDatVeId }).populate('combo').lean()
  ]);

  if (!order || !seatHolds.length) {
    return null;
  }

  const showtime = seatHolds[0].suatChieu;
  const movie = showtime.phim;
  const room = showtime.phongChieu;
  const seats = seatHolds
    .map((seatHold) => seatHold.ghe)
    .filter(Boolean)
    .sort((seatA, seatB) => {
      const rowCompare = seatA.hangGhe.localeCompare(seatB.hangGhe);
      return rowCompare || seatA.soGhe - seatB.soGhe;
    });
  const ticketTotal = seatHolds.reduce((total, seatHold) => total + Number(seatHold.suatChieu.giaVe || 0), 0);
  const comboTotal = comboDetails.reduce((total, detail) => total + Number(detail.thanhTien || 0), 0);
  const voucher = order.voucher || null;
  const discount = voucher ? Math.min(Number(voucher.giaTriGiam || 0), ticketTotal + comboTotal) : 0;
  const payableTotal = Math.max(ticketTotal + comboTotal - discount, 0);

  return {
    order,
    movie,
    showtime,
    room,
    seats,
    seatHolds,
    comboDetails,
    voucher,
    ticketTotal,
    comboTotal,
    discount,
    payableTotal
  };
};

const syncOrderTotal = async (donDatVeId) => {
  const summary = await getOrderSummary(donDatVeId);

  if (!summary) {
    return null;
  }

  await DonDatVe.findByIdAndUpdate(donDatVeId, {
    tongTien: summary.payableTotal
  });

  return summary;
};

const renderComboPage = async (req, res, options = {}) => {
  const order = await getOrderForCustomer(req, req.params.donDatVeId || options.donDatVeId);

  if (!order) {
    return res.status(404).render('404', {
      title: 'Không tìm thấy đơn đặt vé'
    });
  }

  const [combos, selectedCombos] = await Promise.all([
    Combo.find({ trangThai: 'dang_ban', soLuongConLai: { $gt: 0 } }).sort({ tenCombo: 1 }).lean(),
    ChiTietCombo.find({ donDatVe: order._id }).lean()
  ]);
  const selectedQuantityMap = selectedCombos.reduce((map, detail) => {
    map[detail.combo.toString()] = detail.soLuong;
    return map;
  }, {});

  return res.status(options.status || 200).render('dat-ve/chon-combo', {
    title: 'Chọn combo',
    error: options.error || null,
    order,
    combos,
    selectedQuantityMap
  });
};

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

const getUnavailableSeatMaps = async (suatChieuId, now = new Date()) => {
  const seatHolds = await DatGhe.find({
    suatChieu: suatChieuId,
    $or: [
      { trangThaiGhe: 'da_dat' },
      {
        trangThaiGhe: 'dang_giu',
        thoiGianGiuDen: { $gt: now }
      }
    ]
  }).lean();

  const bookedSeatIds = new Set();
  const heldSeatIds = new Set();

  seatHolds.forEach((seatHold) => {
    const seatId = seatHold.ghe.toString();

    if (seatHold.trangThaiGhe === 'da_dat') {
      bookedSeatIds.add(seatId);
      return;
    }

    heldSeatIds.add(seatId);
  });

  return { bookedSeatIds, heldSeatIds };
};

const buildSeatRows = (seats, bookedSeatIds, heldSeatIds, selectedSeatIds = []) => {
  const selectedSet = new Set(selectedSeatIds.map(String));
  const groupedSeats = seats.reduce((groups, seat) => {
    if (!groups[seat.hangGhe]) {
      groups[seat.hangGhe] = [];
    }

    const seatId = seat._id.toString();
    let status = 'trong';

    if (bookedSeatIds.has(seatId)) {
      status = 'da_dat';
    } else if (heldSeatIds.has(seatId)) {
      status = 'dang_giu';
    }

    groups[seat.hangGhe].push({
      ...seat,
      status,
      statusLabel: status === 'trong' ? 'Trống' : status === 'dang_giu' ? 'Đang giữ' : 'Đã đặt',
      isAvailable: status === 'trong',
      isSelected: selectedSet.has(seatId)
    });

    return groups;
  }, {});

  return Object.entries(groupedSeats)
    .sort(([rowA], [rowB]) => rowA.localeCompare(rowB))
    .map(([rowName, rowSeats]) => ({
      rowName,
      seats: rowSeats.sort((seatA, seatB) => seatA.soGhe - seatB.soGhe)
    }));
};

const getSeatPageData = async (suatChieuId, selectedSeatIds = []) => {
  const now = new Date();

  await cleanupExpiredSeatHolds(suatChieuId, now);

  const showtime = await SuatChieu.findById(suatChieuId).populate('phim').populate('phongChieu').lean();

  if (!showtime) {
    return null;
  }

  const [seats, unavailableMaps] = await Promise.all([
    Ghe.find({ phongChieu: showtime.phongChieu._id, trangThai: 'hoat_dong' }).sort({ hangGhe: 1, soGhe: 1 }).lean(),
    getUnavailableSeatMaps(suatChieuId, now)
  ]);

  return {
    showtime: {
      ...showtime,
      trangThaiLabel: showtimeStatusLabels[showtime.trangThai] || showtime.trangThai
    },
    seatRows: buildSeatRows(seats, unavailableMaps.bookedSeatIds, unavailableMaps.heldSeatIds, selectedSeatIds)
  };
};

const renderSeatPage = async (req, res, options = {}) => {
  const pageData = await getSeatPageData(options.suatChieuId || req.params.suatChieuId, options.selectedSeatIds || []);

  if (!pageData) {
    return res.status(404).render('404', {
      title: 'Không tìm thấy suất chiếu'
    });
  }

  return res.status(options.status || 200).render('dat-ve/chon-ghe', {
    title: 'Chọn ghế',
    error: options.error || null,
    showtime: pageData.showtime,
    seatRows: pageData.seatRows
  });
};

exports.chooseShowtime = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.phimId)) {
      return res.status(404).render('404', {
        title: 'Không tìm thấy phim'
      });
    }

    const movie = await Phim.findById(req.params.phimId).lean();

    if (!movie) {
      return res.status(404).render('404', {
        title: 'Không tìm thấy phim'
      });
    }

    const showtimes = await SuatChieu.find({
      phim: movie._id,
      trangThai: { $in: ['sap_chieu', 'dang_chieu'] }
    })
      .populate('phongChieu')
      .sort({ ngayChieu: 1, gioBatDau: 1 })
      .lean();

    return res.render('dat-ve/chon-suat', {
      title: 'Chọn suất chiếu',
      movie: {
        ...movie,
        posterUrl: getPosterUrl(movie.poster),
        trangThaiLabel: movieStatusLabels[movie.trangThaiCongChieu] || movie.trangThaiCongChieu
      },
      showtimes: showtimes.map((showtime) => ({
        ...showtime,
        trangThaiLabel: showtimeStatusLabels[showtime.trangThai] || showtime.trangThai
      }))
    });
  } catch (error) {
    return next(error);
  }
};

exports.chooseSeats = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.suatChieuId)) {
      return res.status(404).render('404', {
        title: 'Không tìm thấy suất chiếu'
      });
    }

    return renderSeatPage(req, res);
  } catch (error) {
    return next(error);
  }
};

exports.submitSeats = async (req, res, next) => {
  try {
    const suatChieuId = String(req.body.suatChieuId || '');
    const selectedSeatIds = Array.isArray(req.body.gheIds)
      ? req.body.gheIds
      : req.body.gheIds
        ? [req.body.gheIds]
        : [];

    if (!isValidObjectId(suatChieuId)) {
      return res.status(400).render('error', {
        title: 'Dữ liệu không hợp lệ',
        message: 'Suất chiếu không hợp lệ.'
      });
    }

    if (!selectedSeatIds.length) {
      return renderSeatPage(req, res, {
        suatChieuId,
        status: 400,
        error: 'Vui lòng chọn ít nhất một ghế.'
      });
    }

    if (!selectedSeatIds.every(isValidObjectId)) {
      return renderSeatPage(req, res, {
        suatChieuId,
        status: 400,
        error: 'Danh sách ghế không hợp lệ.'
      });
    }

    const pageData = await getSeatPageData(suatChieuId, selectedSeatIds);

    if (!pageData) {
      return res.status(404).render('404', {
        title: 'Không tìm thấy suất chiếu'
      });
    }

    const selectedSeats = await Ghe.find({
      _id: { $in: selectedSeatIds },
      phongChieu: pageData.showtime.phongChieu._id,
      trangThai: 'hoat_dong'
    }).lean();

    if (selectedSeats.length !== selectedSeatIds.length) {
      return res.status(400).render('dat-ve/chon-ghe', {
        title: 'Chọn ghế',
        error: 'Một số ghế không thuộc phòng chiếu của suất này.',
        showtime: pageData.showtime,
        seatRows: pageData.seatRows
      });
    }

    const now = new Date();
    const { bookedSeatIds, heldSeatIds } = await getUnavailableSeatMaps(suatChieuId, now);
    const conflictedSeats = selectedSeats.filter((seat) => {
      const seatId = seat._id.toString();
      return bookedSeatIds.has(seatId) || heldSeatIds.has(seatId);
    });

    if (conflictedSeats.length) {
      return renderSeatPage(req, res, {
        suatChieuId,
        selectedSeatIds,
        status: 409,
        error: 'Một số ghế vừa được giữ hoặc đã đặt. Vui lòng chọn ghế khác.'
      });
    }

    const customer = await KhachHang.findOne({ taiKhoan: req.session.account.id });

    if (!customer) {
      return res.status(403).render('error', {
        title: 'Không thể đặt vé',
        message: 'Tài khoản hiện tại chưa có thông tin khách hàng.'
      });
    }

    let order = null;

    try {
      const holdUntil = new Date(Date.now() + HOLD_MINUTES * 60 * 1000);
      order = await DonDatVe.create({
        maDatVe: createCode('DV'),
        khachHang: customer._id,
        thoiGianDat: now,
        hinhThucDat: 'online',
        trangThai: 'dang_giu',
        tongTien: pageData.showtime.giaVe * selectedSeats.length
      });

      await DatGhe.insertMany(
        selectedSeats.map((seat, index) => ({
          maDatGhe: createCode('DG', index),
          donDatVe: order._id,
          suatChieu: pageData.showtime._id,
          ghe: seat._id,
          trangThaiGhe: 'dang_giu',
          thoiGianGiuDen: holdUntil
        }))
      );

      req.session.currentBooking = {
        donDatVeId: order._id.toString(),
        suatChieuId,
        thoiGianGiuDen: holdUntil
      };

      return res.redirect(`/dat-ve/${order._id}/combo`);
    } catch (bookingError) {
      if (order?._id) {
        await DatGhe.deleteMany({ donDatVe: order._id });
        await DonDatVe.findByIdAndDelete(order._id);
      }
      
      // Error code 11000 means unique index violation (someone else booked it first)
      if (bookingError.code === 11000) {
        return renderSeatPage(req, res, {
          suatChieuId,
          selectedSeatIds,
          status: 409,
          error: 'Ghế bạn chọn vừa có người đặt. Vui lòng chọn lại.'
        });
      }
      
      throw bookingError;
    }
  } catch (error) {
    return next(error);
  }
};

exports.showCombo = async (req, res, next) => {
  try {
    return renderComboPage(req, res);
  } catch (error) {
    return next(error);
  }
};

exports.saveCombo = async (req, res, next) => {
  try {
    const order = await getOrderForCustomer(req, req.params.donDatVeId);

    if (!order) {
      return res.status(404).render('404', {
        title: 'Không tìm thấy đơn đặt vé'
      });
    }

    const quantities = req.body.soLuong || {};
    const comboIds = Object.keys(quantities).filter(isValidObjectId);
    const combos = comboIds.length
      ? await Combo.find({
          _id: { $in: comboIds },
          trangThai: 'dang_ban',
          soLuongConLai: { $gt: 0 }
        }).lean()
      : [];
    const details = [];

    for (const combo of combos) {
      const quantity = Number.parseInt(quantities[combo._id.toString()], 10);

      if (!Number.isFinite(quantity) || quantity <= 0) {
        continue;
      }

      if (quantity > combo.soLuongConLai) {
        return renderComboPage(req, res, {
          status: 400,
          error: `Combo ${combo.tenCombo} chỉ còn ${combo.soLuongConLai} phần.`
        });
      }

      details.push({
        maChiTietCombo: createCode('CTCB', details.length),
        donDatVe: order._id,
        combo: combo._id,
        soLuong: quantity,
        donGia: combo.giaBan,
        thanhTien: quantity * combo.giaBan
      });
    }

    await ChiTietCombo.deleteMany({ donDatVe: order._id });

    if (details.length) {
      await ChiTietCombo.insertMany(details);
    }

    await syncOrderTotal(order._id);

    return res.redirect(`/dat-ve/${order._id}/xac-nhan`);
  } catch (error) {
    return next(error);
  }
};

exports.showConfirmation = async (req, res, next) => {
  try {
    const order = await getOrderForCustomer(req, req.params.donDatVeId, true);

    if (!order) {
      return res.status(404).render('404', {
        title: 'Không tìm thấy đơn đặt vé'
      });
    }

    const summary = await getOrderSummary(order._id);

    if (!summary) {
      return res.status(404).render('404', {
        title: 'Không tìm thấy thông tin đơn đặt vé'
      });
    }

    await DonDatVe.findByIdAndUpdate(order._id, {
      tongTien: summary.payableTotal
    });

    return res.render('dat-ve/xac-nhan', {
      title: 'Xác nhận đơn đặt vé',
      error: null,
      summary
    });
  } catch (error) {
    return next(error);
  }
};

exports.applyVoucher = async (req, res, next) => {
  try {
    const order = await getOrderForCustomer(req, req.params.donDatVeId, true);

    if (!order) {
      return res.status(404).render('404', {
        title: 'Không tìm thấy đơn đặt vé'
      });
    }

    const maVoucher = String(req.body.maVoucher || '')
      .trim()
      .toUpperCase();
    const summary = await getOrderSummary(order._id);

    if (!summary) {
      return res.status(404).render('404', {
        title: 'Không tìm thấy thông tin đơn đặt vé'
      });
    }

    const renderVoucherError = (error, status = 400) =>
      res.status(status).render('dat-ve/xac-nhan', {
        title: 'Xác nhận đơn đặt vé',
        error,
        summary
      });

    if (!maVoucher) {
      return renderVoucherError('Vui lòng nhập mã voucher.');
    }

    if (order.voucher) {
      return renderVoucherError('Mỗi đơn đặt vé chỉ được áp dụng tối đa một voucher.');
    }

    const voucher = await Voucher.findOne({ maVoucher });

    if (!voucher) {
      return renderVoucherError('Mã voucher không tồn tại.');
    }

    if (voucher.trangThai !== 'hoat_dong') {
      return renderVoucherError('Voucher hiện không hoạt động.');
    }

    if (voucher.ngayHetHan < new Date()) {
      return renderVoucherError('Voucher đã hết hạn.');
    }

    if (voucher.soLuotSuDung > 0 && voucher.soLuotDaDung >= voucher.soLuotSuDung) {
      return renderVoucherError('Voucher đã hết lượt sử dụng.');
    }

    const minimumAmount = extractMinimumAmount(voucher.dieuKienApDung);
    const subtotal = summary.ticketTotal + summary.comboTotal;

    if (subtotal < minimumAmount) {
      return renderVoucherError(
        `Đơn hàng chưa đạt điều kiện áp dụng voucher. Giá trị tối thiểu là ${minimumAmount.toLocaleString('vi-VN')} VND.`
      );
    }

    await DonDatVe.findByIdAndUpdate(order._id, {
      voucher: voucher._id
    });

    await syncOrderTotal(order._id);

    return res.redirect(`/dat-ve/${order._id}/xac-nhan`);
  } catch (error) {
    return next(error);
  }
};
