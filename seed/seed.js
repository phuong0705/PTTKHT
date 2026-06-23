const bcrypt = require('bcryptjs');
const dotenv = require('dotenv');
const mongoose = require('mongoose');

const connectDB = require('../config/db');
const ChiTietCombo = require('../models/ChiTietCombo');
const Combo = require('../models/Combo');
const DatGhe = require('../models/DatGhe');
const DonDatVe = require('../models/DonDatVe');
const Ghe = require('../models/Ghe');
const KhachHang = require('../models/KhachHang');
const NhanVien = require('../models/NhanVien');
const Phim = require('../models/Phim');
const PhongChieu = require('../models/PhongChieu');
const Quyen = require('../models/Quyen');
const SuatChieu = require('../models/SuatChieu');
const TaiKhoanNguoiDung = require('../models/TaiKhoanNguoiDung');
const ThanhToan = require('../models/ThanhToan');
const VaiTro = require('../models/VaiTro');
const Ve = require('../models/Ve');
const Voucher = require('../models/Voucher');
const YeuCauHuyHoan = require('../models/YeuCauHuyHoan');

dotenv.config();

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/rap_chieu_phim';
const PASSWORD = '123456';
const SALT_ROUNDS = 10;

const collectionsToClear = [
  ChiTietCombo,
  ThanhToan,
  Ve,
  DatGhe,
  YeuCauHuyHoan,
  DonDatVe,
  SuatChieu,
  Ghe,
  PhongChieu,
  Phim,
  Combo,
  Voucher,
  KhachHang,
  NhanVien,
  TaiKhoanNguoiDung,
  VaiTro,
  Quyen
];

const clearOldData = async () => {
  await Promise.all(collectionsToClear.map((Model) => Model.deleteMany({})));

  const sessionCollectionExists = await mongoose.connection.db
    .listCollections({ name: 'sessions' })
    .hasNext();

  if (sessionCollectionExists) {
    await mongoose.connection.collection('sessions').deleteMany({});
  }
};

const createPermissions = async () => {
  const permissions = await Quyen.insertMany([
    {
      maQuyen: 'quanLyPhim',
      tenQuyen: 'Quản lý phim',
      moTa: 'Thêm, sửa, xóa và xem danh sách phim.'
    },
    {
      maQuyen: 'quanLySuatChieu',
      tenQuyen: 'Quản lý suất chiếu',
      moTa: 'Quản lý lịch chiếu, phòng chiếu và giá vé.'
    },
    {
      maQuyen: 'banVe',
      tenQuyen: 'Bán vé',
      moTa: 'Lập đơn đặt vé tại quầy.'
    },
    {
      maQuyen: 'soatVe',
      tenQuyen: 'Soát vé',
      moTa: 'Kiểm tra và xác nhận vé vào phòng chiếu.'
    },
    {
      maQuyen: 'giaoCombo',
      tenQuyen: 'Giao combo',
      moTa: 'Xử lý và bàn giao combo bắp nước.'
    },
    {
      maQuyen: 'duyetHoanTien',
      tenQuyen: 'Duyệt hoàn tiền',
      moTa: 'Duyệt yêu cầu hủy vé và hoàn tiền.'
    },
    {
      maQuyen: 'quanLyTaiKhoan',
      tenQuyen: 'Quản lý tài khoản',
      moTa: 'Quản lý tài khoản người dùng, vai trò và trạng thái.'
    },
    {
      maQuyen: 'xemBaoCao',
      tenQuyen: 'Xem báo cáo',
      moTa: 'Xem thống kê doanh thu và báo cáo vận hành.'
    }
  ]);

  return permissions.reduce((map, permission) => {
    map[permission.maQuyen] = permission._id;
    return map;
  }, {});
};

const createRoles = async (permissionMap) => {
  const roles = await VaiTro.insertMany([
    {
      maVaiTro: 'ADMIN',
      tenVaiTro: 'Admin',
      moTa: 'Quản trị toàn bộ hệ thống.',
      quyen: Object.values(permissionMap)
    },
    {
      maVaiTro: 'QUAN_LY_RAP',
      tenVaiTro: 'Quản lý rạp',
      moTa: 'Quản lý vận hành rạp chiếu phim.',
      quyen: [
        permissionMap.quanLyPhim,
        permissionMap.quanLySuatChieu,
        permissionMap.duyetHoanTien,
        permissionMap.quanLyTaiKhoan,
        permissionMap.xemBaoCao
      ]
    },
    {
      maVaiTro: 'NHAN_VIEN_BAN_VE',
      tenVaiTro: 'Nhân viên bán vé',
      moTa: 'Nhân viên xử lý nghiệp vụ bán vé.',
      quyen: [permissionMap.banVe]
    },
    {
      maVaiTro: 'NHAN_VIEN_SOAT_VE',
      tenVaiTro: 'Nhân viên soát vé',
      moTa: 'Nhân viên kiểm tra vé tại rạp.',
      quyen: [permissionMap.soatVe]
    },
    {
      maVaiTro: 'NHAN_VIEN_DICH_VU',
      tenVaiTro: 'Nhân viên dịch vụ',
      moTa: 'Nhân viên giao combo bắp nước.',
      quyen: [permissionMap.giaoCombo]
    },
    {
      maVaiTro: 'KHACH_HANG',
      tenVaiTro: 'Khách hàng',
      moTa: 'Khách hàng đặt vé trực tuyến.',
      quyen: []
    }
  ]);

  return roles.reduce((map, role) => {
    map[role.maVaiTro] = role;
    return map;
  }, {});
};

const createAccounts = async (roleMap) => {
  const matKhauHash = await bcrypt.hash(PASSWORD, SALT_ROUNDS);
  const [adminAccount, employeeAccount, customerAccount] = await TaiKhoanNguoiDung.insertMany([
    {
      tenDangNhap: 'admin',
      matKhauHash,
      vaiTro: roleMap.ADMIN._id
    },
    {
      tenDangNhap: 'nhanvien',
      matKhauHash,
      vaiTro: roleMap.NHAN_VIEN_BAN_VE._id
    },
    {
      tenDangNhap: 'khachhang',
      matKhauHash,
      vaiTro: roleMap.KHACH_HANG._id
    }
  ]);

  await NhanVien.create({
    maNV: 'NV001',
    hoTen: 'Nhân Viên Bán Vé',
    email: 'nhanvien@example.com',
    soDienThoai: '0901000001',
    vaiTro: roleMap.NHAN_VIEN_BAN_VE._id,
    taiKhoan: employeeAccount._id
  });

  await KhachHang.create({
    maKH: 'KH001',
    hoTen: 'Khách Hàng Mẫu',
    email: 'khachhang@example.com',
    soDienThoai: '0902000001',
    taiKhoan: customerAccount._id,
    laThanhVien: true,
    diemThuong: 120,
    hangThanhVien: 'bac'
  });

  return {
    admin: adminAccount,
    nhanvien: employeeAccount,
    khachhang: customerAccount
  };
};

const createMovies = async () =>
  Phim.insertMany([
    {
      maPhim: 'PH001',
      tenPhim: 'Thành Phố Ánh Sáng',
      theLoai: 'Tâm lý, Gia đình',
      thoiLuong: 118,
      gioiHanDoTuoi: 13,
      moTa: 'Câu chuyện về một gia đình tìm lại niềm tin trong thành phố hiện đại.',
      trangThaiCongChieu: 'dang_chieu',
      banner: '/images/banner/banner-thanh-pho-anh-sang.png',
      poster: '/images/posters/poster-thanh-pho-anh-sang.png'
    },
    {
      maPhim: 'PH002',
      tenPhim: 'Chuyến Tàu Đêm',
      theLoai: 'Hành động, Hồi hộp',
      thoiLuong: 104,
      gioiHanDoTuoi: 16,
      moTa: 'Một chuyến tàu xuyên đêm tưởng chừng như bình thường lại biến thành một hành trình truy tìm sự thật đầy bí ẩn. Khởi hành từ nhà ga trung tâm trong một đêm mưa bão vần vũ, chuyến tàu tốc hành mang số hiệu 404 chở theo hàng trăm hành khách, mỗi người mang một bí mật và mục đích khác nhau. Mọi thứ thay đổi hoàn toàn khi một án mạng kinh hoàng xảy ra ngay trong toa VIP lúc đoàn tàu đang đi qua một đường hầm tối tăm. Kể từ giây phút đó, không gian chật hẹp và bị cô lập của các toa tàu biến mọi hành khách thành nghi phạm. Những con người xa lạ vô tình bị cuốn vào vòng xoáy của một âm mưu rùng rợn được sắp đặt tỉ mỉ từ trước. Giữa không khí ngột ngạt không có lối thoát, cùng với một vị thám tử lập dị tình cờ có mặt, họ phải chạy đua với thời gian, xâu chuỗi những mảnh ghép rời rạc và giải mã các manh mối bị che giấu. Càng đi sâu vào sự thật, họ càng nhận ra kẻ thủ ác có thể đang ngồi ngay cạnh mình. Liệu chân tướng sự việc có được phơi bày trước khi chuyến tàu đến ga cuối cùng?',
      trangThaiCongChieu: 'dang_chieu',
      banner: '/images/banner/chuyen-tau-dem.png',
      poster: '/images/posters/poster-chuyen%20tau%20dem.png'
    },
    {
      maPhim: 'PH003',
      tenPhim: 'Vũ Trụ Trong Mắt Em',
      theLoai: 'Khoa học viễn tưởng, Lãng mạn',
      thoiLuong: 126,
      gioiHanDoTuoi: 13,
      moTa: 'Hai nhà nghiên cứu trẻ mở ra cánh cửa tới một thế giới song song.',
      trangThaiCongChieu: 'sap_chieu',
      poster: '/images/posters/vu-tru-trong-mat-em.svg'
    }
  ]);

const createRoomsAndSeats = async () => {
  const rooms = await PhongChieu.insertMany([
    {
      maPhong: 'PC001',
      tenPhong: 'Phòng 1',
      loaiPhong: '2D',
      soLuongGhe: 30
    },
    {
      maPhong: 'PC002',
      tenPhong: 'Phòng 2',
      loaiPhong: 'IMAX',
      soLuongGhe: 30
    }
  ]);

  const rows = ['A', 'B', 'C'];
  const seats = rooms.flatMap((room) =>
    rows.flatMap((row) =>
      Array.from({ length: 10 }, (_, index) => {
        const seatNumber = index + 1;

        return {
          maGhe: `${room.maPhong}-${row}${seatNumber}`,
          phongChieu: room._id,
          hangGhe: row,
          soGhe: seatNumber,
          loaiGhe: row === 'C' ? 'vip' : 'thuong',
          trangThai: 'hoat_dong'
        };
      })
    )
  );

  await Ghe.insertMany(seats);

  return rooms;
};

const createShowtimeDate = (offsetDays) => {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() + offsetDays);
  return date;
};

const createShowtimes = async (movies, rooms) => {
  const ngayMai = createShowtimeDate(1);
  const ngayKia = createShowtimeDate(2);

  return SuatChieu.insertMany([
    {
      maSuatChieu: 'SC001',
      phim: movies[0]._id,
      phongChieu: rooms[0]._id,
      ngayChieu: ngayMai,
      gioBatDau: '09:00',
      gioKetThuc: '10:58',
      giaVe: 80000,
      trangThai: 'sap_chieu'
    },
    {
      maSuatChieu: 'SC002',
      phim: movies[1]._id,
      phongChieu: rooms[0]._id,
      ngayChieu: ngayMai,
      gioBatDau: '13:30',
      gioKetThuc: '15:14',
      giaVe: 85000,
      trangThai: 'sap_chieu'
    },
    {
      maSuatChieu: 'SC003',
      phim: movies[2]._id,
      phongChieu: rooms[1]._id,
      ngayChieu: ngayMai,
      gioBatDau: '18:00',
      gioKetThuc: '20:06',
      giaVe: 120000,
      trangThai: 'sap_chieu'
    },
    {
      maSuatChieu: 'SC004',
      phim: movies[0]._id,
      phongChieu: rooms[1]._id,
      ngayChieu: ngayKia,
      gioBatDau: '10:00',
      gioKetThuc: '11:58',
      giaVe: 95000,
      trangThai: 'sap_chieu'
    },
    {
      maSuatChieu: 'SC005',
      phim: movies[1]._id,
      phongChieu: rooms[1]._id,
      ngayChieu: ngayKia,
      gioBatDau: '20:30',
      gioKetThuc: '22:14',
      giaVe: 125000,
      trangThai: 'sap_chieu'
    }
  ]);
};

const createCombos = async () =>
  Combo.insertMany([
    {
      maCombo: 'CB001',
      tenCombo: 'Combo Bắp Nước',
      moTa: '1 bắp lớn và 1 nước lớn.',
      hinhAnh: '/images/combos/combo-popcorn.svg',
      giaBan: 69000,
      soLuongConLai: 100,
      trangThai: 'dang_ban'
    },
    {
      maCombo: 'CB002',
      tenCombo: 'Combo Đôi',
      moTa: '1 bắp lớn và 2 nước vừa.',
      hinhAnh: '/images/combos/combo-duo.svg',
      giaBan: 99000,
      soLuongConLai: 80,
      trangThai: 'dang_ban'
    },
    {
      maCombo: 'CB003',
      tenCombo: 'Combo Gia Đình',
      moTa: '2 bắp lớn và 4 nước vừa.',
      hinhAnh: '/images/combos/combo-family.svg',
      giaBan: 179000,
      soLuongConLai: 50,
      trangThai: 'dang_ban'
    }
  ]);

const createVouchers = async () =>
  Voucher.insertMany([
    {
      maVoucher: 'WELCOME10',
      moTa: 'Giảm 10.000 cho khách hàng mới.',
      dieuKienApDung: 'Áp dụng cho đơn từ 100.000.',
      giaTriGiam: 10000,
      ngayHetHan: new Date('2026-12-31T23:59:59.000Z'),
      trangThai: 'hoat_dong',
      soLuotSuDung: 500,
      soLuotDaDung: 0
    },
    {
      maVoucher: 'WEEKEND20',
      moTa: 'Giảm 20.000 cho suất chiếu cuối tuần.',
      dieuKienApDung: 'Áp dụng cho đơn từ 150.000.',
      giaTriGiam: 20000,
      ngayHetHan: new Date('2026-09-30T23:59:59.000Z'),
      trangThai: 'hoat_dong',
      soLuotSuDung: 300,
      soLuotDaDung: 12
    },
    {
      maVoucher: 'MEMBER50',
      moTa: 'Giảm 50.000 cho thành viên hạng vàng trở lên.',
      dieuKienApDung: 'Áp dụng cho đơn từ 300.000.',
      giaTriGiam: 50000,
      ngayHetHan: new Date('2026-11-30T23:59:59.000Z'),
      trangThai: 'hoat_dong',
      soLuotSuDung: 100,
      soLuotDaDung: 4
    }
  ]);

const seed = async () => {
  try {
    await connectDB(MONGODB_URI);
    await clearOldData();

    const permissionMap = await createPermissions();
    const roleMap = await createRoles(permissionMap);
    await createAccounts(roleMap);
    const movies = await createMovies();
    const rooms = await createRoomsAndSeats();
    await createShowtimes(movies, rooms);
    await createCombos();
    await createVouchers();

    console.log('Seed dữ liệu mẫu hoàn tất.');
    console.log('');
    console.log('Tài khoản mẫu:');
    console.log(`- Admin: admin / ${PASSWORD}`);
    console.log(`- Nhân viên bán vé: nhanvien / ${PASSWORD}`);
    console.log(`- Khách hàng: khachhang / ${PASSWORD}`);
  } catch (error) {
    console.error(`Seed thất bại: ${error.message}`);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
};

seed();
