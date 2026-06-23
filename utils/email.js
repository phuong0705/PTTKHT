const nodemailer = require('nodemailer');
require('dotenv').config();

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || 'smtp.gmail.com',
  port: process.env.SMTP_PORT || 587,
  secure: false,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS
  }
});

const sendEmail = async (to, subject, htmlContent) => {
  try {
    if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
      console.warn('[Email] Không gửi email vì chưa cấu hình SMTP_USER và SMTP_PASS');
      return false;
    }
    
    const info = await transporter.sendMail({
      from: `"Rạp Chiếu Phim" <${process.env.SMTP_USER}>`,
      to,
      subject,
      html: htmlContent
    });
    console.log('[Email] Gửi email thành công: %s', info.messageId);
    return true;
  } catch (error) {
    console.error('[Email] Lỗi gửi email:', error);
    return false;
  }
};

module.exports = { sendEmail };
