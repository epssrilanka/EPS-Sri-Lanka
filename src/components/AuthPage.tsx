import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { sanitizeMobileAuthInput, sanitizeMobilePasswordInput } from '../utils/persistentSession';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Eye,
  EyeOff,
  GraduationCap,
  Loader2,
  LogIn,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';

interface AuthPageProps {
  mode: 'login' | 'register';
}

export const AuthPage: React.FC<AuthPageProps> = ({ mode }) => {
  const {
    login,
    registerStudent,
    setActiveView,
    setSelectedCheckoutPackage,
  } = useApp();

  // Login state
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Register state
  const [name, setName] = useState('');
  const [nic, setNic] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [email, setEmail] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSwitchMode = (target: 'login' | 'register') => {
    setErrorMsg(null);
    setActiveView(target);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const cleanId = sanitizeMobileAuthInput(identifier).replace(/\s+/g, ' ').trim();
    const cleanPw = sanitizeMobilePasswordInput(password);
    if (!cleanId || !cleanPw) {
      setErrorMsg('කරුණාකර Username සහ Password ඇතුළත් කරන්න.');
      return;
    }

    setIsSubmitting(true);
    const res = await login(cleanId, cleanPw);
    setIsSubmitting(false);

    if (res.success) {
      setIdentifier('');
      setPassword('');
      setErrorMsg(null);
    } else {
      setErrorMsg(res.error || 'පිවිසීම අසාර්ථකයි. කරුණාකර තොරතුරු නැවත පරීක්ෂා කරන්න.');
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const cleanName = sanitizeMobileAuthInput(name).replace(/\s+/g, ' ').trim();
    const cleanNic = sanitizeMobileAuthInput(nic).replace(/\s+/g, '').toUpperCase();
    const cleanWhatsapp = sanitizeMobileAuthInput(whatsapp).replace(/\s+/g, '');
    if (!cleanName || !cleanNic || !cleanWhatsapp) {
      setErrorMsg('කරුණාකර ඔබගේ නම, NIC අංකය සහ WhatsApp අංකය ඇතුළත් කරන්න.');
      return;
    }

    setIsSubmitting(true);
    const res = await registerStudent({
      name: cleanName,
      nic: cleanNic,
      whatsapp: cleanWhatsapp,
      email: sanitizeMobileAuthInput(email).replace(/\s+/g, '').toLowerCase() || undefined,
      password: cleanWhatsapp,
    });
    setIsSubmitting(false);

    if (res.success) {
      setName('');
      setNic('');
      setWhatsapp('');
      setEmail('');
      setErrorMsg(null);
    } else {
      setErrorMsg(res.error || 'ලියාපදිංචි වීම අසාර්ථකයි.');
    }
  };

  const isLogin = mode === 'login';

  return (
    <section className="min-h-[calc(100vh-80px)] bg-slate-50 py-6 sm:py-10 pb-[max(2.5rem,env(safe-area-inset-bottom))]">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Top Navigation Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setActiveView('home')}
            className="min-h-[44px] sm:min-h-0 py-2 px-3.5 rounded-xl bg-white border border-slate-200 hover:border-[#092B63] text-xs font-bold text-[#092B63] inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>මුල් පිටුවට ආපසු</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveView('packages')}
              className="min-h-[44px] sm:min-h-0 py-2 px-4 rounded-xl bg-white border border-slate-200 hover:border-[#092B63] text-xs font-bold text-[#092B63] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>පැකේජ බලන්න</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Dedicated 2-Column Auth Page Surface */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Left Context & Features Panel */}
          <div className="lg:col-span-5 bg-gradient-to-br from-[#061A40] via-[#092B63] to-[#123E87] text-white rounded-3xl p-6 sm:p-8 flex flex-col justify-between gap-6 shadow-sm">
            <div className="space-y-4">
              <div className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
                EPS Sri Lanka · Student Portal
              </div>
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight leading-snug">
                {isLogin
                  ? 'ඔබගේ ශිෂ්‍ය ගිණුමට පිවිසෙන්න'
                  : 'නව ශිෂ්‍ය ගිණුමක් සාදන්න'}
              </h1>
              <p className="text-xs sm:text-sm text-blue-100 leading-relaxed">
                {isLogin
                  ? 'UBT Online Exams, ප්‍රශ්න 2,000+ බැංකුව, ශබ්ද පැකේජ සහ ඔබගේ අධ්‍යයන ප්‍රගතිය වෙත පිවිසීමට Username සහ Password ඇතුළත් කරන්න.'
                  : 'නොමිලේ ගිණුමක් සාදා මුල සිට කොරියානු පාඩම්, UBT ආදර්ශ විභාග සහ නිල EPS-TOPIK ඉගෙනුම් සම්පත් ආරම්භ කරන්න.'}
              </p>

              <ul className="space-y-2.5 pt-2 text-xs text-blue-50">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                  <span>මුල සිට කොරියානු පාඩම් සහ පැවරුම් කට්ටල</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <GraduationCap className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                  <span>සැබෑ UBT Online විභාග සහ සිංහල විවරණ</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <BookOpen className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                  <span>නිල පෙළපොත්, Audio Pack සහ ඩික්ෂනරිය</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                  <span>ඔබගේ ප්‍රගතිය සුරක්ෂිතව ගිණුම තුළ සුරැකේ</span>
                </li>
              </ul>
            </div>

            <div className="pt-4 border-t border-white/15 space-y-2">
              <div className="text-xs text-blue-100 font-medium">
                {isLogin
                  ? 'තවමත් EPS Sri Lanka ගිණුමක් නොමැතිද?'
                  : 'දැනටමත් ලියාපදිංචි ගිණුමක් තිබේද?'}
              </div>
              <button
                type="button"
                onClick={() => handleSwitchMode(isLogin ? 'register' : 'login')}
                className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#061A40] text-xs font-black inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                {isLogin ? (
                  <>
                    <UserPlus className="w-4 h-4" />
                    <span>නව ගිණුමක් සාදන්න (Register)</span>
                  </>
                ) : (
                  <>
                    <LogIn className="w-4 h-4" />
                    <span>ගිණුමට පිවිසෙන්න (Login)</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Right Form Card */}
          <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden flex flex-col justify-between">
            <div>
              {/* Mode Switch Tabs */}
              <div className="flex border-b border-slate-200 text-xs sm:text-sm font-extrabold">
                <button
                  type="button"
                  onClick={() => handleSwitchMode('login')}
                  className={`flex-1 py-4 text-center transition-colors cursor-pointer flex items-center justify-center gap-2 ${
                    isLogin
                      ? 'border-b-2 border-[#092B63] text-[#092B63] bg-blue-50/70'
                      : 'bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                  }`}
                >
                  <LogIn className="w-4 h-4" />
                  <span>Login (ඇතුළු වන්න)</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSwitchMode('register')}
                  className={`flex-1 py-4 text-center transition-colors cursor-pointer flex items-center justify-center gap-2 ${
                    !isLogin
                      ? 'border-b-2 border-[#092B63] text-[#092B63] bg-blue-50/70'
                      : 'bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                  }`}
                >
                  <UserPlus className="w-4 h-4" />
                  <span>Register (ලියාපදිංචි වන්න)</span>
                </button>
              </div>

              {errorMsg && (
                <div className="mx-5 sm:mx-8 mt-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {isLogin ? (
                <form onSubmit={handleLoginSubmit} noValidate className="p-5 sm:p-8 space-y-5">
                  <div className="space-y-4 text-xs sm:text-sm">
                    <div>
                      <label
                        htmlFor="page-login-identifier"
                        className="block font-bold text-slate-800 mb-1.5"
                      >
                        Username *
                      </label>
                      <input
                        id="page-login-identifier"
                        name="username"
                        type="text"
                        autoComplete="username"
                        autoCapitalize="none"
                        autoCorrect="off"
                        spellCheck={false}
                        required
                        value={identifier}
                        onChange={(e) => setIdentifier(e.target.value)}
                        placeholder="Username ඇතුළත් කරන්න"
                        className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#092B63]/20 focus:border-[#092B63]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="page-login-password"
                        className="block font-bold text-slate-800 mb-1.5"
                      >
                        Password *
                      </label>
                      <div className="relative">
                        <input
                          id="page-login-password"
                          name="password"
                          type={showPassword ? 'text' : 'password'}
                          autoComplete="current-password"
                          autoCapitalize="none"
                          autoCorrect="off"
                          spellCheck={false}
                          required
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Password ඇතුළත් කරන්න"
                          className="w-full min-h-[44px] px-4 py-2.5 pr-11 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#092B63]/20 focus:border-[#092B63]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 bg-transparent text-slate-600 hover:text-slate-900 p-1.5 cursor-pointer"
                          tabIndex={-1}
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full min-h-[48px] py-3 px-5 rounded-xl text-sm font-extrabold text-white bg-[#092B63] hover:bg-[#164B9B] disabled:opacity-60 shadow-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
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

                  <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                    <span>නව සිසුවෙක්ද?</span>
                    <button
                      type="button"
                      onClick={() => handleSwitchMode('register')}
                      className="font-extrabold text-[#092B63] hover:underline cursor-pointer"
                    >
                      නොමිලේ Register වන්න →
                    </button>
                  </div>
                </form>
              ) : (
                <form onSubmit={handleRegisterSubmit} noValidate className="p-5 sm:p-8 space-y-5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs sm:text-sm">
                    <div className="sm:col-span-2">
                      <label htmlFor="page-reg-name" className="block font-bold text-slate-800 mb-1.5">
                        සම්පූර්ණ නම *
                      </label>
                      <input
                        id="page-reg-name"
                        name="name"
                        type="text"
                        autoComplete="name"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="ඔබගේ නම"
                        className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#092B63]/20 focus:border-[#092B63]"
                      />
                    </div>

                    <div>
                      <label htmlFor="page-reg-nic" className="block font-bold text-slate-800 mb-1.5">
                        NIC අංකය (Username) *
                      </label>
                      <input
                        id="page-reg-nic"
                        name="username"
                        type="text"
                        autoComplete="username"
                        autoCapitalize="characters"
                        spellCheck={false}
                        required
                        value={nic}
                        onChange={(e) => setNic(e.target.value)}
                        placeholder="199812345678 / 981234567V"
                        className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#092B63]/20 focus:border-[#092B63]"
                      />
                    </div>

                    <div>
                      <label htmlFor="page-reg-whatsapp" className="block font-bold text-slate-800 mb-1.5">
                        WhatsApp අංකය (Password) *
                      </label>
                      <input
                        id="page-reg-whatsapp"
                        name="tel"
                        type="tel"
                        autoComplete="tel"
                        inputMode="tel"
                        required
                        value={whatsapp}
                        onChange={(e) => setWhatsapp(e.target.value)}
                        placeholder="07XXXXXXXX"
                        className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#092B63]/20 focus:border-[#092B63]"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label htmlFor="page-reg-email" className="block font-bold text-slate-800 mb-1.5">
                        Email ලිපිනය (විකල්ප)
                      </label>
                      <input
                        id="page-reg-email"
                        name="email"
                        type="email"
                        autoComplete="email"
                        inputMode="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="name@gmail.com"
                        className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#092B63]/20 focus:border-[#092B63]"
                      />
                    </div>
                  </div>

                  <div className="bg-amber-50 border border-amber-200 p-4 rounded-2xl text-xs text-amber-950 leading-relaxed space-y-2">
                    <div className="font-extrabold">Admin අනුමැතිය හා පැකේජ සක්‍රිය කිරීම:</div>
                    <p>
                      ලියාපදිංචි වූ පසු Admin විසින් ඔබගේ ගිණුම සක්‍රිය කළ විට අධ්‍යයන පහසුකම් විවෘත වේ. Silver, Gold හෝ Premium පැකේජයක් මිලදී ගැනීමට කෙලින්ම ගෙවීම් පිටුවට පිවිසිය හැක.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCheckoutPackage('premium');
                        setActiveView('checkout');
                      }}
                      className="min-h-[38px] text-xs font-extrabold text-white bg-[#092B63] px-3.5 py-2 rounded-xl hover:bg-[#164B9B] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <span>පැකේජ මිලදී ගැනීම් පිටුවට</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full min-h-[48px] py-3 px-5 rounded-xl text-sm font-extrabold text-white bg-[#092B63] hover:bg-[#164B9B] disabled:opacity-60 shadow-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>සුරකිමින් පවතී...</span>
                      </>
                    ) : (
                      <>
                        <UserPlus className="w-4 h-4" />
                        <span>Free ගිණුම සාදන්න</span>
                      </>
                    )}
                  </button>

                  <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                    <span>දැනටමත් ගිණුමක් තිබේද?</span>
                    <button
                      type="button"
                      onClick={() => handleSwitchMode('login')}
                      className="font-extrabold text-[#092B63] hover:underline cursor-pointer"
                    >
                      Login පිටුවට යන්න →
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
