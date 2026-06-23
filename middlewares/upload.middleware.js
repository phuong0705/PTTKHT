const multer = require('multer');
const path = require('path');
const fs = require('fs');

const imageDirs = {
  bannerFile: path.join(__dirname, '../public/images/banner'),
  posterFile: path.join(__dirname, '../public/images/posters'),
  hinhAnhFile: path.join(__dirname, '../public/images/combos')
};

const filePrefixes = {
  bannerFile: 'banner',
  posterFile: 'poster',
  hinhAnhFile: 'combo'
};

Object.values(imageDirs).forEach((uploadDir) => {
  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
  }
});

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    const uploadDir = imageDirs[file.fieldname] || imageDirs.posterFile;
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = path.extname(file.originalname).toLowerCase();
    const prefix = filePrefixes[file.fieldname] || 'image';
    cb(null, prefix + '-' + uniqueSuffix + ext);
  }
});

const fileFilter = (req, file, cb) => {
  const allowedMimeTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
  if (allowedMimeTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Chỉ cho phép upload file ảnh (jpeg, png, gif, webp).'), false);
  }
};

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 5 * 1024 * 1024 // 5MB limit
  },
  fileFilter: fileFilter
});

module.exports = upload;
