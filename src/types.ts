export type UserRole = 'admin' | 'manager' | 'employee';
export type UserStatus = 'active' | 'inactive';
export type LeaveStatus = 'pending' | 'approved' | 'rejected';

export interface UserProfile {
  uid: string;
  employeeId: string;
  fullName: string;
  email: string;
  phone?: string;
  departmentId: string;
  position: string;
  role: UserRole;
  status: UserStatus;
  joinedDate: string;
  avatarUrl?: string;
  deviceId?: string; 
  address?: string;
  dateOfBirth?: string;
}

export interface Department {
  id: string;
  name: string;
  description: string;
  managerId?: string;
}

export interface AttendanceRecord {
  id: string;
  userId: string;
  date: string;
  checkIn: string;
  checkOut?: string;
  location?: {
    lat: number;
    lng: number;
  };
  ip?: string;
  status: string;
  userName?: string;
  timestamp?: number;
}

export interface LeaveRequest {
  id: string;
  userId: string;
  userName?: string;
  startDate: string;
  endDate: string;
  reason: string;
  status: LeaveStatus;
  managerId?: string;
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName?: string;
  receiverId?: string;
  groupId?: string;
  text: string;
  fileUrl?: string;
  createdAt: string;
}

export interface ChatGroup {
  id: string;
  name: string;
  memberIds: string[];
  createdBy: string;
  createdAt: string;
}

export interface Notification {
  id: string;
  userId: string;
  title: string;
  description: string;
  type: 'attendance' | 'leave' | 'chat';
  createdAt: string;
  read: boolean;
}
export interface Notification {
  id: string;
  userId: string;
  title: string;
  description: string;
  read: boolean;
  link?: string;
  createdAt: string;
}
export type ShiftType = 'Ca Sang' | 'Ca Chieu' | 'Ca Ngay';

export interface WorkSchedule {
  id: string;
  userId: string;
  userName: string;
  date: string;
  shift: ShiftType;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
}