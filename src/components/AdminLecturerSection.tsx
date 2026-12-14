import React, { Suspense, useMemo, useState } from 'react';
import { lazyWithRetry } from '../utils/lazyWithRetry';
import { useApp } from '../context/AppContext';
import {
  LecturerApprovalStatus,
  LecturerCoursePackage,
  LecturerCourseType,
  LecturerLessonItem,
  LecturerProfile,
  LecturerValueType,
  LecturerWithdrawalStatus,
} from '../types';
import {
  computeLecturerSaleBreakdown,
  computeLecturerWithdrawalFees,
  formatLkrCurrency,
  formatValidityShortLabel,
  getNameInitials,
  getSafeMediaImageUrl,
  VALIDITY_DAY_PRESETS,
} from '../utils/lecturerUtils';
import { parsePayHereLinkOrCode } from '../utils/payhereUtils';
import {
  Building,
  Check,
  Copy,
  CreditCard,
  Edit,
  Eye,
  GraduationCap,
  Link2,
  Plus,
  Send,
  Settings,
  Trash2,
  UserCheck,
  UserX,
  Users,
  Video,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import {
  formatWhatsAppDirectUrl,
  openWhatsAppBusinessDirect,
} from '../utils/chatAttachments';
const PaymentSlipPreviewModal = lazyWithRetry(
  () => import('./PaymentSlipPreviewModal').then((m) => ({ default: m.PaymentSlipPreviewModal })),
  'PaymentSlipPreviewModal'
);

const NEXT_WITHDRAWAL_ACTION: Record<
  LecturerWithdrawalStatus,
  { next: LecturerWithdrawalStatus; label: string } | null
> = {
  requested: { next: 'accepted', label: 'Accept Request' },
  accepted: { next: 'checking', label: 'Start Checking' },
  checking: { next: 'pending_bank', label: 'Queue Bank Payout' },
  pending_bank: { next: 'completed', label: 'Mark Completed' },
  completed: null,
};

export const AdminLecturerSection: React.FC = () => {
  const {
    lecturers,
    lecturerCourses,
    lecturerSales,
    lecturerWithdrawals,
    lecturerPayoutSettings,
    saveAdminLecturer,
    acceptRejectLecturer,
    deleteAdminLecturer,
    saveAdminLecturerCourse,
    deleteAdminLecturerCourse,
    saveAdminLecturerPayoutSettings,
    advanceAdminLecturerWithdrawal,
    approveLecturerSaleOrder,
    rejectLecturerSaleOrder,
  } = useApp();

  const [subTab, setSubTab] = useState<'lecturers' | 'courses' | 'orders_withdrawals' | 'fees'>('lecturers');
  const [slipPreview, setSlipPreview] = useState<string | null>(null);
  const [copiedInviteLink, setCopiedInviteLink] = useState(false);

  // Lecturer Modal State
  const [lecModalOpen, setLecModalOpen] = useState(false);
  const [editingLecId, setEditingLecId] = useState<string | undefined>(undefined);
  const [lecName, setLecName] = useState('');
  const [lecPhoto, setLecPhoto] = useState('');
  const [lecCoverBanner, setLecCoverBanner] = useState('');
  const [lecQualification, setLecQualification] = useState('');
  const [lecSubject, setLecSubject] = useState('EPS-TOPIK Korean');
  const [lecBatchYear, setLecBatchYear] = useState('2026');
  const [lecNic, setLecNic] = useState('');
  const [lecEmail, setLecEmail] = useState('');
  const [lecWhatsapp, setLecWhatsapp] = useState('');
  const [lecBio, setLecBio] = useState('');
  const [lecBankName, setLecBankName] = useState('');
  const [lecBankBranch, setLecBankBranch] = useState('');
  const [lecBankHolder, setLecBankHolder] = useState('');
  const [lecBankAcc, setLecBankAcc] = useState('');
  const [lecComm, setLecComm] = useState(70);
  const [lecYearPackEnabled, setLecYearPackEnabled] = useState(false);
  const [lecYearPackTitle, setLecYearPackTitle] = useState('');
  const [lecYearPackPrice, setLecYearPackPrice] = useState(0);
  const [lecYearPackValidity, setLecYearPackValidity] = useState<number>(-1);
  const [lecYearPackPayhere, setLecYearPackPayhere] = useState('');
  const [lecActive, setLecActive] = useState(true);
  const [lecApproval, setLecApproval] = useState<LecturerApprovalStatus>('approved');
  const [lecError, setLecError] = useState('');

  // Course & Lessons Modal State
  const [courseModalOpen, setCourseModalOpen] = useState(false);
  const [editingCourseId, setEditingCourseId] = useState<string | undefined>(undefined);
  const [cLecturerId, setCLecturerId] = useState('');
  const [cTitle, setCTitle] = useState('');
  const [cKoreanTitle, setCKoreanTitle] = useState('');
  const [cDesc, setCDesc] = useState('');
  const [cThumb, setCThumb] = useState('');
  const [cCourseType, setCCourseType] = useState<LecturerCourseType>('study_pack');
  const [cBatchYear, setCBatchYear] = useState('2026');
  const [cSubject, setCSubject] = useState('EPS-TOPIK Korean');
  const [cPrice, setCPrice] = useState(4500);
  const [cValidityDays, setCValidityDays] = useState<number>(30);
  const [cPlaylistUrl, setCPlaylistUrl] = useState('');
  const [cPayhereInput, setCPayhereInput] = useState('');
  const [cAllowSingle, setCAllowSingle] = useState(true);
  const [cActive, setCActive] = useState(true);
  const [cLessons, setCLessons] = useState<LecturerLessonItem[]>([]);
  const [cError, setCError] = useState('');

  // Fee & Tax Settings State
  const [phFeePct, setPhFeePct] = useState(lecturerPayoutSettings.payhereFeePercent);
  const [svcType, setSvcType] = useState<LecturerValueType>(lecturerPayoutSettings.serviceFeeType);
  const [svcVal, setSvcVal] = useState(lecturerPayoutSettings.serviceFeeValue);
  const [taxType, setTaxType] = useState<LecturerValueType>(lecturerPayoutSettings.taxType);
  const [taxVal, setTaxVal] = useState(lecturerPayoutSettings.taxValue);

  // Withdrawal Bank Reference Input map
  const [bankRefDrafts, setBankRefDrafts] = useState<Record<string, string>>({});

  const pendingSalesCount = useMemo(
    () => lecturerSales.filter((s) => s.status === 'pending').length,
    [lecturerSales]
  );
  const pendingWithdrawalsCount = useMemo(
    () => lecturerWithdrawals.filter((w) => w.status !== 'completed').length,
    [lecturerWithdrawals]
  );

  const openNewLecturerModal = () => {
    setEditingLecId(undefined);
    setLecName('');
    setLecPhoto('');
    setLecCoverBanner('');
    setLecQualification('');
    setLecSubject('EPS-TOPIK Korean');
    setLecBatchYear('2026');
    setLecNic('');
    setLecEmail('');
    setLecWhatsapp('');
    setLecBio('');
    setLecBankName('');
    setLecBankBranch('');
    setLecBankHolder('');
    setLecBankAcc('');
    setLecComm(70);
    setLecYearPackEnabled(false);
    setLecYearPackTitle('');
    setLecYearPackPrice(0);
    setLecYearPackValidity(90);
    setLecYearPackPayhere('');
    setLecActive(true);
    setLecApproval('approved');
    setLecError('');
    setLecModalOpen(true);
  };

  const openEditLecturerModal = (l: LecturerProfile) => {
    setEditingLecId(l.id);
    setLecName(l.fullName);
    setLecPhoto(l.photoUrl || '');
    setLecCoverBanner(l.coverBannerUrl || '');
    setLecQualification(l.qualification || '');
    setLecSubject(l.subject || 'EPS-TOPIK Korean');
    setLecBatchYear(l.batchYear || '2026');
    setLecNic(l.nicNumber || '');
    setLecEmail(l.email);
    setLecWhatsapp(l.whatsapp);
    setLecBio(l.bio || '');
    setLecBankName(l.bankName);
    setLecBankBranch(l.bankBranch);
    setLecBankHolder(l.bankAccountHolder);
    setLecBankAcc(l.bankAccountNumber);
    setLecComm(l.commissionPercent);
    setLecYearPackEnabled(Boolean(l.fullYearPackageEnabled));
    setLecYearPackTitle(l.fullYearPackageTitle || '');
    setLecYearPackPrice(Number(l.fullYearPackagePrice ?? 0));
    setLecYearPackValidity(
      l.fullYearPackageValidityDays !== undefined && l.fullYearPackageValidityDays !== null
        ? Number(l.fullYearPackageValidityDays)
        : -1
    );
    setLecYearPackPayhere(l.fullYearPackagePayhereUrl || l.fullYearPackagePayhereCode || '');
    setLecActive(l.isActive);
    setLecApproval(l.approvalStatus);
    setLecError('');
    setLecModalOpen(true);
  };

  const handleSaveLecturer = async (e: React.FormEvent) => {
    e.preventDefault();
    setLecError('');
    const parsedYearPh = lecYearPackPayhere.trim()
      ? parsePayHereLinkOrCode(lecYearPackPayhere)
      : null;

    const res = await saveAdminLecturer({
      id: editingLecId,
      fullName: lecName,
      photoUrl: lecPhoto,
      coverBannerUrl: lecCoverBanner,
      qualification: lecQualification,
      subject: lecSubject,
      batchYear: lecBatchYear,
      nicNumber: lecNic,
      whatsapp: lecWhatsapp,
      email: lecEmail,
      bio: lecBio,
      bankName: lecBankName,
      bankBranch: lecBankBranch,
      bankAccountHolder: lecBankHolder,
      bankAccountNumber: lecBankAcc,
      commissionPercent: Number(lecComm || 70),
      fullYearPackageEnabled: lecYearPackEnabled,
      fullYearPackageTitle: lecYearPackTitle,
      fullYearPackagePrice: Number(lecYearPackPrice || 0),
      fullYearPackageValidityDays: Number(lecYearPackValidity ?? -1),
      fullYearPackagePayhereUrl:
        (parsedYearPh?.valid ? parsedYearPh.normalizedUrl : '') ||
        (lecYearPackPayhere.startsWith('http') ? lecYearPackPayhere.trim() : undefined),
      fullYearPackagePayhereCode: parsedYearPh?.payId || lecYearPackPayhere.trim() || undefined,
      isActive: lecActive,
      approvalStatus: lecApproval,
    });
    if (!res.ok) {
      setLecError(res.error || 'Failed to save lecturer profile.');
      return;
    }
    setLecModalOpen(false);
  };

  const openNewCourseModal = () => {
    const firstLec = lecturers[0];
    setEditingCourseId(undefined);
    setCLecturerId(firstLec?.id || '');
    setCTitle('');
    setCKoreanTitle('');
    setCDesc('');
    setCThumb('');
    setCCourseType('study_pack');
    setCBatchYear(firstLec?.batchYear || '2026');
    setCSubject(firstLec?.subject || 'EPS-TOPIK Korean');
    setCPrice(4500);
    setCValidityDays(30);
    setCPlaylistUrl('');
    setCPayhereInput('');
    setCAllowSingle(true);
    setCActive(true);
    setCLessons([
      {
        id: `ll_${Date.now()}_1`,
        courseId: '',
        lessonNumber: 1,
        title: 'Lesson 01 — Introduction',
        youtubeUrl: '',
        price: 500,
        durationText: '30 min',
        lessonType: 'video',
        validityDays: 0, // Inherit course validity by default
        payhereCode: '',
        payhereUrl: '',
        isFreePreview: false,
        isActive: true,
      },
    ]);
    setCError('');
    setCourseModalOpen(true);
  };

  const openEditCourseModal = (c: LecturerCoursePackage) => {
    setEditingCourseId(c.id);
    setCLecturerId(c.lecturerId);
    setCTitle(c.title);
    setCKoreanTitle(c.koreanTitle || '');
    setCDesc(c.descriptionSinhala);
    setCThumb(c.thumbnailUrl || '');
    setCCourseType(c.courseType || 'study_pack');
    setCBatchYear(c.batchYear || '2026');
    setCSubject(c.subject || 'EPS-TOPIK Korean');
    setCPrice(c.packagePrice);
    setCValidityDays(
      c.validityDays !== undefined && c.validityDays !== null ? Number(c.validityDays) : -1
    );
    setCPlaylistUrl(c.youtubePlaylistUrl || '');
    setCPayhereInput(c.payhereUrl || c.payhereCode || '');
    setCAllowSingle(c.allowSingleLessonPurchase);
    setCActive(c.isActive);
    setCLessons(
      c.lessons.map((l) => ({
        ...l,
        lessonType: l.lessonType || 'video',
        validityDays:
          l.validityDays !== undefined && l.validityDays !== null ? Number(l.validityDays) : -1,
      }))
    );
    setCError('');
    setCourseModalOpen(true);
  };

  const handleAddLessonRow = () => {
    setCLessons((prev) => [
      ...prev,
      {
        id: `ll_${Date.now()}_${prev.length + 1}`,
        courseId: editingCourseId || '',
        lessonNumber: prev.length + 1,
        title: `Lesson ${String(prev.length + 1).padStart(2, '0')}`,
        youtubeUrl: '',
        price: 500,
        durationText: '25 min',
        lessonType: 'video',
        validityDays: 0,
        payhereCode: '',
        payhereUrl: '',
        isFreePreview: false,
        isActive: true,
      },
    ]);
  };

  const handleUpdateLessonField = (
    idx: number,
    patch: Partial<LecturerLessonItem>
  ) => {
    setCLessons((prev) => prev.map((l, i) => (i === idx ? { ...l, ...patch } : l)));
  };

  const handleSaveCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    setCError('');
    const parsedPackPh = cPayhereInput.trim() ? parsePayHereLinkOrCode(cPayhereInput) : null;
    const preparedLessons = cLessons.map((l) => {
      const phRaw = (l.payhereUrl || l.payhereCode || '').trim();
      const parsedLessonPh = phRaw ? parsePayHereLinkOrCode(phRaw) : null;
      return {
        ...l,
        lessonType: l.lessonType || 'video',
        validityDays:
          l.validityDays !== undefined && l.validityDays !== null ? Number(l.validityDays) : -1,
        payhereUrl: (parsedLessonPh?.valid ? parsedLessonPh.normalizedUrl : '') || l.payhereUrl || undefined,
        payhereCode: parsedLessonPh?.payId || l.payhereCode || undefined,
      };
    });

    const res = await saveAdminLecturerCourse({
      id: editingCourseId,
      lecturerId: cLecturerId,
      title: cTitle,
      koreanTitle: cKoreanTitle,
      descriptionSinhala: cDesc,
      thumbnailUrl: cThumb,
      courseType: cCourseType,
      batchYear: cBatchYear,
      subject: cSubject,
      packagePrice: Number(cPrice || 0),
      validityDays: Number(cValidityDays ?? -1),
      youtubePlaylistUrl: cPlaylistUrl,
      payhereUrl: (parsedPackPh?.valid ? parsedPackPh.normalizedUrl : '') || undefined,
      payhereCode: parsedPackPh?.payId || cPayhereInput.trim() || undefined,
      allowSingleLessonPurchase: cAllowSingle,
      isActive: cActive,
      lessons: preparedLessons,
    });
    if (!res.ok) {
      setCError(res.error || 'Failed to save course.');
      return;
    }
    setCourseModalOpen(false);
  };

  const handleSaveFees = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveAdminLecturerPayoutSettings({
      payhereFeePercent: Number(phFeePct ?? 4),
      serviceFeeType: svcType,
      serviceFeeValue: Number(svcVal ?? 0),
      taxType,
      taxValue: Number(taxVal ?? 0),
    });
  };

  // Sample math preview
  const sampleSale = computeLecturerSaleBreakdown({
    grossAmount: 10000,
    paymentMethod: 'payhere',
    payhereFeePercent: phFeePct,
    commissionPercent: 70,
  });
  const sampleWithdraw = computeLecturerWithdrawalFees(sampleSale.lecturerEarningAmount, {
    payhereFeePercent: phFeePct,
    serviceFeeType: svcType,
    serviceFeeValue: svcVal,
    taxType,
    taxValue: taxVal,
    updatedAt: '',
  });

  const lecturerInviteUrl = `${
    typeof window !== 'undefined' ? window.location.origin : ''
  }/lecturer/register`;

  const handleCopyInviteLink = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      void navigator.clipboard
        .writeText(lecturerInviteUrl)
        .then(() => {
          setCopiedInviteLink(true);
          setTimeout(() => setCopiedInviteLink(false), 2500);
        })
        .catch(() => {});
    }
  };

  return (
    <div className="space-y-6">
      {/* Lecturer Registration Invite Link Bar */}
      <div className="bg-blue-50/70 border border-blue-200 rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
        <div className="space-y-1 min-w-0">
          <div className="font-black text-[#092B63] flex items-center gap-1.5">
            <Link2 className="w-4 h-4 shrink-0" />
            <span>Lecturer Onboarding Invite Link (Share privately via WhatsApp)</span>
          </div>
          <div className="font-mono text-[11px] text-slate-700 bg-white border border-blue-200 rounded-lg px-3 py-1.5 truncate">
            {lecturerInviteUrl}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleCopyInviteLink}
            className="px-3.5 py-2 rounded-xl bg-[#092B63] hover:bg-[#164B9B] text-white font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>{copiedInviteLink ? 'Copied!' : 'Copy Invite Link'}</span>
          </button>
          <a
            href={formatWhatsAppDirectUrl(
              '',
              `EPS Sri Lanka Lecturer Registration Form: ${lecturerInviteUrl}`
            )}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) =>
              openWhatsAppBusinessDirect(
                '',
                `EPS Sri Lanka Lecturer Registration Form: ${lecturerInviteUrl}`,
                e
              )
            }
            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center gap-1.5 transition-colors"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Share on WhatsApp Business</span>
          </a>
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="bg-white rounded-2xl border border-slate-200 p-2 flex flex-wrap gap-2 text-xs font-bold">
        <button
          type="button"
          onClick={() => setSubTab('lecturers')}
          className={`px-3.5 py-2 rounded-xl flex items-center gap-1.5 cursor-pointer transition-colors ${
            subTab === 'lecturers'
              ? 'bg-[#092B63] text-white'
              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
        >
          <GraduationCap className="w-4 h-4" />
          <span>Lecturers ({lecturers.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setSubTab('courses')}
          className={`px-3.5 py-2 rounded-xl flex items-center gap-1.5 cursor-pointer transition-colors ${
            subTab === 'courses'
              ? 'bg-[#092B63] text-white'
              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
        >
          <Video className="w-4 h-4" />
          <span>Courses &amp; Lessons ({lecturerCourses.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setSubTab('orders_withdrawals')}
          className={`px-3.5 py-2 rounded-xl flex items-center gap-1.5 cursor-pointer transition-colors ${
            subTab === 'orders_withdrawals'
              ? 'bg-[#092B63] text-white'
              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
        >
          <Wallet className="w-4 h-4" />
          <span>
            Orders &amp; Withdrawals ({pendingSalesCount + pendingWithdrawalsCount} Pending)
          </span>
        </button>

        <button
          type="button"
          onClick={() => setSubTab('fees')}
          className={`px-3.5 py-2 rounded-xl flex items-center gap-1.5 cursor-pointer transition-colors ${
            subTab === 'fees'
              ? 'bg-[#092B63] text-white'
              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
        >
          <Settings className="w-4 h-4" />
          <span>PayHere Fee, Service Charge &amp; Tax</span>
        </button>
      </div>

      {/* SUBTAB 1: LECTURERS LIST */}
      {subTab === 'lecturers' && (
        <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 space-y-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h3 className="text-base font-black text-slate-900">
                Lecturers Management
              </h3>
              <p className="text-xs text-slate-500">
                Review lecturer registrations, verify profile photos and legal agreements, manage bank details, and configure commission shares.
              </p>
            </div>
            <button
              type="button"
              onClick={openNewLecturerModal}
              className="px-4 py-2.5 rounded-xl bg-[#092B63] hover:bg-[#164B9B] text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4 text-amber-300" />
              <span>Add New Lecturer</span>
            </button>
          </div>

          {lecturers.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-2xl">
              No lecturers registered yet. Share the onboarding link above or click &quot;Add New Lecturer&quot; to get started.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {lecturers.map((l) => {
                const photo = getSafeMediaImageUrl(l.photoUrl);
                const lecCoursesCount = lecturerCourses.filter((c) => c.lecturerId === l.id).length;
                const consentAccepted = Boolean(l.termsAccepted && l.privacyAccepted);
                return (
                  <div
                    key={l.id}
                    className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 flex flex-col justify-between gap-3 text-xs"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        {photo ? (
                          <img
                            src={photo}
                            alt={l.fullName}
                            className="w-12 h-12 rounded-xl object-cover border border-slate-200 shrink-0"
                          />
                        ) : (
                          <div className="w-12 h-12 rounded-xl bg-[#092B63] text-amber-300 font-black flex items-center justify-center shrink-0">
                            {getNameInitials(l.fullName)}
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="font-black text-sm text-slate-900 truncate">{l.fullName}</div>
                          <div className="text-[11px] text-slate-600 truncate">{l.email}</div>
                          <div className="text-[11px] text-slate-500">
                            WhatsApp: {l.whatsapp} {l.nicNumber ? `· NIC: ${l.nicNumber}` : ''}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase shrink-0 ${
                          l.approvalStatus === 'pending'
                            ? 'bg-amber-100 text-amber-900'
                            : l.approvalStatus === 'rejected'
                            ? 'bg-rose-100 text-rose-800'
                            : l.isActive
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {l.approvalStatus === 'pending'
                          ? 'Pending Approval'
                          : l.approvalStatus === 'rejected'
                          ? 'Rejected'
                          : l.isActive
                          ? 'Active'
                          : 'Disabled'}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 bg-white border border-slate-200 rounded-xl p-2.5 text-[11px]">
                      <div>
                        <span className="text-slate-500 block">Commission</span>
                        <span className="font-black text-emerald-700">{l.commissionPercent}%</span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Courses</span>
                        <span className="font-black text-slate-900">{lecCoursesCount}</span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Bank</span>
                        <span className="font-bold text-slate-800 truncate block">{l.bankName || '-'}</span>
                      </div>
                    </div>

                    <div className="bg-white border border-slate-200 rounded-xl p-2.5 text-[11px] text-slate-600 space-y-1">
                      <div>
                        <span className="text-slate-500">Payout Account:</span>{' '}
                        <strong className="text-slate-800">
                          {l.bankBranch || '-'} · {l.bankAccountHolder || '-'} ·{' '}
                          <span className="font-mono">{l.bankAccountNumber || '-'}</span>
                        </strong>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500">Legal Agreements:</span>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                            consentAccepted
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                              : 'bg-amber-50 text-amber-900 border border-amber-200'
                          }`}
                        >
                          {consentAccepted ? 'Terms & Privacy Accepted' : 'Consent Not Recorded'}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-2">
                      {l.approvalStatus === 'pending' && (
                        <>
                          <button
                            type="button"
                            onClick={() => void acceptRejectLecturer(l.id, 'approved')}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <UserCheck className="w-3.5 h-3.5" />
                            <span>Accept</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void acceptRejectLecturer(l.id, 'rejected')}
                            className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <UserX className="w-3.5 h-3.5" />
                            <span>Reject</span>
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => openEditLecturerModal(l)}
                        className="px-3 py-1.5 rounded-lg bg-blue-50 text-[#092B63] border border-blue-200 font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Edit className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteAdminLecturer(l.id)}
                        className="px-2.5 py-1.5 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 font-bold cursor-pointer"
                        title="Delete Lecturer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SUBTAB 2: LECTURER COURSES & LESSONS */}
      {subTab === 'courses' && (
        <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 space-y-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h3 className="text-base font-black text-slate-900">
                Lecturer Video Courses &amp; Lessons (Real-time Sync)
              </h3>
              <p className="text-xs text-slate-500">
                Manage YouTube lesson lists, single-lesson pricing, full-course package pricing, and PayHere links or codes.
              </p>
            </div>
            <button
              type="button"
              disabled={lecturers.length === 0}
              onClick={openNewCourseModal}
              className="px-4 py-2.5 rounded-xl bg-[#092B63] hover:bg-[#164B9B] disabled:opacity-50 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4 text-amber-300" />
              <span>Add New Course</span>
            </button>
          </div>

          {lecturerCourses.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-2xl">
              {lecturers.length === 0
                ? 'Please add or approve a lecturer in the Lecturers tab first.'
                : 'No lecturer courses have been added yet.'}
            </div>
          ) : (
            <div className="space-y-4">
              {lecturerCourses.map((c) => {
                const lec = lecturers.find((l) => l.id === c.lecturerId);
                return (
                  <div
                    key={c.id}
                    className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-black text-sm text-slate-900">{c.title}</span>
                        <span className="px-2 py-0.5 rounded-md bg-blue-100 text-[#092B63] text-[10px] font-black">
                          Lecturer: {lec?.fullName || 'Unknown'}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-800 text-[10px] font-black uppercase">
                          {c.courseType === 'class' ? 'Class' : 'Study Pack'}
                        </span>
                        {c.batchYear && (
                          <span className="px-2 py-0.5 rounded-md bg-slate-200 text-slate-800 text-[10px] font-black">
                            {c.batchYear}
                          </span>
                        )}
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase ${
                            c.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          {c.isActive ? 'Published' : 'Hidden'}
                        </span>
                      </div>
                      <div className="text-slate-600 flex flex-wrap gap-3">
                        <span>Package Price: <strong>{formatLkrCurrency(c.packagePrice)}</strong></span>
                        <span>Valid For: <strong className="text-[#092B63]">{formatValidityShortLabel(c.validityDays)}</strong></span>
                        <span>Lessons: <strong>{c.lessons.length}</strong></span>
                        <span>Single Lesson Sales: <strong>{c.allowSingleLessonPurchase ? 'Enabled' : 'Disabled'}</strong></span>
                        {c.payhereCode && <span className="font-mono text-indigo-700">PayHere: {c.payhereCode}</span>}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditCourseModal(c)}
                        className="px-3.5 py-2 rounded-xl bg-white border border-slate-300 hover:bg-blue-50 text-[#092B63] font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Edit className="w-3.5 h-3.5" />
                        <span>Edit &amp; Lessons</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteAdminLecturerCourse(c.id)}
                        className="p-2 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 cursor-pointer"
                        title="Delete Course"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SUBTAB 3: ORDERS & WITHDRAWALS */}
      {subTab === 'orders_withdrawals' && (
        <div className="space-y-6">
          {/* Course Sales / Orders */}
          <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 space-y-4">
            <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-[#092B63]" />
              <span>Video Course Orders ({lecturerSales.length})</span>
            </h3>
            {lecturerSales.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">No course orders recorded yet.</div>
            ) : (
              <div className="space-y-3">
                {lecturerSales.map((s) => {
                  const lec = lecturers.find((l) => l.id === s.lecturerId);
                  const scopeLabel =
                    s.purchaseScope === 'year_package'
                      ? 'Complete Year Pack'
                      : s.lessonTitle
                      ? s.lessonTitle
                      : 'Full Pack';
                  return (
                    <div
                      key={s.id}
                      className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-black text-slate-900">{s.studentName}</span>
                          <span className="px-2 py-0.5 rounded bg-blue-100 text-[#092B63] font-bold">
                            {s.courseTitle} · {scopeLabel}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-bold">
                            {formatValidityShortLabel(s.validityDays)}
                          </span>
                          <span className="text-slate-500 font-mono">{s.orderId}</span>
                        </div>
                        <div className="text-slate-600 flex flex-wrap gap-3">
                          <span>Lecturer: <strong>{lec?.fullName || s.lecturerId}</strong></span>
                          <span>Method: <strong className="uppercase">{s.paymentMethod}</strong> ({formatLkrCurrency(s.grossAmount)})</span>
                          <span>PayHere 4% Fee: <strong className="text-rose-700">{formatLkrCurrency(s.payhereFeeAmount)}</strong></span>
                          <span>Lecturer Credit: <strong className="text-emerald-700">{formatLkrCurrency(s.lecturerEarningAmount)}</strong></span>
                          {s.accessExpiresAt && (
                            <span>
                              Expires: <strong className="text-[#092B63]">{s.accessExpiresAt.slice(0, 10)}</strong>
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 flex-wrap">
                        {s.slipUrl && (
                          <button
                            type="button"
                            onClick={() => setSlipPreview(s.slipUrl!)}
                            className="px-3 py-1.5 rounded-lg bg-blue-50 text-blue-800 border border-blue-200 font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Slip</span>
                          </button>
                        )}
                        {s.status === 'pending' ? (
                          <>
                            <button
                              type="button"
                              onClick={() => void approveLecturerSaleOrder(s.id)}
                              className="px-3.5 py-1.5 rounded-lg bg-emerald-600 text-white font-bold flex items-center gap-1 cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>Approve &amp; Credit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void rejectLecturerSaleOrder(s.id)}
                              className="px-3 py-1.5 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 font-bold flex items-center gap-1 cursor-pointer"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Reject</span>
                            </button>
                          </>
                        ) : (
                          <span
                            className={`px-2.5 py-1 rounded-md text-[10px] font-black uppercase ${
                              s.status === 'approved'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {s.status}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Withdrawals Queue */}
          <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 space-y-4">
            <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
              <Users className="w-5 h-5 text-amber-600" />
              <span>Lecturer Withdrawal Requests ({lecturerWithdrawals.length})</span>
            </h3>
            {lecturerWithdrawals.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">No withdrawal requests submitted yet.</div>
            ) : (
              <div className="space-y-3">
                {lecturerWithdrawals.map((w) => {
                  const action = NEXT_WITHDRAWAL_ACTION[w.status];
                  return (
                    <div
                      key={w.id}
                      className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-3 text-xs"
                    >
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                        <div className="space-y-1">
                          <div className="font-black text-sm text-slate-900">
                            {w.lecturerName || w.lecturerId} · Net Payout: {formatLkrCurrency(w.netPayoutAmount)}
                          </div>
                          <div className="text-slate-600">
                            Gross {formatLkrCurrency(w.grossAmount)} · Service -{formatLkrCurrency(w.serviceFeeAmount)} · Tax -{formatLkrCurrency(w.taxAmount)}
                          </div>
                          <div className="text-[11px] text-slate-600">
                            Bank: <strong>{w.bankName}</strong> ({w.bankBranch}) · {w.bankAccountHolder} ·{' '}
                            <span className="font-mono font-bold">{w.bankAccountNumber}</span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2.5 py-1 rounded-md bg-amber-100 text-amber-900 font-black uppercase text-[10px]">
                            {w.status.replace('_', ' ')}
                          </span>
                          {w.status === 'pending_bank' && (
                            <input
                              type="text"
                              value={bankRefDrafts[w.id] || ''}
                              onChange={(e) =>
                                setBankRefDrafts((prev) => ({ ...prev, [w.id]: e.target.value }))
                              }
                              placeholder="Bank Reference ID..."
                              className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-mono text-xs"
                            />
                          )}
                          {action && (
                            <button
                              type="button"
                              onClick={() =>
                                void advanceAdminLecturerWithdrawal(
                                  w.id,
                                  action.next,
                                  bankRefDrafts[w.id]
                                )
                              }
                              className="px-3.5 py-1.5 rounded-xl bg-[#092B63] hover:bg-[#164B9B] text-white font-bold cursor-pointer"
                            >
                              {action.label}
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
        </div>
      )}

      {/* SUBTAB 4: GLOBAL FEES & TAX SETTINGS */}
      {subTab === 'fees' && (
        <form onSubmit={handleSaveFees} className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 space-y-5 text-xs">
          <div className="border-b border-slate-100 pb-4">
            <h3 className="text-base font-black text-slate-900">
              PayHere Gateway %, Service Charge &amp; Tax Settings
            </h3>
            <p className="text-slate-500 mt-0.5">
              Configure the PayHere gateway fee deducted on online course sales along with the withdrawal Service Charge and Tax settings.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50 space-y-2">
              <label className="block font-black text-slate-800">PayHere Gateway Fee (%)</label>
              <input
                type="number"
                step="0.1"
                min={0}
                max={25}
                value={phFeePct}
                onChange={(e) => setPhFeePct(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-bold"
              />
              <p className="text-[11px] text-slate-500">Typically 4%. Deducted prior to computing lecturer commission share.</p>
            </div>

            <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50 space-y-2">
              <label className="block font-black text-slate-800">Transaction Service Charge</label>
              <div className="flex gap-2">
                <select
                  value={svcType}
                  onChange={(e) => setSvcType(e.target.value as LecturerValueType)}
                  className="px-2.5 py-2 rounded-xl border border-slate-300 bg-white font-bold"
                >
                  <option value="fixed">Fixed (LKR)</option>
                  <option value="percentage">Percent (%)</option>
                </select>
                <input
                  type="number"
                  step="0.01"
                  min={0}
                  value={svcVal}
                  onChange={(e) => setSvcVal(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-bold"
                />
              </div>
              <p className="text-[11px] text-slate-500">Service charge applied when processing a bank withdrawal.</p>
            </div>

            <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50 space-y-2">
              <label className="block font-black text-slate-800">Withdrawal Tax</label>
              <div className="flex gap-2">
                <select
                  value={taxType}
                  onChange={(e) => setTaxType(e.target.value as LecturerValueType)}
                  className="px-2.5 py-2 rounded-xl border border-slate-300 bg-white font-bold"
                >
                  <option value="fixed">Fixed (LKR)</option>
                  <option value="percentage">Percent (%)</option>
                </select>
                <input
                  type="number"
                  step="0.01"
                  min={0}
                  value={taxVal}
                  onChange={(e) => setTaxVal(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-bold"
                />
              </div>
              <p className="text-[11px] text-slate-500">Tax deduction applied when processing a bank withdrawal.</p>
            </div>
          </div>

          {/* Live Math Simulator */}
          <div className="p-4 rounded-2xl bg-blue-50 border border-blue-200 space-y-1.5">
            <div className="font-black text-[#092B63]">
              Live Calculation Preview (LKR 10,000 PayHere Sale at 70% Commission):
            </div>
            <div className="text-slate-700 flex flex-wrap gap-x-5 gap-y-1 tabular-nums">
              <span>PayHere {phFeePct}%: <strong>- {formatLkrCurrency(sampleSale.payhereFeeAmount)}</strong></span>
              <span>Net After Gateway: <strong>{formatLkrCurrency(sampleSale.netAfterGateway)}</strong></span>
              <span>Lecturer Main Balance (70%): <strong>{formatLkrCurrency(sampleSale.lecturerEarningAmount)}</strong></span>
              <span>Service: <strong className="text-rose-700">- {formatLkrCurrency(sampleWithdraw.serviceFeeAmount)}</strong></span>
              <span>Tax: <strong className="text-rose-700">- {formatLkrCurrency(sampleWithdraw.taxAmount)}</strong></span>
              <span className="text-emerald-700 font-black">
                Net Bank Payout: {formatLkrCurrency(sampleWithdraw.netPayoutAmount)}
              </span>
            </div>
          </div>

          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-[#092B63] hover:bg-[#164B9B] text-white font-black cursor-pointer"
          >
            Save Fee &amp; Tax Settings
          </button>
        </form>
      )}

      {/* LECTURER ADD / EDIT MODAL */}
      {lecModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-2xl bg-white rounded-3xl border border-slate-200 shadow-2xl overflow-hidden my-6">
            <div className="bg-[#092B63] text-white p-4 sm:p-5 flex items-center justify-between">
              <h3 className="font-black text-base">
                {editingLecId ? 'Edit Lecturer Profile' : 'Add New Lecturer'}
              </h3>
              <button
                type="button"
                onClick={() => setLecModalOpen(false)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveLecturer} className="p-5 space-y-4 text-xs max-h-[82vh] overflow-y-auto">
              {lecError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 font-bold text-rose-700">
                  {lecError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Full Name *</label>
                  <input
                    type="text"
                    required
                    value={lecName}
                    onChange={(e) => setLecName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">NIC (Login Password) *</label>
                  <input
                    type="text"
                    required={!editingLecId}
                    value={lecNic}
                    onChange={(e) => setLecNic(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Email (Login Username) *</label>
                  <input
                    type="email"
                    required
                    value={lecEmail}
                    onChange={(e) => setLecEmail(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">WhatsApp Number *</label>
                  <input
                    type="text"
                    required
                    value={lecWhatsapp}
                    onChange={(e) => setLecWhatsapp(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Qualification / Degree</label>
                  <input
                    type="text"
                    value={lecQualification}
                    onChange={(e) => setLecQualification(e.target.value)}
                    placeholder="e.g., B.A. Korean Studies · K-II Certified"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Subject / Teaching Track</label>
                  <input
                    type="text"
                    value={lecSubject}
                    onChange={(e) => setLecSubject(e.target.value)}
                    placeholder="e.g., EPS-TOPIK Korean · Grammar & Listening"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Batch / Exam Year</label>
                  <input
                    type="text"
                    value={lecBatchYear}
                    onChange={(e) => setLecBatchYear(e.target.value)}
                    placeholder="e.g., 2026 / 2027"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Commission Percentage (%)</label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    required
                    value={lecComm}
                    onChange={(e) => setLecComm(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Profile Photo URL</label>
                  <input
                    type="url"
                    value={lecPhoto}
                    onChange={(e) => setLecPhoto(e.target.value)}
                    placeholder="https://..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Profile Cover Banner URL</label>
                  <input
                    type="url"
                    value={lecCoverBanner}
                    onChange={(e) => setLecCoverBanner(e.target.value)}
                    placeholder="https://... (Banner for Teacher Profile header)"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Bio &amp; Teaching Overview</label>
                <textarea
                  rows={2}
                  value={lecBio}
                  onChange={(e) => setLecBio(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>

              {/* Complete Year / Master Course Package Config */}
              <div className="p-3.5 rounded-2xl bg-blue-50/70 border border-blue-200 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-black text-[#092B63] flex items-center gap-1.5">
                    <GraduationCap className="w-4 h-4" />
                    <span>Complete Teacher Year Package (සම්පූර්ණ වසරේ පාඨමාලා පැකේජය)</span>
                  </div>
                  <label className="flex items-center gap-1.5 font-bold text-[#092B63] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={lecYearPackEnabled}
                      onChange={(e) => setLecYearPackEnabled(e.target.checked)}
                    />
                    <span>Enable Full Year Bundle</span>
                  </label>
                </div>

                {lecYearPackEnabled && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div className="sm:col-span-2">
                      <label className="block font-bold text-slate-700 mb-1">Bundle Title</label>
                      <input
                        type="text"
                        value={lecYearPackTitle}
                        onChange={(e) => setLecYearPackTitle(e.target.value)}
                        placeholder={`e.g., ${lecBatchYear || '2026'} Complete EPS-TOPIK Master Bundle`}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Bundle Price (LKR)</label>
                      <input
                        type="number"
                        min={0}
                        value={lecYearPackPrice}
                        onChange={(e) => setLecYearPackPrice(Number(e.target.value))}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-bold"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Validity Period</label>
                      <div className="flex gap-1.5">
                        <select
                          value={
                            VALIDITY_DAY_PRESETS.some((p) => p.value === lecYearPackValidity)
                              ? lecYearPackValidity
                              : 'custom'
                          }
                          onChange={(e) => {
                            if (e.target.value === 'custom') {
                              setLecYearPackValidity(45);
                            } else {
                              setLecYearPackValidity(Number(e.target.value));
                            }
                          }}
                          className="flex-1 px-2.5 py-2 rounded-xl border border-slate-300 bg-white font-bold"
                        >
                          {VALIDITY_DAY_PRESETS.map((p) => (
                            <option key={p.value} value={p.value}>
                              {p.label}
                            </option>
                          ))}
                          <option value="custom">Custom Days...</option>
                        </select>
                        {!VALIDITY_DAY_PRESETS.some((p) => p.value === lecYearPackValidity) && (
                          <input
                            type="number"
                            min={1}
                            value={lecYearPackValidity}
                            onChange={(e) => setLecYearPackValidity(Math.max(1, Number(e.target.value)))}
                            placeholder="Days"
                            className="w-20 px-2.5 py-2 rounded-xl border border-slate-300 bg-white font-bold"
                          />
                        )}
                      </div>
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block font-bold text-slate-700 mb-1">
                        PayHere Link or Embed Code (For Year Bundle)
                      </label>
                      <input
                        type="text"
                        value={lecYearPackPayhere}
                        onChange={(e) => setLecYearPackPayhere(e.target.value)}
                        placeholder="https://sandbox.payhere.lk/pay/... or PayHere code"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-mono text-[11px]"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                <div className="font-bold text-slate-800 flex items-center gap-1.5">
                  <Building className="w-4 h-4 text-[#092B63]" />
                  <span>Bank Account Details</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={lecBankName}
                    onChange={(e) => setLecBankName(e.target.value)}
                    placeholder="Bank Name"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                  />
                  <input
                    type="text"
                    value={lecBankBranch}
                    onChange={(e) => setLecBankBranch(e.target.value)}
                    placeholder="Branch"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                  />
                  <input
                    type="text"
                    value={lecBankHolder}
                    onChange={(e) => setLecBankHolder(e.target.value)}
                    placeholder="Account Holder"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                  />
                  <input
                    type="text"
                    value={lecBankAcc}
                    onChange={(e) => setLecBankAcc(e.target.value)}
                    placeholder="Account Number"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-mono"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 font-bold text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={lecActive}
                  onChange={(e) => setLecActive(e.target.checked)}
                />
                <span>Keep this lecturer account active</span>
              </label>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setLecModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-slate-600 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-[#092B63] text-white font-black cursor-pointer"
                >
                  Save Lecturer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* COURSE & LESSONS MODAL */}
      {courseModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-4xl bg-white rounded-3xl border border-slate-200 shadow-2xl overflow-hidden my-6">
            <div className="bg-[#092B63] text-white p-4 sm:p-5 flex items-center justify-between">
              <h3 className="font-black text-base">
                {editingCourseId ? 'Edit Course & Lessons' : 'Add New Lecturer Video Course'}
              </h3>
              <button
                type="button"
                onClick={() => setCourseModalOpen(false)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveCourse} className="p-5 space-y-4 text-xs max-h-[84vh] overflow-y-auto">
              {cError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 font-bold text-rose-700">
                  {cError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Select Lecturer *</label>
                  <select
                    required
                    value={cLecturerId}
                    onChange={(e) => setCLecturerId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold"
                  >
                    {lecturers.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.fullName} ({l.email})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Course Type *</label>
                  <select
                    value={cCourseType}
                    onChange={(e) => setCCourseType(e.target.value as LecturerCourseType)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold"
                  >
                    <option value="study_pack">Study Pack (ඒකක පැකේජය)</option>
                    <option value="class">Class (පන්ති / Theory / Revision)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Batch / Exam Year</label>
                  <input
                    type="text"
                    value={cBatchYear}
                    onChange={(e) => setCBatchYear(e.target.value)}
                    placeholder="e.g., 2026 / 2027"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-bold text-slate-700 mb-1">Course / Study Pack Title *</label>
                  <input
                    type="text"
                    required
                    value={cTitle}
                    onChange={(e) => setCTitle(e.target.value)}
                    placeholder="e.g., 2026 Theory - Unit 01 Korean Alphabet & Basics"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Subject</label>
                  <input
                    type="text"
                    value={cSubject}
                    onChange={(e) => setCSubject(e.target.value)}
                    placeholder="e.g., EPS-TOPIK Korean"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Korean Title (Optional)</label>
                  <input
                    type="text"
                    value={cKoreanTitle}
                    onChange={(e) => setCKoreanTitle(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Full Course Package Price (LKR) *</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={cPrice}
                    onChange={(e) => setCPrice(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Course Access Validity *</label>
                  <div className="flex gap-1.5">
                    <select
                      value={
                        VALIDITY_DAY_PRESETS.some((p) => p.value === cValidityDays)
                          ? cValidityDays
                          : 'custom'
                      }
                      onChange={(e) => {
                        if (e.target.value === 'custom') {
                          setCValidityDays(45);
                        } else {
                          setCValidityDays(Number(e.target.value));
                        }
                      }}
                      className="flex-1 px-2.5 py-2 rounded-xl border border-slate-300 font-bold"
                    >
                      {VALIDITY_DAY_PRESETS.map((p) => (
                        <option key={p.value} value={p.value}>
                          {p.label}
                        </option>
                      ))}
                      <option value="custom">Custom Days...</option>
                    </select>
                    {!VALIDITY_DAY_PRESETS.some((p) => p.value === cValidityDays) && (
                      <input
                        type="number"
                        min={1}
                        value={cValidityDays}
                        onChange={(e) => setCValidityDays(Math.max(1, Number(e.target.value)))}
                        placeholder="Days"
                        className="w-20 px-2.5 py-2 rounded-xl border border-slate-300 font-bold"
                      />
                    )}
                  </div>
                </div>
                <div className="sm:col-span-2 lg:col-span-3">
                  <label className="block font-bold text-slate-700 mb-1">
                    PayHere Link or Embed Code for Full Course Package
                  </label>
                  <textarea
                    rows={2}
                    value={cPayhereInput}
                    onChange={(e) => setCPayhereInput(e.target.value)}
                    placeholder="https://sandbox.payhere.lk/pay/... or PayHere embed snippet"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono text-[11px]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">YouTube Playlist / Intro URL</label>
                  <input
                    type="url"
                    value={cPlaylistUrl}
                    onChange={(e) => setCPlaylistUrl(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div className="lg:col-span-2">
                  <label className="block font-bold text-slate-700 mb-1">Thumbnail Image URL (Optional)</label>
                  <input
                    type="url"
                    value={cThumb}
                    onChange={(e) => setCThumb(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div className="sm:col-span-2 lg:col-span-3">
                  <label className="block font-bold text-slate-700 mb-1">Description *</label>
                  <textarea
                    rows={2}
                    required
                    value={cDesc}
                    onChange={(e) => setCDesc(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-4">
                <label className="flex items-center gap-2 font-bold text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={cAllowSingle}
                    onChange={(e) => setCAllowSingle(e.target.checked)}
                  />
                  <span>Allow single-lesson purchases</span>
                </label>
                <label className="flex items-center gap-2 font-bold text-emerald-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={cActive}
                    onChange={(e) => setCActive(e.target.checked)}
                  />
                  <span>Active / Published</span>
                </label>
              </div>

              {/* Lessons Builder */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-black text-slate-900">Video Lessons List ({cLessons.length})</span>
                  <button
                    type="button"
                    onClick={handleAddLessonRow}
                    className="px-3 py-1.5 rounded-lg bg-[#092B63] text-white font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Lesson</span>
                  </button>
                </div>

                {cLessons.map((lesson, idx) => {
                  const lessonValidityVal =
                    lesson.validityDays !== undefined && lesson.validityDays !== null
                      ? Number(lesson.validityDays)
                      : 0;
                  const isLessonPreset =
                    lessonValidityVal === 0 ||
                    VALIDITY_DAY_PRESETS.some((p) => p.value === lessonValidityVal);
                  return (
                    <div
                      key={lesson.id || idx}
                      className="p-3 rounded-xl bg-white border border-slate-200 space-y-2"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-6 gap-2">
                        <input
                          type="number"
                          min={1}
                          value={lesson.lessonNumber}
                          onChange={(e) =>
                            handleUpdateLessonField(idx, { lessonNumber: Number(e.target.value) })
                          }
                          placeholder="#"
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 font-bold"
                        />
                        <input
                          type="text"
                          required
                          value={lesson.title}
                          onChange={(e) => handleUpdateLessonField(idx, { title: e.target.value })}
                          placeholder="Lesson Title *"
                          className="sm:col-span-3 px-2.5 py-1.5 rounded-lg border border-slate-300 font-bold"
                        />
                        <input
                          type="number"
                          min={0}
                          value={lesson.price}
                          onChange={(e) =>
                            handleUpdateLessonField(idx, { price: Number(e.target.value) })
                          }
                          placeholder="Single Price LKR"
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 font-bold"
                        />
                        <input
                          type="text"
                          value={lesson.durationText || ''}
                          onChange={(e) =>
                            handleUpdateLessonField(idx, { durationText: e.target.value })
                          }
                          placeholder="Duration (30m)"
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300"
                        />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <input
                          type="url"
                          required
                          value={lesson.youtubeUrl}
                          onChange={(e) =>
                            handleUpdateLessonField(idx, { youtubeUrl: e.target.value })
                          }
                          placeholder="YouTube Video URL *"
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300"
                        />
                        <input
                          type="text"
                          value={lesson.payhereUrl || lesson.payhereCode || ''}
                          onChange={(e) =>
                            handleUpdateLessonField(idx, {
                              payhereUrl: e.target.value,
                              payhereCode: e.target.value,
                            })
                          }
                          placeholder="PayHere Link / Code for Single Lesson"
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 font-mono text-[11px]"
                        />
                        <div className="flex gap-1">
                          <select
                            value={isLessonPreset ? lessonValidityVal : 'custom'}
                            onChange={(e) => {
                              if (e.target.value === 'custom') {
                                handleUpdateLessonField(idx, { validityDays: 14 });
                              } else {
                                handleUpdateLessonField(idx, { validityDays: Number(e.target.value) });
                              }
                            }}
                            className="flex-1 px-2 py-1.5 rounded-lg border border-slate-300 font-semibold text-[11px]"
                          >
                            <option value={0}>Validity: Same as Course</option>
                            {VALIDITY_DAY_PRESETS.map((p) => (
                              <option key={p.value} value={p.value}>
                                {p.shortLabel}
                              </option>
                            ))}
                            <option value="custom">Custom...</option>
                          </select>
                          {!isLessonPreset && (
                            <input
                              type="number"
                              min={1}
                              value={lessonValidityVal}
                              onChange={(e) =>
                                handleUpdateLessonField(idx, {
                                  validityDays: Math.max(1, Number(e.target.value)),
                                })
                              }
                              className="w-16 px-2 py-1.5 rounded-lg border border-slate-300 font-bold text-[11px]"
                            />
                          )}
                        </div>
                      </div>
                      <div className="flex items-center justify-between pt-1">
                        <div className="flex items-center gap-4">
                          <label className="flex items-center gap-1.5 font-semibold text-emerald-700 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={Boolean(lesson.isFreePreview)}
                              onChange={(e) =>
                                handleUpdateLessonField(idx, { isFreePreview: e.target.checked })
                              }
                            />
                            <span>Free Preview</span>
                          </label>
                          <label className="flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={lesson.isActive !== false}
                              onChange={(e) =>
                                handleUpdateLessonField(idx, { isActive: e.target.checked })
                              }
                            />
                            <span>Active</span>
                          </label>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setCLessons((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="text-rose-600 hover:underline font-bold cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setCourseModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-slate-600 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-[#092B63] text-white font-black cursor-pointer"
                >
                  Save Course &amp; Lessons (Live Sync)
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {slipPreview && (
        <Suspense fallback={null}>
          <PaymentSlipPreviewModal
            slipUrl={slipPreview}
            onClose={() => setSlipPreview(null)}
          />
        </Suspense>
      )}
    </div>
  );
};
