import React from 'react';
import { Link } from 'react-router-dom';

export default function Home() {
  const user = JSON.parse(localStorage.getItem('user'));

  return (
    <div className="container mt-5">
      {/* Hero Section */}
      <div className="row align-items-center mb-5">
        {/* Trang bên trái: tiêu đề + nút */}
        <div className="col-md-6 text-start">
          <h1 className="fw-bold mb-3 text-dark" style={{ fontSize: '2.2rem', lineHeight: 1.3 }}>
            Hệ thống quản lý tiến độ đồ án
          </h1>

          <p className="text-muted mb-2" style={{ fontSize: '1.1rem' }}>
            Nền tảng số hóa giúp theo dõi, đánh giá và tối ưu quá trình thực hiện đồ án tốt nghiệp của sinh viên.
          </p>

          <p className="text-muted" style={{ fontSize: '1.05rem' }}>
            Giảng viên có thể dễ dàng giao bài, chấm điểm và phản hồi. Quản trị viên có toàn quyền kiểm soát lớp học và đề tài.
            Hệ thống hỗ trợ thông báo thời gian thực, quản lý nhóm và theo dõi tiến độ nộp bài một cách hiệu quả.
          </p>

          <div className="mt-4 d-flex flex-column align-items-start gap-3">
            {!user && (
              <Link to="/login" className="btn btn-primary btn-lg px-4">
                <i className="bi bi-box-arrow-in-right me-2"></i> Đăng nhập
              </Link>
            )}
            {user?.RoleID === 3 && (
              <Link to="/student" className="btn btn-outline-primary btn-lg px-4">
                <i className="bi bi-mortarboard-fill me-2"></i> Sinh viên: Vào lớp
              </Link>
            )}
            {user?.RoleID === 2 && (
              <Link to="/teacher" className="btn btn-outline-success btn-lg px-4">
                <i className="bi bi-journal-check me-2"></i> Giảng viên: Quản lý lớp
              </Link>
            )}
            {user?.RoleID === 1 && (
              <Link to="/admin" className="btn btn-outline-danger btn-lg px-4">
                <i className="bi bi-speedometer2 me-2"></i> Admin: Quản lý hệ thống
              </Link>
            )}
          </div>
        </div>

        {/* Slider bên phải */}
        <div className="col-md-6 d-none d-md-flex justify-content-end">
          <div
            id="homeCarousel"
            className="carousel slide shadow rounded"
            data-bs-ride="carousel"
            data-bs-interval="4000"
            style={{ width: '75%', maxHeight: 500 }}
          >

            {/* 🔘 Chấm tròn indicators */}
            <div className="carousel-indicators">
              {[0, 1, 2, 3, 4].map((idx) => (
                <button
                  key={idx}
                  type="button"
                  data-bs-target="#homeCarousel"
                  data-bs-slide-to={idx}
                  className={idx === 0 ? 'active' : ''}
                  aria-current={idx === 0 ? 'true' : undefined}
                  aria-label={`Slide ${idx + 1}`}
                ></button>
              ))}
            </div>

            {/* 📷 Hình ảnh slide */}
            <div className="carousel-inner rounded">
              {[1, 2, 3, 4, 5].map((i, idx) => (
                <div key={i} className={`carousel-item ${idx === 0 ? 'active' : ''}`}>
                  <img
                    src={`/images/slide${i}.jpg`}
                    className="d-block w-100"
                    alt={`Slide ${i}`}
                    style={{ height: 500, objectFit: 'cover', borderRadius: 8 }}
                  />
                </div>
              ))}
            </div>

            {/* ⬅️➡️ Nút điều hướng */}
            <button className="carousel-control-prev" type="button" data-bs-target="#homeCarousel" data-bs-slide="prev">
              <span className="carousel-control-prev-icon"></span>
            </button>
            <button className="carousel-control-next" type="button" data-bs-target="#homeCarousel" data-bs-slide="next">
              <span className="carousel-control-next-icon"></span>
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
