const bcrypt = require('bcrypt');
const { sql, poolConnect } = require('./db');

async function migratePasswords() {
  try {
    await poolConnect;
    const pool = await poolConnect;

    const result = await pool.request().query(`
      SELECT UserID, Password FROM Users
    `);

    let updated = 0;
    for (const user of result.recordset) {
      const plainPassword = user.Password;

      // Nếu mật khẩu có vẻ chưa mã hóa (ngắn hơn 30 ký tự)
      if (plainPassword.length < 30) {
        const hashed = await bcrypt.hash(plainPassword, 10);

        await pool.request()
          .input('userId', sql.Int, user.UserID)
          .input('hashed', sql.NVarChar, hashed)
          .query(`UPDATE Users SET Password = @hashed WHERE UserID = @userId`);

        console.log(`🔐 Đã mã hóa mật khẩu cho UserID: ${user.UserID}`);
        updated++;
      }
    }

    console.log(`🎉 Đã cập nhật ${updated} tài khoản.`);
    process.exit();

  } catch (err) {
    console.error('❌ Lỗi khi migrate mật khẩu:', err);
    process.exit(1);
  }
}

migratePasswords();
