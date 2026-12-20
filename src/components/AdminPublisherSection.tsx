import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import { callGateway } from '../utils/gatewayClient';
import {
  CheckoutPackageSelection,
  PublisherCommissionBase,
  PublisherProfile,
  PublisherValueType,
  PublisherWithdrawal,
  PublisherWithdrawalStatus,
} from '../types';
import {
  formatWhatsAppDirectUrl,
  openWhatsAppBusinessDirect,
} from '../utils/chatAttachments';
import { getCheckoutPackageDisplayName } from '../utils/payhereUtils';
import { openSafeExternalLink } from '../utils/imageUtils';
import { AdminPublisherChatConsole } from './AdminPublisherChatConsole';
import { AdminLegalPoliciesEditor } from './AdminLegalPoliciesEditor';
import {
  AlertTriangle,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Edit,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Loader2,
  Mail,
  MessageCircle,
  Plus,
  RefreshCw,
  Scale,
  Search,
  Share2,
  Tag,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {
  PUBLISHER_OUTREACH_EMAIL_SUBJECT,
  PUBLISHER_PROPOSAL_PDF_PATH,
  PUBLISHER_PROPOSAL_PDF_URL,
  buildPublisherOutreachEmailBody,
  buildPublisherOutreachWhatsAppMessage,
} from '../data/publisherOutreachTemplates';

type AdminPubSubTab = 'creators' | 'pending' | 'withdrawals' | 'paid' | 'chat' | 'policies';

const PACKAGE_OPTIONS: { id: CheckoutPackageSelection; label: string }[] = [
  { id: 'silver', label: 'Silver Package' },
  { id: 'gold', label: 'Gold Package' },
  { id: 'premium', label: 'Premium Package' },
  { id: 'video_course', label: '60-Lesson Video Course' },
];

const WD_STAGE_META: Record<
  PublisherWithdrawalStatus,
  { label: string; tone: string }
> = {
  requested: {
    label: 'Requested (නව ඉල්ලීම)',
    tone: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  accepted: {
    label: 'Accepted (භාරගෙන ඇත)',
    tone: 'bg-blue-50 text-blue-800 border-blue-200',
  },
  checking: {
    label: 'Checking Mode (පරීක්ෂාව)',
    tone: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  },
  pending_bank: {
    label: 'Pending Bank Receive',
    tone: 'bg-purple-50 text-purple-800 border-purple-200',
  },
  completed: {
    label: 'Payment Completed',
    tone: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
};

function formatDateTime(raw?: string | null): string {
  if (!raw) return '—';
  try {
    return new Date(raw).toLocaleString('en-LK', {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return raw;
  }
}

function computeCommissionPreview(params: {
  grossAmount: number;
  discountType: PublisherValueType;
  discountValue: number;
  commissionType: PublisherValueType;
  commissionValue: number;
  commissionBase: PublisherCommissionBase;
  payhereFeePercent: number;
  serviceFeeType: PublisherValueType;
  serviceFeeValue: number;
  transactionFeeType: PublisherValueType;
  transactionFeeValue: number;
  isPayHere: boolean;
}) {
  const gross = Math.max(0, Number(params.grossAmount || 0));
  const discRaw =
    params.discountType === 'percentage'
      ? Math.round(gross * (Math.max(0, params.discountValue) / 100) * 100) / 100
      : Math.min(Math.max(0, params.discountValue), gross);
  const paid = Math.max(0, Math.round((gross - discRaw) * 100) / 100);
  const phFee = params.isPayHere
    ? Math.round(paid * (Math.max(0, params.payhereFeePercent) / 100) * 100) / 100
    : 0;
  const svcFee =
    params.serviceFeeType === 'percentage'
      ? Math.round(paid * (Math.max(0, params.serviceFeeValue) / 100) * 100) / 100
      : Math.min(Math.max(0, params.serviceFeeValue), Math.max(0, paid - phFee));
  const txFee =
    params.transactionFeeType === 'percentage'
      ? Math.round(paid * (Math.max(0, params.transactionFeeValue) / 100) * 100) / 100
      : Math.min(Math.max(0, params.transactionFeeValue), Math.max(0, paid - phFee - svcFee));
  const net = Math.max(0, Math.round((paid - phFee - svcFee - txFee) * 100) / 100);
  const base = params.commissionBase === 'paid_amount' ? paid : net;
  const comm =
    params.commissionType === 'percentage'
      ? Math.round(base * (Math.max(0, params.commissionValue) / 100) * 100) / 100
      : params.commissionBase === 'net_after_gateway'
      ? Math.min(Math.max(0, params.commissionValue), net)
      : Math.min(Math.max(0, params.commissionValue), paid);
  return { gross, discount: discRaw, paid, phFee, svcFee, txFee, net, comm };
}

export const AdminPublisherSection: React.FC = () => {
  const {
    currentUser,
    packages,
    fetchAdminPublishersAndWithdrawals,
    saveAdminPublisher,
    approvePendingPublisher,
    rejectPendingPublisher,
    deleteAdminPublisher,
    updateAdminWithdrawalStatus,
    setNotification,
  } = useApp();

  const [subTab, setSubTab] = useState<AdminPubSubTab>('creators');
  const [chatUnreadCount, setChatUnreadCount] = useState(0);
  const [publishers, setPublishers] = useState<PublisherProfile[]>([]);
  const [withdrawals, setWithdrawals] = useState<PublisherWithdrawal[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [copiedRegisterLink, setCopiedRegisterLink] = useState(false);
  const [outreachOpen, setOutreachOpen] = useState(false);
  const [outreachName, setOutreachName] = useState('');
  const [outreachPlatform, setOutreachPlatform] = useState('YouTube / Facebook / TikTok');
  const [outreachWhatsapp, setOutreachWhatsapp] = useState('');
  const [copiedOutreachKey, setCopiedOutreachKey] = useState<'email' | 'wa' | 'pdf' | null>(null);
  const formRef = useRef<HTMLFormElement | null>(null);

  // Pending Creator Approval Modal State
  const [approvingPub, setApprovingPub] = useState<PublisherProfile | null>(null);
  const [appPromoCode, setAppPromoCode] = useState('');
  const [appDiscountType, setAppDiscountType] = useState<PublisherValueType>('percentage');
  const [appDiscountValue, setAppDiscountValue] = useState('10');
  const [appCommType, setAppCommType] = useState<PublisherValueType>('percentage');
  const [appCommValue, setAppCommValue] = useState('10');
  const [appCommBase, setAppCommBase] = useState<PublisherCommissionBase>('net_after_gateway');
  const [appPayHereFee, setAppPayHereFee] = useState('4');
  const [appServiceFeeType, setAppServiceFeeType] = useState<PublisherValueType>('fixed');
  const [appServiceFeeValue, setAppServiceFeeValue] = useState('0');
  const [appTxFeeType, setAppTxFeeType] = useState<PublisherValueType>('fixed');
  const [appTxFeeValue, setAppTxFeeValue] = useState('0');
  const [appPreviewPkg, setAppPreviewPkg] = useState<CheckoutPackageSelection>('premium');
  const [appIsLifetime, setAppIsLifetime] = useState(true);
  const [appValidUntil, setAppValidUntil] = useState('');
  const [appAllowedPkgs, setAppAllowedPkgs] = useState<CheckoutPackageSelection[]>([
    'silver',
    'gold',
    'premium',
    'video_course',
  ]);
  const [appNotes, setAppNotes] = useState('');
  const [appError, setAppError] = useState('');
  const [isApproving, setIsApproving] = useState(false);

  // Creators Search & Actions
  const [creatorSearch, setCreatorSearch] = useState('');
  const [showNicId, setShowNicId] = useState<string | null>(null);
  const [copiedPromoId, setCopiedPromoId] = useState<string | null>(null);
  const [confirmDeletePubId, setConfirmDeletePubId] = useState<string | null>(null);
  const [isDeletingPubId, setIsDeletingPubId] = useState<string | null>(null);

  // Creator Form Modal/Panel
  const [formOpen, setFormOpen] = useState(false);
  const [editingPubId, setEditingPubId] = useState<string | null>(null);
  const [fFullName, setFFullName] = useState('');
  const [fDob, setFDob] = useState('');
  const [fNic, setFNic] = useState('');
  const [fWhatsapp, setFWhatsapp] = useState('');
  const [fEmail, setFEmail] = useState('');
  const [fBankName, setFBankName] = useState('');
  const [fBankBranch, setFBankBranch] = useState('');
  const [fBankHolder, setFBankHolder] = useState('');
  const [fBankAccNo, setFBankAccNo] = useState('');
  const [fPromoCode, setFPromoCode] = useState('');
  const [fDiscountType, setFDiscountType] = useState<PublisherValueType>('percentage');
  const [fDiscountValue, setFDiscountValue] = useState('10');
  const [fCommissionType, setFCommissionType] = useState<PublisherValueType>('percentage');
  const [fCommissionValue, setFCommissionValue] = useState('10');
  const [fCommissionBase, setFCommissionBase] = useState<PublisherCommissionBase>('net_after_gateway');
  const [fPayHereFee, setFPayHereFee] = useState('4');
  const [fServiceFeeType, setFServiceFeeType] = useState<PublisherValueType>('fixed');
  const [fServiceFeeValue, setFServiceFeeValue] = useState('0');
  const [fTxFeeType, setFTxFeeType] = useState<PublisherValueType>('fixed');
  const [fTxFeeValue, setFTxFeeValue] = useState('0');
  const [fPreviewPkg, setFPreviewPkg] = useState<CheckoutPackageSelection>('premium');
  const [fIsLifetime, setFIsLifetime] = useState(true);
  const [fValidUntil, setFValidUntil] = useState('');
  const [fAllowedPkgs, setFAllowedPkgs] = useState<CheckoutPackageSelection[]>([
    'silver',
    'gold',
    'premium',
    'video_course',
  ]);
  const [fChannelUrl, setFChannelUrl] = useState('');
  const [fNotes, setFNotes] = useState('');
  const [fIsActive, setFIsActive] = useState(true);
  const [formError, setFormError] = useState('');
  const [isSavingForm, setIsSavingForm] = useState(false);

  // Withdrawals & Paid Audit State
  const [wdFilter, setWdFilter] = useState<'all' | 'requested' | 'accepted' | 'checking' | 'pending_bank'>('all');
  const [paidSearch, setPaidSearch] = useState('');
  const [bankRefInputs, setBankRefInputs] = useState<Record<string, string>>({});
  const [adminNoteInputs, setAdminNoteInputs] = useState<Record<string, string>>({});
  const [updatingWdId, setUpdatingWdId] = useState<string | null>(null);
  const [confirmCompleteWdId, setConfirmCompleteWdId] = useState<string | null>(null);
  const [downloadingAuditId, setDownloadingAuditId] = useState<string | null>(null);
  const [expandedAuditId, setExpandedAuditId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setLoadError('');
    const res = await fetchAdminPublishersAndWithdrawals();
    setIsLoading(false);
    if (!res.ok) {
      setLoadError(res.error || 'Publisher දත්ත පූරණය කිරීමේදී දෝෂයක් ඇතිවිය.');
      return;
    }
    setPublishers(res.publishers);
    setWithdrawals(res.withdrawals);
  }, [fetchAdminPublishersAndWithdrawals]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Keep Partner Live Chat unread badge updated via gateway polling
  useEffect(() => {
    const refreshChatUnread = async () => {
      try {
        const gw = await callGateway<{ success?: boolean; totalUnread?: number }>(
          'pub_chat_admin_list',
          { sessionId: null }
        );
        if (gw.ok && gw.data?.success) {
          setChatUnreadCount(Number(gw.data.totalUnread || 0));
        }
      } catch {}
    };
    void refreshChatUnread();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void refreshChatUnread();
      }
    }, 45000);
    const onFocus = () => {
      void refreshChatUnread();
    };
    window.addEventListener('focus', onFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', onFocus);
    };
  }, [currentUser?.username]);

  const resetForm = () => {
    setEditingPubId(null);
    setFFullName('');
    setFDob('');
    setFNic('');
    setFWhatsapp('');
    setFEmail('');
    setFBankName('');
    setFBankBranch('');
    setFBankHolder('');
    setFBankAccNo('');
    setFPromoCode('');
    setFDiscountType('percentage');
    setFDiscountValue('10');
    setFCommissionType('percentage');
    setFCommissionValue('10');
    setFCommissionBase('net_after_gateway');
    setFPayHereFee('4');
    setFServiceFeeType('fixed');
    setFServiceFeeValue('0');
    setFTxFeeType('fixed');
    setFTxFeeValue('0');
    setFPreviewPkg('premium');
    setFIsLifetime(true);
    setFValidUntil('');
    setFAllowedPkgs(['silver', 'gold', 'premium', 'video_course']);
    setFChannelUrl('');
    setFNotes('');
    setFIsActive(true);
    setFormError('');
  };

  const handleOpenCreate = () => {
    resetForm();
    setApprovingPub(null);
    setFormOpen(true);
    window.setTimeout(() => {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const handleOpenApprovePending = (pub: PublisherProfile) => {
    setFormOpen(false);
    setApprovingPub(pub);
    const suggested =
      (pub.requestedPromoCode || '').trim().toUpperCase().replace(/\s+/g, '') ||
      `${(pub.fullName || 'CREATOR').replace(/[^a-zA-Z]/g, '').slice(0, 6).toUpperCase() || 'CREATOR'}10`;
    setAppPromoCode(suggested);
    setAppDiscountType(pub.discountType || 'percentage');
    setAppDiscountValue(String(pub.discountValue ?? 10));
    setAppCommType(pub.commissionType || 'percentage');
    setAppCommValue(String(pub.commissionValue ?? 10));
    setAppCommBase(pub.commissionBase || 'net_after_gateway');
    setAppPayHereFee(String(pub.payhereFeePercent ?? 4));
    setAppServiceFeeType(pub.serviceFeeType || 'fixed');
    setAppServiceFeeValue(String(pub.serviceFeeValue ?? 0));
    setAppTxFeeType(pub.transactionFeeType || 'fixed');
    setAppTxFeeValue(String(pub.transactionFeeValue ?? 0));
    setAppPreviewPkg('premium');
    setAppIsLifetime(pub.isLifetime ?? true);
    setAppValidUntil(pub.validUntil ? pub.validUntil.slice(0, 10) : '');
    setAppAllowedPkgs(
      (pub.allowedPackages && pub.allowedPackages.length > 0
        ? pub.allowedPackages
        : ['silver', 'gold', 'premium', 'video_course']) as CheckoutPackageSelection[]
    );
    setAppNotes(pub.notes || '');
    setAppError('');
  };

  const handleConfirmApprovePending = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!approvingPub) return;
    setAppError('');

    const cleanCode = appPromoCode.trim().toUpperCase().replace(/\s+/g, '');
    if (cleanCode.length < 3 || cleanCode.startsWith('PENDING_')) {
      setAppError('වලංගු අනන්‍ය Promo Code එකක් ඇතුළත් කරන්න (අවම අක්ෂර 3ක්).');
      return;
    }
    if (appAllowedPkgs.length === 0) {
      setAppError('අවම වශයෙන් එක් පැකේජයක් හෝ තෝරන්න.');
      return;
    }
    if (!appIsLifetime && !appValidUntil.trim()) {
      setAppError('අවසන් වන දිනය තෝරන්න හෝ Lifetime තෝරන්න.');
      return;
    }

    const duplicate = publishers.find(
      (p) => p.promoCode.trim().toUpperCase() === cleanCode && p.id !== approvingPub.id
    );
    if (duplicate) {
      setAppError(`"${cleanCode}" Promo Code එක දැනටමත් ${duplicate.fullName} හට ලබා දී ඇත.`);
      return;
    }

    setIsApproving(true);
    const res = await approvePendingPublisher({
      publisherId: approvingPub.id,
      promoCode: cleanCode,
      discountType: appDiscountType,
      discountValue: Number(appDiscountValue) || 0,
      commissionType: appCommType,
      commissionValue: Number(appCommValue) || 0,
      payhereFeePercent: Number(appPayHereFee) >= 0 ? Number(appPayHereFee) : 4,
      commissionBase: appCommBase,
      serviceFeeType: appServiceFeeType,
      serviceFeeValue: Math.max(0, Number(appServiceFeeValue) || 0),
      transactionFeeType: appTxFeeType,
      transactionFeeValue: Math.max(0, Number(appTxFeeValue) || 0),
      isLifetime: appIsLifetime,
      validUntil: appIsLifetime ? null : `${appValidUntil}T23:59:59+05:30`,
      allowedPackages: appAllowedPkgs,
      notes: appNotes.trim(),
    });
    setIsApproving(false);

    if (!res.ok) {
      setAppError(res.error || 'Creator අනුමත කිරීම අසාර්ථකයි.');
      return;
    }

    setApprovingPub(null);
    setSubTab('creators');
    await loadData();
  };

  const handleRejectPending = async (pub: PublisherProfile) => {
    const ok = await rejectPendingPublisher(pub.id, 'Rejected by Admin');
    if (ok) {
      await loadData();
    }
  };

  const handleOpenEdit = (pub: PublisherProfile) => {
    setEditingPubId(pub.id);
    setFFullName(pub.fullName);
    setFDob(pub.dateOfBirth || '');
    setFNic(pub.nicNumber || '');
    setFWhatsapp(pub.whatsapp);
    setFEmail(pub.email);
    setFBankName(pub.bankName || '');
    setFBankBranch(pub.bankBranch || '');
    setFBankHolder(pub.bankAccountHolder || '');
    setFBankAccNo(pub.bankAccountNumber || '');
    setFPromoCode(pub.promoCode);
    setFDiscountType(pub.discountType);
    setFDiscountValue(String(pub.discountValue));
    setFCommissionType(pub.commissionType);
    setFCommissionValue(String(pub.commissionValue));
    setFCommissionBase(pub.commissionBase || 'net_after_gateway');
    setFPayHereFee(String(pub.payhereFeePercent ?? 4));
    setFServiceFeeType(pub.serviceFeeType || 'fixed');
    setFServiceFeeValue(String(pub.serviceFeeValue ?? 0));
    setFTxFeeType(pub.transactionFeeType || 'fixed');
    setFTxFeeValue(String(pub.transactionFeeValue ?? 0));
    setFPreviewPkg('premium');
    setFIsLifetime(pub.isLifetime);
    setFValidUntil(pub.validUntil ? pub.validUntil.slice(0, 10) : '');
    setFAllowedPkgs(
      (pub.allowedPackages && pub.allowedPackages.length > 0
        ? pub.allowedPackages
        : ['silver', 'gold', 'premium', 'video_course']) as CheckoutPackageSelection[]
    );
    setFChannelUrl(pub.channelUrl || '');
    setFNotes(pub.notes || '');
    setFIsActive(pub.isActive);
    setFormError('');
    setApprovingPub(null);
    setFormOpen(true);
    window.setTimeout(() => {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const toggleAllowedPkg = (pkg: CheckoutPackageSelection) => {
    setFAllowedPkgs((prev) =>
      prev.includes(pkg) ? prev.filter((item) => item !== pkg) : [...prev, pkg]
    );
  };

  const handleSavePublisher = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const cleanCode = fPromoCode.trim().toUpperCase().replace(/\s+/g, '');
    if (cleanCode.length < 3) {
      setFormError('Promo Code එක අවම අක්ෂර 3ක් විය යුතුය.');
      return;
    }
    if (!fFullName.trim() || !fEmail.trim() || !fWhatsapp.trim()) {
      setFormError('සම්පූර්ණ නම, Email සහ WhatsApp අංකය ඇතුළත් කරන්න.');
      return;
    }
    if (!editingPubId && !fNic.trim()) {
      setFormError('නව කන්ටෙන්ට් ක්‍රියේටර් සඳහා NIC අංකය (Password ලෙස භාවිතා වේ) ඇතුළත් කරන්න.');
      return;
    }
    if (fAllowedPkgs.length === 0) {
      setFormError('අවම වශයෙන් එක් පැකේජයක් හෝ තෝරන්න.');
      return;
    }
    if (!fIsLifetime && !fValidUntil.trim()) {
      setFormError('Promo Code අවසන් වන දිනය (Expiry Date) තෝරන්න හෝ Lifetime තෝරන්න.');
      return;
    }

    // Frontend quick check for 1-to-1 promo uniqueness
    const duplicate = publishers.find(
      (p) => p.promoCode.trim().toUpperCase() === cleanCode && p.id !== editingPubId
    );
    if (duplicate) {
      setFormError(`"${cleanCode}" Promo Code එක දැනටමත් ${duplicate.fullName} හට ලබා දී ඇත. එක් ක්‍රියේටර්ට අනන්‍ය Promo Code එකක් පමණක් භාවිතා කරන්න.`);
      return;
    }

    setIsSavingForm(true);
    const res = await saveAdminPublisher({
      id: editingPubId || undefined,
      fullName: fFullName.trim(),
      dateOfBirth: fDob.trim(),
      nicNumber: fNic.trim(),
      whatsapp: fWhatsapp.trim(),
      email: fEmail.trim().toLowerCase(),
      bankName: fBankName.trim(),
      bankBranch: fBankBranch.trim(),
      bankAccountHolder: fBankHolder.trim(),
      bankAccountNumber: fBankAccNo.trim(),
      promoCode: cleanCode,
      discountType: fDiscountType,
      discountValue: Number(fDiscountValue) || 0,
      commissionType: fCommissionType,
      commissionValue: Number(fCommissionValue) || 0,
      commissionBase: fCommissionBase,
      payhereFeePercent: Number(fPayHereFee) >= 0 ? Number(fPayHereFee) : 4,
      serviceFeeType: fServiceFeeType,
      serviceFeeValue: Math.max(0, Number(fServiceFeeValue) || 0),
      transactionFeeType: fTxFeeType,
      transactionFeeValue: Math.max(0, Number(fTxFeeValue) || 0),
      isLifetime: fIsLifetime,
      validUntil: fIsLifetime ? null : `${fValidUntil}T23:59:59+05:30`,
      allowedPackages: fAllowedPkgs,
      channelUrl: fChannelUrl.trim(),
      notes: fNotes.trim(),
      isActive: fIsActive,
    });
    setIsSavingForm(false);

    if (!res.ok) {
      setFormError(res.error || 'Publisher සුරැකීම අසාර්ථකයි.');
      return;
    }

    setFormOpen(false);
    resetForm();
    await loadData();
  };

  const handleTogglePublisherActive = async (pub: PublisherProfile) => {
    const res = await saveAdminPublisher({
      id: pub.id,
      fullName: pub.fullName,
      dateOfBirth: pub.dateOfBirth,
      nicNumber: pub.nicNumber || '',
      whatsapp: pub.whatsapp,
      email: pub.email,
      bankName: pub.bankName,
      bankBranch: pub.bankBranch,
      bankAccountHolder: pub.bankAccountHolder,
      bankAccountNumber: pub.bankAccountNumber,
      promoCode: pub.promoCode,
      discountType: pub.discountType,
      discountValue: pub.discountValue,
      commissionType: pub.commissionType,
      commissionValue: pub.commissionValue,
      commissionBase: pub.commissionBase,
      payhereFeePercent: pub.payhereFeePercent,
      serviceFeeType: pub.serviceFeeType || 'fixed',
      serviceFeeValue: pub.serviceFeeValue ?? 0,
      transactionFeeType: pub.transactionFeeType || 'fixed',
      transactionFeeValue: pub.transactionFeeValue ?? 0,
      isLifetime: pub.isLifetime,
      validUntil: pub.validUntil || null,
      allowedPackages: pub.allowedPackages,
      channelUrl: pub.channelUrl,
      notes: pub.notes,
      isActive: !pub.isActive,
    });
    if (res.ok) {
      await loadData();
    }
  };

  const handleConfirmDeletePublisher = async (id: string) => {
    setIsDeletingPubId(id);
    const ok = await deleteAdminPublisher(id);
    setIsDeletingPubId(null);
    setConfirmDeletePubId(null);
    if (ok) {
      await loadData();
    }
  };

  const buildPublisherWhatsAppMessage = (pub: PublisherProfile): string => {
    const origin =
      typeof window !== 'undefined' ? window.location.origin : 'https://eps-sri-lanka.pages.dev';
    const portalUrl = `${origin}/publisher`;
    const shareUrl = `${origin}/?promo=${encodeURIComponent(pub.promoCode)}`;
    const discountLabel =
      pub.discountType === 'percentage'
        ? `${Number(pub.discountValue ?? 0)}%`
        : `රු. ${Number(pub.discountValue ?? 0).toLocaleString()}`;
    const commLabel =
      pub.commissionType === 'percentage'
        ? `${Number(pub.commissionValue ?? 0)}%`
        : `රු. ${Number(pub.commissionValue ?? 0).toLocaleString()}`;

    return [
      `ආයුබෝවන් ${pub.fullName},`,
      `EPS Sri Lanka Content Creator / Publisher වැඩසටහනට ඔබව සාදරයෙන් පිළිගනිමු!`,
      ``,
      `ඔබගේ Publisher Dashboard පිවිසුම් විස්තර:`,
      `- Dashboard Link: ${portalUrl}`,
      `- Username (Email): ${pub.email}`,
      `- Password (NIC): ${pub.nicNumber || '(ඔබගේ NIC අංකය)'}`,
      ``,
      `ඔබගේ අනන්‍ය Promo Code විස්තර:`,
      `- Promo Code: ${pub.promoCode}`,
      `- සිසුන්ට ලැබෙන වට්ටම: ${discountLabel}`,
      `- ඔබට ලැබෙන කොමිස්: ${commLabel}`,
      `- සෘජු Share Link: ${shareUrl}`,
      ``,
      `මෙම Promo Code එක හරහා ලියාපදිංචි වන සිසුන්ගෙන් ලැබෙන ආදායම සජීවීව ඔබගේ Publisher Dashboard එකෙන් නැරඹිය හැකිය.`,
    ].join('\n');
  };

  const buildPublisherWhatsAppUrl = (pub: PublisherProfile): string =>
    formatWhatsAppDirectUrl(pub.whatsapp, buildPublisherWhatsAppMessage(pub));

  const handleWithdrawalStep = async (
    wd: PublisherWithdrawal,
    nextStatus: PublisherWithdrawalStatus
  ) => {
    setUpdatingWdId(wd.id);
    const res = await updateAdminWithdrawalStatus(
      wd.id,
      nextStatus,
      bankRefInputs[wd.id] ?? wd.bankReference ?? undefined,
      adminNoteInputs[wd.id] ?? wd.adminNote ?? undefined
    );
    setUpdatingWdId(null);
    setConfirmCompleteWdId(null);
    if (!res.ok) {
      setNotification(res.error || 'Withdrawal තත්ත්වය යාවත්කාලීන කිරීම අසාර්ථකයි.');
      return;
    }
    await loadData();
  };

  const handleDownloadAuditPdf = async (wd: PublisherWithdrawal) => {
    setDownloadingAuditId(wd.id);
    try {
      const { downloadAdminWithdrawalAuditPdf } = await import('../utils/publisherPdf');
      await downloadAdminWithdrawalAuditPdf(wd);
      setNotification('Admin Full Audit PDF වාර්තාව බාගත විය!');
    } catch {
      setNotification('Audit PDF සැකසීමේදී දෝෂයක් ඇතිවිය.');
    } finally {
      setDownloadingAuditId(null);
    }
  };

  const pendingPublishers = useMemo(
    () => publishers.filter((p) => p.approvalStatus === 'pending'),
    [publishers]
  );

  const approvedPublishers = useMemo(
    () =>
      publishers.filter(
        (p) => p.approvalStatus !== 'pending' && p.approvalStatus !== 'rejected'
      ),
    [publishers]
  );

  const rejectedPublishers = useMemo(
    () => publishers.filter((p) => p.approvalStatus === 'rejected'),
    [publishers]
  );

  const activeWithdrawals = useMemo(
    () => withdrawals.filter((w) => w.status !== 'completed'),
    [withdrawals]
  );

  const completedWithdrawals = useMemo(
    () => withdrawals.filter((w) => w.status === 'completed'),
    [withdrawals]
  );

  const filteredPublishers = useMemo(() => {
    const q = creatorSearch.trim().toLowerCase();
    if (!q) return approvedPublishers;
    return approvedPublishers.filter(
      (p) =>
        String(p.fullName || '').toLowerCase().includes(q) ||
        String(p.email || '').toLowerCase().includes(q) ||
        String(p.promoCode || '').toLowerCase().includes(q) ||
        String(p.whatsapp || '').toLowerCase().includes(q)
    );
  }, [approvedPublishers, creatorSearch]);

  const filteredActiveWithdrawals = useMemo(() => {
    if (wdFilter === 'all') return activeWithdrawals;
    return activeWithdrawals.filter((w) => w.status === wdFilter);
  }, [activeWithdrawals, wdFilter]);

  const filteredPaidWithdrawals = useMemo(() => {
    const q = paidSearch.trim().toLowerCase();
    if (!q) return completedWithdrawals;
    return completedWithdrawals.filter(
      (w) =>
        (w.publisherName || '').toLowerCase().includes(q) ||
        (w.promoCode || '').toLowerCase().includes(q) ||
        (w.bankReference || '').toLowerCase().includes(q) ||
        String(w.id || '').toLowerCase().includes(q)
    );
  }, [completedWithdrawals, paidSearch]);

  const totalPaidSum = useMemo(
    () => completedWithdrawals.reduce((acc, w) => acc + Number(w.amount || 0), 0),
    [completedWithdrawals]
  );

  const totalPendingSum = useMemo(
    () => activeWithdrawals.reduce((acc, w) => acc + Number(w.amount || 0), 0),
    [activeWithdrawals]
  );

  const creatorRegisterUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/publisher/register`
      : 'https://eps-sri-lanka.pages.dev/publisher/register';

  return (
    <div className="space-y-6">
      {/* Header & Summary KPI Bar */}
      <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <h3 className="text-base sm:text-lg font-black text-slate-900 flex items-center gap-2">
              <Tag className="w-5 h-5 text-[#092B63]" />
              <span>Content Creators, Promo Codes &amp; Publisher Withdrawals</span>
            </h3>
            <p className="text-xs text-slate-500">
              සමාජ මාධ්‍ය නිර්මාණකරුවන් ලියාපදිංචි කර අනන්‍ය Promo Codes ලබාදීම, /publisher/register ස්වයං ලියාපදිංචි අනුමත කිරීම සහ Withdrawals කළමනාකරණය.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void loadData()}
              disabled={isLoading}
              className="px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={handleOpenCreate}
              className="px-4 py-2.5 rounded-xl bg-[#092B63] hover:bg-[#164B9B] text-white text-xs font-bold flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              <Plus className="w-4 h-4 text-amber-300" />
              <span>නව Creator &amp; Promo Code</span>
            </button>
          </div>
        </div>

        {/* Public Creator Self-Registration Share Link */}
        <div className="bg-blue-50/70 border border-blue-200 rounded-2xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-start sm:items-center gap-2.5 min-w-0">
            <Share2 className="w-4 h-4 text-[#092B63] shrink-0 mt-0.5 sm:mt-0" />
            <div className="min-w-0">
              <div className="font-extrabold text-[#092B63]">
                Content Creators ආරාධනා Link (/publisher/register):
              </div>
              <div className="font-mono text-[11px] text-slate-700 truncate">
                {creatorRegisterUrl}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard.writeText(creatorRegisterUrl);
              setCopiedRegisterLink(true);
              setNotification('Creator Registration Link (/publisher/register) පිටපත් කරන ලදී!');
              setTimeout(() => setCopiedRegisterLink(false), 2000);
            }}
            className="px-3.5 py-2 rounded-xl bg-[#092B63] hover:bg-[#164B9B] text-white font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            {copiedRegisterLink ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedRegisterLink ? 'පිටපත් විය!' : 'Register Link Copy කරන්න'}</span>
          </button>
        </div>

        {/* Publisher Partner Outreach Templates (Email + WhatsApp + Proposal PDF) */}
        <div className="bg-indigo-50/70 border border-indigo-200 rounded-2xl p-3.5 space-y-3 text-xs">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
            <div>
              <div className="font-extrabold text-[#092B63] flex items-center gap-1.5">
                <Mail className="w-4 h-4 text-[#092B63]" />
                <span>Publisher Partner Outreach Templates &amp; Proposal PDF</span>
              </div>
              <div className="text-[11px] text-slate-600 mt-0.5">
                YouTubers, TikTokers සහ Facebook Page Admins වෙත යැවීමට ඊමේල් / WhatsApp ආරාධනා සහ නිල Proposal PDF එක.
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  const fullEmail = `Subject: ${PUBLISHER_OUTREACH_EMAIL_SUBJECT}\n\n${buildPublisherOutreachEmailBody({
                    creatorName: outreachName,
                    platform: outreachPlatform,
                  })}`;
                  void navigator.clipboard.writeText(fullEmail).catch(() => {});
                  setCopiedOutreachKey('email');
                  setNotification('Publisher Invite Email Template (PDF Link සමග) පිටපත් කරන ලදී!');
                  window.setTimeout(() => setCopiedOutreachKey(null), 2000);
                }}
                className="px-3 py-2 rounded-xl bg-[#092B63] hover:bg-[#164B9B] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {copiedOutreachKey === 'email' ? (
                  <Check className="w-3.5 h-3.5 text-emerald-300" />
                ) : (
                  <Mail className="w-3.5 h-3.5 text-amber-300" />
                )}
                <span>{copiedOutreachKey === 'email' ? 'Email Copy විය!' : 'Email Template Copy'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const waText = buildPublisherOutreachWhatsAppMessage({
                    creatorName: outreachName,
                  });
                  void navigator.clipboard.writeText(waText).catch(() => {});
                  setCopiedOutreachKey('wa');
                  setNotification('Publisher WhatsApp Invite Template (PDF Link සමග) පිටපත් කරන ලදී!');
                  window.setTimeout(() => setCopiedOutreachKey(null), 2000);
                }}
                className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {copiedOutreachKey === 'wa' ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <MessageCircle className="w-3.5 h-3.5" />
                )}
                <span>{copiedOutreachKey === 'wa' ? 'WhatsApp Copy විය!' : 'WhatsApp Template Copy'}</span>
              </button>

              <a
                href={PUBLISHER_PROPOSAL_PDF_PATH}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-2 rounded-xl bg-white hover:bg-slate-50 text-[#092B63] border border-indigo-200 font-bold inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5 text-rose-600" />
                <span>Proposal PDF</span>
              </a>

              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard.writeText(PUBLISHER_PROPOSAL_PDF_URL).catch(() => {});
                  setCopiedOutreachKey('pdf');
                  setNotification('Proposal PDF Link එක පිටපත් කරන ලදී!');
                  window.setTimeout(() => setCopiedOutreachKey(null), 2000);
                }}
                className="px-3 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {copiedOutreachKey === 'pdf' ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copiedOutreachKey === 'pdf' ? 'PDF Link Copy විය!' : 'PDF Link'}</span>
              </button>

              <button
                type="button"
                onClick={() => setOutreachOpen((v) => !v)}
                className="px-3 py-2 rounded-xl bg-indigo-100 hover:bg-indigo-200 text-indigo-900 font-bold cursor-pointer"
              >
                {outreachOpen ? 'සඟවන්න' : 'නම දමා යවන්න'}
              </button>
            </div>
          </div>

          {outreachOpen && (
            <div className="pt-3 border-t border-indigo-200/80 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  type="text"
                  value={outreachName}
                  onChange={(e) => setOutreachName(e.target.value)}
                  placeholder="Creator / Page නම (උදා: Kasun Tech)"
                  className="px-3 py-2 rounded-xl border border-indigo-200 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-[#092B63]"
                />
                <input
                  type="text"
                  value={outreachPlatform}
                  onChange={(e) => setOutreachPlatform(e.target.value)}
                  placeholder="Platform (YouTube / Facebook / TikTok)"
                  className="px-3 py-2 rounded-xl border border-indigo-200 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-[#092B63]"
                />
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={outreachWhatsapp}
                    onChange={(e) => setOutreachWhatsapp(e.target.value)}
                    placeholder="WhatsApp අංකය (0771234567)"
                    className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-indigo-200 bg-white text-xs font-mono focus:outline-none focus:ring-2 focus:ring-[#092B63]"
                  />
                  <button
                    type="button"
                    onClick={(e) => {
                      const waText = buildPublisherOutreachWhatsAppMessage({
                        creatorName: outreachName,
                      });
                      const cleanPhone = outreachWhatsapp.trim();
                      if (cleanPhone) {
                        openWhatsAppBusinessDirect(cleanPhone, waText, e);
                      } else {
                        openSafeExternalLink(
                          `https://wa.me/?text=${encodeURIComponent(waText)}`
                        );
                      }
                    }}
                    className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shrink-0 cursor-pointer inline-flex items-center gap-1"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>යවන්න</span>
                  </button>
                </div>
              </div>
              <div className="text-[11px] text-slate-600 flex flex-wrap items-center gap-x-3 gap-y-1">
                <span>
                  Proposal PDF Link:{' '}
                  <a
                    href={PUBLISHER_PROPOSAL_PDF_PATH}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-mono text-[#092B63] underline"
                  >
                    {PUBLISHER_PROPOSAL_PDF_URL}
                  </a>
                </span>
                <span className="text-slate-400">•</span>
                <span>Email PDF Attachment සමග යැවීමට Admin → Email Center හි &ldquo;Publisher Invite Email + PDF&rdquo; බොත්තම භාවිතා කරන්න.</span>
              </div>
            </div>
          )}
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex items-center justify-between">
            <div>
              <div className="text-[11px] font-bold text-slate-500">අනුමත Creators</div>
              <div className="text-xl font-black text-[#092B63] tabular-nums mt-0.5">
                {approvedPublishers.length}
              </div>
            </div>
            <Users className="w-6 h-6 text-[#092B63]/70" />
          </div>
          <div className="bg-indigo-50/70 border border-indigo-200 rounded-2xl p-4 flex items-center justify-between">
            <div>
              <div className="text-[11px] font-bold text-indigo-800">Pending Creators</div>
              <div className="text-xl font-black text-indigo-900 tabular-nums mt-0.5">
                {pendingPublishers.length}
              </div>
            </div>
            <UserPlus className="w-6 h-6 text-indigo-700" />
          </div>
          <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-4 flex items-center justify-between">
            <div>
              <div className="text-[11px] font-bold text-amber-800">ක්‍රියාකාරී Withdrawal ඉල්ලීම්</div>
              <div className="text-xl font-black text-amber-900 tabular-nums mt-0.5">
                {activeWithdrawals.length} · රු. {totalPendingSum.toLocaleString()}
              </div>
            </div>
            <Clock className="w-6 h-6 text-amber-700" />
          </div>
          <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-4 flex items-center justify-between">
            <div>
              <div className="text-[11px] font-bold text-emerald-800">මුළු ගෙවූ Payouts (Completed)</div>
              <div className="text-xl font-black text-emerald-900 tabular-nums mt-0.5">
                {completedWithdrawals.length} · රු. {totalPaidSum.toLocaleString()}
              </div>
            </div>
            <CheckCircle2 className="w-6 h-6 text-emerald-700" />
          </div>
        </div>

        {/* Section Tabs */}
        <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-4 text-xs font-bold">
          <button
            type="button"
            onClick={() => setSubTab('creators')}
            className={`px-4 py-2 rounded-xl flex items-center gap-1.5 cursor-pointer transition-colors ${
              subTab === 'creators'
                ? 'bg-[#092B63] text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Tag className="w-3.5 h-3.5" />
            <span>Creators &amp; Promo Codes ({approvedPublishers.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('pending')}
            className={`px-4 py-2 rounded-xl flex items-center gap-1.5 cursor-pointer transition-colors ${
              subTab === 'pending'
                ? 'bg-indigo-700 text-white'
                : pendingPublishers.length > 0
                ? 'bg-amber-100 text-amber-900 border border-amber-300 hover:bg-amber-200'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Pending Creators ({pendingPublishers.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('withdrawals')}
            className={`px-4 py-2 rounded-xl flex items-center gap-1.5 cursor-pointer transition-colors ${
              subTab === 'withdrawals'
                ? 'bg-[#092B63] text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Wallet className="w-3.5 h-3.5" />
            <span>Withdrawal ඉල්ලීම් ({activeWithdrawals.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('paid')}
            className={`px-4 py-2 rounded-xl flex items-center gap-1.5 cursor-pointer transition-colors ${
              subTab === 'paid'
                ? 'bg-emerald-700 text-white'
                : 'bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>මුදල් ගෙවූ පබ්ලිෂර් ලැයිස්තුව ({completedWithdrawals.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('chat')}
            className={`px-4 py-2 rounded-xl flex items-center gap-1.5 cursor-pointer transition-colors ${
              subTab === 'chat'
                ? 'bg-[#092B63] text-white'
                : chatUnreadCount > 0
                ? 'bg-rose-50 text-rose-800 border border-rose-200 hover:bg-rose-100'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span>Partner Live Chat</span>
            {chatUnreadCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-black">
                {chatUnreadCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setSubTab('policies')}
            className={`px-4 py-2 rounded-xl flex items-center gap-1.5 cursor-pointer transition-colors ${
              subTab === 'policies'
                ? 'bg-[#092B63] text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Scale className="w-3.5 h-3.5" />
            <span>Publisher Policies (Terms &amp; Privacy)</span>
          </button>
        </div>
      </div>

      {loadError && (
        <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 text-xs text-rose-800 font-bold flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{loadError}</span>
        </div>
      )}

      {/* ==================== CREATE / EDIT CREATOR FORM PANEL ==================== */}
      {formOpen && (
        <form
          ref={formRef}
          onSubmit={handleSavePublisher}
          className="bg-white rounded-3xl border border-blue-200 p-5 sm:p-7 shadow-md space-y-6 text-xs"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div>
              <h4 className="text-base font-black text-[#092B63]">
                {editingPubId ? 'Content Creator / Promo Code සංශෝධනය' : 'නව Content Creator & Promo Code ලියාපදිංචිය'}
              </h4>
              <p className="text-[11px] text-slate-500 mt-0.5">
                ලියාපදිංචි Email ලිපිනය Username ලෙසත්, NIC අංකය Password ලෙසත් /publisher පිවිසුමට භාවිතා වේ.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setFormOpen(false);
                resetForm();
              }}
              className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {formError && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 font-bold">
              {formError}
            </div>
          )}

          {/* Group 1: Creator Identity */}
          <div className="space-y-3">
            <h5 className="font-black text-slate-800 uppercase tracking-wider text-[11px]">
              1. පෞද්ගලික හා පිවිසුම් තොරතුරු
            </h5>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block font-bold text-slate-700 mb-1">සම්පූර්ණ නම *</label>
                <input
                  type="text"
                  required
                  value={fFullName}
                  onChange={(e) => setFFullName(e.target.value)}
                  placeholder="උදා: කසුන් පෙරේරා"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">උපන් දිනය (DOB)</label>
                <input
                  type="date"
                  value={fDob}
                  onChange={(e) => setFDob(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  NIC අංකය (Login Password) {editingPubId ? '(වෙනස් නොකරන්නේ නම් හිස්ව තබන්න)' : '*'}
                </label>
                <input
                  type="text"
                  required={!editingPubId}
                  value={fNic}
                  onChange={(e) => setFNic(e.target.value)}
                  placeholder="981234567V හෝ 200012345678"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">WhatsApp අංකය *</label>
                <input
                  type="text"
                  required
                  value={fWhatsapp}
                  onChange={(e) => setFWhatsapp(e.target.value)}
                  placeholder="0771234567"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Email ලිපිනය (Login Username) *</label>
                <input
                  type="email"
                  required
                  value={fEmail}
                  onChange={(e) => setFEmail(e.target.value)}
                  placeholder="creator@gmail.com"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Social Channel URL</label>
                <input
                  type="text"
                  value={fChannelUrl}
                  onChange={(e) => setFChannelUrl(e.target.value)}
                  placeholder="https://youtube.com/@..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
            </div>
          </div>

          {/* Group 2: Bank Account Details */}
          <div className="space-y-3 pt-2 border-t border-slate-100">
            <h5 className="font-black text-slate-800 uppercase tracking-wider text-[11px]">
              2. බැංකු ගිණුම් තොරතුරු (Withdrawals සඳහා)
            </h5>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block font-bold text-slate-700 mb-1">බැංකුවේ නම</label>
                <input
                  type="text"
                  value={fBankName}
                  onChange={(e) => setFBankName(e.target.value)}
                  placeholder="Commercial Bank / BOC / HNB"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">ශාඛාව (Branch)</label>
                <input
                  type="text"
                  value={fBankBranch}
                  onChange={(e) => setFBankBranch(e.target.value)}
                  placeholder="Colombo / Kurunegala"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">ගිණුම් හිමියාගේ නම</label>
                <input
                  type="text"
                  value={fBankHolder}
                  onChange={(e) => setFBankHolder(e.target.value)}
                  placeholder="K. Perera"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">ගිණුම් අංකය</label>
                <input
                  type="text"
                  value={fBankAccNo}
                  onChange={(e) => setFBankAccNo(e.target.value)}
                  placeholder="8001234567"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
                />
              </div>
            </div>
          </div>

          {/* Group 3: Promo Code, Discount, Commission, Validity & Packages */}
          <div className="space-y-4 pt-2 border-t border-slate-100">
            <h5 className="font-black text-slate-800 uppercase tracking-wider text-[11px]">
              3. අනන්‍ය Promo Code, වට්ටම, කොමිස් හා වලංගු කාලය
            </h5>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block font-bold text-slate-700 mb-1">අනන්‍ය Promo Code *</label>
                <input
                  type="text"
                  required
                  value={fPromoCode}
                  onChange={(e) => setFPromoCode(e.target.value.toUpperCase().replace(/\s+/g, ''))}
                  placeholder="KASUN10"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono font-black text-[#092B63] uppercase"
                />
                <p className="text-[10px] text-slate-500 mt-1">
                  එක් Promo Code එකක් එක් Creator කෙනෙකුට පමණක් වලංගු වේ (1-to-1 Unique).
                </p>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">සිසු වට්ටම (Student Discount)</label>
                <div className="flex gap-1.5">
                  <select
                    value={fDiscountType}
                    onChange={(e) => setFDiscountType(e.target.value as PublisherValueType)}
                    className="px-2.5 py-2 rounded-xl border border-slate-300 bg-white font-bold"
                  >
                    <option value="percentage">%</option>
                    <option value="fixed">රු.</option>
                  </select>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={fDiscountValue}
                    onChange={(e) => setFDiscountValue(e.target.value)}
                    className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-slate-300 font-bold tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Creator කොමිස් මුදල (Commission)</label>
                <div className="flex gap-1.5">
                  <select
                    value={fCommissionType}
                    onChange={(e) => setFCommissionType(e.target.value as PublisherValueType)}
                    className="px-2.5 py-2 rounded-xl border border-slate-300 bg-white font-bold"
                  >
                    <option value="percentage">%</option>
                    <option value="fixed">රු.</option>
                  </select>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={fCommissionValue}
                    onChange={(e) => setFCommissionValue(e.target.value)}
                    className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-slate-300 font-bold tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">PayHere ගාස්තුව (%) &amp; ගණනය</label>
                <div className="flex gap-1.5">
                  <input
                    type="number"
                    min="0"
                    max="25"
                    step="0.1"
                    value={fPayHereFee}
                    onChange={(e) => setFPayHereFee(e.target.value)}
                    title="PayHere Gateway Fee %"
                    className="w-16 px-2.5 py-2 rounded-xl border border-slate-300 font-bold tabular-nums"
                  />
                  <select
                    value={fCommissionBase}
                    onChange={(e) => setFCommissionBase(e.target.value as PublisherCommissionBase)}
                    className="flex-1 min-w-0 px-2.5 py-2 rounded-xl border border-slate-300 bg-white font-semibold"
                  >
                    <option value="net_after_gateway">PayHere, Service &amp; Tx ගාස්තු අඩු කළ පසු</option>
                    <option value="paid_amount">මුළු ගෙවූ මුදල මත</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Service Fee & Transaction Fee Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 bg-blue-50/40 border border-blue-200 rounded-2xl p-4">
              <div>
                <label className="block font-bold text-slate-800 mb-1">
                  සේවා ගාස්තුව (Service Fee — % හෝ රු.)
                </label>
                <div className="flex gap-1.5">
                  <select
                    value={fServiceFeeType}
                    onChange={(e) => setFServiceFeeType(e.target.value as PublisherValueType)}
                    className="px-2.5 py-2 rounded-xl border border-slate-300 bg-white font-bold"
                  >
                    <option value="fixed">රු.</option>
                    <option value="percentage">%</option>
                  </select>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={fServiceFeeValue}
                    onChange={(e) => setFServiceFeeValue(e.target.value)}
                    placeholder="0"
                    className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-slate-300 bg-white font-bold tabular-nums"
                  />
                </div>
                <p className="text-[10px] text-slate-500 mt-1">
                  කොමිස් ගණනයට පෙර සෑම ගෙවීමකින්ම අඩු වන සේවා ගාස්තුව.
                </p>
              </div>

              <div>
                <label className="block font-bold text-slate-800 mb-1">
                  ගනුදෙනු ගාස්තුව (Transaction Fee — % හෝ රු.)
                </label>
                <div className="flex gap-1.5">
                  <select
                    value={fTxFeeType}
                    onChange={(e) => setFTxFeeType(e.target.value as PublisherValueType)}
                    className="px-2.5 py-2 rounded-xl border border-slate-300 bg-white font-bold"
                  >
                    <option value="fixed">රු.</option>
                    <option value="percentage">%</option>
                  </select>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={fTxFeeValue}
                    onChange={(e) => setFTxFeeValue(e.target.value)}
                    placeholder="0"
                    className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-slate-300 bg-white font-bold tabular-nums"
                  />
                </div>
                <p className="text-[10px] text-slate-500 mt-1">
                  කොමිස් ගණනයට පෙර සෑම ගෙවීමකින්ම අඩු වන ගනුදෙනු ගාස්තුව.
                </p>
              </div>

              <div>
                <label className="block font-bold text-slate-800 mb-1">
                  පෙරදසුන් පැකේජය (Fee Preview Package)
                </label>
                <select
                  value={fPreviewPkg}
                  onChange={(e) => setFPreviewPkg(e.target.value as CheckoutPackageSelection)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-bold"
                >
                  {PACKAGE_OPTIONS.map((opt) => {
                    const priceMap: Record<CheckoutPackageSelection, number> = {
                      silver: packages.find((p) => p.tier === 'silver')?.discountedPrice ?? 1500,
                      gold: packages.find((p) => p.tier === 'gold')?.discountedPrice ?? 4500,
                      premium: packages.find((p) => p.tier === 'premium')?.discountedPrice ?? 6000,
                      video_course: 5000,
                    };
                    return (
                      <option key={opt.id} value={opt.id}>
                        {opt.label} (රු. {priceMap[opt.id].toLocaleString()})
                      </option>
                    );
                  })}
                </select>
                <p className="text-[10px] text-slate-500 mt-1">
                  පහළින් සජීවී ගාස්තු හා කොමිස් ගණනය නරඹන්න.
                </p>
              </div>
            </div>

            {/* Live Commission & Fee Deduction Preview Calculator */}
            {(() => {
              const priceMap: Record<CheckoutPackageSelection, number> = {
                silver: packages.find((p) => p.tier === 'silver')?.discountedPrice ?? 1500,
                gold: packages.find((p) => p.tier === 'gold')?.discountedPrice ?? 4500,
                premium: packages.find((p) => p.tier === 'premium')?.discountedPrice ?? 6000,
                video_course: 5000,
              };
              const gross = priceMap[fPreviewPkg] ?? 6000;
              const phSim = computeCommissionPreview({
                grossAmount: gross,
                discountType: fDiscountType,
                discountValue: Number(fDiscountValue) || 0,
                commissionType: fCommissionType,
                commissionValue: Number(fCommissionValue) || 0,
                commissionBase: fCommissionBase,
                payhereFeePercent: Number(fPayHereFee) >= 0 ? Number(fPayHereFee) : 4,
                serviceFeeType: fServiceFeeType,
                serviceFeeValue: Number(fServiceFeeValue) || 0,
                transactionFeeType: fTxFeeType,
                transactionFeeValue: Number(fTxFeeValue) || 0,
                isPayHere: true,
              });
              const bankSim = computeCommissionPreview({
                grossAmount: gross,
                discountType: fDiscountType,
                discountValue: Number(fDiscountValue) || 0,
                commissionType: fCommissionType,
                commissionValue: Number(fCommissionValue) || 0,
                commissionBase: fCommissionBase,
                payhereFeePercent: Number(fPayHereFee) >= 0 ? Number(fPayHereFee) : 4,
                serviceFeeType: fServiceFeeType,
                serviceFeeValue: Number(fServiceFeeValue) || 0,
                transactionFeeType: fTxFeeType,
                transactionFeeValue: Number(fTxFeeValue) || 0,
                isPayHere: false,
              });
              return (
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 grid grid-cols-1 md:grid-cols-2 gap-3 text-[11px] tabular-nums">
                  <div className="bg-white rounded-xl border border-indigo-200 p-3 space-y-1">
                    <div className="font-black text-indigo-900">
                      PayHere Online Preview ({getCheckoutPackageDisplayName(fPreviewPkg)})
                    </div>
                    <div className="text-slate-600">
                      Original: <strong>රු. {phSim.gross.toLocaleString()}</strong> → Student Paid:{' '}
                      <strong>රු. {phSim.paid.toLocaleString()}</strong>
                    </div>
                    <div className="text-rose-700">
                      PayHere ({fPayHereFee || 0}%): -රු. {phSim.phFee.toLocaleString()} · Service: -රු.{' '}
                      {phSim.svcFee.toLocaleString()} · Tx: -රු. {phSim.txFee.toLocaleString()}
                    </div>
                    <div className="font-black text-emerald-700">
                      Net Base: රු. {phSim.net.toLocaleString()} ⇒ Creator කොමිස්: +රු.{' '}
                      {phSim.comm.toLocaleString()}
                    </div>
                  </div>

                  <div className="bg-white rounded-xl border border-emerald-200 p-3 space-y-1">
                    <div className="font-black text-emerald-900">
                      Bank Deposit / LankaQR Preview ({getCheckoutPackageDisplayName(fPreviewPkg)})
                    </div>
                    <div className="text-slate-600">
                      Original: <strong>රු. {bankSim.gross.toLocaleString()}</strong> → Student Paid:{' '}
                      <strong>රු. {bankSim.paid.toLocaleString()}</strong>
                    </div>
                    <div className="text-rose-700">
                      PayHere: රු. 0 · Service: -රු. {bankSim.svcFee.toLocaleString()} · Tx: -රු.{' '}
                      {bankSim.txFee.toLocaleString()}
                    </div>
                    <div className="font-black text-emerald-700">
                      Net Base: රු. {bankSim.net.toLocaleString()} ⇒ Creator කොමිස්: +රු.{' '}
                      {bankSim.comm.toLocaleString()}
                    </div>
                  </div>
                </div>
              );
            })()}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Validity */}
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-2.5">
                <div className="font-bold text-slate-800">Promo Code වලංගු කාලසීමාව</div>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex items-center gap-2 cursor-pointer font-bold text-slate-700">
                    <input
                      type="radio"
                      name="pub-validity"
                      checked={fIsLifetime}
                      onChange={() => setFIsLifetime(true)}
                    />
                    <span>Lifetime (සදාකාලිකව)</span>
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer font-bold text-slate-700">
                    <input
                      type="radio"
                      name="pub-validity"
                      checked={!fIsLifetime}
                      onChange={() => setFIsLifetime(false)}
                    />
                    <span>නියමිත දිනයක් දක්වා (Custom Date)</span>
                  </label>
                </div>
                {!fIsLifetime && (
                  <input
                    type="date"
                    value={fValidUntil}
                    onChange={(e) => setFValidUntil(e.target.value)}
                    className="w-full sm:w-64 px-3 py-2 rounded-xl border border-slate-300 bg-white"
                  />
                )}
              </div>

              {/* Allowed Packages */}
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-2.5">
                <div className="font-bold text-slate-800">Promo Code අදාළ පැකේජ</div>
                <div className="flex flex-wrap gap-2">
                  {PACKAGE_OPTIONS.map((pkg) => {
                    const selected = fAllowedPkgs.includes(pkg.id);
                    return (
                      <button
                        key={pkg.id}
                        type="button"
                        onClick={() => toggleAllowedPkg(pkg.id)}
                        className={`px-3 py-1.5 rounded-xl border font-bold text-[11px] cursor-pointer transition-colors ${
                          selected
                            ? 'bg-[#092B63] text-white border-[#092B63]'
                            : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-100'
                        }`}
                      >
                        {pkg.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-center">
              <div className="lg:col-span-2">
                <label className="block font-bold text-slate-700 mb-1">Admin සටහන් (Notes)</label>
                <input
                  type="text"
                  value={fNotes}
                  onChange={(e) => setFNotes(e.target.value)}
                  placeholder="TikTok / YouTube ප්‍රවර්ධන සටහන්"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <label className="inline-flex items-center gap-2 font-bold text-slate-800 pt-4 cursor-pointer">
                <input
                  type="checkbox"
                  checked={fIsActive}
                  onChange={(e) => setFIsActive(e.target.checked)}
                />
                <span>ගිණුම සහ Promo Code සක්‍රියයි (Active)</span>
              </label>
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-3 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => {
                setFormOpen(false);
                resetForm();
              }}
              className="px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer"
            >
              අවලංගු කරන්න
            </button>
            <button
              type="submit"
              disabled={isSavingForm}
              className="px-6 py-2.5 rounded-xl bg-[#092B63] hover:bg-[#164B9B] disabled:opacity-60 text-white font-extrabold flex items-center gap-2 cursor-pointer"
            >
              {isSavingForm ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
              <span>{editingPubId ? 'වෙනස්කම් සුරකින්න' : 'Creator හා Promo Code සුරකින්න'}</span>
            </button>
          </div>
        </form>
      )}

      {/* ==================== SUB-TAB 1: CREATORS & PROMO CODES ==================== */}
      {subTab === 'creators' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={creatorSearch}
                onChange={(e) => setCreatorSearch(e.target.value)}
                placeholder="නම, Promo Code, Email හෝ WhatsApp මගින් සොයන්න..."
                className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-slate-300 text-xs"
              />
            </div>
            <div className="text-xs font-bold text-slate-500">
              පෙන්වන ගණන: {filteredPublishers.length} / {approvedPublishers.length}
            </div>
          </div>

          {isLoading && publishers.length === 0 ? (
            <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center space-y-2">
              <Loader2 className="w-7 h-7 text-[#092B63] animate-spin mx-auto" />
              <p className="text-xs font-bold text-slate-600">Creators පූරණය වෙමින් පවතී...</p>
            </div>
          ) : filteredPublishers.length === 0 ? (
            <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center text-xs text-slate-500">
              තවම අනුමත Content Creators නොමැත. ඉහළ ඇති &ldquo;නව Creator &amp; Promo Code&rdquo; බොත්තම ඔබන්න හෝ Pending Creators පරීක්ෂා කරන්න.
            </div>
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
              {filteredPublishers.map((pub) => {
                const nicVisible = showNicId === pub.id;
                const waUrl = buildPublisherWhatsAppUrl(pub);
                return (
                  <div
                    key={pub.id}
                    className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 text-xs shadow-2xs"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-black text-slate-900">{pub.fullName}</span>
                          {pub.approvalStatus === 'rejected' ? (
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-200">
                              Rejected
                            </span>
                          ) : (
                            <span
                              className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                                pub.isActive
                                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                  : 'bg-rose-50 text-rose-700 border border-rose-200'
                              }`}
                            >
                              {pub.isActive ? 'Active' : 'Inactive'}
                            </span>
                          )}
                        </div>
                        <div className="text-slate-600">
                          Email (User): <strong className="text-slate-900">{pub.email}</strong>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-slate-600">
                          <span>
                            NIC (Pass):{' '}
                            <strong className="font-mono text-slate-900">
                              {nicVisible ? pub.nicNumber || '—' : '••••••••'}
                            </strong>
                          </span>
                          <button
                            type="button"
                            onClick={() => setShowNicId(nicVisible ? null : pub.id)}
                            className="text-[#092B63] hover:underline font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            {nicVisible ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                            <span>{nicVisible ? 'සඟවන්න' : 'පෙන්වන්න'}</span>
                          </button>
                          <span className="text-slate-400">·</span>
                          <span className="font-mono">{pub.whatsapp}</span>
                        </div>
                      </div>

                      {/* Promo Badge */}
                      <div className="bg-blue-50 border border-blue-200 rounded-xl px-3 py-2 flex items-center gap-2">
                        <div>
                          <div className="text-[10px] font-bold text-blue-700 uppercase">Promo Code</div>
                          <div className="font-mono font-black text-sm text-[#092B63]">
                            {pub.promoCode}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
                              void navigator.clipboard.writeText(pub.promoCode || '').catch(() => {});
                            }
                            setCopiedPromoId(pub.id);
                            setTimeout(() => setCopiedPromoId(null), 1800);
                          }}
                          className="p-1.5 rounded-lg bg-white border border-blue-200 text-[#092B63] cursor-pointer"
                          title="Copy Promo Code"
                        >
                          {copiedPromoId === pub.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>

                    {/* Terms & Bank Snapshot */}
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 bg-slate-50 border border-slate-200 rounded-xl p-3">
                      <div>
                        <span className="text-[10px] text-slate-500 block">සිසු වට්ටම</span>
                        <span className="font-black text-slate-900">
                          {pub.discountType === 'percentage'
                            ? `${Number(pub.discountValue ?? 0)}%`
                            : `රු. ${Number(pub.discountValue ?? 0).toLocaleString()}`}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-500 block">Creator කොමිස්</span>
                        <span className="font-black text-emerald-700">
                          {pub.commissionType === 'percentage'
                            ? `${Number(pub.commissionValue ?? 0)}%`
                            : `රු. ${Number(pub.commissionValue ?? 0).toLocaleString()}`}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-500 block">අඩුවන ගාස්තු</span>
                        <span className="font-bold text-rose-700 text-[11px]">
                          PH {pub.payhereFeePercent}%
                          {Number(pub.serviceFeeValue || 0) > 0
                            ? ` · Svc ${
                                pub.serviceFeeType === 'percentage'
                                  ? `${pub.serviceFeeValue}%`
                                  : `රු.${pub.serviceFeeValue}`
                              }`
                            : ''}
                          {Number(pub.transactionFeeValue || 0) > 0
                            ? ` · Tx ${
                                pub.transactionFeeType === 'percentage'
                                  ? `${pub.transactionFeeValue}%`
                                  : `රු.${pub.transactionFeeValue}`
                              }`
                            : ''}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-500 block">වලංගු කාලය</span>
                        <span className="font-bold text-slate-800">
                          {pub.isLifetime ? 'Lifetime' : pub.validUntil ? pub.validUntil.slice(0, 10) : '—'}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-500 block">සිසු ලියාපදිංචි</span>
                        <span className="font-black text-[#092B63] tabular-nums">
                          {pub.totalReferrals ?? 0}
                        </span>
                      </div>
                    </div>

                    {/* Balances */}
                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="rounded-xl border border-slate-200 py-2 px-2">
                        <div className="text-[10px] text-slate-500 font-bold">Main Balance</div>
                        <div className="font-black text-[#092B63] tabular-nums">
                          රු. {(pub.mainBalance ?? 0).toLocaleString()}
                        </div>
                      </div>
                      <div className="rounded-xl border border-amber-200 bg-amber-50/40 py-2 px-2">
                        <div className="text-[10px] text-amber-800 font-bold">Pending</div>
                        <div className="font-black text-amber-900 tabular-nums">
                          රු. {(pub.pendingBalance ?? 0).toLocaleString()}
                        </div>
                      </div>
                      <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 py-2 px-2">
                        <div className="text-[10px] text-emerald-800 font-bold">Paid Total</div>
                        <div className="font-black text-emerald-800 tabular-nums">
                          රු. {(pub.completedTotal ?? 0).toLocaleString()}
                        </div>
                      </div>
                    </div>

                    {pub.bankAccountNumber && (
                      <div className="text-[11px] text-slate-600 bg-slate-50 rounded-xl px-3 py-2 border border-slate-200">
                        බැංකුව: <strong>{pub.bankName}</strong> ({pub.bankBranch || '-'}) · {pub.bankAccountHolder} ·{' '}
                        <span className="font-mono font-bold text-slate-900">{pub.bankAccountNumber}</span>
                      </div>
                    )}

                    {/* Action Footer */}
                    <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) =>
                          openWhatsAppBusinessDirect(
                            pub.whatsapp,
                            buildPublisherWhatsAppMessage(pub),
                            e
                          )
                        }
                        className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>WhatsApp Business මගින් Login විස්තර හා Promo Code යවන්න</span>
                      </a>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleTogglePublisherActive(pub)}
                          className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer"
                        >
                          {pub.isActive ? 'අක්‍රිය කරන්න' : 'සක්‍රිය කරන්න'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(pub)}
                          className="px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-[#092B63] font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Edit className="w-3.5 h-3.5" />
                          <span>සංශෝධනය</span>
                        </button>
                        {confirmDeletePubId === pub.id ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={isDeletingPubId === pub.id}
                              onClick={() => void handleConfirmDeletePublisher(pub.id)}
                              className="px-2.5 py-1.5 rounded-lg bg-rose-600 text-white font-bold cursor-pointer"
                            >
                              මකන්න
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeletePubId(null)}
                              className="px-2 py-1.5 rounded-lg bg-slate-100 text-slate-700 font-bold cursor-pointer"
                            >
                              නැත
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeletePubId(pub.id)}
                            className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                            title="ඉවත් කරන්න"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ==================== SUB-TAB 1B: PENDING SELF-REGISTERED CREATORS ==================== */}
      {subTab === 'pending' && (
        <div className="space-y-4">
          {approvingPub && (
            <form
              onSubmit={handleConfirmApprovePending}
              className="bg-white rounded-3xl border-2 border-indigo-300 p-5 sm:p-7 shadow-md space-y-5 text-xs"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h4 className="text-base font-black text-indigo-950 flex items-center gap-2">
                    <UserCheck className="w-5 h-5 text-indigo-700" />
                    <span>Pending Creator අනුමත කර Promo Code ලබාදීම: {approvingPub.fullName}</span>
                  </h4>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {approvingPub.email} · {approvingPub.whatsapp}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setApprovingPub(null)}
                  className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {appError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 font-bold">
                  {appError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    ලබාදෙන අනන්‍ය Promo Code *
                  </label>
                  <input
                    type="text"
                    required
                    value={appPromoCode}
                    onChange={(e) =>
                      setAppPromoCode(e.target.value.toUpperCase().replace(/\s+/g, ''))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono font-black text-[#092B63] uppercase"
                  />
                  {approvingPub.requestedPromoCode && (
                    <p className="text-[10px] text-indigo-700 font-bold mt-1">
                      ඉල්ලූ Promo Code: {approvingPub.requestedPromoCode}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">සිසු වට්ටම</label>
                  <div className="flex gap-1.5">
                    <select
                      value={appDiscountType}
                      onChange={(e) => setAppDiscountType(e.target.value as PublisherValueType)}
                      className="px-2.5 py-2 rounded-xl border border-slate-300 bg-white font-bold"
                    >
                      <option value="percentage">%</option>
                      <option value="fixed">රු.</option>
                    </select>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={appDiscountValue}
                      onChange={(e) => setAppDiscountValue(e.target.value)}
                      className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-slate-300 font-bold tabular-nums"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Creator කොමිස් (10% Default)</label>
                  <div className="flex gap-1.5">
                    <select
                      value={appCommType}
                      onChange={(e) => setAppCommType(e.target.value as PublisherValueType)}
                      className="px-2.5 py-2 rounded-xl border border-slate-300 bg-white font-bold"
                    >
                      <option value="percentage">%</option>
                      <option value="fixed">රු.</option>
                    </select>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={appCommValue}
                      onChange={(e) => setAppCommValue(e.target.value)}
                      className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-slate-300 font-bold tabular-nums"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">PayHere Fee % &amp; ගණනය</label>
                  <div className="flex gap-1.5">
                    <input
                      type="number"
                      min="0"
                      max="25"
                      step="0.1"
                      value={appPayHereFee}
                      onChange={(e) => setAppPayHereFee(e.target.value)}
                      className="w-16 px-2.5 py-2 rounded-xl border border-slate-300 font-bold tabular-nums"
                    />
                    <select
                      value={appCommBase}
                      onChange={(e) => setAppCommBase(e.target.value as PublisherCommissionBase)}
                      className="flex-1 min-w-0 px-2.5 py-2 rounded-xl border border-slate-300 bg-white font-semibold"
                    >
                      <option value="net_after_gateway">PayHere, Service &amp; Tx ගාස්තු අඩු කළ පසු</option>
                      <option value="paid_amount">මුළු ගෙවූ මුදල මත</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Service Fee & Transaction Fee Row for Pending Creator Approval */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-indigo-50/40 border border-indigo-200 rounded-2xl p-4">
                <div>
                  <label className="block font-bold text-slate-800 mb-1">
                    සේවා ගාස්තුව (Service Fee — % / රු.)
                  </label>
                  <div className="flex gap-1.5">
                    <select
                      value={appServiceFeeType}
                      onChange={(e) => setAppServiceFeeType(e.target.value as PublisherValueType)}
                      className="px-2.5 py-2 rounded-xl border border-slate-300 bg-white font-bold"
                    >
                      <option value="fixed">රු.</option>
                      <option value="percentage">%</option>
                    </select>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={appServiceFeeValue}
                      onChange={(e) => setAppServiceFeeValue(e.target.value)}
                      className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-slate-300 bg-white font-bold tabular-nums"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-800 mb-1">
                    ගනුදෙනු ගාස්තුව (Transaction Fee — % / රු.)
                  </label>
                  <div className="flex gap-1.5">
                    <select
                      value={appTxFeeType}
                      onChange={(e) => setAppTxFeeType(e.target.value as PublisherValueType)}
                      className="px-2.5 py-2 rounded-xl border border-slate-300 bg-white font-bold"
                    >
                      <option value="fixed">රු.</option>
                      <option value="percentage">%</option>
                    </select>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={appTxFeeValue}
                      onChange={(e) => setAppTxFeeValue(e.target.value)}
                      className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-slate-300 bg-white font-bold tabular-nums"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-800 mb-1">Preview Package</label>
                  <select
                    value={appPreviewPkg}
                    onChange={(e) => setAppPreviewPkg(e.target.value as CheckoutPackageSelection)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-bold"
                  >
                    {PACKAGE_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {(() => {
                const priceMap: Record<CheckoutPackageSelection, number> = {
                  silver: packages.find((p) => p.tier === 'silver')?.discountedPrice ?? 1500,
                  gold: packages.find((p) => p.tier === 'gold')?.discountedPrice ?? 4500,
                  premium: packages.find((p) => p.tier === 'premium')?.discountedPrice ?? 6000,
                  video_course: 5000,
                };
                const gross = priceMap[appPreviewPkg] ?? 6000;
                const phSim = computeCommissionPreview({
                  grossAmount: gross,
                  discountType: appDiscountType,
                  discountValue: Number(appDiscountValue) || 0,
                  commissionType: appCommType,
                  commissionValue: Number(appCommValue) || 0,
                  commissionBase: appCommBase,
                  payhereFeePercent: Number(appPayHereFee) >= 0 ? Number(appPayHereFee) : 4,
                  serviceFeeType: appServiceFeeType,
                  serviceFeeValue: Number(appServiceFeeValue) || 0,
                  transactionFeeType: appTxFeeType,
                  transactionFeeValue: Number(appTxFeeValue) || 0,
                  isPayHere: true,
                });
                const bankSim = computeCommissionPreview({
                  grossAmount: gross,
                  discountType: appDiscountType,
                  discountValue: Number(appDiscountValue) || 0,
                  commissionType: appCommType,
                  commissionValue: Number(appCommValue) || 0,
                  commissionBase: appCommBase,
                  payhereFeePercent: Number(appPayHereFee) >= 0 ? Number(appPayHereFee) : 4,
                  serviceFeeType: appServiceFeeType,
                  serviceFeeValue: Number(appServiceFeeValue) || 0,
                  transactionFeeType: appTxFeeType,
                  transactionFeeValue: Number(appTxFeeValue) || 0,
                  isPayHere: false,
                });
                return (
                  <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 grid grid-cols-1 md:grid-cols-2 gap-3 text-[11px] tabular-nums">
                    <div className="bg-white rounded-xl border border-indigo-200 p-3 space-y-1">
                      <div className="font-black text-indigo-900">
                        PayHere Online Preview ({getCheckoutPackageDisplayName(appPreviewPkg)})
                      </div>
                      <div className="text-rose-700">
                        Paid: රු. {phSim.paid.toLocaleString()} · PH: -රු. {phSim.phFee.toLocaleString()} ·
                        Service: -රු. {phSim.svcFee.toLocaleString()} · Tx: -රු. {phSim.txFee.toLocaleString()}
                      </div>
                      <div className="font-black text-emerald-700">
                        Net: රු. {phSim.net.toLocaleString()} ⇒ Creator කොමිස්: +රු. {phSim.comm.toLocaleString()}
                      </div>
                    </div>
                    <div className="bg-white rounded-xl border border-emerald-200 p-3 space-y-1">
                      <div className="font-black text-emerald-900">
                        Bank / LankaQR Preview ({getCheckoutPackageDisplayName(appPreviewPkg)})
                      </div>
                      <div className="text-rose-700">
                        Paid: රු. {bankSim.paid.toLocaleString()} · PH: රු. 0 · Service: -රු.{' '}
                        {bankSim.svcFee.toLocaleString()} · Tx: -රු. {bankSim.txFee.toLocaleString()}
                      </div>
                      <div className="font-black text-emerald-700">
                        Net: රු. {bankSim.net.toLocaleString()} ⇒ Creator කොමිස්: +රු.{' '}
                        {bankSim.comm.toLocaleString()}
                      </div>
                    </div>
                  </div>
                );
              })()}

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-2">
                  <div className="font-bold text-slate-800">Promo Code වලංගු කාලය</div>
                  <div className="flex flex-wrap gap-3">
                    <label className="inline-flex items-center gap-2 font-bold cursor-pointer">
                      <input
                        type="radio"
                        checked={appIsLifetime}
                        onChange={() => setAppIsLifetime(true)}
                      />
                      <span>Lifetime</span>
                    </label>
                    <label className="inline-flex items-center gap-2 font-bold cursor-pointer">
                      <input
                        type="radio"
                        checked={!appIsLifetime}
                        onChange={() => setAppIsLifetime(false)}
                      />
                      <span>Custom Date</span>
                    </label>
                  </div>
                  {!appIsLifetime && (
                    <input
                      type="date"
                      value={appValidUntil}
                      onChange={(e) => setAppValidUntil(e.target.value)}
                      className="w-full sm:w-64 px-3 py-2 rounded-xl border border-slate-300 bg-white"
                    />
                  )}
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-2">
                  <div className="font-bold text-slate-800">අදාළ පැකේජ</div>
                  <div className="flex flex-wrap gap-2">
                    {PACKAGE_OPTIONS.map((pkg) => {
                      const sel = appAllowedPkgs.includes(pkg.id);
                      return (
                        <button
                          key={pkg.id}
                          type="button"
                          onClick={() =>
                            setAppAllowedPkgs((prev) =>
                              prev.includes(pkg.id)
                                ? prev.filter((i) => i !== pkg.id)
                                : [...prev, pkg.id]
                            )
                          }
                          className={`px-3 py-1.5 rounded-xl border font-bold text-[11px] cursor-pointer ${
                            sel
                              ? 'bg-[#092B63] text-white border-[#092B63]'
                              : 'bg-white text-slate-600 border-slate-300'
                          }`}
                        >
                          {pkg.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap justify-end gap-3 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setApprovingPub(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-bold cursor-pointer"
                >
                  අවලංගු කරන්න
                </button>
                <button
                  type="submit"
                  disabled={isApproving}
                  className="px-6 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white font-extrabold flex items-center gap-1.5 cursor-pointer"
                >
                  {isApproving ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                  <span>අනුමත කර Promo Code සක්‍රිය කරන්න</span>
                </button>
              </div>
            </form>
          )}

          {pendingPublishers.length === 0 ? (
            <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center text-xs text-slate-500">
              දැනට Admin අනුමැතිය බලාපොරොත්තුවෙන් සිටින ස්වයං ලියාපදිංචි (/publisher/register) අයදුම්පත් නොමැත.
            </div>
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
              {pendingPublishers.map((pub) => {
                const nicVisible = showNicId === pub.id;
                return (
                  <div
                    key={pub.id}
                    className="bg-white rounded-2xl border-2 border-amber-200 p-5 space-y-4 text-xs shadow-2xs"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-black text-slate-900">{pub.fullName}</span>
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300">
                            Pending Approval
                          </span>
                        </div>
                        <div className="text-slate-600">
                          Email (User): <strong className="text-slate-900">{pub.email}</strong>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-slate-600">
                          <span>
                            NIC (Pass):{' '}
                            <strong className="font-mono text-slate-900">
                              {nicVisible ? pub.nicNumber || '—' : '••••••••'}
                            </strong>
                          </span>
                          <button
                            type="button"
                            onClick={() => setShowNicId(nicVisible ? null : pub.id)}
                            className="text-[#092B63] hover:underline font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            {nicVisible ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                            <span>{nicVisible ? 'සඟවන්න' : 'පෙන්වන්න'}</span>
                          </button>
                          <span>·</span>
                          <span className="font-mono">{pub.whatsapp}</span>
                        </div>
                        {pub.dateOfBirth && (
                          <div className="text-[11px] text-slate-500">DOB: {pub.dateOfBirth}</div>
                        )}
                      </div>

                      {pub.requestedPromoCode && (
                        <div className="bg-indigo-50 border border-indigo-200 rounded-xl px-3 py-2 text-right">
                          <div className="text-[10px] font-bold text-indigo-700 uppercase">
                            Requested Promo
                          </div>
                          <div className="font-mono font-black text-sm text-indigo-950">
                            {pub.requestedPromoCode}
                          </div>
                        </div>
                      )}
                    </div>

                    {pub.channelUrl && (
                      <div className="flex items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
                        <span className="truncate text-slate-700 font-semibold">{pub.channelUrl}</span>
                        <button
                          type="button"
                          onClick={() => openSafeExternalLink(pub.channelUrl || '')}
                          className="inline-flex items-center gap-1 text-[#092B63] font-bold shrink-0 cursor-pointer"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>නරඹන්න</span>
                        </button>
                      </div>
                    )}

                    {pub.bankAccountNumber && (
                      <div className="text-[11px] text-slate-600 bg-slate-50 rounded-xl px-3 py-2 border border-slate-200">
                        බැංකුව: <strong>{pub.bankName}</strong> ({pub.bankBranch || '-'}) · {pub.bankAccountHolder} ·{' '}
                        <span className="font-mono font-bold text-slate-900">{pub.bankAccountNumber}</span>
                      </div>
                    )}

                    {pub.notes && (
                      <div className="text-[11px] text-slate-600 bg-slate-50 rounded-xl px-3 py-2 border border-slate-200">
                        සටහන: {pub.notes}
                      </div>
                    )}

                    <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => handleOpenApprovePending(pub)}
                        className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold flex items-center gap-1.5 cursor-pointer"
                      >
                        <UserCheck className="w-4 h-4" />
                        <span>Approve &amp; Assign Promo Code</span>
                      </button>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void handleRejectPending(pub)}
                          className="px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 font-bold cursor-pointer"
                        >
                          ප්‍රතික්ෂේප කරන්න
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleConfirmDeletePublisher(pub.id)}
                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                          title="ඉවත් කරන්න"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          {rejectedPublishers.length > 0 && (
            <div className="bg-rose-50/50 rounded-3xl border border-rose-200 p-4 sm:p-5 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-black text-rose-900 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-600" />
                  <span>
                    ප්‍රතික්ෂේප කළ Creator අයදුම්පත් ({rejectedPublishers.length}) — දින 7කින් ඩේටාබේස් එකෙන් ස්වයංක්‍රීයව මැකේ
                  </span>
                </div>
                <span className="text-[11px] font-semibold text-rose-700">
                  Publisher Dashboard පිවිසුම අවහිර කර ඇත
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {rejectedPublishers.map((pub) => {
                  const baseIso = pub.rejectedAt || pub.createdAt;
                  const msLeft = baseIso ? new Date(baseIso).getTime() + 7 * 86400000 - Date.now() : NaN;
                  const daysLeft = !Number.isNaN(msLeft) ? Math.max(0, Math.ceil(msLeft / 86400000)) : 7;
                  return (
                    <div
                      key={`rej-pub-${pub.id}`}
                      className="bg-white rounded-2xl border border-rose-200 p-3.5 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <div className="font-bold text-slate-900 truncate">{pub.fullName}</div>
                        <div className="text-[11px] text-slate-500 truncate">
                          {pub.email} · {pub.whatsapp}
                        </div>
                        <div className="text-[10px] font-bold text-rose-700">
                          {daysLeft <= 0
                            ? 'දින 7 සම්පූර්ණයි — ඩේටාබේස් එකෙන් මැකෙමින් පවතී'
                            : `දින ${daysLeft}කින් ස්වයංක්‍රීයව මැකේ`}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleConfirmDeletePublisher(pub.id)}
                        className="px-3 py-1.5 rounded-lg bg-rose-100 hover:bg-rose-200 text-rose-900 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>දැන් මකන්න</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== SUB-TAB 2: ACTIVE WITHDRAWAL REQUESTS ==================== */}
      {subTab === 'withdrawals' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-3 flex flex-wrap gap-2 text-xs font-bold">
            {(
              [
                { id: 'all', label: `සියල්ල (${activeWithdrawals.length})` },
                { id: 'requested', label: 'Requested' },
                { id: 'accepted', label: 'Accepted' },
                { id: 'checking', label: 'Checking Mode' },
                { id: 'pending_bank', label: 'Pending Bank Receive' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setWdFilter(f.id)}
                className={`px-3.5 py-1.5 rounded-xl cursor-pointer transition-colors ${
                  wdFilter === f.id
                    ? 'bg-[#092B63] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {filteredActiveWithdrawals.length === 0 ? (
            <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center text-xs text-slate-500">
              මෙම කාණ්ඩයේ සැකසීමට ඇති Withdrawal ඉල්ලීම් නොමැත.
            </div>
          ) : (
            <div className="space-y-4">
              {filteredActiveWithdrawals.map((wd) => {
                const meta = WD_STAGE_META[wd.status] || WD_STAGE_META.requested;
                const isBusy = updatingWdId === wd.id;
                const auditItems = wd.commissions || [];
                const showBankAndAudit =
                  wd.status === 'checking' || wd.status === 'pending_bank';

                return (
                  <div
                    key={wd.id}
                    className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-4 text-xs"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-base font-black text-slate-900">
                            {wd.publisherName || 'Publisher'}
                          </span>
                          <span className="font-mono px-2 py-0.5 rounded-md bg-blue-50 text-[#092B63] font-bold">
                            {wd.promoCode}
                          </span>
                          <span className={`px-2.5 py-0.5 rounded-md border font-bold text-[11px] ${meta.tone}`}>
                            {meta.label}
                          </span>
                        </div>
                        <div className="text-slate-600">
                          Withdrawal ID: <span className="font-mono font-bold">{wd.id}</span> ·{' '}
                          ඉල්ලූ දිනය: <span className="tabular-nums">{formatDateTime(wd.requestedAt)}</span>
                        </div>
                        <div className="text-slate-500">
                          {wd.publisherEmail} · {wd.publisherWhatsapp} · ඇතුළත් සිසු ගෙවීම්: <strong>{wd.commissionsCount}</strong>
                        </div>
                      </div>

                      <div className="text-right">
                        <div className="text-[11px] font-bold text-slate-500">ගෙවිය යුතු මුදල</div>
                        <div className="text-2xl font-black text-[#092B63] tabular-nums">
                          රු. {Number(wd.amount ?? 0).toLocaleString('en-LK', { minimumFractionDigits: 2 })}
                        </div>
                      </div>
                    </div>

                    {/* Bank Account & Audit Section (highlighted in checking & pending_bank) */}
                    {showBankAndAudit && (
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 bg-slate-50 border border-slate-200 rounded-2xl p-4">
                        <div className="space-y-1.5">
                          <div className="font-black text-[#092B63] flex items-center gap-1.5">
                            <Building2 className="w-4 h-4" />
                            <span>Creator බැංකු ගිණුම් විස්තර (Bank Transfer Details)</span>
                          </div>
                          <div>බැංකුව: <strong>{wd.bankName || '—'}</strong> ({wd.bankBranch || '—'})</div>
                          <div>ගිණුම් හිමි නම: <strong>{wd.bankAccountHolder || '—'}</strong></div>
                          <div className="font-mono font-black text-sm text-[#092B63]">
                            {wd.bankAccountNumber || '—'}
                          </div>
                        </div>

                        <div className="space-y-2.5">
                          <div className="font-black text-[#092B63] flex items-center gap-1.5">
                            <FileText className="w-4 h-4" />
                            <span>Admin ගිණුම් පරීක්ෂණ වාර්තාව (Full Audit PDF)</span>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              disabled={downloadingAuditId === wd.id}
                              onClick={() => void handleDownloadAuditPdf(wd)}
                              className="px-4 py-2 rounded-xl bg-[#092B63] hover:bg-[#164B9B] disabled:opacity-60 text-white font-bold flex items-center gap-1.5 cursor-pointer"
                            >
                              {downloadingAuditId === wd.id ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                              ) : (
                                <Download className="w-4 h-4" />
                              )}
                              <span>Full Audit PDF බාගන්න</span>
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                setExpandedAuditId(expandedAuditId === wd.id ? null : wd.id)
                              }
                              className="px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-slate-700 font-bold cursor-pointer"
                            >
                              {expandedAuditId === wd.id
                                ? 'සිසු ගෙවීම් වගුව වසන්න'
                                : `සිසු ගෙවීම් පරීක්ෂා කරන්න (${auditItems.length})`}
                            </button>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Expanded Student Verification Table */}
                    {expandedAuditId === wd.id && (
                      <div className="border border-slate-200 rounded-2xl overflow-x-auto">
                        <table className="w-full text-left text-[11px]">
                          <thead className="bg-slate-100 text-slate-700 font-bold">
                            <tr>
                              <th className="py-2.5 px-3">සිසුවාගේ නම</th>
                              <th className="py-2.5 px-3">Username</th>
                              <th className="py-2.5 px-3">පැකේජය</th>
                              <th className="py-2.5 px-3">Method</th>
                              <th className="py-2.5 px-3 text-right">ගෙවූ මුදල</th>
                              <th className="py-2.5 px-3 text-right">PayHere Fee</th>
                              <th className="py-2.5 px-3 text-right">Service &amp; Tx Fees</th>
                              <th className="py-2.5 px-3 text-right">කොමිස් මුදල</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {auditItems.map((item) => {
                              const isPh =
                                (item.paymentMethod || '').toLowerCase() === 'payhere' ||
                                Number(item.payhereFeeAmount || 0) > 0;
                              const extraFees =
                                Number(item.serviceFeeAmount || 0) +
                                Number(item.transactionFeeAmount || 0);
                              return (
                                <tr key={item.id}>
                                  <td className="py-2 px-3 font-bold text-slate-900">{item.studentName}</td>
                                  <td className="py-2 px-3 font-mono text-slate-600">{item.studentUsername || '—'}</td>
                                  <td className="py-2 px-3">{getCheckoutPackageDisplayName(item.packageTier)}</td>
                                  <td className="py-2 px-3">
                                    <span
                                      className={`inline-block px-2 py-0.5 rounded font-bold text-[10px] ${
                                        isPh
                                          ? 'bg-indigo-50 text-indigo-800 border border-indigo-200'
                                          : 'bg-slate-100 text-slate-700 border border-slate-200'
                                      }`}
                                    >
                                      {isPh ? 'PayHere' : 'Bank / QR'}
                                    </span>
                                  </td>
                                  <td className="py-2 px-3 text-right tabular-nums">රු. {Number(item.paidAmount ?? 0).toLocaleString()}</td>
                                  <td className="py-2 px-3 text-right text-rose-700 tabular-nums">
                                    {Number(item.payhereFeeAmount ?? 0) > 0 ? `- රු. ${Number(item.payhereFeeAmount ?? 0).toLocaleString()}` : '0'}
                                  </td>
                                  <td className="py-2 px-3 text-right text-rose-700 tabular-nums">
                                    {extraFees > 0 ? (
                                      <span title={`Service: රු. ${item.serviceFeeAmount ?? 0} | Tx: රු. ${item.transactionFeeAmount ?? 0}`}>
                                        - රු. {extraFees.toLocaleString()}
                                      </span>
                                    ) : (
                                      '0'
                                    )}
                                  </td>
                                  <td className="py-2 px-3 text-right font-black text-emerald-700 tabular-nums">
                                    රු. {Number(item.commissionAmount ?? 0).toLocaleString()}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {/* Bank Ref & Note inputs when ready for bank payment */}
                    {wd.status === 'pending_bank' && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <input
                          type="text"
                          value={bankRefInputs[wd.id] ?? wd.bankReference ?? ''}
                          onChange={(e) =>
                            setBankRefInputs((prev) => ({ ...prev, [wd.id]: e.target.value }))
                          }
                          placeholder="බැංකු තැන්පතු යොමු අංකය (Bank Reference No.)"
                          className="px-3.5 py-2 rounded-xl border border-slate-300 font-mono"
                        />
                        <input
                          type="text"
                          value={adminNoteInputs[wd.id] ?? wd.adminNote ?? ''}
                          onChange={(e) =>
                            setAdminNoteInputs((prev) => ({ ...prev, [wd.id]: e.target.value }))
                          }
                          placeholder="විකල්ප Admin සටහන (Optional Note)"
                          className="px-3.5 py-2 rounded-xl border border-slate-300"
                        />
                      </div>
                    )}

                    {/* Workflow Progression Action Buttons */}
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                      <div className="text-[11px] text-slate-500">
                        සෑම පියවරකදීම Publisher Dashboard වෙත Notification යවනු ලැබේ.
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {wd.status === 'requested' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleWithdrawalStep(wd, 'accepted')}
                            className="px-4 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white font-bold cursor-pointer"
                          >
                            {isBusy ? 'සැකසෙමින්...' : '1. Accept Request'}
                          </button>
                        )}

                        {wd.status === 'accepted' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleWithdrawalStep(wd, 'checking')}
                            className="px-4 py-2 rounded-xl bg-indigo-700 hover:bg-indigo-800 disabled:opacity-60 text-white font-bold cursor-pointer"
                          >
                            {isBusy ? 'සැකසෙමින්...' : '2. Move to Checking Mode'}
                          </button>
                        )}

                        {wd.status === 'checking' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleWithdrawalStep(wd, 'pending_bank')}
                            className="px-4 py-2 rounded-xl bg-purple-700 hover:bg-purple-800 disabled:opacity-60 text-white font-bold cursor-pointer"
                          >
                            {isBusy ? 'සැකසෙමින්...' : '3. Mark Pending Bank Receive'}
                          </button>
                        )}

                        {wd.status === 'pending_bank' && (
                          confirmCompleteWdId === wd.id ? (
                            <div className="flex flex-wrap items-center gap-2 bg-emerald-50 border border-emerald-300 rounded-xl px-3 py-2">
                              <span className="font-bold text-emerald-900">
                                ගෙවීම සම්පූර්ණද? (ආපසු හැරවිය නොහැක)
                              </span>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleWithdrawalStep(wd, 'completed')}
                                className="px-3.5 py-1.5 rounded-lg bg-emerald-700 text-white font-bold cursor-pointer"
                              >
                                {isBusy ? 'සැකසෙමින්...' : 'තහවුරු කරන්න'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmCompleteWdId(null)}
                                className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 font-bold cursor-pointer"
                              >
                                නැත
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setConfirmCompleteWdId(wd.id)}
                              className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white font-bold flex items-center gap-1.5 cursor-pointer"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                              <span>4. Payment Completed ලෙස සලකුණු කරන්න</span>
                            </button>
                          )
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ==================== SUB-TAB 3: PAID PUBLISHERS LIST ==================== */}
      {subTab === 'paid' && (
        <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-sm">
          <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h4 className="text-base font-black text-emerald-900">
                මුදල් ගෙවා අවසන් කළ පබ්ලිෂර් ලැයිස්තුව (Paid Publishers)
              </h4>
              <p className="text-xs text-slate-500 mt-0.5">
                ගෙවා අවසන් කළ සියලුම Withdrawals සහ ඒවායේ සම්පූර්ණ ගිණුම් විගණන වාර්තා (Full Audit PDF) මෙතැනින් බාගත කළ හැකිය.
              </p>
            </div>
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={paidSearch}
                onChange={(e) => setPaidSearch(e.target.value)}
                placeholder="නම, Promo Code හෝ Ref No..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs"
              />
            </div>
          </div>

          {filteredPaidWithdrawals.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">
              තවම මුදල් ගෙවා අවසන් කළ පබ්ලිෂර් ගෙවීම් නොමැත.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                  <tr>
                    <th className="py-3 px-4">පබ්ලිෂර් / Promo Code</th>
                    <th className="py-3 px-4">ගෙවූ දිනය</th>
                    <th className="py-3 px-4">බැංකු ගිණුම &amp; Reference</th>
                    <th className="py-3 px-4 text-right">සිසු ගෙවීම්</th>
                    <th className="py-3 px-4 text-right">ගෙවූ මුදල</th>
                    <th className="py-3 px-4 text-right">Audit PDF</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredPaidWithdrawals.map((wd) => (
                    <tr key={wd.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-4">
                        <div className="font-black text-slate-900">{wd.publisherName || 'Publisher'}</div>
                        <div className="font-mono text-[11px] font-bold text-[#092B63]">{wd.promoCode}</div>
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap tabular-nums">
                        {formatDateTime(wd.completedAt || wd.requestedAt)}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-800">
                          {wd.bankName} ({wd.bankBranch || '-'})
                        </div>
                        <div className="font-mono text-[11px] text-slate-600">
                          {wd.bankAccountNumber} {wd.bankReference ? `· Ref: ${wd.bankReference}` : ''}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right font-bold tabular-nums">
                        {wd.commissionsCount}
                      </td>
                      <td className="py-3.5 px-4 text-right font-black text-emerald-700 tabular-nums">
                        රු. {Number(wd.amount ?? 0).toLocaleString('en-LK', { minimumFractionDigits: 2 })}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          type="button"
                          disabled={downloadingAuditId === wd.id}
                          onClick={() => void handleDownloadAuditPdf(wd)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#092B63] hover:bg-[#164B9B] disabled:opacity-60 text-white font-bold cursor-pointer"
                        >
                          {downloadingAuditId === wd.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Download className="w-3.5 h-3.5" />
                          )}
                          <span>Full Audit PDF</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ==================== SUB-TAB 4: PARTNER LIVE CHAT ==================== */}
      {subTab === 'chat' && (
        <AdminPublisherChatConsole onUnreadCountChange={setChatUnreadCount} />
      )}

      {/* ==================== SUB-TAB 5: PUBLISHER LEGAL POLICIES ==================== */}
      {subTab === 'policies' && (
        <AdminLegalPoliciesEditor initialKey="publisher_terms" mode="publisher" />
      )}
    </div>
  );
};
