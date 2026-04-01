import React, { useState, useEffect } from 'react';
import { collection, query, where, onSnapshot, addDoc, updateDoc, doc, orderBy, limit } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { useAuth } from '../contexts/AuthContext';
import { AttendanceRecord } from '../types';
import { format } from 'date-fns';
import { vi } from 'date-fns/locale';
import { toast } from 'sonner';

// KHAI BAO CAU HINH IP VA TOA DO TAI DAY
const COMPANY_IPS = ['1.53.37.129']; 
const COMPANY_LAT = 21.028511; 
const COMPANY_LNG = 105.804817; 
const ALLOWED_RADIUS = 100;

const Attendance: React.FC = () => {
  const { user, profile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [todayRecord, setTodayRecord] = useState<AttendanceRecord | null>(null);
  const [shiftCount, setShiftCount] = useState(0);
  const [history, setHistory] = useState<AttendanceRecord[]>([]);

  const todayStr = format(new Date(), 'yyyy-MM-dd');

  useEffect(() => {
    if (!user) return;

    const qToday = query(
      collection(db, 'attendance'),
      where('userId', '==', user.uid),
      where('date', '==', todayStr)
    );

    const unsubscribeToday = onSnapshot(qToday, (snapshot) => {
      const records = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as AttendanceRecord));
      // Dem so ca lam viec trong ngay
      setShiftCount(records.length);

      if (records.length > 0) {
        records.sort((a, b) => new Date(b.checkIn).getTime() - new Date(a.checkIn).getTime());
        setTodayRecord(records[0]);
      } else {
        setTodayRecord(null);
      }
      setLoading(false);
    });

    const qHistory = query(
      collection(db, 'attendance'),
      where('userId', '==', user.uid),
      orderBy('date', 'desc'),
      limit(10)
    );

    const unsubscribeHistory = onSnapshot(qHistory, (snapshot) => {
      const docs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as AttendanceRecord));
      docs.sort((a, b) => new Date(b.checkIn).getTime() - new Date(a.checkIn).getTime());
      setHistory(docs);
    });

    return () => {
      unsubscribeToday();
      unsubscribeHistory();
    };
  }, [user, todayStr]);

  const verifyNetwork = async () => {
    if (COMPANY_IPS.length === 0) return true;
    try {
      const res = await fetch('https://api.ipify.org?format=json');
      const data = await res.json();
      const currentIp = data.ip;

      if (COMPANY_IPS.includes(currentIp)) {
        return true;
      } else {
        toast.error(`Sai mang! IP hien tai la: ${currentIp}. Vui long ket noi Wi-Fi cong ty!`, { duration: 5000 });
        return false;
      }
    } catch (error) {
      toast.error('Loi mang. Vui long tat 4G/VPN va ket noi lai Wi-Fi cong ty.');
      return false;
    }
  };

  const getDistanceFromLatLonInM = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    const R = 6371e3;
    const dLat = (lat2 - lat1) * (Math.PI / 180);
    const dLon = (lon2 - lon1) * (Math.PI / 180);
    const a = 
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * (Math.PI / 180)) * Math.cos(lat2 * (Math.PI / 180)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c; 
  };

  const verifyLocation = (): Promise<boolean> => {
    return new Promise((resolve) => {
      if (!navigator.geolocation) {
        toast.error('Trinh duyet cua ban khong ho tro dinh vi GPS.');
        resolve(false);
        return;
      }

      navigator.geolocation.getCurrentPosition(
        (position) => {
          const distance = getDistanceFromLatLonInM(
            COMPANY_LAT,
            COMPANY_LNG,
            position.coords.latitude,
            position.coords.longitude
          );

          if (distance <= ALLOWED_RADIUS) {
            resolve(true);
          } else {
            toast.error(`Ban dang o cach cong ty ${Math.round(distance)}m. Vui long den dung dia diem de cham cong.`);
            resolve(false);
          }
        },
        (error) => {
          toast.error('Vui long bat quyen truy cap vi tri tren trinh duyet.');
          resolve(false);
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
      );
    });
  };

  const handleCheckIn = async () => {
    if (!user || !profile) return;
    setActionLoading(true);
    
    const isValidNetwork = await verifyNetwork();
    if (!isValidNetwork) {
      setActionLoading(false);
      return; 
    }

    const isValidLocation = await verifyLocation();
    if (!isValidLocation) {
      setActionLoading(false);
      return;
    }
    
    const newRecord = {
      userId: user.uid,
      userName: profile.fullName,
      date: todayStr,
      checkIn: new Date().toISOString(),
      checkOut: null,
      status: 'present',
      createdAt: new Date().toISOString()
    };

    try {
      await addDoc(collection(db, 'attendance'), newRecord);
      toast.success('Check-in thanh cong!');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'attendance');
    } finally {
      setActionLoading(false);
    }
  };

  const handleCheckOut = async () => {
    if (!todayRecord) return;
    setActionLoading(true);

    const isValidNetwork = await verifyNetwork();
    if (!isValidNetwork) {
      setActionLoading(false);
      return;
    }

    const isValidLocation = await verifyLocation();
    if (!isValidLocation) {
      setActionLoading(false);
      return;
    }

    try {
      await updateDoc(doc(db, 'attendance', todayRecord.id), {
        checkOut: new Date().toISOString()
      });
      toast.info('Check-out thanh cong!');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `attendance/${todayRecord.id}`);
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) return (
    <div className="animate-pulse space-y-8">
      <div className="h-64 bg-slate-100 rounded-3xl"></div>
    </div>
  );

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div className="bg-white p-8 md:p-12 rounded-3xl border border-slate-100 shadow-xl shadow-indigo-50/50 text-center space-y-8 relative overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-2 bg-indigo-600"></div>
        
        <div className="space-y-2">
          <h2 className="text-3xl md:text-4xl font-black text-slate-900">
            {format(new Date(), 'HH:mm', { locale: vi })}
          </h2>
          <p className="text-slate-500 font-medium capitalize">
            {format(new Date(), 'eeee, dd MMMM yyyy', { locale: vi })}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row justify-center gap-4">
          {shiftCount === 0 ? (
            <button
              onClick={handleCheckIn}
              disabled={actionLoading}
              className="group flex items-center justify-center gap-3 px-10 py-5 bg-indigo-600 text-white rounded-2xl font-bold text-lg hover:bg-indigo-700 transition-all shadow-xl shadow-indigo-200 disabled:opacity-50"
            >
              {actionLoading ? 'Dang kiem tra...' : 'Check-in Ca Sang'}
            </button>
          ) : shiftCount === 1 && !todayRecord?.checkOut ? (
            <button
              onClick={handleCheckOut}
              disabled={actionLoading}
              className="group flex items-center justify-center gap-3 px-10 py-5 bg-rose-500 text-white rounded-2xl font-bold text-lg hover:bg-rose-600 transition-all shadow-xl shadow-rose-100 disabled:opacity-50"
            >
              {actionLoading ? 'Dang kiem tra...' : 'Check-out Nghi Trua'}
            </button>
          ) : shiftCount === 1 && todayRecord?.checkOut ? (
            <button
              onClick={handleCheckIn}
              disabled={actionLoading}
              className="group flex items-center justify-center gap-3 px-10 py-5 bg-indigo-600 text-white rounded-2xl font-bold text-lg hover:bg-indigo-700 transition-all shadow-xl shadow-indigo-200 disabled:opacity-50"
            >
              {actionLoading ? 'Dang kiem tra...' : 'Check-in Ca Chieu'}
            </button>
          ) : shiftCount === 2 && !todayRecord?.checkOut ? (
            <button
              onClick={handleCheckOut}
              disabled={actionLoading}
              className="group flex items-center justify-center gap-3 px-10 py-5 bg-rose-500 text-white rounded-2xl font-bold text-lg hover:bg-rose-600 transition-all shadow-xl shadow-rose-100 disabled:opacity-50"
            >
              {actionLoading ? 'Dang kiem tra...' : 'Check-out Ra Ve'}
            </button>
          ) : (
            <div className="flex items-center justify-center gap-3 px-8 py-5 bg-emerald-50 text-emerald-600 rounded-2xl font-bold border border-emerald-100">
              Da hoan thanh cong viec hom nay
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-4 max-w-sm mx-auto pt-4">
          <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Ca gan nhat (Vao)</p>
            <p className="text-lg font-bold text-slate-700">{todayRecord?.checkIn ? format(new Date(todayRecord.checkIn), 'HH:mm') : '--:--'}</p>
          </div>
          <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Ca gan nhat (Ra)</p>
            <p className="text-lg font-bold text-slate-700">{todayRecord?.checkOut ? format(new Date(todayRecord.checkOut), 'HH:mm') : '--:--'}</p>
          </div>
        </div>
      </div>

      <div className="space-y-4">
        <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          Lich su cham cong tuan nay
        </h3>
        <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/50">
                  <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-widest">Ngay</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-widest">Vao lam</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-widest">Ra ve</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-widest text-right">Trang thai</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {history.map((record) => (
                  <tr key={record.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="px-6 py-4 font-bold text-slate-700 text-sm">
                      {format(new Date(record.date), 'dd/MM/yyyy')}
                    </td>
                    <td className="px-6 py-4 text-slate-600 text-sm font-medium">
                      {format(new Date(record.checkIn), 'HH:mm:ss')}
                    </td>
                    <td className="px-6 py-4 text-slate-600 text-sm font-medium">
                      {record.checkOut ? format(new Date(record.checkOut), 'HH:mm:ss') : '-'}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <span className="inline-flex px-3 py-1 bg-emerald-50 text-emerald-600 text-[10px] font-bold uppercase rounded-full">
                        Co mat
                      </span>
                    </td>
                  </tr>
                ))}
                {history.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-6 py-10 text-center text-slate-400 italic">
                      Chua co du lieu cham cong nao.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Attendance;