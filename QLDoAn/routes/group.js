const express = require('express');
const router = express.Router();
const { sql, poolConnect } = require('../db');
const { verifyToken, requireRole } = require('../middleware/auth');

// 1. Tạo nhóm mới
router.post('/create', verifyToken, async (req, res) => {
  const { classId, leaderId, memberIds, groupName } = req.body;

  try {
    const pool = await poolConnect;

    // 🔍 Kiểm tra từng sinh viên trong memberIds
    for (const userId of memberIds) {
      const result = await pool.request()
        .input('classId', sql.Int, classId)
        .input('userId', sql.Int, userId)
        .query(`
          SELECT G.GroupID, U.MaSo
          FROM Groups G
          JOIN Group_Members GM ON G.GroupID = GM.GroupID
          JOIN Users U ON GM.UserID = U.UserID
          WHERE G.ClassID = @classId AND GM.UserID = @userId
        `);

      if (result.recordset.length > 0) {
        const maSo = result.recordset[0].MaSo;
        return res.status(400).json({
          success: false,
          message: `❌ Sinh viên mã số ${maSo} đã tham gia nhóm hoặc đăng ký đề tài trước đó.`
        });
      }
    }

    // ✅ Tạo nhóm mới (sửa: dùng CreatedBy)
    const insertGroup = await pool.request()
      .input('groupName', sql.NVarChar, groupName)
      .input('classId', sql.Int, classId)
      .input('createdBy', sql.Int, leaderId)
      .query(`
        INSERT INTO Groups (GroupName, ClassID, CreatedBy)
        OUTPUT INSERTED.GroupID
        VALUES (@groupName, @classId, @createdBy)
      `);

    const groupId = insertGroup.recordset[0].GroupID;

    // ✅ Thêm thành viên vào nhóm
    for (const userId of memberIds) {
      await pool.request()
        .input('groupId', sql.Int, groupId)
        .input('userId', sql.Int, userId)
        .query(`
          INSERT INTO Group_Members (GroupID, UserID)
          VALUES (@groupId, @userId)
        `);
    }

    res.json({ success: true, message: '✅ Đã tạo nhóm thành công', groupId });
  } catch (err) {
    console.error('❌ Lỗi tạo nhóm:', err);
    res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'Không thể tạo nhóm'
    });
  }
});


// 2. Đăng ký đề tài
router.post('/project', verifyToken, async (req, res) => {
  const { groupId, title, description } = req.body;

  try {
    await poolConnect;
    const request = (await poolConnect).request();

    await request
      .input('groupId', sql.Int, groupId)
      .input('title', sql.NVarChar, title)
      .input('description', sql.NVarChar, description)
      .query(`
        INSERT INTO Projects (GroupID, Title, Description)
        VALUES (@groupId, @title, @description)
      `);

    // ✅ Chỉ cần lấy io một lần
    const io = req.app.get('io');

    // 🔔 Gửi thông báo tới giảng viên trong lớp
    const teacherRes = await (await poolConnect).request()
      .input('groupId', sql.Int, groupId)
      .query(`
        SELECT CU.UserID
        FROM Groups G
        JOIN Class_Users CU ON CU.ClassID = G.ClassID
        WHERE G.GroupID = @groupId AND CU.AssignedRole = 'Teacher'
      `);

    for (const row of teacherRes.recordset) {
      // Lấy thêm tên lớp, tên đề tài
      const info = await (await poolConnect).request()
        .input('groupId', groupId)
        .query(`
          SELECT C.ClassName, P.Title
          FROM Groups G
          JOIN Classes C ON G.ClassID = C.ClassID
          JOIN Projects P ON G.GroupID = P.GroupID
          WHERE G.GroupID = @groupId
        `);
      const { ClassName, Title } = info.recordset[0] || {};
      const message = `📥 Lớp "${ClassName || ''}" có đề tài "${Title || ''}" cần được duyệt`;

      // Lưu vào CSDL
      await (await poolConnect).request()
        .input('receiverId', sql.Int, row.UserID)
        .input('message', sql.NVarChar, message)
        .query('INSERT INTO Notifications (ReceiverID, Message) VALUES (@receiverId, @message)');

      // Gửi socket theo user
      io.emit(`notify-${row.UserID}`, { message });
    }

    res.json({ success: true, message: '✅ Đăng ký đề tài thành công! Đang chờ duyệt.' });
  } catch (err) {
    console.error('❌ Lỗi đăng ký đề tài:', err);
    res.status(500).json({ success: false, message: 'Không thể đăng ký đề tài' });
  }
});


// 3. Giảng viên duyệt/từ chối đề tài
router.post('/project/approve', verifyToken, requireRole('Teacher'), async (req, res) => {
  const { projectId, status, approvedBy, reason } = req.body;

  if (!['Approved', 'Rejected'].includes(status)) {
    return res.status(400).json({ success: false, message: 'Trạng thái không hợp lệ' });
  }

  try {
    await poolConnect;

    const requestSelect = (await poolConnect).request();
    const result = await requestSelect
      .input('projectId', sql.Int, projectId)
      .query(`SELECT GroupID FROM Projects WHERE ProjectID = @projectId`);

    if (result.recordset.length === 0) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy đề tài' });
    }

    const groupId = result.recordset[0].GroupID;

    const io = req.app.get('io');

    const members = await (await poolConnect).request()
      .input('groupId', sql.Int, groupId)
      .query(`SELECT UserID FROM Group_Members WHERE GroupID = @groupId`);

    // Lấy thêm tên lớp, tên đề tài
    const info = await (await poolConnect).request()
      .input('projectId', projectId)
      .query(`
        SELECT C.ClassName, P.Title
        FROM Projects P
        JOIN Groups G ON P.GroupID = G.GroupID
        JOIN Classes C ON G.ClassID = C.ClassID
        WHERE P.ProjectID = @projectId
      `);
    const { ClassName, Title } = info.recordset[0] || {};

    if (status === 'Rejected') {
      // Gửi thông báo
      for (const member of members.recordset) {
        const msg = `❌ Đề tài "${Title || ''}" bạn đăng ký ở lớp "${ClassName || ''}" đã bị từ chối${reason ? ` - Lý do: ${reason}` : ''}`;

        await (await poolConnect).request()
          .input('receiverId', sql.Int, member.UserID)
          .input('message', sql.NVarChar, msg)
          .query(`INSERT INTO Notifications (ReceiverID, Message) VALUES (@receiverId, @message)`);

        io.emit(`notify-${member.UserID}`, { message: msg });
      }

      // 🧹 Xoá project, group_members, group
      await (await poolConnect).request()
        .input('projectId', sql.Int, projectId)
        .query(`DELETE FROM Projects WHERE ProjectID = @projectId`);

      await (await poolConnect).request()
        .input('groupId', sql.Int, groupId)
        .query(`DELETE FROM Group_Members WHERE GroupID = @groupId`);

      await (await poolConnect).request()
        .input('groupId', sql.Int, groupId)
        .query(`DELETE FROM Groups WHERE GroupID = @groupId`);

    } else {
      // ✅ Approved
      await (await poolConnect).request()
        .input('status', sql.NVarChar, status)
        .input('approvedBy', sql.Int, approvedBy)
        .input('reason', sql.NVarChar, reason || null)
        .input('projectId', sql.Int, projectId)
        .query(`
          UPDATE Projects
          SET Status = @status,
              ApprovedBy = @approvedBy,
              RejectionReason = @reason
          WHERE ProjectID = @projectId
        `);

      for (const member of members.recordset) {
        const msg = `✅ Đề tài "${Title || ''}" bạn đăng ký ở lớp "${ClassName || ''}" đã được duyệt`;

        await (await poolConnect).request()
          .input('receiverId', sql.Int, member.UserID)
          .input('message', sql.NVarChar, msg)
          .query(`INSERT INTO Notifications (ReceiverID, Message) VALUES (@receiverId, @message)`);

        io.emit(`notify-${member.UserID}`, { message: msg });
      }
    }

    io.emit(`notify-${groupId}`, {
      type: status === 'Approved' ? 'approved' : 'rejected',
      projectId,
      groupId,
      message: status === 'Approved'
        ? `✅ Đề tài của nhóm ${groupId} đã được duyệt`
        : `❌ Đề tài của nhóm ${groupId} bị từ chối`,
    });

    res.json({
      success: true,
      message: `✅ Đề tài đã được ${status === 'Approved' ? 'duyệt' : 'từ chối'}`
    });
  } catch (err) {
    console.error('❌ Lỗi duyệt đề tài:', err);
    res.status(500).json({ success: false, message: 'Không thể duyệt đề tài' });
  }
});


// 4. Lấy danh sách đề tài trong lớp
router.get('/projects-in-class/:classId', verifyToken, async (req, res) => {
  const { classId } = req.params;
  try {
    await poolConnect;
    const result = await (await poolConnect).request()
      .input('classId', sql.Int, classId)
      .query(`
        SELECT P.ProjectID, P.GroupID, G.GroupName, P.Title, P.Description, P.Status
        FROM Projects P
        JOIN Groups G ON P.GroupID = G.GroupID
        WHERE G.ClassID = @classId
      `);
    res.json(result.recordset);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Không thể lấy danh sách đề tài' });
  }
});

// 5. Lấy group của sinh viên trong lớp
router.get('/group-in-class', verifyToken, async (req, res) => {
  const { classId, userId } = req.query;
  try {
    await poolConnect;
    const result = await (await poolConnect).request()
      .input('classId', sql.Int, classId)
      .input('userId', sql.Int, userId)
      .query(`
        SELECT GM.GroupID
        FROM Group_Members GM
        JOIN Groups G ON GM.GroupID = G.GroupID
        WHERE G.ClassID = @classId AND GM.UserID = @userId
      `);
    res.json(result.recordset[0] || {});
  } catch (err) {
    console.error('❌ Lỗi lấy group trong lớp:', err);
    res.status(500).json({ message: 'Không thể lấy group của sinh viên' });
  }
});

// 6. Lấy đề tài của 1 nhóm
router.get('/project-of-group/:groupId', verifyToken, async (req, res) => {
  const { groupId } = req.params;
  try {
    await poolConnect;
    const result = await (await poolConnect).request()
      .input('groupId', sql.Int, groupId)
      .query(`
        SELECT P.*, G.GroupName
        FROM Projects P
        JOIN Groups G ON P.GroupID = G.GroupID
        WHERE P.GroupID = @groupId
      `);
    res.json(result.recordset[0] || {});
  } catch (err) {
    console.error('❌ Lỗi lấy đề tài nhóm:', err);
    res.status(500).json({ message: 'Không thể lấy đề tài của nhóm' });
  }
});
// 7. Lấy thông tin đề tài và nhóm từ projectId
router.get('/project/:projectId', verifyToken, async (req, res) => {
  const { projectId } = req.params;
  try {
    await poolConnect;
    const result = await (await poolConnect).request()
      .input('projectId', sql.Int, projectId)
      .query(`
        SELECT P.Title, G.GroupName, G.GroupID
        FROM Projects P
        JOIN Groups G ON P.GroupID = G.GroupID
        WHERE P.ProjectID = @projectId
      `);
    if (result.recordset.length === 0) {
      return res.status(404).json({});
    }
    res.json(result.recordset[0]);
  } catch (err) {
    console.error('❌ Lỗi lấy thông tin đề tài và nhóm:', err);
    res.status(500).json({ message: 'Không thể lấy thông tin đề tài và nhóm' });
  }
});

// Tìm nhóm theo tên trong lớp cụ thể
router.get('/search', verifyToken, async (req, res) => {
  const { className, groupName } = req.query;
  
  try {
    await poolConnect;
    const result = await (await poolConnect).request()
      .input('className', sql.NVarChar, className)
      .input('groupName', sql.NVarChar, groupName)
      .query(`
        SELECT G.GroupID, G.GroupName, C.ClassID, C.ClassName
        FROM Groups G
        JOIN Classes C ON G.ClassID = C.ClassID
        WHERE C.ClassName = @className AND G.GroupName = @groupName
      `);
    
    if (result.recordset.length > 0) {
      res.json(result.recordset[0]);
    } else {
      res.status(404).json({ message: 'Không tìm thấy nhóm' });
    }
  } catch (err) {
    console.error('❌ Lỗi tìm nhóm:', err);
    res.status(500).json({ message: 'Không thể tìm nhóm' });
  }
});

module.exports = router;