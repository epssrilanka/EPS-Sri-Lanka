import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useApp } from '../context/AppContext';
import { supabase } from '../lib/supabase';
import {
  PublisherDashboardPayload,
  PublisherNotification,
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
  Eye,
  EyeOff,
  KeyRound,
  LayoutDashboard,
  Loader2,
  LogIn,
  LogOut,
  RefreshCw,
  Scale,
  ShieldCheck,
  Tag,
  UserCheck,
  Users,
  Wallet,
  X,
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
    label: 'Requested',
    stepIndex: 0,
    tone: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  accepted: {
    label: 'Accepted',
    stepIndex: 1,
    tone: 'bg-blue-50 text-blue-800 border-blue-200',
  },
  checking: {
    label: 'Checking Mode',
    stepIndex: 2,
    tone: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  },
  pending_bank: {
    label: 'Pending Bank Transfer',
    stepIndex: 3,
    tone: 'bg-purple-50 text-purple-800 border-purple-200',
  },
  completed: {
    label: 'Payment Completed',
    stepIndex: 4,
    tone: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
};

function formatDateTime(iso?: string): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString('en-US', {
      timeZone: 'Asia/Colombo',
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

function formatCurrency(amount: number): string {
  return `LKR ${Number(amount || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

const FOURTEEN_DAYS_MS = 14 * 24 * 60 * 60 * 1000;

function isNotificationWithinTwoWeeks(createdAt?: string): boolean {
  if (!createdAt) return true;
  const ts = new Date(createdAt).getTime();
  if (Number.isNaN(ts)) return true;
  return Date.now() - ts <= FOURTEEN_DAYS_MS;
}

function playWithdrawalNotificationTone(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const tones = [587.33, 880, 1046.5];
    tones.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.085);
      gain.gain.setValueAtTime(0.001, now + idx * 0.085);
      gain.gain.exponentialRampToValueAtTime(0.14, now + idx * 0.085 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.085 + 0.34);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.085);
      osc.stop(now + idx * 0.085 + 0.36);
    });
    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 1200);
  } catch {
    // Browser blocked autoplay sound cleanly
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
  const [showPassword, setShowPassword] = useState(false);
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

  // Live Top-Right Withdrawal Toast & Scroll-to-Highlight State
  const [toastNotif, setToastNotif] = useState<PublisherNotification | null>(null);
  const [toastProgressShrink, setToastProgressShrink] = useState(false);
  const [highlightedWdId, setHighlightedWdId] = useState<string | null>(null);
  const [highlightedStep, setHighlightedStep] = useState<string | null>(null);

  const seenNotifIdsRef = useRef<Set<string>>(new Set());
  const hasHydratedNotifsRef = useRef(false);
  const toastTimerRef = useRef<number | null>(null);
  const highlightTimerRef = useRef<number | null>(null);

  const triggerWithdrawalToast = useCallback((notif: PublisherNotification) => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setToastNotif(notif);
    setToastProgressShrink(false);
    playWithdrawalNotificationTone();

    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        setToastProgressShrink(true);
      });
    });

    toastTimerRef.current = window.setTimeout(() => {
      setToastNotif(null);
      setToastProgressShrink(false);
      toastTimerRef.current = null;
    }, 6000);
  }, []);

  const handleOpenWithdrawalFromNotification = useCallback(
    (notif: PublisherNotification) => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
        toastTimerRef.current = null;
      }
      setToastNotif(null);
      setToastProgressShrink(false);

      const targetWdId = notif.withdrawalId || dashboard?.withdrawals?.[0]?.id || null;
      setActiveTab('withdrawals');

      if (targetWdId) {
        setHighlightedWdId(targetWdId);
        setHighlightedStep(notif.statusStep || null);
        if (highlightTimerRef.current) {
          window.clearTimeout(highlightTimerRef.current);
        }
        highlightTimerRef.current = window.setTimeout(() => {
          setHighlightedWdId(null);
          setHighlightedStep(null);
          highlightTimerRef.current = null;
        }, 4800);
      }

      if (!notif.isRead) {
        void markPublisherNotificationsRead();
      }
    },
    [dashboard?.withdrawals, markPublisherNotificationsRead]
  );

  // Smooth scroll to highlighted withdrawal card after tab renders
  useEffect(() => {
    if (activeTab !== 'withdrawals' || !highlightedWdId) return;
    const timer = window.setTimeout(() => {
      const el = document.getElementById(`withdrawal-card-${highlightedWdId}`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 90);
    return () => window.clearTimeout(timer);
  }, [activeTab, highlightedWdId]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (highlightTimerRef.current) window.clearTimeout(highlightTimerRef.current);
    };
  }, []);

  const loadDashboard = useCallback(
    async (silent = false) => {
      if (!silent) setIsLoadingDash(true);
      const data = await fetchPublisherDashboard();
      if (data) {
        const freshNotifs = (data.notifications || []).filter((n) =>
          isNotificationWithinTwoWeeks(n.createdAt)
        );
        const sanitizedPayload: PublisherDashboardPayload = {
          ...data,
          notifications: freshNotifs,
        };

        if (!hasHydratedNotifsRef.current) {
          seenNotifIdsRef.current = new Set(freshNotifs.map((n) => n.id));
          hasHydratedNotifsRef.current = true;
        } else {
          const newWithdrawalAlerts = freshNotifs.filter(
            (n) =>
              !seenNotifIdsRef.current.has(n.id) &&
              (Boolean(n.withdrawalId) ||
                ['requested', 'accepted', 'checking', 'pending_bank', 'completed'].includes(
                  n.statusStep
                ))
          );
          freshNotifs.forEach((n) => seenNotifIdsRef.current.add(n.id));

          if (newWithdrawalAlerts.length > 0) {
            triggerWithdrawalToast(newWithdrawalAlerts[0]);
          }
        }

        setDashboard(sanitizedPayload);
      }
      if (!silent) setIsLoadingDash(false);
    },
    [fetchPublisherDashboard, triggerWithdrawalToast]
  );

  useEffect(() => {
    if (isPublisherLoggedIn) {
      void loadDashboard();
    } else {
      hasHydratedNotifsRef.current = false;
      seenNotifIdsRef.current.clear();
      setToastNotif(null);
      setHighlightedWdId(null);
      setDashboard(null);
    }
  }, [isPublisherLoggedIn, loadDashboard]);

  // Instant Real-Time Sync: non-PII live signals + table events + Broadcast + visibility/focus + 12s poll
  useEffect(() => {
    const pubId = dashboard?.publisher?.id;
    if (!isPublisherLoggedIn || !pubId) return;

    const channel = supabase
      .channel(`eps-publisher-live-${pubId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'publisher_live_signals', filter: `publisher_id=eq.${pubId}` },
        () => {
          void loadDashboard(true);
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'publisher_withdrawals', filter: `publisher_id=eq.${pubId}` },
        () => {
          void loadDashboard(true);
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'publisher_commissions', filter: `publisher_id=eq.${pubId}` },
        () => {
          void loadDashboard(true);
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'publisher_notifications', filter: `publisher_id=eq.${pubId}` },
        () => {
          void loadDashboard(true);
        }
      )
      .on('broadcast', { event: 'publisher_sync' }, () => {
        void loadDashboard(true);
      })
      .subscribe();

    const interval = window.setInterval(() => {
      void loadDashboard(true);
    }, 12000);

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void loadDashboard(true);
      }
    };
    const onFocus = () => {
      void loadDashboard(true);
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', onFocus);

    return () => {
      supabase.removeChannel(channel);
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', onFocus);
    };
  }, [dashboard?.publisher?.id, isPublisherLoggedIn, loadDashboard]);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    if (!emailInput.trim() || !nicInput.trim()) {
      setLoginError('Please enter both your Username and Password.');
      return;
    }
    setIsLoggingIn(true);
    const res = await loginPublisher(emailInput, nicInput);
    setIsLoggingIn(false);
    if (!res.success) {
      setLoginError(res.error || 'Invalid login credentials.');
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
      setNotification(res.error || 'Withdrawal request failed.');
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
      setNotification('Official Pay Sheet PDF downloaded.');
    } catch {
      setNotification('Failed to generate Pay Sheet PDF.');
    } finally {
      setDownloadingWdId(null);
    }
  };

  const pub = dashboard?.publisher;
  const bal = dashboard?.balances;
  const sales = dashboard?.sales || [];
  const withdrawals = dashboard?.withdrawals || [];
  const notifications = useMemo(
    () => (dashboard?.notifications || []).filter((n) => isNotificationWithinTwoWeeks(n.createdAt)),
    [dashboard?.notifications]
  );
  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const withdrawalStatusById = useMemo(() => {
    const map = new Map<string, PublisherWithdrawalStatus>();
    withdrawals.forEach((w) => map.set(w.id, w.status));
    return map;
  }, [withdrawals]);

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
                Official Affiliate Earnings, Promo Code Analytics &amp; Payout Dashboard for EPS Sri Lanka Partners
              </p>
            </div>

            <form onSubmit={handleLoginSubmit} noValidate className="p-6 sm:p-7 space-y-4 text-xs">
              {loginError && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 font-bold">
                  {loginError}
                </div>
              )}

              <div>
                <label htmlFor="pub-email" className="block font-bold text-slate-700 mb-1.5">
                  Username *
                </label>
                <div className="relative">
                  <UserCheck className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="pub-email"
                    name="username"
                    type="text"
                    required
                    autoComplete="username"
                    autoCapitalize="none"
                    autoCorrect="off"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="Username"
                    className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#092B63]/20 focus:border-[#092B63]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="pub-nic" className="block font-bold text-slate-700 mb-1.5">
                  Password *
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="pub-nic"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    autoCapitalize="none"
                    autoCorrect="off"
                    value={nicInput}
                    onChange={(e) => setNicInput(e.target.value)}
                    placeholder="Password"
                    className="w-full pl-9 pr-10 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#092B63]/20 focus:border-[#092B63]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 bg-transparent text-slate-600 hover:text-slate-900 p-1 cursor-pointer"
                    tabIndex={-1}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoggingIn}
                className="w-full py-3 rounded-xl bg-[#092B63] hover:bg-[#164B9B] disabled:opacity-60 text-white font-extrabold text-xs flex items-center justify-center gap-2 shadow-xs cursor-pointer transition-colors"
              >
                {isLoggingIn ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
                <span>{isLoggingIn ? 'Signing in...' : 'Sign In to Publisher Dashboard'}</span>
              </button>

              <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-3.5 text-[11px] text-slate-700 leading-relaxed flex flex-col gap-2">
                <div className="flex items-start gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#092B63] shrink-0 mt-0.5" />
                  <span>
                    New Content Creator? Apply below to receive your unique Promo Code and earn 10% commission. Accounts activate upon Admin approval.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveView('publisher_register')}
                  className="w-full py-2 rounded-lg bg-white border border-blue-300 hover:bg-blue-50 text-[#092B63] font-extrabold text-xs cursor-pointer transition-colors"
                >
                  Apply as a Content Creator (/publisher/register) &rarr;
                </button>
              </div>
            </form>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-4 text-xs font-bold text-slate-600">
            <button
              type="button"
              onClick={() => setActiveView('publisher_terms')}
              className="hover:text-[#092B63] hover:underline cursor-pointer"
            >
              Publisher Terms &amp; Conditions
            </button>
            <span className="text-slate-300">·</span>
            <button
              type="button"
              onClick={() => setActiveView('publisher_privacy')}
              className="hover:text-[#092B63] hover:underline cursor-pointer"
            >
              Publisher Privacy Policy
            </button>
            <span className="text-slate-300">·</span>
            <button
              type="button"
              onClick={() => setActiveView('home')}
              className="inline-flex items-center gap-1 hover:text-[#092B63] cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>EPS Sri Lanka Home</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ==================== AUTHENTICATED DASHBOARD ====================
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
                {pub ? `Welcome, ${pub.fullName}` : 'Publisher Dashboard'}
              </h1>
              {pub && (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-blue-100">
                  <span>{pub.email}</span>
                  <span>
                    Commission Rate:{' '}
                    <strong className="text-white">
                      {pub.commissionType === 'percentage'
                        ? `${pub.commissionValue}%`
                        : formatCurrency(pub.commissionValue)}
                    </strong>
                  </span>
                  <span>
                    Validity:{' '}
                    <strong className="text-amber-300">
                      {pub.isLifetime
                        ? 'Lifetime'
                        : pub.validUntil
                        ? `Valid until ${pub.validUntil.split('T')[0]}`
                        : 'Active'}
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
                    <div className="text-[10px] font-bold text-blue-200 uppercase">Your Promo Code</div>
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
                    <span>{copiedKey === 'promo' ? 'Copied' : 'Copy'}</span>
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
                <span>Sign Out</span>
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
            <p className="text-sm font-bold text-slate-700">Loading your partner dashboard...</p>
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
                    {formatCurrency(mainBalance)}
                  </div>
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    Available for payout. Submitting a request moves this balance to Pending Payout and resets Main Balance to LKR 0.00.
                  </p>
                </div>

                {confirmWithdrawOpen ? (
                  <div className="bg-blue-50 border border-blue-200 rounded-xl p-2.5 space-y-2 text-xs">
                    <div className="font-bold text-[#092B63] tabular-nums">
                      Confirm withdrawal of {formatCurrency(mainBalance)}?
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={isRequestingWithdrawal}
                        onClick={() => void handleWithdrawConfirmed()}
                        className="flex-1 py-1.5 rounded-lg bg-[#092B63] text-white font-bold cursor-pointer"
                      >
                        {isRequestingWithdrawal ? 'Submitting...' : 'Confirm'}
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
                  <span>Pending Payout</span>
                  <Clock className="w-4 h-4 text-amber-600" />
                </div>
                <div className="text-2xl font-black text-amber-700 tabular-nums">
                  {formatCurrency(pendingBalance)}
                </div>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Currently under Admin verification or queued for bank transfer.
                </p>
              </div>

              {/* Completed Withdrawals */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                  <span>Completed Payouts</span>
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                </div>
                <div className="text-2xl font-black text-emerald-700 tabular-nums">
                  {formatCurrency(completedTotal)}
                </div>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Total commission earnings settled directly to your registered bank account.
                </p>
              </div>

              {/* This Month Earnings & Referrals */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                  <span>This Month Earnings</span>
                  <Calendar className="w-4 h-4 text-indigo-600" />
                </div>
                <div className="text-2xl font-black text-slate-900 tabular-nums">
                  {formatCurrency(thisMonthEarned)}
                </div>
                <p className="text-[11px] text-slate-500 tabular-nums">
                  Total Enrollments: <strong className="text-slate-800">{bal?.totalReferrals ?? 0}</strong> · Lifetime:{' '}
                  <strong className="text-slate-800">{formatCurrency(lifetimeTotal)}</strong>
                </p>
              </div>
            </div>

            {/* Section Navigation Tabs */}
            <div className="bg-white rounded-2xl border border-slate-200 p-1.5 flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'overview', label: 'Overview & Charts', icon: LayoutDashboard },
                  { id: 'sales', label: `Student Enrollments (${sales.length})`, icon: Users },
                  { id: 'withdrawals', label: `Withdrawals & Pay Sheets (${withdrawals.length})`, icon: Wallet },
                  {
                    id: 'notifications',
                    label: `Notifications${unreadCount > 0 ? ` (${unreadCount})` : ''}`,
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
                        void markPublisherNotificationsRead().then(() => loadDashboard(true));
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
                      <h3 className="font-black text-sm text-[#092B63]">Promo Code &amp; Commission Terms</h3>
                      <div className="grid grid-cols-2 gap-3 bg-slate-50 border border-slate-200 rounded-xl p-4">
                        <div>
                          <span className="text-[11px] text-slate-500 block">Student Discount</span>
                          <span className="font-black text-slate-900 text-sm">
                            {pub.discountType === 'percentage'
                              ? `${pub.discountValue}%`
                              : formatCurrency(pub.discountValue)}
                          </span>
                        </div>
                        <div>
                          <span className="text-[11px] text-slate-500 block">Your Commission</span>
                          <span className="font-black text-emerald-700 text-sm">
                            {pub.commissionType === 'percentage'
                              ? `${pub.commissionValue}%`
                              : formatCurrency(pub.commissionValue)}
                          </span>
                        </div>
                        <div>
                          <span className="text-[11px] text-slate-500 block">PayHere Gateway Fee</span>
                          <span className="font-bold text-slate-800">
                            {pub.payhereFeePercent}% (PayHere Online Only · Bank/QR 0%)
                          </span>
                        </div>
                        <div>
                          <span className="text-[11px] text-slate-500 block">Service &amp; Transaction Fees</span>
                          <span className="font-bold text-slate-800">
                            Service:{' '}
                            {Number(pub.serviceFeeValue || 0) > 0
                              ? pub.serviceFeeType === 'percentage'
                                ? `${pub.serviceFeeValue}%`
                                : formatCurrency(pub.serviceFeeValue || 0)
                              : 'LKR 0.00'}{' '}
                            · Tx:{' '}
                            {Number(pub.transactionFeeValue || 0) > 0
                              ? pub.transactionFeeType === 'percentage'
                                ? `${pub.transactionFeeValue}%`
                                : formatCurrency(pub.transactionFeeValue || 0)
                              : 'LKR 0.00'}
                          </span>
                          <span className="block text-[10px] text-slate-500 mt-0.5 leading-snug">
                            Rates may change from time to time.{' '}
                            <button
                              type="button"
                              onClick={() => setActiveView('publisher_terms')}
                              className="text-[#092B63] font-bold hover:underline cursor-pointer"
                            >
                              Publisher Terms
                            </button>
                          </span>
                        </div>
                        <div className="col-span-2">
                          <span className="text-[11px] text-slate-500 block">Eligible Packages &amp; Commission Base</span>
                          <span className="font-bold text-slate-800">
                            <span className="uppercase">{(pub.allowedPackages || []).join(', ')}</span> ·{' '}
                            {pub.commissionBase === 'paid_amount'
                              ? 'Calculated on Gross Paid Amount'
                              : 'Calculated on Net Amount After Gateway, Service & Tx Fees'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                      <h3 className="font-black text-sm text-[#092B63]">Registered Payout Bank Account</h3>
                      {pub.bankAccountNumber ? (
                        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-1.5">
                          <div className="font-extrabold text-slate-900">{pub.bankName}</div>
                          <div className="text-slate-600">Branch: {pub.bankBranch || '—'}</div>
                          <div className="text-slate-700">
                            Account Holder: <strong>{pub.bankAccountHolder || pub.fullName}</strong>
                          </div>
                          <div className="font-mono font-black text-sm text-[#092B63] tabular-nums">
                            {pub.bankAccountNumber}
                          </div>
                        </div>
                      ) : (
                        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-amber-900">
                          Bank account details have not been added yet. Please provide your bank details via Partner Live Chat before requesting a payout.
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
                      Student Enrollments via Your Promo Code
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      To protect student privacy, only student display name, package tier, payment method, gateway fees, and net commission are displayed.
                    </p>
                  </div>
                </div>

                {sales.length === 0 ? (
                  <div className="p-10 text-center text-xs text-slate-500">
                    No student enrollments have been recorded under your Promo Code yet.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                        <tr>
                          <th className="py-3 px-4">Student Name</th>
                          <th className="py-3 px-4">Package</th>
                          <th className="py-3 px-4">Method</th>
                          <th className="py-3 px-4">Date &amp; Time</th>
                          <th className="py-3 px-4 text-right">Paid Amount</th>
                          <th className="py-3 px-4 text-right">PayHere Fee (4%)</th>
                          <th className="py-3 px-4 text-right">Service &amp; Tx Fees</th>
                          <th className="py-3 px-4 text-right">Net Commission</th>
                          <th className="py-3 px-4">Balance Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {sales.map((s) => {
                          const isPayHere =
                            (s.paymentMethod || '').toLowerCase() === 'payhere' ||
                            Number(s.payhereFeeAmount || 0) > 0;
                          const extraFeeAmount =
                            Number(s.serviceFeeAmount || 0) + Number(s.transactionFeeAmount || 0);
                          const wdStatus = s.withdrawalId
                            ? withdrawalStatusById.get(s.withdrawalId)
                            : undefined;
                          const isWdCompleted = wdStatus === 'completed';
                          return (
                            <tr key={s.id} className="hover:bg-slate-50/70">
                              <td className="py-3.5 px-4 font-bold text-slate-900">{s.studentName}</td>
                              <td className="py-3.5 px-4 text-slate-700">
                                {PKG_LABELS[s.packageTier] || s.packageTier}
                              </td>
                              <td className="py-3.5 px-4 whitespace-nowrap">
                                <span
                                  className={`inline-block px-2 py-0.5 rounded text-[11px] font-bold border ${
                                    isPayHere
                                      ? 'bg-indigo-50 text-indigo-800 border-indigo-200'
                                      : 'bg-slate-100 text-slate-700 border-slate-200'
                                  }`}
                                >
                                  {isPayHere ? 'PayHere Online' : 'Bank / LankaQR'}
                                </span>
                              </td>
                              <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap tabular-nums">
                                {formatDateTime(s.earnedAt)}
                              </td>
                              <td className="py-3.5 px-4 text-right font-bold text-slate-900 tabular-nums">
                                {formatCurrency(s.paidAmount)}
                              </td>
                              <td className="py-3.5 px-4 text-right text-slate-600 tabular-nums">
                                {s.payhereFeeAmount > 0
                                  ? `-${formatCurrency(s.payhereFeeAmount)}`
                                  : 'LKR 0.00'}
                              </td>
                              <td className="py-3.5 px-4 text-right text-slate-600 tabular-nums">
                                {extraFeeAmount > 0 ? (
                                  <span
                                    title={`Service Fee: ${formatCurrency(
                                      Number(s.serviceFeeAmount || 0)
                                    )} | Transaction Fee: ${formatCurrency(
                                      Number(s.transactionFeeAmount || 0)
                                    )}`}
                                  >
                                    -{formatCurrency(extraFeeAmount)}
                                  </span>
                                ) : (
                                  'LKR 0.00'
                                )}
                              </td>
                              <td className="py-3.5 px-4 text-right font-black text-emerald-700 tabular-nums">
                                +{formatCurrency(s.commissionAmount)}
                              </td>
                              <td className="py-3.5 px-4 whitespace-nowrap">
                                {isWdCompleted ? (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-extrabold bg-emerald-100 text-emerald-800 border border-emerald-300">
                                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                    <span>Withdrawal Complete</span>
                                  </span>
                                ) : s.withdrawalId ? (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                                    <Clock className="w-3 h-3 text-amber-600 shrink-0" />
                                    <span>Payout Pending</span>
                                  </span>
                                ) : (
                                  <span className="inline-block px-2.5 py-1 rounded-md text-[11px] font-bold bg-slate-100 text-slate-800 border border-slate-200">
                                    Main Balance
                                  </span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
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
                    No withdrawal requests submitted yet. You can request a payout whenever your Main Balance exceeds LKR 0.00.
                  </div>
                ) : (
                  withdrawals.map((wd) => {
                    const meta = WD_STATUS_MAP[wd.status] || WD_STATUS_MAP.requested;
                    const steps: Array<{ key: PublisherWithdrawalStatus; label: string }> = [
                      { key: 'requested', label: 'Requested' },
                      { key: 'accepted', label: 'Accepted' },
                      { key: 'checking', label: 'Checking' },
                      { key: 'pending_bank', label: 'Pending Bank' },
                      { key: 'completed', label: 'Completed' },
                    ];
                    const isHighlighted = highlightedWdId === wd.id;
                    return (
                      <div
                        key={wd.id}
                        id={`withdrawal-card-${wd.id}`}
                        className={`bg-white rounded-2xl border p-5 space-y-4 text-xs transition-all duration-500 ${
                          isHighlighted
                            ? 'ring-4 ring-amber-400/90 border-[#092B63] shadow-xl scale-[1.01] bg-amber-50/25'
                            : 'border-slate-200'
                        }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono font-bold text-slate-600">{wd.id}</span>
                              <span
                                className={`px-2.5 py-0.5 rounded-md border font-bold text-[11px] ${
                                  isHighlighted ? `${meta.tone} animate-pulse` : meta.tone
                                }`}
                              >
                                {meta.label}
                              </span>
                              {isHighlighted && (
                                <span className="px-2.5 py-0.5 rounded-md bg-amber-400 text-[#092B63] font-black text-[10px] uppercase tracking-wider animate-bounce">
                                  Updated Now
                                </span>
                              )}
                            </div>
                            <div className="text-xl font-black text-[#092B63] tabular-nums">
                              {formatCurrency(wd.amount)}
                            </div>
                            <div className="text-[11px] text-slate-500 tabular-nums">
                              Requested: {formatDateTime(wd.requestedAt)} · Included Enrollments: {wd.commissionsCount}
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
                            <span>Download Pay Sheet PDF</span>
                          </button>
                        </div>

                        {/* 5-Stage Progress Bar */}
                        <div className="grid grid-cols-5 gap-1.5 pt-1">
                          {steps.map((st, idx) => {
                            const reached = meta.stepIndex >= idx;
                            const isHighlightedStage =
                              isHighlighted &&
                              (highlightedStep === st.key ||
                                (!highlightedStep && wd.status === st.key));
                            return (
                              <div
                                key={st.key}
                                className={`space-y-1 rounded-lg p-1.5 transition-all ${
                                  isHighlightedStage ? 'bg-amber-100/80 ring-2 ring-amber-400 animate-pulse' : ''
                                }`}
                              >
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
                                  {st.label}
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
                                Settled At: <strong>{formatDateTime(wd.completedAt)}</strong>
                              </span>
                            )}
                            {wd.adminNote && <span>Admin Note: {wd.adminNote}</span>}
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
                <div className="p-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-black text-base text-[#092B63]">Notifications &amp; Account Updates</h2>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Withdrawal notifications automatically expire and clear after 14 days. Tap any payout alert to inspect it.
                    </p>
                  </div>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={() => void markPublisherNotificationsRead().then(() => loadDashboard(true))}
                      className="text-xs font-bold text-[#092B63] hover:underline cursor-pointer"
                    >
                      Mark All as Read
                    </button>
                  )}
                </div>
                {notifications.length === 0 ? (
                  <div className="p-10 text-center text-xs text-slate-500">
                    No notifications from the past 14 days.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {notifications.map((n) => {
                      const isWithdrawalAlert =
                        Boolean(n.withdrawalId) ||
                        ['requested', 'accepted', 'checking', 'pending_bank', 'completed'].includes(
                          n.statusStep
                        );
                      return (
                        <div
                          key={n.id}
                          onClick={() => {
                            if (isWithdrawalAlert) handleOpenWithdrawalFromNotification(n);
                          }}
                          className={`p-4 sm:p-5 flex items-start justify-between gap-3 text-xs transition-colors ${
                            n.isRead ? 'bg-white' : 'bg-blue-50/50'
                          } ${isWithdrawalAlert ? 'cursor-pointer hover:bg-blue-50/80' : ''}`}
                        >
                          <div className="space-y-1">
                            <div className="font-black text-slate-900 flex items-center gap-2">
                              <span>{n.title}</span>
                              {isWithdrawalAlert && (
                                <span className="text-[10px] font-bold text-[#092B63] underline">
                                  View Payout &rarr;
                                </span>
                              )}
                            </div>
                            <p className="text-slate-600 leading-relaxed">{n.message}</p>
                          </div>
                          <span className="text-[11px] text-slate-400 whitespace-nowrap tabular-nums">
                            {formatDateTime(n.createdAt)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Publisher Legal Footer Links */}
            <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
              <div className="flex items-center gap-1.5 font-semibold">
                <Scale className="w-3.5 h-3.5 text-[#092B63]" />
                <span>EPS Sri Lanka Partner Governance</span>
              </div>
              <div className="flex flex-wrap items-center gap-4 font-bold text-[#092B63]">
                <button
                  type="button"
                  onClick={() => setActiveView('publisher_terms')}
                  className="hover:underline cursor-pointer"
                >
                  Publisher Terms &amp; Conditions
                </button>
                <button
                  type="button"
                  onClick={() => setActiveView('publisher_privacy')}
                  className="hover:underline cursor-pointer"
                >
                  Publisher Privacy Policy
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Top-Right Auto-Dismissing (6s) Real-Time Withdrawal Notification Toast */}
      {toastNotif &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed top-4 right-4 z-[170] max-w-sm w-[calc(100vw-2rem)]">
            <div
              role="button"
              tabIndex={0}
              onClick={() => handleOpenWithdrawalFromNotification(toastNotif)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleOpenWithdrawalFromNotification(toastNotif);
                }
              }}
              className="w-full text-left bg-[#092B63] text-white rounded-2xl border border-amber-300/60 shadow-2xl overflow-hidden cursor-pointer hover:bg-[#0D387E] transition-colors"
            >
              <div className="p-4 flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-amber-400 text-[#092B63] flex items-center justify-center shrink-0">
                  <Bell className="w-4 h-4 animate-bounce" />
                </div>
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-black text-xs text-amber-300 leading-snug">
                      {toastNotif.title}
                    </span>
                    <button
                      type="button"
                      aria-label="Dismiss notification"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (toastTimerRef.current) {
                          window.clearTimeout(toastTimerRef.current);
                          toastTimerRef.current = null;
                        }
                        setToastNotif(null);
                      }}
                      className="text-blue-200 hover:text-white p-0.5 rounded shrink-0 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <p className="text-[11px] text-blue-100 leading-relaxed line-clamp-2">
                    {toastNotif.message}
                  </p>
                  <div className="text-[11px] font-extrabold text-amber-300 pt-0.5">
                    Tap here to view &amp; highlight payout &rarr;
                  </div>
                </div>
              </div>
              {/* 6-second auto-dismiss indicator bar */}
              <div className="h-1 bg-white/15 w-full overflow-hidden">
                <div
                  className={`h-full bg-amber-400 transition-all duration-[6000ms] ease-linear ${
                    toastProgressShrink ? 'w-0' : 'w-full'
                  }`}
                />
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
