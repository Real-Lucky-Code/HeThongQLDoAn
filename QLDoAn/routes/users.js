const express = require('express');
const router = express.Router();
const { sql, poolConnect } = require('../db');
const { verifyToken, requireRole } = require('../middleware/auth');

// Lấy danh sách tất cả người dùng (chỉ admin)
router.get('/', verifyToken, requireRole('admin'), async (req, res) => {
  try {
    await poolConnect;
    const result = await (await poolConnect).request()
      .query(`
        SELECT u.UserID, u.FullName, u.Email, 
               ISNULL(u.MaSo, '-') as MaSo,
               u.RoleID, u.IsActive,
               CASE 
                 WHEN u.RoleID = 1 THEN 'Admin'
                 WHEN u.RoleID = 2 THEN 'Giang vien'
                 WHEN u.RoleID = 3 THEN 'Sinh vien'
                 ELSE 'Khong xac dinh'
               END as RoleName
        FROM Users u
        WHERE u.RoleID != 1
        ORDER BY u.FullName
      `);
    
    res.json(result.recordset);
  } catch (err) {
    console.error('❌ Lỗi lấy danh sách người dùng:', err);
    res.status(500).json({ message: 'Không thể lấy danh sách người dùng' });
  }
});

// Cập nhật quyền người dùng (chỉ admin)
router.put('/:userId/role', verifyToken, requireRole('admin'), async (req, res) => {
  const { userId } = req.params;
  const { roleId, adminPassword } = req.body;

  try {
    // Kiểm tra mật khẩu admin
    const adminCheck = await (await poolConnect).request()
      .input('adminId', sql.Int, req.user.id)
      .query(`SELECT Password FROM Users WHERE UserID = @adminId`);

    if (adminCheck.recordset.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy admin' });
    }

    const bcrypt = require('bcrypt');
    const passwordMatch = await bcrypt.compare(adminPassword, adminCheck.recordset[0].Password);
    
    if (!passwordMatch) {
      return res.status(401).json({ message: 'Mật khẩu không đúng' });
    }

    await poolConnect;
    await (await poolConnect).request()
      .input('userId', sql.Int, userId)
      .input('roleId', sql.Int, roleId)
      .query(`
        UPDATE Users 
        SET RoleID = @roleId 
        WHERE UserID = @userId
      `);

    // Lấy thông tin người dùng để gửi thông báo
    const userInfo = await (await poolConnect).request()
      .input('userId', sql.Int, userId)
      .query(`SELECT FullName, RoleID FROM Users WHERE UserID = @userId`);
    
    if (userInfo.recordset.length > 0) {
      const roleNames = { 1: 'Admin', 2: 'Giảng viên', 3: 'Sinh viên' };
      const newRoleName = roleNames[roleId] || 'Không xác định';
      
      // Gửi thông báo đến người dùng
      const io = req.app.get('io');
      const message = `👤 Quyền của bạn đã được thay đổi thành: ${newRoleName}`;
      
      console.log(`🔔 Gửi thông báo đến user ${userId}: ${message}`);
      
      // Lưu thông báo vào database
      await (await poolConnect).request()
        .input('receiverId', sql.Int, userId)
        .input('message', sql.NVarChar, message)
        .query(`INSERT INTO Notifications (ReceiverID, Message, IsRead) VALUES (@receiverId, @message, 0)`);
      
      // Gửi socket realtime cho người dùng đang đăng nhập
      io.emit(`notify-${userId}`, { 
        message,
        type: 'role_change',
        newRole: newRoleName
      });
      console.log(`📡 Socket emit: notify-${userId}`);
      
      // Gửi thông báo cho tất cả client của user này
      io.emit(`user-${userId}-notification`, {
        message,
        type: 'role_change',
        newRole: newRoleName
      });
    }
    
    res.json({ success: true, message: '✅ Đã cập nhật quyền người dùng' });
  } catch (err) {
    console.error('❌ Lỗi cập nhật quyền:', err);
    res.status(500).json({ message: 'Không thể cập nhật quyền' });
  }
});

// Chặn/bỏ chặn người dùng (chỉ admin)
router.put('/:userId/status', verifyToken, requireRole('admin'), async (req, res) => {
  const { userId } = req.params;
  const { isActive, adminPassword } = req.body;

  try {
    // Kiểm tra mật khẩu admin
    const adminCheck = await (await poolConnect).request()
      .input('adminId', sql.Int, req.user.id)
      .query(`SELECT Password FROM Users WHERE UserID = @adminId`);

    if (adminCheck.recordset.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy admin' });
    }

    const bcrypt = require('bcrypt');
    const passwordMatch = await bcrypt.compare(adminPassword, adminCheck.recordset[0].Password);
    
    if (!passwordMatch) {
      return res.status(401).json({ message: 'Mật khẩu không đúng' });
    }

    await poolConnect;
    
    // Lấy thông tin người dùng để gửi thông báo
    const userInfo = await (await poolConnect).request()
      .input('userId', sql.Int, userId)
      .query(`SELECT FullName, Email FROM Users WHERE UserID = @userId`);
    
    if (userInfo.recordset.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy người dùng' });
    }

    await (await poolConnect).request()
      .input('userId', sql.Int, userId)
      .input('isActive', sql.Bit, isActive)
      .query(`
        UPDATE Users 
        SET IsActive = @isActive 
        WHERE UserID = @userId
      `);

    // Gửi thông báo đến người dùng
    const io = req.app.get('io');
    const statusText = isActive ? 'đã được bỏ chặn' : 'đã bị chặn';
    const message = `🔒 Tài khoản của bạn ${statusText} bởi admin.`;
    
    // Lưu thông báo vào database
    await (await poolConnect).request()
      .input('receiverId', sql.Int, userId)
      .input('message', sql.NVarChar, message)
      .query(`INSERT INTO Notifications (ReceiverID, Message) VALUES (@receiverId, @message)`);
    
    // Gửi socket realtime
    io.emit(`notify-${userId}`, { message });
    
    const statusText2 = isActive ? 'bỏ chặn' : 'chặn';
    res.json({ success: true, message: `✅ Đã ${statusText2} người dùng` });
  } catch (err) {
    console.error('❌ Lỗi cập nhật trạng thái:', err);
    res.status(500).json({ message: 'Không thể cập nhật trạng thái' });
  }
});

// Kiểm tra trạng thái tài khoản khi đăng nhập
router.get('/check-status/:userId', async (req, res) => {
  const { userId } = req.params;

  try {
    await poolConnect;
    const result = await (await poolConnect).request()
      .input('userId', sql.Int, userId)
      .query(`
        SELECT IsActive 
        FROM Users 
        WHERE UserID = @userId
      `);
    
    if (result.recordset.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy người dùng' });
    }
    
    res.json({ isActive: result.recordset[0].IsActive });
  } catch (err) {
    console.error('❌ Lỗi kiểm tra trạng thái:', err);
    res.status(500).json({ message: 'Không thể kiểm tra trạng thái' });
  }
});

module.exports = router; 