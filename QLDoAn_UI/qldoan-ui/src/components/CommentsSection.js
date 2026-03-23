import React, { useState } from 'react';
import API from '../services/api';

const CommentsSection = ({ submissionId, user }) => {
  const [content, setContent] = useState('');
  const [rating, setRating] = useState(0);
  const [message, setMessage] = useState('');

  const postComment = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await API.post('/assignment/comment', {
        submissionId,
        commentBy: user.id,
        content,
        rating
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setMessage(res.data.message);
    } catch (err) {
      setMessage('🛑 Lỗi khi gửi nhận xét');
    }
  };

  return (
    <div style={{ marginTop: 10 }}>
      <textarea placeholder="Nhận xét..." value={content}
        onChange={(e) => setContent(e.target.value)} style={{ width: '100%' }} />
      <input type="number" value={rating} min={0} max={10}
        onChange={e => setRating(Number(e.target.value))}
        placeholder="Điểm (0–10)" />
      <button onClick={postComment}>Gửi nhận xét</button>
      {message && <p>{message}</p>}
    </div>
  );
};

export default CommentsSection;
