import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { io } from 'socket.io-client';
import API from '../services/api';

const Notifications = ({ user, onNotificationsLoaded }) => {
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);

  const fetchNotifications = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await API.get(`/notifications/${user.UserID}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setNotifications(res.data);
      
      // Thông báo cho Layout component
      if (onNotificationsLoaded) {
        onNotificationsLoaded(res.data);
      }
    } catch (err) {
      console.error('❌ Lỗi khi tải thông báo:', err);
    }
  };

  const handleNotificationClick = async (notification) => {
    try {
      // Cập nhật IsRead = true
      const token = localStorage.getItem('token');
      await API.put(`/notifications/${notification.NotificationID}/read`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });

      // Parse nội dung thông báo để chuyển hướng
      const message = notification.Message;
      console.log('🔍 Đang xử lý thông báo:', message);
      
      // Tìm thông tin lớp và nhóm từ message
      const classMatch = message.match(/lớp "([^"]+)"/);
      const groupMatch = message.match(/nhóm ([^)]+)/);
      
      console.log('📋 Tìm thấy lớp:', classMatch?.[1]);
      console.log('📋 Tìm thấy nhóm:', groupMatch?.[1]);
      
      // Debug: in ra toàn bộ message để kiểm tra format
      console.log('📝 Toàn bộ nội dung thông báo:', message);
      console.log('🔍 Regex test - lớp:', /lớp "([^"]+)"/.test(message));
      console.log('🔍 Regex test - nhóm:', /nhóm ([^)]+)/.test(message));
      
      if (classMatch) {
        const className = classMatch[1];
        
        // Tìm ClassID từ ClassName
        try {
          console.log('🔍 Đang tìm lớp:', className);
          const classRes = await API.get(`/classes/search?className=${encodeURIComponent(className)}`, {
            headers: { Authorization: `Bearer ${token}` }
          });
          
          console.log('✅ Kết quả tìm lớp:', classRes.data);
          
          if (classRes.data?.ClassID) {
            let targetUrl = '';
            
            if (user.RoleID === 3) {
              // Sinh viên: chuyển đến /student/class/:classId
              targetUrl = `/student/class/${classRes.data.ClassID}`;
            } else if (user.RoleID === 2) {
              // Giảng viên: kiểm tra có thông tin nhóm không
              if (groupMatch) {
                const groupName = groupMatch[1];
                console.log('🔍 Đang tìm nhóm:', groupName);
                
                // Tìm GroupID từ GroupName trong lớp này
                try {
                  const groupRes = await API.get(`/group/search?className=${encodeURIComponent(className)}&groupName=${encodeURIComponent(groupName)}`, {
                    headers: { Authorization: `Bearer ${token}` }
                  });
                  
                  console.log('✅ Kết quả tìm nhóm:', groupRes.data);
                  
                  if (groupRes.data?.GroupID) {
                    // Chuyển đến trang quản lý nhóm cụ thể
                    targetUrl = `/teacher/class/${classRes.data.ClassID}?groupId=${groupRes.data.GroupID}`;
                  } else {
                    // Nếu không tìm thấy nhóm, chỉ chuyển vào lớp
                    targetUrl = `/teacher/class/${classRes.data.ClassID}`;
                  }
                } catch (err) {
                  console.error('❌ Lỗi tìm nhóm:', err);
                  targetUrl = `/teacher/class/${classRes.data.ClassID}`;
                }
              } else {
                // Không có thông tin nhóm, chỉ chuyển vào lớp
                targetUrl = `/teacher/class/${classRes.data.ClassID}`;
              }
            }
            
            console.log('🚀 Chuyển hướng đến:', targetUrl);
            navigate(targetUrl);
          } else {
            console.log('❌ Không tìm thấy ClassID');
          }
        } catch (err) {
          console.error('❌ Lỗi tìm lớp:', err);
          // Nếu không tìm thấy lớp, vẫn cập nhật IsRead
        }
      } else {
        console.log('❌ Không tìm thấy thông tin lớp trong thông báo');
      }
      
      // Refresh danh sách thông báo và cập nhật count
      fetchNotifications();
    } catch (err) {
      console.error('❌ Lỗi xử lý click thông báo:', err);
    }
  };

  useEffect(() => {
    if (!user?.UserID) return;

    fetchNotifications();

    const socket = io('http://localhost:3000');
    const channel = `notify-${user.UserID}`;

    socket.on(channel, (data) => {
      if (data.message) {
        setNotifications(prev => [
          {
            NotificationID: Date.now(),
            ReceiverID: user.UserID,
            Message: data.message,
            CreatedAt: new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString(),
            IsRead: false
          },
          ...prev
        ]);
      } else {
        fetchNotifications();
      }
    });

    return () => {
      socket.off(channel);
      socket.disconnect();
    };
  }, [user]);

  const formatDateTime = (iso) => {
    const d = new Date(new Date(iso).getTime() - 7 * 60 * 60 * 1000);
    return d.toLocaleString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    });
  };

  return (
    <div className="container py-4">
      <h4 className="mb-4 fw-bold">
        <i className="bi bi-bell-fill me-2 text-primary"></i>
        Thông báo
      </h4>

      {notifications.length === 0 ? (
        <div className="text-muted">Không có thông báo.</div>
      ) : (
        <div className="d-flex flex-column gap-3">
          {notifications.map(n => (
            <div 
              key={n.NotificationID} 
              className={`card shadow-sm ${!n.IsRead ? 'border-primary' : ''}`}
              style={{ 
                cursor: 'pointer',
                backgroundColor: !n.IsRead ? '#f8f9ff' : '#fff',
                fontWeight: !n.IsRead ? 'bold' : 'normal'
              }}
              onClick={() => handleNotificationClick(n)}
            >
              <div className="card-body">
                <div className="d-flex justify-content-between align-items-center mb-2">
                  <span className="text-muted small">
                    <i className="bi bi-clock me-1"></i> {formatDateTime(n.CreatedAt)}
                  </span>
                 {!n.IsRead && (
                   <span className="badge bg-primary">Mới</span>
                 )}
                </div>
                <p className="mb-0">{n.Message}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default Notifications;
