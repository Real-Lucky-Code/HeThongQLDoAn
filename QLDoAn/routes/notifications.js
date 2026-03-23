// routes/notifications.js (server file)
const express = require('express');
const router = express.Router();
const { sql, poolConnect } = require('../db');
const { verifyToken } = require('../middleware/auth');

router.get('/:userId', verifyToken, async (req, res) => {
  const { userId } = req.params;

  try {
    await poolConnect;
    const result = await (await poolConnect).request()
      .input('userId', sql.Int, userId)
      .query(`
        SELECT * FROM Notifications
        WHERE ReceiverID = @userId
        ORDER BY CreatedAt DESC
      `);
    res.json(result.recordset);
  } catch (err) {
    console.error('❌ Lỗi lấy thông báo:', err);
    res.status(500).json({ message: 'Không thể lấy thông báo' });
  }
});

// Cập nhật trạng thái đã đọc
router.put('/:notificationId/read', verifyToken, async (req, res) => {
  const { notificationId } = req.params;
  
  try {
    await poolConnect;
    await (await poolConnect).request()
      .input('notificationId', sql.Int, notificationId)
      .query(`
        UPDATE Notifications 
        SET IsRead = 1 
        WHERE NotificationID = @notificationId
      `);
    res.json({ success: true, message: 'Đã cập nhật trạng thái đọc' });
  } catch (err) {
    console.error('❌ Lỗi cập nhật trạng thái đọc:', err);
    res.status(500).json({ message: 'Không thể cập nhật trạng thái đọc' });
  }
});

module.exports = router;
