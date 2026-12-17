import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { sanitizeMobileAuthInput, sanitizeMobilePasswordInput } from '../utils/persistentSession';
import { getSeasonalSchedule } from '../utils/seasonalTheme';
import { SeasonalGreetingBanner, SeasonalSkyBackdrop } from './SeasonalDecorations';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  GraduationCap,
  IdCard,
  KeyRound,
  Loader2,
  Lock,
  LogIn,
  Mail,
  MessageCircle,
  Phone,
  User,
  UserPlus,
} from 'lucide-react';

interface AuthPageProps {
  mode: 'login' | 'register';
}

const REMEMBER_LOGIN_ID_KEY = 'eps_remembered_login_id';

const handleButtonPointerMove = (e: React.PointerEvent<HTMLElement>) => {
  const rect = e.currentTarget.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const x = ((e.clientX - rect.left) / rect.width) * 100;
  const y = ((e.clientY - rect.top) / rect.height) * 100;
  e.currentTarget.style.setProperty('--mx', `${x.toFixed(1)}%`);
  e.currentTarget.style.setProperty('--my', `${y.toFixed(1)}%`);
};

export const AuthPage: React.FC<AuthPageProps> = ({ mode }) => {
  const {
    login,
    registerStudent,
    setActiveView,
    setSelectedCheckoutPackage,
  } = useApp();

  const { heroLoginSeason } = useMemo(() => getSeasonalSchedule(), []);

  // Login state
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [showForgotPanel, setShowForgotPanel] = useState(false);

  // Register state
  const [name, setName] = useState('');
  const [nic, setNic] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [email, setEmail] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    try {
      const savedId = window.localStorage.getItem(REMEMBER_LOGIN_ID_KEY);
      if (savedId) {
        setIdentifier(savedId);
        setRememberMe(true);
      }
    } catch {
      // Ignore storage access restriction
    }
  }, []);

  const handleSwitchMode = (target: 'login' | 'register') => {
    setErrorMsg(null);
    setShowForgotPanel(false);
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
      try {
        if (rememberMe) {
          window.localStorage.setItem(REMEMBER_LOGIN_ID_KEY, cleanId);
        } else {
          window.localStorage.removeItem(REMEMBER_LOGIN_ID_KEY);
        }
      } catch {
        // Ignore storage error
      }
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
    <section
      className="relative overflow-hidden min-h-[calc(100vh-80px)] flex flex-col justify-center py-8 sm:py-12 pb-[max(4.5rem,env(safe-area-inset-bottom))]"
      style={{
        background:
          'radial-gradient(ellipse 80% 70% at 50% 18%, #102475 0%, #061044 48%, #02051E 100%)',
      }}
    >
      {/* Subtle radial glow behind card + optional seasonal winter overlay */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[540px] h-[540px] rounded-full bg-blue-600/15 blur-[110px]"
      />
      <SeasonalSkyBackdrop phase={heroLoginSeason} variant="auth" />

      <div className="relative z-10 w-full max-w-[460px] mx-auto px-4 sm:px-5 space-y-5">
        {/* Compact Top Back & Packages Navigation */}
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onPointerMove={handleButtonPointerMove}
            onClick={() => setActiveView('home')}
            className="auth-mouse-btn auth-outline-btn min-h-[40px] px-3.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.11] border border-white/15 text-xs font-semibold text-slate-200 inline-flex items-center gap-2 cursor-pointer whitespace-nowrap backdrop-blur-sm"
          >
            <ArrowLeft className="w-3.5 h-3.5 auth-btn-icon text-blue-300" />
            <span>මුල් පිටුවට ආපසු</span>
          </button>

          <button
            type="button"
            onPointerMove={handleButtonPointerMove}
            onClick={() => setActiveView('packages')}
            className="auth-mouse-btn auth-outline-btn min-h-[40px] px-3.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.11] border border-white/15 text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap backdrop-blur-sm"
          >
            <span>පැකේජ බලන්න</span>
            <ArrowRight className="w-3.5 h-3.5 auth-btn-icon text-blue-300" />
          </button>
        </div>

        {/* Optional Seasonal Strip */}
        {heroLoginSeason !== 'normal' && (
          <SeasonalGreetingBanner phase={heroLoginSeason} compact />
        )}

        {/* Centered Dark Glass Auth Card */}
        <div className="auth-card-enter bg-[#111726]/95 backdrop-blur-xl rounded-2xl border border-white/[0.09] shadow-[0_24px_70px_rgba(0,0,0,0.68)] p-6 sm:p-9 space-y-6">
          {/* Card Header with Golden Cap */}
          <div className="text-center space-y-2.5">
            <div className="w-12 h-12 rounded-2xl bg-amber-400/10 border border-amber-400/20 flex items-center justify-center mx-auto shadow-[0_6px_20px_rgba(251,191,36,0.2)]">
              <GraduationCap className="w-7 h-7 text-amber-400" strokeWidth={2.2} />
            </div>
            <div className="space-y-1">
              <h1 className="text-2xl sm:text-[28px] font-black text-white tracking-tight">
                {showForgotPanel
                  ? 'Reset Password'
                  : isLogin
                  ? 'Welcome Back'
                  : 'Create Account'}
              </h1>
              <p className="text-xs sm:text-sm text-slate-400 font-medium">
                {showForgotPanel
                  ? 'EPS Sri Lanka · Password Recovery'
                  : isLogin
                  ? 'EPS Sri Lanka · Korean Student Login'
                  : 'නව ශිෂ්‍ය ගිණුමක් සාදන්න · Free Registration'}
              </p>
            </div>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-rose-500/15 border border-rose-400/35 text-rose-200 text-xs font-semibold flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
              <span>{errorMsg}</span>
            </div>
          )}

          {showForgotPanel ? (
            <div className="space-y-4">
              <div className="rounded-xl bg-[#1B2232]/90 border border-white/10 p-4 space-y-2 text-xs sm:text-[13px] text-slate-300 leading-relaxed">
                <div className="flex items-center gap-2 font-bold text-amber-300">
                  <KeyRound className="w-4 h-4 shrink-0" />
                  <span>ඔබගේ Password එක අමතක වූවාද?</span>
                </div>
                <p>
                  නව සිසුන්ගේ ආරම්භක Password එක ලෙස ඔබ ලියාපදිංචි වූ WhatsApp අංකය භාවිතා වේ. ඔබට පිවිසීමට නොහැකි නම් පහත Support පිටුව හරහා Admin වෙත දැනුම් දී නව Password එකක් ලබාගත හැක.
                </p>
              </div>

              <button
                type="button"
                onPointerMove={handleButtonPointerMove}
                onClick={() => setActiveView('support')}
                className="auth-mouse-btn auth-primary-gradient-btn w-full min-h-[48px] py-3 px-5 rounded-xl text-sm font-bold text-white flex items-center justify-center gap-2 cursor-pointer"
              >
                <MessageCircle className="w-4 h-4 auth-btn-icon" />
                <span>Support පිටුව වෙත යන්න</span>
              </button>

              <button
                type="button"
                onPointerMove={handleButtonPointerMove}
                onClick={() => {
                  setErrorMsg(null);
                  setShowForgotPanel(false);
                }}
                className="auth-mouse-btn auth-outline-btn w-full min-h-[46px] py-2.5 px-5 rounded-xl text-sm font-bold text-slate-200 bg-white/[0.03] hover:bg-white/[0.08] border border-white/15 flex items-center justify-center gap-2 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4 auth-btn-icon" />
                <span>Back to Sign In</span>
              </button>
            </div>
          ) : isLogin ? (
            <form onSubmit={handleLoginSubmit} noValidate className="space-y-4">
              {/* Username Input */}
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="page-login-identifier"
                  name="username"
                  type="text"
                  autoComplete="username"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  required
                  aria-label="Username"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="Username"
                  className="auth-dark-input w-full min-h-[48px] pl-10 pr-4 py-3 rounded-xl border border-white/10 hover:border-white/20 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/25 text-sm placeholder:text-slate-400 transition-colors"
                />
              </div>

              {/* Password Input */}
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="page-login-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  required
                  aria-label="Password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password"
                  className="auth-dark-input w-full min-h-[48px] pl-10 pr-11 py-3 rounded-xl border border-white/10 hover:border-white/20 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/25 text-sm placeholder:text-slate-400 transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              {/* Remember me & Forgot Password row */}
              <div className="flex items-center justify-between gap-2 pt-0.5 text-xs sm:text-[13px]">
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={rememberMe}
                  onClick={() => setRememberMe((prev) => !prev)}
                  className="inline-flex items-center gap-2 text-slate-300 hover:text-white cursor-pointer select-none bg-transparent py-1"
                >
                  <span
                    className={`w-4 h-4 rounded-[5px] border flex items-center justify-center transition-colors ${
                      rememberMe
                        ? 'bg-blue-600 border-blue-500 text-white'
                        : 'bg-[#1B2232] border-white/25 text-transparent hover:border-blue-400/70'
                    }`}
                  >
                    <Check className="w-3 h-3 stroke-[3]" />
                  </span>
                  <span>Remember me</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    setShowForgotPanel(true);
                  }}
                  className="font-semibold text-[#3B82F6] hover:text-blue-400 transition-colors cursor-pointer"
                >
                  Forgot Password?
                </button>
              </div>

              {/* Primary Sign In Button (Blue-to-Crimson Gradient with Pointer Spotlight) */}
              <button
                type="submit"
                disabled={isSubmitting}
                onPointerMove={handleButtonPointerMove}
                className="auth-mouse-btn auth-primary-gradient-btn w-full min-h-[48px] py-3 px-5 rounded-xl text-sm font-bold text-white disabled:opacity-60 flex items-center justify-center gap-2.5 cursor-pointer mt-2"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>පරීක්ෂා කරමින්...</span>
                  </>
                ) : (
                  <>
                    <LogIn className="w-4 h-4 auth-btn-icon" />
                    <span>Sign In</span>
                  </>
                )}
              </button>

              {/* Divider */}
              <div className="flex items-center gap-3 pt-2">
                <div className="h-px flex-1 bg-white/10" />
                <span className="text-xs text-slate-400 font-medium whitespace-nowrap">
                  New to our platform?
                </span>
                <div className="h-px flex-1 bg-white/10" />
              </div>

              {/* Secondary Create Account Button */}
              <button
                type="button"
                onPointerMove={handleButtonPointerMove}
                onClick={() => handleSwitchMode('register')}
                className="auth-mouse-btn auth-outline-btn w-full min-h-[48px] py-3 px-5 rounded-xl text-sm font-bold text-white bg-white/[0.03] hover:bg-white/[0.08] border border-white/15 flex items-center justify-center gap-2 cursor-pointer"
              >
                <UserPlus className="w-4 h-4 auth-btn-icon text-slate-200" />
                <span>Create Account</span>
              </button>
            </form>
          ) : (
            <form onSubmit={handleRegisterSubmit} noValidate className="space-y-4">
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="page-reg-name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  required
                  aria-label="Full Name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="සම්පූර්ණ නම (Full Name) *"
                  className="auth-dark-input w-full min-h-[46px] pl-10 pr-4 py-2.5 rounded-xl border border-white/10 hover:border-white/20 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/25 text-sm placeholder:text-slate-400 transition-colors"
                />
              </div>

              <div className="relative">
                <IdCard className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="page-reg-nic"
                  name="username"
                  type="text"
                  autoComplete="username"
                  autoCapitalize="characters"
                  spellCheck={false}
                  required
                  aria-label="NIC Number (Username)"
                  value={nic}
                  onChange={(e) => setNic(e.target.value)}
                  placeholder="NIC අංකය (Username) *"
                  className="auth-dark-input w-full min-h-[46px] pl-10 pr-4 py-2.5 rounded-xl border border-white/10 hover:border-white/20 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/25 text-sm placeholder:text-slate-400 transition-colors"
                />
              </div>

              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="page-reg-whatsapp"
                  name="tel"
                  type="tel"
                  autoComplete="tel"
                  inputMode="tel"
                  required
                  aria-label="WhatsApp Number (Password)"
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  placeholder="WhatsApp අංකය (Password) *"
                  className="auth-dark-input w-full min-h-[46px] pl-10 pr-4 py-2.5 rounded-xl border border-white/10 hover:border-white/20 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/25 text-sm placeholder:text-slate-400 transition-colors"
                />
              </div>

              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="page-reg-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  inputMode="email"
                  aria-label="Email Address (Optional)"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email ලිපිනය (විකල්ප)"
                  className="auth-dark-input w-full min-h-[46px] pl-10 pr-4 py-2.5 rounded-xl border border-white/10 hover:border-white/20 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/25 text-sm placeholder:text-slate-400 transition-colors"
                />
              </div>

              <div className="bg-amber-500/10 border border-amber-400/25 p-3.5 rounded-xl text-xs text-amber-100/90 leading-relaxed space-y-2">
                <p>
                  ලියාපදිංචි වූ පසු Admin විසින් ගිණුම සක්‍රිය කළ විට අධ්‍යයන පහසුකම් විවෘත වේ. Silver, Gold හෝ Premium පැකේජ කෙලින්ම මිලදී ගත හැක.
                </p>
                <button
                  type="button"
                  onPointerMove={handleButtonPointerMove}
                  onClick={() => {
                    setSelectedCheckoutPackage('premium');
                    setActiveView('checkout');
                  }}
                  className="auth-mouse-btn auth-outline-btn min-h-[36px] text-xs font-bold text-amber-200 bg-amber-400/15 hover:bg-amber-400/25 px-3 py-1.5 rounded-lg border border-amber-300/30 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <span>පැකේජ මිලදී ගැනීම් පිටුවට</span>
                  <ArrowRight className="w-3.5 h-3.5 auth-btn-icon" />
                </button>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                onPointerMove={handleButtonPointerMove}
                className="auth-mouse-btn auth-primary-gradient-btn w-full min-h-[48px] py-3 px-5 rounded-xl text-sm font-bold text-white disabled:opacity-60 flex items-center justify-center gap-2 cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>සුරකිමින් පවතී...</span>
                  </>
                ) : (
                  <>
                    <UserPlus className="w-4 h-4 auth-btn-icon" />
                    <span>Create Free Account</span>
                  </>
                )}
              </button>

              <div className="flex items-center gap-3 pt-1">
                <div className="h-px flex-1 bg-white/10" />
                <span className="text-xs text-slate-400 font-medium whitespace-nowrap">
                  දැනටමත් ගිණුමක් තිබේද?
                </span>
                <div className="h-px flex-1 bg-white/10" />
              </div>

              <button
                type="button"
                onPointerMove={handleButtonPointerMove}
                onClick={() => handleSwitchMode('login')}
                className="auth-mouse-btn auth-outline-btn w-full min-h-[46px] py-2.5 px-5 rounded-xl text-sm font-bold text-white bg-white/[0.03] hover:bg-white/[0.08] border border-white/15 flex items-center justify-center gap-2 cursor-pointer"
              >
                <LogIn className="w-4 h-4 auth-btn-icon text-slate-200" />
                <span>Sign In</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </section>
  );
};
