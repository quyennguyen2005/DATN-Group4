import React, { createContext, useContext, useEffect, useState } from 'react';
import { 
  onAuthStateChanged, 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signOut,
  User 
} from 'firebase/auth';
// NY FIX: Thêm getDocs, deleteDoc, query, where, collection
import { doc, setDoc, getDoc, updateDoc, onSnapshot, collection, query, where, getDocs, deleteDoc } from 'firebase/firestore';
import { auth, db } from '../firebase';
import { UserProfile } from '../types';

const getFingerprint = () => {
  const nav = window.navigator;
  const screen = window.screen;
  return `${nav.userAgent}-${screen.height}-${screen.width}-${nav.language}`.replace(/\s/g, '');
};

interface AuthContextType {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  isAdmin: boolean;
  isManager: boolean;
  login: (email: string, pass: string) => Promise<void>;
  register: (email: string, pass: string, fullName: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        const docRef = doc(db, 'users', firebaseUser.uid);
        const unsubProfile = onSnapshot(docRef, (docSnap) => {
          if (docSnap.exists()) {
            setProfile(docSnap.data() as UserProfile);
          } else {
            setProfile(null);
          }
          setLoading(false);
        }, (error) => {
            console.error("Lỗi lấy profile:", error);
            setLoading(false);
        });
        return () => unsubProfile();
      } else {
        setProfile(null);
        setLoading(false);
      }
    });
    return () => unsubscribe();
  }, []);

  const login = async (emailOrPhone: string, passOrEmpty: string) => {
    let uid = '';
    let identifier = ''; // Dùng để lưu Email hoặc SĐT (+84...)
    
    try {
        if (passOrEmpty) {
          const res = await signInWithEmailAndPassword(auth, emailOrPhone, passOrEmpty);
          uid = res.user.uid;
          identifier = res.user.email || '';
        } else {
          if (!auth.currentUser) throw new Error('Không tìm thấy phiên đăng nhập OTP');
          uid = auth.currentUser.uid;
          identifier = auth.currentUser.phoneNumber || '';
        }

        const currentDevice = getFingerprint();
        const docRef = doc(db, 'users', uid);
        const docSnap = await getDoc(docRef);

        if (docSnap.exists()) {
          const userData = docSnap.data() as UserProfile;
          if (!userData.deviceId) {
            // Neu tai khoan chua ghi nhan may nao -> Luu may hien tai vao
            await updateDoc(docRef, { deviceId: currentDevice });
          } else if (userData.deviceId !== currentDevice) {
            // DONG QUAN TRONG: Vang loi de chan dang nhap neu ma may khong khop
            throw new Error('DEVICE_LOCKED');
          }
        } else {
          
           const q = query(collection(db, 'users'), where('phone', '==', identifier));
           const querySnapshot = await getDocs(q);

           if (!querySnapshot.empty) {
              // BINGO! TÌM THẤY HỒ SƠ ADMIN ĐÃ TẠO
              const adminCreatedDoc = querySnapshot.docs[0];
              const adminCreatedData = adminCreatedDoc.data() as UserProfile;

              // 1. Bê toàn bộ thông tin (Tên, Email, Chức vụ) sang nhà mới có UID xịn
              const newProfile: UserProfile = {
                 ...adminCreatedData,
                 uid: uid, // Chốt lại UID chuẩn của Firebase Auth
                 deviceId: currentDevice // Khóa máy luôn
              };
              await setDoc(docRef, newProfile);

              // 2. Xóa cái hồ sơ rác mà Admin tạo ban đầu đi cho sạch Database
              await deleteDoc(doc(db, 'users', adminCreatedDoc.id));
              console.log("ĐÃ ĐỒNG BỘ DATA ADMIN TẠO VÀO TÀI KHOẢN OTP!");
           } else {
              // Nếu không tìm thấy (Người lạ tự đăng nhập), tạo profile rỗng
              const newProfile: UserProfile = {
                uid: uid,
                fullName: identifier.includes('@') ? 'Quản trị viên' : 'Nhân viên mới', 
                email: identifier.includes('@') ? identifier : '',
                phone: identifier.includes('+') ? identifier : '',
                role: 'employee',
                status: 'active',
                joinedDate: new Date().toISOString(),
                employeeId: `EMP${Math.floor(1000 + Math.random() * 9000)}`,
                position: 'Chưa cập nhật',
                departmentId: 'default',
                deviceId: currentDevice 
              };
              await setDoc(docRef, newProfile);
           }
        }
    } catch (error) {
        throw error;
    }
  };

  const register = async (email: string, pass: string, fullName: string) => {
    const res = await createUserWithEmailAndPassword(auth, email, pass);
    const newProfile: UserProfile = {
      uid: res.user.uid,
      fullName: fullName,
      email: email,
      role: 'admin',
      status: 'active',
      joinedDate: new Date().toISOString(),
      employeeId: `HRM${Math.floor(1000 + Math.random() * 9000)}`,
      position: 'Quản trị viên',
      departmentId: 'default',
      deviceId: getFingerprint() 
    };
    await setDoc(doc(db, 'users', res.user.uid), newProfile);
  };

  const logout = async () => {
    await signOut(auth);
  };

  const value = {
    user,
    profile,
    loading,
    isAdmin: profile?.role === 'admin' || profile?.role === 'Admin',
    isManager: profile?.role === 'manager' || profile?.role === 'admin' || profile?.role === 'Admin',
    login,
    register,
    logout
  };

  return <AuthContext.Provider value={value}>{!loading && children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) throw new Error('useAuth error');
  return context;
};