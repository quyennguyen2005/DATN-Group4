import React, { useState, useEffect } from 'react';
import { collection, onSnapshot, addDoc, updateDoc, doc, deleteDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { Department, UserProfile } from '../types';
import { 
  Building2, 
  Plus, 
  Users, 
  Edit2, 
  Trash2, 
  X, 
  ChevronLeft, 
  UserPlus, 
  UserMinus,
  Search
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { toast } from 'sonner';

const Departments: React.FC = () => {
  const { isAdmin } = useAuth();
  const [departments, setDepartments] = useState<Department[]>([]);
  const [employees, setEmployees] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<'list' | 'detail'>('list');
  const [selectedDept, setSelectedDept] = useState<Department | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingDept, setEditingDept] = useState<Department | null>(null);
  const [isAddEmployeeModalOpen, setIsAddEmployeeModalOpen] = useState(false);
  const [formData, setFormData] = useState({ name: '', description: '', managerId: '' });
  const [employeeSearchTerm, setEmployeeSearchTerm] = useState('');

  useEffect(() => {
    // Lấy danh sách phòng ban thời gian thực
    const unsubDepts = onSnapshot(collection(db, 'departments'), (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Department));
      setDepartments(data);
      setLoading(false);
    });

    // Lấy danh sách nhân viên để phân bổ
    const unsubUsers = onSnapshot(collection(db, 'users'), (snapshot) => {
      const data = snapshot.docs.map(doc => ({ ...doc.data() } as UserProfile));
      setEmployees(data);
    });

    return () => {
      unsubDepts();
      unsubUsers();
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    try {
      if (editingDept) {
        await updateDoc(doc(db, 'departments', editingDept.id), formData);
        toast.success('Cập nhật phòng ban thành công!');
      } else {
        await addDoc(collection(db, 'departments'), formData);
        toast.success('Đã tạo phòng ban mới!');
      }
      setIsModalOpen(false);
      setEditingDept(null);
      setFormData({ name: '', description: '', managerId: '' });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'departments');
    }
  };

  const handleDelete = async (id: string) => {
    if (!isAdmin) return;
    if (window.confirm('Xóa phòng ban này sẽ không thể khôi phục. Sếp chắc chứ?')) {
      try {
        await deleteDoc(doc(db, 'departments', id));
        toast.info('Đã xóa phòng ban.');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `departments/${id}`);
      }
    }
  };

  const handleEdit = (dept: Department) => {
    setEditingDept(dept);
    setFormData({ name: dept.name, description: dept.description, managerId: dept.managerId || '' });
    setIsModalOpen(true);
  };

  const handleAddEmployeeToDept = async (userUid: string) => {
    if (!selectedDept) return;
    try {
      await updateDoc(doc(db, 'users', userUid), { departmentId: selectedDept.id });
      toast.success('Đã thêm nhân sự vào phòng!');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${userUid}`);
    }
  };

  const handleRemoveEmployeeFromDept = async (userUid: string) => {
    if (!isAdmin) return;
    try {
      await updateDoc(doc(db, 'users', userUid), { departmentId: 'default' });
      toast.info('Đã đưa nhân sự ra khỏi phòng.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${userUid}`);
    }
  };

  const deptEmployees = selectedDept ? employees.filter(e => e.departmentId === selectedDept.id) : [];
  const availableEmployees = employees.filter(e => 
    e.departmentId !== selectedDept?.id && 
    (e.fullName.toLowerCase().includes(employeeSearchTerm.toLowerCase()) || e.email.toLowerCase().includes(employeeSearchTerm.toLowerCase()))
  );

  if (loading) return <div className="p-8 text-center text-slate-400">Đang sắp xếp hồ sơ phòng ban...</div>;

  // Giao diện Chi tiết Phòng Ban
  if (view === 'detail' && selectedDept) {
    const manager = employees.find(e => e.uid === selectedDept.managerId);

    return (
      <div className="space-y-8">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button onClick={() => { setView('list'); setSelectedDept(null); }} className="p-2 hover:bg-slate-100 rounded-xl"><ChevronLeft size={24} /></button>
            <div>
              <h1 className="text-2xl font-black text-slate-900">{selectedDept.name}</h1>
              <p className="text-slate-500">{selectedDept.description}</p>
            </div>
          </div>
          {isAdmin && (
            <button onClick={() => setIsAddEmployeeModalOpen(true)} className="flex items-center gap-2 px-6 py-3 bg-indigo-600 text-white rounded-2xl font-bold hover:bg-indigo-700 shadow-lg shadow-indigo-100">
              <UserPlus size={20} /> Thêm nhân viên
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
              <div className="p-6 border-b border-slate-100"><h3 className="font-bold">Danh sách nhân sự ({deptEmployees.length})</h3></div>
              <table className="w-full text-left">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase">Nhân viên</th>
                    <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase">Chức vụ</th>
                    {isAdmin && <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase text-right">Hành động</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {deptEmployees.map(emp => (
                    <tr key={emp.uid} className="hover:bg-slate-50">
                      <td className="px-6 py-4 flex items-center gap-3">
                        <div className="h-10 w-10 rounded-xl bg-indigo-100 flex items-center justify-center font-bold text-indigo-600">
                          {emp.avatarUrl ? <img src={emp.avatarUrl} className="h-full w-full object-cover rounded-xl" /> : emp.fullName.charAt(0)}
                        </div>
                        <div><p className="text-sm font-bold">{emp.fullName}</p><p className="text-xs text-slate-400">{emp.email}</p></div>
                      </td>
                      <td className="px-6 py-4 text-sm">{emp.position}</td>
                      {isAdmin && <td className="px-6 py-4 text-right">
                        <button onClick={() => handleRemoveEmployeeFromDept(emp.uid)} className="p-2 text-rose-500 hover:bg-rose-50 rounded-lg"><UserMinus size={18} /></button>
                      </td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm h-fit">
            <h3 className="font-bold mb-4">Quản lý trực tiếp</h3>
            {manager ? (
              <div className="flex items-center gap-4">
                <div className="h-12 w-12 rounded-2xl bg-indigo-600 flex items-center justify-center text-white font-bold">{manager.fullName.charAt(0)}</div>
                <div><p className="font-bold text-slate-900">{manager.fullName}</p><p className="text-xs text-slate-500">Trưởng phòng</p></div>
              </div>
            ) : <p className="text-sm text-slate-400 italic">Chưa có trưởng phòng.</p>}
          </div>
        </div>

        {/* Modal Thêm nhân viên */}
        {isAddEmployeeModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
            <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl flex flex-col max-h-[70vh]">
              <div className="p-6 border-b flex justify-between">
                <h2 className="font-bold">Thêm vào {selectedDept.name}</h2>
                <button onClick={() => setIsAddEmployeeModalOpen(false)}><X /></button>
              </div>
              <div className="p-4 bg-slate-50"><input type="text" placeholder="Tìm tên hoặc email..." className="w-full px-4 py-2 rounded-xl border-none outline-none focus:ring-2 focus:ring-indigo-500" value={employeeSearchTerm} onChange={(e) => setEmployeeSearchTerm(e.target.value)} /></div>
              <div className="flex-1 overflow-y-auto p-2">
                {availableEmployees.map(emp => (
                  <div key={emp.uid} className="flex items-center justify-between p-3 hover:bg-slate-50 rounded-2xl">
                    <div className="flex items-center gap-3">
                      <div className="h-8 w-8 rounded-lg bg-slate-100 flex items-center justify-center text-xs font-bold">{emp.fullName.charAt(0)}</div>
                      <div><p className="text-sm font-bold">{emp.fullName}</p><p className="text-[10px] text-slate-400">{emp.position}</p></div>
                    </div>
                    <button onClick={() => handleAddEmployeeToDept(emp.uid)} className="p-2 text-indigo-600 hover:bg-indigo-50 rounded-xl"><Plus size={18} /></button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Giao diện Danh sách (Dạng Card)
  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div><h1 className="text-2xl font-black text-slate-900">Phòng ban</h1><p className="text-slate-500">Cơ cấu tổ chức hiện tại.</p></div>
        {isAdmin && <button onClick={() => { setEditingDept(null); setFormData({ name: '', description: '', managerId: '' }); setIsModalOpen(true); }} className="flex items-center gap-2 px-6 py-3 bg-indigo-600 text-white rounded-2xl font-bold shadow-lg shadow-indigo-100"><Plus size={20} /> Thêm phòng</button>}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {departments.map((dept) => {
          const count = employees.filter(e => e.departmentId === dept.id).length;
          return (
            <div key={dept.id} onClick={() => { setSelectedDept(dept); setView('detail'); }} className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm hover:shadow-xl transition-all cursor-pointer group">
              <div className="flex items-center justify-between mb-6">
                <div className="h-12 w-12 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center group-hover:bg-indigo-600 group-hover:text-white transition-all"><Building2 size={24} /></div>
                {isAdmin && <div className="flex gap-1" onClick={e => e.stopPropagation()}>
                  <button onClick={() => handleEdit(dept)} className="p-2 text-slate-400 hover:text-indigo-600"><Edit2 size={16} /></button>
                  <button onClick={() => handleDelete(dept.id)} className="p-2 text-slate-400 hover:text-rose-600"><Trash2 size={16} /></button>
                </div>}
              </div>
              <h3 className="text-lg font-black text-slate-900 mb-1">{dept.name}</h3>
              <p className="text-sm text-slate-500 mb-6 line-clamp-2">{dept.description}</p>
              <div className="pt-4 border-t flex items-center gap-2 text-xs font-bold text-slate-400 uppercase tracking-widest">
                <Users size={14} /> {count} Thành viên
              </div>
            </div>
          );
        })}
      </div>

      {/* Modal Thêm/Sửa phòng ban */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl p-8">
            <h2 className="text-xl font-black mb-6">{editingDept ? 'Cập nhật phòng' : 'Tạo phòng mới'}</h2>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div><label className="text-xs font-bold text-slate-400 uppercase">Tên phòng</label><input required className="w-full px-4 py-3 bg-slate-50 border-none rounded-2xl mt-1 focus:ring-2 focus:ring-indigo-500" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} /></div>
              <div><label className="text-xs font-bold text-slate-400 uppercase">Mô tả</label><textarea className="w-full px-4 py-3 bg-slate-50 border-none rounded-2xl mt-1 focus:ring-2 focus:ring-indigo-500" value={formData.description} onChange={e => setFormData({...formData, description: e.target.value})} /></div>
              <div>
                <label className="text-xs font-bold text-slate-400 uppercase">Trưởng phòng</label>
                <select className="w-full px-4 py-3 bg-slate-50 border-none rounded-2xl mt-1 focus:ring-2 focus:ring-indigo-500" value={formData.managerId} onChange={e => setFormData({...formData, managerId: e.target.value})}>
                  <option value="">-- Chưa chọn --</option>
                  {employees.map(e => <option key={e.uid} value={e.uid}>{e.fullName}</option>)}
                </select>
              </div>
              <div className="flex gap-3 pt-6">
                <button type="button" onClick={() => setIsModalOpen(false)} className="flex-1 py-4 bg-slate-100 rounded-2xl font-bold">Hủy</button>
                <button type="submit" className="flex-1 py-4 bg-indigo-600 text-white rounded-2xl font-bold">Xác nhận</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Departments;