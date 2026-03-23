import React, { useState } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Layout from './components/Layout';
import Home from './components/Home';
import Login from './components/Login';
import DashboardStudent from './components/DashboardStudent';
import DashboardTeacher from './components/DashboardTeacher';
import DashboardAdmin from './components/DashboardAdmin';
import StudentClass from './components/StudentClass';
import TeacherClass from './components/TeacherClass';
import AdminClass from './components/AdminClass';
import Notifications from './components/Notifications';
import ProjectAssignments from './components/ProjectAssignments';
import Register from './components/Register';
import UserManagement from './components/UserManagement';
import './App.css';

function App() {
  const [user, setUser] = useState(
    JSON.parse(localStorage.getItem('user')) || null
  );
  const [unreadCount, setUnreadCount] = useState(0);

  const handleNotificationsLoaded = (notifications) => {
    const unreadNotifications = notifications.filter(n => !n.IsRead);
    setUnreadCount(unreadNotifications.length);
  };

  return (
    <Router>
      <Layout unreadCount={unreadCount} setUnreadCount={setUnreadCount}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login onLoginSuccess={setUser} />} />
          <Route path="/register" element={<Register />} /> 

          {user && user.RoleID === 3 && (
            <>
              <Route path="/student" element={<DashboardStudent user={user} />} />
              <Route path="/student/class/:classId" element={<StudentClass user={user} />} />
              <Route path="/student/notifications" element={<Notifications user={user} onNotificationsLoaded={handleNotificationsLoaded} />} />
            </>
          )}
          {user && user.RoleID === 2 && (
            <>
              <Route path="/teacher" element={<DashboardTeacher user={user} />} />
              <Route path="/teacher/class/:classId" element={<TeacherClass user={user} />} />
              <Route path="/teacher/notifications" element={<Notifications user={user} onNotificationsLoaded={handleNotificationsLoaded} />} />
              <Route
                path="/teacher/project/:projectId/assignments"
                element={<ProjectAssignments user={user} />}
              />

            </>
          )}

          {user && user.RoleID === 1 && (
            <>
              <Route path="/admin" element={<DashboardAdmin user={user} />} />
              <Route path="/admin/class/:classId" element={<AdminClass user={user} />} />
              <Route path="/admin/users" element={<UserManagement user={user} />} />
            </>
          )}



        </Routes>
      </Layout>
    </Router>
  );
}

export default App;
