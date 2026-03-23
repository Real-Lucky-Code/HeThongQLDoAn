const jwt = require('jsonwebtoken');

// Kiểm tra token có hợp lệ không
function verifyToken(req, res, next) {
  const authHeader = req.headers['authorization'];

  if (!authHeader) {
    return res.status(403).json({ message: '❌ Không có token' });
  }

  const token = authHeader.split(' ')[1];

  if (!token) {
    return res.status(403).json({ message: '❌ Token không hợp lệ' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ message: '⛔ Token hết hạn hoặc sai' });
  }
}

// Middleware kiểm tra vai trò người dùng
function requireRole(requiredRole) {
  return (req, res, next) => {
    console.log('🔐 Checking role:', { 
      userRole: req.user.role, 
      requiredRole: requiredRole,
      userId: req.user.id 
    });
    
    // Chấp nhận cả chữ hoa và chữ thường
    const userRole = req.user.role?.toLowerCase();
    const requiredRoleLower = requiredRole.toLowerCase();
    
    if (userRole !== requiredRoleLower) {
      console.log('❌ Access denied:', { userRole: req.user.role, requiredRole });
      return res.status(403).json({ message: '🚫 Không có quyền truy cập' });
    }
    console.log('✅ Access granted for role:', requiredRole);
    next();
  };
}

module.exports = { verifyToken, requireRole };
