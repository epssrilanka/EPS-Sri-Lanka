import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { AlertCircle, Eye, EyeOff, Loader2, LogIn, X } from 'lucide-react';

export const AuthModal: React.FC = () => {
  const { activeModal, setActiveModal, login, registerStudent, setSelectedCheckoutPackage } = useApp();
  const [activeTab, setActiveTab] = useState<'login' | 'register'>('login');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Register fields
  const [name, setName] = useState('');
  const [nic, setNic] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [email, setEmail] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (activeModal !== 'login' && activeModal !== 'register') return null;

  const currentTab = activeModal === 'register' ? 'register' : activeTab;

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!identifier.trim() || !password) {
      setErrorMsg('කරුණාකර Username (හෝ NIC/Email) සහ Password ඇතුළත් කරන්න.');
      return;
    }

    setIsSubmitting(true);
    const res = await login(identifier, password);
    setIsSubmitting(false);

    if (res.success) {
      setIdentifier('');
      setPassword('');
      setErrorMsg(null);
      setActiveModal(null);
    } else {
      setErrorMsg(res.error || 'පිවිසීම අසාර්ථකයි. කරුණාකර තොරතුරු නැවත පරීක්ෂා කරන්න.');
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!name.trim() || !nic.trim() || !whatsapp.trim()) {
      setErrorMsg('කරුණාකර ඔබගේ නම, NIC අංකය සහ WhatsApp අංකය ඇතුළත් කරන්න.');
      return;
    }

    setIsSubmitting(true);
    const res = await registerStudent({
      name,
      nic,
      whatsapp,
      email: email.trim() || undefined,
      password: whatsapp.trim(),
    });
    setIsSubmitting(false);

    if (res.success) {
      setName('');
      setNic('');
      setWhatsapp('');
      setEmail('');
      setErrorMsg(null);
      setActiveModal(null);
    } else {
      setErrorMsg(res.error || 'ලියාපදිංචි වීම අසාර්ථකයි.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-slate-900/75 backdrop-blur-xs">
      <div className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden max-h-[92dvh] overflow-y-auto">
        {/* Header */}
        <div className="bg-[#092B63] text-white p-4 sm:p-5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-white/15 flex items-center justify-center font-black text-amber-300">
              EPS
            </div>
            <div>
              <h3 className="font-extrabold text-base text-white">
                {currentTab === 'login' ? 'ගිණුමට පිවිසෙන්න' : 'නව ගිණුමක් සාදන්න'}
              </h3>
              <p className="text-xs text-blue-100">
                {currentTab === 'login'
                  ? 'ඔබගේ Username / NIC සහ මුරපදය ඇතුළත් කරන්න'
                  : 'EPS Sri Lanka නොමිලේ ගිණුම සාදන්න'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setErrorMsg(null);
              setActiveModal(null);
            }}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab switch */}
        <div className="flex border-b border-slate-200 text-xs font-bold">
          <button
            type="button"
            onClick={() => {
              setErrorMsg(null);
              setActiveTab('login');
              setActiveModal('login');
            }}
            className={`flex-1 py-3 text-center transition-colors cursor-pointer ${
              currentTab === 'login'
                ? 'border-b-2 border-[#092B63] text-[#092B63] bg-blue-50'
                : 'bg-white text-slate-600 hover:text-slate-900'
            }`}
          >
            Login (ඇතුළු වන්න)
          </button>
          <button
            type="button"
            onClick={() => {
              setErrorMsg(null);
              setActiveTab('register');
              setActiveModal('register');
            }}
            className={`flex-1 py-3 text-center transition-colors cursor-pointer ${
              currentTab === 'register'
                ? 'border-b-2 border-[#092B63] text-[#092B63] bg-blue-50'
                : 'bg-white text-slate-600 hover:text-slate-900'
            }`}
          >
            Register (ලියාපදිංචි වන්න)
          </button>
        </div>

        {/* Error Alert */}
        {errorMsg && (
          <div className="mx-4 sm:mx-6 mt-4 sm:mt-5 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Form Body */}
        {currentTab === 'login' ? (
          <form onSubmit={handleLoginSubmit} className="p-4 sm:p-6 space-y-4">
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Username, NIC අංකය, Email හෝ WhatsApp අංකය *
                </label>
                <input
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="NIC අංකය, Username හෝ WhatsApp අංකය"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#092B63]/20 focus:border-[#092B63]"
                />
              </div>

              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="block font-bold text-slate-700">
                    මුරපදය (Password / WhatsApp අංකය) *
                  </label>
                </div>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full px-3.5 py-2.5 pr-10 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#092B63]/20 focus:border-[#092B63]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 bg-transparent text-slate-600 hover:text-slate-900 p-1 cursor-pointer"
                    tabIndex={-1}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <span className="text-[10px] text-slate-500 mt-1 block">
                  සිසුන් සඳහා: ඔබගේ NIC අංකය Username ලෙසත් WhatsApp අංකය Password ලෙසත් භාවිතා කළ හැක.
                </span>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-2.5 px-4 rounded-xl text-xs font-bold text-white bg-[#092B63] hover:bg-[#164B9B] disabled:opacity-60 shadow-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>පරීක්ෂා කරමින්...</span>
                </>
              ) : (
                <>
                  <LogIn className="w-4 h-4" />
                  <span>Login වන්න</span>
                </>
              )}
            </button>
          </form>
        ) : (
          <form onSubmit={handleRegisterSubmit} className="p-4 sm:p-6 space-y-4">
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">සම්පූර්ණ නම *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="ඔබගේ නම"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#092B63]/20 focus:border-[#092B63]"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  ජාතික හැඳුනුම්පත් අංකය (NIC - Username ලෙස) *
                </label>
                <input
                  type="text"
                  required
                  value={nic}
                  onChange={(e) => setNic(e.target.value)}
                  placeholder="උදා: 199812345678 හෝ 981234567V"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#092B63]/20 focus:border-[#092B63]"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  WhatsApp දුරකථන අංකය (Password ලෙස) *
                </label>
                <input
                  type="tel"
                  required
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  placeholder="දුරකථන අංකය ඇතුළත් කරන්න"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#092B63]/20 focus:border-[#092B63]"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Email ලිපිනය (විකල්ප)</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@gmail.com"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#092B63]/20 focus:border-[#092B63]"
                />
              </div>

              <div className="bg-amber-50 border border-amber-200 p-3 rounded-xl text-[11px] text-amber-900 leading-relaxed">
                <span className="font-bold">⭐ ඔබට Premium හෝ Silver/Gold පැකේජයක් අවශ්‍යද?</span>
                <p className="mt-1">
                  පැකේජයක් ලබා ගැනීමට ගෙවීම් පියවර වෙත කෙලින්ම පිවිසිය හැක.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCheckoutPackage('premium');
                    setActiveModal('checkout');
                  }}
                  className="mt-2 text-xs font-bold text-white bg-[#092B63] px-3 py-1.5 rounded-lg hover:bg-[#164B9B]"
                >
                  පැකේජ මිලදී ගැනීමේ පිටුවට →
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-2.5 px-4 rounded-xl text-xs font-bold text-white bg-[#092B63] hover:bg-[#164B9B] disabled:opacity-60 shadow-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>සුරකිමින් පවතී...</span>
                </>
              ) : (
                <span>Free ගිණුම සාදන්න</span>
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
