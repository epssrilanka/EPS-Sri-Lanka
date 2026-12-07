import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  BankAccount,
  BankSettings,
  CheckoutPackageSelection,
  DictionaryWord,
  ExamAttempt,
  PackageTier,
  PayHereNotificationRecord,
  PayHerePaymentLink,
  PaymentOrder,
  PaymentQrMethod,
  PromoCodeValidation,
  PublisherCommissionBase,
  PublisherDashboardPayload,
  PublisherProfile,
  PublisherValueType,
  PublisherWithdrawal,
  PublisherWithdrawalStatus,
  Question,
  UBTExam,
  User,
  StudentReview,
  BannerAd,
  PopupAd,
  NotificationAd,
  PackageConfig,
  StudyResource,
  VideoPackage,
  SupportTicket,
  LecturerCoursePackage,
  LecturerDashboardPayload,
  LecturerNotification,
  LecturerPayoutSettings,
  LecturerProfile,
  LecturerSaleRecord,
  LecturerWithdrawal,
  LecturerWithdrawalStatus,
} from '../types';
import {
  extractPayIdFromUrl,
  LIVE_PAYHERE_PAYMENT_LINKS,
  sanitizePayHereUrl,
} from '../utils/payhereUtils';
import {
  INITIAL_BANK_SETTINGS,
  INITIAL_QUESTIONS,
  INITIAL_USERS,
  INITIAL_PACKAGES,
  PDF_CURRICULUM_QUESTIONS,
} from '../data/mockData';
import { COMPLEX_UBT_EXAMS } from '../data/complexUbtExams';
import {
  PDF_DICTIONARY_CATEGORIES,
  PDF_DICTIONARY_WORDS,
} from '../data/pdfDictionaryWords';
import { supabase } from '../lib/supabase';
import {
  computeLecturerSaleBreakdown,
  computeLecturerWithdrawalFees,
  DEFAULT_LECTURER_PAYOUT_SETTINGS,
  EMPTY_LECTURER_STORE,
  LECTURER_LOCAL_STORAGE_KEY,
  LECTURER_SESSION_STORAGE_KEY,
  LECTURER_STORE_RECORD_ID,
  LecturerPortalStoreSnapshot,
  roundLkr,
  STUDENT_LECTURER_UNLOCKS_KEY,
} from '../utils/lecturerUtils';
import { getColomboDateKey, getOrCreateDeviceId } from '../utils/deviceId';
import {
  classifyDictionaryCategory,
  isCompleteWordEntry,
  sanitizeOptionalEnglish,
} from '../utils/dictionaryAutoSave';
import { getKoreanPronunciation } from '../utils/koreanPronunciation';
import {
  buildQuestionContentFingerprint,
  mergeCurriculumQuestionsIntoBank,
  mergeUbtQuestionsIntoBank,
} from '../utils/ubtQuestionSync';
import {
  deleteSupportAttachmentsFromStorage,
  uploadSupportAttachmentToStorage,
} from '../utils/chatAttachments';
import {
  ALL_LEGAL_POLICY_KEYS,
  createDefaultLegalPolicies,
  ensurePublisherTermsFeeNotice,
  getLegalPolicyPath,
  type LegalPoliciesMap,
  type LegalPolicyDocument,
  type LegalPolicyKey,
} from '../data/legalPoliciesData';
import {
  clearPersistedPublisher,
  clearPersistedUser,
  readPersistedPublisherAsync,
  readPersistedPublisherSync,
  readPersistedUserAsync,
  readPersistedUserSync,
  sanitizeMobileAuthInput,
  savePersistedPublisher,
  savePersistedUser,
} from '../utils/persistentSession';

interface LoginResult {
  success: boolean;
  error?: string;
}

interface RegisterPayload {
  name: string;
  nic: string;
  whatsapp: string;
  email?: string;
  password?: string;
}

interface SubmitOrderPayload {
  fullName: string;
  whatsapp: string;
  email: string;
  nic?: string;
  city?: string;
  packageTier: CheckoutPackageSelection;
  amount: number;
  promoCode?: string;
  publisherId?: string;
  originalAmount?: number;
  discountAmount?: number;
  paymentMethod: 'bank' | 'qr' | 'payhere';
  transactionId: string;
  slipUrl?: string;
  slipRawFile?: File | null;
}

interface SubmitOrderResult {
  success: boolean;
  order?: PaymentOrder;
  error?: string;
}

export interface SubmitSupportTicketPayload {
  studentId?: string;
  studentUsername?: string;
  packageTier?: PackageTier;
  fullName: string;
  nic: string;
  whatsapp: string;
  email: string;
  title: string;
  description: string;
  attachmentName?: string;
  attachmentType?: string;
  attachmentData?: string;
}

interface AppContextType {
  currentUser: User | null;
  users: User[];
  orders: PaymentOrder[];
  dictionaryWords: DictionaryWord[];
  questions: Question[];
  exams: UBTExam[];
  examAttempts: ExamAttempt[];
  bankSettings: BankSettings;
  bankAccounts: BankAccount[];
  addBankAccount: (account: Omit<BankAccount, 'id' | 'createdAt'>) => Promise<boolean>;
  updateBankAccount: (id: string, updates: Partial<BankAccount>) => Promise<boolean>;
  deleteBankAccount: (id: string) => Promise<boolean>;
  paymentQrMethods: PaymentQrMethod[];
  addPaymentQrMethod: (qr: Omit<PaymentQrMethod, 'id' | 'createdAt'>) => Promise<boolean>;
  updatePaymentQrMethod: (id: string, updates: Partial<PaymentQrMethod>) => Promise<boolean>;
  deletePaymentQrMethod: (id: string) => Promise<boolean>;

  // PayHere Payment Links (100% Admin-Locked in Supabase DB)
  payherePaymentLinks: PayHerePaymentLink[];
  payhereNotifications: PayHereNotificationRecord[];
  payhereSecurityActive: boolean;
  needsAdminPaymentUnlock: boolean;
  setNeedsAdminPaymentUnlock: (open: boolean) => void;
  unlockAdminPaymentSession: (password: string) => Promise<{ success: boolean; error?: string }>;
  verifyAdminActionPin: (pin: string) => Promise<{ success: boolean; error?: string }>;
  addPayHerePaymentLink: (link: Omit<PayHerePaymentLink, 'id' | 'createdAt' | 'updatedAt'>) => Promise<boolean>;
  updatePayHerePaymentLink: (id: string, updates: Partial<PayHerePaymentLink>) => Promise<boolean>;
  deletePayHerePaymentLink: (id: string) => Promise<boolean>;
  refreshPayHereNotifications: () => Promise<void>;
  registerPayHereCheckoutIntent: (payload: {
    intentToken: string;
    fullName: string;
    whatsapp: string;
    email?: string;
    nic?: string;
    city?: string;
    packageTier: CheckoutPackageSelection;
    amount: number;
    linkId?: string;
    linkTitle?: string;
    payId?: string;
    promoCode?: string;
    publisherId?: string;
    originalAmount?: number;
    discountAmount?: number;
  }) => Promise<boolean>;
  invokeAdminPayHereApi: (payload: Record<string, unknown>) => Promise<{
    ok: boolean;
    status?: number;
    error?: string;
    [key: string]: unknown;
  }>;

  // Promo Code & Content Creator / Publisher Affiliate Portal
  validatePromoCode: (
    code: string,
    pkg: CheckoutPackageSelection,
    basePrice?: number
  ) => Promise<PromoCodeValidation>;
  isPublisherLoggedIn: boolean;
  getPublisherAuthToken: () => string | null;
  loginPublisher: (email: string, nic: string) => Promise<{ success: boolean; error?: string }>;
  logoutPublisher: () => void;
  fetchPublisherDashboard: () => Promise<PublisherDashboardPayload | null>;
  requestPublisherWithdrawal: () => Promise<{ success: boolean; error?: string; withdrawalId?: string; amount?: number }>;
  markPublisherNotificationsRead: () => Promise<void>;
  fetchAdminPublishersAndWithdrawals: () => Promise<{
    ok: boolean;
    publishers: PublisherProfile[];
    withdrawals: PublisherWithdrawal[];
    error?: string;
  }>;
  saveAdminPublisher: (payload: {
    id?: string;
    fullName: string;
    dateOfBirth?: string;
    nicNumber?: string;
    whatsapp: string;
    email: string;
    bankName?: string;
    bankBranch?: string;
    bankAccountHolder?: string;
    bankAccountNumber?: string;
    promoCode: string;
    discountType: PublisherValueType;
    discountValue: number;
    commissionType: PublisherValueType;
    commissionValue: number;
    commissionBase: PublisherCommissionBase;
    payhereFeePercent: number;
    serviceFeeType?: PublisherValueType;
    serviceFeeValue?: number;
    transactionFeeType?: PublisherValueType;
    transactionFeeValue?: number;
    isLifetime: boolean;
    validUntil?: string | null;
    allowedPackages: string[];
    channelUrl?: string;
    notes?: string;
    isActive: boolean;
    approvalStatus?: 'pending' | 'approved' | 'rejected';
  }) => Promise<{ ok: boolean; publisherId?: string; promoCode?: string; error?: string }>;
  registerPendingPublisher: (payload: {
    fullName: string;
    dateOfBirth?: string;
    nicNumber: string;
    whatsapp: string;
    email: string;
    bankName?: string;
    bankBranch?: string;
    bankAccountHolder?: string;
    bankAccountNumber?: string;
    channelUrl?: string;
    requestedPromoCode?: string;
    notes?: string;
  }) => Promise<{ success: boolean; error?: string; id?: string; requestedPromoCode?: string }>;
  approvePendingPublisher: (payload: {
    publisherId: string;
    promoCode: string;
    discountType: PublisherValueType;
    discountValue: number;
    commissionType: PublisherValueType;
    commissionValue: number;
    payhereFeePercent: number;
    commissionBase: PublisherCommissionBase;
    serviceFeeType?: PublisherValueType;
    serviceFeeValue?: number;
    transactionFeeType?: PublisherValueType;
    transactionFeeValue?: number;
    isLifetime: boolean;
    validUntil?: string | null;
    allowedPackages: string[];
    notes?: string;
  }) => Promise<{ ok: boolean; promoCode?: string; error?: string }>;
  rejectPendingPublisher: (publisherId: string, reason?: string) => Promise<boolean>;
  deleteAdminPublisher: (id: string) => Promise<boolean>;
  updateAdminWithdrawalStatus: (
    withdrawalId: string,
    status: PublisherWithdrawalStatus,
    bankReference?: string,
    adminNote?: string
  ) => Promise<{ ok: boolean; error?: string }>;

  // Lecturer (Teacher) Portal & Course Marketplace
  lecturers: LecturerProfile[];
  lecturerCourses: LecturerCoursePackage[];
  lecturerSales: LecturerSaleRecord[];
  lecturerWithdrawals: LecturerWithdrawal[];
  lecturerNotifications: LecturerNotification[];
  lecturerPayoutSettings: LecturerPayoutSettings;
  loggedInLecturerId: string | null;
  isLecturerLoggedIn: boolean;
  loginLecturer: (email: string, nic: string) => Promise<{ success: boolean; error?: string }>;
  logoutLecturer: () => void;
  registerLecturer: (payload: {
    fullName: string;
    nicNumber: string;
    whatsapp: string;
    email: string;
    photoUrl?: string;
    bio?: string;
    bankName: string;
    bankBranch: string;
    bankAccountHolder: string;
    bankAccountNumber: string;
  }) => Promise<{ success: boolean; error?: string; id?: string }>;
  fetchLecturerDashboard: (lecturerId?: string) => LecturerDashboardPayload | null;
  saveAdminLecturer: (
    payload: Omit<LecturerProfile, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
  ) => Promise<{ ok: boolean; lecturer?: LecturerProfile; error?: string }>;
  deleteAdminLecturer: (id: string) => Promise<boolean>;
  saveAdminLecturerCourse: (
    payload: Omit<LecturerCoursePackage, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
  ) => Promise<{ ok: boolean; course?: LecturerCoursePackage; error?: string }>;
  deleteAdminLecturerCourse: (id: string) => Promise<boolean>;
  saveAdminLecturerPayoutSettings: (
    settings: Omit<LecturerPayoutSettings, 'updatedAt'>
  ) => Promise<boolean>;
  requestLecturerWithdrawal: () => Promise<{
    success: boolean;
    error?: string;
    withdrawalId?: string;
    netPayoutAmount?: number;
  }>;
  advanceAdminLecturerWithdrawal: (
    withdrawalId: string,
    status: LecturerWithdrawalStatus,
    bankReference?: string,
    adminNote?: string
  ) => Promise<{ ok: boolean; error?: string }>;
  markLecturerNotificationsRead: (lecturerId?: string) => Promise<void>;
  submitLecturerCourseOrder: (payload: {
    courseId: string;
    lessonId?: string;
    purchaseScope: 'full_package' | 'single_lesson';
    studentName: string;
    studentWhatsapp: string;
    studentEmail: string;
    paymentMethod: 'payhere' | 'bank' | 'qr';
    transactionId: string;
    slipUrl?: string;
    slipRawFile?: File | null;
  }) => Promise<{ success: boolean; sale?: LecturerSaleRecord; error?: string }>;
  approveLecturerSaleOrder: (saleId: string) => Promise<boolean>;
  rejectLecturerSaleOrder: (saleId: string) => Promise<boolean>;
  hasLecturerItemAccess: (courseId: string, lessonId?: string) => boolean;

  // Package Configuration & Limits
  packages: PackageConfig[];
  updatePackageConfig: (tier: PackageTier, updates: Partial<PackageConfig>) => void;

  // Dynamic Live Members & Reviews
  liveMembersCount: number;

  reviews: StudentReview[];
  addReview: (rev: Omit<StudentReview, 'id' | 'date'>) => void;
  submitStudentReview: (payload: {
    rating: number;
    description: string;
    district?: string;
    koreanStatus?: string;
  }) => Promise<{ ok: boolean; error?: string; review?: StudentReview }>;
  approveStudentReview: (id: string) => Promise<void>;
  rejectStudentReview: (id: string) => Promise<void>;
  acknowledgeApprovedReviewNotification: (reviewIds: string[]) => Promise<void>;
  updateReview: (id: string, updates: Partial<StudentReview>) => void;
  deleteReview: (id: string) => void;
  toggleReviewVisibility: (id: string) => void;

  // Banner Ads
  bannerAds: BannerAd[];
  addBannerAd: (ad: Omit<BannerAd, 'id'>) => void;
  updateBannerAd: (id: string, updates: Partial<BannerAd>) => void;
  deleteBannerAd: (id: string) => void;
  toggleBannerAdActive: (id: string) => void;

  // Popup Ads
  popupAds: PopupAd[];
  addPopupAd: (ad: Omit<PopupAd, 'id'>) => void;
  updatePopupAd: (id: string, updates: Partial<PopupAd>) => void;
  deletePopupAd: (id: string) => void;
  togglePopupAdActive: (id: string) => void;

  // Notification Ads
  notificationAds: NotificationAd[];
  addNotificationAd: (ad: Omit<NotificationAd, 'id'>) => void;
  updateNotificationAd: (id: string, updates: Partial<NotificationAd>) => void;
  deleteNotificationAd: (id: string) => void;
  toggleNotificationAdActive: (id: string) => void;

  // Study Resources (PDFs + Associated Audio + Access Control)
  studyResources: StudyResource[];
  addStudyResource: (res: Omit<StudyResource, 'id' | 'dateAdded'>) => void;
  updateStudyResource: (id: string, updates: Partial<StudyResource>) => void;
  deleteStudyResource: (id: string) => void;
  toggleStudyResourceActive: (id: string) => void;

  // 60-Lesson Video Packages (Google Drive Folder / ZIP / Video + Package Tier Access Control)
  videoPackages: VideoPackage[];
  addVideoPackage: (pkg: Omit<VideoPackage, 'id' | 'dateAdded'>) => void;
  updateVideoPackage: (id: string, updates: Partial<VideoPackage>) => void;
  deleteVideoPackage: (id: string) => void;
  toggleVideoPackageActive: (id: string) => void;

  // Navigation & Modals
  activeView:
    | 'home'
    | 'beginner'
    | 'ubt_exam'
    | 'dashboard'
    | 'questions'
    | 'dictionary'
    | 'admin'
    | 'books'
    | 'audio'
    | 'videos'
    | 'support'
    | 'thankyou'
    | 'publisher'
    | 'publisher_register'
    | 'publisher_terms'
    | 'publisher_privacy'
    | 'lecturer'
    | 'lecturer_register'
    | 'terms'
    | 'privacy'
    | 'refund';
  setActiveView: (
    view:
      | 'home'
      | 'beginner'
      | 'ubt_exam'
      | 'dashboard'
      | 'questions'
      | 'dictionary'
      | 'admin'
      | 'books'
      | 'audio'
      | 'videos'
      | 'support'
      | 'thankyou'
      | 'publisher'
      | 'publisher_register'
      | 'publisher_terms'
      | 'publisher_privacy'
      | 'lecturer'
      | 'lecturer_register'
      | 'terms'
      | 'privacy'
      | 'refund'
  ) => void;
  activeExamId: string | null;
  setActiveExamId: (id: string | null) => void;
  activeModal: 'login' | 'register' | 'checkout' | 'slip_viewer' | null;
  setActiveModal: (modal: 'login' | 'register' | 'checkout' | 'slip_viewer' | null) => void;
  selectedCheckoutPackage: CheckoutPackageSelection;
  setSelectedCheckoutPackage: (pkg: CheckoutPackageSelection) => void;
  viewingSlipUrl: string | null;
  setViewingSlipUrl: (url: string | null) => void;

  // Separate Paid 60-Lesson Video Package Lifetime Access
  hasVideoPackageAccess: boolean;
  hasPendingVideoOrder: boolean;
  studentHasVideoAccess: (user: User | null | undefined) => boolean;

  // Paid File Download Access (Only active Silver/Gold/Premium within valid dates, or Admin)
  canDownloadPaidContent: boolean;

  // Dictionary search quota (per device: Guest 20/day, Free Plan 50/day)
  dailyDictionarySearches: number;
  maxDailyDictionarySearches: number;
  incrementDictionarySearch: (wordKey?: string) => boolean;
  hasSearchedWordToday: (wordKey: string) => boolean;
  canSearchDictionary: boolean;

  // Question bank quota
  canSolveQuestionToday: () => { allowed: boolean; remaining: number; max: number };
  recordQuestionSolved: () => void;

  // Authentication Actions
  login: (identifier: string, password: string) => Promise<LoginResult>;
  registerStudent: (payload: RegisterPayload) => Promise<LoginResult>;
  logout: () => void;
  switchUserRole: (role: 'guest' | 'student', tier?: PackageTier) => void;

  // Admin & User actions
  submitPaymentOrder: (order: SubmitOrderPayload) => Promise<SubmitOrderResult>;
  markPaymentSlipViewed: (orderId: string) => Promise<void>;
  approvePaymentOrder: (orderId: string, assignedUsername?: string) => Promise<void>;
  rejectPaymentOrder: (orderId: string, reason?: string) => Promise<void>;
  markPayHereCredentialsSent: (orderId: string, sent?: boolean) => Promise<boolean>;
  refreshData: () => Promise<void>;

  addDictionaryWord: (word: Omit<DictionaryWord, 'id' | 'dateAdded'>) => void;
  mergeAutoSavedDictionaryWord: (word: DictionaryWord) => void;
  persistSearchedDictionaryWord: (input: {
    korean: string;
    sinhala: string;
    pronunciation?: string;
    english?: string;
    category?: string;
    query?: string;
  }) => Promise<DictionaryWord | null>;
  updateDictionaryWord: (id: string, updates: Partial<DictionaryWord>) => void;
  deleteDictionaryWord: (id: string) => void;

  addQuestion: (q: Omit<Question, 'id'>) => void;
  updateQuestion: (id: string, updates: Partial<Question>) => void;
  deleteQuestion: (id: string) => void;
  syncUbtQuestionsToBank: (forceRestoreDismissed?: boolean) => number;

  createExam: (exam: Omit<UBTExam, 'id'>) => void;
  updateExam: (id: string, updates: Partial<UBTExam>) => void;
  deleteExam: (id: string) => void;

  recordExamAttempt: (attempt: Omit<ExamAttempt, 'id' | 'date'>) => ExamAttempt;
  updateBankSettings: (settings: Partial<BankSettings>) => void;

  // Dictionary Category Management
  dictionaryCategories: string[];
  addDictionaryCategory: (category: string) => void;
  deleteDictionaryCategory: (category: string) => void;

  // Student Management
  updateStudentUser: (id: string, updates: Partial<User>) => void;
  deleteStudentUser: (id: string) => void;
  upgradeStudentPackage: (id: string, tier: PackageTier, validUntil?: string) => void;
  grantStudentVideoAccess: (id: string, active: boolean) => Promise<void>;

  notification: string | null;
  setNotification: (msg: string | null) => void;
  isDbSyncing: boolean;

  // Live Legal Policies (Terms, Privacy, Refund in English & Sinhala)
  legalPolicies: LegalPoliciesMap;
  updateLegalPolicy: (
    key: LegalPolicyKey,
    docs: { en: LegalPolicyDocument; si: LegalPolicyDocument }
  ) => Promise<boolean>;
  resetLegalPolicy: (key: LegalPolicyKey) => Promise<boolean>;

  // Free Plan & User Support Complaints / Tickets
  supportTickets: SupportTicket[];
  submitSupportTicket: (payload: SubmitSupportTicketPayload) => Promise<SupportTicket>;
  endAndDeleteSupportTicket: (ticketId: string) => Promise<void>;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

const AUTH_SESSION_KEY = 'eps_auth_session';

const setSessionItem = (key: string, value: string) => {
  try {
    window.sessionStorage.setItem(key, value);
  } catch {}
};

const getSessionItem = (key: string): string | null => {
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
};

const removeSessionItem = (key: string) => {
  try {
    window.sessionStorage.removeItem(key);
  } catch {}
};

// Enforce package validity date -> downgrade expired paid packages to 'free'
const checkPackageExpired = (user: User): { user: User; expired: boolean } => {
  if (
    user.role === 'student' &&
    user.packageTier !== 'free' &&
    user.packageValidUntil &&
    user.packageValidUntil !== 'unlimited' &&
    user.packageValidUntil !== 'pending' &&
    user.packageValidUntil !== 'expired'
  ) {
    const today = new Date().toISOString().split('T')[0];
    if (user.packageValidUntil < today) {
      return {
        user: { ...user, packageTier: 'free', packageValidUntil: 'expired' },
        expired: true,
      };
    }
  }
  return { user, expired: false };
};

// Row mappers between Supabase snake_case and Frontend camelCase
const mapStudentFromDb = (row: any): User => ({
  id: row.id,
  name: row.name,
  email: row.email || '',
  whatsapp: row.whatsapp || '',
  role: row.role === 'admin' ? 'admin' : 'student',
  packageTier: (row.package_tier as PackageTier) || 'free',
  packageValidUntil: row.package_valid_until || 'unlimited',
  videoPackageActive: Boolean(row.video_package_active),
  avatar: row.avatar || undefined,
  username: row.username || undefined,
  dailyQuestionsSolvedToday: Number(row.daily_questions_solved_today ?? 0),
  totalQuestionsSolved: Number(row.total_questions_solved ?? 0),
  lastActiveDate: row.last_active_date || new Date().toISOString().split('T')[0],
});

const mapStudentToDb = (u: User, includeVideoColumn = false) => ({
  id: u.id,
  name: u.name,
  email: u.email,
  whatsapp: u.whatsapp,
  role: u.role,
  package_tier: u.packageTier,
  package_valid_until: u.packageValidUntil || 'unlimited',
  ...(includeVideoColumn ? { video_package_active: Boolean(u.videoPackageActive) } : {}),
  avatar: u.avatar || null,
  username: u.username || null,
  daily_questions_solved_today: u.dailyQuestionsSolvedToday,
  total_questions_solved: u.totalQuestionsSolved,
  last_active_date: u.lastActiveDate,
});

const mapPackageFromDb = (row: any): PackageConfig => ({
  tier: row.tier as PackageTier,
  name: row.name,
  badge: row.badge || '',
  subtitle: row.subtitle,
  regularPrice: Number(row.regular_price ?? 0),
  discountedPrice: Number(row.discounted_price ?? 0),
  discountPercentage:
    row.discount_percentage !== null && row.discount_percentage !== undefined
      ? Number(row.discount_percentage)
      : undefined,
  durationText: row.duration_text,
  durationDays: Number(row.duration_days ?? 30),
  dailyQuestionsLimit: Number(row.daily_questions_limit ?? 5),
  dailyUbtExamsLimit: Number(row.daily_ubt_exams_limit ?? 1),
  dailyDictionarySearchesLimit: Number(
    row.tier === 'free' && Number(row.daily_dictionary_searches_limit ?? 50) === 10
      ? 50
      : row.daily_dictionary_searches_limit ?? (row.tier === 'free' ? 50 : 100)
  ),
  features: Array.isArray(row.features) ? row.features : [],
  isPopular: Boolean(row.is_popular),
});

const mapPackageToDb = (p: PackageConfig) => ({
  tier: p.tier,
  name: p.name,
  badge: p.badge || '',
  subtitle: p.subtitle,
  regular_price: p.regularPrice,
  discounted_price: p.discountedPrice,
  discount_percentage: p.discountPercentage ?? 0,
  duration_text: p.durationText,
  duration_days: p.durationDays,
  daily_questions_limit: p.dailyQuestionsLimit,
  daily_ubt_exams_limit: p.dailyUbtExamsLimit,
  daily_dictionary_searches_limit: p.dailyDictionarySearchesLimit,
  features: p.features,
  is_popular: Boolean(p.isPopular),
});

const VIDEO_ORDER_MARKER = '[VIDEO_COURSE_ADDON]';
const PAYHERE_METHOD_MARKER = '[PAYHERE_METHOD]';

const mapPayHereLinkFromDb = (row: any): PayHerePaymentLink => {
  const urlStr = String(row.payhere_url || '');
  return {
    id: String(row.id),
    packageTier: (row.package_tier as CheckoutPackageSelection) || 'silver',
    title: String(row.title || ''),
    amount: Number(row.amount ?? 0),
    payhereUrl: urlStr,
    payId: row.pay_id || extractPayIdFromUrl(urlStr) || undefined,
    description: row.description || undefined,
    isActive: Boolean(row.is_active),
    sortOrder: Number(row.sort_order ?? 1),
    createdAt: row.created_at || undefined,
    updatedAt: row.updated_at || undefined,
  };
};

const mapPayHereNotifFromDb = (row: any): PayHereNotificationRecord => ({
  id: String(row.id),
  merchantId: row.merchant_id || undefined,
  orderId: String(row.order_id || ''),
  paymentId: row.payment_id || undefined,
  payhereAmount:
    row.payhere_amount !== null && row.payhere_amount !== undefined
      ? Number(row.payhere_amount)
      : undefined,
  payhereCurrency: row.payhere_currency || undefined,
  statusCode:
    row.status_code !== null && row.status_code !== undefined ? Number(row.status_code) : undefined,
  statusMessage: row.status_message || undefined,
  method: row.method || undefined,
  md5sig: row.md5sig || row.raw_payload?.md5sig || undefined,
  md5sigVerified: Boolean(row.md5sig_verified),
  custom1: row.custom_1 || undefined,
  custom2: row.custom_2 || undefined,
  receivedAt: String(row.received_at || new Date().toISOString()),
});

const mapBankAccountFromDb = (row: any): BankAccount => ({
  id: String(row.id),
  bankName: String(row.bank_name || ''),
  accountName: String(row.account_name || ''),
  accountNumber: String(row.account_number || ''),
  branch: String(row.branch || ''),
  logoUrl: String(row.logo_url || ''),
  qrCodeUrl: String(row.qr_code_url || ''),
  isActive: Boolean(row.is_active),
  createdAt: row.created_at || undefined,
});

const mapPaymentQrFromDb = (row: any): PaymentQrMethod => ({
  id: String(row.id),
  title: String(row.title || 'LankaQR'),
  merchantName: row.merchant_name || undefined,
  qrCodeUrl: String(row.qr_code_url || ''),
  isActive: Boolean(row.is_active),
  createdAt: row.created_at || undefined,
});

const mapOrderFromDb = (row: any): PaymentOrder => {
  const rawNotes: string | undefined = row.admin_notes || undefined;
  const isVideoTagged =
    row.package_tier === 'video_course' ||
    (typeof rawNotes === 'string' && rawNotes.includes(VIDEO_ORDER_MARKER));
  const isPayHereTagged =
    row.payment_method === 'payhere' ||
    (typeof rawNotes === 'string' && rawNotes.includes(PAYHERE_METHOD_MARKER));

  const notePromoMatch =
    typeof rawNotes === 'string' ? rawNotes.match(/\[PROMO:([A-Za-z0-9_-]+)\]/i) : null;
  const noteOrigMatch =
    typeof rawNotes === 'string' ? rawNotes.match(/\[ORIG:([0-9]+(?:\.[0-9]+)?)\]/i) : null;
  const noteDiscMatch =
    typeof rawNotes === 'string' ? rawNotes.match(/\[DISC:([0-9]+(?:\.[0-9]+)?)\]/i) : null;

  const resolvedPromoCode =
    row.promo_code || (notePromoMatch?.[1] ? notePromoMatch[1].toUpperCase() : undefined);
  const resolvedOrig =
    row.original_amount !== undefined && row.original_amount !== null
      ? Number(row.original_amount)
      : noteOrigMatch?.[1]
      ? Number(noteOrigMatch[1])
      : undefined;
  const resolvedDisc =
    row.discount_amount !== undefined && row.discount_amount !== null
      ? Number(row.discount_amount)
      : noteDiscMatch?.[1]
      ? Number(noteDiscMatch[1])
      : undefined;

  const noteSigMatch =
    typeof rawNotes === 'string' ? rawNotes.match(/\[PH_SIG:([A-Za-z0-9]+)\]/i) : null;
  const notePidMatch =
    typeof rawNotes === 'string' ? rawNotes.match(/\[PH_PID:([^\]]+)\]/i) : null;
  const noteScMatch =
    typeof rawNotes === 'string' ? rawNotes.match(/\[PH_SC:(-?\d+)\]/i) : null;

  return {
    id: row.id,
    fullName: row.full_name,
    whatsapp: row.whatsapp,
    email: row.email || '',
    nic: row.nic || undefined,
    city: row.city || undefined,
    packageTier: (isVideoTagged ? 'video_course' : row.package_tier) as CheckoutPackageSelection,
    amount: Number(row.amount ?? 0),
    paymentMethod: (isPayHereTagged ? 'payhere' : row.payment_method || 'bank') as PaymentOrder['paymentMethod'],
    transactionId: row.transaction_id,
    slipUrl: row.slip_url || undefined,
    slipStoragePath: row.slip_storage_path || undefined,
    status: (row.status as 'pending' | 'approved' | 'rejected') || 'pending',
    submittedAt: row.submitted_at,
    approvedAt: row.approved_at || undefined,
    reviewedAt: row.reviewed_at || undefined,
    rejectedAt: row.rejected_at || undefined,
    slipDeleteAt: row.slip_delete_at || undefined,
    assignedUsername: row.assigned_username || undefined,
    autoActivated:
      Boolean(row.auto_activated) ||
      (typeof rawNotes === 'string' && rawNotes.includes('[PAYHERE_AUTO_ACTIVATED]')),
    isNewAccount: Boolean(row.is_new_account),
    credentialsSentAt: row.credentials_sent_at || undefined,
    credentialsSentBy: row.credentials_sent_by || undefined,
    promoCode: resolvedPromoCode,
    publisherId: row.publisher_id || undefined,
    originalAmount: resolvedOrig,
    discountAmount: resolvedDisc,
    payhereSignature: row.payhere_signature || noteSigMatch?.[1] || undefined,
    payhereSignatureVerified:
      row.payhere_signature_verified !== undefined && row.payhere_signature_verified !== null
        ? Boolean(row.payhere_signature_verified)
        : typeof rawNotes === 'string' && rawNotes.includes('[PH_VERIFIED:true]')
        ? true
        : undefined,
    payherePaymentId: row.payhere_payment_id || notePidMatch?.[1] || undefined,
    payhereStatusCode:
      row.payhere_status_code !== undefined && row.payhere_status_code !== null
        ? Number(row.payhere_status_code)
        : noteScMatch?.[1]
        ? Number(noteScMatch[1])
        : undefined,
    adminNotes: rawNotes,
  };
};

const mapOrderToDb = (o: PaymentOrder) => ({
  id: o.id,
  full_name: o.fullName,
  whatsapp: o.whatsapp,
  email: o.email,
  nic: o.nic || null,
  city: o.city || null,
  package_tier: o.packageTier,
  amount: o.amount,
  promo_code: o.promoCode || null,
  publisher_id: o.publisherId || null,
  original_amount: o.originalAmount ?? null,
  discount_amount: o.discountAmount ?? null,
  payment_method: o.paymentMethod,
  transaction_id: o.transactionId,
  slip_url: o.slipUrl || null,
  slip_storage_path: o.slipStoragePath || null,
  status: o.status,
  submitted_at: o.submittedAt,
  approved_at: o.approvedAt || null,
  reviewed_at: o.reviewedAt || null,
  slip_delete_at: o.slipDeleteAt || null,
  assigned_username: o.assignedUsername || null,
  admin_notes: o.adminNotes || null,
});

const mapBankFromDb = (row: any): BankSettings => ({
  bankName: row.bank_name,
  accountName: row.account_name,
  accountNumber: row.account_number,
  branch: row.branch,
  qrCodeUrl: row.qr_code_url,
  whatsappAdminNumber: '',
  supportPhone: '',
});

const mapBankToDb = (b: BankSettings) => ({
  id: 'default',
  bank_name: b.bankName,
  account_name: b.accountName,
  account_number: b.accountNumber,
  branch: b.branch,
  qr_code_url: b.qrCodeUrl,
  whatsapp_admin_number: '',
  support_phone: '',
});

const mapQuestionFromDb = (row: any): Question => ({
  id: row.id,
  type: (row.type as 'reading' | 'listening') || 'reading',
  chapter: Number(row.chapter ?? 1),
  questionKorean: row.question_korean,
  questionSinhala: row.question_sinhala || undefined,
  audioUrl: row.audio_url || undefined,
  imageUrl: row.image_url || undefined,
  options: Array.isArray(row.options) ? row.options : [],
  correctAnswer: Number(row.correct_answer ?? 1),
  explanationSinhala: row.explanation_sinhala || undefined,
  difficulty: (row.difficulty as 'easy' | 'medium' | 'hard') || 'medium',
});

const mapQuestionToDb = (q: Question) => ({
  id: q.id,
  type: q.type,
  chapter: q.chapter,
  question_korean: q.questionKorean,
  question_sinhala: q.questionSinhala || null,
  audio_url: q.audioUrl || null,
  image_url: q.imageUrl || null,
  options: q.options,
  correct_answer: q.correctAnswer,
  explanation_sinhala: q.explanationSinhala || null,
  difficulty: q.difficulty,
});

const mapExamFromDb = (row: any): UBTExam => {
  const rawQuestions = Array.isArray(row.questions) ? row.questions : [];
  const metaEntry = rawQuestions.find((q: any) => q && q.__omrMeta === true);
  const isOmr = row.category === 'OMR Paper' || Boolean(metaEntry);

  if (isOmr) {
    const rawKey = (metaEntry?.answerKey && typeof metaEntry.answerKey === 'object') ? metaEntry.answerKey : {};
    const parsedKey: Record<number, number> = {};
    for (const [k, v] of Object.entries(rawKey)) {
      const qNum = Number(k);
      const ans = Number(v);
      if (qNum > 0 && ans >= 1 && ans <= 4) parsedKey[qNum] = ans;
    }
    const allowedTiers: PackageTier[] = Array.isArray(metaEntry?.allowedTiers) && metaEntry.allowedTiers.length > 0
      ? metaEntry.allowedTiers
      : row.package_tier === 'free'
      ? ['free', 'silver', 'gold', 'premium']
      : row.package_tier === 'all'
      ? ['free', 'silver', 'gold', 'premium']
      : [((row.package_tier as PackageTier) || 'silver')];

    return {
      id: row.id,
      title: row.title,
      sinhalaTitle: row.sinhala_title || undefined,
      description: row.description || undefined,
      durationMinutes: Number(row.duration_minutes ?? 50),
      totalMarks: Number(row.total_marks ?? 200),
      packageTier: (row.package_tier as UBTExam['packageTier']) || 'all',
      isFreeOnHomepage: Boolean(row.is_free_on_homepage),
      questions: [],
      category: 'OMR Paper',
      examMode: 'omr',
      omrPdfUrl: typeof metaEntry?.pdfUrl === 'string' ? metaEntry.pdfUrl : '',
      omrTotalQuestions: Number(metaEntry?.totalQuestions ?? (Object.keys(parsedKey).length || 40)),
      omrAnswerKey: parsedKey,
      omrAllowedTiers: allowedTiers,
    };
  }

  return {
    id: row.id,
    title: row.title,
    sinhalaTitle: row.sinhala_title || undefined,
    description: row.description || undefined,
    durationMinutes: Number(row.duration_minutes ?? 50),
    totalMarks: Number(row.total_marks ?? 200),
    packageTier: (row.package_tier as UBTExam['packageTier']) || 'all',
    isFreeOnHomepage: Boolean(row.is_free_on_homepage),
    questions: rawQuestions,
    category: (row.category as UBTExam['category']) || 'Full Mock',
    examMode: 'ubt',
  };
};

const mapExamToDb = (e: UBTExam) => {
  const isOmr = e.examMode === 'omr' || e.category === 'OMR Paper';
  const dbQuestions = isOmr
    ? [
        {
          __omrMeta: true,
          pdfUrl: e.omrPdfUrl || '',
          totalQuestions: e.omrTotalQuestions || 40,
          answerKey: e.omrAnswerKey || {},
          allowedTiers: e.omrAllowedTiers || ['silver', 'gold', 'premium'],
        },
      ]
    : e.questions;

  return {
    id: e.id,
    title: e.title,
    sinhala_title: e.sinhalaTitle || null,
    description: e.description || null,
    duration_minutes: e.durationMinutes,
    total_marks: e.totalMarks,
    package_tier: e.packageTier,
    is_free_on_homepage: e.isFreeOnHomepage,
    questions: dbQuestions,
    category: isOmr ? 'OMR Paper' : e.category,
  };
};

const mapAttemptFromDb = (row: any): ExamAttempt => ({
  id: row.id,
  examId: row.exam_id,
  examTitle: row.exam_title,
  userId: row.user_id,
  date: row.date,
  readingScore: Number(row.reading_score ?? 0),
  listeningScore: Number(row.listening_score ?? 0),
  totalScore: Number(row.total_score ?? 0),
  totalQuestions: Number(row.total_questions ?? 0),
  correctAnswersCount: Number(row.correct_answers_count ?? 0),
  passed: Boolean(row.passed),
  userAnswers: row.user_answers || {},
});

const mapAttemptToDb = (a: ExamAttempt) => ({
  id: a.id,
  exam_id: a.examId,
  exam_title: a.examTitle,
  user_id: a.userId,
  date: a.date,
  reading_score: a.readingScore,
  listening_score: a.listeningScore,
  total_score: a.totalScore,
  total_questions: a.totalQuestions,
  correct_answers_count: a.correctAnswersCount,
  passed: a.passed,
  user_answers: a.userAnswers,
});

const mapDictFromDb = (row: any): DictionaryWord => ({
  id: row.id,
  korean: row.korean,
  pronunciation: row.pronunciation,
  sinhala: row.sinhala,
  english: row.english || undefined,
  category: row.category,
  exampleSentenceKorean: row.example_sentence_korean || undefined,
  exampleSentenceSinhala: row.example_sentence_sinhala || undefined,
  dateAdded: row.date_added,
});

const mapDictToDb = (w: DictionaryWord) => ({
  id: w.id,
  korean: w.korean,
  pronunciation: w.pronunciation,
  sinhala: w.sinhala,
  english: w.english || null,
  category: w.category,
  example_sentence_korean: w.exampleSentenceKorean || null,
  example_sentence_sinhala: w.exampleSentenceSinhala || null,
  date_added: w.dateAdded,
});

const STUDENT_REVIEWS_META_RECORD_ID = 'eps_student_reviews_meta';

interface StudentReviewMeta {
  studentId?: string;
  studentUsername?: string;
  packageTier?: PackageTier;
  approvalStatus?: 'pending' | 'approved' | 'rejected';
  notifiedAccepted?: boolean;
  submittedAt?: string;
  reviewedAt?: string;
}

const applyReviewMeta = (
  rev: StudentReview,
  metaMap: Record<string, StudentReviewMeta>
): StudentReview => {
  const m = metaMap[rev.id];
  const resolvedApproval =
    rev.approvalStatus ||
    m?.approvalStatus ||
    (rev.isVisible ? 'approved' : undefined);
  return {
    ...rev,
    studentId: rev.studentId || m?.studentId,
    studentUsername: rev.studentUsername || m?.studentUsername,
    packageTier: rev.packageTier || m?.packageTier,
    approvalStatus: resolvedApproval,
    notifiedAccepted:
      rev.notifiedAccepted !== undefined ? rev.notifiedAccepted : m?.notifiedAccepted,
    submittedAt: rev.submittedAt || m?.submittedAt,
    reviewedAt: rev.reviewedAt || m?.reviewedAt,
  };
};

const mapReviewFromDb = (row: any): StudentReview => ({
  id: row.id,
  studentName: row.student_name,
  district: row.district || undefined,
  koreanStatus: row.korean_status || undefined,
  rating: Number(row.rating ?? 5),
  description: row.description,
  date: row.date,
  isVerified: Boolean(row.is_verified),
  isVisible: Boolean(row.is_visible),
  avatarUrl: row.avatar_url || undefined,
  studentId: row.student_id || undefined,
  studentUsername: row.student_username || undefined,
  packageTier: (row.package_tier as PackageTier) || undefined,
  approvalStatus:
    row.approval_status === 'pending' ||
    row.approval_status === 'approved' ||
    row.approval_status === 'rejected'
      ? row.approval_status
      : undefined,
  notifiedAccepted:
    row.notified_accepted !== undefined && row.notified_accepted !== null
      ? Boolean(row.notified_accepted)
      : undefined,
  submittedAt: row.submitted_at || undefined,
  reviewedAt: row.reviewed_at || undefined,
});

const mapReviewToDb = (r: StudentReview) => ({
  id: r.id,
  student_name: r.studentName,
  district: r.district || null,
  korean_status: r.koreanStatus || null,
  rating: r.rating,
  description: r.description,
  date: r.date,
  is_verified: r.isVerified,
  is_visible: r.isVisible,
  avatar_url: r.avatarUrl || null,
});

const mapSupportTicketFromDb = (row: any): SupportTicket => ({
  id: String(row.id),
  studentId: row.student_id || undefined,
  packageTier: (row.package_tier as PackageTier) || 'free',
  fullName: String(row.full_name || ''),
  nic: String(row.nic || ''),
  whatsapp: String(row.whatsapp || ''),
  email: String(row.email || ''),
  title: String(row.title || ''),
  description: String(row.description || ''),
  attachmentName: row.attachment_name || undefined,
  attachmentType: row.attachment_type || undefined,
  attachmentData: row.attachment_data || undefined,
  status: row.status === 'ended' ? 'ended' : 'open',
  createdAt: String(row.created_at || new Date().toISOString()),
});

const mapSupportTicketFromLegacyRow = (row: any): SupportTicket | null => {
  if (!row || typeof row.message !== 'string') return null;
  try {
    const parsed = JSON.parse(row.message);
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      id: String(parsed.id || String(row.id).replace(/^ticket_/, '')),
      studentId: parsed.studentId || undefined,
      studentUsername: parsed.studentUsername || undefined,
      packageTier: (parsed.packageTier as PackageTier) || 'free',
      fullName: String(parsed.fullName || ''),
      nic: String(parsed.nic || ''),
      whatsapp: String(parsed.whatsapp || ''),
      email: String(parsed.email || ''),
      title: String(parsed.title || row.title || ''),
      description: String(parsed.description || ''),
      attachmentName: parsed.attachmentName || undefined,
      attachmentType: parsed.attachmentType || undefined,
      attachmentData: parsed.attachmentData || undefined,
      status: parsed.status === 'ended' ? 'ended' : 'open',
      createdAt: String(parsed.createdAt || new Date().toISOString()),
    };
  } catch {
    return null;
  }
};

const mapSupportTicketToDb = (t: SupportTicket) => ({
  id: t.id,
  student_id: t.studentId || null,
  package_tier: t.packageTier || 'free',
  full_name: t.fullName,
  nic: t.nic,
  whatsapp: t.whatsapp,
  email: t.email,
  title: t.title,
  description: t.description,
  attachment_name: t.attachmentName || null,
  attachment_type: t.attachmentType || null,
  attachment_data: t.attachmentData || null,
  status: t.status || 'open',
  created_at: t.createdAt,
});

const mapBannerFromDb = (row: any): BannerAd => ({
  id: row.id,
  title: row.title,
  subtitle: row.subtitle || undefined,
  imageUrl: row.image_url,
  targetUrl: row.target_url || undefined,
  badgeText: row.badge_text || undefined,
  isActive: Boolean(row.is_active),
  order: Number(row.sort_order ?? 1),
});

const mapBannerToDb = (b: BannerAd) => ({
  id: b.id,
  title: b.title,
  subtitle: b.subtitle || null,
  image_url: b.imageUrl,
  target_url: b.targetUrl || null,
  badge_text: b.badgeText || null,
  is_active: b.isActive,
  sort_order: b.order,
});

const mapPopupFromDb = (row: any): PopupAd => ({
  id: row.id,
  title: row.title,
  description: row.description,
  imageUrl: row.image_url || undefined,
  ctaText: row.cta_text || undefined,
  ctaUrl: row.cta_url || undefined,
  delaySeconds: Number(row.delay_seconds ?? 3),
  targetPlacement: (row.target_placement as PopupAd['targetPlacement']) || 'all',
  isActive: Boolean(row.is_active),
});

const mapPopupToDb = (p: PopupAd) => ({
  id: p.id,
  title: p.title,
  description: p.description,
  image_url: p.imageUrl || null,
  cta_text: p.ctaText || null,
  cta_url: p.ctaUrl || null,
  delay_seconds: p.delaySeconds,
  target_placement: p.targetPlacement,
  is_active: p.isActive,
});

const mapNotifFromDb = (row: any): NotificationAd => ({
  id: row.id,
  title: row.title,
  message: row.message,
  imageUrl: row.image_url || undefined,
  actionText: row.action_text || undefined,
  actionUrl: row.action_url || undefined,
  targetPlacement: (row.target_placement as NotificationAd['targetPlacement']) || 'all',
  type: (row.type as NotificationAd['type']) || 'info',
  isActive: Boolean(row.is_active),
});

const mapNotifToDb = (n: NotificationAd) => ({
  id: n.id,
  title: n.title,
  message: n.message,
  image_url: n.imageUrl || null,
  action_text: n.actionText || null,
  action_url: n.actionUrl || null,
  target_placement: n.targetPlacement,
  type: n.type,
  is_active: n.isActive,
});

const mapStudyResourceFromDb = (row: any): StudyResource | null => {
  try {
    const meta = row.message ? JSON.parse(row.message) : {};
    return {
      id: row.id,
      title: row.title,
      koreanTitle: meta.koreanTitle || undefined,
      descriptionSinhala: meta.descriptionSinhala || undefined,
      category: meta.category || undefined,
      pdfUrl: row.action_url || meta.pdfUrl || '',
      fileSize: row.action_text || meta.fileSize || undefined,
      audioTitle: meta.audioTitle || undefined,
      audioUrl: row.image_url || meta.audioUrl || undefined,
      audioDuration: meta.audioDuration || undefined,
      showOnHomepage: meta.showOnHomepage !== undefined ? Boolean(meta.showOnHomepage) : true,
      allowedTiers: Array.isArray(meta.allowedTiers) ? meta.allowedTiers : ['free', 'silver', 'gold', 'premium'],
      isActive: Boolean(row.is_active),
      chapters: Array.isArray(meta.chapters) ? meta.chapters : undefined,
      dateAdded: meta.dateAdded || new Date().toISOString().split('T')[0],
    };
  } catch {
    return null;
  }
};

const mapStudyResourceToDb = (r: StudyResource) => ({
  id: r.id,
  title: r.title,
  message: JSON.stringify({
    koreanTitle: r.koreanTitle,
    descriptionSinhala: r.descriptionSinhala,
    category: r.category,
    pdfUrl: r.pdfUrl,
    fileSize: r.fileSize,
    audioTitle: r.audioTitle,
    audioUrl: r.audioUrl,
    audioDuration: r.audioDuration,
    showOnHomepage: r.showOnHomepage,
    allowedTiers: r.allowedTiers,
    chapters: r.chapters,
    dateAdded: r.dateAdded,
  }),
  image_url: r.audioUrl || null,
  action_text: r.fileSize || null,
  action_url: r.pdfUrl || null,
  target_placement: 'all',
  type: 'info',
  is_active: r.isActive,
});

const mapVideoPackageFromDb = (row: any): VideoPackage | null => {
  try {
    const meta = row.message ? JSON.parse(row.message) : {};
    return {
      id: row.id,
      title: row.title,
      koreanTitle: meta.koreanTitle || undefined,
      descriptionSinhala: meta.descriptionSinhala || undefined,
      videoSourceUrl: row.action_url || meta.videoSourceUrl || '',
      totalLessons: meta.totalLessons ? Number(meta.totalLessons) : 60,
      allowedTiers: Array.isArray(meta.allowedTiers) ? meta.allowedTiers : ['silver', 'gold', 'premium'],
      isActive: Boolean(row.is_active),
      dateAdded: meta.dateAdded || new Date().toISOString().split('T')[0],
    };
  } catch {
    return null;
  }
};

const mapVideoPackageToDb = (v: VideoPackage) => ({
  id: v.id,
  title: v.title,
  message: JSON.stringify({
    koreanTitle: v.koreanTitle,
    descriptionSinhala: v.descriptionSinhala,
    videoSourceUrl: v.videoSourceUrl,
    totalLessons: v.totalLessons || 60,
    allowedTiers: v.allowedTiers,
    dateAdded: v.dateAdded,
  }),
  image_url: null,
  action_text: v.totalLessons ? `${v.totalLessons} Lessons` : '60 Lessons',
  action_url: v.videoSourceUrl || null,
  target_placement: 'dashboard',
  type: 'info',
  is_active: v.isActive,
});

const mapStudyResourceToTable = (r: StudyResource, includeCategoryColumn = false) => ({
  id: r.id,
  title: r.title,
  korean_title: r.koreanTitle || null,
  description_sinhala: r.descriptionSinhala || null,
  ...(includeCategoryColumn ? { category: r.category || null } : {}),
  pdf_url: r.pdfUrl,
  file_size: r.fileSize || null,
  audio_title: r.audioTitle || null,
  audio_url: r.audioUrl || null,
  audio_duration: r.audioDuration || null,
  show_on_homepage: r.showOnHomepage,
  allowed_tiers: r.allowedTiers,
  chapters: r.chapters || null,
  is_active: r.isActive,
  date_added: r.dateAdded || new Date().toISOString().split('T')[0],
});

const mapStudyResourceFromTable = (row: any): StudyResource => ({
  id: row.id,
  title: row.title,
  koreanTitle: row.korean_title || undefined,
  descriptionSinhala: row.description_sinhala || undefined,
  category: row.category || undefined,
  pdfUrl: row.pdf_url || '',
  fileSize: row.file_size || undefined,
  audioTitle: row.audio_title || undefined,
  audioUrl: row.audio_url || undefined,
  audioDuration: row.audio_duration || undefined,
  showOnHomepage: row.show_on_homepage !== undefined ? Boolean(row.show_on_homepage) : true,
  allowedTiers: Array.isArray(row.allowed_tiers) ? row.allowed_tiers : ['free', 'silver', 'gold', 'premium'],
  chapters: Array.isArray(row.chapters) ? row.chapters : undefined,
  isActive: Boolean(row.is_active),
  dateAdded: row.date_added || new Date().toISOString().split('T')[0],
});

const mapVideoPackageToTable = (v: VideoPackage) => ({
  id: v.id,
  title: v.title,
  korean_title: v.koreanTitle || null,
  description_sinhala: v.descriptionSinhala || null,
  video_source_url: v.videoSourceUrl,
  total_lessons: v.totalLessons || 60,
  allowed_tiers: v.allowedTiers,
  is_active: v.isActive,
  date_added: v.dateAdded || new Date().toISOString().split('T')[0],
});

const mapVideoPackageFromTable = (row: any): VideoPackage => ({
  id: row.id,
  title: row.title,
  koreanTitle: row.korean_title || undefined,
  descriptionSinhala: row.description_sinhala || undefined,
  videoSourceUrl: row.video_source_url || '',
  totalLessons: row.total_lessons ? Number(row.total_lessons) : 60,
  allowedTiers: Array.isArray(row.allowed_tiers) ? row.allowed_tiers : ['silver', 'gold', 'premium'],
  isActive: Boolean(row.is_active),
  dateAdded: row.date_added || new Date().toISOString().split('T')[0],
});

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isDbSyncing, setIsDbSyncing] = useState(true);
  const hasDedicatedVideoTableRef = useRef(false);
  const hasDedicatedResourceTableRef = useRef(false);
  const hasResourceCategoryColumnRef = useRef(false);
  const hasStudentsVideoColumnRef = useRef(false);

  const [currentUser, setCurrentUser] = useState<User | null>(() => readPersistedUserSync<User>());

  const [users, setUsers] = useState<User[]>([]);
  const [orders, setOrders] = useState<PaymentOrder[]>([]);
  const [dictionaryWords, setDictionaryWords] = useState<DictionaryWord[]>(PDF_DICTIONARY_WORDS);
  const dictionaryWordsRef = useRef<DictionaryWord[]>(dictionaryWords);
  dictionaryWordsRef.current = dictionaryWords;

  const dismissedUbtKeysRef = useRef<Set<string>>(new Set());
  const getDismissedUbtKeys = (): Set<string> => dismissedUbtKeysRef.current;
  const deletedExamIdsRef = useRef<Set<string>>(new Set());

  const mergeBuiltInComplexExams = useCallback((remoteList: UBTExam[]): UBTExam[] => {
    const existingIds = new Set(remoteList.map((e) => e.id));
    const additions = COMPLEX_UBT_EXAMS.filter(
      (builtIn) => !existingIds.has(builtIn.id) && !deletedExamIdsRef.current.has(builtIn.id)
    );
    return additions.length > 0 ? [...remoteList, ...additions] : remoteList;
  }, []);

  const [exams, setExams] = useState<UBTExam[]>(() => [...COMPLEX_UBT_EXAMS]);
  const [questions, setQuestions] = useState<Question[]>([]);

  const examsRef = useRef<UBTExam[]>(exams);
  examsRef.current = exams;
  const questionsRef = useRef<Question[]>(questions);
  questionsRef.current = questions;
  const questionDbSyncInFlightRef = useRef(false);
  const hasHydratedQuestionsFromDbRef = useRef(false);

  const areQuestionRecordsEqual = (a: Question, b: Question): boolean => {
    if (
      a.type !== b.type ||
      Number(a.chapter) !== Number(b.chapter) ||
      (a.questionKorean || '') !== (b.questionKorean || '') ||
      (a.questionSinhala || '') !== (b.questionSinhala || '') ||
      (a.audioUrl || '') !== (b.audioUrl || '') ||
      (a.imageUrl || '') !== (b.imageUrl || '') ||
      Number(a.correctAnswer) !== Number(b.correctAnswer) ||
      (a.explanationSinhala || '') !== (b.explanationSinhala || '') ||
      a.difficulty !== b.difficulty
    ) {
      return false;
    }
    const optsA = Array.isArray(a.options) ? a.options : [];
    const optsB = Array.isArray(b.options) ? b.options : [];
    if (optsA.length !== optsB.length) return false;
    for (let i = 0; i < optsA.length; i++) {
      if (
        Number(optsA[i].id) !== Number(optsB[i].id) ||
        (optsA[i].text || '') !== (optsB[i].text || '') ||
        (optsA[i].imageUrl || '') !== (optsB[i].imageUrl || '')
      ) {
        return false;
      }
    }
    return true;
  };

  const fetchAllQuestionsFromDb = async (): Promise<{ data: any[] | null; error: any }> => {
    const PAGE_SIZE = 1000;
    const allRows: any[] = [];
    let from = 0;
    while (true) {
      const { data, error } = await supabase
        .from('questions')
        .select('*')
        .order('id', { ascending: true })
        .range(from, from + PAGE_SIZE - 1);
      if (error) return { data: null, error };
      if (Array.isArray(data) && data.length > 0) {
        allRows.push(...data);
      }
      if (!data || data.length < PAGE_SIZE) break;
      from += PAGE_SIZE;
    }
    return { data: allRows, error: null };
  };

  const fetchAllDictionaryWordsFromDb = async (): Promise<{ data: any[] | null; error: any }> => {
    const PAGE_SIZE = 1000;
    const allRows: any[] = [];
    let from = 0;
    while (true) {
      const { data, error } = await supabase
        .from('dictionary_words')
        .select('*')
        .order('id', { ascending: true })
        .range(from, from + PAGE_SIZE - 1);
      if (error) return { data: null, error };
      if (Array.isArray(data) && data.length > 0) {
        allRows.push(...data);
      }
      if (!data || data.length < PAGE_SIZE) break;
      from += PAGE_SIZE;
    }
    return { data: allRows, error: null };
  };

  const upsertQuestionsInBatches = async (list: Question[]) => {
    if (!Array.isArray(list) || list.length === 0) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    if (questionDbSyncInFlightRef.current) return;
    questionDbSyncInFlightRef.current = true;
    try {
      const dedupedMap = new Map<string, Question>();
      for (const item of list) {
        if (item?.id) dedupedMap.set(item.id, item);
      }
      const dedupedList = Array.from(dedupedMap.values());
      const BATCH_SIZE = 30;
      const isTransientFetchError = (errObj: any): boolean => {
        const msg = String(errObj?.message || errObj?.details || errObj || '').toLowerCase();
        return (
          msg.includes('failed to fetch') ||
          msg.includes('networkerror') ||
          msg.includes('load failed') ||
          msg.includes('network request failed') ||
          msg.includes('fetch')
        );
      };
      for (let i = 0; i < dedupedList.length; i += BATCH_SIZE) {
        if (typeof navigator !== 'undefined' && navigator.onLine === false) break;
        const chunk = dedupedList.slice(i, i + BATCH_SIZE).map(mapQuestionToDb);
        let lastError: any = null;
        for (let attempt = 0; attempt < 3; attempt++) {
          const { error } = await supabase
            .from('questions')
            .upsert(chunk, { onConflict: 'id' });
          if (!error) {
            lastError = null;
            break;
          }
          lastError = error;
          if (!isTransientFetchError(error) || attempt === 2) break;
          await new Promise((res) => setTimeout(res, 600 * (attempt + 1)));
        }
        if (lastError) {
          const isHidden = typeof document !== 'undefined' && document.visibilityState === 'hidden';
          if (!isHidden) {
            console.warn('[Supabase] questions batch upsert warning:', lastError);
          }
          if (isTransientFetchError(lastError)) break;
        }
        if (i + BATCH_SIZE < dedupedList.length) {
          await new Promise((res) => setTimeout(res, 60));
        }
      }
    } catch (err) {
      const isHidden = typeof document !== 'undefined' && document.visibilityState === 'hidden';
      if (!isHidden) {
        console.warn('[Supabase] upsertQuestionsInBatches exception:', err);
      }
    } finally {
      questionDbSyncInFlightRef.current = false;
    }
  };

  const [examAttempts, setExamAttempts] = useState<ExamAttempt[]>([]);
  const [bankSettings, setBankSettings] = useState<BankSettings>(INITIAL_BANK_SETTINGS);
  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>([
    {
      id: 'bank_default',
      bankName: INITIAL_BANK_SETTINGS.bankName,
      accountName: INITIAL_BANK_SETTINGS.accountName,
      accountNumber: INITIAL_BANK_SETTINGS.accountNumber,
      branch: INITIAL_BANK_SETTINGS.branch,
      logoUrl: '',
      qrCodeUrl: INITIAL_BANK_SETTINGS.qrCodeUrl,
      isActive: true,
    },
  ]);
  const bankAccountsRef = useRef<BankAccount[]>(bankAccounts);
  useEffect(() => {
    bankAccountsRef.current = bankAccounts;
  }, [bankAccounts]);

  const [paymentQrMethods, setPaymentQrMethods] = useState<PaymentQrMethod[]>([]);
  const paymentQrMethodsRef = useRef<PaymentQrMethod[]>(paymentQrMethods);
  useEffect(() => {
    paymentQrMethodsRef.current = paymentQrMethods;
  }, [paymentQrMethods]);

  const [payherePaymentLinks, setPayherePaymentLinks] = useState<PayHerePaymentLink[]>(LIVE_PAYHERE_PAYMENT_LINKS);
  const payherePaymentLinksRef = useRef<PayHerePaymentLink[]>(payherePaymentLinks);
  useEffect(() => {
    payherePaymentLinksRef.current = payherePaymentLinks;
  }, [payherePaymentLinks]);
  const [payhereNotifications, setPayhereNotifications] = useState<PayHereNotificationRecord[]>([]);
  const [payhereSecurityActive, setPayhereSecurityActive] = useState(false);
  const [needsAdminPaymentUnlock, setNeedsAdminPaymentUnlock] = useState(false);
  const hasDedicatedPayHereTableRef = useRef(false);
  const adminPaymentTokenRef = useRef<string | null>(null);
  const initialPubSession = readPersistedPublisherSync();
  const publisherTokenRef = useRef<string | null>(initialPubSession?.token || null);
  const [isPublisherLoggedIn, setIsPublisherLoggedIn] = useState<boolean>(() => Boolean(initialPubSession?.token));
  const getPublisherAuthToken = useCallback(() => publisherTokenRef.current, []);

  const DEFAULT_CATEGORIES = [
    'ක්‍රියා පද (Verbs)',
    'ප්‍රස්තාර වචන (Chart & Graph Terms)',
    'නාම පද (Nouns)',
    'සමාන පද (Synonyms)',
    'සංඛ්‍යා',
    'සුබ පැතුම් (Greetings)',
    'ආරක්ෂිත උපකරණ (Safety Gear)',
    'වැඩබිම් මෙවලම් (Tools)',
    'වැඩබිම (Workplace)',
    'වැටුප් හා කොන්ත්‍රාත් (Salary & Contract)',
    'වැඩ මුරය (Work Shift)',
    'යන්ත්‍රෝපකරණ (Machinery)',
    'නවාතැන් (Living)',
    'කෘෂිකර්මාන්තය (Agriculture)',
    'කර්මාන්ත (Manufacturing)',
    'සෞඛ්‍ය හා වෛද්‍ය (Health & Medical)',
    'දෛනික ජීවිතය (Daily Life)',
  ];

  const [dictionaryCategories, setDictionaryCategories] = useState<string[]>(DEFAULT_CATEGORIES);
  const dictionaryCategoriesRef = useRef<string[]>(dictionaryCategories);
  dictionaryCategoriesRef.current = dictionaryCategories;
  const [liveMembersCount, setLiveMembersCount] = useState<number>(438);
  const [reviews, setReviews] = useState<StudentReview[]>([]);
  const reviewMetaMapRef = useRef<Record<string, StudentReviewMeta>>({});
  const [bannerAds, setBannerAds] = useState<BannerAd[]>([]);
  const [popupAds, setPopupAds] = useState<PopupAd[]>([]);
  const [notificationAds, setNotificationAds] = useState<NotificationAd[]>([]);
  const [studyResources, setStudyResources] = useState<StudyResource[]>([]);
  const [videoPackages, setVideoPackages] = useState<VideoPackage[]>([]);

  const [legalPolicies, setLegalPolicies] = useState<LegalPoliciesMap>(() =>
    createDefaultLegalPolicies()
  );
  const legalPoliciesRef = useRef(legalPolicies);
  legalPoliciesRef.current = legalPolicies;
  const hasDedicatedLegalTableRef = useRef(false);

  const [supportTickets, setSupportTickets] = useState<SupportTicket[]>([]);
  const supportTicketsRef = useRef(supportTickets);
  supportTicketsRef.current = supportTickets;
  const hasDedicatedTicketTableRef = useRef(false);

  const deviceIdRef = useRef<string>(getOrCreateDeviceId());

  const [searchedDictWordsToday, setSearchedDictWordsToday] = useState<string[]>([]);
  const dailyDictionarySearches = searchedDictWordsToday.length;

  const [packages, setPackages] = useState<PackageConfig[]>(INITIAL_PACKAGES);

  const readInitialLecturerStore = (): LecturerPortalStoreSnapshot => {
    try {
      const raw = localStorage.getItem(LECTURER_LOCAL_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<LecturerPortalStoreSnapshot>;
        if (parsed && Array.isArray(parsed.lecturers)) {
          return {
            lecturers: parsed.lecturers || [],
            courses: Array.isArray(parsed.courses) ? parsed.courses : [],
            sales: Array.isArray(parsed.sales) ? parsed.sales : [],
            withdrawals: Array.isArray(parsed.withdrawals) ? parsed.withdrawals : [],
            notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
            payoutSettings: parsed.payoutSettings || DEFAULT_LECTURER_PAYOUT_SETTINGS,
            updatedAt: parsed.updatedAt || new Date().toISOString(),
          };
        }
      }
    } catch {}
    return EMPTY_LECTURER_STORE;
  };

  const [lecturerStore, setLecturerStore] = useState<LecturerPortalStoreSnapshot>(readInitialLecturerStore);
  const lecturerStoreRef = useRef<LecturerPortalStoreSnapshot>(lecturerStore);
  lecturerStoreRef.current = lecturerStore;
  const hasDedicatedLecturerTablesRef = useRef<boolean>(false);

  const [loggedInLecturerId, setLoggedInLecturerId] = useState<string | null>(() => {
    try {
      const raw = localStorage.getItem(LECTURER_SESSION_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return typeof parsed?.lecturerId === 'string' ? parsed.lecturerId : null;
      }
    } catch {}
    return null;
  });

  const [studentLecturerUnlocks, setStudentLecturerUnlocks] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(STUDENT_LECTURER_UNLOCKS_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
    } catch {
      return [];
    }
  });

  type AppViewType =
    | 'home'
    | 'beginner'
    | 'ubt_exam'
    | 'dashboard'
    | 'questions'
    | 'dictionary'
    | 'admin'
    | 'books'
    | 'audio'
    | 'videos'
    | 'support'
    | 'thankyou'
    | 'publisher'
    | 'publisher_register'
    | 'publisher_terms'
    | 'publisher_privacy'
    | 'lecturer'
    | 'lecturer_register'
    | 'terms'
    | 'privacy'
    | 'refund';

  const getSpecialRouteFromPathname = ():
    | 'terms'
    | 'privacy'
    | 'refund'
    | 'support'
    | 'thankyou'
    | 'videos'
    | 'publisher'
    | 'publisher_register'
    | 'publisher_terms'
    | 'publisher_privacy'
    | 'lecturer'
    | 'lecturer_register'
    | null => {
    try {
      const normalized = window.location.pathname.replace(/\/+$/, '').toLowerCase();
      if (normalized === '/terms') return 'terms';
      if (normalized === '/privacy') return 'privacy';
      if (normalized === '/refund') return 'refund';
      if (normalized === '/support') return 'support';
      if (normalized === '/videos') return 'videos';
      if (normalized === '/thankyou' || normalized === '/payhere-return') return 'thankyou';
      if (normalized === '/publisher/register') return 'publisher_register';
      if (normalized === '/publisher/terms') return 'publisher_terms';
      if (normalized === '/publisher/privacy') return 'publisher_privacy';
      if (normalized === '/publisher' || normalized.startsWith('/publisher/')) return 'publisher';
      if (normalized === '/lecturer/register') return 'lecturer_register';
      if (normalized === '/lecturer' || normalized.startsWith('/lecturer/')) return 'lecturer';
    } catch {}
    return null;
  };

  const [activeView, setActiveViewState] = useState<AppViewType>(() => {
    const routeView = getSpecialRouteFromPathname();
    if (routeView) return routeView;
    const saved = readPersistedUserSync<User>();
    if (saved?.role === 'admin') return 'admin';
    if (saved?.role === 'student') return 'dashboard';
    return 'home';
  });

  const setActiveView = useCallback((nextView: AppViewType) => {
    setActiveViewState(nextView);
    try {
      const currentSpecial = getSpecialRouteFromPathname();
      if (
        nextView === 'terms' ||
        nextView === 'privacy' ||
        nextView === 'refund' ||
        nextView === 'support' ||
        nextView === 'videos' ||
        nextView === 'thankyou' ||
        nextView === 'publisher' ||
        nextView === 'publisher_register' ||
        nextView === 'publisher_terms' ||
        nextView === 'publisher_privacy' ||
        nextView === 'lecturer' ||
        nextView === 'lecturer_register'
      ) {
        const targetPath =
          nextView === 'publisher_register'
            ? '/publisher/register'
            : nextView === 'publisher_terms'
            ? '/publisher/terms'
            : nextView === 'publisher_privacy'
            ? '/publisher/privacy'
            : nextView === 'lecturer_register'
            ? '/lecturer/register'
            : `/${nextView}`;
        if (window.location.pathname !== targetPath) {
          window.history.pushState({}, '', targetPath);
        }
        window.scrollTo({ top: 0, behavior: 'auto' });
      } else if (currentSpecial) {
        window.history.pushState({}, '', '/');
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    } catch {}
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      const routeView = getSpecialRouteFromPathname();
      if (routeView) {
        setActiveViewState(routeView);
      } else {
        setActiveViewState((prev) => {
          if (
            prev === 'terms' ||
            prev === 'privacy' ||
            prev === 'refund' ||
            prev === 'support' ||
            prev === 'videos' ||
            prev === 'thankyou' ||
            prev === 'publisher' ||
            prev === 'publisher_register' ||
            prev === 'publisher_terms' ||
            prev === 'publisher_privacy' ||
            prev === 'lecturer' ||
            prev === 'lecturer_register'
          ) {
            if (currentUser?.role === 'admin') return 'admin';
            if (currentUser?.role === 'student') return 'dashboard';
            return 'home';
          }
          return prev;
        });
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [currentUser?.role]);

  const [activeExamId, setActiveExamId] = useState<string | null>(null);
  const [activeModal, setActiveModal] = useState<'login' | 'register' | 'checkout' | 'slip_viewer' | null>(null);
  const [selectedCheckoutPackage, setSelectedCheckoutPackage] = useState<CheckoutPackageSelection>('premium');
  const [viewingSlipUrl, setViewingSlipUrl] = useState<string | null>(null);
  const [notification, setNotification] = useState<string | null>(null);

  // ==================== CLEANUP EXPIRED PAYMENT SLIPS (3 DAYS) & REJECTED ORDERS (7 DAYS) ====================
  const runExpiredSlipCleanup = useCallback(async (existingOrders?: any[]): Promise<string[]> => {
    try {
      const nowMs = Date.now();
      const THREE_DAYS_MS = 3 * 86400000;
      const SEVEN_DAYS_MS = 7 * 86400000;

      const extractStoragePath = (row: any): string | null => {
        if (row?.slip_storage_path) return String(row.slip_storage_path);
        const url = typeof row?.slip_url === 'string' ? row.slip_url : '';
        const match = url.match(/\/storage\/v1\/object\/public\/payment-slips\/(.+)$/);
        return match?.[1] ? decodeURIComponent(match[1].split('?')[0]) : null;
      };

      const isSlipExpired = (row: any): boolean => {
        if (!row?.slip_url) return false;
        const deleteAtMs = row.slip_delete_at ? new Date(row.slip_delete_at).getTime() : NaN;
        if (!Number.isNaN(deleteAtMs) && deleteAtMs <= nowMs) return true;

        const reviewedMs = row.reviewed_at ? new Date(row.reviewed_at).getTime() : NaN;
        if (!Number.isNaN(reviewedMs) && reviewedMs + THREE_DAYS_MS <= nowMs) return true;

        if (
          (row.status === 'approved' || row.status === 'rejected') &&
          Number.isNaN(deleteAtMs) &&
          Number.isNaN(reviewedMs) &&
          row.approved_at
        ) {
          const approvedMs = new Date(row.approved_at).getTime();
          if (!Number.isNaN(approvedMs) && approvedMs + THREE_DAYS_MS <= nowMs) return true;
        }
        return false;
      };

      const isRejectedOrderExpired = (row: any): boolean => {
        if (row?.status !== 'rejected') return false;
        const baseIso = row.rejected_at || row.reviewed_at || row.submitted_at;
        if (!baseIso) return false;
        const baseMs = new Date(baseIso).getTime();
        return !Number.isNaN(baseMs) && baseMs + SEVEN_DAYS_MS <= nowMs;
      };

      let rowsToCheck = existingOrders;
      if (!rowsToCheck) {
        let { data, error } = await supabase
          .from('payment_orders')
          .select(
            'id, status, slip_url, slip_storage_path, reviewed_at, approved_at, rejected_at, slip_delete_at, submitted_at'
          )
          .or('slip_url.not.is.null,status.eq.rejected');

        if (error && error.message?.includes('rejected_at')) {
          const fallbackRes = await supabase
            .from('payment_orders')
            .select('id, status, slip_url, slip_storage_path, reviewed_at, approved_at, slip_delete_at, submitted_at')
            .or('slip_url.not.is.null,status.eq.rejected');
          data = fallbackRes.data as any;
          error = fallbackRes.error;
        }

        if (!error && data) {
          rowsToCheck = data;
        }
      }

      const expiredRejectedRows = (rowsToCheck || []).filter(isRejectedOrderExpired);
      const expiredRejectedIds = expiredRejectedRows.map((o) => String(o.id)).filter(Boolean);

      const expiredSlipRows = (rowsToCheck || []).filter(
        (o) => !expiredRejectedIds.includes(String(o.id)) && isSlipExpired(o)
      );
      const expiredSlipIds = expiredSlipRows.map((o) => String(o.id)).filter(Boolean);

      const storagePathsToRemove = Array.from(
        new Set(
          [...expiredRejectedRows, ...expiredSlipRows]
            .map(extractStoragePath)
            .filter((p): p is string => Boolean(p))
        )
      );

      if (storagePathsToRemove.length > 0) {
        await supabase.storage.from('payment-slips').remove(storagePathsToRemove);
      }

      if (expiredSlipIds.length > 0) {
        const { error: directDelErr } = await supabase
          .from('payment_orders')
          .update({ slip_url: null, slip_storage_path: null })
          .in('id', expiredSlipIds);

        if (directDelErr) {
          console.warn('[Supabase] Direct expired slip cleanup failed:', directDelErr.message);
        } else {
          setOrders((prev) =>
            prev.map((o) =>
              expiredSlipIds.includes(o.id) ? { ...o, slipUrl: undefined, slipStoragePath: undefined } : o
            )
          );
        }
      }

      if (expiredRejectedIds.length > 0) {
        const { error: rejDelErr } = await supabase
          .from('payment_orders')
          .delete()
          .in('id', expiredRejectedIds);

        if (rejDelErr) {
          console.warn('[Supabase] Expired rejected orders cleanup failed:', rejDelErr.message);
        } else {
          setOrders((prev) => prev.filter((o) => !expiredRejectedIds.includes(o.id)));
        }
      }

      // Also invoke DB cleanup RPC safely for any rows with expired slips (3d) or rejected records (7d)
      await supabase.rpc('cleanup_expired_payment_slips');

      return Array.from(new Set([...expiredSlipIds, ...expiredRejectedIds]));
    } catch (err) {
      console.warn('[Supabase] Expired slip/rejected cleanup check:', err);
      return [];
    }
  }, []);

  const activeViewRef = useRef(activeView);
  activeViewRef.current = activeView;
  const activeModalRef = useRef(activeModal);
  activeModalRef.current = activeModal;
  const currentUserRef = useRef(currentUser);
  currentUserRef.current = currentUser;
  const refreshSeqRef = useRef(0);
  const realtimeDebounceRef = useRef<number | null>(null);

  // ==================== FULL LIVE SYNC FROM SUPABASE (2-TIER FAST SYNC) ====================
  const refreshData = useCallback(async () => {
    const seq = ++refreshSeqRef.current;
    setIsDbSyncing(true);

    const view = activeViewRef.current;
    const modal = activeModalRef.current;
    const user = currentUserRef.current;
    const isAdminContext = view === 'admin' || user?.role === 'admin';
    const isCheckoutContext = modal === 'checkout';
    const isStudentContext = user?.role === 'student';

    const applyPackages = (pkgRes: any) => {
      if (!pkgRes?.error && Array.isArray(pkgRes.data) && pkgRes.data.length > 0) {
        const orderRank: Record<string, number> = { free: 0, silver: 1, gold: 2, premium: 3 };
        const mapped = pkgRes.data
          .map(mapPackageFromDb)
          .sort((a: PackageConfig, b: PackageConfig) => (orderRank[a.tier] ?? 9) - (orderRank[b.tier] ?? 9));
        setPackages(mapped);
      }
    };

    const applyStudentsList = (studentsRes: any) => {
      if (!studentsRes?.error && Array.isArray(studentsRes.data)) {
        if (
          studentsRes.data.length > 0 &&
          Object.prototype.hasOwnProperty.call(studentsRes.data[0], 'video_package_active')
        ) {
          hasStudentsVideoColumnRef.current = true;
        }
        const mappedStudents = studentsRes.data.map((row: any) => {
          const mapped = mapStudentFromDb(row);
          const { user: checkedUser, expired } = checkPackageExpired(mapped);
          if (expired) {
            supabase
              .from('students')
              .update({ package_tier: 'free', package_valid_until: 'expired' })
              .eq('id', checkedUser.id)
              .then(() => {});
          }
          return checkedUser;
        });

        setUsers(mappedStudents);
        setCurrentUser((prev) => {
          if (!prev || prev.role === 'admin') return prev;
          const updatedSelf = mappedStudents.find((s: User) => s.id === prev.id);
          return updatedSelf || prev;
        });
      }
    };

    const applyOrders = (ordersRes: any) => {
      if (!ordersRes?.error && Array.isArray(ordersRes.data)) {
        setOrders(ordersRes.data.map(mapOrderFromDb));
        // Non-blocking background cleanup for slips > 3 days after Admin view/review
        void runExpiredSlipCleanup(ordersRes.data);
      }
    };

    try {
      // ---------- TIER 1: Critical Fast Path (<= 7 small queries, < 450ms) ----------
      let pkgRes: any;
      let resourceTableRes: any;
      let examsRes: any;
      let bannersRes: any;
      let popupsRes: any;
      let reviewsRes: any;
      let ordersRes: any;
      let studentsRes: any;
      let bankRes: any;
      let videoTableRes: any;
      let studentSelfRes: any;
      let studentAttemptsRes: any;
      let checkoutStoreRes: any;
      let payhereLinksTableRes: any;
      let bankAccountsTableRes: any;
      let qrMethodsTableRes: any;

      if (isAdminContext) {
        [
          pkgRes,
          ordersRes,
          studentsRes,
          bankRes,
          videoTableRes,
          resourceTableRes,
          examsRes,
          payhereLinksTableRes,
          bankAccountsTableRes,
          qrMethodsTableRes,
        ] = await Promise.all([
          supabase.from('package_configs').select('*'),
          supabase.from('payment_orders').select('*').order('submitted_at', { ascending: false }),
          supabase.from('students').select('*').order('created_at', { ascending: false }),
          supabase.from('bank_settings').select('*').eq('id', 'default').maybeSingle(),
          supabase.from('video_packages').select('*').order('created_at', { ascending: false }),
          supabase.from('study_resources').select('*').order('created_at', { ascending: false }),
          supabase.from('ubt_exams').select('*'),
          supabase.from('payhere_payment_links').select('*').order('sort_order', { ascending: true }),
          supabase.from('bank_accounts').select('*').order('sort_order', { ascending: true }),
          supabase.from('payment_qr_methods').select('*').order('sort_order', { ascending: true }),
        ]);
        applyPackages(pkgRes);
        applyOrders(ordersRes);
        applyStudentsList(studentsRes);
        if (!bankRes.error && bankRes.data) setBankSettings(mapBankFromDb(bankRes.data));
        if (!examsRes.error && examsRes.data && examsRes.data.length > 0) {
          const merged = mergeBuiltInComplexExams(examsRes.data.map(mapExamFromDb));
          setExams(merged);
        }
        hasDedicatedPayHereTableRef.current = !payhereLinksTableRes.error;
        setPayhereSecurityActive(!payhereLinksTableRes.error);
        if (!payhereLinksTableRes.error && Array.isArray(payhereLinksTableRes.data) && payhereLinksTableRes.data.length > 0) {
          setPayherePaymentLinks(payhereLinksTableRes.data.map(mapPayHereLinkFromDb));
        }
        if (!bankAccountsTableRes.error && Array.isArray(bankAccountsTableRes.data)) {
          setBankAccounts(bankAccountsTableRes.data.map(mapBankAccountFromDb));
        }
        if (!qrMethodsTableRes.error && Array.isArray(qrMethodsTableRes.data)) {
          setPaymentQrMethods(qrMethodsTableRes.data.map(mapPaymentQrFromDb));
        }
      } else if (isCheckoutContext) {
        [
          pkgRes,
          bankRes,
          checkoutStoreRes,
          resourceTableRes,
          bannersRes,
          popupsRes,
          payhereLinksTableRes,
          bankAccountsTableRes,
          qrMethodsTableRes,
        ] = await Promise.all([
          supabase.from('package_configs').select('*'),
          supabase.from('bank_settings').select('*').eq('id', 'default').maybeSingle(),
          supabase
            .from('notification_ads')
            .select('*')
            .in('id', ['eps_bank_accounts_store', 'eps_payment_qr_store', 'eps_payhere_links_store']),
          supabase.from('study_resources').select('*').order('created_at', { ascending: false }),
          supabase.from('banner_ads').select('*').order('sort_order', { ascending: true }),
          supabase.from('popup_ads').select('*'),
          supabase.from('payhere_payment_links').select('*').order('sort_order', { ascending: true }),
          supabase.from('bank_accounts').select('*').order('sort_order', { ascending: true }),
          supabase.from('payment_qr_methods').select('*').order('sort_order', { ascending: true }),
        ]);
        applyPackages(pkgRes);
        if (!bankRes.error && bankRes.data) setBankSettings(mapBankFromDb(bankRes.data));
        if (!bannersRes.error && bannersRes.data && bannersRes.data.length > 0) {
          setBannerAds(bannersRes.data.map(mapBannerFromDb));
        }
        if (!popupsRes.error && popupsRes.data && popupsRes.data.length > 0) {
          setPopupAds(popupsRes.data.map(mapPopupFromDb));
        }
        hasDedicatedPayHereTableRef.current = !payhereLinksTableRes.error;
        setPayhereSecurityActive(!payhereLinksTableRes.error);
        if (!payhereLinksTableRes.error && Array.isArray(payhereLinksTableRes.data) && payhereLinksTableRes.data.length > 0) {
          setPayherePaymentLinks(payhereLinksTableRes.data.map(mapPayHereLinkFromDb));
        }
        const hasBankTable = !bankAccountsTableRes.error && Array.isArray(bankAccountsTableRes.data);
        const hasQrTable = !qrMethodsTableRes.error && Array.isArray(qrMethodsTableRes.data);
        if (hasBankTable) {
          setBankAccounts(bankAccountsTableRes.data.map(mapBankAccountFromDb));
        }
        if (hasQrTable) {
          setPaymentQrMethods(qrMethodsTableRes.data.map(mapPaymentQrFromDb));
        }
        if (!checkoutStoreRes.error && Array.isArray(checkoutStoreRes.data)) {
          if (!hasBankTable) {
            const bankStoreRow = checkoutStoreRes.data.find((r: any) => r.id === 'eps_bank_accounts_store');
            if (bankStoreRow && typeof bankStoreRow.message === 'string') {
              try {
                const parsed = JSON.parse(bankStoreRow.message) as BankAccount[];
                if (Array.isArray(parsed)) setBankAccounts(parsed);
              } catch {}
            }
          }
          if (!hasQrTable) {
            const qrStoreRow = checkoutStoreRes.data.find((r: any) => r.id === 'eps_payment_qr_store');
            if (qrStoreRow && typeof qrStoreRow.message === 'string') {
              try {
                const parsed = JSON.parse(qrStoreRow.message) as PaymentQrMethod[];
                if (Array.isArray(parsed)) setPaymentQrMethods(parsed);
              } catch {}
            }
          }
          if (payhereLinksTableRes?.error) {
            const payhereStoreRow = checkoutStoreRes.data.find((r: any) => r.id === 'eps_payhere_links_store');
            if (payhereStoreRow && typeof payhereStoreRow.message === 'string') {
              try {
                const parsed = JSON.parse(payhereStoreRow.message) as PayHerePaymentLink[];
                if (Array.isArray(parsed) && parsed.length > 0) setPayherePaymentLinks(parsed);
              } catch {}
            }
          }
        }
      } else if (isStudentContext && user) {
        [pkgRes, resourceTableRes, videoTableRes, examsRes, studentSelfRes, studentAttemptsRes, bannersRes] =
          await Promise.all([
            supabase.from('package_configs').select('*'),
            supabase.from('study_resources').select('*').order('created_at', { ascending: false }),
            supabase.from('video_packages').select('*').order('created_at', { ascending: false }),
            supabase.from('ubt_exams').select('*'),
            supabase.from('students').select('*').eq('id', user.id).maybeSingle(),
            supabase.from('exam_attempts').select('*').eq('user_id', user.id).order('date', { ascending: false }),
            supabase.from('banner_ads').select('*').order('sort_order', { ascending: true }),
          ]);
        applyPackages(pkgRes);
        if (!examsRes.error && examsRes.data && examsRes.data.length > 0) {
          const merged = mergeBuiltInComplexExams(examsRes.data.map(mapExamFromDb));
          setExams(merged);
        }
        if (!bannersRes.error && bannersRes.data && bannersRes.data.length > 0) {
          setBannerAds(bannersRes.data.map(mapBannerFromDb));
        }
        if (!studentSelfRes.error && studentSelfRes.data) {
          if (Object.prototype.hasOwnProperty.call(studentSelfRes.data, 'video_package_active')) {
            hasStudentsVideoColumnRef.current = true;
          }
          const mappedSelf = mapStudentFromDb(studentSelfRes.data);
          const { user: checkedSelf, expired } = checkPackageExpired(mappedSelf);
          if (expired) {
            supabase
              .from('students')
              .update({ package_tier: 'free', package_valid_until: 'expired' })
              .eq('id', checkedSelf.id)
              .then(() => {});
          }
          setCurrentUser((prev) => (prev && prev.id === checkedSelf.id ? checkedSelf : prev));
        }
        if (!studentAttemptsRes.error && Array.isArray(studentAttemptsRes.data)) {
          setExamAttempts(studentAttemptsRes.data.map(mapAttemptFromDb));
        }
      } else {
        // Public Homepage Fast Path (6 lightweight queries)
        [pkgRes, bannersRes, popupsRes, reviewsRes, resourceTableRes, examsRes] = await Promise.all([
          supabase.from('package_configs').select('*'),
          supabase.from('banner_ads').select('*').order('sort_order', { ascending: true }),
          supabase.from('popup_ads').select('*'),
          supabase.from('student_reviews').select('*').order('date', { ascending: false }),
          supabase.from('study_resources').select('*').order('created_at', { ascending: false }),
          supabase.from('ubt_exams').select('*'),
        ]);
        applyPackages(pkgRes);
        if (!bannersRes.error && bannersRes.data && bannersRes.data.length > 0) {
          setBannerAds(bannersRes.data.map(mapBannerFromDb));
        }
        if (!popupsRes.error && popupsRes.data && popupsRes.data.length > 0) {
          setPopupAds(popupsRes.data.map(mapPopupFromDb));
        }
        if (!reviewsRes.error && reviewsRes.data && reviewsRes.data.length > 0) {
          setReviews(
            reviewsRes.data
              .map(mapReviewFromDb)
              .map((r: StudentReview) => applyReviewMeta(r, reviewMetaMapRef.current))
          );
        }
        if (!examsRes.error && examsRes.data && examsRes.data.length > 0) {
          const merged = mergeBuiltInComplexExams(examsRes.data.map(mapExamFromDb));
          setExams(merged);
        }
      }

      // Apply Tier 1 studyResources & videoPackages immediately if present
      if (resourceTableRes) {
        hasDedicatedResourceTableRef.current = !resourceTableRes.error;
        if (hasDedicatedResourceTableRef.current && resourceTableRes.data && resourceTableRes.data.length > 0) {
          if (Object.prototype.hasOwnProperty.call(resourceTableRes.data[0], 'category')) {
            hasResourceCategoryColumnRef.current = true;
          }
          setStudyResources(resourceTableRes.data.map(mapStudyResourceFromTable));
        }
      }
      if (videoTableRes) {
        hasDedicatedVideoTableRef.current = !videoTableRes.error;
        if (hasDedicatedVideoTableRef.current && videoTableRes.data && videoTableRes.data.length > 0) {
          setVideoPackages(videoTableRes.data.map(mapVideoPackageFromTable));
        }
      }

      // Critical UI data synced — clear syncing indicator immediately (< 500ms)
      setIsDbSyncing(false);

      if (seq !== refreshSeqRef.current) return;

      // ---------- TIER 2: Silent Background Sync (Remaining tables & legacy stores) ----------
      const [
        questionsRes,
        dictRes,
        catsRes,
        notifsRes,
        bgBankRes,
        bgOrdersRes,
        bgStudentsRes,
        bgExamsRes,
        bgAttemptsRes,
        bgReviewsRes,
        bgBannersRes,
        bgPopupsRes,
        bgVideoTableRes,
        legalTableRes,
        ticketsTableRes,
        bgPayhereLinksRes,
        bgBankAccountsRes,
        bgQrMethodsRes,
      ] = await Promise.all([
        fetchAllQuestionsFromDb(),
        fetchAllDictionaryWordsFromDb(),
        supabase.from('dictionary_categories').select('*'),
        supabase
          .from('notification_ads')
          .select('*')
          .not('id', 'in', '("dict_trending_counts","eps_dict_device_usage")'),
        bankRes ? Promise.resolve(bankRes) : supabase.from('bank_settings').select('*').eq('id', 'default').maybeSingle(),
        ordersRes
          ? Promise.resolve(ordersRes)
          : supabase.from('payment_orders').select('*').order('submitted_at', { ascending: false }),
        studentsRes
          ? Promise.resolve(studentsRes)
          : supabase.from('students').select('*').order('created_at', { ascending: false }),
        examsRes ? Promise.resolve(examsRes) : supabase.from('ubt_exams').select('*'),
        studentAttemptsRes
          ? Promise.resolve(studentAttemptsRes)
          : supabase.from('exam_attempts').select('*').order('date', { ascending: false }),
        reviewsRes ? Promise.resolve(reviewsRes) : supabase.from('student_reviews').select('*').order('date', { ascending: false }),
        bannersRes ? Promise.resolve(bannersRes) : supabase.from('banner_ads').select('*').order('sort_order', { ascending: true }),
        popupsRes ? Promise.resolve(popupsRes) : supabase.from('popup_ads').select('*'),
        videoTableRes
          ? Promise.resolve(videoTableRes)
          : supabase.from('video_packages').select('*').order('created_at', { ascending: false }),
        supabase.from('legal_policies').select('*'),
        supabase.from('support_tickets').select('*').order('created_at', { ascending: false }),
        payhereLinksTableRes
          ? Promise.resolve(payhereLinksTableRes)
          : supabase.from('payhere_payment_links').select('*').order('sort_order', { ascending: true }),
        bankAccountsTableRes
          ? Promise.resolve(bankAccountsTableRes)
          : supabase.from('bank_accounts').select('*').order('sort_order', { ascending: true }),
        qrMethodsTableRes
          ? Promise.resolve(qrMethodsTableRes)
          : supabase.from('payment_qr_methods').select('*').order('sort_order', { ascending: true }),
      ]);

      if (seq !== refreshSeqRef.current) return;

      hasDedicatedPayHereTableRef.current = !bgPayhereLinksRes.error;
      setPayhereSecurityActive(!bgPayhereLinksRes.error);
      if (!bgPayhereLinksRes.error && Array.isArray(bgPayhereLinksRes.data) && bgPayhereLinksRes.data.length > 0) {
        setPayherePaymentLinks(bgPayhereLinksRes.data.map(mapPayHereLinkFromDb));
      }
      const hasBgBankTable = !bgBankAccountsRes.error && Array.isArray(bgBankAccountsRes.data);
      const hasBgQrTable = !bgQrMethodsRes.error && Array.isArray(bgQrMethodsRes.data);
      if (hasBgBankTable) {
        setBankAccounts(bgBankAccountsRes.data.map(mapBankAccountFromDb));
      }
      if (hasBgQrTable) {
        setPaymentQrMethods(bgQrMethodsRes.data.map(mapPaymentQrFromDb));
      }

      if (!bankRes && !bgBankRes.error && bgBankRes.data) {
        const mappedBank = mapBankFromDb(bgBankRes.data);
        setBankSettings(mappedBank);

        const hasStoreRow =
          !notifsRes.error &&
          Array.isArray(notifsRes.data) &&
          notifsRes.data.some((r: any) => r.id === 'eps_bank_accounts_store');

        if (!hasBgBankTable && !hasStoreRow && mappedBank.accountNumber) {
          setBankAccounts([
            {
              id: 'bank_default',
              bankName: mappedBank.bankName,
              accountName: mappedBank.accountName,
              accountNumber: mappedBank.accountNumber,
              branch: mappedBank.branch,
              logoUrl: '',
              qrCodeUrl: mappedBank.qrCodeUrl,
              isActive: true,
            },
          ]);
        }
      }

      if (!ordersRes) applyOrders(bgOrdersRes);
      if (!studentsRes) applyStudentsList(bgStudentsRes);

      const resolvedExamsForMerge = mergeBuiltInComplexExams(
        !examsRes && !bgExamsRes.error && bgExamsRes.data && bgExamsRes.data.length > 0
          ? bgExamsRes.data.map(mapExamFromDb)
          : !examsRes?.error && examsRes?.data && examsRes.data.length > 0
          ? examsRes.data.map(mapExamFromDb)
          : examsRef.current
      );

      // Persist missing built-in Complex UBT Exams into ubt_exams cleanly in the background
      const remoteExamIdSet = new Set(
        (!examsRes && !bgExamsRes.error && Array.isArray(bgExamsRes.data)
          ? bgExamsRes.data
          : !examsRes?.error && Array.isArray(examsRes?.data)
          ? examsRes.data
          : []
        ).map((row: any) => row.id)
      );
      const missingComplexExams = COMPLEX_UBT_EXAMS.filter(
        (ex) => !remoteExamIdSet.has(ex.id) && !deletedExamIdsRef.current.has(ex.id)
      );
      if (missingComplexExams.length > 0) {
        void supabase
          .from('ubt_exams')
          .upsert(missingComplexExams.map(mapExamToDb), { onConflict: 'id' })
          .then(() => {});
      }

      if (!questionsRes.error && Array.isArray(questionsRes.data)) {
        const dbQuestions = questionsRes.data.map(mapQuestionFromDb);
        const dismissed = getDismissedUbtKeys();

        const existingIds = new Set(dbQuestions.map((q) => q.id));
        const existingSigs = new Set(dbQuestions.map((q) => buildQuestionContentFingerprint(q)));
        const withInitial: Question[] = [...dbQuestions];
        for (const initQ of INITIAL_QUESTIONS) {
          const sig = buildQuestionContentFingerprint(initQ);
          if (dismissed.has(initQ.id) || dismissed.has(sig)) continue;
          if (!existingIds.has(initQ.id) && !existingSigs.has(sig)) {
            withInitial.push({
              ...initQ,
              options: Array.isArray(initQ.options) ? initQ.options.map((o) => ({ ...o })) : [],
            });
            existingIds.add(initQ.id);
            existingSigs.add(sig);
          }
        }

        const currRes = mergeCurriculumQuestionsIntoBank(
          withInitial,
          PDF_CURRICULUM_QUESTIONS,
          dismissed
        );
        const mergedResult = mergeUbtQuestionsIntoBank(
          currRes.merged,
          resolvedExamsForMerge,
          dismissed
        );
        hasHydratedQuestionsFromDbRef.current = true;
        setQuestions(mergedResult.merged);

        const dbById = new Map(dbQuestions.map((q) => [q.id, q]));
        const toSyncToDb = mergedResult.merged.filter((q) => {
          const dbMatch = dbById.get(q.id);
          return !dbMatch || !areQuestionRecordsEqual(dbMatch, q);
        });
        if (toSyncToDb.length > 0) {
          void upsertQuestionsInBatches(toSyncToDb);
        }
      }

      if (!examsRes && !bgExamsRes.error && bgExamsRes.data && bgExamsRes.data.length > 0) {
        setExams(resolvedExamsForMerge);
      }

      if (!studentAttemptsRes && !bgAttemptsRes.error && bgAttemptsRes.data) {
        setExamAttempts(bgAttemptsRes.data.map(mapAttemptFromDb));
      }

      const mergedDictByKorean = new Map<string, DictionaryWord>();
      const dbDictList =
        !dictRes.error && Array.isArray(dictRes.data)
          ? dictRes.data.map(mapDictFromDb).filter((w) => w.korean.trim() && w.sinhala.trim())
          : [];

      for (const w of dbDictList) {
        const kKey = w.korean.trim().toLowerCase();
        if (!mergedDictByKorean.has(kKey)) {
          mergedDictByKorean.set(kKey, w);
        }
      }
      for (const pdfW of PDF_DICTIONARY_WORDS) {
        const kKey = pdfW.korean.trim().toLowerCase();
        if (!mergedDictByKorean.has(kKey)) {
          mergedDictByKorean.set(kKey, pdfW);
        }
      }
      const finalDictWords = Array.from(mergedDictByKorean.values());
      setDictionaryWords(finalDictWords);

      const dbCatNames =
        !catsRes.error && Array.isArray(catsRes.data)
          ? catsRes.data.map((c: any) => String(c.name || '').trim()).filter(Boolean)
          : [];
      const mergedCategories = Array.from(
        new Set([
          ...DEFAULT_CATEGORIES,
          ...PDF_DICTIONARY_CATEGORIES,
          ...dbCatNames,
          ...finalDictWords.map((w) => w.category).filter(Boolean),
        ])
      );
      setDictionaryCategories(mergedCategories);

      let parsedReviewMetaFromDb: Record<string, StudentReviewMeta> = {
        ...reviewMetaMapRef.current,
      };
      if (!notifsRes.error && Array.isArray(notifsRes.data)) {
        const metaRow = notifsRes.data.find((r: any) => r.id === STUDENT_REVIEWS_META_RECORD_ID);
        if (metaRow && typeof metaRow.message === 'string') {
          try {
            const parsed = JSON.parse(metaRow.message) as Record<string, StudentReviewMeta>;
            if (parsed && typeof parsed === 'object') {
              parsedReviewMetaFromDb = { ...parsedReviewMetaFromDb, ...parsed };
              reviewMetaMapRef.current = parsedReviewMetaFromDb;
            }
          } catch {}
        }
      }

      if (!reviewsRes && !bgReviewsRes.error && bgReviewsRes.data && bgReviewsRes.data.length > 0) {
        setReviews(
          bgReviewsRes.data
            .map(mapReviewFromDb)
            .map((r: StudentReview) => applyReviewMeta(r, parsedReviewMetaFromDb))
        );
      } else if (Object.keys(parsedReviewMetaFromDb).length > 0) {
        setReviews((prev) => prev.map((r) => applyReviewMeta(r, parsedReviewMetaFromDb)));
      }

      if (!bannersRes && !bgBannersRes.error && bgBannersRes.data && bgBannersRes.data.length > 0) {
        setBannerAds(bgBannersRes.data.map(mapBannerFromDb));
      }

      if (!popupsRes && !bgPopupsRes.error && bgPopupsRes.data && bgPopupsRes.data.length > 0) {
        setPopupAds(bgPopupsRes.data.map(mapPopupFromDb));
      }

      hasDedicatedVideoTableRef.current = !bgVideoTableRes.error;

      let legacyResRows: any[] = [];
      let legacyVidRows: any[] = [];

      if (!notifsRes.error && notifsRes.data && notifsRes.data.length > 0) {
        legacyResRows = notifsRes.data.filter((r: any) => typeof r.id === 'string' && r.id.startsWith('res_'));
        legacyVidRows = notifsRes.data.filter((r: any) => typeof r.id === 'string' && r.id.startsWith('vid_'));

        let parsedBanksFromDb: BankAccount[] = [];
        const hasNormalizedBanks =
          !bgBankAccountsRes.error &&
          Array.isArray(bgBankAccountsRes.data) &&
          bgBankAccountsRes.data.length > 0;
        const hasNormalizedQrs =
          !bgQrMethodsRes.error &&
          Array.isArray(bgQrMethodsRes.data) &&
          bgQrMethodsRes.data.length > 0;

        const bankStoreRow = notifsRes.data.find((r: any) => r.id === 'eps_bank_accounts_store');
        if (!hasNormalizedBanks && bankStoreRow && typeof bankStoreRow.message === 'string') {
          try {
            const parsedBanks = JSON.parse(bankStoreRow.message) as BankAccount[];
            if (Array.isArray(parsedBanks)) {
              parsedBanksFromDb = parsedBanks;
              setBankAccounts(parsedBanks);
            }
          } catch {}
        }

        const qrStoreRow = notifsRes.data.find((r: any) => r.id === 'eps_payment_qr_store');
        if (!hasNormalizedQrs && qrStoreRow && typeof qrStoreRow.message === 'string') {
          try {
            const parsedQrs = JSON.parse(qrStoreRow.message) as PaymentQrMethod[];
            if (Array.isArray(parsedQrs)) {
              setPaymentQrMethods(parsedQrs);
            }
          } catch {}
        } else if (!hasNormalizedQrs && !qrStoreRow) {
          const legacyQrs: PaymentQrMethod[] = [];
          const seenQrUrls = new Set<string>();
          for (const b of parsedBanksFromDb) {
            if (b.qrCodeUrl && !seenQrUrls.has(b.qrCodeUrl)) {
              seenQrUrls.add(b.qrCodeUrl);
              legacyQrs.push({
                id: `qr_migrated_${b.id}`,
                title: `${b.bankName} QR`,
                merchantName: b.accountName,
                qrCodeUrl: b.qrCodeUrl,
                isActive: b.isActive,
                createdAt: b.createdAt,
              });
            }
          }
          const settingsQr = !bgBankRes.error && bgBankRes.data?.qr_code_url ? String(bgBankRes.data.qr_code_url) : '';
          if (settingsQr && !seenQrUrls.has(settingsQr) && !settingsQr.includes('api.qrserver.com')) {
            legacyQrs.push({
              id: 'qr_migrated_default',
              title: 'LankaQR Payment',
              merchantName: (!bgBankRes.error && bgBankRes.data?.account_name) || 'EPS Sri Lanka',
              qrCodeUrl: settingsQr,
              isActive: true,
            });
          }
          if (legacyQrs.length > 0) {
            setPaymentQrMethods(legacyQrs);
          }
        }

        if (bgPayhereLinksRes.error) {
          const payhereStoreRow = notifsRes.data.find((r: any) => r.id === 'eps_payhere_links_store');
          if (payhereStoreRow && typeof payhereStoreRow.message === 'string') {
            try {
              const parsedLinks = JSON.parse(payhereStoreRow.message) as PayHerePaymentLink[];
              if (Array.isArray(parsedLinks) && parsedLinks.length > 0) {
                setPayherePaymentLinks(parsedLinks);
              }
            } catch {}
          }
        }

        const lecturerStoreRow = notifsRes.data.find((r: any) => r.id === LECTURER_STORE_RECORD_ID);
        if (lecturerStoreRow && typeof lecturerStoreRow.message === 'string') {
          try {
            const parsed = JSON.parse(lecturerStoreRow.message) as Partial<LecturerPortalStoreSnapshot>;
            if (parsed && Array.isArray(parsed.lecturers)) {
              const hydrated: LecturerPortalStoreSnapshot = {
                lecturers: parsed.lecturers || [],
                courses: Array.isArray(parsed.courses) ? parsed.courses : [],
                sales: Array.isArray(parsed.sales) ? parsed.sales : [],
                withdrawals: Array.isArray(parsed.withdrawals) ? parsed.withdrawals : [],
                notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
                payoutSettings: parsed.payoutSettings || DEFAULT_LECTURER_PAYOUT_SETTINGS,
                updatedAt: parsed.updatedAt || new Date().toISOString(),
              };
              setLecturerStore(hydrated);
              try {
                localStorage.setItem(LECTURER_LOCAL_STORAGE_KEY, JSON.stringify(hydrated));
              } catch {}
            }
          } catch {}
        }

        const adRows = notifsRes.data.filter(
          (r: any) =>
            !(
              typeof r.id === 'string' &&
              (r.id.startsWith('res_') ||
                r.id.startsWith('vid_') ||
                r.id.startsWith('ticket_') ||
                r.id === 'dict_trending_counts' ||
                r.id === 'eps_bank_accounts_store' ||
                r.id === 'eps_payment_qr_store' ||
                r.id === 'eps_payhere_links_store' ||
                r.id === 'eps_legal_policies_store' ||
                r.id === STUDENT_REVIEWS_META_RECORD_ID ||
                r.id === LECTURER_STORE_RECORD_ID ||
                r.id === 'eps_dict_device_usage')
            )
        );

        if (adRows.length > 0) {
          setNotificationAds(adRows.map(mapNotifFromDb));
        }
      }

      // Sync dedicated Lecturer Portal tables if provisioned via SQL
      try {
        const [lecRowsRes, lecCoursesRes, lecLessonsRes, lecPayoutRes, lecSalesRes, lecWithdrawRes, lecNotifsRes] =
          await Promise.all([
            supabase.from('lecturers').select('*').order('created_at', { ascending: false }),
            supabase.from('lecturer_courses').select('*').order('created_at', { ascending: false }),
            supabase.from('lecturer_course_lessons').select('*').order('lesson_number', { ascending: true }),
            supabase.from('lecturer_payout_settings').select('*').eq('id', 'default').maybeSingle(),
            supabase.from('lecturer_sales').select('*').order('purchased_at', { ascending: false }),
            supabase.from('lecturer_withdrawals').select('*').order('requested_at', { ascending: false }),
            supabase.from('lecturer_notifications').select('*').order('created_at', { ascending: false }),
          ]);

        if (!lecRowsRes.error && !lecCoursesRes.error && !lecLessonsRes.error) {
          hasDedicatedLecturerTablesRef.current = true;
          const dbLecturers: LecturerProfile[] = (lecRowsRes.data || []).map((r: any) => ({
            id: String(r.id),
            fullName: String(r.full_name || ''),
            photoUrl: r.photo_url || undefined,
            nicNumber: r.nic_number || undefined,
            whatsapp: String(r.whatsapp || ''),
            email: String(r.email || ''),
            bio: r.bio || undefined,
            bankName: String(r.bank_name || ''),
            bankBranch: String(r.bank_branch || ''),
            bankAccountHolder: String(r.bank_account_holder || ''),
            bankAccountNumber: String(r.bank_account_number || ''),
            commissionPercent: Number(r.commission_percent ?? 70),
            isActive: Boolean(r.is_active),
            approvalStatus: (r.approval_status as any) || 'approved',
            createdAt: String(r.created_at || new Date().toISOString()),
            updatedAt: r.updated_at || undefined,
          }));
          const dbLessonsByCourse = new Map<string, any[]>();
          for (const l of lecLessonsRes.data || []) {
            const cid = String(l.course_id);
            const list = dbLessonsByCourse.get(cid) || [];
            list.push({
              id: String(l.id),
              courseId: cid,
              lessonNumber: Number(l.lesson_number ?? 1),
              title: String(l.title || ''),
              description: l.description || undefined,
              youtubeUrl: String(l.youtube_url || ''),
              price: Number(l.price ?? 0),
              durationText: l.duration_text || undefined,
              payhereUrl: l.payhere_url || undefined,
              payhereCode: l.payhere_code || undefined,
              isFreePreview: Boolean(l.is_free_preview),
              isActive: Boolean(l.is_active),
            });
            dbLessonsByCourse.set(cid, list);
          }
          const dbCourses: LecturerCoursePackage[] = (lecCoursesRes.data || []).map((c: any) => ({
            id: String(c.id),
            lecturerId: String(c.lecturer_id),
            title: String(c.title || ''),
            koreanTitle: c.korean_title || undefined,
            descriptionSinhala: String(c.description_sinhala || ''),
            thumbnailUrl: c.thumbnail_url || undefined,
            packagePrice: Number(c.package_price ?? 0),
            youtubePlaylistUrl: c.youtube_playlist_url || undefined,
            payhereUrl: c.payhere_url || undefined,
            payhereCode: c.payhere_code || undefined,
            allowSingleLessonPurchase: Boolean(c.allow_single_lesson_purchase ?? true),
            isActive: Boolean(c.is_active ?? true),
            lessons: dbLessonsByCourse.get(String(c.id)) || [],
            createdAt: String(c.created_at || new Date().toISOString()),
            updatedAt: c.updated_at || undefined,
          }));
          const dbSettings: LecturerPayoutSettings = lecPayoutRes.data
            ? {
                payhereFeePercent: Number(lecPayoutRes.data.payhere_fee_percent ?? 4),
                serviceFeeType: lecPayoutRes.data.service_fee_type === 'percentage' ? 'percentage' : 'fixed',
                serviceFeeValue: Number(lecPayoutRes.data.service_fee_value ?? 70),
                taxType: lecPayoutRes.data.tax_type === 'percentage' ? 'percentage' : 'fixed',
                taxValue: Number(lecPayoutRes.data.tax_value ?? 35),
                updatedAt: String(lecPayoutRes.data.updated_at || new Date().toISOString()),
              }
            : lecturerStoreRef.current.payoutSettings;
          const dbSales: LecturerSaleRecord[] = !lecSalesRes.error && Array.isArray(lecSalesRes.data)
            ? lecSalesRes.data.map((s: any) => ({
                id: String(s.id),
                orderId: String(s.order_id || ''),
                lecturerId: String(s.lecturer_id),
                courseId: String(s.course_id),
                courseTitle: String(s.course_title || ''),
                lessonId: s.lesson_id || undefined,
                lessonTitle: s.lesson_title || undefined,
                purchaseScope: s.purchase_scope === 'single_lesson' ? 'single_lesson' : 'full_package',
                studentUserId: s.student_user_id || undefined,
                studentName: String(s.student_name || 'Student'),
                studentWhatsapp: s.student_whatsapp || undefined,
                studentEmail: s.student_email || undefined,
                paymentMethod: (s.payment_method as any) || 'payhere',
                grossAmount: Number(s.gross_amount ?? 0),
                payhereFeePercent: Number(s.payhere_fee_percent ?? 0),
                payhereFeeAmount: Number(s.payhere_fee_amount ?? 0),
                netAfterGateway: Number(s.net_after_gateway ?? 0),
                commissionPercent: Number(s.commission_percent ?? 0),
                lecturerEarningAmount: Number(s.lecturer_earning_amount ?? 0),
                status: (s.status as any) || 'pending',
                withdrawalId: s.withdrawal_id || null,
                slipUrl: s.slip_url || undefined,
                transactionId: s.transaction_id || undefined,
                purchasedAt: String(s.purchased_at || new Date().toISOString()),
                approvedAt: s.approved_at || undefined,
              }))
            : lecturerStoreRef.current.sales;
          const dbWithdrawals: LecturerWithdrawal[] = !lecWithdrawRes.error && Array.isArray(lecWithdrawRes.data)
            ? lecWithdrawRes.data.map((w: any) => ({
                id: String(w.id),
                lecturerId: String(w.lecturer_id),
                lecturerName: w.lecturer_name || undefined,
                lecturerEmail: w.lecturer_email || undefined,
                lecturerWhatsapp: w.lecturer_whatsapp || undefined,
                grossAmount: Number(w.gross_amount ?? 0),
                serviceFeeAmount: Number(w.service_fee_amount ?? 0),
                taxAmount: Number(w.tax_amount ?? 0),
                netPayoutAmount: Number(w.net_payout_amount ?? 0),
                salesCount: Number(w.sales_count ?? 0),
                status: (w.status as LecturerWithdrawalStatus) || 'requested',
                bankName: String(w.bank_name || ''),
                bankBranch: String(w.bank_branch || ''),
                bankAccountHolder: String(w.bank_account_holder || ''),
                bankAccountNumber: String(w.bank_account_number || ''),
                bankReference: w.bank_reference || null,
                adminNote: w.admin_note || null,
                requestedAt: String(w.requested_at || new Date().toISOString()),
                acceptedAt: w.accepted_at || null,
                checkingAt: w.checking_at || null,
                pendingBankAt: w.pending_bank_at || null,
                completedAt: w.completed_at || null,
              }))
            : lecturerStoreRef.current.withdrawals;
          const dbNotifs: LecturerNotification[] = !lecNotifsRes.error && Array.isArray(lecNotifsRes.data)
            ? lecNotifsRes.data.map((n: any) => ({
                id: String(n.id),
                lecturerId: String(n.lecturer_id),
                withdrawalId: n.withdrawal_id || null,
                statusStep: String(n.status_step || ''),
                title: String(n.title || ''),
                message: String(n.message || ''),
                isRead: Boolean(n.is_read),
                createdAt: String(n.created_at || new Date().toISOString()),
              }))
            : lecturerStoreRef.current.notifications;

          if (
            dbLecturers.length > 0 ||
            dbCourses.length > 0 ||
            dbSales.length > 0 ||
            dbWithdrawals.length > 0
          ) {
            const mergedSnap: LecturerPortalStoreSnapshot = {
              lecturers: dbLecturers,
              courses: dbCourses,
              sales: dbSales,
              withdrawals: dbWithdrawals,
              notifications: dbNotifs,
              payoutSettings: dbSettings,
              updatedAt: new Date().toISOString(),
            };
            setLecturerStore(mergedSnap);
            try {
              localStorage.setItem(LECTURER_LOCAL_STORAGE_KEY, JSON.stringify(mergedSnap));
            } catch {}
          }
        }
      } catch {}

      // Sync Support Tickets from dedicated `support_tickets` table + `notification_ads` fallback (`ticket_*`)
      {
        const ticketMap = new Map<string, SupportTicket>();
        hasDedicatedTicketTableRef.current = !ticketsTableRes.error;
        if (!ticketsTableRes.error && Array.isArray(ticketsTableRes.data)) {
          for (const row of ticketsTableRes.data) {
            const parsed = mapSupportTicketFromDb(row);
            ticketMap.set(parsed.id, parsed);
          }
        }
        if (!notifsRes.error && Array.isArray(notifsRes.data)) {
          const legacyTicketRows = notifsRes.data.filter(
            (r: any) => typeof r.id === 'string' && r.id.startsWith('ticket_')
          );
          for (const row of legacyTicketRows) {
            const parsed = mapSupportTicketFromLegacyRow(row);
            if (parsed && !ticketMap.has(parsed.id)) {
              ticketMap.set(parsed.id, parsed);
              if (hasDedicatedTicketTableRef.current) {
                supabase
                  .from('support_tickets')
                  .upsert(mapSupportTicketToDb(parsed))
                  .then(() => {});
              }
            }
          }
        }
        const mergedTickets = Array.from(ticketMap.values()).sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        setSupportTickets(mergedTickets);
      }

      // Sync Live Legal Policies from dedicated table (`legal_policies`) and/or fallback (`eps_legal_policies_store`)
      {
        const nextLegal = createDefaultLegalPolicies();
        let hasRemoteLegal = false;

        if (!notifsRes.error && Array.isArray(notifsRes.data)) {
          const legalStoreRow = notifsRes.data.find((r: any) => r.id === 'eps_legal_policies_store');
          if (legalStoreRow && typeof legalStoreRow.message === 'string') {
            try {
              const parsed = JSON.parse(legalStoreRow.message) as Partial<LegalPoliciesMap>;
              ALL_LEGAL_POLICY_KEYS.forEach((k) => {
                if (parsed[k]?.en?.sections && parsed[k]?.si?.sections) {
                  nextLegal[k] = {
                    en: parsed[k]!.en,
                    si: parsed[k]!.si,
                    updatedAt: parsed[k]!.updatedAt,
                  };
                  hasRemoteLegal = true;
                }
              });
            } catch {}
          }
        }

        hasDedicatedLegalTableRef.current = !legalTableRes.error;
        const presentLegalIds = new Set<string>();
        if (!legalTableRes.error && Array.isArray(legalTableRes.data) && legalTableRes.data.length > 0) {
          for (const row of legalTableRes.data) {
            const k = row?.id as LegalPolicyKey;
            if (ALL_LEGAL_POLICY_KEYS.includes(k) && row.en_doc && row.si_doc) {
              presentLegalIds.add(k);
              nextLegal[k] = {
                en: row.en_doc as LegalPolicyDocument,
                si: row.si_doc as LegalPolicyDocument,
                updatedAt: row.updated_at || undefined,
              };
              hasRemoteLegal = true;
            }
          }
        }

        // Auto-seed any missing legal policy documents into legal_policies table
        if (hasDedicatedLegalTableRef.current && presentLegalIds.size < ALL_LEGAL_POLICY_KEYS.length) {
          const missingRows = ALL_LEGAL_POLICY_KEYS
            .filter((k) => !presentLegalIds.has(k))
            .map((k) => ({
              id: k,
              path: getLegalPolicyPath(k),
              en_doc: nextLegal[k].en,
              si_doc: nextLegal[k].si,
              updated_at: nextLegal[k].updatedAt || new Date().toISOString(),
            }));
          if (missingRows.length > 0) {
            supabase.from('legal_policies').upsert(missingRows).then(() => {});
          }
        }

        // Clean any legacy database vendor phrasing from Publisher Privacy Policy documents
        const sanitizePublisherPrivacyDoc = (doc: LegalPolicyDocument): LegalPolicyDocument => ({
          ...doc,
          sections: (doc.sections || []).map((sec) => ({
            ...sec,
            paragraphs: sec.paragraphs?.map((p) =>
              p
                .replace(/\s*and protected server-side RPC access controls inside Supabase\.?/gi, ' and protected server-side access controls within our secure cloud database infrastructure.')
                .replace(/Supabase\s*හි/gi, 'අපගේ ආරක්ෂිත වලාකුළු දත්ත ගබඩා පද්ධතිය තුළ')
                .replace(/Supabase/gi, 'our secure cloud database')
            ),
          })),
        });
        nextLegal.publisher_privacy = {
          ...nextLegal.publisher_privacy,
          en: sanitizePublisherPrivacyDoc(nextLegal.publisher_privacy.en),
          si: sanitizePublisherPrivacyDoc(nextLegal.publisher_privacy.si),
        };
        nextLegal.publisher_terms = {
          ...nextLegal.publisher_terms,
          en: ensurePublisherTermsFeeNotice(nextLegal.publisher_terms.en, 'en'),
          si: ensurePublisherTermsFeeNotice(nextLegal.publisher_terms.si, 'si'),
        };

        if (hasRemoteLegal) {
          setLegalPolicies(nextLegal);
        }
      }

      if (hasDedicatedResourceTableRef.current && resourceTableRes?.data && resourceTableRes.data.length > 0) {
        const legacyParsed = legacyResRows
          .map(mapStudyResourceFromDb)
          .filter((r): r is StudyResource => r !== null);
        if (legacyParsed.length > 0) {
          const legacyMap = new Map<string, StudyResource>();
          legacyParsed.forEach((r) => legacyMap.set(r.id, r));

          const primaryList = resourceTableRes.data.map((row: any) => {
            const parsed = mapStudyResourceFromTable(row);
            if (!parsed.category) {
              const fallback = legacyMap.get(parsed.id);
              if (fallback?.category) parsed.category = fallback.category;
            }
            return parsed;
          });

          const seenIds = new Set(primaryList.map((r: StudyResource) => r.id));
          const missingFromTable = legacyParsed.filter((r) => !seenIds.has(r.id));
          if (missingFromTable.length > 0) {
            supabase
              .from('study_resources')
              .upsert(missingFromTable.map((r) => mapStudyResourceToTable(r, hasResourceCategoryColumnRef.current)))
              .then(() => {});
          }
          setStudyResources([...primaryList, ...missingFromTable]);
        }
      } else if (legacyResRows.length > 0) {
        const parsedRes = legacyResRows
          .map(mapStudyResourceFromDb)
          .filter((r): r is StudyResource => r !== null);
        if (parsedRes.length > 0) {
          setStudyResources(parsedRes);
        }
      }

      if (hasDedicatedVideoTableRef.current && bgVideoTableRes.data && bgVideoTableRes.data.length > 0) {
        if (!videoTableRes) {
          setVideoPackages(bgVideoTableRes.data.map(mapVideoPackageFromTable));
        }
      } else if (legacyVidRows.length > 0) {
        const parsedVids = legacyVidRows
          .map(mapVideoPackageFromDb)
          .filter((v): v is VideoPackage => v !== null);
        setVideoPackages(parsedVids);
      } else {
        setVideoPackages([]);
      }
    } catch (err) {
      console.warn('[Supabase] Refresh error:', err);
    } finally {
      setIsDbSyncing(false);
    }
  }, [runExpiredSlipCleanup]);

  // Initial load + debounced Supabase Realtime subscription for payment_orders & students
  useEffect(() => {
    refreshData();

    const triggerDebouncedRefresh = () => {
      if (realtimeDebounceRef.current) {
        window.clearTimeout(realtimeDebounceRef.current);
      }
      realtimeDebounceRef.current = window.setTimeout(() => {
        refreshData();
      }, 250);
    };

    const channel = supabase
      .channel('eps-live-db-sync')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'payment_orders' }, triggerDebouncedRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'students' }, triggerDebouncedRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'legal_policies' }, (payload: any) => {
        const row = payload?.new;
        const k = row?.id as LegalPolicyKey;
        if (ALL_LEGAL_POLICY_KEYS.includes(k) && row?.en_doc && row?.si_doc) {
          const nextEn =
            k === 'publisher_terms'
              ? ensurePublisherTermsFeeNotice(row.en_doc as LegalPolicyDocument, 'en')
              : (row.en_doc as LegalPolicyDocument);
          const nextSi =
            k === 'publisher_terms'
              ? ensurePublisherTermsFeeNotice(row.si_doc as LegalPolicyDocument, 'si')
              : (row.si_doc as LegalPolicyDocument);
          setLegalPolicies((prev) => ({
            ...prev,
            [k]: {
              en: nextEn,
              si: nextSi,
              updatedAt: row.updated_at || new Date().toISOString(),
            },
          }));
        }
        triggerDebouncedRefresh();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'support_tickets' }, triggerDebouncedRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notification_ads' }, triggerDebouncedRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'student_reviews' }, triggerDebouncedRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'payhere_payment_links' }, triggerDebouncedRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'bank_accounts' }, triggerDebouncedRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'payment_qr_methods' }, triggerDebouncedRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'lecturers' }, triggerDebouncedRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'lecturer_courses' }, triggerDebouncedRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'lecturer_course_lessons' }, triggerDebouncedRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'lecturer_sales' }, triggerDebouncedRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'lecturer_withdrawals' }, triggerDebouncedRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'lecturer_payout_settings' }, triggerDebouncedRefresh)
      .on('broadcast', { event: 'lecturer_sync' }, ({ payload }: any) => {
        if (payload?.snapshot) {
          setLecturerStore(payload.snapshot as LecturerPortalStoreSnapshot);
          try {
            localStorage.setItem(LECTURER_LOCAL_STORAGE_KEY, JSON.stringify(payload.snapshot));
          } catch {}
        }
      })
      .subscribe();

    return () => {
      if (realtimeDebounceRef.current) {
        window.clearTimeout(realtimeDebounceRef.current);
      }
      supabase.removeChannel(channel);
    };
  }, [refreshData]);

  // Periodic background sweep (every 3 minutes) to auto-delete payment slips 3 days after Admin views them
  useEffect(() => {
    const timer = setInterval(() => {
      void runExpiredSlipCleanup();
    }, 3 * 60 * 1000);
    return () => clearInterval(timer);
  }, [runExpiredSlipCleanup]);

  // Automatically re-fetch fresh data whenever Admin opens Admin Panel, Checkout, Legal pages, or Support
  useEffect(() => {
    if (
      activeView === 'admin' ||
      activeView === 'terms' ||
      activeView === 'privacy' ||
      activeView === 'refund' ||
      activeView === 'publisher_terms' ||
      activeView === 'publisher_privacy' ||
      activeView === 'support' ||
      activeModal === 'checkout'
    ) {
      refreshData();
    }
  }, [activeView, activeModal, refreshData]);

  // Restore 72-hour persistent sessions asynchronously from IndexedDB (survives iOS/Android app switches & browser restarts)
  useEffect(() => {
    let active = true;
    if (!currentUserRef.current) {
      void readPersistedUserAsync<User>().then((restored) => {
        if (!active || !restored || currentUserRef.current) return;
        setCurrentUser(restored);
        if (activeViewRef.current === 'home') {
          setActiveView(restored.role === 'admin' ? 'admin' : 'dashboard');
        }
        if (restored.role === 'admin') {
          void refreshData();
        }
      });
    }
    if (!publisherTokenRef.current) {
      void readPersistedPublisherAsync().then((pubSession) => {
        if (!active || !pubSession?.token || publisherTokenRef.current) return;
        publisherTokenRef.current = pubSession.token;
        setIsPublisherLoggedIn(true);
      });
    }
    return () => {
      active = false;
    };
  }, [refreshData, setActiveView]);

  // Prevent logged-in students or admins from landing on the public homepage
  useEffect(() => {
    if (currentUser?.role === 'student' && activeView === 'home') {
      setActiveView('dashboard');
    } else if (currentUser?.role === 'admin' && activeView === 'home') {
      setActiveView('admin');
    }
  }, [currentUser, activeView]);

  // 72-Hour multi-layer session persistence (Cookie + SessionStorage + IndexedDB, zero localStorage)
  useEffect(() => {
    if (currentUser) {
      savePersistedUser(currentUser);
    } else {
      clearPersistedUser();
    }
  }, [currentUser]);

  // Clear any legacy localStorage DB caches on startup so all data flows live with Supabase
  useEffect(() => {
    try {
      const legacyKeys: string[] = [];
      for (let i = 0; i < window.localStorage.length; i++) {
        const k = window.localStorage.key(i);
        if (k && k.startsWith('eps_') && k !== 'eps_device_id' && k !== 'eps_legal_lang' && k !== 'eps_player_volume' && !k.startsWith('eps_watched_')) {
          legacyKeys.push(k);
        }
      }
      legacyKeys.forEach((k) => window.localStorage.removeItem(k));
    } catch {}
  }, []);

  // Sync UBT exam edits into Question Bank in memory without premature DB writes before DB hydration
  useEffect(() => {
    if (!hasHydratedQuestionsFromDbRef.current) return;
    const syncRes = mergeUbtQuestionsIntoBank(questionsRef.current, exams, getDismissedUbtKeys());
    if (syncRes.changed) {
      setQuestions(syncRes.merged);
      const toPersist = [...syncRes.newlyAdded, ...syncRes.updatedFromExam];
      if (toPersist.length > 0) {
        void upsertQuestionsInBatches(toPersist);
      }
    }
  }, [exams]);

  // Live Members counter updates every 5 minutes
  useEffect(() => {
    const interval = setInterval(() => {
      const nextCount = Math.floor(Math.random() * (850 - 150 + 1)) + 150;
      setLiveMembersCount(nextCount);
    }, 5 * 60 * 1000);

    return () => clearInterval(interval);
  }, []);

  // Package Configuration update (Supabase + State)
  const updatePackageConfig = (tier: PackageTier, updates: Partial<PackageConfig>) => {
    setPackages((prev) => {
      const next = prev.map((p) => (p.tier === tier ? { ...p, ...updates } : p));
      const updated = next.find((p) => p.tier === tier);
      if (updated) {
        supabase
          .from('package_configs')
          .upsert(mapPackageToDb(updated))
          .then(({ error }) => {
            if (error) {
              console.error('[Supabase] updatePackageConfig error:', error);
              setNotification(`පැකේජ විස්තර ඩේටාබේස් එකේ සුරැකීමේ දෝෂය: ${error.message}`);
            } else {
              setNotification(`${tier.toUpperCase()} පැකේජ විස්තර සාර්ථකව යාවත්කාලීන කරන ලදී.`);
            }
          });
      }
      return next;
    });
  };

  // Sync per-device dictionary search count directly from live server API
  useEffect(() => {
    const devId = deviceIdRef.current;
    if (!devId) return;
    let cancelled = false;
    fetch(`/api/dictionary/quota?deviceId=${encodeURIComponent(devId)}`)
      .then((r) =>
        r.ok && (r.headers.get('content-type') || '').includes('application/json') ? r.json() : null
      )
      .then((data) => {
        if (cancelled || !data?.ok || !Array.isArray(data.words)) return;
        const today = getColomboDateKey();
        if (data.date && data.date !== today) return;
        setSearchedDictWordsToday((prev) =>
          Array.from(
            new Set([
              ...prev,
              ...data.words.map((w: string) => String(w).trim().toLowerCase()).filter(Boolean),
            ])
          )
        );
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [currentUser?.id]);

  // Dynamic Dictionary Search Limits:
  // - Guest (not logged in): max 20 words/day per device
  // - Free Plan (logged in): max 50 words/day per device
  // - Silver / Gold / Premium / Admin: package-configured or Unlimited
  const isGuestDictionaryUser = !currentUser || currentUser.role === 'guest';
  const currentTier = currentUser?.packageTier || 'free';
  const currentPkg = packages.find((p) => p.tier === currentTier);
  const resolvedFreePlanLimit =
    currentPkg?.dailyDictionarySearchesLimit && currentPkg.dailyDictionarySearchesLimit !== 10
      ? currentPkg.dailyDictionarySearchesLimit
      : 50;
  const isUnlimitedDictionary =
    !isGuestDictionaryUser &&
    (currentUser?.role === 'admin' ||
      (currentPkg?.dailyDictionarySearchesLimit ?? 50) >= 9999 ||
      currentPkg?.dailyDictionarySearchesLimit === -1);
  const maxDailyDictionarySearches = isGuestDictionaryUser
    ? 20
    : isUnlimitedDictionary
    ? Infinity
    : currentTier === 'free'
    ? resolvedFreePlanLimit
    : currentPkg?.dailyDictionarySearchesLimit ?? (currentTier === 'silver' ? 100 : 50);
  const canSearchDictionary = isUnlimitedDictionary
    ? true
    : dailyDictionarySearches < maxDailyDictionarySearches;

  const hasSearchedWordToday = (wordKey: string): boolean => {
    const clean = wordKey.trim().toLowerCase();
    if (!clean) return false;
    return searchedDictWordsToday.includes(clean);
  };

  const incrementDictionarySearch = (wordKey?: string): boolean => {
    if (isUnlimitedDictionary) return true;
    const today = getColomboDateKey();
    const cleanWord = (wordKey || '').trim().toLowerCase();

    if (cleanWord && searchedDictWordsToday.includes(cleanWord)) {
      return true;
    }

    if (dailyDictionarySearches >= maxDailyDictionarySearches) {
      return false;
    }

    const token = cleanWord || `__search_${dailyDictionarySearches + 1}`;
    const nextWords = [...searchedDictWordsToday, token];
    setSearchedDictWordsToday(nextWords);

    fetch('/api/dictionary/quota/increment', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        deviceId: deviceIdRef.current,
        word: token,
        limit: maxDailyDictionarySearches,
      }),
    }).catch(() => {});

    return true;
  };

  // Dynamic Question bank limits
  const canSolveQuestionToday = () => {
    if (currentUser?.role === 'admin') {
      return { allowed: true, remaining: 9999, max: 9999 };
    }
    const userTier = currentUser?.packageTier || 'free';
    const pkg = packages.find((p) => p.tier === userTier);
    const max =
      pkg?.dailyQuestionsLimit ??
      (userTier === 'free' ? 5 : userTier === 'silver' ? 20 : userTier === 'gold' ? 50 : 9999);

    if (max >= 9999 || max === -1) {
      return { allowed: true, remaining: 9999, max: 9999 };
    }

    if (!currentUser || currentUser.role === 'guest') {
      const today = getColomboDateKey();
      const guestDone = parseInt(getSessionItem(`eps_guest_q_${today}`) || '0', 10);
      return { allowed: guestDone < max, remaining: Math.max(0, max - guestDone), max };
    }

    const remaining = Math.max(0, max - (currentUser.dailyQuestionsSolvedToday || 0));
    return {
      allowed: remaining > 0,
      remaining,
      max,
    };
  };

  const recordQuestionSolved = () => {
    if (!currentUser) {
      const today = getColomboDateKey();
      const guestDone = parseInt(getSessionItem(`eps_guest_q_${today}`) || '0', 10);
      setSessionItem(`eps_guest_q_${today}`, (guestDone + 1).toString());
      return;
    }
    setCurrentUser((prev) => {
      if (!prev) return null;
      const updatedUser: User = {
        ...prev,
        dailyQuestionsSolvedToday: prev.dailyQuestionsSolvedToday + 1,
        totalQuestionsSolved: prev.totalQuestionsSolved + 1,
        lastActiveDate: new Date().toISOString().split('T')[0],
      };
      if (updatedUser.role === 'student') {
        supabase
          .from('students')
          .update({
            daily_questions_solved_today: updatedUser.dailyQuestionsSolvedToday,
            total_questions_solved: updatedUser.totalQuestionsSolved,
            last_active_date: updatedUser.lastActiveDate,
          })
          .eq('id', updatedUser.id)
          .then(({ error }) => {
            if (error) console.error('[Supabase] recordQuestionSolved error:', error);
          });
      }
      return updatedUser;
    });
  };

  // ==================== SECURE AUTHENTICATION VIA SUPABASE RPC ====================
  const login = async (identifier: string, password: string): Promise<LoginResult> => {
    const cleanIdentifier = sanitizeMobileAuthInput(identifier).replace(/\s+/g, ' ').trim();
    const cleanPassword = sanitizeMobileAuthInput(password);

    if (!cleanIdentifier || !cleanPassword) {
      return { success: false, error: 'කරුණාකර Username සහ Password ඇතුළත් කරන්න.' };
    }

    try {
      // 1. Verify against hidden admin_secrets table via RPC
      const { data: adminRes, error: adminErr } = await supabase.rpc('verify_admin_login', {
        p_username: cleanIdentifier,
        p_password: cleanPassword,
      });

      if (!adminErr && adminRes?.success && adminRes?.user) {
        const adminUser: User = {
          id: adminRes.user.id,
          name: adminRes.user.name || 'Administrator',
          email: '',
          whatsapp: '',
          role: 'admin',
          packageTier: 'premium',
          packageValidUntil: 'unlimited',
          username: adminRes.user.username,
          dailyQuestionsSolvedToday: 0,
          totalQuestionsSolved: 0,
          lastActiveDate: new Date().toISOString().split('T')[0],
        };
        try {
          const { data: sessionRes } = await supabase.rpc('admin_create_payment_session', {
            p_username: adminUser.username || cleanIdentifier,
            p_password: cleanPassword,
          });
          if (sessionRes?.success && typeof sessionRes.token === 'string') {
            adminPaymentTokenRef.current = sessionRes.token;
            setNeedsAdminPaymentUnlock(false);
          }
        } catch {
          // Safe fallback before security SQL is executed
        }
        setCurrentUser(adminUser);
        setActiveView('admin');
        setNotification(`සාදරයෙන් පිළිගනිමු, ${adminUser.name}! Admin Panel විවෘත කරන ලදී.`);
        refreshData();
        return { success: true };
      }

      // 2. Build clean iOS/Android autofill & keyboard-case resilient variants for Student Login
      const buildIdVariants = (raw: string): string[] => {
        const noSpace = raw.replace(/\s+/g, '');
        const list = [raw, noSpace, noSpace.toUpperCase(), noSpace.toLowerCase()];
        const digits = raw.replace(/\D/g, '');
        if (digits.length === 11 && digits.startsWith('94')) {
          list.push(`0${digits.slice(2)}`, `+${digits}`);
        } else if (digits.length === 10 && digits.startsWith('0')) {
          list.push(digits, `+94${digits.slice(1)}`);
        } else if (digits.length === 9 && digits.startsWith('7')) {
          list.push(`0${digits}`);
        }
        return Array.from(new Set(list.filter(Boolean))).slice(0, 5);
      };

      const buildPassVariants = (raw: string): string[] => {
        const noSpace = raw.replace(/\s+/g, '');
        const list = [raw, noSpace];
        if (/[vx]$/i.test(noSpace)) {
          list.push(noSpace.toUpperCase(), noSpace.toLowerCase());
        }
        const digits = raw.replace(/\D/g, '');
        if (digits.length === 11 && digits.startsWith('94')) {
          list.push(`0${digits.slice(2)}`, `+${digits}`);
        } else if (digits.length === 10 && digits.startsWith('0')) {
          list.push(digits, `+94${digits.slice(1)}`);
        } else if (digits.length === 9 && digits.startsWith('7')) {
          list.push(`0${digits}`);
        }
        return Array.from(new Set(list.filter(Boolean))).slice(0, 4);
      };

      const idVariants = buildIdVariants(cleanIdentifier);
      const passVariants = buildPassVariants(cleanPassword);

      let matchedStudentData: any = null;
      let lastStudentErr: any = null;

      // Primary check first
      const primaryAttempt = await supabase.rpc('verify_student_login', {
        p_identifier: idVariants[0],
        p_password: passVariants[0],
      });
      lastStudentErr = primaryAttempt.error;
      if (!primaryAttempt.error && primaryAttempt.data?.success && primaryAttempt.data?.student) {
        matchedStudentData = primaryAttempt.data.student;
      } else if (!primaryAttempt.error) {
        // Fallback retries for mobile keyboard auto-lowercase/phone formatting
        for (const idVar of idVariants) {
          for (const pwVar of passVariants) {
            if (idVar === idVariants[0] && pwVar === passVariants[0]) continue;
            const retryRes = await supabase.rpc('verify_student_login', {
              p_identifier: idVar,
              p_password: pwVar,
            });
            lastStudentErr = retryRes.error;
            if (!retryRes.error && retryRes.data?.success && retryRes.data?.student) {
              matchedStudentData = retryRes.data.student;
              break;
            }
          }
          if (matchedStudentData) break;
        }
      }

      if (matchedStudentData) {
        const mapped = mapStudentFromDb(matchedStudentData);
        const { user: validStudent, expired } = checkPackageExpired(mapped);
        if (expired) {
          try {
            await supabase
              .from('students')
              .update({ package_tier: 'free', package_valid_until: 'expired' })
              .eq('id', validStudent.id);
          } catch {
            // Do not block student login if expiration sync encounters a mobile network hiccup
          }
        }

        setCurrentUser(validStudent);
        setUsers((prev) => {
          const exists = prev.some((u) => u.id === validStudent.id);
          return exists ? prev.map((u) => (u.id === validStudent.id ? validStudent : u)) : [validStudent, ...prev];
        });
        setActiveView('dashboard');
        setNotification(
          expired
            ? `සාදරයෙන් පිළිගනිමු ${validStudent.name}! ඔබගේ පැකේජයේ කාලසීමාව අවසන් වී ඇති බැවින් Free Plan වෙත මාරු වී ඇත.`
            : `සාදරයෙන් පිළිගනිමු, ${validStudent.name}!`
        );
        return { success: true };
      }

      if (!adminErr && !lastStudentErr) {
        return {
          success: false,
          error: 'ඇතුළත් කළ Username හෝ Password වැරදියි. කරුණාකර නැවත පරීක්ෂා කරන්න.',
        };
      }

      return {
        success: false,
        error: 'පිවිසීම අසාර්ථකයි. කරුණාකර නිවැරදි තොරතුරු ඇතුළත් කර නැවත උත්සාහ කරන්න.',
      };
    } catch (err) {
      console.error('[Auth] Login error:', err);
      return {
        success: false,
        error: 'සේවාදායකය සමඟ සම්බන්ධ වීමේ දෝෂයකි. කරුණාකර මොහොතකින් නැවත උත්සාහ කරන්න.',
      };
    }
  };

  const registerStudent = async (payload: RegisterPayload): Promise<LoginResult> => {
    const cleanName = sanitizeMobileAuthInput(payload.name);
    const cleanNic = sanitizeMobileAuthInput(payload.nic).replace(/\s+/g, '').toUpperCase();
    const rawWa = sanitizeMobileAuthInput(payload.whatsapp).replace(/[\s-]/g, '');
    const waDigits = rawWa.replace(/\D/g, '');
    const cleanWhatsapp =
      waDigits.length === 11 && waDigits.startsWith('94')
        ? `0${waDigits.slice(2)}`
        : waDigits.length === 9 && waDigits.startsWith('7')
        ? `0${waDigits}`
        : rawWa;
    const cleanEmail =
      sanitizeMobileAuthInput(payload.email || '').toLowerCase() ||
      `${cleanWhatsapp.replace(/\D/g, '')}@epssrilanka.lk`;
    const cleanPassword = sanitizeMobileAuthInput(payload.password || '') || cleanWhatsapp;
    const studentId = `user_${Date.now()}`;

    if (!cleanName || !cleanNic || !cleanWhatsapp) {
      return { success: false, error: 'කරුණාකර නම, NIC අංකය සහ WhatsApp අංකය ඇතුළත් කරන්න.' };
    }

    try {
      const { data, error } = await supabase.rpc('register_student_account', {
        p_id: studentId,
        p_name: cleanName,
        p_nic: cleanNic,
        p_whatsapp: cleanWhatsapp,
        p_email: cleanEmail,
        p_password: cleanPassword,
      });

      if (!error && data?.success && data?.student) {
        const newStudent = mapStudentFromDb(data.student);
        setUsers((prev) => [newStudent, ...prev]);
        setCurrentUser(newStudent);
        setActiveView('dashboard');
        setNotification(`සාදරයෙන් පිළිගනිමු, ${newStudent.name}! ඔබගේ ගිණුම Supabase ඩේටාබේස් එකේ සුරකින ලදී.`);
        return { success: true };
      }

      if (!error && data?.error) {
        return { success: false, error: data.error };
      }

      return {
        success: false,
        error: error?.message || 'ලියාපදිංචි වීමේදී ඩේටාබේස් දෝෂයක් ඇති විය.',
      };
    } catch (err) {
      console.error('[Auth] Register error:', err);
      return { success: false, error: 'ලියාපදිංචි වීමේ දෝෂයකි. කරුණාකර නැවත උත්සාහ කරන්න.' };
    }
  };

  const logout = () => {
    adminPaymentTokenRef.current = null;
    setNeedsAdminPaymentUnlock(false);
    setPayhereNotifications([]);
    clearPersistedUser();
    setCurrentUser(null);
    setActiveView('home');
    setNotification('ගිණුමෙන් ඉවත් විය.');
  };

  const switchUserRole = (role: 'guest' | 'student', tier: PackageTier = 'premium') => {
    if (role === 'guest') {
      setCurrentUser(null);
      setActiveView('home');
      setNotification('Guest (ලියාපදිංචි නොවූ පරිශීලක) මාදිලියට මාරු විය.');
    } else {
      const student = users.find((u) => u.role === 'student' && u.packageTier === tier) ||
        users.find((u) => u.role === 'student') || {
          ...INITIAL_USERS[0],
          packageTier: tier,
        };
      setCurrentUser(student);
      setActiveView('dashboard');
      setNotification(`සිසුවා (${tier.toUpperCase()} පැකේජය) Dashboard පෙරදසුන විවෘත විය.`);
    }
  };

  // ==================== PAYMENT ORDER SUBMISSION (REAL SUPABASE + STORAGE + STUDENT RECORD) ====================
  const submitPaymentOrder = async (orderData: SubmitOrderPayload): Promise<SubmitOrderResult> => {
    const orderId = `ord_${Date.now()}`;
    let finalSlipUrl = orderData.slipUrl;
    let slipStoragePath: string | undefined;

    try {
      // 1. Upload raw file to Supabase Storage bucket 'payment-slips' if provided
      if (orderData.slipRawFile) {
        const fileExt = orderData.slipRawFile.name.split('.').pop()?.toLowerCase() || 'jpg';
        const storagePath = `slips/${orderId}.${fileExt}`;

        const { error: uploadErr } = await supabase.storage
          .from('payment-slips')
          .upload(storagePath, orderData.slipRawFile, {
            cacheControl: '3600',
            upsert: true,
          });

        if (!uploadErr) {
          const { data: pubData } = supabase.storage.from('payment-slips').getPublicUrl(storagePath);
          if (pubData?.publicUrl) {
            finalSlipUrl = pubData.publicUrl;
            slipStoragePath = storagePath;
          }
        } else {
          console.warn('[Storage] Bucket upload failed, using compressed image fallback:', uploadErr.message);
        }
      }

      let verifiedAmount = orderData.amount;
      let verifiedOriginalAmount = orderData.originalAmount;
      let verifiedDiscountAmount = orderData.discountAmount;
      let verifiedPromoCode = orderData.promoCode?.trim().toUpperCase() || undefined;
      let verifiedPublisherId = orderData.publisherId;

      if (verifiedPromoCode) {
        const { data: promoCheck, error: promoCheckErr } = await supabase.rpc(
          'validate_promo_code_for_checkout',
          {
            p_promo_code: verifiedPromoCode,
            p_package_tier: orderData.packageTier,
            p_base_price: verifiedOriginalAmount ?? orderData.amount,
          }
        );
        if (!promoCheckErr && promoCheck) {
          if (!promoCheck.valid) {
            return {
              success: false,
              error: promoCheck.error || 'වලංගු නොවන Promo Code එකකි.',
            };
          }
          verifiedPromoCode = String(promoCheck.promo_code || verifiedPromoCode).toUpperCase();
          verifiedPublisherId = promoCheck.publisher_id || verifiedPublisherId;
          verifiedOriginalAmount = Number(promoCheck.original_amount ?? verifiedOriginalAmount ?? orderData.amount);
          verifiedDiscountAmount = Number(promoCheck.discount_amount ?? 0);
          verifiedAmount = Number(promoCheck.final_amount ?? orderData.amount);
        }
      }

      const newOrder: PaymentOrder = {
        id: orderId,
        fullName: orderData.fullName.trim(),
        whatsapp: orderData.whatsapp.trim(),
        email: orderData.email.trim(),
        nic: orderData.nic?.trim() || undefined,
        city: orderData.city?.trim() || undefined,
        packageTier: orderData.packageTier,
        amount: verifiedAmount,
        promoCode: verifiedPromoCode,
        publisherId: verifiedPublisherId,
        originalAmount: verifiedOriginalAmount,
        discountAmount: verifiedDiscountAmount,
        paymentMethod: orderData.paymentMethod,
        transactionId: orderData.transactionId.trim(),
        slipUrl: finalSlipUrl,
        slipStoragePath,
        status: 'pending',
        submittedAt: new Date().toISOString(),
      };

      // 2. Insert into payment_orders in Supabase (with automatic fallback if optional columns/constraints not yet applied)
      const dbOrderPayload = mapOrderToDb(newOrder);
      let { error: orderErr } = await supabase.from('payment_orders').insert(dbOrderPayload);

      const cleanWaDigits = newOrder.whatsapp.replace(/\D/g, '');
      const existingStudent =
        (currentUser?.role === 'student' ? currentUser : undefined) ||
        users.find(
          (u) =>
            u.whatsapp.replace(/\D/g, '') === cleanWaDigits ||
            (newOrder.nic && u.username?.toLowerCase() === newOrder.nic.toLowerCase())
        );

      if (orderErr) {
        const isVideoOrder = newOrder.packageTier === 'video_course';
        const isPayHereOrder = newOrder.paymentMethod === 'payhere';
        const fallbackTier: 'silver' | 'gold' | 'premium' =
          isVideoOrder
            ? existingStudent &&
              (existingStudent.packageTier === 'silver' ||
                existingStudent.packageTier === 'gold' ||
                existingStudent.packageTier === 'premium')
              ? existingStudent.packageTier
              : 'silver'
            : (newOrder.packageTier as 'silver' | 'gold' | 'premium');
        const fallbackMethod: 'bank' | 'qr' | 'payhere' = isPayHereOrder
          ? 'qr'
          : newOrder.paymentMethod;
        const noteTags: string[] = [];
        if (isVideoOrder) noteTags.push(`${VIDEO_ORDER_MARKER} 60-Lesson Lifetime Video Course`);
        if (isPayHereOrder) noteTags.push(`${PAYHERE_METHOD_MARKER} PayHere Online Payment`);
        if (verifiedPromoCode) noteTags.push(`[PROMO:${verifiedPromoCode}]`);
        if (verifiedOriginalAmount !== undefined && verifiedOriginalAmount !== null) {
          noteTags.push(`[ORIG:${verifiedOriginalAmount}]`);
        }
        if (verifiedDiscountAmount !== undefined && verifiedDiscountAmount !== null && verifiedDiscountAmount > 0) {
          noteTags.push(`[DISC:${verifiedDiscountAmount}]`);
        }

        const {
          promo_code: _omitPromo,
          publisher_id: _omitPub,
          original_amount: _omitOrig,
          discount_amount: _omitDisc,
          ...legacyDbPayload
        } = dbOrderPayload;

        const taggedNotes = noteTags.join(' | ');
        const retryPayload =
          orderErr.message?.includes('promo_code') || orderErr.message?.includes('column')
            ? {
                ...legacyDbPayload,
                package_tier: fallbackTier,
                payment_method: fallbackMethod,
                admin_notes: taggedNotes || legacyDbPayload.admin_notes,
              }
            : {
                ...dbOrderPayload,
                package_tier: fallbackTier,
                payment_method: fallbackMethod,
                admin_notes: taggedNotes || dbOrderPayload.admin_notes,
              };
        const retryRes = await supabase.from('payment_orders').insert(retryPayload);
        orderErr = retryRes.error;
        if (!orderErr && taggedNotes) {
          newOrder.adminNotes = taggedNotes;
        }
      }

      if (orderErr) {
        console.error('[Supabase] submitPaymentOrder insert error:', orderErr);
        return {
          success: false,
          error: `ඩේටාබේස් දෝෂයකි: ${orderErr.message}`,
        };
      }

      // 3. Immediately save/update student record in `students` + secret credentials in `student_credentials`
      const studentId = existingStudent?.id || `user_${Date.now()}`;
      const assignedInitialUsername = existingStudent?.username || newOrder.nic || newOrder.whatsapp;
      const studentToSave: User = existingStudent
        ? {
            ...existingStudent,
            name: newOrder.fullName || existingStudent.name,
            email: newOrder.email || existingStudent.email,
            whatsapp: newOrder.whatsapp || existingStudent.whatsapp,
            username: assignedInitialUsername,
          }
        : {
            id: studentId,
            name: newOrder.fullName,
            email: newOrder.email,
            whatsapp: newOrder.whatsapp,
            role: 'student',
            packageTier: 'free',
            packageValidUntil: 'pending',
            videoPackageActive: false,
            username: assignedInitialUsername,
            dailyQuestionsSolvedToday: 0,
            totalQuestionsSolved: 0,
            lastActiveDate: new Date().toISOString().split('T')[0],
          };

      const { error: studentErr } = await supabase
        .from('students')
        .upsert(mapStudentToDb(studentToSave, hasStudentsVideoColumnRef.current));
      if (!studentErr && !existingStudent) {
        await supabase.rpc('upsert_student_credentials', {
          p_student_id: studentToSave.id,
          p_nic: newOrder.nic || '',
          p_whatsapp: newOrder.whatsapp,
          p_login_username: assignedInitialUsername,
          p_password: newOrder.whatsapp,
        });
      }

      setOrders((prev) => [newOrder, ...prev]);
      setUsers((prev) => {
        const exists = prev.some((u) => u.id === studentToSave.id);
        return exists ? prev.map((u) => (u.id === studentToSave.id ? studentToSave : u)) : [studentToSave, ...prev];
      });
      if (currentUser && currentUser.id === studentToSave.id) {
        setCurrentUser(studentToSave);
      }

      return { success: true, order: newOrder };
    } catch (err: any) {
      console.error('[Supabase] submitPaymentOrder exception:', err);
      return {
        success: false,
        error: err?.message || 'ගෙවීම් විස්තර සුරැකීමේදී දෝෂයක් ඇති විය.',
      };
    }
  };

  // ==================== MARK PAYMENT SLIP AS VIEWED -> START 3-DAY AUTO-DELETE COUNTDOWN ====================
  const markPaymentSlipViewed = async (orderId: string) => {
    const order = orders.find((o) => o.id === orderId);
    if (!order || !order.slipUrl) return;
    // Keep the original first-viewed countdown once started so re-opening doesn't delay deletion
    if (order.reviewedAt && order.slipDeleteAt) return;

    const nowIso = order.reviewedAt || new Date().toISOString();
    const deleteAtIso =
      order.slipDeleteAt || new Date(new Date(nowIso).getTime() + 3 * 86400000).toISOString();

    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId ? { ...o, reviewedAt: nowIso, slipDeleteAt: deleteAtIso } : o
      )
    );

    const { error } = await supabase
      .from('payment_orders')
      .update({
        reviewed_at: nowIso,
        slip_delete_at: deleteAtIso,
      })
      .eq('id', orderId);

    if (error) {
      console.error('[Supabase] markPaymentSlipViewed update error:', error);
    }
  };

  // ==================== APPROVE ORDER -> EXACT PACKAGE DURATION + 3-DAY SLIP AUTO-DELETE ====================
  const approvePaymentOrder = async (orderId: string, assignedUsername?: string) => {
    const order = orders.find((o) => o.id === orderId);
    if (!order) return;

    const cleanWaDigits = order.whatsapp.replace(/\D/g, '');
    const existingLocal = users.find(
      (u) =>
        u.whatsapp.replace(/\D/g, '') === cleanWaDigits ||
        (order.email && u.email && u.email === order.email) ||
        (order.nic && u.username?.toLowerCase() === order.nic.toLowerCase())
    );

    // Also query DB directly in case student was created from another device
    let dbStudentRow: any = null;
    if (!existingLocal) {
      const { data: matchedRows } = await supabase
        .from('students')
        .select('*')
        .or(`whatsapp.eq.${order.whatsapp},username.eq.${order.nic || order.whatsapp}`)
        .limit(1);
      if (matchedRows && matchedRows.length > 0) {
        dbStudentRow = matchedRows[0];
      }
    }

    const dbStudentId = existingLocal?.id || dbStudentRow?.id;
    const isExistingStudentAccount = Boolean(existingLocal || dbStudentRow);
    const username =
      assignedUsername ||
      existingLocal?.username ||
      dbStudentRow?.username ||
      order.nic?.trim() ||
      `eps_${order.fullName.split(' ')[0].toLowerCase()}_${Math.floor(100 + Math.random() * 900)}`;

    const isVideoCourseOrder = order.packageTier === 'video_course';
    const targetPkg = !isVideoCourseOrder ? packages.find((p) => p.tier === order.packageTier) : undefined;
    const durationDays = isVideoCourseOrder
      ? -1
      : targetPkg?.durationDays ?? (order.packageTier === 'silver' ? 30 : order.packageTier === 'gold' ? 180 : -1);

    const validity =
      durationDays <= 0 || durationDays === -1
        ? 'unlimited'
        : new Date(Date.now() + durationDays * 86400000).toISOString().split('T')[0];

    const nowIso = new Date().toISOString();
    const reviewedIso = order.reviewedAt || nowIso;
    const deleteAtIso =
      order.slipDeleteAt || new Date(new Date(reviewedIso).getTime() + 3 * 86400000).toISOString();

    // 1. Update payment_orders in Supabase
    const { error: orderErr } = await supabase
      .from('payment_orders')
      .update({
        status: 'approved',
        approved_at: nowIso,
        reviewed_at: reviewedIso,
        slip_delete_at: deleteAtIso,
        assigned_username: username,
      })
      .eq('id', orderId);

    if (orderErr) {
      console.error('[Supabase] approvePaymentOrder update error:', orderErr);
      setNotification(`අනුමත කිරීමේදී දෝෂයක් ඇති විය: ${orderErr.message}`);
      return;
    }

    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? {
              ...o,
              status: 'approved',
              approvedAt: nowIso,
              reviewedAt: reviewedIso,
              slipDeleteAt: deleteAtIso,
              assignedUsername: username,
            }
          : o
      )
    );

    const studentIdToSync = dbStudentId || `user_${Date.now()}`;
    const baseExisting = existingLocal || (dbStudentRow ? mapStudentFromDb(dbStudentRow) : null);
    const preservedTier: PackageTier = baseExisting?.packageTier || 'free';
    const preservedValidUntil =
      baseExisting?.packageValidUntil && baseExisting.packageValidUntil !== 'pending'
        ? baseExisting.packageValidUntil
        : 'unlimited';

    const syncedStudent: User = baseExisting
      ? {
          ...baseExisting,
          id: studentIdToSync,
          name: order.fullName || baseExisting.name,
          email: order.email || baseExisting.email,
          whatsapp: order.whatsapp || baseExisting.whatsapp,
          // Separate Video Course purchase preserves student's existing base plan (Free/Silver/Gold/Premium)
          packageTier: isVideoCourseOrder ? preservedTier : (order.packageTier as PackageTier),
          username,
          packageValidUntil: isVideoCourseOrder ? preservedValidUntil : validity,
          videoPackageActive: isVideoCourseOrder ? true : Boolean(baseExisting.videoPackageActive),
        }
      : {
          id: studentIdToSync,
          name: order.fullName,
          email: order.email,
          whatsapp: order.whatsapp,
          role: 'student',
          packageTier: isVideoCourseOrder ? 'free' : (order.packageTier as PackageTier),
          username,
          packageValidUntil: isVideoCourseOrder ? 'unlimited' : validity,
          videoPackageActive: isVideoCourseOrder,
          dailyQuestionsSolvedToday: 0,
          totalQuestionsSolved: 0,
          lastActiveDate: new Date().toISOString().split('T')[0],
        };

    const { error: stuErr } = await supabase
      .from('students')
      .upsert(mapStudentToDb(syncedStudent, hasStudentsVideoColumnRef.current));
    if (stuErr) {
      console.error('[Supabase] upsert approved student error:', stuErr);
    } else {
      if (isVideoCourseOrder && !hasStudentsVideoColumnRef.current) {
        // Attempt direct column update in case SQL was just applied; ignore safely if missing
        supabase
          .from('students')
          .update({ video_package_active: true })
          .eq('id', syncedStudent.id)
          .then(({ error }) => {
            if (!error) hasStudentsVideoColumnRef.current = true;
          });
      }
      if (!isExistingStudentAccount) {
        await supabase.rpc('upsert_student_credentials', {
          p_student_id: syncedStudent.id,
          p_nic: order.nic || '',
          p_whatsapp: order.whatsapp,
          p_login_username: username,
          p_password: order.whatsapp,
        });
      }
    }

    setUsers((prev) => {
      const exists = prev.some((u) => u.id === syncedStudent.id);
      return exists ? prev.map((u) => (u.id === syncedStudent.id ? syncedStudent : u)) : [syncedStudent, ...prev];
    });

    if (
      currentUser &&
      (currentUser.whatsapp === order.whatsapp || currentUser.email === order.email || currentUser.id === studentIdToSync)
    ) {
      setCurrentUser(syncedStudent);
    }

    if (order.publisherId) {
      broadcastPublisherLiveEvent(order.publisherId, 'order_approved');
    }

    if (isVideoCourseOrder) {
      setNotification(
        `ගෙවීම අනුමත විය! පාඩම් 60 සම්පූර්ණ වීඩියෝ පැකේජය (Lifetime Access) සක්‍රිය කළ අතර ස්ලිප් පත දින 3කින් ස්වයංක්‍රීයව මැකේ.`
      );
    } else {
      const durationDisplay = validity === 'unlimited' ? 'සදාකාලිකව (Lifetime)' : `${validity} දක්වා (දින ${durationDays})`;
      setNotification(
        `ගෙවීම අනුමත විය! ${order.packageTier.toUpperCase()} පැකේජය (${durationDisplay}) සක්‍රිය කළ අතර ස්ලිප් පත දින 3කින් ස්වයංක්‍රීයව මැකේ.`
      );
    }
  };

  // ==================== REJECT ORDER -> 3-DAY SLIP AUTO-DELETE & 7-DAY RECORD AUTO-DELETE ====================
  const rejectPaymentOrder = async (orderId: string, reason?: string) => {
    const existingOrder = orders.find((o) => o.id === orderId);
    const notes = reason || 'Slip verification declined by admin.';
    const nowIso = new Date().toISOString();
    const reviewedIso = existingOrder?.reviewedAt || nowIso;
    const rejectedIso = existingOrder?.rejectedAt || nowIso;
    const deleteAtIso =
      existingOrder?.slipDeleteAt ||
      new Date(new Date(reviewedIso).getTime() + 3 * 86400000).toISOString();

    let { error } = await supabase
      .from('payment_orders')
      .update({
        status: 'rejected',
        admin_notes: notes,
        reviewed_at: reviewedIso,
        rejected_at: rejectedIso,
        slip_delete_at: deleteAtIso,
      })
      .eq('id', orderId);

    if (error && (error.message?.includes('rejected_at') || error.message?.includes('column'))) {
      const retryRes = await supabase
        .from('payment_orders')
        .update({
          status: 'rejected',
          admin_notes: notes,
          reviewed_at: reviewedIso,
          slip_delete_at: deleteAtIso,
        })
        .eq('id', orderId);
      error = retryRes.error;
    }

    if (error) {
      console.error('[Supabase] rejectPaymentOrder error:', error);
      setNotification(`ප්‍රතික්ෂේප කිරීමේදී දෝෂයක් ඇති විය: ${error.message}`);
      return;
    }

    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? {
              ...o,
              status: 'rejected',
              adminNotes: notes,
              reviewedAt: reviewedIso,
              rejectedAt: rejectedIso,
              slipDeleteAt: deleteAtIso,
            }
          : o
      )
    );
    if (existingOrder?.publisherId) {
      broadcastPublisherLiveEvent(existingOrder.publisherId, 'order_rejected');
    }
    setNotification(
      'ඇණවුම ප්‍රතික්ෂේප විය. ස්ලිප් පත දින 3කින්ද, මෙම Rejected වාර්තාව දින 7කින්ද ඩේටාබේස් එකෙන් ස්වයංක්‍රීයව මැකේ.'
    );
  };

  // ==================== ADMIN: TRACK PAYHERE WHATSAPP CREDENTIALS DISPATCH ====================
  const markPayHereCredentialsSent = async (orderId: string, sent: boolean = true): Promise<boolean> => {
    if (currentUser?.role !== 'admin') return false;
    const prevOrder = orders.find((o) => o.id === orderId);
    const nowIso = new Date().toISOString();
    const adminName = currentUser.username || 'admin';

    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? {
              ...o,
              credentialsSentAt: sent ? nowIso : undefined,
              credentialsSentBy: sent ? adminName : undefined,
            }
          : o
      )
    );

    try {
      if (adminPaymentTokenRef.current) {
        const { data, error } = await supabase.rpc('admin_mark_payhere_credentials_sent', {
          p_admin_token: adminPaymentTokenRef.current,
          p_order_id: orderId,
          p_sent: sent,
        });
        if (!error && data?.success) {
          setOrders((prev) =>
            prev.map((o) =>
              o.id === orderId
                ? {
                    ...o,
                    credentialsSentAt: data.credentials_sent_at || undefined,
                    credentialsSentBy: data.credentials_sent_by || undefined,
                  }
                : o
            )
          );
          setNotification(
            sent
              ? 'WhatsApp Login තොරතුරු යැවූ ලැයිස්තුවට සජීවීව සුරකින ලදී.'
              : 'Login තොරතුරු නැවත යැවිය යුතු ලැයිස්තුවට ගෙන එන ලදී.'
          );
          return true;
        }
      }

      const { error: directErr } = await supabase
        .from('payment_orders')
        .update({
          credentials_sent_at: sent ? nowIso : null,
          credentials_sent_by: sent ? adminName : null,
        })
        .eq('id', orderId);

      if (directErr) {
        throw directErr;
      }

      setNotification(
        sent
          ? 'WhatsApp Login තොරතුරු යැවූ ලැයිස්තුවට සජීවීව සුරකින ලදී.'
          : 'Login තොරතුරු නැවත යැවිය යුතු ලැයිස්තුවට ගෙන එන ලදී.'
      );
      return true;
    } catch (err: any) {
      if (prevOrder) {
        setOrders((prev) => prev.map((o) => (o.id === orderId ? prevOrder : o)));
      }
      setNotification(
        `ඩේටාබේස් යාවත්කාලීන කිරීම අසාර්ථකයි: ${err?.message || 'කරුණාකර නව SQL Migration එක Run කරන්න.'}`
      );
      return false;
    }
  };

  // ==================== DICTIONARY CRUD ====================
  const addDictionaryWord = (word: Omit<DictionaryWord, 'id' | 'dateAdded'>) => {
    const newWord: DictionaryWord = {
      ...word,
      id: `dict_${Date.now()}`,
      dateAdded: new Date().toISOString().split('T')[0],
    };
    setDictionaryWords((prev) => [newWord, ...prev]);
    supabase
      .from('dictionary_words')
      .insert(mapDictToDb(newWord))
      .then(({ error }) => {
        if (error) console.error('[Supabase] addDictionaryWord error:', error);
      });
    setNotification('නව වචනය ඩික්ෂනරියට සාර්ථකව එක් කළා.');
  };

  const mergeAutoSavedDictionaryWord = (word: DictionaryWord) => {
    if (!word?.korean || !word?.sinhala) return;
    const normKorean = word.korean.trim().toLowerCase();
    setDictionaryWords((prev) => {
      if (prev.some((w) => w.id === word.id || w.korean.trim().toLowerCase() === normKorean)) {
        return prev;
      }
      return [word, ...prev];
    });
    if (word.category) {
      setDictionaryCategories((prev) =>
        prev.includes(word.category) ? prev : [...prev, word.category]
      );
    }
  };

  const pendingClientWordSavesRef = useRef<Map<string, Promise<DictionaryWord | null>>>(new Map());

  const persistSearchedDictionaryWord = async (input: {
    korean: string;
    sinhala: string;
    pronunciation?: string;
    english?: string;
    category?: string;
    query?: string;
  }): Promise<DictionaryWord | null> => {
    const cleanKorean = input.korean.trim();
    const cleanSinhala = input.sinhala.trim();
    const cleanEnglish = sanitizeOptionalEnglish(input.english);
    if (!isCompleteWordEntry(cleanKorean, cleanSinhala, cleanEnglish, input.query)) {
      return null;
    }

    const normKorean = cleanKorean.toLowerCase();
    const existingLocal = dictionaryWordsRef.current.find(
      (w) => w.korean.trim().toLowerCase() === normKorean
    );
    if (existingLocal) {
      return existingLocal;
    }

    const inFlight = pendingClientWordSavesRef.current.get(normKorean);
    if (inFlight) return inFlight;

    const savePromise = (async (): Promise<DictionaryWord | null> => {
      try {
        const { data: existingRows } = await supabase
          .from('dictionary_words')
          .select('*')
          .eq('korean', cleanKorean)
          .limit(1);

        if (Array.isArray(existingRows) && existingRows.length > 0) {
          const mapped = mapDictFromDb(existingRows[0]);
          mergeAutoSavedDictionaryWord(mapped);
          return mapped;
        }

        const resolvedCategory =
          (input.category && input.category.trim()) ||
          classifyDictionaryCategory(cleanKorean, cleanSinhala, cleanEnglish);

        if (!dictionaryCategoriesRef.current.includes(resolvedCategory)) {
          const { error: catErr } = await supabase
            .from('dictionary_categories')
            .upsert({ name: resolvedCategory }, { onConflict: 'name', ignoreDuplicates: true });
          if (catErr) {
            console.error('[Supabase] persistSearchedDictionaryWord category error:', catErr);
          }
        }

        const pron = getKoreanPronunciation(cleanKorean);
        const newWord: DictionaryWord = {
          id: `dict_auto_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          korean: cleanKorean,
          pronunciation: (input.pronunciation && input.pronunciation.trim()) || pron.romanized,
          sinhala: cleanSinhala,
          english: cleanEnglish,
          category: resolvedCategory,
          dateAdded: new Date().toISOString().split('T')[0],
        };

        const { data: insertedRow, error: insertErr } = await supabase
          .from('dictionary_words')
          .upsert(mapDictToDb(newWord), { onConflict: 'id' })
          .select()
          .maybeSingle();

        if (insertErr) {
          console.error('[Supabase] persistSearchedDictionaryWord error:', insertErr);
          return null;
        }

        const saved = insertedRow ? mapDictFromDb(insertedRow) : newWord;
        mergeAutoSavedDictionaryWord(saved);
        return saved;
      } catch (err) {
        console.error('[Supabase] persistSearchedDictionaryWord unexpected error:', err);
        return null;
      } finally {
        pendingClientWordSavesRef.current.delete(normKorean);
      }
    })();

    pendingClientWordSavesRef.current.set(normKorean, savePromise);
    return savePromise;
  };

  const updateDictionaryWord = (id: string, updates: Partial<DictionaryWord>) => {
    setDictionaryWords((prev) => {
      const next = prev.map((w) => (w.id === id ? { ...w, ...updates } : w));
      const updated = next.find((w) => w.id === id);
      if (updated) {
        supabase
          .from('dictionary_words')
          .upsert(mapDictToDb(updated))
          .then(({ error }) => {
            if (error) console.error('[Supabase] updateDictionaryWord error:', error);
          });
      }
      return next;
    });
    setNotification('වචනය සංශෝධනය කරන ලදී.');
  };

  const deleteDictionaryWord = (id: string) => {
    setDictionaryWords((prev) => prev.filter((w) => w.id !== id));
    supabase
      .from('dictionary_words')
      .delete()
      .eq('id', id)
      .then(({ error }) => {
        if (error) console.error('[Supabase] deleteDictionaryWord error:', error);
      });
    setNotification('වචනය ඩිලීට් කරන ලදී.');
  };

  // ==================== QUESTIONS CRUD ====================
  const addQuestion = (q: Omit<Question, 'id'>) => {
    const newQ: Question = {
      ...q,
      id: `q_${Date.now()}`,
    };
    setQuestions((prev) => [newQ, ...prev]);
    supabase
      .from('questions')
      .insert(mapQuestionToDb(newQ))
      .then(({ error }) => {
        if (error) console.error('[Supabase] addQuestion error:', error);
      });
    setNotification('නව ප්‍රශ්නය ප්‍රශ්න බැංකුවට එක් කළා.');
  };

  const updateQuestion = (id: string, updates: Partial<Question>) => {
    setQuestions((prev) => {
      const next = prev.map((q) => (q.id === id ? { ...q, ...updates } : q));
      const updated = next.find((q) => q.id === id);
      if (updated) {
        supabase
          .from('questions')
          .upsert(mapQuestionToDb(updated))
          .then(({ error }) => {
            if (error) console.error('[Supabase] updateQuestion error:', error);
          });
      }
      return next;
    });
    setNotification('ප්‍රශ්නය සංශෝධනය කරන ලදී.');
  };

  const deleteQuestion = (id: string) => {
    const targetQ = questionsRef.current.find((q) => q.id === id);
    if (targetQ) {
      dismissedUbtKeysRef.current.add(targetQ.id);
      dismissedUbtKeysRef.current.add(buildQuestionContentFingerprint(targetQ));
    }
    setQuestions((prev) => prev.filter((q) => q.id !== id));
    supabase
      .from('questions')
      .delete()
      .eq('id', id)
      .then(({ error }) => {
        if (error) console.error('[Supabase] deleteQuestion error:', error);
      });
    setNotification('ප්‍රශ්නය ඩිලීට් කරන ලදී.');
  };

  const syncUbtQuestionsToBank = useCallback(
    (forceRestoreDismissed = false): number => {
      if (forceRestoreDismissed) {
        dismissedUbtKeysRef.current.clear();
      }
      const dismissed = forceRestoreDismissed ? new Set<string>() : getDismissedUbtKeys();
      const currRes = mergeCurriculumQuestionsIntoBank(
        questionsRef.current,
        PDF_CURRICULUM_QUESTIONS,
        dismissed
      );
      const syncRes = mergeUbtQuestionsIntoBank(currRes.merged, examsRef.current, dismissed);
      if (currRes.changed || syncRes.changed) {
        setQuestions(syncRes.merged);
        const toPersist = [
          ...currRes.addedOrUpdated,
          ...syncRes.newlyAdded,
          ...syncRes.updatedFromExam,
        ];
        if (toPersist.length > 0) {
          void upsertQuestionsInBatches(toPersist);
        }
      }
      const syncedTotal =
        currRes.addedOrUpdated.length + syncRes.newlyAdded.length + syncRes.updatedFromExam.length;
      if (forceRestoreDismissed) {
        setNotification(
          syncedTotal > 0
            ? `ප්‍රශ්න ${syncedTotal}ක් ප්‍රශ්න බැංකුවට සාර්ථකව Sync කළා!`
            : 'සියලුම විෂය මාලා සහ UBT ප්‍රශ්න දැනටමත් ප්‍රශ්න බැංකුවේ ඇත.'
        );
      }
      return syncedTotal;
    },
    []
  );

  // ==================== EXAMS CRUD ====================
  const syncExamQuestionsImmediate = (examObj: UBTExam) => {
    if (examObj.examMode === 'omr' || examObj.category === 'OMR Paper') return 0;
    const dismissed = getDismissedUbtKeys();
    for (const q of examObj.questions || []) {
      const sig = buildQuestionContentFingerprint(q);
      dismissed.delete(q.id);
      dismissed.delete(`ubtq_${examObj.id}_${q.id}`);
      dismissed.delete(sig);
    }

    const syncRes = mergeUbtQuestionsIntoBank(questionsRef.current, [examObj], dismissed);
    if (syncRes.changed) {
      setQuestions(syncRes.merged);
      const toPersist = [...syncRes.newlyAdded, ...syncRes.updatedFromExam];
      if (toPersist.length > 0) {
        void upsertQuestionsInBatches(toPersist);
      }
    }
    return syncRes.newlyAdded.length + syncRes.updatedFromExam.length;
  };

  const createExam = (exam: Omit<UBTExam, 'id'>) => {
    const newExam: UBTExam = {
      ...exam,
      id: `exam_${Date.now()}`,
    };
    setExams((prev) => [newExam, ...prev]);
    supabase
      .from('ubt_exams')
      .insert(mapExamToDb(newExam))
      .then(({ error }) => {
        if (error) console.error('[Supabase] createExam error:', error);
      });
    const syncedCount = syncExamQuestionsImmediate(newExam);
    setNotification(
      syncedCount > 0
        ? `නව UBT විභාගය නිර්මාණය වී ප්‍රශ්න ${syncedCount}ක් ප්‍රශ්න බැංකුවටත් ස්වයංක්‍රීයව එක් විය!`
        : 'නව UBT විභාග පත්‍රය සාර්ථකව නිර්මාණය විය.'
    );
  };

  const updateExam = (id: string, updates: Partial<UBTExam>) => {
    const existingExam = examsRef.current.find((e) => e.id === id);
    const updatedExamObj = existingExam ? { ...existingExam, ...updates } : undefined;
    setExams((prev) => prev.map((e) => (e.id === id ? { ...e, ...updates } : e)));
    if (updatedExamObj) {
      supabase
        .from('ubt_exams')
        .upsert(mapExamToDb(updatedExamObj))
        .then(({ error }) => {
          if (error) console.error('[Supabase] updateExam error:', error);
        });
      syncExamQuestionsImmediate(updatedExamObj);
    }
    setNotification('විභාග පත්‍රය සහ ප්‍රශ්න බැංකුව යාවත්කාලීන කරන ලදී.');
  };

  const deleteExam = (id: string) => {
    deletedExamIdsRef.current.add(id);
    setExams((prev) => prev.filter((e) => e.id !== id));
    supabase
      .from('ubt_exams')
      .delete()
      .eq('id', id)
      .then(({ error }) => {
        if (error) console.error('[Supabase] deleteExam error:', error);
      });
    setNotification('විභාග පත්‍රය ඉවත් කරන ලදී.');
  };

  const recordExamAttempt = (attempt: Omit<ExamAttempt, 'id' | 'date'>): ExamAttempt => {
    const newAttempt: ExamAttempt = {
      ...attempt,
      id: `att_${Date.now()}`,
      date: new Date().toISOString(),
    };
    setExamAttempts((prev) => [newAttempt, ...prev]);
    supabase
      .from('exam_attempts')
      .insert(mapAttemptToDb(newAttempt))
      .then(({ error }) => {
        if (error) console.error('[Supabase] recordExamAttempt error:', error);
      });
    return newAttempt;
  };

  const unlockAdminPaymentSession = useCallback(
    async (password: string): Promise<{ success: boolean; error?: string }> => {
      const username = currentUserRef.current?.username || 'admin';
      if (!password) {
        return { success: false, error: 'කරුණාකර Admin මුරපදය ඇතුළත් කරන්න.' };
      }
      try {
        const { data, error } = await supabase.rpc('admin_create_payment_session', {
          p_username: username,
          p_password: password,
        });
        if (!error && data?.success && typeof data.token === 'string') {
          adminPaymentTokenRef.current = data.token;
          setNeedsAdminPaymentUnlock(false);
          setNotification('Admin ගෙවීම් ආරක්ෂණ සැසිය සාර්ථකව සක්‍රිය කරන ලදී!');
          return { success: true };
        }
        return {
          success: false,
          error: data?.error || error?.message || 'Admin මුරපදය වැරදියි.',
        };
      } catch (err: any) {
        return {
          success: false,
          error: err?.message || 'සත්‍යාපනය අසාර්ථකයි.',
        };
      }
    },
    []
  );

  const verifyAdminActionPin = useCallback(
    async (pin: string): Promise<{ success: boolean; error?: string }> => {
      const cleanPin = pin.trim();
      const username = currentUserRef.current?.username || 'admin';
      if (!cleanPin) {
        return { success: false, error: 'කරුණාකර ආරක්ෂක PIN අංකය ඇතුළත් කරන්න.' };
      }
      try {
        const { data, error } = await supabase.rpc('verify_admin_action_pin', {
          p_pin: cleanPin,
          p_admin_username: username,
        });
        if (!error && data?.success) {
          if (typeof data.token === 'string' && data.token) {
            adminPaymentTokenRef.current = data.token;
            setNeedsAdminPaymentUnlock(false);
          }
          return { success: true };
        }
        return {
          success: false,
          error: data?.error || error?.message || 'ආරක්ෂක PIN අංකය වැරදියි.',
        };
      } catch (err: any) {
        return {
          success: false,
          error: err?.message || 'PIN තහවුරු කිරීම අසාර්ථකයි.',
        };
      }
    },
    []
  );

  const requireAdminTokenForSecuredWrite = (): string | null => {
    if (adminPaymentTokenRef.current) {
      return adminPaymentTokenRef.current;
    }
    setNeedsAdminPaymentUnlock(true);
    setNotification(
      'ආරක්ෂක පියවරක් ලෙස Admin මුරපදය තහවුරු කරන්න (වෙනස්කම් සුරැකීමට).'
    );
    return null;
  };

  const handleSecuredRpcError = (error: any): boolean => {
    const msg = String(error?.message || '');
    if (msg.includes('ADMIN_SESSION_REQUIRED') || msg.includes('Unauthorized')) {
      adminPaymentTokenRef.current = null;
      setNeedsAdminPaymentUnlock(true);
      setNotification('Admin සැසිය කල් ඉකුත් වී ඇත. කරුණාකර Admin මුරපදය නැවත තහවුරු කරන්න.');
      void refreshData();
      return true;
    }
    return false;
  };

  const persistBankAccountsToDb = async (
    nextAccounts: BankAccount[],
    adminToken?: string | null
  ): Promise<boolean> => {
    const primary = nextAccounts.find((a) => a.isActive) || nextAccounts[0];
    const primaryQr = paymentQrMethodsRef.current.find((q) => q.isActive) || paymentQrMethodsRef.current[0];
    if (primary) {
      const nextSettings: BankSettings = {
        bankName: primary.bankName,
        accountName: primary.accountName,
        accountNumber: primary.accountNumber,
        branch: primary.branch,
        qrCodeUrl: primaryQr?.qrCodeUrl || bankSettings.qrCodeUrl || primary.qrCodeUrl || '',
        whatsappAdminNumber: '',
        supportPhone: '',
      };
      setBankSettings(nextSettings);
    }

    if (hasDedicatedPayHereTableRef.current && adminToken) {
      const { error } = await supabase.rpc('admin_save_bank_accounts', {
        p_admin_token: adminToken,
        p_accounts: nextAccounts,
      });
      if (error) {
        if (!handleSecuredRpcError(error)) {
          console.error('[Supabase] admin_save_bank_accounts error:', error);
          setNotification(`බැංකු ගිණුම් ඩේටාබේස් යාවත්කාලීන දෝෂය: ${error.message}`);
        }
        return false;
      }
      return true;
    }

    let ok = true;
    if (primary) {
      const { error } = await supabase
        .from('bank_settings')
        .upsert(
          mapBankToDb({
            bankName: primary.bankName,
            accountName: primary.accountName,
            accountNumber: primary.accountNumber,
            branch: primary.branch,
            qrCodeUrl: primaryQr?.qrCodeUrl || bankSettings.qrCodeUrl || primary.qrCodeUrl || '',
            whatsappAdminNumber: '',
            supportPhone: '',
          })
        );
      if (error) {
        console.error('[Supabase] bank_settings sync error:', error);
        ok = false;
      }
    } else {
      await supabase.from('bank_settings').delete().eq('id', 'default');
    }

    const { error: storeErr } = await supabase.from('notification_ads').upsert({
      id: 'eps_bank_accounts_store',
      title: 'EPS Bank Accounts Store',
      message: JSON.stringify(nextAccounts),
      image_url: null,
      action_text: null,
      action_url: null,
      target_placement: 'home',
      type: 'info',
      is_active: false,
    });
    if (storeErr) {
      console.error('[Supabase] bank_accounts store error:', storeErr);
      ok = false;
    }
    return ok;
  };

  const addBankAccount = async (account: Omit<BankAccount, 'id' | 'createdAt'>): Promise<boolean> => {
    let token: string | null = null;
    if (hasDedicatedPayHereTableRef.current) {
      token = requireAdminTokenForSecuredWrite();
      if (!token) return false;
    }
    const newAcc: BankAccount = {
      ...account,
      id: `bank_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toISOString(),
    };
    const prev = bankAccountsRef.current;
    const next = [...prev, newAcc];
    bankAccountsRef.current = next;
    setBankAccounts(next);
    const saved = await persistBankAccountsToDb(next, token);
    if (!saved) {
      bankAccountsRef.current = prev;
      setBankAccounts(prev);
      return false;
    }
    setNotification('නව බැංකු ගිණුම ඩේටාබේස් එකට සාර්ථකව එක් කළා.');
    return true;
  };

  const updateBankAccount = async (id: string, updates: Partial<BankAccount>): Promise<boolean> => {
    let token: string | null = null;
    if (hasDedicatedPayHereTableRef.current) {
      token = requireAdminTokenForSecuredWrite();
      if (!token) return false;
    }
    const prev = bankAccountsRef.current;
    const next = prev.map((b) => (b.id === id ? { ...b, ...updates } : b));
    bankAccountsRef.current = next;
    setBankAccounts(next);
    const saved = await persistBankAccountsToDb(next, token);
    if (!saved) {
      bankAccountsRef.current = prev;
      setBankAccounts(prev);
      return false;
    }
    setNotification('බැංකු ගිණුම් තොරතුරු යාවත්කාලීන කර ඩේටාබේස් එකේ සුරැකුණි.');
    return true;
  };

  const deleteBankAccount = async (id: string): Promise<boolean> => {
    let token: string | null = null;
    if (hasDedicatedPayHereTableRef.current) {
      token = requireAdminTokenForSecuredWrite();
      if (!token) return false;
    }
    const prev = bankAccountsRef.current;
    const next = prev.filter((b) => b.id !== id);
    bankAccountsRef.current = next;
    setBankAccounts(next);
    const saved = await persistBankAccountsToDb(next, token);
    if (!saved) {
      bankAccountsRef.current = prev;
      setBankAccounts(prev);
      return false;
    }
    setNotification('බැංකු ගිණුම ඩේටාබේස් එකෙන් ඉවත් කරන ලදී.');
    return true;
  };

  const persistPaymentQrMethodsToDb = async (
    nextQrs: PaymentQrMethod[],
    adminToken?: string | null
  ): Promise<boolean> => {
    const primaryQr = nextQrs.find((q) => q.isActive) || nextQrs[0];
    let updatedSettings: BankSettings | null = null;
    setBankSettings((prev) => {
      const nextSettings: BankSettings = {
        ...prev,
        qrCodeUrl: primaryQr?.qrCodeUrl || '',
        whatsappAdminNumber: '',
        supportPhone: '',
      };
      updatedSettings = nextSettings;
      return nextSettings;
    });

    if (hasDedicatedPayHereTableRef.current && adminToken) {
      const { error } = await supabase.rpc('admin_save_payment_qr_methods', {
        p_admin_token: adminToken,
        p_qr_methods: nextQrs,
      });
      if (error) {
        if (!handleSecuredRpcError(error)) {
          console.error('[Supabase] admin_save_payment_qr_methods error:', error);
          setNotification(`QR ගෙවීම් ක්‍රම ඩේටාබේස් යාවත්කාලීන දෝෂය: ${error.message}`);
        }
        return false;
      }
      return true;
    }

    let ok = true;
    if (updatedSettings) {
      const { error } = await supabase.from('bank_settings').upsert(mapBankToDb(updatedSettings));
      if (error) {
        console.error('[Supabase] bank_settings qr sync error:', error);
        ok = false;
      }
    }

    const { error: storeErr } = await supabase.from('notification_ads').upsert({
      id: 'eps_payment_qr_store',
      title: 'EPS Payment QR Store',
      message: JSON.stringify(nextQrs),
      image_url: null,
      action_text: null,
      action_url: null,
      target_placement: 'home',
      type: 'info',
      is_active: false,
    });
    if (storeErr) {
      console.error('[Supabase] payment_qr store error:', storeErr);
      ok = false;
    }
    return ok;
  };

  const addPaymentQrMethod = async (qr: Omit<PaymentQrMethod, 'id' | 'createdAt'>): Promise<boolean> => {
    let token: string | null = null;
    if (hasDedicatedPayHereTableRef.current) {
      token = requireAdminTokenForSecuredWrite();
      if (!token) return false;
    }
    const newQr: PaymentQrMethod = {
      ...qr,
      id: `qr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toISOString(),
    };
    const prev = paymentQrMethodsRef.current;
    const next = [...prev, newQr];
    paymentQrMethodsRef.current = next;
    setPaymentQrMethods(next);
    const saved = await persistPaymentQrMethodsToDb(next, token);
    if (!saved) {
      paymentQrMethodsRef.current = prev;
      setPaymentQrMethods(prev);
      return false;
    }
    setNotification('නව QR ගෙවීම් ක්‍රමය (.png) ඩේටාබේස් එකට සාර්ථකව එක් කළා.');
    return true;
  };

  const updatePaymentQrMethod = async (id: string, updates: Partial<PaymentQrMethod>): Promise<boolean> => {
    let token: string | null = null;
    if (hasDedicatedPayHereTableRef.current) {
      token = requireAdminTokenForSecuredWrite();
      if (!token) return false;
    }
    const prev = paymentQrMethodsRef.current;
    const next = prev.map((q) => (q.id === id ? { ...q, ...updates } : q));
    paymentQrMethodsRef.current = next;
    setPaymentQrMethods(next);
    const saved = await persistPaymentQrMethodsToDb(next, token);
    if (!saved) {
      paymentQrMethodsRef.current = prev;
      setPaymentQrMethods(prev);
      return false;
    }
    setNotification('QR ගෙවීම් ක්‍රමය යාවත්කාලීන කර ඩේටාබේස් එකේ සුරැකුණි.');
    return true;
  };

  const deletePaymentQrMethod = async (id: string): Promise<boolean> => {
    let token: string | null = null;
    if (hasDedicatedPayHereTableRef.current) {
      token = requireAdminTokenForSecuredWrite();
      if (!token) return false;
    }
    const prev = paymentQrMethodsRef.current;
    const next = prev.filter((q) => q.id !== id);
    paymentQrMethodsRef.current = next;
    setPaymentQrMethods(next);
    const saved = await persistPaymentQrMethodsToDb(next, token);
    if (!saved) {
      paymentQrMethodsRef.current = prev;
      setPaymentQrMethods(prev);
      return false;
    }
    setNotification('QR ගෙවීම් ක්‍රමය ඩේටාබේස් එකෙන් ඉවත් කරන ලදී.');
    return true;
  };

  const persistPayHereFallbackStore = async (nextLinks: PayHerePaymentLink[]) => {
    const { error } = await supabase.from('notification_ads').upsert({
      id: 'eps_payhere_links_store',
      title: 'EPS PayHere Links Store',
      message: JSON.stringify(nextLinks),
      image_url: null,
      action_text: null,
      action_url: null,
      target_placement: 'home',
      type: 'info',
      is_active: false,
    });
    if (error) console.error('[Supabase] payhere fallback store error:', error);
  };

  const addPayHerePaymentLink = async (
    link: Omit<PayHerePaymentLink, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<boolean> => {
    const cleanUrl = sanitizePayHereUrl(link.payhereUrl);
    if (!cleanUrl) {
      setNotification('වලංගු PayHere Payment Link URL එකක් ඇතුළත් කරන්න (https://payhere.lk/...).');
      return false;
    }

    const newLink: PayHerePaymentLink = {
      ...link,
      payhereUrl: cleanUrl,
      id: `ph_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    if (hasDedicatedPayHereTableRef.current) {
      const token = requireAdminTokenForSecuredWrite();
      if (!token) return false;
      const { data, error } = await supabase.rpc('admin_upsert_payhere_link', {
        p_admin_token: token,
        p_id: newLink.id,
        p_package_tier: newLink.packageTier,
        p_title: newLink.title,
        p_amount: newLink.amount,
        p_payhere_url: newLink.payhereUrl,
        p_description: newLink.description || null,
        p_is_active: newLink.isActive,
        p_sort_order: newLink.sortOrder,
      });
      if (error) {
        if (!handleSecuredRpcError(error)) {
          setNotification(`දෝෂයකි: ${error.message}`);
        }
        return false;
      }
      const savedRow = data?.link ? mapPayHereLinkFromDb(data.link) : newLink;
      setPayherePaymentLinks((prev) => [...prev, savedRow]);
      setNotification('නව PayHere Payment Link එක ආරක්ෂිතව ඩේටාබේස් එකට එක් කළා!');
      return true;
    }

    const next = [...payherePaymentLinksRef.current, newLink];
    setPayherePaymentLinks(next);
    await persistPayHereFallbackStore(next);
    setNotification('නව PayHere Payment Link එක එක් කළා (100% DB ආරක්ෂාව සඳහා SQL Run කරන්න).');
    return true;
  };

  const updatePayHerePaymentLink = async (
    id: string,
    updates: Partial<PayHerePaymentLink>
  ): Promise<boolean> => {
    const existing = payherePaymentLinksRef.current.find((l) => l.id === id);
    if (!existing) return false;

    const merged: PayHerePaymentLink = {
      ...existing,
      ...updates,
      updatedAt: new Date().toISOString(),
    };

    const cleanUrl = sanitizePayHereUrl(merged.payhereUrl);
    if (!cleanUrl) {
      setNotification('වලංගු PayHere Payment Link URL එකක් ඇතුළත් කරන්න (https://payhere.lk/...).');
      return false;
    }
    merged.payhereUrl = cleanUrl;

    if (hasDedicatedPayHereTableRef.current) {
      const token = requireAdminTokenForSecuredWrite();
      if (!token) return false;
      const { data, error } = await supabase.rpc('admin_upsert_payhere_link', {
        p_admin_token: token,
        p_id: merged.id,
        p_package_tier: merged.packageTier,
        p_title: merged.title,
        p_amount: merged.amount,
        p_payhere_url: merged.payhereUrl,
        p_description: merged.description || null,
        p_is_active: merged.isActive,
        p_sort_order: merged.sortOrder,
      });
      if (error) {
        if (!handleSecuredRpcError(error)) {
          setNotification(`දෝෂයකි: ${error.message}`);
        }
        return false;
      }
      const savedRow = data?.link ? mapPayHereLinkFromDb(data.link) : merged;
      setPayherePaymentLinks((prev) => prev.map((l) => (l.id === id ? savedRow : l)));
      setNotification('PayHere Payment Link තොරතුරු ආරක්ෂිතව යාවත්කාලීන කරන ලදී.');
      return true;
    }

    const next = payherePaymentLinksRef.current.map((l) => (l.id === id ? merged : l));
    setPayherePaymentLinks(next);
    await persistPayHereFallbackStore(next);
    setNotification('PayHere Payment Link යාවත්කාලීන කරන ලදී.');
    return true;
  };

  const deletePayHerePaymentLink = async (id: string): Promise<boolean> => {
    if (hasDedicatedPayHereTableRef.current) {
      const token = requireAdminTokenForSecuredWrite();
      if (!token) return false;
      const { error } = await supabase.rpc('admin_delete_payhere_link', {
        p_admin_token: token,
        p_id: id,
      });
      if (error) {
        if (!handleSecuredRpcError(error)) {
          setNotification(`දෝෂයකි: ${error.message}`);
        }
        return false;
      }
      setPayherePaymentLinks((prev) => prev.filter((l) => l.id !== id));
      setNotification('PayHere Payment Link එක ඉවත් කරන ලදී.');
      return true;
    }

    const next = payherePaymentLinksRef.current.filter((l) => l.id !== id);
    setPayherePaymentLinks(next);
    await persistPayHereFallbackStore(next);
    setNotification('PayHere Payment Link එක ඉවත් කරන ලදී.');
    return true;
  };

  const refreshPayHereNotifications = useCallback(async () => {
    if (!hasDedicatedPayHereTableRef.current || !adminPaymentTokenRef.current) return;
    try {
      const { data, error } = await supabase.rpc('admin_list_payhere_notifications', {
        p_admin_token: adminPaymentTokenRef.current,
        p_limit: 50,
      });
      if (!error && data?.success && Array.isArray(data.items)) {
        setPayhereNotifications(data.items.map(mapPayHereNotifFromDb));
      }
    } catch {
      // ignore if RPC not ready
    }
  }, []);

  useEffect(() => {
    if (currentUser?.role === 'admin' && payhereSecurityActive && !needsAdminPaymentUnlock) {
      void refreshPayHereNotifications();
    }
  }, [currentUser?.role, payhereSecurityActive, needsAdminPaymentUnlock, refreshPayHereNotifications]);

  const registerPayHereCheckoutIntent = useCallback(
    async (payload: {
      intentToken: string;
      fullName: string;
      whatsapp: string;
      email?: string;
      nic?: string;
      city?: string;
      packageTier: CheckoutPackageSelection;
      amount: number;
      linkId?: string;
      linkTitle?: string;
      payId?: string;
      promoCode?: string;
      publisherId?: string;
      originalAmount?: number;
      discountAmount?: number;
    }): Promise<boolean> => {
      try {
        const rpcParams: Record<string, unknown> = {
          p_intent_token: payload.intentToken,
          p_full_name: payload.fullName || 'EPS Student',
          p_whatsapp: payload.whatsapp,
          p_email: payload.email || null,
          p_nic: payload.nic || null,
          p_city: payload.city || null,
          p_package_tier: payload.packageTier,
          p_amount: payload.amount || 0,
          p_link_id: payload.linkId || null,
          p_link_title: payload.linkTitle || null,
          p_pay_id: payload.payId || null,
          p_promo_code: payload.promoCode || null,
          p_publisher_id: payload.publisherId || null,
          p_original_amount: payload.originalAmount ?? null,
          p_discount_amount: payload.discountAmount ?? null,
        };
        const { data, error } = await supabase.rpc('register_payhere_checkout_intent', rpcParams);
        if (error) {
          // Legacy signature fallback if promo SQL hasn't been applied yet
          const fallbackRes = await supabase.rpc('register_payhere_checkout_intent', {
            p_intent_token: payload.intentToken,
            p_full_name: payload.fullName || 'EPS Student',
            p_whatsapp: payload.whatsapp,
            p_email: payload.email || null,
            p_nic: payload.nic || null,
            p_city: payload.city || null,
            p_package_tier: payload.packageTier,
            p_amount: payload.amount || 0,
            p_link_id: payload.linkId || null,
            p_link_title: payload.linkTitle || null,
            p_pay_id: payload.payId || null,
          });
          return Boolean(!fallbackRes.error && fallbackRes.data?.success);
        }
        return Boolean(data?.success);
      } catch {
        return false;
      }
    },
    []
  );

  // ==================== PROMO CODE & CONTENT CREATOR / PUBLISHER PORTAL ====================
  const validatePromoCode = useCallback(
    async (
      code: string,
      pkg: CheckoutPackageSelection,
      basePrice?: number
    ): Promise<PromoCodeValidation> => {
      const clean = code.trim().toUpperCase();
      if (!clean) {
        return { valid: false, error: 'කරුණාකර Promo Code එක ඇතුළත් කරන්න.' };
      }
      try {
        const { data, error } = await supabase.rpc('validate_promo_code_for_checkout', {
          p_promo_code: clean,
          p_package_tier: pkg,
          p_base_price: basePrice ?? null,
        });
        if (error || !data) {
          return {
            valid: false,
            error: error?.message || 'Promo Code පරීක්ෂා කිරීමේදී දෝෂයක් ඇති විය.',
          };
        }
        if (!data.valid) {
          return { valid: false, error: data.error || 'වලංගු නොවන Promo Code එකකි.' };
        }
        return {
          valid: true,
          promoCode: String(data.promo_code || clean),
          publisherId: data.publisher_id,
          creatorName: data.creator_name,
          discountType: data.discount_type,
          discountValue: Number(data.discount_value ?? 0),
          originalAmount: Number(data.original_amount ?? basePrice ?? 0),
          discountAmount: Number(data.discount_amount ?? 0),
          finalAmount: Number(data.final_amount ?? basePrice ?? 0),
          isLifetime: Boolean(data.is_lifetime),
          validUntil: data.valid_until || undefined,
        };
      } catch (err: any) {
        return { valid: false, error: err?.message || 'Promo Code පරීක්ෂාව අසාර්ථකයි.' };
      }
    },
    []
  );

  const broadcastPublisherLiveEvent = useCallback((publisherId?: string | null, eventType = 'admin_update') => {
    if (!publisherId) return;
    try {
      const ch = supabase.channel(`eps-publisher-live-${publisherId}`);
      ch.subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          void ch
            .send({
              type: 'broadcast',
              event: 'publisher_refresh',
              payload: { publisherId, eventType, ts: Date.now() },
            })
            .finally(() => {
              setTimeout(() => {
                void supabase.removeChannel(ch);
              }, 300);
            });
        }
      });
    } catch {}
  }, []);

  const loginPublisher = useCallback(
    async (email: string, nic: string): Promise<{ success: boolean; error?: string }> => {
      const cleanEmail = sanitizeMobileAuthInput(email).replace(/\s+/g, '').toLowerCase();
      const rawPass = sanitizeMobileAuthInput(nic);
      const noSpacePass = rawPass.replace(/\s+/g, '');
      const passCandidates = Array.from(
        new Set([rawPass, noSpacePass, noSpacePass.toUpperCase(), noSpacePass.toLowerCase()].filter(Boolean))
      );

      if (!cleanEmail || passCandidates.length === 0) {
        return {
          success: false,
          error: 'Please enter both your Username and Password.',
        };
      }

      try {
        let matchedData: any = null;
        let lastErrMsg = '';

        for (const candidatePass of passCandidates) {
          const { data, error } = await supabase.rpc('verify_publisher_login', {
            p_email: cleanEmail,
            p_password: candidatePass,
          });
          if (!error && data?.success && data?.token) {
            matchedData = data;
            break;
          }
          lastErrMsg = data?.error || error?.message || lastErrMsg;
        }

        if (!matchedData) {
          return {
            success: false,
            error:
              lastErrMsg && !lastErrMsg.includes('හෝ')
                ? lastErrMsg
                : 'Invalid Username or Password. Please check your credentials and try again.',
          };
        }

        const token = String(matchedData.token);
        publisherTokenRef.current = token;
        savePersistedPublisher({ token, email: cleanEmail });
        setIsPublisherLoggedIn(true);
        setNotification('Signed in to the Publisher Portal successfully!');
        return { success: true };
      } catch (err: any) {
        return { success: false, error: err?.message || 'Publisher sign-in failed. Please try again.' };
      }
    },
    []
  );

  const logoutPublisher = useCallback(() => {
    publisherTokenRef.current = null;
    clearPersistedPublisher();
    setIsPublisherLoggedIn(false);
    setNotification('Signed out from Publisher Portal.');
  }, []);

  const fetchPublisherDashboard = useCallback(async (): Promise<PublisherDashboardPayload | null> => {
    const token = publisherTokenRef.current;
    if (!token) return null;
    try {
      const { data, error } = await supabase.rpc('get_publisher_dashboard', {
        p_token: token,
      });
      if (error || !data?.success) {
        const errCode = String(data?.error || error?.message || '');
        if (errCode.includes('SESSION_INVALID') || errCode.includes('SESSION_EXPIRED')) {
          publisherTokenRef.current = null;
          clearPersistedPublisher();
          setIsPublisherLoggedIn(false);
        }
        return null;
      }
      const p = data.publisher || {};
      const b = data.balances || {};
      return {
        publisher: {
          id: p.id,
          fullName: p.fullName || '',
          dateOfBirth: p.dateOfBirth || '',
          whatsapp: p.whatsapp || '',
          email: p.email || '',
          bankName: p.bankName || '',
          bankBranch: p.bankBranch || '',
          bankAccountHolder: p.bankAccountHolder || '',
          bankAccountNumber: p.bankAccountNumber || '',
          promoCode: p.promoCode || '',
          requestedPromoCode: p.requestedPromoCode || '',
          approvalStatus:
            p.approvalStatus === 'pending' || p.approvalStatus === 'rejected'
              ? p.approvalStatus
              : 'approved',
          discountType: p.discountType === 'fixed' ? 'fixed' : 'percentage',
          discountValue: Number(p.discountValue ?? 0),
          commissionType: p.commissionType === 'fixed' ? 'fixed' : 'percentage',
          commissionValue: Number(p.commissionValue ?? 0),
          payhereFeePercent: Number(p.payhereFeePercent ?? 4),
          commissionBase: p.commissionBase === 'paid_amount' ? 'paid_amount' : 'net_after_gateway',
          serviceFeeType: p.serviceFeeType === 'percentage' ? 'percentage' : 'fixed',
          serviceFeeValue: Number(p.serviceFeeValue ?? 0),
          transactionFeeType: p.transactionFeeType === 'percentage' ? 'percentage' : 'fixed',
          transactionFeeValue: Number(p.transactionFeeValue ?? 0),
          validFrom: p.validFrom || undefined,
          validUntil: p.validUntil || null,
          isLifetime: Boolean(p.isLifetime),
          allowedPackages: Array.isArray(p.allowedPackages) ? p.allowedPackages : [],
          channelUrl: p.channelUrl || '',
          notes: p.notes || '',
          isActive: Boolean(p.isActive),
          createdAt: p.createdAt || undefined,
        },
        balances: {
          mainBalance: Number(b.mainBalance ?? 0),
          pendingBalance: Number(b.pendingBalance ?? 0),
          completedTotal: Number(b.completedTotal ?? 0),
          thisMonthEarned: Number(b.thisMonthEarned ?? 0),
          totalReferrals: Number(b.totalReferrals ?? 0),
        },
        sales: Array.isArray(data.sales)
          ? data.sales.map((s: any) => ({
              id: s.id,
              studentName: s.studentName || 'Student',
              packageTier: s.packageTier,
              paymentMethod: s.paymentMethod,
              originalAmount: Number(s.originalAmount ?? 0),
              discountAmount: Number(s.discountAmount ?? 0),
              paidAmount: Number(s.paidAmount ?? 0),
              payhereFeePercent: Number(s.payhereFeePercent ?? 0),
              payhereFeeAmount: Number(s.payhereFeeAmount ?? 0),
              serviceFeeType: s.serviceFeeType === 'percentage' ? 'percentage' : 'fixed',
              serviceFeeValue: Number(s.serviceFeeValue ?? 0),
              serviceFeeAmount: Number(s.serviceFeeAmount ?? 0),
              transactionFeeType: s.transactionFeeType === 'percentage' ? 'percentage' : 'fixed',
              transactionFeeValue: Number(s.transactionFeeValue ?? 0),
              transactionFeeAmount: Number(s.transactionFeeAmount ?? 0),
              netAmount: Number(s.netAmount ?? 0),
              commissionType: s.commissionType || 'percentage',
              commissionValue: Number(s.commissionValue ?? 0),
              commissionAmount: Number(s.commissionAmount ?? 0),
              withdrawalId: s.withdrawalId || null,
              earnedAt: s.earnedAt,
            }))
          : [],
        withdrawals: Array.isArray(data.withdrawals)
          ? data.withdrawals.map((w: any) => ({
              id: w.id,
              publisherId: w.publisherId || p.id || '',
              publisherName: p.fullName || '',
              publisherEmail: p.email || '',
              publisherWhatsapp: p.whatsapp || '',
              promoCode: p.promoCode || '',
              amount: Number(w.amount ?? 0),
              commissionsCount: Number(w.commissionsCount ?? 0),
              status: w.status,
              bankName: w.bankName || '',
              bankBranch: w.bankBranch || '',
              bankAccountHolder: w.bankAccountHolder || '',
              bankAccountNumber: w.bankAccountNumber || '',
              bankReference: w.bankReference || null,
              adminNote: w.adminNote || null,
              requestedAt: w.requestedAt,
              acceptedAt: w.acceptedAt || null,
              checkingAt: w.checkingAt || null,
              pendingBankAt: w.pendingBankAt || null,
              completedAt: w.completedAt || null,
              commissions: Array.isArray(w.commissions)
                ? w.commissions.map((item: any) => ({
                    id: item.id,
                    orderId: item.orderId || undefined,
                    studentName: item.studentName || 'Student',
                    packageTier: item.packageTier,
                    paymentMethod: item.paymentMethod,
                    originalAmount: Number(item.originalAmount ?? 0),
                    discountAmount: Number(item.discountAmount ?? 0),
                    paidAmount: Number(item.paidAmount ?? 0),
                    payhereFeePercent: Number(item.payhereFeePercent ?? 0),
                    payhereFeeAmount: Number(item.payhereFeeAmount ?? 0),
                    serviceFeeType: item.serviceFeeType === 'percentage' ? 'percentage' : 'fixed',
                    serviceFeeValue: Number(item.serviceFeeValue ?? 0),
                    serviceFeeAmount: Number(item.serviceFeeAmount ?? 0),
                    transactionFeeType: item.transactionFeeType === 'percentage' ? 'percentage' : 'fixed',
                    transactionFeeValue: Number(item.transactionFeeValue ?? 0),
                    transactionFeeAmount: Number(item.transactionFeeAmount ?? 0),
                    netAmount: Number(item.netAmount ?? 0),
                    commissionType: item.commissionType || 'percentage',
                    commissionValue: Number(item.commissionValue ?? 0),
                    commissionAmount: Number(item.commissionAmount ?? 0),
                    earnedAt: item.earnedAt,
                  }))
                : [],
            }))
          : [],
        notifications: Array.isArray(data.notifications)
          ? data.notifications.map((n: any) => ({
              id: n.id,
              withdrawalId: n.withdrawalId || null,
              statusStep: n.statusStep || 'info',
              title: n.title,
              message: n.message,
              isRead: Boolean(n.isRead),
              createdAt: n.createdAt,
            }))
          : [],
      };
    } catch {
      return null;
    }
  }, []);

  const requestPublisherWithdrawal = useCallback(async () => {
    const token = publisherTokenRef.current;
    if (!token) {
      return { success: false, error: 'Please sign in again to your Publisher account.' };
    }
    try {
      const { data, error } = await supabase.rpc('request_publisher_withdrawal', {
        p_token: token,
      });
      if (error || !data?.success) {
        return {
          success: false,
          error: data?.error || error?.message || 'Failed to submit withdrawal request.',
        };
      }
      setNotification('Withdrawal request submitted! Your Main Balance has moved to Pending Payout.');
      return {
        success: true,
        withdrawalId: data.withdrawal_id,
        amount: Number(data.amount ?? 0),
      };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to submit withdrawal request.' };
    }
  }, []);

  const markPublisherNotificationsRead = useCallback(async () => {
    const token = publisherTokenRef.current;
    if (!token) return;
    await supabase.rpc('mark_publisher_notifications_read', { p_token: token });
  }, []);

  const fetchAdminPublishersAndWithdrawals = useCallback(async () => {
    const adminUsername = currentUserRef.current?.username || 'admin';
    try {
      const { data, error } = await supabase.rpc('admin_list_publishers_and_withdrawals', {
        p_admin_username: adminUsername,
      });
      if (error || !data?.success) {
        return {
          ok: false,
          publishers: [],
          withdrawals: [],
          error: data?.error || error?.message || 'Publisher දත්ත පූරණය අසාර්ථකයි.',
        };
      }
      const publishers: PublisherProfile[] = Array.isArray(data?.publishers)
        ? data.publishers.map((p: any) => ({
            id: p.id,
            fullName: p.fullName || '',
            dateOfBirth: p.dateOfBirth || '',
            nicNumber: p.nicNumber || '',
            whatsapp: p.whatsapp || '',
            email: p.email || '',
            bankName: p.bankName || '',
            bankBranch: p.bankBranch || '',
            bankAccountHolder: p.bankAccountHolder || '',
            bankAccountNumber: p.bankAccountNumber || '',
            promoCode: p.promoCode || '',
            requestedPromoCode: p.requestedPromoCode || '',
            approvalStatus:
              p.approvalStatus === 'pending' || p.approvalStatus === 'rejected'
                ? p.approvalStatus
                : 'approved',
            discountType: p.discountType === 'fixed' ? 'fixed' : 'percentage',
            discountValue: Number(p.discountValue ?? 0),
            commissionType: p.commissionType === 'fixed' ? 'fixed' : 'percentage',
            commissionValue: Number(p.commissionValue ?? 0),
            payhereFeePercent: Number(p.payhereFeePercent ?? 4),
            commissionBase: p.commissionBase === 'paid_amount' ? 'paid_amount' : 'net_after_gateway',
            serviceFeeType: p.serviceFeeType === 'percentage' ? 'percentage' : 'fixed',
            serviceFeeValue: Number(p.serviceFeeValue ?? 0),
            transactionFeeType: p.transactionFeeType === 'percentage' ? 'percentage' : 'fixed',
            transactionFeeValue: Number(p.transactionFeeValue ?? 0),
            validFrom: p.validFrom || undefined,
            validUntil: p.validUntil || null,
            isLifetime: Boolean(p.isLifetime),
            allowedPackages: Array.isArray(p.allowedPackages) ? p.allowedPackages : [],
            channelUrl: p.channelUrl || '',
            notes: p.notes || '',
            isActive: Boolean(p.isActive),
            createdAt: p.createdAt,
            mainBalance: Number(p.mainBalance ?? 0),
            pendingBalance: Number(p.pendingBalance ?? 0),
            completedTotal: Number(p.completedTotal ?? 0),
            totalReferrals: Number(p.totalReferrals ?? 0),
          }))
        : [];

      const withdrawals: PublisherWithdrawal[] = Array.isArray(data?.withdrawals)
        ? data.withdrawals.map((w: any) => ({
            id: w.id,
            publisherId: w.publisherId,
            publisherName: w.publisherName || '',
            publisherEmail: w.publisherEmail || '',
            publisherWhatsapp: w.publisherWhatsapp || '',
            promoCode: w.promoCode || '',
            amount: Number(w.amount ?? 0),
            commissionsCount: Number(w.commissionsCount ?? 0),
            status: w.status,
            bankName: w.bankName || '',
            bankBranch: w.bankBranch || '',
            bankAccountHolder: w.bankAccountHolder || '',
            bankAccountNumber: w.bankAccountNumber || '',
            bankReference: w.bankReference || null,
            adminNote: w.adminNote || null,
            requestedAt: w.requestedAt,
            acceptedAt: w.acceptedAt || null,
            checkingAt: w.checkingAt || null,
            pendingBankAt: w.pendingBankAt || null,
            completedAt: w.completedAt || null,
            updatedByAdmin: w.updatedByAdmin || null,
            commissions: Array.isArray(w.commissions)
              ? w.commissions.map((item: any) => ({
                  id: item.id,
                  orderId: item.orderId || undefined,
                  studentName: item.studentName || 'Student',
                  studentUsername: item.studentUsername || '',
                  packageTier: item.packageTier,
                  paymentMethod: item.paymentMethod,
                  originalAmount: Number(item.originalAmount ?? 0),
                  discountAmount: Number(item.discountAmount ?? 0),
                  paidAmount: Number(item.paidAmount ?? 0),
                  payhereFeePercent: Number(item.payhereFeePercent ?? 0),
                  payhereFeeAmount: Number(item.payhereFeeAmount ?? 0),
                  serviceFeeType: item.serviceFeeType === 'percentage' ? 'percentage' : 'fixed',
                  serviceFeeValue: Number(item.serviceFeeValue ?? 0),
                  serviceFeeAmount: Number(item.serviceFeeAmount ?? 0),
                  transactionFeeType: item.transactionFeeType === 'percentage' ? 'percentage' : 'fixed',
                  transactionFeeValue: Number(item.transactionFeeValue ?? 0),
                  transactionFeeAmount: Number(item.transactionFeeAmount ?? 0),
                  netAmount: Number(item.netAmount ?? 0),
                  commissionType: item.commissionType || 'percentage',
                  commissionValue: Number(item.commissionValue ?? 0),
                  commissionAmount: Number(item.commissionAmount ?? 0),
                  earnedAt: item.earnedAt,
                }))
              : [],
          }))
        : [];

      return { ok: true, publishers, withdrawals };
    } catch (err: any) {
      return { ok: false, publishers: [], withdrawals: [], error: err?.message || 'Fetch error' };
    }
  }, []);

  const saveAdminPublisher = useCallback(async (payload: any) => {
    const adminUsername = currentUserRef.current?.username || 'admin';
    try {
      const { data, error } = await supabase.rpc('admin_upsert_publisher', {
        p_admin_username: adminUsername,
        p_id: payload.id || null,
        p_full_name: payload.fullName,
        p_date_of_birth: payload.dateOfBirth || '',
        p_nic_number: payload.nicNumber || '',
        p_whatsapp: payload.whatsapp,
        p_email: payload.email,
        p_bank_name: payload.bankName || '',
        p_bank_branch: payload.bankBranch || '',
        p_bank_account_holder: payload.bankAccountHolder || '',
        p_bank_account_number: payload.bankAccountNumber || '',
        p_promo_code: payload.promoCode,
        p_discount_type: payload.discountType,
        p_discount_value: payload.discountValue,
        p_commission_type: payload.commissionType,
        p_commission_value: payload.commissionValue,
        p_payhere_fee_percent: payload.payhereFeePercent,
        p_commission_base: payload.commissionBase,
        p_service_fee_type: payload.serviceFeeType || 'fixed',
        p_service_fee_value: Number(payload.serviceFeeValue ?? 0),
        p_transaction_fee_type: payload.transactionFeeType || 'fixed',
        p_transaction_fee_value: Number(payload.transactionFeeValue ?? 0),
        p_is_lifetime: payload.isLifetime,
        p_valid_until: payload.isLifetime ? null : (payload.validUntil || null),
        p_allowed_packages: payload.allowedPackages,
        p_channel_url: payload.channelUrl || '',
        p_notes: payload.notes || '',
        p_is_active: payload.isActive,
        p_approval_status: payload.approvalStatus || 'approved',
      });
      if (error || !data?.success) {
        return { ok: false, error: data?.error || error?.message || 'Publisher save failed' };
      }
      broadcastPublisherLiveEvent(data.id, 'profile_saved');
      setNotification('Content Creator / Publisher සහ Promo Code ඩේටාබේස් එකේ සුරකින ලදී!');
      return {
        ok: true,
        publisherId: data.id,
        promoCode: data.promo_code,
      };
    } catch (err: any) {
      return { ok: false, error: err?.message || 'Save failed' };
    }
  }, [broadcastPublisherLiveEvent]);

  const registerPendingPublisher = useCallback(
    async (payload: {
      fullName: string;
      dateOfBirth?: string;
      nicNumber: string;
      whatsapp: string;
      email: string;
      bankName?: string;
      bankBranch?: string;
      bankAccountHolder?: string;
      bankAccountNumber?: string;
      channelUrl?: string;
      requestedPromoCode?: string;
      notes?: string;
    }): Promise<{ success: boolean; error?: string; id?: string; requestedPromoCode?: string }> => {
      try {
        const cleanEmail = sanitizeMobileAuthInput(payload.email).replace(/\s+/g, '').toLowerCase();
        const cleanNic = sanitizeMobileAuthInput(payload.nicNumber).replace(/\s+/g, '').toUpperCase();
        const cleanWa = sanitizeMobileAuthInput(payload.whatsapp);
        const { data, error } = await supabase.rpc('register_pending_publisher', {
          p_full_name: sanitizeMobileAuthInput(payload.fullName),
          p_date_of_birth: payload.dateOfBirth?.trim() || '',
          p_nic_number: cleanNic,
          p_whatsapp: cleanWa,
          p_email: cleanEmail,
          p_bank_name: payload.bankName?.trim() || '',
          p_bank_branch: payload.bankBranch?.trim() || '',
          p_bank_account_holder: payload.bankAccountHolder?.trim() || '',
          p_bank_account_number: payload.bankAccountNumber?.trim() || '',
          p_channel_url: payload.channelUrl?.trim() || '',
          p_requested_promo_code: payload.requestedPromoCode?.trim() || '',
          p_notes: payload.notes?.trim() || '',
        });
        if (error || !data?.success) {
          return {
            success: false,
            error: data?.error || error?.message || 'ලියාපදිංචි ඉල්ලීම යොමු කිරීම අසාර්ථකයි.',
          };
        }
        return {
          success: true,
          id: data.id,
          requestedPromoCode: data.requested_promo_code || '',
        };
      } catch (err: any) {
        return {
          success: false,
          error: err?.message || 'ලියාපදිංචි ඉල්ලීම යොමු කිරීම අසාර්ථකයි.',
        };
      }
    },
    []
  );

  const approvePendingPublisher = useCallback(
    async (payload: {
      publisherId: string;
      promoCode: string;
      discountType: PublisherValueType;
      discountValue: number;
      commissionType: PublisherValueType;
      commissionValue: number;
      payhereFeePercent: number;
      commissionBase: PublisherCommissionBase;
      serviceFeeType?: PublisherValueType;
      serviceFeeValue?: number;
      transactionFeeType?: PublisherValueType;
      transactionFeeValue?: number;
      isLifetime: boolean;
      validUntil?: string | null;
      allowedPackages: string[];
      notes?: string;
    }): Promise<{ ok: boolean; promoCode?: string; error?: string }> => {
      const adminUsername = currentUserRef.current?.username || 'admin';
      try {
        const { data, error } = await supabase.rpc('admin_approve_pending_publisher', {
          p_publisher_id: payload.publisherId,
          p_promo_code: payload.promoCode.trim().toUpperCase(),
          p_discount_type: payload.discountType,
          p_discount_value: payload.discountValue,
          p_commission_type: payload.commissionType,
          p_commission_value: payload.commissionValue,
          p_payhere_fee_percent: payload.payhereFeePercent,
          p_commission_base: payload.commissionBase,
          p_service_fee_type: payload.serviceFeeType || 'fixed',
          p_service_fee_value: Number(payload.serviceFeeValue ?? 0),
          p_transaction_fee_type: payload.transactionFeeType || 'fixed',
          p_transaction_fee_value: Number(payload.transactionFeeValue ?? 0),
          p_is_lifetime: payload.isLifetime,
          p_valid_until: payload.isLifetime ? null : (payload.validUntil || null),
          p_allowed_packages: payload.allowedPackages,
          p_notes: payload.notes || null,
          p_admin_username: adminUsername,
        });
        if (error || !data?.success) {
          return {
            ok: false,
            error: data?.error || error?.message || 'Creator අනුමත කිරීම අසාර්ථකයි.',
          };
        }
        broadcastPublisherLiveEvent(payload.publisherId, 'publisher_approved');
        setNotification(`Content Creator අනුමත කර Promo Code (${data.promo_code}) සක්‍රිය කරන ලදී!`);
        return { ok: true, promoCode: data.promo_code };
      } catch (err: any) {
        return { ok: false, error: err?.message || 'Creator අනුමත කිරීම අසාර්ථකයි.' };
      }
    },
    [broadcastPublisherLiveEvent]
  );

  const rejectPendingPublisher = useCallback(
    async (publisherId: string, reason?: string): Promise<boolean> => {
      const adminUsername = currentUserRef.current?.username || 'admin';
      const { data, error } = await supabase.rpc('admin_reject_pending_publisher', {
        p_publisher_id: publisherId,
        p_reason: reason || '',
        p_admin_username: adminUsername,
      });
      if (error || !data?.success) {
        setNotification(data?.error || error?.message || 'Creator ඉල්ලීම ප්‍රතික්ෂේප කිරීම අසාර්ථකයි.');
        return false;
      }
      broadcastPublisherLiveEvent(publisherId, 'publisher_rejected');
      setNotification('Pending Creator ඉල්ලීම ප්‍රතික්ෂේප කරන ලදී.');
      return true;
    },
    [broadcastPublisherLiveEvent]
  );

  const deleteAdminPublisher = useCallback(async (id: string): Promise<boolean> => {
    const adminUsername = currentUserRef.current?.username || 'admin';
    const { data, error } = await supabase.rpc('admin_delete_publisher', {
      p_publisher_id: id,
      p_admin_username: adminUsername,
    });
    if (error || !data?.success) {
      setNotification(data?.error || error?.message || 'Publisher ඉවත් කිරීම අසාර්ථකයි.');
      return false;
    }
    broadcastPublisherLiveEvent(id, 'publisher_deleted');
    setNotification('Content Creator / Publisher ඉවත් කරන ලදී.');
    return true;
  }, [broadcastPublisherLiveEvent]);

  const updateAdminWithdrawalStatus = useCallback(
    async (
      withdrawalId: string,
      status: PublisherWithdrawalStatus,
      bankReference?: string,
      adminNote?: string
    ): Promise<{ ok: boolean; error?: string }> => {
      const adminUsername = currentUserRef.current?.username || 'admin';
      const { data, error } = await supabase.rpc('admin_update_withdrawal_status', {
        p_withdrawal_id: withdrawalId,
        p_status: status,
        p_bank_reference: bankReference || null,
        p_admin_note: adminNote || null,
        p_admin_username: adminUsername,
      });
      if (error || !data?.success) {
        return { ok: false, error: data?.error || error?.message || 'Status update failed' };
      }
      if (data?.publisher_id) {
        broadcastPublisherLiveEvent(String(data.publisher_id), `withdrawal_${status}`);
      }
      setNotification('Withdrawal තත්ත්වය යාවත්කාලීන කර Publisher වෙත Notification යවන ලදී.');
      return { ok: true };
    },
    [broadcastPublisherLiveEvent]
  );

  // ==================== LECTURER (TEACHER) PORTAL & VIDEO MARKETPLACE ACTIONS ====================
  const persistLecturerStore = useCallback(async (nextSnap: LecturerPortalStoreSnapshot) => {
    const stamped: LecturerPortalStoreSnapshot = {
      ...nextSnap,
      updatedAt: new Date().toISOString(),
    };
    setLecturerStore(stamped);
    lecturerStoreRef.current = stamped;
    try {
      localStorage.setItem(LECTURER_LOCAL_STORAGE_KEY, JSON.stringify(stamped));
    } catch {}

    try {
      await supabase.from('notification_ads').upsert({
        id: LECTURER_STORE_RECORD_ID,
        title: 'EPS Lecturer Portal Store',
        message: JSON.stringify(stamped),
        image_url: null,
        action_text: 'Lecturer Portal',
        action_url: '/lecturer',
        target_placement: 'all',
        type: 'info',
        is_active: false,
      });
    } catch {}

    try {
      const ch = supabase.channel('eps-live-db-sync');
      void ch.send({
        type: 'broadcast',
        event: 'lecturer_sync',
        payload: { snapshot: stamped },
      });
    } catch {}
  }, []);

  const loginLecturer = useCallback(
    async (email: string, nic: string): Promise<{ success: boolean; error?: string }> => {
      const cleanEmail = sanitizeMobileAuthInput(email).replace(/\s+/g, '').toLowerCase();
      const rawPass = sanitizeMobileAuthInput(nic);
      const noSpacePass = rawPass.replace(/\s+/g, '').toUpperCase();
      if (!cleanEmail || !noSpacePass) {
        return { success: false, error: 'Please enter both your Username and Password.' };
      }

      const localMatch = lecturerStoreRef.current.lecturers.find(
        (l) => l.email.trim().toLowerCase() === cleanEmail
      );

      let matchedLecturer: LecturerProfile | undefined = undefined;
      if (localMatch) {
        const storedNic = (localMatch.nicNumber || '').replace(/\s+/g, '').toUpperCase();
        if (storedNic === noSpacePass || (localMatch.nicNumber || '').trim() === rawPass.trim()) {
          matchedLecturer = localMatch;
        }
      }

      if (!matchedLecturer) {
        try {
          const { data } = await supabase.rpc('verify_lecturer_login', {
            p_email: cleanEmail,
            p_password: noSpacePass,
          });
          if (data?.success && data?.lecturer?.id) {
            const lec = data.lecturer;
            matchedLecturer = {
              id: String(lec.id),
              fullName: String(lec.fullName || ''),
              photoUrl: lec.photoUrl || undefined,
              whatsapp: String(lec.whatsapp || ''),
              email: String(lec.email || cleanEmail),
              bio: lec.bio || undefined,
              bankName: String(lec.bankName || ''),
              bankBranch: String(lec.bankBranch || ''),
              bankAccountHolder: String(lec.bankAccountHolder || ''),
              bankAccountNumber: String(lec.bankAccountNumber || ''),
              commissionPercent: Number(lec.commissionPercent ?? 70),
              isActive: Boolean(lec.isActive),
              approvalStatus: (lec.approvalStatus as any) || 'approved',
              createdAt: String(lec.createdAt || new Date().toISOString()),
            };
          }
        } catch {}
      }

      if (!matchedLecturer) {
        return {
          success: false,
          error: 'Invalid Username or Password. Please check your credentials and try again.',
        };
      }
      if (matchedLecturer.approvalStatus === 'pending') {
        return {
          success: false,
          error: 'Your lecturer account is currently pending Admin approval.',
        };
      }
      if (matchedLecturer.approvalStatus === 'rejected' || !matchedLecturer.isActive) {
        return {
          success: false,
          error: 'This lecturer account has been deactivated. Please contact the Administrator.',
        };
      }

      setLoggedInLecturerId(matchedLecturer.id);
      try {
        localStorage.setItem(
          LECTURER_SESSION_STORAGE_KEY,
          JSON.stringify({ lecturerId: matchedLecturer.id, email: matchedLecturer.email })
        );
      } catch {}
      setNotification(`Welcome back, ${matchedLecturer.fullName}!`);
      return { success: true };
    },
    []
  );

  const logoutLecturer = useCallback(() => {
    setLoggedInLecturerId(null);
    try {
      localStorage.removeItem(LECTURER_SESSION_STORAGE_KEY);
    } catch {}
    setNotification('Signed out from the Lecturer Portal.');
  }, []);

  const registerLecturer = useCallback(
    async (payload: {
      fullName: string;
      nicNumber: string;
      whatsapp: string;
      email: string;
      photoUrl?: string;
      bio?: string;
      bankName: string;
      bankBranch: string;
      bankAccountHolder: string;
      bankAccountNumber: string;
    }): Promise<{ success: boolean; error?: string; id?: string }> => {
      const cleanEmail = sanitizeMobileAuthInput(payload.email).replace(/\s+/g, '').toLowerCase();
      const cleanNic = sanitizeMobileAuthInput(payload.nicNumber).replace(/\s+/g, '').toUpperCase();
      if (!cleanEmail || !cleanNic || !payload.fullName.trim()) {
        return { success: false, error: 'Full Name, Email, and NIC Number are required.' };
      }
      const dup = lecturerStoreRef.current.lecturers.some(
        (l) => l.email.trim().toLowerCase() === cleanEmail
      );
      if (dup) {
        return { success: false, error: 'A lecturer account is already registered with this email address.' };
      }

      const newLec: LecturerProfile = {
        id: `lec_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        fullName: payload.fullName.trim(),
        photoUrl: payload.photoUrl?.trim() || undefined,
        nicNumber: cleanNic,
        whatsapp: payload.whatsapp.trim(),
        email: cleanEmail,
        bio: payload.bio?.trim() || undefined,
        bankName: payload.bankName.trim(),
        bankBranch: payload.bankBranch.trim(),
        bankAccountHolder: payload.bankAccountHolder.trim(),
        bankAccountNumber: payload.bankAccountNumber.trim(),
        commissionPercent: 70,
        isActive: false,
        approvalStatus: 'pending',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      const nextSnap: LecturerPortalStoreSnapshot = {
        ...lecturerStoreRef.current,
        lecturers: [newLec, ...lecturerStoreRef.current.lecturers],
      };
      await persistLecturerStore(nextSnap);

      if (hasDedicatedLecturerTablesRef.current) {
        void supabase.from('lecturers').upsert({
          id: newLec.id,
          full_name: newLec.fullName,
          photo_url: newLec.photoUrl || null,
          nic_number: newLec.nicNumber || '',
          whatsapp: newLec.whatsapp,
          email: newLec.email,
          bio: newLec.bio || null,
          bank_name: newLec.bankName,
          bank_branch: newLec.bankBranch,
          bank_account_holder: newLec.bankAccountHolder,
          bank_account_number: newLec.bankAccountNumber,
          commission_percent: newLec.commissionPercent,
          is_active: newLec.isActive,
          approval_status: newLec.approvalStatus,
        });
      }

      setNotification('Lecturer registration request submitted for Admin review.');
      return { success: true, id: newLec.id };
    },
    [persistLecturerStore]
  );

  const fetchLecturerDashboard = useCallback(
    (explicitId?: string): LecturerDashboardPayload | null => {
      const targetId = explicitId || loggedInLecturerId;
      if (!targetId) return null;
      const snap = lecturerStore;
      const lec = snap.lecturers.find((l) => l.id === targetId);
      if (!lec) return null;

      const courses = snap.courses.filter((c) => c.lecturerId === lec.id);
      const sales = snap.sales
        .filter((s) => s.lecturerId === lec.id)
        .sort((a, b) => new Date(b.purchasedAt).getTime() - new Date(a.purchasedAt).getTime());
      const withdrawals = snap.withdrawals
        .filter((w) => w.lecturerId === lec.id)
        .sort((a, b) => new Date(b.requestedAt).getTime() - new Date(a.requestedAt).getTime());
      const notifications = snap.notifications
        .filter((n) => n.lecturerId === lec.id)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

      const approvedSales = sales.filter((s) => s.status === 'approved');
      const unwithdrawnApproved = approvedSales.filter((s) => !s.withdrawalId);
      const mainBalance = roundLkr(
        unwithdrawnApproved.reduce((acc, s) => acc + Number(s.lecturerEarningAmount || 0), 0)
      );
      const pendingBalance = roundLkr(
        withdrawals
          .filter((w) => w.status !== 'completed')
          .reduce((acc, w) => acc + Number(w.grossAmount || 0), 0)
      );
      const completedTotal = roundLkr(
        withdrawals
          .filter((w) => w.status === 'completed')
          .reduce((acc, w) => acc + Number(w.netPayoutAmount || 0), 0)
      );

      const now = new Date();
      const thisMonthPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      const thisMonthEarned = roundLkr(
        approvedSales
          .filter((s) => (s.purchasedAt || '').startsWith(thisMonthPrefix))
          .reduce((acc, s) => acc + Number(s.lecturerEarningAmount || 0), 0)
      );

      const projected = computeLecturerWithdrawalFees(mainBalance, snap.payoutSettings);

      return {
        lecturer: lec,
        payoutSettings: snap.payoutSettings,
        balances: {
          mainBalance,
          pendingBalance,
          completedTotal,
          thisMonthEarned,
          totalSalesCount: approvedSales.length,
          projectedServiceFee: projected.serviceFeeAmount,
          projectedTaxFee: projected.taxAmount,
          projectedNetPayout: projected.netPayoutAmount,
        },
        courses,
        sales,
        withdrawals,
        notifications,
      };
    },
    [lecturerStore, loggedInLecturerId]
  );

  const saveAdminLecturer = useCallback(
    async (
      payload: Omit<LecturerProfile, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
    ): Promise<{ ok: boolean; lecturer?: LecturerProfile; error?: string }> => {
      const cleanEmail = sanitizeMobileAuthInput(payload.email).replace(/\s+/g, '').toLowerCase();
      if (!cleanEmail || !payload.fullName.trim()) {
        return { ok: false, error: 'ගුරුවරයාගේ සම්පූර්ණ නම සහ Email අනිවාර්ය වේ.' };
      }

      const existing = payload.id
        ? lecturerStoreRef.current.lecturers.find((l) => l.id === payload.id)
        : undefined;

      const duplicate = lecturerStoreRef.current.lecturers.find(
        (l) => l.email.trim().toLowerCase() === cleanEmail && l.id !== payload.id
      );
      if (duplicate) {
        return { ok: false, error: 'මෙම Email ලිපිනය වෙනත් ගුරුවරයෙකු භාවිතා කරයි.' };
      }

      const cleanNic = payload.nicNumber
        ? sanitizeMobileAuthInput(payload.nicNumber).replace(/\s+/g, '').toUpperCase()
        : existing?.nicNumber || '';

      const saved: LecturerProfile = {
        id: existing?.id || `lec_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        fullName: payload.fullName.trim(),
        photoUrl: payload.photoUrl?.trim() || undefined,
        nicNumber: cleanNic,
        whatsapp: payload.whatsapp.trim(),
        email: cleanEmail,
        bio: payload.bio?.trim() || undefined,
        bankName: payload.bankName.trim(),
        bankBranch: payload.bankBranch.trim(),
        bankAccountHolder: payload.bankAccountHolder.trim(),
        bankAccountNumber: payload.bankAccountNumber.trim(),
        commissionPercent: Math.max(1, Math.min(100, Number(payload.commissionPercent ?? 70))),
        isActive: Boolean(payload.isActive),
        approvalStatus: payload.approvalStatus || 'approved',
        createdAt: existing?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      const nextLecturers = existing
        ? lecturerStoreRef.current.lecturers.map((l) => (l.id === saved.id ? saved : l))
        : [saved, ...lecturerStoreRef.current.lecturers];

      await persistLecturerStore({
        ...lecturerStoreRef.current,
        lecturers: nextLecturers,
      });

      if (hasDedicatedLecturerTablesRef.current) {
        void supabase.from('lecturers').upsert({
          id: saved.id,
          full_name: saved.fullName,
          photo_url: saved.photoUrl || null,
          nic_number: saved.nicNumber || '',
          whatsapp: saved.whatsapp,
          email: saved.email,
          bio: saved.bio || null,
          bank_name: saved.bankName,
          bank_branch: saved.bankBranch,
          bank_account_holder: saved.bankAccountHolder,
          bank_account_number: saved.bankAccountNumber,
          commission_percent: saved.commissionPercent,
          is_active: saved.isActive,
          approval_status: saved.approvalStatus,
        });
      }

      setNotification(
        existing
          ? `${saved.fullName} ගුරුවරයාගේ තොරතුරු සජීවීව යාවත්කාලීන කරන ලදී!`
          : `නව ගුරුවරයා (${saved.fullName}) සාර්ථකව එක් කරන ලදී!`
      );
      return { ok: true, lecturer: saved };
    },
    [persistLecturerStore]
  );

  const deleteAdminLecturer = useCallback(
    async (id: string): Promise<boolean> => {
      const nextSnap: LecturerPortalStoreSnapshot = {
        ...lecturerStoreRef.current,
        lecturers: lecturerStoreRef.current.lecturers.filter((l) => l.id !== id),
        courses: lecturerStoreRef.current.courses.filter((c) => c.lecturerId !== id),
      };
      await persistLecturerStore(nextSnap);
      if (hasDedicatedLecturerTablesRef.current) {
        void supabase.from('lecturers').delete().eq('id', id);
      }
      setNotification('ගුරුවරයා ඉවත් කරන ලදී.');
      return true;
    },
    [persistLecturerStore]
  );

  const saveAdminLecturerCourse = useCallback(
    async (
      payload: Omit<LecturerCoursePackage, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
    ): Promise<{ ok: boolean; course?: LecturerCoursePackage; error?: string }> => {
      if (!payload.lecturerId || !payload.title.trim()) {
        return { ok: false, error: 'කරුණාකර ගුරුවරයෙකු සහ පාඨමාලා නාමය තෝරන්න.' };
      }

      const existing = payload.id
        ? lecturerStoreRef.current.courses.find((c) => c.id === payload.id)
        : undefined;
      const courseId = existing?.id || `lc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

      const normalizedLessons = (payload.lessons || [])
        .map((l, idx) => ({
          ...l,
          id: l.id || `ll_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
          courseId,
          lessonNumber: Number(l.lessonNumber ?? idx + 1),
          title: l.title.trim(),
          youtubeUrl: l.youtubeUrl.trim(),
          price: Math.max(0, Number(l.price ?? 0)),
          isActive: l.isActive !== false,
        }))
        .sort((a, b) => a.lessonNumber - b.lessonNumber);

      const savedCourse: LecturerCoursePackage = {
        id: courseId,
        lecturerId: payload.lecturerId,
        title: payload.title.trim(),
        koreanTitle: payload.koreanTitle?.trim() || undefined,
        descriptionSinhala: payload.descriptionSinhala.trim(),
        thumbnailUrl: payload.thumbnailUrl?.trim() || undefined,
        packagePrice: Math.max(0, Number(payload.packagePrice ?? 0)),
        youtubePlaylistUrl: payload.youtubePlaylistUrl?.trim() || undefined,
        payhereUrl: payload.payhereUrl?.trim() || undefined,
        payhereCode: payload.payhereCode?.trim() || undefined,
        allowSingleLessonPurchase: Boolean(payload.allowSingleLessonPurchase),
        isActive: Boolean(payload.isActive),
        lessons: normalizedLessons,
        createdAt: existing?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      const nextCourses = existing
        ? lecturerStoreRef.current.courses.map((c) => (c.id === savedCourse.id ? savedCourse : c))
        : [savedCourse, ...lecturerStoreRef.current.courses];

      await persistLecturerStore({
        ...lecturerStoreRef.current,
        courses: nextCourses,
      });

      if (hasDedicatedLecturerTablesRef.current) {
        void supabase.from('lecturer_courses').upsert({
          id: savedCourse.id,
          lecturer_id: savedCourse.lecturerId,
          title: savedCourse.title,
          korean_title: savedCourse.koreanTitle || null,
          description_sinhala: savedCourse.descriptionSinhala,
          thumbnail_url: savedCourse.thumbnailUrl || null,
          package_price: savedCourse.packagePrice,
          youtube_playlist_url: savedCourse.youtubePlaylistUrl || null,
          payhere_url: savedCourse.payhereUrl || null,
          payhere_code: savedCourse.payhereCode || null,
          allow_single_lesson_purchase: savedCourse.allowSingleLessonPurchase,
          is_active: savedCourse.isActive,
        });
        void supabase.from('lecturer_course_lessons').delete().eq('course_id', savedCourse.id).then(() => {
          if (savedCourse.lessons.length > 0) {
            void supabase.from('lecturer_course_lessons').insert(
              savedCourse.lessons.map((l) => ({
                id: l.id,
                course_id: savedCourse.id,
                lesson_number: l.lessonNumber,
                title: l.title,
                description: l.description || null,
                youtube_url: l.youtubeUrl,
                price: l.price,
                duration_text: l.durationText || null,
                payhere_url: l.payhereUrl || null,
                payhere_code: l.payhereCode || null,
                is_free_preview: Boolean(l.isFreePreview),
                is_active: l.isActive,
              }))
            );
          }
        });
      }

      setNotification('ගුරුවරයාගේ වීඩියෝ පාඨමාලාව සහ පාඩම් සජීවීව සුරකින ලදී!');
      return { ok: true, course: savedCourse };
    },
    [persistLecturerStore]
  );

  const deleteAdminLecturerCourse = useCallback(
    async (id: string): Promise<boolean> => {
      await persistLecturerStore({
        ...lecturerStoreRef.current,
        courses: lecturerStoreRef.current.courses.filter((c) => c.id !== id),
      });
      if (hasDedicatedLecturerTablesRef.current) {
        void supabase.from('lecturer_courses').delete().eq('id', id);
      }
      setNotification('ගුරුවරයාගේ පාඨමාලාව ඉවත් කරන ලදී.');
      return true;
    },
    [persistLecturerStore]
  );

  const saveAdminLecturerPayoutSettings = useCallback(
    async (settings: Omit<LecturerPayoutSettings, 'updatedAt'>): Promise<boolean> => {
      const nextSettings: LecturerPayoutSettings = {
        payhereFeePercent: Math.max(0, Math.min(25, Number(settings.payhereFeePercent ?? 4))),
        serviceFeeType: settings.serviceFeeType === 'percentage' ? 'percentage' : 'fixed',
        serviceFeeValue: Math.max(0, Number(settings.serviceFeeValue ?? 0)),
        taxType: settings.taxType === 'percentage' ? 'percentage' : 'fixed',
        taxValue: Math.max(0, Number(settings.taxValue ?? 0)),
        updatedAt: new Date().toISOString(),
      };
      await persistLecturerStore({
        ...lecturerStoreRef.current,
        payoutSettings: nextSettings,
      });
      if (hasDedicatedLecturerTablesRef.current) {
        void supabase.from('lecturer_payout_settings').upsert({
          id: 'default',
          payhere_fee_percent: nextSettings.payhereFeePercent,
          service_fee_type: nextSettings.serviceFeeType,
          service_fee_value: nextSettings.serviceFeeValue,
          tax_type: nextSettings.taxType,
          tax_value: nextSettings.taxValue,
          updated_at: nextSettings.updatedAt,
        });
      }
      setNotification('ගුරු සේවා ගාස්තු, PayHere 4% හා බදු සැකසුම් සුරකින ලදී!');
      return true;
    },
    [persistLecturerStore]
  );

  const requestLecturerWithdrawal = useCallback(async (): Promise<{
    success: boolean;
    error?: string;
    withdrawalId?: string;
    netPayoutAmount?: number;
  }> => {
    const lecturerId = loggedInLecturerId;
    if (!lecturerId) {
      return { success: false, error: 'Please sign in to the Lecturer Portal first.' };
    }
    const snap = lecturerStoreRef.current;
    const lec = snap.lecturers.find((l) => l.id === lecturerId);
    if (!lec) {
      return { success: false, error: 'Lecturer account not found.' };
    }

    const eligibleSales = snap.sales.filter(
      (s) => s.lecturerId === lecturerId && s.status === 'approved' && !s.withdrawalId
    );
    const grossAmount = roundLkr(
      eligibleSales.reduce((acc, s) => acc + Number(s.lecturerEarningAmount || 0), 0)
    );
    if (grossAmount <= 0 || eligibleSales.length === 0) {
      return { success: false, error: 'No available Main Balance to withdraw.' };
    }

    const fees = computeLecturerWithdrawalFees(grossAmount, snap.payoutSettings);
    const withdrawalId = `lw_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const nowIso = new Date().toISOString();

    const newWithdrawal: LecturerWithdrawal = {
      id: withdrawalId,
      lecturerId: lec.id,
      lecturerName: lec.fullName,
      lecturerEmail: lec.email,
      lecturerWhatsapp: lec.whatsapp,
      grossAmount: fees.grossAmount,
      serviceFeeAmount: fees.serviceFeeAmount,
      taxAmount: fees.taxAmount,
      netPayoutAmount: fees.netPayoutAmount,
      salesCount: eligibleSales.length,
      status: 'requested',
      bankName: lec.bankName,
      bankBranch: lec.bankBranch,
      bankAccountHolder: lec.bankAccountHolder,
      bankAccountNumber: lec.bankAccountNumber,
      requestedAt: nowIso,
    };

    const eligibleIds = new Set(eligibleSales.map((s) => s.id));
    const nextSales = snap.sales.map((s) =>
      eligibleIds.has(s.id) ? { ...s, withdrawalId } : s
    );
    const notif: LecturerNotification = {
      id: `ln_${Date.now()}`,
      lecturerId: lec.id,
      withdrawalId,
      statusStep: 'requested',
      title: 'Withdrawal Request Submitted',
      message: `Your withdrawal request for net LKR ${fees.netPayoutAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })} (Gross LKR ${fees.grossAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })} - Service LKR ${fees.serviceFeeAmount.toFixed(2)} - Tax LKR ${fees.taxAmount.toFixed(2)}) has been submitted to Admin.`,
      isRead: false,
      createdAt: nowIso,
    };

    await persistLecturerStore({
      ...snap,
      sales: nextSales,
      withdrawals: [newWithdrawal, ...snap.withdrawals],
      notifications: [notif, ...snap.notifications],
    });

    if (hasDedicatedLecturerTablesRef.current) {
      void supabase.from('lecturer_withdrawals').insert({
        id: newWithdrawal.id,
        lecturer_id: newWithdrawal.lecturerId,
        lecturer_name: newWithdrawal.lecturerName,
        lecturer_email: newWithdrawal.lecturerEmail,
        lecturer_whatsapp: newWithdrawal.lecturerWhatsapp,
        gross_amount: newWithdrawal.grossAmount,
        service_fee_amount: newWithdrawal.serviceFeeAmount,
        tax_amount: newWithdrawal.taxAmount,
        net_payout_amount: newWithdrawal.netPayoutAmount,
        sales_count: newWithdrawal.salesCount,
        status: newWithdrawal.status,
        bank_name: newWithdrawal.bankName,
        bank_branch: newWithdrawal.bankBranch,
        bank_account_holder: newWithdrawal.bankAccountHolder,
        bank_account_number: newWithdrawal.bankAccountNumber,
        requested_at: newWithdrawal.requestedAt,
      });
      void supabase
        .from('lecturer_sales')
        .update({ withdrawal_id: withdrawalId })
        .in('id', Array.from(eligibleIds));
    }

    setNotification('Withdrawal request submitted to Admin!');
    return { success: true, withdrawalId, netPayoutAmount: fees.netPayoutAmount };
  }, [loggedInLecturerId, persistLecturerStore]);

  const advanceAdminLecturerWithdrawal = useCallback(
    async (
      withdrawalId: string,
      status: LecturerWithdrawalStatus,
      bankReference?: string,
      adminNote?: string
    ): Promise<{ ok: boolean; error?: string }> => {
      const snap = lecturerStoreRef.current;
      const target = snap.withdrawals.find((w) => w.id === withdrawalId);
      if (!target) return { ok: false, error: 'Withdrawal record not found' };

      const nowIso = new Date().toISOString();
      const updated: LecturerWithdrawal = {
        ...target,
        status,
        bankReference: bankReference !== undefined ? bankReference : target.bankReference,
        adminNote: adminNote !== undefined ? adminNote : target.adminNote,
        acceptedAt: status === 'accepted' ? target.acceptedAt || nowIso : target.acceptedAt,
        checkingAt: status === 'checking' ? target.checkingAt || nowIso : target.checkingAt,
        pendingBankAt: status === 'pending_bank' ? target.pendingBankAt || nowIso : target.pendingBankAt,
        completedAt: status === 'completed' ? nowIso : target.completedAt,
      };

      const statusMessages: Record<LecturerWithdrawalStatus, { title: string; msg: string }> = {
        requested: { title: 'Withdrawal Requested', msg: 'Your withdrawal request has been received.' },
        accepted: { title: 'Request Accepted by Admin', msg: 'Admin has accepted your withdrawal request.' },
        checking: { title: 'Verifying Sales & Ledger', msg: 'Your sales records and ledger balances are currently being verified.' },
        pending_bank: { title: 'Queued for Bank Transfer', msg: 'Your payout has been queued for bank transfer.' },
        completed: {
          title: 'Payout Completed',
          msg: `LKR ${updated.netPayoutAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })} has been transferred to your bank account.${updated.bankReference ? ` (Ref: ${updated.bankReference})` : ''}`,
        },
      };

      const notif: LecturerNotification = {
        id: `ln_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        lecturerId: updated.lecturerId,
        withdrawalId: updated.id,
        statusStep: status,
        title: statusMessages[status].title,
        message: statusMessages[status].msg,
        isRead: false,
        createdAt: nowIso,
      };

      await persistLecturerStore({
        ...snap,
        withdrawals: snap.withdrawals.map((w) => (w.id === withdrawalId ? updated : w)),
        notifications: [notif, ...snap.notifications],
      });

      if (hasDedicatedLecturerTablesRef.current) {
        void supabase
          .from('lecturer_withdrawals')
          .update({
            status: updated.status,
            bank_reference: updated.bankReference || null,
            admin_note: updated.adminNote || null,
            accepted_at: updated.acceptedAt || null,
            checking_at: updated.checkingAt || null,
            pending_bank_at: updated.pendingBankAt || null,
            completed_at: updated.completedAt || null,
          })
          .eq('id', updated.id);
      }

      setNotification(`Lecturer withdrawal status updated to "${status}".`);
      return { ok: true };
    },
    [persistLecturerStore]
  );

  const markLecturerNotificationsRead = useCallback(
    async (explicitId?: string) => {
      const targetId = explicitId || loggedInLecturerId;
      if (!targetId) return;
      const snap = lecturerStoreRef.current;
      const hasUnread = snap.notifications.some((n) => n.lecturerId === targetId && !n.isRead);
      if (!hasUnread) return;
      await persistLecturerStore({
        ...snap,
        notifications: snap.notifications.map((n) =>
          n.lecturerId === targetId ? { ...n, isRead: true } : n
        ),
      });
    },
    [loggedInLecturerId, persistLecturerStore]
  );

  const grantLocalStudentCourseAccess = useCallback((courseId: string, lessonId?: string) => {
    const key = lessonId ? `${courseId}::${lessonId}` : `${courseId}::ALL`;
    setStudentLecturerUnlocks((prev) => {
      if (prev.includes(key)) return prev;
      const next = [...prev, key];
      try {
        localStorage.setItem(STUDENT_LECTURER_UNLOCKS_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  }, []);

  const hasLecturerItemAccess = useCallback(
    (courseId: string, lessonId?: string): boolean => {
      if (currentUser?.role === 'admin') return true;
      const allKey = `${courseId}::ALL`;
      const lessonKey = lessonId ? `${courseId}::${lessonId}` : '';
      if (studentLecturerUnlocks.includes(allKey)) return true;
      if (lessonKey && studentLecturerUnlocks.includes(lessonKey)) return true;

      const userId = currentUser?.id;
      const userEmail = currentUser?.email?.trim().toLowerCase();
      if (!userId && !userEmail) return false;

      return lecturerStore.sales.some((s) => {
        if (s.status !== 'approved' || s.courseId !== courseId) return false;
        const ownerMatch =
          (userId && s.studentUserId === userId) ||
          (userEmail && (s.studentEmail || '').trim().toLowerCase() === userEmail);
        if (!ownerMatch) return false;
        if (s.purchaseScope === 'full_package') return true;
        return Boolean(lessonId && s.lessonId === lessonId);
      });
    },
    [currentUser?.email, currentUser?.id, currentUser?.role, lecturerStore.sales, studentLecturerUnlocks]
  );

  const submitLecturerCourseOrder = useCallback(
    async (payload: {
      courseId: string;
      lessonId?: string;
      purchaseScope: 'full_package' | 'single_lesson';
      studentName: string;
      studentWhatsapp: string;
      studentEmail: string;
      paymentMethod: 'payhere' | 'bank' | 'qr';
      transactionId: string;
      slipUrl?: string;
      slipRawFile?: File | null;
    }): Promise<{ success: boolean; sale?: LecturerSaleRecord; error?: string }> => {
      const snap = lecturerStoreRef.current;
      const course = snap.courses.find((c) => c.id === payload.courseId);
      if (!course) {
        return { success: false, error: 'තෝරාගත් පාඨමාලාව හමු නොවීය.' };
      }
      const lecturer = snap.lecturers.find((l) => l.id === course.lecturerId);
      if (!lecturer) {
        return { success: false, error: 'පාඨමාලා ගුරුවරයා හමු නොවීය.' };
      }

      const lesson =
        payload.purchaseScope === 'single_lesson' && payload.lessonId
          ? course.lessons.find((l) => l.id === payload.lessonId)
          : undefined;

      if (payload.purchaseScope === 'single_lesson' && !lesson) {
        return { success: false, error: 'තෝරාගත් පාඩම හමු නොවීය.' };
      }

      const grossAmount =
        payload.purchaseScope === 'single_lesson' && lesson
          ? Number(lesson.price || 0)
          : Number(course.packagePrice || 0);

      const breakdown = computeLecturerSaleBreakdown({
        grossAmount,
        paymentMethod: payload.paymentMethod,
        payhereFeePercent: snap.payoutSettings.payhereFeePercent,
        commissionPercent: lecturer.commissionPercent,
      });

      const saleId = `ls_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const orderId = `LCO-${Date.now().toString().slice(-6)}`;

      let uploadedSlipUrl = payload.slipUrl;
      if (payload.slipRawFile) {
        try {
          const ext = payload.slipRawFile.name.split('.').pop() || 'png';
          const path = `lecturer-slips/${saleId}.${ext}`;
          const { error: upErr } = await supabase.storage
            .from('payment-slips')
            .upload(path, payload.slipRawFile, { upsert: true });
          if (!upErr) {
            const { data: pubData } = supabase.storage.from('payment-slips').getPublicUrl(path);
            if (pubData?.publicUrl) uploadedSlipUrl = pubData.publicUrl;
          }
        } catch {}
      }

      const nowIso = new Date().toISOString();

      const newSale: LecturerSaleRecord = {
        id: saleId,
        orderId,
        lecturerId: lecturer.id,
        courseId: course.id,
        courseTitle: course.title,
        lessonId: lesson?.id,
        lessonTitle: lesson ? `#${String(lesson.lessonNumber).padStart(2, '0')} ${lesson.title}` : undefined,
        purchaseScope: payload.purchaseScope,
        studentUserId: currentUserRef.current?.id,
        studentName: payload.studentName.trim(),
        studentWhatsapp: payload.studentWhatsapp.trim(),
        studentEmail: payload.studentEmail.trim(),
        paymentMethod: payload.paymentMethod,
        grossAmount: breakdown.grossAmount,
        payhereFeePercent: breakdown.payhereFeePercent,
        payhereFeeAmount: breakdown.payhereFeeAmount,
        netAfterGateway: breakdown.netAfterGateway,
        commissionPercent: breakdown.commissionPercent,
        lecturerEarningAmount: breakdown.lecturerEarningAmount,
        status: 'pending',
        slipUrl: uploadedSlipUrl,
        transactionId: payload.transactionId.trim() || orderId,
        purchasedAt: nowIso,
        approvedAt: undefined,
      };

      await persistLecturerStore({
        ...snap,
        sales: [newSale, ...snap.sales],
      });

      if (hasDedicatedLecturerTablesRef.current) {
        void supabase.from('lecturer_sales').insert({
          id: newSale.id,
          order_id: newSale.orderId,
          lecturer_id: newSale.lecturerId,
          course_id: newSale.courseId,
          course_title: newSale.courseTitle,
          lesson_id: newSale.lessonId || null,
          lesson_title: newSale.lessonTitle || null,
          purchase_scope: newSale.purchaseScope,
          student_user_id: newSale.studentUserId || null,
          student_name: newSale.studentName,
          student_whatsapp: newSale.studentWhatsapp || null,
          student_email: newSale.studentEmail || null,
          payment_method: newSale.paymentMethod,
          gross_amount: newSale.grossAmount,
          payhere_fee_percent: newSale.payhereFeePercent,
          payhere_fee_amount: newSale.payhereFeeAmount,
          net_after_gateway: newSale.netAfterGateway,
          commission_percent: newSale.commissionPercent,
          lecturer_earning_amount: newSale.lecturerEarningAmount,
          status: newSale.status,
          slip_url: newSale.slipUrl || null,
          transaction_id: newSale.transactionId || null,
          purchased_at: newSale.purchasedAt,
          approved_at: null,
        });
      }

      setNotification(
        payload.paymentMethod === 'payhere'
          ? 'Your PayHere payment reference has been submitted for admin verification. Access will unlock once approved.'
          : 'ඔබගේ බැංකු / QR ගෙවීම් විස්තර Admin පරීක්ෂාවට යොමු කෙරුණි!'
      );
      return { success: true, sale: newSale };
    },
    [persistLecturerStore]
  );

  const approveLecturerSaleOrder = useCallback(
    async (saleId: string): Promise<boolean> => {
      const snap = lecturerStoreRef.current;
      const target = snap.sales.find((s) => s.id === saleId);
      if (!target || target.status === 'approved') return false;

      const nowIso = new Date().toISOString();
      const updated: LecturerSaleRecord = {
        ...target,
        status: 'approved',
        approvedAt: nowIso,
      };
      const notif: LecturerNotification = {
        id: `ln_${Date.now()}_appr`,
        lecturerId: target.lecturerId,
        statusStep: 'sale_credited',
        title: 'Course Order Approved & Credited',
        message: `Order for "${target.lessonTitle || target.courseTitle}" by ${target.studentName} has been approved. Net LKR ${target.lecturerEarningAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })} has been credited to your Main Balance.`,
        isRead: false,
        createdAt: nowIso,
      };

      await persistLecturerStore({
        ...snap,
        sales: snap.sales.map((s) => (s.id === saleId ? updated : s)),
        notifications: [notif, ...snap.notifications],
      });

      if (hasDedicatedLecturerTablesRef.current) {
        void supabase
          .from('lecturer_sales')
          .update({ status: 'approved', approved_at: nowIso })
          .eq('id', saleId);
      }

      setNotification('Lecturer course order approved and earnings credited to Main Balance!');
      return true;
    },
    [persistLecturerStore]
  );

  const rejectLecturerSaleOrder = useCallback(
    async (saleId: string): Promise<boolean> => {
      const snap = lecturerStoreRef.current;
      await persistLecturerStore({
        ...snap,
        sales: snap.sales.map((s) => (s.id === saleId ? { ...s, status: 'rejected' } : s)),
      });
      if (hasDedicatedLecturerTablesRef.current) {
        void supabase.from('lecturer_sales').update({ status: 'rejected' }).eq('id', saleId);
      }
      setNotification('ගුරු වීඩියෝ ඇණවුම ප්‍රතික්ෂේප කරන ලදී.');
      return true;
    },
    [persistLecturerStore]
  );

  const invokeAdminPayHereApi = useCallback(
    async (
      payload: Record<string, unknown>
    ): Promise<{ ok: boolean; status?: number; error?: string; [key: string]: unknown }> => {
      const token = adminPaymentTokenRef.current;
      if (!token) {
        setNeedsAdminPaymentUnlock(true);
        return {
          ok: false,
          status: 401,
          error: 'PayHere API භාවිතයට පෙර Admin මුරපදය තහවුරු කරන්න (Unlock Security Session).',
        };
      }

      try {
        const res = await fetch('/api/payhere/merchant-api', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(payload),
        });
        const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
        if (res.status === 401) {
          adminPaymentTokenRef.current = null;
          setNeedsAdminPaymentUnlock(true);
          return {
            ok: false,
            status: 401,
            error:
              (typeof data.error === 'string' && data.error) ||
              'Admin සැසිය කල් ඉකුත් වී ඇත. කරුණාකර Admin මුරපදය නැවත තහවුරු කරන්න.',
          };
        }

        const actRes = data.autoActivationResult as Record<string, unknown> | undefined;
        if (actRes && (actRes.activated || actRes.already_activated)) {
          void refreshData();
          void refreshPayHereNotifications();
        }

        return {
          ...data,
          ok: Boolean(res.ok && data.ok !== false),
          status: res.status,
        };
      } catch (err: unknown) {
        return {
          ok: false,
          status: 500,
          error: err instanceof Error ? err.message : 'PayHere Merchant API හා සම්බන්ධ වීම අසාර්ථකයි.',
        };
      }
    },
    [refreshData, refreshPayHereNotifications]
  );

  const updateBankSettings = (settings: Partial<BankSettings>) => {
    setBankSettings((prev) => {
      const next = { ...prev, ...settings, whatsappAdminNumber: '', supportPhone: '' };
      if (!hasDedicatedPayHereTableRef.current) {
        supabase
          .from('bank_settings')
          .upsert(mapBankToDb(next))
          .then(({ error }) => {
            if (error) console.error('[Supabase] updateBankSettings error:', error);
          });
      }
      return next;
    });
    setNotification('බැංකු සහ ගෙවීම් සැකසුම් යාවත්කාලීන විය.');
  };

  // ==================== CATEGORY ACTIONS ====================
  const addDictionaryCategory = (category: string) => {
    const trimmed = category.trim();
    if (!trimmed) return;
    if (!dictionaryCategories.includes(trimmed)) {
      setDictionaryCategories((prev) => [...prev, trimmed]);
      supabase
        .from('dictionary_categories')
        .upsert({ name: trimmed })
        .then(({ error }) => {
          if (error) console.error('[Supabase] addDictionaryCategory error:', error);
        });
      setNotification(`'${trimmed}' නව කාණ්ඩය සාර්ථකව එක් කළා.`);
    }
  };

  const deleteDictionaryCategory = (category: string) => {
    setDictionaryCategories((prev) => prev.filter((c) => c !== category));
    supabase
      .from('dictionary_categories')
      .delete()
      .eq('name', category)
      .then(({ error }) => {
        if (error) console.error('[Supabase] deleteDictionaryCategory error:', error);
      });
    setNotification(`'${category}' කාණ්ඩය ඉවත් කරන ලදී.`);
  };

  // ==================== STUDENT ACTIONS ====================
  const updateStudentUser = (id: string, updates: Partial<User>) => {
    setUsers((prev) => {
      const next = prev.map((u) => (u.id === id ? { ...u, ...updates } : u));
      const updated = next.find((u) => u.id === id);
      if (updated) {
        supabase
          .from('students')
          .upsert(mapStudentToDb(updated, hasStudentsVideoColumnRef.current))
          .then(({ error }) => {
            if (error) console.error('[Supabase] updateStudentUser error:', error);
          });
      }
      return next;
    });
    if (currentUser?.id === id) {
      setCurrentUser((prev) => (prev ? { ...prev, ...updates } : null));
    }
    setNotification('සිසුවාගේ දත්ත සාර්ථකව සංශෝධනය කරන ලදී.');
  };

  const deleteStudentUser = (id: string) => {
    setUsers((prev) => prev.filter((u) => u.id !== id));
    supabase
      .from('students')
      .delete()
      .eq('id', id)
      .then(({ error }) => {
        if (error) console.error('[Supabase] deleteStudentUser error:', error);
      });
    if (currentUser?.id === id) {
      setCurrentUser(null);
    }
    setNotification('සිසුවාගේ ගිණුම ඉවත් කරන ලදී.');
  };

  const upgradeStudentPackage = (id: string, tier: PackageTier, validUntil?: string) => {
    const targetPkg = packages.find((p) => p.tier === tier);
    const durationDays =
      targetPkg?.durationDays ?? (tier === 'free' ? 0 : tier === 'silver' ? 30 : tier === 'gold' ? 180 : -1);

    const validity =
      validUntil ||
      (durationDays <= 0 || durationDays === -1
        ? 'unlimited'
        : new Date(Date.now() + durationDays * 86400000).toISOString().split('T')[0]);

    setUsers((prev) =>
      prev.map((u) =>
        u.id === id
          ? {
              ...u,
              packageTier: tier,
              packageValidUntil: validity,
            }
          : u
      )
    );
    supabase
      .from('students')
      .update({ package_tier: tier, package_valid_until: validity })
      .eq('id', id)
      .then(({ error }) => {
        if (error) console.error('[Supabase] upgradeStudentPackage error:', error);
      });

    if (currentUser?.id === id) {
      setCurrentUser((prev) =>
        prev
          ? {
              ...prev,
              packageTier: tier,
              packageValidUntil: validity,
            }
          : null
      );
    }
    setNotification(`සිසුවාගේ පැකේජය ${tier.toUpperCase()} දක්වා සාර්ථකව මාරු කරන ලදී.`);
  };

  // ==================== SEPARATE PAID 60-LESSON VIDEO PACKAGE ACCESS HELPERS ====================
  const studentHasVideoAccess = useCallback(
    (user: User | null | undefined): boolean => {
      if (!user) return false;
      if (user.role === 'admin') return true;
      if (user.videoPackageActive) return true;
      const phoneTail = (user.whatsapp || '').replace(/\D/g, '').slice(-9);
      const email = (user.email || '').trim().toLowerCase();
      const username = (user.username || '').trim().toLowerCase();
      return orders.some((o) => {
        if (o.status !== 'approved' || o.packageTier !== 'video_course') return false;
        const oTail = (o.whatsapp || '').replace(/\D/g, '').slice(-9);
        const oEmail = (o.email || '').trim().toLowerCase();
        const oUsername = (o.assignedUsername || '').trim().toLowerCase();
        const oNic = (o.nic || '').trim().toLowerCase();
        return (
          (phoneTail && oTail === phoneTail) ||
          (email && oEmail === email) ||
          (username && (oUsername === username || oNic === username))
        );
      });
    },
    [orders]
  );

  const hasVideoPackageAccess = studentHasVideoAccess(currentUser);

  const canDownloadPaidContent = useMemo(() => {
    if (!currentUser) return false;
    if (currentUser.role === 'admin') return true;
    if (currentUser.role !== 'student') return false;
    if (!['silver', 'gold', 'premium'].includes(currentUser.packageTier)) return false;
    const validUntil = currentUser.packageValidUntil;
    if (validUntil === 'expired' || validUntil === 'pending') return false;
    if (!validUntil || validUntil === 'unlimited') return true;
    const expiryMs = new Date(`${validUntil}T23:59:59`).getTime();
    if (!Number.isNaN(expiryMs) && expiryMs < Date.now()) return false;
    return true;
  }, [currentUser]);

  const hasPendingVideoOrder = Boolean(
    currentUser &&
      currentUser.role === 'student' &&
      orders.some((o) => {
        if (o.status !== 'pending' || o.packageTier !== 'video_course') return false;
        const phoneTail = (currentUser.whatsapp || '').replace(/\D/g, '').slice(-9);
        const email = (currentUser.email || '').trim().toLowerCase();
        const username = (currentUser.username || '').trim().toLowerCase();
        const oTail = (o.whatsapp || '').replace(/\D/g, '').slice(-9);
        const oEmail = (o.email || '').trim().toLowerCase();
        const oUsername = (o.assignedUsername || '').trim().toLowerCase();
        const oNic = (o.nic || '').trim().toLowerCase();
        return (
          (phoneTail && oTail === phoneTail) ||
          (email && oEmail === email) ||
          (username && (oUsername === username || oNic === username))
        );
      })
  );

  const grantStudentVideoAccess = async (id: string, active: boolean) => {
    const target = users.find((u) => u.id === id);
    if (!target) return;

    setUsers((prev) => prev.map((u) => (u.id === id ? { ...u, videoPackageActive: active } : u)));
    if (currentUser?.id === id) {
      setCurrentUser((prev) => (prev ? { ...prev, videoPackageActive: active } : null));
    }

    // Try updating dedicated column on students table (succeeds once SQL migration is run)
    const { error: colErr } = await supabase
      .from('students')
      .update({ video_package_active: active })
      .eq('id', id);

    if (!colErr) {
      hasStudentsVideoColumnRef.current = true;
    }

    const adminGrantOrderId = `ord_vid_admin_${id}`;
    if (active) {
      const tierPrice =
        target.packageTier === 'premium'
          ? 3000
          : target.packageTier === 'gold'
          ? 4000
          : target.packageTier === 'silver'
          ? 5000
          : 5500;
      const nowIso = new Date().toISOString();
      const adminGrantOrder: PaymentOrder = {
        id: adminGrantOrderId,
        fullName: target.name,
        whatsapp: target.whatsapp,
        email: target.email || `${target.whatsapp.replace(/\D/g, '')}@epssrilanka.lk`,
        nic: target.username,
        packageTier: 'video_course',
        amount: tierPrice,
        paymentMethod: 'bank',
        transactionId: `ADMIN-VID-${Date.now().toString().slice(-6)}`,
        status: 'approved',
        submittedAt: nowIso,
        approvedAt: nowIso,
        reviewedAt: nowIso,
        assignedUsername: target.username || target.whatsapp,
        adminNotes: `${VIDEO_ORDER_MARKER} Admin manual unlock`,
      };
      setOrders((prev) => {
        const filtered = prev.filter((o) => o.id !== adminGrantOrderId);
        return [adminGrantOrder, ...filtered];
      });
      const payload = mapOrderToDb(adminGrantOrder);
      const { error: ordErr } = await supabase.from('payment_orders').upsert(payload);
      if (ordErr) {
        const fbTier =
          target.packageTier === 'silver' || target.packageTier === 'gold' || target.packageTier === 'premium'
            ? target.packageTier
            : 'silver';
        await supabase.from('payment_orders').upsert({ ...payload, package_tier: fbTier });
      }
      setNotification(`${target.name} හට පාඩම් 60 වීඩියෝ පැකේජය (Lifetime) සක්‍රිය කරන ලදී!`);
    } else {
      // Revoke manual grant & approved video orders for this student
      const phoneTail = (target.whatsapp || '').replace(/\D/g, '').slice(-9);
      const matchingIds = orders
        .filter(
          (o) =>
            o.packageTier === 'video_course' &&
            o.status === 'approved' &&
            (o.id === adminGrantOrderId || (phoneTail && o.whatsapp.replace(/\D/g, '').slice(-9) === phoneTail))
        )
        .map((o) => o.id);
      if (matchingIds.length > 0) {
        setOrders((prev) =>
          prev.map((o) => (matchingIds.includes(o.id) ? { ...o, status: 'rejected' } : o))
        );
        await supabase
          .from('payment_orders')
          .update({ status: 'rejected', admin_notes: `${VIDEO_ORDER_MARKER} Revoked by admin` })
          .in('id', matchingIds);
      }
      setNotification(`${target.name} ගේ පාඩම් 60 වීඩියෝ පැකේජ ප්‍රවේශය ඉවත් කරන ලදී.`);
    }
  };

  // ==================== REVIEWS HANDLERS ====================
  const addReview = (rev: Omit<StudentReview, 'id' | 'date'>) => {
    const newRev: StudentReview = {
      ...rev,
      id: `rev_${Date.now()}`,
      date: new Date().toISOString().split('T')[0],
    };
    setReviews((prev) => [newRev, ...prev]);
    supabase
      .from('student_reviews')
      .insert(mapReviewToDb(newRev))
      .then(({ error }) => {
        if (error) console.error('[Supabase] addReview error:', error);
      });
    setNotification('ඔබගේ ඇගයීම සාර්ථකව ඇතුළත් කරන ලදී. ස්තූතියි!');
  };

  const updateReview = (id: string, updates: Partial<StudentReview>) => {
    setReviews((prev) => {
      const next = prev.map((r) => (r.id === id ? { ...r, ...updates } : r));
      const updated = next.find((r) => r.id === id);
      if (updated) {
        supabase
          .from('student_reviews')
          .upsert(mapReviewToDb(updated))
          .then(({ error }) => {
            if (error) console.error('[Supabase] updateReview error:', error);
          });
      }
      return next;
    });
    setNotification('ඇගයීම සාර්ථකව යාවත්කාලීන කරන ලදී.');
  };

  const deleteReview = (id: string) => {
    setReviews((prev) => prev.filter((r) => r.id !== id));
    supabase
      .from('student_reviews')
      .delete()
      .eq('id', id)
      .then(({ error }) => {
        if (error) console.error('[Supabase] deleteReview error:', error);
      });
    setNotification('ඇගයීම ඉවත් කරන ලදී.');
  };

  const toggleReviewVisibility = (id: string) => {
    setReviews((prev) => {
      const next = prev.map((r) => (r.id === id ? { ...r, isVisible: !r.isVisible } : r));
      const updated = next.find((r) => r.id === id);
      if (updated) {
        supabase
          .from('student_reviews')
          .update({ is_visible: updated.isVisible })
          .eq('id', id)
          .then(({ error }) => {
            if (error) console.error('[Supabase] toggleReviewVisibility error:', error);
          });
      }
      return next;
    });
  };

  const persistReviewMetaMap = useCallback(async (nextMap: Record<string, StudentReviewMeta>) => {
    reviewMetaMapRef.current = nextMap;
    try {
      await supabase.from('notification_ads').upsert({
        id: STUDENT_REVIEWS_META_RECORD_ID,
        title: 'EPS Student Reviews Meta',
        message: JSON.stringify(nextMap),
        image_url: null,
        action_text: null,
        action_url: null,
        target_placement: 'all',
        type: 'info',
        is_active: false,
      });
    } catch {}
  }, []);

  const submitStudentReview = async (payload: {
    rating: number;
    description: string;
    district?: string;
    koreanStatus?: string;
  }): Promise<{ ok: boolean; error?: string; review?: StudentReview }> => {
    const user = currentUserRef.current;
    if (!user || (user.role !== 'student' && user.role !== 'admin')) {
      return { ok: false, error: 'කරුණාකර පළමුව ඔබගේ ශිෂ්‍ය ගිණුමට පිවිසෙන්න.' };
    }
    const isPaidStudent =
      user.role === 'admin' ||
      (user.packageTier !== 'free' &&
        user.packageValidUntil !== 'expired' &&
        user.packageValidUntil !== 'pending') ||
      Boolean(user.videoPackageActive) ||
      orders.some(
        (o) =>
          o.status === 'approved' &&
          ((user.whatsapp && o.whatsapp.replace(/\D/g, '').slice(-9) === user.whatsapp.replace(/\D/g, '').slice(-9)) ||
            (user.email && o.email.toLowerCase() === user.email.toLowerCase()) ||
            (user.username && o.assignedUsername?.toLowerCase() === user.username.toLowerCase()))
      );

    if (!isPaidStudent) {
      return {
        ok: false,
        error: 'වෙබ් අඩවිය ඇගයීමේ පහසුකම පැකේජයක් මිලදී ගත් සිසුන් සඳහා පමණක් වේ.',
      };
    }

    const cleanDesc = payload.description.trim();
    if (cleanDesc.length < 5) {
      return { ok: false, error: 'කරුණාකර ඔබගේ අදහස පැහැදිලිව ඇතුළත් කරන්න.' };
    }

    const ratingVal = Math.max(1, Math.min(5, Math.round(Number(payload.rating) || 5)));
    const nowIso = new Date().toISOString();
    const newRev: StudentReview = {
      id: `rev_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      studentName: user.name,
      district: payload.district?.trim() || undefined,
      koreanStatus:
        payload.koreanStatus?.trim() ||
        `${user.packageTier.toUpperCase()} Plan Member`,
      rating: ratingVal,
      description: cleanDesc,
      date: nowIso.split('T')[0],
      isVerified: false,
      isVisible: false,
      studentId: user.id,
      studentUsername: user.username || user.whatsapp,
      packageTier: user.packageTier,
      approvalStatus: 'pending',
      notifiedAccepted: false,
      submittedAt: nowIso,
    };

    const nextMetaMap: Record<string, StudentReviewMeta> = {
      ...reviewMetaMapRef.current,
      [newRev.id]: {
        studentId: newRev.studentId,
        studentUsername: newRev.studentUsername,
        packageTier: newRev.packageTier,
        approvalStatus: 'pending',
        notifiedAccepted: false,
        submittedAt: nowIso,
      },
    };

    setReviews((prev) => [newRev, ...prev]);

    try {
      const { error: baseErr } = await supabase
        .from('student_reviews')
        .insert(mapReviewToDb(newRev));
      if (baseErr) {
        console.error('[Supabase] submitStudentReview error:', baseErr);
      } else {
        await supabase
          .from('student_reviews')
          .update({
            student_id: newRev.studentId || null,
            student_username: newRev.studentUsername || null,
            package_tier: newRev.packageTier || null,
            approval_status: 'pending',
            notified_accepted: false,
            submitted_at: nowIso,
          })
          .eq('id', newRev.id)
          .then(() => {});
      }
    } catch {}

    await persistReviewMetaMap(nextMetaMap);
    setNotification('ඔබගේ ඇගයීම Admin අනුමැතිය සඳහා යොමු කරන ලදී. අනුමත වූ පසු වෙබ් අඩවියේ දිස්වනු ඇත!');
    return { ok: true, review: newRev };
  };

  const approveStudentReview = async (id: string) => {
    const nowIso = new Date().toISOString();
    const target = reviews.find((r) => r.id === id);
    const updatedMeta: StudentReviewMeta = {
      ...(reviewMetaMapRef.current[id] || {}),
      studentId: target?.studentId,
      studentUsername: target?.studentUsername,
      packageTier: target?.packageTier,
      submittedAt: target?.submittedAt,
      approvalStatus: 'approved',
      notifiedAccepted: false,
      reviewedAt: nowIso,
    };

    setReviews((prev) =>
      prev.map((r) =>
        r.id === id
          ? {
              ...r,
              isVerified: true,
              isVisible: true,
              approvalStatus: 'approved',
              notifiedAccepted: false,
              reviewedAt: nowIso,
            }
          : r
      )
    );

    await supabase
      .from('student_reviews')
      .update({ is_verified: true, is_visible: true })
      .eq('id', id);

    await supabase
      .from('student_reviews')
      .update({
        approval_status: 'approved',
        notified_accepted: false,
        reviewed_at: nowIso,
      })
      .eq('id', id)
      .then(() => {});

    await persistReviewMetaMap({
      ...reviewMetaMapRef.current,
      [id]: updatedMeta,
    });

    setNotification('සිසු ඇගයීම අනුමත කර මුල් පිටුවට එක් කරන ලදී.');
  };

  const rejectStudentReview = async (id: string) => {
    const nowIso = new Date().toISOString();
    const target = reviews.find((r) => r.id === id);
    const updatedMeta: StudentReviewMeta = {
      ...(reviewMetaMapRef.current[id] || {}),
      studentId: target?.studentId,
      studentUsername: target?.studentUsername,
      packageTier: target?.packageTier,
      submittedAt: target?.submittedAt,
      approvalStatus: 'rejected',
      notifiedAccepted: true,
      reviewedAt: nowIso,
    };

    setReviews((prev) =>
      prev.map((r) =>
        r.id === id
          ? {
              ...r,
              isVerified: false,
              isVisible: false,
              approvalStatus: 'rejected',
              notifiedAccepted: true,
              reviewedAt: nowIso,
            }
          : r
      )
    );

    await supabase
      .from('student_reviews')
      .update({ is_verified: false, is_visible: false })
      .eq('id', id);

    await supabase
      .from('student_reviews')
      .update({
        approval_status: 'rejected',
        notified_accepted: true,
        reviewed_at: nowIso,
      })
      .eq('id', id)
      .then(() => {});

    await persistReviewMetaMap({
      ...reviewMetaMapRef.current,
      [id]: updatedMeta,
    });

    setNotification('ඇගයීම ප්‍රතික්ෂේප කරන ලදී (සිසුවාට දැනුම්දීමක් නොයැවේ).');
  };

  const acknowledgeApprovedReviewNotification = async (reviewIds: string[]) => {
    if (!Array.isArray(reviewIds) || reviewIds.length === 0) return;
    const idSet = new Set(reviewIds);

    setReviews((prev) =>
      prev.map((r) => (idSet.has(r.id) ? { ...r, notifiedAccepted: true } : r))
    );

    const nextMap = { ...reviewMetaMapRef.current };
    for (const rid of reviewIds) {
      nextMap[rid] = {
        ...(nextMap[rid] || {}),
        approvalStatus: nextMap[rid]?.approvalStatus || 'approved',
        notifiedAccepted: true,
      };
    }

    await persistReviewMetaMap(nextMap);

    await supabase
      .from('student_reviews')
      .update({ notified_accepted: true })
      .in('id', reviewIds)
      .then(() => {});
  };

  // ==================== BANNER ADS HANDLERS ====================
  const addBannerAd = (ad: Omit<BannerAd, 'id'>) => {
    const newAd: BannerAd = {
      ...ad,
      id: `banner_${Date.now()}`,
    };
    setBannerAds((prev) => [...prev, newAd]);
    supabase
      .from('banner_ads')
      .insert(mapBannerToDb(newAd))
      .then(({ error }) => {
        if (error) console.error('[Supabase] addBannerAd error:', error);
      });
    setNotification('බැනර් දැන්වීම සාර්ථකව එක් කරන ලදී.');
  };

  const updateBannerAd = (id: string, updates: Partial<BannerAd>) => {
    setBannerAds((prev) => {
      const next = prev.map((b) => (b.id === id ? { ...b, ...updates } : b));
      const updated = next.find((b) => b.id === id);
      if (updated) {
        supabase
          .from('banner_ads')
          .upsert(mapBannerToDb(updated))
          .then(({ error }) => {
            if (error) console.error('[Supabase] updateBannerAd error:', error);
          });
      }
      return next;
    });
    setNotification('බැනර් දැන්වීම යාවත්කාලීන කරන ලදී.');
  };

  const deleteBannerAd = (id: string) => {
    setBannerAds((prev) => prev.filter((b) => b.id !== id));
    supabase
      .from('banner_ads')
      .delete()
      .eq('id', id)
      .then(({ error }) => {
        if (error) console.error('[Supabase] deleteBannerAd error:', error);
      });
    setNotification('බැනර් දැන්වීම ඉවත් කරන ලදී.');
  };

  const toggleBannerAdActive = (id: string) => {
    setBannerAds((prev) => {
      const next = prev.map((b) => (b.id === id ? { ...b, isActive: !b.isActive } : b));
      const updated = next.find((b) => b.id === id);
      if (updated) {
        supabase
          .from('banner_ads')
          .update({ is_active: updated.isActive })
          .eq('id', id)
          .then(({ error }) => {
            if (error) console.error('[Supabase] toggleBannerAdActive error:', error);
          });
      }
      return next;
    });
  };

  // ==================== POPUP ADS HANDLERS ====================
  const addPopupAd = (ad: Omit<PopupAd, 'id'>) => {
    const newPopup: PopupAd = {
      ...ad,
      id: `popup_${Date.now()}`,
    };
    setPopupAds((prev) => [...prev, newPopup]);
    supabase
      .from('popup_ads')
      .insert(mapPopupToDb(newPopup))
      .then(({ error }) => {
        if (error) console.error('[Supabase] addPopupAd error:', error);
      });
    setNotification('Popup දැන්වීම සාර්ථකව එක් කරන ලදී.');
  };

  const updatePopupAd = (id: string, updates: Partial<PopupAd>) => {
    setPopupAds((prev) => {
      const next = prev.map((p) => (p.id === id ? { ...p, ...updates } : p));
      const updated = next.find((p) => p.id === id);
      if (updated) {
        supabase
          .from('popup_ads')
          .upsert(mapPopupToDb(updated))
          .then(({ error }) => {
            if (error) console.error('[Supabase] updatePopupAd error:', error);
          });
      }
      return next;
    });
    setNotification('Popup දැන්වීම යාවත්කාලීන කරන ලදී.');
  };

  const deletePopupAd = (id: string) => {
    setPopupAds((prev) => prev.filter((p) => p.id !== id));
    supabase
      .from('popup_ads')
      .delete()
      .eq('id', id)
      .then(({ error }) => {
        if (error) console.error('[Supabase] deletePopupAd error:', error);
      });
    setNotification('Popup දැන්වීම ඉවත් කරන ලදී.');
  };

  const togglePopupAdActive = (id: string) => {
    setPopupAds((prev) => {
      const next = prev.map((p) => (p.id === id ? { ...p, isActive: !p.isActive } : p));
      const updated = next.find((p) => p.id === id);
      if (updated) {
        supabase
          .from('popup_ads')
          .update({ is_active: updated.isActive })
          .eq('id', id)
          .then(({ error }) => {
            if (error) console.error('[Supabase] togglePopupAdActive error:', error);
          });
      }
      return next;
    });
  };

  // ==================== NOTIFICATION ADS HANDLERS ====================
  const addNotificationAd = (ad: Omit<NotificationAd, 'id'>) => {
    const newNotif: NotificationAd = {
      ...ad,
      id: `notif_${Date.now()}`,
    };
    setNotificationAds((prev) => [...prev, newNotif]);
    supabase
      .from('notification_ads')
      .insert(mapNotifToDb(newNotif))
      .then(({ error }) => {
        if (error) console.error('[Supabase] addNotificationAd error:', error);
      });
    setNotification('දැනුම්දීමේ දැන්වීම සාර්ථකව එක් කරන ලදී.');
  };

  const updateNotificationAd = (id: string, updates: Partial<NotificationAd>) => {
    setNotificationAds((prev) => {
      const next = prev.map((n) => (n.id === id ? { ...n, ...updates } : n));
      const updated = next.find((n) => n.id === id);
      if (updated) {
        supabase
          .from('notification_ads')
          .upsert(mapNotifToDb(updated))
          .then(({ error }) => {
            if (error) console.error('[Supabase] updateNotificationAd error:', error);
          });
      }
      return next;
    });
    setNotification('දැනුම්දීමේ දැන්වීම යාවත්කාලීන කරන ලදී.');
  };

  const deleteNotificationAd = (id: string) => {
    setNotificationAds((prev) => prev.filter((n) => n.id !== id));
    supabase
      .from('notification_ads')
      .delete()
      .eq('id', id)
      .then(({ error }) => {
        if (error) console.error('[Supabase] deleteNotificationAd error:', error);
      });
    setNotification('දැනුම්දීමේ දැන්වීම ඉවත් කරන ලදී.');
  };

  const toggleNotificationAdActive = (id: string) => {
    setNotificationAds((prev) => {
      const next = prev.map((n) => (n.id === id ? { ...n, isActive: !n.isActive } : n));
      const updated = next.find((n) => n.id === id);
      if (updated) {
        supabase
          .from('notification_ads')
          .update({ is_active: updated.isActive })
          .eq('id', id)
          .then(({ error }) => {
            if (error) console.error('[Supabase] toggleNotificationAdActive error:', error);
          });
      }
      return next;
    });
  };

  // ==================== STUDY RESOURCES (PDF + AUDIO + ACCESS TIERS) HANDLERS ====================
  const syncStudyResourceUpsert = (item: StudyResource) => {
    if (hasDedicatedResourceTableRef.current) {
      supabase
        .from('study_resources')
        .upsert(mapStudyResourceToTable(item, hasResourceCategoryColumnRef.current))
        .then(({ error }) => {
          if (error) {
            if (hasResourceCategoryColumnRef.current && String(error.message || '').includes('category')) {
              hasResourceCategoryColumnRef.current = false;
              supabase
                .from('study_resources')
                .upsert(mapStudyResourceToTable(item, false))
                .then(() => {});
            } else {
              console.error('[Supabase] study_resources upsert error:', error);
            }
          }
        });
    }
    supabase
      .from('notification_ads')
      .upsert(mapStudyResourceToDb(item))
      .then(({ error }) => {
        if (error) console.error('[Supabase] studyResource sync error:', error);
      });
  };

  const addStudyResource = (res: Omit<StudyResource, 'id' | 'dateAdded'>) => {
    const newRes: StudyResource = {
      ...res,
      id: `res_${Date.now()}`,
      dateAdded: new Date().toISOString().split('T')[0],
    };
    setStudyResources((prev) => [newRes, ...prev]);
    syncStudyResourceUpsert(newRes);
    setNotification('PDF සහ ශබ්ද පට සම්පත සාර්ථකව එක් කරන ලදී.');
  };

  const updateStudyResource = (id: string, updates: Partial<StudyResource>) => {
    setStudyResources((prev) => {
      const next = prev.map((r) => (r.id === id ? { ...r, ...updates } : r));
      const updated = next.find((r) => r.id === id);
      if (updated) syncStudyResourceUpsert(updated);
      return next;
    });
    setNotification('PDF සහ ශබ්ද පට සම්පත යාවත්කාලීන කරන ලදී.');
  };

  const deleteStudyResource = (id: string) => {
    setStudyResources((prev) => prev.filter((r) => r.id !== id));
    if (hasDedicatedResourceTableRef.current) {
      supabase.from('study_resources').delete().eq('id', id).then(() => {});
    }
    supabase
      .from('notification_ads')
      .delete()
      .eq('id', id)
      .then(({ error }) => {
        if (error) console.error('[Supabase] deleteStudyResource error:', error);
      });
    setNotification('PDF සහ ශබ්ද පට සම්පත ඉවත් කරන ලදී.');
  };

  const toggleStudyResourceActive = (id: string) => {
    setStudyResources((prev) => {
      const next = prev.map((r) => (r.id === id ? { ...r, isActive: !r.isActive } : r));
      const updated = next.find((r) => r.id === id);
      if (updated) syncStudyResourceUpsert(updated);
      return next;
    });
  };

  // ==================== 60-LESSON VIDEO PACKAGES (GOOGLE DRIVE + TIER ACCESS) HANDLERS ====================
  const syncVideoPackageUpsert = (item: VideoPackage) => {
    if (hasDedicatedVideoTableRef.current) {
      supabase
        .from('video_packages')
        .upsert(mapVideoPackageToTable(item))
        .then(({ error }) => {
          if (error) console.error('[Supabase] video_packages upsert error:', error);
        });
    }
    supabase
      .from('notification_ads')
      .upsert(mapVideoPackageToDb(item))
      .then(({ error }) => {
        if (error) console.error('[Supabase] videoPackage sync error:', error);
      });
  };

  const addVideoPackage = (pkg: Omit<VideoPackage, 'id' | 'dateAdded'>) => {
    const newPkg: VideoPackage = {
      ...pkg,
      id: `vid_${Date.now()}`,
      dateAdded: new Date().toISOString().split('T')[0],
    };
    setVideoPackages((prev) => [newPkg, ...prev]);
    syncVideoPackageUpsert(newPkg);
    setNotification('වීඩියෝ පැකේජය සාර්ථකව එක් කරන ලදී.');
  };

  const updateVideoPackage = (id: string, updates: Partial<VideoPackage>) => {
    setVideoPackages((prev) => {
      const next = prev.map((v) => (v.id === id ? { ...v, ...updates } : v));
      const updated = next.find((v) => v.id === id);
      if (updated) syncVideoPackageUpsert(updated);
      return next;
    });
    setNotification('වීඩියෝ පැකේජය යාවත්කාලීන කරන ලදී.');
  };

  const deleteVideoPackage = (id: string) => {
    setVideoPackages((prev) => prev.filter((v) => v.id !== id));
    if (hasDedicatedVideoTableRef.current) {
      supabase.from('video_packages').delete().eq('id', id).then(() => {});
    }
    supabase
      .from('notification_ads')
      .delete()
      .eq('id', id)
      .then(({ error }) => {
        if (error) console.error('[Supabase] deleteVideoPackage error:', error);
      });
    setNotification('වීඩියෝ පැකේජය ඉවත් කරන ලදී.');
  };

  const toggleVideoPackageActive = (id: string) => {
    setVideoPackages((prev) => {
      const next = prev.map((v) => (v.id === id ? { ...v, isActive: !v.isActive } : v));
      const updated = next.find((v) => v.id === id);
      if (updated) syncVideoPackageUpsert(updated);
      return next;
    });
  };

  // ==================== FREE PLAN SUPPORT TICKETS (SUPABASE STORAGE UPLOAD + PERMANENT DELETE) ====================
  const submitSupportTicket = async (
    payload: SubmitSupportTicketPayload
  ): Promise<SupportTicket> => {
    const ticketId = `tkt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    let attachmentName = payload.attachmentName;
    let attachmentType = payload.attachmentType;
    let attachmentData = payload.attachmentData;

    if (attachmentData && attachmentData.startsWith('data:')) {
      const uploaded = await uploadSupportAttachmentToStorage({
        folder: 'support-tickets',
        entityId: ticketId,
        prepared: {
          attachmentName: attachmentName || 'attachment',
          attachmentType: attachmentType || 'application/octet-stream',
          attachmentData,
        },
      });
      attachmentName = uploaded.attachmentName;
      attachmentType = uploaded.attachmentType;
      attachmentData = uploaded.attachmentData;
    }

    const ticket: SupportTicket = {
      id: ticketId,
      studentId: payload.studentId,
      studentUsername: payload.studentUsername,
      packageTier: payload.packageTier || 'free',
      fullName: payload.fullName.trim(),
      nic: payload.nic.trim(),
      whatsapp: payload.whatsapp.trim(),
      email: payload.email.trim(),
      title: payload.title.trim(),
      description: payload.description.trim(),
      attachmentName,
      attachmentType,
      attachmentData,
      status: 'open',
      createdAt: new Date().toISOString(),
    };

    const { error: tableErr } = await supabase
      .from('support_tickets')
      .insert(mapSupportTicketToDb(ticket));
    if (!tableErr) {
      hasDedicatedTicketTableRef.current = true;
    } else {
      await supabase.from('notification_ads').upsert({
        id: `ticket_${ticket.id}`,
        title: ticket.title,
        message: JSON.stringify(ticket),
        image_url: null,
        action_text: 'Support Ticket',
        action_url: '/support',
        target_placement: 'all',
        type: 'info',
        is_active: false,
      });
    }

    setSupportTickets((prev) => [ticket, ...prev]);
    setNotification('ඔබගේ පැමිණිල්ල සාර්ථකව Admin කණ්ඩායම වෙත යොමු කරන ලදී!');
    return ticket;
  };

  const endAndDeleteSupportTicket = async (ticketId: string): Promise<void> => {
    const urlsToDelete: Array<string | null | undefined> = [];
    const localMatch = supportTicketsRef.current.find((t) => t.id === ticketId);
    if (localMatch?.attachmentData) {
      urlsToDelete.push(localMatch.attachmentData);
    }

    try {
      const { data: dbRow } = await supabase
        .from('support_tickets')
        .select('attachment_data')
        .eq('id', ticketId)
        .maybeSingle();
      if (dbRow?.attachment_data) {
        urlsToDelete.push(dbRow.attachment_data);
      }
    } catch {}

    await deleteSupportAttachmentsFromStorage(urlsToDelete);

    setSupportTickets((prev) => prev.filter((t) => t.id !== ticketId));
    await Promise.all([
      supabase.from('support_tickets').delete().eq('id', ticketId),
      supabase.from('notification_ads').delete().eq('id', `ticket_${ticketId}`),
    ]);
    setNotification(
      'පැමිණිල්ල විසඳා අවසන් කර සියලුම දත්ත සහ PDF/Screenshot ගොනු Supabase Storage සහ ඩේටාබේස් එකෙන් ස්ථිරවම ඉවත් කරන ලදී.'
    );
  };

  // ==================== LIVE LEGAL POLICIES (/terms, /privacy, /refund) HANDLERS ====================
  const persistLegalPolicyMap = async (
    key: LegalPolicyKey,
    nextEntry: { en: LegalPolicyDocument; si: LegalPolicyDocument; updatedAt: string },
    nextMap: LegalPoliciesMap
  ): Promise<boolean> => {
    let ok = false;

    const resolvedPath = getLegalPolicyPath(key);
    const { error: tableErr } = await supabase.from('legal_policies').upsert({
      id: key,
      path: resolvedPath,
      en_doc: nextEntry.en,
      si_doc: nextEntry.si,
      updated_at: nextEntry.updatedAt,
    });
    if (!tableErr) {
      hasDedicatedLegalTableRef.current = true;
      ok = true;
    }

    const { error: fallbackErr } = await supabase.from('notification_ads').upsert({
      id: 'eps_legal_policies_store',
      title: 'EPS Legal Policies Store',
      message: JSON.stringify(nextMap),
      image_url: null,
      action_text: 'Legal Policies',
      action_url: resolvedPath,
      target_placement: 'all',
      type: 'info',
      is_active: false,
    });
    if (!fallbackErr) {
      ok = true;
    }

    return ok;
  };

  const updateLegalPolicy = async (
    key: LegalPolicyKey,
    docs: { en: LegalPolicyDocument; si: LegalPolicyDocument }
  ): Promise<boolean> => {
    const updatedAt = new Date().toISOString();
    const nextEntry = { en: docs.en, si: docs.si, updatedAt };
    const nextMap: LegalPoliciesMap = {
      ...legalPoliciesRef.current,
      [key]: nextEntry,
    };
    setLegalPolicies(nextMap);
    const saved = await persistLegalPolicyMap(key, nextEntry, nextMap);
    if (saved) {
      setNotification('නීතිමය ප්‍රතිපත්තිය සුරකින ලද අතර වෙබ් අඩවියේ සජීවීව යාවත්කාලීන විය!');
    } else {
      setNotification('දේශීයව සුරකින ලදී — Supabase සම්බන්ධතාවය පරීක්ෂා කරන්න.');
    }
    return saved;
  };

  const resetLegalPolicy = async (key: LegalPolicyKey): Promise<boolean> => {
    const defaults = createDefaultLegalPolicies();
    const updatedAt = new Date().toISOString();
    const nextEntry = {
      en: defaults[key].en,
      si: defaults[key].si,
      updatedAt,
    };
    const nextMap: LegalPoliciesMap = {
      ...legalPoliciesRef.current,
      [key]: nextEntry,
    };
    setLegalPolicies(nextMap);
    const saved = await persistLegalPolicyMap(key, nextEntry, nextMap);
    setNotification(
      saved
        ? 'මුල් නීතිමය ප්‍රතිපත්ති පිටපත වෙත සජීවීව යළි සකසන ලදී.'
        : 'මුල් පිටපත වෙත යළි සකසන ලදී.'
    );
    return saved;
  };

  return (
    <AppContext.Provider
      value={{
        currentUser,
        users,
        orders,
        dictionaryWords,
        questions,
        exams,
        examAttempts,
        bankSettings,
        bankAccounts,
        addBankAccount,
        updateBankAccount,
        deleteBankAccount,
        paymentQrMethods,
        addPaymentQrMethod,
        updatePaymentQrMethod,
        deletePaymentQrMethod,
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
        registerPayHereCheckoutIntent,
        invokeAdminPayHereApi,
        validatePromoCode,
        isPublisherLoggedIn,
        getPublisherAuthToken,
        loginPublisher,
        logoutPublisher,
        fetchPublisherDashboard,
        requestPublisherWithdrawal,
        markPublisherNotificationsRead,
        fetchAdminPublishersAndWithdrawals,
        saveAdminPublisher,
        registerPendingPublisher,
        approvePendingPublisher,
        rejectPendingPublisher,
        deleteAdminPublisher,
        updateAdminWithdrawalStatus,
        lecturers: lecturerStore.lecturers,
        lecturerCourses: lecturerStore.courses,
        lecturerSales: lecturerStore.sales,
        lecturerWithdrawals: lecturerStore.withdrawals,
        lecturerNotifications: lecturerStore.notifications,
        lecturerPayoutSettings: lecturerStore.payoutSettings,
        loggedInLecturerId,
        isLecturerLoggedIn: Boolean(loggedInLecturerId),
        loginLecturer,
        logoutLecturer,
        registerLecturer,
        fetchLecturerDashboard,
        saveAdminLecturer,
        deleteAdminLecturer,
        saveAdminLecturerCourse,
        deleteAdminLecturerCourse,
        saveAdminLecturerPayoutSettings,
        requestLecturerWithdrawal,
        advanceAdminLecturerWithdrawal,
        markLecturerNotificationsRead,
        submitLecturerCourseOrder,
        approveLecturerSaleOrder,
        rejectLecturerSaleOrder,
        hasLecturerItemAccess,
        packages,
        updatePackageConfig,
        liveMembersCount,
        reviews,
        addReview,
        submitStudentReview,
        approveStudentReview,
        rejectStudentReview,
        acknowledgeApprovedReviewNotification,
        updateReview,
        deleteReview,
        toggleReviewVisibility,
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
        activeView,
        setActiveView,
        activeExamId,
        setActiveExamId,
        activeModal,
        setActiveModal,
        selectedCheckoutPackage,
        setSelectedCheckoutPackage,
        viewingSlipUrl,
        setViewingSlipUrl,
        hasVideoPackageAccess,
        hasPendingVideoOrder,
        studentHasVideoAccess,
        canDownloadPaidContent,
        dailyDictionarySearches,
        maxDailyDictionarySearches,
        incrementDictionarySearch,
        hasSearchedWordToday,
        canSearchDictionary,
        canSolveQuestionToday,
        recordQuestionSolved,
        login,
        registerStudent,
        logout,
        switchUserRole,
        submitPaymentOrder,
        markPaymentSlipViewed,
        approvePaymentOrder,
        rejectPaymentOrder,
        markPayHereCredentialsSent,
        refreshData,
        addDictionaryWord,
        mergeAutoSavedDictionaryWord,
        persistSearchedDictionaryWord,
        updateDictionaryWord,
        deleteDictionaryWord,
        addQuestion,
        updateQuestion,
        deleteQuestion,
        syncUbtQuestionsToBank,
        createExam,
        updateExam,
        deleteExam,
        recordExamAttempt,
        updateBankSettings,
        dictionaryCategories,
        addDictionaryCategory,
        deleteDictionaryCategory,
        updateStudentUser,
        deleteStudentUser,
        upgradeStudentPackage,
        grantStudentVideoAccess,
        legalPolicies,
        updateLegalPolicy,
        resetLegalPolicy,
        supportTickets,
        submitSupportTicket,
        endAndDeleteSupportTicket,
        notification,
        setNotification,
        isDbSyncing,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
