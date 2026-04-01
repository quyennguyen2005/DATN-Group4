import React, { useState, useEffect } from 'react';
import { doc, updateDoc, collection, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../contexts/AuthContext';
import { Department } from '../types';

const FirstLoginModal: React.FC = () => {
  const { profile, user } = useAuth();
  const [departments, setDepartments] = useState<Department[]>([]);
  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    position: '',
    address: '',
    dateOfBirth: '',
    departmentId: 'default'
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'departments'), (snapshot) => {
      setDepartments(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Department)));
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (profile) {
      setFormData({
        fullName: profile.fullName || '',
        email: profile.email || '',
        position: profile.position || '',
        address: profile.address || '',
        dateOfBirth: profile.dateOfBirth || '',
        departmentId: profile.departmentId || 'default'
      });
    }
  }, [profile]);

  // Hien modal neu ho so chua duoc xac minh
  if (!user || !profile || profile.isVerified === true) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.fullName.trim() || !formData.email.trim()) return;
    
    setLoading(true);
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        fullName: formData.fullName,
        email: formData.email,
        position: formData.position || 'Nhan vien',
        address: formData.address,
        dateOfBirth: formData.dateOfBirth,
        departmentId: formData.departmentId,
        isVerified: true 
      });
      window.location.reload();
    } catch (err) {
      console.error(err);
      alert('Co loi xay ra khi luu thong tin.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[9999] bg-slate-900/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-2xl rounded-3xl p-8 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="mb-6 text-center">
          <h2 className="text-2xl font-black text-slate-900">Xac nhan thong tin</h2>
          <p className="text-slate-500 text-sm mt-2">
            He thong da dong bo du lieu cua ban. Vui long kiem tra lai hoac bo sung cac thong tin con thieu.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-400 uppercase">Ho va ten</label>
              <input required type="text" className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500" value={formData.fullName} onChange={(e) => setFormData({...formData, fullName: e.target.value})} />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-400 uppercase">So dien thoai (Da khoa)</label>
              <input type="text" disabled className="w-full px-4 py-3 bg-slate-100 border border-slate-200 rounded-xl outline-none text-slate-500 cursor-not-allowed" value={profile.phone || 'Chua co Sdt'} />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-400 uppercase">Email cong viec</label>
              <input required type="email" className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500" value={formData.email} onChange={(e) => setFormData({...formData, email: e.target.value})} />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-400 uppercase">Ngay sinh</label>
              <input required type="date" className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500" value={formData.dateOfBirth} onChange={(e) => setFormData({...formData, dateOfBirth: e.target.value})} />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-400 uppercase">Chuc vu</label>
              <input required type="text" className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500" value={formData.position} onChange={(e) => setFormData({...formData, position: e.target.value})} />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-400 uppercase">Phong ban</label>
              <select className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500" value={formData.departmentId} onChange={(e) => setFormData({...formData, departmentId: e.target.value})}>
                <option value="default">-- Chua phan phong --</option>
                {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </div>
          </div>
          <div className="space-y-1 mt-2">
            <label className="text-xs font-bold text-slate-400 uppercase">Dia chi thuong tru</label>
            <input required type="text" placeholder="So nha, Duong, Phuong/Xa..." className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500" value={formData.address} onChange={(e) => setFormData({...formData, address: e.target.value})} />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full mt-6 py-4 bg-indigo-600 text-white font-bold rounded-xl hover:bg-indigo-700 disabled:opacity-50"
          >
            {loading ? 'Dang xu ly...' : 'Xac nhan & Tiep tuc'}
          </button>
        </form>
      </div>
    </div>
  );
};

export default FirstLoginModal;