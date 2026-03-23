import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import API from '../services/api';
import logo from '../assets/logo.png';

const Register = () => {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    username: '',
    password: '',
    confirmPassword: '',
    fullName: '',
    email: '',
    dateOfBirth: '',
    maSo: ''
  });

  const [message, setMessage] = useState('');

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    // Kiểm tra mật khẩu có khớp nhau không
    if (form.password !== form.confirmPassword) {
      setMessage('Mật khẩu nhập lại không khớp!');
      return;
    }
    try {
      const res = await API.post('/auth/register', form);
      setMessage(res.data.message || 'Đăng ký thành công!');
      // Đăng nhập tự động sau khi đăng ký thành công
      try {
        const loginRes = await API.post('/auth/login', {
          username: form.username,
          password: form.password
        });
        const { token, user } = loginRes.data;
        localStorage.setItem('token', token);
        localStorage.setItem('user', JSON.stringify(user));
        // Chuyển về trang chủ
        navigate('/');
      } catch (loginErr) {
        console.error('❌ Auto login failed:', loginErr);
        // Nếu đăng nhập tự động thất bại, vẫn hiển thị thông báo đăng ký thành công
        setMessage('Đăng ký thành công! Vui lòng đăng nhập.');
      }
    } catch (err) {
      console.error('❌ Register error:', err.response?.data || err.message);
      setMessage(err.response?.data?.message || 'Lỗi đăng ký');
    }
  };

  return (
    <div className="container d-flex justify-content-center align-items-center" style={{ minHeight: '100vh' }}>
      <div className="card shadow-lg p-5" style={{ width: '100%', maxWidth: 900, borderRadius: 12 }}>
        <div className="row flex-fill">
          {/* Cột ảnh minh hoạ */}
          <div className="col-md-6 d-none d-md-flex justify-content-center align-items-center">
            <img src={logo} alt="Register Illustration" className="img-fluid" style={{ maxHeight: 220 }} />
          </div>

          {/* Cột form đăng ký */}
          <div className="col-md-6 d-flex flex-column justify-content-center">
            <h3 className="text-center text-primary mb-4">Tạo tài khoản mới</h3>
            <form onSubmit={handleSubmit}>
              <div className="form-floating mb-3">
                <input type="text" name="username" className="form-control" placeholder="Tên đăng nhập" value={form.username} onChange={handleChange} required />
                <label>Tên đăng nhập</label>
              </div>

              <div className="form-floating mb-3">
                <input type="password" name="password" className="form-control" placeholder="Mật khẩu" value={form.password} onChange={handleChange} required />
                <label>Mật khẩu</label>
              </div>

              <div className="form-floating mb-3">
                <input type="password" name="confirmPassword" className="form-control" placeholder="Nhập lại mật khẩu" value={form.confirmPassword} onChange={handleChange} required />
                <label>Nhập lại mật khẩu</label>
              </div>

              <div className="form-floating mb-3">
                <input type="text" name="fullName" className="form-control" placeholder="Họ tên" value={form.fullName} onChange={handleChange} required />
                <label>Họ tên</label>
              </div>

              <div className="form-floating mb-3">
                <input type="email" name="email" className="form-control" placeholder="Email" value={form.email} onChange={handleChange} required />
                <label>Email</label>
              </div>

              <div className="form-floating mb-3">
                <input type="date" name="dateOfBirth" className="form-control" value={form.dateOfBirth} onChange={handleChange} required />
                <label>Ngày sinh</label>
              </div>

              <div className="form-floating mb-3">
                <input type="text" name="maSo" className="form-control" placeholder="Mã số sinh viên" value={form.maSo} onChange={handleChange} required />
                <label>Mã số sinh viên</label>
              </div>

              {message && <div className="text-center mb-3 text-danger small">{message}</div>}

              <button type="submit" className="btn btn-primary w-100">Đăng ký</button>

              <div className="text-center mt-3 small">
                <a href="/login">Đã có tài khoản? Đăng nhập</a>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Register;
