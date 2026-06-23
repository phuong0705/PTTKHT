-- Schema SQL tham khảo cho hệ thống quản lý đặt vé rạp chiếu phim.
-- Project thực tế đang dùng MongoDB/Mongoose; file này chuyển cấu trúc model sang dạng quan hệ
-- để phục vụ tài liệu thiết kế CSDL, báo cáo hoặc dựng ERD.
-- Dialect: MySQL 8.0+

CREATE DATABASE IF NOT EXISTS rap_chieu_phim
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE rap_chieu_phim;

SET FOREIGN_KEY_CHECKS = 0;

DROP TABLE IF EXISTS audit_logs;
DROP TABLE IF EXISTS binh_luan;
DROP TABLE IF EXISTS yeu_cau_doi_ve;
DROP TABLE IF EXISTS yeu_cau_huy_hoan;
DROP TABLE IF EXISTS chi_tiet_combo;
DROP TABLE IF EXISTS thanh_toan;
DROP TABLE IF EXISTS ve;
DROP TABLE IF EXISTS dat_ghe;
DROP TABLE IF EXISTS don_dat_ve;
DROP TABLE IF EXISTS suat_chieu;
DROP TABLE IF EXISTS ghe;
DROP TABLE IF EXISTS combo;
DROP TABLE IF EXISTS voucher;
DROP TABLE IF EXISTS phim;
DROP TABLE IF EXISTS phong_chieu;
DROP TABLE IF EXISTS nhan_vien;
DROP TABLE IF EXISTS khach_hang;
DROP TABLE IF EXISTS tai_khoan_nguoi_dung;
DROP TABLE IF EXISTS vai_tro_quyen;
DROP TABLE IF EXISTS vai_tro;
DROP TABLE IF EXISTS quyen;
DROP TABLE IF EXISTS express_session;

SET FOREIGN_KEY_CHECKS = 1;

CREATE TABLE quyen (
  id CHAR(24) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  ma_quyen VARCHAR(50) NOT NULL UNIQUE,
  ten_quyen VARCHAR(100) NOT NULL UNIQUE,
  mo_ta TEXT,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE vai_tro (
  id CHAR(24) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  ma_vai_tro VARCHAR(50) NOT NULL UNIQUE,
  ten_vai_tro VARCHAR(100) NOT NULL UNIQUE,
  mo_ta TEXT,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE vai_tro_quyen (
  vai_tro_id CHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  quyen_id CHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  PRIMARY KEY (vai_tro_id, quyen_id),
  CONSTRAINT fk_vai_tro_quyen_vai_tro
    FOREIGN KEY (vai_tro_id) REFERENCES vai_tro(id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_vai_tro_quyen_quyen
    FOREIGN KEY (quyen_id) REFERENCES quyen(id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE tai_khoan_nguoi_dung (
  id CHAR(24) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  ten_dang_nhap VARCHAR(100) NOT NULL UNIQUE,
  mat_khau_hash VARCHAR(255) NOT NULL,
  trang_thai VARCHAR(30) NOT NULL DEFAULT 'hoat_dong',
  vai_tro_id CHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT chk_tai_khoan_trang_thai
    CHECK (trang_thai IN ('hoat_dong', 'tam_khoa', 'vo_hieu_hoa')),
  CONSTRAINT fk_tai_khoan_vai_tro
    FOREIGN KEY (vai_tro_id) REFERENCES vai_tro(id)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE khach_hang (
  id CHAR(24) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  ma_kh VARCHAR(50) NOT NULL UNIQUE,
  ho_ten VARCHAR(150) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  so_dien_thoai VARCHAR(20) NOT NULL,
  tai_khoan_id CHAR(24) CHARACTER SET ascii COLLATE ascii_bin UNIQUE,
  la_thanh_vien BOOLEAN NOT NULL DEFAULT FALSE,
  diem_thuong INT NOT NULL DEFAULT 0,
  hang_thanh_vien VARCHAR(30) NOT NULL DEFAULT 'thuong',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT chk_khach_hang_diem CHECK (diem_thuong >= 0),
  CONSTRAINT chk_khach_hang_hang
    CHECK (hang_thanh_vien IN ('thuong', 'bac', 'vang', 'kim_cuong')),
  CONSTRAINT fk_khach_hang_tai_khoan
    FOREIGN KEY (tai_khoan_id) REFERENCES tai_khoan_nguoi_dung(id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE nhan_vien (
  id CHAR(24) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  ma_nv VARCHAR(50) NOT NULL UNIQUE,
  ho_ten VARCHAR(150) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  so_dien_thoai VARCHAR(20) NOT NULL,
  vai_tro_id CHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  tai_khoan_id CHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL UNIQUE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_nhan_vien_vai_tro
    FOREIGN KEY (vai_tro_id) REFERENCES vai_tro(id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_nhan_vien_tai_khoan
    FOREIGN KEY (tai_khoan_id) REFERENCES tai_khoan_nguoi_dung(id)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE phim (
  id CHAR(24) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  ma_phim VARCHAR(50) NOT NULL UNIQUE,
  ten_phim VARCHAR(255) NOT NULL,
  the_loai VARCHAR(255) NOT NULL,
  thoi_luong INT NOT NULL,
  gioi_han_do_tuoi INT NOT NULL,
  mo_ta TEXT,
  trang_thai_cong_chieu VARCHAR(30) NOT NULL DEFAULT 'sap_chieu',
  banner VARCHAR(500),
  poster VARCHAR(500),
  diem_danh_gia DECIMAL(3,2) NOT NULL DEFAULT 0,
  so_luot_danh_gia INT NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT chk_phim_thoi_luong CHECK (thoi_luong >= 1),
  CONSTRAINT chk_phim_tuoi CHECK (gioi_han_do_tuoi >= 0),
  CONSTRAINT chk_phim_trang_thai
    CHECK (trang_thai_cong_chieu IN ('sap_chieu', 'dang_chieu', 'ngung_chieu')),
  CONSTRAINT chk_phim_diem CHECK (diem_danh_gia >= 0),
  CONSTRAINT chk_phim_luot CHECK (so_luot_danh_gia >= 0)
) ENGINE=InnoDB;

CREATE TABLE phong_chieu (
  id CHAR(24) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  ma_phong VARCHAR(50) NOT NULL UNIQUE,
  ten_phong VARCHAR(100) NOT NULL,
  loai_phong VARCHAR(20) NOT NULL DEFAULT '2D',
  so_luong_ghe INT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT chk_phong_loai CHECK (loai_phong IN ('2D', '3D', 'IMAX', 'VIP')),
  CONSTRAINT chk_phong_so_ghe CHECK (so_luong_ghe >= 1)
) ENGINE=InnoDB;

CREATE TABLE ghe (
  id CHAR(24) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  ma_ghe VARCHAR(50) NOT NULL UNIQUE,
  phong_chieu_id CHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  hang_ghe VARCHAR(10) NOT NULL,
  so_ghe INT NOT NULL,
  loai_ghe VARCHAR(30) NOT NULL DEFAULT 'thuong',
  trang_thai VARCHAR(30) NOT NULL DEFAULT 'hoat_dong',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT chk_ghe_so CHECK (so_ghe >= 1),
  CONSTRAINT chk_ghe_loai CHECK (loai_ghe IN ('thuong', 'vip', 'doi')),
  CONSTRAINT chk_ghe_trang_thai
    CHECK (trang_thai IN ('hoat_dong', 'bao_tri', 'ngung_su_dung')),
  CONSTRAINT uq_ghe_phong_hang_so UNIQUE (phong_chieu_id, hang_ghe, so_ghe),
  CONSTRAINT fk_ghe_phong
    FOREIGN KEY (phong_chieu_id) REFERENCES phong_chieu(id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE suat_chieu (
  id CHAR(24) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  ma_suat_chieu VARCHAR(50) NOT NULL UNIQUE,
  phim_id CHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  phong_chieu_id CHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  ngay_chieu DATE NOT NULL,
  gio_bat_dau TIME NOT NULL,
  gio_ket_thuc TIME NOT NULL,
  gia_ve DECIMAL(12,2) NOT NULL,
  trang_thai VARCHAR(30) NOT NULL DEFAULT 'sap_chieu',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT chk_suat_chieu_gia CHECK (gia_ve >= 0),
  CONSTRAINT chk_suat_chieu_gio CHECK (gio_bat_dau < gio_ket_thuc),
  CONSTRAINT chk_suat_chieu_trang_thai
    CHECK (trang_thai IN ('sap_chieu', 'dang_chieu', 'da_chieu', 'da_huy')),
  CONSTRAINT fk_suat_chieu_phim
    FOREIGN KEY (phim_id) REFERENCES phim(id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_suat_chieu_phong
    FOREIGN KEY (phong_chieu_id) REFERENCES phong_chieu(id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  INDEX idx_suat_chieu_phong_ngay_gio (phong_chieu_id, ngay_chieu, gio_bat_dau),
  INDEX idx_suat_chieu_phim_ngay (phim_id, ngay_chieu)
) ENGINE=InnoDB;

CREATE TABLE voucher (
  id CHAR(24) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  ma_voucher VARCHAR(50) NOT NULL UNIQUE,
  mo_ta TEXT,
  dieu_kien_ap_dung TEXT,
  gia_tri_giam DECIMAL(12,2) NOT NULL,
  ngay_het_han DATETIME NOT NULL,
  trang_thai VARCHAR(30) NOT NULL DEFAULT 'hoat_dong',
  so_luot_su_dung INT NOT NULL DEFAULT 0,
  so_luot_da_dung INT NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT chk_voucher_giam CHECK (gia_tri_giam >= 0),
  CONSTRAINT chk_voucher_luot CHECK (so_luot_su_dung >= 0 AND so_luot_da_dung >= 0),
  CONSTRAINT chk_voucher_trang_thai
    CHECK (trang_thai IN ('hoat_dong', 'tam_ngung', 'het_han'))
) ENGINE=InnoDB;

CREATE TABLE combo (
  id CHAR(24) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  ma_combo VARCHAR(50) NOT NULL UNIQUE,
  ten_combo VARCHAR(150) NOT NULL,
  mo_ta TEXT,
  hinh_anh VARCHAR(500) NOT NULL DEFAULT '',
  gia_ban DECIMAL(12,2) NOT NULL,
  so_luong_con_lai INT NOT NULL DEFAULT 0,
  trang_thai VARCHAR(30) NOT NULL DEFAULT 'dang_ban',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT chk_combo_gia CHECK (gia_ban >= 0),
  CONSTRAINT chk_combo_ton CHECK (so_luong_con_lai >= 0),
  CONSTRAINT chk_combo_trang_thai
    CHECK (trang_thai IN ('dang_ban', 'tam_ngung', 'het_hang'))
) ENGINE=InnoDB;

CREATE TABLE don_dat_ve (
  id CHAR(24) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  ma_dat_ve VARCHAR(50) NOT NULL UNIQUE,
  khach_hang_id CHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  thoi_gian_dat DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  hinh_thuc_dat VARCHAR(30) NOT NULL DEFAULT 'online',
  trang_thai VARCHAR(30) NOT NULL DEFAULT 'dang_giu',
  tong_tien DECIMAL(12,2) NOT NULL DEFAULT 0,
  voucher_id CHAR(24) CHARACTER SET ascii COLLATE ascii_bin,
  nhan_vien_lap_id CHAR(24) CHARACTER SET ascii COLLATE ascii_bin,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT chk_don_hinh_thuc CHECK (hinh_thuc_dat IN ('online', 'tai_quay')),
  CONSTRAINT chk_don_trang_thai
    CHECK (trang_thai IN ('dang_giu', 'cho_thanh_toan', 'da_thanh_toan', 'da_huy', 'hoan_tien')),
  CONSTRAINT chk_don_tong_tien CHECK (tong_tien >= 0),
  CONSTRAINT fk_don_khach_hang
    FOREIGN KEY (khach_hang_id) REFERENCES khach_hang(id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_don_voucher
    FOREIGN KEY (voucher_id) REFERENCES voucher(id)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT fk_don_nhan_vien
    FOREIGN KEY (nhan_vien_lap_id) REFERENCES nhan_vien(id)
    ON DELETE SET NULL ON UPDATE CASCADE,
  INDEX idx_don_khach_hang (khach_hang_id, thoi_gian_dat),
  INDEX idx_don_trang_thai (trang_thai)
) ENGINE=InnoDB;

CREATE TABLE dat_ghe (
  id CHAR(24) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  ma_dat_ghe VARCHAR(50) NOT NULL UNIQUE,
  don_dat_ve_id CHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  suat_chieu_id CHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  ghe_id CHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  trang_thai_ghe VARCHAR(30) NOT NULL DEFAULT 'dang_giu',
  thoi_gian_giu_den DATETIME,
  ghe_active TINYINT
    GENERATED ALWAYS AS (
      CASE
        WHEN trang_thai_ghe IN ('dang_giu', 'da_dat') THEN 1
        ELSE NULL
      END
    ) STORED,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT chk_dat_ghe_trang_thai
    CHECK (trang_thai_ghe IN ('dang_giu', 'da_dat', 'da_huy')),
  CONSTRAINT fk_dat_ghe_don
    FOREIGN KEY (don_dat_ve_id) REFERENCES don_dat_ve(id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_dat_ghe_suat
    FOREIGN KEY (suat_chieu_id) REFERENCES suat_chieu(id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_dat_ghe_ghe
    FOREIGN KEY (ghe_id) REFERENCES ghe(id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT uq_dat_ghe_suat_ghe_active UNIQUE (suat_chieu_id, ghe_id, ghe_active),
  INDEX idx_dat_ghe_don (don_dat_ve_id),
  INDEX idx_dat_ghe_suat (suat_chieu_id)
) ENGINE=InnoDB;

CREATE TABLE ve (
  id CHAR(24) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  ma_ve VARCHAR(50) NOT NULL UNIQUE,
  don_dat_ve_id CHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  dat_ghe_id CHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL UNIQUE,
  ma_qr VARCHAR(2048) CHARACTER SET ascii COLLATE ascii_bin NOT NULL UNIQUE,
  loai_ve VARCHAR(40) NOT NULL DEFAULT 'nguoi_lon',
  trang_thai_thanh_toan VARCHAR(30) NOT NULL DEFAULT 'chua_thanh_toan',
  trang_thai_su_dung VARCHAR(30) NOT NULL DEFAULT 'chua_su_dung',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT chk_ve_loai
    CHECK (loai_ve IN ('nguoi_lon', 'tre_em', 'hoc_sinh_sinh_vien', 'vip')),
  CONSTRAINT chk_ve_tt_thanh_toan
    CHECK (trang_thai_thanh_toan IN ('chua_thanh_toan', 'da_thanh_toan', 'hoan_tien')),
  CONSTRAINT chk_ve_tt_su_dung
    CHECK (trang_thai_su_dung IN ('chua_su_dung', 'da_su_dung', 'da_huy')),
  CONSTRAINT fk_ve_don
    FOREIGN KEY (don_dat_ve_id) REFERENCES don_dat_ve(id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_ve_dat_ghe
    FOREIGN KEY (dat_ghe_id) REFERENCES dat_ghe(id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  INDEX idx_ve_don (don_dat_ve_id)
) ENGINE=InnoDB;

CREATE TABLE thanh_toan (
  id CHAR(24) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  ma_giao_dich VARCHAR(50) NOT NULL UNIQUE,
  don_dat_ve_id CHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  phuong_thuc VARCHAR(50) NOT NULL,
  so_tien DECIMAL(12,2) NOT NULL,
  thoi_gian DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  trang_thai VARCHAR(30) NOT NULL,
  ghi_chu TEXT,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT chk_thanh_toan_tien CHECK (so_tien >= 0),
  CONSTRAINT chk_thanh_toan_trang_thai
    CHECK (trang_thai IN ('that_bai', 'thanh_cong', 'hoan_tien')),
  CONSTRAINT fk_thanh_toan_don
    FOREIGN KEY (don_dat_ve_id) REFERENCES don_dat_ve(id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  INDEX idx_thanh_toan_don_thoi_gian (don_dat_ve_id, thoi_gian)
) ENGINE=InnoDB;

CREATE TABLE chi_tiet_combo (
  id CHAR(24) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  ma_chi_tiet_combo VARCHAR(50) NOT NULL UNIQUE,
  don_dat_ve_id CHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  combo_id CHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  so_luong INT NOT NULL,
  don_gia DECIMAL(12,2) NOT NULL,
  thanh_tien DECIMAL(12,2) NOT NULL,
  trang_thai_giao VARCHAR(30) NOT NULL DEFAULT 'cho_giao',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT chk_ct_combo_so_luong CHECK (so_luong >= 1),
  CONSTRAINT chk_ct_combo_gia CHECK (don_gia >= 0 AND thanh_tien >= 0),
  CONSTRAINT chk_ct_combo_giao CHECK (trang_thai_giao IN ('cho_giao', 'da_giao')),
  CONSTRAINT fk_ct_combo_don
    FOREIGN KEY (don_dat_ve_id) REFERENCES don_dat_ve(id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_ct_combo_combo
    FOREIGN KEY (combo_id) REFERENCES combo(id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  INDEX idx_ct_combo_don_combo (don_dat_ve_id, combo_id)
) ENGINE=InnoDB;

CREATE TABLE yeu_cau_huy_hoan (
  id CHAR(24) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  ma_yeu_cau VARCHAR(50) NOT NULL UNIQUE,
  don_dat_ve_id CHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  khach_hang_id CHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  loai_yeu_cau VARCHAR(30) NOT NULL,
  ly_do TEXT NOT NULL,
  thoi_gian_yeu_cau DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  trang_thai VARCHAR(30) NOT NULL DEFAULT 'cho_duyet',
  nhan_vien_xu_ly_id CHAR(24) CHARACTER SET ascii COLLATE ascii_bin,
  ghi_chu_xu_ly TEXT,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT chk_huy_hoan_loai CHECK (loai_yeu_cau IN ('huy_ve', 'hoan_tien')),
  CONSTRAINT chk_huy_hoan_trang_thai CHECK (trang_thai IN ('cho_duyet', 'da_duyet', 'tu_choi')),
  CONSTRAINT fk_huy_hoan_don
    FOREIGN KEY (don_dat_ve_id) REFERENCES don_dat_ve(id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_huy_hoan_khach
    FOREIGN KEY (khach_hang_id) REFERENCES khach_hang(id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_huy_hoan_nhan_vien
    FOREIGN KEY (nhan_vien_xu_ly_id) REFERENCES nhan_vien(id)
    ON DELETE SET NULL ON UPDATE CASCADE,
  INDEX idx_huy_hoan_trang_thai (trang_thai, thoi_gian_yeu_cau)
) ENGINE=InnoDB;

CREATE TABLE yeu_cau_doi_ve (
  id CHAR(24) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  ma_yeu_cau VARCHAR(50) NOT NULL UNIQUE,
  ve_cu_id CHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  don_dat_ve_cu_id CHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  khach_hang_id CHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  suat_chieu_moi_id CHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  ghe_moi_id CHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  dat_ghe_moi_id CHAR(24) CHARACTER SET ascii COLLATE ascii_bin,
  ve_moi_id CHAR(24) CHARACTER SET ascii COLLATE ascii_bin,
  ly_do TEXT NOT NULL,
  thoi_gian_yeu_cau DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  trang_thai VARCHAR(30) NOT NULL DEFAULT 'cho_duyet',
  nhan_vien_xu_ly_id CHAR(24) CHARACTER SET ascii COLLATE ascii_bin,
  thoi_gian_xu_ly DATETIME,
  phi_chenh_lech DECIMAL(12,2) NOT NULL DEFAULT 0,
  ghi_chu_xu_ly TEXT,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT chk_doi_ve_trang_thai CHECK (trang_thai IN ('cho_duyet', 'da_duyet', 'tu_choi')),
  CONSTRAINT chk_doi_ve_phi CHECK (phi_chenh_lech >= 0),
  CONSTRAINT fk_doi_ve_ve_cu
    FOREIGN KEY (ve_cu_id) REFERENCES ve(id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_doi_ve_don_cu
    FOREIGN KEY (don_dat_ve_cu_id) REFERENCES don_dat_ve(id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_doi_ve_khach
    FOREIGN KEY (khach_hang_id) REFERENCES khach_hang(id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_doi_ve_suat_moi
    FOREIGN KEY (suat_chieu_moi_id) REFERENCES suat_chieu(id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_doi_ve_ghe_moi
    FOREIGN KEY (ghe_moi_id) REFERENCES ghe(id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_doi_ve_dat_ghe_moi
    FOREIGN KEY (dat_ghe_moi_id) REFERENCES dat_ghe(id)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT fk_doi_ve_ve_moi
    FOREIGN KEY (ve_moi_id) REFERENCES ve(id)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT fk_doi_ve_nhan_vien
    FOREIGN KEY (nhan_vien_xu_ly_id) REFERENCES nhan_vien(id)
    ON DELETE SET NULL ON UPDATE CASCADE,
  INDEX idx_doi_ve_khach_thoi_gian (khach_hang_id, thoi_gian_yeu_cau),
  INDEX idx_doi_ve_ve_cu_trang_thai (ve_cu_id, trang_thai),
  INDEX idx_doi_ve_trang_thai (trang_thai, thoi_gian_yeu_cau)
) ENGINE=InnoDB;

CREATE TABLE binh_luan (
  id CHAR(24) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  phim_id CHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  khach_hang_id CHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  so_sao INT NOT NULL,
  noi_dung VARCHAR(1000) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT chk_binh_luan_sao CHECK (so_sao BETWEEN 1 AND 5),
  CONSTRAINT fk_binh_luan_phim
    FOREIGN KEY (phim_id) REFERENCES phim(id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_binh_luan_khach
    FOREIGN KEY (khach_hang_id) REFERENCES khach_hang(id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  INDEX idx_binh_luan_phim (phim_id, created_at)
) ENGINE=InnoDB;

CREATE TABLE audit_logs (
  id CHAR(24) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  nhan_vien_id CHAR(24) CHARACTER SET ascii COLLATE ascii_bin,
  hanh_dong VARCHAR(255) NOT NULL,
  du_lieu JSON,
  dia_chi_ip VARCHAR(60),
  phuong_thuc VARCHAR(20),
  duong_dan VARCHAR(500),
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_audit_nhan_vien
    FOREIGN KEY (nhan_vien_id) REFERENCES nhan_vien(id)
    ON DELETE SET NULL ON UPDATE CASCADE,
  INDEX idx_audit_nhan_vien (nhan_vien_id, created_at),
  INDEX idx_audit_duong_dan (duong_dan)
) ENGINE=InnoDB;

-- Bảng tham khảo tương đương collection sessions của connect-mongo.
-- Ứng dụng hiện tại dùng MongoDB để lưu session, bảng này chỉ dùng nếu chuyển sang SQL session store.
CREATE TABLE express_session (
  id VARCHAR(128) PRIMARY KEY,
  session_data JSON NOT NULL,
  expires_at DATETIME NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_session_expires (expires_at)
) ENGINE=InnoDB;
