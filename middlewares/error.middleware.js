exports.notFound = (req, res) => {
  res.status(404).render('404', {
    title: 'Không tìm thấy trang'
  });
};

exports.serverError = (error, req, res, next) => {
  console.error(error);

  res.status(error.status || 500).render('error', {
    title: 'Lỗi hệ thống',
    message: error.message || 'Đã có lỗi xảy ra'
  });
};
