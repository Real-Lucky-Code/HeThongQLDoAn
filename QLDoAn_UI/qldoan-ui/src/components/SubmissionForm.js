import React, { useState, useEffect } from 'react';
import API from '../services/api';

const SubmissionForm = ({ assignmentId, user, deadline, lastSubmission, onSubmitted }) => {
  const isPastDeadline = deadline && new Date(deadline) < new Date();

  const [note, setNote] = useState('');
  const [link, setLink] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (lastSubmission) {
      const [n, l] = (lastSubmission.FilePath || '').split(' - ');
      setNote(n?.trim() || '');
      setLink(l?.trim() || '');
    } else {
      setNote('');
      setLink('');
    }
  }, [lastSubmission]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const filePath = `${note.trim()} - ${link.trim()}`;
    try {
      const token = localStorage.getItem('token');
      const res = await API.post('/assignment/submit', {
        assignmentId,
        userId: user.UserID,
        filePath
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setMessage(res.data.message);
      if (onSubmitted) onSubmitted();
    } catch (err) {
      console.error('❌ Submit failed:', err.response?.data || err.message);
      setMessage('🛑 Lỗi khi nộp/sửa bài');
    }
  };

  return (
    <>
      {isPastDeadline ? (
        <div className="alert alert-danger mt-3">
          <i className="bi bi-exclamation-octagon-fill me-2"></i>
          Đã hết hạn nộp bài
        </div>
      ) : (
        <form className="mt-3 mb-4" onSubmit={handleSubmit}>
          <div className="row g-3 align-items-end">
            <div className="col-md-5">
              <label className="form-label">Tiêu đề (tuỳ chọn)</label>
              <input
                type="text"
                className="form-control"
                placeholder="Ghi chú hoặc tiêu đề"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>
            <div className="col-md-5">
              <label className="form-label">Link bài làm</label>
              <input
                type="text"
                className="form-control"
                placeholder="Google Drive / Github / Figma / etc..."
                value={link}
                onChange={(e) => setLink(e.target.value)}
              />
            </div>
            <div className="col-md-2 d-grid">
              <button type="submit" className="btn btn-primary">
                {lastSubmission ? (
                  <>
                    <i className="bi bi-pencil-square me-1"></i> Sửa bài
                  </>
                ) : (
                  <>
                    <i className="bi bi-upload me-1"></i> Nộp bài
                  </>
                )}
              </button>
            </div>
          </div>

          {message && (
            <div className="alert alert-info mt-3">
              {message}
            </div>
          )}
        </form>
      )}
    </>
  );
};

export default SubmissionForm;
