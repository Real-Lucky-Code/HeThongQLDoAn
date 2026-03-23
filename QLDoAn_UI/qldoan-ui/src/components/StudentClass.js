import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { io } from 'socket.io-client';
import API from '../services/api';
import SubmissionForm from './SubmissionForm';

const StudentClass = ({ user }) => {
  const { classId } = useParams();
  const navigate = useNavigate();

  const [project, setProject] = useState(null);
  const [assignments, setAssignments] = useState([]);
  const [groupId, setGroupId] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [initialFetchDone, setInitialFetchDone] = useState(false);

  const [groupName, setGroupName] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [member1, setMember1] = useState('');
  const [member2, setMember2] = useState('');

  const [submissions, setSubmissions] = useState({});
  const [expanded, setExpanded] = useState({});
  const [history, setHistory] = useState({});
  const [showHistory, setShowHistory] = useState({});

  const [comments, setComments] = useState({});

  const splitFilePath = (filePath = '') => {
    const [note, link] = filePath.split(' - ');
    return { note: note?.trim(), link: link?.trim() };
  };

  const fetchSubmissions = async (assignmentId) => {
    try {
      const token = localStorage.getItem('token');
      const res = await API.get(`/assignment/submission/assignment/${assignmentId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      const all = res.data.sort((a, b) =>
        new Date(b.SubmittedAt) - new Date(a.SubmittedAt)
      );


      setSubmissions((prev) => ({ ...prev, [assignmentId]: all }));
    } catch (err) {
      console.error('❌ Lỗi lấy danh sách bài nộp:', err);
    }
  };

  const fetchHistory = async (submissionId) => {
    try {
      const token = localStorage.getItem('token');
      const res = await API.get(`/assignment/submission/history/${submissionId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setHistory((prev) => ({ ...prev, [submissionId]: res.data }));
    } catch (err) {
      console.error('❌ Lỗi lấy lịch sử chỉnh sửa:', err);
    }
  };

  const fetchAssignments = async (projectId) => {
    const token = localStorage.getItem('token');
    const res = await API.get(`/assignment/project/${projectId}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    setAssignments(res.data);
    for (const a of res.data) {
      await fetchSubmissions(a.AssignmentID);
    }
  };
  const formatDateTime = (dateStr) => {
    const d = new Date(dateStr);
    const pad = (n) => n.toString().padStart(2, '0');
    return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())} ${d.getUTCDate()}/${d.getUTCMonth() + 1}/${d.getUTCFullYear()}`;
  };

  const fetchComments = async () => {
    try {
      const token = localStorage.getItem('token');
      const newComments = {};

      for (const ass of assignments) {
        const subs = submissions[ass.AssignmentID] || [];
        for (const s of subs) {
          const res = await API.get(`/assignment/comment/${s.SubmissionID}`, {
            headers: { Authorization: `Bearer ${token}` }
          });
          if (res.data) {
            newComments[s.SubmissionID] = res.data;
          }
        }
      }

      setComments(newComments);
    } catch (err) {
      console.error('❌ Lỗi lấy đánh giá:', err);
    }
  };
  useEffect(() => {
    if (assignments.length > 0 && Object.keys(submissions).length > 0) {
      fetchComments();
    }
  }, [assignments, submissions]);

  useEffect(() => {
    if (!user?.UserID || initialFetchDone) return;

    const fetchProject = async () => {
      const token = localStorage.getItem('token');
      try {
        const resGroup = await API.get(`/group/group-in-class?classId=${classId}&userId=${user.UserID}`, {
          headers: { Authorization: `Bearer ${token}` }
        });

        const group = resGroup.data;
        if (group?.GroupID) {
          setGroupId(group.GroupID);

          const resProj = await API.get(`/group/project-of-group/${group.GroupID}`, {
            headers: { Authorization: `Bearer ${token}` }
          });

          const proj = resProj.data;
          if (!proj?.ProjectID || proj.Status === 'Rejected') {
            setProject(null);
            setShowModal(true);
          } else {
            setProject(proj);
            setShowModal(false);
            await fetchAssignments(proj.ProjectID);
          }
        } else {
          setGroupId(null);
          setProject(null);
          setShowModal(true);
        }
        setInitialFetchDone(true);
      } catch (err) {
        console.error('❌ Lỗi lấy nhóm hoặc đề tài:', err);
      }
    };

    fetchProject();
  }, [classId, user, initialFetchDone]);

  useEffect(() => {
    if (!groupId) return;
    const socket = io('http://localhost:3000');

    socket.on(`notify-${groupId}`, async (data) => {
      alert(data.message);

      if (data.type === 'rejected') {
        setProject(null);
        setAssignments([]);
        setShowModal(true);
      }

      if (data.type === 'approved') {
        const res = await API.get(`/group/project-of-group/${groupId}`, {
          headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
        });
        if (res.data?.ProjectID) {
          setProject(res.data);
          setShowModal(false);
          await fetchAssignments(res.data.ProjectID);
        }
      }
    });

    return () => socket.disconnect();
  }, [groupId]);

  const handleRegister = async () => {
    const token = localStorage.getItem('token');
    let memberIds = [user.UserID];
    const msos = [member1, member2].filter(m => m.trim() !== '');

    for (const ms of msos) {
      try {
        const res = await API.get(`/auth/users/by-maso/${ms}`, {
          headers: { Authorization: `Bearer ${token}` }
        });

        if (res.data?.UserID) {
          if (res.data.RoleID !== 3) {
            alert(`❌ Mã số ${ms} không phải là sinh viên!`);
            return;
          }

          const checkClass = await API.get(`/classes/${classId}/members`, {
            headers: { Authorization: `Bearer ${token}` }
          });

          const isInClass = checkClass.data.some(member => member.UserID === res.data.UserID);
          if (!isInClass) {
            alert(`❌ Mã số ${ms} không thuộc lớp này!`);
            return;
          }

          memberIds.push(res.data.UserID);
        }
      } catch {
        alert(`❌ Không tìm thấy Mã số: ${ms}`);
        return;
      }
    }

    try {
      const resGroup = await API.post('/group/create', {
        groupName,
        classId: parseInt(classId),
        leaderId: user.UserID,
        memberIds
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });

      const newGroupId = resGroup.data.groupId;
      setGroupId(newGroupId);

      await API.post('/group/project', {
        groupId: newGroupId,
        title,
        description
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });

      const resProj = await API.get(`/group/project-of-group/${newGroupId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      setProject(resProj.data);
      setShowModal(false);
      setInitialFetchDone(true);
      await fetchAssignments(resProj.data.ProjectID);
    } catch (err) {
      console.error('❌ Lỗi đăng ký:', err);
      alert(err.response?.data?.message || 'Không thể đăng ký đề tài');
    }
  };

  return (
    <div className="container py-4">
      {showModal && (
        <div className="modal fade show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content p-4">
              <div className="modal-header">
                <h5 className="modal-title">
                  <i className="bi bi-pencil-square me-2"></i>
                  Đăng ký nhóm & đề tài
                </h5>
                <button type="button" className="btn-close" onClick={() => setShowModal(false)}></button>
              </div>
              <div className="modal-body">
                <input className="form-control mb-2" placeholder="Tên nhóm" value={groupName} onChange={e => setGroupName(e.target.value)} />
                <input className="form-control mb-2" placeholder="Tên đề tài" value={title} onChange={e => setTitle(e.target.value)} />
                <textarea className="form-control mb-2" placeholder="Mô tả đề tài" rows="3" value={description} onChange={e => setDescription(e.target.value)} />
                <input className="form-control mb-2" placeholder="Mã số thành viên 1 (nếu có)" value={member1} onChange={e => setMember1(e.target.value)} />
                <input className="form-control mb-3" placeholder="Mã số thành viên 2 (nếu có)" value={member2} onChange={e => setMember2(e.target.value)} />

                <button className="btn btn-primary w-100" onClick={handleRegister}>
                  <i className="bi bi-upload me-1"></i> Gửi đăng ký
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {project ? (
        <>
          <div className="mb-4">
            <h3 className="fw-bold">
              Đề tài nhóm: {project.Title}
              {project.GroupName && (
                <span className="text-muted small ms-2">(Nhóm: {project.GroupName})</span>
              )}
            </h3>
            {project.Status !== 'Approved' ? (
              <div className="alert alert-secondary">
                <div><i className="bi bi-hourglass-split me-1"></i> Đang chờ giảng viên duyệt đề tài...</div>
                <div className="mt-2"><strong>Tên đề tài:</strong> {project.Title}</div>
                <div className="mt-1"><strong>Mô tả:</strong> {project.Description || 'Không có mô tả'}</div>
                {project.GroupName && (
                  <div className="mt-1"><strong>Nhóm:</strong> {project.GroupName}</div>
                )}
              </div>
            ) : null}
          </div>

          {/* Thanh tiến độ hoàn thành bài tập */}
          {project.Status === 'Approved' && (() => {
            const totalAssignments = assignments.length;
            const submittedAssignments = assignments.filter(
              a => submissions[a.AssignmentID]?.length > 0
            ).length;
            const progressPercent = totalAssignments === 0 ? 0 : Math.round((submittedAssignments / totalAssignments) * 100);
            return (
              <div className="mb-4">
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    marginBottom: 8,
                    gap: 12
                  }}
                >
                  <i className="bi bi-graph-up-arrow" style={{ fontSize: 28, color: '#2563eb' }}></i>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 18 }}>Tiến độ hoàn thành bài tập</div>
                    <div style={{ color: '#888', fontSize: 14 }}>
                      {submittedAssignments}/{totalAssignments} bài đã nộp
                    </div>
                  </div>
                  <div style={{ marginLeft: 'auto', fontWeight: 700, fontSize: 22, color: '#2563eb' }}>
                    {progressPercent}%
                  </div>
                </div>
                <div
                  style={{
                    background: '#60a5fa', // xanh biển nhạt cho phần chưa hoàn thành
                    borderRadius: 12,
                    height: 18,
                    width: '100%',
                    boxShadow: '0 2px 8px rgba(37,99,235,0.08)'
                  }}
                >
                  <div
                    style={{
                      height: '100%',
                      width: `${progressPercent}%`,
                      background: '#2563eb', // xanh biển đậm cho phần đã hoàn thành
                      borderRadius: 12,
                      transition: 'width 0.5s',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: progressPercent > 10 ? 'flex-end' : 'flex-start',
                      paddingRight: 8,
                      fontWeight: 600,
                      color: '#fff'
                    }}
                  ></div>
                </div>
              </div>
            );
          })()}

          {project.Status === 'Approved' && assignments.map(a => (
            <div key={a.AssignmentID} className="card mb-4 shadow-sm">
              <div className="card-body">
                <h5 className="card-title">{a.Title}</h5>
                <p className="card-text">{a.Description}</p>
                <p className="text-muted small">
                  <i className="bi bi-calendar-event me-1"></i>
                  Hạn nộp: {new Date(a.Deadline).toLocaleString()}
                </p>

                <SubmissionForm
                  assignmentId={a.AssignmentID}
                  user={user}
                  deadline={a.Deadline}
                  lastSubmission={submissions[a.AssignmentID]?.[0]}
                  onSubmitted={() => fetchSubmissions(a.AssignmentID)}
                />

                {submissions[a.AssignmentID]?.length > 0 && (
                  <div className="mt-4">
                    <h6 className="fw-semibold mb-3">Bài nộp gần nhất</h6>
                    {(() => {
                      const s = submissions[a.AssignmentID][0];
                      const { note, link } = splitFilePath(s.FilePath);
                      return (
                        <>
                          <div
                            style={{
                              backgroundColor: '#f9f9f9',
                              border: '1px solid #ddd',
                              borderRadius: 8,
                              padding: 16,
                              fontSize: 15
                            }}
                          >
                            {/* Người nộp */}
                            <div className="mb-2">
                              <strong>Người nộp:</strong> {s.FullName}
                            </div>

                            {/* Ghi chú, File, Thời gian */}
                            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap' }}>
                              <div style={{ flex: '1 1 30%', marginBottom: 8 }}>
                                <strong>Ghi chú:</strong> {note || 'Không có'}
                              </div>
                              <div style={{ flex: '1 1 35%', marginBottom: 8 }}>
                                <strong>File:</strong>{' '}
                                {link ? (
                                  <a href={link} target="_blank" rel="noreferrer" style={{ color: '#007bff' }}>
                                    {link}
                                  </a>
                                ) : 'Không có'}
                              </div>
                              <div style={{ flex: '1 1 30%', marginBottom: 8 }}>
                                <strong>Thời gian:</strong>{' '}
                                {new Date(s.LastEditedAt || s.SubmittedAt).toLocaleString()}
                              </div>
                            </div>

                            {/* Nút xem lịch sử */}
                            <div className="mt-2">
                              <button
                                className="btn btn-sm btn-outline-primary"
                                onClick={() => {
                                  fetchHistory(s.SubmissionID);
                                  setShowHistory(prev => ({ ...prev, [s.SubmissionID]: !prev[s.SubmissionID] }));
                                }}
                              >
                                {showHistory[s.SubmissionID] ? 'Ẩn lịch sử chỉnh sửa' : 'Xem lịch sử chỉnh sửa'}
                              </button>
                            </div>
                          </div>

                          {/* Lịch sử chỉnh sửa */}
                          {showHistory[s.SubmissionID] && (
                            <ul className="list-group mt-3">
                              {(history[s.SubmissionID]?.length > 0) ? (
                                [...history[s.SubmissionID]]
                                  .sort((a, b) => Date.parse(b.EditedAt) - Date.parse(a.EditedAt))
                                  .map((h, idx) => {
                                    const { note: hNote, link: hLink } = splitFilePath(h.FilePath);
                                    const utcTime = formatDateTime(h.EditedAt);
                                    return (
                                      <li key={idx} className="list-group-item">
                                        <strong>{h.FullName}</strong>{' '}
                                        {hNote && <>– {hNote} </>}
                                        {hLink && <>– <a href={hLink} target="_blank" rel="noreferrer">{hLink}</a> </>}
                                        – {utcTime}
                                      </li>
                                    );
                                  })
                              ) : (
                                <li className="list-group-item">Không có lịch sử chỉnh sửa.</li>
                              )}
                            </ul>
                          )}
                        </>
                      );
                    })()}
                  </div>
                )}


                {submissions[a.AssignmentID]?.length > 1 && (
                  <button
                    className="btn btn-link p-0"
                    onClick={() => setExpanded(prev => ({ ...prev, [a.AssignmentID]: !prev[a.AssignmentID] }))}
                  >
                    <i className="bi bi-folder me-1"></i>
                    {expanded[a.AssignmentID] ? 'Ẩn bớt' : 'Xem thêm'}
                  </button>
                )}

                {comments[submissions[a.AssignmentID]?.[0]?.SubmissionID] && (
                  <div className="mt-3 p-3 bg-light rounded">
                    <h6><i className="bi bi-chat-left-text me-1"></i> Đánh giá của giảng viên:</h6>
                    <div>
                      Điểm: <strong>{comments[submissions[a.AssignmentID][0].SubmissionID].rating ?? 'Chưa có'}</strong>
                    </div>
                    <div>
                      Nhận xét: <em>{comments[submissions[a.AssignmentID][0].SubmissionID].content || 'Chưa có nhận xét'}</em>
                    </div>
                    <div className="text-muted small">
                      {comments[submissions[a.AssignmentID][0].SubmissionID].CommentedAt &&
                        `Cập nhật: ${new Date(comments[submissions[a.AssignmentID][0].SubmissionID].CommentedAt).toLocaleString()}`
                      }
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))}
        </>
      ) : (!showModal && (
        <div className="alert alert-info">
          Bạn chưa đăng ký đề tài cho lớp này.
        </div>
      ))}
    </div>
  );
};

export default StudentClass;