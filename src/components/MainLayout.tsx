import React, { useState, useEffect, useRef } from 'react';
import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import { collection, query, where, onSnapshot, updateDoc, doc } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../contexts/AuthContext';
import { 
  LayoutDashboard, 
  Users, 
  Building2, 
  Clock, 
  CalendarDays, 
  MessageSquare, 
  CalendarCheck,
  UserCircle,
  LogOut,
  Menu,
  X,
  Bell,
  Check
} from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { Notification } from '../types';
import NotificationListener from './NotificationListener';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const MainLayout: React.FC = () => {
  const { profile, user, isAdmin, isManager, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const notifRef = useRef<HTMLDivElement>(null);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  useEffect(() => {
    if (!user) return;
    
    // Loai bo orderBy va limit, thay bang xu ly Javascript ben duoi
    const q = query(collection(db, 'notifications'), where('userId', '==', user.uid));
    
    const unsub = onSnapshot(q, (snapshot) => {
      const docs = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Notification));
      
      // Tu sap xep thong bao moi nhat len dau
      docs.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      
      // Chi lay 10 thong bao gan nhat
      setNotifications(docs.slice(0, 10));
    }, (error) => {
      console.error("Loi tai thong bao menu:", error);
    });

    return () => unsub();
  }, [user]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) setIsNotifOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleNotifClick = async (notif: Notification) => {
    try {
      if (!notif.read) {
        await updateDoc(doc(db, 'notifications', notif.id), { read: true });
      }
    } catch (err) {
      console.error(err);
    }
    setIsNotifOpen(false);
    if (notif.link) {
      navigate(notif.link);
    }
  };

  const markAllAsRead = async () => {
    const unreadNotifs = notifications.filter(n => !n.read);
    for (const notif of unreadNotifs) {
      try {
        await updateDoc(doc(db, 'notifications', notif.id), { read: true });
      } catch (err) {}
    }
    setIsNotifOpen(false);
  };

  const unreadCount = notifications.filter(n => !n.read).length;

  const baseNavigation = [
    { name: 'Dashboard', href: '/', icon: LayoutDashboard },
    { name: 'Cham cong', href: '/attendance', icon: Clock },
    { name: 'Lich lam viec', href: '/schedule', icon: CalendarCheck },
    { name: 'Nghi phep', href: '/leave', icon: CalendarDays },
    { name: 'Nhan tin', href: '/chat', icon: MessageSquare },
    { name: 'Ca nhan', href: '/profile', icon: UserCircle },
  ];

  const navigation = [...baseNavigation];
  if (isManager) {
    navigation.splice(1, 0, { name: 'Nhan su', href: '/hrm', icon: Users });
    navigation.splice(2, 0, { name: 'Phong ban', href: '/departments', icon: Building2 });
  }

  return (
    <div className="min-h-screen bg-slate-50 flex">
      <NotificationListener />
      
      <aside className="hidden md:flex flex-col w-64 bg-white border-r border-slate-200">
        <div className="p-6">
          <h1 className="text-2xl font-bold text-indigo-600">HRM Pro</h1>
        </div>
        <nav className="flex-1 px-4 space-y-1">
          {navigation.map((item) => {
            const isActive = location.pathname === item.href;
            return (
              <Link key={item.name} to={item.href} className={cn("flex items-center px-4 py-3 text-sm font-medium rounded-xl transition-colors", isActive ? "bg-indigo-50 text-indigo-600" : "text-slate-600 hover:bg-slate-50 hover:text-slate-900")}>
                <item.icon className="mr-3 h-5 w-5" />
                {item.name}
              </Link>
            );
          })}
        </nav>
        <div className="p-4 border-t border-slate-200">
          <div className="flex items-center p-2 mb-4">
            <div className="h-10 w-10 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-600 font-bold overflow-hidden">
              {profile?.avatarUrl ? <img src={profile.avatarUrl} alt="" className="h-full w-full object-cover" /> : profile?.fullName.charAt(0)}
            </div>
            <div className="ml-3 overflow-hidden">
              <p className="text-sm font-medium text-slate-900 truncate">{profile?.fullName}</p>
              <p className="text-xs text-slate-500 truncate capitalize">{profile?.role}</p>
            </div>
          </div>
          <button onClick={handleLogout} className="flex items-center w-full px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50 rounded-xl transition-colors">
            <LogOut className="mr-3 h-5 w-5" /> Dang xuat
          </button>
        </div>
      </aside>

      {isMobileMenuOpen && <div className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-sm md:hidden" onClick={() => setIsMobileMenuOpen(false)} />}
      
      <div className={cn("fixed inset-y-0 left-0 z-50 w-72 bg-white transform transition-transform duration-300 ease-in-out md:hidden", isMobileMenuOpen ? "translate-x-0" : "-translate-x-full")}>
        <div className="p-6 flex items-center justify-between border-b border-slate-100">
          <h1 className="text-xl font-bold text-indigo-600">HRM Pro</h1>
          <button onClick={() => setIsMobileMenuOpen(false)} className="p-2 text-slate-400"><X size={24} /></button>
        </div>
        <nav className="p-4 space-y-1">
          {navigation.map((item) => (
            <Link key={item.name} to={item.href} onClick={() => setIsMobileMenuOpen(false)} className={cn("flex items-center px-4 py-3 text-sm font-medium rounded-xl", location.pathname === item.href ? "bg-indigo-50 text-indigo-600" : "text-slate-600")}>
              <item.icon className="mr-3 h-5 w-5" /> {item.name}
            </Link>
          ))}
          <div className="pt-4 mt-4 border-t border-slate-100">
            <button onClick={handleLogout} className="flex items-center w-full px-4 py-3 text-sm font-medium text-red-600 hover:bg-red-50 rounded-xl">
              <LogOut className="mr-3 h-5 w-5" /> Dang xuat
            </button>
          </div>
        </nav>
      </div>

      <main className="flex-1 flex flex-col min-w-0 overflow-hidden pb-16 md:pb-0">
        <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-4 md:px-12 sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button onClick={() => setIsMobileMenuOpen(true)} className="md:hidden p-2 text-slate-600 hover:bg-slate-50 rounded-lg"><Menu size={24} /></button>
            <h2 className="text-base md:text-lg font-semibold text-slate-800 truncate max-w-[200px]">
              {navigation.find(n => n.href === location.pathname)?.name || 'HRM Pro'}
            </h2>
          </div>
          <div className="flex items-center gap-3">
            
            <div className="relative" ref={notifRef}>
              <button onClick={() => setIsNotifOpen(!isNotifOpen)} className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-xl transition-all relative">
                <Bell size={20} />
                {unreadCount > 0 && <span className="absolute top-1.5 right-1.5 h-2.5 w-2.5 bg-rose-500 rounded-full border-2 border-white"></span>}
              </button>

              {isNotifOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white rounded-3xl shadow-2xl border border-slate-100 overflow-hidden z-50 animate-in slide-in-from-top-2">
                  <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                    <h3 className="font-bold text-slate-900">Thong bao</h3>
                    {unreadCount > 0 && (
                      <button onClick={markAllAsRead} className="text-xs font-bold text-indigo-600 hover:text-indigo-700 flex items-center gap-1">
                        <Check size={14} /> Danh dau da doc
                      </button>
                    )}
                  </div>
                  <div className="max-h-80 overflow-y-auto p-2 space-y-1">
                    {notifications.length > 0 ? (
                      notifications.map(notif => (
                        <div key={notif.id} onClick={() => handleNotifClick(notif)} className={cn("p-3 rounded-2xl transition-all cursor-pointer", !notif.read ? "bg-indigo-50/50" : "hover:bg-slate-50")}>
                          <p className={cn("text-sm mb-1", !notif.read ? "font-bold text-slate-900" : "font-medium text-slate-700")}>{notif.title}</p>
                          <p className="text-xs text-slate-500 line-clamp-2">{notif.description}</p>
                          <p className="text-[10px] text-slate-400 mt-2">{new Date(notif.createdAt).toLocaleDateString('vi-VN')} {new Date(notif.createdAt).toLocaleTimeString('vi-VN')}</p>
                        </div>
                      ))
                    ) : (
                      <div className="p-6 text-center text-slate-400">
                        <Bell size={32} className="mx-auto mb-2 opacity-20" />
                        <p className="text-sm">Chua co thong bao moi.</p>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="h-8 w-8 md:h-10 md:w-10 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-600 font-bold text-xs md:text-sm overflow-hidden">
              {profile?.avatarUrl ? <img src={profile.avatarUrl} alt="" className="h-full w-full object-cover" /> : profile?.fullName.charAt(0)}
            </div>
          </div>
        </header>
        <div className="flex-1 overflow-y-auto p-4 md:p-12">
          <Outlet />
        </div>
      </main>

      <nav className="fixed bottom-0 inset-x-0 bg-white border-t border-slate-200 flex md:hidden z-40 h-16 px-2">
        {baseNavigation.map((item) => {
          const isActive = location.pathname === item.href;
          return (
            <Link key={item.name} to={item.href} className={cn("flex-1 flex flex-col items-center justify-center gap-1 transition-colors", isActive ? "text-indigo-600" : "text-slate-400")}>
              <item.icon size={20} /> <span className="text-[10px] font-medium">{item.name}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
};

export default MainLayout;