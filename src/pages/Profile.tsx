import React, { useState, useEffect } from 'react';
import { doc, updateDoc, collection, onSnapshot } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { useAuth } from '../contexts/AuthContext';
import { User, Mail, Phone, Briefcase, Building2, Calendar, ShieldCheck, Save, MapPin } from 'lucide-react';
import { toast } from 'sonner';
import { Department } from '../types';

const Profile: React.FC = () => {
  const { profile, user } = useAuth();
  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState({
    fullName: '',
    phone: '',
    email: '',
    position: '',
    address: '',
    dateOfBirth: ''
  });
  const [loading, setLoading] = useState(false);
  const [departments, setDepartments] = useState<Department[]>([]);

  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'departments'), (snapshot) => {
      const depts = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Department));
      setDepartments(depts);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (profile) {
      setFormData({
        fullName: profile.fullName || '',
        phone: profile.phone || '',
        email: profile.email || '',
        position: profile.position || '',
        address: profile.address || '',
        dateOfBirth: profile.dateOfBirth || ''
      });
    }
  }, [profile]);

  const isAdmin = profile?.role === 'admin' || profile?.role === 'Admin';
  // Chi Admin moi co quyen sua thong tin tu trang Profile nay
  const canEdit = isAdmin;

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !canEdit) return;
    setLoading(true);
    try {
      await updateDoc(doc(db, 'users', user.uid), formData);
      setIsEditing(false);
      toast.success('Cap nhat ho so thanh cong!');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
      toast.error('Loi: Kiem tra lai ket noi nhe!');
    } finally {
      setLoading(false);
    }
  };

  const getDeptName = (deptId?: string) => {
    if (!deptId || deptId === 'default') return 'Chua phan phoi';
    const dept = departments.find(d => d.id === deptId);
    return dept ? dept.name : 'Dang tai...';
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 md:space-y-8">
      <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="h-24 md:h-32 bg-indigo-600"></div>
        <div className="px-4 md:px-8 pb-6 md:pb-8">
          <div className="relative flex justify-between items-end -mt-10 md:-mt-12 mb-6">
            <div className="h-20 w-20 md:h-24 md:w-24 rounded-3xl bg-white p-1 shadow-lg">
              <div className="h-full w-full rounded-2xl bg-indigo-100 flex items-center justify-center text-indigo-600 text-2xl md:text-3xl font-bold overflow-hidden">
                {profile?.avatarUrl ? (
                  <img src={profile.avatarUrl} alt="" className="h-full w-full object-cover" />
                ) : (
                  profile?.fullName?.charAt(0) || '?'
                )}
              </div>
            </div>
            
            {canEdit && (
              <button
                onClick={() => setIsEditing(!isEditing)}
                className="px-4 py-2 md:px-6 md:py-2 bg-white border border-slate-200 rounded-xl text-xs md:text-sm font-bold text-slate-600 hover:bg-slate-50 transition-all"
              >
                {isEditing ? 'Huy bo' : 'Chinh sua ho so'}
              </button>
            )}
          </div>

          <div className="flex flex-col lg:flex-row gap-8">
            <div className="flex-1 space-y-6 md:space-y-8">
              <div>
                <h1 className="text-xl md:text-2xl font-bold text-slate-900">
                  {profile?.fullName || 'Chua cap nhat ten'}
                </h1>
                <p className="text-sm md:text-base text-slate-500 font-medium">
                  {profile?.position || 'Thanh vien'} • {profile?.employeeId || 'Chua co ID'}
                </p>
              </div>

              <form onSubmit={handleUpdate} className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
                  <div className="space-y-2">
                    <label className="text-[10px] md:text-xs font-bold text-slate-400 uppercase tracking-wider">Ho va ten</label>
                    <div className="relative">
                      <User className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 h-4 w-4" />
                      <input
                        type="text"
                        disabled={!isEditing}
                        className="w-full pl-10 pr-4 py-2.5 md:py-3 bg-slate-50 border border-slate-100 rounded-xl text-sm outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-70 disabled:bg-gray-100"
                        value={formData.fullName}
                        onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                      />
                    </div>
                  </div>
                  
                  <div className="space-y-2">
                    <label className="text-[10px] md:text-xs font-bold text-slate-400 uppercase tracking-wider">So dien thoai</label>
                    <div className="relative">
                      <Phone className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 h-4 w-4" />
                      <input
                        type="text"
                        disabled={!isEditing}
                        className="w-full pl-10 pr-4 py-2.5 md:py-3 bg-slate-50 border border-slate-100 rounded-xl text-sm outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-70 disabled:bg-gray-100"
                        value={formData.phone}
                        onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-[10px] md:text-xs font-bold text-slate-400 uppercase tracking-wider">Email lien he</label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 h-4 w-4" />
                      <input
                        type="email"
                        disabled={!isEditing}
                        className="w-full pl-10 pr-4 py-2.5 md:py-3 bg-slate-50 border border-slate-100 rounded-xl text-sm outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-70 disabled:bg-gray-100"
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-[10px] md:text-xs font-bold text-slate-400 uppercase tracking-wider">Ngay sinh</label>
                    <div className="relative">
                      <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 h-4 w-4" />
                      <input
                        type="date"
                        disabled={!isEditing}
                        className="w-full pl-10 pr-4 py-2.5 md:py-3 bg-slate-50 border border-slate-100 rounded-xl text-sm outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-70 disabled:bg-gray-100"
                        value={formData.dateOfBirth}
                        onChange={(e) => setFormData({ ...formData, dateOfBirth: e.target.value })}
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] md:text-xs font-bold text-slate-400 uppercase tracking-wider">Dia chi</label>
                  <div className="relative">
                    <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 h-4 w-4" />
                    <input
                      type="text"
                      disabled={!isEditing}
                      className="w-full pl-10 pr-4 py-2.5 md:py-3 bg-slate-50 border border-slate-100 rounded-xl text-sm outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-70 disabled:bg-gray-100"
                      value={formData.address}
                      onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                    />
                  </div>
                </div>

                {isEditing && (
                  <button
                    type="submit"
                    disabled={loading}
                    className="flex items-center justify-center gap-2 w-full md:w-auto px-8 py-3 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100 disabled:opacity-50"
                  >
                    <Save size={18} />
                    {loading ? 'Dang luu...' : 'Luu thay doi'}
                  </button>
                )}
              </form>
            </div>

            <div className="w-full lg:w-64 space-y-6">
              <div className="p-4 md:p-6 bg-slate-50 rounded-2xl border border-slate-100">
                <h3 className="text-sm font-bold text-slate-900 mb-4">Thong tin to chuc</h3>
                <div className="space-y-4">
                  <div className="flex items-center gap-3">
                    <Building2 size={16} className="text-slate-400" />
                    <div>
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Phong ban</p>
                      <p className="text-sm font-medium text-slate-700">
                        {getDeptName(profile?.departmentId)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Calendar size={16} className="text-slate-400" />
                    <div>
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Ngay gia nhap</p>
                      <p className="text-sm font-medium text-slate-700">
                        {profile?.joinedDate ? new Date(profile.joinedDate).toLocaleDateString('vi-VN') : 'Chua ghi nhan'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <ShieldCheck size={16} className="text-slate-400" />
                    <div>
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Vai tro</p>
                      <p className="text-sm font-medium text-slate-700 capitalize">
                        {profile?.role === 'admin' ? 'Quan tri vien' : profile?.role === 'manager' ? 'Quan ly' : 'Nhan vien'}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Profile;