const mongoose = require('mongoose');
const QRCode = require('qrcode');

const ChiTietCombo = require('../models/ChiTietCombo');
const Combo = require('../models/Combo');
const DatGhe = require('../models/DatGhe');
const DonDatVe = require('../models/DonDatVe');
const Ghe = require('../models/Ghe');
const KhachHang = require('../models/KhachHang');
const NhanVien = require('../models/NhanVien');
const Phim = require('../models/Phim');
const SuatChieu = require('../models/SuatChieu');
const ThanhToan = require('../models/ThanhToan');
const Ve = require('../models/Ve');
require('../models/PhongChieu');

const HOLD_MINUTES = 10;

const paymentMethodLabels = {
  tien_mat: 'Tiền mặt',
  chuyen_khoan: 'Chuyển khoản',
  the: 'Thẻ',
  vi_dien_tu: 'Ví điện tử'
};

const showtimeStatusLabels = {
  sap_chieu: 'Sắp chiếu',
  dang_chieu: 'Đang chiếu',
  da_chieu: 'Đã chiếu',
  da_huy: 'Đã hủy'
};

const ticketPaymentLabels = {
  chua_thanh_toan: 'Chưa thanh toán',
  da_thanh_toan: 'Đã thanh toán',
  hoan_tien: 'Hoàn tiền'
};

const ticketUsageLabels = {
  chua_su_dung: 'Chưa sử dụng',
  da_su_dung: 'Đã sử dụng',
  da_huy: 'Đã hủy'
};

const deliveryStatusLabels = {
  cho_giao: 'Cho giao',
  da_giao: 'Da giao'
};

const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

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

const getEmployeeBySession = async (req) => {
  if (!req.session.account?.id) {
    return null;
  }

  return NhanVien.findOne({ taiKhoan: req.session.account.id });
};

const getCounterCustomer = () =>
  KhachHang.findOneAndUpdate(
    { maKH: 'KH_TAI_QUAY' },
    {
      $setOnInsert: {
        maKH: 'KH_TAI_QUAY',
        hoTen: 'Khách tại quầy',
        email: 'khach.tai.quay@example.com',
        soDienThoai: '0900000000',
        laThanhVien: false,
        diemThuong: 0,
        hangThanhVien: 'thuong'
      }
    },
    { new: true, upsert: true }
  );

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

const getSalePageData = async ({ selectedPhimId = '', selectedSuatChieuId = '', selectedSeatIds = [] } = {}) => {
  const [movies, combos] = await Promise.all([
    Phim.find({ trangThaiCongChieu: { $in: ['dang_chieu', 'sap_chieu'] } }).sort({ tenPhim: 1 }).lean(),
    Combo.find({ trangThai: 'dang_ban', soLuongConLai: { $gt: 0 } }).sort({ tenCombo: 1 }).lean()
  ]);

  let showtimes = [];
  let seatPageData = null;
  let normalizedMovieId = selectedPhimId;

  if (selectedSuatChieuId && isValidObjectId(selectedSuatChieuId)) {
    seatPageData = await getSeatPageData(selectedSuatChieuId, selectedSeatIds);
    normalizedMovieId = seatPageData?.showtime?.phim?._id?.toString() || normalizedMovieId;
  }

  if (normalizedMovieId && isValidObjectId(normalizedMovieId)) {
    showtimes = await SuatChieu.find({
      phim: normalizedMovieId,
      trangThai: { $in: ['sap_chieu', 'dang_chieu'] }
    })
      .populate('phongChieu')
      .sort({ ngayChieu: 1, gioBatDau: 1 })
      .lean();
  }

  return {
    movies,
    combos,
    showtimes: showtimes.map((showtime) => ({
      ...showtime,
      trangThaiLabel: showtimeStatusLabels[showtime.trangThai] || showtime.trangThai
    })),
    selectedPhimId: normalizedMovieId || '',
    selectedSuatChieuId: selectedSuatChieuId || '',
    selectedSeatIds,
    showtime: seatPageData?.showtime || null,
    seatRows: seatPageData?.seatRows || []
  };
};

const renderSalePage = async (req, res, options = {}) => {
  const pageData = await getSalePageData({
    selectedPhimId: options.selectedPhimId ?? req.query.phimId,
    selectedSuatChieuId: options.selectedSuatChieuId ?? req.query.suatChieuId,
    selectedSeatIds: options.selectedSeatIds || []
  });

  return res.status(options.status || 200).render('nhan-vien/ban-ve', {
    title: 'Bán vé tai quay',
    error: options.error || null,
    success: options.success || null,
    payment: options.payment || null,
    order: options.order || null,
    tickets: options.tickets || [],
    paymentMethodLabels,
    ...pageData
  });
};

const buildComboDetails = async (quantities = {}, orderId) => {
  const comboIds = Object.keys(quantities).filter(isValidObjectId);

  if (!comboIds.length) {
    return { details: [], comboTotal: 0 };
  }

  const combos = await Combo.find({
    _id: { $in: comboIds },
    trangThai: 'dang_ban',
    soLuongConLai: { $gt: 0 }
  });
  const details = [];

  for (const combo of combos) {
    const quantity = Number.parseInt(quantities[combo._id.toString()], 10);

    if (!Number.isFinite(quantity) || quantity <= 0) {
      continue;
    }

    if (quantity > combo.soLuongConLai) {
      return {
        error: `Combo ${combo.tenCombo} chỉ còn ${combo.soLuongConLai} phần.`
      };
    }

    details.push({
      maChiTietCombo: createCode('CTCB', details.length),
      donDatVe: orderId,
      combo: combo._id,
      soLuong: quantity,
      donGia: combo.giaBan,
      thanhTien: quantity * combo.giaBan,
      trangThaiGiao: 'cho_giao'
    });
  }

  return {
    details,
    comboTotal: details.reduce((total, detail) => total + detail.thanhTien, 0)
  };
};

const createTicketsForPaidSeats = async (order, seatHolds) => {
  const ticketsToCreate = [];

  for (const seatHold of seatHolds) {
    const maVe = createCode('VE', ticketsToCreate.length);
    const qrPayload = JSON.stringify({
      maVe,
      maDatVe: order.maDatVe,
      datGhe: seatHold._id.toString()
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

  if (!ticketsToCreate.length) {
    return [];
  }

  await Ve.insertMany(ticketsToCreate);

  return Ve.find({ donDatVe: order._id }).populate({ path: 'datGhe', populate: 'ghe' }).lean();
};

const updateComboStock = async (comboDetails) => {
  for (const detail of comboDetails) {
    await Combo.updateOne(
      {
        _id: detail.combo,
        soLuongConLai: { $gte: detail.soLuong }
      },
      {
        $inc: { soLuongConLai: -detail.soLuong }
      }
    );
  }
};

const parseLookupValue = (lookup) => {
  const candidates = [lookup];

  try {
    const parsed = JSON.parse(lookup);

    if (parsed?.maVe) {
      candidates.push(parsed.maVe);
    }

    if (parsed?.maDatVe) {
      candidates.push(parsed.maDatVe);
    }
  } catch (error) {
    // Lookup text can be a plain ticket code, so invalid JSON is expected.
  }

  return [...new Set(candidates.map((value) => String(value || '').trim()).filter(Boolean))];
};

const findTicketByLookup = async (lookup) => {
  const candidates = parseLookupValue(lookup);

  if (!candidates.length) {
    return null;
  }

  return Ve.findOne({
    $or: [
      { maVe: { $in: candidates } },
      { maQR: { $in: candidates } }
    ]
  })
    .populate('donDatVe')
    .populate({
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
    });
};

const renderTicketCheckPage = (res, options = {}) =>
  res.status(options.status || 200).render('nhan-vien/soat-ve', {
    title: 'Soát vé',
    error: options.error || null,
    success: options.success || null,
    ticket: options.ticket || null,
    ticketPaymentLabels,
    ticketUsageLabels
  });

const getOrderByDeliveryLookup = async (lookup) => {
  const candidates = parseLookupValue(lookup);

  if (!candidates.length) {
    return { order: null, ticket: null };
  }

  const order = await DonDatVe.findOne({ maDatVe: { $in: candidates } }).populate('khachHang').lean();

  if (order) {
    return { order, ticket: null };
  }

  const ticket = await findTicketByLookup(lookup);

  if (!ticket?.donDatVe) {
    return { order: null, ticket: null };
  }

  const ticketOrder = await DonDatVe.findById(ticket.donDatVe._id).populate('khachHang').lean();

  return { order: ticketOrder, ticket };
};

const getDeliveryDetails = async (orderId) =>
  ChiTietCombo.find({ donDatVe: orderId }).populate('combo').sort({ createdAt: 1 }).lean();

const renderComboDeliveryPage = async (res, options = {}) => {
  const comboDetails = options.order ? await getDeliveryDetails(options.order._id) : [];

  return res.status(options.status || 200).render('nhan-vien/giao-combo', {
    title: 'Giao combo',
    error: options.error || null,
    success: options.success || null,
    order: options.order || null,
    ticket: options.ticket || null,
    comboDetails,
    deliveryStatusLabels
  });
};

exports.showCounterSale = async (req, res, next) => {
  try {
    return renderSalePage(req, res);
  } catch (error) {
    return next(error);
  }
};

exports.processCounterSale = async (req, res, next) => {
  try {
    const selectedPhimId = String(req.body.phimId || '');
    const suatChieuId = String(req.body.suatChieuId || '');
    const selectedSeatIds = toArray(req.body.gheIds);
    const phuongThuc = String(req.body.phuongThuc || '').trim();
    const ketQua = String(req.body.ketQua || '').trim();

    const rerenderWithError = (error, status = 400) =>
      renderSalePage(req, res, {
        status,
        error,
        selectedPhimId,
        selectedSuatChieuId: suatChieuId,
        selectedSeatIds
      });

    if (!isValidObjectId(suatChieuId)) {
      return rerenderWithError('Vui lòng chọn suất chiếu hợp lệ.');
    }

    if (!selectedSeatIds.length) {
      return rerenderWithError('Vui lòng chọn ít nhất một ghế.');
    }

    if (!selectedSeatIds.every(isValidObjectId)) {
      return rerenderWithError('Danh sách ghế không hợp lệ.');
    }

    if (!Object.keys(paymentMethodLabels).includes(phuongThuc)) {
      return rerenderWithError('Vui lòng chọn phương thức thanh toán hợp lệ.');
    }

    if (!['thanh_cong', 'that_bai'].includes(ketQua)) {
      return rerenderWithError('Vui lòng chọn kết quả thanh toán.');
    }

    const employee = await getEmployeeBySession(req);

    if (!employee) {
      return rerenderWithError('Tài khoản hiện tại chưa có hồ sơ nhân viên để lập đơn tại quầy.', 403);
    }

    const pageData = await getSeatPageData(suatChieuId, selectedSeatIds);

    if (!pageData) {
      return rerenderWithError('Không tìm thấy suất chiếu.');
    }

    const selectedSeats = await Ghe.find({
      _id: { $in: selectedSeatIds },
      phongChieu: pageData.showtime.phongChieu._id,
      trangThai: 'hoat_dong'
    }).lean();

    if (selectedSeats.length !== selectedSeatIds.length) {
      return rerenderWithError('Một số ghế không thuộc phòng chiếu của suất này.');
    }

    const { bookedSeatIds, heldSeatIds } = await getUnavailableSeatMaps(suatChieuId, new Date());
    const conflictedSeats = selectedSeats.filter((seat) => {
      const seatId = seat._id.toString();
      return bookedSeatIds.has(seatId) || heldSeatIds.has(seatId);
    });

    if (conflictedSeats.length) {
      return rerenderWithError('Một số ghế vừa được giữ hoặc đã đặt. Vui lòng chọn ghế khác.', 409);
    }

    const comboBuild = await buildComboDetails(req.body.soLuong || {}, null);

    if (comboBuild.error) {
      return rerenderWithError(comboBuild.error);
    }

    const customer = await getCounterCustomer();
    const now = new Date();
    const holdUntil = new Date(Date.now() + HOLD_MINUTES * 60 * 1000);
    const ticketTotal = Number(pageData.showtime.giaVe || 0) * selectedSeats.length;
    const comboTotal = comboBuild.comboTotal || 0;
    const payableTotal = ticketTotal + comboTotal;
    let order = null;
    const stockUpdates = [];

    try {
      order = await DonDatVe.create({
        maDatVe: createCode('DV'),
        khachHang: customer._id,
        thoiGianDat: now,
        hinhThucDat: 'tai_quay',
        trangThai: ketQua === 'thanh_cong' ? 'cho_thanh_toan' : 'dang_giu',
        tongTien: payableTotal,
        nhanVienLap: employee._id
      });

      const comboDetails = comboBuild.details.map((detail) => ({
        ...detail,
        donDatVe: order._id
      }));

      if (comboDetails.length) {
        await ChiTietCombo.insertMany(comboDetails);
      }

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

      const payment = await ThanhToan.create({
        maGiaoDich: createCode('GD'),
        donDatVe: order._id,
        phuongThuc,
        soTien: payableTotal,
        thoiGian: new Date(),
        trangThai: ketQua,
        ghiChu: ketQua === 'thanh_cong' ? 'Thanh toán tại quầy thành công.' : 'Thanh toán tại quầy thất bại.'
      });

      if (ketQua === 'that_bai') {
        return renderSalePage(req, res, {
          status: 400,
          error: 'Thanh toán tại quầy thất bại. Đơn đã được giữ tạm thời để xử lý lại nếu cần.',
          payment,
          order,
          selectedPhimId,
          selectedSuatChieuId: suatChieuId,
          selectedSeatIds
        });
      }

      await DonDatVe.findByIdAndUpdate(order._id, {
        trangThai: 'da_thanh_toan',
        tongTien: payableTotal
      });

      await DatGhe.updateMany(
        { donDatVe: order._id, trangThaiGhe: 'dang_giu' },
        { trangThaiGhe: 'da_dat' }
      );
      
      for (const detail of comboDetails) {
        const stockUpdate = await Combo.updateOne(
          { _id: detail.combo, soLuongConLai: { $gte: detail.soLuong } },
          { $inc: { soLuongConLai: -detail.soLuong } }
        );

        if (stockUpdate.modifiedCount !== 1) {
          throw new Error(`Combo không còn đủ số lượng để bán.`);
        }

        stockUpdates.push(detail);
      }

      const paidSeatHolds = await DatGhe.find({ donDatVe: order._id, trangThaiGhe: 'da_dat' });
      const tickets = await createTicketsForPaidSeats(order, paidSeatHolds);

      const paidOrder = await DonDatVe.findById(order._id).lean();

      return renderSalePage(req, res, {
        success: 'Bán vé tại quầy thành công. Vé QR đã được tạo.',
        payment,
        order: paidOrder,
        tickets,
        selectedPhimId,
        selectedSuatChieuId: suatChieuId
    });
    } catch (error) {
      if (order?._id) {
        await Promise.all(stockUpdates.map((detail) =>
          Combo.updateOne({ _id: detail.combo }, { $inc: { soLuongConLai: detail.soLuong } })
        ));
        await Promise.all([
          Ve.deleteMany({ donDatVe: order._id }),
          ThanhToan.deleteMany({ donDatVe: order._id }),
          DatGhe.deleteMany({ donDatVe: order._id }),
          ChiTietCombo.deleteMany({ donDatVe: order._id }),
          DonDatVe.findByIdAndDelete(order._id)
        ]);
      }

      if (error.code === 11000) {
        return rerenderWithError('Ghế bạn chọn vừa có người đặt hoặc đang giữ. Vui lòng chọn ghế khác.', 409);
      }

      throw error;
    }
  } catch (error) {
    return next(error);
  }
};

exports.showTicketCheck = async (req, res) => renderTicketCheckPage(res);

exports.processTicketCheck = async (req, res, next) => {
  try {
    const lookup = String(req.body.maVeHoacQR || '').trim();

    if (!lookup) {
      return renderTicketCheckPage(res, {
        status: 400,
        error: 'Vui lòng nhập mã vé hoặc mã QR.'
      });
    }

    const ticket = await findTicketByLookup(lookup);

    if (!ticket) {
      return renderTicketCheckPage(res, {
        status: 404,
        error: 'Không tìm thấy vé.'
      });
    }

    if (ticket.trangThaiThanhToan !== 'da_thanh_toan' || ticket.donDatVe?.trangThai !== 'da_thanh_toan') {
      return renderTicketCheckPage(res, {
        status: 400,
        error: 'Vé chưa được thanh toán hợp lệ.',
        ticket
      });
    }

    if (ticket.trangThaiSuDung === 'da_su_dung') {
      return renderTicketCheckPage(res, {
        status: 400,
        error: 'Vé này đã được sử dụng trước đó.',
        ticket
      });
    }

    if (ticket.trangThaiSuDung === 'da_huy') {
      return renderTicketCheckPage(res, {
        status: 400,
        error: 'Vé này đã bị hủy.',
        ticket
      });
    }

    const updatedTicket = await Ve.findByIdAndUpdate(
      ticket._id,
      { trangThaiSuDung: 'da_su_dung' },
      { new: true }
    )
      .populate('donDatVe')
      .populate({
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
      });

    return renderTicketCheckPage(res, {
      success: 'Soát vé thành công. Vé đã được cập nhật là đã sử dụng.',
      ticket: updatedTicket
    });
  } catch (error) {
    return next(error);
  }
};

exports.showComboDelivery = async (req, res, next) => {
  try {
    return renderComboDeliveryPage(res);
  } catch (error) {
    return next(error);
  }
};

exports.processComboDelivery = async (req, res, next) => {
  try {
    if (req.body.action === 'xacNhanGiao') {
      const donDatVeId = String(req.body.donDatVeId || '');

      if (!isValidObjectId(donDatVeId)) {
        return renderComboDeliveryPage(res, {
          status: 400,
          error: 'Đơn đặt vé không hợp lệ.'
        });
      }

      const order = await DonDatVe.findById(donDatVeId).populate('khachHang').lean();

      if (!order) {
        return renderComboDeliveryPage(res, {
          status: 404,
          error: 'Không tìm thấy đơn đặt vé.'
        });
      }

      const comboDetails = await getDeliveryDetails(order._id);

      if (!comboDetails.length) {
        return renderComboDeliveryPage(res, {
          status: 400,
          error: 'Đơn này không có combo cần giao.',
          order
        });
      }

      if (order.trangThai !== 'da_thanh_toan') {
        return renderComboDeliveryPage(res, {
          status: 400,
          error: 'Chỉ giao combo cho đơn đã thanh toán.',
          order
        });
      }

      const remainingDetails = comboDetails.filter((detail) => detail.trangThaiGiao !== 'da_giao');

      if (!remainingDetails.length) {
        return renderComboDeliveryPage(res, {
          status: 400,
          error: 'Combo trong đơn này đã được giao trước đó.',
          order
        });
      }

      await ChiTietCombo.updateMany(
        { donDatVe: order._id, trangThaiGiao: { $ne: 'da_giao' } },
        { trangThaiGiao: 'da_giao' }
      );

      return renderComboDeliveryPage(res, {
        success: 'Đã xác nhận giao combo cho đơn này.',
        order
      });
    }

    const lookup = String(req.body.maDonHoacMaVe || '').trim();

    if (!lookup) {
      return renderComboDeliveryPage(res, {
        status: 400,
        error: 'Vui lòng nhập mã đơn hoặc mã vé.'
      });
    }

    const { order, ticket } = await getOrderByDeliveryLookup(lookup);

    if (!order) {
      return renderComboDeliveryPage(res, {
        status: 404,
        error: 'Không tìm thấy đơn đặt vé từ mã đã nhập.'
      });
    }

    return renderComboDeliveryPage(res, { order, ticket });
  } catch (error) {
    return next(error);
  }
};
