const express = require('express');
const router = express.Router();
const { sql, poolConnect } = require('../db');
const { verifyToken } = require('../middleware/auth');

// Tạo lớp học mới
router.post('/create', async (req, res) => {
  const { className, classCode, semester, year, teacherMaSo } = req.body;

  // Validation
  if (!classCode || !classCode.trim()) {
    return res.status(400).json({ message: '❌ Mã lớp không được để trống!' });
  }
  if (!className || !className.trim()) {
    return res.status(400).json({ message: '❌ Tên lớp không được để trống!' });
  }
  if (!semester) {
    return res.status(400).json({ message: '❌ Vui lòng chọn học kỳ!' });
  }
  if (!year || year < 2000 || year > 2100) {
    return res.status(400).json({ message: '❌ Năm học phải từ 2000-2100!' });
  }

  // Kiểm tra học kỳ hợp lệ
  const validSemesters = ['HK1A', 'HK1B', 'HK2A', 'HK2B', 'HK Hè'];
  if (!validSemesters.includes(semester)) {
    return res.status(400).json({ message: '❌ Học kỳ không hợp lệ!' });
  }

  try {
    await poolConnect;
    const request = (await poolConnect).request();

    // 1. Kiểm tra giảng viên trước (nếu có)
    let teacherUserId = null;
    if (teacherMaSo) {
      const check = await (await poolConnect).request()
        .input('maSo', sql.NVarChar, teacherMaSo)
        .query(`
          SELECT UserID, RoleID FROM Users WHERE MaSo = @maSo
        `);

      if (check.recordset.length === 0 || check.recordset[0].RoleID !== 2) {
        return res.status(400).json({ message: '❌ Mã số không tồn tại hoặc không phải giảng viên' });
      }

      teacherUserId = check.recordset[0].UserID;
    }

    // 2. Tạo lớp
    const result = await request
      .input('classCode', sql.NVarChar, classCode.trim())
      .input('className', sql.NVarChar, className.trim())
      .input('semester', sql.NVarChar, semester)
      .input('year', sql.Int, year)
      .query(`
        INSERT INTO Classes (ClassCode, ClassName, Semester, Year)
        OUTPUT INSERTED.ClassID
        VALUES (@classCode, @className, @semester, @year)
      `);

    const classId = result.recordset[0].ClassID;

    // 3. Gán giảng viên vào lớp (nếu có)
    if (teacherUserId) {
      await (await poolConnect).request()
        .input('classId', sql.Int, classId)
        .input('userId', sql.Int, teacherUserId)
        .input('assignedRole', sql.NVarChar, 'Teacher')
        .query(`
          INSERT INTO Class_Users (ClassID, UserID, AssignedRole)
          VALUES (@classId, @userId, @assignedRole)
        `);
    }

    res.json({ success: true, message: '✅ Tạo lớp học thành công!' });
  } catch (err) {
    console.error('❌ Lỗi tạo lớp hoặc gán giảng viên:', err);
    res.status(500).json({ success: false, message: 'Tạo lớp học thất bại hoặc sai giảng viên' });
  }
});
// Tìm lớp theo tên
router.get('/search', verifyToken, async (req, res) => {
  const { className } = req.query;
  
  try {
    await poolConnect;
    const result = await (await poolConnect).request()
      .input('className', sql.NVarChar, className)
      .query(`
        SELECT ClassID, ClassName
        FROM Classes
        WHERE ClassName = @className
      `);
    
    if (result.recordset.length > 0) {
      res.json(result.recordset[0]);
    } else {
      res.status(404).json({ message: 'Không tìm thấy lớp' });
    }
  } catch (err) {
    console.error('❌ Lỗi tìm lớp:', err);
    res.status(500).json({ message: 'Không thể tìm lớp' });
  }
});

// GET /api/classes/:classId
router.get('/:classId', verifyToken, async (req, res) => {
  const { classId } = req.params;
  try {
    await poolConnect;
    const result = await (await poolConnect).request()
      .input('classId', sql.Int, classId)
      .query(`SELECT ClassID, ClassName, ClassCode FROM Classes WHERE ClassID = @classId`);

    if (result.recordset.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy lớp' });
    }

    res.json(result.recordset[0]);
  } catch (err) {
    console.error('❌ Lỗi lấy thông tin lớp:', err);
    res.status(500).json({ message: 'Lỗi server khi lấy thông tin lớp' });
  }
});


// Lấy lớp theo user (student)
router.get('/user/:userId', verifyToken, async (req, res) => {
  const { userId } = req.params;
  try {
    await poolConnect;
    const result = await (await poolConnect).request()
      .input('userId', sql.Int, userId)
      .query(`
        SELECT C.ClassID, C.ClassName, C.ClassCode, C.Semester, C.Year
        FROM Classes C
        JOIN Class_Users CU ON C.ClassID = CU.ClassID
        WHERE CU.UserID = @userId
      `);
    res.json(result.recordset);
  } catch (err) {
    console.error('❌ Lỗi SQL lớp sinh viên:', err);
    res.status(500).json({ message: 'Lỗi lấy lớp của sinh viên' });
  }
});

// Lấy lớp theo giáo viên
router.get('/teacher/:teacherId', verifyToken, async (req, res) => {
  const { teacherId } = req.params;
  console.log('📥 Gọi API lớp giáo viên với teacherId =', teacherId);

  try {
    await poolConnect;
    const request = (await poolConnect).request();
    request.input('teacherId', sql.Int, teacherId);

    const result = await request.query(`
  SELECT C.ClassID, C.ClassName, C.ClassCode, C.Semester, C.Year
  FROM Classes C
  JOIN Class_Users CU ON C.ClassID = CU.ClassID
  WHERE CU.UserID = @teacherId AND CU.AssignedRole = 'Teacher'
`);


    console.log('✅ Truy vấn xong:', result.recordset);
    res.json(result.recordset);
  } catch (err) {
    console.error('❌ Lỗi SQL lớp giáo viên:', err);
    res.status(500).json({ message: 'Lỗi server khi lấy lớp của giáo viên' });
  }
});
router.get('/', async (req, res) => {
  try {
    await poolConnect;
    const result = await (await poolConnect).request()
      .query(`SELECT * FROM Classes ORDER BY CreatedAt DESC`);
    res.json(result.recordset);
  } catch (err) {
    console.error('❌ Lỗi lấy danh sách lớp:', err);
    res.status(500).json({ message: 'Không thể lấy danh sách lớp học' });
  }
});
router.put('/update/:classId', async (req, res) => {
  const { classId } = req.params;
  const { classCode, className, semester, year } = req.body;

  try {
    await poolConnect;
    const request = (await poolConnect).request();
    await request
      .input('classId', sql.Int, classId)
      .input('classCode', sql.NVarChar, classCode)
      .input('className', sql.NVarChar, className)
      .input('semester', sql.NVarChar, semester)
      .input('year', sql.Int, year)
      .query(`
        UPDATE Classes
        SET ClassCode = @classCode,
            ClassName = @className,
            Semester = @semester,
            Year = @year
        WHERE ClassID = @classId
      `);
    res.json({ success: true, message: '✅ Đã cập nhật lớp học' });
  } catch (err) {
    console.error('❌ Lỗi cập nhật lớp:', err);
    res.status(500).json({ message: 'Không thể cập nhật lớp học' });
  }
});
router.delete('/:classId', async (req, res) => {
  const { classId } = req.params;

  try {
    await poolConnect;

    // 1. Xóa tất cả các thành viên khỏi lớp
    await (await poolConnect).request()
      .input('classId', sql.Int, classId)
      .query(`DELETE FROM Class_Users WHERE ClassID = @classId`);

    // 2. Xóa lớp
    await (await poolConnect).request()
      .input('classId', sql.Int, classId)
      .query(`DELETE FROM Classes WHERE ClassID = @classId`);

    res.json({ success: true, message: '🗑️ Đã xóa lớp và toàn bộ thành viên trong lớp' });
  } catch (err) {
    console.error('❌ Lỗi xóa lớp:', err);
    res.status(500).json({ message: 'Không thể xóa lớp học' });
  }
});

// Lấy danh sách thành viên trong lớp (sinh viên + giáo viên)
router.get('/:classId/members', async (req, res) => {
  const { classId } = req.params;

  try {
    await poolConnect;
    const result = await (await poolConnect).request()
      .input('classId', sql.Int, classId)
      .query(`
        SELECT CU.UserID, U.FullName, U.Email, CU.AssignedRole
        FROM Class_Users CU
        JOIN Users U ON CU.UserID = U.UserID
        WHERE CU.ClassID = @classId
      `);

    res.json(result.recordset);
  } catch (err) {
    console.error('❌ Lỗi lấy thành viên lớp:', err);
    res.status(500).json({ message: 'Không thể lấy danh sách thành viên' });
  }
});
router.post('/assign', async (req, res) => {
  const { classId, maSo } = req.body;

  try {
    await poolConnect;
    const request = (await poolConnect).request();

    // Lấy UserID từ MaSo
    const userRes = await (await poolConnect).request()
      .input('maSo', sql.NVarChar, maSo)
      .query(`SELECT UserID, RoleID FROM Users WHERE MaSo = @maSo`);

    if (userRes.recordset.length === 0) {
      return res.status(404).json({ message: '❌ Mã số không tồn tại' });
    }

    const userId = userRes.recordset[0].UserID;
    const roleId = userRes.recordset[0].RoleID;

    // Kiểm tra xem user đã tồn tại trong lớp chưa
    const exists = await request
      .input('classId', sql.Int, classId)
      .input('userId', sql.Int, userId)
      .query(`
        SELECT * FROM Class_Users
        WHERE ClassID = @classId AND UserID = @userId
      `);

    if (exists.recordset.length > 0) {
      return res.status(400).json({ message: '❌ Thành viên đã có trong lớp!' });
    }

    let assignedRole = '';
    if (roleId === 2) assignedRole = 'Teacher';
    else if (roleId === 3) assignedRole = 'Student';
    else return res.status(400).json({ message: '❌ User không phải sinh viên hoặc giảng viên' });

    // Thêm vào lớp
    await (await poolConnect).request()
      .input('classId', sql.Int, classId)
      .input('userId', sql.Int, userId)
      .input('assignedRole', sql.NVarChar, assignedRole)
      .query(`
        INSERT INTO Class_Users (ClassID, UserID, AssignedRole)
        VALUES (@classId, @userId, @assignedRole)
      `);

    res.json({ success: true, message: '✅ Đã thêm thành viên vào lớp' });
  } catch (err) {
    console.error('❌ Lỗi thêm thành viên vào lớp:', err);
    res.status(500).json({ message: 'Lỗi thêm thành viên: ' + err.message });
  }
});


router.delete('/:classId/member/:userId', async (req, res) => {
  const { classId, userId } = req.params;
  try {
    await poolConnect;
   
    // Xóa bình thường
    await (await poolConnect).request()
      .input('classId', sql.Int, classId)
      .input('userId', sql.Int, userId)
      .query(`DELETE FROM Class_Users WHERE ClassID = @classId AND UserID = @userId`);

    res.json({ success: true, message: '🗑️ Đã xóa thành viên khỏi lớp' });
  } catch (err) {
    console.error('❌ Lỗi xóa thành viên lớp:', err);
    res.status(500).json({ message: 'Lỗi xóa thành viên' });
  }
});

module.exports = router;
