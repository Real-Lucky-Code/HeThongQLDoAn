const express = require('express');
const router = express.Router();
const multer = require('multer');
const xlsx = require('xlsx');
const path = require('path');
const fs = require('fs');
const { sql, poolConnect } = require('../db');
const { verifyToken, requireRole } = require('../middleware/auth');
const bcrypt = require('bcrypt');
const saltRounds = 10;

const upload = multer({ dest: 'uploads/' });

router.post('/:classId', verifyToken, upload.single('file'), async (req, res) => {
  const { classId } = req.params;
  let filePath = null;

  console.log('🚀 Import request received for class:', classId);
  console.log('🔐 User:', req.user);

  if (!req.file) {
    console.log('❌ No file uploaded');
    return res.status(400).json({ message: 'Không có file' });
  }

  // Lưu đường dẫn file để xóa sau
  filePath = path.join(__dirname, '..', req.file.path);

  try {
    console.log('📁 File uploaded:', req.file.originalname);
    console.log('📂 File path:', req.file.path);

    await poolConnect;

    const workbook = xlsx.readFile(filePath);
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    const rows = xlsx.utils.sheet_to_json(sheet);

    console.log('📊 Found', rows.length, 'rows in file');
    console.log('📋 First row sample:', rows[0]);

    const errors = [];
    let addedCount = 0;
    let skippedCount = 0;

         for (const row of rows) {
       const maSo = String(row['MaSo']); // Chuyển thành string
       const fullName = row['FullName'] || row['Họ tên'];
       const email = row.Email;
       const dobRaw = row['BirthDate'] || row['Ngày sinh'];
      let dob;

      try {
        if (typeof dobRaw === 'string') {
          const parts = dobRaw.split('/');
          if (parts.length === 3) {
            dob = new Date(`${parts[2]}-${parts[1]}-${parts[0]}`);
          } else {
            throw new Error('Ngày sinh sai định dạng');
          }
        } else if (typeof dobRaw === 'number') {
          const parsed = xlsx.SSF.parse_date_code(dobRaw);
          dob = new Date(parsed.y, parsed.m - 1, parsed.d);
        } else {
          throw new Error('Ngày sinh không hợp lệ');
        }
      } catch (e) {
        errors.push(`⚠️ Lỗi ngày sinh ở user ${maSo}: ${e.message}`);
        continue;
      }

             if (!maSo || !fullName || !dob || !email) {
         errors.push(`❌ Thiếu dữ liệu ở dòng có MaSo: ${maSo}`);
         continue;
       }

      const pool = await poolConnect;
      
      // Kiểm tra user đã tồn tại bằng MaSo
      const existing = await pool.request()
        .input('maSo', sql.NVarChar, maSo)
        .query('SELECT * FROM Users WHERE MaSo = @maSo');

             if (existing.recordset.length === 0) {
         let username = fullName.normalize('NFD').replace(/[ \u0300-\u036f]/g, '').replace(/\s+/g, '').toLowerCase();
         let usernameBase = username;
         let usernameIndex = 1;
         while (true) {
           const usernameCheck = await pool.request()
             .input('username', sql.NVarChar, username)
             .query('SELECT * FROM Users WHERE Username = @username');
           if (usernameCheck.recordset.length === 0) break;
           username = usernameBase + usernameIndex;
           usernameIndex++;
         }
         const password = dob.toISOString().split('T')[0].replace(/-/g, '');
         const hashedPassword = await bcrypt.hash(password, saltRounds);

         // Thêm user mới với MaSo, mặc định role = 3 (sinh viên)
         await pool.request()
           .input('maSo', sql.NVarChar, maSo)
           .input('username', sql.NVarChar, username)
           .input('password', sql.NVarChar, hashedPassword)
           .input('fullName', sql.NVarChar, fullName)
           .input('email', sql.NVarChar, email)
           .input('dob', sql.Date, dob)
           .input('roleId', sql.Int, 3) // Mặc định sinh viên
           .query(`
             INSERT INTO Users (MaSo, Username, Password, FullName, Email, DateOfBirth, RoleID)
             VALUES (@maSo, @username, @password, @fullName, @email, @dob, @roleId)
           `);
         console.log('✅ Created user (Student):', maSo);
       } else {
         console.log('⏭️ User already exists:', maSo);
       }

      // Kiểm tra user đã trong lớp chưa bằng MaSo
      const assign = await pool.request()
        .input('classId', sql.Int, classId)
        .input('maSo', sql.NVarChar, maSo)
        .query(`
          SELECT cu.* FROM Class_Users cu
          JOIN Users u ON cu.UserID = u.UserID
          WHERE cu.ClassID = @classId AND u.MaSo = @maSo
        `);

      if (assign.recordset.length === 0) {
        // Lấy UserID từ MaSo để gán vào lớp
        const userResult = await pool.request()
          .input('maSo', sql.NVarChar, maSo)
          .query('SELECT UserID FROM Users WHERE MaSo = @maSo');
        
        const userId = userResult.recordset[0].UserID;
        
                 // Lấy role hiện tại của user để gán vào lớp
         const userRoleResult = await pool.request()
           .input('maSo', sql.NVarChar, maSo)
           .query('SELECT RoleID FROM Users WHERE MaSo = @maSo');
         
         const userRoleId = userRoleResult.recordset[0].RoleID;
         
         await pool.request()
           .input('classId', sql.Int, classId)
           .input('userId', sql.Int, userId)
           .input('assignedRole', sql.NVarChar, userRoleId === 2 ? 'Teacher' : 'Student')
           .query(`
             INSERT INTO Class_Users (ClassID, UserID, AssignedRole)
             VALUES (@classId, @userId, @assignedRole)
           `);
        console.log('✅ Added to class:', maSo);
        addedCount++;
      } else {
        skippedCount++;
        console.log('⏭️ Already in class:', maSo);
      }
    }

    const message = `✅ Import hoàn tất: ${addedCount} thêm mới, ${skippedCount} bỏ qua`;
    res.json({ success: true, message, errors, addedCount, skippedCount });

  } catch (err) {
    console.error('❌ Lỗi import file:', err);
    console.error('❌ Error stack:', err.stack);
    res.status(500).json({ message: 'Lỗi import file', error: err.message });
  } finally {
    // Luôn xóa file tạm thời, dù có lỗi hay không
    if (filePath && fs.existsSync(filePath)) {
      try {
        fs.unlinkSync(filePath);
        console.log('🗑️ Deleted temp file:', filePath);
      } catch (err) {
        console.error('⚠️ Không thể xoá file tạm:', err);
      }
    }
  }
});

module.exports = router;
