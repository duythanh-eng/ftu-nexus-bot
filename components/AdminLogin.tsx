
import React, { useState } from 'react';
import { ICONS } from '../constants';

interface AdminLoginProps {
  onLogin: (user: string, pass: string) => void;
  onCancel: () => void;
  error?: string;
}

const AdminLogin: React.FC<AdminLoginProps> = ({ onLogin, onCancel, error }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [isFocusedUser, setIsFocusedUser] = useState(false);
  const [isFocusedPass, setIsFocusedPass] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onLogin(username, password);
  };

  return (
    // Sử dụng fixed z-[100] để phủ toàn bộ ứng dụng (bao gồm Header)
    <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center p-4 bg-[#020617] font-sans animate-fade-in">
      
      {/* --- BACKGROUND EFFECTS --- */}
      <div className="absolute top-[-20%] left-[-10%] w-[60%] h-[60%] bg-blue-600/20 rounded-full blur-[120px] animate-pulse"></div>
      <div className="absolute bottom-[-20%] right-[-10%] w-[60%] h-[60%] bg-indigo-600/20 rounded-full blur-[120px] animate-pulse" style={{ animationDelay: '2s' }}></div>
      <div className="absolute top-[40%] left-[50%] -translate-x-1/2 w-[40%] h-[40%] bg-purple-500/10 rounded-full blur-[100px]"></div>
      
      {/* Grid Pattern */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[size:24px_24px]"></div>
      
      {/* --- MAIN CARD --- */}
      <div className="w-full max-w-[380px] relative z-10 animate-fade-in-up">
        
        {/* Glow behind card */}
        <div className="absolute -inset-0.5 bg-gradient-to-r from-blue-500 to-indigo-600 rounded-[2rem] blur opacity-30"></div>

        <div className="relative bg-[#0f172a]/90 backdrop-blur-xl border border-white/10 rounded-[2rem] shadow-2xl p-8 overflow-hidden">
            
            {/* LOGO AREA */}
            <div className="flex flex-col items-center mb-8">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center shadow-lg shadow-blue-500/30 mb-4 border border-white/10">
                    <div className="text-white scale-110"><ICONS.Shield /></div>
                </div>
                <h2 className="text-2xl font-extrabold text-white tracking-tight">Cổng Quản Trị</h2>
                <p className="text-blue-200/50 text-[10px] font-bold uppercase tracking-widest mt-1">FTU IT Support Center</p>
            </div>

            {/* FORM */}
            <form onSubmit={handleSubmit} className="space-y-5">
                
                {/* Username */}
                <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest ml-1">Tài khoản</label>
                    <div className={`relative group rounded-xl transition-all duration-300 ${isFocusedUser ? 'bg-blue-500/10 ring-1 ring-blue-500/50' : 'bg-white/5 border border-white/5'}`}>
                        <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-white transition-colors">
                           <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>
                        </div>
                        <input
                            type="text"
                            required
                            className="w-full bg-transparent border-none text-white text-sm pl-11 pr-4 py-3.5 focus:ring-0 placeholder-gray-500/50"
                            placeholder="Nhập tên đăng nhập"
                            value={username}
                            onChange={(e) => setUsername(e.target.value)}
                            onFocus={() => setIsFocusedUser(true)}
                            onBlur={() => setIsFocusedUser(false)}
                            autoComplete="username"
                        />
                    </div>
                </div>

                {/* Password */}
                <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest ml-1">Mật khẩu</label>
                    <div className={`relative group rounded-xl transition-all duration-300 ${isFocusedPass ? 'bg-blue-500/10 ring-1 ring-blue-500/50' : 'bg-white/5 border border-white/5'}`}>
                        <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-white transition-colors">
                           <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" /></svg>
                        </div>
                        <input
                            type="password"
                            required
                            className="w-full bg-transparent border-none text-white text-sm pl-11 pr-4 py-3.5 focus:ring-0 placeholder-gray-500/50"
                            placeholder="Nhập mật khẩu"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            onFocus={() => setIsFocusedPass(true)}
                            onBlur={() => setIsFocusedPass(false)}
                            autoComplete="current-password"
                        />
                    </div>
                </div>

                {/* Error */}
                {error && (
                    <div className="flex items-center space-x-2 bg-red-500/10 border border-red-500/20 p-3 rounded-lg">
                        <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4 text-red-400" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" /></svg>
                        <span className="text-red-300 text-xs font-medium">{error}</span>
                    </div>
                )}

                {/* Submit */}
                <button
                    type="submit"
                    className="w-full py-3.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-sm font-bold shadow-lg shadow-blue-600/20 transition-all active:scale-[0.98] mt-2"
                >
                    Đăng nhập hệ thống
                </button>

                <button
                    type="button"
                    onClick={onCancel}
                    className="w-full py-2 text-xs font-semibold text-gray-500 hover:text-white transition-colors"
                >
                    Quay lại
                </button>
            </form>
        </div>
        
        <div className="mt-6 text-center">
            <p className="text-[10px] text-white/20 font-mono">Secured by FTU IT Center</p>
        </div>
      </div>
    </div>
  );
};

export default AdminLogin;
