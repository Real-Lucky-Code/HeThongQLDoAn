const express = require('express');
const router = express.Router();
const { sql, poolConnect } = require('../db');
const { verifyToken, requireRole } = require('../middleware/auth');

// GET /api/assignment
router.get('/', verifyToken, async (req, res) => {
  try {
    await poolConnect;
    const request = (await poolConnect).request();
    const result = await request.query(`SELECT AssignmentID, Title, Deadline FROM Assignments`);
    res.json(result.recordset);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Lỗi lấy danh sách bài tập' });
  }
});

// Giao bài tập
router.post('/create', verifyToken, requireRole('teacher'), async (req, res) => {
  const { projectId, title, description, deadline } = req.body;

  try {
    await poolConnect;
    const request = (await poolConnect).request();

    await request
      .input('projectId', sql.Int, projectId)
      .input('title', sql.NVarChar, title)
      .input('description', sql.NVarChar, description)
      .input('deadline', sql.DateTime, deadline)
      .query(`
        INSERT INTO Assignments (ProjectID, Title, Description, Deadline)
        VALUES (@projectId, @title, @description, @deadline)
      `);

    const io = req.app.get('io');

    // Lấy thêm tên đề tài, nhóm, lớp
    const projectInfoRequest = (await poolConnect).request();
    const projectInfo = await projectInfoRequest
      .input('projectId', sql.Int, projectId)
      .query(`
        SELECT P.Title AS ProjectTitle, G.GroupName, C.ClassName
        FROM Projects P
        JOIN Groups G ON P.GroupID = G.GroupID
        JOIN Classes C ON G.ClassID = C.ClassID
        WHERE P.ProjectID = @projectId
      `);
    const pInfo = projectInfo.recordset[0] || {};
    const { ProjectTitle, GroupName, ClassName } = pInfo;

    // Gửi thông báo tới các thành viên nhóm
    const membersRequest = (await poolConnect).request();
    const members = await membersRequest
      .input('projectId', sql.Int, projectId)
      .query(`
        SELECT GM.UserID
        FROM Projects P
        JOIN Group_Members GM ON P.GroupID = GM.GroupID
        WHERE P.ProjectID = @projectId
      `);

    for (const row of members.recordset) {
      const msg = `📘 Giảng viên đã giao bài tập mới cho đề tài "${ProjectTitle || projectId}"  trong lớp "${ClassName || ''}" (nhóm ${GroupName || ''})`;
      await (await poolConnect).request()
        .input('receiverId', sql.Int, row.UserID)
        .input('message', sql.NVarChar, msg)
        .query(`INSERT INTO Notifications (ReceiverID, Message) VALUES (@receiverId, @message)`);
      io.emit(`notify-${row.UserID}`, { message: msg });
    }

    res.json({ success: true, message: '✅ Đã giao bài tập!' });
  } catch (err) {
    console.error('❌ Lỗi tạo bài tập:', err);
    res.status(500).json({ success: false, message: 'Không thể tạo bài tập' });
  }
});

// Nộp bài
// Sinh viên nộp bài
router.post('/submit', async (req, res) => {
  const { assignmentId, userId, filePath } = req.body;

  try {
    await poolConnect;
    const request = (await poolConnect).request();

    // Kiểm tra deadline
    const deadlineResult = await request
      .input('assignmentIdCheck', sql.Int, assignmentId)
      .query(`
        SELECT Deadline FROM Assignments WHERE AssignmentID = @assignmentIdCheck
      `);

    if (deadlineResult.recordset.length === 0) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy bài tập' });
    }

    const deadline = new Date(deadlineResult.recordset[0].Deadline);
    const now = new Date();
    if (now > deadline) {
      return res.status(403).json({ success: false, message: '⛔ Đã quá hạn nộp bài' });
    }

    // Nộp bài (insert hoặc update)
    const existing = await request
      .input('assignmentId', sql.Int, assignmentId)
      .input('userId', sql.Int, userId)
      .query(`
        SELECT * FROM Submissions WHERE AssignmentID = @assignmentId AND SubmittedBy = @userId
      `);

    const io = req.app.get('io');

    let message = '';
    let info = {};
    if (existing.recordset.length > 0) {
      const submissionId = existing.recordset[0].SubmissionID;
      const oldFilePath = existing.recordset[0].FilePath;

      // Lưu lịch sử
      try {
        await request
          .input('submissionId', sql.Int, submissionId)
          .input('oldFilePath', sql.NVarChar, oldFilePath)
          .input('editedBy', sql.Int, userId)
          .query(`
      INSERT INTO SubmissionHistory (SubmissionID, FilePath, EditedBy)
      VALUES (@submissionId, @oldFilePath, @editedBy)
    `);
      } catch (err) {
        console.error('❌ Lỗi khi lưu lịch sử nộp bài:', err);
      }

      await request
        .input('filePath', sql.NVarChar, filePath)
        .input('editedAt', sql.DateTime, now)
        .query(`
          UPDATE Submissions
          SET FilePath = @filePath, LastEditedAt = @editedAt
          WHERE AssignmentID = @assignmentId AND SubmittedBy = @userId
        `);

      // Lấy thông tin chi tiết để tạo message đẹp
      try {
        const infoRequest = (await poolConnect).request();
        const infoQuery = await infoRequest
          .input('assignmentId', sql.Int, assignmentId)
          .input('userId', sql.Int, userId)
          .query(`
            SELECT A.Title AS AssignmentTitle, C.ClassName, G.GroupName, U.FullName AS StudentName
            FROM Assignments A
            JOIN Projects P ON A.ProjectID = P.ProjectID
            JOIN Groups G ON P.GroupID = G.GroupID
            JOIN Classes C ON G.ClassID = C.ClassID
            JOIN Users U ON U.UserID = @userId
            WHERE A.AssignmentID = @assignmentId
          `);
        console.log('DEBUG infoQuery:', infoQuery.recordset);
        info = infoQuery.recordset[0] || {};
      } catch (err) {
        console.error('❌ Lỗi lấy thông tin tạo message:', err);
      }
      const { AssignmentTitle, ClassName, GroupName, StudentName } = info;
      message = `🔄 Sinh viên ${StudentName || userId} đã cập nhật bài nộp cho bài tập "${AssignmentTitle || assignmentId}" của lớp "${ClassName || ''}"${GroupName ? ` (nhóm ${GroupName})` : ''}`;
    } else {
      await request
        .input('filePath', sql.NVarChar, filePath)
        .query(`
          INSERT INTO Submissions (AssignmentID, SubmittedBy, FilePath)
          VALUES (@assignmentId, @userId, @filePath)
        `);

      // Lấy thông tin chi tiết để tạo message đẹp
      try {
        const infoRequest = (await poolConnect).request();
        const infoQuery = await infoRequest
          .input('assignmentId', sql.Int, assignmentId)
          .input('userId', sql.Int, userId)
          .query(`
            SELECT A.Title AS AssignmentTitle, C.ClassName, G.GroupName, U.FullName AS StudentName
            FROM Assignments A
            JOIN Projects P ON A.ProjectID = P.ProjectID
            JOIN Groups G ON P.GroupID = G.GroupID
            JOIN Classes C ON G.ClassID = C.ClassID
            JOIN Users U ON U.UserID = @userId
            WHERE A.AssignmentID = @assignmentId
          `);
        console.log('DEBUG infoQuery:', infoQuery.recordset);
        info = infoQuery.recordset[0] || {};
      } catch (err) {
        console.error('❌ Lỗi lấy thông tin tạo message:', err);
      }
      const { AssignmentTitle, ClassName, GroupName, StudentName } = info;
      message = `📥 Sinh viên ${StudentName || userId} vừa nộp bài cho bài tập "${AssignmentTitle || assignmentId}" của lớp "${ClassName || ''}"${GroupName ? ` (nhóm ${GroupName})` : ''}`;
    }

    // 🔍 Tìm giảng viên để gửi thông báo
    const notifyResult = await request
      .input('assignmentIdGetGroup', sql.Int, assignmentId)
      .query(`
        SELECT CU.UserID AS TeacherID
        FROM Assignments A
        JOIN Projects P ON A.ProjectID = P.ProjectID
        JOIN Groups G ON P.GroupID = G.GroupID
        JOIN Class_Users CU ON CU.ClassID = G.ClassID
        WHERE A.AssignmentID = @assignmentIdGetGroup AND CU.AssignedRole = 'Teacher'
      `);

    for (const row of notifyResult.recordset) {
      // Lưu vào CSDL
      await (await poolConnect).request()
        .input('receiverId', sql.Int, row.TeacherID)
        .input('message', sql.NVarChar, message)
        .query('INSERT INTO Notifications (ReceiverID, Message) VALUES (@receiverId, @message)');

      // Gửi socket realtime
      io.emit(`notify-${row.TeacherID}`, { message });
    }

    res.json({ success: true, message });
  } catch (err) {
    console.error('❌ Lỗi nộp bài:', err);
    res.status(500).json({ success: false, message: 'Không thể nộp bài' });
  }
});

// Chấm bài
router.post('/comment', verifyToken, requireRole('teacher'), async (req, res) => {
  const { submissionId, commentBy, content, rating } = req.body;

  try {
    await poolConnect;
    const request = (await poolConnect).request();

    await request
      .input('submissionId', sql.Int, submissionId)
      .input('commentBy', sql.Int, commentBy)
      .input('content', sql.NVarChar, content)
      .input('rating', sql.Int, rating)
      .query(`
        INSERT INTO Comments (SubmissionID, CommentBy, Content, Rating)
        VALUES (@submissionId, @commentBy, @content, @rating)
      `);

    const io = req.app.get('io');
    const studentResult = await (await poolConnect).request()
  .input('submissionId', sql.Int, submissionId)
  .query(`SELECT SubmittedBy FROM Submissions WHERE SubmissionID = @submissionId`);


    const studentId = studentResult.recordset[0]?.SubmittedBy;
    // Lấy thêm thông tin bài tập, lớp, sinh viên
    const infoRequest = (await poolConnect).request();
    const infoQuery = await infoRequest
      .input('submissionId', sql.Int, submissionId)
      .query(`
        SELECT A.Title AS AssignmentTitle, C.ClassName, U.FullName AS StudentName
        FROM Submissions S
        JOIN Assignments A ON S.AssignmentID = A.AssignmentID
        JOIN Projects P ON A.ProjectID = P.ProjectID
        JOIN Groups G ON P.GroupID = G.GroupID
        JOIN Classes C ON G.ClassID = C.ClassID
        JOIN Users U ON S.SubmittedBy = U.UserID
        WHERE S.SubmissionID = @submissionId
      `);
    const { AssignmentTitle, ClassName, StudentName } = infoQuery.recordset[0] || {};
    const msg = `📝 Giảng viên đã chấm bài tập "${AssignmentTitle || ''}" của bạn trong lớp "${ClassName || ''}"`;
    await request
      .input('receiverId', sql.Int, studentId)
      .input('message', sql.NVarChar, msg)
      .query(`INSERT INTO Notifications (ReceiverID, Message) VALUES (@receiverId, @message)`);
    io.emit(`notify-${studentId}`, { message: msg });

    res.json({ success: true, message: '✅ Đã nhận xét và chấm điểm!' });
  } catch (err) {
    console.error('❌ Lỗi chấm bài:', err);
    res.status(500).json({ success: false, message: 'Không thể nhận xét bài làm' });
  }
});
// GET /api/assignment/comment/:submissionId
router.get('/comment/:submissionId', verifyToken, async (req, res) => {
  const { submissionId } = req.params;

  try {
    await poolConnect;
    const result = await (await poolConnect).request()
      .input('submissionId', sql.Int, submissionId)
      .query(`
        SELECT CommentID, SubmissionID, Content AS content, Rating AS rating, CommentedAt
        FROM Comments
        WHERE SubmissionID = @submissionId
        ORDER BY CommentedAt DESC
      `);

    const record = result.recordset[0];
    if (!record) return res.json(null);

    res.json({
      rating: record.rating,
      content: record.content
    });
  } catch (err) {
    console.error('❌ Lỗi GET comment:', err);
    res.status(500).json({ message: 'Không thể lấy nhận xét hiện tại' });
  }
});

router.get('/history/:submissionId', verifyToken, async (req, res) => {
  const { submissionId } = req.params;
  try {
    await poolConnect;
    const request = (await poolConnect).request();
    const result = await request
      .input('submissionId', sql.Int, submissionId)
      .query(`SELECT HistoryID, FilePath, EditedAt, EditedBy
              FROM SubmissionHistory
              WHERE SubmissionID = @submissionId
              ORDER BY EditedAt DESC`);
    res.json(result.recordset);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Lỗi lấy lịch sử' });
  }
});

// Lấy bài tập theo ProjectID
router.get('/project/:projectId', verifyToken, async (req, res) => {
  const { projectId } = req.params;
  try {
    await poolConnect;
    const result = await (await poolConnect).request()
      .input('projectId', sql.Int, projectId)
      .query(`SELECT AssignmentID, ProjectID, Title, Description, Deadline, CreatedAt
              FROM Assignments
              WHERE ProjectID = @projectId
              ORDER BY Deadline ASC`);
    res.json(result.recordset);
  } catch (err) {
    console.error('❌ Lỗi lấy assignments theo project:', err);
    res.status(500).json({ message: 'Không thể lấy bài tập' });
  }
});
// Cập nhật bài tập
router.put('/:id', verifyToken, requireRole('teacher'), async (req, res) => {
  const { id } = req.params;
  const { title, description, deadline } = req.body;

  try {
    await poolConnect;
    const request = (await poolConnect).request();

    const info = await request.input('id', sql.Int, id).query(`
      SELECT A.ProjectID, G.ClassID, C.ClassName
      FROM Assignments A
      JOIN Projects P ON A.ProjectID = P.ProjectID
      JOIN Groups G ON P.GroupID = G.GroupID
      JOIN Classes C ON G.ClassID = C.ClassID
      WHERE A.AssignmentID = @id
    `);

    if (info.recordset.length === 0) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy bài tập' });
    }

    const { ClassID, ClassName } = info.recordset[0];

    await request
      .input('title', sql.NVarChar, title)
      .input('description', sql.NVarChar, description || null)
      .input('deadline', sql.DateTime, deadline)
      .query(`
        UPDATE Assignments
        SET Title = @title, Description = @description, Deadline = @deadline
        WHERE AssignmentID = @id
      `);

    const members = await (await poolConnect).request()
      .input('classId', sql.Int, ClassID)
      .query(`
        SELECT U.UserID FROM Class_Users CU
        JOIN Users U ON CU.UserID = U.UserID
        WHERE CU.ClassID = @classId AND CU.AssignedRole = 'Student'
      `);

    const io = req.app.get('io');
    const message = `🔧 Bài tập trong lớp "${ClassName}" vừa được cập nhật`;

    for (const m of members.recordset) {
      await (await poolConnect).request()
        .input('receiverId', sql.Int, m.UserID)
        .input('message', sql.NVarChar, message)
        .query(`INSERT INTO Notifications (ReceiverID, Message) VALUES (@receiverId, @message)`);
      io.emit(`notify-${m.UserID}`, { message });
    }

    res.json({ success: true, message: '✅ Đã cập nhật và gửi thông báo' });
  } catch (err) {
    console.error('❌ Lỗi cập nhật bài tập:', err);
    res.status(500).json({ success: false, message: 'Không thể cập nhật bài tập' });
  }
});

// Xóa bài tập
router.delete('/:id', verifyToken, requireRole('teacher'), async (req, res) => {
  const { id } = req.params;

  try {
    await poolConnect;
    const pool = await poolConnect;
    const request = pool.request();

    console.log('📛 Đang xoá assignment ID:', id);

    // Lấy thêm ClassName
    const info = await request.input('id', sql.Int, id).query(`
      SELECT A.ProjectID, G.ClassID, C.ClassName
      FROM Assignments A
      JOIN Projects P ON A.ProjectID = P.ProjectID
      JOIN Groups G ON P.GroupID = G.GroupID
      JOIN Classes C ON G.ClassID = C.ClassID
      WHERE A.AssignmentID = @id
    `);

    if (info.recordset.length === 0) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy bài tập' });
    }

    const { ClassID, ClassName } = info.recordset[0];
    if (!ClassID) {
      return res.status(400).json({ success: false, message: 'Không xác định được lớp học' });
    }

    // Xoá bài nộp
    await pool.request().input('id', sql.Int, id).query(`
      DELETE FROM Submissions WHERE AssignmentID = @id
    `);

    // Xoá bài tập
    await pool.request().input('id', sql.Int, id).query(`
      DELETE FROM Assignments WHERE AssignmentID = @id
    `);

    // Gửi thông báo tới sinh viên trong lớp
    const students = await pool.request().input('classId', sql.Int, ClassID).query(`
      SELECT U.UserID FROM Class_Users CU
      JOIN Users U ON CU.UserID = U.UserID
      WHERE CU.ClassID = @classId AND CU.AssignedRole = 'Student'
    `);

    const io = req.app.get('io');
    const message = `🗑️ Một bài tập trong lớp "${ClassName}" đã bị xóa`;

    for (const s of students.recordset) {
      await pool.request()
        .input('receiverId', sql.Int, s.UserID)
        .input('message', sql.NVarChar, message)
        .query(`INSERT INTO Notifications (ReceiverID, Message) VALUES (@receiverId, @message)`);

      io.emit(`notify-${s.UserID}`, { message });
    }

    res.json({ success: true, message: '🗑️ Đã xóa bài tập và gửi thông báo' });
  } catch (err) {
    console.error('❌ Lỗi xóa bài tập:', err);
    res.status(500).json({ success: false, message: 'Không thể xóa bài tập', error: err.message });
  }
});
router.post('/create-by-class', verifyToken, requireRole('teacher'), async (req, res) => {
  const { classId, title, description, deadline } = req.body;
  const pool = await poolConnect;

  // 1. Lấy các đề tài đã được duyệt trong lớp
  const projects = await pool.request()
    .input('classId', sql.Int, classId)
    .query(`
      SELECT P.ProjectID, G.GroupID
      FROM Projects P
      JOIN Groups G ON P.GroupID = G.GroupID
      WHERE G.ClassID = @classId AND P.Status = 'Approved'
    `);

  const rows = projects.recordset;
  if (!rows.length) return res.status(404).json({ message: 'Chưa có đề tài được duyệt.' });

  // 2. Với mỗi project tạo assignment (tạo mới request cho mỗi lần lặp)
  for (const { ProjectID } of rows) {
    await pool.request()
      .input('projectId', sql.Int, ProjectID)
      .input('title', sql.NVarChar, title)
      .input('description', sql.NVarChar, description || null)
      .input('deadline', sql.DateTime, deadline)
      .query(`
        INSERT INTO Assignments (ProjectID, Title, Description, Deadline)
        VALUES (@projectId, @title, @description, @deadline)
      `);
  }

  // 3. Gửi thông báo real-time tới tất cả sinh viên lớp
  const students = await pool.request()
    .input('classId', sql.Int, classId)
    .query(`
      SELECT U.UserID
      FROM Class_Users CU
      JOIN Users U ON CU.UserID = U.UserID
      WHERE CU.ClassID = @classId AND CU.AssignedRole = 'Student'
    `);

  const message = `📘 Giảng viên đã giao bài tập "${title}" cho cả lớp.`;
  const io = req.app.get('io');
  for (const s of students.recordset) {
    await pool.request()
      .input('receiverId', sql.Int, s.UserID)
      .input('message', sql.NVarChar, message)
      .query('INSERT INTO Notifications (ReceiverID, Message) VALUES (@receiverId, @message)');
    io.emit(`notify-${s.UserID}`, { message });
  }

  res.json({ success: true, message: '✅ Đã giao bài cho cả lớp.' });
});
// GET /submission/assignment/:assignmentId
router.get('/submission/assignment/:assignmentId', verifyToken, async (req, res) => {
  const { assignmentId } = req.params;
  try {
    const result = await (await poolConnect).request()
      .input('assignmentId', sql.Int, assignmentId)
      .query(`
        SELECT S.SubmissionID, S.FilePath, S.SubmittedBy, S.SubmittedAt, S.LastEditedAt,
               U.FullName
        FROM Submissions S
        JOIN Users U ON S.SubmittedBy = U.UserID
        WHERE S.AssignmentID = @assignmentId
        ORDER BY ISNULL(S.LastEditedAt, S.SubmittedAt) DESC
      `);
    res.json(result.recordset);
  } catch (err) {
    console.error('❌ Lỗi lấy submissions:', err);
    res.status(500).json({ message: 'Không thể lấy danh sách bài nộp' });
  }
});
router.get('/submission/history/:submissionId', verifyToken, async (req, res) => {
  const { submissionId } = req.params;
  try {
    const result = await (await poolConnect).request()
      .input('submissionId', sql.Int, submissionId)
      .query(`
        SELECT H.FilePath, H.EditedAt, U.FullName
        FROM SubmissionHistory H
        JOIN Users U ON H.EditedBy = U.UserID
        WHERE H.SubmissionID = @submissionId
        ORDER BY H.EditedAt DESC
      `);
    res.json(result.recordset);
  } catch (err) {
    res.status(500).json({ message: 'Không thể lấy lịch sử chỉnh sửa' });
  }
});
module.exports = router;
