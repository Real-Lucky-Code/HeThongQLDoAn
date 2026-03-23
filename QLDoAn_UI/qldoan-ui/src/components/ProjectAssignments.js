import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import API from '../services/api';

const ProjectAssignments = ({ user }) => {
  const { projectId } = useParams();
  const [assignments, setAssignments] = useState([]);
  const [submissions, setSubmissions] = useState({});
  const [historyData, setHistoryData] = useState({});
  const [openSubmissionId, setOpenSubmissionId] = useState(null);
  const [grading, setGrading] = useState({}); 
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [deadline, setDeadline] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editDeadline, setEditDeadline] = useState('');
  const [projectTitle, setProjectTitle] = useState('');
  const [groupName, setGroupName] = useState('');
  const [commentMap, setCommentMap] = useState({});

  const splitFilePath = (filePath = '') => {
    const [note, link] = filePath.split(' - ');
    return { note: note?.trim(), link: link?.trim() };
  };

  const fetchProjectInfo = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await API.get(`/group/project/${projectId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setProjectTitle(res.data.Title || '');
      setGroupName(res.data.GroupName || `Nhóm ${res.data.GroupID || ''}`);
    } catch (err) {
      setProjectTitle('');
      setGroupName('');
    }
  };

  const fetchAssignments = async () => {
    const token = localStorage.getItem('token');
    const res = await API.get(`/assignment/project/${projectId}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    setAssignments(res.data);

    const submissionsObj = {};
    await Promise.all(res.data.map(async (a) => {
      try {
        const sub = await API.get(`/assignment/submission/assignment/${a.AssignmentID}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        submissionsObj[a.AssignmentID] = sub.data;
      } catch {
        submissionsObj[a.AssignmentID] = [];
      }
    }));
    setSubmissions(submissionsObj);
  };
  const fetchComments = async () => {
    try {
      const token = localStorage.getItem('token');
      const all = {};

      for (const a of assignments) {
        for (const s of submissions[a.AssignmentID] || []) {
          const res = await API.get(`/assignment/comment/${s.SubmissionID}`, {
            headers: { Authorization: `Bearer ${token}` }
          });
          if (res.data) {
            all[s.SubmissionID] = res.data;
          }
        }
      }

      setCommentMap(all);
    } catch (err) {
      console.error('❌ Lỗi lấy comment:', err);
    }
  };

  const fetchHistory = async (submissionId) => {
    if (historyData[submissionId]) {
      setOpenSubmissionId(openSubmissionId === submissionId ? null : submissionId);
      return;
    }
    try {
      const token = localStorage.getItem('token');
      const res = await API.get(`/assignment/submission/history/${submissionId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setHistoryData(prev => ({ ...prev, [submissionId]: res.data }));
      setOpenSubmissionId(submissionId);
    } catch {
      setHistoryData(prev => ({ ...prev, [submissionId]: [] }));
      setOpenSubmissionId(submissionId);
    }
  };

  const handleCreate = async () => {
    if (!title.trim() || !deadline) return alert('Vui lòng nhập đủ tiêu đề và hạn nộp');
    try {
      const token = localStorage.getItem('token');
      await API.post('/assignment/create', {
        projectId: parseInt(projectId),
        title, description, deadline
      }, { headers: { Authorization: `Bearer ${token}` } });
      setTitle(''); setDescription(''); setDeadline('');
      await fetchAssignments();
    } catch (err) {
      alert(err.response?.data?.message || 'Không thể tạo bài tập');
    }
  };

  const startEdit = a => {
    setEditingId(a.AssignmentID);
    setEditTitle(a.Title);
    setEditDescription(a.Description || '');
    setEditDeadline(a.Deadline?.slice(0, 16));
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditTitle('');
    setEditDescription('');
    setEditDeadline('');
  };

  const handleUpdate = async () => {
    try {
      const token = localStorage.getItem('token');
      await API.put(`/assignment/${editingId}`, {
        title: editTitle,
        description: editDescription,
        deadline: editDeadline
      }, { headers: { Authorization: `Bearer ${token}` } });
      await fetchAssignments();
      cancelEdit();
    } catch (err) {
      alert(err.response?.data?.message || 'Không thể cập nhật bài tập');
    }
  };

  const handleDelete = async id => {
    if (!window.confirm('Bạn có chắc chắn muốn xoá bài tập này không?')) return;
    try {
      const token = localStorage.getItem('token');
      await API.delete(`/assignment/${id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      await fetchAssignments();
    } catch (err) {
      alert(err.response?.data?.message || 'Không thể xóa bài tập');
    }
  };

  const handleSubmitComment = async (submissionId) => {
    const token = localStorage.getItem('token');
    const comment = grading[submissionId];
    if (comment?.rating === undefined || comment?.comment?.trim() === '') {
      return alert('Vui lòng nhập đủ điểm và nhận xét');
    }

    try {
      await API.post('/assignment/comment', {
        submissionId,
        commentBy: user.UserID,
        rating: parseInt(comment.rating),
        content: comment.comment
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });

      alert('✅ Đã chấm bài!');
      await fetchComments(); 
    } catch (err) {
      console.error('❌ Lỗi gửi chấm điểm:', err);
      alert('Không thể gửi chấm điểm');
    }
  };


  useEffect(() => {
    fetchProjectInfo();
    fetchAssignments();
  }, [projectId]);

  useEffect(() => {
    if (assignments.length > 0 && Object.keys(submissions).length > 0) {
      fetchComments();
    }
  }, [assignments, submissions]);

  useEffect(() => {
    const updated = {};
    for (const submissionId in commentMap) {
      const cmt = commentMap[submissionId];
      if (cmt) {
        updated[submissionId] = {
          comment: cmt.content || '',
          rating: cmt.rating ?? ''
        };
      }
    }
    setGrading(updated);
  }, [commentMap]);

  return (
    <div className="container py-4">
      {/* Tiêu đề dự án */}
      <h4 className="fw-bold mb-4">
        <i className="bi bi-journal-check me-2 text-primary"></i>
        {projectTitle} – {groupName}
      </h4>

      {/* Giao bài mới */}
      <div className="card shadow-sm p-4 mb-5">
        <h6 className="fw-bold text-secondary mb-3">
          <i className="bi bi-plus-square me-2"></i> Giao bài mới
        </h6>
        <input
          className="form-control mb-2"
          placeholder="Tiêu đề bài tập"
          value={title}
          onChange={e => setTitle(e.target.value)}
        />
        <textarea
          className="form-control mb-2"
          placeholder="Mô tả (tùy chọn)"
          rows={2}
          value={description}
          onChange={e => setDescription(e.target.value)}
        />
        <input
          type="datetime-local"
          className="form-control mb-3"
          value={deadline}
          onChange={e => setDeadline(e.target.value)}
        />
        <button className="btn btn-success" onClick={handleCreate}>
          <i className="bi bi-send me-1"></i> Giao bài
        </button>
      </div>

      {/* Danh sách bài tập */}
      <h5 className="fw-bold mb-3">Danh sách bài tập</h5>
      {assignments.length === 0 ? (
        <p className="text-muted">Chưa có bài tập nào.</p>
      ) : assignments.map(a => (
        <div key={a.AssignmentID} className="card shadow-sm p-3 mb-4">
          {editingId === a.AssignmentID ? (
            <>
              <input
                className="form-control mb-2"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
              />
              <textarea
                className="form-control mb-2"
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
              />
              <input
                type="datetime-local"
                className="form-control mb-2"
                value={editDeadline}
                onChange={(e) => setEditDeadline(e.target.value)}
              />
              <div>
                <button className="btn btn-primary btn-sm me-2" onClick={handleUpdate}>
                  Lưu
                </button>
                <button className="btn btn-outline-secondary btn-sm" onClick={cancelEdit}>
                  Hủy
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="d-flex justify-content-between align-items-center mb-2">
                <strong>{a.Title}</strong>
                <small className="text-muted">
                  Hạn: {new Date(a.Deadline).toLocaleString()}
                </small>
              </div>
              <div className="mt-2">
                <button
                  className="btn btn-outline-primary btn-sm me-2"
                  onClick={() => startEdit(a)}
                >
                  Sửa
                </button>
                <button
                  className="btn btn-outline-danger btn-sm"
                  onClick={() => handleDelete(a.AssignmentID)}
                >
                  Xóa
                </button>
              </div>
            </>
          )}

          {/* Bài đã nộp */}
          <div className="mt-4">
            {submissions[a.AssignmentID]?.length > 0 ? (
              submissions[a.AssignmentID].map((s) => {
                const { note, link } = splitFilePath(s.FilePath);
                const ratingEntry = grading[s.SubmissionID] || {};
                const cmtSaved = commentMap[s.SubmissionID];

                return (
                  <div key={s.SubmissionID} className="p-3 border rounded mb-3 ">
                    <h6 className="fw-semibold mb-2">
                      <i className="bi bi-cloud-arrow-down-fill me-1"></i> Bài đã nộp
                    </h6>

                    <p className="mb-1"><strong>Người nộp:</strong> {s.FullName}</p>

                    <div className="row small">
                      <div className="col-md-4"><strong>Ghi chú:</strong> {note || 'Không có'}</div>
                      <div className="col-md-4"><strong>File:</strong> {link ? <a href={link} target="_blank" rel="noreferrer">{link}</a> : 'Không có'}</div>
                      <div className="col-md-4"><strong>Thời gian:</strong> {new Date(s.LastEditedAt || s.SubmittedAt).toLocaleString()}</div>
                    </div>

                    <button
                      className="btn btn-sm btn-link px-0 mt-2"
                      onClick={() => fetchHistory(s.SubmissionID)}
                    >
                      <i className="bi bi-clock-history me-1"></i>
                      {openSubmissionId === s.SubmissionID ? 'Ẩn lịch sử' : 'Xem lịch sử chỉnh sửa'}
                    </button>

                    {openSubmissionId === s.SubmissionID && historyData[s.SubmissionID] && (
                      <ul className="list-group list-group-flush mt-2 small">
                        {historyData[s.SubmissionID].length > 0 ? (
                          historyData[s.SubmissionID].map((h, idx) => {
                            const { note: hNote, link: hLink } = splitFilePath(h.FilePath);
                            return (
                              <li key={idx} className="list-group-item">
                                <strong>{h.FullName}</strong>
                                {hNote && ` – ${hNote}`}
                                {hLink && <> – <a href={hLink} target="_blank" rel="noreferrer">{hLink}</a></>}
                                {' '}– {new Date(h.EditedAt).toLocaleString()}
                              </li>
                            );
                          })
                        ) : (
                          <li className="list-group-item">Không có lịch sử chỉnh sửa.</li>
                        )}
                      </ul>
                    )}

                    {/* Nhận xét + điểm */}
                    <div className="mt-3">
                      <h5 className="fw-bold text-dark mb-3">
                        <i className="bi bi-chat-left-text-fill me-2"></i>
                        Nhận xét
                      </h5>

                      <div className="row gx-2">
                        {/* Ô nhập điểm */}
                        <div className="col-auto">
                          <input
                            type="number"
                            min="0"
                            max="10"
                            className="form-control form-control-sm rounded-pill px-3"
                            placeholder="Điểm"
                            value={ratingEntry.rating ?? ''}
                            onChange={e =>
                              setGrading(prev => ({
                                ...prev,
                                [s.SubmissionID]: { ...ratingEntry, rating: Number(e.target.value) }
                              }))
                            }
                          />
                        </div>

                        {/* Ô nhập nhận xét */}
                        <div className="col">
                          <input
                            className="form-control form-control-sm rounded-pill px-3"
                            placeholder="Nhận xét"
                            value={ratingEntry.comment ?? ''}
                            onChange={e =>
                              setGrading(prev => ({
                                ...prev,
                                [s.SubmissionID]: { ...ratingEntry, comment: e.target.value }
                              }))
                            }
                          />
                        </div>

                        {/* Nút gửi nhận xét */}
                        <div className="col-auto">
                          <button
                            className="btn btn-outline-primary btn-sm rounded-pill px-3"
                            onClick={() => handleSubmitComment(s.SubmissionID)}
                          >
                            <i className="bi bi-send-fill me-1"></i>
                            {cmtSaved ? 'Cập nhật' : 'Gửi'}
                          </button>
                        </div>
                      </div>
                    </div>

                  </div>
                );
              })
            ) : (
              <p className="text-muted">Chưa có sinh viên nào nộp bài.</p>
            )}
          </div>

        </div>
      ))}

    </div>
  );

}

export default ProjectAssignments;
