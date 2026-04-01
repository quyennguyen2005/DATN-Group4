import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';

// Pages
import Login from './pages/Login';
import Register from './pages/Register'; 
import Dashboard from './pages/Dashboard';
import HRM from './pages/HRM';
import Departments from './pages/Departments';
import Attendance from './pages/Attendance';
import LeaveRequests from './pages/LeaveRequests';
import Chat from './pages/Chat';
import Profile from './pages/Profile';
import WorkSchedule from './pages/WorkSchedule';

// Layout
import MainLayout from './components/MainLayout';

import { Toaster } from 'sonner';

function App() {
  return (
    <AuthProvider>
      <Toaster position="top-right" expand={false} richColors />
      <Router>
        <Routes>
          {/* Các trang không cần đăng nhập */}
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} /> 
          
          {/* Các trang yêu cầu phải đăng nhập (ProtectedRoute) */}
          <Route path="/" element={
            <ProtectedRoute>
              <MainLayout />
            </ProtectedRoute>
          }>
            <Route index element={<Dashboard />} />
            <Route path="profile" element={<Profile />} />
            <Route path="attendance" element={<Attendance />} />
            
            {/* DUONG DAN CHO TRANG LICH LAM VIEC */}
            <Route path="schedule" element={<WorkSchedule />} />
            
            <Route path="leave" element={<LeaveRequests />} />
            <Route path="chat" element={<Chat />} />
            
            {/* Manager/Admin only */}
            <Route path="hrm" element={
              <ProtectedRoute requiredRole="manager">
                <HRM />
              </ProtectedRoute>
            } />
            <Route path="departments" element={
              <ProtectedRoute requiredRole="manager">
                <Departments />
              </ProtectedRoute>
            } />
          </Route>

          {/* Nếu gõ bậy bạ thì đẩy về trang chủ */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Router>
    </AuthProvider>
  );
}

export default App;