import React, { useEffect, useRef } from 'react';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';

const NotificationListener: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const mountTime = useRef(new Date().toISOString());

  useEffect(() => {
    if (!user) return;
    
    // Loai bo orderBy de tranh loi thieu Index cua Firebase
    const q = query(collection(db, 'notifications'), where('userId', '==', user.uid));

    const unsub = onSnapshot(q, (snapshot) => {
      snapshot.docChanges().forEach((change) => {
        if (change.type === 'added') {
          const notif = change.doc.data();
          // Chi hien Toast popup cho nhung thong bao moi sinh ra sau khi load trang
          if (notif.createdAt > mountTime.current) {
            toast(notif.title, {
              description: notif.description,
              action: notif.link ? {
                label: 'Xem chi tiet',
                onClick: () => navigate(notif.link)
              } : undefined
            });
          }
        }
      });
    }, (error) => {
      console.error("Loi lang nghe thong bao:", error);
    });

    return () => unsub();
  }, [user, navigate]);

  return null;
};

export default NotificationListener;