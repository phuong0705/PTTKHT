const path = require('path');
const express = require('express');
const session = require('express-session');
const MongoStore = require('connect-mongo');
const methodOverride = require('method-override');
const dotenv = require('dotenv');

const connectDB = require('./config/db');
const adminRoutes = require('./routes/admin.routes');
const authRoutes = require('./routes/auth.routes');
const datVeRoutes = require('./routes/dat-ve.routes');
const indexRoutes = require('./routes/index');
const nhanVienRoutes = require('./routes/nhan-vien.routes');
const phimRoutes = require('./routes/phim.routes');
const thanhToanRoutes = require('./routes/thanh-toan.routes');
const veRoutes = require('./routes/ve.routes');
const { attachAuthLocals } = require('./middlewares/auth.middleware');
const { notFound, serverError } = require('./middlewares/error.middleware');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/rap_chieu_phim';
const SESSION_SECRET = process.env.SESSION_SECRET || 'your_secret_key';

const startCleanupJob = require('./jobs/cleanupExpiredSeats');

connectDB(MONGODB_URI);
startCleanupJob();

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(
  methodOverride((req) => {
    if (req.body && typeof req.body === 'object' && req.body._method) {
      const method = req.body._method;
      delete req.body._method;
      return method;
    }

    return req.query._method;
  })
);
app.use(express.static(path.join(__dirname, 'public')));

app.use(
  session({
    secret: SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    store: MongoStore.create({
      mongoUrl: MONGODB_URI
    }),
    cookie: {
      httpOnly: true,
      maxAge: 1000 * 60 * 60 * 24
    }
  })
);

app.use(attachAuthLocals);

app.use('/', adminRoutes);
app.use('/', authRoutes);
app.use('/', datVeRoutes);
app.use('/', nhanVienRoutes);
app.use('/phim', phimRoutes);
app.use('/', thanhToanRoutes);
app.use('/', veRoutes);
app.use('/', indexRoutes);

app.use(notFound);
app.use(serverError);

app.listen(PORT, () => {
  console.log(`Server dang chay tai http://localhost:${PORT}`);
});
