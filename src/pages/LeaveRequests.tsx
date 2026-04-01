import React, { useState, useEffect } from 'react';
import { collection, query, where, onSnapshot, addDoc, updateDoc, doc, orderBy, getDocs } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../contexts/AuthContext';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { Calendar, Plus, CheckCircle, XCircle, Clock } from 'lucide-react';

const LeaveRequests: React.FC = () => {
  const { user, profile, isManager } = useAuth();
  const [requests, setRequests] = useState<any[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    startDate: '',
    endDate: '',
    reason: '',
    type: 'Phep nam'
  });

  useEffect(() => {
    if (!user) return;
    const q = isManager
      ? query(collection(db, 'leave_requests'), orderBy('createdAt', 'desc'))
      : query(collection(db, 'leave_requests'), where('userId', '==', user.uid), orderBy('createdAt', 'desc'));

    const unsub = onSnapshot(q, (snapshot) => {
      setRequests(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    return () => unsub();
  }, [user, isManager]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !profile) return;
    setLoading(true);

    try {
      await addDoc(collection(db, 'leave_requests'), {
        userId: user.uid,
        userName: profile.fullName,
        startDate: formData.startDate,
        endDate: formData.endDate,
        reason: formData.reason,
        type: formData.type,
        status: 'pending',
        createdAt: new Date().toISOString()
      });

      await addDoc(collection(db, 'notifications'), {
        userId: user.uid,
        title: 'Gui don thanh cong',
        description: `Don xin nghi ${formData.type} dang cho duyet.`,
        read: false,
        link: '/leave',
        createdAt: new Date().toISOString()
      });

      // BAN THONG BAO CHO ADMIN/MANAGER
      const qAdmins = query(collection(db, 'users'), where('role', 'in', ['admin', 'manager']));
      const adminDocs = await getDocs(qAdmins);
      adminDocs.forEach(async (adminDoc) => {
        if (adminDoc.id !== user.uid) {
          await addDoc(collection(db, 'notifications'), {
            userId: adminDoc.id,
            title: 'Don nghi phep moi',
            description: `${profile.fullName} vua gui don xin nghi: ${formData.reason}`,
            read: false,
            link: '/leave',
            createdAt: new Date().toISOString()
          });
        }
      });

      toast.success('Gui don xin nghi thanh cong!');
      setShowModal(false);
      setFormData({ startDate: '', endDate: '', reason: '', type: 'Phep nam' });
    } catch (err) {
      toast.error('Co loi xay ra khi gui don.');
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateStatus = async (requestId: string, newStatus: 'approved' | 'rejected', targetUserId: string, targetUserName: string) => {
    try {
      await updateDoc(doc(db, 'leave_requests', requestId), { status: newStatus });
      const statusText = newStatus === 'approved' ? 'duoc Phe duyet' : 'bi Tu choi';
      
      await addDoc(collection(db, 'notifications'), {
        userId: targetUserId,
        title: 'Cap nhat don xin nghi',
        description: `Don xin nghi phep cua ban da ${statusText} boi Quan ly.`,
        read: false,
        link: '/leave',
        createdAt: new Date().toISOString()
      });

      toast.success(`Da ${newStatus === 'approved' ? 'duyet' : 'tu choi'} don cua ${targetUserName}`);
    } catch (err) {
      toast.error('Loi cap nhat trang thai don.');
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-3xl border border-slate-100 shadow-sm">
        <div>
          <h2 className="text-2xl font-black text-slate-900">Quan ly Nghi Phep</h2>
          <p className="text-sm text-slate-500">Theo doi va de xuat lich nghi phep cua ban.</p>
        </div>
        {!isManager && (
          <button onClick={() => setShowModal(true)} className="flex items-center gap-2 px-6 py-3 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100">
            <Plus size={20} /> Tao don moi
          </button>
        )}
      </div>

      <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/50">
                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Nhan vien</th>
                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Thoi gian</th>
                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Ly do</th>
                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Trang thai</th>
                {isManager && <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">Thao tac</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {requests.map((req) => (
                <tr key={req.id} className="hover:bg-slate-50/50 transition-colors">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-xl bg-indigo-100 flex items-center justify-center font-bold text-indigo-600">
                        {req.userName?.charAt(0) || '?'}
                      </div>
                      <div>
                        <p className="text-sm font-bold text-slate-900">{req.userName}</p>
                        <p className="text-[10px] text-slate-400 font-medium">{req.type}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2 text-sm font-medium text-slate-700">
                      <Calendar size={14} className="text-slate-400" />
                      {format(new Date(req.startDate), 'dd/MM/yyyy')} - {format(new Date(req.endDate), 'dd/MM/yyyy')}
                    </div>
                  </td>
                  <td className="px-6 py-4 text-sm text-slate-600 max-w-xs truncate">{req.reason}</td>
                  <td className="px-6 py-4">
                    {req.status === 'pending' && <span className="inline-flex items-center gap-1 px-3 py-1 bg-amber-50 text-amber-600 text-[10px] font-bold uppercase rounded-full"><Clock size={12}/> Cho duyet</span>}
                    {req.status === 'approved' && <span className="inline-flex items-center gap-1 px-3 py-1 bg-emerald-50 text-emerald-600 text-[10px] font-bold uppercase rounded-full"><CheckCircle size={12}/> Da duyet</span>}
                    {req.status === 'rejected' && <span className="inline-flex items-center gap-1 px-3 py-1 bg-rose-50 text-rose-600 text-[10px] font-bold uppercase rounded-full"><XCircle size={12}/> Tu choi</span>}
                  </td>
                  {isManager && (
                    <td className="px-6 py-4 text-right">
                      {req.status === 'pending' && (
                        <div className="flex justify-end gap-2">
                          <button onClick={() => handleUpdateStatus(req.id, 'approved', req.userId, req.userName)} className="p-2 text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors" title="Phe duyet"><CheckCircle size={18} /></button>
                          <button onClick={() => handleUpdateStatus(req.id, 'rejected', req.userId, req.userName)} className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg transition-colors" title="Tu choi"><XCircle size={18} /></button>
                        </div>
                      )}
                    </td>
                  )}
                </tr>
              ))}
              {requests.length === 0 && <tr><td colSpan={5} className="px-6 py-10 text-center text-slate-400 italic">Chua co don xin nghi phep nao.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl p-6">
            <h2 className="text-xl font-bold text-slate-900 mb-6">Tao don xin nghi phep</h2>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="text-xs font-bold text-slate-400 uppercase">Loai nghi phep</label>
                <select className="w-full mt-1 px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500" value={formData.type} onChange={e => setFormData({...formData, type: e.target.value})}>
                  <option value="Phep nam">Phep nam</option>
                  <option value="Nghi om">Nghi om</option>
                  <option value="Viec rieng">Viec rieng</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase">Tu ngay</label>
                  <input required type="date" className="w-full mt-1 px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500" value={formData.startDate} onChange={e => setFormData({...formData, startDate: e.target.value})} />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase">Den ngay</label>
                  <input required type="date" className="w-full mt-1 px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500" value={formData.endDate} onChange={e => setFormData({...formData, endDate: e.target.value})} />
                </div>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-400 uppercase">Ly do chi tiet</label>
                <textarea required rows={3} className="w-full mt-1 px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500" placeholder="Trinh bay ly do..." value={formData.reason} onChange={e => setFormData({...formData, reason: e.target.value})}></textarea>
              </div>
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setShowModal(false)} className="flex-1 py-3 bg-slate-100 text-slate-600 font-bold rounded-xl hover:bg-slate-200 transition-all">Huy</button>
                <button type="submit" disabled={loading} className="flex-1 py-3 bg-indigo-600 text-white font-bold rounded-xl hover:bg-indigo-700 transition-all disabled:opacity-50">
                  {loading ? 'Dang gui...' : 'Gui don'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default LeaveRequests;