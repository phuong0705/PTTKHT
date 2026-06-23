const mongoose = require('mongoose');

const Phim = require('../models/Phim');
const SuatChieu = require('../models/SuatChieu');
require('../models/PhongChieu');

const statusLabels = {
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

const escapeRegExp = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const legacyPosterFallbacks = {
  '/images/posters/thanh-pho-anh-sang.jpg': '/images/posters/poster-thanh-pho-anh-sang.png',
  '/images/posters/thanh-pho-anh-sang.svg': '/images/posters/poster-thanh-pho-anh-sang.png',
  '/images/posters/chuyen-tau-dem.png': '/images/posters/poster-chuyen%20tau%20dem.png',
  '/images/posters/vu-tru-trong-mat-em.jpg': '/images/posters/vu-tru-trong-mat-em.svg'
};

const legacyBannerFallbacks = {
  '/images/posters/thanh-pho-anh-sang.jpg': '/images/banner/banner-thanh-pho-anh-sang.png',
  '/images/posters/thanh-pho-anh-sang.svg': '/images/banner/banner-thanh-pho-anh-sang.png',
  '/images/posters/chuyen-tau-dem.png': '/images/banner/chuyen-tau-dem.png'
};

const getPosterUrl = (poster) => {
  if (!poster) {
    return '/images/posters/default.svg';
  }

  return legacyPosterFallbacks[poster] || poster;
};

const getBannerUrl = (movie) => {
  if (movie.banner) {
    return movie.banner;
  }

  return legacyBannerFallbacks[movie.poster] || '/images/banner/default.svg';
};

const mapMovie = (movie) => ({
  ...movie,
  posterUrl: getPosterUrl(movie.poster),
  bannerUrl: getBannerUrl(movie),
  trangThaiLabel: statusLabels[movie.trangThaiCongChieu] || movie.trangThaiCongChieu
});

const getFilterOptions = async () => {
  const genres = await Phim.distinct('theLoai');

  return {
    genres: genres.filter(Boolean).sort(),
    statuses: Object.entries(statusLabels).map(([value, label]) => ({ value, label }))
  };
};

exports.index = async (req, res, next) => {
  try {
    const filters = {
      tenPhim: String(req.query.tenPhim || '').trim(),
      theLoai: String(req.query.theLoai || '').trim(),
      trangThaiCongChieu: String(req.query.trangThaiCongChieu || '').trim()
    };
    const query = {};

    if (filters.tenPhim) {
      query.tenPhim = new RegExp(escapeRegExp(filters.tenPhim), 'i');
    }

    if (filters.theLoai) {
      query.theLoai = filters.theLoai;
    }

    if (filters.trangThaiCongChieu) {
      query.trangThaiCongChieu = filters.trangThaiCongChieu;
    }

    const [movies, options] = await Promise.all([
      Phim.find(query).sort({ tenPhim: 1 }).lean(),
      getFilterOptions()
    ]);

    res.render('phim/index', {
      title: 'Danh sách phim',
      movies: movies.map(mapMovie),
      filters,
      genres: options.genres,
      statuses: options.statuses
    });
  } catch (error) {
    next(error);
  }
};

exports.detail = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).render('404', {
        title: 'Không tìm thấy phim'
      });
    }

    const movie = await Phim.findById(req.params.id).lean();

    if (!movie) {
      return res.status(404).render('404', {
        title: 'Không tìm thấy phim'
      });
    }

    const showtimes = await SuatChieu.find({ phim: movie._id })
      .populate('phongChieu')
      .sort({ ngayChieu: 1, gioBatDau: 1 })
      .lean();

    const BinhLuan = require('../models/BinhLuan');
    const reviews = await BinhLuan.find({ phim: movie._id })
      .populate('khachHang', 'hoTen')
      .sort({ createdAt: -1 })
      .lean();

    res.render('phim/detail', {
      title: movie.tenPhim,
      movie: mapMovie(movie),
      showtimes: showtimes.map((showtime) => ({
        ...showtime,
        trangThaiLabel: showtimeStatusLabels[showtime.trangThai] || showtime.trangThai
      })),
      reviews,
      error: req.query.error,
      success: req.query.success
    });
  } catch (error) {
    next(error);
  }
};

exports.submitReview = async (req, res, next) => {
  try {
    const phimId = req.params.id;
    const soSao = parseInt(req.body.soSao, 10);
    const noiDung = String(req.body.noiDung || '').trim();

    if (!soSao || soSao < 1 || soSao > 5) {
      return res.redirect(`/phim/${phimId}?error=${encodeURIComponent('Số sao không hợp lệ.')}`);
    }

    if (!noiDung) {
      return res.redirect(`/phim/${phimId}?error=${encodeURIComponent('Vui lòng nhập nội dung đánh giá.')}`);
    }

    const KhachHang = require('../models/KhachHang');
    const khachHang = await KhachHang.findOne({ taiKhoan: req.session.account.id });

    if (!khachHang) {
      return res.redirect(`/phim/${phimId}?error=${encodeURIComponent('Không tìm thấy thông tin khách hàng.')}`);
    }

    const BinhLuan = require('../models/BinhLuan');
    await BinhLuan.create({
      phim: phimId,
      khachHang: khachHang._id,
      soSao,
      noiDung
    });

    // Cập nhật điểm đánh giá cho phim
    const allReviews = await BinhLuan.find({ phim: phimId });
    const totalSao = allReviews.reduce((sum, rev) => sum + rev.soSao, 0);
    const trungBinh = totalSao / allReviews.length;

    await Phim.findByIdAndUpdate(phimId, {
      diemDanhGia: trungBinh,
      soLuotDanhGia: allReviews.length
    });

    res.redirect(`/phim/${phimId}?success=${encodeURIComponent('Đánh giá của bạn đã được gửi thành công.')}`);
  } catch (error) {
    next(error);
  }
};
