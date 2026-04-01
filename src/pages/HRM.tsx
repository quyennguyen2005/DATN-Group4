import React, { useState, useEffect } from 'react';
import { collection, query, onSnapshot, doc, updateDoc, deleteDoc, addDoc } from 'firebase/firestore';
import * as XLSX from 'xlsx';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { UserProfile, Department, UserRole } from '../types';
import { Search, UserPlus, Trash2, Edit2, X, Unlock, Lock, Upload } from 'lucide-react';
import { toast } from 'sonner';

const HRM: React.FC = () => {
  const [employees, setEmployees] = useState<UserProfile[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [isUploadingExcel, setIsUploadingExcel] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<UserProfile | null>(null);
  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    phone: '',
    position: '',
    departmentId: 'default',
    role: 'employee' as UserRole
  });

  useEffect(() => {
    const unsubscribe = onSnapshot(collection(db, 'users'), (snapshot) => {
      const data = snapshot.docs.map(doc => ({ ...doc.data() } as UserProfile));
      setEmployees(data);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'users');
    });

    const unsubDepts = onSnapshot(collection(db, 'departments'), (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Department));
      setDepartments(data);
    });

    return () => {
      unsubscribe();
      unsubDepts();
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    let formattedPhone = formData.phone?.trim() || '';
    if (formattedPhone.startsWith('0')) {
      formattedPhone = '+84' + formattedPhone.substring(1);
    }

    try {
      if (editingEmployee) {
        await updateDoc(doc(db, 'users', editingEmployee.uid), {
          fullName: formData.fullName,
          email: formData.email,
          phone: formattedPhone,
          position: formData.position,
          departmentId: formData.departmentId,
          role: formData.role,
        });
        toast.success(`Da cap nhat thong tin cho ${formData.fullName}`);
      } else {
        const newEmployeeData = {
          fullName: formData.fullName,
          email: formData.email,
          phone: formattedPhone,
          position: formData.position,
          departmentId: formData.departmentId,
          role: formData.role,
          status: 'active',
          joinedDate: new Date().toISOString(),
          employeeId: `HRM${Math.floor(1000 + Math.random() * 9000)}`,
          isVerified: false
        };
        const docRef = await addDoc(collection(db, 'users'), newEmployeeData);
        await updateDoc(docRef, { uid: docRef.id });
        toast.success('Da khoi tao ho so nhan vien moi!');
      }
      setIsAddModalOpen(false);
      setEditingEmployee(null);
      setFormData({ fullName: '', email: '', phone: '', position: '', departmentId: 'default', role: 'employee' });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'users');
    }
  };

  const handleExcelUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploadingExcel(true);
    const reader = new FileReader();

    reader.onload = async (event) => {
      try {
        const bstr = event.target?.result;
        const wb = XLSX.read(bstr, { type: 'binary' });
        const wsname = wb.SheetNames[0];
        const ws = wb.Sheets[wsname];
        const data = XLSX.utils.sheet_to_json(ws);

        let count = 0;
        for (const row of data as any[]) {
          let phone = row['Số điện thoại']?.toString().trim() || '';
          if (!phone) continue; 

          if (phone.startsWith('0')) {
            phone = '+84' + phone.substring(1);
          } else if (!phone.startsWith('+')) {
            phone = '+' + phone;
          }

          const newEmployeeData = {
            fullName: row['Họ tên'] || '',
            email: row['Email'] || '',
            phone: phone,
            position: row['Chức vụ'] || '',
            address: row['Địa chỉ'] || '',
            dateOfBirth: row['Ngày sinh'] || '',
            departmentId: 'default', 
            role: 'employee',
            status: 'active',
            joinedDate: new Date().toISOString(),
            employeeId: `HRM${Math.floor(1000 + Math.random() * 9000)}`,
            isVerified: false 
          };

          const docRef = await addDoc(collection(db, 'users'), newEmployeeData);
          await updateDoc(docRef, { uid: docRef.id });
          count++;
        }

        toast.success(`Da nhap thanh cong ${count} nhan su tu file Excel!`);
      } catch (err) {
        console.error(err);
        toast.error('Loi khi doc file Excel. Vui long kiem tra lai dinh dang.');
      } finally {
        setIsUploadingExcel(false);
        e.target.value = ''; 
      }
    };

    reader.readAsBinaryString(file);
  };

  const handleEdit = (emp: UserProfile) => {
    setEditingEmployee(emp);
    setFormData({
      fullName: emp.fullName,
      email: emp.email || '',
      phone: emp.phone || '',
      position: emp.position,
      departmentId: emp.departmentId,
      role: emp.role
    });
    setIsAddModalOpen(true);
  };

  const handleDelete = async (uid: string) => {
    if (window.confirm('Hanh dong nay se xoa vinh vien ho so nhan su. Xac nhan?')) {
      try {
        await deleteDoc(doc(db, 'users', uid));
        toast.info('Da xoa ho so nhan vien.');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `users/${uid}`);
      }
    }
  };

  const handleResetDevice = async (uid: string, empName: string) => {
    if (window.confirm(`Xac nhan MO KHOA THIET BI cho ${empName}?`)) {
      try {
        await updateDoc(doc(db, 'users', uid), { deviceId: null });
        toast.success(`Da mo khoa thiet bi cho ${empName}`);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
      }
    }
  };

  const filteredEmployees = employees.filter(emp => 
    emp.fullName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    emp.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    emp.phone?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    emp.employeeId?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (loading) return <div className="p-10 text-center font-bold text-slate-400">Dang quet danh sach nhan su...</div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 h-5 w-5" />
          <input
            type="text"
            placeholder="Tim theo ten, email, sdt..."
            className="w-full pl-12 pr-4 py-3 bg-white border border-slate-200 rounded-2xl outline-none focus:ring-2 focus:ring-indigo-500"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        
        <div className="flex items-center gap-3">
          <input 
            type="file" 
            id="excel-upload" 
            hidden 
            accept=".xlsx, .xls" 
            onChange={handleExcelUpload} 
            disabled={isUploadingExcel}
          />
          <label 
            htmlFor="excel-upload"
            className="flex items-center justify-center gap-2 px-6 py-3 bg-emerald-600 text-white rounded-2xl font-bold hover:bg-emerald-700 shadow-lg shadow-emerald-100 cursor-pointer"
          >
            <Upload size={20} />
            {isUploadingExcel ? 'Dang xu ly...' : 'Nhap tu Excel'}
          </label>

          <button 
            onClick={() => { setEditingEmployee(null); setFormData({ fullName: '', email: '', phone: '', position: '', departmentId: 'default', role: 'employee' }); setIsAddModalOpen(true); }}
            className="flex items-center justify-center gap-2 px-6 py-3 bg-indigo-600 text-white rounded-2xl font-bold hover:bg-indigo-700 shadow-lg shadow-indigo-100"
          >
            <UserPlus size={20} /> Them nhan su
          </button>
        </div>
      </div>

      <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/50">
                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Nhan vien</th>
                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Lien he</th>
                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Phong / Chuc vu</th>
                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Tinh trang may</th>
                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">Thao tac</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {filteredEmployees.map((emp) => (
                <tr key={emp.uid} className="hover:bg-slate-50/30 transition-colors group">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-xl bg-indigo-100 flex items-center justify-center font-bold text-indigo-600">
                        {emp.fullName.charAt(0)}
                      </div>
                      <div>
                        <p className="text-sm font-bold text-slate-900">{emp.fullName}</p>
                        <p className="text-[10px] text-slate-400 font-bold">{emp.employeeId}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <p className="text-xs font-bold text-slate-700">{emp.phone || 'Chua cap nhat'}</p>
                    <p className="text-[10px] text-slate-400">{emp.email || 'Chua cap nhat'}</p>
                  </td>
                  <td className="px-6 py-4">
                    <p className="text-xs font-bold text-slate-700">{emp.position || 'Chua co chuc vu'}</p>
                    <p className="text-[10px] text-slate-400">{emp.departmentId === 'default' ? 'Chua gan phong' : emp.departmentId}</p>
                  </td>
                  <td className="px-6 py-4">
                    {emp.deviceId ? (
                      <span className="w-fit px-2 py-1 bg-amber-50 text-amber-600 rounded-md text-[10px] font-bold flex items-center gap-1">
                        <Lock size={10} /> Da khoa may
                      </span>
                    ) : (
                      <span className="px-2 py-1 bg-emerald-50 text-emerald-600 rounded-md text-[10px] font-bold flex items-center gap-1 w-fit">
                        <Unlock size={10} /> Tu do
                      </span>
                    )}
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex justify-end gap-2">
                      {emp.deviceId && (
                        <button onClick={() => handleResetDevice(emp.uid, emp.fullName)} className="p-2 text-slate-400 hover:text-amber-500 transition-colors"><Unlock size={16} /></button>
                      )}
                      <button onClick={() => handleEdit(emp)} className="p-2 text-slate-400 hover:text-indigo-600 transition-colors"><Edit2 size={16} /></button>
                      <button onClick={() => handleDelete(emp.uid)} className="p-2 text-slate-400 hover:text-rose-600 transition-colors"><Trash2 size={16} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl p-8">
            <div className="flex justify-between mb-8">
              <h2 className="text-xl font-black">{editingEmployee ? 'Chinh sua ho so' : 'Khoi tao nhan su moi'}</h2>
              <button onClick={() => setIsAddModalOpen(false)}><X /></button>
            </div>
            <form onSubmit={handleSubmit} className="grid grid-cols-2 gap-6">
              <div className="col-span-2 md:col-span-1">
                <label className="text-[10px] font-black text-slate-400 uppercase mb-1 block">Ho va ten</label>
                <input required className="w-full px-4 py-3 bg-slate-50 border-none rounded-2xl focus:ring-2 focus:ring-indigo-500" value={formData.fullName} onChange={e => setFormData({...formData, fullName: e.target.value})} />
              </div>
              <div className="col-span-2 md:col-span-1">
                <label className="text-[10px] font-black text-slate-400 uppercase mb-1 block">Email</label>
                <input type="email" className="w-full px-4 py-3 bg-slate-50 border-none rounded-2xl focus:ring-2 focus:ring-indigo-500" value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} />
              </div>
              <div className="col-span-2 md:col-span-1">
                <label className="text-[10px] font-black text-slate-400 uppercase mb-1 block">So dien thoai</label>
                <input required type="tel" className="w-full px-4 py-3 bg-slate-50 border-none rounded-2xl focus:ring-2 focus:ring-indigo-500" value={formData.phone} onChange={e => setFormData({...formData, phone: e.target.value})} />
              </div>
              <div className="col-span-2 md:col-span-1">
                <label className="text-[10px] font-black text-slate-400 uppercase mb-1 block">Chuc vu</label>
                <input required className="w-full px-4 py-3 bg-slate-50 border-none rounded-2xl focus:ring-2 focus:ring-indigo-500" value={formData.position} onChange={e => setFormData({...formData, position: e.target.value})} />
              </div>
              <div className="col-span-2 md:col-span-1">
                <label className="text-[10px] font-black text-slate-400 uppercase mb-1 block">Phong ban</label>
                <select className="w-full px-4 py-3 bg-slate-50 border-none rounded-2xl focus:ring-2 focus:ring-indigo-500" value={formData.departmentId} onChange={e => setFormData({...formData, departmentId: e.target.value})}>
                  <option value="default">Chua phan phong</option>
                  {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
              </div>
              <div className="col-span-2 md:col-span-1">
                <label className="text-[10px] font-black text-slate-400 uppercase mb-1 block">Vai tro (Quyen han)</label>
                <select className="w-full px-4 py-3 bg-slate-50 border-none rounded-2xl focus:ring-2 focus:ring-indigo-500" value={formData.role} onChange={e => setFormData({...formData, role: e.target.value as UserRole})}>
                  <option value="employee">Nhan vien</option>
                  <option value="manager">Quan ly</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
              <div className="col-span-2 mt-4">
                <button type="submit" className="w-full py-4 bg-indigo-600 text-white rounded-2xl font-bold shadow-lg shadow-indigo-100 hover:bg-indigo-700 transition-all">
                  {editingEmployee ? 'Luu thay doi' : 'Xac nhan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default HRM;