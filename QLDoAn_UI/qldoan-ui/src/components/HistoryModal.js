import React, { useState, useEffect } from 'react';
import API from '../services/api';

const HistoryModal = ({ submissionId }) => {
  const [history, setHistory] = useState([]);

  useEffect(() => {
    (async () => {
      try {
        const token = localStorage.getItem('token');
        const res = await API.get(`/assignment/history/${submissionId}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        setHistory(res.data);
      } catch (err) {
        console.error(err);
      }
    })();
  }, [submissionId]);

  return (
    <div style={{ background: '#fff', padding: 20, borderRadius: 8 }}>
      <h4>Lịch sử nộp bài</h4>
      {history.length === 0 ? (
        <p>Chưa có lịch sử cập nhật.</p>
      ) : (
        <ul>
          {history.map(h => (
            <li key={h.HistoryID}>
              {new Date(h.EditedAt).toLocaleString()} – {h.FilePath} (by User {h.EditedBy})
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default HistoryModal;
