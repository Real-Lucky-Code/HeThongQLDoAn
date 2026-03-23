import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import API from '../services/api';

const DashboardTeacher = ({ user }) => {
  const navigate = useNavigate();
  const [classes, setClasses] = useState([]);

  useEffect(() => {
    const fetch = async () => {
      const token = localStorage.getItem('token');
      const res = await API.get(`/classes/teacher/${user.UserID}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setClasses(res.data);
    };
    fetch();
  }, [user]);

  const bgColors = ['#fff6f0', '#f0f9ff', '#fef6e4', '#f3f0ff', '#f0fff4'];

  return (
    <div className="container py-5">
      <h2 className="fw-bold mb-4 text-dark">
        <i className="bi bi-person-video3 me-2"></i>Lớp giảng dạy
      </h2>

      {classes.length === 0 ? (
        <div className="alert alert-warning text-center">
          Bạn chưa quản lý lớp học nào.
        </div>
      ) : (
        <div className="row g-4">
          {classes.map((cls, index) => (
            <div key={cls.ClassID} className="col-md-6 col-lg-4">
              <div
                className="rounded shadow-sm p-4 h-100 teacher-card"
                style={{
                  backgroundColor: bgColors[index % bgColors.length],
                  cursor: 'pointer',
                  transition: 'all 0.2s ease-in-out'
                }}
                onClick={() => navigate(`/teacher/class/${cls.ClassID}`)}
              >
                <div className="d-flex align-items-center mb-3">
                  <i className="bi bi-easel-fill fs-2 text-success me-3"></i>
                  <div>
                    <h5 className="mb-0 fw-bold">{cls.ClassName}</h5>
                    <small className="text-muted">{cls.ClassCode}</small>
                  </div>
                </div>
                <hr />
                <div className="d-flex justify-content-between text-muted small">
                  <span><i className="bi bi-calendar-week me-1"></i>Học kỳ: {cls.Semester}</span>
                  <span><i className="bi bi-calendar3 me-1"></i>Năm: {cls.Year}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default DashboardTeacher;
