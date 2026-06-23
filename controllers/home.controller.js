const Phim = require('../models/Phim');

const statusLabels = {
  dang_chieu: 'Đang chiếu',
  sap_chieu: 'Sắp chiếu',
  ngung_chieu: 'Ngừng chiếu'
};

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

exports.index = async (req, res, next) => {
  try {
    const [nowShowing, comingSoon] = await Promise.all([
      Phim.find({ trangThaiCongChieu: 'dang_chieu' }).sort({ tenPhim: 1 }).limit(6).lean(),
      Phim.find({ trangThaiCongChieu: 'sap_chieu' }).sort({ tenPhim: 1 }).limit(6).lean()
    ]);

    res.render('pages/home', {
      title: 'Rạp Chiếu Phim',
      nowShowing: nowShowing.map(mapMovie),
      comingSoon: comingSoon.map(mapMovie)
    });
  } catch (error) {
    next(error);
  }
};
