import React, { useCallback, useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { supabase } from '../lib/supabase';
import {
  PublisherDashboardPayload,
  PublisherWithdrawal,
  PublisherWithdrawalStatus,
} from '../types';
import { PublisherEarningsChart } from './PublisherEarningsChart';
import { downloadPublisherPaySheetPdf } from '../utils/publisherPdf';
import {
  ArrowDownToLine,
  ArrowLeft,
  Bell,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  ExternalLink,
  KeyRound,
  LayoutDashboard,
  Loader2,
  LogIn,
  LogOut,
  Mail,
  RefreshCw,
  ShieldCheck,
  Tag,
  Users,
  Wallet,
} from 'lucide-react';

type PublisherTab = 'overview' | 'sales' | 'withdrawals' | 'notifications';

const PKG_LABELS: Record<string, string> = {
  silver: 'Silver Package',
  gold: 'Gold Package',
  premium: 'Premium Package',
  video_course: '60-Lesson Video Package',
};

const WD_STATUS_MAP: Record<
  PublisherWithdrawalStatus,
  { label: string; stepIndex: number; tone: string }
> = {
  requested: {
    label: 'ඉල්ලීම යොමු කර ඇත (Requested)',
    stepIndex: 0,
    tone: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  accepted: {
    label: 'පිළිගෙන ඇත (Accepted)',
    stepIndex: 1,
    tone: 'bg-blue-50 text-blue-800 border-blue-200',
  },
  checking: {
    label: 'ගිණුම් පරීක්ෂාව (Checking)',
    stepIndex: 2,
    tone: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  },
  pending_bank: {
    label: 'බැංකු ගෙවීම සූදානම් (Pending Bank Receive)',
    stepIndex: 3,
    tone: 'bg-purple-50 text-purple-800 border-purple-200',
  },
  completed: {
    label: 'මුදල් ගෙවා අවසන් (Completed)',
    stepIndex: 4,
    tone: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
};

function formatDateTime(iso?: string): string {
  if (!iso) return '-';
  try {
    return new Date(iso).toLocaleString('en-LK', {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return iso;
  }
}

export const PublisherPortalPage: React.FC = () => {
  const {
    isPublisherLoggedIn,
    loginPublisher,
    logoutPublisher,
    fetchPublisherDashboard,
    requestPublisherWithdrawal,
    markPublisherNotificationsRead,
    setActiveView,
    setNotification,
  } = useApp();

  // Login Form
  const [emailInput, setEmailInput] = useState('');
  const [nicInput, setNicInput] = useState('');
  const [loginError, setLoginError] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  // Dashboard State
  const [activeTab, setActiveTab] = useState<PublisherTab>('overview');
  const [dashboard, setDashboard] = useState<PublisherDashboardPayload | null>(null);
  const [isLoadingDash, setIsLoadingDash] = useState(false);
  const [isRequestingWithdrawal, setIsRequestingWithdrawal] = useState(false);
  const [confirmWithdrawOpen, setConfirmWithdrawOpen] = useState(false);
  const [downloadingWdId, setDownloadingWdId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<'promo' | 'link' | null>(null);

  const loadDashboard = useCallback(async () => {
    setIsLoadingDash(true);
    const data = await fetchPublisherDashboard();
    if (data) setDashboard(data);
    setIsLoadingDash(false);
  }, [fetchPublisherDashboard]);

  useEffect(() => {
    if (isPublisherLoggedIn) {
      void loadDashboard();
    } else {
      setDashboard(null);
    }
  }, [isPublisherLoggedIn, loadDashboard]);

  // Live Supabase Realtime listener for the authenticated Publisher
  useEffect(() => {
    const pubId = dashboard?.publisher?.id;
    if (!isPublisherLoggedIn || !pubId) return;

    const channel = supabase
      .channel(`eps-publisher-live-${pubId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'publisher_withdrawals', filter: `publisher_id=eq.${pubId}` },
        () => {
          void loadDashboard();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'publisher_commissions', filter: `publisher_id=eq.${pubId}` },
        () => {
          void loadDashboard();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'publisher_notifications', filter: `publisher_id=eq.${pubId}` },
        () => {
          void loadDashboard();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [dashboard?.publisher?.id, isPublisherLoggedIn, loadDashboard]);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    if (!emailInput.trim() || !nicInput.trim()) {
      setLoginError('කරුණාකර Email ලිපිනය සහ NIC අංකය (Password) ඇතුළත් කරන්න.');
      return;
    }
    setIsLoggingIn(true);
    const res = await loginPublisher(emailInput, nicInput);
    setIsLoggingIn(false);
    if (!res.success) {
      setLoginError(res.error || 'ලොගින් තොරතුරු වැරදියි.');
      return;
    }
    setNicInput('');
  };

  const handleCopyText = async (text: string, type: 'promo' | 'link') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(type);
      setTimeout(() => setCopiedKey((prev) => (prev === type ? null : prev)), 2000);
    } catch {}
  };

  const handleWithdrawConfirmed = async () => {
    setIsRequestingWithdrawal(true);
    const res = await requestPublisherWithdrawal();
    setIsRequestingWithdrawal(false);
    setConfirmWithdrawOpen(false);
    if (!res.success) {
      setNotification(res.error || 'Withdrawal ඉල්ලීම අසාර්ථකයි.');
      return;
    }
    await loadDashboard();
    setActiveTab('withdrawals');
  };

  const handleDownloadPaySheet = async (wd: PublisherWithdrawal) => {
    if (!dashboard?.publisher) return;
    setDownloadingWdId(wd.id);
    try {
      await downloadPublisherPaySheetPdf(dashboard.publisher, wd);
      setNotification('ඔබගේ Pay Sheet PDF පත බාගත විය!');
    } catch {
      setNotification('Pay Sheet PDF සැකසීමේදී දෝෂයක් ඇතිවිය.');
    } finally {
      setDownloadingWdId(null);
    }
  };

  // ==================== UNAUTHENTICATED: LOGIN SCREEN ====================
  if (!isPublisherLoggedIn) {
    return (
      <div className="min-h-[82vh] bg-slate-50 py-12 px-4 flex items-center justify-center">
        <div className="w-full max-w-md space-y-5">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-lg overflow-hidden">
            <div className="bg-[#092B63] text-white p-6 sm:p-7 text-center space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-white/15 border border-white/25 mx-auto flex items-center justify-center">
                <Tag className="w-6 h-6 text-amber-300" />
              </div>
              <h1 className="text-xl font-black tracking-tight">
                Content Creator &amp; Publisher Portal
              </h1>
              <p className="text-xs text-blue-100 leading-relaxed">
                EPS Sri Lanka ප්‍රවර්ධන හවුල්කරුවන් සඳහා වන නිල ආදායම් පාලන පුවරුව
              </p>
            </div>

            <form onSubmit={handleLoginSubmit} className="p-6 sm:p-7 space-y-4 text-xs">
              {loginError && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 font-bold">
                  {loginError}
                </div>
              )}

              <div>
                <label htmlFor="pub-email" className="block font-bold text-slate-700 mb-1.5">
                  Email ලිපිනය (Username) *
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="pub-email"
                    type="email"
                    required
                    autoComplete="username"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="creator@gmail.com"
                    className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#092B63]/20 focus:border-[#092B63]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="pub-nic" className="block font-bold text-slate-700 mb-1.5">
                  NIC අංකය (Password) *
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="pub-nic"
                    type="password"
                    required
                    autoComplete="current-password"
                    value={nicInput}
                    onChange={(e) => setNicInput(e.target.value)}
                    placeholder="ජාතික හැඳුනුම්පත් අංකය"
                    className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#092B63]/20 focus:border-[#092B63]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoggingIn}
                className="w-full py-3 rounded-xl bg-[#092B63] hover:bg-[#164B9B] disabled:opacity-60 text-white font-extrabold text-xs flex items-center justify-center gap-2 shadow-xs cursor-pointer transition-colors"
              >
                {isLoggingIn ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
                <span>{isLoggingIn ? 'පරීක්ෂා වෙමින්...' : 'Publisher Dashboard වෙත පිවිසෙන්න'}</span>
              </button>

              <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-3.5 text-[11px] text-slate-700 leading-relaxed flex flex-col gap-2">
                <div className="flex items-start gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#092B63] shrink-0 mt-0.5" />
                  <span>
                    නව Content Creator කෙනෙකු ලෙස ලියාපදිංචි වී ඔබටම Promo Code එකක් ලබාගැනීමට පහත බොත්තම ඔබන්න. Admin අනුමැතියෙන් පසු ගිණුම සක්‍රිය වේ.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveView('publisher_register')}
                  className="w-full py-2 rounded-lg bg-white border border-blue-300 hover:bg-blue-50 text-[#092B63] font-extrabold text-xs cursor-pointer transition-colors"
                >
                  නව Creator කෙනෙකු ලෙස ලියාපදිංචි වන්න (/publisher/register) &rarr;
                </button>
              </div>
            </form>
          </div>

          <div className="text-center">
            <button
              type="button"
              onClick={() => setActiveView('home')}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-[#092B63] cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>EPS Sri Lanka ප්‍රධාන වෙබ් අඩවියට</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ==================== AUTHENTICATED DASHBOARD ====================
  const pub = dashboard?.publisher;
  const bal = dashboard?.balances;
  const sales = dashboard?.sales || [];
  const withdrawals = dashboard?.withdrawals || [];
  const notifications = dashboard?.notifications || [];
  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const shareUrl =
    typeof window !== 'undefined' && pub?.promoCode
      ? `${window.location.origin}/?promo=${encodeURIComponent(pub.promoCode)}`
      : '';

  const mainBalance = bal?.mainBalance ?? 0;
  const pendingBalance = bal?.pendingBalance ?? 0;
  const completedTotal = bal?.completedTotal ?? 0;
  const thisMonthEarned = bal?.thisMonthEarned ?? 0;
  const lifetimeTotal = sales.reduce((acc, s) => acc + Number(s.commissionAmount || 0), 0);

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      {/* Top Portal Header */}
      <div className="bg-[#092B63] text-white border-b border-blue-900">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2 text-amber-300 text-xs font-extrabold uppercase tracking-wider">
                <Tag className="w-4 h-4" />
                <span>EPS Sri Lanka · Content Creator Affiliate Dashboard</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
                {pub ? `ආයුබෝවන්, ${pub.fullName}` : 'Publisher Dashboard'}
              </h1>
              {pub && (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-blue-100">
                  <span>{pub.email}</span>
                  <span>
                    කොමිස් අනුපාතය:{' '}
                    <strong className="text-white">
                      {pub.commissionType === 'percentage'
                        ? `${pub.commissionValue}%`
                        : `රු. ${pub.commissionValue.toLocaleString()}`}
                    </strong>
                  </span>
                  <span>
                    වලංගු කාලය:{' '}
                    <strong className="text-amber-300">
                      {pub.isLifetime
                        ? 'සදාකාලිකව (Lifetime)'
                        : pub.validUntil
                        ? `${pub.validUntil.split('T')[0]} දක්වා`
                        : 'සක්‍රියයි'}
                    </strong>
                  </span>
                </div>
              )}
            </div>

            {/* Promo Code Quick Copy & Actions */}
            <div className="flex flex-wrap items-center gap-2.5">
              {pub?.promoCode && (
                <div className="bg-white/10 border border-white/20 rounded-xl px-3.5 py-2 flex items-center gap-2.5">
                  <div>
                    <div className="text-[10px] font-bold text-blue-200 uppercase">ඔබගේ Promo Code</div>
                    <div className="font-mono font-black text-base text-amber-300 tracking-wider">
                      {pub.promoCode}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopyText(pub.promoCode, 'promo')}
                    className="px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                  >
                    {copiedKey === 'promo' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedKey === 'promo' ? 'Copied' : 'Code'}</span>
                  </button>
                  {shareUrl && (
                    <button
                      type="button"
                      onClick={() => void handleCopyText(shareUrl, 'link')}
                      className="px-2.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-extrabold flex items-center gap-1 cursor-pointer"
                    >
                      {copiedKey === 'link' ? <Check className="w-3.5 h-3.5" /> : <ExternalLink className="w-3.5 h-3.5" />}
                      <span>{copiedKey === 'link' ? 'Link Copied' : 'Share Link'}</span>
                    </button>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={() => void loadDashboard()}
                disabled={isLoadingDash}
                className="px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className={`w-4 h-4 ${isLoadingDash ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>

              <button
                type="button"
                onClick={logoutPublisher}
                className="px-3.5 py-2.5 rounded-xl bg-rose-600/90 hover:bg-rose-600 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>ඉවත් වන්න</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Container */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
        {isLoadingDash && !dashboard ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-3">
            <Loader2 className="w-8 h-8 text-[#092B63] animate-spin mx-auto" />
            <p className="text-sm font-bold text-slate-700">ඔබගේ ආදායම් තොරතුරු පූරණය වෙමින් පවතී...</p>
          </div>
        ) : (
          <>
            {/* Financial Accounting KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Main Account Balance + Immediate Withdraw CTA */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                    <span>Main Account Balance</span>
                    <Wallet className="w-4 h-4 text-[#092B63]" />
                  </div>
                  <div className="text-2xl font-black text-[#092B63] tabular-nums">
                    රු. {mainBalance.toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Withdraw කළ විගස 0 වී Pending වෙත මාරු වේ. නව සිසුන්ගේ කොමිස් 0 සිට එකතු වේ.
                  </p>
                </div>

                {confirmWithdrawOpen ? (
                  <div className="bg-blue-50 border border-blue-200 rounded-xl p-2.5 space-y-2 text-xs">
                    <div className="font-bold text-[#092B63] tabular-nums">
                      රු. {mainBalance.toLocaleString()} Withdraw ඉල්ලීම යවන්නද?
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={isRequestingWithdrawal}
                        onClick={() => void handleWithdrawConfirmed()}
                        className="flex-1 py-1.5 rounded-lg bg-[#092B63] text-white font-bold cursor-pointer"
                      >
                        {isRequestingWithdrawal ? 'යොමු වෙමින්...' : 'තහවුරු කරන්න'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmWithdrawOpen(false)}
                        className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 font-bold cursor-pointer"
                      >
                        නැත
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={mainBalance <= 0 || isRequestingWithdrawal}
                    onClick={() => setConfirmWithdrawOpen(true)}
                    className="w-full py-2.5 px-3 rounded-xl bg-[#092B63] hover:bg-[#164B9B] disabled:bg-slate-200 disabled:text-slate-500 text-white font-extrabold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <ArrowDownToLine className="w-4 h-4" />
                    <span>Withdraw Available Balance</span>
                  </button>
                )}
              </div>

              {/* Pending Withdrawal Balance */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                  <span>Pending Withdrawal</span>
                  <Clock className="w-4 h-4 text-amber-600" />
                </div>
                <div className="text-2xl font-black text-amber-700 tabular-nums">
                  රු. {pendingBalance.toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Admin අනුමැතිය හා බැංකු තැන්පතු ක්‍රියාවලියේ පවතින මුදල
                </p>
              </div>

              {/* Completed Withdrawals */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                  <span>මුළු ගෙවූ මුදල (Completed)</span>
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                </div>
                <div className="text-2xl font-black text-emerald-700 tabular-nums">
                  රු. {completedTotal.toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  ඔබගේ බැංකු ගිණුමට සාර්ථකව ගෙවා අවසන් කළ මුළු මුදල
                </p>
              </div>

              {/* This Month Earnings & Referrals */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                  <span>මෙම මාසයේ ආදායම</span>
                  <Calendar className="w-4 h-4 text-indigo-600" />
                </div>
                <div className="text-2xl font-black text-slate-900 tabular-nums">
                  රු. {thisMonthEarned.toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
                <p className="text-[11px] text-slate-500 tabular-nums">
                  මුළු සිසු ලියාපදිංචි: <strong className="text-slate-800">{bal?.totalReferrals ?? 0}</strong> · Lifetime:{' '}
                  <strong className="text-slate-800">රු. {lifetimeTotal.toLocaleString()}</strong>
                </p>
              </div>
            </div>

            {/* Section Navigation Tabs */}
            <div className="bg-white rounded-2xl border border-slate-200 p-1.5 flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'overview', label: 'Overview & ප්‍රස්තාරය', icon: LayoutDashboard },
                  { id: 'sales', label: `සිසු ලියාපදිංචි (${sales.length})`, icon: Users },
                  { id: 'withdrawals', label: `Withdrawals & Pay Sheets (${withdrawals.length})`, icon: Wallet },
                  {
                    id: 'notifications',
                    label: `නොටිෆිකේෂන්${unreadCount > 0 ? ` (${unreadCount})` : ''}`,
                    icon: Bell,
                  },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(tab.id);
                      if (tab.id === 'notifications' && unreadCount > 0) {
                        void markPublisherNotificationsRead();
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

            {/* ==================== TAB 1: OVERVIEW ==================== */}
            {activeTab === 'overview' && (
              <div className="space-y-6">
                <PublisherEarningsChart sales={sales} />

                {/* Creator Program Terms & Bank Snapshot */}
                {pub && (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
                    <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                      <h3 className="font-black text-sm text-[#092B63]">Promo Code &amp; කොමිස් සැකසුම්</h3>
                      <div className="grid grid-cols-2 gap-3 bg-slate-50 border border-slate-200 rounded-xl p-4">
                        <div>
                          <span className="text-[11px] text-slate-500 block">සිසුන්ට ලැබෙන වට්ටම</span>
                          <span className="font-black text-slate-900 text-sm">
                            {pub.discountType === 'percentage'
                              ? `${pub.discountValue}%`
                              : `රු. ${pub.discountValue.toLocaleString()}`}
                          </span>
                        </div>
                        <div>
                          <span className="text-[11px] text-slate-500 block">ඔබට ලැබෙන කොමිස්</span>
                          <span className="font-black text-emerald-700 text-sm">
                            {pub.commissionType === 'percentage'
                              ? `${pub.commissionValue}%`
                              : `රු. ${pub.commissionValue.toLocaleString()}`}
                          </span>
                        </div>
                        <div>
                          <span className="text-[11px] text-slate-500 block">PayHere ගාස්තු අඩු කිරීම</span>
                          <span className="font-bold text-slate-800">{pub.payhereFeePercent}% (PayHere මත පමණි)</span>
                        </div>
                        <div>
                          <span className="text-[11px] text-slate-500 block">අදාළ පැකේජ</span>
                          <span className="font-bold text-slate-800 uppercase">
                            {(pub.allowedPackages || []).join(', ')}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                      <h3 className="font-black text-sm text-[#092B63]">ලියාපදිංචි බැංකු ගිණුම් විස්තර</h3>
                      {pub.bankAccountNumber ? (
                        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-1.5">
                          <div className="font-extrabold text-slate-900">{pub.bankName}</div>
                          <div className="text-slate-600">ශාඛාව: {pub.bankBranch || '-'}</div>
                          <div className="text-slate-700">ගිණුම් හිමි නම: <strong>{pub.bankAccountHolder || pub.fullName}</strong></div>
                          <div className="font-mono font-black text-sm text-[#092B63] tabular-nums">
                            {pub.bankAccountNumber}
                          </div>
                        </div>
                      ) : (
                        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-amber-900">
                          බැංකු ගිණුම් විස්තර තවම ඇතුළත් කර නොමැත. Withdraw කිරීමට පෙර Admin වෙත ඔබගේ බැංකු විස්තර ලබාදෙන්න.
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ==================== TAB 2: STUDENT SIGNUPS (NAME ONLY) ==================== */}
            {activeTab === 'sales' && (
              <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                <div className="p-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-black text-base text-[#092B63]">
                      ඔබගේ Promo Code මගින් ලියාපදිංචි වූ සිසුන්
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      පෞද්ගලිකත්වය ආරක්ෂා කිරීම සඳහා සිසුන්ගේ නම, පැකේජය සහ ගෙවීම් ගණනය පමණක් පෙන්වනු ලැබේ.
                    </p>
                  </div>
                </div>

                {sales.length === 0 ? (
                  <div className="p-10 text-center text-xs text-slate-500">
                    තවම ඔබගේ Promo Code භාවිතයෙන් සිසුන් ලියාපදිංචි වී නොමැත.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                        <tr>
                          <th className="py-3 px-4">සිසුවාගේ නම</th>
                          <th className="py-3 px-4">පැකේජය</th>
                          <th className="py-3 px-4">දිනය හා වේලාව</th>
                          <th className="py-3 px-4 text-right">ගෙවූ මුදල</th>
                          <th className="py-3 px-4 text-right">PayHere ගාස්තු (4%)</th>
                          <th className="py-3 px-4 text-right">ඔබගේ කොමිස් මුදල</th>
                          <th className="py-3 px-4">තත්ත්වය</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {sales.map((s) => (
                          <tr key={s.id} className="hover:bg-slate-50/70">
                            <td className="py-3.5 px-4 font-bold text-slate-900">{s.studentName}</td>
                            <td className="py-3.5 px-4 text-slate-700">
                              {PKG_LABELS[s.packageTier] || s.packageTier}
                            </td>
                            <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap tabular-nums">
                              {formatDateTime(s.earnedAt)}
                            </td>
                            <td className="py-3.5 px-4 text-right font-bold text-slate-900 tabular-nums">
                              රු. {s.paidAmount.toLocaleString('en-LK', { minimumFractionDigits: 2 })}
                            </td>
                            <td className="py-3.5 px-4 text-right text-slate-600 tabular-nums">
                              {s.payhereFeeAmount > 0
                                ? `- රු. ${s.payhereFeeAmount.toLocaleString('en-LK', { minimumFractionDigits: 2 })}`
                                : 'රු. 0.00'}
                            </td>
                            <td className="py-3.5 px-4 text-right font-black text-emerald-700 tabular-nums">
                              + රු. {s.commissionAmount.toLocaleString('en-LK', { minimumFractionDigits: 2 })}
                            </td>
                            <td className="py-3.5 px-4">
                              <span
                                className={`inline-block px-2.5 py-0.5 rounded-md text-[11px] font-bold ${
                                  s.withdrawalId
                                    ? 'bg-slate-100 text-slate-700'
                                    : 'bg-emerald-50 text-emerald-800'
                                }`}
                              >
                                {s.withdrawalId ? 'Withdrawn / Pending' : 'Main Balance'}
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

            {/* ==================== TAB 3: WITHDRAWALS & PAY SHEETS ==================== */}
            {activeTab === 'withdrawals' && (
              <div className="space-y-4">
                {withdrawals.length === 0 ? (
                  <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-xs text-slate-500">
                    තවම Withdrawal ඉල්ලීම් කිසිවක් යොමු කර නොමැත. Main Balance &gt; 0 විට Withdraw කළ හැක.
                  </div>
                ) : (
                  withdrawals.map((wd) => {
                    const meta = WD_STATUS_MAP[wd.status] || WD_STATUS_MAP.requested;
                    const steps = ['Requested', 'Accepted', 'Checking', 'Pending Bank', 'Completed'];
                    return (
                      <div
                        key={wd.id}
                        className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 text-xs"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono font-bold text-slate-600">{wd.id}</span>
                              <span className={`px-2.5 py-0.5 rounded-md border font-bold text-[11px] ${meta.tone}`}>
                                {meta.label}
                              </span>
                            </div>
                            <div className="text-xl font-black text-[#092B63] tabular-nums">
                              රු. {wd.amount.toLocaleString('en-LK', { minimumFractionDigits: 2 })}
                            </div>
                            <div className="text-[11px] text-slate-500 tabular-nums">
                              ඉල්ලූ දිනය: {formatDateTime(wd.requestedAt)} · සිසු කොමිස් ගණන: {wd.commissionsCount}
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={downloadingWdId === wd.id}
                            onClick={() => void handleDownloadPaySheet(wd)}
                            className="px-4 py-2.5 rounded-xl bg-[#092B63] hover:bg-[#164B9B] disabled:opacity-60 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                          >
                            {downloadingWdId === wd.id ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <Download className="w-4 h-4" />
                            )}
                            <span>Pay Sheet PDF බාගන්න</span>
                          </button>
                        </div>

                        {/* 4-Stage Progress Bar */}
                        <div className="grid grid-cols-5 gap-1.5 pt-1">
                          {steps.map((label, idx) => {
                            const reached = meta.stepIndex >= idx;
                            return (
                              <div key={label} className="space-y-1">
                                <div
                                  className={`h-1.5 rounded-full ${
                                    reached
                                      ? wd.status === 'completed'
                                        ? 'bg-emerald-600'
                                        : 'bg-[#092B63]'
                                      : 'bg-slate-200'
                                  }`}
                                />
                                <div
                                  className={`text-[10px] font-bold truncate ${
                                    reached ? 'text-slate-900' : 'text-slate-400'
                                  }`}
                                >
                                  {label}
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        {(wd.bankReference || wd.adminNote || wd.completedAt) && (
                          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex flex-wrap gap-x-6 gap-y-1 text-[11px] text-slate-700">
                            {wd.bankReference && (
                              <span>
                                Bank Reference: <strong className="font-mono">{wd.bankReference}</strong>
                              </span>
                            )}
                            {wd.completedAt && (
                              <span className="tabular-nums">
                                ගෙවූ දිනය: <strong>{formatDateTime(wd.completedAt)}</strong>
                              </span>
                            )}
                            {wd.adminNote && <span>සටහන: {wd.adminNote}</span>}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {/* ==================== TAB 4: NOTIFICATIONS ==================== */}
            {activeTab === 'notifications' && (
              <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                <div className="p-5 border-b border-slate-200 flex items-center justify-between gap-3">
                  <h2 className="font-black text-base text-[#092B63]">නොටිෆිකේෂන් (Admin Updates)</h2>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={() => void markPublisherNotificationsRead().then(loadDashboard)}
                      className="text-xs font-bold text-[#092B63] hover:underline cursor-pointer"
                    >
                      සියල්ල කියවූ ලෙස සලකුණු කරන්න
                    </button>
                  )}
                </div>
                {notifications.length === 0 ? (
                  <div className="p-10 text-center text-xs text-slate-500">
                    තවම නොටිෆිකේෂන් නොමැත.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {notifications.map((n) => (
                      <div
                        key={n.id}
                        className={`p-4 sm:p-5 flex items-start justify-between gap-3 text-xs ${
                          n.isRead ? 'bg-white' : 'bg-blue-50/50'
                        }`}
                      >
                        <div className="space-y-1">
                          <div className="font-black text-slate-900">{n.title}</div>
                          <p className="text-slate-600 leading-relaxed">{n.message}</p>
                        </div>
                        <span className="text-[11px] text-slate-400 whitespace-nowrap tabular-nums">
                          {formatDateTime(n.createdAt)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
