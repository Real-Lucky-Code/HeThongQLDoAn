// db.js
const sql = require('mssql');
require('dotenv').config();

const config = {
  user: process.env.DB_USER,
  password: process.env.DB_PASS,
  server: process.env.DB_SERVER,
  database: process.env.DB_NAME,
  options: {
    encrypt: false,
    trustServerCertificate: true
  }
};

const pool = new sql.ConnectionPool(config);
const poolConnect = pool.connect();

async function connectDB() {
  try {
    await poolConnect;
    console.log('✅ SQL Server connected!');
  } catch (err) {
    console.error('❌ DB Connection Error:', err);
  }
}

module.exports = { sql, pool, poolConnect, connectDB };
