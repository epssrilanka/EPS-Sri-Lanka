import React, { Suspense, useState, useEffect, useRef } from 'react';
import { lazyWithRetry } from '../utils/lazyWithRetry';
import { ErrorBoundary } from './ErrorBoundary';
import { useApp } from '../context/AppContext';
import {
  BankAccount,
  BankSettings,
  CheckoutPackageSelection,
  DictionaryWord,
  PackageConfig,
  PackageTier,
  PayHerePaymentLink,
  PaymentOrder,
  PaymentQrMethod,
  Question,
  UBTExam,
  User,
  StudentReview,
  BannerAd,
  PopupAd,
  NotificationAd,
  StudyResource,
  STUDY_RESOURCE_CATEGORIES,
  inferStudyResourceCategory,
  VideoPackage,
  VIDEO_COURSE_PRICES,
} from '../types';
import {
  AlertCircle,
  BarChart3,
  Bell,
  BookOpen,
  Building,
  Check,
  CheckCheck,
  CheckCircle,
  Clock,
  Copy,
  CreditCard,
  Database,
  DollarSign,
  Download,
  Edit,
  ExternalLink,
  Eye,
  EyeOff,
  FileQuestion,
  FileText,
  Film,
  FolderTree,
  GraduationCap,
  Headphones,
  Image as ImageIcon,
  Infinity as InfinityIcon,
  KeyRound,
  Layers,
  LifeBuoy,
  Link2,
  Loader2,
  Lock,
  LogIn,
  Mail,
  Megaphone,
  MessageSquare,
  Package,
  Percent,
  Plus,
  QrCode,
  RefreshCw,
  Scale,
  Search,
  Send,
  Settings,
  Shield,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Star,
  Tag,
  Trash2,
  Undo2,
  Upload,
  UserCheck,
  UserPlus,
  Users,
  Video,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  formatGoogleDriveUrl,
  extractCleanMediaUrl,
  getPdfResourceLinks,
  openSafeExternalLink,
} from '../utils/imageUtils';
import {
  formatWhatsAppDirectUrl,
  openWhatsAppBusinessDirect,
} from '../utils/chatAttachments';
import {
  extractPayIdFromUrl,
  getCheckoutPackageDisplayName,
  parsePayHereLinkOrCode,
} from '../utils/payhereUtils';
import { ProtectedQuestionImage } from './ProtectedQuestionImage';
import { EmbeddedAudioPlayer } from './EmbeddedAudioPlayer';
import { SingleVideoPackageViewer } from './VideoPackageSection';
import { AdminSupportChatPanel, useAdminSupportChat } from './AdminSupportChatPanel';
import { AdminSupportTicketsPanel } from './AdminSupportTicketsPanel';
import { AdminLegalPoliciesEditor } from './AdminLegalPoliciesEditor';
import { PayHereAnalyticsAndControlPanel } from './PayHereAnalyticsAndControlPanel';
import { AdminPublisherSection } from './AdminPublisherSection';
import { AdminLecturerSection } from './AdminLecturerSection';
import { AdminEmailSection } from './AdminEmailSection';
const PaymentSlipPreviewModal = lazyWithRetry(
  () => import('./PaymentSlipPreviewModal').then((m) => ({ default: m.PaymentSlipPreviewModal })),
  'PaymentSlipPreviewModal'
);

export type AdminMainCategory = 'finance' | 'curriculum' | 'students' | 'marketing';
export type AdminTab =
  | 'orders'
  | 'packages'
  | 'bank'
  | 'payhere_reports'
  | 'publishers'
  | 'lecturers'
  | 'questions'
  | 'exams'
  | 'dictionary'
  | 'resources'
  | 'videos'
  | 'students'
  | 'support'
  | 'tickets'
  | 'reviews'
  | 'email'
  | 'ads'
  | 'legal';

export const AdminPanel: React.FC = () => {
  const {
    orders,
    lecturerSales,
    markPaymentSlipViewed,
    approvePaymentOrder,
    rejectPaymentOrder,
    markPayHereCredentialsSent,
    questions,
    addQuestion,
    updateQuestion,
    deleteQuestion,
    syncUbtQuestionsToBank,
    exams,
    createExam,
    updateExam,
    deleteExam,
    dictionaryWords,
    addDictionaryWord,
    updateDictionaryWord,
    deleteDictionaryWord,
    dictionaryCategories,
    addDictionaryCategory,
    deleteDictionaryCategory,
    bankSettings,
    updateBankSettings,
    bankAccounts,
    addBankAccount,
    updateBankAccount,
    deleteBankAccount,
    paymentQrMethods,
    addPaymentQrMethod,
    updatePaymentQrMethod,
    deletePaymentQrMethod,
    paymentMethodsVisibility,
    updatePaymentMethodsVisibility,
    payherePaymentLinks,
    payhereNotifications,
    payhereSecurityActive,
    needsAdminPaymentUnlock,
    setNeedsAdminPaymentUnlock,
    unlockAdminPaymentSession,
    verifyAdminActionPin,
    addPayHerePaymentLink,
    updatePayHerePaymentLink,
    deletePayHerePaymentLink,
    refreshPayHereNotifications,
    acceptPayHereWebhookSignature,
    invokeAdminPayHereApi,
    users,
    updateStudentUser,
    deleteStudentUser,
    upgradeStudentPackage,
    toggleStudentActivation,
    markStudentWhatsAppSent,
    studentHasVideoAccess,
    grantStudentVideoAccess,
    setViewingSlipUrl,
    setNotification,
    reviews,
    addReview,
    updateReview,
    deleteReview,
    toggleReviewVisibility,
    approveStudentReview,
    rejectStudentReview,
    bannerAds,
    addBannerAd,
    updateBannerAd,
    deleteBannerAd,
    toggleBannerAdActive,
    popupAds,
    addPopupAd,
    updatePopupAd,
    deletePopupAd,
    togglePopupAdActive,
    notificationAds,
    addNotificationAd,
    updateNotificationAd,
    deleteNotificationAd,
    toggleNotificationAdActive,
    studyResources,
    addStudyResource,
    updateStudyResource,
    deleteStudyResource,
    toggleStudyResourceActive,
    videoPackages,
    addVideoPackage,
    updateVideoPackage,
    deleteVideoPackage,
    toggleVideoPackageActive,
    packages,
    updatePackageConfig,
    refreshData,
    isDbSyncing,
    setActiveView,
    switchUserRole,
    currentUser,
    supportTickets,
    ensureQuestionsLoaded,
    ensureDictionaryLoaded,
    ensureExamLoaded,
    ensureAdminSectionLoaded,
    fetchOrderSlip,
  } = useApp();

  // Hierarchical Navigation States
  const [mainCategory, setMainCategory] = useState<AdminMainCategory>('finance');
  const [activeTab, setActiveTab] = useState<AdminTab>('orders');

  // Always-on Live Support Chat listener across all Admin tabs (delivers instant Premium notifications)
  const adminChat = useAdminSupportChat({
    enabled: currentUser?.role === 'admin',
    isViewingChatTab: activeTab === 'support',
    adminId: currentUser?.id,
    adminName: currentUser?.name,
    onFocusSessionFromNotification: () => {
      setMainCategory('students');
      setActiveTab('support');
    },
  });

  // Egress-safe on-demand loading: fetch each admin tab's data only when opened
  useEffect(() => {
    if (currentUser?.role !== 'admin') return;
    if (activeTab === 'orders') {
      void ensureAdminSectionLoaded('orders');
    } else if (activeTab === 'payhere_reports') {
      void ensureAdminSectionLoaded('orders');
      void ensureAdminSectionLoaded('payhere');
    } else if (activeTab === 'students') {
      void ensureAdminSectionLoaded('students');
    } else if (activeTab === 'tickets') {
      void ensureAdminSectionLoaded('tickets');
    } else if (activeTab === 'reviews') {
      void ensureAdminSectionLoaded('reviews');
    } else if (activeTab === 'lecturers') {
      void ensureAdminSectionLoaded('lecturers');
    } else if (activeTab === 'questions') {
      void ensureQuestionsLoaded();
    } else if (activeTab === 'exams') {
      void ensureQuestionsLoaded();
    } else if (activeTab === 'dictionary') {
      void ensureDictionaryLoaded();
    } else if (activeTab === 'email') {
      void ensureAdminSectionLoaded('students');
      void ensureAdminSectionLoaded('lecturers');
    }
  }, [
    activeTab,
    currentUser?.role,
    ensureAdminSectionLoaded,
    ensureQuestionsLoaded,
    ensureDictionaryLoaded,
  ]);

  const handleOpenOrderSlip = async (ord: PaymentOrder) => {
    void markPaymentSlipViewed(ord.id);
    const rawUrl = ord.slipUrl || '';
    if (ord.hasInlineSlip || rawUrl.startsWith('inline-slip://')) {
      const loaded = await fetchOrderSlip(ord.id);
      if (loaded) {
        setSelectedSlip(loaded);
      }
      return;
    }
    if (rawUrl) {
      setSelectedSlip(rawUrl);
    }
  };

  const handleSelectMainCategory = (cat: AdminMainCategory) => {
    setMainCategory(cat);
    if (cat === 'finance') {
      if (!['orders', 'packages', 'bank', 'payhere_reports', 'publishers', 'lecturers'].includes(activeTab)) {
        setActiveTab('orders');
      }
    } else if (cat === 'curriculum') {
      if (!['questions', 'exams', 'dictionary', 'resources', 'videos'].includes(activeTab)) {
        setActiveTab('questions');
      }
    } else if (cat === 'students') {
      if (!['students', 'support', 'tickets', 'reviews', 'email'].includes(activeTab)) {
        setActiveTab('students');
      }
    } else if (cat === 'marketing') {
      if (!['ads', 'legal'].includes(activeTab)) {
        setActiveTab('ads');
      }
    }
  };

  const handleSelectSubTab = (tab: AdminTab) => {
    setActiveTab(tab);
    if (['orders', 'packages', 'bank', 'payhere_reports', 'publishers', 'lecturers'].includes(tab)) {
      setMainCategory('finance');
    } else if (['questions', 'exams', 'dictionary', 'resources', 'videos'].includes(tab)) {
      setMainCategory('curriculum');
    } else if (['students', 'support', 'tickets', 'reviews', 'email'].includes(tab)) {
      setMainCategory('students');
    } else if (['ads', 'legal'].includes(tab)) {
      setMainCategory('marketing');
    }
  };

  useEffect(() => {
    if (activeTab === 'orders' || activeTab === 'payhere_reports') {
      void refreshPayHereNotifications();
    }
  }, [activeTab, refreshPayHereNotifications]);

  // ==================== PACKAGE MANAGEMENT STATE ====================
  const [packageModalOpen, setPackageModalOpen] = useState(false);
  const [editingPkg, setEditingPkg] = useState<PackageConfig | null>(null);
  const [pkgName, setPkgName] = useState('');
  const [pkgBadge, setPkgBadge] = useState('');
  const [pkgSubtitle, setPkgSubtitle] = useState('');
  const [pkgRegularPrice, setPkgRegularPrice] = useState(0);
  const [pkgDiscountedPrice, setPkgDiscountedPrice] = useState(0);
  const [pkgDiscountPercentage, setPkgDiscountPercentage] = useState(0);
  const [pkgDurationText, setPkgDurationText] = useState('මාස 3');
  const [pkgDurationDays, setPkgDurationDays] = useState(90);
  const [pkgDailyQuestions, setPkgDailyQuestions] = useState(-1);
  const [pkgDailyUbtExams, setPkgDailyUbtExams] = useState(-1);
  const [pkgDailyDictSearches, setPkgDailyDictSearches] = useState(-1);
  const [pkgFeatures, setPkgFeatures] = useState('');
  const [pkgIsPopular, setPkgIsPopular] = useState(false);

  const handleOpenEditPackage = (pkg: PackageConfig) => {
    setEditingPkg(pkg);
    setPkgName(pkg.name);
    setPkgBadge(pkg.badge || '');
    setPkgSubtitle(pkg.subtitle);
    setPkgRegularPrice(pkg.regularPrice);
    setPkgDiscountedPrice(pkg.discountedPrice);
    setPkgDiscountPercentage(pkg.discountPercentage || 0);
    setPkgDurationText(pkg.durationText);
    setPkgDurationDays(pkg.durationDays);
    setPkgDailyQuestions(pkg.dailyQuestionsLimit);
    setPkgDailyUbtExams(pkg.dailyUbtExamsLimit);
    setPkgDailyDictSearches(pkg.dailyDictionarySearchesLimit);
    setPkgFeatures(pkg.features.join('\n'));
    setPkgIsPopular(!!pkg.isPopular);
    setPackageModalOpen(true);
  };

  const handleSavePackage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPkg) return;

    const featureList = pkgFeatures
      .split('\n')
      .map((f) => f.trim())
      .filter((f) => f.length > 0);

    updatePackageConfig(editingPkg.tier, {
      name: pkgName.trim(),
      badge: pkgBadge.trim() || undefined,
      subtitle: pkgSubtitle.trim(),
      regularPrice: Number(pkgRegularPrice) || 0,
      discountedPrice: Number(pkgDiscountedPrice) || 0,
      discountPercentage: Number(pkgDiscountPercentage) || 0,
      durationText: pkgDurationText.trim(),
      durationDays: Number.isNaN(Number(pkgDurationDays)) ? 30 : Number(pkgDurationDays),
      dailyQuestionsLimit: Number(pkgDailyQuestions),
      dailyUbtExamsLimit: Number(pkgDailyUbtExams),
      dailyDictionarySearchesLimit: Number(pkgDailyDictSearches),
      features: featureList.length > 0 ? featureList : editingPkg.features,
      isPopular: pkgIsPopular,
    });

    setPackageModalOpen(false);
    setEditingPkg(null);
  };


  // ==================== 1. QUESTION FORM MODAL ====================
  // Prompt requirement: "සිංහල විවරණය (Explanation) *" යන කොටස ඉවත් කරන්න.
  const [questionModalOpen, setQuestionModalOpen] = useState(false);
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null);
  const [qType, setQType] = useState<'reading' | 'listening'>('reading');
  const [qChapter, setQChapter] = useState(1);
  const [qKorean, setQKorean] = useState('');
  const [qSinhala, setQSinhala] = useState('');
  const [qImageUrl, setQImageUrl] = useState('');
  const [qOption1, setQOption1] = useState('');
  const [qOption2, setQOption2] = useState('');
  const [qOption3, setQOption3] = useState('');
  const [qOption4, setQOption4] = useState('');
  const [qOption1Img, setQOption1Img] = useState('');
  const [qOption2Img, setQOption2Img] = useState('');
  const [qOption3Img, setQOption3Img] = useState('');
  const [qOption4Img, setQOption4Img] = useState('');
  const [qCorrect, setQCorrect] = useState<number>(1);
  const [qDifficulty, setQDifficulty] = useState<'easy' | 'medium' | 'hard'>('medium');

  const handleOpenAddQuestion = () => {
    setEditingQuestionId(null);
    setQKorean('');
    setQSinhala('');
    setQImageUrl('');
    setQOption1('');
    setQOption2('');
    setQOption3('');
    setQOption4('');
    setQOption1Img('');
    setQOption2Img('');
    setQOption3Img('');
    setQOption4Img('');
    setQCorrect(1);
    setQChapter(1);
    setQDifficulty('medium');
    setQuestionModalOpen(true);
  };

  const handleOpenEditQuestion = (q: Question) => {
    setEditingQuestionId(q.id);
    setQType(q.type);
    setQChapter(q.chapter);
    setQKorean(q.questionKorean);
    setQSinhala(q.questionSinhala || '');
    setQImageUrl(q.imageUrl || '');
    setQOption1(q.options[0]?.text || '');
    setQOption2(q.options[1]?.text || '');
    setQOption3(q.options[2]?.text || '');
    setQOption4(q.options[3]?.text || '');
    setQOption1Img(q.options[0]?.imageUrl || '');
    setQOption2Img(q.options[1]?.imageUrl || '');
    setQOption3Img(q.options[2]?.imageUrl || '');
    setQOption4Img(q.options[3]?.imageUrl || '');
    setQCorrect(q.correctAnswer);
    setQDifficulty(q.difficulty);
    setQuestionModalOpen(true);
  };

  const handleSaveQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    const options = [
      { id: 1, text: qOption1.trim(), imageUrl: qOption1Img.trim() ? formatGoogleDriveUrl(qOption1Img) : undefined },
      { id: 2, text: qOption2.trim(), imageUrl: qOption2Img.trim() ? formatGoogleDriveUrl(qOption2Img) : undefined },
      { id: 3, text: qOption3.trim(), imageUrl: qOption3Img.trim() ? formatGoogleDriveUrl(qOption3Img) : undefined },
      { id: 4, text: qOption4.trim(), imageUrl: qOption4Img.trim() ? formatGoogleDriveUrl(qOption4Img) : undefined },
    ];

    if (editingQuestionId) {
      updateQuestion(editingQuestionId, {
        type: qType,
        chapter: qChapter,
        questionKorean: qKorean,
        questionSinhala: qSinhala || undefined,
        imageUrl: qImageUrl ? formatGoogleDriveUrl(qImageUrl) : undefined,
        options,
        correctAnswer: qCorrect,
        difficulty: qDifficulty,
      });
    } else {
      addQuestion({
        type: qType,
        chapter: qChapter,
        questionKorean: qKorean,
        questionSinhala: qSinhala || undefined,
        imageUrl: qImageUrl ? formatGoogleDriveUrl(qImageUrl) : undefined,
        options,
        correctAnswer: qCorrect,
        difficulty: qDifficulty,
      });
    }
    setQuestionModalOpen(false);
  };

  // ==================== 2. UBT EXAM CREATOR & EDITOR MODAL ====================
  // Prompt requirement: Title *, Sinhala Title (Optional), Description (Optional),
  // Duration (mins), Target Tier (free or all packages), Questions Count,
  // Question-by-question builder with Google Drive / Google Image link & Edit support + 4 Option Image Links!
  const [examModalOpen, setExamModalOpen] = useState(false);
  const [editingExamId, setEditingExamId] = useState<string | null>(null);
  const [editingExamQuestionIndex, setEditingExamQuestionIndex] = useState<number | null>(null);
  const [eTitle, setETitle] = useState('');
  const [eSinhalaTitle, setESinhalaTitle] = useState('');
  const [eDescription, setEDescription] = useState('');
  const [eDuration, setEDuration] = useState(50);
  const [eTier, setETier] = useState<'free' | 'silver' | 'gold' | 'premium' | 'all'>('all');
  const [eIsFree, setEIsFree] = useState(false);
  const [examQuestionsList, setExamQuestionsList] = useState<Question[]>([]);

  // ==================== 2B. OMR PDF EXAM CREATOR & EDITOR MODAL ====================
  const [examSectionTab, setExamSectionTab] = useState<'all' | 'ubt' | 'omr'>('all');
  const [omrModalOpen, setOmrModalOpen] = useState(false);
  const [editingOmrId, setEditingOmrId] = useState<string | null>(null);
  const [oTitle, setOTitle] = useState('');
  const [oSinhalaTitle, setOSinhalaTitle] = useState('');
  const [oDescription, setODescription] = useState('');
  const [oPdfUrl, setOPdfUrl] = useState('');
  const [oDuration, setODuration] = useState(50);
  const [oTotalMarks, setOTotalMarks] = useState(200);
  const [oTotalQuestions, setOTotalQuestions] = useState(40);
  const [oAnswerKey, setOAnswerKey] = useState<Record<number, number>>({});
  const [oAllowedTiers, setOAllowedTiers] = useState<PackageTier[]>(['silver', 'gold', 'premium']);
  const [oIsFreeOnHomepage, setOIsFreeOnHomepage] = useState(false);

  // In-exam question form states
  const [eqKorean, setEqKorean] = useState('');
  const [eqSinhala, setEqSinhala] = useState('');
  const [eqType, setEqType] = useState<'reading' | 'listening'>('reading');
  const [eqImageUrl, setEqImageUrl] = useState('');
  const [eqOption1, setEqOption1] = useState('');
  const [eqOption2, setEqOption2] = useState('');
  const [eqOption3, setEqOption3] = useState('');
  const [eqOption4, setEqOption4] = useState('');
  const [eqOption1Img, setEqOption1Img] = useState('');
  const [eqOption2Img, setEqOption2Img] = useState('');
  const [eqOption3Img, setEqOption3Img] = useState('');
  const [eqOption4Img, setEqOption4Img] = useState('');
  const [eqCorrect, setEqCorrect] = useState(1);

  const resetInExamQuestionForm = () => {
    setEditingExamQuestionIndex(null);
    setEqKorean('');
    setEqSinhala('');
    setEqType('reading');
    setEqImageUrl('');
    setEqOption1('');
    setEqOption2('');
    setEqOption3('');
    setEqOption4('');
    setEqOption1Img('');
    setEqOption2Img('');
    setEqOption3Img('');
    setEqOption4Img('');
    setEqCorrect(1);
  };

  const handleOpenCreateExam = () => {
    setEditingExamId(null);
    setETitle('');
    setESinhalaTitle('');
    setEDescription('');
    setEDuration(50);
    setETier('all');
    setEIsFree(false);
    // Pre-populate with first 5 questions from bank as convenient start
    setExamQuestionsList(questions.slice(0, 5));
    resetInExamQuestionForm();
    setExamModalOpen(true);
  };

  const handleOpenEditExam = (ex: UBTExam) => {
    setEditingExamId(ex.id);
    setETitle(ex.title);
    setESinhalaTitle(ex.sinhalaTitle || '');
    setEDescription(ex.description || '');
    setEDuration(ex.durationMinutes || 50);
    setETier(ex.packageTier || 'all');
    setEIsFree(Boolean(ex.isFreeOnHomepage));
    setExamQuestionsList(Array.isArray(ex.questions) ? [...ex.questions] : []);
    resetInExamQuestionForm();
    setExamModalOpen(true);
    if (ex.examMode !== 'omr' && (!Array.isArray(ex.questions) || ex.questions.length === 0)) {
      void ensureExamLoaded(ex.id).then((full) => {
        if (full && Array.isArray(full.questions) && full.questions.length > 0) {
          setExamQuestionsList([...full.questions]);
        }
      });
    }
  };

  const handleStartEditExamQuestion = (index: number) => {
    const q = examQuestionsList[index];
    if (!q) return;
    setEditingExamQuestionIndex(index);
    setEqKorean(q.questionKorean || '');
    setEqSinhala(q.questionSinhala || '');
    setEqType(q.type || 'reading');
    setEqImageUrl(q.imageUrl || '');
    setEqOption1(q.options?.[0]?.text || '');
    setEqOption2(q.options?.[1]?.text || '');
    setEqOption3(q.options?.[2]?.text || '');
    setEqOption4(q.options?.[3]?.text || '');
    setEqOption1Img(q.options?.[0]?.imageUrl || '');
    setEqOption2Img(q.options?.[1]?.imageUrl || '');
    setEqOption3Img(q.options?.[2]?.imageUrl || '');
    setEqOption4Img(q.options?.[3]?.imageUrl || '');
    setEqCorrect(q.correctAnswer || 1);
  };

  const handleAddQuestionToExam = (e: React.FormEvent) => {
    e.preventDefault();
    const hasOpt1 = Boolean(eqOption1.trim() || eqOption1Img.trim());
    const hasOpt2 = Boolean(eqOption2.trim() || eqOption2Img.trim());
    if (!eqKorean.trim() || !hasOpt1 || !hasOpt2) {
      setNotification('කරුණාකර ප්‍රශ්නය සහ අවම වශයෙන් විකල්ප 1 සහ 2 (පෙළ හෝ පින්තූර ලින්ක්) ඇතුළත් කරන්න.');
      return;
    }

    const existingId =
      editingExamQuestionIndex !== null
        ? examQuestionsList[editingExamQuestionIndex]?.id
        : undefined;

    const builtQuestion: Question = {
      id: existingId || `eq_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      type: eqType,
      chapter: 1,
      questionKorean: eqKorean,
      questionSinhala: eqSinhala || undefined,
      imageUrl: eqImageUrl.trim() ? formatGoogleDriveUrl(eqImageUrl) : undefined,
      options: [
        {
          id: 1,
          text: eqOption1.trim() || (eqOption1Img.trim() ? '' : 'විකල්ප 1'),
          imageUrl: eqOption1Img.trim() ? formatGoogleDriveUrl(eqOption1Img) : undefined,
        },
        {
          id: 2,
          text: eqOption2.trim() || (eqOption2Img.trim() ? '' : 'විකල්ප 2'),
          imageUrl: eqOption2Img.trim() ? formatGoogleDriveUrl(eqOption2Img) : undefined,
        },
        {
          id: 3,
          text: eqOption3.trim() || (eqOption3Img.trim() ? '' : 'විකල්ප 3'),
          imageUrl: eqOption3Img.trim() ? formatGoogleDriveUrl(eqOption3Img) : undefined,
        },
        {
          id: 4,
          text: eqOption4.trim() || (eqOption4Img.trim() ? '' : 'විකල්ප 4'),
          imageUrl: eqOption4Img.trim() ? formatGoogleDriveUrl(eqOption4Img) : undefined,
        },
      ],
      correctAnswer: eqCorrect,
      difficulty: 'medium',
    };

    if (editingExamQuestionIndex !== null) {
      setExamQuestionsList((prev) =>
        prev.map((item, idx) => (idx === editingExamQuestionIndex ? builtQuestion : item))
      );
      setNotification('ප්‍රශ්නය සාර්ථකව සංශෝධනය කරන ලදී.');
    } else {
      setExamQuestionsList((prev) => [...prev, builtQuestion]);
      setNotification('ප්‍රශ්නය විභාග පත්‍රයට සාර්ථකව එක් කළා.');
    }

    resetInExamQuestionForm();
  };

  // ==================== STUDY RESOURCES (PDF + AUDIO + ACCESS TIERS) MODAL ====================
  const [resourceModalOpen, setResourceModalOpen] = useState(false);
  const [editingResourceId, setEditingResourceId] = useState<string | null>(null);
  const [resTitle, setResTitle] = useState('');
  const [resKoreanTitle, setResKoreanTitle] = useState('');
  const [resDesc, setResDesc] = useState('');
  const [resCategory, setResCategory] = useState<string>(STUDY_RESOURCE_CATEGORIES[0]);
  const [resCustomCategory, setResCustomCategory] = useState('');
  const [resPdfUrl, setResPdfUrl] = useState('');
  const [resFileSize, setResFileSize] = useState('');
  const [resAudioTitle, setResAudioTitle] = useState('');
  const [resAudioUrl, setResAudioUrl] = useState('');
  const [resAudioDuration, setResAudioDuration] = useState('');
  const [resShowOnHomepage, setResShowOnHomepage] = useState(true);
  const [resAllowedTiers, setResAllowedTiers] = useState<PackageTier[]>([
    'free',
    'silver',
    'gold',
    'premium',
  ]);
  const [resIsActive, setResIsActive] = useState(true);

  const handleOpenAddResource = () => {
    setEditingResourceId(null);
    setResTitle('');
    setResKoreanTitle('');
    setResDesc('');
    setResCategory(STUDY_RESOURCE_CATEGORIES[0]);
    setResCustomCategory('');
    setResPdfUrl('');
    setResFileSize('');
    setResAudioTitle('');
    setResAudioUrl('');
    setResAudioDuration('');
    setResShowOnHomepage(true);
    setResAllowedTiers(['free', 'silver', 'gold', 'premium']);
    setResIsActive(true);
    setResourceModalOpen(true);
  };

  const handleOpenEditResource = (r: StudyResource) => {
    setEditingResourceId(r.id);
    setResTitle(r.title);
    setResKoreanTitle(r.koreanTitle || '');
    setResDesc(r.descriptionSinhala || '');
    const inferredCat = inferStudyResourceCategory(r);
    if ((STUDY_RESOURCE_CATEGORIES as readonly string[]).includes(inferredCat)) {
      setResCategory(inferredCat);
      setResCustomCategory('');
    } else {
      setResCategory('__custom__');
      setResCustomCategory(inferredCat);
    }
    setResPdfUrl(r.pdfUrl || '');
    setResFileSize(r.fileSize || '');
    setResAudioTitle(r.audioTitle || '');
    setResAudioUrl(r.audioUrl || '');
    setResAudioDuration(r.audioDuration || '');
    setResShowOnHomepage(Boolean(r.showOnHomepage));
    setResAllowedTiers(Array.isArray(r.allowedTiers) ? [...r.allowedTiers] : ['free']);
    setResIsActive(Boolean(r.isActive));
    setResourceModalOpen(true);
  };

  const toggleResourceTierCheckbox = (tier: PackageTier) => {
    setResAllowedTiers((prev) =>
      prev.includes(tier) ? prev.filter((t) => t !== tier) : [...prev, tier]
    );
  };

  const isAllSectionsSelected =
    resShowOnHomepage &&
    (['free', 'silver', 'gold', 'premium'] as PackageTier[]).every((t) =>
      resAllowedTiers.includes(t)
    );

  const handleToggleAllResourceSections = (checked: boolean) => {
    if (checked) {
      setResShowOnHomepage(true);
      setResAllowedTiers(['free', 'silver', 'gold', 'premium']);
    } else {
      setResShowOnHomepage(false);
      setResAllowedTiers([]);
    }
  };

  const handleSaveStudyResource = (e: React.FormEvent) => {
    e.preventDefault();
    if (!resTitle.trim() || !resPdfUrl.trim()) {
      setNotification('කරුණාකර PDF මාතෘකාව සහ PDF ගොනු සබැඳිය (Link) ඇතුළත් කරන්න.');
      return;
    }

    const finalCategory =
      resCategory === '__custom__'
        ? resCustomCategory.trim() || STUDY_RESOURCE_CATEGORIES[4]
        : resCategory;

    const payload: Omit<StudyResource, 'id' | 'dateAdded'> = {
      title: resTitle.trim(),
      koreanTitle: resKoreanTitle.trim() || undefined,
      descriptionSinhala: resDesc.trim() || undefined,
      category: finalCategory,
      pdfUrl: resPdfUrl.trim(),
      fileSize: resFileSize.trim() || undefined,
      audioTitle: resAudioTitle.trim() || undefined,
      audioUrl: resAudioUrl.trim() || undefined,
      audioDuration: resAudioDuration.trim() || undefined,
      showOnHomepage: resShowOnHomepage,
      allowedTiers: resAllowedTiers,
      isActive: resIsActive,
    };

    if (editingResourceId) {
      updateStudyResource(editingResourceId, payload);
    } else {
      addStudyResource(payload);
    }
    setResourceModalOpen(false);
  };

  // ==================== 60-LESSON VIDEO PACKAGE MODAL ====================
  const [videoModalOpen, setVideoModalOpen] = useState(false);
  const [editingVideoPkgId, setEditingVideoPkgId] = useState<string | null>(null);
  const [vidTitle, setVidTitle] = useState('');
  const [vidKoreanTitle, setVidKoreanTitle] = useState('');
  const [vidDesc, setVidDesc] = useState('');
  const [vidSourceUrl, setVidSourceUrl] = useState('');
  const [vidTotalLessons, setVidTotalLessons] = useState('60');
  const [vidAllowedTiers, setVidAllowedTiers] = useState<PackageTier[]>([
    'silver',
    'gold',
    'premium',
  ]);
  const [vidIsActive, setVidIsActive] = useState(true);

  const handleOpenAddVideoPackage = () => {
    setEditingVideoPkgId(null);
    setVidTitle('');
    setVidKoreanTitle('');
    setVidDesc('');
    setVidSourceUrl('');
    setVidTotalLessons('60');
    setVidAllowedTiers(['silver', 'gold', 'premium']);
    setVidIsActive(true);
    setVideoModalOpen(true);
  };

  const handleOpenEditVideoPackage = (vp: VideoPackage) => {
    setEditingVideoPkgId(vp.id);
    setVidTitle(vp.title);
    setVidKoreanTitle(vp.koreanTitle || '');
    setVidDesc(vp.descriptionSinhala || '');
    setVidSourceUrl(vp.videoSourceUrl || '');
    setVidTotalLessons(String(vp.totalLessons || 60));
    setVidAllowedTiers(Array.isArray(vp.allowedTiers) ? [...vp.allowedTiers] : ['silver', 'gold', 'premium']);
    setVidIsActive(Boolean(vp.isActive));
    setVideoModalOpen(true);
  };

  const toggleVideoTierCheckbox = (tier: PackageTier) => {
    setVidAllowedTiers((prev) =>
      prev.includes(tier) ? prev.filter((t) => t !== tier) : [...prev, tier]
    );
  };

  const handleSaveVideoPackage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!vidTitle.trim() || !vidSourceUrl.trim()) {
      setNotification('කරුණාකර වීඩියෝ පැකේජයේ මාතෘකාව සහ Google Drive ලින්ක් එක ඇතුළත් කරන්න.');
      return;
    }
    if (vidAllowedTiers.length === 0) {
      setNotification('කරුණාකර මෙම වීඩියෝ පැකේජය ලබා දිය යුතු පැකේජ අවම වශයෙන් එකක්වත් තෝරන්න.');
      return;
    }

    const payload: Omit<VideoPackage, 'id' | 'dateAdded'> = {
      title: vidTitle.trim(),
      koreanTitle: vidKoreanTitle.trim() || undefined,
      descriptionSinhala: vidDesc.trim() || undefined,
      videoSourceUrl: vidSourceUrl.trim(),
      totalLessons: parseInt(vidTotalLessons, 10) || 60,
      allowedTiers: vidAllowedTiers,
      isActive: vidIsActive,
    };

    if (editingVideoPkgId) {
      updateVideoPackage(editingVideoPkgId, payload);
    } else {
      addVideoPackage(payload);
    }
    setVideoModalOpen(false);
  };

  const handleRemoveQuestionFromExam = (index: number) => {
    setExamQuestionsList((prev) => prev.filter((_, i) => i !== index));
    if (editingExamQuestionIndex === index) {
      resetInExamQuestionForm();
    } else if (editingExamQuestionIndex !== null && index < editingExamQuestionIndex) {
      setEditingExamQuestionIndex(editingExamQuestionIndex - 1);
    }
  };

  const handlePublishExam = () => {
    if (!eTitle.trim()) {
      setNotification('කරුණාකර විභාගයේ නම (Title) ඇතුළත් කරන්න.');
      return;
    }
    if (examQuestionsList.length === 0) {
      setNotification('කරුණාකර අවම වශයෙන් එක් ප්‍රශ්නයක් හෝ විභාගයට ඇතුළත් කරන්න.');
      return;
    }

    if (editingExamId) {
      updateExam(editingExamId, {
        title: eTitle,
        sinhalaTitle: eSinhalaTitle || undefined,
        description: eDescription || undefined,
        durationMinutes: eDuration,
        packageTier: eTier,
        isFreeOnHomepage: eTier === 'free' || eIsFree,
        questions: examQuestionsList,
      });
      setExamModalOpen(false);
      setEditingExamId(null);
      setNotification(`'${eTitle}' විභාගය සාර්ථකව සංශෝධනය කරන ලදී!`);
    } else {
      createExam({
        title: eTitle,
        sinhalaTitle: eSinhalaTitle || undefined,
        description: eDescription || undefined,
        durationMinutes: eDuration,
        totalMarks: 200,
        packageTier: eTier,
        isFreeOnHomepage: eTier === 'free' || eIsFree,
        category: 'Full Mock',
        questions: examQuestionsList,
      });
      setExamModalOpen(false);
      setNotification(`'${eTitle}' විභාගය ${eTier.toUpperCase()} පැකේජය සඳහා සාර්ථකව Publish කරන ලදී!`);
    }
  };

  // OMR Exam Builders & Handlers
  const handleOpenCreateOmrExam = () => {
    setEditingOmrId(null);
    setOTitle('');
    setOSinhalaTitle('');
    setODescription('');
    setOPdfUrl('');
    setODuration(50);
    setOTotalMarks(200);
    setOTotalQuestions(40);
    setOAnswerKey({});
    setOAllowedTiers(['silver', 'gold', 'premium']);
    setOIsFreeOnHomepage(false);
    setOmrModalOpen(true);
  };

  const handleOpenEditOmrExam = (ex: UBTExam) => {
    setEditingOmrId(ex.id);
    setOTitle(ex.title);
    setOSinhalaTitle(ex.sinhalaTitle || '');
    setODescription(ex.description || '');
    setOPdfUrl(ex.omrPdfUrl || '');
    setODuration(ex.durationMinutes || 50);
    setOTotalMarks(ex.totalMarks || 200);
    setOTotalQuestions(ex.omrTotalQuestions || 40);
    setOAnswerKey(ex.omrAnswerKey ? { ...ex.omrAnswerKey } : {});
    setOAllowedTiers(
      ex.omrAllowedTiers && ex.omrAllowedTiers.length > 0
        ? [...ex.omrAllowedTiers]
        : ['silver', 'gold', 'premium']
    );
    setOIsFreeOnHomepage(Boolean(ex.isFreeOnHomepage));
    setOmrModalOpen(true);
  };

  const handleToggleOmrTier = (tier: PackageTier) => {
    setOAllowedTiers((prev) =>
      prev.includes(tier) ? prev.filter((t) => t !== tier) : [...prev, tier]
    );
  };

  const handleOmrQuestionCountChange = (val: number) => {
    const clamped = Math.max(1, Math.min(200, val || 1));
    setOTotalQuestions(clamped);
    setOAnswerKey((prev) => {
      const next: Record<number, number> = {};
      for (let i = 1; i <= clamped; i++) {
        if (prev[i]) next[i] = prev[i];
      }
      return next;
    });
  };

  const handlePublishOmrExam = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedPdf = extractCleanMediaUrl(oPdfUrl);
    if (!oTitle.trim()) {
      setNotification('කරුණාකර OMR විභාගයේ නම (Title) ඇතුළත් කරන්න.');
      return;
    }
    if (!cleanedPdf) {
      setNotification('කරුණාකර ප්‍රශ්න පත්‍රයේ වලංගු PDF ලින්ක් එක ඇතුළත් කරන්න.');
      return;
    }

    const effectiveTiers: PackageTier[] = oIsFreeOnHomepage
      ? Array.from(new Set<PackageTier>(['free', ...oAllowedTiers]))
      : oAllowedTiers;

    if (effectiveTiers.length === 0) {
      setNotification('කරුණාකර මෙම OMR විභාගය ලබාදෙන අවම වශයෙන් එක් පැකේජයක් හෝ තෝරන්න.');
      return;
    }

    const missingQs: number[] = [];
    for (let i = 1; i <= oTotalQuestions; i++) {
      if (!oAnswerKey[i] || oAnswerKey[i] < 1 || oAnswerKey[i] > 4) {
        missingQs.push(i);
      }
    }
    if (missingQs.length > 0) {
      setNotification(
        `කරුණාකර සියලුම ප්‍රශ්න ${oTotalQuestions} සඳහාම නිවැරදි පිළිතුර (1-4) සලකුණු කරන්න. (ඉතිරි ප්‍රශ්න ${missingQs.length}ක්: අංක ${missingQs.slice(0, 5).join(', ')}${missingQs.length > 5 ? '...' : ''})`
      );
      return;
    }

    const summaryTier: UBTExam['packageTier'] =
      effectiveTiers.length === 4
        ? 'all'
        : effectiveTiers.includes('free')
        ? 'free'
        : effectiveTiers[0] || 'silver';

    const sanitizedKey: Record<number, number> = {};
    for (let i = 1; i <= oTotalQuestions; i++) {
      sanitizedKey[i] = oAnswerKey[i];
    }

    if (editingOmrId) {
      updateExam(editingOmrId, {
        title: oTitle.trim(),
        sinhalaTitle: oSinhalaTitle.trim() || undefined,
        description: oDescription.trim() || undefined,
        durationMinutes: oDuration,
        totalMarks: oTotalMarks || 200,
        packageTier: summaryTier,
        isFreeOnHomepage: oIsFreeOnHomepage || effectiveTiers.includes('free'),
        category: 'OMR Paper',
        examMode: 'omr',
        omrPdfUrl: cleanedPdf,
        omrTotalQuestions: oTotalQuestions,
        omrAnswerKey: sanitizedKey,
        omrAllowedTiers: effectiveTiers,
        questions: [],
      });
      setNotification(`'${oTitle}' OMR විභාගය සාර්ථකව සංශෝධනය කරන ලදී!`);
    } else {
      createExam({
        title: oTitle.trim(),
        sinhalaTitle: oSinhalaTitle.trim() || undefined,
        description: oDescription.trim() || undefined,
        durationMinutes: oDuration,
        totalMarks: oTotalMarks || 200,
        packageTier: summaryTier,
        isFreeOnHomepage: oIsFreeOnHomepage || effectiveTiers.includes('free'),
        category: 'OMR Paper',
        examMode: 'omr',
        omrPdfUrl: cleanedPdf,
        omrTotalQuestions: oTotalQuestions,
        omrAnswerKey: sanitizedKey,
        omrAllowedTiers: effectiveTiers,
        questions: [],
      });
      setNotification(`'${oTitle}' නව OMR PDF විභාගය සාර්ථකව නිර්මාණය කරන ලදී!`);
    }
    setOmrModalOpen(false);
    setEditingOmrId(null);
  };

  // ==================== 3. DICTIONARY & CATEGORIES ====================
  // Prompt requirement: English text display, Hangul *, Pronunciation *, Sinhala *,
  // Category (dynamic category from separate section), Example Korean (Optional), Example Sinhala (Optional)
  const [dictModalOpen, setDictModalOpen] = useState(false);
  const [editingDictId, setEditingDictId] = useState<string | null>(null);
  const [dKorean, setDKorean] = useState('');
  const [dPronunciation, setDPronunciation] = useState('');
  const [dSinhala, setDSinhala] = useState('');
  const [dEnglish, setDEnglish] = useState('');
  const [dCategory, setDCategory] = useState(dictionaryCategories[0] || 'වැඩබිම (Workplace)');
  const [dExampleKorean, setDExampleKorean] = useState('');
  const [dExampleSinhala, setDExampleSinhala] = useState('');

  // Category addition input
  const [newCategoryName, setNewCategoryName] = useState('');
  const [dictSearchTerm, setDictSearchTerm] = useState('');
  const [dictFilterCategory, setDictFilterCategory] = useState('all');
  const [dictVisibleLimit, setDictVisibleLimit] = useState(60);

  const filteredAdminDictWords = dictionaryWords.filter((w) => {
    const matchCat = dictFilterCategory === 'all' || w.category === dictFilterCategory;
    if (!matchCat) return false;
    const term = dictSearchTerm.trim().toLowerCase();
    if (!term) return true;
    return (
      String(w.korean || '').toLowerCase().includes(term) ||
      String(w.pronunciation || '').toLowerCase().includes(term) ||
      String(w.sinhala || '').toLowerCase().includes(term) ||
      (w.english && String(w.english).toLowerCase().includes(term))
    );
  });

  const handleOpenAddDict = () => {
    setEditingDictId(null);
    setDKorean('');
    setDPronunciation('');
    setDSinhala('');
    setDEnglish('');
    setDCategory(dictionaryCategories[0] || 'වැඩබිම (Workplace)');
    setDExampleKorean('');
    setDExampleSinhala('');
    setDictModalOpen(true);
  };

  const handleOpenEditDict = (w: DictionaryWord) => {
    setEditingDictId(w.id);
    setDKorean(w.korean);
    setDPronunciation(w.pronunciation);
    setDSinhala(w.sinhala);
    setDEnglish(w.english || '');
    setDCategory(w.category);
    setDExampleKorean(w.exampleSentenceKorean || '');
    setDExampleSinhala(w.exampleSentenceSinhala || '');
    setDictModalOpen(true);
  };

  const handleSaveDict = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingDictId) {
      updateDictionaryWord(editingDictId, {
        korean: dKorean,
        pronunciation: dPronunciation,
        sinhala: dSinhala,
        english: dEnglish || undefined,
        category: dCategory,
        exampleSentenceKorean: dExampleKorean || undefined,
        exampleSentenceSinhala: dExampleSinhala || undefined,
      });
    } else {
      addDictionaryWord({
        korean: dKorean,
        pronunciation: dPronunciation,
        sinhala: dSinhala,
        english: dEnglish || undefined,
        category: dCategory,
        exampleSentenceKorean: dExampleKorean || undefined,
        exampleSentenceSinhala: dExampleSinhala || undefined,
      });
    }
    setDictModalOpen(false);
  };

  const handleAddCategorySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategoryName.trim()) return;
    addDictionaryCategory(newCategoryName);
    setNewCategoryName('');
  };

  // ==================== 4. STUDENT MANAGEMENT ====================
  // Prompt requirement: Edit student data, Delete student, Manual package upgrade
  const [studentEditModalOpen, setStudentEditModalOpen] = useState(false);
  const [editingStudentId, setEditingStudentId] = useState<string | null>(null);
  const [sName, setSName] = useState('');
  const [sWhatsapp, setSWhatsapp] = useState('');
  const [sEmail, setSEmail] = useState('');
  const [sUsername, setSUsername] = useState('');
  const [sTier, setSTier] = useState<PackageTier>('free');

  // Upgrade Modal
  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false);
  const [upgradingStudent, setUpgradingStudent] = useState<User | null>(null);
  const [targetUpgradeTier, setTargetUpgradeTier] = useState<PackageTier>('premium');
  const [upgradeDuration, setUpgradeDuration] = useState<'1_month' | '6_months' | '2_years'>('2_years');

  const handleOpenEditStudent = (user: User) => {
    setEditingStudentId(user.id);
    setSName(user.name);
    setSWhatsapp(user.whatsapp);
    setSEmail(user.email);
    setSUsername(user.username || '');
    setSTier(user.packageTier);
    setStudentEditModalOpen(true);
  };

  const handleSaveStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStudentId) return;
    updateStudentUser(editingStudentId, {
      name: sName,
      whatsapp: sWhatsapp,
      email: sEmail,
      username: sUsername,
      packageTier: sTier,
    });
    setStudentEditModalOpen(false);
  };

  const handleOpenUpgradeStudent = (user: User) => {
    setUpgradingStudent(user);
    setTargetUpgradeTier('premium');
    setUpgradeDuration('2_years');
    setUpgradeModalOpen(true);
  };

  const handleConfirmUpgrade = () => {
    if (!upgradingStudent) return;
    let validity = new Date(Date.now() + 730 * 86400000).toISOString().split('T')[0];
    if (upgradeDuration === '1_month') {
      validity = new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0];
    } else if (upgradeDuration === '6_months') {
      validity = new Date(Date.now() + 180 * 86400000).toISOString().split('T')[0];
    }
    upgradeStudentPackage(upgradingStudent.id, targetUpgradeTier, validity);
    setUpgradeModalOpen(false);
    setUpgradingStudent(null);
  };

  // ==================== 5. MULTI-BANK ACCOUNTS (OPTION 1), PNG QR METHOD (OPTION 2) & PAYHERE LINKS (OPTION 3) ====================
  const [bankAdminOption, setBankAdminOption] = useState<'bank_accounts' | 'qr_payment' | 'payhere_links'>('bank_accounts');
  const [bankFormOpen, setBankFormOpen] = useState(false);
  const [editingBankId, setEditingBankId] = useState<string | null>(null);
  const [bBankName, setBBankName] = useState('');
  const [bAccName, setBAccName] = useState('');
  const [bAccNumber, setBAccNumber] = useState('');
  const [bBranch, setBBranch] = useState('');
  const [bLogoUrl, setBLogoUrl] = useState('');
  const [bankIsActive, setBankIsActive] = useState(true);

  const [qrFormOpen, setQrFormOpen] = useState(false);
  const [editingQrId, setEditingQrId] = useState<string | null>(null);
  const [qTitle, setQTitle] = useState('');
  const [qMerchantName, setQMerchantName] = useState('');
  const [qrCodeImageUrl, setQrCodeImageUrl] = useState('');
  const [qIsActive, setQIsActive] = useState(true);

  // PayHere Payment Links (Option 3)
  const [payhereFormOpen, setPayhereFormOpen] = useState(false);
  const [editingPayHereId, setEditingPayHereId] = useState<string | null>(null);
  const [phTier, setPhTier] = useState<CheckoutPackageSelection>('silver');
  const [phTitle, setPhTitle] = useState('');
  const [phAmount, setPhAmount] = useState('');
  const [phUrl, setPhUrl] = useState('');
  const [phDesc, setPhDesc] = useState('');
  const [phIsActive, setPhIsActive] = useState(true);
  const [phSortOrder, setPhSortOrder] = useState<number>(1);
  const [phSaving, setPhSaving] = useState(false);
  const [phRefreshingLogs, setPhRefreshingLogs] = useState(false);
  const [acceptingNotifId, setAcceptingNotifId] = useState<string | null>(null);
  const [integrationsStatus, setIntegrationsStatus] = useState<{
    checked: boolean;
    loading: boolean;
    environment?: string;
    registeredDomain?: string;
    configured?: Record<string, boolean>;
    diagnostics?: {
      merchantIdValue?: string | null;
      merchantIdValid?: boolean;
      merchantIdLooksLikeSandbox?: boolean;
      merchantSecretLength?: number;
      merchantSecretLooksTruncated?: boolean;
      merchantSecretFormatOk?: boolean;
      merchantSecretMatchesAppSecret?: boolean;
      merchantSecretLooksLikeMd5Hex?: boolean;
      merchantSecretFingerprint?: string | null;
      wwwMerchantSecretConfigured?: boolean;
      wwwMerchantSecretLength?: number;
      wwwMerchantSecretFingerprint?: string | null;
    };
    error?: string;
  }>({ checked: false, loading: false });
  const [verifySecretInput, setVerifySecretInput] = useState('');
  const [showVerifySecret, setShowVerifySecret] = useState(false);
  const [verifySecretLoading, setVerifySecretLoading] = useState(false);
  const [verifySecretResult, setVerifySecretResult] = useState<{
    ok?: boolean;
    matchesPrimary?: boolean;
    matchesWww?: boolean;
    matchesAppSecret?: boolean;
    candidateLength?: number;
    candidateLooksTruncated?: boolean;
    candidateFingerprint?: string | null;
    activePrimaryFingerprint?: string | null;
    activeWwwFingerprint?: string | null;
    error?: string;
  } | null>(null);
  const [payloadPreviewLoading, setPayloadPreviewLoading] = useState(false);
  const [payloadPreviewResult, setPayloadPreviewResult] = useState<{
    ok?: boolean;
    environment?: string;
    registeredDomain?: string;
    checkoutUrl?: string;
    payloadUrls?: {
      merchant_id?: string | null;
      return_url?: string;
      cancel_url?: string;
      notify_url?: string;
      order_id?: string;
      amount?: string;
      currency?: string;
      hashPrefix?: string | null;
    };
    error?: string;
  } | null>(null);
  const [copiedPortalUrlKey, setCopiedPortalUrlKey] = useState<string | null>(null);
  const [togglingPaymentMethod, setTogglingPaymentMethod] = useState<'payhere' | 'bank' | 'qr' | null>(null);

  // Admin DB Payment Security Unlock Modal state
  const [unlockPassword, setUnlockPassword] = useState('');
  const [showUnlockPassword, setShowUnlockPassword] = useState(false);
  const [unlockBusy, setUnlockBusy] = useState(false);
  const [unlockError, setUnlockError] = useState('');

  const encodeImageFileForDb = (
    file: File,
    maxDimension: number,
    preserveAlphaPng: boolean,
    onDone: (dataUrl: string) => void
  ) => {
    if (file.size > 8 * 1024 * 1024) {
      setNotification('රූප ගොනුව 8MB ට වඩා අඩු විය යුතුය.');
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      const raw = ev.target?.result as string;
      if (!raw) return;
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let w = img.width;
        let h = img.height;
        if (w > maxDimension || h > maxDimension) {
          if (w > h) {
            h = Math.round((h * maxDimension) / w);
            w = maxDimension;
          } else {
            w = Math.round((w * maxDimension) / h);
            h = maxDimension;
          }
        }
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, w, h);
          const out = preserveAlphaPng
            ? canvas.toDataURL('image/png')
            : canvas.toDataURL('image/webp', 0.88);
          onDone(out);
        } else {
          onDone(raw);
        }
      };
      img.onerror = () => onDone(raw);
      img.src = raw;
    };
    reader.readAsDataURL(file);
  };

  const handleOpenAddBank = () => {
    setEditingBankId(null);
    setBBankName('');
    setBAccName('');
    setBAccNumber('');
    setBBranch('');
    setBLogoUrl('');
    setBankIsActive(true);
    setBankFormOpen(true);
  };

  const handleOpenEditBank = (acc: BankAccount) => {
    setEditingBankId(acc.id);
    setBBankName(acc.bankName);
    setBAccName(acc.accountName);
    setBAccNumber(acc.accountNumber);
    setBBranch(acc.branch);
    setBLogoUrl(acc.logoUrl || '');
    setBankIsActive(acc.isActive);
    setBankFormOpen(true);
  };

  const handleSaveBankAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bBankName.trim() || !bAccName.trim() || !bAccNumber.trim()) {
      setNotification('කරුණාකර බැංකුවේ නම, ගිණුමේ නම සහ ගිණුම් අංකය ඇතුළත් කරන්න.');
      return;
    }

    const payload = {
      bankName: bBankName.trim(),
      accountName: bAccName.trim(),
      accountNumber: bAccNumber.trim(),
      branch: bBranch.trim(),
      logoUrl: bLogoUrl.trim(),
      qrCodeUrl: '',
      isActive: bankIsActive,
    };

    const ok = editingBankId
      ? await updateBankAccount(editingBankId, payload)
      : await addBankAccount(payload);

    if (ok) {
      setBankFormOpen(false);
      setEditingBankId(null);
    }
  };

  const handleOpenAddQr = () => {
    setEditingQrId(null);
    setQTitle('LankaQR Payment');
    setQMerchantName('');
    setQrCodeImageUrl('');
    setQIsActive(true);
    setQrFormOpen(true);
  };

  const handleOpenEditQr = (qr: PaymentQrMethod) => {
    setEditingQrId(qr.id);
    setQTitle(qr.title);
    setQMerchantName(qr.merchantName || '');
    setQrCodeImageUrl(qr.qrCodeUrl || '');
    setQIsActive(qr.isActive);
    setQrFormOpen(true);
  };

  const handleSaveQrMethod = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!qTitle.trim() || !qrCodeImageUrl.trim()) {
      setNotification('කරුණාකර QR ක්‍රමයේ නම සහ .PNG QR කෝඩ් පින්තූරය Upload කරන්න.');
      return;
    }
    const payload = {
      title: qTitle.trim(),
      merchantName: qMerchantName.trim() || undefined,
      qrCodeUrl: qrCodeImageUrl.trim(),
      isActive: qIsActive,
    };
    const ok = editingQrId
      ? await updatePaymentQrMethod(editingQrId, payload)
      : await addPaymentQrMethod(payload);
    if (ok) {
      setQrFormOpen(false);
      setEditingQrId(null);
    }
  };

  const getDefaultCheckoutPrice = (tier: CheckoutPackageSelection): number => {
    if (tier === 'video_course') return VIDEO_COURSE_PRICES.free;
    const found = packages.find((p) => p.tier === tier);
    if (found) return found.discountedPrice;
    return tier === 'silver' ? 1500 : tier === 'gold' ? 4500 : 6000;
  };

  const handleOpenAddPayHere = () => {
    setEditingPayHereId(null);
    const defaultTier: CheckoutPackageSelection = 'silver';
    setPhTier(defaultTier);
    setPhTitle(`${getCheckoutPackageDisplayName(defaultTier)} - PayHere Online`);
    setPhAmount(String(getDefaultCheckoutPrice(defaultTier)));
    setPhUrl('');
    setPhDesc('Visa / Mastercard / Frimi / eZ Cash / Genie මගින් ක්ෂණිකව ගෙවන්න.');
    setPhIsActive(true);
    setPhSortOrder(payherePaymentLinks.length + 1);
    setPayhereFormOpen(true);
  };

  const handleOpenEditPayHere = (link: PayHerePaymentLink) => {
    setEditingPayHereId(link.id);
    setPhTier(link.packageTier);
    setPhTitle(link.title);
    setPhAmount(String(link.amount));
    setPhUrl(link.payhereUrl);
    setPhDesc(link.description || '');
    setPhIsActive(link.isActive);
    setPhSortOrder(link.sortOrder || 1);
    setPayhereFormOpen(true);
  };

  const handleSavePayHereLink = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedInput = parsePayHereLinkOrCode(phUrl);
    const cleanUrl = parsedInput.valid ? parsedInput.normalizedUrl : '';
    const numericAmount = Number(phAmount);
    if (!phTitle.trim()) {
      setNotification('කරුණාකර PayHere Link එකේ නම (Title) ඇතුළත් කරන්න.');
      return;
    }
    if (!cleanUrl) {
      setNotification(
        'වලංගු PayHere Button Code එකක් (<div data-payid="...">), PayID කේතයක් හෝ https://payhere.lk/pay/... ලින්ක් එකක් ඇතුළත් කරන්න.'
      );
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setNotification('කරුණාකර නිවැරදි මුදල (LKR Amount) ඇතුළත් කරන්න.');
      return;
    }

    setPhSaving(true);
    const payload = {
      packageTier: phTier,
      title: phTitle.trim(),
      amount: numericAmount,
      payhereUrl: cleanUrl,
      description: phDesc.trim() || undefined,
      isActive: phIsActive,
      sortOrder: Math.max(1, Number(phSortOrder) || 1),
    };

    const ok = editingPayHereId
      ? await updatePayHerePaymentLink(editingPayHereId, payload)
      : await addPayHerePaymentLink(payload);
    setPhSaving(false);

    if (ok) {
      setPayhereFormOpen(false);
      setEditingPayHereId(null);
    }
  };

  const handleCopyPortalUrl = (key: string, value: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(value).catch(() => {});
    }
    setCopiedPortalUrlKey(key);
    setTimeout(() => {
      setCopiedPortalUrlKey((prev) => (prev === key ? null : prev));
    }, 2000);
  };

  const handleSubmitPaymentUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!unlockPassword.trim()) {
      setUnlockError('කරුණාකර Admin මුරපදය ඇතුළත් කරන්න.');
      return;
    }
    setUnlockError('');
    setUnlockBusy(true);
    const res = await unlockAdminPaymentSession(unlockPassword);
    setUnlockBusy(false);
    if (!res.success) {
      setUnlockError(res.error || 'Admin මුරපදය වැරදියි.');
      return;
    }
    setUnlockPassword('');
    setNeedsAdminPaymentUnlock(false);
  };

  // Admin Action PIN Lock (Required ONLY on Edit/Toggle/Delete in Bank/QR/PayHere & Package Edit)
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [pinModalTitle, setPinModalTitle] = useState('');
  const [pinInput, setPinInput] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [pinError, setPinError] = useState('');
  const [pinBusy, setPinBusy] = useState(false);
  const pendingPinActionRef = useRef<(() => unknown | Promise<unknown>) | null>(null);

  const requestActionPin = (title: string, action: () => unknown | Promise<unknown>) => {
    pendingPinActionRef.current = action;
    setPinModalTitle(title);
    setPinInput('');
    setPinError('');
    setPinModalOpen(true);
  };

  const handleCloseActionPinModal = () => {
    if (pinBusy) return;
    setPinModalOpen(false);
    setPinInput('');
    setPinError('');
    pendingPinActionRef.current = null;
  };

  const handleConfirmActionPin = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = pinInput.trim();
    if (!cleaned) {
      setPinError('කරුණාකර Admin ආරක්ෂක PIN අංකය ඇතුළත් කරන්න.');
      return;
    }
    setPinError('');
    setPinBusy(true);
    const res = await verifyAdminActionPin(cleaned);
    setPinBusy(false);
    if (!res.success) {
      setPinError(res.error || 'Admin ආරක්ෂක PIN අංකය වැරදියි.');
      return;
    }
    const actionToRun = pendingPinActionRef.current;
    pendingPinActionRef.current = null;
    setPinModalOpen(false);
    setPinInput('');
    if (actionToRun) {
      await actionToRun();
    }
  };

  // ==================== 6. REVIEWS & RATINGS MANAGEMENT ====================
  const [reviewAdminModalOpen, setReviewAdminModalOpen] = useState(false);
  const [editingReviewAdminId, setEditingReviewAdminId] = useState<string | null>(null);
  const [rAdminName, setRAdminName] = useState('');
  const [rAdminDistrict, setRAdminDistrict] = useState('කොළඹ');
  const [rAdminStatus, setRAdminStatus] = useState('EPS-TOPIK සූදානම් වෙමින්');
  const [rAdminRating, setRAdminRating] = useState<number>(5);
  const [rAdminDesc, setRAdminDesc] = useState('');
  const [rAdminVerified, setRAdminVerified] = useState(true);
  const [rAdminVisible, setRAdminVisible] = useState(true);

  const handleOpenAddReviewAdmin = () => {
    setEditingReviewAdminId(null);
    setRAdminName('');
    setRAdminDistrict('කොළඹ');
    setRAdminStatus('EPS-TOPIK 2026 Batch');
    setRAdminRating(5);
    setRAdminDesc('');
    setRAdminVerified(true);
    setRAdminVisible(true);
    setReviewAdminModalOpen(true);
  };

  const handleOpenEditReviewAdmin = (rev: StudentReview) => {
    setEditingReviewAdminId(rev.id);
    setRAdminName(rev.studentName);
    setRAdminDistrict(rev.district || 'කොළඹ');
    setRAdminStatus(rev.koreanStatus || '');
    setRAdminRating(rev.rating);
    setRAdminDesc(rev.description);
    setRAdminVerified(rev.isVerified);
    setRAdminVisible(rev.isVisible);
    setReviewAdminModalOpen(true);
  };

  const handleSaveReviewAdmin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rAdminName.trim() || !rAdminDesc.trim()) return;

    if (editingReviewAdminId) {
      updateReview(editingReviewAdminId, {
        studentName: rAdminName.trim(),
        district: rAdminDistrict,
        koreanStatus: rAdminStatus,
        rating: rAdminRating,
        description: rAdminDesc.trim(),
        isVerified: rAdminVerified,
        isVisible: rAdminVisible,
      });
    } else {
      addReview({
        studentName: rAdminName.trim(),
        district: rAdminDistrict,
        koreanStatus: rAdminStatus,
        rating: rAdminRating,
        description: rAdminDesc.trim(),
        isVerified: rAdminVerified,
        isVisible: rAdminVisible,
      });
    }
    setReviewAdminModalOpen(false);
  };

  // ==================== 7. ADS & PROMOTIONS MANAGEMENT ====================
  const [adsSubTab, setAdsSubTab] = useState<'banners' | 'popups' | 'notifications'>('banners');

  // Banner Ads State
  const [bannerModalOpen, setBannerModalOpen] = useState(false);
  const [editingBannerId, setEditingBannerId] = useState<string | null>(null);
  const [bTitle, setBTitle] = useState('');
  const [bSubtitle, setBSubtitle] = useState('');
  const [bImageUrl, setBImageUrl] = useState('');
  const [bTargetUrl, setBTargetUrl] = useState('#packages');
  const [bBadgeText, setBBadgeText] = useState('HOT OFFER');
  const [bIsActive, setBIsActive] = useState(true);
  const [bOrder, setBOrder] = useState(1);

  const handleOpenAddBanner = () => {
    setEditingBannerId(null);
    setBTitle('');
    setBSubtitle('');
    setBImageUrl('');
    setBTargetUrl('#packages');
    setBBadgeText('HOT OFFER');
    setBIsActive(true);
    setBOrder(bannerAds.length + 1);
    setBannerModalOpen(true);
  };

  const handleOpenEditBanner = (b: BannerAd) => {
    setEditingBannerId(b.id);
    setBTitle(b.title);
    setBSubtitle(b.subtitle || '');
    setBImageUrl(b.imageUrl);
    setBTargetUrl(b.targetUrl || '#packages');
    setBBadgeText(b.badgeText || '');
    setBIsActive(b.isActive);
    setBOrder(b.order);
    setBannerModalOpen(true);
  };

  const handleSaveBanner = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bTitle.trim() || !bImageUrl.trim()) return;

    if (editingBannerId) {
      updateBannerAd(editingBannerId, {
        title: bTitle.trim(),
        subtitle: bSubtitle.trim() || undefined,
        imageUrl: bImageUrl.trim(),
        targetUrl: bTargetUrl.trim() || undefined,
        badgeText: bBadgeText.trim() || undefined,
        isActive: bIsActive,
        order: bOrder,
      });
    } else {
      addBannerAd({
        title: bTitle.trim(),
        subtitle: bSubtitle.trim() || undefined,
        imageUrl: bImageUrl.trim(),
        targetUrl: bTargetUrl.trim() || undefined,
        badgeText: bBadgeText.trim() || undefined,
        isActive: bIsActive,
        order: bOrder,
      });
    }
    setBannerModalOpen(false);
  };

  // Popup Ads State
  const [popupModalOpen, setPopupModalOpen] = useState(false);
  const [editingPopupId, setEditingPopupId] = useState<string | null>(null);
  const [pTitle, setPTitle] = useState('');
  const [pDescription, setPDescription] = useState('');
  const [pImageUrl, setPImageUrl] = useState('');
  const [pCtaText, setPCtaText] = useState('පැකේජ විස්තර බලන්න');
  const [pCtaUrl, setPCtaUrl] = useState('#packages');
  const [pDelaySeconds, setPDelaySeconds] = useState<number>(5);
  const [pTargetPlacement, setPTargetPlacement] = useState<'home' | 'dashboard' | 'all'>('home');
  const [pIsActive, setPIsActive] = useState(true);

  const handleOpenAddPopup = () => {
    setEditingPopupId(null);
    setPTitle('');
    setPDescription('');
    setPImageUrl('');
    setPCtaText('පැකේජ විස්තර බලන්න');
    setPCtaUrl('#packages');
    setPDelaySeconds(5);
    setPTargetPlacement('home');
    setPIsActive(true);
    setPopupModalOpen(true);
  };

  const handleOpenEditPopup = (p: PopupAd) => {
    setEditingPopupId(p.id);
    setPTitle(p.title);
    setPDescription(p.description);
    setPImageUrl(p.imageUrl || '');
    setPCtaText(p.ctaText || 'දැන්ම සම්බන්ධ වන්න');
    setPCtaUrl(p.ctaUrl || '#packages');
    setPDelaySeconds(p.delaySeconds);
    setPTargetPlacement(p.targetPlacement);
    setPIsActive(p.isActive);
    setPopupModalOpen(true);
  };

  const handleSavePopup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pTitle.trim() || !pDescription.trim()) return;

    if (editingPopupId) {
      updatePopupAd(editingPopupId, {
        title: pTitle.trim(),
        description: pDescription.trim(),
        imageUrl: pImageUrl.trim() || undefined,
        ctaText: pCtaText.trim() || undefined,
        ctaUrl: pCtaUrl.trim() || undefined,
        delaySeconds: pDelaySeconds,
        targetPlacement: pTargetPlacement,
        isActive: pIsActive,
      });
    } else {
      addPopupAd({
        title: pTitle.trim(),
        description: pDescription.trim(),
        imageUrl: pImageUrl.trim() || undefined,
        ctaText: pCtaText.trim() || undefined,
        ctaUrl: pCtaUrl.trim() || undefined,
        delaySeconds: pDelaySeconds,
        targetPlacement: pTargetPlacement,
        isActive: pIsActive,
      });
    }
    setPopupModalOpen(false);
  };

  // Notification Ads State
  const [notifModalOpen, setNotifModalOpen] = useState(false);
  const [editingNotifId, setEditingNotifId] = useState<string | null>(null);
  const [nTitle, setNTitle] = useState('');
  const [nMessage, setNMessage] = useState('');
  const [nType, setNType] = useState<'info' | 'warning' | 'success' | 'urgent'>('info');
  const [nActionText, setNActionText] = useState('');
  const [nActionUrl, setNActionUrl] = useState('');
  const [nImageUrl, setNImageUrl] = useState('');
  const [nTargetPlacement, setNTargetPlacement] = useState<'home' | 'dashboard' | 'all'>('all');
  const [nIsActive, setNIsActive] = useState(true);

  const handleOpenAddNotif = () => {
    setEditingNotifId(null);
    setNTitle('');
    setNMessage('');
    setNType('info');
    setNActionText('විභාගය කරන්න');
    setNActionUrl('ubt_exam');
    setNImageUrl('');
    setNTargetPlacement('all');
    setNIsActive(true);
    setNotifModalOpen(true);
  };

  const handleOpenEditNotif = (n: NotificationAd) => {
    setEditingNotifId(n.id);
    setNTitle(n.title);
    setNMessage(n.message);
    setNType(n.type);
    setNActionText(n.actionText || '');
    setNActionUrl(n.actionUrl || '');
    setNImageUrl(n.imageUrl || '');
    setNTargetPlacement(n.targetPlacement);
    setNIsActive(n.isActive);
    setNotifModalOpen(true);
  };

  const handleSaveNotif = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nTitle.trim() || !nMessage.trim()) return;

    if (editingNotifId) {
      updateNotificationAd(editingNotifId, {
        title: nTitle.trim(),
        message: nMessage.trim(),
        type: nType,
        actionText: nActionText.trim() || undefined,
        actionUrl: nActionUrl.trim() || undefined,
        imageUrl: nImageUrl.trim() || undefined,
        targetPlacement: nTargetPlacement,
        isActive: nIsActive,
      });
    } else {
      addNotificationAd({
        title: nTitle.trim(),
        message: nMessage.trim(),
        type: nType,
        actionText: nActionText.trim() || undefined,
        actionUrl: nActionUrl.trim() || undefined,
        imageUrl: nImageUrl.trim() || undefined,
        targetPlacement: nTargetPlacement,
        isActive: nIsActive,
      });
    }
    setNotifModalOpen(false);
  };

  // Selected slip preview modal & action loading states
  const [selectedSlip, setSelectedSlip] = useState<string | null>(null);
  const [processingOrderId, setProcessingOrderId] = useState<string | null>(null);
  const [confirmDeleteStudentId, setConfirmDeleteStudentId] = useState<string | null>(null);
  const [payhereDispatchFilter, setPayhereDispatchFilter] = useState<'all' | 'new_only'>('all');
  const [dispatchBusyOrderId, setDispatchBusyOrderId] = useState<string | null>(null);
  const [dispatchBusyStudentId, setDispatchBusyStudentId] = useState<string | null>(null);
  const [activatingStudentId, setActivatingStudentId] = useState<string | null>(null);
  const [justActivatedWhatsApp, setJustActivatedWhatsApp] = useState<{
    kind: 'student' | 'order';
    id: string;
    studentId?: string;
    name: string;
    phone: string;
    message: string;
  } | null>(null);
  const [showWhatsAppSqlBox, setShowWhatsAppSqlBox] = useState(false);
  const [copiedAdminCred, setCopiedAdminCred] = useState<string | null>(null);
  const [orderSearchQuery, setOrderSearchQuery] = useState('');
  const [studentSearchQuery, setStudentSearchQuery] = useState('');
  const [questionSearchQuery, setQuestionSearchQuery] = useState('');
  const [studentActivationFilter, setStudentActivationFilter] = useState<
    'all' | 'pending' | 'active' | 'whatsapp_unsent' | 'whatsapp_sent'
  >('all');

  const normalizedOrderSearch = orderSearchQuery.trim().toLowerCase();
  const matchesOrderSearch = (ord: PaymentOrder) => {
    if (!normalizedOrderSearch) return true;
    const haystack = [
      ord.fullName,
      ord.nic,
      ord.whatsapp,
      ord.email,
      ord.transactionId,
      ord.assignedUsername,
      ord.packageTier,
      ord.paymentMethod,
      ord.city,
      ord.promoCode,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return haystack.includes(normalizedOrderSearch);
  };

  const pendingOrders = orders.filter((o) => o.status === 'pending');
  const approvedOrders = orders.filter((o) => o.status === 'approved');
  const rejectedOrders = orders.filter((o) => o.status === 'rejected');

  const filteredPendingOrders = pendingOrders.filter(matchesOrderSearch);
  const filteredApprovedOrders = approvedOrders.filter(matchesOrderSearch);
  const filteredRejectedOrders = rejectedOrders.filter(matchesOrderSearch);

  // Student activation queue & unified all-account WhatsApp dispatch
  const studentOnlyUsers = users.filter((u) => u.role === 'student');
  const pendingActivationStudents = studentOnlyUsers
    .filter((u) => u.isActive !== true)
    .sort((a, b) => {
      const tA = new Date(a.createdAt || 0).getTime() || 0;
      const tB = new Date(b.createdAt || 0).getTime() || 0;
      return tA - tB;
    });

  const activatedStudentAccounts = studentOnlyUsers
    .filter((u) => u.isActive === true)
    .sort((a, b) => {
      const tA = new Date(a.activatedAt || a.createdAt || 0).getTime() || 0;
      const tB = new Date(b.activatedAt || b.createdAt || 0).getTime() || 0;
      return tA - tB;
    });

  const normalizedStudentSearch = studentSearchQuery.trim().toLowerCase();
  const matchesStudentSearch = (u: User) => {
    if (!normalizedStudentSearch) return true;
    const haystack = [u.name, u.username, u.whatsapp, u.email, u.packageTier, u.id]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return haystack.includes(normalizedStudentSearch);
  };

  const getLatestApprovedOrderForStudent = (u: User): PaymentOrder | undefined =>
    approvedOrders
      .filter(
        (o) =>
          o.studentId === u.id ||
          (u.username && o.assignedUsername && o.assignedUsername.toLowerCase() === u.username.toLowerCase()) ||
          (u.whatsapp && o.whatsapp && o.whatsapp === u.whatsapp)
      )
      .sort(
        (a, b) =>
          new Date(b.approvedAt || b.submittedAt || 0).getTime() -
          new Date(a.approvedAt || a.submittedAt || 0).getTime()
      )[0];

  const allUnsentWhatsAppStudents = activatedStudentAccounts.filter(
    (u) => !u.whatsappSentAt && matchesStudentSearch(u)
  );
  const allSentWhatsAppStudents = activatedStudentAccounts
    .filter((u) => Boolean(u.whatsappSentAt) && matchesStudentSearch(u))
    .sort(
      (a, b) =>
        new Date(b.whatsappSentAt || 0).getTime() - new Date(a.whatsappSentAt || 0).getTime()
    );

  const totalUnsentWhatsAppStudentsCount = activatedStudentAccounts.filter((u) => !u.whatsappSentAt).length;
  const totalSentWhatsAppStudentsCount = activatedStudentAccounts.filter((u) => Boolean(u.whatsappSentAt)).length;

  const filteredDirectoryUsers = users.filter((u) => {
    if (!matchesStudentSearch(u)) return false;
    if (studentActivationFilter === 'pending') return u.role === 'student' && u.isActive !== true;
    if (studentActivationFilter === 'active') return u.role === 'student' && u.isActive === true;
    if (studentActivationFilter === 'whatsapp_unsent') {
      return u.role === 'student' && u.isActive === true && !u.whatsappSentAt;
    }
    if (studentActivationFilter === 'whatsapp_sent') {
      return u.role === 'student' && u.isActive === true && Boolean(u.whatsappSentAt);
    }
    return true;
  });

  const buildUnifiedStudentWhatsAppMessage = (u: User): string => {
    const latestOrder = getLatestApprovedOrderForStudent(u);
    const pkgLabelMap: Record<PackageTier, string> = {
      free: 'FREE Package',
      silver: 'SILVER Package',
      gold: 'GOLD Package',
      premium: 'PREMIUM Package',
    };
    const pkgLabel = pkgLabelMap[u.packageTier] || `${String(u.packageTier).toUpperCase()} Package`;
    const videoAddon = studentHasVideoAccess(u) ? ' + සම්පූර්ණ වීඩියෝ පාඨමාලාව' : '';
    const username = u.username || u.whatsapp || u.email;
    const initialPassword = u.whatsapp || username;
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://epssrilanka.lk';
    const paymentNote = latestOrder
      ? latestOrder.paymentMethod === 'payhere'
        ? 'PayHere ගෙවීම තහවුරු කර'
        : latestOrder.paymentMethod === 'qr'
        ? 'LankaQR ගෙවීම අනුමත කර'
        : 'බැංකු ගෙවීම අනුමත කර'
      : 'ලියාපදිංචිය අනුමත කර';

    return [
      `ආයුබෝවන් ${u.name},`,
      `ඔබගේ EPS Sri Lanka — ${pkgLabel}${videoAddon} ගිණුම (${paymentNote}) සාර්ථකව සක්‍රිය (Active) කරන ලදී! 🎉`,
      '',
      `👤 Username: ${username}`,
      `🔑 Password: ${initialPassword}`,
      '',
      `🌐 වෙබ් අඩවියට පිවිසෙන්න: ${origin}`,
      `දැන්ම Login වී ඔබගේ පැකේජයට අදාළ UBT Online Exams, ප්‍රශ්න බැංකුව, ඩික්ෂනරිය සහ පාඩම් භාවිතා කළ හැක.`,
      'ස්තූතියි! - EPS Sri Lanka',
    ].join('\n');
  };

  const handleQuickActivateStudent = async (studentId: string, active: boolean) => {
    setActivatingStudentId(studentId);
    try {
      const targetUser = users.find((u) => u.id === studentId);
      await toggleStudentActivation(studentId, active);
      if (active && targetUser && targetUser.whatsapp) {
        setJustActivatedWhatsApp({
          kind: 'student',
          id: targetUser.id,
          name: targetUser.name,
          phone: targetUser.whatsapp,
          message: buildUnifiedStudentWhatsAppMessage({ ...targetUser, isActive: true }),
        });
      }
    } finally {
      setActivatingStudentId(null);
    }
  };

  const handleToggleStudentWhatsAppSent = async (studentId: string, sent: boolean) => {
    setDispatchBusyStudentId(studentId);
    try {
      await markStudentWhatsAppSent(studentId, sent);
    } finally {
      setDispatchBusyStudentId(null);
    }
  };

  // PayHere-only auto-activated accounts for WhatsApp credential dispatch (split live into To Send vs Already Sent)
  const payhereActivatedOrders = filteredApprovedOrders.filter((o) => o.paymentMethod === 'payhere');
  const allPayhereNewCount = payhereActivatedOrders.filter((o) => Boolean(o.isNewAccount)).length;
  const allPayhereUnsentCount = payhereActivatedOrders.filter((o) => !o.credentialsSentAt).length;
  const allPayhereSentCount = payhereActivatedOrders.filter((o) => Boolean(o.credentialsSentAt)).length;
  const filteredPayhereActivatedOrders =
    payhereDispatchFilter === 'new_only'
      ? payhereActivatedOrders.filter((o) => Boolean(o.isNewAccount))
      : payhereActivatedOrders;
  const payhereUnsentOrders = filteredPayhereActivatedOrders.filter((o) => !o.credentialsSentAt);
  const payhereSentOrders = filteredPayhereActivatedOrders.filter((o) => Boolean(o.credentialsSentAt));

  const getPayHereCredentialUsername = (ord: PaymentOrder): string =>
    ord.assignedUsername || ord.nic || ord.whatsapp || ord.email;

  const buildPayHereWhatsAppCredsMessage = (ord: PaymentOrder): string => {
    const tierStr = String(ord.packageTier || 'silver');
    const pkgDisplay =
      tierStr === 'video_course'
        ? 'සම්පූර්ණ වීඩියෝ පාඨමාලාව (Life Time)'
        : `${tierStr.toUpperCase()} Package`;
    const username = getPayHereCredentialUsername(ord);
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://epssrilanka.lk';
    const passwordLine = ord.isNewAccount
      ? `🔑 මුරපදය (Password): ${ord.whatsapp}`
      : `🔑 මුරපදය (Password): ඔබ කලින් භාවිතා කළ මුරපදයම වේ`;

    return [
      `ආයුබෝවන් ${ord.fullName},`,
      `ඔබගේ EPS Sri Lanka — ${pkgDisplay} PayHere ගෙවීම සාර්ථකව තහවුරු වී ගිණුම ස්වයංක්‍රීයව සක්‍රිය කර ඇත! 🎉`,
      '',
      `👤 පරිශීලක නාමය (Username): ${username}`,
      passwordLine,
      '',
      `🌐 වෙබ් අඩවියට පිවිසෙන්න: ${origin}`,
      `දැන්ම Login වී UBT Online Exams, ප්‍රශ්න බැංකුව සහ ඩික්ෂනරිය භාවිතා කළ හැක.`,
      'ස්තූතියි! - EPS Sri Lanka',
    ].join('\n');
  };

  const handleCopyAdminCredential = async (key: string, value: string) => {
    if (!value) return;
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
        throw new Error('Clipboard unavailable');
      }
      await navigator.clipboard.writeText(value);
      setCopiedAdminCred(key);
      window.setTimeout(() => {
        setCopiedAdminCred((prev) => (prev === key ? null : prev));
      }, 2000);
    } catch {
      setNotification('Clipboard copy අසාර්ථක විය.');
    }
  };

  const handleTogglePayHereCredentialsSent = async (orderId: string, sent: boolean) => {
    setDispatchBusyOrderId(orderId);
    try {
      await markPayHereCredentialsSent(orderId, sent);
    } finally {
      setDispatchBusyOrderId(null);
    }
  };

  const handleCheckIntegrationsStatus = async () => {
    setIntegrationsStatus((prev) => ({ ...prev, loading: true, error: undefined }));
    const res = await invokeAdminPayHereApi({ action: 'status' });
    if (res.ok) {
      setIntegrationsStatus({
        checked: true,
        loading: false,
        environment: String(res.environment || 'live'),
        registeredDomain:
          typeof res.registeredDomain === 'string' ? res.registeredDomain : 'epssrilanka.lk',
        configured: (res.configured as Record<string, boolean>) || {},
        diagnostics:
          (res.diagnostics as {
            merchantIdValue?: string | null;
            merchantIdValid?: boolean;
            merchantIdLooksLikeSandbox?: boolean;
            merchantSecretLength?: number;
            merchantSecretLooksTruncated?: boolean;
            merchantSecretFormatOk?: boolean;
            merchantSecretMatchesAppSecret?: boolean;
            merchantSecretLooksLikeMd5Hex?: boolean;
            merchantSecretFingerprint?: string | null;
            wwwMerchantSecretConfigured?: boolean;
            wwwMerchantSecretLength?: number;
            wwwMerchantSecretFingerprint?: string | null;
          }) || undefined,
      });
    } else {
      setIntegrationsStatus({
        checked: true,
        loading: false,
        error: res.error || 'Server status check failed',
      });
    }
  };

  const handleVerifyPayHereSecret = async () => {
    const cleaned = verifySecretInput.trim();
    if (!cleaned) {
      setVerifySecretResult({
        ok: false,
        error: 'PayHere Portal හි epssrilanka.lk පේළියෙන් copy කළ Merchant Secret එක මෙහි paste කරන්න.',
      });
      return;
    }
    setVerifySecretLoading(true);
    setVerifySecretResult(null);
    const res = await invokeAdminPayHereApi({
      action: 'verify_merchant_secret',
      candidateSecret: cleaned,
    });
    setVerifySecretLoading(false);
    if (res.ok) {
      setVerifySecretResult({
        ok: true,
        matchesPrimary: Boolean(res.matchesPrimary),
        matchesWww: Boolean(res.matchesWww),
        matchesAppSecret: Boolean(res.matchesAppSecret),
        candidateLength: Number(res.candidateLength ?? 0),
        candidateLooksTruncated: Boolean(res.candidateLooksTruncated),
        candidateFingerprint:
          typeof res.candidateFingerprint === 'string' ? res.candidateFingerprint : null,
        activePrimaryFingerprint:
          typeof res.activePrimaryFingerprint === 'string' ? res.activePrimaryFingerprint : null,
        activeWwwFingerprint:
          typeof res.activeWwwFingerprint === 'string' ? res.activeWwwFingerprint : null,
      });
    } else {
      setVerifySecretResult({
        ok: false,
        error: res.error || 'Secret පරීක්ෂාව අසාර්ථක විය.',
      });
    }
  };

  const handlePreviewPayHerePayloadUrls = async () => {
    setPayloadPreviewLoading(true);
    setPayloadPreviewResult(null);
    const res = await invokeAdminPayHereApi({ action: 'preview_checkout_payload' });
    setPayloadPreviewLoading(false);
    if (res.ok) {
      setPayloadPreviewResult({
        ok: true,
        environment: String(res.environment || 'live'),
        registeredDomain:
          typeof res.registeredDomain === 'string' ? res.registeredDomain : 'epssrilanka.lk',
        checkoutUrl: typeof res.checkoutUrl === 'string' ? res.checkoutUrl : undefined,
        payloadUrls:
          (res.payloadUrls as {
            merchant_id?: string | null;
            return_url?: string;
            cancel_url?: string;
            notify_url?: string;
            order_id?: string;
            amount?: string;
            currency?: string;
            hashPrefix?: string | null;
          }) || undefined,
      });
    } else {
      setPayloadPreviewResult({
        ok: false,
        error: res.error || 'Payload පරීක්ෂාව අසාර්ථක විය.',
      });
    }
  };

  const handleTogglePaymentMethodVisibility = async (methodKey: 'payhere' | 'bank' | 'qr') => {
    if (togglingPaymentMethod) return;
    const next = {
      ...paymentMethodsVisibility,
      [methodKey]: !paymentMethodsVisibility[methodKey],
    };
    setTogglingPaymentMethod(methodKey);
    try {
      await updatePaymentMethodsVisibility(next);
    } finally {
      setTogglingPaymentMethod(null);
    }
  };

  const handleAcceptWebhookSignature = async (
    notif: (typeof payhereNotifications)[number]
  ) => {
    setAcceptingNotifId(notif.id);
    try {
      const res = await acceptPayHereWebhookSignature(notif);
      if (res.success) {
        if (res.order && res.order.whatsapp) {
          setJustActivatedWhatsApp({
            kind: 'order',
            id: res.order.id,
            studentId: res.student?.id || res.order.studentId,
            name: res.order.fullName || notif.orderId,
            phone: res.order.whatsapp,
            message: buildPayHereWhatsAppCredsMessage(res.order),
          });
        }
        await refreshPayHereNotifications();
      }
    } finally {
      setAcceptingNotifId(null);
    }
  };

  const getSlipDeletionBadge = (ord: PaymentOrder) => {
    if (!ord.slipUrl) {
      if (ord.reviewedAt || ord.slipDeleteAt || ord.approvedAt || ord.status !== 'pending') {
        return (
          <span className="text-[11px] font-semibold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-lg border border-slate-200">
            දින 3කට පසු ස්ලිප් පත මකා දමා ඇත
          </span>
        );
      }
      return null;
    }
    if (!ord.slipDeleteAt) return null;
    const msLeft = new Date(ord.slipDeleteAt).getTime() - Date.now();
    const hoursLeft = Math.max(0, Math.ceil(msLeft / 3600000));
    const daysLeft = Math.max(0, Math.ceil(msLeft / 86400000));
    return (
      <span
        className="text-[11px] font-semibold text-amber-800 bg-amber-50 px-2.5 py-1 rounded-lg border border-amber-200 flex items-center gap-1"
        title={`මැකෙන වේලාව: ${new Date(ord.slipDeleteAt).toLocaleString()}`}
      >
        <Clock className="w-3 h-3" />
        <span>
          {msLeft <= 0
            ? 'ස්ලිප් මැකෙමින් පවතී...'
            : hoursLeft <= 24
            ? `පැය ${hoursLeft}කින් ස්ලිප් මැකේ`
            : `දින ${daysLeft}කින් ස්ලිප් මැකේ`}
        </span>
      </span>
    );
  };

  const getOrderPromoDetails = (ord: PaymentOrder) => {
    const discount = Number(ord.discountAmount ?? 0);
    if (!ord.promoCode && discount <= 0) return null;
    const amt = Number(ord.amount ?? 0);
    const orig = Number(
      ord.originalAmount && ord.originalAmount > 0 ? ord.originalAmount : amt + discount
    );
    return (
      <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[11px]">
        {ord.promoCode && (
          <span className="inline-flex items-center gap-1 font-mono font-black bg-purple-100 text-purple-900 border border-purple-200 px-2.5 py-0.5 rounded-lg">
            <Tag className="w-3 h-3 text-purple-700" />
            <span>Promo: {ord.promoCode}</span>
          </span>
        )}
        {discount > 0 && (
          <span className="inline-flex flex-wrap items-center gap-1.5 font-bold bg-emerald-50 text-emerald-900 border border-emerald-200 px-2.5 py-0.5 rounded-lg tabular-nums">
            <span className="text-slate-500 line-through">මුල් මිල: රු. {orig.toLocaleString()}</span>
            <span>·</span>
            <span className="text-rose-700">වට්ටම: -රු. {discount.toLocaleString()}</span>
            <span>·</span>
            <span className="text-emerald-800 font-black">ගෙවූ මුදල: රු. {amt.toLocaleString()}</span>
          </span>
        )}
      </div>
    );
  };

  const getRejectedAutoDeleteBadge = (ord: PaymentOrder) => {
    const baseIso = ord.rejectedAt || ord.reviewedAt || ord.submittedAt;
    if (!baseIso) return null;
    const baseMs = new Date(baseIso).getTime();
    if (Number.isNaN(baseMs)) return null;
    const deleteMs = baseMs + 7 * 86400000;
    const msLeft = deleteMs - Date.now();
    const hoursLeft = Math.max(0, Math.ceil(msLeft / 3600000));
    const daysLeft = Math.max(0, Math.ceil(msLeft / 86400000));
    return (
      <span
        className="text-[11px] font-semibold text-rose-800 bg-rose-50 px-2.5 py-1 rounded-lg border border-rose-200 flex items-center gap-1"
        title={`සම්පූර්ණ වාර්තාව DB එකෙන් මැකෙන දිනය: ${new Date(deleteMs).toLocaleString()}`}
      >
        <Trash2 className="w-3 h-3" />
        <span>
          {msLeft <= 0
            ? 'Rejected වාර්තාව DB එකෙන් මැකෙමින් පවතී...'
            : hoursLeft <= 24
            ? `පැය ${hoursLeft}කින් DB වාර්තාව මැකේ`
            : `දින ${daysLeft}කින් DB වාර්තාව මැකේ`}
        </span>
      </span>
    );
  };

  if (currentUser?.role !== 'admin') {
    return (
      <section className="py-20 bg-slate-50 min-h-[600px] flex items-center justify-center px-4">
        <div className="bg-white rounded-3xl border border-slate-200 p-8 max-w-md w-full text-center space-y-4 shadow-sm">
          <div className="w-14 h-14 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center mx-auto">
            <Shield className="w-7 h-7" />
          </div>
          <h3 className="text-lg font-black text-slate-900">පරිපාලක පිවිසුම අවශ්‍යයි</h3>
          <p className="text-xs text-slate-500">
            මෙම කොටසට පිවිසීම සඳහා Admin ගිණුමෙන් Login වීම අනිවාර්ය වේ.
          </p>
          <button
            type="button"
            onClick={() => setActiveView('home')}
            className="px-5 py-2.5 rounded-xl bg-[#092B63] text-white text-xs font-bold hover:bg-[#164B9B] transition-colors"
          >
            මුල් පිටුවට යන්න
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="py-10 bg-slate-50 min-h-[850px]">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 space-y-6 sm:space-y-8">
        
        {/* Admin Header */}
        <div className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-8 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3 sm:gap-4 min-w-0">
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-[#092B63] text-amber-300 flex items-center justify-center shadow-md shrink-0">
              <Shield className="w-7 h-7 sm:w-8 sm:h-8" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl sm:text-2xl font-black text-slate-900">EPS Sri Lanka Admin Portal</h2>
                <span className="text-[10px] font-extrabold uppercase tracking-wider bg-blue-100 text-[#092B63] px-2.5 py-0.5 rounded-full">
                  Master Control
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                ගෙවීම් අනුමැතිය, ප්‍රශ්න බැංකුව, UBT විභාග පත්‍ර නිර්මාණය, ඩික්ෂනරි කාණ්ඩ සහ සිසුන් කළමනාකරණය
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => refreshData()}
              disabled={isDbSyncing}
              className="text-xs font-bold text-[#092B63] bg-blue-50 hover:bg-blue-100 border border-blue-200 px-3 py-1.5 rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isDbSyncing ? 'animate-spin' : ''}`} />
              <span>{isDbSyncing ? 'Sync වෙමින්...' : 'සජීවී දත්ත (Refresh)'}</span>
            </button>
            <button
              type="button"
              onClick={() => handleSelectSubTab('support')}
              className="text-xs font-bold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-3 py-1.5 rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Headphones className="w-3.5 h-3.5" />
              <span>
                Live Chats:{' '}
                <strong className="font-extrabold">{adminChat.sessions.length}</strong>
              </span>
              {adminChat.totalUnread > 0 && (
                <span className="bg-rose-600 text-white text-[10px] font-black px-1.5 py-0.5 rounded-full">
                  {adminChat.totalUnread} New
                </span>
              )}
            </button>
            <span className="text-xs font-bold text-slate-600 bg-slate-100 px-3 py-1.5 rounded-xl">
              Pending Slips: <strong className="text-amber-700 font-extrabold">{pendingOrders.length}</strong>
            </span>
            {pendingActivationStudents.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setMainCategory('students');
                  setActiveTab('students');
                  setStudentActivationFilter('pending');
                }}
                className="text-xs font-black text-amber-950 bg-amber-300 hover:bg-amber-400 px-3 py-1.5 rounded-xl flex items-center gap-1.5 shadow-2xs transition-colors cursor-pointer animate-pulse"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Pending Free Accounts: {pendingActivationStudents.length}</span>
              </button>
            )}
            <span className="text-xs font-bold text-slate-600 bg-slate-100 px-3 py-1.5 rounded-xl">
              Students: <strong className="text-[#092B63] font-extrabold">{users.length}</strong>
            </span>
          </div>
        </div>

        {/* Hierarchical Navigation: Tier 1 - Main Categories */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <FolderTree className="w-3.5 h-3.5 text-[#092B63]" />
              ප්‍රධාන මෙනු කාණ්ඩ (Main Categories)
            </span>
            <span className="text-[11px] text-slate-600 font-semibold hidden sm:inline">
              කාණ්ඩය තෝරා පහත උප කාණ්ඩ වෙත පිවිසෙන්න
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
            {/* Main Category 1: Finance & Packages */}
            <button
              type="button"
              onClick={() => handleSelectMainCategory('finance')}
              className={`p-3.5 rounded-2xl border text-left transition-all duration-200 flex items-start gap-3 relative overflow-hidden group cursor-pointer ${
                mainCategory === 'finance'
                  ? 'bg-[#092B63] text-white border-[#092B63] shadow-md shadow-blue-950/10 ring-2 ring-blue-900/30'
                  : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-700'
              }`}
            >
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                  mainCategory === 'finance'
                    ? 'bg-amber-400 text-slate-950 font-black'
                    : 'bg-blue-50 text-[#092B63] group-hover:bg-blue-100'
                }`}
              >
                <DollarSign className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1">
                  <h4 className="font-black text-xs sm:text-sm truncate">මුදල් සහ පැකේජ</h4>
                  {pendingOrders.length > 0 && (
                    <span className="bg-amber-400 text-slate-950 text-[10px] font-black px-1.5 py-0.5 rounded-full shrink-0 animate-pulse">
                      {pendingOrders.length}
                    </span>
                  )}
                </div>
                <p
                  className={`text-[11px] truncate mt-0.5 ${
                    mainCategory === 'finance' ? 'text-blue-100' : 'text-slate-600'
                  }`}
                >
                  Finance & Plans
                </p>
              </div>
              {mainCategory === 'finance' && (
                <div className="absolute bottom-0 left-0 right-0 h-1 bg-amber-400" />
              )}
            </button>

            {/* Main Category 2: Curriculum & Exams */}
            <button
              type="button"
              onClick={() => handleSelectMainCategory('curriculum')}
              className={`p-3.5 rounded-2xl border text-left transition-all duration-200 flex items-start gap-3 relative overflow-hidden group cursor-pointer ${
                mainCategory === 'curriculum'
                  ? 'bg-[#092B63] text-white border-[#092B63] shadow-md shadow-blue-950/10 ring-2 ring-blue-900/30'
                  : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-700'
              }`}
            >
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                  mainCategory === 'curriculum'
                    ? 'bg-amber-400 text-slate-950 font-black'
                    : 'bg-emerald-50 text-emerald-700 group-hover:bg-emerald-100'
                }`}
              >
                <GraduationCap className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1">
                  <h4 className="font-black text-xs sm:text-sm truncate">අධ්‍යාපනික අන්තර්ගතය</h4>
                  <span
                    className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                      mainCategory === 'curriculum'
                        ? 'bg-blue-800 text-blue-200'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {questions.length + exams.length}
                  </span>
                </div>
                <p
                  className={`text-[11px] truncate mt-0.5 ${
                    mainCategory === 'curriculum' ? 'text-blue-100' : 'text-slate-600'
                  }`}
                >
                  Exams & Question Bank
                </p>
              </div>
              {mainCategory === 'curriculum' && (
                <div className="absolute bottom-0 left-0 right-0 h-1 bg-amber-400" />
              )}
            </button>

            {/* Main Category 3: Students & Community */}
            <button
              type="button"
              onClick={() => handleSelectMainCategory('students')}
              className={`p-3.5 rounded-2xl border text-left transition-all duration-200 flex items-start gap-3 relative overflow-hidden group cursor-pointer ${
                mainCategory === 'students'
                  ? 'bg-[#092B63] text-white border-[#092B63] shadow-md shadow-blue-950/10 ring-2 ring-blue-900/30'
                  : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-700'
              }`}
            >
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                  mainCategory === 'students'
                    ? 'bg-amber-400 text-slate-950 font-black'
                    : 'bg-purple-50 text-purple-700 group-hover:bg-purple-100'
                }`}
              >
                <Users className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1">
                  <h4 className="font-black text-xs sm:text-sm truncate">ශිෂ්‍ය ප්‍රජාව & සජීවී සහය</h4>
                  {pendingActivationStudents.length > 0 || adminChat.totalUnread > 0 || supportTickets.length > 0 ? (
                    <span className="bg-amber-400 text-slate-950 text-[10px] font-black px-1.5 py-0.5 rounded-full shrink-0 animate-pulse">
                      {pendingActivationStudents.length > 0
                        ? `${pendingActivationStudents.length} Pending`
                        : `${adminChat.totalUnread + supportTickets.length} Open`}
                    </span>
                  ) : (
                    <span
                      className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                        mainCategory === 'students'
                          ? 'bg-blue-800 text-blue-200'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {users.length}
                    </span>
                  )}
                </div>
                <p
                  className={`text-[11px] truncate mt-0.5 ${
                    mainCategory === 'students' ? 'text-blue-100' : 'text-slate-600'
                  }`}
                >
                  Students, Live Support & Reviews
                </p>
              </div>
              {mainCategory === 'students' && (
                <div className="absolute bottom-0 left-0 right-0 h-1 bg-amber-400" />
              )}
            </button>

            {/* Main Category 4: Marketing & Ads */}
            <button
              type="button"
              onClick={() => handleSelectMainCategory('marketing')}
              className={`p-3.5 rounded-2xl border text-left transition-all duration-200 flex items-start gap-3 relative overflow-hidden group cursor-pointer ${
                mainCategory === 'marketing'
                  ? 'bg-[#092B63] text-white border-[#092B63] shadow-md shadow-blue-950/10 ring-2 ring-blue-900/30'
                  : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-700'
              }`}
            >
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                  mainCategory === 'marketing'
                    ? 'bg-amber-400 text-slate-950 font-black'
                    : 'bg-rose-50 text-rose-700 group-hover:bg-rose-100'
                }`}
              >
                <Megaphone className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1">
                  <h4 className="font-black text-xs sm:text-sm truncate">දැන්වීම් & නීතිමය පිටු</h4>
                  <span
                    className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                      mainCategory === 'marketing'
                        ? 'bg-blue-800 text-blue-200'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {bannerAds.length + popupAds.length + notificationAds.length + 3}
                  </span>
                </div>
                <p
                  className={`text-[11px] truncate mt-0.5 ${
                    mainCategory === 'marketing' ? 'text-blue-100' : 'text-slate-600'
                  }`}
                >
                  Ads &amp; Legal Policies
                </p>
              </div>
              {mainCategory === 'marketing' && (
                <div className="absolute bottom-0 left-0 right-0 h-1 bg-amber-400" />
              )}
            </button>
          </div>

          {/* Tier 2 - Contextual Sub-Categories for Selected Main Category */}
          <div className="bg-white rounded-2xl border border-slate-200 p-2 sm:p-2.5 shadow-xs flex flex-wrap items-center gap-1.5 sm:gap-2 text-xs font-bold">
            <span className="text-[11px] uppercase tracking-wider font-extrabold text-slate-600 px-2 shrink-0">
              උප කාණ්ඩ:
            </span>

            {/* Sub-tabs for 'finance' */}
            {mainCategory === 'finance' && (
              <>
                <button
                  type="button"
                  onClick={() => handleSelectSubTab('orders')}
                  className={`px-3.5 py-2 rounded-xl transition-all flex items-center gap-2 shrink-0 cursor-pointer ${
                    activeTab === 'orders'
                      ? 'bg-[#092B63] text-white shadow-xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <CreditCard className="w-4 h-4" />
                  <span>ගෙවීම් සහ ස්ලිප් පත්</span>
                  {pendingOrders.length > 0 && (
                    <span className="bg-amber-400 text-slate-900 text-[10px] px-1.5 py-0.2 rounded-full font-black">
                      {pendingOrders.length} Pending
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => handleSelectSubTab('packages')}
                  className={`px-3.5 py-2 rounded-xl transition-all flex items-center gap-2 shrink-0 cursor-pointer ${
                    activeTab === 'packages'
                      ? 'bg-[#092B63] text-white shadow-xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <Package className="w-4 h-4 text-amber-500" />
                  <span>පැකේජ & දෛනික සීමාවන් ({packages.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSelectSubTab('bank')}
                  className={`px-3.5 py-2 rounded-xl transition-all flex items-center gap-2 shrink-0 cursor-pointer ${
                    activeTab === 'bank'
                      ? 'bg-[#092B63] text-white shadow-xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <Building className="w-4 h-4" />
                  <span>
                    බැංකු, QR & PayHere ({bankAccounts.length + paymentQrMethods.length + payherePaymentLinks.length})
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSelectSubTab('payhere_reports')}
                  className={`px-3.5 py-2 rounded-xl transition-all flex items-center gap-2 shrink-0 cursor-pointer ${
                    activeTab === 'payhere_reports'
                      ? 'bg-indigo-700 text-white shadow-xs'
                      : 'bg-indigo-50 text-indigo-900 hover:bg-indigo-100'
                  }`}
                >
                  <BarChart3 className="w-4 h-4" />
                  <span>PayHere වාර්තා, ගිණුම් &amp; API</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSelectSubTab('publishers')}
                  className={`px-3.5 py-2 rounded-xl transition-all flex items-center gap-2 shrink-0 cursor-pointer ${
                    activeTab === 'publishers'
                      ? 'bg-[#092B63] text-white shadow-xs'
                      : 'bg-amber-50 text-amber-900 hover:bg-amber-100'
                  }`}
                >
                  <Sparkles className="w-4 h-4 text-amber-600" />
                  <span>පබ්ලිෂර් &amp; Promo Codes</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSelectSubTab('lecturers')}
                  className={`px-3.5 py-2 rounded-xl transition-all flex items-center gap-2 shrink-0 cursor-pointer ${
                    activeTab === 'lecturers'
                      ? 'bg-[#092B63] text-white shadow-xs'
                      : 'bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
                  }`}
                >
                  <GraduationCap className="w-4 h-4 text-emerald-600" />
                  <span>ගුරුවරු &amp; වීඩියෝ පාඨමාලා</span>
                </button>
              </>
            )}

            {/* Sub-tabs for 'curriculum' */}
            {mainCategory === 'curriculum' && (
              <>
                <button
                  type="button"
                  onClick={() => handleSelectSubTab('questions')}
                  className={`px-3.5 py-2 rounded-xl transition-all flex items-center gap-2 shrink-0 cursor-pointer ${
                    activeTab === 'questions'
                      ? 'bg-[#092B63] text-white shadow-xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <FileQuestion className="w-4 h-4" />
                  <span>ප්‍රශ්න බැංකුව ({questions.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSelectSubTab('exams')}
                  className={`px-3.5 py-2 rounded-xl transition-all flex items-center gap-2 shrink-0 cursor-pointer ${
                    activeTab === 'exams'
                      ? 'bg-[#092B63] text-white shadow-xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <GraduationCap className="w-4 h-4" />
                  <span>UBT විභාග පත්‍ර ({exams.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSelectSubTab('dictionary')}
                  className={`px-3.5 py-2 rounded-xl transition-all flex items-center gap-2 shrink-0 cursor-pointer ${
                    activeTab === 'dictionary'
                      ? 'bg-[#092B63] text-white shadow-xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <Search className="w-4 h-4" />
                  <span>ඩික්ෂනරිය & කාණ්ඩ ({dictionaryWords.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSelectSubTab('resources')}
                  className={`px-3.5 py-2 rounded-xl transition-all flex items-center gap-2 shrink-0 cursor-pointer ${
                    activeTab === 'resources'
                      ? 'bg-[#092B63] text-white shadow-xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <BookOpen className="w-4 h-4 text-emerald-600" />
                  <span>PDF පොත් සහ ශබ්ද පට ({studyResources.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSelectSubTab('videos')}
                  className={`px-3.5 py-2 rounded-xl transition-all flex items-center gap-2 shrink-0 cursor-pointer ${
                    activeTab === 'videos'
                      ? 'bg-[#092B63] text-white shadow-xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <Video className="w-4 h-4 text-indigo-600" />
                  <span>සම්පූර්ණ වීඩියෝ පාඨමාලා ({videoPackages.length})</span>
                </button>
              </>
            )}

            {/* Sub-tabs for 'students' */}
            {mainCategory === 'students' && (
              <>
                <button
                  type="button"
                  onClick={() => handleSelectSubTab('students')}
                  className={`px-3.5 py-2 rounded-xl transition-all flex items-center gap-2 shrink-0 cursor-pointer ${
                    activeTab === 'students'
                      ? 'bg-[#092B63] text-white shadow-xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <Users className="w-4 h-4" />
                  <span>ලියාපදිංචි සිසුන් &amp; WhatsApp ({users.length})</span>
                  {pendingActivationStudents.length > 0 && (
                    <span className="bg-amber-400 text-slate-950 text-[10px] px-1.5 py-0.5 rounded-full font-black">
                      {pendingActivationStudents.length} Pending
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => handleSelectSubTab('support')}
                  className={`px-3.5 py-2 rounded-xl transition-all flex items-center gap-2 shrink-0 cursor-pointer ${
                    activeTab === 'support'
                      ? 'bg-[#092B63] text-white shadow-xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <Headphones className="w-4 h-4 text-emerald-500" />
                  <span>සජීවී චැට් සහය ({adminChat.sessions.length})</span>
                  {adminChat.totalUnread > 0 && (
                    <span className="bg-amber-400 text-slate-900 text-[10px] px-1.5 py-0.5 rounded-full font-black">
                      {adminChat.totalUnread} New
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => handleSelectSubTab('tickets')}
                  className={`px-3.5 py-2 rounded-xl transition-all flex items-center gap-2 shrink-0 cursor-pointer ${
                    activeTab === 'tickets'
                      ? 'bg-[#092B63] text-white shadow-xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <LifeBuoy className="w-4 h-4 text-rose-500" />
                  <span>පැමිණිලි &amp; Support ({supportTickets.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSelectSubTab('reviews')}
                  className={`px-3.5 py-2 rounded-xl transition-all flex items-center gap-2 shrink-0 cursor-pointer ${
                    activeTab === 'reviews'
                      ? 'bg-[#092B63] text-white shadow-xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <Star className="w-4 h-4 text-amber-500" />
                  <span>රේටින් & ඇගයීම් ({reviews.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSelectSubTab('email')}
                  className={`px-3.5 py-2 rounded-xl transition-all flex items-center gap-2 shrink-0 cursor-pointer ${
                    activeTab === 'email'
                      ? 'bg-[#092B63] text-white shadow-xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <Mail className="w-4 h-4 text-sky-500" />
                  <span>ඊමේල් යැවීම (Email Center)</span>
                </button>
              </>
            )}

            {/* Sub-tabs for 'marketing' */}
            {mainCategory === 'marketing' && (
              <>
                <button
                  type="button"
                  onClick={() => handleSelectSubTab('ads')}
                  className={`px-3.5 py-2 rounded-xl transition-all flex items-center gap-2 shrink-0 cursor-pointer ${
                    activeTab === 'ads'
                      ? 'bg-[#092B63] text-white shadow-xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <Megaphone className="w-4 h-4 text-rose-500" />
                  <span>බැනර්, Popup & Notification දැන්වීම් ({bannerAds.length + popupAds.length + notificationAds.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSelectSubTab('legal')}
                  className={`px-3.5 py-2 rounded-xl transition-all flex items-center gap-2 shrink-0 cursor-pointer ${
                    activeTab === 'legal'
                      ? 'bg-[#092B63] text-white shadow-xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <Scale className="w-4 h-4 text-amber-500" />
                  <span>නීතිමය ප්‍රතිපත්ති (Terms / Privacy / Refund)</span>
                </button>
              </>
            )}
          </div>
        </div>


        <ErrorBoundary resetKey={activeTab}>
        {/* TAB 1: ORDERS & APPROVALS */}
        {activeTab === 'orders' && (
          <div className="space-y-6">
            {pendingActivationStudents.length > 0 && (
              <div className="bg-amber-50 border border-amber-300 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
                <div className="flex items-start sm:items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0 font-black">
                    <UserPlus className="w-5 h-5" />
                  </div>
                  <div className="text-xs">
                    <p className="font-black text-amber-950 text-sm">
                      අනුමැතිය බලාපොරොත්තු වන නව Free ගිණුම් {pendingActivationStudents.length}ක් ඇත!
                    </p>
                    <p className="text-amber-900 mt-0.5">
                      එම සිසුන්ගේ Dashboard කොටස් දැනට අගුළු දමා (Disabled) ඇත — එක ක්ලික් එකකින් සක්‍රිය කර WhatsApp තොරතුරු යවන්න.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setMainCategory('students');
                    setActiveTab('students');
                    setStudentActivationFilter('pending');
                  }}
                  className="px-4 py-2 rounded-xl bg-[#092B63] hover:bg-[#164B9B] text-white text-xs font-extrabold shrink-0 transition-colors cursor-pointer"
                >
                  Pending ගිණුම් සක්‍රිය කරන්න →
                </button>
              </div>
            )}

            {/* Instant Order Search Bar */}
            <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-4 shadow-xs flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="relative flex-1 min-w-0">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={orderSearchQuery}
                  onChange={(e) => setOrderSearchQuery(e.target.value)}
                  placeholder="නම, NIC / Username, WhatsApp, Email, Transaction ID හෝ Promo Code අනුව ගෙවීම් සොයන්න..."
                  className="w-full pl-10 pr-9 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-blue-500 outline-none text-xs font-medium text-slate-900"
                />
                {orderSearchQuery && (
                  <button
                    type="button"
                    onClick={() => setOrderSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 cursor-pointer"
                    aria-label="Clear search"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <div className="text-[11px] font-bold text-slate-500 shrink-0 tabular-nums px-1">
                Pending: <strong className="text-amber-700">{filteredPendingOrders.length}</strong> · Approved:{' '}
                <strong className="text-emerald-700">{filteredApprovedOrders.length}</strong>
              </div>
            </div>

            <div className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-6 lg:p-8 space-y-4 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <h3 className="text-base sm:text-lg font-black text-slate-900 flex flex-wrap items-center gap-2">
                    <CreditCard className="w-5 h-5 text-blue-700" />
                    <span>පේන්ඩින් ගෙවීම් සහ ස්ලිප් පත් (Pending Slips &amp; PayHere)</span>
                    <span className="text-xs bg-amber-100 text-amber-800 px-2.5 py-0.5 rounded-md font-bold tabular-nums">
                      {filteredPendingOrders.length} Pending
                    </span>
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    බැංකු ස්ලිප් පත හෝ PayHere Payment ID / Webhook Signature (md5sig) පරීක්ෂා කර "Approve &amp; Activate" ක්ලික් කළ විට පමණක් සිසුවාගේ ගිණුම සක්‍රිය කෙරේ.
                  </p>
                </div>
              </div>

              {filteredPendingOrders.length === 0 ? (
                <div className="text-center py-12 text-slate-600 text-xs bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                  <CheckCheck className="w-8 h-8 text-emerald-500 mx-auto mb-2 opacity-60" />
                  {normalizedOrderSearch
                    ? 'ඔබ සෙවූ පදයට ගැලපෙන පේන්ඩින් ගෙවීම් නොමැත.'
                    : 'මෙම අවස්ථාවේ අනුමත කිරීමට කිසිදු පේන්ඩින් ගෙවීමක් නොමැත. සියලුම ගිණුම් සක්‍රියයි.'}
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredPendingOrders.map((ord) => {
                    const pkg = packages.find((p) => p.tier === ord.packageTier);
                    const durationDays =
                      pkg?.durationDays && pkg.durationDays > 0
                        ? pkg.durationDays
                        : ord.packageTier === 'silver'
                        ? 30
                        : ord.packageTier === 'gold'
                        ? 180
                        : 730;
                    const durationLabel =
                      ord.packageTier === 'video_course'
                        ? 'Video Course'
                        : `දින ${durationDays}`;
                    const isBusy = processingOrderId === ord.id;
                    const matchedPayHereNotif =
                      ord.paymentMethod === 'payhere'
                        ? payhereNotifications.find(
                            (n) =>
                              n.orderId === ord.id ||
                              n.orderId === ord.transactionId ||
                              (n.paymentId && n.paymentId === ord.transactionId) ||
                              (ord.payherePaymentId && n.paymentId === ord.payherePaymentId)
                          )
                        : undefined;
                    const effectivePayHerePid = ord.payherePaymentId || matchedPayHereNotif?.paymentId;
                    const effectivePayHereSig = ord.payhereSignature || matchedPayHereNotif?.md5sig;
                    const isPayHereSigVerified = Boolean(
                      ord.payhereSignatureVerified || matchedPayHereNotif?.md5sigVerified
                    );

                    return (
                      <div
                        key={ord.id}
                        className="p-4 sm:p-5 rounded-2xl border border-slate-200 bg-slate-50/50 flex flex-col md:flex-row md:items-center justify-between gap-4 sm:gap-5 hover:border-blue-300 transition-colors min-w-0"
                      >
                        <div className="space-y-2 flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-extrabold text-slate-900 text-sm">{ord.fullName}</span>
                            <span className="text-[11px] font-bold uppercase bg-blue-100 text-blue-900 px-2.5 py-0.5 rounded-md tabular-nums">
                              {ord.packageTier === 'video_course'
                                ? 'සම්පූර්ණ වීඩියෝ පාඨමාලාව (Life Time)'
                                : `${String(ord.packageTier || 'silver')} Plan`}{' '}
                              (රු. {Number(ord.amount ?? 0).toLocaleString()} · {durationLabel})
                            </span>
                            <span className="text-xs font-mono text-slate-600 tabular-nums">
                              ID: {ord.transactionId}
                            </span>
                          </div>

                          <div className="text-xs text-slate-600 flex flex-wrap gap-4">
                            <span>WhatsApp: <strong className="text-emerald-700">{ord.whatsapp}</strong></span>
                            {ord.nic && <span>NIC: <strong className="font-mono text-slate-800">{ord.nic}</strong></span>}
                            <span>Email: {ord.email}</span>
                            {ord.city && <span>නගරය: {ord.city}</span>}
                            <span>
                              ක්‍රමය:{' '}
                              {ord.paymentMethod === 'bank'
                                ? 'Bank Transfer'
                                : ord.paymentMethod === 'payhere'
                                ? 'PayHere Online'
                                : 'LankaQR'}
                            </span>
                          </div>

                          {ord.paymentMethod === 'payhere' && (
                            <div className="bg-indigo-50/80 border border-indigo-200 rounded-xl p-2.5 space-y-1 text-[11px]">
                              <div className="flex flex-wrap items-center gap-2">
                                <span
                                  className={`font-bold px-2 py-0.5 rounded-md border ${
                                    isPayHereSigVerified
                                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                      : 'bg-amber-50 text-amber-800 border-amber-200'
                                  }`}
                                >
                                  {isPayHereSigVerified ? 'Signature Verified ✓' : 'Awaiting Webhook Signature'}
                                </span>
                                {effectivePayHerePid && (
                                  <span className="font-mono text-slate-800">
                                    PayHere Payment ID: <strong>{effectivePayHerePid}</strong>
                                  </span>
                                )}
                              </div>
                              {effectivePayHereSig && (
                                <div className="font-mono text-slate-700 break-all">
                                  Webhook md5sig: <span className="font-bold text-indigo-900">{effectivePayHereSig}</span>
                                </div>
                              )}
                            </div>
                          )}

                          <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-3">
                            <span>දිනය: {new Date(ord.submittedAt).toLocaleString()}</span>
                            {ord.reviewedAt && (
                              <span className="text-amber-700 font-semibold">
                                ඇඩ්මින් බැලූ වේලාව: {new Date(ord.reviewedAt).toLocaleString()}
                              </span>
                            )}
                          </div>
                          {getOrderPromoDetails(ord)}
                        </div>

                        <div className="flex items-center gap-3 shrink-0 flex-wrap">
                          {getSlipDeletionBadge(ord)}
                          {ord.slipUrl ? (
                            <button
                              type="button"
                              onClick={() => {
                                void handleOpenOrderSlip(ord);
                              }}
                              className="flex items-center gap-1.5 text-xs font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 px-3 py-2 rounded-xl border border-blue-200 transition-colors cursor-pointer"
                            >
                              <Eye className="w-4 h-4" />
                              <span>Slip එක බලන්න</span>
                            </button>
                          ) : (
                            !ord.reviewedAt && (
                              <span className="text-[11px] text-slate-500 italic px-2">ස්ලිප් පතක් නැත</span>
                            )
                          )}

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={async () => {
                              setProcessingOrderId(ord.id);
                              await approvePaymentOrder(ord.id);
                              setProcessingOrderId(null);
                              if (ord.whatsapp) {
                                const msg = buildPayHereWhatsAppCredsMessage({
                                  ...ord,
                                  status: 'approved',
                                });
                                setJustActivatedWhatsApp({
                                  kind: 'order',
                                  id: ord.id,
                                  studentId: ord.studentId,
                                  name: ord.fullName,
                                  phone: ord.whatsapp,
                                  message: msg,
                                });
                              }
                            }}
                            className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 transition-colors flex items-center gap-1.5 shadow-2xs cursor-pointer"
                          >
                            <Check className="w-4 h-4" />
                            <span>{isBusy ? 'සක්‍රිය වෙමින්...' : 'Approve & Activate'}</span>
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={async () => {
                              setProcessingOrderId(ord.id);
                              await rejectPaymentOrder(ord.id, 'Invalid slip receipt');
                              setProcessingOrderId(null);
                            }}
                            className="px-3 py-2 rounded-xl text-xs font-bold text-red-600 hover:bg-red-50 border border-red-200 disabled:opacity-60 transition-colors cursor-pointer"
                          >
                            Reject
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {justActivatedWhatsApp && justActivatedWhatsApp.kind === 'order' && (
                <div className="p-4 rounded-2xl border-2 border-emerald-400 bg-emerald-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="text-xs sm:text-sm font-black text-emerald-950">
                      ✅ {justActivatedWhatsApp.name} ගිණුම සක්‍රිය කරන ලදී!
                    </div>
                    <p className="text-[11px] text-emerald-900">
                      දැන් පහත බොත්තම ඔබා Admin ගේ WhatsApp Business ඇප් එකෙන් සෘජුවම පණිවිඩය යවන්න.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <a
                      href={formatWhatsAppDirectUrl(
                        justActivatedWhatsApp.phone,
                        justActivatedWhatsApp.message
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => {
                        void handleTogglePayHereCredentialsSent(justActivatedWhatsApp.id, true);
                        openWhatsAppBusinessDirect(
                          justActivatedWhatsApp.phone,
                          justActivatedWhatsApp.message,
                          e
                        );
                        setJustActivatedWhatsApp(null);
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-xs transition-colors"
                    >
                      <MessageSquare className="w-4 h-4" />
                      <span>WhatsApp Business වෙත යවන්න</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => setJustActivatedWhatsApp(null)}
                      className="px-3 py-2 rounded-xl bg-white border border-emerald-200 text-emerald-900 text-xs font-bold cursor-pointer"
                    >
                      වසන්න
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* PayHere Approved Accounts — WhatsApp Credential Dispatch (Live DB Split Sections) */}
            <div className="bg-white rounded-3xl border border-indigo-200 p-4 sm:p-6 lg:p-8 space-y-6 shadow-sm">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 pb-4">
                <div>
                  <h3 className="text-base sm:text-lg font-black text-slate-900 flex flex-wrap items-center gap-2">
                    <Zap className="w-5 h-5 text-indigo-600" />
                    <span>අනුමත කළ PayHere ගිණුම් — WhatsApp Login තොරතුරු</span>
                    <span className="text-[11px] bg-indigo-100 text-indigo-800 px-2.5 py-0.5 rounded-md font-extrabold">
                      PayHere Approved
                    </span>
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    PayHere md5sig පරීක්ෂා කර Admin විසින් අනුමත කළ සිසුන්ගේ Username සහ Password WhatsApp මගින් යැවීම හා යැවූ/නොයැවූ ලැයිස්තු සජීවී ඩේටාබේස් එකෙන් කළමනාකරණය කරන්න.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200 px-2.5 py-1 rounded-xl tabular-nums">
                    යවන්න තියෙන: <strong>{allPayhereUnsentCount}</strong>
                  </span>
                  <span className="text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 px-2.5 py-1 rounded-xl tabular-nums">
                    යවපු ලමයි: <strong>{allPayhereSentCount}</strong>
                  </span>
                  <span className="text-[11px] font-bold bg-indigo-50 text-indigo-800 border border-indigo-200 px-2.5 py-1 rounded-xl tabular-nums">
                    නවක ගිණුම්: <strong>{allPayhereNewCount}</strong>
                  </span>

                  <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200">
                    <button
                      type="button"
                      onClick={() => setPayhereDispatchFilter('all')}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                        payhereDispatchFilter === 'all'
                          ? 'bg-[#092B63] text-white shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      සියල්ල ({payhereActivatedOrders.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setPayhereDispatchFilter('new_only')}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                        payhereDispatchFilter === 'new_only'
                          ? 'bg-indigo-600 text-white shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      නවක සිසුන් පමණි ({allPayhereNewCount})
                    </button>
                  </div>
                </div>
              </div>

              {/* Section 1: Username & Password යවන්න තියෙන ලමයි (To Send) */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 bg-amber-50/80 border border-amber-200 rounded-2xl px-4 py-2.5">
                  <div className="flex items-center gap-2">
                    <Send className="w-4 h-4 text-amber-700" />
                    <h4 className="text-sm font-black text-amber-950">
                      1. Username &amp; Password යවන්න තියෙන ලමයි
                    </h4>
                  </div>
                  <span className="text-xs font-extrabold bg-amber-200 text-amber-950 px-2.5 py-0.5 rounded-md tabular-nums">
                    {payhereUnsentOrders.length} දෙනෙක්
                  </span>
                </div>

                {payhereUnsentOrders.length === 0 ? (
                  <div className="text-center py-8 text-slate-500 text-xs bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                    <CheckCheck className="w-7 h-7 text-emerald-500 mx-auto mb-1.5 opacity-70" />
                    WhatsApp මගින් Username &amp; Password යැවීමට ඉතිරි PayHere ගිණුම් නොමැත.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {payhereUnsentOrders.map((ord) => {
                      const credUsername = getPayHereCredentialUsername(ord);
                      const isDispatchBusy = dispatchBusyOrderId === ord.id;
                      const waUrl = formatWhatsAppDirectUrl(
                        ord.whatsapp,
                        buildPayHereWhatsAppCredsMessage(ord)
                      );

                      return (
                        <div
                          key={`ph-unsent-${ord.id}`}
                          className="p-4 sm:p-5 rounded-2xl border border-amber-200 bg-amber-50/30 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:border-amber-300 transition-colors"
                        >
                          <div className="space-y-2.5 flex-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-black text-slate-900 text-sm">{ord.fullName}</span>
                              {ord.isNewAccount ? (
                                <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase bg-indigo-100 text-indigo-800 border border-indigo-200 px-2 py-0.5 rounded-md">
                                  <UserPlus className="w-3 h-3" />
                                  නවක සිසුවෙක් (New Account)
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase bg-slate-100 text-slate-700 border border-slate-200 px-2 py-0.5 rounded-md">
                                  පවතින ගිණුමක් (Upgrade)
                                </span>
                              )}
                              <span className="text-[11px] font-bold uppercase bg-blue-100 text-blue-900 px-2.5 py-0.5 rounded-md tabular-nums">
                                {ord.packageTier === 'video_course'
                                  ? 'සම්පූර්ණ වීඩියෝ පාඨමාලාව'
                                  : `${String(ord.packageTier || 'silver')} Plan`}{' '}
                                · රු. {Number(ord.amount ?? 0).toLocaleString()}
                              </span>
                            </div>

                            <div className="text-xs text-slate-600 flex flex-wrap gap-x-4 gap-y-1">
                              <span>
                                WhatsApp: <strong className="text-emerald-700 font-mono">{ord.whatsapp}</strong>
                              </span>
                              <span>
                                PayHere ID: <strong className="font-mono text-slate-800">{ord.transactionId}</strong>
                              </span>
                              <span>
                                සක්‍රිය වූ වේලාව:{' '}
                                <strong>
                                  {new Date(ord.approvedAt || ord.submittedAt).toLocaleString()}
                                </strong>
                              </span>
                            </div>

                            {getOrderPromoDetails(ord)}

                            {/* Copyable Username & Password strip */}
                            <div className="flex flex-wrap items-center gap-2 pt-1">
                              <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs">
                                <KeyRound className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                                <span className="text-slate-500 font-semibold">Username:</span>
                                <code className="font-mono font-black text-slate-900">{credUsername}</code>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleCopyAdminCredential(`u-${ord.id}`, credUsername)
                                  }
                                  className="ml-1 inline-flex items-center gap-1 text-[10px] font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 px-1.5 py-0.5 rounded cursor-pointer"
                                  title="Username Copy කරන්න"
                                >
                                  {copiedAdminCred === `u-${ord.id}` ? (
                                    <>
                                      <Check className="w-3 h-3 text-emerald-600" />
                                      <span className="text-emerald-700">Copied</span>
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="w-3 h-3" />
                                      <span>Copy</span>
                                    </>
                                  )}
                                </button>
                              </div>

                              <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs">
                                <Lock className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                <span className="text-slate-500 font-semibold">Password:</span>
                                {ord.isNewAccount ? (
                                  <>
                                    <code className="font-mono font-black text-slate-900">
                                      {ord.whatsapp}
                                    </code>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        void handleCopyAdminCredential(`p-${ord.id}`, ord.whatsapp)
                                      }
                                      className="ml-1 inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 px-1.5 py-0.5 rounded cursor-pointer"
                                      title="Password Copy කරන්න"
                                    >
                                      {copiedAdminCred === `p-${ord.id}` ? (
                                        <>
                                          <Check className="w-3 h-3 text-emerald-600" />
                                          <span className="text-emerald-700">Copied</span>
                                        </>
                                      ) : (
                                        <>
                                          <Copy className="w-3 h-3" />
                                          <span>Copy</span>
                                        </>
                                      )}
                                    </button>
                                  </>
                                ) : (
                                  <span className="text-slate-600 font-semibold">
                                    පවතින Password එකම වේ
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <a
                              href={waUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => {
                                void handleTogglePayHereCredentialsSent(ord.id, true);
                                openWhatsAppBusinessDirect(
                                  ord.whatsapp,
                                  buildPayHereWhatsAppCredsMessage(ord),
                                  e
                                );
                              }}
                              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-xs transition-colors"
                            >
                              <MessageSquare className="w-4 h-4" />
                              <span>WhatsApp Business මගින් Username &amp; Password යවන්න</span>
                            </a>

                            <button
                              type="button"
                              disabled={isDispatchBusy}
                              onClick={() => void handleTogglePayHereCredentialsSent(ord.id, true)}
                              className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-white hover:bg-emerald-50 text-emerald-800 border border-emerald-300 text-xs font-bold disabled:opacity-60 transition-colors cursor-pointer"
                            >
                              <CheckCircle className="w-4 h-4" />
                              <span>{isDispatchBusy ? 'සුරකිමින්...' : 'යැවූ ලෙස සලකුණු කරන්න'}</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Section 2: Username & Password යවපු ලමයි (Already Sent) */}
              <div className="space-y-3 pt-2 border-t border-slate-100">
                <div className="flex flex-wrap items-center justify-between gap-2 bg-emerald-50/80 border border-emerald-200 rounded-2xl px-4 py-2.5">
                  <div className="flex items-center gap-2">
                    <CheckCheck className="w-4 h-4 text-emerald-700" />
                    <h4 className="text-sm font-black text-emerald-950">
                      2. Username &amp; Password යවපු ලමයි (Already Sent via WhatsApp)
                    </h4>
                  </div>
                  <span className="text-xs font-extrabold bg-emerald-200 text-emerald-950 px-2.5 py-0.5 rounded-md tabular-nums">
                    {payhereSentOrders.length} දෙනෙක්
                  </span>
                </div>

                {payhereSentOrders.length === 0 ? (
                  <div className="text-center py-6 text-slate-500 text-xs bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                    තවම WhatsApp මගින් Login තොරතුරු යැවූ PayHere ගිණුම් නොමැත.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {payhereSentOrders.map((ord) => {
                      const credUsername = getPayHereCredentialUsername(ord);
                      const isDispatchBusy = dispatchBusyOrderId === ord.id;
                      const waUrl = formatWhatsAppDirectUrl(
                        ord.whatsapp,
                        buildPayHereWhatsAppCredsMessage(ord)
                      );

                      return (
                        <div
                          key={`ph-sent-${ord.id}`}
                          className="p-4 rounded-2xl border border-emerald-200 bg-emerald-50/25 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs"
                        >
                          <div className="space-y-1.5 flex-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-black text-slate-900 text-sm">{ord.fullName}</span>
                              {ord.isNewAccount ? (
                                <span className="text-[10px] font-black uppercase bg-indigo-100 text-indigo-800 px-2 py-0.5 rounded-full">
                                  New Account
                                </span>
                              ) : (
                                <span className="text-[10px] font-bold uppercase bg-slate-100 text-slate-700 px-2 py-0.5 rounded-full">
                                  Upgrade
                                </span>
                              )}
                              <span className="text-[11px] font-mono font-bold text-emerald-800 bg-white border border-emerald-200 px-2 py-0.5 rounded">
                                Username: {credUsername}
                              </span>
                              <span className="text-[10px] font-extrabold uppercase bg-blue-100 text-blue-900 px-2 py-0.5 rounded">
                                {ord.packageTier === 'video_course' ? '60-VIDEOS' : String(ord.packageTier || 'silver')} · රු.{' '}
                                {Number(ord.amount ?? 0).toLocaleString()}
                              </span>
                            </div>
                            <div className="text-slate-600 flex flex-wrap items-center gap-x-4 gap-y-1">
                              <span>
                                WhatsApp: <strong className="font-mono">{ord.whatsapp}</strong>
                              </span>
                              {ord.credentialsSentAt && (
                                <span className="inline-flex items-center gap-1 text-emerald-800 font-bold">
                                  <CheckCircle className="w-3.5 h-3.5" />
                                  යැවූ වේලාව: {new Date(ord.credentialsSentAt).toLocaleString()}
                                  {ord.credentialsSentBy ? ` (${ord.credentialsSentBy})` : ''}
                                </span>
                              )}
                            </div>
                            {getOrderPromoDetails(ord)}
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <a
                              href={waUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) =>
                                openWhatsAppBusinessDirect(
                                  ord.whatsapp,
                                  buildPayHereWhatsAppCredsMessage(ord),
                                  e
                                )
                              }
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-100 hover:bg-emerald-200 text-emerald-900 border border-emerald-300 font-bold transition-colors"
                            >
                              <MessageSquare className="w-3.5 h-3.5" />
                              <span>නැවත WhatsApp Business යවන්න</span>
                            </a>
                            <button
                              type="button"
                              disabled={isDispatchBusy}
                              onClick={() => void handleTogglePayHereCredentialsSent(ord.id, false)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-amber-50 text-amber-800 border border-amber-300 font-bold disabled:opacity-60 transition-colors cursor-pointer"
                            >
                              <Undo2 className="w-3.5 h-3.5" />
                              <span>යවන්න ඇති ලැයිස්තුවට ගන්න</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Approved Orders History */}
            <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 space-y-4 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <h3 className="text-lg font-black text-slate-900 flex items-center gap-2">
                  <CheckCheck className="w-5 h-5 text-emerald-600" />
                  <span>අනුමත කළ ගිණුම් ලැයිස්තුව (Approved History - {filteredApprovedOrders.length})</span>
                </h3>
                <span className="text-xs text-slate-500 font-semibold">
                  අනුමත/ප්‍රතික්ෂේප කර දින 3කට පසු ස්ලිප් පත් ස්වයංක්‍රීයව මැකේ
                </span>
              </div>

              <div className="space-y-3">
                {filteredApprovedOrders.map((ord) => (
                  <div
                    key={ord.id}
                    className="p-4 rounded-xl border border-slate-100 bg-white hover:bg-slate-50 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs transition-colors"
                  >
                    <div>
                      <div className="font-bold text-slate-900 flex items-center gap-2 flex-wrap">
                        <span className="text-sm">{ord.fullName}</span>
                        <span className="text-[11px] font-mono font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                          Username: {ord.assignedUsername || ord.nic || ord.email}
                        </span>
                        <span className="text-[10px] font-extrabold uppercase bg-blue-100 text-blue-900 px-2 py-0.5 rounded">
                          {ord.packageTier === 'video_course' ? '60-VIDEOS (LIFETIME)' : ord.packageTier}
                        </span>
                      </div>
                      <div className="text-slate-500 mt-1 flex flex-wrap gap-3">
                        <span>WhatsApp: <strong>{ord.whatsapp}</strong></span>
                        <span>මුදල: <strong>රු. {Number(ord.amount ?? 0).toLocaleString()}</strong></span>
                        <span>
                          ක්‍රමය:{' '}
                          <strong className={ord.paymentMethod === 'payhere' ? 'text-indigo-700' : ''}>
                            {ord.paymentMethod === 'bank'
                              ? 'Bank Transfer'
                              : ord.paymentMethod === 'payhere'
                              ? 'PayHere Online'
                              : 'LankaQR'}
                          </strong>
                        </span>
                        {ord.approvedAt && (
                          <span>අනුමත කළ දිනය: {new Date(ord.approvedAt).toLocaleDateString()}</span>
                        )}
                      </div>
                      {getOrderPromoDetails(ord)}
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                      {getSlipDeletionBadge(ord)}

                      {ord.slipUrl && (
                        <button
                          type="button"
                          onClick={() => {
                            void handleOpenOrderSlip(ord);
                          }}
                          className="flex items-center gap-1 px-2.5 py-1 bg-slate-100 text-slate-700 hover:bg-slate-200 rounded-lg text-xs font-bold transition-colors cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Slip</span>
                        </button>
                      )}

                      <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200 flex items-center gap-1">
                        <CheckCircle className="w-3.5 h-3.5" />
                        {ord.paymentMethod === 'payhere' && ord.autoActivated
                          ? 'Auto-Activated (PayHere)'
                          : 'Activated'}
                      </span>

                      {/* Send Login details via WhatsApp Business */}
                      {(() => {
                        const ordMsg =
                          ord.packageTier === 'video_course'
                            ? `ආයුබෝවන් ${ord.fullName},\nඔබගේ EPS Sri Lanka සම්පූර්ණ වීඩියෝ පාඨමාලාව (Life Time) සාර්ථකව සක්‍රිය කරන ලදී!\n\nපරිශීලක නාමය (Username / NIC): ${ord.assignedUsername || ord.nic || ord.email}\nමුරපදය (Password): ${ord.whatsapp}\n\nදැන්ම ඔබගේ Dashboard හි "වීඩියෝ පාඨමාලා" වෙත පිවිස සියලුම වීඩියෝ නරඹන්න.\nස්තූතියි!`
                            : `ආයුබෝවන් ${ord.fullName},\nඔබගේ EPS Sri Lanka (${String(ord.packageTier || 'silver').toUpperCase()} Plan) ගිණුම සාර්ථකව සක්‍රිය කරන ලදී!\n\nපරිශීලක නාමය (Username / NIC): ${ord.assignedUsername || ord.nic || ord.email}\nමුරපදය (Password): ${ord.whatsapp}\nපැකේජය: ${String(ord.packageTier || 'silver').toUpperCase()}\n\nදැන්ම වෙබ් අඩවියට පිවිස UBT Online Exams, 2000+ ප්‍රශ්න සහ ඩික්ෂනරිය භාවිතා කළ හැක.\nස්තූතියි!`;
                        return (
                          <a
                            href={formatWhatsAppDirectUrl(ord.whatsapp, ordMsg)}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => {
                              void handleTogglePayHereCredentialsSent(ord.id, true);
                              openWhatsAppBusinessDirect(ord.whatsapp, ordMsg, e);
                            }}
                            className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 rounded-lg text-xs font-bold transition-colors"
                            title="WhatsApp Business හරහා Login තොරතුරු යවන්න"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                            <span>WhatsApp Business</span>
                          </a>
                        );
                      })()}

                      {/* Quick switch to student view */}
                      <button
                        type="button"
                        onClick={() => {
                          switchUserRole('student');
                          setActiveView('dashboard');
                        }}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 rounded-lg text-xs font-bold transition-colors cursor-pointer"
                        title="සිසුවාගේ Dashboard එක පෙරදසුන් කරන්න"
                      >
                        <LogIn className="w-3.5 h-3.5" />
                        <span>Dashboard බලන්න</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Rejected Orders History (with 3-day slip auto-deletion status) */}
            {filteredRejectedOrders.length > 0 && (
              <div className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-6 lg:p-8 space-y-4 shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                  <h3 className="text-base sm:text-lg font-black text-slate-900 flex items-center gap-2">
                    <XCircle className="w-5 h-5 text-red-600" />
                    <span>ප්‍රතික්ෂේප කළ ගෙවීම් (Rejected History - {filteredRejectedOrders.length})</span>
                  </h3>
                  <span className="text-xs text-slate-500 font-semibold">
                    ස්ලිප් දින 3කින්ද, Rejected වාර්තාව දින 7කින්ද ස්වයංක්‍රීයව ඩේටාබේස් එකෙන් මැකේ
                  </span>
                </div>

                <div className="space-y-3">
                  {filteredRejectedOrders.map((ord) => (
                    <div
                      key={ord.id}
                      className="p-4 rounded-xl border border-red-100 bg-red-50/20 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <div className="font-bold text-slate-900 flex items-center gap-2 flex-wrap">
                          <span className="text-sm">{ord.fullName}</span>
                          <span className="text-[10px] font-extrabold uppercase bg-red-100 text-red-800 px-2 py-0.5 rounded">
                            Rejected · {ord.packageTier === 'video_course' ? 'Video Course (Life Time)' : ord.packageTier}
                          </span>
                          <span className="text-[11px] font-mono text-slate-500">ID: {ord.transactionId}</span>
                        </div>
                        <div className="text-slate-500 mt-1 flex flex-wrap gap-3">
                          <span>WhatsApp: <strong>{ord.whatsapp}</strong></span>
                          <span>මුදල: <strong>රු. {Number(ord.amount ?? 0).toLocaleString()}</strong></span>
                          {(ord.rejectedAt || ord.reviewedAt) && (
                            <span>
                              ප්‍රතික්ෂේප කළ දිනය: {new Date(ord.rejectedAt || ord.reviewedAt || '').toLocaleDateString()}
                            </span>
                          )}
                        </div>
                        {getOrderPromoDetails(ord)}
                      </div>

                      <div className="flex items-center gap-2 flex-wrap">
                        {getRejectedAutoDeleteBadge(ord)}
                        {getSlipDeletionBadge(ord)}
                        {ord.slipUrl && (
                          <button
                            type="button"
                            onClick={() => {
                              void handleOpenOrderSlip(ord);
                            }}
                            className="flex items-center gap-1 px-2.5 py-1 bg-white text-slate-700 hover:bg-slate-100 border border-slate-200 rounded-lg text-xs font-bold transition-colors cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Slip</span>
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB: PACKAGES & LIMITS CONFIGURATION */}
        {activeTab === 'packages' && (
          <div className="space-y-6">
            <div className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-6 lg:p-8 space-y-4 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
                <div>
                  <h3 className="text-base sm:text-lg font-black text-slate-900 flex items-center gap-2">
                    <Package className="w-5 h-5 text-amber-500" />
                    <span>පැකේජ සහ දෛනික සීමාවන් කළමනාකරණය (Packages & Daily Limits)</span>
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Free, Silver, Gold, Premium පැකේජයන්හි මිල ගණන් (LKR), වට්ටම් (Discounts), දිනකට ප්‍රශ්න සීමාව, UBT Exam සීමාව සහ Dictionary සෙවුම් සීමාවන් වෙනස් කරන්න.
                  </p>
                </div>
              </div>

              {/* Package cards grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 pt-2">
                {packages.map((pkg) => (
                  <div
                    key={pkg.tier}
                    className={`rounded-2xl border p-5 flex flex-col justify-between transition-all relative ${
                      pkg.isPopular
                        ? 'border-amber-400 bg-amber-50/20 shadow-md ring-2 ring-amber-400/20'
                        : 'border-slate-200 bg-white hover:border-slate-300 shadow-xs'
                    }`}
                  >
                    {pkg.badge && (
                      <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-amber-400 text-slate-900 text-[10px] font-black uppercase px-3 py-0.5 rounded-full shadow-xs tracking-wider whitespace-nowrap max-w-[92%] truncate">
                        {pkg.badge}
                      </div>
                    )}

                    <div className="space-y-4">
                      {/* Title & Tier */}
                      <div className="border-b border-slate-100 pb-3">
                        <span className="text-[10px] font-mono uppercase font-black text-slate-500 tracking-wider">
                          TIER: {pkg.tier}
                        </span>
                        <h4 className="text-lg font-black text-slate-900 mt-0.5">{pkg.name}</h4>
                        <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">{pkg.subtitle}</p>
                      </div>

                      {/* Pricing */}
                      <div className="bg-slate-50 rounded-xl p-3 border border-slate-100">
                        <div className="flex items-baseline gap-1.5">
                          <span className="text-xl font-black text-[#092B63]">
                            {Number(pkg.discountedPrice ?? 0) === 0 ? 'නොමිලේ (Free)' : `රු. ${Number(pkg.discountedPrice ?? 0).toLocaleString()}`}
                          </span>
                        </div>
                        {Number(pkg.regularPrice ?? 0) > Number(pkg.discountedPrice ?? 0) && (
                          <div className="flex items-center gap-2 mt-1">
                            <span className="text-xs text-slate-500 line-through">
                              රු. {Number(pkg.regularPrice ?? 0).toLocaleString()}
                            </span>
                            <span className="text-[10px] font-bold text-rose-600 bg-rose-50 px-1.5 py-0.5 rounded">
                              {pkg.discountPercentage || Math.round(((pkg.regularPrice - pkg.discountedPrice) / pkg.regularPrice) * 100)}% OFF
                            </span>
                          </div>
                        )}
                        <div className="text-[11px] font-semibold text-slate-600 mt-1 flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-slate-500" />
                          <span>කාලසීමාව: {pkg.durationText} ({pkg.durationDays} දින)</span>
                        </div>
                      </div>

                      {/* Limits Box */}
                      <div className="space-y-2 text-xs">
                        <div className="text-[11px] font-extrabold uppercase text-slate-500 tracking-wider">
                          දෛනික පරිශීලන සීමාවන්:
                        </div>

                        <div className="bg-white border border-slate-200 rounded-xl p-2.5 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-slate-600 flex items-center gap-1.5 font-medium">
                              <FileQuestion className="w-3.5 h-3.5 text-blue-600" />
                              දිනකට ප්‍රශ්න:
                            </span>
                            <span className="font-extrabold text-slate-900 bg-slate-100 px-2 py-0.5 rounded text-[11px]">
                              {pkg.dailyQuestionsLimit === -1 ? 'අසීමිත (Unlimited)' : `${pkg.dailyQuestionsLimit} ප්‍රශ්න`}
                            </span>
                          </div>

                          <div className="flex items-center justify-between">
                            <span className="text-slate-600 flex items-center gap-1.5 font-medium">
                              <GraduationCap className="w-3.5 h-3.5 text-emerald-600" />
                              දිනකට UBT Exams:
                            </span>
                            <span className="font-extrabold text-slate-900 bg-slate-100 px-2 py-0.5 rounded text-[11px]">
                              {pkg.dailyUbtExamsLimit === -1 ? 'අසීමිත (Unlimited)' : `${pkg.dailyUbtExamsLimit} Exams`}
                            </span>
                          </div>

                          <div className="flex items-center justify-between">
                            <span className="text-slate-600 flex items-center gap-1.5 font-medium">
                              <Search className="w-3.5 h-3.5 text-purple-600" />
                              දිනකට වචන සෙවීම:
                            </span>
                            <span className="font-extrabold text-slate-900 bg-slate-100 px-2 py-0.5 rounded text-[11px]">
                              {pkg.dailyDictionarySearchesLimit === -1 ? 'අසීමිත (Unlimited)' : `${pkg.dailyDictionarySearchesLimit} වචන`}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Features list */}
                      <div className="space-y-1.5 text-xs pt-1">
                        <div className="text-[11px] font-extrabold uppercase text-slate-500 tracking-wider">
                          අන්තර්ගත විශේෂාංග:
                        </div>
                        <ul className="space-y-1 text-[11px] text-slate-600">
                          {pkg.features.slice(0, 4).map((f, i) => (
                            <li key={i} className="flex items-start gap-1.5">
                              <CheckCircle className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                              <span className="line-clamp-1">{f}</span>
                            </li>
                          ))}
                          {pkg.features.length > 4 && (
                            <li className="text-[10px] text-slate-500 pl-5">
                              + තවත් විශේෂාංග {pkg.features.length - 4} ක්...
                            </li>
                          )}
                        </ul>
                      </div>
                    </div>

                    <div className="pt-5 mt-3 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() =>
                          requestActionPin(`${pkg.name} සංස්කරණය කිරීම`, () => handleOpenEditPackage(pkg))
                        }
                        className="w-full py-2.5 px-3 bg-[#092B63] hover:bg-[#164B9B] text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-2xs transition-colors cursor-pointer"
                      >
                        <Edit className="w-3.5 h-3.5 text-amber-300" />
                        <span>සංස්කරණය කරන්න</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Separate Paid Add-on Video Course Tier Pricing Reference Card */}
              <div className="mt-6 rounded-2xl border border-indigo-200 bg-indigo-50/40 p-5 sm:p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h4 className="text-base font-black text-slate-900 flex items-center gap-2">
                      <Film className="w-5 h-5 text-indigo-700" />
                      <span>සම්පූර්ණ වීඩියෝ පාඨමාලාව (Life Time Add-on Pricing)</span>
                    </h4>
                    <p className="text-xs text-slate-600 mt-1">
                      Free, Silver, Gold සහ Premium සිසුන් සියලුදෙනාම මෙම වීඩියෝ පැකේජය වෙනම මුදල් ගෙවා (Life Time) ලබාගත යුතුය.
                    </p>
                  </div>
                  <span className="text-xs font-black bg-[#092B63] text-white px-3 py-1 rounded-lg self-start">
                    Life Time Access
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="bg-white border border-slate-200 rounded-xl p-3.5">
                    <div className="text-[11px] font-bold text-slate-500">Free සිසුන් සඳහා</div>
                    <div className="text-lg font-black text-slate-900 tabular-nums mt-0.5">
                      රු. {VIDEO_COURSE_PRICES.free.toLocaleString()}
                    </div>
                  </div>
                  <div className="bg-white border border-blue-200 rounded-xl p-3.5">
                    <div className="text-[11px] font-bold text-blue-700">Silver සිසුන් සඳහා</div>
                    <div className="text-lg font-black text-[#092B63] tabular-nums mt-0.5">
                      රු. {VIDEO_COURSE_PRICES.silver.toLocaleString()}
                    </div>
                  </div>
                  <div className="bg-white border border-amber-300 rounded-xl p-3.5">
                    <div className="text-[11px] font-bold text-amber-700">Gold සිසුන් සඳහා</div>
                    <div className="text-lg font-black text-amber-800 tabular-nums mt-0.5">
                      රු. {VIDEO_COURSE_PRICES.gold.toLocaleString()}
                    </div>
                  </div>
                  <div className="bg-amber-50 border border-amber-400 rounded-xl p-3.5">
                    <div className="text-[11px] font-bold text-amber-900">Premium සිසුන් සඳහා</div>
                    <div className="text-lg font-black text-amber-900 tabular-nums mt-0.5">
                      රු. {VIDEO_COURSE_PRICES.premium.toLocaleString()}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: QUESTION BANK MANAGEMENT */}
        {activeTab === 'questions' && (
          <div className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-6 lg:p-8 space-y-6 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-base sm:text-lg font-black text-slate-900">ප්‍රශ්න බැංකුව කළමනාකරණය ({questions.length} Questions)</h3>
                <p className="text-xs text-slate-500">
                  UBT විභාගවල ඇති ප්‍රශ්න, නිවැරදි පිළිතුරු සහ ඡායාරූප ස්වයංක්‍රීයව මෙම ප්‍රශ්න බැංකුවට එක් වේ.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => syncUbtQuestionsToBank(true)}
                  className="px-3.5 py-2.5 rounded-xl text-xs font-bold text-[#092B63] bg-blue-50 hover:bg-blue-100 border border-blue-200 transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>UBT ප්‍රශ්න Sync කරන්න</span>
                </button>
                <button
                  onClick={handleOpenAddQuestion}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-[#092B63] hover:bg-[#164B9B] transition-colors flex items-center gap-1.5 shadow-2xs cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>නව ප්‍රශ්නයක් ඇතුළත් කරන්න</span>
                </button>
              </div>
            </div>

            {(() => {
              const normalizedQSearch = questionSearchQuery.trim().toLowerCase();
              const matchedQuestions = questions
                .map((q, origIdx) => ({ q, origIdx }))
                .filter(({ q }) => {
                  if (!normalizedQSearch) return true;
                  const optionTexts = Array.isArray(q.options)
                    ? q.options.map((opt) => opt.text || '').join(' ')
                    : '';
                  const haystack = [
                    q.id,
                    q.questionKorean,
                    q.questionSinhala || '',
                    q.explanationSinhala || '',
                    q.sourceExamTitle || '',
                    `chapter ${q.chapter}`,
                    q.type,
                    q.difficulty,
                    optionTexts,
                  ]
                    .join(' ')
                    .toLowerCase();
                  return haystack.includes(normalizedQSearch);
                });

              return (
                <>
                  <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                    <div className="relative flex-1">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={questionSearchQuery}
                        onChange={(e) => setQuestionSearchQuery(e.target.value)}
                        placeholder="ප්‍රශ්නය සොයන්න (Korean / සිංහල / Option / ID / Chapter)..."
                        className="w-full pl-10 pr-9 py-2.5 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-[#092B63] focus:outline-none text-xs sm:text-sm text-slate-900 transition-colors"
                      />
                      {questionSearchQuery && (
                        <button
                          type="button"
                          onClick={() => setQuestionSearchQuery('')}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition-colors cursor-pointer"
                          title="Clear search"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <div className="text-xs font-bold text-slate-600 shrink-0 px-3 py-2 rounded-xl bg-slate-100 border border-slate-200 text-center">
                      {matchedQuestions.length} / {questions.length} ප්‍රශ්න
                    </div>
                  </div>

                  {matchedQuestions.length === 0 ? (
                    <div className="p-8 rounded-2xl border border-dashed border-slate-300 bg-slate-50 text-center space-y-2">
                      <p className="text-sm font-bold text-slate-700">
                        "{questionSearchQuery}" සඳහා ගැළපෙන ප්‍රශ්න හමු නොවීය.
                      </p>
                      <button
                        type="button"
                        onClick={() => setQuestionSearchQuery('')}
                        className="px-3.5 py-1.5 rounded-lg text-xs font-bold text-[#092B63] bg-blue-50 hover:bg-blue-100 border border-blue-200 transition-colors cursor-pointer"
                      >
                        සෙවුම මකන්න (Clear Search)
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {matchedQuestions.map(({ q, origIdx }) => {
                        const hasAnyImage =
                          Boolean(q.imageUrl) ||
                          (Array.isArray(q.options) && q.options.some((opt) => Boolean(opt.imageUrl)));
                        const correctOpt = q.options?.[q.correctAnswer - 1];
                        const correctText =
                          correctOpt?.text ||
                          (correctOpt?.imageUrl ? '(පින්තූර විකල්පය / Option Photo)' : '');

                        return (
                          <div
                            key={q.id}
                            className="p-4 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-start justify-between gap-4 hover:border-slate-300 transition-colors text-xs"
                          >
                            <div className="space-y-1.5 flex-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-black bg-slate-100 px-2 py-0.5 rounded text-slate-800">
                                  #{origIdx + 1}
                                </span>
                                <span className="text-[10px] font-mono bg-slate-100 px-2 py-0.5 rounded text-slate-500">
                                  {q.id}
                                </span>
                                <span className="font-bold text-blue-900 uppercase">
                                  {q.type} · Chapter {q.chapter}
                                </span>
                                <span className="text-[10px] bg-slate-100 px-2 py-0.5 rounded text-slate-600 capitalize">
                                  {q.difficulty}
                                </span>
                                {hasAnyImage && (
                                  <span className="text-[10px] bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded font-bold">
                                    📷 Image Linked
                                  </span>
                                )}
                              </div>
                              <div className="font-bold text-slate-900 text-sm whitespace-pre-line">
                                {q.questionKorean}
                              </div>
                              {q.questionSinhala && (
                                <div className="text-slate-600">{q.questionSinhala}</div>
                              )}
                              <div className="text-emerald-700 font-semibold text-[11px]">
                                නිවැරදි පිළිතුර: විකල්ප {q.correctAnswer}
                                {correctText ? ` - ${correctText}` : ''}
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                onClick={() => handleOpenEditQuestion(q)}
                                className="p-2 text-slate-500 hover:text-blue-700 hover:bg-blue-50 rounded-lg transition-colors"
                                title="Edit Question"
                              >
                                <Edit className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => deleteQuestion(q.id)}
                                className="p-2 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors"
                                title="Delete Question"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              );
            })()}
          </div>
        )}

        {/* TAB 3: UBT & OMR EXAM PAPERS BUILDER */}
        {activeTab === 'exams' && (
          <div className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-6 lg:p-8 space-y-6 shadow-sm">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-base sm:text-lg font-black text-slate-900">
                  UBT & OMR විභාග පත්‍ර කළමනාකරණය (Exams Manager)
                </h3>
                <p className="text-xs text-slate-500">
                  පරිගණක UBT විභාග මෙන්ම වෙනම OMR PDF + Answer Sheet විභාග පත්‍ර මෙතැනින් සාදා අදාළ පැකේජ වලට Publish කරන්න.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleOpenCreateOmrExam}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-indigo-700 hover:bg-indigo-800 transition-colors flex items-center gap-1.5 shadow-2xs cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>නව OMR Exam එකක් සාදන්න</span>
                </button>
                <button
                  type="button"
                  onClick={handleOpenCreateExam}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-[#092B63] hover:bg-[#164B9B] transition-colors flex items-center gap-1.5 shadow-2xs cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>නව UBT Exam එකක් සාදන්න</span>
                </button>
              </div>
            </div>

            {/* Sub-section Tabs: All / UBT Online / OMR PDF Exams */}
            <div className="flex flex-wrap items-center gap-2">
              {[
                { id: 'all' as const, label: `සියලුම විභාග (${exams.length})` },
                {
                  id: 'ubt' as const,
                  label: `UBT Online විභාග (${exams.filter((e) => e.examMode !== 'omr').length})`,
                },
                {
                  id: 'omr' as const,
                  label: `OMR PDF විභාග (${exams.filter((e) => e.examMode === 'omr').length})`,
                },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setExamSectionTab(t.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                    examSectionTab === t.id
                      ? 'bg-[#092B63] text-white border-[#092B63]'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {exams
                .filter((ex) =>
                  examSectionTab === 'all'
                    ? true
                    : examSectionTab === 'omr'
                    ? ex.examMode === 'omr'
                    : ex.examMode !== 'omr'
                )
                .map((ex) => {
                  const isOmr = ex.examMode === 'omr';
                  return (
                    <div
                      key={ex.id}
                      className={`p-5 rounded-2xl border flex flex-col justify-between space-y-4 text-xs ${
                        isOmr
                          ? 'border-indigo-200 bg-indigo-50/30'
                          : 'border-slate-200 bg-slate-50/50'
                      }`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {isOmr ? (
                              <span className="font-black text-white bg-indigo-700 px-2.5 py-0.5 rounded uppercase">
                                OMR PDF EXAM
                              </span>
                            ) : (
                              <span className="font-bold text-[#092B63] bg-blue-100 px-2.5 py-0.5 rounded uppercase">
                                UBT ONLINE
                              </span>
                            )}
                            {isOmr && ex.omrAllowedTiers ? (
                              ex.omrAllowedTiers.map((tier) => (
                                <span
                                  key={tier}
                                  className="text-[10px] font-bold uppercase bg-white border border-slate-300 text-slate-700 px-2 py-0.5 rounded"
                                >
                                  {tier}
                                </span>
                              ))
                            ) : (
                              <span className="font-bold text-[#092B63] bg-blue-100 px-2.5 py-0.5 rounded uppercase">
                                {ex.packageTier === 'all'
                                  ? 'All Packages'
                                  : `${ex.packageTier} Tier`}
                              </span>
                            )}
                          </div>
                          {ex.isFreeOnHomepage && (
                            <span className="text-[10px] font-extrabold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded">
                              ✓ Free on Homepage
                            </span>
                          )}
                        </div>
                        <h4 className="font-extrabold text-slate-900 text-sm">{ex.title}</h4>
                        {ex.sinhalaTitle && <p className="text-slate-600">{ex.sinhalaTitle}</p>}
                        {ex.description && <p className="text-slate-500 text-[11px]">{ex.description}</p>}
                        <div className="text-[11px] text-slate-500 font-semibold">
                          කාලය: {ex.durationMinutes} මිනිත්තු · මුළු ලකුණු: {ex.totalMarks}
                          {isOmr
                            ? ` · ප්‍රශ්න: ${ex.omrTotalQuestions || 40}`
                            : (ex.questionCount || ex.questions.length) > 0
                            ? ` · ප්‍රශ්න: ${ex.questionCount || ex.questions.length}`
                            : ' · ප්‍රශ්න: විවෘත කළ විට ලෝඩ් වේ'}
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-slate-200 gap-2 flex-wrap">
                        <button
                          type="button"
                          onClick={() =>
                            updateExam(ex.id, { isFreeOnHomepage: !ex.isFreeOnHomepage })
                          }
                          className="text-xs font-bold text-blue-700 hover:underline cursor-pointer"
                        >
                          {ex.isFreeOnHomepage ? 'Free තත්වයෙන් ඉවත් කරන්න' : 'Homepage එකේ Free කරන්න'}
                        </button>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              isOmr ? handleOpenEditOmrExam(ex) : handleOpenEditExam(ex)
                            }
                            className="px-3 py-1.5 rounded-lg bg-blue-50 text-[#092B63] hover:bg-blue-100 border border-blue-200 font-bold text-xs flex items-center gap-1 transition-colors cursor-pointer"
                            title="Edit Exam"
                          >
                            <Edit className="w-3.5 h-3.5" />
                            <span>සංස්කරණය (Edit)</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => deleteExam(ex.id)}
                            className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                            title="Delete Exam"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
            </div>

            {exams.filter((ex) =>
              examSectionTab === 'omr' ? ex.examMode === 'omr' : true
            ).length === 0 && (
              <div className="p-8 rounded-2xl border border-dashed border-slate-300 bg-slate-50 text-center text-xs text-slate-500">
                තවමත් OMR PDF විභාගයක් නිර්මාණය කර නොමැත. ඉහත <strong>"නව OMR Exam එකක් සාදන්න"</strong> බොත්තම ඔබා පළමු OMR පත්‍රය එක් කරන්න.
              </div>
            )}
          </div>
        )}

        {/* TAB 4: DICTIONARY & CATEGORIES MANAGEMENT */}
        {activeTab === 'dictionary' && (
          <div className="space-y-6">
            
            {/* Category Management Sub-Section */}
            <div className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-6 lg:p-8 space-y-4 shadow-sm">
              <div className="border-b border-slate-100 pb-3">
                <h3 className="text-base sm:text-lg font-black text-slate-900 flex items-center gap-2">
                  <Tag className="w-5 h-5 text-amber-600 shrink-0" />
                  <span>ඩික්ෂනරි කාණ්ඩ කළමනාකරණය (Categories Management)</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  මෙහි ඇතුළත් කරන කාණ්ඩ නව වචන ඇතුළත් කිරීමේදී Category Dropdown එකේ සෘජුවම පෙන්වයි.
                </p>
              </div>

              {/* Add Category Form */}
              <form onSubmit={handleAddCategorySubmit} className="flex flex-col sm:flex-row gap-2 max-w-md">
                <input
                  type="text"
                  required
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  placeholder="උදා: ඉලෙක්ට්‍රොනික්ස් (Electronics)"
                  className="w-full flex-1 px-3.5 py-2 text-xs rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#092B63]/20"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#092B63] hover:bg-[#164B9B] shadow-2xs shrink-0"
                >
                  කාණ්ඩය එක් කරන්න
                </button>
              </form>

              {/* Categories Pills List */}
              <div className="flex flex-wrap gap-2 pt-2">
                {dictionaryCategories.map((cat) => (
                  <div
                    key={cat}
                    className="inline-flex items-center gap-1.5 bg-slate-100 text-slate-800 text-xs font-semibold px-3 py-1.5 rounded-xl border border-slate-200"
                  >
                    <span>{cat}</span>
                    <button
                      type="button"
                      onClick={() => deleteDictionaryCategory(cat)}
                      className="text-slate-500 hover:text-red-600 p-0.5 rounded cursor-pointer"
                      title="කාණ්ඩය ඉවත් කරන්න"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Dictionary Words List */}
            <div className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-6 lg:p-8 space-y-6 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
                <div>
                  <h3 className="text-base sm:text-lg font-black text-slate-900">
                    ඩික්ෂනරිය කළමනාකරණය (Korean – Sinhala – English) ({filteredAdminDictWords.length})
                  </h3>
                  <p className="text-xs text-slate-500">නව වචන ඇතුළත් කිරීම, සිංහල හා ඉංග්‍රීසි තේරුම් සංශෝධනය කිරීම හෝ ඉවත් කිරීම</p>
                </div>
                <button
                  onClick={handleOpenAddDict}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-[#092B63] hover:bg-[#164B9B] transition-colors flex items-center gap-1.5 shadow-2xs"
                >
                  <Plus className="w-4 h-4" />
                  <span>නව වචනයක් ඇතුළත් කරන්න</span>
                </button>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={dictSearchTerm}
                    onChange={(e) => {
                      setDictSearchTerm(e.target.value);
                      setDictVisibleLimit(60);
                    }}
                    placeholder="කොරියානු, සිංහල හෝ ඉංග්‍රීසි වචනයෙන් සොයන්න..."
                    className="w-full pl-9 pr-3.5 py-2 text-xs rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#092B63]/20"
                  />
                </div>
                <select
                  value={dictFilterCategory}
                  onChange={(e) => {
                    setDictFilterCategory(e.target.value);
                    setDictVisibleLimit(60);
                  }}
                  className="px-3 py-2 text-xs font-semibold rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#092B63]/20"
                >
                  <option value="all">සියලුම කාණ්ඩ ({dictionaryWords.length})</option>
                  {dictionaryCategories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {filteredAdminDictWords.slice(0, dictVisibleLimit).map((w) => (
                  <div
                    key={w.id}
                    className="p-4 rounded-xl border border-slate-200 flex items-start justify-between gap-3 text-xs hover:border-slate-300 transition-colors"
                  >
                    <div className="space-y-1">
                      <div className="text-base font-black text-slate-900">{w.korean}</div>
                      <div className="text-[11px] font-mono text-blue-700">[{w.pronunciation}]</div>
                      <div className="font-bold text-slate-800">{w.sinhala}</div>
                      {w.english && (
                        <div className="text-[11px] text-slate-500 font-semibold italic">
                          En: {w.english}
                        </div>
                      )}
                      <div className="text-[10px] text-slate-500">{w.category}</div>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleOpenEditDict(w)}
                        className="p-1.5 text-slate-500 hover:text-blue-700 cursor-pointer"
                        title="Edit"
                      >
                        <Edit className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteDictionaryWord(w.id)}
                        className="p-1.5 text-slate-500 hover:text-red-700 cursor-pointer"
                        title="Delete"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {filteredAdminDictWords.length > dictVisibleLimit && (
                <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setDictVisibleLimit((prev) => prev + 60)}
                    className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-[#092B63] hover:bg-[#164B9B] cursor-pointer"
                  >
                    තව වචන පෙන්වන්න (+{Math.min(60, filteredAdminDictWords.length - dictVisibleLimit)} / ඉතිරි {filteredAdminDictWords.length - dictVisibleLimit})
                  </button>
                  <button
                    type="button"
                    onClick={() => setDictVisibleLimit(filteredAdminDictWords.length)}
                    className="px-4 py-2 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 cursor-pointer"
                  >
                    සියල්ල පෙන්වන්න ({filteredAdminDictWords.length})
                  </button>
                </div>
              )}
            </div>

          </div>
        )}

        {/* TAB 4B: STUDY RESOURCES (PDF + EMBEDDED AUDIO + SECTION ACCESS CHECKBOXES) */}
        {activeTab === 'resources' && (
          <div className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-6 lg:p-8 space-y-6 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-base sm:text-lg font-black text-slate-900">
                  PDF පොත් සහ ශබ්ද පට කළමනාකරණය ({studyResources.length})
                </h3>
                <p className="text-xs text-slate-500">
                  මුල් පිටුවට (Homepage) හා තෝරාගත් පැකේජ වලට PDF පොත් සහ වෙබ් අඩවිය තුළම Play කළ හැකි Audio/Sound ලින්ක් එකතු කරන්න.
                </p>
              </div>
              <button
                type="button"
                onClick={handleOpenAddResource}
                className="w-full sm:w-auto justify-center px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-[#092B63] hover:bg-[#164B9B] shadow-xs flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>නව PDF සහ ශබ්ද පටයක් එක් කරන්න</span>
              </button>
            </div>

            <div className="space-y-4">
              {studyResources.map((res) => (
                <div
                  key={res.id}
                  className={`p-4 sm:p-5 rounded-2xl border transition-colors space-y-4 min-w-0 ${
                    res.isActive
                      ? 'bg-slate-50/60 border-slate-200'
                      : 'bg-slate-100/70 border-slate-200 opacity-75'
                  }`}
                >
                  <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                    <div className="space-y-1.5 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-extrabold text-slate-900 text-sm">{res.title}</span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-50 text-indigo-800 border border-indigo-200">
                          {inferStudyResourceCategory(res)}
                        </span>
                        {res.fileSize && (
                          <span className="text-[11px] font-bold text-slate-500">
                            · {res.fileSize}
                          </span>
                        )}
                        <span
                          className={`text-[10px] font-black px-2 py-0.5 rounded uppercase ${
                            res.isActive
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          {res.isActive ? 'Active' : 'Hidden'}
                        </span>
                      </div>

                      {res.koreanTitle && (
                        <div className="text-xs font-semibold text-[#092B63]">{res.koreanTitle}</div>
                      )}
                      {res.descriptionSinhala && (
                        <p className="text-xs text-slate-600">{res.descriptionSinhala}</p>
                      )}

                      <div className="text-[11px] text-slate-500 truncate font-mono">
                        PDF: {res.pdfUrl}
                      </div>

                      {/* Access Permissions Summary */}
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <span className="text-[11px] font-bold text-slate-600 mr-1">
                          ප්‍රවේශය ඇති කොටස්:
                        </span>
                        {res.showOnHomepage && (
                          <span className="text-[10px] font-bold bg-blue-50 text-[#092B63] border border-blue-200 px-2 py-0.5 rounded">
                            ✓ Homepage Free
                          </span>
                        )}
                        {res.allowedTiers.map((t) => (
                          <span
                            key={t}
                            className="text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 px-2 py-0.5 rounded uppercase"
                          >
                            ✓ {t}
                          </span>
                        ))}
                        {!res.showOnHomepage && res.allowedTiers.length === 0 && (
                          <span className="text-[10px] font-bold text-red-600">
                            කිසිදු කොටසක් තෝරා නැත
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => toggleStudyResourceActive(res.id)}
                        className="px-3 py-1.5 rounded-lg text-xs font-bold border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 cursor-pointer"
                      >
                        {res.isActive ? 'සඟවන්න (Hide)' : 'සක්‍රිය කරන්න'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenEditResource(res)}
                        className="p-2 text-slate-500 hover:text-blue-700 hover:bg-blue-50 rounded-lg border border-slate-200 bg-white cursor-pointer"
                        title="සංශෝධනය කරන්න (Edit)"
                      >
                        <Edit className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteStudyResource(res.id)}
                        className="p-2 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-lg border border-slate-200 bg-white cursor-pointer"
                        title="ඉවත් කරන්න (Delete)"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {res.audioUrl && (
                    <EmbeddedAudioPlayer
                      audioUrl={res.audioUrl}
                      title={res.audioTitle || `${res.title} — ශබ්ද පටය`}
                      duration={res.audioDuration}
                      compact
                    />
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 4C: 60-LESSON VIDEO PACKAGES MANAGER */}
        {activeTab === 'videos' && (
          <div className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-6 lg:p-8 space-y-6 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-base sm:text-lg font-black text-slate-900">
                  සම්පූර්ණ වීඩියෝ පාඨමාලා කළමනාකරණය ({videoPackages.length})
                </h3>
                <p className="text-xs text-slate-500">
                  Google Drive Folder හෝ ZIP ලින්ක් එක හරහා සම්පූර්ණ වීඩියෝ පාඨමාලා එක් කර, එය දර්ශනය විය යුතු පැකේජ තෝරන්න. (සිසුන් ලොගින් වූ විට තෝරාගත් පැකේජ හිමි සිසුන්ට පමණක් දර්ශනය වේ.)
                </p>
              </div>
              <button
                type="button"
                onClick={handleOpenAddVideoPackage}
                className="w-full sm:w-auto justify-center px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-[#092B63] hover:bg-[#164B9B] shadow-xs flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>නව වීඩියෝ පැකේජයක් එක් කරන්න</span>
              </button>
            </div>

            {videoPackages.length === 0 ? (
              <div className="p-8 rounded-2xl bg-slate-50 border border-dashed border-slate-300 text-center space-y-2">
                <Video className="w-8 h-8 text-slate-500 mx-auto" />
                <div className="text-xs font-bold text-slate-600">
                  තවමත් වීඩියෝ පැකේජ කිසිවක් එක් කර නොමැත. ඉහත බොත්තමෙන් Google Drive වීඩියෝ ලින්ක් එක එක් කරන්න.
                </div>
              </div>
            ) : (
              <div className="space-y-5">
                {videoPackages.map((vp) => (
                  <div
                    key={vp.id}
                    className={`p-4 sm:p-5 rounded-2xl border transition-colors space-y-4 min-w-0 ${
                      vp.isActive
                        ? 'bg-slate-50/60 border-slate-200'
                        : 'bg-slate-100/70 border-slate-200 opacity-75'
                    }`}
                  >
                    <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                      <div className="space-y-1.5 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-extrabold text-slate-900 text-sm">{vp.title}</span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-50 text-indigo-800 border border-indigo-200">
                            {vp.totalLessons || 60} Lessons
                          </span>
                          <span
                            className={`text-[10px] font-black px-2 py-0.5 rounded uppercase ${
                              vp.isActive
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-slate-200 text-slate-600'
                            }`}
                          >
                            {vp.isActive ? 'Active' : 'Hidden'}
                          </span>
                        </div>
                        {vp.koreanTitle && (
                          <div className="text-xs font-semibold text-[#092B63]">{vp.koreanTitle}</div>
                        )}
                        {vp.descriptionSinhala && (
                          <p className="text-xs text-slate-600">{vp.descriptionSinhala}</p>
                        )}
                        <div className="text-[11px] text-slate-500 truncate font-mono">
                          Drive Link: {vp.videoSourceUrl}
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 pt-1">
                          <span className="text-[11px] font-bold text-slate-600 mr-1">
                            පෙන්වන පැකේජ (Allowed Student Tiers):
                          </span>
                          {vp.allowedTiers.map((t) => (
                            <span
                              key={t}
                              className="text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 px-2 py-0.5 rounded uppercase"
                            >
                              ✓ {t}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => toggleVideoPackageActive(vp.id)}
                          className="px-3 py-1.5 rounded-lg text-xs font-bold border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 cursor-pointer"
                        >
                          {vp.isActive ? 'සඟවන්න (Hide)' : 'සක්‍රිය කරන්න'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenEditVideoPackage(vp)}
                          className="p-2 text-slate-500 hover:text-blue-700 hover:bg-blue-50 rounded-lg border border-slate-200 bg-white cursor-pointer"
                          title="සංශෝධනය කරන්න (Edit)"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteVideoPackage(vp.id)}
                          className="p-2 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-lg border border-slate-200 bg-white cursor-pointer"
                          title="ඉවත් කරන්න (Delete)"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <SingleVideoPackageViewer pkg={vp} compact />
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 5: REGISTERED STUDENTS MANAGEMENT */}
        {activeTab === 'students' && (
          <div className="space-y-6">
            {/* Instant Student Search Bar */}
            <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-4 shadow-xs flex flex-col lg:flex-row lg:items-center gap-3">
              <div className="relative flex-1 min-w-0">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={studentSearchQuery}
                  onChange={(e) => setStudentSearchQuery(e.target.value)}
                  placeholder="නම, NIC / Username, WhatsApp, Email හෝ පැකේජය අනුව සිසුන් සොයන්න..."
                  className="w-full pl-10 pr-9 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-blue-500 outline-none text-xs font-medium text-slate-900"
                />
                {studentSearchQuery && (
                  <button
                    type="button"
                    onClick={() => setStudentSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 cursor-pointer"
                    aria-label="Clear student search"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                {(
                  [
                    { id: 'all', label: `සියල්ල (${users.length})` },
                    { id: 'pending', label: `Pending (${pendingActivationStudents.length})` },
                    { id: 'active', label: `Active (${activatedStudentAccounts.length})` },
                    { id: 'whatsapp_unsent', label: `WA යවන්න (${totalUnsentWhatsAppStudentsCount})` },
                    { id: 'whatsapp_sent', label: `WA Sent (${totalSentWhatsAppStudentsCount})` },
                  ] as const
                ).map((pill) => (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => setStudentActivationFilter(pill.id)}
                    className={`px-2.5 py-1.5 rounded-lg border transition-colors cursor-pointer ${
                      studentActivationFilter === pill.id
                        ? 'bg-[#092B63] text-white border-[#092B63]'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {pill.label}
                  </button>
                ))}
              </div>
            </div>

            {/* 1. Pending Free Accounts Activation Queue */}
            <div className="bg-white rounded-3xl border border-amber-300 p-4 sm:p-6 lg:p-8 space-y-4 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-amber-100 pb-4">
                <div>
                  <h3 className="text-base sm:text-lg font-black text-slate-900 flex flex-wrap items-center gap-2">
                    <UserPlus className="w-5 h-5 text-amber-600" />
                    <span>අනුමැතිය බලාපොරොත්තු වන නව ගිණුම් (Pending Free Activation)</span>
                    <span className="text-xs bg-amber-100 text-amber-900 border border-amber-300 px-2.5 py-0.5 rounded-md font-black tabular-nums">
                      {pendingActivationStudents.length} Pending
                    </span>
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    ලියාපදිංචි වූ Free පැකේජ සිසුන්ගේ ගිණුම් Activate කළ වහාම ඔවුන්ගේ Dashboard සක්‍රිය වී පහත WhatsApp Dispatch ලැයිස්තුවට එක්වේ.
                  </p>
                </div>
              </div>

              {pendingActivationStudents.filter(matchesStudentSearch).length === 0 ? (
                <div className="text-center py-6 text-slate-500 text-xs bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                  <CheckCheck className="w-6 h-6 text-emerald-500 mx-auto mb-1 opacity-70" />
                  {normalizedStudentSearch
                    ? 'ඔබ සෙවූ පදයට ගැලපෙන Pending ගිණුම් නොමැත.'
                    : 'මෙම අවස්ථාවේ අනුමැතිය බලාපොරොත්තු වන Free ගිණුම් නොමැත.'}
                </div>
              ) : (
                <div className="space-y-3">
                  {pendingActivationStudents.filter(matchesStudentSearch).map((u, idx) => {
                    const isActivating = activatingStudentId === u.id;
                    return (
                      <div
                        key={`pending-free-${u.id}`}
                        className="p-4 rounded-2xl border border-amber-200 bg-amber-50/40 flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs"
                      >
                        <div className="space-y-1.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[10px] font-black bg-amber-200 text-amber-950 px-2 py-0.5 rounded-md tabular-nums">
                              #{idx + 1}
                            </span>
                            <span className="font-black text-slate-900 text-sm">{u.name}</span>
                            <span className="text-[10px] font-black uppercase bg-slate-200 text-slate-800 px-2 py-0.5 rounded">
                              {u.packageTier} Package
                            </span>
                            <span className="text-[10px] font-black uppercase bg-amber-100 text-amber-900 border border-amber-300 px-2 py-0.5 rounded">
                              Pending Approval
                            </span>
                          </div>
                          <div className="text-slate-600 flex flex-wrap gap-x-4 gap-y-1">
                            <span>
                              Username: <strong className="font-mono text-blue-900">{u.username || u.whatsapp}</strong>
                            </span>
                            <span>
                              WhatsApp: <strong className="font-mono text-emerald-700">{u.whatsapp}</strong>
                            </span>
                            {u.email && <span className="break-all">Email: {u.email}</span>}
                            {u.createdAt && (
                              <span>ලියාපදිංචි වේලාව: {new Date(u.createdAt).toLocaleString()}</span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0 flex-wrap">
                          <button
                            type="button"
                            disabled={isActivating}
                            onClick={() => void handleQuickActivateStudent(u.id, true)}
                            className="px-4 py-2 rounded-xl text-xs font-extrabold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 transition-colors flex items-center gap-1.5 shadow-2xs cursor-pointer"
                          >
                            <CheckCircle className="w-4 h-4" />
                            <span>{isActivating ? 'සක්‍රිය වෙමින්...' : 'ගිණුම සක්‍රිය කරන්න (Activate)'}</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {justActivatedWhatsApp && justActivatedWhatsApp.kind === 'student' && (
                <div className="p-4 rounded-2xl border-2 border-emerald-400 bg-emerald-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="text-xs sm:text-sm font-black text-emerald-950">
                      ✅ {justActivatedWhatsApp.name} සිසුවාගේ ගිණුම සක්‍රිය කරන ලදී!
                    </div>
                    <p className="text-[11px] text-emerald-900">
                      පහත බොත්තම ඔබා Admin ගේ WhatsApp Business ඇප් එකෙන් සෘජුවම පණිවිඩය යවන්න.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <a
                      href={formatWhatsAppDirectUrl(
                        justActivatedWhatsApp.phone,
                        justActivatedWhatsApp.message
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => {
                        void handleToggleStudentWhatsAppSent(justActivatedWhatsApp.id, true);
                        openWhatsAppBusinessDirect(
                          justActivatedWhatsApp.phone,
                          justActivatedWhatsApp.message,
                          e
                        );
                        setJustActivatedWhatsApp(null);
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-xs transition-colors"
                    >
                      <MessageSquare className="w-4 h-4" />
                      <span>WhatsApp Business වෙත යවන්න</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => setJustActivatedWhatsApp(null)}
                      className="px-3 py-2 rounded-xl bg-white border border-emerald-200 text-emerald-900 text-xs font-bold cursor-pointer"
                    >
                      වසන්න
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* 2. Unified All-Account WhatsApp Credentials Dispatch (Free, Bank, QR & PayHere) */}
            <div className="bg-white rounded-3xl border border-emerald-200 p-4 sm:p-6 lg:p-8 space-y-6 shadow-sm">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <h3 className="text-base sm:text-lg font-black text-slate-900 flex flex-wrap items-center gap-2">
                    <MessageSquare className="w-5 h-5 text-emerald-600" />
                    <span>සියලුම සක්‍රිය ගිණුම් — WhatsApp Login තොරතුරු යැවීම</span>
                    <span className="text-[11px] bg-emerald-100 text-emerald-800 px-2.5 py-0.5 rounded-md font-extrabold">
                      Free · Bank · QR · PayHere
                    </span>
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    සක්‍රිය කළ සියලුම සිසුන්ගේ Username සහ Password WhatsApp හරහා යවන්න. WhatsApp බොත්තම ක්ලික් කළ වහාම එම ගිණුම "WhatsApp සෙන්ඩ් කළ ගිණුම්" ලැයිස්තුවට ස්වයංක්‍රීයව ගමන් කරයි.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                  <span className="bg-amber-50 text-amber-800 border border-amber-200 px-2.5 py-1 rounded-xl tabular-nums">
                    යවන්න ඇති: <strong>{totalUnsentWhatsAppStudentsCount}</strong>
                  </span>
                  <span className="bg-emerald-50 text-emerald-800 border border-emerald-200 px-2.5 py-1 rounded-xl tabular-nums">
                    WhatsApp Sent: <strong>{totalSentWhatsAppStudentsCount}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowWhatsAppSqlBox((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 font-bold cursor-pointer transition-colors"
                  >
                    <Database className="w-3.5 h-3.5 text-[#092B63]" />
                    <span>{showWhatsAppSqlBox ? 'SQL වසන්න' : 'Supabase SQL'}</span>
                  </button>
                </div>
              </div>

              {showWhatsAppSqlBox && (
                <div className="rounded-2xl border border-slate-200 bg-slate-900 text-slate-100 p-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-amber-300">
                      Supabase SQL Editor හි Run කළ යුතු SQL කේතය (Live WhatsApp Sent Sync):
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        void handleCopyAdminCredential(
                          'wa-sync-sql',
                          `ALTER TABLE public.students\n  ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT false,\n  ADD COLUMN IF NOT EXISTS approval_status TEXT DEFAULT 'pending',\n  ADD COLUMN IF NOT EXISTS activated_at TIMESTAMPTZ,\n  ADD COLUMN IF NOT EXISTS whatsapp_sent_at TIMESTAMPTZ,\n  ADD COLUMN IF NOT EXISTS whatsapp_sent_by TEXT;\n\nALTER TABLE public.payment_orders\n  ADD COLUMN IF NOT EXISTS student_id TEXT,\n  ADD COLUMN IF NOT EXISTS credentials_sent_at TIMESTAMPTZ,\n  ADD COLUMN IF NOT EXISTS credentials_sent_by TEXT;\n\nCREATE INDEX IF NOT EXISTS idx_students_whatsapp_sent_at ON public.students (whatsapp_sent_at);\nCREATE INDEX IF NOT EXISTS idx_payment_orders_student_id ON public.payment_orders (student_id);\n\nUPDATE public.payment_orders po\nSET student_id = s.id\nFROM public.students s\nWHERE po.student_id IS NULL\n  AND (\n    (po.assigned_username IS NOT NULL AND LOWER(TRIM(po.assigned_username)) = LOWER(TRIM(s.username)))\n    OR (po.whatsapp IS NOT NULL AND REGEXP_REPLACE(po.whatsapp, '\\D', '', 'g') = REGEXP_REPLACE(s.whatsapp, '\\D', '', 'g'))\n    OR (po.email IS NOT NULL AND LOWER(TRIM(po.email)) = LOWER(TRIM(s.email)))\n  );\n\nUPDATE public.students s\nSET\n  whatsapp_sent_at = po.credentials_sent_at,\n  whatsapp_sent_by = COALESCE(po.credentials_sent_by, 'admin')\nFROM public.payment_orders po\nWHERE s.whatsapp_sent_at IS NULL\n  AND po.status = 'approved'\n  AND po.credentials_sent_at IS NOT NULL\n  AND (\n    po.student_id = s.id\n    OR (po.assigned_username IS NOT NULL AND LOWER(TRIM(po.assigned_username)) = LOWER(TRIM(s.username)))\n  );\n\nNOTIFY pgrst, 'reload schema';`
                        )
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-black cursor-pointer"
                    >
                      {copiedAdminCred === 'wa-sync-sql' ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Copied!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy SQL</span>
                        </>
                      )}
                    </button>
                  </div>
                  <pre className="text-[11px] font-mono text-emerald-300 overflow-x-auto whitespace-pre leading-relaxed">
{`ALTER TABLE public.students
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS approval_status TEXT DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS activated_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS whatsapp_sent_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS whatsapp_sent_by TEXT;

ALTER TABLE public.payment_orders
  ADD COLUMN IF NOT EXISTS student_id TEXT,
  ADD COLUMN IF NOT EXISTS credentials_sent_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS credentials_sent_by TEXT;

CREATE INDEX IF NOT EXISTS idx_students_whatsapp_sent_at ON public.students (whatsapp_sent_at);
CREATE INDEX IF NOT EXISTS idx_payment_orders_student_id ON public.payment_orders (student_id);

UPDATE public.payment_orders po
SET student_id = s.id
FROM public.students s
WHERE po.student_id IS NULL
  AND (
    (po.assigned_username IS NOT NULL AND LOWER(TRIM(po.assigned_username)) = LOWER(TRIM(s.username)))
    OR (po.whatsapp IS NOT NULL AND REGEXP_REPLACE(po.whatsapp, '\\D', '', 'g') = REGEXP_REPLACE(s.whatsapp, '\\D', '', 'g'))
    OR (po.email IS NOT NULL AND LOWER(TRIM(po.email)) = LOWER(TRIM(s.email)))
  );

UPDATE public.students s
SET
  whatsapp_sent_at = po.credentials_sent_at,
  whatsapp_sent_by = COALESCE(po.credentials_sent_by, 'admin')
FROM public.payment_orders po
WHERE s.whatsapp_sent_at IS NULL
  AND po.status = 'approved'
  AND po.credentials_sent_at IS NOT NULL
  AND (
    po.student_id = s.id
    OR (po.assigned_username IS NOT NULL AND LOWER(TRIM(po.assigned_username)) = LOWER(TRIM(s.username)))
  );

NOTIFY pgrst, 'reload schema';`}
                  </pre>
                </div>
              )}

              {/* Section A: 1. නව ගිණුම් (WhatsApp යැවීමට ඇති) */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 bg-amber-50/80 border border-amber-200 rounded-2xl px-4 py-2.5">
                  <div className="flex items-center gap-2">
                    <Send className="w-4 h-4 text-amber-700" />
                    <h4 className="text-sm font-black text-amber-950">
                      1. නව ගිණුම් (WhatsApp යැවීමට ඇති)
                    </h4>
                  </div>
                  <span className="text-xs font-extrabold bg-amber-200 text-amber-950 px-2.5 py-0.5 rounded-md tabular-nums">
                    {allUnsentWhatsAppStudents.length} දෙනෙක්
                  </span>
                </div>

                {allUnsentWhatsAppStudents.length === 0 ? (
                  <div className="text-center py-6 text-slate-500 text-xs bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                    <CheckCheck className="w-6 h-6 text-emerald-500 mx-auto mb-1 opacity-70" />
                    WhatsApp මගින් Login තොරතුරු යැවීමට ඉතිරි සක්‍රිය ගිණුම් නොමැත.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {allUnsentWhatsAppStudents.map((u, idx) => {
                      const credUsername = u.username || u.whatsapp || u.email;
                      const initialPw = u.whatsapp || credUsername;
                      const latestOrd = getLatestApprovedOrderForStudent(u);
                      const isDispatchBusy = dispatchBusyStudentId === u.id;
                      const waUrl = formatWhatsAppDirectUrl(
                        u.whatsapp,
                        buildUnifiedStudentWhatsAppMessage(u)
                      );

                      return (
                        <div
                          key={`wa-unsent-${u.id}`}
                          className="p-4 sm:p-5 rounded-2xl border border-amber-200 bg-amber-50/30 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs"
                        >
                          <div className="space-y-2 flex-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-[10px] font-black bg-amber-200 text-amber-950 px-2 py-0.5 rounded-md tabular-nums">
                                #{idx + 1}
                              </span>
                              <span className="font-black text-slate-900 text-sm">{u.name}</span>
                              <span className="text-[10px] font-extrabold uppercase bg-blue-100 text-blue-900 px-2 py-0.5 rounded">
                                {u.packageTier} Package
                              </span>
                              {latestOrd ? (
                                <span className="text-[10px] font-bold uppercase bg-indigo-100 text-indigo-800 px-2 py-0.5 rounded">
                                  {latestOrd.paymentMethod === 'payhere'
                                    ? 'PayHere'
                                    : latestOrd.paymentMethod === 'qr'
                                    ? 'LankaQR'
                                    : 'Bank Transfer'}
                                </span>
                              ) : (
                                <span className="text-[10px] font-bold uppercase bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded">
                                  Free / Manual Active
                                </span>
                              )}
                            </div>

                            <div className="text-slate-600 flex flex-wrap gap-x-4 gap-y-1">
                              <span>
                                WhatsApp: <strong className="font-mono text-emerald-700">{u.whatsapp}</strong>
                              </span>
                              {(u.activatedAt || u.createdAt) && (
                                <span>
                                  සක්‍රිය/ලියාපදිංචි වේලාව:{' '}
                                  <strong>{new Date(u.activatedAt || u.createdAt || '').toLocaleString()}</strong>
                                </span>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-2 pt-0.5">
                              <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-xl px-2.5 py-1.5">
                                <KeyRound className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                                <span className="text-slate-500 font-semibold">Username:</span>
                                <code className="font-mono font-black text-slate-900">{credUsername}</code>
                                <button
                                  type="button"
                                  onClick={() => void handleCopyAdminCredential(`stu-u-${u.id}`, credUsername)}
                                  className="ml-1 inline-flex items-center gap-1 text-[10px] font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 px-1.5 py-0.5 rounded cursor-pointer"
                                >
                                  {copiedAdminCred === `stu-u-${u.id}` ? (
                                    <Check className="w-3 h-3 text-emerald-600" />
                                  ) : (
                                    <Copy className="w-3 h-3" />
                                  )}
                                  <span>{copiedAdminCred === `stu-u-${u.id}` ? 'Copied' : 'Copy'}</span>
                                </button>
                              </div>

                              <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-xl px-2.5 py-1.5">
                                <Lock className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                <span className="text-slate-500 font-semibold">Password:</span>
                                <code className="font-mono font-black text-slate-900">{initialPw}</code>
                                <button
                                  type="button"
                                  onClick={() => void handleCopyAdminCredential(`stu-p-${u.id}`, initialPw)}
                                  className="ml-1 inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 px-1.5 py-0.5 rounded cursor-pointer"
                                >
                                  {copiedAdminCred === `stu-p-${u.id}` ? (
                                    <Check className="w-3 h-3 text-emerald-600" />
                                  ) : (
                                    <Copy className="w-3 h-3" />
                                  )}
                                  <span>{copiedAdminCred === `stu-p-${u.id}` ? 'Copied' : 'Copy'}</span>
                                </button>
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <a
                              href={waUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => {
                                void handleToggleStudentWhatsAppSent(u.id, true);
                                openWhatsAppBusinessDirect(
                                  u.whatsapp,
                                  buildUnifiedStudentWhatsAppMessage(u),
                                  e
                                );
                              }}
                              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-xs transition-colors"
                            >
                              <MessageSquare className="w-4 h-4" />
                              <span>WhatsApp Business වෙත යවන්න</span>
                            </a>
                            <button
                              type="button"
                              disabled={isDispatchBusy}
                              onClick={() => void handleToggleStudentWhatsAppSent(u.id, true)}
                              className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-white hover:bg-emerald-50 text-emerald-800 border border-emerald-300 text-xs font-bold disabled:opacity-60 transition-colors cursor-pointer"
                            >
                              <CheckCircle className="w-4 h-4" />
                              <span>{isDispatchBusy ? 'සුරකිමින්...' : 'Sent ලෙස සලකුණු කරන්න'}</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Section B: 2. WhatsApp සෙන්ඩ් කළ ගිණුම් (WhatsApp Sent) */}
              <div className="space-y-3 pt-2 border-t border-slate-100">
                <div className="flex flex-wrap items-center justify-between gap-2 bg-emerald-50/80 border border-emerald-200 rounded-2xl px-4 py-2.5">
                  <div className="flex items-center gap-2">
                    <CheckCheck className="w-4 h-4 text-emerald-700" />
                    <h4 className="text-sm font-black text-emerald-950">
                      2. WhatsApp සෙන්ඩ් කළ ගිණුම් (WhatsApp Sent)
                    </h4>
                  </div>
                  <span className="text-xs font-extrabold bg-emerald-200 text-emerald-950 px-2.5 py-0.5 rounded-md tabular-nums">
                    {allSentWhatsAppStudents.length} දෙනෙක්
                  </span>
                </div>

                {allSentWhatsAppStudents.length === 0 ? (
                  <div className="text-center py-6 text-slate-500 text-xs bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                    තවම WhatsApp හරහා Login තොරතුරු යැවූ සිසුන් නොමැත.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {allSentWhatsAppStudents.map((u) => {
                      const credUsername = u.username || u.whatsapp || u.email;
                      const isDispatchBusy = dispatchBusyStudentId === u.id;
                      const waUrl = formatWhatsAppDirectUrl(
                        u.whatsapp,
                        buildUnifiedStudentWhatsAppMessage(u)
                      );

                      return (
                        <div
                          key={`wa-sent-${u.id}`}
                          className="p-4 rounded-2xl border border-emerald-200 bg-emerald-50/25 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs"
                        >
                          <div className="space-y-1 flex-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-black text-slate-900 text-sm">{u.name}</span>
                              <span className="text-[10px] font-extrabold uppercase bg-blue-100 text-blue-900 px-2 py-0.5 rounded">
                                {u.packageTier}
                              </span>
                              <span className="text-[11px] font-mono font-bold text-emerald-800 bg-white border border-emerald-200 px-2 py-0.5 rounded">
                                Username: {credUsername}
                              </span>
                            </div>
                            <div className="text-slate-600 flex flex-wrap items-center gap-x-4 gap-y-1">
                              <span>
                                WhatsApp: <strong className="font-mono">{u.whatsapp}</strong>
                              </span>
                              {u.whatsappSentAt && (
                                <span className="inline-flex items-center gap-1 text-emerald-800 font-bold">
                                  <CheckCircle className="w-3.5 h-3.5" />
                                  යැවූ වේලාව: {new Date(u.whatsappSentAt).toLocaleString()}
                                  {u.whatsappSentBy ? ` (${u.whatsappSentBy})` : ''}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <a
                              href={waUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) =>
                                openWhatsAppBusinessDirect(
                                  u.whatsapp,
                                  buildUnifiedStudentWhatsAppMessage(u),
                                  e
                                )
                              }
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-100 hover:bg-emerald-200 text-emerald-900 border border-emerald-300 font-bold transition-colors"
                            >
                              <MessageSquare className="w-3.5 h-3.5" />
                              <span>නැවත WhatsApp Business යවන්න</span>
                            </a>
                            <button
                              type="button"
                              disabled={isDispatchBusy}
                              onClick={() => void handleToggleStudentWhatsAppSent(u.id, false)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-amber-50 text-amber-800 border border-amber-300 font-bold disabled:opacity-60 transition-colors cursor-pointer"
                            >
                              <Undo2 className="w-3.5 h-3.5" />
                              <span>නව ගිණුම් වෙත ගන්න</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* 3. Full Registered Students Directory */}
            <div className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-6 lg:p-8 space-y-6 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
                <div>
                  <h3 className="text-base sm:text-lg font-black text-slate-900">
                    ලියාපදිංචි සිසුන් කළමනාකරණය ({filteredDirectoryUsers.length} / {users.length})
                  </h3>
                  <p className="text-xs text-slate-500">
                    සිසුන්ගේ දත්ත Edit කිරීම, ගිණුම් Activate/Deactivate කිරීම සහ Manual Package Upgrade කිරීම
                  </p>
                </div>
              </div>

              {filteredDirectoryUsers.length === 0 ? (
                <div className="text-center py-10 text-slate-500 text-xs bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                  ඔබ තෝරාගත් Filter හෝ Search පදයට ගැලපෙන සිසුන් නොමැත.
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredDirectoryUsers.map((u) => {
                    const hasVid = studentHasVideoAccess(u);
                    return (
                    <div
                      key={u.id}
                      className="p-4 sm:p-5 rounded-2xl border border-slate-200 bg-slate-50/50 flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs min-w-0"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-extrabold text-slate-900 text-sm">{u.name}</span>
                          <span className="text-[10px] uppercase font-bold bg-slate-200 text-slate-800 px-2 py-0.5 rounded">
                            {u.role}
                          </span>
                          <span
                            className={`text-[10px] uppercase font-black px-2 py-0.5 rounded ${
                              u.packageTier === 'premium'
                                ? 'bg-amber-100 text-amber-900 border border-amber-300'
                                : u.packageTier === 'gold'
                                ? 'bg-yellow-100 text-yellow-900 border border-yellow-300'
                                : u.packageTier === 'silver'
                                ? 'bg-blue-100 text-blue-900 border border-blue-300'
                                : 'bg-slate-200 text-slate-700'
                            }`}
                          >
                            {u.packageTier} Package
                          </span>
                          <span
                            className={`text-[10px] uppercase font-black px-2 py-0.5 rounded-md border ${
                              u.isActive === true
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                : 'bg-amber-50 text-amber-900 border-amber-300'
                            }`}
                          >
                            {u.isActive === true ? 'Active' : 'Pending Approval'}
                          </span>
                          {u.role === 'student' && u.isActive === true && (
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${
                                u.whatsappSentAt
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : 'bg-amber-50 text-amber-800 border-amber-200'
                              }`}
                            >
                              {u.whatsappSentAt ? 'WA Sent ✓' : 'WA Pending'}
                            </span>
                          )}
                          {hasVid && (
                            <span className="text-[10px] font-black bg-indigo-100 text-indigo-800 border border-indigo-200 px-2 py-0.5 rounded">
                              Video Course ✓
                            </span>
                          )}
                        </div>

                        <div className="text-slate-600 flex flex-wrap gap-x-4 gap-y-1 mt-1">
                          <span>WhatsApp: <strong>{u.whatsapp}</strong></span>
                          <span className="break-all">Email: {u.email}</span>
                          <span>Username: <strong className="font-mono text-blue-900">{u.username || 'N/A'}</strong></span>
                          <span>
                            වලංගු කාලය:{' '}
                            <strong>
                              {u.packageValidUntil === 'unlimited'
                                ? u.packageTier === 'free'
                                  ? 'Free Plan'
                                  : 'අවුරුදු 2 (2 Years)'
                                : u.packageValidUntil === 'pending'
                                ? 'අනුමැතිය බලාපොරොත්තුවෙන් (Pending)'
                                : u.packageValidUntil === 'expired'
                                ? 'කාලසීමාව අවසන් (Expired)'
                                : u.packageValidUntil || 'N/A'}
                            </strong>
                          </span>
                        </div>

                        <div className="text-[11px] text-slate-500">
                          අද විසඳූ ප්‍රශ්න: {u.dailyQuestionsSolvedToday} · මෙතෙක් කළ මුළු ප්‍රශ්න: {u.totalQuestionsSolved}
                        </div>
                      </div>

                      {/* Actions for Student */}
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {u.role === 'student' && (
                          <button
                            type="button"
                            onClick={() => void handleQuickActivateStudent(u.id, !(u.isActive === true))}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                              u.isActive === true
                                ? 'text-rose-700 bg-rose-50 hover:bg-rose-100 border-rose-200'
                                : 'text-white bg-emerald-600 hover:bg-emerald-700 border-emerald-600'
                            }`}
                          >
                            {u.isActive === true ? 'Deactivate' : 'Activate Account'}
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => grantStudentVideoAccess(u.id, !hasVid)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors flex items-center gap-1 shadow-2xs cursor-pointer ${
                            hasVid
                              ? 'text-emerald-800 bg-emerald-100 hover:bg-emerald-200 border-emerald-300'
                              : 'text-indigo-800 bg-indigo-50 hover:bg-indigo-100 border-indigo-200'
                          }`}
                          title={hasVid ? 'වීඩියෝ පාඨමාලා අවසරය ඉවත් කරන්න' : 'සම්පූර්ණ වීඩියෝ පාඨමාලාව සක්‍රිය කරන්න'}
                        >
                          <Film className="w-3.5 h-3.5" />
                          <span>{hasVid ? 'Videos Active ✓' : 'Unlock Video Course'}</span>
                        </button>

                        <button
                          onClick={() => handleOpenUpgradeStudent(u)}
                          className="px-3 py-1.5 rounded-xl text-xs font-bold text-amber-900 bg-amber-100 hover:bg-amber-200 border border-amber-300 transition-colors flex items-center gap-1 shadow-2xs cursor-pointer"
                        >
                          <Sparkles className="w-3.5 h-3.5 text-amber-700" />
                          <span>පැකේජ් Upgrade</span>
                        </button>

                        <button
                          onClick={() => handleOpenEditStudent(u)}
                          className="p-2 text-slate-600 hover:text-blue-700 hover:bg-blue-50 rounded-lg border border-slate-200 transition-colors cursor-pointer"
                          title="Edit Student Data"
                        >
                          <Edit className="w-4 h-4" />
                        </button>

                        {confirmDeleteStudentId === u.id ? (
                          <div className="flex items-center gap-1 bg-red-50 border border-red-200 rounded-lg px-2 py-1">
                            <button
                              type="button"
                              onClick={() => {
                                deleteStudentUser(u.id);
                                setConfirmDeleteStudentId(null);
                              }}
                              className="text-[11px] font-bold text-red-700 hover:underline px-1 cursor-pointer"
                            >
                              තහවුරු කරන්න
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteStudentId(null)}
                              className="text-[11px] font-semibold text-slate-500 hover:text-slate-700 px-1 cursor-pointer"
                            >
                              නැත
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteStudentId(u.id)}
                            className="p-2 text-slate-600 hover:text-red-700 hover:bg-red-50 rounded-lg border border-slate-200 transition-colors cursor-pointer"
                            title="Delete Student"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 6: BANK ACCOUNTS (OPTION 1), PNG QR PAYMENT METHOD (OPTION 2) & PAYHERE LINKS (OPTION 3) */}
        {activeTab === 'bank' && (
          <div className="space-y-6">
            <div className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-6 lg:p-8 shadow-sm space-y-6">
              {/* Top Title + DB Lock Status */}
              <div className="border-b border-slate-100 pb-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div>
                  <h3 className="text-base sm:text-lg font-black text-slate-900 flex items-center gap-2">
                    <Building className="w-5 h-5 text-[#092B63] shrink-0" />
                    <span>බැංකු ගිණුම්, QR කෝඩ් සහ PayHere Integrations කළමනාකරණය</span>
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    බැංකු ගිණුම් (Bank Transfer), QR කෝඩ් (LankaQR .PNG) සහ PayHere Integrations (Online Gateway & Webhook) මෙතැනින් කළමනාකරණය කරන්න.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-[11px] font-bold ${
                      payhereSecurityActive
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : 'bg-amber-50 border-amber-200 text-amber-800'
                    }`}
                  >
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span>
                      {payhereSecurityActive
                        ? '100% Admin-Locked DB Security සක්‍රියයි'
                        : 'SQL Security Script Run කිරීමට අවශ්‍යයි'}
                    </span>
                  </div>

                  {payhereSecurityActive && (
                    <button
                      type="button"
                      onClick={() => {
                        setUnlockError('');
                        setNeedsAdminPaymentUnlock(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-[11px] font-bold cursor-pointer"
                      title="Admin Payment DB Session Token නැවත තහවුරු කරන්න"
                    >
                      <KeyRound className="w-3.5 h-3.5 text-[#092B63]" />
                      <span>Security Unlock</span>
                    </button>
                  )}
                </div>
              </div>

              {!payhereSecurityActive && (
                <div className="bg-amber-50/80 border border-amber-200 rounded-2xl p-3.5 text-xs text-amber-950 flex items-start gap-2.5">
                  <Lock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <div className="font-extrabold">
                      PayHere & Payment Security Database එකේ සක්‍රිය කරන්න:
                    </div>
                    <p className="text-[11px] text-amber-900 leading-relaxed">
                      Supabase RLS Security Policy සක්‍රිය කළ පසු, Admin හැර වෙනත් කිසිවෙකුට Database එකෙන් Payment Links, Bank Accounts හෝ QR Codes වෙනස් කිරීමට හෝ මැකීමට නොහැකි වේ.
                    </p>
                  </div>
                </div>
              )}

              {/* DATABASE-CONTROLLED PACKAGE PAYMENT METHOD VISIBILITY TOGGLES */}
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-black text-slate-900 flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-[#092B63]" />
                      <span>පැකේජ ගෙවීම් ක්‍රම පාලනය (Active / Hide Payment Options)</span>
                    </h4>
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      මෙහිදී සඟවන (Hide) ඕනෑම ගෙවීම් ක්‍රමයක් සිසුන්ගේ පැකේජ ගෙවීම් පිටුවෙන් සම්පූර්ණයෙන්ම ඉවත් වන අතර එය ඩේටාබේස් එකේ සුරැකේ.
                    </p>
                  </div>
                  <span className="text-[10px] font-black uppercase px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-800 border border-indigo-200 self-start sm:self-center shrink-0">
                    DB Synced · Default: Card Payment
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {(
                    [
                      {
                        key: 'payhere' as const,
                        title: 'Card Payment (PayHere)',
                        desc: 'Visa / Mastercard / Wallets (Default)',
                        icon: CreditCard,
                        activeBorder: 'border-indigo-300 bg-white',
                        iconClass: 'bg-indigo-100 text-indigo-800',
                      },
                      {
                        key: 'bank' as const,
                        title: 'Bank Transfer',
                        desc: 'බැංකු ගිණුම් හා Slip Upload',
                        icon: Building,
                        activeBorder: 'border-blue-300 bg-white',
                        iconClass: 'bg-blue-100 text-[#092B63]',
                      },
                      {
                        key: 'qr' as const,
                        title: 'LankaQR Payment',
                        desc: 'QR කෝඩ් ස්කෑන් ගෙවීම්',
                        icon: QrCode,
                        activeBorder: 'border-emerald-300 bg-white',
                        iconClass: 'bg-emerald-100 text-emerald-800',
                      },
                    ]
                  ).map((item) => {
                    const Icon = item.icon;
                    const isActive = paymentMethodsVisibility[item.key];
                    const activeCount = [
                      paymentMethodsVisibility.payhere,
                      paymentMethodsVisibility.bank,
                      paymentMethodsVisibility.qr,
                    ].filter(Boolean).length;
                    const isLastActive = isActive && activeCount <= 1;
                    const isBusy = togglingPaymentMethod === item.key;

                    return (
                      <div
                        key={item.key}
                        className={`rounded-xl border p-3.5 flex items-center justify-between gap-3 transition-all ${
                          isActive
                            ? item.activeBorder
                            : 'border-slate-200 bg-slate-100/80 opacity-80'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                              isActive ? item.iconClass : 'bg-slate-200 text-slate-500'
                            }`}
                          >
                            <Icon className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="font-extrabold text-xs text-slate-900 truncate">
                              {item.title}
                            </div>
                            <div className="text-[10px] text-slate-500 truncate">{item.desc}</div>
                            <span
                              className={`inline-block mt-1 text-[10px] font-black px-2 py-0.5 rounded-full ${
                                isActive
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-slate-200 text-slate-600'
                              }`}
                            >
                              {isActive ? 'සක්‍රියයි (Active)' : 'සඟවා ඇත (Hidden)'}
                            </span>
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={isBusy || isLastActive}
                          onClick={() => void handleTogglePaymentMethodVisibility(item.key)}
                          title={
                            isLastActive
                              ? 'අවම වශයෙන් එක් ගෙවීම් ක්‍රමයක්වත් සක්‍රියව තිබිය යුතුය'
                              : undefined
                          }
                          className={`px-3 py-1.5 rounded-lg text-[11px] font-extrabold flex items-center gap-1 shrink-0 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                            isActive
                              ? 'bg-slate-100 hover:bg-rose-50 text-slate-700 hover:text-rose-700 border border-slate-300'
                              : 'bg-emerald-700 hover:bg-emerald-800 text-white'
                          }`}
                        >
                          {isBusy ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : isActive ? (
                            <EyeOff className="w-3.5 h-3.5" />
                          ) : (
                            <Eye className="w-3.5 h-3.5" />
                          )}
                          <span>{isActive ? 'සඟවන්න' : 'සක්‍රිය කරන්න'}</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* THREE SEPARATE PAYMENT METHOD OPTIONS SWITCHER */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <button
                  type="button"
                  onClick={() => setBankAdminOption('bank_accounts')}
                  className={`p-4 rounded-2xl border-2 text-left transition-all flex items-center justify-between gap-3 cursor-pointer ${
                    bankAdminOption === 'bank_accounts'
                      ? 'border-[#092B63] bg-blue-50/70 shadow-xs'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        bankAdminOption === 'bank_accounts'
                          ? 'bg-[#092B63] text-white'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      <Building className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[10px] font-black uppercase tracking-wider text-blue-700">
                        Option 01 · Payment Method
                      </div>
                      <div className="font-black text-sm text-slate-900 truncate">
                        බැංකු ගිණුම් (Bank Transfer)
                      </div>
                    </div>
                  </div>
                  <span className="text-xs font-black px-2.5 py-1 rounded-full bg-white border border-slate-200 text-[#092B63] shrink-0">
                    {bankAccounts.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setBankAdminOption('qr_payment')}
                  className={`p-4 rounded-2xl border-2 text-left transition-all flex items-center justify-between gap-3 cursor-pointer ${
                    bankAdminOption === 'qr_payment'
                      ? 'border-emerald-700 bg-emerald-50/70 shadow-xs'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        bankAdminOption === 'qr_payment'
                          ? 'bg-emerald-700 text-white'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      <QrCode className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[10px] font-black uppercase tracking-wider text-emerald-700">
                        Option 02 · Separate Method
                      </div>
                      <div className="font-black text-sm text-slate-900 truncate">
                        QR කෝඩ් (.PNG Upload)
                      </div>
                    </div>
                  </div>
                  <span className="text-xs font-black px-2.5 py-1 rounded-full bg-white border border-slate-200 text-emerald-700 shrink-0">
                    {paymentQrMethods.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setBankAdminOption('payhere_links')}
                  className={`p-4 rounded-2xl border-2 text-left transition-all flex items-center justify-between gap-3 cursor-pointer ${
                    bankAdminOption === 'payhere_links'
                      ? 'border-indigo-700 bg-indigo-50/70 shadow-xs'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        bankAdminOption === 'payhere_links'
                          ? 'bg-indigo-700 text-white'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      <Link2 className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[10px] font-black uppercase tracking-wider text-indigo-700">
                        Option 03 · PayHere Integrations
                      </div>
                      <div className="font-black text-sm text-slate-900 truncate">
                        PayHere Integrations &amp; Webhook
                      </div>
                    </div>
                  </div>
                  <span className="text-xs font-black px-2.5 py-1 rounded-full bg-white border border-slate-200 text-indigo-700 shrink-0">
                    {payhereNotifications.length}
                  </span>
                </button>
              </div>

              {/* OPTION 1: BANK ACCOUNTS + BANK LOGO MANAGEMENT ONLY */}
              {bankAdminOption === 'bank_accounts' && (
                <div className="space-y-5 pt-2">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h4 className="text-sm font-black text-slate-900">
                        බැංකු ගිණුම් ලැයිස්තුව ({bankAccounts.length})
                      </h4>
                      <p className="text-xs text-slate-500">
                        බැංකු ගිණුමේ විස්තර සහ බැංකු ලෝගෝ පමණක් මෙහි එක් කරන්න (Bank Transfer ක්‍රමය සඳහා).
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleOpenAddBank}
                      className="px-4 py-2.5 bg-[#092B63] hover:bg-[#164B9B] text-white text-xs font-bold rounded-xl flex items-center gap-1.5 shadow-xs shrink-0 cursor-pointer"
                    >
                      <Plus className="w-4 h-4 text-amber-300" />
                      <span>නව බැංකු ගිණුමක් එක් කරන්න</span>
                    </button>
                  </div>

                  {/* Add / Edit Bank Account Form (NO QR field inside!) */}
                  {bankFormOpen && (
                    <form
                      onSubmit={handleSaveBankAccount}
                      className="bg-slate-50 border-2 border-[#092B63]/30 rounded-2xl p-5 sm:p-6 space-y-5"
                    >
                      <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                        <h4 className="font-black text-sm text-[#092B63]">
                          {editingBankId ? 'බැංකු ගිණුම සංශෝධනය කරන්න' : 'නව බැංකු ගිණුමක් එක් කරන්න'}
                        </h4>
                        <button
                          type="button"
                          onClick={() => {
                            setBankFormOpen(false);
                            setEditingBankId(null);
                          }}
                          className="p-1 text-slate-600 hover:text-slate-800 cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                        <div>
                          <label className="block font-bold text-slate-700 mb-1">බැංකුවේ නම (Bank Name) *</label>
                          <input
                            type="text"
                            required
                            value={bBankName}
                            onChange={(e) => setBBankName(e.target.value)}
                            placeholder="උදා: Commercial Bank / Bank of Ceylon / Sampath Bank"
                            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white"
                          />
                        </div>

                        <div>
                          <label className="block font-bold text-slate-700 mb-1">ගිණුමේ නම (Account Holder Name) *</label>
                          <input
                            type="text"
                            required
                            value={bAccName}
                            onChange={(e) => setBAccName(e.target.value)}
                            placeholder="ගිණුම් හිමියාගේ නම"
                            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white"
                          />
                        </div>

                        <div>
                          <label className="block font-bold text-slate-700 mb-1">ගිණුම් අංකය (Account Number) *</label>
                          <input
                            type="text"
                            required
                            value={bAccNumber}
                            onChange={(e) => setBAccNumber(e.target.value)}
                            placeholder="උදා: 8010859168"
                            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white font-mono font-bold"
                          />
                        </div>

                        <div>
                          <label className="block font-bold text-slate-700 mb-1">ශාඛාව (Branch)</label>
                          <input
                            type="text"
                            value={bBranch}
                            onChange={(e) => setBBranch(e.target.value)}
                            placeholder="උදා: Colombo / Ampara / Kurunegala"
                            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white"
                          />
                        </div>
                      </div>

                      {/* Bank Logo Upload ONLY */}
                      <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 text-xs">
                        <div className="flex items-center justify-between">
                          <label className="font-extrabold text-slate-800 flex items-center gap-1.5">
                            <ImageIcon className="w-4 h-4 text-[#092B63]" />
                            <span>බැංකු ලෝගෝ Upload (Bank Logo)</span>
                          </label>
                          {bLogoUrl && (
                            <button
                              type="button"
                              onClick={() => setBLogoUrl('')}
                              className="text-[11px] font-bold text-red-600 hover:underline cursor-pointer"
                            >
                              ඉවත් කරන්න
                            </button>
                          )}
                        </div>

                        <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4">
                          <div className="w-16 h-16 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-center overflow-hidden shrink-0">
                            {bLogoUrl ? (
                              <img src={bLogoUrl} alt="Bank Logo" className="w-full h-full object-contain p-1" />
                            ) : (
                              <Building className="w-6 h-6 text-slate-300" />
                            )}
                          </div>

                          <div className="flex-1 space-y-2">
                            <input
                              type="file"
                              accept="image/*"
                              id="bank-logo-upload"
                              className="hidden"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (f) encodeImageFileForDb(f, 320, true, (url) => setBLogoUrl(url));
                              }}
                            />
                            <label
                              htmlFor="bank-logo-upload"
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#092B63] border border-blue-200 font-bold cursor-pointer"
                            >
                              <Upload className="w-3.5 h-3.5" />
                              <span>{bLogoUrl ? 'ලෝගෝ වෙනස් කරන්න' : 'ලෝගෝ Upload කරන්න'}</span>
                            </label>
                            <p className="text-[10px] text-slate-500">
                              PNG / JPG / WebP · ඩේටාබේස් එකේ ස්වයංක්‍රීයව ගබඩා වේ
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200">
                        <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={bankIsActive}
                            onChange={(e) => setBankIsActive(e.target.checked)}
                            className="rounded border-slate-300 text-[#092B63]"
                          />
                          <span>සිසුන්ගේ ගෙවීම් පිටුවේ පෙන්වන්න (Active)</span>
                        </label>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setBankFormOpen(false);
                              setEditingBankId(null);
                            }}
                            className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-200 cursor-pointer"
                          >
                            අවලංගු කරන්න
                          </button>
                          <button
                            type="submit"
                            className="px-6 py-2.5 rounded-xl text-xs font-bold text-white bg-[#092B63] hover:bg-[#164B9B] shadow-xs cursor-pointer"
                          >
                            {editingBankId ? 'වෙනස්කම් සුරකින්න' : 'බැංකු ගිණුම සුරකින්න'}
                          </button>
                        </div>
                      </div>
                    </form>
                  )}

                  {/* Saved Bank Accounts Grid */}
                  {bankAccounts.length === 0 ? (
                    <div className="text-center py-12 bg-slate-50 rounded-2xl border border-dashed border-slate-300 space-y-2">
                      <Building className="w-8 h-8 text-slate-300 mx-auto" />
                      <p className="text-xs font-bold text-slate-600">තවම බැංකු ගිණුම් කිසිවක් එක් කර නොමැත.</p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {bankAccounts.map((acc) => (
                        <div
                          key={acc.id}
                          className={`rounded-2xl border p-4 sm:p-5 space-y-4 transition-all min-w-0 ${
                            acc.isActive
                              ? 'bg-white border-slate-200 shadow-2xs'
                              : 'bg-slate-50 border-slate-200 opacity-75'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0 flex-1">
                              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-center overflow-hidden shrink-0">
                                {acc.logoUrl?.trim() ? (
                                  <img
                                    src={acc.logoUrl.trim()}
                                    alt={acc.bankName}
                                    className="w-full h-full object-contain p-1"
                                  />
                                ) : (
                                  <Building className="w-6 h-6 text-[#092B63]" />
                                )}
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <h4 className="font-black text-slate-900 text-sm truncate">
                                    {acc.bankName}
                                  </h4>
                                  <span
                                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                                      acc.isActive
                                        ? 'bg-emerald-100 text-emerald-800'
                                        : 'bg-slate-200 text-slate-600'
                                    }`}
                                  >
                                    {acc.isActive ? 'Active' : 'Hidden'}
                                  </span>
                                </div>
                                <p className="text-xs text-slate-600 font-semibold truncate mt-0.5">
                                  {acc.accountName}
                                </p>
                                <p className="text-xs font-mono font-black text-[#092B63] mt-0.5 break-all">
                                  {acc.accountNumber}
                                </p>
                                {acc.branch && (
                                  <p className="text-[11px] text-slate-500 mt-0.5">ශාඛාව: {acc.branch}</p>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
                            <button
                              type="button"
                              onClick={() =>
                                requestActionPin(`${acc.bankName} පෙන්වීම/සැඟවීම වෙනස් කිරීම`, () =>
                                  updateBankAccount(acc.id, { isActive: !acc.isActive })
                                )
                              }
                              className="font-bold text-slate-600 hover:text-[#092B63] cursor-pointer"
                            >
                              {acc.isActive ? 'සඟවන්න (Hide)' : 'සක්‍රිය කරන්න (Show)'}
                            </button>

                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  requestActionPin(`${acc.bankName} සංශෝධනය කිරීම`, () =>
                                    handleOpenEditBank(acc)
                                  )
                                }
                                className="px-3 py-1.5 rounded-lg bg-blue-50 text-[#092B63] hover:bg-blue-100 font-bold flex items-center gap-1 cursor-pointer"
                              >
                                <Edit className="w-3.5 h-3.5" />
                                <span>සංශෝධනය</span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  requestActionPin(`${acc.bankName} මැකීම (Delete)`, () =>
                                    deleteBankAccount(acc.id)
                                  )
                                }
                                className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 cursor-pointer"
                                title="ඉවත් කරන්න"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* OPTION 2: SEPARATE QR CODE (.PNG) PAYMENT METHOD */}
              {bankAdminOption === 'qr_payment' && (
                <div className="space-y-5 pt-2">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h4 className="text-sm font-black text-slate-900">
                        QR කෝඩ් ගෙවීම් ක්‍රම (Separate QR Payment Methods - {paymentQrMethods.length})
                      </h4>
                      <p className="text-xs text-slate-500">
                        මෙය වෙනම ගෙවීම් ක්‍රමයකි. සිසුන් LankaQR Payment තෝරන විට මෙහි ඇති .PNG QR කෝඩ් පෙන්වනු ලැබේ.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleOpenAddQr}
                      className="px-4 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 shadow-xs shrink-0 cursor-pointer"
                    >
                      <Plus className="w-4 h-4 text-amber-300" />
                      <span>නව QR කෝඩ් (.PNG) එක් කරන්න</span>
                    </button>
                  </div>

                  {/* Add / Edit QR Payment Method Form */}
                  {qrFormOpen && (
                    <form
                      onSubmit={handleSaveQrMethod}
                      className="bg-emerald-50/40 border-2 border-emerald-700/30 rounded-2xl p-5 sm:p-6 space-y-5"
                    >
                      <div className="flex items-center justify-between border-b border-emerald-200/70 pb-3">
                        <h4 className="font-black text-sm text-emerald-900 flex items-center gap-2">
                          <QrCode className="w-4 h-4" />
                          <span>
                            {editingQrId ? 'QR ගෙවීම් ක්‍රමය සංශෝධනය කරන්න' : 'නව QR ගෙවීම් ක්‍රමයක් (.PNG) එක් කරන්න'}
                          </span>
                        </h4>
                        <button
                          type="button"
                          onClick={() => {
                            setQrFormOpen(false);
                            setEditingQrId(null);
                          }}
                          className="p-1 text-slate-600 hover:text-slate-800 cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                        <div>
                          <label className="block font-bold text-slate-700 mb-1">
                            QR ගෙවීම් ක්‍රමයේ නම (Payment Title) *
                          </label>
                          <input
                            type="text"
                            required
                            value={qTitle}
                            onChange={(e) => setQTitle(e.target.value)}
                            placeholder="උදා: LankaQR / Commercial Bank QR / Solo QR"
                            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white"
                          />
                        </div>

                        <div>
                          <label className="block font-bold text-slate-700 mb-1">
                            ගිණුම් / වෙළඳ නාමය (Merchant / Account Name)
                          </label>
                          <input
                            type="text"
                            value={qMerchantName}
                            onChange={(e) => setQMerchantName(e.target.value)}
                            placeholder="උදා: EPS Sri Lanka Academy"
                            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white"
                          />
                        </div>
                      </div>

                      {/* Standalone PNG QR Code Upload */}
                      <div className="bg-white border border-emerald-200 rounded-2xl p-4 space-y-3 text-xs">
                        <div className="flex items-center justify-between">
                          <label className="font-extrabold text-slate-800 flex items-center gap-1.5">
                            <QrCode className="w-4 h-4 text-emerald-700" />
                            <span>QR කෝඩ් පින්තූරය Upload කරන්න (.PNG පමණි) *</span>
                          </label>
                          {qrCodeImageUrl && (
                            <button
                              type="button"
                              onClick={() => setQrCodeImageUrl('')}
                              className="text-[11px] font-bold text-red-600 hover:underline cursor-pointer"
                            >
                              ඉවත් කරන්න
                            </button>
                          )}
                        </div>

                        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                          <div className="w-28 h-28 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-center overflow-hidden shrink-0 p-1.5">
                            {qrCodeImageUrl ? (
                              <img
                                src={qrCodeImageUrl}
                                alt="QR Code Preview"
                                className="w-full h-full object-contain"
                              />
                            ) : (
                              <QrCode className="w-10 h-10 text-slate-300" />
                            )}
                          </div>

                          <div className="flex-1 space-y-2">
                            <input
                              type="file"
                              accept=".png,image/png"
                              id="standalone-qr-png-upload"
                              className="hidden"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (!f) return;
                                const isPng =
                                  f.type === 'image/png' || f.name.toLowerCase().endsWith('.png');
                                if (!isPng) {
                                  setNotification('කරුණාකර .PNG QR කෝඩ් ගොනුවක් පමණක් Upload කරන්න.');
                                  return;
                                }
                                encodeImageFileForDb(f, 520, true, (url) => setQrCodeImageUrl(url));
                              }}
                            />
                            <label
                              htmlFor="standalone-qr-png-upload"
                              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-bold cursor-pointer"
                            >
                              <Upload className="w-4 h-4" />
                              <span>{qrCodeImageUrl ? 'QR (.PNG) වෙනස් කරන්න' : 'QR (.PNG) Upload කරන්න'}</span>
                            </label>
                            <p className="text-[11px] text-slate-500">
                              පැහැදිලි <strong>.PNG</strong> LankaQR පින්තූරයක් තෝරන්න · ඩේටාබේස් එකේ ස්වයංක්‍රීයව ගබඩා වේ
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-emerald-200/70">
                        <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={qIsActive}
                            onChange={(e) => setQIsActive(e.target.checked)}
                            className="rounded border-slate-300 text-emerald-700"
                          />
                          <span>සිසුන්ගේ ගෙවීම් පිටුවේ පෙන්වන්න (Active)</span>
                        </label>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setQrFormOpen(false);
                              setEditingQrId(null);
                            }}
                            className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-200 cursor-pointer"
                          >
                            අවලංගු කරන්න
                          </button>
                          <button
                            type="submit"
                            className="px-6 py-2.5 rounded-xl text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 shadow-xs cursor-pointer"
                          >
                            {editingQrId ? 'වෙනස්කම් සුරකින්න' : 'QR කෝඩ් එක සුරකින්න'}
                          </button>
                        </div>
                      </div>
                    </form>
                  )}

                  {/* Saved Standalone QR Payment Methods Grid */}
                  {paymentQrMethods.length === 0 ? (
                    <div className="text-center py-12 bg-slate-50 rounded-2xl border border-dashed border-slate-300 space-y-2">
                      <QrCode className="w-8 h-8 text-slate-300 mx-auto" />
                      <p className="text-xs font-bold text-slate-600">
                        තවම QR කෝඩ් (.PNG) ගෙවීම් ක්‍රමයක් Upload කර නොමැත.
                      </p>
                      <p className="text-[11px] text-slate-500">
                        ඉහත "නව QR කෝඩ් (.PNG) එක් කරන්න" බොත්තම ක්ලික් කර Upload කරන්න.
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {paymentQrMethods.map((qr) => (
                        <div
                          key={qr.id}
                          className={`rounded-2xl border p-4 sm:p-5 space-y-4 transition-all min-w-0 ${
                            qr.isActive
                              ? 'bg-white border-emerald-200 shadow-2xs'
                              : 'bg-slate-50 border-slate-200 opacity-75'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <h5 className="font-black text-slate-900 text-sm truncate">{qr.title}</h5>
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                                qr.isActive
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-slate-200 text-slate-600'
                              }`}
                            >
                              {qr.isActive ? 'Active' : 'Hidden'}
                            </span>
                          </div>

                          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex justify-center">
                            {qr.qrCodeUrl?.trim() ? (
                              <img
                                src={qr.qrCodeUrl.trim()}
                                alt={qr.title}
                                className="w-32 h-32 sm:w-36 sm:h-36 max-w-full object-contain bg-white rounded-lg p-1 border border-slate-100"
                              />
                            ) : (
                              <div className="w-32 h-32 sm:w-36 sm:h-36 flex items-center justify-center bg-white rounded-lg border border-slate-100">
                                <QrCode className="w-10 h-10 text-slate-300" />
                              </div>
                            )}
                          </div>

                          {qr.merchantName && (
                            <p className="text-xs text-slate-600 font-semibold text-center truncate">
                              Pay to: {qr.merchantName}
                            </p>
                          )}

                          <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
                            <button
                              type="button"
                              onClick={() =>
                                requestActionPin(`${qr.title} පෙන්වීම/සැඟවීම වෙනස් කිරීම`, () =>
                                  updatePaymentQrMethod(qr.id, { isActive: !qr.isActive })
                                )
                              }
                              className="font-bold text-slate-600 hover:text-emerald-700 cursor-pointer"
                            >
                              {qr.isActive ? 'සඟවන්න (Hide)' : 'සක්‍රිය කරන්න (Show)'}
                            </button>

                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  requestActionPin(`${qr.title} සංශෝධනය කිරීම`, () =>
                                    handleOpenEditQr(qr)
                                  )
                                }
                                className="px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-800 hover:bg-emerald-100 font-bold flex items-center gap-1 cursor-pointer"
                              >
                                <Edit className="w-3.5 h-3.5" />
                                <span>සංශෝධනය</span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  requestActionPin(`${qr.title} මැකීම (Delete)`, () =>
                                    deletePaymentQrMethod(qr.id)
                                  )
                                }
                                className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 cursor-pointer"
                                title="ඉවත් කරන්න"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* OPTION 3: PAYHERE INTEGRATIONS CHECKOUT API & WEBHOOK SIGNATURE ACTIVATION */}
              {bankAdminOption === 'payhere_links' && (
                <div className="space-y-6 pt-2">
                  {/* PayHere Integrations Settings & Server Status */}
                  <div className="bg-gradient-to-br from-indigo-50 via-blue-50/70 to-white border border-indigo-200 rounded-2xl p-4 sm:p-5 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="text-[11px] font-black uppercase tracking-wider text-indigo-700 flex items-center gap-1.5">
                          <ShieldCheck className="w-4 h-4" />
                          <span>PayHere Integrations Settings &amp; Server Status (Checkout API)</span>
                        </div>
                        <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                          දැන් සියලුම සිසු පැකේජ (Silver, Gold, Premium, සම්පූර්ණ වීඩියෝ පාඨමාලාව) සහ ගුරු වීඩියෝ පාඨමාලා මුදල් ස්වයංක්‍රීයව ගණනය කර PayHere Integrations Checkout API හරහා සෘජුවම අය කෙරේ.
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={integrationsStatus.loading}
                        onClick={() => void handleCheckIntegrationsStatus()}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-bold shadow-xs shrink-0 cursor-pointer disabled:opacity-60"
                      >
                        {integrationsStatus.loading ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <RefreshCw className="w-3.5 h-3.5" />
                        )}
                        <span>Live Status පරීක්ෂා කරන්න</span>
                      </button>
                    </div>

                    {/* Merchant ID + Domain + Env Config Badges */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                      <div className="bg-white border border-indigo-200/80 rounded-xl p-3 space-y-1">
                        <div className="text-[10px] font-black uppercase text-slate-500">
                          PayHere Merchant ID &amp; Domain
                        </div>
                        <div className="font-mono font-black text-sm text-indigo-950">
                          Merchant ID: 265735
                        </div>
                        <div className="text-[11px] text-slate-600 font-semibold">
                          Domain: <code className="font-mono text-indigo-900">epssrilanka.lk</code> · Live Mode
                        </div>
                      </div>

                      <div className="md:col-span-2 bg-white border border-indigo-200/80 rounded-xl p-3 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[10px] font-black uppercase text-slate-500">
                            Server Environment Variables (PAYHERE_MERCHANT_ID / PAYHERE_MERCHANT_SECRET / PAYHERE_ENV)
                          </span>
                          {integrationsStatus.checked && (
                            <span
                              className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                                integrationsStatus.environment === 'sandbox'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-emerald-100 text-emerald-800'
                              }`}
                            >
                              {integrationsStatus.environment === 'sandbox' ? 'SANDBOX' : 'LIVE MODE'}
                            </span>
                          )}
                        </div>
                        {integrationsStatus.error ? (
                          <p className="text-[11px] font-bold text-amber-800">{integrationsStatus.error}</p>
                        ) : integrationsStatus.configured ? (
                          <div className="space-y-2">
                            <div className="flex flex-wrap gap-2 text-[11px]">
                              {[
                                { key: 'merchantId', label: 'PAYHERE_MERCHANT_ID' },
                                { key: 'merchantSecret', label: 'PAYHERE_MERCHANT_SECRET' },
                                { key: 'payhereEnv', label: 'PAYHERE_ENV (live)' },
                                { key: 'registeredDomainEnv', label: 'PAYHERE_REGISTERED_DOMAIN' },
                                { key: 'serviceRoleKey', label: 'SUPABASE_SERVICE_ROLE_KEY' },
                                { key: 'appId', label: 'PAYHERE_APP_ID (Optional)' },
                                { key: 'appSecret', label: 'PAYHERE_APP_SECRET (Optional)' },
                              ].map((item) => {
                                const ok = Boolean(integrationsStatus.configured?.[item.key]);
                                const isOptional =
                                  item.key === 'appId' ||
                                  item.key === 'appSecret' ||
                                  item.key === 'wwwMerchantSecret';
                                return (
                                  <span
                                    key={item.key}
                                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border font-mono font-bold ${
                                      ok
                                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                        : isOptional
                                        ? 'bg-slate-50 border-slate-200 text-slate-600'
                                        : 'bg-rose-50 border-rose-200 text-rose-700'
                                    }`}
                                  >
                                    {ok ? '✓' : isOptional ? '○' : '✕'} {item.label}
                                  </span>
                                );
                              })}
                            </div>
                            {integrationsStatus.diagnostics && (
                              <div className="space-y-2">
                                <div className="flex flex-wrap gap-2 text-[10px] text-slate-700 font-mono">
                                  <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200">
                                    ID: {integrationsStatus.diagnostics.merchantIdValue || '—'} (
                                    {integrationsStatus.diagnostics.merchantIdValid ? 'Valid' : 'Invalid'})
                                  </span>
                                  <span
                                    className={`px-2 py-0.5 rounded border ${
                                      integrationsStatus.diagnostics.merchantSecretFormatOk
                                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                        : 'bg-amber-50 border-amber-200 text-amber-900'
                                    }`}
                                  >
                                    Secret: {integrationsStatus.diagnostics.merchantSecretLength ?? 0} chars
                                    {integrationsStatus.diagnostics.merchantSecretFingerprint
                                      ? ` · Hash#${integrationsStatus.diagnostics.merchantSecretFingerprint}`
                                      : ''}{' '}
                                    ({integrationsStatus.diagnostics.merchantSecretFormatOk ? 'Format OK' : 'Check Secret'})
                                  </span>
                                  <span className="px-2 py-0.5 rounded bg-indigo-50 border border-indigo-200 text-indigo-900">
                                    Domain: {integrationsStatus.registeredDomain || 'epssrilanka.lk'}
                                  </span>
                                </div>
                                {(integrationsStatus.diagnostics.merchantSecretLooksTruncated ||
                                  integrationsStatus.diagnostics.merchantSecretMatchesAppSecret ||
                                  integrationsStatus.diagnostics.merchantSecretLooksLikeMd5Hex ||
                                  integrationsStatus.diagnostics.merchantIdLooksLikeSandbox) && (
                                  <div className="bg-rose-50 border border-rose-200 rounded-lg p-2.5 text-[11px] text-rose-900 font-bold space-y-1">
                                    {integrationsStatus.diagnostics.merchantSecretLooksTruncated && (
                                      <p>
                                        ⚠ දෝෂය: Cloudflare හි PAYHERE_MERCHANT_SECRET අගය ඉතා කෙටියි ({integrationsStatus.diagnostics.merchantSecretLength} chars)! PayHere Portal හි කහ පැහැති කොටුව තුළ පෙනෙන්නේ මුල් අකුරු කිහිපය පමණක් වන බැවින් කොටුව තුළ click කර Ctrl+A → Ctrl+C මගින් සම්පූර්ණ Secret එකම (= ලකුණු ඇතුළුව) copy කර යොදන්න (PH-0014 ඇතිවීමට ප්‍රධාන හේතුවකි).
                                      </p>
                                    )}
                                    {integrationsStatus.diagnostics.merchantSecretMatchesAppSecret && (
                                      <p>
                                        ⚠ දෝෂය: ඔබ Cloudflare හි PAYHERE_MERCHANT_SECRET සඳහා Business App හි APP SECRET එක යොදා ඇත! PayHere Portal හි Domain Integration පේළියේ ඇති Merchant Secret එක යොදන්න.
                                      </p>
                                    )}
                                    {integrationsStatus.diagnostics.merchantSecretLooksLikeMd5Hex && (
                                      <p>
                                        ⚠ දෝෂය: PAYHERE_MERCHANT_SECRET ලෙස 32-char MD5 hash එකක් යොදා ඇති බව පෙනේ — PayHere Portal හි පෙන්වන සම්පූර්ණ Merchant Secret එක එලෙසම යොදන්න.
                                      </p>
                                    )}
                                    {integrationsStatus.diagnostics.merchantIdLooksLikeSandbox && (
                                      <p>
                                        ⚠ දෝෂය: LIVE MODE හිදී Sandbox Merchant ID (12...) භාවිතා වේ. Live Merchant ID (උදා: 265735) යොදන්න.
                                      </p>
                                    )}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        ) : (
                          <p className="text-[11px] text-slate-500">
                            Server හි <code>PAYHERE_MERCHANT_ID=265735</code>, <code>PAYHERE_MERCHANT_SECRET</code> සහ <code>PAYHERE_ENV=live</code> සැකසී ඇත්දැයි බැලීමට &ldquo;Live Status පරීක්ෂා කරන්න&rdquo; ක්ලික් කරන්න.
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Interactive Merchant Secret Match Verifier (Never exposes or saves secret) */}
                    <div className="bg-white border border-indigo-200/80 rounded-xl p-3.5 space-y-2.5 text-xs">
                      <div className="flex items-center gap-1.5 font-extrabold text-indigo-950 text-[11px]">
                        <KeyRound className="w-3.5 h-3.5 text-indigo-700" />
                        <span>Cloudflare Merchant Secret ගැළපුම් පරීක්ෂාව (PH-0014 Secret Mismatch Tester)</span>
                      </div>
                      <p className="text-[11px] text-slate-600 leading-relaxed">
                        PayHere Portal → Integrations හි <code>epssrilanka.lk</code> (Domain type) පේළියෙන් <strong>Merchant Secret</strong> එක copy කර පහතින් paste කර Cloudflare Pages Server හි දැනට deploy වී ඇති Secret එක සමඟ 100% ගැළපේදැයි පරීක්ෂා කරන්න (මෙය save නොවේ).
                      </p>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <div className="relative flex-1">
                          <input
                            type={showVerifySecret ? 'text' : 'password'}
                            value={verifySecretInput}
                            onChange={(e) => setVerifySecretInput(e.target.value)}
                            placeholder="PayHere Merchant Secret මෙහි paste කරන්න..."
                            className="w-full pl-3 pr-9 py-2 rounded-lg border border-slate-300 font-mono text-xs bg-slate-50 focus:bg-white"
                          />
                          <button
                            type="button"
                            onClick={() => setShowVerifySecret((v) => !v)}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                            aria-label="Toggle secret visibility"
                          >
                            {showVerifySecret ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                        <button
                          type="button"
                          disabled={verifySecretLoading}
                          onClick={() => void handleVerifyPayHereSecret()}
                          className="px-4 py-2 rounded-lg bg-indigo-700 hover:bg-indigo-800 text-white font-bold text-xs shrink-0 cursor-pointer disabled:opacity-60 inline-flex items-center justify-center gap-1.5"
                        >
                          {verifySecretLoading ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <ShieldCheck className="w-3.5 h-3.5" />
                          )}
                          <span>Secret සසඳන්න</span>
                        </button>
                      </div>
                      {verifySecretResult && (
                        <div
                          className={`rounded-lg p-2.5 text-[11px] font-bold border ${
                            verifySecretResult.error
                              ? 'bg-amber-50 border-amber-200 text-amber-900'
                              : verifySecretResult.matchesPrimary
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                              : 'bg-rose-50 border-rose-200 text-rose-900'
                          }`}
                        >
                          {verifySecretResult.error ? (
                            <p>{verifySecretResult.error}</p>
                          ) : verifySecretResult.candidateLooksTruncated ? (
                            <p>
                              ⚠ ඔබ paste කළ Secret අගය කෙටියි ({verifySecretResult.candidateLength} chars)! PayHere Portal හි කහ පැහැති කොටුව ඇතුළත click කර <strong>Ctrl + A</strong> → <strong>Ctrl + C</strong> ඔබා සම්පූර්ණ Secret එකම copy කර නැවත පරීක්ෂා කරන්න.
                            </p>
                          ) : verifySecretResult.matchesPrimary ? (
                            <p>
                              ✓ ගැළපේ! ඔබ ඇතුළත් කළ Secret එක Cloudflare Production හි <code>PAYHERE_MERCHANT_SECRET</code> සමඟ 100% සමානයි (Hash#{verifySecretResult.candidateFingerprint}).
                            </p>
                          ) : verifySecretResult.matchesWww ? (
                            <p>
                              ✓ මෙය Cloudflare හි <code>PAYHERE_WWW_MERCHANT_SECRET</code> සමඟ ගැළපේ (Hash#{verifySecretResult.candidateFingerprint}).
                            </p>
                          ) : verifySecretResult.matchesAppSecret ? (
                            <p>
                              ✕ අවවාදයයි: ඔබ paste කර ඇත්තේ <code>PAYHERE_APP_SECRET</code> එකකි! PayHere Checkout සඳහා Domain Integration හි Merchant Secret භාවිතා කළ යුතුය.
                            </p>
                          ) : (
                            <p>
                              ✕ නොගැළපේ! ඔබගේ PayHere Merchant Secret (Hash#{verifySecretResult.candidateFingerprint}, {verifySecretResult.candidateLength} chars) සහ දැනට Cloudflare හි active <code>PAYHERE_MERCHANT_SECRET</code> (Hash#{verifySecretResult.activePrimaryFingerprint || 'NONE'}) වෙනස්ය! Cloudflare Pages → Settings → Environment Variables හි Secret එක update කර <strong>Retry deployment</strong> කරන්න.
                            </p>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 text-xs">
                      {[
                        {
                          key: 'notify_primary',
                          label: 'Notify URL (Recommended)',
                          url: 'https://epssrilanka.lk/api/payhere/notify',
                        },
                        {
                          key: 'notify_short',
                          label: 'Notify URL (Short Alias)',
                          url: 'https://epssrilanka.lk/notify',
                        },
                        {
                          key: 'return_url',
                          label: 'Return URL (Thank You Page)',
                          url: 'https://epssrilanka.lk/thankyou',
                        },
                      ].map((item) => (
                        <div
                          key={item.key}
                          className="bg-white border border-indigo-200/80 rounded-xl p-3 space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-extrabold text-indigo-900">
                              {item.label}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCopyPortalUrl(item.key, item.url)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-[10px] font-bold cursor-pointer"
                            >
                              {copiedPortalUrlKey === item.key ? (
                                <>
                                  <Check className="w-3 h-3 text-emerald-600" />
                                  <span className="text-emerald-700">Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3 h-3" />
                                  <span>Copy</span>
                                </>
                              )}
                            </button>
                          </div>
                          <div className="font-mono text-[11px] text-slate-800 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 break-all select-all">
                            {item.url}
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Live Checkout Payload URLs Inspector */}
                    <div className="bg-white border border-indigo-200/80 rounded-xl p-3.5 space-y-2.5 text-xs">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <div className="font-extrabold text-indigo-950 text-[11px]">
                            PayHere Checkout Payload URLs පරීක්ෂාව (Return / Cancel / Notify URLs)
                          </div>
                          <p className="text-[11px] text-slate-600">
                            Live ගෙවීම් වලදී PayHere වෙත යවන <code>return_url</code>, <code>cancel_url</code> සහ <code>notify_url</code> සියල්ල <code>https://epssrilanka.lk</code> ලෙසම යවන බව තහවුරු කරන්න.
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={payloadPreviewLoading}
                          onClick={() => void handlePreviewPayHerePayloadUrls()}
                          className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-900 text-white font-bold text-xs shrink-0 cursor-pointer disabled:opacity-60 inline-flex items-center gap-1.5 self-start"
                        >
                          {payloadPreviewLoading ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <ExternalLink className="w-3.5 h-3.5" />
                          )}
                          <span>Payload URLs පරීක්ෂා කරන්න</span>
                        </button>
                      </div>
                      {payloadPreviewResult && (
                        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-1.5 font-mono text-[11px] text-slate-800">
                          {payloadPreviewResult.error ? (
                            <p className="text-rose-700 font-bold">{payloadPreviewResult.error}</p>
                          ) : (
                            <>
                              <div>
                                <span className="font-bold text-indigo-800">checkoutUrl:</span>{' '}
                                <span className="break-all">{payloadPreviewResult.checkoutUrl}</span>
                              </div>
                              <div>
                                <span className="font-bold text-indigo-800">return_url:</span>{' '}
                                <span className="break-all">{payloadPreviewResult.payloadUrls?.return_url}</span>
                              </div>
                              <div>
                                <span className="font-bold text-indigo-800">cancel_url:</span>{' '}
                                <span className="break-all">{payloadPreviewResult.payloadUrls?.cancel_url}</span>
                              </div>
                              <div>
                                <span className="font-bold text-indigo-800">notify_url:</span>{' '}
                                <span className="break-all">{payloadPreviewResult.payloadUrls?.notify_url}</span>
                              </div>
                              <div>
                                <span className="font-bold text-indigo-800">merchant_id:</span>{' '}
                                {payloadPreviewResult.payloadUrls?.merchant_id || '—'} ·{' '}
                                <span className="font-bold text-indigo-800">env:</span>{' '}
                                {payloadPreviewResult.environment} ·{' '}
                                <span className="font-bold text-indigo-800">hashPrefix:</span>{' '}
                                {payloadPreviewResult.payloadUrls?.hashPrefix || '—'}
                              </div>
                            </>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="bg-amber-50/90 border border-amber-200 rounded-xl p-3.5 text-[11px] text-amber-950 space-y-1.5">
                      <p className="font-extrabold">
                        PH-0013 / PH-0014 (Unauthorized payment request) ස්ථිර විසඳුම් පරීක්ෂාව:
                      </p>
                      <ul className="list-disc pl-4 space-y-1 leading-relaxed">
                        <li>
                          PayHere Merchant Portal → Integrations හි <strong>Domain</strong> type යටතේ <strong><code className="font-mono font-bold">epssrilanka.lk</code></strong> ලෙස පමණක් (https:// හෝ / නොමැතිව) තබා එහි Status එක <strong className="text-emerald-800">Approved</strong> දැයි බලන්න (<code className="font-mono">Pending</code> නම් PayHere අනුමත කරන තෙක් <code className="font-mono font-bold">PH-0013</code> එයි).
                        </li>
                        <li>
                          <strong>APP</strong> type යටතේ සෑදූ <code className="font-mono font-bold">www.epssrilanka.lk</code> වැනි අමතර entries ඇත්නම් ඒවා <strong>Delete</strong> කරන්න.
                        </li>
                        <li>
                          PayHere Portal හි <code className="font-mono font-bold">epssrilanka.lk</code> (Domain) පේළියට අදාළ <strong>Merchant Secret</strong> එක Cloudflare Pages → Production Secrets හි <code className="font-mono font-bold">PAYHERE_MERCHANT_SECRET</code> ලෙස save කර, අනිවාර්යයෙන්ම <strong>Retry deployment / Redeploy</strong> කරන්න.
                        </li>
                        <li>
                          සැමවිටම <code className="font-mono font-bold">https://epssrilanka.lk</code> වෙතින් ගෙවීම් පරීක්ෂා කරන්න (<code className="font-mono">pages.dev</code> හෝ AI Studio preview වෙතින් Live PayHere ගෙවීම් ප්‍රතික්ෂේප වේ; <code className="font-mono">www.epssrilanka.lk</code> ස්වයංක්‍රීයව <code className="font-mono">epssrilanka.lk</code> වෙත 301 Redirect වේ).
                        </li>
                      </ul>
                    </div>

                    <div className="text-[11px] text-slate-600 flex flex-wrap items-center gap-x-4 gap-y-1">
                      <span>
                        සජීවී පෙරදසුන (Current Origin):{' '}
                        <code className="font-mono text-indigo-900">
                          {typeof window !== 'undefined' ? window.location.origin : 'https://epssrilanka.lk'}/thankyou
                        </code>
                      </span>
                      <span>
                        · PayHere Integrations Checkout API මගින් සිසුවා තෝරන පැකේජයේ නිවැරදි LKR මුදල පමණක් ස්වයංක්‍රීයව අය කෙරේ.
                      </span>
                    </div>
                  </div>

                  {/* PayHere Webhook Notifications & One-Click Signature Acceptance */}
                  <div className="bg-slate-50 border border-indigo-200 rounded-2xl p-4 sm:p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="text-sm font-black text-slate-900 flex items-center gap-2">
                          <Bell className="w-4 h-4 text-indigo-700" />
                          <span>PayHere Webhook දැනුම්දීම් සහ Signature අනුමැතිය ({payhereNotifications.length})</span>
                        </h4>
                        <p className="text-[11px] text-slate-600">
                          PayHere වෙතින් ලැබෙන MD5 Signature (✓ Verified) තහවුරු වූ ගෙවීම් සඳහා &ldquo;Accept Signature &amp; Activate Package&rdquo; ක්ලික් කළ සැණින් සිසුවාගේ ගිණුම ස්වයංක්‍රීයව සක්‍රිය වේ.
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={phRefreshingLogs}
                        onClick={async () => {
                          setPhRefreshingLogs(true);
                          await refreshPayHereNotifications();
                          setPhRefreshingLogs(false);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 text-xs font-bold text-slate-700 cursor-pointer"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${phRefreshingLogs ? 'animate-spin' : ''}`} />
                        <span>Refresh Webhook Logs</span>
                      </button>
                    </div>

                    {payhereNotifications.length === 0 ? (
                      <div className="text-center py-6 bg-white rounded-xl border border-dashed border-slate-200 text-xs text-slate-500">
                        තවම PayHere Notify Webhook වාර්තා ලැබී නොමැත (හෝ Security Unlock කර Refresh කරන්න).
                      </div>
                    ) : (
                      <div className="overflow-x-auto bg-white rounded-xl border border-slate-200">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-slate-100 text-slate-700 text-[11px] uppercase">
                            <tr>
                              <th className="py-2.5 px-3">Order ID</th>
                              <th className="py-2.5 px-3">Payment ID</th>
                              <th className="py-2.5 px-3">Amount</th>
                              <th className="py-2.5 px-3">Method</th>
                              <th className="py-2.5 px-3">Status</th>
                              <th className="py-2.5 px-3">MD5 Signature</th>
                              <th className="py-2.5 px-3">Received</th>
                              <th className="py-2.5 px-3 text-right">Action</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {payhereNotifications.map((log) => {
                              const matchedLecSales = lecturerSales.filter(
                                (s) =>
                                  s.orderId === log.orderId ||
                                  s.cartBatchId === log.orderId ||
                                  s.transactionId === log.orderId ||
                                  (log.paymentId && s.transactionId === log.paymentId)
                              );
                              const matchedOrd =
                                matchedLecSales.length === 0
                                  ? orders.find(
                                      (o) =>
                                        o.id === log.orderId ||
                                        o.id === `ord_ph_${log.orderId}` ||
                                        o.transactionId === log.orderId ||
                                        (log.paymentId &&
                                          (o.transactionId === log.paymentId ||
                                            o.payherePaymentId === log.paymentId))
                                    )
                                  : undefined;
                              const alreadyApproved =
                                matchedOrd?.status === 'approved' ||
                                (matchedLecSales.length > 0 &&
                                  matchedLecSales.every((s) => s.status === 'approved'));
                              const canAcceptSignature =
                                !alreadyApproved &&
                                log.statusCode === 2 &&
                                Boolean(log.md5sigVerified);
                              const isAccepting = acceptingNotifId === log.id;
                              const displayBuyerName =
                                matchedOrd?.fullName || matchedLecSales[0]?.studentName;

                              return (
                                <tr key={log.id} className="hover:bg-slate-50">
                                  <td className="py-2.5 px-3 font-mono font-bold text-slate-900">
                                    {log.orderId}
                                    {displayBuyerName && (
                                      <div className="font-sans text-[11px] text-slate-600 font-semibold">
                                        {displayBuyerName}
                                      </div>
                                    )}
                                    {matchedLecSales.length > 0 && (
                                      <div className="font-sans text-[10px] text-indigo-700 font-extrabold">
                                        Lecturer Video Course ({matchedLecSales.length})
                                      </div>
                                    )}
                                  </td>
                                  <td className="py-2.5 px-3 font-mono text-slate-600">
                                    {log.paymentId || '—'}
                                  </td>
                                  <td className="py-2.5 px-3 font-bold tabular-nums">
                                    {log.payhereAmount != null && Number.isFinite(Number(log.payhereAmount))
                                      ? `${log.payhereCurrency || 'LKR'} ${Number(log.payhereAmount).toLocaleString()}`
                                      : '—'}
                                  </td>
                                  <td className="py-2.5 px-3">{log.method || '—'}</td>
                                  <td className="py-2.5 px-3">
                                    <span
                                      className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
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
                                  <td className="py-2.5 px-3">
                                    {log.md5sigVerified ? (
                                      <div className="space-y-0.5">
                                        <span className="text-emerald-700 font-bold text-[11px] block">
                                          ✓ Verified
                                        </span>
                                        {log.md5sig && (
                                          <span
                                            className="font-mono text-[10px] text-slate-500 block max-w-[130px] truncate"
                                            title={log.md5sig}
                                          >
                                            {log.md5sig}
                                          </span>
                                        )}
                                      </div>
                                    ) : (
                                      <span className="text-slate-500 text-[11px]">Unverified</span>
                                    )}
                                  </td>
                                  <td className="py-2.5 px-3 text-[11px] text-slate-500 whitespace-nowrap">
                                    {new Date(log.receivedAt).toLocaleString()}
                                  </td>
                                  <td className="py-2.5 px-3 text-right whitespace-nowrap">
                                    {alreadyApproved ? (
                                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 text-[11px] font-black">
                                        <CheckCircle className="w-3.5 h-3.5" />
                                        <span>✓ Approved &amp; Active</span>
                                      </span>
                                    ) : canAcceptSignature ? (
                                      <button
                                        type="button"
                                        disabled={isAccepting}
                                        onClick={() => void handleAcceptWebhookSignature(log)}
                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-[11px] font-extrabold shadow-xs cursor-pointer"
                                      >
                                        {isAccepting ? (
                                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                        ) : (
                                          <ShieldCheck className="w-3.5 h-3.5" />
                                        )}
                                        <span>
                                          {isAccepting
                                            ? 'සක්‍රිය කරමින්...'
                                            : 'Accept Signature & Activate Package'}
                                        </span>
                                      </button>
                                    ) : (
                                      <span className="text-[11px] font-semibold text-slate-500">
                                        {log.statusCode !== 2 ? 'Payment Pending' : 'Signature Unverified'}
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

                    {justActivatedWhatsApp && justActivatedWhatsApp.kind === 'order' && (
                      <div className="p-4 rounded-2xl border-2 border-emerald-400 bg-emerald-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="space-y-0.5">
                          <div className="text-xs sm:text-sm font-black text-emerald-950">
                            ✅ {justActivatedWhatsApp.name} ගිණුම සක්‍රිය කරන ලදී!
                          </div>
                          <p className="text-[11px] text-emerald-900">
                            දැන් පහත බොත්තම ඔබා Admin ගේ WhatsApp Business ඇප් එකෙන් සෘජුවම පිවිසුම් තොරතුරු යවන්න.
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <a
                            href={formatWhatsAppDirectUrl(
                              justActivatedWhatsApp.phone,
                              justActivatedWhatsApp.message
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => {
                              openWhatsAppBusinessDirect(
                                justActivatedWhatsApp.phone,
                                justActivatedWhatsApp.message,
                                e
                              );
                              setJustActivatedWhatsApp(null);
                            }}
                            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-xs transition-colors"
                          >
                            <MessageSquare className="w-4 h-4" />
                            <span>WhatsApp Business වෙත යවන්න</span>
                          </a>
                          <button
                            type="button"
                            onClick={() => setJustActivatedWhatsApp(null)}
                            className="px-3 py-2 rounded-xl bg-white border border-emerald-200 text-emerald-900 text-xs font-bold cursor-pointer"
                          >
                            වසන්න
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Legacy PayHere Payment Links (Collapsed — Checkout now uses Integrations API) */}
                  <details className="bg-slate-50/70 border border-slate-200 rounded-2xl p-4 space-y-4">
                    <summary className="cursor-pointer list-none flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold text-slate-700">
                      <span className="flex items-center gap-2">
                        <Link2 className="w-4 h-4 text-slate-500" />
                        <span>පැරණි PayHere Payment Links ({payherePaymentLinks.length}) — දැන් Checkout සඳහා භාවිතා නොවේ</span>
                      </span>
                      <span className="text-[11px] text-indigo-700 font-bold underline">
                        පෙන්වන්න / සඟවන්න
                      </span>
                    </summary>

                    <div className="space-y-5 pt-3 border-t border-slate-200">
                      {/* Header + Add Button */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <h4 className="text-sm font-black text-slate-900">
                            පැකේජ සඳහා Legacy PayHere Payment Links ({payherePaymentLinks.length})
                          </h4>
                          <p className="text-xs text-slate-500">
                            සිසුන්ගේ ගෙවීම් පිටුව දැන් ස්වයංක්‍රීයව PayHere Integrations Checkout API භාවිතා කරයි. පැරණි ලින්ක් පමණක් මෙහි සංරක්ෂණය කර ඇත.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={handleOpenAddPayHere}
                          className="px-4 py-2.5 bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 shadow-xs shrink-0 cursor-pointer"
                        >
                          <Plus className="w-4 h-4 text-amber-300" />
                          <span>නව PayHere Link එකක් එක් කරන්න</span>
                        </button>
                      </div>

                      {/* Add / Edit PayHere Link Form */}
                      {payhereFormOpen && (
                        <form
                          onSubmit={handleSavePayHereLink}
                          className="bg-indigo-50/40 border-2 border-indigo-700/30 rounded-2xl p-5 sm:p-6 space-y-5"
                        >
                          <div className="flex items-center justify-between border-b border-indigo-200/70 pb-3">
                            <h4 className="font-black text-sm text-indigo-950 flex items-center gap-2">
                              <Link2 className="w-4 h-4" />
                              <span>
                                {editingPayHereId
                                  ? 'PayHere Payment Link සංශෝධනය කරන්න'
                                  : 'නව PayHere Payment Link එකක් එක් කරන්න'}
                              </span>
                            </h4>
                            <button
                              type="button"
                              onClick={() => {
                                setPayhereFormOpen(false);
                                setEditingPayHereId(null);
                              }}
                              className="p-1 text-slate-600 hover:text-slate-800 cursor-pointer"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                            <div>
                              <label className="block font-bold text-slate-700 mb-1">
                                අදාළ පැකේජය (Package Tier) *
                              </label>
                              <select
                                value={phTier}
                                onChange={(e) => {
                                  const nextTier = e.target.value as CheckoutPackageSelection;
                                  setPhTier(nextTier);
                                  if (!editingPayHereId) {
                                    setPhTitle(`${getCheckoutPackageDisplayName(nextTier)} - PayHere Online`);
                                    setPhAmount(String(getDefaultCheckoutPrice(nextTier)));
                                  }
                                }}
                                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white font-bold"
                              >
                                <option value="silver">Silver Package</option>
                                <option value="gold">Gold Package</option>
                                <option value="premium">Premium Package</option>
                                <option value="video_course">සම්පූර්ණ වීඩියෝ පාඨමාලාව (Life Time)</option>
                              </select>
                            </div>

                            <div>
                              <label className="block font-bold text-slate-700 mb-1">
                                මුදල (Amount - LKR) *
                              </label>
                              <input
                                type="number"
                                min={1}
                                step="any"
                                required
                                value={phAmount}
                                onChange={(e) => setPhAmount(e.target.value)}
                                placeholder="උදා: 1500"
                                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white font-mono font-bold"
                              />
                            </div>

                            <div>
                              <label className="block font-bold text-slate-700 mb-1">
                                ලින්ක් නාමය (Display Title) *
                              </label>
                              <input
                                type="text"
                                required
                                value={phTitle}
                                onChange={(e) => setPhTitle(e.target.value)}
                                placeholder="උදා: Silver Package - PayHere Online"
                                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white"
                              />
                            </div>

                            <div>
                              <label className="block font-bold text-slate-700 mb-1">
                                පෙළගැස්වීමේ අංකය (Sort Order)
                              </label>
                              <input
                                type="number"
                                min={1}
                                value={phSortOrder}
                                onChange={(e) => setPhSortOrder(Number(e.target.value) || 1)}
                                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white"
                              />
                            </div>

                            <div className="md:col-span-2">
                              <label className="block font-bold text-slate-700 mb-1">
                                PayHere Button Code, Payment Link URL හෝ PayID කේතය *
                              </label>
                              <textarea
                                rows={3}
                                required
                                value={phUrl}
                                onChange={(e) => setPhUrl(e.target.value)}
                                placeholder={'PayHere වෙතින් ලැබෙන Button Code එක සම්පූර්ණයෙන් Paste කරන්න:\n<div id="payhere-form" data-pay-id="ofd09063a" ></div>\n<script src="https://www.payhere.lk/payhere.pay.button.js" id="payhere-button"></script>\nහෝ https://www.payhere.lk/pay/ofd09063a හෝ ofd09063a'}
                                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white font-mono text-[11px]"
                              />
                              {phUrl.trim() && (() => {
                                const parsed = parsePayHereLinkOrCode(phUrl);
                                return parsed.valid ? (
                                  <div className="mt-1.5 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2 text-[11px] text-emerald-900 space-y-0.5">
                                    <p className="font-bold">
                                      ✓{' '}
                                      {parsed.sourceType === 'embed_code'
                                        ? 'PayHere Button Code හඳුනාගන්නා ලදී!'
                                        : parsed.sourceType === 'pay_id'
                                        ? 'PayHere PayID කේතය හඳුනාගන්නා ලදී!'
                                        : 'වලංගු HTTPS PayHere Link එකකි.'}
                                      {parsed.payId && (
                                        <span className="ml-2 font-mono px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-900">
                                          PayID: {parsed.payId}
                                        </span>
                                      )}
                                    </p>
                                    <p className="font-mono text-[10px] text-emerald-800 break-all">
                                      Payment URL: {parsed.normalizedUrl}
                                    </p>
                                  </div>
                                ) : (
                                  <p className="text-[11px] font-semibold mt-1 text-red-600">
                                    ⚠ කරුණාකර PayHere &ldquo;Copy Button Code&rdquo; HTML කේතය, PayID කේතය (උදා: ofd09063a), හෝ https://payhere.lk/pay/... වලංගු ලින්ක් එකක් ඇතුළත් කරන්න.
                                  </p>
                                );
                              })()}
                            </div>

                            <div className="md:col-span-2">
                              <label className="block font-bold text-slate-700 mb-1">
                                සිසුන්ට පෙන්වන විස්තරය (Description - Optional)
                              </label>
                              <input
                                type="text"
                                value={phDesc}
                                onChange={(e) => setPhDesc(e.target.value)}
                                placeholder="Visa / Mastercard / Frimi / eZ Cash මගින් ක්ෂණිකව ගෙවන්න."
                                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white"
                              />
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-indigo-200/70">
                            <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={phIsActive}
                                onChange={(e) => setPhIsActive(e.target.checked)}
                                className="rounded border-slate-300 text-indigo-700"
                              />
                              <span>සිසුන්ගේ ගෙවීම් පිටුවේ පෙන්වන්න (Active)</span>
                            </label>

                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                disabled={phSaving}
                                onClick={() => {
                                  setPayhereFormOpen(false);
                                  setEditingPayHereId(null);
                                }}
                                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-200 cursor-pointer"
                              >
                                අවලංගු කරන්න
                              </button>
                              <button
                                type="submit"
                                disabled={phSaving}
                                className="px-6 py-2.5 rounded-xl text-xs font-bold text-white bg-indigo-700 hover:bg-indigo-800 disabled:opacity-60 shadow-xs cursor-pointer"
                              >
                                {phSaving
                                  ? 'සුරකිමින් පවතී...'
                                  : editingPayHereId
                                  ? 'වෙනස්කම් සුරකින්න'
                                  : 'PayHere Link සුරකින්න'}
                              </button>
                            </div>
                          </div>
                        </form>
                      )}

                      {/* Saved PayHere Payment Links Grid */}
                      {payherePaymentLinks.length === 0 ? (
                        <div className="text-center py-8 bg-white rounded-2xl border border-dashed border-slate-300 space-y-1.5">
                          <Link2 className="w-7 h-7 text-slate-300 mx-auto" />
                          <p className="text-xs font-bold text-slate-600">
                            Legacy PayHere Payment Link කිසිවක් සුරැකී නොමැත.
                          </p>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {payherePaymentLinks.map((link) => (
                            <div
                              key={link.id}
                              className={`rounded-2xl border p-4 sm:p-5 space-y-3.5 transition-all min-w-0 ${
                                link.isActive
                                  ? 'bg-white border-indigo-200 shadow-2xs'
                                  : 'bg-slate-50 border-slate-200 opacity-75'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0 space-y-1">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-indigo-100 text-indigo-900">
                                      {getCheckoutPackageDisplayName(link.packageTier)}
                                    </span>
                                    {(link.payId || extractPayIdFromUrl(link.payhereUrl)) && (
                                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-800">
                                        PayID: {link.payId || extractPayIdFromUrl(link.payhereUrl)}
                                      </span>
                                    )}
                                    <span
                                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                        link.isActive
                                          ? 'bg-emerald-100 text-emerald-800'
                                          : 'bg-slate-200 text-slate-600'
                                      }`}
                                    >
                                      {link.isActive ? 'Active' : 'Hidden'}
                                    </span>
                                  </div>
                                  <h5 className="font-black text-slate-900 text-sm truncate">
                                    {link.title}
                                  </h5>
                                </div>
                                <div className="text-right shrink-0">
                                  <div className="text-base font-black text-indigo-900 tabular-nums">
                                    රු. {Number(link.amount || 0).toLocaleString()}
                                  </div>
                                  <div className="text-[10px] text-slate-500">Order #{link.sortOrder}</div>
                                </div>
                              </div>

                              {link.description && (
                                <p className="text-xs text-slate-600 leading-relaxed">
                                  {link.description}
                                </p>
                              )}

                              <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 flex items-center justify-between gap-2">
                                <span className="font-mono text-[11px] text-slate-700 truncate">
                                  {link.payhereUrl}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => openSafeExternalLink(link.payhereUrl)}
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white border border-slate-200 hover:bg-indigo-50 text-indigo-800 text-[11px] font-bold shrink-0 cursor-pointer"
                                >
                                  <ExternalLink className="w-3 h-3" />
                                  <span>පරීක්ෂා කරන්න</span>
                                </button>
                              </div>

                              <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
                                <button
                                  type="button"
                                  onClick={() =>
                                    requestActionPin(`${link.title} පෙන්වීම/සැඟවීම වෙනස් කිරීම`, () =>
                                      updatePayHerePaymentLink(link.id, { isActive: !link.isActive })
                                    )
                                  }
                                  className="font-bold text-slate-600 hover:text-indigo-700 cursor-pointer"
                                >
                                  {link.isActive ? 'සඟවන්න (Hide)' : 'සක්‍රිය කරන්න (Show)'}
                                </button>

                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      requestActionPin(`${link.title} සංශෝධනය කිරීම`, () =>
                                        handleOpenEditPayHere(link)
                                      )
                                    }
                                    className="px-3 py-1.5 rounded-lg bg-indigo-50 text-indigo-800 hover:bg-indigo-100 font-bold flex items-center gap-1 cursor-pointer"
                                  >
                                    <Edit className="w-3.5 h-3.5" />
                                    <span>සංශෝධනය</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      requestActionPin(`${link.title} මැකීම (Delete)`, () =>
                                        deletePayHerePaymentLink(link.id)
                                      )
                                    }
                                    className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 cursor-pointer"
                                    title="ඉවත් කරන්න"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </details>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3B: PAYHERE REPORTS, ACCESS-GRANTED ACCOUNTS & MERCHANT API CONTROL */}
        {activeTab === 'payhere_reports' && (
          <PayHereAnalyticsAndControlPanel
            onNavigateToPayHereLinks={() => {
              setMainCategory('finance');
              setActiveTab('bank');
              setBankAdminOption('payhere_links');
            }}
          />
        )}

        {/* TAB 3C: CONTENT CREATORS, PROMO CODES & PUBLISHER WITHDRAWALS */}
        {activeTab === 'publishers' && <AdminPublisherSection />}

        {/* TAB 3D: LECTURERS, COURSES, PAYHERE 4%, TAX & WITHDRAWALS */}
        {activeTab === 'lecturers' && <AdminLecturerSection />}

        {/* TAB 7: REVIEWS & RATINGS MANAGEMENT */}
        {activeTab === 'reviews' && (
          <div className="space-y-6">
            <div className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-6 lg:p-8 space-y-6 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
                <div>
                  <h3 className="text-base sm:text-lg font-black text-slate-900 flex items-center gap-2">
                    <Star className="w-5 h-5 text-amber-500 fill-amber-500" />
                    <span>සිසුන්ගේ රේටින් සහ කමෙන්ට් කළමනාකරණය ({reviews.length})</span>
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    හෝම් පේජ් එකේ පෙන්වන ශිෂ්‍ය ඇගයීම්, තරු ගණන (Rating) සහ අදහස් (Description) පාලනය කරන්න.
                  </p>
                </div>
                <button
                  onClick={handleOpenAddReviewAdmin}
                  className="px-4 py-2 bg-[#092B63] hover:bg-[#164B9B] text-white text-xs font-bold rounded-xl flex items-center gap-1.5 shadow-xs"
                >
                  <Plus className="w-4 h-4 text-amber-300" />
                  <span>නව ඇගයීමක් එක් කරන්න</span>
                </button>
              </div>

              {/* Reviews Summary Stats */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center font-black">
                    ★
                  </div>
                  <div>
                    <div className="text-xs text-slate-500 font-medium">සාමාන්‍ය රේටින් අගය</div>
                    <div className="text-xl font-black text-amber-900">4.9 / 5.0 තරු</div>
                  </div>
                </div>

                <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-black">
                    ✓
                  </div>
                  <div>
                    <div className="text-xs text-slate-500 font-medium">Home Page Visible ඇගයීම්</div>
                    <div className="text-xl font-black text-emerald-900">
                      {reviews.filter(r => r.isVisible).length} / {reviews.length}
                    </div>
                  </div>
                </div>

                <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center font-black">
                    💬
                  </div>
                  <div>
                    <div className="text-xs text-slate-500 font-medium">සම්පූර්ණ සිසු අදහස්</div>
                    <div className="text-xl font-black text-[#092B63]">{reviews.length} ඇගයීම්</div>
                  </div>
                </div>
              </div>

              {/* Pending Student Reviews Approval Queue */}
              {(() => {
                const pendingStudentReviews = reviews.filter((r) => r.approvalStatus === 'pending');
                return (
                  <div className="rounded-2xl border border-amber-200 bg-amber-50/40 p-4 sm:p-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="text-sm font-black text-amber-950 flex items-center gap-2">
                          <Clock className="w-4 h-4 text-amber-700" />
                          <span>Pending Student Reviews ({pendingStudentReviews.length})</span>
                        </h4>
                        <p className="text-[11px] text-amber-900/80 mt-0.5">
                          පැකේජ මිලදී ගත් සිසුන් එවූ නව ඇගයීම් Accept කළ පසු Homepage එකේ පළ වන අතර එම සිසුවාට දැනුම්දීමක් ලැබේ. Reject කළහොත් කිසිදු දැනුම්දීමක් නොයයි.
                        </p>
                      </div>
                    </div>

                    {pendingStudentReviews.length === 0 ? (
                      <div className="text-center py-4 text-xs text-slate-500 bg-white/80 rounded-xl border border-dashed border-amber-200">
                        අනුමැතිය බලාපොරොත්තුවෙන් සිටින නව සිසු ඇගයීම් නොමැත.
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {pendingStudentReviews.map((rev) => (
                          <div
                            key={`pending-rev-${rev.id}`}
                            className="p-4 rounded-xl bg-white border border-amber-200 flex flex-col md:flex-row md:items-center justify-between gap-4"
                          >
                            <div className="space-y-1.5 flex-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-black text-slate-900 text-sm">{rev.studentName}</span>
                                {rev.packageTier && (
                                  <span className="text-[10px] font-bold uppercase bg-blue-50 text-blue-800 border border-blue-200 px-2 py-0.5 rounded-md">
                                    {rev.packageTier}
                                  </span>
                                )}
                                <div className="flex items-center gap-0.5 text-amber-500">
                                  {Array.from({ length: 5 }).map((_, i) => (
                                    <Star
                                      key={i}
                                      className={`w-3.5 h-3.5 ${
                                        i < rev.rating ? 'fill-amber-400 text-amber-400' : 'text-slate-200'
                                      }`}
                                    />
                                  ))}
                                  <span className="ml-1 text-xs font-bold text-slate-800 tabular-nums">
                                    {rev.rating}/5
                                  </span>
                                </div>
                              </div>
                              <div className="text-[11px] text-slate-500 flex flex-wrap gap-3">
                                {rev.studentUsername && (
                                  <span>
                                    Username: <strong className="font-mono text-slate-700">{rev.studentUsername}</strong>
                                  </span>
                                )}
                                {rev.district && <span>දිස්ත්‍රික්කය: {rev.district}</span>}
                                {rev.koreanStatus && <span>තත්ත්වය: {rev.koreanStatus}</span>}
                              </div>
                              <p className="text-xs text-slate-700 italic leading-relaxed">
                                &ldquo;{rev.description}&rdquo;
                              </p>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => void approveStudentReview(rev.id)}
                                className="px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1.5 transition-colors cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>Accept (Publish)</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => void rejectStudentReview(rev.id)}
                                className="px-3.5 py-2 rounded-xl text-xs font-bold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 transition-colors cursor-pointer"
                              >
                                Reject
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Reviews Table */}
              <div className="overflow-x-auto rounded-2xl border border-slate-200">
                <table className="w-full text-left text-xs text-slate-700">
                  <thead className="bg-slate-100 text-slate-700 uppercase font-bold text-[11px] border-b">
                    <tr>
                      <th className="p-3">සිසුවාගේ නම</th>
                      <th className="p-3">දිස්ත්‍රික්කය & තත්ත්වය</th>
                      <th className="p-3">තරු ගණන (Rating)</th>
                      <th className="p-3">අදහස / විස්තරය (Review)</th>
                      <th className="p-3">Home Page තත්ත්වය</th>
                      <th className="p-3 text-right">ක්‍රියාකාරකම්</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {reviews.map((rev) => (
                      <tr key={rev.id} className="hover:bg-slate-50 transition-colors">
                        <td className="p-3 font-bold text-slate-900">
                          <div className="flex items-center gap-2">
                            <div className="w-7 h-7 rounded-md bg-[#092B63] text-amber-300 font-bold flex items-center justify-center text-xs shrink-0">
                              {rev.studentName.charAt(0)}
                            </div>
                            <span>{rev.studentName}</span>
                          </div>
                        </td>
                        <td className="p-3 text-slate-600">
                          <div>{rev.district || '-'}</div>
                          <div className="text-[10px] text-blue-700 font-semibold">{rev.koreanStatus}</div>
                        </td>
                        <td className="p-3 font-bold">
                          <div className="flex items-center gap-1 text-amber-500">
                            {Array.from({ length: 5 }).map((_, i) => (
                              <Star
                                key={i}
                                className={`w-3.5 h-3.5 ${
                                  i < rev.rating ? 'fill-amber-400 text-amber-400' : 'text-slate-200'
                                }`}
                              />
                            ))}
                            <span className="text-slate-900 ml-1 text-xs tabular-nums">{rev.rating}/5</span>
                          </div>
                        </td>
                        <td className="p-3 text-slate-600 max-w-xs">
                          <p className="line-clamp-2 text-xs italic">"{rev.description}"</p>
                        </td>
                        <td className="p-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {rev.approvalStatus === 'pending' && (
                              <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                                Pending Approval
                              </span>
                            )}
                            {rev.approvalStatus === 'rejected' && (
                              <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-red-100 text-red-800 border border-red-200">
                                Rejected
                              </span>
                            )}
                            <button
                              onClick={() => toggleReviewVisibility(rev.id)}
                              className={`px-2.5 py-1 rounded-md text-[10px] font-bold transition-colors cursor-pointer ${
                                rev.isVisible
                                  ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                                  : 'bg-slate-200 text-slate-600 hover:bg-slate-300'
                              }`}
                            >
                              {rev.isVisible ? '✓ Visible on Home' : '✕ Hidden'}
                            </button>
                          </div>
                        </td>
                        <td className="p-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {rev.approvalStatus === 'pending' && (
                              <>
                                <button
                                  onClick={() => void approveStudentReview(rev.id)}
                                  className="p-1.5 text-emerald-700 hover:bg-emerald-50 rounded-md cursor-pointer"
                                  title="Accept & Publish"
                                >
                                  <Check className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => void rejectStudentReview(rev.id)}
                                  className="p-1.5 text-red-600 hover:bg-red-50 rounded-md cursor-pointer"
                                  title="Reject"
                                >
                                  <X className="w-4 h-4" />
                                </button>
                              </>
                            )}
                            <button
                              onClick={() => handleOpenEditReviewAdmin(rev)}
                              className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-md cursor-pointer"
                              title="සංස්කරණය කරන්න"
                            >
                              <Edit className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => deleteReview(rev.id)}
                              className="p-1.5 text-red-600 hover:bg-red-50 rounded-md cursor-pointer"
                              title="ඉවත් කරන්න"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* LIVE SUPPORT CHAT TAB */}
        {activeTab === 'support' && <AdminSupportChatPanel chatState={adminChat} />}

        {/* FREE PLAN SUPPORT TICKETS / COMPLAINTS TAB */}
        {activeTab === 'tickets' && <AdminSupportTicketsPanel />}

        {/* TAB 8: ADS & PROMOTIONS MANAGEMENT */}
        {activeTab === 'ads' && (
          <div className="space-y-6">
            <div className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-6 lg:p-8 space-y-6 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
                <div>
                  <h3 className="text-base sm:text-lg font-black text-slate-900 flex items-center gap-2">
                    <Megaphone className="w-5 h-5 text-rose-500 shrink-0" />
                    <span>වෙළඳ දැන්වීම් & බැනර් කළමනාකරණය (Ads Control Center)</span>
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    හෝම් පේජ් Auto-sliding බැනර්, Popup ඇඩ් සහ Notification ඇඩ් Google Drive ලින්ක් මගින් මෙහෙයවන්න.
                  </p>
                </div>

                {/* Sub-tab Navigation */}
                <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 p-1.5 rounded-2xl text-xs font-bold">
                  <button
                    onClick={() => setAdsSubTab('banners')}
                    className={`px-3 py-1.5 rounded-xl transition-all ${
                      adsSubTab === 'banners'
                        ? 'bg-white text-[#092B63] shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    1. බැනර් ඇඩ් ({bannerAds.length})
                  </button>
                  <button
                    onClick={() => setAdsSubTab('popups')}
                    className={`px-3 py-1.5 rounded-xl transition-all ${
                      adsSubTab === 'popups'
                        ? 'bg-white text-[#092B63] shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    2. පොපප් ඇඩ් ({popupAds.length})
                  </button>
                  <button
                    onClick={() => setAdsSubTab('notifications')}
                    className={`px-3 py-1.5 rounded-xl transition-all ${
                      adsSubTab === 'notifications'
                        ? 'bg-white text-[#092B63] shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    3. නොටිෆිකේෂන් ඇඩ් ({notificationAds.length})
                  </button>
                </div>
              </div>

              {/* --- SUBTAB 1: BANNER ADS --- */}
              {adsSubTab === 'banners' && (
                <div className="space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-blue-50/70 border border-blue-200 p-4 rounded-2xl">
                    <div className="flex items-center gap-3">
                      <ImageIcon className="w-5 h-5 text-blue-600 shrink-0" />
                      <div>
                        <div className="text-xs font-bold text-blue-900">
                          හෝම් පේජ් Auto-sliding Banner Ads
                        </div>
                        <div className="text-[11px] text-blue-700">
                          නිර්දේශිත පින්තූර ප්‍රමාණය: <strong className="font-bold">1200 x 400 pixels</strong> (3:1 Aspect Ratio) හෝ <strong className="font-bold">1600 x 500 pixels</strong>. Google Drive links ස්වයංක්‍රීයව embed වේ.
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={handleOpenAddBanner}
                      className="w-full sm:w-auto justify-center px-4 py-2 bg-[#092B63] hover:bg-[#164B9B] text-white text-xs font-bold rounded-xl flex items-center gap-1.5 shadow-xs shrink-0"
                    >
                      <Plus className="w-4 h-4 text-amber-300" />
                      <span>නව බැනරයක් එක් කරන්න</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {bannerAds.map((b) => (
                      <div
                        key={b.id}
                        className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs hover:shadow-md transition-all flex flex-col justify-between"
                      >
                        <div className="relative aspect-[3/1] bg-slate-900 overflow-hidden">
                          {formatGoogleDriveUrl(b.imageUrl) && (
                            <img
                              src={formatGoogleDriveUrl(b.imageUrl)}
                              alt={b.title}
                              className="w-full h-full object-contain sm:object-cover"
                            />
                          )}
                          <div className="absolute top-2 left-2">
                            <span className="bg-black/60 text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
                              Order #{b.order}
                            </span>
                          </div>
                          {b.badgeText && (
                            <div className="absolute top-2 right-2">
                              <span className="bg-amber-500 text-slate-950 text-[10px] font-black px-2 py-0.5 rounded-full">
                                {b.badgeText}
                              </span>
                            </div>
                          )}
                        </div>

                        <div className="p-4 space-y-2 flex-1 flex flex-col justify-between">
                          <div>
                            <h4 className="font-bold text-slate-900 text-sm line-clamp-1">{b.title}</h4>
                            {b.subtitle && (
                              <p className="text-slate-500 text-xs mt-1 line-clamp-2">{b.subtitle}</p>
                            )}
                            <div className="text-[10px] font-mono text-slate-500 mt-2 truncate">
                              Link: {b.targetUrl || 'None'}
                            </div>
                          </div>

                          <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                            <button
                              onClick={() => toggleBannerAdActive(b.id)}
                              className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                                b.isActive
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              {b.isActive ? '✓ Active (ප්‍රදර්ශනය වේ)' : '✕ Inactive'}
                            </button>

                            <div className="flex items-center gap-1">
                              <button
                                onClick={() => handleOpenEditBanner(b)}
                                className="p-1.5 text-blue-600 hover:bg-blue-50 rounded"
                              >
                                <Edit className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => deleteBannerAd(b.id)}
                                className="p-1.5 text-red-600 hover:bg-red-50 rounded"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* --- SUBTAB 2: POPUP ADS --- */}
              {adsSubTab === 'popups' && (
                <div className="space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-amber-50/70 border border-amber-200 p-4 rounded-2xl">
                    <div className="flex items-center gap-3">
                      <Sparkles className="w-5 h-5 text-amber-600 shrink-0" />
                      <div>
                        <div className="text-xs font-bold text-amber-900">
                          Popup Ads (කාල ප්‍රමාදය සහ පිටු අනුව පෙන්වන ඇඩ්)
                        </div>
                        <div className="text-[11px] text-amber-700">
                          පරිශීලකයා පැමිණ කීවන තත්පරයේදී පෙන්විය යුතුද යන්න සහ කුමන පිටුවල (Home, Dashboard, All) පෙන්විය යුතුද යන්න තෝරන්න.
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={handleOpenAddPopup}
                      className="w-full sm:w-auto justify-center px-4 py-2 bg-[#092B63] hover:bg-[#164B9B] text-white text-xs font-bold rounded-xl flex items-center gap-1.5 shadow-xs shrink-0"
                    >
                      <Plus className="w-4 h-4 text-amber-300" />
                      <span>නව Popup ඇඩ් එකක් සාදන්න</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {popupAds.map((p) => (
                      <div
                        key={p.id}
                        className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs hover:shadow-md transition-all space-y-3"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="w-8 h-8 rounded-xl bg-amber-100 text-amber-800 font-bold flex items-center justify-center text-xs shrink-0">
                              {p.delaySeconds}s
                            </span>
                            <div className="min-w-0">
                              <h4 className="font-bold text-slate-900 text-sm truncate">{p.title}</h4>
                              <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-slate-500 mt-0.5">
                                <Clock className="w-3 h-3 text-slate-500" />
                                <span>ප්‍රමාදය: තත්පර {p.delaySeconds}</span>
                                <span>•</span>
                                <span className="font-semibold text-blue-700 uppercase">
                                  {p.targetPlacement === 'home'
                                    ? 'Home Page පමණක්'
                                    : p.targetPlacement === 'dashboard'
                                    ? 'Dashboard පමණක්'
                                    : 'සියලුම පිටු (Home & Dashboard)'}
                                </span>
                              </div>
                            </div>
                          </div>

                          <button
                            onClick={() => togglePopupAdActive(p.id)}
                            className={`px-2.5 py-1 rounded-full text-[10px] font-bold shrink-0 ${
                              p.isActive
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {p.isActive ? 'Active' : 'Inactive'}
                          </button>
                        </div>

                        {formatGoogleDriveUrl(p.imageUrl) && (
                          <div className="aspect-video w-full rounded-xl overflow-hidden bg-slate-900 max-h-36">
                            <img
                              src={formatGoogleDriveUrl(p.imageUrl)}
                              alt="Popup Preview"
                              className="w-full h-full object-contain sm:object-cover"
                            />
                          </div>
                        )}

                        <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">
                          {p.description}
                        </p>

                        <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                          <div className="text-[11px] text-slate-500">
                            CTA: <strong className="text-slate-800">{p.ctaText || 'Button'}</strong> → {p.ctaUrl}
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => handleOpenEditPopup(p)}
                              className="p-1.5 text-blue-600 hover:bg-blue-50 rounded"
                            >
                              <Edit className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => deletePopupAd(p.id)}
                              className="p-1.5 text-red-600 hover:bg-red-50 rounded"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* --- SUBTAB 3: NOTIFICATION ADS --- */}
              {adsSubTab === 'notifications' && (
                <div className="space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-indigo-50/70 border border-indigo-200 p-4 rounded-2xl">
                    <div className="flex items-center gap-3">
                      <Bell className="w-5 h-5 text-indigo-600 shrink-0" />
                      <div>
                        <div className="text-xs font-bold text-indigo-900">
                          Notification Ads & Announcement Banners
                        </div>
                        <div className="text-[11px] text-indigo-700">
                          හෝම් පේජ් එකටත්, සිසුන්ගේ ඩෑෂ්බෝඩ් එකටත් වෙන් වෙන් වශයෙන් හෝ ඇඩ්මින් හැර අනෙක් සියලුම පිටු වලට පෙන්වන්න.
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={handleOpenAddNotif}
                      className="w-full sm:w-auto justify-center px-4 py-2 bg-[#092B63] hover:bg-[#164B9B] text-white text-xs font-bold rounded-xl flex items-center gap-1.5 shadow-xs shrink-0"
                    >
                      <Plus className="w-4 h-4 text-amber-300" />
                      <span>නව Notification ඇඩ් එකක් සාදන්න</span>
                    </button>
                  </div>

                  <div className="space-y-3">
                    {notificationAds.map((n) => (
                      <div
                        key={n.id}
                        className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 min-w-0"
                      >
                        <div className="flex items-center gap-3 min-w-0 w-full sm:w-auto">
                          <div
                            className={`w-9 h-9 rounded-xl flex items-center justify-center text-white shrink-0 font-bold ${
                              n.type === 'urgent'
                                ? 'bg-red-600'
                                : n.type === 'warning'
                                ? 'bg-amber-600'
                                : n.type === 'success'
                                ? 'bg-emerald-600'
                                : 'bg-[#092B63]'
                            }`}
                          >
                            <Bell className="w-4 h-4" />
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h4 className="font-bold text-slate-900 text-xs sm:text-sm truncate">
                                {n.title}
                              </h4>
                              <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 shrink-0">
                                {n.targetPlacement === 'home'
                                  ? 'Home Only'
                                  : n.targetPlacement === 'dashboard'
                                  ? 'Dashboard Only'
                                  : 'All Pages'}
                              </span>
                            </div>
                            <p className="text-slate-600 text-xs mt-0.5 truncate max-w-xl">
                              {n.message}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-3 shrink-0 self-end sm:self-auto">
                          <button
                            onClick={() => toggleNotificationAdActive(n.id)}
                            className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                              n.isActive
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {n.isActive ? 'Active' : 'Inactive'}
                          </button>

                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => handleOpenEditNotif(n)}
                              className="p-1.5 text-blue-600 hover:bg-blue-50 rounded"
                            >
                              <Edit className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => deleteNotificationAd(n.id)}
                              className="p-1.5 text-red-600 hover:bg-red-50 rounded"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

            </div>
          </div>
        )}

        {/* TAB 9: LIVE LEGAL POLICIES EDITOR (TERMS / PRIVACY / REFUND) */}
        {activeTab === 'legal' && <AdminLegalPoliciesEditor />}

        {/* TAB 10: CLOUDFLARE EMAIL CENTER */}
        {activeTab === 'email' && <AdminEmailSection />}
        </ErrorBoundary>

      </div>

      {/* ==================== MODALS ==================== */}


      {/* 1. CHROME-SAFE SLIP VIEWER MODAL (Images & PDFJS Canvas Rendering — Loaded on Demand) */}
      {selectedSlip && (
        <Suspense fallback={null}>
          <PaymentSlipPreviewModal slipUrl={selectedSlip} onClose={() => setSelectedSlip(null)} />
        </Suspense>
      )}

      {/* 2. QUESTION BANK ADD/EDIT MODAL (Prompt: "සිංහල විවරණය" field removed) */}
      {questionModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-slate-900/75 backdrop-blur-xs">
          <div className="relative max-w-xl w-full bg-white rounded-2xl p-4 sm:p-6 space-y-4 max-h-[92dvh] overflow-y-auto">
            <div className="flex justify-between items-center border-b pb-3">
              <h4 className="font-bold text-slate-900 text-sm">
                {editingQuestionId ? 'ප්‍රශ්නය සංශෝධනය කරන්න' : 'නව ප්‍රශ්නයක් ඇතුළත් කරන්න'}
              </h4>
              <button onClick={() => setQuestionModalOpen(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveQuestion} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700">වර්ගය (Type)</label>
                  <select
                    value={qType}
                    onChange={(e) => setQType(e.target.value as any)}
                    className="w-full p-2 rounded border"
                  >
                    <option value="reading">කියවීම (Reading)</option>
                    <option value="listening">ඇසීම (Listening)</option>
                  </select>
                </div>
                <div>
                  <label className="font-bold text-slate-700">පාඩම (Chapter 1-60)</label>
                  <input
                    type="number"
                    value={qChapter}
                    onChange={(e) => setQChapter(parseInt(e.target.value) || 1)}
                    className="w-full p-2 rounded border"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700">කොරියානු ප්‍රශ්නය (Question Korean) *</label>
                <textarea
                  required
                  rows={2}
                  value={qKorean}
                  onChange={(e) => setQKorean(e.target.value)}
                  className="w-full p-2 rounded border font-medium"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700">සිංහල පරිවර්තනය (Sinhala Translation - Optional)</label>
                <textarea
                  rows={2}
                  value={qSinhala}
                  onChange={(e) => setQSinhala(e.target.value)}
                  className="w-full p-2 rounded border"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700">ඡායාරූප සබැඳිය / Google Image හෝ Drive Link (Optional)</label>
                <input
                  type="text"
                  placeholder="Google Drive link, Google Image link හෝ Embed code ඇතුළත් කරන්න"
                  value={qImageUrl}
                  onChange={(e) => setQImageUrl(e.target.value)}
                  className="w-full p-2 rounded border font-mono text-[11px]"
                />
                {qImageUrl.trim() && (
                  <ProtectedQuestionImage url={qImageUrl} alt="Question Preview" compact />
                )}
              </div>

              <div className="space-y-3">
                <label className="font-bold text-slate-700 block">
                  විකල්ප 4 (Options 1 - 4: පෙළ සහ අවශ්‍යනම් පින්තූර ලින්ක්):
                </label>

                {[
                  { id: 1, text: qOption1, setText: setQOption1, img: qOption1Img, setImg: setQOption1Img },
                  { id: 2, text: qOption2, setText: setQOption2, img: qOption2Img, setImg: setQOption2Img },
                  { id: 3, text: qOption3, setText: setQOption3, img: qOption3Img, setImg: setQOption3Img },
                  { id: 4, text: qOption4, setText: setQOption4, img: qOption4Img, setImg: setQOption4Img },
                ].map((opt) => (
                  <div key={opt.id} className="p-2.5 rounded-xl border border-slate-200 bg-slate-50/60 space-y-1.5">
                    <input
                      placeholder={`විකල්ප ${opt.id} පෙළ (Text)`}
                      value={opt.text}
                      onChange={(e) => opt.setText(e.target.value)}
                      className="w-full p-2 rounded border bg-white"
                    />
                    <input
                      placeholder={`විකල්ප ${opt.id} පින්තූර ලින්ක් (Image / Google Drive / Embed - Optional)`}
                      value={opt.img}
                      onChange={(e) => opt.setImg(e.target.value)}
                      className="w-full p-2 rounded border bg-white font-mono text-[11px]"
                    />
                    {opt.img.trim() && (
                      <ProtectedQuestionImage url={opt.img} alt={`Option ${opt.id} Preview`} size="option" />
                    )}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700">නිවැරදි පිළිතුර (1-4)</label>
                  <select
                    value={qCorrect}
                    onChange={(e) => setQCorrect(parseInt(e.target.value) || 1)}
                    className="w-full p-2 rounded border font-bold"
                  >
                    <option value={1}>විකල්ප 1</option>
                    <option value={2}>විකල්ප 2</option>
                    <option value={3}>විකල්ප 3</option>
                    <option value={4}>විකල්ප 4</option>
                  </select>
                </div>
                <div>
                  <label className="font-bold text-slate-700">අපහසුතා මට්ටම (Difficulty)</label>
                  <select
                    value={qDifficulty}
                    onChange={(e) => setQDifficulty(e.target.value as any)}
                    className="w-full p-2 rounded border"
                  >
                    <option value="easy">පහසු (Easy)</option>
                    <option value="medium">මධ්‍යම (Medium)</option>
                    <option value="hard">අපහසු (Hard)</option>
                  </select>
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setQuestionModalOpen(false)}
                  className="px-4 py-2 text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#092B63] text-white rounded-lg font-bold shadow-2xs"
                >
                  Save Question
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 3. UBT EXAM BUILDER & EDITOR MODAL */}
      {examModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-slate-900/75 backdrop-blur-xs">
          <div className="relative max-w-3xl w-full bg-white rounded-2xl p-4 sm:p-6 lg:p-8 space-y-5 max-h-[92dvh] overflow-y-auto">
            <div className="flex justify-between items-center border-b pb-3">
              <div>
                <h4 className="font-black text-slate-900 text-base">
                  {editingExamId
                    ? 'UBT Exam සංශෝධනය කරන්න (Edit UBT Exam)'
                    : 'නව UBT Exam එකක් සාදන්න & Publish කරන්න'}
                </h4>
                <p className="text-xs text-slate-500">
                  {editingExamId
                    ? 'විභාගයේ විස්තර සහ ප්‍රශ්න සංශෝධනය කර වෙනස්කම් සුරකින්න.'
                    : 'ප්‍රශ්න එකින් එක ඇතුළත් කර අදාළ පැකේජ් වලට පබ්ලික් කරන්න.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setExamModalOpen(false);
                  setEditingExamId(null);
                  resetInExamQuestionForm();
                }}
              >
                <X className="w-5 h-5 text-slate-600 hover:text-slate-800" />
              </button>
            </div>

            {/* Basic Exam Meta */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="sm:col-span-2">
                <label className="font-bold text-slate-700 block mb-1">විභාගයේ නම (Title) *</label>
                <input
                  required
                  value={eTitle}
                  onChange={(e) => setETitle(e.target.value)}
                  placeholder="උදා: EPS-TOPIK Model Paper 2026 Set A"
                  className="w-full p-2.5 rounded-lg border border-slate-300 font-bold text-sm"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">සිංහල මාතෘකාව (Optional)</label>
                <input
                  value={eSinhalaTitle}
                  onChange={(e) => setESinhalaTitle(e.target.value)}
                  placeholder="උදා: සැබෑ විභාග ආදර්ශ ප්‍රශ්න පත්‍රය 01"
                  className="w-full p-2 rounded-lg border border-slate-300"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">විස්තරය (Description (Optional))</label>
                <input
                  value={eDescription}
                  onChange={(e) => setEDescription(e.target.value)}
                  placeholder="උදා: කියවීම සහ ඇසීමේ විශේෂ පුහුණු විභාගයකි."
                  className="w-full p-2 rounded-lg border border-slate-300"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">කාලය (මිනිත්තු)</label>
                <input
                  type="number"
                  value={eDuration}
                  onChange={(e) => setEDuration(parseInt(e.target.value) || 50)}
                  className="w-full p-2 rounded-lg border border-slate-300 font-bold"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">පැකේජය (Target Tier)</label>
                <select
                  value={eTier}
                  onChange={(e) => setETier(e.target.value as any)}
                  className="w-full p-2 rounded-lg border border-slate-300 font-bold bg-white text-slate-800"
                >
                  <option value="all">සියලුම පැකේජ (All Packages - Free, Silver, Gold, Premium)</option>
                  <option value="free">නොමිලේ පමණයි (Free Only on Homepage)</option>
                  <option value="silver">Silver Package</option>
                  <option value="gold">Gold Package</option>
                  <option value="premium">Premium Package</option>
                </select>
              </div>

              <div className="sm:col-span-2 pt-1">
                <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-700">
                  <input
                    type="checkbox"
                    checked={eTier === 'free' || eIsFree}
                    disabled={eTier === 'free'}
                    onChange={(e) => setEIsFree(e.target.checked)}
                    className="w-4 h-4 text-[#092B63] rounded"
                  />
                  <span>මෙම විභාගය Homepage එකේ නොමිලේ පෙන්වන්න (Free on Homepage)</span>
                </label>
              </div>
            </div>

            {/* Questions List in this Exam */}
            <div className="pt-2 border-t border-slate-200 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-extrabold text-xs text-slate-900">
                  විභාගයට ඇතුළත් ප්‍රශ්න ගණන: <span className="text-[#092B63] font-black">{examQuestionsList.length}</span>
                </span>
                <span className="text-[11px] text-slate-500">
                  ප්‍රශ්නයක් සංශෝධනය කිරීමට Edit (✏️) අයිකනය ක්ලික් කරන්න
                </span>
              </div>

              {/* Added Questions List */}
              <div className="max-h-52 overflow-y-auto space-y-2 border rounded-xl p-3 bg-slate-50/60">
                {examQuestionsList.map((q, idx) => (
                  <div
                    key={q.id || idx}
                    className={`p-2.5 rounded-lg bg-white border text-xs flex items-center justify-between gap-2 transition-colors ${
                      editingExamQuestionIndex === idx
                        ? 'border-[#092B63] bg-blue-50/40 ring-1 ring-[#092B63]/20'
                        : 'border-slate-200'
                    }`}
                  >
                    <div className="flex items-center gap-2 truncate min-w-0">
                      <span className="w-5 h-5 rounded-full bg-[#092B63] text-white flex items-center justify-center font-bold text-[10px] shrink-0">
                        {idx + 1}
                      </span>
                      <span className="font-bold text-slate-800 truncate">{q.questionKorean}</span>
                      {q.questionSinhala && (
                        <span className="text-[10px] bg-amber-50 text-amber-800 font-semibold px-1.5 py-0.5 rounded shrink-0 border border-amber-200">
                          📝 Description
                        </span>
                      )}
                      {(q.imageUrl || q.options?.some((o) => Boolean(o.imageUrl))) && (
                        <span className="text-[10px] bg-indigo-50 text-indigo-700 font-semibold px-1.5 py-0.5 rounded shrink-0">
                          📷 Images
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleStartEditExamQuestion(idx)}
                        className="p-1 text-slate-500 hover:text-blue-700 hover:bg-blue-50 rounded cursor-pointer"
                        title="ප්‍රශ්නය සංශෝධනය කරන්න"
                      >
                        <Edit className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveQuestionFromExam(idx)}
                        className="p-1 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded cursor-pointer"
                        title="ප්‍රශ්නය ඉවත් කරන්න"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Add / Edit Question inside Exam Form */}
            <div
              className={`border rounded-xl p-4 space-y-3 text-xs ${
                editingExamQuestionIndex !== null
                  ? 'bg-blue-50/50 border-blue-300'
                  : 'bg-slate-50 border-slate-200'
              }`}
            >
              <div className="font-bold text-slate-900 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {editingExamQuestionIndex !== null ? (
                    <>
                      <Edit className="w-4 h-4 text-[#092B63]" />
                      <span>ප්‍රශ්නය #{editingExamQuestionIndex + 1} සංශෝධනය කරන්න:</span>
                    </>
                  ) : (
                    <>
                      <Plus className="w-4 h-4 text-emerald-600" />
                      <span>විභාගයට නව ප්‍රශ්නයක් එකතු කරන්න (Add Question by Question):</span>
                    </>
                  )}
                </div>
                {editingExamQuestionIndex !== null && (
                  <button
                    type="button"
                    onClick={resetInExamQuestionForm}
                    className="text-[11px] font-bold text-slate-600 hover:text-slate-900 underline cursor-pointer"
                  >
                    අවලංගු කරන්න (Cancel Edit)
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="font-semibold text-slate-700 block mb-0.5">කොරියානු ප්‍රශ්නය (Question Korean) *</label>
                  <input
                    value={eqKorean}
                    onChange={(e) => setEqKorean(e.target.value)}
                    placeholder="උදා: 다음 그림을 보고 맞는 단어나 문장을 고르십시오."
                    className="w-full p-2 rounded border bg-white"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="font-semibold text-slate-700 block mb-0.5">
                    ඩිස්ක්‍රිප්ෂන් (Description - Optional)
                  </label>
                  <textarea
                    rows={3}
                    value={eqSinhala}
                    onChange={(e) => setEqSinhala(e.target.value)}
                    placeholder="ප්‍රශ්නයට අදාළ විස්තරය / ඡේදය / උපදෙස් මෙහි ඇතුළත් කරන්න (විභාගයේදී ප්‍රශ්නයට පහළින් සිසුවාට පෙන්වයි)"
                    className="w-full p-2.5 rounded border bg-white leading-relaxed"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="font-semibold text-slate-700 block mb-0.5">ප්‍රශ්න වර්ගය</label>
                  <select
                    value={eqType}
                    onChange={(e) => setEqType(e.target.value as any)}
                    className="w-full p-2 rounded border bg-white"
                  >
                    <option value="reading">කියවීම (Reading / 읽기)</option>
                    <option value="listening">ඇසීම (Listening / 듣기)</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="font-semibold text-slate-700 block mb-0.5">
                    පොටෝ ලින්ක් එක / Google Image / Google Drive / Embed Code (Optional)
                  </label>
                  <input
                    value={eqImageUrl}
                    onChange={(e) => setEqImageUrl(e.target.value)}
                    placeholder="Google Drive link, Google Image link හෝ <iframe/img> embed code ඇතුළත් කරන්න"
                    className="w-full p-2 rounded border bg-white font-mono text-[11px]"
                  />
                  <span className="text-[10px] text-slate-500 mt-0.5 block">
                    ✓ සිසුන්ට පින්තූරය පමණක් පැහැදිලිව Embed වී පෙනෙන අතර, පින්තූරය මත Touch/Click කිරීමෙන් වෙනත් වෙබ් අඩවි වෙත යාම සම්පූර්ණයෙන්ම අවහිර කර ඇත.
                  </span>

                  {eqImageUrl.trim() && (
                    <div className="mt-2">
                      <ProtectedQuestionImage url={eqImageUrl} alt="Exam Question Preview" compact />
                    </div>
                  )}
                </div>

                {[
                  { id: 1, label: 'විකල්ප 1', text: eqOption1, setText: setEqOption1, img: eqOption1Img, setImg: setEqOption1Img },
                  { id: 2, label: 'විකල්ප 2', text: eqOption2, setText: setEqOption2, img: eqOption2Img, setImg: setEqOption2Img },
                  { id: 3, label: 'විකල්ප 3', text: eqOption3, setText: setEqOption3, img: eqOption3Img, setImg: setEqOption3Img },
                  { id: 4, label: 'විකල්ප 4', text: eqOption4, setText: setEqOption4, img: eqOption4Img, setImg: setEqOption4Img },
                ].map((opt) => (
                  <div key={opt.id} className="p-2.5 rounded-lg border border-slate-200 bg-white space-y-1.5">
                    <label className="font-semibold text-slate-700 block">
                      {opt.label} {opt.id <= 2 ? '*' : '(Optional)'}
                    </label>
                    <input
                      value={opt.text}
                      onChange={(e) => opt.setText(e.target.value)}
                      placeholder={`${opt.label} පෙළ (Text)`}
                      className="w-full p-2 rounded border bg-slate-50/50"
                    />
                    <input
                      value={opt.img}
                      onChange={(e) => opt.setImg(e.target.value)}
                      placeholder={`${opt.label} පින්තූර ලින්ක් (Google Image / Drive / Embed - Optional)`}
                      className="w-full p-2 rounded border bg-slate-50/50 font-mono text-[11px]"
                    />
                    {opt.img.trim() && (
                      <ProtectedQuestionImage url={opt.img} alt={`${opt.label} Preview`} size="option" />
                    )}
                  </div>
                ))}

                <div>
                  <label className="font-semibold text-slate-700 block mb-0.5">නිවැරදි පිළිතුර (1-4)</label>
                  <select
                    value={eqCorrect}
                    onChange={(e) => setEqCorrect(parseInt(e.target.value) || 1)}
                    className="w-full p-2 rounded border bg-white font-bold"
                  >
                    <option value={1}>විකල්ප 1</option>
                    <option value={2}>විකල්ප 2</option>
                    <option value={3}>විකල්ප 3</option>
                    <option value={4}>විකල්ප 4</option>
                  </select>
                </div>

                <div className="flex items-end">
                  <button
                    type="button"
                    onClick={handleAddQuestionToExam}
                    className={`w-full py-2 px-3 rounded-lg text-xs font-bold text-white shadow-2xs cursor-pointer ${
                      editingExamQuestionIndex !== null
                        ? 'bg-[#092B63] hover:bg-[#164B9B]'
                        : 'bg-emerald-600 hover:bg-emerald-700'
                    }`}
                  >
                    {editingExamQuestionIndex !== null
                      ? '✓ මෙම ප්‍රශ්නය යාවත්කාලීන කරන්න (Update)'
                      : '+ මෙම ප්‍රශ්නය විභාගයට එක් කරන්න'}
                  </button>
                </div>
              </div>
            </div>

            {/* Final Publish / Save Actions */}
            <div className="pt-3 border-t border-slate-200 flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  setExamModalOpen(false);
                  setEditingExamId(null);
                  resetInExamQuestionForm();
                }}
                className="px-4 py-2 text-xs font-bold text-slate-600 hover:text-slate-800 cursor-pointer"
              >
                අවලංගු කරන්න
              </button>

              <button
                type="button"
                onClick={handlePublishExam}
                className="px-6 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider text-white bg-[#092B63] hover:bg-[#164B9B] shadow-md flex items-center gap-2 cursor-pointer"
              >
                <Check className="w-4 h-4 text-emerald-400" />
                <span>
                  {editingExamId
                    ? 'වෙනස්කම් සුරකින්න (Save Changes)'
                    : 'Public (ප්‍රකාශයට පත් කරන්න)'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3B. OMR PDF EXAM CREATOR & EDITOR MODAL */}
      {omrModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-slate-900/75 backdrop-blur-xs">
          <form
            onSubmit={handlePublishOmrExam}
            className="relative max-w-4xl w-full bg-white rounded-2xl p-4 sm:p-6 lg:p-8 space-y-5 max-h-[92dvh] overflow-y-auto"
          >
            <div className="flex justify-between items-center border-b pb-3">
              <div>
                <h4 className="font-black text-slate-900 text-base">
                  {editingOmrId
                    ? 'OMR PDF විභාගය සංශෝධනය කරන්න (Edit OMR Exam)'
                    : 'නව OMR PDF විභාගයක් සාදන්න (Create OMR Exam)'}
                </h4>
                <p className="text-xs text-slate-500">
                  ප්‍රශ්න පත්‍රයේ PDF ලින්ක් එක, කාලය, පැකේජ සහ ප්‍රශ්න 1 සිට {oTotalQuestions} දක්වා නිවැරදි OMR පිළිතුරු ලකුණු කරන්න.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setOmrModalOpen(false);
                  setEditingOmrId(null);
                }}
              >
                <X className="w-5 h-5 text-slate-600 hover:text-slate-800" />
              </button>
            </div>

            {/* Metadata + PDF Link */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="sm:col-span-2">
                <label className="font-bold text-slate-700 block mb-1">
                  OMR විභාගයේ නම (Title) *
                </label>
                <input
                  required
                  value={oTitle}
                  onChange={(e) => setOTitle(e.target.value)}
                  placeholder="උදා: EPS-TOPIK Past Paper 2026 - OMR Model 01"
                  className="w-full p-2.5 rounded-lg border border-slate-300 font-bold text-sm"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  සිංහල මාතෘකාව (Optional)
                </label>
                <input
                  value={oSinhalaTitle}
                  onChange={(e) => setOSinhalaTitle(e.target.value)}
                  placeholder="උදා: විභාග ආදර්ශ පත්‍රය 01 (OMR)"
                  className="w-full p-2.5 rounded-lg border border-slate-300"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  විස්තරය (Description - Optional)
                </label>
                <input
                  value={oDescription}
                  onChange={(e) => setODescription(e.target.value)}
                  placeholder="උදා: සැබෑ ප්‍රශ්න පත්‍ර PDF හා OMR පිළිතුරු පත්‍ර පුහුණුව"
                  className="w-full p-2.5 rounded-lg border border-slate-300"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="font-bold text-slate-700 block mb-1">
                  පේපරේ PDF ලින්ක් එක (Google Drive / Direct PDF Link) *
                </label>
                <input
                  required
                  value={oPdfUrl}
                  onChange={(e) => setOPdfUrl(e.target.value)}
                  placeholder="https://drive.google.com/file/d/.../view"
                  className="w-full p-2.5 rounded-lg border border-slate-300 font-mono text-xs"
                />
                {oPdfUrl.trim() && (
                  <div className="mt-1.5 text-[11px] font-semibold">
                    {getPdfResourceLinks(oPdfUrl).previewUrl ? (
                      <span className="text-emerald-700">
                        ✓ වලංගු PDF ලින්ක් එක හඳුනාගත්තා (සිසුන්ට ආරක්ෂිත PDF Reader එක තුළ Download/Share රහිතව පෙන්වයි)
                      </span>
                    ) : (
                      <span className="text-amber-700">
                        ⚠ කරුණාකර Google Drive PDF share link එකක් හෝ direct .pdf link එකක් ලබාදෙන්න.
                      </span>
                    )}
                  </div>
                )}
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  විභාග කාලය (මිනිත්තු) *
                </label>
                <input
                  type="number"
                  min={1}
                  max={240}
                  value={oDuration}
                  onChange={(e) => setODuration(Math.max(1, parseInt(e.target.value, 10) || 50))}
                  className="w-full p-2.5 rounded-lg border border-slate-300 font-bold"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  මුළු ලකුණු (Total Marks)
                </label>
                <input
                  type="number"
                  min={10}
                  max={1000}
                  value={oTotalMarks}
                  onChange={(e) => setOTotalMarks(Math.max(10, parseInt(e.target.value, 10) || 200))}
                  className="w-full p-2.5 rounded-lg border border-slate-300 font-bold"
                />
              </div>
            </div>

            {/* Package Selection Checkboxes */}
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-extrabold text-slate-900">
                  ලබා දෙන පැකේජ් තෝරන්න (Select Target Packages):
                </span>
                <button
                  type="button"
                  onClick={() => setOAllowedTiers(['free', 'silver', 'gold', 'premium'])}
                  className="text-[11px] font-bold text-[#092B63] hover:underline cursor-pointer"
                >
                  සියලුම පැකේජ තෝරන්න (Select All)
                </button>
              </div>

              <div className="flex flex-wrap gap-3">
                {(['free', 'silver', 'gold', 'premium'] as PackageTier[]).map((tier) => {
                  const checked = oAllowedTiers.includes(tier);
                  return (
                    <label
                      key={tier}
                      className={`flex items-center gap-2 px-3 py-2 rounded-xl border font-bold cursor-pointer transition-colors ${
                        checked
                          ? 'bg-blue-50 border-[#092B63] text-[#092B63]'
                          : 'bg-white border-slate-200 text-slate-600'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => handleToggleOmrTier(tier)}
                        className="w-4 h-4 text-[#092B63] rounded"
                      />
                      <span className="uppercase">{tier} Plan</span>
                    </label>
                  );
                })}
              </div>

              <label className="flex items-center gap-2 pt-1 cursor-pointer font-bold text-slate-700">
                <input
                  type="checkbox"
                  checked={oIsFreeOnHomepage}
                  onChange={(e) => setOIsFreeOnHomepage(e.target.checked)}
                  className="w-4 h-4 text-[#092B63] rounded"
                />
                <span>
                  මෙම OMR විභාගය Homepage එකේ නොමිලේ පෙන්වන්න (සටහන: Free සිසුන්ට ප්‍රතිඵල බැලීමට පැකේජයක් අවශ්‍ය වේ)
                </span>
              </label>
            </div>

            {/* Question Count & Interactive OMR Answer Sheet Key Grid */}
            <div className="p-4 rounded-2xl border-2 border-indigo-200 bg-indigo-50/30 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-indigo-100 pb-3">
                <div>
                  <h5 className="font-black text-slate-900 text-sm">
                    OMR ආන්සර් ශීට් (Answer Key) සැකසීම
                  </h5>
                  <p className="text-[11px] text-slate-600">
                    ප්‍රශ්න ගණන තෝරා එක් එක් ප්‍රශ්නයට අදාළ නිවැරදි පිළිතුර (1, 2, 3 හෝ 4) ක්ලික් කර මාක් කරන්න.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-bold text-slate-700">ප්‍රශ්න ගණන:</span>
                  {[20, 40, 50].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => handleOmrQuestionCountChange(preset)}
                      className={`px-2.5 py-1 rounded-lg font-bold border cursor-pointer ${
                        oTotalQuestions === preset
                          ? 'bg-[#092B63] text-white border-[#092B63]'
                          : 'bg-white text-slate-700 border-slate-300'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                  <input
                    type="number"
                    min={1}
                    max={200}
                    value={oTotalQuestions}
                    onChange={(e) =>
                      handleOmrQuestionCountChange(parseInt(e.target.value, 10) || 1)
                    }
                    className="w-16 px-2 py-1 rounded-lg border border-slate-300 bg-white font-black text-center tabular-nums"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-indigo-900 tabular-nums">
                  නිවැරදි පිළිතුරු මාක් කළ ප්‍රශ්න:{' '}
                  {Object.keys(oAnswerKey).filter((k) => Number(k) <= oTotalQuestions).length} /{' '}
                  {oTotalQuestions}
                </span>
                <button
                  type="button"
                  onClick={() => setOAnswerKey({})}
                  className="text-[11px] font-bold text-red-600 hover:underline cursor-pointer"
                >
                  සියල්ල Clear කරන්න
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 max-h-80 overflow-y-auto pr-1">
                {Array.from({ length: oTotalQuestions }, (_, idx) => idx + 1).map((qNum) => {
                  const selected = oAnswerKey[qNum];
                  return (
                    <div
                      key={qNum}
                      className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 text-xs ${
                        selected
                          ? 'bg-white border-emerald-300 shadow-2xs'
                          : 'bg-white/70 border-amber-300'
                      }`}
                    >
                      <span className="font-black text-slate-800 w-8 tabular-nums">
                        Q{String(qNum).padStart(2, '0')}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {[1, 2, 3, 4].map((opt) => {
                          const isKey = selected === opt;
                          return (
                            <button
                              key={opt}
                              type="button"
                              onClick={() =>
                                setOAnswerKey((prev) => ({ ...prev, [qNum]: opt }))
                              }
                              className={`w-7 h-7 rounded-full font-black text-xs border transition-all cursor-pointer ${
                                isKey
                                  ? 'bg-[#092B63] text-white border-[#092B63] scale-105 shadow-xs'
                                  : 'bg-slate-50 text-slate-600 border-slate-300 hover:border-[#092B63]'
                              }`}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => {
                  setOmrModalOpen(false);
                  setEditingOmrId(null);
                }}
                className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 cursor-pointer"
              >
                අවලංගු කරන්න
              </button>
              <button
                type="submit"
                className="px-6 py-2.5 rounded-xl text-xs font-black text-white bg-indigo-700 hover:bg-indigo-800 shadow-sm flex items-center gap-1.5 cursor-pointer"
              >
                <CheckCircle className="w-4 h-4" />
                <span>
                  {editingOmrId
                    ? 'OMR විභාග වෙනස්කම් සුරකින්න'
                    : 'OMR විභාගය Publish කරන්න'}
                </span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* 4. DICTIONARY WORD ADD/EDIT MODAL (Prompt: Korean *, Pronunciation *, Sinhala *, English, Category dynamic from section, Examples optional) */}
      {dictModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-slate-900/75 backdrop-blur-xs">
          <div className="relative max-w-md w-full bg-white rounded-2xl p-4 sm:p-6 space-y-4 max-h-[92dvh] overflow-y-auto">
            <div className="flex justify-between items-center border-b pb-3">
              <h4 className="font-bold text-slate-900 text-sm">
                {editingDictId ? 'වචනය සංශෝධනය කරන්න' : 'නව වචනයක් ඇතුළත් කරන්න'}
              </h4>
              <button onClick={() => setDictModalOpen(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveDict} className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-700">කොරියානු වචනය (Hangul) *</label>
                <input
                  required
                  value={dKorean}
                  onChange={(e) => setDKorean(e.target.value)}
                  placeholder="උදා: 기계"
                  className="w-full p-2 rounded border text-sm font-bold"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700">උච්චාරණය (Pronunciation) *</label>
                <input
                  required
                  value={dPronunciation}
                  onChange={(e) => setDPronunciation(e.target.value)}
                  placeholder="උදා: gigye"
                  className="w-full p-2 rounded border font-mono"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700">සිංහල තේරුම (Sinhala Meaning) *</label>
                <input
                  required
                  value={dSinhala}
                  onChange={(e) => setDSinhala(e.target.value)}
                  placeholder="උදා: යන්ත්‍රය / මැෂිම"
                  className="w-full p-2 rounded border font-semibold"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700">ඉංග්‍රීසි තේරුම (English Meaning - Optional)</label>
                <input
                  value={dEnglish}
                  onChange={(e) => setDEnglish(e.target.value)}
                  placeholder="උදා: Machine / Equipment"
                  className="w-full p-2 rounded border"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700">කාණ්ඩය (Category)</label>
                <select
                  value={dCategory}
                  onChange={(e) => setDCategory(e.target.value)}
                  className="w-full p-2 rounded border bg-white font-semibold"
                >
                  {dictionaryCategories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
                <span className="text-[10px] text-slate-500 mt-0.5 block">
                  * Admin panel එකේ කාණ්ඩ කළමනාකරණයෙන් ඇතුළත් කළ කාණ්ඩ මෙහි පෙන්වයි.
                </span>
              </div>

              <div>
                <label className="font-bold text-slate-700">උදාහරණ කොරියානු වාක්‍යය (Optional)</label>
                <input
                  value={dExampleKorean}
                  onChange={(e) => setDExampleKorean(e.target.value)}
                  className="w-full p-2 rounded border"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700">උදාහරණ සිංහල තේරුම (Optional)</label>
                <input
                  value={dExampleSinhala}
                  onChange={(e) => setDExampleSinhala(e.target.value)}
                  className="w-full p-2 rounded border"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDictModalOpen(false)}
                  className="px-4 py-2 text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#092B63] text-white rounded-lg font-bold shadow-2xs"
                >
                  Save Word
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 5. STUDENT EDIT MODAL */}
      {studentEditModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-slate-900/75 backdrop-blur-xs">
          <div className="relative max-w-md w-full bg-white rounded-2xl p-4 sm:p-6 space-y-4 max-h-[92dvh] overflow-y-auto">
            <div className="flex justify-between items-center border-b pb-3">
              <h4 className="font-bold text-slate-900 text-sm">සිසුවාගේ දත්ත සංශෝධනය (Edit Student)</h4>
              <button onClick={() => setStudentEditModalOpen(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveStudent} className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-700">සම්පූර්ණ නම *</label>
                <input
                  required
                  value={sName}
                  onChange={(e) => setSName(e.target.value)}
                  className="w-full p-2 rounded border"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700">WhatsApp අංකය *</label>
                <input
                  required
                  value={sWhatsapp}
                  onChange={(e) => setSWhatsapp(e.target.value)}
                  className="w-full p-2 rounded border"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700">Email ලිපිනය</label>
                <input
                  type="email"
                  value={sEmail}
                  onChange={(e) => setSEmail(e.target.value)}
                  className="w-full p-2 rounded border"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700">පරිශීලක නාමය (Username)</label>
                <input
                  value={sUsername}
                  onChange={(e) => setSUsername(e.target.value)}
                  className="w-full p-2 rounded border font-mono"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700">පැකේජය (Package Tier)</label>
                <select
                  value={sTier}
                  onChange={(e) => setSTier(e.target.value as any)}
                  className="w-full p-2 rounded border bg-white font-bold"
                >
                  <option value="free">Free Plan</option>
                  <option value="silver">Silver Package</option>
                  <option value="gold">Gold Package</option>
                  <option value="premium">Premium Package</option>
                </select>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setStudentEditModalOpen(false)}
                  className="px-4 py-2 text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#092B63] text-white rounded-lg font-bold shadow-2xs"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 6. MANUAL PACKAGE UPGRADE MODAL */}
      {upgradeModalOpen && upgradingStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-slate-900/75 backdrop-blur-xs">
          <div className="relative max-w-md w-full bg-white rounded-2xl p-4 sm:p-6 space-y-4 max-h-[92dvh] overflow-y-auto">
            <div className="flex justify-between items-center border-b pb-3">
              <h4 className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-amber-500" />
                <span>මැනුවල් පැකේජ් Upgrade කිරීම</span>
              </h4>
              <button onClick={() => setUpgradeModalOpen(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                <div className="font-extrabold text-slate-900">{upgradingStudent.name}</div>
                <div className="text-slate-500 text-[11px]">
                  {upgradingStudent.whatsapp} · වත්මන් පැකේජය: <span className="uppercase font-bold text-blue-900">{upgradingStudent.packageTier}</span>
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">නව පැකේජය තෝරන්න (Upgrade Tier):</label>
                <select
                  value={targetUpgradeTier}
                  onChange={(e) => setTargetUpgradeTier(e.target.value as any)}
                  className="w-full p-2.5 rounded-lg border border-slate-300 font-bold bg-white"
                >
                  <option value="premium">⭐ Premium Plan (අවුරුදු 2 / 730 Days)</option>
                  <option value="gold">Gold Package (මාස 6 / 180 Days)</option>
                  <option value="silver">Silver Package (මාස 1 / 30 Days)</option>
                  <option value="free">Free Plan</option>
                </select>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">වලංගු කාල සීමාව:</label>
                <select
                  value={upgradeDuration}
                  onChange={(e) => setUpgradeDuration(e.target.value as any)}
                  className="w-full p-2.5 rounded-lg border border-slate-300 bg-white"
                >
                  <option value="2_years">අවුරුදු 2ක් (2 Years · දින 730)</option>
                  <option value="6_months">මාස 6ක් (6 Months · දින 180)</option>
                  <option value="1_month">මාස 1ක් (1 Month · දින 30)</option>
                </select>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setUpgradeModalOpen(false)}
                  className="px-4 py-2 text-slate-600 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmUpgrade}
                  className="px-5 py-2 bg-amber-500 hover:bg-amber-600 text-slate-950 rounded-lg font-black shadow-2xs"
                >
                  පැකේජය Upgrade කරන්න
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 7. REVIEW ADD / EDIT MODAL */}
      {reviewAdminModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-slate-900/75 backdrop-blur-xs">
          <div className="relative max-w-lg w-full bg-white rounded-2xl p-4 sm:p-6 space-y-4 max-h-[92dvh] overflow-y-auto">
            <div className="flex justify-between items-center border-b pb-3">
              <h4 className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
                <span>{editingReviewAdminId ? 'ඇගයීම සංශෝධනය කරන්න' : 'නව ශිෂ්‍ය ඇගයීමක් එක් කරන්න'}</span>
              </h4>
              <button onClick={() => setReviewAdminModalOpen(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveReviewAdmin} className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">සිසුවාගේ නම *</label>
                <input
                  type="text"
                  required
                  placeholder="උදා: කසුන් මධුසංක"
                  value={rAdminName}
                  onChange={(e) => setRAdminName(e.target.value)}
                  className="w-full p-2.5 rounded-lg border border-slate-300"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">දිස්ත්‍රික්කය</label>
                  <input
                    type="text"
                    placeholder="උදා: කුරුණෑගල"
                    value={rAdminDistrict}
                    onChange={(e) => setRAdminDistrict(e.target.value)}
                    className="w-full p-2.5 rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">තත්ත්වය / විභාග ලකුණු</label>
                  <input
                    type="text"
                    placeholder="උදා: EPS-TOPIK 190/200"
                    value={rAdminStatus}
                    onChange={(e) => setRAdminStatus(e.target.value)}
                    className="w-full p-2.5 rounded-lg border border-slate-300"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">තරු ගණන (Rating 1 - 5) *</label>
                <div className="flex items-center gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      type="button"
                      key={star}
                      onClick={() => setRAdminRating(star)}
                      className="p-1 hover:scale-110 transition-transform"
                    >
                      <Star
                        className={`w-6 h-6 ${
                          star <= rAdminRating ? 'text-amber-400 fill-amber-400' : 'text-slate-300'
                        }`}
                      />
                    </button>
                  ))}
                  <span className="text-amber-700 font-extrabold ml-2">{rAdminRating} / 5 තරු</span>
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">විස්තරය / අදහස (Review Description) *</label>
                <textarea
                  required
                  rows={4}
                  placeholder="සිසුවාගේ අදහස හෝ ප්‍රකාශය ඇතුළත් කරන්න..."
                  value={rAdminDesc}
                  onChange={(e) => setRAdminDesc(e.target.value)}
                  className="w-full p-2.5 rounded-lg border border-slate-300"
                />
              </div>

              <div className="flex items-center gap-6 pt-1">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rAdminVerified}
                    onChange={(e) => setRAdminVerified(e.target.checked)}
                    className="w-4 h-4 text-[#092B63] rounded"
                  />
                  <span className="font-semibold text-slate-700">Verified Student ලාංඡනය</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rAdminVisible}
                    onChange={(e) => setRAdminVisible(e.target.checked)}
                    className="w-4 h-4 text-[#092B63] rounded"
                  />
                  <span className="font-semibold text-slate-700">Home Page එකෙහි පෙන්වන්න</span>
                </label>
              </div>

              <div className="pt-3 border-t flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReviewAdminModalOpen(false)}
                  className="px-4 py-2 text-slate-600 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#092B63] hover:bg-[#164B9B] text-white rounded-lg font-bold shadow-xs"
                >
                  {editingReviewAdminId ? 'සංශෝධනය කරන්න' : 'ඇගයීම සුරකින්න'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 8. BANNER AD ADD / EDIT MODAL */}
      {bannerModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-slate-900/75 backdrop-blur-xs">
          <div className="relative max-w-lg w-full bg-white rounded-2xl p-4 sm:p-6 space-y-4 max-h-[92dvh] overflow-y-auto">
            <div className="flex justify-between items-center border-b pb-3">
              <h4 className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                <ImageIcon className="w-4 h-4 text-blue-600" />
                <span>{editingBannerId ? 'බැනරය සංශෝධනය කරන්න' : 'නව Auto-sliding බැනරයක් එක් කරන්න'}</span>
              </h4>
              <button onClick={() => setBannerModalOpen(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveBanner} className="space-y-3 text-xs">
              <div className="bg-amber-50 border border-amber-200 text-amber-900 p-2.5 rounded-lg text-[11px] leading-relaxed">
                📌 <strong>නිර්දේශිත ප්‍රමාණය: 1200 x 400 pixels (3:1 Aspect Ratio)</strong> හෝ 1600 x 500 pixels. Google Drive share link එකක් ඇතුළත් කළ විට ස්වයංක්‍රීයව embed වේ.
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">මාතෘකාව (Banner Title) *</label>
                <input
                  type="text"
                  required
                  placeholder="උදා: 2026/2027 EPS-TOPIK UBT Online Exam Marathon"
                  value={bTitle}
                  onChange={(e) => setBTitle(e.target.value)}
                  className="w-full p-2.5 rounded-lg border border-slate-300 font-semibold"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">උප මාතෘකාව / විස්තරය (Subtitle - Optional)</label>
                <textarea
                  rows={2}
                  placeholder="උදා: විභාග රටාවටම සකස් කළ Mock Exams 100+ සමඟින් ලකුණු මට්ටම ඉහළ නංවාගන්න."
                  value={bSubtitle}
                  onChange={(e) => setBSubtitle(e.target.value)}
                  className="w-full p-2.5 rounded-lg border border-slate-300"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  පින්තූර සබැඳිය / Google Drive Link *
                </label>
                <input
                  type="text"
                  required
                  placeholder="https://drive.google.com/file/d/FILE_ID/view?usp=sharing හෝ Direct URL"
                  value={bImageUrl}
                  onChange={(e) => setBImageUrl(e.target.value)}
                  className="w-full p-2.5 rounded-lg border border-slate-300 font-mono text-[11px]"
                />
                {formatGoogleDriveUrl(bImageUrl) && (
                  <div className="mt-2 aspect-[3/1] rounded-xl overflow-hidden bg-slate-900 border">
                    <img
                      src={formatGoogleDriveUrl(bImageUrl)}
                      alt="Banner Preview"
                      className="w-full h-full object-contain sm:object-cover"
                      onError={(e) => (e.currentTarget.style.display = 'none')}
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">ක්ලික් කළ විට යා යුතු Link</label>
                  <input
                    type="text"
                    placeholder="#packages හෝ ubt_exam හෝ books"
                    value={bTargetUrl}
                    onChange={(e) => setBTargetUrl(e.target.value)}
                    className="w-full p-2.5 rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Badge ලේබලය (Badge Text)</label>
                  <input
                    type="text"
                    placeholder="උදා: HOT OFFER හෝ 100% නොමිලේ"
                    value={bBadgeText}
                    onChange={(e) => setBBadgeText(e.target.value)}
                    className="w-full p-2.5 rounded-lg border border-slate-300"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center pt-1">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">ප්‍රදර්ශනය වන අනුපිළිවෙල (Order)</label>
                  <input
                    type="number"
                    min={1}
                    value={bOrder}
                    onChange={(e) => setBOrder(parseInt(e.target.value) || 1)}
                    className="w-full p-2.5 rounded-lg border border-slate-300"
                  />
                </div>
                <div className="pt-4">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={bIsActive}
                      onChange={(e) => setBIsActive(e.target.checked)}
                      className="w-4 h-4 text-[#092B63] rounded"
                    />
                    <span className="font-bold text-slate-800">Active (ප්‍රදර්ශනය කරන්න)</span>
                  </label>
                </div>
              </div>

              <div className="pt-3 border-t flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setBannerModalOpen(false)}
                  className="px-4 py-2 text-slate-600 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#092B63] hover:bg-[#164B9B] text-white rounded-lg font-bold shadow-xs"
                >
                  {editingBannerId ? 'සංශෝධනය කරන්න' : 'බැනරය සුරකින්න'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 9. POPUP AD ADD / EDIT MODAL */}
      {popupModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-slate-900/75 backdrop-blur-xs">
          <div className="relative max-w-lg w-full bg-white rounded-2xl p-4 sm:p-6 space-y-4 max-h-[92dvh] overflow-y-auto">
            <div className="flex justify-between items-center border-b pb-3">
              <h4 className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-amber-500" />
                <span>{editingPopupId ? 'Popup ඇඩ් එක සංශෝධනය කරන්න' : 'නව Popup ඇඩ් එකක් නිර්මාණය කරන්න'}</span>
              </h4>
              <button onClick={() => setPopupModalOpen(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSavePopup} className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">මාතෘකාව (Popup Title) *</label>
                <input
                  type="text"
                  required
                  placeholder="උදා: 🔥 2026 EPS-TOPIK විශේෂ සූදානම් පැකේජය!"
                  value={pTitle}
                  onChange={(e) => setPTitle(e.target.value)}
                  className="w-full p-2.5 rounded-lg border border-slate-300 font-semibold"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">විස්තරය (Popup Description) *</label>
                <textarea
                  required
                  rows={3}
                  placeholder="Popup එකේ දිස්විය යුතු විස්තරය ලියන්න..."
                  value={pDescription}
                  onChange={(e) => setPDescription(e.target.value)}
                  className="w-full p-2.5 rounded-lg border border-slate-300"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  ඡායාරූප සබැඳිය / Google Drive Link (Optional)
                </label>
                <input
                  type="text"
                  placeholder="https://drive.google.com/file/d/FILE_ID/view?usp=sharing හෝ Direct URL"
                  value={pImageUrl}
                  onChange={(e) => setPImageUrl(e.target.value)}
                  className="w-full p-2.5 rounded-lg border border-slate-300 font-mono text-[11px]"
                />
                {formatGoogleDriveUrl(pImageUrl) && (
                  <div className="mt-2 aspect-video rounded-xl overflow-hidden bg-slate-900 border max-h-32">
                    <img
                      src={formatGoogleDriveUrl(pImageUrl)}
                      alt="Popup Preview"
                      className="w-full h-full object-contain sm:object-cover"
                      onError={(e) => (e.currentTarget.style.display = 'none')}
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">බටන් පෙළ (Button Label)</label>
                  <input
                    type="text"
                    placeholder="උදා: පැකේජය ලබාගන්න"
                    value={pCtaText}
                    onChange={(e) => setPCtaText(e.target.value)}
                    className="w-full p-2.5 rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Button Action / URL</label>
                  <input
                    type="text"
                    placeholder="#packages හෝ ubt_exam"
                    value={pCtaUrl}
                    onChange={(e) => setPCtaUrl(e.target.value)}
                    className="w-full p-2.5 rounded-lg border border-slate-300"
                  />
                </div>
              </div>

              {/* Requirement: Delay in seconds & Placement selector */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 bg-slate-50 rounded-xl border border-slate-200">
                <div>
                  <label className="font-bold text-slate-800 block mb-1">
                    පෙන්විය යුතු කාල ප්‍රමාදය (තත්පර වලින්) *
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={60}
                    required
                    value={pDelaySeconds}
                    onChange={(e) => setPDelaySeconds(parseInt(e.target.value) || 3)}
                    className="w-full p-2.5 rounded-lg border border-slate-300 font-bold bg-white"
                  />
                  <span className="text-[10px] text-slate-500 mt-0.5 block">
                    පරිශීලකයා පැමිණ තත්පර කීයකින් පෙන්විය යුතුද
                  </span>
                </div>

                <div>
                  <label className="font-bold text-slate-800 block mb-1">
                    පෙන්විය යුතු ස්ථානය (Target Placement) *
                  </label>
                  <select
                    value={pTargetPlacement}
                    onChange={(e) => setPTargetPlacement(e.target.value as any)}
                    className="w-full p-2.5 rounded-lg border border-slate-300 font-bold bg-white"
                  >
                    <option value="home">හෝම් පේජ් එක පමණක් (Home Only)</option>
                    <option value="dashboard">සිසුන්ගේ ඩෑෂ්බෝඩ් එක පමණක්</option>
                    <option value="all">සියලුම පිටු (Home & Dashboard)</option>
                  </select>
                  <span className="text-[10px] text-slate-500 mt-0.5 block">
                    Admin Panel එක හැර අනෙකුත් පිටුවල
                  </span>
                </div>
              </div>

              <div className="pt-1">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pIsActive}
                    onChange={(e) => setPIsActive(e.target.checked)}
                    className="w-4 h-4 text-[#092B63] rounded"
                  />
                  <span className="font-bold text-slate-800">Active (ප්‍රදර්ශනය කරන්න)</span>
                </label>
              </div>

              <div className="pt-3 border-t flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPopupModalOpen(false)}
                  className="px-4 py-2 text-slate-600 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#092B63] hover:bg-[#164B9B] text-white rounded-lg font-bold shadow-xs"
                >
                  {editingPopupId ? 'සංශෝධනය කරන්න' : 'Popup ඇඩ් එක සුරකින්න'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 10. NOTIFICATION AD ADD / EDIT MODAL */}
      {notifModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-slate-900/75 backdrop-blur-xs">
          <div className="relative max-w-lg w-full bg-white rounded-2xl p-4 sm:p-6 space-y-4 max-h-[92dvh] overflow-y-auto">
            <div className="flex justify-between items-center border-b pb-3">
              <h4 className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                <Bell className="w-4 h-4 text-indigo-600" />
                <span>{editingNotifId ? 'Notification ඇඩ් එක සංශෝධනය කරන්න' : 'නව Notification ඇඩ් එකක් නිර්මාණය කරන්න'}</span>
              </h4>
              <button onClick={() => setNotifModalOpen(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveNotif} className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">මාතෘකාව (Notification Title) *</label>
                <input
                  type="text"
                  required
                  placeholder="උදා: 📢 නව UBT Model Exams පද්ධතියට එක් කළා!"
                  value={nTitle}
                  onChange={(e) => setNTitle(e.target.value)}
                  className="w-full p-2.5 rounded-lg border border-slate-300 font-semibold"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">පණිවිඩය (Message) *</label>
                <textarea
                  required
                  rows={3}
                  placeholder="පෙන්විය යුතු කෙටි පණිවිඩය ඇතුළත් කරන්න..."
                  value={nMessage}
                  onChange={(e) => setNMessage(e.target.value)}
                  className="w-full p-2.5 rounded-lg border border-slate-300"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">වර්ගය (Type / Color)</label>
                  <select
                    value={nType}
                    onChange={(e) => setNType(e.target.value as any)}
                    className="w-full p-2.5 rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="info">නිල් (Info / Standard)</option>
                    <option value="warning">තැඹිලි (Warning / Alert)</option>
                    <option value="success">කොළ (Success / Good News)</option>
                    <option value="urgent">රතු (Urgent / Important)</option>
                  </select>
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    පෙන්විය යුතු ස්ථානය (Target Placement) *
                  </label>
                  <select
                    value={nTargetPlacement}
                    onChange={(e) => setNTargetPlacement(e.target.value as any)}
                    className="w-full p-2.5 rounded-lg border border-slate-300 bg-white font-bold"
                  >
                    <option value="all">හෝම් පේජ් සහ සියලුම සිසුන්ගේ ඩෑෂ්බෝඩ් (All)</option>
                    <option value="home">හෝම් පේජ් එක පමණක් (Home Only)</option>
                    <option value="dashboard">සිසුන්ගේ ඩෑෂ්බෝඩ් එක පමණක්</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">බටන් පෙළ (Button Label - Optional)</label>
                  <input
                    type="text"
                    placeholder="උදා: විභාගය කරන්න"
                    value={nActionText}
                    onChange={(e) => setNActionText(e.target.value)}
                    className="w-full p-2.5 rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Action URL / View</label>
                  <input
                    type="text"
                    placeholder="ubt_exam හෝ #packages"
                    value={nActionUrl}
                    onChange={(e) => setNActionUrl(e.target.value)}
                    className="w-full p-2.5 rounded-lg border border-slate-300"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Icon / Google Drive Image URL (Optional)</label>
                <input
                  type="text"
                  placeholder="Google Drive හෝ Direct Image URL"
                  value={nImageUrl}
                  onChange={(e) => setNImageUrl(e.target.value)}
                  className="w-full p-2.5 rounded-lg border border-slate-300 font-mono text-[11px]"
                />
              </div>

              <div className="pt-1">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={nIsActive}
                    onChange={(e) => setNIsActive(e.target.checked)}
                    className="w-4 h-4 text-[#092B63] rounded"
                  />
                  <span className="font-bold text-slate-800">Active (ප්‍රදර්ශනය කරන්න)</span>
                </label>
              </div>

              <div className="pt-3 border-t flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setNotifModalOpen(false)}
                  className="px-4 py-2 text-slate-600 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#092B63] hover:bg-[#164B9B] text-white rounded-lg font-bold shadow-xs"
                >
                  {editingNotifId ? 'සංශෝධනය කරන්න' : 'Notification එක සුරකින්න'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 10. PACKAGE EDIT MODAL */}
      {packageModalOpen && editingPkg && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-slate-900/75 backdrop-blur-xs">
          <div className="relative max-w-xl w-full bg-white rounded-2xl p-4 sm:p-6 space-y-4 max-h-[92dvh] overflow-y-auto">
            <div className="flex justify-between items-center border-b pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-blue-50 text-[#092B63] flex items-center justify-center font-bold">
                  <Package className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="font-black text-slate-900 text-sm">
                    {editingPkg.name} ({editingPkg.tier.toUpperCase()}) සංස්කරණය
                  </h4>
                  <p className="text-[11px] text-slate-500">මිල, වට්ටම් සහ දෛනික පරිශීලන සීමාවන් සකසන්න</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPackageModalOpen(false)}
                className="text-slate-600 hover:text-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSavePackage} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">පැකේජයේ නම (Title) *</label>
                  <input
                    type="text"
                    required
                    value={pkgName}
                    onChange={(e) => setPkgName(e.target.value)}
                    className="w-full p-2.5 rounded-lg border border-slate-300 font-bold"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Badge ලේබලය (උදා: MOST POPULAR)</label>
                  <input
                    type="text"
                    placeholder="උදා: POPULAR, BEST VALUE"
                    value={pkgBadge}
                    onChange={(e) => setPkgBadge(e.target.value)}
                    className="w-full p-2.5 rounded-lg border border-slate-300"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">විස්තරය (Subtitle / Description) *</label>
                <textarea
                  rows={2}
                  required
                  value={pkgSubtitle}
                  onChange={(e) => setPkgSubtitle(e.target.value)}
                  className="w-full p-2.5 rounded-lg border border-slate-300"
                />
              </div>

              {/* Pricing & Discounts */}
              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
                <div className="font-extrabold text-slate-800 text-xs flex items-center gap-1.5">
                  <DollarSign className="w-4 h-4 text-emerald-600" />
                  මිල ගණන් සහ වට්ටම් (Pricing & Discounts)
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">සාමාන්‍ය මිල (රු.)</label>
                    <input
                      type="number"
                      min={0}
                      value={pkgRegularPrice}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setPkgRegularPrice(val);
                        if (val > 0 && pkgDiscountedPrice > 0 && val >= pkgDiscountedPrice) {
                          setPkgDiscountPercentage(Math.round(((val - pkgDiscountedPrice) / val) * 100));
                        }
                      }}
                      className="w-full p-2.5 rounded-lg border border-slate-300 font-bold font-mono"
                    />
                  </div>

                  <div>
                    <label className="font-bold text-slate-700 block mb-1">වට්ටම් කළ මිල (රු.) *</label>
                    <input
                      type="number"
                      min={0}
                      required
                      value={pkgDiscountedPrice}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setPkgDiscountedPrice(val);
                        if (pkgRegularPrice > 0 && val >= 0 && pkgRegularPrice >= val) {
                          setPkgDiscountPercentage(Math.round(((pkgRegularPrice - val) / pkgRegularPrice) * 100));
                        }
                      }}
                      className="w-full p-2.5 rounded-lg border border-slate-300 font-bold font-mono text-emerald-700"
                    />
                  </div>

                  <div>
                    <label className="font-bold text-slate-700 block mb-1">වට්ටම (Discount %)</label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={pkgDiscountPercentage}
                      onChange={(e) => setPkgDiscountPercentage(Number(e.target.value))}
                      className="w-full p-2.5 rounded-lg border border-slate-300 font-mono"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">වලංගු කාලය (Duration Text)</label>
                    <input
                      type="text"
                      placeholder="උදා: මාස 3 ක් වලංගුයි"
                      value={pkgDurationText}
                      onChange={(e) => setPkgDurationText(e.target.value)}
                      className="w-full p-2.5 rounded-lg border border-slate-300"
                    />
                  </div>

                  <div>
                    <label className="font-bold text-slate-700 block mb-1">වලංගු දින ගණන (Days — Silver: 30, Gold: 180, Premium: 730)</label>
                    <input
                      type="number"
                      min={0}
                      value={pkgDurationDays}
                      onChange={(e) => setPkgDurationDays(Number(e.target.value))}
                      className="w-full p-2.5 rounded-lg border border-slate-300 font-mono"
                    />
                  </div>
                </div>
              </div>

              {/* Limits Configuration */}
              <div className="p-3.5 bg-blue-50/60 rounded-xl border border-blue-200 space-y-3">
                <div className="font-extrabold text-[#092B63] text-xs flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <Zap className="w-4 h-4 text-amber-500" />
                    දෛනික සීමාවන් (Daily Usage Limits)
                  </span>
                  <span className="text-[10px] font-bold text-blue-700 bg-blue-100 px-2 py-0.5 rounded-md">
                    -1 යනු අසීමිත (Unlimited) වේ
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">
                      දිනකට ප්‍රශ්න ගණන
                    </label>
                    <input
                      type="number"
                      min={-1}
                      value={pkgDailyQuestions}
                      onChange={(e) => setPkgDailyQuestions(Number(e.target.value))}
                      className="w-full p-2.5 rounded-lg border border-slate-300 font-mono font-bold"
                    />
                    <span className="text-[10px] text-slate-500 mt-0.5 block">
                      {pkgDailyQuestions === -1 ? 'අසීමිතයි' : `දිනකට ${pkgDailyQuestions}`}
                    </span>
                  </div>

                  <div>
                    <label className="font-bold text-slate-700 block mb-1">
                      දිනකට UBT Exams ගණන
                    </label>
                    <input
                      type="number"
                      min={-1}
                      value={pkgDailyUbtExams}
                      onChange={(e) => setPkgDailyUbtExams(Number(e.target.value))}
                      className="w-full p-2.5 rounded-lg border border-slate-300 font-mono font-bold"
                    />
                    <span className="text-[10px] text-slate-500 mt-0.5 block">
                      {pkgDailyUbtExams === -1 ? 'අසීමිතයි' : `දිනකට ${pkgDailyUbtExams}`}
                    </span>
                  </div>

                  <div>
                    <label className="font-bold text-slate-700 block mb-1">
                      දිනකට වචන සෙවීම්
                    </label>
                    <input
                      type="number"
                      min={-1}
                      value={pkgDailyDictSearches}
                      onChange={(e) => setPkgDailyDictSearches(Number(e.target.value))}
                      className="w-full p-2.5 rounded-lg border border-slate-300 font-mono font-bold"
                    />
                    <span className="text-[10px] text-slate-500 mt-0.5 block">
                      {pkgDailyDictSearches === -1 ? 'අසීමිතයි' : `දිනකට ${pkgDailyDictSearches}`}
                    </span>
                  </div>
                </div>
              </div>

              {/* Features List */}
              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  විශේෂාංග ලැයිස්තුව (එක් පේළියකට එකක් බැගින්)
                </label>
                <textarea
                  rows={5}
                  value={pkgFeatures}
                  onChange={(e) => setPkgFeatures(e.target.value)}
                  className="w-full p-2.5 rounded-lg border border-slate-300 font-mono text-[11px] leading-relaxed"
                  placeholder="විශේෂාංග එකින් එක නව පේළියකින් ඇතුළත් කරන්න"
                />
              </div>

              {/* Popular checkbox */}
              <div className="pt-1">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pkgIsPopular}
                    onChange={(e) => setPkgIsPopular(e.target.checked)}
                    className="w-4 h-4 text-[#092B63] rounded"
                  />
                  <span className="font-bold text-slate-800">
                    Featured / Popular පැකේජය ලෙස පෙන්වන්න (Highlight as Recommended)
                  </span>
                </label>
              </div>

              <div className="pt-3 border-t flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPackageModalOpen(false)}
                  className="px-4 py-2 text-slate-600 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#092B63] hover:bg-[#164B9B] text-white rounded-lg font-bold shadow-xs cursor-pointer"
                >
                  පැකේජය සුරකින්න (Save Changes)
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* STUDY RESOURCE (PDF + EMBEDDED AUDIO + ACCESS CHECKBOXES) MODAL */}
      {resourceModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-slate-900/75 backdrop-blur-xs">
          <div className="relative max-w-2xl w-full bg-white rounded-2xl p-4 sm:p-6 space-y-5 max-h-[92dvh] overflow-y-auto">
            <div className="flex justify-between items-center border-b pb-3">
              <div>
                <h4 className="font-black text-slate-900 text-base">
                  {editingResourceId
                    ? 'PDF සහ ශබ්ද පට සම්පත සංශෝධනය කරන්න'
                    : 'නව PDF සහ ශබ්ද පට සම්පතක් එක් කරන්න'}
                </h4>
                <p className="text-xs text-slate-500">
                  මුල් පිටුවට හෝ අදාළ පැකේජ වලට පෙන්වීම සඳහා පහත කොටු (Checkboxes) ටික් කරන්න.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setResourceModalOpen(false)}
                className="p-1 text-slate-600 hover:text-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveStudyResource} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="font-bold text-slate-700 block mb-1">
                    PDF පොතේ / සම්පතේ නම (Title) *
                  </label>
                  <input
                    required
                    value={resTitle}
                    onChange={(e) => setResTitle(e.target.value)}
                    placeholder="උදා: EPS-TOPIK Book 1 / විශේෂ ව්‍යාකරණ PDF"
                    className="w-full p-2.5 rounded-lg border border-slate-300 font-bold"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    කොරියානු මාතෘකාව (Optional)
                  </label>
                  <input
                    value={resKoreanTitle}
                    onChange={(e) => setResKoreanTitle(e.target.value)}
                    placeholder="උදා: 한국어 표준교재 1권"
                    className="w-full p-2.5 rounded-lg border border-slate-300"
                  />
                </div>

                <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">
                      පොතේ කාණ්ඩය (PDF Category) *
                    </label>
                    <select
                      value={resCategory}
                      onChange={(e) => setResCategory(e.target.value)}
                      className="w-full p-2.5 rounded-lg border border-slate-300 bg-white font-semibold text-slate-800"
                    >
                      {STUDY_RESOURCE_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                      <option value="__custom__">+ වෙනත් කාණ්ඩයක් (Custom Category)</option>
                    </select>
                  </div>

                  {resCategory === '__custom__' && (
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">
                        නව කාණ්ඩයේ නම (Custom Category Name) *
                      </label>
                      <input
                        required
                        value={resCustomCategory}
                        onChange={(e) => setResCustomCategory(e.target.value)}
                        placeholder="උදා: කර්මාන්තශාලා වචන මාලාව"
                        className="w-full p-2.5 rounded-lg border border-slate-300"
                      />
                    </div>
                  )}
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    ගොනු ප්‍රමාණය (File Size - Optional)
                  </label>
                  <input
                    value={resFileSize}
                    onChange={(e) => setResFileSize(e.target.value)}
                    placeholder="උදා: 24.5 MB (PDF)"
                    className="w-full p-2.5 rounded-lg border border-slate-300"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="font-bold text-slate-700 block mb-1">
                    විස්තරය (Description - Optional)
                  </label>
                  <textarea
                    rows={2}
                    value={resDesc}
                    onChange={(e) => setResDesc(e.target.value)}
                    placeholder="මෙම PDF එකේ අන්තර්ගත පාඩම් පිළිබඳ කෙටි විස්තරයක්..."
                    className="w-full p-2.5 rounded-lg border border-slate-300"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="font-bold text-slate-700 block mb-1">
                    PDF ගොනු සබැඳිය (Google Drive / Direct PDF Link) *
                  </label>
                  <input
                    required
                    value={resPdfUrl}
                    onChange={(e) => setResPdfUrl(e.target.value)}
                    placeholder="https://drive.google.com/file/d/.../view හෝ Direct PDF link"
                    className="w-full p-2.5 rounded-lg border border-slate-300 font-mono text-[11px]"
                  />
                </div>
              </div>

              {/* Associated Audio / Sound Embed Section */}
              <div className="p-4 rounded-xl bg-indigo-50/60 border border-indigo-200 space-y-3">
                <div className="flex items-center gap-1.5 font-extrabold text-indigo-950">
                  <Headphones className="w-4 h-4 text-indigo-600" />
                  <span>මෙම PDF එකට අදාළ ශබ්ද පටය (Sound / Audio Embed - Optional)</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">
                      ශබ්ද පටයේ මාතෘකාව (Audio Title)
                    </label>
                    <input
                      value={resAudioTitle}
                      onChange={(e) => setResAudioTitle(e.target.value)}
                      placeholder="උදා: Lesson 1 - 30 Listening Audio"
                      className="w-full p-2 rounded-lg border border-slate-300 bg-white"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">
                      කාලසීමාව (Duration - Optional)
                    </label>
                    <input
                      value={resAudioDuration}
                      onChange={(e) => setResAudioDuration(e.target.value)}
                      placeholder="උදා: 14:30"
                      className="w-full p-2 rounded-lg border border-slate-300 bg-white"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="font-bold text-slate-700 block mb-1">
                      ශබ්ද ගොනු ලින්ක් එක / ZIP Pack ලින්ක් එක හෝ Embed Code (Google Drive ZIP, MP3, YouTube, iframe)
                    </label>
                    <input
                      value={resAudioUrl}
                      onChange={(e) => setResAudioUrl(e.target.value)}
                      placeholder="https://drive.google.com/file/d/.../view (ZIP හෝ MP3) හෝ .mp3 / <iframe src='...'></iframe>"
                      className="w-full p-2 rounded-lg border border-slate-300 bg-white font-mono text-[11px]"
                    />
                    <span className="text-[10px] text-indigo-700 mt-1 block">
                      ✓ Google Drive ZIP ගොනුවක් ඇතුළත් කළහොත් එහි ඇති සියලුම Audio Clips ස්වයංක්‍රීයව Filter කර පෙළගස්වා පෙන්වන අතර සිසුන්ට එතැනින්ම Play කිරීමට සහ වෙනම Download කිරීමට හැකිවේ. (Google Drive ලින්ක් එක "Anyone with the link" ලෙස Share කරන්න.)
                    </span>
                  </div>
                </div>

                {resAudioUrl.trim() && (
                  <EmbeddedAudioPlayer
                    audioUrl={resAudioUrl}
                    title={resAudioTitle || 'Audio Preview'}
                    duration={resAudioDuration}
                    compact
                  />
                )}
              </div>

              {/* Access Checkboxes Section */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-extrabold text-slate-900">
                    ප්‍රවේශය ලබා දෙන කොටස් සහ පැකේජ (Tick Access Sections):
                  </span>
                  <label className="flex items-center gap-1.5 font-bold text-[#092B63] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isAllSectionsSelected}
                      onChange={(e) => handleToggleAllResourceSections(e.target.checked)}
                      className="w-4 h-4 text-[#092B63] rounded"
                    />
                    <span>සියල්ලටම නොමිලේ (Select All)</span>
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label className="flex items-center gap-2 p-2.5 rounded-lg border border-slate-200 bg-white cursor-pointer hover:border-[#092B63]">
                    <input
                      type="checkbox"
                      checked={resShowOnHomepage}
                      onChange={(e) => setResShowOnHomepage(e.target.checked)}
                      className="w-4 h-4 text-[#092B63] rounded"
                    />
                    <span className="font-bold text-slate-800">
                      මුල් පිටුව (Homepage Free Section)
                    </span>
                  </label>

                  {(['free', 'silver', 'gold', 'premium'] as PackageTier[]).map((tier) => (
                    <label
                      key={tier}
                      className="flex items-center gap-2 p-2.5 rounded-lg border border-slate-200 bg-white cursor-pointer hover:border-[#092B63]"
                    >
                      <input
                        type="checkbox"
                        checked={resAllowedTiers.includes(tier)}
                        onChange={() => toggleResourceTierCheckbox(tier)}
                        className="w-4 h-4 text-[#092B63] rounded"
                      />
                      <span className="font-bold text-slate-800 uppercase">
                        {tier} පැකේජය ({tier === 'free' ? 'නොමිලේ ගිණුම්' : `${tier} Plan`})
                      </span>
                    </label>
                  ))}
                </div>

                <label className="flex items-center gap-2 pt-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={resIsActive}
                    onChange={(e) => setResIsActive(e.target.checked)}
                    className="w-4 h-4 text-emerald-600 rounded"
                  />
                  <span className="font-bold text-emerald-800">
                    මෙම සම්පත සක්‍රියව තබන්න (Active / Published)
                  </span>
                </label>
              </div>

              <div className="pt-2 border-t flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setResourceModalOpen(false)}
                  className="px-4 py-2 text-slate-600 font-semibold cursor-pointer"
                >
                  අවලංගු කරන්න
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-[#092B63] hover:bg-[#164B9B] text-white rounded-xl font-bold shadow-xs cursor-pointer"
                >
                  {editingResourceId ? 'වෙනස්කම් සුරකින්න' : 'PDF සහ ශබ්ද පටය එක් කරන්න'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ADD / EDIT 60-LESSON VIDEO PACKAGE MODAL */}
      {videoModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-slate-900/75 backdrop-blur-xs">
          <div className="relative w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden max-h-[92dvh] flex flex-col">
            <div className="bg-[#092B63] text-white p-4 sm:p-5 flex items-center justify-between gap-2">
              <h3 className="font-extrabold text-sm sm:text-base">
                {editingVideoPkgId
                  ? 'වීඩියෝ පැකේජය සංශෝධනය කරන්න'
                  : 'නව වීඩියෝ පාඨමාලා පැකේජයක් එක් කරන්න'}
              </h3>
              <button
                type="button"
                onClick={() => setVideoModalOpen(false)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveVideoPackage} className="p-4 sm:p-6 overflow-y-auto space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="font-bold text-slate-700 block mb-1">
                    වීඩියෝ පැකේජයේ නම (Title) *
                  </label>
                  <input
                    required
                    value={vidTitle}
                    onChange={(e) => setVidTitle(e.target.value)}
                    placeholder="උදා: EPS-TOPIK සම්පූර්ණ වීඩියෝ පාඨමාලාව"
                    className="w-full p-2.5 rounded-lg border border-slate-300"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    කොරියානු නම (Optional)
                  </label>
                  <input
                    value={vidKoreanTitle}
                    onChange={(e) => setVidKoreanTitle(e.target.value)}
                    placeholder="한국어 표준교재 60과 동영상"
                    className="w-full p-2.5 rounded-lg border border-slate-300"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    මුළු පාඩම් ගණන (Total Lessons)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={500}
                    value={vidTotalLessons}
                    onChange={(e) => setVidTotalLessons(e.target.value)}
                    className="w-full p-2.5 rounded-lg border border-slate-300"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="font-bold text-slate-700 block mb-1">
                    විස්තරය (Description)
                  </label>
                  <textarea
                    rows={2}
                    value={vidDesc}
                    onChange={(e) => setVidDesc(e.target.value)}
                    placeholder="පාඩම් 1 සිට 60 දක්වා සිංහල පැහැදිලි කිරීම් සහිත සම්පූර්ණ වීඩියෝ පාඨමාලාව..."
                    className="w-full p-2.5 rounded-lg border border-slate-300"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="font-bold text-slate-700 block mb-1">
                    Google Drive Folder / ZIP / Video ලින්ක් එක *
                  </label>
                  <input
                    required
                    value={vidSourceUrl}
                    onChange={(e) => setVidSourceUrl(e.target.value)}
                    placeholder="https://drive.google.com/drive/folders/... හෝ https://drive.google.com/file/d/.../view"
                    className="w-full p-2.5 rounded-lg border border-slate-300 font-mono text-[11px]"
                  />
                  <span className="text-[10px] text-indigo-700 mt-1 block">
                    ✓ Google Drive Folder ලින්ක් එකක් (හෝ .zip / YouTube Playlist ලින්ක් එකක්) දැමූ විට එහි ඇති සියලුම වීඩියෝ 60 ස්වයංක්‍රීයව එකවර පෙළගස්වා පෙන්වයි. (Drive Folder/File එක "Anyone with the link" ලෙස Share කරන්න.)
                  </span>
                </div>
              </div>

              {/* Package Access Checkboxes (Strictly shows only to students on selected tiers!) */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-extrabold text-slate-900">
                    මෙම වීඩියෝ පැකේජය පෙන්විය යුතු පැකේජ තෝරන්න (Student Packages):
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setVidAllowedTiers(
                        vidAllowedTiers.length === 4
                          ? ['silver', 'gold', 'premium']
                          : ['free', 'silver', 'gold', 'premium']
                      )
                    }
                    className="text-[11px] font-bold text-[#092B63] hover:underline cursor-pointer"
                  >
                    {vidAllowedTiers.length === 4 ? 'Paid Packages පමණක් තෝරන්න' : 'සියල්ල තෝරන්න'}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {(['free', 'silver', 'gold', 'premium'] as PackageTier[]).map((tier) => (
                    <label
                      key={tier}
                      className="flex items-center gap-2 p-2.5 rounded-lg border border-slate-200 bg-white cursor-pointer hover:border-[#092B63]"
                    >
                      <input
                        type="checkbox"
                        checked={vidAllowedTiers.includes(tier)}
                        onChange={() => toggleVideoTierCheckbox(tier)}
                        className="w-4 h-4 text-[#092B63] rounded"
                      />
                      <span className="font-bold text-slate-800 uppercase">
                        {tier} පැකේජය ({tier === 'free' ? 'නොමිලේ සිසුන්' : `${tier} Students`})
                      </span>
                    </label>
                  ))}
                </div>

                <label className="flex items-center gap-2 pt-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={vidIsActive}
                    onChange={(e) => setVidIsActive(e.target.checked)}
                    className="w-4 h-4 text-emerald-600 rounded"
                  />
                  <span className="font-bold text-emerald-800">
                    මෙම වීඩියෝ පැකේජය සක්‍රියව තබන්න (Active / Published)
                  </span>
                </label>
              </div>

              <div className="pt-2 border-t flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setVideoModalOpen(false)}
                  className="px-4 py-2 text-slate-600 font-semibold cursor-pointer"
                >
                  අවලංගු කරන්න
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-[#092B63] hover:bg-[#164B9B] text-white rounded-xl font-bold shadow-xs cursor-pointer"
                >
                  {editingVideoPkgId ? 'වෙනස්කම් සුරකින්න' : 'වීඩියෝ පැකේජය එක් කරන්න'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ADMIN DB PAYMENT SECURITY UNLOCK MODAL */}
      {needsAdminPaymentUnlock && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/75 backdrop-blur-xs">
          <div className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
            <div className="bg-[#092B63] text-white p-4 sm:p-5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-emerald-300 shrink-0" />
                <h3 className="font-extrabold text-sm sm:text-base">
                  Admin Payment Security Unlock
                </h3>
              </div>
              <button
                type="button"
                disabled={unlockBusy}
                onClick={() => {
                  setNeedsAdminPaymentUnlock(false);
                  setUnlockError('');
                  setUnlockPassword('');
                }}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitPaymentUnlock} className="p-5 space-y-4 text-xs">
              <p className="text-slate-600 leading-relaxed">
                PayHere Links, Bank Accounts සහ QR කෝඩ් Database එකේ 100% ආරක්ෂිතව අගුළු දමා ඇත. වෙනස්කම් සුරැකීම සඳහා ඔබගේ Admin මුරපදය ඇතුළත් කර Session එක අගුළු හරින්න.
              </p>

              {unlockError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 font-bold">
                  {unlockError}
                </div>
              )}

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Admin Password *
                </label>
                <div className="relative">
                  <input
                    type={showUnlockPassword ? 'text' : 'password'}
                    required
                    autoFocus
                    value={unlockPassword}
                    onChange={(e) => setUnlockPassword(e.target.value)}
                    placeholder="Password"
                    className="w-full px-3.5 py-2.5 pr-10 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#092B63]/20 focus:border-[#092B63]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowUnlockPassword((prev) => !prev)}
                    aria-label={showUnlockPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 bg-transparent text-slate-600 hover:text-slate-900 p-1 cursor-pointer"
                    tabIndex={-1}
                  >
                    {showUnlockPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  disabled={unlockBusy}
                  onClick={() => {
                    setNeedsAdminPaymentUnlock(false);
                    setUnlockError('');
                    setUnlockPassword('');
                  }}
                  className="px-4 py-2 rounded-xl text-slate-600 font-bold hover:bg-slate-100 cursor-pointer"
                >
                  අවලංගු කරන්න
                </button>
                <button
                  type="submit"
                  disabled={unlockBusy}
                  className="px-5 py-2.5 rounded-xl bg-[#092B63] hover:bg-[#164B9B] text-white font-bold disabled:opacity-60 cursor-pointer"
                >
                  {unlockBusy ? 'තහවුරු වෙමින්...' : 'Unlock & Continue'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ADMIN ACTION PIN MODAL (Bank/QR/PayHere Edit/Toggle/Delete & Package Edit) */}
      {pinModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/75 backdrop-blur-xs">
          <div className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
            <div className="bg-[#092B63] text-white p-4 sm:p-5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Lock className="w-5 h-5 text-amber-300 shrink-0" />
                <h3 className="font-extrabold text-sm sm:text-base">
                  Admin ආරක්ෂක PIN තහවුරු කිරීම
                </h3>
              </div>
              <button
                type="button"
                disabled={pinBusy}
                onClick={handleCloseActionPinModal}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmActionPin} className="p-5 space-y-4 text-xs">
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 font-bold">
                ක්‍රියාව: {pinModalTitle}
              </div>
              <p className="text-slate-600 leading-relaxed">
                මෙම සංශෝධන හෝ මැකීමේ ක්‍රියාව ඉදිරියට ගෙන යාම සඳහා Admin ආරක්ෂක PIN අංකය ඇතුළත් කරන්න.
              </p>

              {pinError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 font-bold">
                  {pinError}
                </div>
              )}

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Admin Security PIN *
                </label>
                <div className="relative">
                  <input
                    type={showPin ? 'text' : 'password'}
                    inputMode="numeric"
                    pattern="[0-9]*"
                    autoComplete="off"
                    required
                    autoFocus
                    value={pinInput}
                    onChange={(e) => setPinInput(e.target.value)}
                    placeholder="Password"
                    className="w-full px-3.5 py-2.5 pr-10 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#092B63]/20 focus:border-[#092B63] tracking-widest font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPin((prev) => !prev)}
                    aria-label={showPin ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 bg-transparent text-slate-600 hover:text-slate-900 p-1 cursor-pointer"
                    tabIndex={-1}
                  >
                    {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  disabled={pinBusy}
                  onClick={handleCloseActionPinModal}
                  className="px-4 py-2 rounded-xl text-slate-600 font-bold hover:bg-slate-100 cursor-pointer"
                >
                  අවලංගු කරන්න
                </button>
                <button
                  type="submit"
                  disabled={pinBusy}
                  className="px-5 py-2.5 rounded-xl bg-[#092B63] hover:bg-[#164B9B] text-white font-bold disabled:opacity-60 cursor-pointer"
                >
                  {pinBusy ? 'තහවුරු වෙමින්...' : 'තහවුරු කර ඉදිරියට යන්න'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </section>
  );
};


