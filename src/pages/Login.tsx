import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { LogIn, Mail, Lock, Phone, KeyRound } from 'lucide-react';
import { RecaptchaVerifier, signInWithPhoneNumber, ConfirmationResult } from 'firebase/auth';
import { auth } from '../firebase';

const Login: React.FC = () => {
  const [loginMethod, setLoginMethod] = useState<'email' | 'phone'>('phone');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // State cho Email
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  
  // State cho OTP
  const [phoneNumber, setPhoneNumber] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [confirmationResult, setConfirmationResult] = useState<ConfirmationResult | null>(null);

  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth(); 
  const from = location.state?.from?.pathname || '/';

 // Khởi tạo bộ chống spam (Recaptcha) của Google
  useEffect(() => {
    // 1. Dọn dẹp xác chết DOM cũ (Chống lỗi của React)
    const recaptchaContainer = document.getElementById('recaptcha-container');
    if (recaptchaContainer) {
      recaptchaContainer.innerHTML = '';
    }

    // 2. Xóa bộ nhớ đệm của Firebase nếu đã từng tạo
    if (window.recaptchaVerifier) {
      window.recaptchaVerifier.clear();
      window.recaptchaVerifier = null;
    }

    // 3. Khởi tạo lại bản mới tinh
    window.recaptchaVerifier = new RecaptchaVerifier(auth, 'recaptcha-container', {
      size: 'invisible',
    });

    // 4. Khi rời khỏi trang Login thì tự động dọn rác
    return () => {
      if (window.recaptchaVerifier) {
        window.recaptchaVerifier.clear();
        window.recaptchaVerifier = null;
      }
    };
  }, []);

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await login(email, password);
      navigate(from, { replace: true });
    } catch (err: any) {
      handleLoginError(err);
    } finally {
      setLoading(false);
    }
  };

  const handleSendOtp = async () => {
    if (!phoneNumber || phoneNumber.length < 9) {
      setError('Sếp ơi nhập đúng số điện thoại giúp em nhé (VD: +84912345678)');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      // Ép chuẩn đầu số Việt Nam nếu người dùng quên nhập +84
      const formattedPhone = phoneNumber.startsWith('+') ? phoneNumber : `+84${phoneNumber.replace(/^0/, '')}`;
      const appVerifier = window.recaptchaVerifier;
      const confirmation = await signInWithPhoneNumber(auth, formattedPhone, appVerifier);
      setConfirmationResult(confirmation);
      setOtpSent(true);
      setError(null);
    } catch (err: any) {
      console.error(err);
      setError('Lỗi gửi mã SMS. Vui lòng kiểm tra lại số điện thoại hoặc cấu hình Firebase.');
    } finally {
      setLoading(false);
    }
  };

 const handleOtpLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmationResult || !otp) return;
    setLoading(true);
    setError(null);
    try {
      // 1. Firebase xác nhận mã OTP đúng
      await confirmationResult.confirm(otp);
      
      // 2. GỌI MA THUẬT: Kích hoạt luồng đồng bộ dữ liệu của AuthContext 
      await login('', ''); 
      
      // 3. Chuyển vào trang trong
      navigate(from, { replace: true });
    } catch (err: any) {
      console.error(err);
      setError('Mã OTP không chính xác hoặc lỗi đồng bộ dữ liệu!');
      setLoading(false);
    }
  };

  const handleLoginError = (err: any) => {
    if (err.message === 'DEVICE_LOCKED') {
      setError('Tài khoản đã bị khóa vào một thiết bị khác! Vui lòng liên hệ Admin để gỡ khóa.');
    } else if (err.code === 'auth/user-not-found' || err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential') {
      setError('Thông tin đăng nhập không chính xác.');
    } else if (err.code === 'auth/invalid-email') {
      setError('Định dạng Email không hợp lệ.');
    } else {
      setError('Đã có lỗi xảy ra. Vui lòng thử lại!');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-3xl shadow-xl p-8 md:p-12">
        <div className="text-center mb-8">
          <div className="h-16 w-16 bg-indigo-600 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-lg shadow-indigo-200">
            <LogIn className="text-white h-8 w-8" />
          </div>
          <h1 className="text-3xl font-bold text-slate-900 mb-2">HRM Pro</h1>
          <p className="text-slate-500 text-sm">Hệ thống Quản trị Nhân sự</p>
        </div>

        {/* Cục chặn Spam của Firebase (Bắt buộc phải có nhưng ẩn đi) */}
        <div id="recaptcha-container"></div>

        {error && (
          <div className="mb-6 p-4 bg-red-50 text-red-600 rounded-xl text-sm font-medium border border-red-100">
            {error}
          </div>
        )}

        {/* Chuyển đổi phương thức đăng nhập */}
        <div className="flex bg-slate-100 p-1 rounded-2xl mb-8">
          <button
            onClick={() => { setLoginMethod('phone'); setError(null); }}
            className={`flex-1 py-2 text-sm font-bold rounded-xl transition-all ${loginMethod === 'phone' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}
          >
            Mã OTP (SMS)
          </button>
          <button
            onClick={() => { setLoginMethod('email'); setError(null); }}
            className={`flex-1 py-2 text-sm font-bold rounded-xl transition-all ${loginMethod === 'email' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}
          >
            Mật khẩu
          </button>
        </div>

        {loginMethod === 'email' ? (
          /* FORM ĐĂNG NHẬP BẰNG EMAIL (Dành cho admin) */
          <form onSubmit={handleEmailLogin} className="space-y-4 mb-2">
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-400 uppercase tracking-wider ml-1">Email Quản trị</label>
              <div className="relative">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 h-5 w-5" />
                <input
                  type="email"
                  required
                  placeholder="admin@congty.com"
                  className="w-full pl-12 pr-4 py-3 bg-slate-50 border border-slate-100 rounded-2xl outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-400 uppercase tracking-wider ml-1">Mật khẩu</label>
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 h-5 w-5" />
                <input
                  type="password"
                  required
                  placeholder="••••••••"
                  className="w-full pl-12 pr-4 py-3 bg-slate-50 border border-slate-100 rounded-2xl outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full mt-4 py-4 bg-indigo-600 text-white rounded-2xl font-bold text-lg hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100 disabled:opacity-50"
            >
              {loading ? 'Đang xác thực...' : 'Đăng nhập'}
            </button>
          </form>
        ) : (
          /* FORM ĐĂNG NHẬP BẰNG OTP (Dành cho Nhân viên) */
          <form onSubmit={handleOtpLogin} className="space-y-4 mb-2">
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-400 uppercase tracking-wider ml-1">Số điện thoại</label>
              <div className="relative">
                <Phone className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 h-5 w-5" />
                <input
                  type="tel"
                  required
                  disabled={otpSent}
                  placeholder="0912345678"
                  className="w-full pl-12 pr-4 py-3 bg-slate-50 border border-slate-100 rounded-2xl outline-none focus:ring-2 focus:ring-indigo-500 transition-all disabled:opacity-60"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-400 uppercase tracking-wider ml-1">Mã xác nhận (OTP)</label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <KeyRound className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 h-5 w-5" />
                  <input
                    type="text"
                    required
                    placeholder="Nhập 6 số"
                    maxLength={6}
                    disabled={!otpSent}
                    className="w-full pl-12 pr-4 py-3 bg-slate-50 border border-slate-100 rounded-2xl outline-none focus:ring-2 focus:ring-indigo-500 transition-all disabled:opacity-60"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                  />
                </div>
                <button
                  type="button"
                  onClick={handleSendOtp}
                  disabled={loading || otpSent || !phoneNumber}
                  className="px-6 py-3 bg-indigo-100 text-indigo-700 font-bold rounded-2xl hover:bg-indigo-200 transition-all disabled:opacity-50 whitespace-nowrap"
                >
                  {otpSent ? 'Đã gửi' : 'Gửi mã'}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || !otpSent || !otp}
              className="w-full mt-4 py-4 bg-indigo-600 text-white rounded-2xl font-bold text-lg hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100 disabled:opacity-50"
            >
              {loading ? 'Đang kiểm tra...' : 'Đăng nhập vào hệ thống'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};

// Khai báo thêm biến global cho window để dùng Recaptcha
declare global {
  interface Window {
    recaptchaVerifier: any;
  }
}

export default Login;