import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { LecturerWithdrawalStatus } from '../types';
import {
  formatLkrCurrency,
  getNameInitials,
  getSafeMediaImageUrl,
  getSafeYouTubeEmbedUrl,
} from '../utils/lecturerUtils';
import { parsePayHereLinkOrCode } from '../utils/payhereUtils';
import { getLegalPolicyDocument, type LegalPolicyKey } from '../data/legalPoliciesData';
import { sanitizeMobileAuthInput, sanitizeMobilePasswordInput } from '../utils/persistentSession';
import {
  ArrowDownToLine,
  ArrowLeft,
  Bell,
  BookOpen,
  Building,
  Check,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  FileText,
  GraduationCap,
  LayoutDashboard,
  Lock,
  LogIn,
  LogOut,
  PlayCircle,
  RefreshCw,
  ShieldCheck,
  Upload,
  UserCheck,
  UserPlus,
  Users,
  Video,
  Wallet,
  X,
} from 'lucide-react';

const WITHDRAWAL_STEPS: { key: LecturerWithdrawalStatus; label: string }[] = [
  { key: 'requested', label: 'Requested' },
  { key: 'accepted', label: 'Accepted' },
  { key: 'checking', label: 'Checking' },
  { key: 'pending_bank', label: 'Pending Bank' },
  { key: 'completed', label: 'Completed' },
];

export const LecturerPortalPage: React.FC = () => {
  const {
    activeView,
    setActiveView,
    isLecturerLoggedIn,
    loggedInLecturerId,
    loginLecturer,
    logoutLecturer,
    registerLecturer,
    fetchLecturerDashboard,
    requestLecturerWithdrawal,
    markLecturerNotificationsRead,
    legalPolicies,
    refreshData,
    ensureAdminSectionLoaded,
  } = useApp();

  const [authTab, setAuthTab] = useState<'login' | 'register'>(() =>
    activeView === 'lecturer_register' ? 'register' : 'login'
  );
  const [loginEmail, setLoginEmail] = useState('');
  const [loginNic, setLoginNic] = useState('');
  const [showNic, setShowNic] = useState(false);
  const [authError, setAuthError] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  // Registration Form State
  const [regName, setRegName] = useState('');
  const [regNic, setRegNic] = useState('');
  const [regWhatsapp, setRegWhatsapp] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhotoUrl, setRegPhotoUrl] = useState('');
  const [regPhotoDataUrl, setRegPhotoDataUrl] = useState('');
  const [regPhotoError, setRegPhotoError] = useState('');
  const [regBio, setRegBio] = useState('');
  const [regBankName, setRegBankName] = useState('');
  const [regBankBranch, setRegBankBranch] = useState('');
  const [regBankHolder, setRegBankHolder] = useState('');
  const [regBankAccNo, setRegBankAccNo] = useState('');
  const [regTermsAccepted, setRegTermsAccepted] = useState(false);
  const [regPrivacyAccepted, setRegPrivacyAccepted] = useState(false);
  const [legalPreviewKey, setLegalPreviewKey] = useState<'lecturer_terms' | 'lecturer_privacy' | null>(null);
  const [regSuccess, setRegSuccess] = useState(false);
  const [isRegistering, setIsRegistering] = useState(false);

  // Dashboard Tabs & Modals
  const [dashTab, setDashTab] = useState<'overview' | 'courses' | 'sales' | 'withdrawals' | 'notifications'>('overview');
  const [confirmWithdrawOpen, setConfirmWithdrawOpen] = useState(false);
  const [isRequestingWithdraw, setIsRequestingWithdraw] = useState(false);
  const [previewEmbedUrl, setPreviewEmbedUrl] = useState<string | null>(null);
  const [previewTitle, setPreviewTitle] = useState('');

  useEffect(() => {
    if (activeView === 'lecturer_register') {
      setAuthTab('register');
    } else if (activeView === 'lecturer') {
      setAuthTab('login');
    }
  }, [activeView]);

  useEffect(() => {
    if (isLecturerLoggedIn) {
      void ensureAdminSectionLoaded('lecturers');
    }
  }, [isLecturerLoggedIn, loggedInLecturerId, ensureAdminSectionLoaded]);

  const dashboard = useMemo(
    () => (isLecturerLoggedIn ? fetchLecturerDashboard() : null),
    [fetchLecturerDashboard, isLecturerLoggedIn]
  );

  const lecturer = dashboard?.lecturer || null;
  const unreadNotifsCount = useMemo(
    () => (dashboard?.notifications || []).filter((n) => !n.isRead).length,
    [dashboard?.notifications]
  );

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    const cleanUser = sanitizeMobileAuthInput(loginEmail);
    const cleanPass = sanitizeMobilePasswordInput(loginNic);
    if (!cleanUser || !cleanPass) {
      setAuthError('Please enter both your Username and Password.');
      return;
    }
    setIsLoggingIn(true);
    const res = await loginLecturer(cleanUser, cleanPass);
    setIsLoggingIn(false);
    if (!res.success) {
      setAuthError(res.error || 'Sign-in failed. Please check your credentials.');
    }
  };

  const handlePhotoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setRegPhotoError('');
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setRegPhotoError('Please choose a valid image file (JPG, PNG, or WebP).');
      return;
    }
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const maxSide = 480;
        let { width, height } = img;
        if (width > maxSide || height > maxSide) {
          const ratio = Math.min(maxSide / width, maxSide / height);
          width = Math.max(1, Math.round(width * ratio));
          height = Math.max(1, Math.round(height * ratio));
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          setRegPhotoError('Could not process the selected image.');
          URL.revokeObjectURL(objectUrl);
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL('image/jpeg', 0.85);
        setRegPhotoDataUrl(compressed);
        setRegPhotoUrl('');
        URL.revokeObjectURL(objectUrl);
      } catch {
        URL.revokeObjectURL(objectUrl);
        setRegPhotoError('Failed to process the uploaded photo.');
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      setRegPhotoError('Unable to read the selected image file.');
    };
    img.src = objectUrl;
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (!regTermsAccepted || !regPrivacyAccepted) {
      setAuthError('Please read and accept both the Lecturer Terms & Conditions and the Lecturer Privacy Policy to continue.');
      return;
    }
    setIsRegistering(true);
    const res = await registerLecturer({
      fullName: regName,
      nicNumber: regNic,
      whatsapp: regWhatsapp,
      email: regEmail,
      photoDataUrl: regPhotoDataUrl || undefined,
      photoUrl: regPhotoUrl || undefined,
      bio: regBio,
      bankName: regBankName,
      bankBranch: regBankBranch,
      bankAccountHolder: regBankHolder,
      bankAccountNumber: regBankAccNo,
      termsAccepted: regTermsAccepted,
      privacyAccepted: regPrivacyAccepted,
    });
    setIsRegistering(false);
    if (!res.success) {
      setAuthError(res.error || 'Registration failed.');
      return;
    }
    setRegSuccess(true);
  };

  const handleConfirmWithdraw = async () => {
    setIsRequestingWithdraw(true);
    const res = await requestLecturerWithdrawal();
    setIsRequestingWithdraw(false);
    if (res.success) {
      setConfirmWithdrawOpen(false);
      setDashTab('withdrawals');
    } else {
      setAuthError(res.error || 'Withdrawal request failed.');
    }
  };

  // ==================== UNAUTHENTICATED VIEW (/lecturer & /lecturer/register) ====================
  if (!isLecturerLoggedIn || !dashboard || !lecturer) {
    const safeRegPhoto = getSafeMediaImageUrl(regPhotoDataUrl || regPhotoUrl);
    const previewPolicyDoc = legalPreviewKey
      ? getLegalPolicyDocument(legalPreviewKey as LegalPolicyKey, 'en', legalPolicies)
      : null;
    return (
      <div className="min-h-screen bg-slate-50 py-10 px-4 sm:px-6 lg:px-8">
        <div className="max-w-xl mx-auto space-y-6">
          <div className="text-center space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-blue-100 text-[#092B63] text-xs font-extrabold uppercase tracking-wider">
              <GraduationCap className="w-4 h-4" />
              <span>EPS Sri Lanka · Lecturer Portal</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900">
              Korean Language Lecturer Portal
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 max-w-md mx-auto">
              Manage your published video courses, track student enrollments, monitor earnings, and request bank payouts in real time.
            </p>
            <div>
              <button
                type="button"
                onClick={() => setActiveView('lecturer_promo')}
                className="text-xs font-extrabold text-[#092B63] hover:underline underline-offset-4 cursor-pointer"
              >
                කථිකාචාර්ය ප්‍රතිලාභ, කොමිස් හා විස්තර බලන්න (Lecturer Guide) →
              </button>
            </div>
          </div>

          <div className="bg-white rounded-3xl border border-slate-200 shadow-lg overflow-hidden">
            <div className="grid grid-cols-2 border-b border-slate-200 bg-slate-50 p-1.5 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setAuthTab('login');
                  setAuthError('');
                  setRegSuccess(false);
                  if (activeView !== 'lecturer') setActiveView('lecturer');
                }}
                className={`py-2.5 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  authTab === 'login'
                    ? 'bg-[#092B63] text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-200/70'
                }`}
              >
                <LogIn className="w-4 h-4" />
                <span>Lecturer Sign In</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthTab('register');
                  setAuthError('');
                  if (activeView !== 'lecturer_register') setActiveView('lecturer_register');
                }}
                className={`py-2.5 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  authTab === 'register'
                    ? 'bg-[#092B63] text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-200/70'
                }`}
              >
                <UserPlus className="w-4 h-4" />
                <span>New Lecturer Registration</span>
              </button>
            </div>

            {authTab === 'login' ? (
              <form onSubmit={handleLoginSubmit} noValidate className="p-6 sm:p-8 space-y-4">
                {authError && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">
                    {authError}
                  </div>
                )}

                <div>
                  <label htmlFor="lecturer-username" className="block text-xs font-bold text-slate-700 mb-1.5">
                    Username *
                  </label>
                  <div className="relative">
                    <UserCheck className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                    <input
                      id="lecturer-username"
                      name="username"
                      type="text"
                      autoComplete="username"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      required
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="Username"
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#092B63]/20 focus:border-[#092B63]"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="lecturer-password" className="block text-xs font-bold text-slate-700 mb-1.5">
                    Password *
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                    <input
                      id="lecturer-password"
                      name="password"
                      type={showNic ? 'text' : 'password'}
                      autoComplete="current-password"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      required
                      value={loginNic}
                      onChange={(e) => setLoginNic(e.target.value)}
                      placeholder="Password"
                      className="w-full pl-10 pr-11 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#092B63]/20 focus:border-[#092B63]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNic((v) => !v)}
                      className="absolute right-3 top-2.5 p-1 text-slate-500 hover:text-slate-800 cursor-pointer"
                      aria-label={showNic ? 'Hide password' : 'Show password'}
                      tabIndex={-1}
                    >
                      {showNic ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoggingIn}
                  className="w-full py-3 rounded-xl bg-[#092B63] hover:bg-[#164B9B] disabled:opacity-60 text-white font-black text-sm flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <LogIn className="w-4 h-4" />
                  <span>{isLoggingIn ? 'Signing in...' : 'Sign In to Lecturer Dashboard'}</span>
                </button>
              </form>
            ) : regSuccess ? (
              <div className="p-8 text-center space-y-4">
                <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 mx-auto flex items-center justify-center">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <h2 className="text-lg font-black text-slate-900">
                  Registration Request Submitted!
                </h2>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Once the Admin team reviews and approves your lecturer account, you can sign in here with your credentials.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab('login');
                    setRegSuccess(false);
                    setActiveView('lecturer');
                  }}
                  className="px-5 py-2.5 rounded-xl bg-[#092B63] text-white text-xs font-bold cursor-pointer"
                >
                  Go to Sign In
                </button>
              </div>
            ) : (
              <form onSubmit={handleRegisterSubmit} className="p-6 sm:p-8 space-y-4 text-xs">
                {authError && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 font-bold text-rose-700">
                    {authError}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Full Name *</label>
                    <input
                      type="text"
                      required
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      placeholder="e.g., Kasun Perera"
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-300"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">NIC Number (Login Password) *</label>
                    <input
                      type="text"
                      required
                      value={regNic}
                      onChange={(e) => setRegNic(e.target.value)}
                      placeholder="199212345678"
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-300"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Email Address (Login Username) *</label>
                    <input
                      type="email"
                      required
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      placeholder="teacher@gmail.com"
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-300"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">WhatsApp Number *</label>
                    <input
                      type="text"
                      required
                      value={regWhatsapp}
                      onChange={(e) => setRegWhatsapp(e.target.value)}
                      placeholder="0771234567"
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-300"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1.5">
                    Upload Profile Photo (Optional)
                  </label>
                  <div className="flex flex-col sm:flex-row sm:items-center gap-3 p-3 rounded-xl border border-slate-200 bg-slate-50">
                    {safeRegPhoto ? (
                      <img
                        src={safeRegPhoto}
                        alt={regName || 'Lecturer preview'}
                        className="w-14 h-14 rounded-xl object-cover border border-slate-300 shrink-0"
                      />
                    ) : (
                      <div className="w-14 h-14 rounded-xl bg-blue-100 text-[#092B63] font-black text-base flex items-center justify-center shrink-0">
                        {getNameInitials(regName)}
                      </div>
                    )}
                    <div className="flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#092B63] hover:bg-[#164B9B] text-white font-bold cursor-pointer transition-colors">
                          <Upload className="w-3.5 h-3.5" />
                          <span>{regPhotoDataUrl ? 'Change Photo' : 'Choose Photo'}</span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handlePhotoFileChange}
                            className="sr-only"
                          />
                        </label>
                        {regPhotoDataUrl && (
                          <button
                            type="button"
                            onClick={() => {
                              setRegPhotoDataUrl('');
                              setRegPhotoError('');
                            }}
                            className="px-3 py-2 rounded-lg bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 font-bold cursor-pointer"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500">
                        {regPhotoDataUrl
                          ? 'Photo uploaded and ready for submission.'
                          : 'Upload a clear portrait photo (JPG, PNG, WebP).'}
                      </p>
                      {regPhotoError && (
                        <p className="text-[11px] font-bold text-rose-700">{regPhotoError}</p>
                      )}
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Qualifications &amp; Short Bio</label>
                  <textarea
                    rows={2}
                    value={regBio}
                    onChange={(e) => setRegBio(e.target.value)}
                    placeholder="8+ years of EPS-TOPIK Korean teaching experience..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>

                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="font-extrabold text-slate-800 flex items-center gap-1.5">
                    <Building className="w-4 h-4 text-[#092B63]" />
                    <span>Bank Account Details for Payouts</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      required
                      value={regBankName}
                      onChange={(e) => setRegBankName(e.target.value)}
                      placeholder="Bank Name (e.g., Commercial Bank) *"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                    />
                    <input
                      type="text"
                      required
                      value={regBankBranch}
                      onChange={(e) => setRegBankBranch(e.target.value)}
                      placeholder="Branch *"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                    />
                    <input
                      type="text"
                      required
                      value={regBankHolder}
                      onChange={(e) => setRegBankHolder(e.target.value)}
                      placeholder="Account Holder Name *"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                    />
                    <input
                      type="text"
                      required
                      value={regBankAccNo}
                      onChange={(e) => setRegBankAccNo(e.target.value)}
                      placeholder="Account Number *"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-mono"
                    />
                  </div>
                </div>

                {/* Mandatory Lecturer Legal Agreements */}
                <div className="p-3.5 rounded-2xl bg-blue-50/70 border border-blue-200 space-y-2.5">
                  <div className="font-extrabold text-[#092B63] flex items-center gap-1.5">
                    <FileText className="w-4 h-4" />
                    <span>Lecturer Legal Agreements *</span>
                  </div>

                  <label className="flex items-start gap-2.5 cursor-pointer text-slate-800 leading-relaxed">
                    <input
                      type="checkbox"
                      checked={regTermsAccepted}
                      onChange={(e) => setRegTermsAccepted(e.target.checked)}
                      className="mt-0.5 rounded border-slate-300"
                    />
                    <span>
                      I have read and agree to the{' '}
                      <button
                        type="button"
                        onClick={() => setLegalPreviewKey('lecturer_terms')}
                        className="font-bold text-[#092B63] underline hover:text-[#164B9B] cursor-pointer"
                      >
                        Lecturer Terms &amp; Conditions
                      </button>{' '}
                      (
                      <a
                        href="/lecturer/terms"
                        onClick={(e) => {
                          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                          e.preventDefault();
                          setActiveView('lecturer_terms');
                        }}
                        className="text-[11px] font-semibold text-blue-700 hover:underline"
                      >
                        open page
                      </a>
                      ).
                    </span>
                  </label>

                  <label className="flex items-start gap-2.5 cursor-pointer text-slate-800 leading-relaxed">
                    <input
                      type="checkbox"
                      checked={regPrivacyAccepted}
                      onChange={(e) => setRegPrivacyAccepted(e.target.checked)}
                      className="mt-0.5 rounded border-slate-300"
                    />
                    <span>
                      I have read and agree to the{' '}
                      <button
                        type="button"
                        onClick={() => setLegalPreviewKey('lecturer_privacy')}
                        className="font-bold text-[#092B63] underline hover:text-[#164B9B] cursor-pointer"
                      >
                        Lecturer Privacy Policy
                      </button>{' '}
                      (
                      <a
                        href="/lecturer/privacy"
                        onClick={(e) => {
                          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                          e.preventDefault();
                          setActiveView('lecturer_privacy');
                        }}
                        className="text-[11px] font-semibold text-blue-700 hover:underline"
                      >
                        open page
                      </a>
                      ).
                    </span>
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={isRegistering}
                  className="w-full py-3 rounded-xl bg-[#092B63] hover:bg-[#164B9B] disabled:opacity-60 text-white font-black text-sm cursor-pointer transition-colors"
                >
                  {isRegistering ? 'Submitting...' : 'Submit Lecturer Registration'}
                </button>
              </form>
            )}
          </div>

          <div className="text-center">
            <button
              type="button"
              onClick={() => setActiveView('home')}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-[#092B63] cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Home</span>
            </button>
          </div>
        </div>

        {/* Clickable Legal Policy Preview Modal */}
        {previewPolicyDoc && legalPreviewKey && (
          <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="w-full max-w-2xl bg-white rounded-3xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
              <div className="bg-[#092B63] text-white p-4 sm:p-5 flex items-center justify-between gap-3">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-blue-200">
                    {previewPolicyDoc.brandTitle}
                  </div>
                  <h3 className="text-base font-black">{previewPolicyDoc.title}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setLegalPreviewKey(null)}
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
                  aria-label="Close legal policy preview"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-5 overflow-y-auto space-y-5 text-xs text-slate-700 leading-relaxed">
                <div className="text-[11px] font-semibold text-slate-500">
                  {previewPolicyDoc.effectiveDateLabel}
                </div>
                {previewPolicyDoc.sections.map((sec) => (
                  <div key={sec.id} className="space-y-2 border-b border-slate-100 pb-4 last:border-b-0">
                    <h4 className="text-sm font-black text-slate-900">{sec.heading}</h4>
                    {sec.paragraphs?.map((p, idx) => (
                      <p key={idx}>{p}</p>
                    ))}
                    {sec.bullets && sec.bullets.length > 0 && (
                      <ul className="list-disc pl-5 space-y-1">
                        {sec.bullets.map((b, bIdx) => (
                          <li key={bIdx}>{b}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
              <div className="p-4 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setLegalPreviewKey(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-bold cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (legalPreviewKey === 'lecturer_terms') setRegTermsAccepted(true);
                    if (legalPreviewKey === 'lecturer_privacy') setRegPrivacyAccepted(true);
                    setLegalPreviewKey(null);
                  }}
                  className="px-5 py-2 rounded-xl bg-[#092B63] hover:bg-[#164B9B] text-white text-xs font-black cursor-pointer"
                >
                  Accept &amp; Close
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ==================== AUTHENTICATED LECTURER DASHBOARD ====================
  const { balances, courses, sales, withdrawals, notifications, payoutSettings } = dashboard;
  const safeAvatarUrl = getSafeMediaImageUrl(lecturer.photoUrl);

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      {/* Top Portal Header */}
      <div className="bg-[#092B63] text-white border-b border-blue-900">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="flex items-center gap-4">
              {safeAvatarUrl ? (
                <img
                  src={safeAvatarUrl}
                  alt={lecturer.fullName}
                  className="w-16 h-16 rounded-2xl object-cover border-2 border-amber-300/80 shadow-md shrink-0"
                />
              ) : (
                <div className="w-16 h-16 rounded-2xl bg-amber-400 text-[#092B63] font-black text-xl flex items-center justify-center shrink-0">
                  {getNameInitials(lecturer.fullName)}
                </div>
              )}

              <div className="space-y-1">
                <div className="inline-flex items-center gap-2 text-amber-300 text-xs font-extrabold uppercase tracking-wider">
                  <GraduationCap className="w-4 h-4" />
                  <span>EPS Sri Lanka · Verified Lecturer Dashboard</span>
                </div>
                <h1 className="text-xl sm:text-3xl font-black tracking-tight">
                  Welcome, {lecturer.fullName}
                </h1>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-blue-100">
                  <span>{lecturer.email}</span>
                  <span>
                    Commission Rate:{' '}
                    <strong className="text-amber-300">{lecturer.commissionPercent}%</strong> (after {payoutSettings.payhereFeePercent}% PayHere fee on online orders)
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => void refreshData()}
                className="px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Refresh</span>
              </button>
              <button
                type="button"
                onClick={logoutLecturer}
                className="px-3.5 py-2.5 rounded-xl bg-rose-600/90 hover:bg-rose-600 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
        {/* Financial Accounting KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Main Balance + Withdraw */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between gap-3">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                <span>Available Main Balance</span>
                <Wallet className="w-4 h-4 text-[#092B63]" />
              </div>
              <div className="text-2xl font-black text-[#092B63] tabular-nums">
                {formatLkrCurrency(balances.mainBalance)}
              </div>
              {balances.mainBalance > 0 ? (
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px] space-y-1 text-slate-600 tabular-nums">
                  <div className="flex justify-between">
                    <span>Service Charge:</span>
                    <span className="font-bold text-rose-700">- {formatLkrCurrency(balances.projectedServiceFee)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Tax Deduction:</span>
                    <span className="font-bold text-rose-700">- {formatLkrCurrency(balances.projectedTaxFee)}</span>
                  </div>
                  <div className="flex justify-between pt-1 border-t border-slate-200 font-black text-emerald-700">
                    <span>Net Bank Payout:</span>
                    <span>{formatLkrCurrency(balances.projectedNetPayout)}</span>
                  </div>
                </div>
              ) : (
                <p className="text-[11px] text-slate-500">
                  Earnings from approved course and lesson sales accumulate here.
                </p>
              )}
            </div>

            {confirmWithdrawOpen ? (
              <div className="bg-blue-50 border border-blue-200 rounded-xl p-2.5 space-y-2 text-xs">
                <div className="font-bold text-[#092B63] tabular-nums">
                  Request payout of {formatLkrCurrency(balances.projectedNetPayout)} to your registered bank account?
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={isRequestingWithdraw}
                    onClick={() => void handleConfirmWithdraw()}
                    className="flex-1 py-1.5 rounded-lg bg-[#092B63] text-white font-bold cursor-pointer"
                  >
                    {isRequestingWithdraw ? 'Submitting...' : 'Confirm'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmWithdrawOpen(false)}
                    className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 font-bold cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                disabled={balances.mainBalance <= 0 || balances.projectedNetPayout <= 0 || isRequestingWithdraw}
                onClick={() => setConfirmWithdrawOpen(true)}
                className="w-full py-2.5 px-3 rounded-xl bg-[#092B63] hover:bg-[#164B9B] disabled:bg-slate-200 disabled:text-slate-500 text-white font-extrabold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <ArrowDownToLine className="w-4 h-4" />
                <span>Request Withdrawal</span>
              </button>
            )}
          </div>

          {/* Pending Withdrawals */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-1.5">
            <div className="flex items-center justify-between text-xs font-bold text-slate-500">
              <span>Pending Withdrawals</span>
              <Clock className="w-4 h-4 text-amber-600" />
            </div>
            <div className="text-2xl font-black text-amber-700 tabular-nums">
              {formatLkrCurrency(balances.pendingBalance)}
            </div>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              Amount currently under Admin review or queued for bank transfer.
            </p>
          </div>

          {/* Completed Payouts */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-1.5">
            <div className="flex items-center justify-between text-xs font-bold text-slate-500">
              <span>Completed Payouts</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="text-2xl font-black text-emerald-700 tabular-nums">
              {formatLkrCurrency(balances.completedTotal)}
            </div>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              Total net payouts successfully transferred to your bank account to date.
            </p>
          </div>

          {/* Total Sales */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-1.5">
            <div className="flex items-center justify-between text-xs font-bold text-slate-500">
              <span>Total Approved Sales</span>
              <Users className="w-4 h-4 text-indigo-600" />
            </div>
            <div className="text-2xl font-black text-slate-900 tabular-nums">
              {balances.totalSalesCount} {balances.totalSalesCount === 1 ? 'Sale' : 'Sales'}
            </div>
            <p className="text-[11px] text-slate-500 tabular-nums">
              This Month&apos;s Earnings:{' '}
              <strong className="text-slate-800">{formatLkrCurrency(balances.thisMonthEarned)}</strong>
            </p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="bg-white rounded-2xl border border-slate-200 p-1.5 flex flex-wrap gap-1.5">
          {(
            [
              { id: 'overview', label: 'Overview & Payout Terms', icon: LayoutDashboard },
              { id: 'courses', label: `My Courses & Lessons (${courses.length})`, icon: Video },
              { id: 'sales', label: `Sales History (${sales.length})`, icon: Users },
              { id: 'withdrawals', label: `Withdrawals (${withdrawals.length})`, icon: Wallet },
              {
                id: 'notifications',
                label: `Notifications${unreadNotifsCount > 0 ? ` (${unreadNotifsCount})` : ''}`,
                icon: Bell,
              },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const isActive = dashTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setDashTab(tab.id);
                  if (tab.id === 'notifications' && unreadNotifsCount > 0) {
                    void markLecturerNotificationsRead(loggedInLecturerId || undefined);
                  }
                }}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#092B63] text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* TAB 1: OVERVIEW */}
        {dashTab === 'overview' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <h3 className="font-black text-sm text-[#092B63] flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>Revenue Calculation &amp; Fee Policy</span>
              </h3>
              <div className="grid grid-cols-2 gap-3 bg-slate-50 border border-slate-200 rounded-xl p-4">
                <div>
                  <span className="text-[11px] text-slate-500 block">Your Commission Share</span>
                  <span className="font-black text-emerald-700 text-base">
                    {lecturer.commissionPercent}%
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500 block">PayHere Gateway Fee</span>
                  <span className="font-black text-slate-900 text-base">
                    {payoutSettings.payhereFeePercent}% (PayHere only)
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500 block">Withdrawal Service Charge</span>
                  <span className="font-bold text-slate-800">
                    {payoutSettings.serviceFeeType === 'percentage'
                      ? `${payoutSettings.serviceFeeValue}%`
                      : formatLkrCurrency(payoutSettings.serviceFeeValue)}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500 block">Tax Deduction</span>
                  <span className="font-bold text-slate-800">
                    {payoutSettings.taxType === 'percentage'
                      ? `${payoutSettings.taxValue}%`
                      : formatLkrCurrency(payoutSettings.taxValue)}
                  </span>
                </div>
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                When a student purchases a course or single lesson via PayHere, the {payoutSettings.payhereFeePercent}% PayHere processing fee is deducted first, and upon Admin approval, your {lecturer.commissionPercent}% share of the net amount is credited to your Main Balance. Admin-configured Service Charge and Tax apply only when requesting a bank withdrawal.
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <h3 className="font-black text-sm text-[#092B63] flex items-center gap-2">
                <Building className="w-4 h-4 text-indigo-600" />
                <span>Registered Bank Account Details</span>
              </h3>
              <div className="grid grid-cols-2 gap-3 bg-slate-50 border border-slate-200 rounded-xl p-4">
                <div>
                  <span className="text-[11px] text-slate-500 block">Bank Name</span>
                  <span className="font-bold text-slate-900">{lecturer.bankName}</span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500 block">Branch</span>
                  <span className="font-bold text-slate-900">{lecturer.bankBranch}</span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500 block">Account Holder</span>
                  <span className="font-bold text-slate-900">{lecturer.bankAccountHolder}</span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500 block">Account Number</span>
                  <span className="font-mono font-black text-slate-900">{lecturer.bankAccountNumber}</span>
                </div>
              </div>
              {lecturer.bio && (
                <div className="text-[11px] text-slate-600 bg-blue-50/50 border border-blue-100 rounded-xl p-3">
                  <strong className="text-[#092B63] block mb-0.5">Bio &amp; Qualifications:</strong>
                  {lecturer.bio}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: MY COURSES & LESSONS (LIVE READ-ONLY FROM ADMIN) */}
        {dashTab === 'courses' && (
          <div className="space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-black text-slate-900">
                  Courses &amp; Lessons Published for Your Account ({courses.length})
                </h3>
                <p className="text-xs text-slate-500">
                  Any course, pricing, or lesson updates made in the Admin Panel reflect here in real time.
                </p>
              </div>
            </div>

            {courses.length === 0 ? (
              <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center text-xs text-slate-500">
                No video courses have been assigned to your lecturer account yet.
              </div>
            ) : (
              courses.map((course) => {
                const phInfo = course.payhereCode || course.payhereUrl
                  ? parsePayHereLinkOrCode(course.payhereCode || course.payhereUrl || '')
                  : null;
                return (
                  <div key={course.id} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="text-base font-black text-slate-900">{course.title}</h4>
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase ${
                              course.isActive
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-slate-200 text-slate-700'
                            }`}
                          >
                            {course.isActive ? 'Published' : 'Draft'}
                          </span>
                        </div>
                        {course.koreanTitle && (
                          <p className="text-xs font-semibold text-indigo-700 mt-0.5">{course.koreanTitle}</p>
                        )}
                        <p className="text-xs text-slate-600 mt-1">{course.descriptionSinhala}</p>
                      </div>
                      <div className="text-left md:text-right shrink-0 space-y-1">
                        <div className="text-[11px] font-bold text-slate-500">Full Course Price</div>
                        <div className="text-lg font-black text-[#092B63] tabular-nums">
                          {formatLkrCurrency(course.packagePrice)}
                        </div>
                        {phInfo?.payId && (
                          <div className="text-[10px] font-mono text-indigo-700">
                            PayHere ID: {phInfo.payId}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="text-xs font-extrabold text-slate-700 flex items-center gap-1.5">
                        <BookOpen className="w-4 h-4 text-[#092B63]" />
                        <span>Lessons List ({course.lessons.length})</span>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        {course.lessons.map((lesson) => {
                          const embed = getSafeYouTubeEmbedUrl(lesson.youtubeUrl);
                          return (
                            <div
                              key={lesson.id}
                              className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3 text-xs"
                            >
                              <div className="min-w-0">
                                <div className="font-bold text-slate-900 truncate">
                                  #{String(lesson.lessonNumber).padStart(2, '0')} · {lesson.title}
                                </div>
                                <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-2 mt-0.5">
                                  <span className="font-bold text-[#092B63]">
                                    Single Price: {formatLkrCurrency(lesson.price)}
                                  </span>
                                  {lesson.durationText && <span>· {lesson.durationText}</span>}
                                  {lesson.isFreePreview && (
                                    <span className="px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                                      Free Preview
                                    </span>
                                  )}
                                </div>
                              </div>
                              {embed && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setPreviewEmbedUrl(embed);
                                    setPreviewTitle(lesson.title);
                                  }}
                                  className="px-2.5 py-1.5 rounded-lg bg-[#092B63] text-white text-[11px] font-bold flex items-center gap-1 shrink-0 cursor-pointer"
                                >
                                  <PlayCircle className="w-3.5 h-3.5" />
                                  <span>Preview</span>
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* TAB 3: SALES HISTORY */}
        {dashTab === 'sales' && (
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-slate-100">
              <h3 className="text-sm font-black text-slate-900">
                Student Purchases &amp; Earnings Report ({sales.length})
              </h3>
              <p className="text-xs text-slate-500">
                Purchased course/lesson, student name, timestamp, gateway fee breakdown, and your net credited earnings.
              </p>
            </div>
            {sales.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500">
                No course or lesson sales have been recorded yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-extrabold uppercase text-[10px]">
                    <tr>
                      <th className="px-4 py-3">Course / Lesson</th>
                      <th className="px-4 py-3">Student Name</th>
                      <th className="px-4 py-3">Date &amp; Time</th>
                      <th className="px-4 py-3">Method</th>
                      <th className="px-4 py-3 text-right">Paid Amount</th>
                      <th className="px-4 py-3 text-right">Gateway Fee</th>
                      <th className="px-4 py-3 text-right">Your Net Earning</th>
                      <th className="px-4 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {sales.map((s) => (
                      <tr key={s.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <div className="font-bold text-slate-900">{s.courseTitle}</div>
                          <div className="text-[11px] text-slate-500">
                            {s.purchaseScope === 'year_package'
                              ? 'Complete Teacher Year Package'
                              : s.purchaseScope === 'module_package' && s.moduleTitle
                              ? s.moduleTitle
                              : s.purchaseScope === 'single_lesson' && s.lessonTitle
                              ? s.lessonTitle
                              : 'Full Course Package'}
                          </div>
                        </td>
                        <td className="px-4 py-3 font-semibold text-slate-800">{s.studentName}</td>
                        <td className="px-4 py-3 text-slate-600 whitespace-nowrap tabular-nums">
                          {new Date(s.purchasedAt).toLocaleString()}
                        </td>
                        <td className="px-4 py-3 uppercase font-bold text-slate-700">{s.paymentMethod}</td>
                        <td className="px-4 py-3 text-right font-bold tabular-nums">
                          {formatLkrCurrency(s.grossAmount)}
                        </td>
                        <td className="px-4 py-3 text-right text-rose-700 font-semibold tabular-nums">
                          {s.payhereFeeAmount > 0
                            ? `- ${formatLkrCurrency(s.payhereFeeAmount)} (${s.payhereFeePercent}%)`
                            : 'LKR 0.00'}
                        </td>
                        <td className="px-4 py-3 text-right font-black text-emerald-700 tabular-nums">
                          {formatLkrCurrency(s.lecturerEarningAmount)}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase ${
                              s.status === 'approved'
                                ? 'bg-emerald-100 text-emerald-800'
                                : s.status === 'rejected'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {s.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB 4: WITHDRAWALS */}
        {dashTab === 'withdrawals' && (
          <div className="space-y-4">
            {withdrawals.length === 0 ? (
              <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center text-xs text-slate-500">
                No withdrawal requests submitted yet.
              </div>
            ) : (
              withdrawals.map((w) => {
                const activeIdx = WITHDRAWAL_STEPS.findIndex((st) => st.key === w.status);
                return (
                  <div key={w.id} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                      <div>
                        <div className="font-mono font-bold text-slate-500 text-[11px]">{w.id}</div>
                        <div className="text-lg font-black text-[#092B63] tabular-nums">
                          Net Bank Payout: {formatLkrCurrency(w.netPayoutAmount)}
                        </div>
                        <div className="text-[11px] text-slate-500 tabular-nums">
                          Gross {formatLkrCurrency(w.grossAmount)} · Service -
                          {formatLkrCurrency(w.serviceFeeAmount)} · Tax -
                          {formatLkrCurrency(w.taxAmount)} · {w.salesCount} {w.salesCount === 1 ? 'sale' : 'sales'}
                        </div>
                      </div>
                      <div className="text-right">
                        <span
                          className={`inline-block px-2.5 py-1 rounded-md text-[11px] font-black uppercase ${
                            w.status === 'completed'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-900'
                          }`}
                        >
                          {w.status.replace('_', ' ')}
                        </span>
                        <div className="text-[11px] text-slate-500 mt-1">
                          {new Date(w.requestedAt).toLocaleString()}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-5 gap-2">
                      {WITHDRAWAL_STEPS.map((st, idx) => {
                        const reached = idx <= activeIdx;
                        return (
                          <div
                            key={st.key}
                            className={`p-2 rounded-xl border text-center font-bold text-[11px] ${
                              reached
                                ? 'bg-[#092B63] text-white border-[#092B63]'
                                : 'bg-slate-50 text-slate-400 border-slate-200'
                            }`}
                          >
                            {reached && <Check className="w-3 h-3 inline mr-1" />}
                            {st.label}
                          </div>
                        );
                      })}
                    </div>

                    {w.bankReference && (
                      <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 font-bold">
                        Bank Reference: <span className="font-mono">{w.bankReference}</span>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* TAB 5: NOTIFICATIONS */}
        {dashTab === 'notifications' && (
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-black text-sm text-slate-900">Notifications</h3>
              {unreadNotifsCount > 0 && (
                <button
                  type="button"
                  onClick={() => void markLecturerNotificationsRead(loggedInLecturerId || undefined)}
                  className="text-[#092B63] font-bold hover:underline cursor-pointer"
                >
                  Mark all as read
                </button>
              )}
            </div>
            {notifications.length === 0 ? (
              <div className="py-8 text-center text-slate-500">No notifications yet.</div>
            ) : (
              notifications.map((n) => (
                <div
                  key={n.id}
                  className={`p-3.5 rounded-xl border ${
                    n.isRead ? 'bg-white border-slate-200' : 'bg-blue-50/70 border-blue-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-black text-slate-900">{n.title}</span>
                    <span className="text-[10px] text-slate-500">
                      {new Date(n.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-slate-700 mt-1 leading-relaxed">{n.message}</p>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* Video Preview Modal */}
      {previewEmbedUrl && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-4xl bg-slate-900 rounded-2xl overflow-hidden border border-white/15 shadow-2xl">
            <div className="px-4 py-3 flex items-center justify-between border-b border-white/10 text-white">
              <span className="text-sm font-black truncate">{previewTitle}</span>
              <button
                type="button"
                onClick={() => setPreviewEmbedUrl(null)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="aspect-video w-full bg-black">
              <iframe
                src={previewEmbedUrl}
                title={previewTitle}
                className="w-full h-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
