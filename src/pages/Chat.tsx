import React, { useState, useEffect, useRef } from 'react';
import { collection, query, where, onSnapshot, addDoc, orderBy, limit, getDocs, setDoc, doc } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { db, storage } from '../firebase';
import { useAuth } from '../contexts/AuthContext';
import { UserProfile, ChatGroup, Department } from '../types';
import { Send, Search, UserPlus, X, Image as ImageIcon, Mic, Square, Loader2, MessageSquare, Paperclip, FileText, Users, Edit2 } from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';

const Chat: React.FC = () => {
  const { profile, user, isManager } = useAuth();
  
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [myContacts, setMyContacts] = useState<any[]>([]);
  const [myGroups, setMyGroups] = useState<ChatGroup[]>([]);
  const [messages, setMessages] = useState<any[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  
  const [selectedChat, setSelectedChat] = useState<{ id: string, isGroup: boolean } | null>(null);
  const [newMessage, setNewMessage] = useState('');
  const [chatSearchQuery, setChatSearchQuery] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [activeTab, setActiveTab] = useState<'contacts' | 'groups'>('contacts');
  
  const [showSearchModal, setShowSearchModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResult, setSearchResult] = useState<UserProfile | null>(null);

  const [showNicknameModal, setShowNicknameModal] = useState(false);
  const [nicknameInput, setNicknameInput] = useState('');

  const [showCreateGroup, setShowCreateGroup] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [selectedMembers, setSelectedMembers] = useState<string[]>([]);

  const [isRecording, setIsRecording] = useState(false);
  const mediaRecorder = useRef<MediaRecorder | null>(null);
  const audioChunks = useRef<Blob[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!user) return;
    const unsub = onSnapshot(collection(db, 'users'), (snapshot) => {
      setAllUsers(snapshot.docs.map(doc => doc.data() as UserProfile));
    });
    return () => unsub();
  }, [user]);

  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'departments'), (snapshot) => {
      setDepartments(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Department)));
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!user) return;
    const unsub = onSnapshot(collection(db, 'users', user.uid, 'contacts'), (snapshot) => {
      setMyContacts(snapshot.docs.map(doc => ({ uid: doc.id, ...doc.data() })));
    });
    return () => unsub();
  }, [user]);

  useEffect(() => {
    if (!user) return;
    const q = query(collection(db, 'chat_groups'), where('memberIds', 'array-contains', user.uid));
    const unsub = onSnapshot(q, (snapshot) => {
      setMyGroups(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as ChatGroup)));
    });
    return () => unsub();
  }, [user]);

  const displayContacts = isManager 
    ? allUsers.filter(u => u.uid !== user?.uid).map(u => {
        const contactInfo = myContacts.find(c => c.uid === u.uid);
        return {
          ...u,
          uid: u.uid,
          nickname: contactInfo?.nickname || u.fullName || 'Nguoi dung',
          realName: u.fullName
        };
      })
    : myContacts.map(contact => {
        const u = allUsers.find(x => x.uid === contact.uid);
        return {
          ...u,
          uid: contact.uid,
          nickname: contact.nickname || u?.fullName || 'Nguoi dung',
          realName: u?.fullName
        };
      }).filter(c => c.uid !== user?.uid);

  useEffect(() => {
    if (!user || !selectedChat) return;

    let q;
    if (selectedChat.isGroup) {
      q = query(collection(db, 'messages'), where('groupId', '==', selectedChat.id), orderBy('createdAt', 'asc'), limit(50));
    } else {
      q = query(collection(db, 'messages'), where('participants', 'array-contains', user.uid), orderBy('createdAt', 'asc'), limit(50));
    }

    const unsubscribe = onSnapshot(q, (snapshot) => {
      let data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      if (!selectedChat.isGroup) {
        data = data.filter((m: any) => 
          (m.senderId === user.uid && m.receiverId === selectedChat.id) || 
          (m.senderId === selectedChat.id && m.receiverId === user.uid)
        );
      }
      setMessages(data);
    });
    return () => unsubscribe();
  }, [user, selectedChat]);

  useEffect(() => { scrollRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

  const sendMsg = async (content: string, type: string = 'text', fileName: string = '') => {
    if (!selectedChat || !user) return;
    const msgData: any = {
      senderId: user.uid,
      senderName: profile?.fullName || 'Dong nghiep',
      text: type === 'text' ? content : (type === 'file' ? fileName : ''),
      fileUrl: type !== 'text' ? content : null,
      type,
      createdAt: new Date().toISOString(),
    };

    if (selectedChat.isGroup) {
      msgData.groupId = selectedChat.id;
    } else {
      msgData.receiverId = selectedChat.id;
      msgData.participants = [user.uid, selectedChat.id].sort();

      // LOGIC MOI: Tu dong ket ban 2 chieu neu co ai do nhan tin cho ban
      try {
        await setDoc(doc(db, 'users', user.uid, 'contacts', selectedChat.id), { lastActive: new Date().toISOString() }, { merge: true });
        await setDoc(doc(db, 'users', selectedChat.id, 'contacts', user.uid), { lastActive: new Date().toISOString() }, { merge: true });
      } catch (err) {
        console.error('Loi tu dong them vao danh ba:', err);
      }
    }

    await addDoc(collection(db, 'messages'), msgData);
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>, type: 'image' | 'video' | 'file') => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    setIsUploading(true);
    try {
      const fileRef = ref(storage, `chat/${user.uid}/${Date.now()}_${file.name}`);
      await uploadBytes(fileRef, file);
      const url = await getDownloadURL(fileRef);
      await sendMsg(url, type, file.name);
    } catch (err) { toast.error("Loi tai file."); }
    setIsUploading(false);
    e.target.value = ''; 
  };

  const startRecording = async () => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    mediaRecorder.current = new MediaRecorder(stream);
    audioChunks.current = [];
    mediaRecorder.current.ondataavailable = (e) => audioChunks.current.push(e.data);
    mediaRecorder.current.onstop = async () => {
      const audioBlob = new Blob(audioChunks.current, { type: 'audio/webm' });
      setIsUploading(true);
      const fileRef = ref(storage, `chat/${user?.uid}/voice_${Date.now()}.webm`);
      await uploadBytes(fileRef, audioBlob);
      const url = await getDownloadURL(fileRef);
      await sendMsg(url, 'audio');
      setIsUploading(false);
    };
    mediaRecorder.current.start();
    setIsRecording(true);
  };

  const stopRecording = () => {
    mediaRecorder.current?.stop();
    setIsRecording(false);
  };

  const handleSearchFriend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setSearchResult(null);
    try {
      const qEmail = query(collection(db, 'users'), where('email', '==', searchQuery.trim()));
      const qPhone = query(collection(db, 'users'), where('phone', '==', searchQuery.trim()));
      const [resEmail, resPhone] = await Promise.all([getDocs(qEmail), getDocs(qPhone)]);
      const foundDoc = resEmail.docs[0] || resPhone.docs[0];

      if (foundDoc) {
        const foundUser = foundDoc.data() as UserProfile;
        if (foundUser.uid === user?.uid) {
           toast.error("Khong the tu ket ban voi chinh minh.");
        } else {
           setSearchResult(foundUser);
        }
      } else {
        toast.error("Khong tim thay nguoi dung phu hop.");
      }
    } catch { toast.error("Loi tim kiem."); }
  };

  const handleAddFriend = async (friendUid: string) => {
    if (!user) return;
    try {
      await setDoc(doc(db, 'users', user.uid, 'contacts', friendUid), { nickname: '' }, { merge: true });
      await setDoc(doc(db, 'users', friendUid, 'contacts', user.uid), { nickname: '' }, { merge: true });
      setShowSearchModal(false);
      setSearchResult(null);
      setSearchQuery('');
      toast.success("Da them vao danh ba.");
      setSelectedChat({ id: friendUid, isGroup: false });
    } catch { toast.error("Loi ket ban."); }
  };

  const handleSetNickname = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !selectedChat || selectedChat.isGroup) return;
    try {
      await setDoc(doc(db, 'users', user.uid, 'contacts', selectedChat.id), { nickname: nicknameInput }, { merge: true });
      setShowNicknameModal(false);
      toast.success("Cap nhat ten thanh cong.");
    } catch { toast.error("Loi cap nhat ten."); }
  };

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupName.trim() || selectedMembers.length === 0 || !user) return;
    try {
      const newGroup = {
        name: groupName,
        memberIds: [user.uid, ...selectedMembers],
        createdBy: user.uid,
        createdAt: new Date().toISOString()
      };
      await addDoc(collection(db, 'chat_groups'), newGroup);
      setShowCreateGroup(false);
      setGroupName('');
      setSelectedMembers([]);
      toast.success("Tao nhom thanh cong.");
    } catch { toast.error("Loi tao nhom."); }
  };

  const filteredContacts = displayContacts.filter(c => 
    c.nickname.toLowerCase().includes(chatSearchQuery.toLowerCase()) || 
    (c.realName && c.realName.toLowerCase().includes(chatSearchQuery.toLowerCase()))
  );
  
  const filteredGroups = myGroups.filter(g => g.name.toLowerCase().includes(chatSearchQuery.toLowerCase()));

  const currentChatInfo = selectedChat?.isGroup 
    ? { name: myGroups.find(g => g.id === selectedChat.id)?.name || 'Nhom chat', isGroup: true }
    : { 
        name: displayContacts.find(c => c.uid === selectedChat?.id)?.nickname, 
        realName: displayContacts.find(c => c.uid === selectedChat?.id)?.realName,
        isGroup: false 
      };

  const renderContactItem = (u: any) => (
    <button key={u.uid} onClick={() => setSelectedChat({ id: u.uid, isGroup: false })} className={`w-full flex items-center p-3 rounded-2xl transition-all ${selectedChat?.id === u.uid ? 'bg-white shadow-md border-slate-100' : 'hover:bg-white/50'}`}>
      <div className="h-10 w-10 rounded-xl bg-indigo-100 flex items-center justify-center font-bold text-indigo-600 shrink-0">
        {u.nickname.charAt(0)}
      </div>
      <div className="ml-3 text-left overflow-hidden">
        <p className="text-sm font-bold text-slate-900 truncate">{u.nickname}</p>
        {u.nickname !== u.realName && <p className="text-[10px] text-slate-400 truncate">{u.realName}</p>}
      </div>
    </button>
  );

  return (
    <div className="h-[calc(100vh-12rem)] flex bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden relative">
      <div className="w-80 border-r border-slate-100 flex flex-col bg-slate-50/20">
        <div className="p-6 pb-2">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-xl font-bold text-slate-900">Nhan tin</h3>
            <div className="flex gap-2">
              <button onClick={() => setShowCreateGroup(true)} className="p-2 bg-slate-100 text-slate-600 rounded-xl hover:bg-slate-200 transition-all" title="Tao nhom">
                <Users size={18} />
              </button>
              <button onClick={() => setShowSearchModal(true)} className="p-2 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 transition-all shadow-lg" title="Tim them ban">
                <UserPlus size={18} />
              </button>
            </div>
          </div>

          <div className="relative mb-4">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
            <input 
              type="text" 
              placeholder="Tim kiem..." 
              className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-100 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 text-sm"
              value={chatSearchQuery}
              onChange={(e) => setChatSearchQuery(e.target.value)}
            />
          </div>

          <div className="flex bg-slate-100 p-1 rounded-xl mb-2">
            <button onClick={() => setActiveTab('contacts')} className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-all ${activeTab === 'contacts' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>Danh ba</button>
            <button onClick={() => setActiveTab('groups')} className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-all ${activeTab === 'groups' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>Nhom chat</button>
          </div>
        </div>
        
        <div className="flex-1 overflow-y-auto p-3 space-y-1">
          {activeTab === 'contacts' && isManager ? (
            <>
              {departments.map(dept => {
                const deptContacts = filteredContacts.filter(c => c.departmentId === dept.id);
                if (deptContacts.length === 0) return null;
                return (
                  <div key={dept.id} className="mb-4">
                    <div className="px-3 py-1.5 text-[10px] font-black text-slate-400 uppercase tracking-widest bg-slate-50 rounded-lg mb-1">{dept.name}</div>
                    {deptContacts.map(u => renderContactItem(u))}
                  </div>
                )
              })}
              
              {(() => {
                const defaultContacts = filteredContacts.filter(c => !c.departmentId || c.departmentId === 'default');
                if (defaultContacts.length === 0) return null;
                return (
                  <div className="mb-4">
                    <div className="px-3 py-1.5 text-[10px] font-black text-slate-400 uppercase tracking-widest bg-slate-50 rounded-lg mb-1">Chua phan phong</div>
                    {defaultContacts.map(u => renderContactItem(u))}
                  </div>
                )
              })()}
            </>
          ) : (
            activeTab === 'contacts' && filteredContacts.map(u => renderContactItem(u))
          )}

          {activeTab === 'contacts' && filteredContacts.length === 0 && <p className="px-3 text-center text-slate-400 italic text-sm mt-4">Khong co lien he nao.</p>}

          {activeTab === 'groups' && filteredGroups.map(g => (
            <button key={g.id} onClick={() => setSelectedChat({ id: g.id, isGroup: true })} className={`w-full flex items-center p-3 rounded-2xl transition-all ${selectedChat?.id === g.id ? 'bg-white shadow-md border-slate-100' : 'hover:bg-white/50'}`}>
              <div className="h-10 w-10 rounded-xl bg-emerald-100 flex items-center justify-center font-bold text-emerald-600 shrink-0">
                <Users size={18} />
              </div>
              <div className="ml-3 text-left overflow-hidden">
                <p className="text-sm font-bold text-slate-900 truncate">{g.name}</p>
                <p className="text-[10px] text-slate-400 truncate">{g.memberIds.length} thanh vien</p>
              </div>
            </button>
          ))}
          {activeTab === 'groups' && filteredGroups.length === 0 && <p className="px-3 text-center text-slate-400 italic text-sm mt-4">Chua tham gia nhom nao.</p>}
        </div>
      </div>

      <div className="flex-1 flex flex-col bg-slate-50/10">
        {selectedChat ? (
          <>
            <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-white/50 backdrop-blur-md">
              <div className="flex items-center">
                <div className={`h-10 w-10 rounded-xl flex items-center justify-center font-bold ${currentChatInfo.isGroup ? 'bg-emerald-100 text-emerald-600' : 'bg-indigo-100 text-indigo-600'}`}>
                  {currentChatInfo.isGroup ? <Users size={18} /> : currentChatInfo.name?.charAt(0)}
                </div>
                <div className="ml-3">
                  <p className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    {currentChatInfo.name}
                    {!currentChatInfo.isGroup && (
                      <button onClick={() => { setNicknameInput(currentChatInfo.name || ''); setShowNicknameModal(true); }} className="text-slate-400 hover:text-indigo-600"><Edit2 size={12} /></button>
                    )}
                  </p>
                  <p className="text-[10px] text-slate-500">{currentChatInfo.isGroup ? 'Nhom chat' : currentChatInfo.realName}</p>
                </div>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              {messages.map((msg) => (
                <div key={msg.id} className={`flex flex-col ${msg.senderId === user?.uid ? 'items-end' : 'items-start'}`}>
                  {currentChatInfo.isGroup && msg.senderId !== user?.uid && (
                    <span className="text-[10px] text-slate-400 ml-2 mb-1">{msg.senderName}</span>
                  )}
                  <div className={`max-w-[70%] p-3 rounded-2xl shadow-sm ${msg.senderId === user?.uid ? 'bg-indigo-600 text-white rounded-tr-none' : 'bg-white border border-slate-100 text-slate-800 rounded-tl-none'}`}>
                    {msg.type === 'text' && <p>{msg.text}</p>}
                    {msg.type === 'image' && <img src={msg.fileUrl} className="rounded-lg max-w-full cursor-pointer" onClick={() => window.open(msg.fileUrl)} />}
                    {msg.type === 'video' && <video src={msg.fileUrl} controls className="rounded-lg max-w-full" />}
                    {msg.type === 'audio' && <audio src={msg.fileUrl} controls className="h-8 w-full max-w-[200px]" />}
                    {msg.type === 'file' && (
                      <a href={msg.fileUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 p-2 bg-black/10 rounded-xl hover:bg-black/20 transition-colors">
                        <FileText size={20} className="shrink-0" />
                        <span className="text-sm font-medium truncate">{msg.text || 'Tep dinh kem'}</span>
                      </a>
                    )}
                    <p className={`text-[10px] mt-1 text-right ${msg.senderId === user?.uid ? 'opacity-70 text-indigo-100' : 'text-slate-400'}`}>
                      {format(new Date(msg.createdAt), 'HH:mm')}
                    </p>
                  </div>
                </div>
              ))}
              <div ref={scrollRef} />
            </div>

            <form onSubmit={(e) => { e.preventDefault(); if(newMessage.trim()){sendMsg(newMessage); setNewMessage('');} }} className="p-4 bg-white border-t border-slate-100 flex gap-2 items-center">
              <div className="flex gap-1">
                <label className="p-2 text-slate-400 hover:text-indigo-600 cursor-pointer" title="Gui anh">
                  <ImageIcon size={20} />
                  <input type="file" hidden accept="image/*" onChange={(e) => handleFileSelect(e, 'image')} />
                </label>
                <label className="p-2 text-slate-400 hover:text-indigo-600 cursor-pointer" title="Gui file tai lieu">
                  <Paperclip size={20} />
                  <input type="file" hidden accept="*" onChange={(e) => handleFileSelect(e, 'file')} />
                </label>
                <button type="button" onClick={isRecording ? stopRecording : startRecording} className={`p-2 ${isRecording ? 'text-rose-500 animate-pulse' : 'text-slate-400 hover:text-indigo-600'}`} title="Ghi am">
                  {isRecording ? <Square size={20} /> : <Mic size={20} />}
                </button>
              </div>
              
              <input 
                value={newMessage} 
                onChange={(e) => setNewMessage(e.target.value)} 
                placeholder="Nhap tin nhan..." 
                className="flex-1 px-4 py-2 bg-slate-50 border border-slate-100 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500" 
              />
              
              <button type="submit" disabled={isUploading || (!newMessage.trim() && !isUploading)} className="p-2 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 shadow-lg shadow-indigo-100 disabled:opacity-50 transition-all">
                {isUploading ? <Loader2 className="animate-spin" size={20} /> : <Send size={20} />}
              </button>
            </form>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-slate-400">
            <MessageSquare size={64} className="mb-4 opacity-10" />
            <p>Chon mot cuoc tro chuyen hoac nhom de bat dau.</p>
          </div>
        )}
      </div>

      {showSearchModal && (
        <div className="absolute inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-xl font-bold text-slate-900">Tim kiem dong nghiep</h2>
              <button onClick={() => { setShowSearchModal(false); setSearchResult(null); }} className="p-2 hover:bg-slate-50 rounded-xl text-slate-400"><X size={20} /></button>
            </div>
            <div className="p-6 space-y-6">
              <form onSubmit={handleSearchFriend} className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                  <input autoFocus placeholder="Nhap Email hoac SDT..." className="w-full pl-10 pr-4 py-3 bg-slate-50 border-none rounded-2xl outline-none focus:ring-2 focus:ring-indigo-500 text-sm" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
                </div>
                <button type="submit" className="px-6 bg-indigo-600 text-white font-bold rounded-2xl hover:bg-indigo-700">Tim</button>
              </form>
              {searchResult && (
                <div className="bg-indigo-50/50 p-4 rounded-3xl border border-indigo-100 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="h-12 w-12 bg-white rounded-2xl flex items-center justify-center text-indigo-600 font-bold shadow-sm">{searchResult.fullName.charAt(0)}</div>
                    <div>
                      <p className="text-sm font-bold text-slate-900">{searchResult.fullName}</p>
                      <p className="text-[10px] text-slate-500">{searchResult.email || searchResult.phone}</p>
                    </div>
                  </div>
                  <button onClick={() => handleAddFriend(searchResult.uid)} className="px-4 py-2 bg-white text-indigo-600 rounded-xl text-xs font-bold shadow-sm hover:bg-indigo-600 hover:text-white transition-all">Them ban</button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {showNicknameModal && (
        <div className="absolute inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-sm rounded-3xl shadow-2xl p-6">
            <h2 className="text-lg font-bold text-slate-900 mb-4">Doi ten goi nho</h2>
            <form onSubmit={handleSetNickname}>
              <input autoFocus type="text" placeholder="Nhap ten moi..." className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 mb-4" value={nicknameInput} onChange={e => setNicknameInput(e.target.value)} />
              <div className="flex gap-2">
                <button type="button" onClick={() => setShowNicknameModal(false)} className="flex-1 py-3 bg-slate-100 text-slate-600 font-bold rounded-xl hover:bg-slate-200">Huy</button>
                <button type="submit" className="flex-1 py-3 bg-indigo-600 text-white font-bold rounded-xl hover:bg-indigo-700">Luu ten</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showCreateGroup && (
        <div className="absolute inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[80vh]">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-xl font-bold text-slate-900">Tao nhom chat</h2>
              <button onClick={() => setShowCreateGroup(false)} className="p-2 hover:bg-slate-50 rounded-xl text-slate-400"><X size={20} /></button>
            </div>
            <div className="p-6 overflow-y-auto">
              <div className="mb-4">
                <label className="text-xs font-bold text-slate-400 uppercase">Ten nhom</label>
                <input type="text" placeholder="Vi du: Team Du An" className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 mt-1" value={groupName} onChange={e => setGroupName(e.target.value)} />
              </div>
              <label className="text-xs font-bold text-slate-400 uppercase mb-2 block">Chon thanh vien (Tu danh ba)</label>
              <div className="space-y-2 max-h-48 overflow-y-auto p-1">
                {displayContacts.map(c => (
                  <label key={c.uid} className="flex items-center gap-3 p-2 hover:bg-slate-50 rounded-xl cursor-pointer">
                    <input 
                      type="checkbox" 
                      className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500"
                      checked={selectedMembers.includes(c.uid)}
                      onChange={(e) => {
                        if (e.target.checked) setSelectedMembers([...selectedMembers, c.uid]);
                        else setSelectedMembers(selectedMembers.filter(id => id !== c.uid));
                      }}
                    />
                    <div className="h-8 w-8 rounded-lg bg-indigo-100 flex items-center justify-center text-xs font-bold text-indigo-600">{c.nickname.charAt(0)}</div>
                    <span className="text-sm font-medium">{c.nickname}</span>
                  </label>
                ))}
                {displayContacts.length === 0 && <p className="text-sm text-slate-400 italic">Ban can them ban be vao danh ba truoc.</p>}
              </div>
            </div>
            <div className="p-4 border-t border-slate-100 bg-slate-50">
              <button onClick={handleCreateGroup} disabled={!groupName.trim() || selectedMembers.length === 0} className="w-full py-3 bg-indigo-600 text-white font-bold rounded-xl hover:bg-indigo-700 disabled:opacity-50 transition-all">
                Tao nhom ({selectedMembers.length + 1} nguoi)
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default Chat;