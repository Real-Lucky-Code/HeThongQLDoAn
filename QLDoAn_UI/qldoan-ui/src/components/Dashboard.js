import React, { useEffect, useState } from 'react';
import API from '../services/api';
import socket from '../services/socket';
import SubmissionForm from './SubmissionForm';
import CommentsSection from './CommentsSection';
import HistoryModal from './HistoryModal';

const Dashboard = ({ user }) => {
  const [assignments, setAssignments] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [selectedAssignment, setSelectedAssignment] = useState(null);
  const [submissionId, setSubmissionId] = useState(null);

  useEffect(() => {
    fetchAssignments();

    socket.connect();
    socket.on('notify', data => {
      setNotifications(prev => [data.message, ...prev]);
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  const fetchAssignments = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await API.get('/assignment', {
        headers: { Authorization: `Bearer ${token}` }
      });
      setAssignments(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const handleSelect = (assignment) => {
    setSelectedAssignment(assignment);
    fetchSubmissionId(assignment.AssignmentID);
  };

  const fetchSubmissionId = async (assignmentId) => {
    try {
      const token = localStorage.getItem('token');
      const res = await API.get(`/assignment/submission-id/${assignmentId}/${user.id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setSubmissionId(res.data.submissionId);
    } catch (err) {
      setSubmissionId(null);
    }
  };

  return (
    <div style={{ padding: 20 }}>
      <h2>📝 Dashboard</h2>

      <div style={{ background: '#fff', padding: 10, borderRadius: 10, marginBottom: 20 }}>
        <h3>🔔 Thông báo realtime:</h3>
        {notifications.length === 0
          ? <p>Chưa có thông báo mới.</p>
          : notifications.map((msg, i) => <p key={i}>{msg}</p>)
        }
      </div>

      <div style={{ background: '#fff', padding: 10, borderRadius: 10 }}>
        <h3>📚 Danh sách bài tập:</h3>
        {assignments.length === 0 ? (
          <p>Không có bài tập.</p>
        ) : (
          <ul>
            {assignments.map(a => (
              <li key={a.AssignmentID} style={{ marginBottom: 8 }}>
                <b>{a.Title}</b> – Deadline: {new Date(a.Deadline).toLocaleString()}
                <button onClick={() => handleSelect(a)} style={{ marginLeft: 10 }}>Chi tiết</button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {selectedAssignment && (
        <div style={{ background: '#fff', padding: 15, marginTop: 20, borderRadius: 10 }}>
          <h4>📄 Bài tập: {selectedAssignment.Title}</h4>
          <SubmissionForm assignmentId={selectedAssignment.AssignmentID} user={user} />
          {submissionId && (
            <>
              <CommentsSection submissionId={submissionId} user={user} />
              <HistoryModal submissionId={submissionId} />
            </>
          )}
        </div>
      )}
    </div>
  );
};

export default Dashboard;
