import React, { useState, useEffect } from 'react';
import { collection, query, where, onSnapshot, addDoc, updateDoc, doc, getDocs } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../contexts/AuthContext';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { Calendar, Plus, CheckCircle, XCircle, Clock } from 'lucide-react';
import { ShiftType } from '../types';

const WorkSchedule: React.FC = () => {
  const { user, profile, isManager } = useAuth();
  const [schedules, setSchedules] = useState<any[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    date: '',
    shift: 'Ca Sang' as ShiftType
  });

  useEffect(() => {
    if (!user) return;
    
    // Loai bo orderBy de tranh loi thieu Index cua Firebase
    const q = isManager
      ? query(collection(db, 'work_schedules'))
      : query(collection(db, 'work_schedules'), where('userId', '==', user.uid));

    const unsub = onSnapshot(q, (snapshot) => {
      const docs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      
      // Tu sap xep theo ngay moi nhat bang Javascript
      docs.sort((a: any, b: any) => new Date(b.date).getTime() - new Date(a.date).getTime());
      
      setSchedules(docs);
    }, (error) => {
      console.error("Loi tai lich lam viec:", error);
    });

    return () => unsub();
  }, [user, isManager]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !profile) return;
    setLoading(true);

    try {
      await addDoc(collection(db, 'work_schedules'), {
        userId: user.uid,
        userName: profile.fullName,
        date: formData.date,
        shift: formData.shift,
        status: 'pending',
        createdAt: new Date().toISOString()
      });

      // Ban thong bao cho Admin/Manager
      const qAdmins = query(collection(db, 'users'), where('role', 'in', ['admin', 'manager']));
      const adminDocs = await getDocs(qAdmins);
      adminDocs.forEach(async (adminDoc) => {
        if (adminDoc.id !== user.uid) {
          await addDoc(collection(db, 'notifications'), {
            userId: adminDoc.id,
            title: 'Dang ky lich lam viec moi',
            description: `${profile.fullName} vua dang ky lich lam viec ngay ${format(new Date(formData.date), 'dd/MM/yyyy')} (${formData.shift}).`,
            read: false,
            link: '/schedule',
            createdAt: new Date().toISOString()
          });
        }
      });

      toast.success('Dang ky lich lam viec thanh cong!');
      setShowModal(false);
      setFormData({ date: '', shift: 'Ca Sang' });
    } catch (err) {
      toast.error('Co loi xay ra khi dang ky.');
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateStatus = async (scheduleId: string, newStatus: 'approved' | 'rejected', targetUserId: string, targetUserName: string, date: string) => {
    try {
      await updateDoc(doc(db, 'work_schedules', scheduleId), { status: newStatus });
      const statusText = newStatus === 'approved' ? 'duoc Phe duyet' : 'bi Tu choi';
      
      await addDoc(collection(db, 'notifications'), {
        userId: targetUserId,
        title: 'Cap nhat lich lam viec',
        description: `Lich lam viec ngay ${format(new Date(date), 'dd/MM/yyyy')} cua ban da ${statusText}.`,
        read: false,
        link: '/schedule',
        createdAt: new Date().toISOString()
      });

      toast.success(`Da ${newStatus === 'approved' ? 'duyet' : 'tu choi'} lich cua ${targetUserName}`);
    } catch (err) {
      toast.error('Loi cap nhat trang thai lich.');
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-3xl border border-slate-100 shadow-sm">
        <div>
          <h2 className="text-2xl font-black text-slate-900">Dang ky lich lam viec</h2>
          <p className="text-sm text-slate-500">Dang ky va theo doi ca lam viec chu dong.</p>
        </div>
        {!isManager && (
          <button onClick={() => setShowModal(true)} className="flex items-center gap-2 px-6 py-3 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100">
            <Plus size={20} /> Dang ky ca
          </button>
        )}
      </div>

      <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/50">
                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Nhan vien</th>
                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Ngay lam viec</th>
                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Ca lam viec</th>
                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Trang thai</th>
                {isManager && <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">Thao tac</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {schedules.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/50 transition-colors">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-xl bg-indigo-100 flex items-center justify-center font-bold text-indigo-600">
                        {item.userName?.charAt(0) || '?'}
                      </div>
                      <div>
                        <p className="text-sm font-bold text-slate-900">{item.userName}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2 text-sm font-medium text-slate-700">
                      <Calendar size={14} className="text-slate-400" />
                      {format(new Date(item.date), 'dd/MM/yyyy')}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className="px-3 py-1 bg-slate-100 text-slate-600 text-xs font-bold rounded-lg">
                      {item.shift}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    {item.status === 'pending' && <span className="inline-flex items-center gap-1 px-3 py-1 bg-amber-50 text-amber-600 text-[10px] font-bold uppercase rounded-full"><Clock size={12}/> Cho duyet</span>}
                    {item.status === 'approved' && <span className="inline-flex items-center gap-1 px-3 py-1 bg-emerald-50 text-emerald-600 text-[10px] font-bold uppercase rounded-full"><CheckCircle size={12}/> Da duyet</span>}
                    {item.status === 'rejected' && <span className="inline-flex items-center gap-1 px-3 py-1 bg-rose-50 text-rose-600 text-[10px] font-bold uppercase rounded-full"><XCircle size={12}/> Tu choi</span>}
                  </td>
                  {isManager && (
                    <td className="px-6 py-4 text-right">
                      {item.status === 'pending' && (
                        <div className="flex justify-end gap-2">
                          <button onClick={() => handleUpdateStatus(item.id, 'approved', item.userId, item.userName, item.date)} className="p-2 text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors" title="Phe duyet"><CheckCircle size={18} /></button>
                          <button onClick={() => handleUpdateStatus(item.id, 'rejected', item.userId, item.userName, item.date)} className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg transition-colors" title="Tu choi"><XCircle size={18} /></button>
                        </div>
                      )}
                    </td>
                  )}
                </tr>
              ))}
              {schedules.length === 0 && <tr><td colSpan={5} className="px-6 py-10 text-center text-slate-400 italic">Chua co lich lam viec nao duoc dang ky.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl p-6">
            <h2 className="text-xl font-bold text-slate-900 mb-6">Dang ky lich lam viec</h2>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="text-xs font-bold text-slate-400 uppercase">Ngay lam viec</label>
                <input required type="date" className="w-full mt-1 px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500" value={formData.date} onChange={e => setFormData({...formData, date: e.target.value})} />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-400 uppercase">Chon ca lam</label>
                <select className="w-full mt-1 px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500" value={formData.shift} onChange={e => setFormData({...formData, shift: e.target.value as ShiftType})}>
                  <option value="Ca Sang">Ca Sang (08:00 - 12:00)</option>
                  <option value="Ca Chieu">Ca Chieu (13:30 - 17:30)</option>
                  <option value="Ca Ngay">Ca Ngay (08:00 - 17:30)</option>
                </select>
              </div>
              
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setShowModal(false)} className="flex-1 py-3 bg-slate-100 text-slate-600 font-bold rounded-xl hover:bg-slate-200 transition-all">Huy</button>
                <button type="submit" disabled={loading} className="flex-1 py-3 bg-indigo-600 text-white font-bold rounded-xl hover:bg-indigo-700 transition-all disabled:opacity-50">
                  {loading ? 'Dang xac nhan...' : 'Dang ky'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default WorkSchedule;