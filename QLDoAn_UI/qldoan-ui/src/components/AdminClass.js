import React, { useEffect, useState } from 'react';
import API from '../services/api';
import { useParams, useNavigate } from 'react-router-dom';

const AdminClass = () => {
  const { classId } = useParams();
  const navigate = useNavigate();

  const [members, setMembers] = useState([]);
  const [classInfo, setClassInfo] = useState(null);
  const [maSoToAdd, setMaSoToAdd] = useState('');
  const [file, setFile] = useState(null);

  useEffect(() => {
    fetchMembers();
    fetchClassInfo();
  }, [classId]);

  const fetchMembers = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await API.get(`/classes/${classId}/members`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setMembers(res.data);
    } catch (err) {
      console.error('❌ Lỗi lấy thành viên lớp:', err);
    }
  };

  const fetchClassInfo = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await API.get(`/classes/${classId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      console.log('📋 Thông tin lớp:', res.data);
      setClassInfo(res.data);
    } catch (err) {
      console.error('❌ Lỗi lấy thông tin lớp:', err);
    }
  };

  const addMember = async () => {
    if (!maSoToAdd) return alert('Vui lòng nhập mã số.');
    try {
      const token = localStorage.getItem('token');
      await API.post('/classes/assign', {
        classId: parseInt(classId),
        maSo: maSoToAdd.trim()
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setMaSoToAdd('');
      fetchMembers();
    } catch (err) {
      alert(err.response?.data?.message || 'Lỗi thêm thành viên');
    }
  };

  const removeMember = async (userId) => {
    if (!window.confirm('Bạn có chắc muốn xóa thành viên này không?')) return;
    try {
      const token = localStorage.getItem('token');
      await API.delete(`/classes/${classId}/member/${userId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      fetchMembers();
    } catch (err) {
      console.error('❌ Lỗi xóa thành viên:', err);
    }
  };

  const importFile = async () => {
    if (!file) return alert('Vui lòng chọn file!');
    const form = new FormData();
    form.append('file', file);

    try {
      const token = localStorage.getItem('token');
      const res = await API.post(`/import/${classId}`, form, {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'multipart/form-data'
        }
      });

      alert(`✅ ${res.data.message}`);
      if (res.data.errors?.length) {
        alert(`⚠️ Có lỗi:\n${res.data.errors.join('\n')}`);
      }
      fetchMembers();
    } catch (err) {
      alert(err.response?.data?.message || 'Lỗi khi import file');
    }
  };

  return (
    <div className="container py-4">
      <button className="btn btn-link mb-3" onClick={() => navigate('/admin')}>
        <i className="bi bi-arrow-left me-1"></i> Quay lại
      </button>

      <h3 className="fw-bold text-dark mb-4">
        <i className="bi bi-people-fill me-2"></i> Quản lý lớp học  
        - {classInfo ? (
          <span className="text-dark"> 
            {classInfo.ClassCode} - {classInfo.ClassName}
          </span>
        ) : (
          <span className="text-dark">#{classId}</span>
        )}
      </h3>

      {/* Import Excel */}
      <div className="bg-light border p-4 rounded mb-4">
        <h5 className="fw-semibold mb-3">
          <i className="bi bi-upload me-2"></i>Import thành viên từ file Excel
        </h5>
        <div className="d-flex align-items-center gap-3">
          <input
            type="file"
            accept=".xlsx,.xls,.csv"
            className="form-control"
            onChange={e => setFile(e.target.files[0])}
          />
          <button className="btn btn-success" onClick={importFile}>
            <i className="bi bi-cloud-arrow-up me-1"></i> Import
          </button>
        </div>
      </div>

      {/* Thêm thủ công */}
      <div className="bg-light border p-4 rounded mb-4">
        <h5 className="fw-semibold mb-3">
          <i className="bi bi-person-plus-fill me-2"></i>Thêm thành viên bằng mã số
        </h5>
        <div className="d-flex align-items-center gap-3">
          <input
            type="text"
            placeholder="Nhập mã số"
            value={maSoToAdd}
            className="form-control"
            onChange={e => setMaSoToAdd(e.target.value)}
          />
          <button className="btn btn-primary" onClick={addMember}>
            <i className="bi bi-plus-circle me-1"></i> Thêm
          </button>
        </div>
      </div>

      {/* Danh sách thành viên */}
      <div className="bg-white border rounded p-4 shadow-sm">
        <h5 className="fw-semibold mb-3">
          <i className="bi bi-person-lines-fill me-2"></i>Danh sách thành viên
        </h5>
        {members.length === 0 ? (
          <p className="text-muted">Chưa có thành viên nào trong lớp.</p>
        ) : (
          <ul className="list-group list-group-flush">
            {members.map(m => (
              <li key={m.UserID} className="list-group-item d-flex justify-content-between align-items-center">
                <div>
                  <strong>{m.FullName}</strong> ({m.Email}) – <span className="text-secondary">{m.AssignedRole}</span>
                </div>
                <button className="btn btn-sm btn-outline-danger" onClick={() => removeMember(m.UserID)}>
                  <i className="bi bi-trash3-fill me-1"></i> Xóa
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};

export default AdminClass;
