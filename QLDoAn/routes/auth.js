const express = require('express');
const jwt = require('jsonwebtoken');
const router = express.Router();
const { sql, poolConnect } = require('../db');
const { verifyToken } = require('../middleware/auth');

// API đăng nhập
const bcrypt = require('bcrypt'); 

router.post('/login', async (req, res) => {
  const { username, password } = req.body;

  try {
    await poolConnect;
    const pool = await poolConnect;

    // Bước 1: Tìm người dùng theo username
    const result = await pool.request()
      .input('username', sql.NVarChar, username)
      .query(`SELECT UserID, Username, FullName, RoleID, Password, IsActive FROM Users WHERE Username = @username`);

    if (result.recordset.length === 0) {
      return res.status(401).json({ message: 'Sai tên đăng nhập hoặc mật khẩu' });
    }

    const user = result.recordset[0];

    // Kiểm tra tài khoản có bị chặn không
    if (user.IsActive === false || user.IsActive === 0) {
      return res.status(403).json({ message: 'Tài khoản đã bị chặn. Vui lòng liên hệ admin để được hỗ trợ.' });
    }

    // Bước 2: So sánh mật khẩu bằng bcrypt
    const passwordMatch = await bcrypt.compare(password, user.Password);

    if (!passwordMatch) {
      return res.status(401).json({ message: 'Sai tên đăng nhập hoặc mật khẩu' });
    }

    // Bước 3: Tạo token
    const roleMap = { 1: 'admin', 2: 'teacher', 3: 'student' };
    const token = jwt.sign(
      {
        id: user.UserID,
        username: user.Username,
        role: roleMap[user.RoleID]
      },
      process.env.JWT_SECRET,
      { expiresIn: '6h' }
    );

    res.json({ success: true, token, user });

  } catch (err) {
    console.error('❌ Login Error:', err);
    res.status(500).json({ message: 'Lỗi hệ thống' });
  }
});



router.post('/register', async (req, res) => {
  const { username, password, fullName, email, dateOfBirth, maSo } = req.body;

  if (!username || !password || !fullName || !email || !dateOfBirth || !maSo) {
    return res.status(400).json({ message: '❌ Thiếu thông tin bắt buộc' });
  }

  try {
    await poolConnect;
    const pool = await poolConnect;

    // Kiểm tra MaSo đã tồn tại chưa
    const exists = await pool.request()
      .input('maSo', sql.NVarChar, maSo)
      .query('SELECT * FROM Users WHERE MaSo = @maSo');

    if (exists.recordset.length > 0) {
      return res.status(409).json({ message: '🚫 Mã số đã tồn tại' });
    }

    // Mã hóa mật khẩu
    const hashedPassword = await bcrypt.hash(password, 10);

    // Thêm người dùng mới
    await pool.request()
      .input('username', sql.NVarChar, username)
      .input('password', sql.NVarChar, hashedPassword)
      .input('fullName', sql.NVarChar, fullName)
      .input('email', sql.NVarChar, email)
      .input('dob', sql.Date, dateOfBirth)
      .input('maSo', sql.NVarChar, maSo)
      .input('roleId', sql.Int, 3) 
      .input('isActive', sql.Bit, 1) 
      .query(`
        INSERT INTO Users (Username, Password, FullName, Email, DateOfBirth, MaSo, RoleID, IsActive)
        VALUES (@username, @password, @fullName, @email, @dob, @maSo, @roleId, @isActive)
      `);

    res.status(201).json({ message: '✅ Đăng ký thành công!' });
  } catch (err) {
    console.error('❌ Register error:', err);
    res.status(500).json({ message: 'Lỗi server' });
  }
});

router.get('/users/by-maso/:maso', verifyToken, async (req, res) => {
  let maso = req.params.maso?.trim();

  console.log('🔎 Mã số nhận từ client:', maso, '| length =', maso?.length);

  if (!maso) {
    return res.status(400).json({ message: '❌ Mã số không hợp lệ!' });
  }

  try {
    await poolConnect;
    const result = await (await poolConnect).request()
      .input('maso', sql.NVarChar, maso)
      .query(`
        SELECT UserID, FullName, RoleID, MaSo
        FROM Users
        WHERE LOWER(RTRIM(LTRIM(MaSo))) = LOWER(RTRIM(LTRIM(@maso)))
      `);

    if (result.recordset.length > 0) {
      console.log('✅ Tìm thấy người dùng:', result.recordset[0]);
      res.json(result.recordset[0]);
    } else {
      console.log('❌ Không tìm thấy mã số:', maso);
      res.status(404).json({ message: `Không tìm thấy người dùng với mã số: ${maso}` });
    }
  } catch (err) {
    console.error('❌ Lỗi tìm người:', err);
    res.status(500).json({ message: 'Lỗi server' });
  }
});

module.exports = router;
