import React, { useEffect, useState } from 'react';
import API from '../services/api';
import { useNavigate } from 'react-router-dom';

const DashboardAdmin = () => {
  const [classes, setClasses] = useState([]);
  const [newClass, setNewClass] = useState({
    className: '', classCode: '', semester: '', year: '', teacherMaSo: ''
  });

  const [selectedClassId, setSelectedClassId] = useState(null);
  const [members, setMembers] = useState([]);
  const navigate = useNavigate();

  useEffect(() => {
    fetchClasses();
  }, []);

  const fetchClasses = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await API.get('/classes', {
        headers: { Authorization: `Bearer ${token}` }
      });
      setClasses(res.data);
    } catch (err) {
      console.error('Lỗi tải danh sách lớp:', err);
    }
  };

  const createClass = async () => {
    if (!newClass.classCode.trim() || !newClass.className.trim() || !newClass.semester || !newClass.year) {
      alert('❌ Vui lòng nhập đầy đủ thông tin bắt buộc!');
      return;
    }

    try {
      const token = localStorage.getItem('token');
      await API.post('/classes/create', {
        ...newClass,
        year: parseInt(newClass.year),
        teacherMaSo: newClass.teacherMaSo?.trim() || null
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });

      await fetchClasses();
      setNewClass({ className: '', classCode: '', semester: '', year: '', teacherMaSo: '' });
      alert('✅ Tạo lớp thành công!');
    } catch (err) {
      alert(err.response?.data?.message || '❌ Tạo lớp thất bại!');
    }
  };

  const updateField = (id, field, value) => {
    setClasses(prev =>
      prev.map(c => c.ClassID === id ? { ...c, [field]: value } : c)
    );
  };

  const saveUpdate = async (cls) => {
    try {
      const token = localStorage.getItem('token');
      await API.put(`/classes/update/${cls.ClassID}`, {
        classCode: cls.ClassCode || '',
        className: cls.ClassName || '',
        semester: cls.Semester || '',
        year: parseInt(cls.Year) || 0
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      alert('✅ Đã cập nhật lớp');
    } catch (err) {
      alert('❌ Cập nhật thất bại!');
    }
  };

  const deleteClass = async (id) => {
    if (!window.confirm('Bạn chắc chắn muốn xóa lớp này?')) return;
    try {
      const token = localStorage.getItem('token');
      await API.delete(`/classes/${id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      fetchClasses();
    } catch (err) {
      alert('❌ Không thể xóa lớp này!');
    }
  };

  const viewClassDetail = async (classId) => {
    setSelectedClassId(classId);
    try {
      const token = localStorage.getItem('token');
      const res = await API.get(`/classes/${classId}/members`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setMembers(res.data);
    } catch (err) {
      alert('❌ Không thể tải danh sách thành viên');
    }
  };

  return (
    <div className="container py-4">
      <h2 className="text-dark fw-bold mb-4">
        <i className="bi bi-gear-fill me-2"></i>Quản lý lớp học
      </h2>

      {/* Navigation buttons */}
      <div className="row mb-4">
        <div className="col-md-6">
          <button 
            className="btn btn-primary me-2"
            onClick={() => navigate('/admin/users')}
          >
            <i className="bi bi-people-fill me-2"></i>
            Quản lý người dùng
          </button>
        </div>
      </div>

      {/* Form tạo lớp */}
      <div className="card shadow-sm p-4 mb-4">
        <h5 className="fw-bold mb-3 text-dark"><i className="bi bi-plus-circle me-2"></i>Tạo lớp mới</h5>
        <div className="row g-3">
          <div className="col-md-3">
            <input type="text" className="form-control" placeholder="Mã lớp *" value={newClass.classCode}
              onChange={e => setNewClass({ ...newClass, classCode: e.target.value })} />
          </div>
          <div className="col-md-3">
            <input type="text" className="form-control" placeholder="Tên lớp *" value={newClass.className}
              onChange={e => setNewClass({ ...newClass, className: e.target.value })} />
          </div>
          <div className="col-md-2">
            <select className="form-select" value={newClass.semester}
              onChange={e => setNewClass({ ...newClass, semester: e.target.value })}>
              <option value="">Chọn học kỳ *</option>
              <option value="HK1A">HK1A</option>
              <option value="HK1B">HK1B</option>
              <option value="HK2A">HK2A</option>
              <option value="HK2B">HK2B</option>
              <option value="HK Hè">HK Hè</option>
            </select>
          </div>
          <div className="col-md-2">
            <input type="number" min="2000" max="2100" className="form-control"
              placeholder="Năm học *" value={newClass.year}
              onChange={e => setNewClass({ ...newClass, year: e.target.value })} />
          </div>
          <div className="col-md-2">
            <input type="text" className="form-control" placeholder="Mã số GV (tuỳ chọn)"
              value={newClass.teacherMaSo}
              onChange={e => setNewClass({ ...newClass, teacherMaSo: e.target.value })} />
          </div>
        </div>
        <div className="mt-3 text-end">
          <button className="btn btn-success" onClick={createClass}>
            <i className="bi bi-plus-lg me-1"></i> Tạo lớp
          </button>
        </div>
      </div>

      {/* Danh sách lớp */}
      <h5 className="fw-bold mb-3">
        <i className="bi bi-journal-bookmark-fill me-2"></i>
        Danh sách lớp hiện có
      </h5>

      <div className="row g-3">
        {classes.map(cls => (
          <div key={cls.ClassID} className="col-md-6 col-lg-4">
            <div className="card shadow-sm p-3 h-100">
              <div className="mb-2">
                <input value={cls.ClassCode || ''} className="form-control mb-2"
                  onChange={(e) => updateField(cls.ClassID, 'ClassCode', e.target.value)} placeholder="Mã lớp" />
                <input value={cls.ClassName || ''} className="form-control mb-2"
                  onChange={(e) => updateField(cls.ClassID, 'ClassName', e.target.value)} placeholder="Tên lớp" />
                <input value={cls.Semester || ''} className="form-control mb-2"
                  onChange={(e) => updateField(cls.ClassID, 'Semester', e.target.value)} placeholder="Học kỳ" />
                <input value={cls.Year || ''} className="form-control mb-2"
                  onChange={(e) => updateField(cls.ClassID, 'Year', e.target.value)} placeholder="Năm học" />
              </div>
              <div className="d-flex justify-content-between">
                <button className="btn btn-primary btn-sm" onClick={() => saveUpdate(cls)}>
                  <i className="bi bi-save me-1"></i> Lưu
                </button>
                <button className="btn btn-danger btn-sm" onClick={() => deleteClass(cls.ClassID)}>
                  <i className="bi bi-trash me-1"></i> Xoá
                </button>
                <button className="btn btn-secondary btn-sm" onClick={() => navigate(`/admin/class/${cls.ClassID}`)}>
                  <i className="bi bi-eye me-1"></i> Chi tiết
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Chi tiết thành viên */}
      {selectedClassId && (
        <div className="card shadow-sm p-4 mt-5">
          <h5 className="fw-bold mb-3">
            <i className="bi bi-people-fill me-2"></i>Thành viên lớp {selectedClassId}
          </h5>
          {members.length === 0 ? (
            <p className="text-muted">Không có thành viên nào.</p>
          ) : (
            <ul className="list-group">
              {members.map(m => (
                <li key={m.UserID} className="list-group-item d-flex justify-content-between align-items-center">
                  <span>{m.FullName} ({m.Email})</span>
                  <span className="badge bg-primary">{m.AssignedRole}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
};

export default DashboardAdmin;
