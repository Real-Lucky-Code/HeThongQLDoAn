import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import API from '../services/api';
import logo from '../assets/logo.png'; 

const Login = ({ onLoginSuccess }) => {
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const res = await API.post('/auth/login', { username, password });
      const { token, user } = res.data;
      localStorage.setItem('token', token);
      localStorage.setItem('user', JSON.stringify(user));
      onLoginSuccess(user);
      
      navigate('/');
    } catch (err) {
      console.error('❌ Login failed:', err.response?.data || err.message);
      
      // Hiển thị thông báo cụ thể cho từng loại lỗi
      if (err.response?.status === 403) {
        setError('Tài khoản đã bị chặn. Vui lòng liên hệ admin để được hỗ trợ.');
      } else if (err.response?.status === 401) {
        setError('Sai tài khoản hoặc mật khẩu');
      } else {
        setError('Lỗi hệ thống. Vui lòng thử lại sau.');
      }
    }
  };

  return (
    <div className="container d-flex justify-content-center align-items-center" style={{ minHeight: '90vh' }}>
      <div
        className="card shadow-lg p-5"
        style={{
          width: '100%',
          maxWidth: 800,
          minHeight: 400,
          borderRadius: 12,
          display: 'flex',
          alignItems: 'stretch'
        }}
      >
        <div className="row flex-fill">
          {/* Cột hình ảnh minh họa */}
          <div className="col-md-6 d-none d-md-flex justify-content-center align-items-center">
            <img
              src={logo}
              alt="Login Illustration"
              className="img-fluid"
              style={{ maxHeight: 220 }}
            />
          </div>

          {/* Cột form đăng nhập */}
          <div className="col-md-6 d-flex flex-column justify-content-center">
            <h3 className="text-center text-primary mb-4">Chào mừng trở lại!</h3>
            <form onSubmit={handleSubmit}>
              <div className="form-floating mb-4">
                <input
                  type="text"
                  className="form-control"
                  id="username"
                  placeholder="Username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                />
                <label htmlFor="username">Tên đăng nhập</label>
              </div>

              <div className="form-floating mb-4">
                <input
                  type="password"
                  className="form-control"
                  id="password"
                  placeholder="Mật khẩu"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <label htmlFor="password">Mật khẩu</label>
              </div>

              {error && <div className="text-danger text-center mb-3 small">{error}</div>}

              <button type="submit" className="btn btn-primary w-100 mb-3">Đăng nhập</button>

              <div className="text-center small">
                
                <hr />
                <a href="/register">Chưa có tài khoản? Đăng ký ngay</a>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
