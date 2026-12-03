import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import { supabase } from '../lib/supabase';
import { CheckoutPackageSelection, VIDEO_COURSE_PRICES } from '../types';
import {
  getCheckoutPackageDisplayName,
  PENDING_PAYHERE_SESSION_KEY,
  PendingPayHereCheckoutContext,
} from '../utils/payhereUtils';
import { downloadPayHereReceiptPdf, PayHereReceiptData } from '../utils/payhereReceiptPdf';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  Home,
  Loader2,
  LogIn,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import confetti from 'canvas-confetti';

type ReturnViewState = 'verifying' | 'success' | 'pending' | 'failed';

interface LivePayHereStatus {
  found: boolean;
  order_id?: string;
  payment_id?: string;
  status_code?: number;
  status_message?: string;
  method?: string;
  payhere_amount?: number;
  payhere_currency?: string;
  md5sig_verified?: boolean;
  received_at?: string;
}

export const PayHereReturnPage: React.FC = () => {
  const {
    currentUser,
    packages,
    refreshData,
    setActiveView,
    setActiveModal,
    setSelectedCheckoutPackage,
    setNotification,
  } = useApp();

  const [viewState, setViewState] = useState<ReturnViewState>('verifying');
  const [statusReason, setStatusReason] = useState<string>('');
  const [urlOrderId, setUrlOrderId] = useState('');
  const [urlPaymentId, setUrlPaymentId] = useState('');
  const [urlStatusCode, setUrlStatusCode] = useState<number | null>(null);
  const [fallbackTier, setFallbackTier] = useState<CheckoutPackageSelection>('premium');
  const [pendingContext, setPendingContext] = useState<PendingPayHereCheckoutContext | null>(null);
  const [liveStatus, setLiveStatus] = useState<LivePayHereStatus | null>(null);
  const [receiptData, setReceiptData] = useState<PayHereReceiptData | null>(null);
  const [isCheckingStatus, setIsCheckingStatus] = useState(false);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const [pollAttempt, setPollAttempt] = useState(0);

  const mountedRef = useRef(true);
  const pollTimerRef = useRef<number | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (pollTimerRef.current !== null) {
        window.clearTimeout(pollTimerRef.current);
      }
    };
  }, []);

  const getPackagePrice = useCallback(
    (tier: CheckoutPackageSelection, ctx?: PendingPayHereCheckoutContext | null): number => {
      const targetCtx = ctx ?? pendingContext;
      if (targetCtx && targetCtx.packageTier === tier && targetCtx.amount > 0) {
        return targetCtx.amount;
      }
      if (tier === 'video_course') {
        const userTier = currentUser?.packageTier || 'free';
        return VIDEO_COURSE_PRICES[userTier];
      }
      const found = packages.find((p) => p.tier === tier);
      if (found) return found.discountedPrice;
      return tier === 'silver' ? 1500 : tier === 'gold' ? 4500 : 6000;
    },
    [currentUser?.packageTier, packages, pendingContext]
  );

  const verifyPaymentOnce = useCallback(
    async (params: {
      orderId?: string;
      paymentId?: string;
      statusCode?: number | null;
      ctx?: PendingPayHereCheckoutContext | null;
      tier?: CheckoutPackageSelection;
      attempt?: number;
      allowPolling?: boolean;
    }) => {
      const targetId = (params.orderId || params.paymentId || '').trim();
      const ctx = params.ctx ?? pendingContext;
      const intentToken = (ctx?.intentToken || '').trim();
      const effectiveTier = params.tier || ctx?.packageTier || fallbackTier;
      const attemptNum = params.attempt ?? 0;

      // Immediately reject negative status codes from PayHere redirect
      if (params.statusCode !== undefined && params.statusCode !== null && params.statusCode < 0) {
        if (!mountedRef.current) return;
        setStatusReason('PayHere ගෙවීම අවලංගු කර ඇත හෝ අසාර්ථක වී ඇත.');
        setViewState('failed');
        return;
      }

      if (!targetId && !intentToken) {
        if (!mountedRef.current) return;
        setStatusReason('තහවුරු කළ PayHere ගනුදෙනු අංකයක් හමු නොවීය.');
        setViewState('failed');
        return;
      }

      if (mountedRef.current) {
        setIsCheckingStatus(true);
      }

      try {
        if (targetId) {
          const { data: statusData, error: statusErr } = await supabase.rpc('check_payhere_order_status', {
            p_order_id: targetId,
          });
          if (mountedRef.current && !statusErr && statusData && typeof statusData === 'object') {
            setLiveStatus(statusData as LivePayHereStatus);
          }
        }

        const res = await fetch('/api/payhere/verify-payment', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            orderId: params.orderId || targetId,
            paymentId: params.paymentId || '',
            statusCode: params.statusCode ?? undefined,
            intentToken,
            fullName: ctx?.fullName || currentUser?.name || '',
            whatsapp: ctx?.whatsapp || currentUser?.whatsapp || '',
            email: ctx?.email || currentUser?.email || '',
            nic: ctx?.nic || currentUser?.username || '',
            city: ctx?.city || '',
            packageTier: effectiveTier,
            amount: ctx?.amount || getPackagePrice(effectiveTier, ctx),
          }),
        });

        const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
        if (!mountedRef.current) return;

        if (data.activated === true) {
          const tierResolved = ((data.package_tier as string) || effectiveTier) as CheckoutPackageSelection;
          const amountResolved =
            typeof data.amount === 'number' && Number.isFinite(data.amount)
              ? data.amount
              : ctx?.amount || getPackagePrice(tierResolved, ctx);

          setReceiptData({
            orderId: String(data.order_id || targetId || ctx?.intentToken || ''),
            transactionId: String(data.transaction_id || params.paymentId || targetId || ''),
            studentName: (data.student_name as string) || ctx?.fullName || currentUser?.name || null,
            username: (data.username as string) || currentUser?.username || null,
            whatsapp: (data.whatsapp as string) || ctx?.whatsapp || currentUser?.whatsapp || null,
            email: (data.email as string) || ctx?.email || currentUser?.email || null,
            packageTier: tierResolved,
            packageName: getCheckoutPackageDisplayName(tierResolved),
            amount: amountResolved,
            currency: 'LKR',
            validUntil: (data.package_valid_until as string) || null,
            paidAt: (data.paid_at as string) || new Date().toISOString(),
            method: liveStatus?.method || 'PayHere Online',
            isNewStudent: Boolean(data.is_new_student),
          });

          try {
            window.sessionStorage.removeItem(PENDING_PAYHERE_SESSION_KEY);
          } catch {}
          try {
            confetti({ particleCount: 95, spread: 70, origin: { y: 0.55 } });
          } catch {}
          void refreshData();
          setViewState('success');
          setIsCheckingStatus(false);
          setNotification('PayHere ගෙවීම සාර්ථකයි! ඔබගේ පැකේජ ප්‍රවේශය ස්වයංක්‍රීයව සක්‍රිය කරන ලදී.');
          return;
        }

        if (data.failed === true || (typeof data.status_code === 'number' && data.status_code < 0)) {
          setStatusReason(
            (data.status_message as string) ||
              'PayHere ගෙවීම අසාර්ථක වී ඇත හෝ අවලංගු කර ඇත. කරුණාකර නැවත උත්සාහ කරන්න.'
          );
          setViewState('failed');
          setIsCheckingStatus(false);
          return;
        }

        const shouldRetry = Boolean(params.allowPolling) && attemptNum < 3;
        if (shouldRetry) {
          setPollAttempt(attemptNum + 1);
          setViewState('verifying');
          setIsCheckingStatus(false);
          pollTimerRef.current = window.setTimeout(() => {
            void verifyPaymentOnce({
              ...params,
              attempt: attemptNum + 1,
              allowPolling: true,
            });
          }, 2500);
          return;
        }

        if (data.pending === true) {
          setStatusReason('PayHere වෙතින් ඔබගේ ගෙවීම තවමත් පරීක්ෂා වෙමින් පවතී (Pending).');
          setViewState('pending');
          setIsCheckingStatus(false);
          return;
        }

        setStatusReason(
          'PayHere ගෙවීම තහවුරු කිරීමට නොහැකි විය. ගෙවීම සම්පූර්ණ වී නොමැති බැවින් කරුණාකර නැවත ගෙවීම සිදු කරන්න.'
        );
        setViewState('failed');
      } catch {
        if (!mountedRef.current) return;
        const shouldRetry = Boolean(params.allowPolling) && attemptNum < 2;
        if (shouldRetry) {
          setPollAttempt(attemptNum + 1);
          pollTimerRef.current = window.setTimeout(() => {
            void verifyPaymentOnce({
              ...params,
              attempt: attemptNum + 1,
              allowPolling: true,
            });
          }, 2500);
          return;
        }
        setStatusReason('සේවාදායකය සමඟ සම්බන්ධ වී ගෙවීම තහවුරු කිරීමේදී දෝෂයක් ඇතිවිය.');
        setViewState('failed');
      } finally {
        if (mountedRef.current) {
          setIsCheckingStatus(false);
        }
      }
    },
    [currentUser, fallbackTier, getPackagePrice, liveStatus?.method, pendingContext, refreshData, setNotification]
  );

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const oid = (params.get('order_id') || '').trim();
      const pid = (params.get('payment_id') || '').trim();
      const scRaw = params.get('status_code');
      const pkgParam = params.get('package') as CheckoutPackageSelection | null;

      setUrlOrderId(oid);
      setUrlPaymentId(pid);

      const parsedStatus =
        scRaw !== null && scRaw !== '' && !Number.isNaN(Number(scRaw)) ? Number(scRaw) : null;
      if (parsedStatus !== null) {
        setUrlStatusCode(parsedStatus);
      }

      let tierToUse: CheckoutPackageSelection = 'premium';
      if (
        pkgParam === 'silver' ||
        pkgParam === 'gold' ||
        pkgParam === 'premium' ||
        pkgParam === 'video_course'
      ) {
        tierToUse = pkgParam;
        setFallbackTier(pkgParam);
      }

      let parsedCtx: PendingPayHereCheckoutContext | null = null;
      const storedRaw = window.sessionStorage.getItem(PENDING_PAYHERE_SESSION_KEY);
      if (storedRaw) {
        try {
          parsedCtx = JSON.parse(storedRaw) as PendingPayHereCheckoutContext;
          setPendingContext(parsedCtx);
          if (parsedCtx.packageTier) {
            tierToUse = parsedCtx.packageTier;
            setFallbackTier(parsedCtx.packageTier);
          }
        } catch {}
      }

      if (parsedStatus !== null && parsedStatus < 0) {
        setStatusReason('PayHere ගෙවීම අවලංගු කර ඇත හෝ අසාර්ථක වී ඇත.');
        setViewState('failed');
        return;
      }

      const targetId = oid || pid;
      if (!targetId && !parsedCtx?.intentToken) {
        setStatusReason('තහවුරු කළ PayHere ගනුදෙනු විස්තර හමු නොවීය. කරුණාකර පැකේජයක් තෝරා ගෙවීම සිදු කරන්න.');
        setViewState('failed');
        return;
      }

      void verifyPaymentOnce({
        orderId: oid || pid,
        paymentId: pid,
        statusCode: parsedStatus,
        ctx: parsedCtx,
        tier: tierToUse,
        attempt: 0,
        allowPolling: true,
      });
    } catch {
      setStatusReason('ගෙවීම් විස්තර පරීක්ෂා කිරීමේදී දෝෂයක් ඇතිවිය.');
      setViewState('failed');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleDownloadPdfReceipt = async () => {
    if (!receiptData) return;
    setIsDownloadingPdf(true);
    try {
      await downloadPayHereReceiptPdf(receiptData);
      setNotification('ඔබගේ නිල PayHere ගෙවීම් රිසීට්පත (PDF) බාගත විය!');
    } catch {
      setNotification('PDF රිසීට්පත සැකසීමේදී දෝෂයක් ඇතිවිය. කරුණාකර නැවත උත්සාහ කරන්න.');
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  const handleRetryPayment = () => {
    const targetTier = pendingContext?.packageTier || fallbackTier || 'premium';
    setSelectedCheckoutPackage(targetTier);
    setActiveView('home');
    setActiveModal('checkout');
  };

  const canManualRecheck = Boolean(urlOrderId || urlPaymentId || pendingContext?.intentToken);

  return (
    <div className="min-h-[75vh] bg-slate-50 py-10 sm:py-14 px-4">
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="bg-white rounded-3xl border border-slate-200 shadow-lg overflow-hidden">
          {/* Dynamic Status Banner */}
          <div
            className={`p-6 sm:p-8 text-center space-y-4 ${
              viewState === 'failed'
                ? 'bg-gradient-to-br from-rose-700 via-red-700 to-rose-900 text-white'
                : viewState === 'success'
                ? 'bg-gradient-to-br from-emerald-700 via-emerald-800 to-teal-900 text-white'
                : viewState === 'pending'
                ? 'bg-gradient-to-br from-amber-600 to-orange-700 text-white'
                : 'bg-gradient-to-br from-[#092B63] via-[#0E3A80] to-[#164B9B] text-white'
            }`}
          >
            <div className="w-16 h-16 rounded-2xl bg-white/15 border border-white/25 mx-auto flex items-center justify-center">
              {viewState === 'failed' ? (
                <XCircle className="w-9 h-9 text-rose-200" />
              ) : viewState === 'success' ? (
                <CheckCircle2 className="w-9 h-9 text-emerald-300" />
              ) : viewState === 'pending' ? (
                <Clock className="w-9 h-9 text-amber-200" />
              ) : (
                <Loader2 className="w-9 h-9 text-blue-200 animate-spin" />
              )}
            </div>

            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-[11px] font-bold tracking-wide uppercase">
                <CreditCard className="w-3.5 h-3.5 text-amber-300" />
                <span>PayHere Online Payment Verification</span>
              </div>

              <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
                {viewState === 'verifying'
                  ? 'ඔබගේ PayHere ගෙවීම තහවුරු කරමින් පවතී...'
                  : viewState === 'success'
                  ? 'PayHere ගෙවීම සාර්ථකයි — පැකේජය ස්වයංක්‍රීයව සක්‍රිය කරන ලදී!'
                  : viewState === 'pending'
                  ? 'PayHere ගෙවීම පරීක්ෂා වෙමින් පවතී (Pending)'
                  : 'ගෙවීම සිදු කිරීමේදී දෝෂයක් ඇතිවිය (Payment Failed)'}
              </h1>

              <p className="text-xs sm:text-sm text-blue-100 max-w-lg mx-auto leading-relaxed">
                {viewState === 'verifying'
                  ? 'PayHere පද්ධතියෙන් ඔබගේ ගෙවීම ස්වයංක්‍රීයව පරීක්ෂා කරමින් සිටී. කරුණාකර තත්පර කිහිපයක් රැඳී සිටින්න.'
                  : viewState === 'success'
                  ? 'PayHere වෙතින් ඔබගේ ගෙවීම සාර්ථකව තහවුරු වූ බැවින් Admin අනුමැතියකින් තොරවම ක්ෂණිකව ප්‍රවේශය හිමි විය.'
                  : viewState === 'pending'
                  ? 'ඔබගේ ගෙවීම තවමත් PayHere වෙතින් සම්පූර්ණ ලෙස තහවුරු වී නොමැත. තහවුරු වූ වහාම පැකේජය සක්‍රිය වේ.'
                  : 'PayHere ගෙවීම අසාර්ථක වූ හෝ තහවුරු නොවූ බැවින් පැකේජ ප්‍රවේශය සක්‍රිය නොවීය. කරුණාකර නැවත ගෙවීම සිදු කරන්න.'}
              </p>
            </div>
          </div>

          <div className="p-6 sm:p-8 space-y-6">
            {/* State 1: Verifying Spinner Card */}
            {viewState === 'verifying' && (
              <div className="bg-blue-50 border border-blue-200 rounded-2xl p-6 text-center space-y-3">
                <div className="inline-flex items-center gap-2 text-[#092B63] font-black text-sm">
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>
                    PayHere ස්වයංක්‍රීය සත්‍යාපනය ක්‍රියාත්මකයි
                    {pollAttempt > 0 ? ` (පරීක්ෂාව ${pollAttempt}/3)` : ''}
                  </span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed max-w-md mx-auto">
                  ගෙවීම තහවුරු වූ වහාම ඔබගේ පැකේජය ස්වයංක්‍රීයව සක්‍රිය වී නිල PDF රිසීට්පත බාගත කිරීමට දිස්වනු ඇත.
                </p>
              </div>
            )}

            {/* State 2: Verified Success + PDF Receipt Download */}
            {viewState === 'success' && receiptData && (
              <div className="space-y-5">
                <div className="bg-emerald-50 border-2 border-emerald-300 rounded-2xl p-5 sm:p-6 space-y-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-emerald-950 font-black text-base">
                      <Sparkles className="w-5 h-5 text-emerald-600 shrink-0" />
                      <span>ස්වයංක්‍රීය ප්‍රවේශය හිමිවිය (Auto-Activated)</span>
                    </div>
                    <span className="px-3 py-1 rounded-full bg-emerald-600 text-white font-bold text-[11px]">
                      VERIFIED BY PAYHERE
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-white border border-emerald-200 rounded-xl p-4">
                    <div>
                      <span className="text-[10px] font-bold uppercase text-slate-500 block">
                        සක්‍රිය කළ පැකේජය
                      </span>
                      <span className="font-black text-slate-900 text-sm">
                        {receiptData.packageName ||
                          getCheckoutPackageDisplayName((receiptData.packageTier as CheckoutPackageSelection) || 'premium')}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold uppercase text-slate-500 block">
                        ගෙවූ මුදල
                      </span>
                      <span className="font-black text-emerald-700 text-sm tabular-nums">
                        {receiptData.amount && receiptData.amount > 0
                          ? `රු. ${receiptData.amount.toLocaleString()} (${receiptData.currency || 'LKR'})`
                          : 'Verified PayHere Order'}
                      </span>
                    </div>
                    {receiptData.orderId && (
                      <div>
                        <span className="text-[10px] font-bold uppercase text-slate-500 block">
                          Order ID
                        </span>
                        <span className="font-mono font-bold text-slate-800 break-all">
                          {receiptData.orderId}
                        </span>
                      </div>
                    )}
                    {receiptData.transactionId && (
                      <div>
                        <span className="text-[10px] font-bold uppercase text-slate-500 block">
                          PayHere Payment / Reference ID
                        </span>
                        <span className="font-mono font-bold text-slate-800 break-all">
                          {receiptData.transactionId}
                        </span>
                      </div>
                    )}
                    {receiptData.username && (
                      <div>
                        <span className="text-[10px] font-bold uppercase text-slate-500 block">
                          Login Username
                        </span>
                        <span className="font-mono font-black text-emerald-800 text-sm">
                          {receiptData.username}
                        </span>
                      </div>
                    )}
                    <div>
                      <span className="text-[10px] font-bold uppercase text-slate-500 block">
                        වලංගු කාලසීමාව
                      </span>
                      <span className="font-bold text-slate-900">
                        {receiptData.validUntil === 'unlimited'
                          ? 'සදාකාලිකව (Lifetime)'
                          : receiptData.validUntil
                          ? `${receiptData.validUntil} දක්වා`
                          : 'සක්‍රියයි (Active)'}
                      </span>
                    </div>
                  </div>

                  {receiptData.isNewStudent && receiptData.username && (
                    <p className="text-emerald-950 leading-relaxed bg-emerald-100/70 rounded-xl p-3 border border-emerald-200">
                      <strong>මුල් වරට Login වීම:</strong> ඔබගේ Username එක ලෙස ඉහත{' '}
                      <strong className="font-mono">{receiptData.username}</strong> සහ ආරම්භක Password එක ලෙස ඔබ ලබා දුන් WhatsApp අංකය භාවිතා කර Login වන්න.
                    </p>
                  )}

                  {/* Official PDF Receipt Download Button + Login/Dashboard Action */}
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <button
                      type="button"
                      disabled={isDownloadingPdf}
                      onClick={() => void handleDownloadPdfReceipt()}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#092B63] hover:bg-[#164B9B] disabled:opacity-60 text-white font-extrabold text-xs shadow-sm cursor-pointer transition-colors"
                    >
                      {isDownloadingPdf ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Download className="w-4 h-4" />
                      )}
                      <span>
                        {isDownloadingPdf
                          ? 'PDF රිසීට්පත සකසමින්...'
                          : 'ගෙවීම් රිසීට්පත (PDF) බාගන්න (Download PDF Receipt)'}
                      </span>
                    </button>

                    {!currentUser && (
                      <button
                        type="button"
                        onClick={() => setActiveModal('login')}
                        className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold text-xs cursor-pointer transition-colors"
                      >
                        <LogIn className="w-4 h-4" />
                        <span>දැන්ම ගිණුමට Login වන්න</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* State 3: Pending Verification */}
            {viewState === 'pending' && (
              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 space-y-4 text-xs text-amber-950">
                <div className="flex items-start gap-3">
                  <Clock className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-black text-sm">ගෙවීම තවමත් පරීක්ෂා වෙමින් පවතී</p>
                    <p className="leading-relaxed">
                      {statusReason ||
                        'PayHere ගෙවීම් ජාලයෙන් තහවුරු කිරීම ලැබෙන තෙක් පැකේජය ස්වයංක්‍රීයව සක්‍රිය නොවේ. තත්පර කිහිපයකින් නැවත පරීක්ෂා කරන්න.'}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  {canManualRecheck && (
                    <button
                      type="button"
                      disabled={isCheckingStatus}
                      onClick={() =>
                        void verifyPaymentOnce({
                          orderId: urlOrderId || urlPaymentId,
                          paymentId: urlPaymentId,
                          statusCode: urlStatusCode,
                          allowPolling: false,
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white font-extrabold text-xs cursor-pointer"
                    >
                      {isCheckingStatus ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <RefreshCw className="w-4 h-4" />
                      )}
                      <span>ගෙවීම් තත්ත්වය නැවත පරීක්ෂා කරන්න</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleRetryPayment}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white border border-amber-300 hover:bg-amber-100 text-amber-950 font-bold text-xs cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>නැවත ගෙවීම සිදු කරන්න</span>
                  </button>
                </div>
              </div>
            )}

            {/* State 4: Payment Failed / Unverified — Strictly NO Auto Access */}
            {viewState === 'failed' && (
              <div className="space-y-4">
                <div className="bg-rose-50 border-2 border-rose-200 rounded-2xl p-5 space-y-4 text-xs text-rose-950">
                  <div className="flex items-start gap-3">
                    <ShieldCheck className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                    <div className="space-y-1.5">
                      <p className="font-black text-sm">
                        පැකේජ ප්‍රවේශය සක්‍රිය නොවීය (Auto-Access Blocked)
                      </p>
                      <p className="leading-relaxed">
                        {statusReason ||
                          'PayHere ගෙවීම අවලංගු වී හෝ අසාර්ථක වී ඇති බැවින් ඔබගේ ගිණුමට ස්වයංක්‍රීය ප්‍රවේශය ලබා නොදෙන ලදී. කරුණාකර නැවත ගෙවීම සිදු කරන්න.'}
                      </p>
                    </div>
                  </div>

                  {(urlOrderId || urlPaymentId || liveStatus?.found) && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 bg-white border border-rose-200 rounded-xl p-3">
                      {urlOrderId && (
                        <div>
                          <span className="text-[10px] font-bold uppercase text-slate-500 block">
                            Order ID
                          </span>
                          <span className="font-mono font-bold text-slate-900 break-all">{urlOrderId}</span>
                        </div>
                      )}
                      {(urlPaymentId || liveStatus?.payment_id) && (
                        <div>
                          <span className="text-[10px] font-bold uppercase text-slate-500 block">
                            Payment Reference
                          </span>
                          <span className="font-mono font-bold text-slate-900 break-all">
                            {liveStatus?.payment_id || urlPaymentId}
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <button
                      type="button"
                      onClick={handleRetryPayment}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-rose-700 hover:bg-rose-800 text-white font-extrabold text-xs shadow-sm cursor-pointer transition-colors"
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>නැවත ගෙවීම සිදු කරන්න (Retry Payment)</span>
                    </button>

                    {canManualRecheck && (urlStatusCode === null || urlStatusCode >= 0) && (
                      <button
                        type="button"
                        disabled={isCheckingStatus}
                        onClick={() =>
                          void verifyPaymentOnce({
                            orderId: urlOrderId || urlPaymentId,
                            paymentId: urlPaymentId,
                            statusCode: urlStatusCode,
                            allowPolling: false,
                          })
                        }
                        className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl bg-white border border-rose-300 hover:bg-rose-100 text-rose-900 font-bold text-xs cursor-pointer"
                      >
                        {isCheckingStatus ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <RefreshCw className="w-4 h-4" />
                        )}
                        <span>නැවත පරීක්ෂා කරන්න</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-start gap-3 text-xs text-amber-950">
                  <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-bold">ඔබගේ බැංකු කාඩ්පතින් මුදල් අඩු වී ඇත්නම්:</p>
                    <p className="leading-relaxed">
                      Support පිටුව හරහා හෝ WhatsApp <strong>0719591100</strong> මගින් ඔබගේ PayHere රිසීට්පත සමඟ අපව සම්බන්ධ කරගන්න.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Bottom Navigation */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setActiveView(currentUser?.role === 'student' ? 'dashboard' : 'home')}
                className="px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Home className="w-4 h-4" />
                <span>{currentUser?.role === 'student' ? 'Student Dashboard වෙත' : 'මුල් පිටුවට යන්න'}</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveView('support')}
                className="px-4 py-2.5 rounded-xl text-xs font-bold text-[#092B63] hover:bg-blue-50 cursor-pointer"
              >
                උදව් අවශ්‍යද? (Support)
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
