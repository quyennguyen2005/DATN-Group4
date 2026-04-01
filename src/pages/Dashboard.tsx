import React, { useEffect, useState } from 'react';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../contexts/AuthContext';
import { Link } from 'react-router-dom';
import { 
  Users, 
  Clock, 
  CalendarCheck, 
  UserMinus,
  CheckCircle2,
  XCircle,
  AlertTriangle
} from 'lucide-react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  PieChart, 
  Pie, 
  Cell, 
  Legend 
} from 'recharts';

const Dashboard: React.FC = () => {
  const { profile, isManager } = useAuth();
  
  // State cho Admin
  const [stats, setStats] = useState({ totalEmployees: 0, presentToday: 0, onLeave: 0 });
  const [weeklyData, setWeeklyData] = useState<{name: string, value: number}[]>([]);
  
  // State cho Nhân viên
  const [myAttendanceToday, setMyAttendanceToday] = useState<any>(null);

  const [loading, setLoading] = useState(true);
  const [dbError, setDbError] = useState<string | null>(null);

  useEffect(() => {
    // Nếu chưa có profile hoặc uid bị lỗi thì tắt loading luôn cho an toàn
    if (!profile || !profile.uid) {
      setLoading(false);
      return;
    }
    
    const today = new Date();
    const todayStr = today.toISOString().split('T')[0];

    try {
      if (isManager) {
        // --- NHÁNH ADMIN ---
        const unsubUsers = onSnapshot(collection(db, 'users'), 
          (snap) => setStats(prev => ({ ...prev, totalEmployees: snap.size })),
          (err) => setDbError(err.message)
        );

        const qAttendance = query(collection(db, 'attendance'), where('date', '==', todayStr));
        const unsubAttendance = onSnapshot(qAttendance, 
          (snap) => setStats(prev => ({ ...prev, presentToday: snap.size })),
          (err) => setDbError("Thiếu Index. Mở F12 Console click vào link đỏ để tạo.")
        );

        const qLeave = query(collection(db, 'leave_requests'), where('status', '==', 'approved'));
        const unsubLeave = onSnapshot(qLeave, 
          (snap) => {
            let leaveCount = 0;
            snap.forEach(doc => {
              const data = doc.data();
              if (todayStr >= data.startDate && todayStr <= data.endDate) leaveCount++;
            });
            setStats(prev => ({ ...prev, onLeave: leaveCount }));
            setLoading(false);
          },
          (err) => { setDbError(err.message); setLoading(false); }
        );

        const firstDayOfWeek = new Date(today.setDate(today.getDate() - today.getDay() + (today.getDay() === 0 ? -6 : 1)));
        const startOfWeekStr = firstDayOfWeek.toISOString().split('T')[0];
        const qWeekly = query(collection(db, 'attendance'), where('date', '>=', startOfWeekStr));
        
        const unsubWeekly = onSnapshot(qWeekly, 
          (snap) => {
            const counts = [0, 0, 0, 0, 0, 0, 0];
            snap.forEach(doc => {
              const data = doc.data();
              let dayIndex = new Date(data.date).getDay() - 1;
              if (dayIndex === -1) dayIndex = 6;
              counts[dayIndex]++;
            });
            setWeeklyData([
              { name: 'T2', value: counts[0] }, { name: 'T3', value: counts[1] }, { name: 'T4', value: counts[2] },
              { name: 'T5', value: counts[3] }, { name: 'T6', value: counts[4] }, { name: 'T7', value: counts[5] }, { name: 'CN', value: counts[6] },
            ]);
          },
          (err) => console.log("Lỗi chart:", err)
        );

        return () => { unsubUsers(); unsubAttendance(); unsubLeave(); unsubWeekly(); };
      } else {
        // --- NHÁNH NHÂN VIÊN ---
        const qMyAttendance = query(collection(db, 'attendance'), where('userId', '==', profile.uid), where('date', '==', todayStr));
        
        const unsubMyAttendance = onSnapshot(qMyAttendance, 
          (snap) => {
            if (!snap.empty) setMyAttendanceToday(snap.docs[0].data());
            else setMyAttendanceToday(null);
            setLoading(false);
          }, 
          (error) => {
            console.error("Lỗi lấy dữ liệu cá nhân:", error);
            setDbError("Hệ thống cần tạo Chỉ mục (Index) trên Firebase. Sếp mở F12 xem link!");
            setLoading(false); 
          }
        );
        return () => unsubMyAttendance();
      }
    } catch (err: any) {
      console.error(err);
      setDbError(err.message);
      setLoading(false);
    }
  }, [profile, isManager]);

  const absentToday = Math.max(0, stats.totalEmployees - stats.presentToday - stats.onLeave);
  const attendanceDistribution = [
    { name: 'Có mặt', value: stats.presentToday, color: '#10b981' },
    { name: 'Nghỉ phép', value: stats.onLeave, color: '#f59e0b' },
    { name: 'Vắng mặt', value: absentToday, color: '#ef4444' },
  ];

  const StatCard = ({ title, value, icon: Icon, color }: any) => (
    <div className="bg-white p-5 md:p-6 rounded-3xl border border-slate-100 shadow-sm transition-all hover:shadow-md">
      <div className="flex items-center justify-between mb-4">
        <div className={`p-3 rounded-2xl ${color}`}>
          <Icon className="h-5 w-5 md:h-6 md:w-6" />
        </div>
      </div>
      <h3 className="text-slate-500 text-xs md:text-sm font-medium mb-1">{title}</h3>
      <p className="text-xl md:text-2xl font-bold text-slate-900">{value}</p>
    </div>
  );

  return (
    <div className="space-y-6 md:space-y-8 pb-8 relative">
      {/* Hiện thanh loading nhỏ phía trên thay vì che cả màn hình */}
      {loading && (
        <div className="absolute -top-4 left-0 right-0 flex justify-center">
          <div className="bg-indigo-100 text-indigo-600 px-4 py-1 rounded-full text-xs font-bold animate-pulse">
            Đang đồng bộ dữ liệu...
          </div>
        </div>
      )}

      {dbError && (
        <div className="p-4 bg-rose-50 text-rose-600 rounded-xl font-bold border border-rose-200 flex items-center gap-2">
          <AlertTriangle className="h-5 w-5" /> Cảnh báo: {dbError}
        </div>
      )}

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-slate-900">
            {isManager ? 'Tổng quan Hệ thống' : `Chào buổi sáng, ${profile?.fullName || 'Nhân viên'}!`}
          </h1>
          <p className="text-sm md:text-base text-slate-500">
            {isManager ? 'Dữ liệu vận hành Real-time từ Firebase.' : 'Chúc bạn một ngày làm việc hiệu quả.'}
          </p>
        </div>
      </div>

      {isManager ? (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
            <StatCard title="Tổng nhân viên" value={stats.totalEmployees} icon={Users} color="bg-indigo-50 text-indigo-600" />
            <StatCard title="Có mặt hôm nay" value={stats.presentToday} icon={Clock} color="bg-emerald-50 text-emerald-600" />
            <StatCard title="Vắng mặt" value={absentToday} icon={UserMinus} color="bg-rose-50 text-rose-600" />
            <StatCard title="Đang nghỉ phép" value={stats.onLeave} icon={CalendarCheck} color="bg-amber-50 text-amber-600" />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 md:gap-8">
            <div className="lg:col-span-2 bg-white p-5 md:p-8 rounded-3xl border border-slate-100 shadow-sm">
              <h3 className="text-base md:text-lg font-bold text-slate-900 mb-6 md:mb-8">Số lượng nhân viên đi làm tuần này</h3>
              <div className="h-64 md:h-80">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={weeklyData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#94a3b8', fontSize: 10}} dy={10} />
                    <YAxis axisLine={false} tickLine={false} tick={{fill: '#94a3b8', fontSize: 10}} allowDecimals={false} />
                    <Tooltip cursor={{fill: '#f8fafc'}} formatter={(value) => [`${value} người`, 'Đi làm']} />
                    <Bar dataKey="value" fill="#4f46e5" radius={[6, 6, 0, 0]} barSize={24} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white p-5 md:p-8 rounded-3xl border border-slate-100 shadow-sm flex flex-col">
              <h3 className="text-base md:text-lg font-bold text-slate-900 mb-6">Tỉ lệ chuyên cần hôm nay</h3>
              <div className="flex-1 h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={attendanceDistribution} cx="50%" cy="50%" innerRadius={60} outerRadius={80} paddingAngle={5} dataKey="value">
                      {attendanceDistribution.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value) => [`${value} người`, 'Số lượng']} />
                    <Legend verticalAlign="bottom" height={36} iconType="circle" />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8 mt-6">
          <div className="bg-white p-6 md:p-8 rounded-3xl border border-slate-100 shadow-sm text-center">
            <div className="mb-6 flex justify-center">
              {myAttendanceToday ? (
                <div className="h-20 w-20 bg-emerald-100 rounded-full flex items-center justify-center">
                  <CheckCircle2 className="h-10 w-10 text-emerald-600" />
                </div>
              ) : (
                <div className="h-20 w-20 bg-rose-100 rounded-full flex items-center justify-center">
                  <XCircle className="h-10 w-10 text-rose-600" />
                </div>
              )}
            </div>
            <h2 className="text-xl font-bold text-slate-900 mb-2">Trạng thái điểm danh</h2>
            <p className="text-slate-500 mb-6">
              {myAttendanceToday 
                ? `Bạn đã Check-in thành công lúc ${myAttendanceToday.checkIn}` 
                : 'Bạn chưa chấm công cho ngày hôm nay. Hãy chấm công ngay kẻo muộn!'}
            </p>
            <Link 
              to="/attendance" 
              className={`inline-block px-8 py-3 rounded-2xl font-bold transition-all ${
                myAttendanceToday 
                  ? 'bg-slate-100 text-slate-700 hover:bg-slate-200' 
                  : 'bg-indigo-600 text-white hover:bg-indigo-700 shadow-lg shadow-indigo-200'
              }`}
            >
              {myAttendanceToday ? 'Xem lịch sử chấm công' : 'Đi đến trang Chấm công'}
            </Link>
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;