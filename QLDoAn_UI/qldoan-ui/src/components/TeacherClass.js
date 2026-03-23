import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import API from '../services/api';

const TeacherClass = ({ user }) => {
  const { classId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const [className, setClassName] = useState('');
  const [projects, setProjects] = useState([]);
  const [approvedProjects, setApprovedProjects] = useState([]);
  const [reason, setReason] = useState('');
  const [classAssignment, setClassAssignment] = useState({ title: '', description: '', deadline: '' });

  useEffect(() => {
    fetchClassName();
    fetchProjects();
  }, [classId]);

  useEffect(() => {
    // Xử lý groupId từ URL parameter
    const urlParams = new URLSearchParams(location.search);
    const groupId = urlParams.get('groupId');
    
    if (groupId && projects.length > 0) {
      // Tìm project của nhóm này và scroll đến
      const targetProject = projects.find(p => p.GroupID == groupId);
      if (targetProject) {
        setTimeout(() => {
          const element = document.getElementById(`project-${targetProject.ProjectID}`);
          if (element) {
            element.scrollIntoView({ behavior: 'smooth', block: 'center' });
            element.style.border = '2px solid #007bff';
            element.style.backgroundColor = '#f8f9ff';
            
            // Xóa highlight sau 3 giây
            setTimeout(() => {
              element.style.border = '';
              element.style.backgroundColor = '';
            }, 3000);
          }
        }, 500);
      }
    }
  }, [projects, location.search]);

  const fetchClassName = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await API.get(`/classes/${classId}`, { headers: { Authorization: `Bearer ${token}` } });
      setClassName(res.data.ClassName || `Lớp #${classId}`);
    } catch {
      setClassName(`Lớp #${classId}`);
    }
  };

  const fetchProjects = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await API.get(`/group/projects-in-class/${classId}`, { headers: { Authorization: `Bearer ${token}` } });
      setProjects(res.data.filter(p => p.Status === 'Pending'));
      setApprovedProjects(res.data.filter(p => p.Status === 'Approved'));
    } catch {
      console.error('Lỗi load đề tài');
    }
  };

  const handleApprove = async (projectId, status) => {
    try {
      const token = localStorage.getItem('token');
      await API.post('/group/project/approve', { projectId, status, approvedBy: user.UserID, reason: status === 'Rejected' ? reason : null }, { headers: { Authorization: token } });
      await fetchProjects();
      setReason('');
    } catch {
      alert('Không thể xử lý yêu cầu');
    }
  };

  const handleCreateClassAssignment = async () => {
    const { title, description, deadline } = classAssignment;
    if (!title.trim() || !deadline) return alert('Nhập tiêu đề và hạn nộp');
    try {
      const token = localStorage.getItem('token');
      await API.post('/assignment/create-by-class', { classId: parseInt(classId), title, description, deadline }, { headers: { Authorization: token } });
      alert('Giao bài thành công');
      setClassAssignment({ title: '', description: '', deadline: '' });
    } catch {
      alert('Không giao được bài');
    }
  };

  return (
    <div className="container py-4">
      <h2 className="fw-bold mb-4">
        <i className="bi bi-easel-fill me-2 text-success"></i>
        Lớp: {className}
      </h2>

      {/* Giao bài cho lớp */}
      <div className="card shadow-sm p-4 mb-5">
        <h5 className="fw-bold mb-3 text-primary">
          <i className="bi bi-journal-plus me-2"></i> Giao bài cho toàn lớp
        </h5>
        <div className="row g-3">
          <div className="col-md-5">
            <input type="text" className="form-control" placeholder="Tiêu đề bài tập" value={classAssignment.title} onChange={e => setClassAssignment({ ...classAssignment, title: e.target.value })} />
          </div>
          <div className="col-md-5">
            <input type="datetime-local" className="form-control" value={classAssignment.deadline} onChange={e => setClassAssignment({ ...classAssignment, deadline: e.target.value })} />
          </div>
          <div className="col-md-12">
            <textarea className="form-control" placeholder="Mô tả (tùy chọn)" rows="2" value={classAssignment.description} onChange={e => setClassAssignment({ ...classAssignment, description: e.target.value })} />
          </div>
        </div>
        <div className="mt-3 text-end">
          <button className="btn btn-success" onClick={handleCreateClassAssignment}>
            <i className="bi bi-send-fill me-1"></i> Giao bài tập
          </button>
        </div>
      </div>

      {/* Dự án chờ duyệt */}
      <h4 className="fw-bold mb-3">Đề tài chờ duyệt</h4>
      {projects.length === 0 ? (
        <div className="alert alert-info">Không có đề tài chờ duyệt</div>
      ) : (
        <div className="row g-4 mb-5">
          {projects.map(p => (
            <div key={p.ProjectID} className="col-md-6">
              <div id={`project-${p.ProjectID}`} className="card shadow-sm h-100">
                <div className="card-body">
                  <div className="mb-2 text-muted small">Nhóm: {p.GroupName || p.GroupID}</div>
                  <div className="mb-1"><strong>Tên đề tài:</strong> {p.Title}</div>
                  <div className="mb-2"><strong>Mô tả:</strong> {p.Description || 'Không có mô tả'}</div>
                  <div className="mt-3">
                    <button className="btn btn-primary btn-sm me-2" onClick={() => handleApprove(p.ProjectID, 'Approved')}>Duyệt</button>
                    <input type="text" placeholder="Lý do từ chối" className="form-control form-control-sm d-inline-block w-auto me-2" value={reason} onChange={e => setReason(e.target.value)} />
                    <button className="btn btn-danger btn-sm" onClick={() => handleApprove(p.ProjectID, 'Rejected')}>Từ chối</button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Dự án đã duyệt */}
      <h4 className="fw-bold mb-3">Đề tài đã duyệt</h4>
      {approvedProjects.length === 0 ? (
        <div className="alert alert-warning">Chưa có đề tài đã duyệt</div>
      ) : (
        <div className="row g-3">
          {approvedProjects.map(p => (
            <div key={p.ProjectID} className="col-md-4">
              <div className="card shadow-sm p-3 h-100 cursor-pointer" onClick={() => navigate(`/teacher/project/${p.ProjectID}/assignments`)}>
                <h6 className="fw-bold mb-2">Nhóm: {p.GroupName || p.GroupID}</h6>
                <p className="mb-0">{p.Title}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default TeacherClass;
