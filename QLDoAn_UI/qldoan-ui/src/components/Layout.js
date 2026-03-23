import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { io } from 'socket.io-client';
import API from '../services/api';
import logo from '../assets/logo.png'; 
export default function Layout({ children, unreadCount, setUnreadCount }) {
  const navigate = useNavigate();
  const user = JSON.parse(localStorage.getItem('user'));
  const socket = io('http://localhost:3000');

  const fetchUnreadCount = async () => {
    if (!user?.UserID) return;
    
    try {
      const token = localStorage.getItem('token');
      const res = await API.get(`/notifications/${user.UserID}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      const unreadNotifications = res.data.filter(n => !n.IsRead);
      setUnreadCount(unreadNotifications.length);
    } catch (err) {
      console.error('❌ Lỗi lấy số thông báo chưa đọc:', err);
    }
  };

  useEffect(() => {
    if (user) {
      fetchUnreadCount();
      
      // Lắng nghe thông báo realtime
      socket.on(`notify-${user.UserID}`, (data) => {
        console.log('🔔 Nhận thông báo realtime:', data);
        fetchUnreadCount();
        
        // Nếu là thông báo thay đổi quyền, hiển thị alert
        if (data.type === 'role_change') {
          alert(`🔔 Thông báo: ${data.message}`);
        }
      });
      
      // Lắng nghe thông báo cho user cụ thể
      socket.on(`user-${user.UserID}-notification`, (data) => {
        console.log('🔔 Nhận thông báo user:', data);
        fetchUnreadCount();
        
        // Nếu là thông báo thay đổi quyền, hiển thị alert
        if (data.type === 'role_change') {
          alert(`🔔 Thông báo: ${data.message}`);
        }
      });
    }
    
    return () => {
      if (user) {
        socket.off(`notify-${user.UserID}`);
        socket.off(`user-${user.UserID}-notification`);
      }
    };
  }, [user, setUnreadCount]);

  const handleLogout = () => {
    localStorage.clear();
    navigate('/');
  };

  return (
    <div className="layout-wrapper d-flex flex-column min-vh-100">
      <header>
        <nav className="navbar navbar-expand-lg navbar-light bg-light border-bottom shadow-sm py-3 fixed-top">
          <div className="container d-flex justify-content-between align-items-center">
            {/* Left side: Logo + Thông báo + Admin */}
            <div className="d-flex align-items-center">
              <div
                className="navbar-brand d-flex align-items-center fw-bold qlda-logo me-3"
                style={{ cursor: 'pointer' }}
                onClick={() => navigate('/')}
              >
                <img src={logo} alt="Logo" style={{ height: 32 }} className="me-2" />
                <span style={{ fontSize: 20 }}>HUTECH TuT</span>
              </div>

              {/* Nếu có quyền student/teacher */}
              {user && (user.RoleID === 2 || user.RoleID === 3) && (
                <Link
                  to={user.RoleID === 3 ? '/student/notifications' : '/teacher/notifications'}
                  className="btn btn-outline-primary position-relative"
                >
                  <i className="bi bi-bell-fill"></i>
                  {unreadCount > 0 && (
                    <span 
                      className="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger"
                      style={{ fontSize: '0.6rem', transform: 'translate(-50%, -50%)' }}
                    >
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                  )}
                </Link>
              )}
            </div>

            {/* Right side: Login/Register/User */}
            <div className="d-flex align-items-center">
              {!user ? (
                <>
                  <Link to="/login" className="btn btn-primary me-2">
                    <i className="bi bi-box-arrow-in-right me-1"></i> Đăng nhập
                  </Link>
                  <Link to="/register" className="btn btn-outline-primary">
                    <i className="bi bi-pencil-square me-1"></i> Đăng ký
                  </Link>
                </>
              ) : (
                <>
                  <span className="text-secondary me-3 fw-semibold">{user.FullName}</span>
                  <button onClick={handleLogout} className="btn btn-outline-danger">
                    <i className="bi bi-box-arrow-right me-1"></i> Đăng xuất
                  </button>
                </>
              )}
            </div>
          </div>
        </nav>
      </header>


      {/* Body */}
      <main className="flex-grow-1 mt-5 pt-3">
        <div className="container" style={{ maxWidth: 1200, minHeight: 500 }}>
          {children}
        </div>
      </main>

      {/* Footer */}
      <footer className="bg-light border-top shadow-lg py-4 mt-5">
        <div className="container">
          <div className="row">
            {/* Thương hiệu */}
            <div className="col-md-4 mb-3">
              <div className="footer-logo d-flex align-items-center fw-bold mb-2" style={{ cursor: 'pointer' }} onClick={() => navigate('/')}>
                <img src={logo} alt="Logo" style={{ height: 32 }} className="me-2" />
                <span>HUTECH TuT</span>
              </div>

              <p className="text-muted small">
                Hệ thống quản lý đề tài và lớp học<br />
                dành cho sinh viên và giảng viên.
              </p>

            </div>

            {/* Liên kết nhanh */}
            <div className="col-md-4 mb-3">
              <h6 className="fw-bold text-dark">Liên kết nhanh</h6>
              <ul className="list-unstyled small">
                <li>
                  <Link to="/" className="text-decoration-none text-muted">Trang chủ</Link>
                </li>
                <li>
                  <Link to="/privacy" className="text-decoration-none text-muted">Chính sách bảo mật</Link>
                </li>
                <li>
                  <Link to="/contact" className="text-decoration-none text-muted">Liên hệ</Link>
                </li>
              </ul>
            </div>

            {/* Mạng xã hội */}
            <div className="col-md-4 mb-3">
              <h6 className="fw-bold text-dark">Kết nối với chúng tôi</h6>
              <div className="d-flex gap-3 fs-5">
                <a href="#" className="text-muted"><i className="bi bi-facebook"></i></a>
                <a href="#" className="text-muted"><i className="bi bi-instagram"></i></a>
                <a href="#" className="text-muted"><i className="bi bi-twitter"></i></a>
              </div>
            </div>
          </div>

          <hr />
          <div className="text-center small text-muted fw-bold">
            &copy; {new Date().getFullYear()} Real Lucky. All rights reserved.
          </div>
        </div>
      </footer>
    </div>
  );
}
