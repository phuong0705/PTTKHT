# Hướng dẫn chạy local trên máy khác

Project này là website quản lý đặt vé rạp chiếu phim dùng Node.js, Express.js, EJS, MongoDB và Mongoose. Frontend được render bằng EJS, không dùng API riêng cho frontend và không dùng fetch/axios/AJAX ở trình duyệt.

## 1. Phần mềm cần cài trên máy mới

Cài trước các phần sau:

- Node.js 18 trở lên
- npm
- MongoDB Community Server hoặc Docker
- Git, nếu muốn lấy project bằng `git clone`

Kiểm tra Node.js và npm:

```powershell
node -v
npm -v
```

## 2. Lấy mã nguồn project

Nếu dùng Git:

```powershell
git clone <link-repository>
cd doanpttkht
```

Nếu copy thủ công, hãy copy toàn bộ thư mục project sang máy mới.

Không cần copy thư mục:

```text
node_modules
```

Nếu muốn giữ các ảnh đã upload, cần copy kèm các thư mục ảnh trong:

```text
public/images/banner
public/images/posters
public/images/combos
```

## 3. Cài package

Trong thư mục project, chạy:

```powershell
npm install
```

Lệnh này sẽ tạo lại thư mục `node_modules` theo `package.json`.

## 4. Tạo file môi trường

Tạo file `.env` từ `.env.example`:

```powershell
copy .env.example .env
```

Nội dung `.env` local nên dùng:

```env
MONGODB_URI=mongodb://127.0.0.1:27017/rap_chieu_phim
SESSION_SECRET=your_secret_key
PORT=3036
```

Có thể đổi `PORT` nếu cổng `3036` đang bị chiếm.

Ví dụ:

```env
PORT=3000
```

Khi đổi port, địa chỉ mở trên trình duyệt cũng đổi theo.

## 5. Chạy MongoDB local

Project chạy bằng MongoDB/Mongoose. File `schema.sql` chỉ là file tham khảo để xem cấu trúc database dạng SQL, không dùng để chạy app.

Nếu cài MongoDB trực tiếp trên Windows, hãy đảm bảo service MongoDB đang chạy.

Nếu dùng Docker, chạy MongoDB bằng lệnh:

```powershell
docker run --name mongo-rap -p 27017:27017 -d mongo:7
```

Nếu container đã tồn tại nhưng đang tắt:

```powershell
docker start mongo-rap
```

Giữ cấu hình `.env` là:

```env
MONGODB_URI=mongodb://127.0.0.1:27017/rap_chieu_phim
```

## 6. Tạo dữ liệu mẫu

Nếu chỉ cần dữ liệu mẫu để chạy thử, dùng:

```powershell
npm run seed
```

Lưu ý: lệnh seed sẽ xóa dữ liệu cũ trong database `rap_chieu_phim` rồi tạo lại dữ liệu mẫu.

Tài khoản mẫu sau khi seed:

| Tài khoản | Mật khẩu | Vai trò |
| --- | --- | --- |
| `admin` | `123456` | Admin |
| `nhanvien` | `123456` | Nhân viên |
| `khachhang` | `123456` | Khách hàng |

## 7. Chạy project

Chạy ở chế độ dev:

```powershell
npm run dev
```

Hoặc chạy bằng Node.js:

```powershell
npm start
```

Mở trình duyệt:

```text
http://localhost:3036
```

Nếu trong `.env` đổi `PORT=3000`, mở:

```text
http://localhost:3000
```

## 8. Chuyển dữ liệu thật từ máy cũ sang máy mới

Nếu muốn máy mới có đúng dữ liệu hiện tại của máy cũ, không dùng `npm run seed`. Thay vào đó, export database MongoDB ở máy cũ rồi import sang máy mới.

Trên máy cũ:

```powershell
mongodump --uri="mongodb://127.0.0.1:27017/rap_chieu_phim" --out="./backup-mongo"
```

Copy thư mục `backup-mongo` sang máy mới.

Trên máy mới:

```powershell
mongorestore --uri="mongodb://127.0.0.1:27017/rap_chieu_phim" "./backup-mongo/rap_chieu_phim" --drop
```

Nếu máy chưa có lệnh `mongodump` hoặc `mongorestore`, cần cài MongoDB Database Tools.

## 9. Lỗi thường gặp

### Cổng đang bị chiếm

Lỗi thường gặp:

```text
EADDRINUSE
```

Cách xử lý: đổi `PORT` trong `.env`, ví dụ:

```env
PORT=3037
```

Sau đó chạy lại:

```powershell
npm run dev
```

### Không kết nối được MongoDB

Kiểm tra:

- MongoDB đã chạy chưa
- `MONGODB_URI` trong `.env` có đúng chưa
- Nếu dùng Docker, container `mongo-rap` có đang chạy chưa

Kiểm tra container Docker:

```powershell
docker ps
```

### Mất dữ liệu sau khi chạy lại

Dữ liệu không lưu trong localStorage. Dữ liệu được lưu trong MongoDB.

Nếu dữ liệu bị mất, thường do:

- Chạy lại `npm run seed`, vì seed xóa dữ liệu cũ
- Đang kết nối sang database MongoDB khác
- MongoDB local hoặc container Docker bị xóa

## 10. Các script chính

| Script | Chức năng |
| --- | --- |
| `npm install` | Cài package |
| `npm run dev` | Chạy project bằng nodemon |
| `npm start` | Chạy project bằng Node.js |
| `npm run seed` | Xóa dữ liệu cũ và tạo dữ liệu mẫu |

