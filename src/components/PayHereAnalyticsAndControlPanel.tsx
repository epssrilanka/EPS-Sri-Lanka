import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { PaymentOrder } from '../types';
import { getCheckoutPackageDisplayName } from '../utils/payhereUtils';
import {
  Activity,
  AlertCircle,
  BarChart3,
  Calendar,
  CheckCircle2,
  CreditCard,
  Download,
  ExternalLink,
  KeyRound,
  Layers,
  Loader2,
  Lock,
  RefreshCw,
  Repeat,
  Search,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Zap,
} from 'lucide-react';

interface PayHereAnalyticsAndControlPanelProps {
  onNavigateToPayHereLinks?: () => void;
}

type DateRangePreset = 'today' | 'week' | 'month' | 'year' | 'all' | 'custom';
type MethodFilter = 'all' | 'payhere' | 'bank' | 'qr';
type AccountsViewMode = 'payhere_auto' | 'all_approved' | 'webhooks';
type MerchantApiToolTab = 'retrieval' | 'subscriptions' | 'capture' | 'charging' | 'items';

function toLocalDateStr(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getOrderEffectiveDate(ord: PaymentOrder): Date {
  const iso = ord.approvedAt || ord.submittedAt;
  const parsed = new Date(iso);
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
}

function escapeCsvCell(val: string | number | boolean | undefined | null): string {
  const str = String(val ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export const PayHereAnalyticsAndControlPanel: React.FC<PayHereAnalyticsAndControlPanelProps> = ({
  onNavigateToPayHereLinks,
}) => {
  const {
    orders,
    users,
    payhereNotifications,
    payherePaymentLinks,
    refreshPayHereNotifications,
    acceptPayHereWebhookSignature,
    refreshData,
    invokeAdminPayHereApi,
    setNotification,
  } = useApp();

  // ==================== 1. DATE RANGE & FILTER STATE ====================
  const [datePreset, setDatePreset] = useState<DateRangePreset>('month');
  const [customFrom, setCustomFrom] = useState(() => {
    const now = new Date();
    return toLocalDateStr(new Date(now.getFullYear(), now.getMonth(), 1));
  });
  const [customTo, setCustomTo] = useState(() => toLocalDateStr(new Date()));
  const [methodFilter, setMethodFilter] = useState<MethodFilter>('all');
  const [accountSearch, setAccountSearch] = useState('');
  const [accountsView, setAccountsView] = useState<AccountsViewMode>('payhere_auto');

  // ==================== 2. PAYHERE MERCHANT API CONTROL STATE ====================
  const [apiToolTab, setApiToolTab] = useState<MerchantApiToolTab>('retrieval');
  const [serverStatus, setServerStatus] = useState<{
    checked: boolean;
    environment?: string;
    configured?: Record<string, boolean>;
    error?: string;
  }>({ checked: false });
  const [statusLoading, setStatusLoading] = useState(false);

  // Payment Retrieval API state
  const [retrieveOrderId, setRetrieveOrderId] = useState('');
  const [retrieveAutoActivate, setRetrieveAutoActivate] = useState(true);
  const [retrieveLoading, setRetrieveLoading] = useState(false);
  const [retrieveOutput, setRetrieveOutput] = useState<unknown>(null);

  // Subscription Management API state
  const [subsLoading, setSubsLoading] = useState(false);
  const [subscriptionsList, setSubscriptionsList] = useState<Array<Record<string, unknown>>>([]);
  const [selectedSubId, setSelectedSubId] = useState('');
  const [subActionLoading, setSubActionLoading] = useState(false);
  const [confirmCancelSubId, setConfirmCancelSubId] = useState<string | null>(null);
  const [subsOutput, setSubsOutput] = useState<unknown>(null);

  // Payment Capture API state
  const [captureAuthToken, setCaptureAuthToken] = useState('');
  const [captureAmount, setCaptureAmount] = useState('');
  const [captureReason, setCaptureReason] = useState('EPS Sri Lanka Package Capture');
  const [captureLoading, setCaptureLoading] = useState(false);
  const [captureOutput, setCaptureOutput] = useState<unknown>(null);

  // Automatic Charging API state
  const [chargeCustomerToken, setChargeCustomerToken] = useState('');
  const [chargeOrderId, setChargeOrderId] = useState(`CHG-${Date.now()}`);
  const [chargeItems, setChargeItems] = useState('EPS Sri Lanka Package Renewal');
  const [chargeAmount, setChargeAmount] = useState('1500');
  const [chargeLoading, setChargeLoading] = useState(false);
  const [chargeOutput, setChargeOutput] = useState<unknown>(null);
  const [acceptingNotifId, setAcceptingNotifId] = useState<string | null>(null);

  const handleAcceptWebhook = async (log: (typeof payhereNotifications)[number]) => {
    setAcceptingNotifId(log.id);
    try {
      const res = await acceptPayHereWebhookSignature(log);
      if (res.success) {
        await refreshPayHereNotifications();
      }
    } finally {
      setAcceptingNotifId(null);
    }
  };

  // Check PayHere backend env configuration status on mount
  const handleCheckServerStatus = async () => {
    setStatusLoading(true);
    const res = await invokeAdminPayHereApi({ action: 'status' });
    setStatusLoading(false);
    if (res.ok) {
      setServerStatus({
        checked: true,
        environment: String(res.environment || 'live'),
        configured: (res.configured as Record<string, boolean>) || {},
      });
    } else {
      setServerStatus({
        checked: true,
        error: res.error || 'Admin verification needed',
      });
    }
  };

  useEffect(() => {
    void handleCheckServerStatus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ==================== 3. COMPUTED ANALYTICS & REPORTS ====================
  const dateBounds = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

    if (datePreset === 'today') {
      return { start: startOfToday, end: endOfToday, label: 'අද දිනයේ (Today)' };
    }
    if (datePreset === 'week') {
      const dayOfWeek = now.getDay(); // 0=Sun..6=Sat
      const diffToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
      const startOfWeek = new Date(startOfToday);
      startOfWeek.setDate(startOfToday.getDate() - diffToMonday);
      return { start: startOfWeek, end: endOfToday, label: 'මේ සතියේ (This Week)' };
    }
    if (datePreset === 'month') {
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
      return { start: startOfMonth, end: endOfToday, label: 'මේ මාසයේ (This Month)' };
    }
    if (datePreset === 'year') {
      const startOfYear = new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0);
      return { start: startOfYear, end: endOfToday, label: `${now.getFullYear()} වසරේ (This Year)` };
    }
    if (datePreset === 'custom') {
      const s = customFrom ? new Date(`${customFrom}T00:00:00`) : new Date(2020, 0, 1);
      const e = customTo ? new Date(`${customTo}T23:59:59.999`) : endOfToday;
      return {
        start: Number.isNaN(s.getTime()) ? startOfToday : s,
        end: Number.isNaN(e.getTime()) ? endOfToday : e,
        label: `${customFrom || '...'} සිට ${customTo || '...'} දක්වා`,
      };
    }
    return { start: null, end: null, label: 'සියලුම කාලය (All Time)' };
  }, [datePreset, customFrom, customTo]);

  const dateFilteredOrders = useMemo(() => {
    return orders.filter((ord) => {
      if (methodFilter !== 'all' && ord.paymentMethod !== methodFilter) return false;
      if (!dateBounds.start || !dateBounds.end) return true;
      const d = getOrderEffectiveDate(ord);
      return d >= dateBounds.start && d <= dateBounds.end;
    });
  }, [orders, methodFilter, dateBounds]);

  const approvedFilteredOrders = useMemo(
    () =>
      dateFilteredOrders
        .filter((o) => o.status === 'approved')
        .sort((a, b) => getOrderEffectiveDate(b).getTime() - getOrderEffectiveDate(a).getTime()),
    [dateFilteredOrders]
  );

  const pendingFilteredOrders = useMemo(
    () => dateFilteredOrders.filter((o) => o.status === 'pending'),
    [dateFilteredOrders]
  );

  const rejectedFilteredOrders = useMemo(
    () => dateFilteredOrders.filter((o) => o.status === 'rejected'),
    [dateFilteredOrders]
  );

  const kpis = useMemo(() => {
    let totalRevenue = 0;
    let payhereRevenue = 0;
    let payhereCount = 0;
    let payhereAutoCount = 0;
    let bankRevenue = 0;
    let bankCount = 0;
    let qrRevenue = 0;
    let qrCount = 0;

    const byPackage: Record<string, { count: number; amount: number }> = {
      silver: { count: 0, amount: 0 },
      gold: { count: 0, amount: 0 },
      premium: { count: 0, amount: 0 },
      video_course: { count: 0, amount: 0 },
    };

    approvedFilteredOrders.forEach((o) => {
      const amt = Number(o.amount || 0);
      totalRevenue += amt;
      if (o.paymentMethod === 'payhere') {
        payhereRevenue += amt;
        payhereCount += 1;
        if (o.autoActivated) payhereAutoCount += 1;
      } else if (o.paymentMethod === 'bank') {
        bankRevenue += amt;
        bankCount += 1;
      } else if (o.paymentMethod === 'qr') {
        qrRevenue += amt;
        qrCount += 1;
      }

      if (!byPackage[o.packageTier]) {
        byPackage[o.packageTier] = { count: 0, amount: 0 };
      }
      byPackage[o.packageTier].count += 1;
      byPackage[o.packageTier].amount += amt;
    });

    return {
      totalRevenue,
      totalApprovedCount: approvedFilteredOrders.length,
      payhereRevenue,
      payhereCount,
      payhereAutoCount,
      bankRevenue,
      bankCount,
      qrRevenue,
      qrCount,
      byPackage,
    };
  }, [approvedFilteredOrders]);

  // Monthly Breakdown across ALL approved orders (respecting only methodFilter so trend stays readable)
  const monthlySummary = useMemo(() => {
    const buckets = new Map<
      string,
      {
        monthKey: string;
        label: string;
        totalAmount: number;
        totalCount: number;
        payhereAmount: number;
        payhereCount: number;
        autoActivatedCount: number;
        manualAmount: number;
        manualCount: number;
      }
    >();

    orders
      .filter((o) => o.status === 'approved')
      .filter((o) => methodFilter === 'all' || o.paymentMethod === methodFilter)
      .forEach((o) => {
        const d = getOrderEffectiveDate(o);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        const label = d.toLocaleDateString('en-US', { year: 'numeric', month: 'short' });
        const existing = buckets.get(key) || {
          monthKey: key,
          label,
          totalAmount: 0,
          totalCount: 0,
          payhereAmount: 0,
          payhereCount: 0,
          autoActivatedCount: 0,
          manualAmount: 0,
          manualCount: 0,
        };
        const amt = Number(o.amount || 0);
        existing.totalAmount += amt;
        existing.totalCount += 1;
        if (o.paymentMethod === 'payhere') {
          existing.payhereAmount += amt;
          existing.payhereCount += 1;
          if (o.autoActivated) existing.autoActivatedCount += 1;
        } else {
          existing.manualAmount += amt;
          existing.manualCount += 1;
        }
        buckets.set(key, existing);
      });

    return Array.from(buckets.values()).sort((a, b) => b.monthKey.localeCompare(a.monthKey));
  }, [orders, methodFilter]);

  // Separate Access-Granted Accounts List
  const userByUsernameOrWa = useMemo(() => {
    const map = new Map<string, (typeof users)[number]>();
    users.forEach((u) => {
      if (u.username) map.set(u.username.toLowerCase(), u);
      if (u.whatsapp) map.set(u.whatsapp.replace(/\D/g, ''), u);
    });
    return map;
  }, [users]);

  const accessGrantedList = useMemo(() => {
    const q = accountSearch.trim().toLowerCase();
    return approvedFilteredOrders.filter((ord) => {
      if (accountsView === 'payhere_auto' && ord.paymentMethod !== 'payhere') {
        return false;
      }
      if (!q) return true;
      return (
        String(ord.fullName || '').toLowerCase().includes(q) ||
        String(ord.assignedUsername || '').toLowerCase().includes(q) ||
        String(ord.whatsapp || '').toLowerCase().includes(q) ||
        String(ord.transactionId || '').toLowerCase().includes(q) ||
        String(ord.nic || '').toLowerCase().includes(q)
      );
    });
  }, [approvedFilteredOrders, accountsView, accountSearch]);

  const pendingPayHereOrders = useMemo(
    () => orders.filter((o) => o.status === 'pending' && o.paymentMethod === 'payhere'),
    [orders]
  );

  // ==================== 4. CSV REPORT EXPORT (UTF-8 BOM) ====================
  const handleDownloadCsv = () => {
    const headers = [
      'Order ID',
      'Approved / Submitted Date',
      'Student Name',
      'Username',
      'WhatsApp',
      'Package',
      'Amount (LKR)',
      'Payment Method',
      'Activation Mode',
      'Transaction / Reference ID',
      'Status',
    ];

    const rows = approvedFilteredOrders.map((o) => [
      o.id,
      getOrderEffectiveDate(o).toISOString(),
      o.fullName,
      o.assignedUsername || o.nic || o.whatsapp,
      o.whatsapp,
      getCheckoutPackageDisplayName(o.packageTier),
      Number(o.amount ?? 0),
      String(o.paymentMethod || 'bank').toUpperCase(),
      o.paymentMethod === 'payhere' && o.autoActivated ? 'PayHere Auto-Activated' : 'Admin Approved',
      o.transactionId || '',
      String(o.status || 'approved').toUpperCase(),
    ]);

    const csvString =
      '\uFEFF' +
      [headers, ...rows]
        .map((row) => row.map((cell) => escapeCsvCell(cell)).join(','))
        .join('\r\n');

    const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `eps_sri_lanka_financial_report_${datePreset}_${toLocalDateStr(new Date())}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setNotification('CSV මූල්‍ය වාර්තාව බාගත කරන ලදී!');
  };

  // ==================== 5. MERCHANT API HANDLERS ====================
  const handleRetrievePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!retrieveOrderId.trim()) {
      setNotification('කරුණාකර Order ID හෝ Reference අංකය ඇතුළත් කරන්න.');
      return;
    }
    setRetrieveLoading(true);
    const res = await invokeAdminPayHereApi({
      action: 'retrieve_payment',
      orderId: retrieveOrderId.trim(),
      autoActivate: retrieveAutoActivate,
    });
    setRetrieveLoading(false);
    setRetrieveOutput(res);
    if (res.ok) {
      const pendingRec = res.pendingRecordResult as Record<string, unknown> | undefined;
      if (pendingRec?.ok) {
        setNotification(
          pendingRec.alreadyApproved
            ? `Order ${retrieveOrderId.trim()} දැනටමත් Admin විසින් අනුමත කර ඇත.`
            : `Order ${retrieveOrderId.trim()} PayHere සර්වරයෙන් තහවුරු වී Pending Orders ලැයිස්තුවට එක් කරන ලදී!`
        );
      } else {
        setNotification('PayHere Payment Retrieval API දත්ත සාර්ථකව ලබාගන්නා ලදී.');
      }
    } else {
      setNotification(res.error || 'Payment Retrieval API දෝෂයකි.');
    }
  };

  const handleLoadSubscriptions = async () => {
    setSubsLoading(true);
    const res = await invokeAdminPayHereApi({ action: 'list_subscriptions' });
    setSubsLoading(false);
    setSubsOutput(res);
    const phResp = res.payhereResponse as { data?: Array<Record<string, unknown>> } | undefined;
    if (res.ok && Array.isArray(phResp?.data)) {
      setSubscriptionsList(phResp.data);
      setNotification(`PayHere Subscriptions ${phResp.data.length} ක් ලැබුණි.`);
    } else if (!res.ok) {
      setNotification(res.error || 'Subscriptions ලබාගැනීම අසාර්ථකයි.');
    }
  };

  const handleSubscriptionOp = async (
    action: 'subscription_payments' | 'retry_subscription' | 'cancel_subscription',
    subId: string
  ) => {
    setSubActionLoading(true);
    const res = await invokeAdminPayHereApi({ action, subscriptionId: subId });
    setSubActionLoading(false);
    setConfirmCancelSubId(null);
    setSubsOutput(res);
    if (res.ok) {
      setNotification(`Subscription (${subId}) මෙහෙයුම සාර්ථකයි.`);
      if (action !== 'subscription_payments') {
        void handleLoadSubscriptions();
      }
    } else {
      setNotification(res.error || 'Subscription මෙහෙයුම අසාර්ථකයි.');
    }
  };

  const handleCapturePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(captureAmount);
    if (!captureAuthToken.trim() || !Number.isFinite(amt) || amt <= 0) {
      setNotification('Authorization Token සහ නිවැරදි මුදල (LKR) ඇතුළත් කරන්න.');
      return;
    }
    setCaptureLoading(true);
    const res = await invokeAdminPayHereApi({
      action: 'capture_payment',
      authorizationToken: captureAuthToken.trim(),
      amount: amt,
      reason: captureReason.trim(),
    });
    setCaptureLoading(false);
    setCaptureOutput(res);
    setNotification(res.ok ? 'PayHere Capture API ඉල්ලීම සාර්ථකයි!' : res.error || 'Capture අසාර්ථකයි.');
  };

  const handleChargeCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(chargeAmount);
    if (!chargeCustomerToken.trim() || !Number.isFinite(amt) || amt <= 0) {
      setNotification('Customer Token සහ නිවැරදි මුදල (LKR) ඇතුළත් කරන්න.');
      return;
    }
    setChargeLoading(true);
    const res = await invokeAdminPayHereApi({
      action: 'charge_customer',
      customerToken: chargeCustomerToken.trim(),
      orderId: chargeOrderId.trim(),
      items: chargeItems.trim(),
      currency: 'LKR',
      amount: amt,
    });
    setChargeLoading(false);
    setChargeOutput(res);
    setNotification(
      res.ok ? 'PayHere Automatic Charging API ගනුදෙනුව සාර්ථකයි!' : res.error || 'Charge අසාර්ථකයි.'
    );
  };

  return (
    <div className="space-y-6">
      {/* ==================== SECTION 1: DATE RANGE REVENUE FILTERS & SUMMARY ==================== */}
      <div className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-6 lg:p-8 space-y-6 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h3 className="text-base sm:text-lg font-black text-slate-900 flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-indigo-700" />
              <span>PayHere & මූල්‍ය ආදායම් වාර්තා (Revenue Analytics & Reports)</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              දින, සති, මාස, අවුරුදු හෝ ඔබට අවශ්‍ය දින පරාසය අනුව මුළු ආදායම් එකතුව සහ PayHere හරහා අනුමත කළ ගිණුම් වෙනම බලන්න.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                void refreshData();
                void refreshPayHereNotifications();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Sync Data</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadCsv}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold shadow-xs cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>CSV වාර්තාව බාගන්න</span>
            </button>
          </div>
        </div>

        {/* Date Preset Selector + Method Filter */}
        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold">
              <span className="text-slate-600 flex items-center gap-1 mr-1">
                <Calendar className="w-4 h-4 text-indigo-700" />
                <span>කාල සීමාව:</span>
              </span>
              {(
                [
                  { id: 'today', label: 'අද (Today)' },
                  { id: 'week', label: 'මේ සතිය (Week)' },
                  { id: 'month', label: 'මේ මාසය (Month)' },
                  { id: 'year', label: 'මේ වසර (Year)' },
                  { id: 'all', label: 'සියල්ල (All)' },
                  { id: 'custom', label: 'දින පරාසය (Custom)' },
                ] as const
              ).map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setDatePreset(preset.id)}
                  className={`px-3 py-1.5 rounded-xl transition-colors cursor-pointer ${
                    datePreset === preset.id
                      ? 'bg-[#092B63] text-white shadow-2xs'
                      : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5 text-xs font-bold">
              <span className="text-slate-600">ගෙවීම් ක්‍රමය:</span>
              <select
                value={methodFilter}
                onChange={(e) => setMethodFilter(e.target.value as MethodFilter)}
                className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white font-bold text-slate-800"
              >
                <option value="all">සියල්ල (All Methods)</option>
                <option value="payhere">PayHere Online Only</option>
                <option value="bank">Bank Transfer</option>
                <option value="qr">LankaQR</option>
              </select>
            </div>
          </div>

          {datePreset === 'custom' && (
            <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-200 text-xs">
              <div className="flex items-center gap-2">
                <label className="font-bold text-slate-700">ආරම්භක දිනය (From):</label>
                <input
                  type="date"
                  value={customFrom}
                  onChange={(e) => setCustomFrom(e.target.value)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white font-mono"
                />
              </div>
              <div className="flex items-center gap-2">
                <label className="font-bold text-slate-700">අවසන් දිනය (To):</label>
                <input
                  type="date"
                  value={customTo}
                  onChange={(e) => setCustomTo(e.target.value)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white font-mono"
                />
              </div>
            </div>
          )}
        </div>

        {/* 4 Revenue KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-2xl border-2 border-[#092B63]/20 bg-gradient-to-br from-blue-50 via-white to-white p-4 space-y-1.5">
            <div className="text-[11px] font-extrabold text-[#092B63] uppercase tracking-wider">
              මුළු ආදායම · {dateBounds.label}
            </div>
            <div className="text-2xl font-black text-slate-900 tabular-nums">
              රු. {kpis.totalRevenue.toLocaleString()}
            </div>
            <div className="text-xs font-bold text-emerald-700">
              අනුමත ගනුදෙනු {kpis.totalApprovedCount} ක්
            </div>
          </div>

          <div className="rounded-2xl border-2 border-indigo-200 bg-gradient-to-br from-indigo-50 via-white to-white p-4 space-y-1.5">
            <div className="text-[11px] font-extrabold text-indigo-800 uppercase tracking-wider flex items-center gap-1">
              <Zap className="w-3.5 h-3.5 text-amber-500" />
              <span>PayHere ආදායම (Approved Only)</span>
            </div>
            <div className="text-2xl font-black text-indigo-950 tabular-nums">
              රු. {kpis.payhereRevenue.toLocaleString()}
            </div>
            <div className="text-xs font-bold text-indigo-700 tabular-nums">
              අනුමත ගිණුම් {kpis.payhereCount} ක්
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-1.5">
            <div className="text-[11px] font-extrabold text-slate-600 uppercase tracking-wider">
              Bank Transfer & LankaQR
            </div>
            <div className="text-2xl font-black text-slate-900 tabular-nums">
              රු. {(kpis.bankRevenue + kpis.qrRevenue).toLocaleString()}
            </div>
            <div className="text-xs font-semibold text-slate-600">
              Bank: {kpis.bankCount} (රු. {kpis.bankRevenue.toLocaleString()}) · QR: {kpis.qrCount}
            </div>
          </div>

          <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4 space-y-1.5">
            <div className="text-[11px] font-extrabold text-amber-900 uppercase tracking-wider">
              පේන්ඩින් සහ ප්‍රතික්ෂේපිත
            </div>
            <div className="text-2xl font-black text-amber-950 tabular-nums">
              {pendingFilteredOrders.length} Pending
            </div>
            <div className="text-xs font-semibold text-slate-600">
              Rejected: {rejectedFilteredOrders.length} · PayHere Pending: {pendingPayHereOrders.length}
            </div>
          </div>
        </div>

        {/* Package Breakdown + Monthly Totals */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Package Tier Split */}
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
            <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-blue-700" />
              <span>පැකේජ අනුව ආදායම් බෙදීම ({dateBounds.label})</span>
            </h4>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              {(['silver', 'gold', 'premium', 'video_course'] as const).map((tier) => {
                const stat = kpis.byPackage[tier] || { count: 0, amount: 0 };
                return (
                  <div key={tier} className="bg-white border border-slate-200 rounded-xl p-3 space-y-1">
                    <div className="font-extrabold text-slate-700">
                      {getCheckoutPackageDisplayName(tier)}
                    </div>
                    <div className="text-base font-black text-slate-900 tabular-nums">
                      රු. {stat.amount.toLocaleString()}
                    </div>
                    <div className="text-[11px] text-slate-500 font-semibold">
                      ගිණුම් {stat.count} ක්
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Monthly Totals Table */}
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
            <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-indigo-700" />
              <span>මාසික ආදායම් එකතුව (Monthly Totals)</span>
            </h4>
            {monthlySummary.length === 0 ? (
              <div className="bg-white rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                තවම අනුමත ගෙවීම් වාර්තා නොමැත.
              </div>
            ) : (
              <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto max-h-56 overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-100 text-slate-700 text-[10px] uppercase sticky top-0">
                    <tr>
                      <th className="py-2 px-3">මාසය</th>
                      <th className="py-2 px-3">PayHere (LKR)</th>
                      <th className="py-2 px-3">Bank/QR (LKR)</th>
                      <th className="py-2 px-3">මුළු එකතුව</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {monthlySummary.map((m) => (
                      <tr key={m.monthKey} className="hover:bg-slate-50">
                        <td className="py-2 px-3 font-bold text-slate-900">
                          {m.label} <span className="text-[10px] text-slate-500">({m.totalCount})</span>
                        </td>
                        <td className="py-2 px-3 font-bold text-indigo-800 tabular-nums">
                          රු. {m.payhereAmount.toLocaleString()}{' '}
                          <span className="text-[10px] text-slate-500">({m.payhereCount})</span>
                        </td>
                        <td className="py-2 px-3 font-semibold text-slate-700 tabular-nums">
                          රු. {m.manualAmount.toLocaleString()}{' '}
                          <span className="text-[10px] text-slate-500">({m.manualCount})</span>
                        </td>
                        <td className="py-2 px-3 font-black text-emerald-800 tabular-nums">
                          රු. {m.totalAmount.toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ==================== SECTION 2: SEPARATE VIEW OF ACCESS-GRANTED ACCOUNTS ==================== */}
      <div className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-6 lg:p-8 space-y-5 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h3 className="text-base sm:text-lg font-black text-slate-900 flex items-center gap-2">
              <UserCheck className="w-5 h-5 text-emerald-600" />
              <span>ප්‍රවේශය ලබා දුන් ගිණුම් (Separate Access-Granted Accounts View)</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              PayHere md5sig පරීක්ෂා කර Admin විසින් අනුමත කළ ගිණුම් සහ අනෙකුත් අනුමත සිසු ගිණුම් වෙනම පරීක්ෂා කරන්න.
            </p>
          </div>

          <div className="relative w-full lg:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={accountSearch}
              onChange={(e) => setAccountSearch(e.target.value)}
              placeholder="නම, Username, WhatsApp, ID සොයන්න..."
              className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-[#092B63]/20 focus:border-[#092B63]"
            />
          </div>
        </div>

        {/* View Mode Switcher */}
        <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
          <button
            type="button"
            onClick={() => setAccountsView('payhere_auto')}
            className={`px-4 py-2 rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer ${
              accountsView === 'payhere_auto'
                ? 'bg-indigo-700 text-white shadow-xs'
                : 'bg-indigo-50 text-indigo-900 hover:bg-indigo-100'
            }`}
          >
            <Zap className="w-3.5 h-3.5 text-amber-300" />
            <span>
              PayHere Access-Granted ගිණුම් ({approvedFilteredOrders.filter((o) => o.paymentMethod === 'payhere').length})
            </span>
          </button>

          <button
            type="button"
            onClick={() => setAccountsView('all_approved')}
            className={`px-4 py-2 rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer ${
              accountsView === 'all_approved'
                ? 'bg-[#092B63] text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>සියලුම අනුමත ගිණුම් ({approvedFilteredOrders.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setAccountsView('webhooks')}
            className={`px-4 py-2 rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer ${
              accountsView === 'webhooks'
                ? 'bg-emerald-700 text-white shadow-xs'
                : 'bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            <span>PayHere Webhook ලොග් ({payhereNotifications.length})</span>
          </button>
        </div>

        {accountsView === 'webhooks' ? (
          payhereNotifications.length === 0 ? (
            <div className="text-center py-10 bg-slate-50 rounded-2xl border border-dashed border-slate-200 text-xs text-slate-500">
              තවම PayHere Notify Webhook වාර්තා ලැබී නොමැත (හෝ Admin Security Unlock කර Sync Data ක්ලික් කරන්න).
            </div>
          ) : (
            <div className="overflow-x-auto bg-white rounded-2xl border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100 text-slate-700 text-[11px] uppercase">
                  <tr>
                    <th className="py-2.5 px-3">Order ID</th>
                    <th className="py-2.5 px-3">Payment ID</th>
                    <th className="py-2.5 px-3">Amount</th>
                    <th className="py-2.5 px-3">Method</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3">Webhook md5sig</th>
                    <th className="py-2.5 px-3">Signature</th>
                    <th className="py-2.5 px-3">Received</th>
                    <th className="py-2.5 px-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {payhereNotifications.map((log) => {
                    const matchedOrd = orders.find(
                      (o) =>
                        o.id === log.orderId ||
                        o.id === `ord_ph_${log.orderId}` ||
                        o.transactionId === log.orderId ||
                        (log.paymentId &&
                          (o.transactionId === log.paymentId ||
                            o.payherePaymentId === log.paymentId))
                    );
                    const alreadyApproved = matchedOrd?.status === 'approved';
                    const canAccept =
                      !alreadyApproved && log.statusCode === 2 && Boolean(log.md5sigVerified);
                    const isAccepting = acceptingNotifId === log.id;

                    return (
                      <tr key={log.id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 font-mono font-bold text-slate-900">{log.orderId}</td>
                        <td className="py-2.5 px-3 font-mono text-slate-600">{log.paymentId || '—'}</td>
                        <td className="py-2.5 px-3 font-bold tabular-nums">
                          {log.payhereAmount != null && Number.isFinite(Number(log.payhereAmount))
                            ? `${log.payhereCurrency || 'LKR'} ${Number(log.payhereAmount).toLocaleString()}`
                            : '—'}
                        </td>
                        <td className="py-2.5 px-3">{log.method || '—'}</td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`inline-flex px-2 py-0.5 rounded-md text-[10px] font-bold ${
                              log.statusCode === 2
                                ? 'bg-emerald-100 text-emerald-800'
                                : log.statusCode === 0
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-red-100 text-red-700'
                            }`}
                          >
                            {log.statusCode === 2
                              ? 'Success (2)'
                              : log.statusMessage || `Code ${log.statusCode ?? '?'}`}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[10px] text-indigo-900 max-w-[180px] truncate" title={log.md5sig || ''}>
                          {log.md5sig || '—'}
                        </td>
                        <td className="py-2.5 px-3 font-bold text-[11px]">
                          {log.md5sigVerified ? (
                            <span className="text-emerald-700">✓ Verified</span>
                          ) : (
                            <span className="text-slate-500">Unverified</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-[11px] text-slate-500 whitespace-nowrap">
                          {new Date(log.receivedAt).toLocaleString()}
                        </td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          {alreadyApproved ? (
                            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-100 text-emerald-800 text-[11px] font-black">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Approved ✓</span>
                            </span>
                          ) : canAccept ? (
                            <button
                              type="button"
                              disabled={isAccepting}
                              onClick={() => void handleAcceptWebhook(log)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-[11px] font-extrabold cursor-pointer"
                            >
                              {isAccepting ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                <ShieldCheck className="w-3 h-3" />
                              )}
                              <span>{isAccepting ? 'Activating...' : 'Accept & Activate'}</span>
                            </button>
                          ) : (
                            <span className="text-[11px] text-slate-500 font-semibold">
                              {log.statusCode !== 2 ? 'Pending' : 'Unverified'}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        ) : accessGrantedList.length === 0 ? (
          <div className="text-center py-10 bg-slate-50 rounded-2xl border border-dashed border-slate-200 text-xs text-slate-500">
            තෝරාගත් කාල සීමාව තුළ ගිණුම් වාර්තා හමු නොවීය.
          </div>
        ) : (
          <div className="overflow-x-auto bg-white rounded-2xl border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 text-slate-700 text-[11px] uppercase">
                <tr>
                  <th className="py-3 px-3">ශිෂ්‍යයා & Username</th>
                  <th className="py-3 px-3">WhatsApp</th>
                  <th className="py-3 px-3">පැකේජය & වලංගු කාලය</th>
                  <th className="py-3 px-3">ක්‍රමය & Activation</th>
                  <th className="py-3 px-3">මුදල</th>
                  <th className="py-3 px-3">Reference ID</th>
                  <th className="py-3 px-3">දිනය</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {accessGrantedList.map((ord) => {
                  const matchedStudent =
                    userByUsernameOrWa.get(String(ord.assignedUsername || '').toLowerCase()) ||
                    userByUsernameOrWa.get(String(ord.whatsapp || '').replace(/\D/g, ''));

                  return (
                    <tr key={ord.id} className="hover:bg-slate-50">
                      <td className="py-3 px-3">
                        <div className="font-extrabold text-slate-900">{ord.fullName}</div>
                        <div className="font-mono text-[11px] text-emerald-700 font-bold">
                          @{ord.assignedUsername || ord.nic || ord.whatsapp}
                        </div>
                      </td>
                      <td className="py-3 px-3 font-mono font-semibold text-slate-700">{ord.whatsapp}</td>
                      <td className="py-3 px-3">
                        <span className="inline-block px-2 py-0.5 rounded bg-blue-100 text-blue-900 text-[10px] font-black uppercase">
                          {getCheckoutPackageDisplayName(ord.packageTier)}
                        </span>
                        {matchedStudent && (
                          <div className="text-[10px] text-slate-500 mt-0.5">
                            වලංගු:{' '}
                            {matchedStudent.packageValidUntil === 'unlimited'
                              ? 'අවුරුදු 2 (2 Years)'
                              : matchedStudent.packageValidUntil}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold ${
                              ord.paymentMethod === 'payhere'
                                ? 'bg-indigo-100 text-indigo-800'
                                : ord.paymentMethod === 'qr'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-slate-100 text-slate-800'
                            }`}
                          >
                            {String(ord.paymentMethod || 'bank').toUpperCase()}
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[10px] font-bold">
                            Admin Approved
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-3 font-black text-slate-900 tabular-nums">
                        <div>රු. {Number(ord.amount || 0).toLocaleString()}</div>
                        {(ord.promoCode || (ord.discountAmount ?? 0) > 0) && (
                          <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[10px] font-bold">
                            {ord.promoCode && (
                              <span className="font-mono px-1.5 py-0.5 rounded bg-purple-100 text-purple-900">
                                {ord.promoCode}
                              </span>
                            )}
                            {(ord.discountAmount ?? 0) > 0 && (
                              <span className="text-emerald-700">
                                (-රු. {Number(ord.discountAmount).toLocaleString()})
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3 font-mono text-[11px] text-slate-600">{ord.transactionId}</td>
                      <td className="py-3 px-3 text-[11px] text-slate-500 whitespace-nowrap">
                        {getOrderEffectiveDate(ord).toLocaleString()}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ==================== SECTION 3: PAYHERE MERCHANT API CONTROL CENTER (5 PERMISSIONS) ==================== */}
      <div className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-6 lg:p-8 space-y-5 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h3 className="text-base sm:text-lg font-black text-slate-900 flex items-center gap-2">
              <KeyRound className="w-5 h-5 text-indigo-700" />
              <span>PayHere Merchant API Complete Control Hub</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              ඔබගේ PayHere API Key සඳහා ලබා දී ඇති සියලුම API පහසුකම් 5 (Retrieval, Subscriptions, Item Management, Automatic Charging, Capture) ආරක්ෂිතව මෙතැනින් පාලනය කරන්න.
            </p>
          </div>

          <button
            type="button"
            disabled={statusLoading}
            onClick={() => void handleCheckServerStatus()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 text-xs font-bold cursor-pointer self-start"
          >
            {statusLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5" />}
            <span>API Connection පරීක්ෂා කරන්න</span>
          </button>
        </div>

        {/* Server Environment Variables Readiness Banner */}
        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-2.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-extrabold text-slate-800 flex items-center gap-1.5">
              <Lock className="w-4 h-4 text-emerald-600" />
              <span>
                Server-Side API Security Status ({serverStatus.environment === 'sandbox' ? 'SANDBOX' : 'LIVE MODE'})
              </span>
            </span>
            {serverStatus.error && (
              <span className="text-[11px] font-bold text-amber-800 bg-amber-100 px-2.5 py-0.5 rounded-full">
                {serverStatus.error}
              </span>
            )}
          </div>

          {serverStatus.configured && (
            <div className="flex flex-wrap gap-2 text-[11px]">
              {[
                { key: 'merchantSecret', label: 'PAYHERE_MERCHANT_SECRET (Notify MD5)' },
                { key: 'appId', label: 'PAYHERE_APP_ID' },
                { key: 'appSecret', label: 'PAYHERE_APP_SECRET' },
                { key: 'merchantId', label: 'PAYHERE_MERCHANT_ID' },
                { key: 'serviceRoleKey', label: 'SUPABASE_SERVICE_ROLE_KEY' },
              ].map((item) => {
                const ok = Boolean(serverStatus.configured?.[item.key]);
                return (
                  <span
                    key={item.key}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border font-bold ${
                      ok
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : 'bg-amber-50 border-amber-200 text-amber-800'
                    }`}
                  >
                    {ok ? <CheckCircle2 className="w-3 h-3" /> : <AlertCircle className="w-3 h-3" />}
                    <span>{item.label}</span>
                  </span>
                );
              })}
            </div>
          )}

          <p className="text-[11px] text-slate-600 leading-relaxed">
            <strong>සටහන:</strong> ආරක්ෂාව සඳහා ඔබගේ <strong>App ID</strong> සහ <strong>App Secret</strong> කිසිවිටෙක Frontend කේතයේ නොතබා Cloudflare Pages Environment Variables හි <code>PAYHERE_APP_ID</code> සහ <code>PAYHERE_APP_SECRET</code> ලෙස සකසන්න. (Live API භාවිතයට PayHere වෙත Domain/IP Allowlisting ද අවශ්‍ය විය හැක.)
          </p>
        </div>

        {/* 5 API Control Tabs */}
        <div className="flex flex-wrap gap-2 text-xs font-bold border-b border-slate-200 pb-3">
          {(
            [
              { id: 'retrieval', label: '1. Payment Retrieval API' },
              { id: 'subscriptions', label: '2. Subscription Management API' },
              { id: 'capture', label: '3. Payment Capture API' },
              { id: 'charging', label: '4. Automatic Charging API' },
              { id: 'items', label: '5. Item & Links Management' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setApiToolTab(t.id)}
              className={`px-3.5 py-2 rounded-xl transition-colors cursor-pointer ${
                apiToolTab === t.id
                  ? 'bg-indigo-700 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* TOOL 1: Payment Retrieval API */}
        {apiToolTab === 'retrieval' && (
          <div className="space-y-4 text-xs">
            <form onSubmit={handleRetrievePayment} className="bg-indigo-50/40 border border-indigo-200 rounded-2xl p-4 sm:p-5 space-y-4">
              <div>
                <h4 className="font-black text-sm text-indigo-950">
                  PayHere Payment Retrieval &amp; Verification
                </h4>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  ඕනෑම Order ID එකක් PayHere සර්වරයෙන් සජීවීව පරීක්ෂා කර ගෙවීම සාර්ථක (<code>RECEIVED</code>) නම් Pending Orders ලැයිස්තුවට එක් කර Admin අනුමැතිය සඳහා යොමු කරන්න.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
                <div className="md:col-span-2">
                  <label className="block font-bold text-slate-700 mb-1">Order ID / PayHere Reference *</label>
                  <input
                    type="text"
                    required
                    value={retrieveOrderId}
                    onChange={(e) => setRetrieveOrderId(e.target.value)}
                    placeholder="උදා: EPS_1733... හෝ 320025..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white font-mono"
                  />
                </div>
                <button
                  type="submit"
                  disabled={retrieveLoading}
                  className="px-5 py-2.5 rounded-xl bg-indigo-700 hover:bg-indigo-800 disabled:opacity-60 text-white font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {retrieveLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                  <span>{retrieveLoading ? 'පරීක්ෂා වෙමින්...' : 'පරීක්ෂා කර Pending වෙත එක් කරන්න'}</span>
                </button>
              </div>

              <label className="inline-flex items-center gap-2 font-bold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={retrieveAutoActivate}
                  onChange={(e) => setRetrieveAutoActivate(e.target.checked)}
                  className="rounded border-slate-300 text-indigo-700"
                />
                <span>PayHere Status &ldquo;RECEIVED&rdquo; නම් Pending Orders ලැයිස්තුවට ස්වයංක්‍රීයව වාර්තා කරන්න (Manual Admin Approval Required)</span>
              </label>

              {pendingPayHereOrders.length > 0 && (
                <div className="pt-2 border-t border-indigo-200/60 space-y-1.5">
                  <span className="text-[11px] font-bold text-slate-600 block">
                    Pending PayHere ඇණවුම් (ක්ලික් කර පරීක්ෂා කරන්න):
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {pendingPayHereOrders.slice(0, 8).map((po) => (
                      <button
                        key={po.id}
                        type="button"
                        onClick={() => setRetrieveOrderId(po.transactionId || po.id)}
                        className="px-2.5 py-1 rounded-lg bg-white border border-indigo-200 hover:bg-indigo-100 text-[11px] font-mono font-bold text-indigo-900 cursor-pointer"
                      >
                        {po.transactionId || po.id} ({po.fullName})
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </form>

            {retrieveOutput !== null && (
              <pre className="bg-slate-900 text-emerald-300 rounded-2xl p-4 text-[11px] font-mono overflow-x-auto max-h-72">
                {JSON.stringify(retrieveOutput, null, 2)}
              </pre>
            )}
          </div>
        )}

        {/* TOOL 2: Subscription Management API */}
        {apiToolTab === 'subscriptions' && (
          <div className="space-y-4 text-xs">
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h4 className="font-black text-sm text-slate-900">
                    PayHere Subscription Management API
                  </h4>
                  <p className="text-[11px] text-slate-600">
                    සක්‍රිය මාසික/පුනරාවර්තන ගෙවීම් (Subscriptions) බැලීම, නැවත අය කිරීම (Retry) සහ අවලංගු කිරීම (Cancel).
                  </p>
                </div>
                <button
                  type="button"
                  disabled={subsLoading}
                  onClick={() => void handleLoadSubscriptions()}
                  className="px-4 py-2 rounded-xl bg-indigo-700 hover:bg-indigo-800 disabled:opacity-60 text-white font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  {subsLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Repeat className="w-3.5 h-3.5" />}
                  <span>Subscriptions ලැයිස්තුව ගන්න</span>
                </button>
              </div>

              <div className="flex flex-wrap items-end gap-2 pt-2 border-t border-slate-200">
                <div className="flex-1 min-w-[200px]">
                  <label className="block font-bold text-slate-700 mb-1">Subscription ID</label>
                  <input
                    type="text"
                    value={selectedSubId}
                    onChange={(e) => setSelectedSubId(e.target.value)}
                    placeholder="උදා: 4200751234"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white font-mono"
                  />
                </div>
                <button
                  type="button"
                  disabled={!selectedSubId.trim() || subActionLoading}
                  onClick={() => void handleSubscriptionOp('subscription_payments', selectedSubId.trim())}
                  className="px-3.5 py-2 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 font-bold text-slate-800 cursor-pointer"
                >
                  Payments බලන්න
                </button>
                <button
                  type="button"
                  disabled={!selectedSubId.trim() || subActionLoading}
                  onClick={() => void handleSubscriptionOp('retry_subscription', selectedSubId.trim())}
                  className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold cursor-pointer"
                >
                  Retry Charge
                </button>
                {confirmCancelSubId === selectedSubId.trim() && selectedSubId.trim() ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={subActionLoading}
                      onClick={() => void handleSubscriptionOp('cancel_subscription', selectedSubId.trim())}
                      className="px-3 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold cursor-pointer"
                    >
                      Confirm Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmCancelSubId(null)}
                      className="px-2.5 py-2 rounded-xl bg-slate-200 text-slate-700 font-bold cursor-pointer"
                    >
                      No
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={!selectedSubId.trim() || subActionLoading}
                    onClick={() => setConfirmCancelSubId(selectedSubId.trim())}
                    className="px-3.5 py-2 rounded-xl bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 font-bold cursor-pointer"
                  >
                    Cancel Subscription
                  </button>
                )}
              </div>

              {subscriptionsList.length > 0 && (
                <div className="overflow-x-auto bg-white rounded-xl border border-slate-200">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-100 text-slate-700 text-[10px] uppercase">
                      <tr>
                        <th className="py-2 px-3">Sub ID</th>
                        <th className="py-2 px-3">Order ID</th>
                        <th className="py-2 px-3">Amount</th>
                        <th className="py-2 px-3">Status</th>
                        <th className="py-2 px-3">Select</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {subscriptionsList.map((s, idx) => (
                        <tr key={String(s.subscription_id || idx)} className="hover:bg-slate-50">
                          <td className="py-2 px-3 font-mono font-bold">{String(s.subscription_id || '—')}</td>
                          <td className="py-2 px-3 font-mono">{String(s.order_id || '—')}</td>
                          <td className="py-2 px-3 font-bold tabular-nums">
                            {String(s.currency || 'LKR')} {String(s.amount || '0')}
                          </td>
                          <td className="py-2 px-3 font-bold">{String(s.status || '—')}</td>
                          <td className="py-2 px-3">
                            <button
                              type="button"
                              onClick={() => setSelectedSubId(String(s.subscription_id || ''))}
                              className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-800 font-bold cursor-pointer"
                            >
                              තෝරන්න
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {subsOutput !== null && (
              <pre className="bg-slate-900 text-emerald-300 rounded-2xl p-4 text-[11px] font-mono overflow-x-auto max-h-72">
                {JSON.stringify(subsOutput, null, 2)}
              </pre>
            )}
          </div>
        )}

        {/* TOOL 3: Payment Capture API */}
        {apiToolTab === 'capture' && (
          <div className="space-y-4 text-xs">
            <form onSubmit={handleCapturePayment} className="bg-slate-50 border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4">
              <div>
                <h4 className="font-black text-sm text-slate-900">PayHere Payment Capture API</h4>
                <p className="text-[11px] text-slate-600">
                  Pre-authorized (Hold) ගෙවීම් සඳහා Authorization Token භාවිතයෙන් මුදල් Capture කරන්න.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Authorization Token *</label>
                  <input
                    type="text"
                    required
                    value={captureAuthToken}
                    onChange={(e) => setCaptureAuthToken(e.target.value)}
                    placeholder="PayHere Authorization Token"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Amount (LKR) *</label>
                  <input
                    type="number"
                    min={1}
                    step="any"
                    required
                    value={captureAmount}
                    onChange={(e) => setCaptureAmount(e.target.value)}
                    placeholder="1500"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Reason</label>
                  <input
                    type="text"
                    value={captureReason}
                    onChange={(e) => setCaptureReason(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={captureLoading}
                className="px-5 py-2.5 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white font-bold cursor-pointer"
              >
                {captureLoading ? 'Capturing...' : 'Capture Pre-Authorized Payment'}
              </button>
            </form>
            {captureOutput !== null && (
              <pre className="bg-slate-900 text-emerald-300 rounded-2xl p-4 text-[11px] font-mono overflow-x-auto max-h-64">
                {JSON.stringify(captureOutput, null, 2)}
              </pre>
            )}
          </div>
        )}

        {/* TOOL 4: Automatic Charging API */}
        {apiToolTab === 'charging' && (
          <div className="space-y-4 text-xs">
            <form onSubmit={handleChargeCustomer} className="bg-slate-50 border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4">
              <div>
                <h4 className="font-black text-sm text-slate-900">PayHere Automatic Charging API</h4>
                <p className="text-[11px] text-slate-600">
                  පෙර Save කළ Customer Token හරහා ස්වයංක්‍රීය අයකිරීම් (Tokenized Charge) සිදු කරන්න.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Customer Token *</label>
                  <input
                    type="text"
                    required
                    value={chargeCustomerToken}
                    onChange={(e) => setChargeCustomerToken(e.target.value)}
                    placeholder="PayHere Customer Token"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Order ID *</label>
                  <input
                    type="text"
                    required
                    value={chargeOrderId}
                    onChange={(e) => setChargeOrderId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Item Name *</label>
                  <input
                    type="text"
                    required
                    value={chargeItems}
                    onChange={(e) => setChargeItems(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Amount (LKR) *</label>
                  <input
                    type="number"
                    min={1}
                    step="any"
                    required
                    value={chargeAmount}
                    onChange={(e) => setChargeAmount(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-mono font-bold"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={chargeLoading}
                className="px-5 py-2.5 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white font-bold cursor-pointer"
              >
                {chargeLoading ? 'Charging...' : 'Charge Customer Token'}
              </button>
            </form>
            {chargeOutput !== null && (
              <pre className="bg-slate-900 text-emerald-300 rounded-2xl p-4 text-[11px] font-mono overflow-x-auto max-h-64">
                {JSON.stringify(chargeOutput, null, 2)}
              </pre>
            )}
          </div>
        )}

        {/* TOOL 5: PayHere Integrations & Legacy Links */}
        {apiToolTab === 'items' && (
          <div className="bg-indigo-50/40 border border-indigo-200 rounded-2xl p-5 space-y-3 text-xs">
            <h4 className="font-black text-sm text-indigo-950">
              PayHere Integrations &amp; Webhook Console ({payhereNotifications.length} Webhooks · {payherePaymentLinks.length} Legacy Links)
            </h4>
            <p className="text-slate-600 leading-relaxed">
              PayHere Integrations Checkout API හරහා ස්වයංක්‍රීය පැකේජ ගෙවීම් සහ Webhook MD5 Signature අනුමැතිය පාලනය කිරීමට පහත බොත්තම භාවිතා කරන්න.
            </p>
            <div className="flex flex-wrap gap-2.5">
              {onNavigateToPayHereLinks && (
                <button
                  type="button"
                  onClick={onNavigateToPayHereLinks}
                  className="px-4 py-2.5 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <CreditCard className="w-4 h-4 text-amber-300" />
                  <span>PayHere Integrations &amp; Webhook කළමනාකරණයට යන්න</span>
                </button>
              )}
              <a
                href="https://www.payhere.lk/merchant/payment-links"
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2.5 rounded-xl bg-white border border-indigo-200 hover:bg-indigo-50 text-indigo-900 font-bold inline-flex items-center gap-1.5"
              >
                <ExternalLink className="w-4 h-4" />
                <span>PayHere Merchant Portal</span>
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
