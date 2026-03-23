import React, { useEffect, useState } from 'react';
import API from '../services/api';

const UserManagement = ({ user }) => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const [selectedRole, setSelectedRole] = useState(null);
  const [adminPassword, setAdminPassword] = useState('');
  const [actionType, setActionType] = useState(''); 
  const [tempRoles, setTempRoles] = useState({}); 

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await API.get('/users', {
        headers: { Authorization: `Bearer ${token}` }
      });
      setUsers(res.data);
      
      // Khởi tạo tempRoles với giá trị hiện tại
      const initialTempRoles = {};
      res.data.forEach(user => {
        initialTempRoles[user.UserID] = user.RoleID;
      });
      setTempRoles(initialTempRoles);
      
      setLoading(false);
    } catch (err) {
      console.error('❌ Lỗi lấy danh sách người dùng:', err);
      setLoading(false);
    }
  };

  const handleDropdownChange = (userId, newRoleId) => {
    setTempRoles(prev => ({
      ...prev,
      [userId]: newRoleId
    }));
  };

  const handleRoleChange = (userId) => {
    const newRoleId = tempRoles[userId];
    if (newRoleId !== users.find(u => u.UserID === userId)?.RoleID) {
      setSelectedUser(userId);
      setSelectedRole(newRoleId);
      setActionType('role');
      setShowPasswordModal(true);
    }
  };

  const handleStatusChange = (userId, isActive) => {
    setSelectedUser(userId);
    setSelectedRole(isActive);
    setActionType('status');
    setShowPasswordModal(true);
  };

  const confirmAction = async () => {
    try {
      const token = localStorage.getItem('token');
      
      if (actionType === 'role') {
        await API.put(`/users/${selectedUser}/role`, { 
          roleId: selectedRole,
          adminPassword: adminPassword
        }, {
          headers: { Authorization: `Bearer ${token}` }
        });
        setMessage('✅ Đã cập nhật quyền người dùng');
        console.log('✅ Thay đổi quyền thành công');
      } else if (actionType === 'status') {
        await API.put(`/users/${selectedUser}/status`, { 
          isActive: selectedRole,
          adminPassword: adminPassword
        }, {
          headers: { Authorization: `Bearer ${token}` }
        });
        const statusText = selectedRole ? 'bỏ chặn' : 'chặn';
        setMessage(`✅ Đã ${statusText} người dùng`);
        console.log(`✅ ${statusText} người dùng thành công`);
      }
      
      setShowPasswordModal(false);
      setAdminPassword('');
      setSelectedUser(null);
      setSelectedRole(null);
      setActionType('');
      fetchUsers();
      
      setTimeout(() => setMessage(''), 3000);
    } catch (err) {
      console.error('❌ Lỗi thực hiện hành động:', err);
      setMessage(err.response?.data?.message || '❌ Không thể thực hiện hành động');
      setTimeout(() => setMessage(''), 3000);
    }
  };

  const getRoleName = (roleId) => {
    const roles = { 1: 'Admin', 2: 'Giảng viên', 3: 'Sinh viên' };
    return roles[roleId] || 'Không xác định';
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('vi-VN');
  };

  if (loading) {
    return (
      <div className="container py-4">
        <div className="text-center">
          <div className="spinner-border" role="status">
            <span className="visually-hidden">Loading...</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container py-4">
      <h2 className="fw-bold mb-4">
        <i className="bi bi-people-fill me-2 text-primary"></i>
        Quản lý người dùng
      </h2>

      {message && (
        <div className={`alert ${message.includes('✅') ? 'alert-success' : 'alert-danger'} alert-dismissible fade show`}>
          {message}
          <button type="button" className="btn-close" onClick={() => setMessage('')}></button>
        </div>
      )}

      <div className="card shadow-sm">
        <div className="card-body">
          <div className="table-responsive">
            <table className="table table-hover">
              <thead className="table-dark">
                <tr>
                  <th>ID</th>
                  <th>Họ tên</th>
                  <th>Email</th>
                  <th>Mã số</th>
                  <th>Quyền hiện tại</th>
                  <th>Thay đổi quyền</th>
                  <th>Trạng thái</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {users.map(user => (
                  <tr key={user.UserID}>
                    <td>{user.UserID}</td>
                    <td>{user.FullName}</td>
                    <td>{user.Email}</td>
                    <td>{user.MaSo || '-'}</td>
                    <td>
                      <span className="badge bg-info">{user.RoleName}</span>
                    </td>
                    <td>
                      <div className="d-flex gap-2">
                        <select 
                          className="form-select form-select-sm"
                          value={tempRoles[user.UserID] || user.RoleID}
                          onChange={(e) => handleDropdownChange(user.UserID, parseInt(e.target.value))}
                          disabled={user.UserID === JSON.parse(localStorage.getItem('user'))?.UserID}
                        >
                          <option value={1}>Admin</option>
                          <option value={2}>Giảng viên</option>
                          <option value={3}>Sinh viên</option>
                        </select>
                        <button
                          className="btn btn-sm btn-primary"
                          onClick={() => handleRoleChange(user.UserID)}
                          disabled={user.UserID === JSON.parse(localStorage.getItem('user'))?.UserID}
                        >
                          <i className="bi bi-check-circle"></i>
                        </button>
                      </div>
                    </td>
                    <td>
                      <span className={`badge ${user.IsActive ? 'bg-success' : 'bg-danger'}`}>
                        {user.IsActive ? 'Hoạt động' : 'Bị chặn'}
                      </span>
                    </td>
                    <td>
                      <button
                        className={`btn btn-sm ${user.IsActive ? 'btn-warning' : 'btn-success'}`}
                        onClick={() => handleStatusChange(user.UserID, !user.IsActive)}
                        disabled={user.UserID === JSON.parse(localStorage.getItem('user'))?.UserID}
                      >
                        {user.IsActive ? 'Chặn' : 'Bỏ chặn'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Modal xác nhận mật khẩu */}
      {showPasswordModal && (
        <>
          <div className="modal fade show" style={{ display: 'block', zIndex: 1050 }} tabIndex="-1">
            <div className="modal-dialog" style={{ marginTop: '100px' }}>
              <div className="modal-content">
                <div className="modal-header">
                  <h5 className="modal-title">
                    {actionType === 'role' ? 'Xác nhận thay đổi quyền' : 'Xác nhận thay đổi trạng thái'}
                  </h5>
                  <button 
                    type="button" 
                    className="btn-close" 
                    onClick={() => {
                      setShowPasswordModal(false);
                      setAdminPassword('');
                      setSelectedUser(null);
                      setSelectedRole(null);
                      setActionType('');
                    }}
                  ></button>
                </div>
                <div className="modal-body">
                  <p>
                    {actionType === 'role' 
                      ? 'Vui lòng nhập mật khẩu admin để xác nhận thay đổi quyền:'
                      : 'Vui lòng nhập mật khẩu admin để xác nhận thay đổi trạng thái:'
                    }
                  </p>
                  <input
                    type="password"
                    className="form-control"
                    placeholder="Nhập mật khẩu admin"
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    onKeyPress={(e) => {
                      if (e.key === 'Enter' && adminPassword.trim()) {
                        confirmAction();
                      }
                    }}
                  />
                </div>
                <div className="modal-footer">
                  <button 
                    type="button" 
                    className="btn btn-secondary" 
                    onClick={() => {
                      setShowPasswordModal(false);
                      setAdminPassword('');
                      setSelectedUser(null);
                      setSelectedRole(null);
                      setActionType('');
                    }}
                  >
                    Hủy
                  </button>
                  <button 
                    type="button" 
                    className="btn btn-primary" 
                    onClick={confirmAction}
                    disabled={!adminPassword.trim()}
                  >
                    Xác nhận
                  </button>
                </div>
              </div>
            </div>
          </div>
          <div className="modal-backdrop fade show" style={{ zIndex: 1040 }}></div>
        </>
      )}

      <div className="mt-3">
        <div className="alert alert-info">
          <h6><i className="bi bi-info-circle me-2"></i>Lưu ý:</h6>
          <ul className="mb-0">
            <li>Không thể thay đổi quyền hoặc chặn chính mình</li>
            <li>Không hiển thị admin khác trong danh sách</li>
            <li>Người dùng bị chặn sẽ không thể đăng nhập</li>
            <li>Người dùng sẽ nhận thông báo khi bị chặn/bỏ chặn</li>
            <li>Chỉ admin mới có quyền truy cập trang này</li>
          </ul>
        </div>
      </div>
    </div>
  );
};

export default UserManagement; 