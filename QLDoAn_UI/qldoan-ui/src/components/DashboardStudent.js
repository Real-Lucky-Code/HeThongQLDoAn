import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import API from '../services/api';

const DashboardStudent = ({ user }) => {
  const navigate = useNavigate();
  const [classes, setClasses] = useState([]);

  useEffect(() => {
    const fetchClasses = async () => {
      try {
        const token = localStorage.getItem('token');
        const res = await API.get(`/classes/user/${user.UserID}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        setClasses(res.data);
      } catch (err) {
        console.error('❌ Lỗi lấy lớp:', err);
      }
    };

    fetchClasses();
  }, [user]);

  // Một số màu nền nhẹ cho card lớp học
  const bgColors = ['#f0f9ff', '#fef6e4', '#f3f0ff', '#fef2f2', '#f0fff4'];

  return (
    <div className="container py-5">
      <h2 className="fw-bold mb-4 text-dark">
        <i className="bi bi-journal-check me-2"></i>Danh sách lớp học
      </h2>

      {classes.length === 0 ? (
        <div className="alert alert-warning text-center">
          Hiện bạn chưa tham gia lớp học nào.
        </div>
      ) : (
        <div className="row g-4">
          {classes.map((cls, index) => (
            <div key={cls.ClassID} className="col-md-6 col-lg-4">
              <div
                className="rounded shadow-sm p-4 h-100 class-card"
                style={{
                  backgroundColor: bgColors[index % bgColors.length],
                  cursor: 'pointer',
                  transition: 'all 0.2s ease-in-out'
                }}
                onClick={() => navigate(`/student/class/${cls.ClassID}`)}
              >
                <div className="d-flex align-items-center mb-3">
                  <i className="bi bi-easel2-fill fs-2 text-primary me-3"></i>
                  <div>
                    <h5 className="mb-0 fw-bold">{cls.ClassName}</h5>
                    <small className="text-muted">{cls.ClassCode}</small>
                  </div>
                </div>
                <hr />
                <div className="d-flex justify-content-between text-muted small">
                  <span><i className="bi bi-calendar-event me-1"></i> Học kỳ: {cls.Semester}</span>
                  <span><i className="bi bi-calendar3 me-1"></i> Năm: {cls.Year}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default DashboardStudent;
