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
  PaymentMethodsVisibility,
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
  LecturerCourseModule,
  LecturerCoursePackage,
  LecturerDashboardPayload,
  LecturerLessonProgressRecord,
  LecturerNotification,
  LecturerPayoutSettings,
  LecturerProfile,
  LecturerPurchaseScope,
  LecturerSaleRecord,
  LecturerVideoCartItem,
  LecturerWithdrawal,
  LecturerWithdrawalStatus,
  StudentStudyProgress,
  DailySectionActivity,
  PackageQuotaMetric,
  PackageUsageSummary,
  BeginnerChapterStepProgress,
  EpsServiceTabKey,
  NoticeTargetSelection,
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
import { sanitizeUbtExam, sortUbtExamsSimpleToComplex } from '../utils/ubtExamSanitizer';
import {
  PDF_DICTIONARY_CATEGORIES,
  PDF_DICTIONARY_WORDS,
} from '../data/pdfDictionaryWords';
import {
  callGateway,
  clearGatewayToken,
  clearGatewayTokenCompletelyAsync,
  fetchBootstrapState,
  getGatewayToken,
  invalidateGatewayAuthState,
  isTransientNetworkError,
} from '../utils/gatewayClient';
import {
  computeExpiryDateIso,
  computeLecturerSaleBreakdown,
  computeLecturerWithdrawalFees,
  DEFAULT_LECTURER_PAYOUT_SETTINGS,
  EMPTY_LECTURER_STORE,
  getSaleExpiryStatus,
  LecturerPortalStoreSnapshot,
  resolveEffectiveValidityDays,
  roundLkr,
} from '../utils/lecturerUtils';
import {
  PREMIUM_DURATION_DAYS,
  computeNextPlatformExpiryDate,
  evaluateTargetPlanEligibility,
  normalizeStudentExpiryDateValue,
  resolvePlatformPackageDurationDays,
} from '../utils/packageValidity';
import {
  computeDeterministicLiveOnlineCount,
  stepOrganicLiveOnlineCount,
  getColombo8amCycleKey,
  getColomboDateKey,
  getOrCreateDeviceId,
} from '../utils/deviceId';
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
  ALL_LEGAL_POLICY_KEYS,
  createDefaultLegalPolicies,
  ensurePublisherTermsFeeNotice,
  getLegalPolicyPath,
  type LegalPoliciesMap,
  type LegalPolicyDocument,
  type LegalPolicyKey,
} from '../data/legalPoliciesData';
import {
  clearPersistedLecturer,
  clearPersistedLecturerAsync,
  clearPersistedPublisher,
  clearPersistedUser,
  clearPersistedUserAsync,
  readPersistedLecturerAsync,
  readPersistedLecturerSync,
  readPersistedPublisherAsync,
  readPersistedPublisherSync,
  readPersistedUserAsync,
  readPersistedUserSync,
  sanitizeMobileAuthInput,
  sanitizeMobilePasswordInput,
  savePersistedLecturer,
  savePersistedPublisher,
  savePersistedUser,
} from '../utils/persistentSession';

export type AppViewType =
  | 'home'
  | 'login'
  | 'register'
  | 'packages'
  | 'beginner'
  | 'ubt_exam'
  | 'dashboard'
  | 'questions'
  | 'dictionary'
  | 'admin'
  | 'books'
  | 'audio'
  | 'videos'
  | 'checkout'
  | 'support'
  | 'thankyou'
  | 'publisher'
  | 'publisher_register'
  | 'publisher_terms'
  | 'publisher_privacy'
  | 'lecturer'
  | 'lecturer_promo'
  | 'lecturer_register'
  | 'lecturer_terms'
  | 'lecturer_privacy'
  | 'terms'
  | 'privacy'
  | 'refund'
  | 'notices'
  | 'eps_services';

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
  skipRedirect?: boolean;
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
  paymentMethodsVisibility: PaymentMethodsVisibility;
  updatePaymentMethodsVisibility: (next: PaymentMethodsVisibility) => Promise<boolean>;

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
  lecturerLessonProgress: Record<string, LecturerLessonProgressRecord>;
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
    photoDataUrl?: string;
    bio?: string;
    bankName: string;
    bankBranch: string;
    bankAccountHolder: string;
    bankAccountNumber: string;
    termsAccepted?: boolean;
    privacyAccepted?: boolean;
  }) => Promise<{ success: boolean; error?: string; id?: string }>;
  fetchLecturerDashboard: (lecturerId?: string) => LecturerDashboardPayload | null;
  saveAdminLecturer: (
    payload: Omit<LecturerProfile, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
  ) => Promise<{ ok: boolean; lecturer?: LecturerProfile; error?: string }>;
  toggleAdminLecturerPublish: (lecturerId: string, isPublished: boolean) => Promise<boolean>;
  acceptRejectLecturer: (
    lecturerId: string,
    decision: 'approved' | 'rejected',
    note?: string
  ) => Promise<boolean>;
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
  saveLecturerLessonProgress: (params: {
    courseId: string;
    lessonId: string;
    watched?: boolean;
    watchedSeconds?: number;
    durationSeconds?: number;
    lastPositionSeconds?: number;
  }) => Promise<void>;
  submitLecturerCourseOrder: (payload: {
    lecturerId?: string;
    courseId?: string;
    moduleId?: string;
    lessonId?: string;
    purchaseScope: LecturerPurchaseScope;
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
  hasLecturerItemAccess: (
    courseId: string,
    lessonId?: string,
    lecturerId?: string,
    moduleId?: string
  ) => boolean;
  getLecturerItemAccessStatus: (
    courseId: string,
    lessonId?: string,
    lecturerId?: string,
    moduleId?: string,
    nowMs?: number
  ) => {
    hasAccess: boolean;
    scope?: LecturerPurchaseScope | 'free_preview' | 'admin';
    daysRemaining: number | null;
    expiresAtIso: string | null;
    isExpired: boolean;
  };
  lecturerVideoCart: LecturerVideoCartItem[];
  addToLecturerVideoCart: (item: Omit<LecturerVideoCartItem, 'addedAt'>) => void;
  removeFromLecturerVideoCart: (key: string) => void;
  clearLecturerVideoCart: () => void;
  isInLecturerVideoCart: (key: string) => boolean;
  submitLecturerVideoCartOrders: (payload: {
    items: LecturerVideoCartItem[];
    studentName: string;
    studentWhatsapp: string;
    studentEmail: string;
    paymentMethod: 'payhere' | 'bank' | 'qr';
    transactionId: string;
    slipUrl?: string;
    slipRawFile?: File | null;
  }) => Promise<{ success: boolean; sales?: LecturerSaleRecord[]; cartBatchId?: string; error?: string }>;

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
    | 'login'
    | 'register'
    | 'packages'
    | 'beginner'
    | 'ubt_exam'
    | 'dashboard'
    | 'questions'
    | 'dictionary'
    | 'admin'
    | 'books'
    | 'audio'
    | 'videos'
    | 'checkout'
    | 'support'
    | 'thankyou'
    | 'publisher'
    | 'publisher_register'
    | 'publisher_terms'
    | 'publisher_privacy'
    | 'lecturer'
    | 'lecturer_promo'
    | 'lecturer_register'
    | 'lecturer_terms'
    | 'lecturer_privacy'
    | 'terms'
    | 'privacy'
    | 'refund'
    | 'notices'
    | 'eps_services';
  setActiveView: (
    view:
      | 'home'
      | 'login'
      | 'register'
      | 'packages'
      | 'beginner'
      | 'ubt_exam'
      | 'dashboard'
      | 'questions'
      | 'dictionary'
      | 'admin'
      | 'books'
      | 'audio'
      | 'videos'
      | 'checkout'
      | 'support'
      | 'thankyou'
      | 'publisher'
      | 'publisher_register'
      | 'publisher_terms'
      | 'publisher_privacy'
      | 'lecturer'
      | 'lecturer_promo'
      | 'lecturer_register'
      | 'lecturer_terms'
      | 'lecturer_privacy'
      | 'terms'
      | 'privacy'
      | 'refund'
      | 'notices'
      | 'eps_services'
  ) => void;
  selectedNoticeItem: NoticeTargetSelection | null;
  setSelectedNoticeItem: (sel: NoticeTargetSelection | null) => void;
  openNoticeInPage: (sel: NoticeTargetSelection) => void;
  selectedEpsServiceTab: EpsServiceTabKey;
  setSelectedEpsServiceTab: (tab: EpsServiceTabKey) => void;
  openEpsService: (tab?: EpsServiceTabKey) => void;
  navigateBannerOrNoticeTarget: (targetUrl?: string) => void;
  activeExamId: string | null;
  setActiveExamId: (id: string | null) => void;
  activeModal: 'login' | 'register' | 'checkout' | 'slip_viewer' | null;
  setActiveModal: (modal: 'login' | 'register' | 'checkout' | 'slip_viewer' | null) => void;
  selectedCheckoutPackage: CheckoutPackageSelection;
  setSelectedCheckoutPackage: (pkg: CheckoutPackageSelection) => void;
  checkoutMode: 'plan' | 'lecturer_cart';
  setCheckoutMode: (mode: 'plan' | 'lecturer_cart') => void;
  directCheckoutItems: LecturerVideoCartItem[];
  setDirectCheckoutItems: (items: LecturerVideoCartItem[]) => void;
  openPlanCheckout: (pkg?: CheckoutPackageSelection) => void;
  openLecturerCheckout: (items?: LecturerVideoCartItem[], useCart?: boolean) => void;
  viewingSlipUrl: string | null;
  setViewingSlipUrl: (url: string | null) => void;

  // Separate Paid 60-Lesson Video Package Lifetime Access
  hasVideoPackageAccess: boolean;
  hasPendingVideoOrder: boolean;
  studentHasVideoAccess: (user: User | null | undefined) => boolean;

  // Paid File Download Access:
  // - PDF Books Download: Silver / Gold / Premium / Admin
  // - Audio Pack Download: Premium / Admin ONLY
  canDownloadPaidContent: boolean;
  canDownloadPdfBooks: boolean;
  canDownloadAudioPack: boolean;

  // Dictionary search quota (per device: Guest 20/day, Free Plan 50/day, Silver 100/day, Gold/Premium Unlimited)
  dailyDictionarySearches: number;
  maxDailyDictionarySearches: number;
  incrementDictionarySearch: (wordKey?: string) => boolean;
  hasSearchedWordToday: (wordKey: string) => boolean;
  canSearchDictionary: boolean;

  // Audio Pack Search Quota (Free 10/day, Silver 30/day, Gold/Premium Unlimited)
  audioSearchQuota: {
    used: number;
    max: number;
    limit: number;
    remaining: number;
    unlimited: boolean;
    canSearch: boolean;
    limitReached: boolean;
  };
  recordAudioSearch: (query: string) => Promise<{
    allowed: boolean;
    limitReached: boolean;
    used: number;
    limit: number;
  }>;

  // Question & UBT exam quotas + 8:00 AM daily unlock state & activity analytics
  studentStudyProgress: StudentStudyProgress;
  packageUsageSummary: PackageUsageSummary;
  syncStudyProgress: () => Promise<void>;
  recordStudyActivity: (
    section: 'beginner' | 'books_audio_video',
    amount?: number,
    dedupeKey?: string
  ) => void;
  targetBeginnerModule: string | null;
  setTargetBeginnerModule: (mod: string | null) => void;
  recordBeginnerChapterStep: (
    chapterId: 'chapter1' | 'chapter2' | 'chapter3' | 'chapter4' | 'chapter5',
    step: {
      visitedTab?: string;
      completedSet?: 'set1' | 'set2' | 'set3';
      setScore?: number;
    }
  ) => Promise<void>;
  completeBeginnerChapter: (
    chapterId: 'chapter1' | 'chapter2' | 'chapter3' | 'chapter4' | 'chapter5'
  ) => Promise<{ ok: boolean; error?: string }>;
  acknowledgeBeginnerUnlock: (chapterId: string) => Promise<void>;
  canSolveQuestionToday: () => { allowed: boolean; remaining: number; max: number };
  recordQuestionSolved: (questionId?: string) => void;
  canStartUbtExamToday: () => { allowed: boolean; remaining: number; max: number };

  // Authentication Actions
  login: (identifier: string, password: string, options?: { skipRedirect?: boolean }) => Promise<LoginResult>;
  registerStudent: (payload: RegisterPayload) => Promise<LoginResult>;
  logout: () => void;
  switchUserRole: (role: 'guest' | 'student', tier?: PackageTier) => void;

  // Admin & User actions
  submitPaymentOrder: (order: SubmitOrderPayload) => Promise<SubmitOrderResult>;
  markPaymentSlipViewed: (orderId: string) => Promise<void>;
  approvePaymentOrder: (orderId: string, assignedUsername?: string) => Promise<void>;
  acceptPayHereWebhookSignature: (
    notif: PayHereNotificationRecord
  ) => Promise<{
    success: boolean;
    order?: PaymentOrder;
    student?: User;
    isLecturerCourseOrder?: boolean;
    error?: string;
  }>;
  rejectPaymentOrder: (orderId: string, reason?: string) => Promise<void>;
  markPayHereCredentialsSent: (orderId: string, sent?: boolean) => Promise<boolean>;
  markStudentWhatsAppSent: (studentId: string, sent?: boolean) => Promise<boolean>;
  refreshData: (options?: boolean | { force?: boolean; silent?: boolean }) => Promise<void>;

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
  toggleStudentActivation: (id: string, active: boolean) => Promise<boolean>;
  grantStudentVideoAccess: (id: string, active: boolean) => Promise<void>;

  notification: string | null;
  setNotification: (msg: string | null) => void;
  isDbSyncing: boolean;

  // Egress-safe On-Demand Data Loaders
  questionsCount: number;
  dictionaryCount: number;
  isLoadingQuestions: boolean;
  isLoadingDictionary: boolean;
  ensureQuestionsLoaded: (force?: boolean) => Promise<void>;
  ensureDictionaryLoaded: (force?: boolean) => Promise<void>;
  ensureExamLoaded: (examId: string, force?: boolean) => Promise<UBTExam | null>;
  ensureMyOrdersLoaded: (force?: boolean) => Promise<void>;
  ensureMyAttemptsLoaded: (force?: boolean) => Promise<void>;
  ensureAdminSectionLoaded: (
    section: 'orders' | 'students' | 'attempts' | 'tickets' | 'payhere' | 'reviews' | 'lecturers' | 'all',
    force?: boolean
  ) => Promise<void>;
  fetchOrderSlip: (orderId: string) => Promise<string>;

  // Live Legal Policies (Terms, Privacy, Refund in English & Sinhala)
  legalPolicies: LegalPoliciesMap;
  updateLegalPolicy: (
    key: LegalPolicyKey,
    docs: { en: LegalPolicyDocument; si: LegalPolicyDocument }
  ) => Promise<boolean>;
  resetLegalPolicy: (key: LegalPolicyKey) => Promise<boolean>;

  // Menu Language Switcher (Home Header & Student Dashboard Menus)
  menuLanguage: 'si' | 'en';
  setMenuLanguage: (lang: 'si' | 'en') => void;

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
  if (user.role === 'student' && user.packageTier !== 'free') {
    const normalizedValid = normalizeStudentExpiryDateValue(
      user.packageTier,
      user.packageValidUntil,
      user.activatedAt || user.createdAt
    );
    if (normalizedValid === 'pending') {
      return { user, expired: false };
    }
    if (normalizedValid === 'expired') {
      return {
        user: { ...user, packageTier: 'free', packageValidUntil: 'expired' },
        expired: true,
      };
    }
    const today = new Date().toISOString().split('T')[0];
    if (normalizedValid < today) {
      return {
        user: { ...user, packageTier: 'free', packageValidUntil: 'expired' },
        expired: true,
      };
    }
    if (normalizedValid !== user.packageValidUntil) {
      return {
        user: { ...user, packageValidUntil: normalizedValid },
        expired: false,
      };
    }
  }
  return { user, expired: false };
};

const fileToDataUrl = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Failed to read file'));
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });

export const normalizeFullPhone = (val?: string | null): string => {
  const digits = String(val || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 11 && digits.startsWith('94')) return `0${digits.slice(2)}`;
  if (digits.length === 9 && digits.startsWith('7')) return `0${digits}`;
  return digits;
};

export const doesStudentOwnOrder = (
  user: User | null | undefined,
  order: PaymentOrder | null | undefined
): boolean => {
  if (!user || !order) return false;
  if (user.role === 'admin') return true;
  if (order.studentId && user.id) {
    return order.studentId === user.id;
  }
  const sUsername = (user.username || '').trim().toLowerCase();
  const oUsername = (order.assignedUsername || '').trim().toLowerCase();
  const sPhone = normalizeFullPhone(user.whatsapp);
  const oPhone = normalizeFullPhone(order.whatsapp);
  return Boolean(
    sUsername &&
      oUsername &&
      sUsername === oUsername &&
      sPhone &&
      oPhone &&
      sPhone === oPhone
  );
};

const sanitizeFrontendDailyActivityLog = (
  raw: unknown
): Record<string, DailySectionActivity> => {
  if (!raw || typeof raw !== 'object') return {};
  const obj = raw as Record<string, unknown>;
  const keys = Object.keys(obj)
    .filter((k) => /^\d{4}-\d{2}-\d{2}$/.test(k))
    .sort()
    .slice(-45);
  const out: Record<string, DailySectionActivity> = {};
  for (const k of keys) {
    const r = obj[k];
    if (!r || typeof r !== 'object') continue;
    const item = r as Record<string, unknown>;
    const beginner = Math.max(0, Math.floor(Number(item.beginner ?? 0) || 0));
    const ubtExams = Math.max(0, Math.floor(Number(item.ubtExams ?? 0) || 0));
    const ubtQuestions = Math.max(0, Math.floor(Number(item.ubtQuestions ?? 0) || 0));
    const questionsSolved = Math.max(0, Math.floor(Number(item.questionsSolved ?? 0) || 0));
    const dictionarySearches = Math.max(0, Math.floor(Number(item.dictionarySearches ?? 0) || 0));
    const booksAudioVideo = Math.max(0, Math.floor(Number(item.booksAudioVideo ?? 0) || 0));
    out[k] = {
      date: k,
      beginner,
      ubtExams,
      ubtQuestions,
      questionsSolved,
      dictionarySearches,
      booksAudioVideo,
      total: beginner + ubtExams + questionsSolved + dictionarySearches + booksAudioVideo,
    };
  }
  return out;
};

const applyOptimisticDailyActivity = (
  prog: StudentStudyProgress | undefined,
  section: 'beginner' | 'ubt_exam' | 'questions' | 'dictionary' | 'books_audio_video',
  amount = 1,
  ubtQuestions = 0
): StudentStudyProgress => {
  const cycle = getColombo8amCycleKey();
  const today = getColomboDateKey();
  const base: StudentStudyProgress = prog
    ? {
        ...prog,
        dailyActivityLog: { ...(prog.dailyActivityLog || {}) },
      }
    : {
        ubtNewExamIds: [],
        ubtCompletedExamIds: [],
        ubtBatchCycle: '',
        questionNewIds: [],
        questionCompletedIds: [],
        questionBatchCycle: '',
        audioSearchCycle: cycle,
        audioSearchesToday: [],
        usageCycle: cycle,
        ubtUsedTodayCount: 0,
        questionsUsedTodayCount: 0,
        dictSearchCycle: cycle,
        dictSearchesToday: [],
        dailyActivityLog: {},
        beginnerCompletedChapters: {},
        beginnerChapterProgress: {},
        beginnerUnlockedCount: 1,
      };

  const log = { ...(base.dailyActivityLog || {}) };
  const prevEntry: DailySectionActivity = log[today] || {
    date: today,
    beginner: 0,
    ubtExams: 0,
    ubtQuestions: 0,
    questionsSolved: 0,
    dictionarySearches: 0,
    booksAudioVideo: 0,
    total: 0,
  };
  const amt = Math.max(1, Math.floor(Number(amount) || 1));
  const nextEntry: DailySectionActivity = {
    ...prevEntry,
    date: today,
    beginner: prevEntry.beginner + (section === 'beginner' ? amt : 0),
    ubtExams: prevEntry.ubtExams + (section === 'ubt_exam' ? amt : 0),
    ubtQuestions: prevEntry.ubtQuestions + (section === 'ubt_exam' ? Math.max(0, ubtQuestions) : 0),
    questionsSolved: prevEntry.questionsSolved + (section === 'questions' ? amt : 0),
    dictionarySearches: prevEntry.dictionarySearches + (section === 'dictionary' ? amt : 0),
    booksAudioVideo: prevEntry.booksAudioVideo + (section === 'books_audio_video' ? amt : 0),
    total: 0,
  };
  nextEntry.total =
    nextEntry.beginner +
    nextEntry.ubtExams +
    nextEntry.questionsSolved +
    nextEntry.dictionarySearches +
    nextEntry.booksAudioVideo;
  log[today] = nextEntry;
  return {
    ...base,
    dailyActivityLog: sanitizeFrontendDailyActivityLog(log),
  };
};

const mapStudyProgressFromDb = (raw: any): StudentStudyProgress => {
  const cycle = getColombo8amCycleKey();
  const strArr = (v: unknown) =>
    Array.isArray(v)
      ? Array.from(new Set(v.map((x) => String(x || '').trim()).filter(Boolean)))
      : [];
  if (!raw || typeof raw !== 'object') {
    return {
      ubtNewExamIds: [],
      ubtCompletedExamIds: [],
      ubtBatchCycle: '',
      questionNewIds: [],
      questionCompletedIds: [],
      questionBatchCycle: '',
      audioSearchCycle: cycle,
      audioSearchesToday: [],
      usageCycle: cycle,
      ubtUsedTodayCount: 0,
      questionsUsedTodayCount: 0,
      dictSearchCycle: cycle,
      dictSearchesToday: [],
      dailyActivityLog: {},
      beginnerCompletedChapters: {},
      beginnerChapterProgress: {},
      beginnerUnlockedCount: 1,
    };
  }
  const usageCycle =
    typeof raw.usageCycle === 'string' && raw.usageCycle ? raw.usageCycle : cycle;
  const dictSearchCycle =
    typeof raw.dictSearchCycle === 'string' && raw.dictSearchCycle ? raw.dictSearchCycle : cycle;
  const audioSearchCycle =
    typeof raw.audioSearchCycle === 'string' && raw.audioSearchCycle ? raw.audioSearchCycle : cycle;
  const sameUsageCycle = usageCycle === cycle;
  const beginnerCompletedChapters: Record<string, string> = {};
  if (raw.beginnerCompletedChapters && typeof raw.beginnerCompletedChapters === 'object') {
    for (const [k, v] of Object.entries(raw.beginnerCompletedChapters as Record<string, unknown>)) {
      if (/^chapter[1-5]$/.test(k) && typeof v === 'string' && !Number.isNaN(Date.parse(v))) {
        beginnerCompletedChapters[k] = v;
      }
    }
  }
  const beginnerChapterProgress: Record<string, BeginnerChapterStepProgress> = {};
  if (raw.beginnerChapterProgress && typeof raw.beginnerChapterProgress === 'object') {
    for (const [k, v] of Object.entries(raw.beginnerChapterProgress as Record<string, unknown>)) {
      if (!/^chapter[1-5]$/.test(k) || !v || typeof v !== 'object') continue;
      const item = v as Record<string, unknown>;
      const visitedTabs = Array.isArray(item.visitedTabs)
        ? Array.from(
            new Set(
              item.visitedTabs
                .map((t) => String(t || '').trim())
                .filter((t) => /^[a-z0-9_]{1,32}$/i.test(t))
            )
          ).slice(0, 15)
        : [];
      const completedSets = Array.isArray(item.completedSets)
        ? Array.from(
            new Set(
              item.completedSets
                .map((s) => String(s || '').trim())
                .filter((s) => s === 'set1' || s === 'set2' || s === 'set3')
            )
          )
        : [];
      const setScores: Record<string, number> = {};
      if (item.setScores && typeof item.setScores === 'object') {
        for (const [sk, sv] of Object.entries(item.setScores as Record<string, unknown>)) {
          if (sk === 'set1' || sk === 'set2' || sk === 'set3') {
            setScores[sk] = Math.max(0, Math.floor(Number(sv ?? 0) || 0));
          }
        }
      }
      beginnerChapterProgress[k] = { visitedTabs, completedSets, setScores };
    }
  }
  return {
    ubtNewExamIds: strArr(raw.ubtNewExamIds),
    ubtCompletedExamIds: strArr(raw.ubtCompletedExamIds),
    ubtBatchCycle: typeof raw.ubtBatchCycle === 'string' ? raw.ubtBatchCycle : '',
    ubtLastCompletedAt:
      typeof raw.ubtLastCompletedAt === 'string' ? raw.ubtLastCompletedAt : undefined,
    questionNewIds: strArr(raw.questionNewIds),
    questionCompletedIds: strArr(raw.questionCompletedIds),
    questionBatchCycle: typeof raw.questionBatchCycle === 'string' ? raw.questionBatchCycle : '',
    questionLastCompletedAt:
      typeof raw.questionLastCompletedAt === 'string' ? raw.questionLastCompletedAt : undefined,
    questionCycleRecycled: Boolean(raw.questionCycleRecycled),
    ubtCycleRecycled: Boolean(raw.ubtCycleRecycled),
    audioSearchCycle,
    audioSearchesToday: audioSearchCycle === cycle ? strArr(raw.audioSearchesToday) : [],
    usageCycle,
    ubtUsedTodayCount: sameUsageCycle
      ? Math.max(0, Math.floor(Number(raw.ubtUsedTodayCount ?? 0) || 0))
      : 0,
    questionsUsedTodayCount: sameUsageCycle
      ? Math.max(0, Math.floor(Number(raw.questionsUsedTodayCount ?? 0) || 0))
      : 0,
    dictSearchCycle,
    dictSearchesToday: dictSearchCycle === cycle ? strArr(raw.dictSearchesToday) : [],
    dailyActivityLog: sanitizeFrontendDailyActivityLog(raw.dailyActivityLog),
    beginnerCompletedChapters,
    beginnerChapterProgress,
    beginnerUnlockedCount: Math.max(
      1,
      Math.min(5, Math.floor(Number(raw.beginnerUnlockedCount ?? 1) || 1))
    ),
    beginnerNextUnlockAt:
      typeof raw.beginnerNextUnlockAt === 'string' && !Number.isNaN(Date.parse(raw.beginnerNextUnlockAt))
        ? raw.beginnerNextUnlockAt
        : undefined,
    beginnerNewlyUnlockedChapterId:
      typeof raw.beginnerNewlyUnlockedChapterId === 'string' &&
      /^chapter[1-5]$/.test(raw.beginnerNewlyUnlockedChapterId)
        ? raw.beginnerNewlyUnlockedChapterId
        : undefined,
    beginnerNewlyUnlockedAt:
      typeof raw.beginnerNewlyUnlockedAt === 'string' &&
      !Number.isNaN(Date.parse(raw.beginnerNewlyUnlockedAt))
        ? raw.beginnerNewlyUnlockedAt
        : undefined,
    beginnerSeenUnlockChapterId:
      typeof raw.beginnerSeenUnlockChapterId === 'string' &&
      /^chapter[1-5]$/.test(raw.beginnerSeenUnlockChapterId)
        ? raw.beginnerSeenUnlockChapterId
        : undefined,
    lecturerWatchedLessons: (() => {
      const out: Record<string, string> = {};
      if (raw.lecturerWatchedLessons && typeof raw.lecturerWatchedLessons === 'object') {
        for (const [k, v] of Object.entries(raw.lecturerWatchedLessons as Record<string, unknown>)) {
          if (typeof v === 'string' && v) out[k] = v;
        }
      }
      return out;
    })(),
    lecturerLessonPositions: (() => {
      const out: Record<string, number> = {};
      if (raw.lecturerLessonPositions && typeof raw.lecturerLessonPositions === 'object') {
        for (const [k, v] of Object.entries(raw.lecturerLessonPositions as Record<string, unknown>)) {
          const n = Math.floor(Number(v));
          if (Number.isFinite(n) && n >= 0) out[k] = n;
        }
      }
      return out;
    })(),
  };
};

// Row mappers between database snake_case and Frontend camelCase
const mapStudentFromDb = (row: any): User => {
  const pkgValid = String(row.package_valid_until || 'pending');
  const approvalStatus: User['approvalStatus'] =
    row.approval_status === 'pending' ||
    row.approval_status === 'approved' ||
    row.approval_status === 'rejected'
      ? row.approval_status
      : pkgValid === 'pending'
      ? 'pending'
      : 'approved';
  const isActive =
    row.role === 'admin'
      ? true
      : typeof row.is_active === 'boolean'
      ? Boolean(row.is_active && approvalStatus === 'approved')
      : approvalStatus === 'approved' && pkgValid !== 'pending';

  const mappedProgress = row.study_progress ? mapStudyProgressFromDb(row.study_progress) : undefined;
  const colomboToday = getColomboDateKey();
  const rawDailyQ = Number(row.daily_questions_solved_today ?? 0);
  const rawLastActive = String(row.last_active_date || colomboToday);
  const resolvedDailyQ = mappedProgress
    ? Math.max(
        mappedProgress.questionsUsedTodayCount || 0,
        rawLastActive === colomboToday ? rawDailyQ : 0
      )
    : rawLastActive === colomboToday
    ? rawDailyQ
    : 0;

  const resolvedTier = (row.package_tier as PackageTier) || 'free';
  const anchorIso = row.activated_at || row.registered_at || row.created_at;
  const normalizedPkgValid =
    row.role === 'admin'
      ? pkgValid
      : normalizeStudentExpiryDateValue(resolvedTier, pkgValid, anchorIso);

  return {
    id: String(row.id || ''),
    name: String(row.name || ''),
    email: String(row.email || ''),
    whatsapp: String(row.whatsapp || ''),
    role: row.role === 'admin' ? 'admin' : 'student',
    packageTier: resolvedTier,
    packageValidUntil: normalizedPkgValid,
    isActive,
    approvalStatus,
    activatedAt: row.activated_at || undefined,
    createdAt: row.registered_at || row.created_at || row.activated_at || undefined,
    whatsappSentAt: row.whatsapp_sent_at || undefined,
    whatsappSentBy: row.whatsapp_sent_by || undefined,
    videoPackageActive: Boolean(row.video_package_active),
    avatar: row.avatar || undefined,
    username: row.username || undefined,
    dailyQuestionsSolvedToday: resolvedDailyQ,
    totalQuestionsSolved: Number(row.total_questions_solved ?? 0),
    lastActiveDate: rawLastActive,
    studyProgress: mappedProgress,
  };
};

const mapStudentToDb = (u: User, includeVideoColumn = false) => ({
  id: u.id,
  name: u.name,
  email: u.email,
  whatsapp: u.whatsapp,
  role: u.role,
  package_tier: u.packageTier,
  package_valid_until: u.packageValidUntil || 'pending',
  ...(includeVideoColumn ? { video_package_active: Boolean(u.videoPackageActive) } : {}),
  avatar: u.avatar || null,
  username: u.username || null,
  daily_questions_solved_today: u.dailyQuestionsSolvedToday,
  total_questions_solved: u.totalQuestionsSolved,
  last_active_date: u.lastActiveDate,
});

const mapPackageFromDb = (row: any): PackageConfig => {
  const tier = row.tier as PackageTier;
  const rawUbtLimit = Number(row.daily_ubt_exams_limit ?? (tier === 'silver' ? 2 : tier === 'gold' ? 3 : tier === 'premium' ? 9999 : 1));
  const resolvedUbtLimit = tier === 'gold' && rawUbtLimit === 4 ? 3 : rawUbtLimit;
  const resolvedAudioLimit =
    tier === 'silver' ? 30 : tier === 'gold' || tier === 'premium' ? 9999 : 10;

  const rawDurationDays = Number(row.duration_days ?? 30);
  const resolvedDurationDays =
    tier === 'free'
      ? 0
      : tier === 'premium'
      ? rawDurationDays > 0
        ? rawDurationDays
        : PREMIUM_DURATION_DAYS
      : resolvePlatformPackageDurationDays(tier, rawDurationDays);

  const sanitizeDurationLabel = (txt: string, fallback: string) =>
    /lifetime|සදහටම|සදාකාලික/i.test(txt) ? fallback : txt;

  const rawDurationText = String(row.duration_text || '');
  const rawBadge = String(row.badge || '');
  const rawSubtitle = String(row.subtitle || '');
  const rawFeatures: string[] = Array.isArray(row.features) ? row.features : [];

  return {
    tier,
    name: String(row.name || ''),
    badge:
      tier === 'premium'
        ? sanitizeDurationLabel(rawBadge, 'වැඩිම වාසිය • 2 YEARS')
        : rawBadge,
    subtitle:
      tier === 'premium'
        ? sanitizeDurationLabel(rawSubtitle, 'කාලය: අවුරුදු 2ක් (දින 730) වලංගුයි')
        : rawSubtitle,
    regularPrice: Number(row.regular_price ?? 0),
    discountedPrice: Number(row.discounted_price ?? 0),
    discountPercentage:
      row.discount_percentage !== null && row.discount_percentage !== undefined
        ? Number(row.discount_percentage)
        : undefined,
    durationText:
      tier === 'premium'
        ? sanitizeDurationLabel(rawDurationText, 'අවුරුදු 2 (2 Years)')
        : tier === 'free'
        ? sanitizeDurationLabel(rawDurationText, 'නොමිලේ (Free Plan)')
        : rawDurationText,
    durationDays: resolvedDurationDays,
    dailyQuestionsLimit: Number(row.daily_questions_limit ?? 5),
    dailyUbtExamsLimit: resolvedUbtLimit,
    dailyDictionarySearchesLimit: Number(
      row.tier === 'free' && Number(row.daily_dictionary_searches_limit ?? 50) === 10
        ? 50
        : row.daily_dictionary_searches_limit ?? (row.tier === 'free' ? 50 : 100)
    ),
    dailyAudioSearchesLimit: resolvedAudioLimit,
    features:
      tier === 'premium'
        ? rawFeatures.map((f) =>
            /lifetime/i.test(f) ? f.replace(/lifetime\s*/gi, 'අවුරුදු 2 (2 Years) ') : f
          )
        : rawFeatures,
    isPopular: Boolean(row.is_popular),
  };
};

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

  const resolvedAmount = Number(row.amount ?? 0);
  return {
    id: String(row.id || ''),
    studentId: row.student_id || undefined,
    fullName: String(row.full_name || ''),
    whatsapp: String(row.whatsapp || ''),
    email: String(row.email || ''),
    nic: row.nic || undefined,
    city: row.city || undefined,
    packageTier: ((isVideoTagged ? 'video_course' : row.package_tier) || 'silver') as CheckoutPackageSelection,
    amount: Number.isFinite(resolvedAmount) ? resolvedAmount : 0,
    paymentMethod: (isPayHereTagged ? 'payhere' : row.payment_method || 'bank') as PaymentOrder['paymentMethod'],
    transactionId: String(row.transaction_id || row.id || ''),
    slipUrl: row.slip_url || undefined,
    hasInlineSlip: Boolean(
      row.has_inline_slip || (typeof row.slip_url === 'string' && row.slip_url.startsWith('inline-slip://'))
    ),
    slipStoragePath: row.slip_storage_path || undefined,
    status: (row.status as 'pending' | 'approved' | 'rejected') || 'pending',
    submittedAt: String(row.submitted_at || row.approved_at || row.created_at || new Date().toISOString()),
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
  ...(o.studentId ? { student_id: o.studentId } : {}),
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
  id: String(row.id || ''),
  type: (row.type as 'reading' | 'listening') || 'reading',
  chapter: Number(row.chapter ?? 1),
  questionKorean: String(row.question_korean || ''),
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
      id: String(row.id || ''),
      title: String(row.title || ''),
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
    id: String(row.id || ''),
    title: String(row.title || ''),
    sinhalaTitle: row.sinhala_title || undefined,
    description: row.description || undefined,
    durationMinutes: Number(row.duration_minutes ?? 50),
    totalMarks: Number(row.total_marks ?? 200),
    packageTier: (row.package_tier as UBTExam['packageTier']) || 'all',
    isFreeOnHomepage: Boolean(row.is_free_on_homepage),
    questions: rawQuestions,
    questionCount:
      rawQuestions.length > 0
        ? rawQuestions.length
        : typeof row.question_count === 'number' && Number.isFinite(row.question_count)
        ? row.question_count
        : 0,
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
  id: String(row.id || ''),
  korean: String(row.korean || ''),
  pronunciation: String(row.pronunciation || ''),
  sinhala: String(row.sinhala || ''),
  english: row.english || undefined,
  category: String(row.category || ''),
  exampleSentenceKorean: row.example_sentence_korean || undefined,
  exampleSentenceSinhala: row.example_sentence_sinhala || undefined,
  dateAdded: String(row.date_added || new Date().toISOString()),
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
  const [isDbSyncing, setIsDbSyncing] = useState(false);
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
    const builtInById = new Map<string, UBTExam>(COMPLEX_UBT_EXAMS.map((ex) => [ex.id, ex]));
    const seenIds = new Set<string>();
    const merged: UBTExam[] = [];

    for (const remoteExam of remoteList) {
      if (!remoteExam?.id || seenIds.has(remoteExam.id)) continue;
      seenIds.add(remoteExam.id);
      if (deletedExamIdsRef.current.has(remoteExam.id)) continue;
      const builtIn = builtInById.get(remoteExam.id);
      merged.push(builtIn ? builtIn : sanitizeUbtExam(remoteExam));
    }

    for (const builtIn of COMPLEX_UBT_EXAMS) {
      if (!seenIds.has(builtIn.id) && !deletedExamIdsRef.current.has(builtIn.id)) {
        merged.push(builtIn);
        seenIds.add(builtIn.id);
      }
    }

    return sortUbtExamsSimpleToComplex(merged);
  }, []);

  const [exams, setExams] = useState<UBTExam[]>(() => sortUbtExamsSimpleToComplex([...COMPLEX_UBT_EXAMS]));
  const [questions, setQuestions] = useState<Question[]>([]);
  const [questionsCount, setQuestionsCount] = useState<number>(0);
  const [dictionaryCount, setDictionaryCount] = useState<number>(PDF_DICTIONARY_WORDS.length);
  const [isLoadingQuestions, setIsLoadingQuestions] = useState(false);
  const [isLoadingDictionary, setIsLoadingDictionary] = useState(false);

  const examsRef = useRef<UBTExam[]>(exams);
  examsRef.current = exams;
  const questionsRef = useRef<Question[]>(questions);
  questionsRef.current = questions;
  const questionDbSyncInFlightRef = useRef(false);
  const hasHydratedQuestionsFromDbRef = useRef(false);
  const questionsLoadedRef = useRef(false);
  const questionsInflightRef = useRef<Promise<void> | null>(null);
  const dictLoadedRef = useRef(false);
  const dictInflightRef = useRef<Promise<void> | null>(null);
  const examLoadedIdsRef = useRef<Set<string>>(new Set());
  const examInflightRef = useRef<Map<string, Promise<UBTExam | null>>>(new Map());
  const myOrdersLoadedRef = useRef(false);
  const myAttemptsLoadedRef = useRef(false);
  const adminSectionsLoadedRef = useRef<Set<string>>(new Set());
  const orderSlipCacheRef = useRef<Map<string, string>>(new Map());

  const areQuestionRecordsEqual = (a: Question, b: Question): boolean => {
    if (
      a.type !== b.type ||
      Number(a.chapter) !== Number(b.chapter) ||
      (a.questionKorean || '') !== (b.questionKorean || '') ||
      (a.questionSinhala || '') !== (b.questionSinhala || '') ||
      (a.audioScriptKorean || '') !== (b.audioScriptKorean || '') ||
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
        (optsA[i].audioScriptKorean || '') !== (optsB[i].audioScriptKorean || '') ||
        (optsA[i].imageUrl || '') !== (optsB[i].imageUrl || '')
      ) {
        return false;
      }
    }
    return true;
  };

  const upsertQuestionsInBatches = async (list: Question[]) => {
    if (currentUserRef.current?.role !== 'admin') return;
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
      for (let i = 0; i < dedupedList.length; i += BATCH_SIZE) {
        if (typeof navigator !== 'undefined' && navigator.onLine === false) break;
        const chunk = dedupedList.slice(i, i + BATCH_SIZE).map(mapQuestionToDb);
        await callGateway('admin_upsert_row', {
          table: 'questions',
          row: chunk,
        }).catch(() => {});
        if (i + BATCH_SIZE < dedupedList.length) {
          await new Promise((res) => setTimeout(res, 60));
        }
      }
    } catch (err) {
      const isHidden = typeof document !== 'undefined' && document.visibilityState === 'hidden';
      if (!isHidden) {
        console.warn('[Gateway] upsertQuestionsInBatches exception:', err);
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

  const [paymentMethodsVisibility, setPaymentMethodsVisibility] = useState<PaymentMethodsVisibility>({
    payhere: true,
    bank: true,
    qr: true,
  });
  const paymentMethodsVisibilityRef = useRef<PaymentMethodsVisibility>(paymentMethodsVisibility);
  useEffect(() => {
    paymentMethodsVisibilityRef.current = paymentMethodsVisibility;
  }, [paymentMethodsVisibility]);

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
  const hasAdminPaymentSessionRef = useRef(false);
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
  const [liveMembersCount, setLiveMembersCount] = useState<number>(() =>
    computeDeterministicLiveOnlineCount()
  );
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

  const [packages, setPackages] = useState<PackageConfig[]>(INITIAL_PACKAGES);

  const [lecturerStore, setLecturerStore] = useState<LecturerPortalStoreSnapshot>(EMPTY_LECTURER_STORE);
  const lecturerStoreRef = useRef<LecturerPortalStoreSnapshot>(lecturerStore);
  lecturerStoreRef.current = lecturerStore;
  const hasDedicatedLecturerTablesRef = useRef<boolean>(false);

  const [lecturerLessonProgress, setLecturerLessonProgress] = useState<
    Record<string, LecturerLessonProgressRecord>
  >({});
  const lecturerLessonProgressRef = useRef<Record<string, LecturerLessonProgressRecord>>(
    lecturerLessonProgress
  );
  lecturerLessonProgressRef.current = lecturerLessonProgress;

  const [lecturerVideoCart, setLecturerVideoCart] = useState<LecturerVideoCartItem[]>(() => {
    try {
      const raw = localStorage.getItem('eps_lecturer_video_cart_v1');
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const lecturerVideoCartRef = useRef<LecturerVideoCartItem[]>(lecturerVideoCart);
  lecturerVideoCartRef.current = lecturerVideoCart;

  const initialLecturerSession = readPersistedLecturerSync();
  const [loggedInLecturerId, setLoggedInLecturerId] = useState<string | null>(
    () => initialLecturerSession?.lecturerId || null
  );

  const getEpsServicePath = (tab: EpsServiceTabKey): string => {
    switch (tab) {
      case 'registration':
        return '/eps-services/exam-registration';
      case 'admission':
        return '/eps-services/admission';
      case 'dates':
        return '/eps-services/exam-dates';
      case 'passport':
        return '/eps-services/passport';
      case 'news':
        return '/eps-services/eps-news';
      default:
        return '/eps-services';
    }
  };

  const getEpsServiceTabFromPathname = (rawPathname?: string): EpsServiceTabKey => {
    try {
      const normalized = (rawPathname ?? window.location.pathname)
        .replace(/\/+$/, '')
        .toLowerCase();
      if (
        normalized === '/eps-services/exam-registration' ||
        normalized === '/eps-services/registration'
      ) {
        return 'registration';
      }
      if (normalized === '/eps-services/admission') return 'admission';
      if (
        normalized === '/eps-services/exam-dates' ||
        normalized === '/eps-services/dates'
      ) {
        return 'dates';
      }
      if (normalized === '/eps-services/passport') return 'passport';
      if (
        normalized === '/eps-services/eps-news' ||
        normalized === '/eps-services/news'
      ) {
        return 'news';
      }
    } catch {}
    return 'all';
  };

  const getPathForView = (
    view: AppViewType,
    epsTabOverride?: EpsServiceTabKey
  ): string => {
    switch (view) {
      case 'home':
        return '/';
      case 'login':
        return '/login';
      case 'register':
        return '/register';
      case 'packages':
        return '/packages';
      case 'beginner':
        return '/beginner-korean';
      case 'ubt_exam':
        return '/ubt-exams';
      case 'questions':
        return '/question-bank';
      case 'dictionary':
        return '/dictionary';
      case 'books':
        return '/books-and-audio';
      case 'audio':
        return '/audio-pack';
      case 'videos':
        return '/video-courses';
      case 'notices':
        return '/notifications';
      case 'eps_services':
        return getEpsServicePath(epsTabOverride ?? 'all');
      case 'publisher_register':
        return '/publisher/register';
      case 'publisher_terms':
        return '/publisher/terms';
      case 'publisher_privacy':
        return '/publisher/privacy';
      case 'lecturer_promo':
        return '/lecturer/join';
      case 'lecturer_register':
        return '/lecturer/register';
      case 'lecturer_terms':
        return '/lecturer/terms';
      case 'lecturer_privacy':
        return '/lecturer/privacy';
      default:
        return `/${view}`;
    }
  };

  const getViewFromPathname = (): AppViewType | null => {
    try {
      const normalized = window.location.pathname.replace(/\/+$/, '').toLowerCase();
      if (normalized === '' || normalized === '/') return null;
      if (normalized === '/login') return 'login';
      if (normalized === '/register') return 'register';
      if (normalized === '/packages') return 'packages';
      if (normalized === '/beginner-korean' || normalized === '/beginner') return 'beginner';
      if (normalized === '/ubt-exams' || normalized === '/ubt-exam' || normalized === '/ubt_exam') return 'ubt_exam';
      if (normalized === '/question-bank' || normalized === '/questions') return 'questions';
      if (normalized === '/dictionary') return 'dictionary';
      if (normalized === '/books-and-audio' || normalized === '/books') return 'books';
      if (normalized === '/audio-pack' || normalized === '/audio') return 'audio';
      if (normalized === '/video-courses' || normalized === '/videos') return 'videos';
      if (normalized === '/checkout') return 'checkout';
      if (normalized === '/dashboard') return 'dashboard';
      if (normalized === '/admin') return 'admin';
      if (normalized === '/terms') return 'terms';
      if (normalized === '/privacy') return 'privacy';
      if (normalized === '/refund') return 'refund';
      if (normalized === '/support') return 'support';
      if (normalized === '/notifications' || normalized === '/notices') return 'notices';
      if (
        normalized === '/eps-services' ||
        normalized === '/eps_services' ||
        normalized.startsWith('/eps-services/')
      ) {
        return 'eps_services';
      }
      if (normalized === '/thankyou' || normalized === '/payhere-return') return 'thankyou';
      if (normalized === '/publisher/register') return 'publisher_register';
      if (normalized === '/publisher/terms') return 'publisher_terms';
      if (normalized === '/publisher/privacy') return 'publisher_privacy';
      if (normalized === '/publisher' || normalized.startsWith('/publisher/')) return 'publisher';
      if (normalized === '/lecturer/join' || normalized === '/lecturer/promo' || normalized === '/lecturers-join') return 'lecturer_promo';
      if (normalized === '/lecturer/register') return 'lecturer_register';
      if (normalized === '/lecturer/terms') return 'lecturer_terms';
      if (normalized === '/lecturer/privacy') return 'lecturer_privacy';
      if (normalized === '/lecturer' || normalized.startsWith('/lecturer/')) return 'lecturer';
    } catch {}
    return null;
  };

  const [activeView, setActiveViewState] = useState<AppViewType>(() => {
    const routeView = getViewFromPathname();
    if (routeView) return routeView;
    const saved = readPersistedUserSync<User>();
    if (saved?.role === 'admin') return 'admin';
    if (saved?.role === 'student') return 'dashboard';
    return 'home';
  });

  const [selectedEpsServiceTab, setSelectedEpsServiceTabState] = useState<EpsServiceTabKey>(() =>
    getEpsServiceTabFromPathname()
  );

  const setActiveView = useCallback((nextView: AppViewType) => {
    setActiveViewState(nextView);
    try {
      const targetPath = getPathForView(
        nextView,
        nextView === 'eps_services' ? selectedEpsServiceTab : undefined
      );
      if (window.location.pathname !== targetPath) {
        window.history.pushState({}, '', targetPath);
      }
      window.scrollTo({ top: 0, behavior: 'auto' });
    } catch {}
  }, [selectedEpsServiceTab]);

  useEffect(() => {
    const handlePopState = () => {
      const routeView = getViewFromPathname();
      if (routeView === 'eps_services') {
        setSelectedEpsServiceTabState(getEpsServiceTabFromPathname());
      }
      if (routeView) {
        setActiveViewState(routeView);
      } else {
        setActiveViewState(() => {
          if (currentUser?.role === 'admin') return 'admin';
          if (currentUser?.role === 'student') return 'dashboard';
          return 'home';
        });
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [currentUser?.role]);

  const [activeExamId, setActiveExamId] = useState<string | null>(null);
  const [activeModal, setActiveModalState] = useState<'login' | 'register' | 'checkout' | 'slip_viewer' | null>(null);
  const setActiveModal = useCallback(
    (modal: 'login' | 'register' | 'checkout' | 'slip_viewer' | null) => {
      if (modal === 'checkout') {
        setActiveModalState(null);
        setActiveView('checkout');
        return;
      }
      if (modal === 'login') {
        setActiveModalState(null);
        setActiveView('login');
        return;
      }
      if (modal === 'register') {
        setActiveModalState(null);
        setActiveView('register');
        return;
      }
      setActiveModalState(modal);
    },
    [setActiveView]
  );
  const [selectedCheckoutPackage, setSelectedCheckoutPackage] = useState<CheckoutPackageSelection>('premium');
  const [checkoutMode, setCheckoutMode] = useState<'plan' | 'lecturer_cart'>('plan');
  const [directCheckoutItems, setDirectCheckoutItems] = useState<LecturerVideoCartItem[]>([]);
  const [targetBeginnerModule, setTargetBeginnerModule] = useState<string | null>(null);
  const [selectedNoticeItem, setSelectedNoticeItem] = useState<NoticeTargetSelection | null>(null);
  const [viewingSlipUrl, setViewingSlipUrl] = useState<string | null>(null);
  const [notification, setNotification] = useState<string | null>(null);
  const [menuLanguage, setMenuLanguageState] = useState<'si' | 'en'>(() => {
    try {
      const saved = window.localStorage.getItem('eps_menu_language');
      if (saved === 'si' || saved === 'en') return saved;
    } catch {}
    return 'en';
  });
  const setMenuLanguage = useCallback((lang: 'si' | 'en') => {
    setMenuLanguageState(lang);
    try {
      window.localStorage.setItem('eps_menu_language', lang);
    } catch {}
  }, []);

  const openPlanCheckout = useCallback(
    (pkg: CheckoutPackageSelection = 'premium') => {
      setSelectedCheckoutPackage(pkg);
      setCheckoutMode('plan');
      setDirectCheckoutItems([]);
      setActiveModalState(null);
      setActiveView('checkout');
    },
    [setActiveView]
  );

  const openLecturerCheckout = useCallback(
    (items?: LecturerVideoCartItem[], useCart = false) => {
      setCheckoutMode('lecturer_cart');
      if (!useCart && items && items.length > 0) {
        setDirectCheckoutItems(items);
      } else {
        setDirectCheckoutItems([]);
      }
      setActiveModalState(null);
      setActiveView('checkout');
    },
    [setActiveView]
  );

  const setSelectedEpsServiceTab = useCallback((tab: EpsServiceTabKey) => {
    setSelectedEpsServiceTabState(tab);
    try {
      const targetPath = getEpsServicePath(tab);
      if (window.location.pathname !== targetPath) {
        window.history.pushState({}, '', targetPath);
      }
    } catch {}
  }, []);

  const openNoticeInPage = useCallback(
    (sel: NoticeTargetSelection) => {
      setSelectedNoticeItem(sel);
      setActiveView('notices');
    },
    [setActiveView]
  );

  const openEpsService = useCallback(
    (tab: EpsServiceTabKey = 'all') => {
      setSelectedEpsServiceTabState(tab);
      setActiveViewState('eps_services');
      try {
        const targetPath = getEpsServicePath(tab);
        if (window.location.pathname !== targetPath) {
          window.history.pushState({}, '', targetPath);
        }
        window.scrollTo({ top: 0, behavior: 'auto' });
      } catch {}
    },
    []
  );

  const navigateBannerOrNoticeTarget = useCallback(
    (rawTarget?: string) => {
      const target = String(rawTarget || '').trim();
      if (
        !target ||
        target === '#notices' ||
        target === 'notices' ||
        target === '/notices' ||
        target === '/notifications'
      ) {
        setActiveView('notices');
        return;
      }
      if (target === 'login' || target === '/login') {
        setActiveView('login');
        return;
      }
      if (target === 'register' || target === '/register') {
        setActiveView('register');
        return;
      }
      if (target === 'packages' || target === '/packages') {
        setActiveView('packages');
        return;
      }
      if (
        target === '#eps_services' ||
        target === 'eps_services' ||
        target === '/eps-services'
      ) {
        openEpsService('all');
        return;
      }
      if (
        target === 'eps_registration' ||
        target === '/eps-services/exam-registration' ||
        target === '/eps-services/registration'
      ) {
        openEpsService('registration');
        return;
      }
      if (target === 'eps_admission' || target === '/eps-services/admission') {
        openEpsService('admission');
        return;
      }
      if (
        target === 'eps_dates' ||
        target === '/eps-services/exam-dates' ||
        target === '/eps-services/dates'
      ) {
        openEpsService('dates');
        return;
      }
      if (target === 'eps_passport' || target === '/eps-services/passport') {
        openEpsService('passport');
        return;
      }
      if (
        target === 'eps_news' ||
        target === '/eps-services/eps-news' ||
        target === '/eps-services/news'
      ) {
        openEpsService('news');
        return;
      }
      if (target === 'checkout_premium' || target === 'checkout_gold' || target === 'checkout_silver' || target === 'checkout_video') {
        const tier =
          target === 'checkout_gold'
            ? 'gold'
            : target === 'checkout_silver'
            ? 'silver'
            : target === 'checkout_video'
            ? 'video_course'
            : 'premium';
        setSelectedCheckoutPackage(tier);
        setActiveView('checkout');
        return;
      }
      if (target === 'checkout' || target === '/checkout') {
        setSelectedCheckoutPackage('premium');
        setActiveView('checkout');
        return;
      }
      if (target === 'ubt_exam' || target === '/ubt-exam' || target === '/ubt-exams') {
        setActiveView('ubt_exam');
        return;
      }
      if (target === 'beginner' || target === '/beginner' || target === '/beginner-korean') {
        setActiveView('beginner');
        return;
      }
      if (target === 'questions' || target === '/questions' || target === '/question-bank') {
        setActiveView('questions');
        return;
      }
      if (target === 'dictionary' || target === '/dictionary') {
        setActiveView('dictionary');
        return;
      }
      if (target === 'books' || target === '/books' || target === '/books-and-audio') {
        setActiveView('books');
        return;
      }
      if (target === 'audio' || target === '/audio' || target === '/audio-pack') {
        setActiveView('audio');
        return;
      }
      if (target === 'videos' || target === '/videos' || target === '/video-courses') {
        setActiveView('videos');
        return;
      }
      if (target === 'support' || target === '/support') {
        setActiveView('support');
        return;
      }
      if (target.startsWith('#')) {
        const isStu = currentUserRef.current?.role === 'student';
        if (isStu) {
          if (target === '#packages') {
            setActiveView('packages');
            return;
          }
          setActiveView('dashboard');
          return;
        }
        if (target === '#packages') {
          setActiveView('packages');
          return;
        }
        setActiveView('home');
        window.setTimeout(() => {
          const el = document.querySelector(target);
          el?.scrollIntoView({ behavior: 'smooth' });
        }, 80);
        return;
      }
      if (/^https?:\/\//i.test(target)) {
        try {
          const u = new URL(target);
          if (u.protocol === 'https:' || u.protocol === 'http:') {
            window.open(u.toString(), '_blank', 'noopener,noreferrer');
          }
        } catch {}
        return;
      }
      setActiveView('notices');
    },
    [openEpsService, setActiveView]
  );

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const tierParam = (params.get('checkout') || '').trim().toLowerCase();
      if (
        tierParam === 'silver' ||
        tierParam === 'gold' ||
        tierParam === 'premium' ||
        tierParam === 'video_course'
      ) {
        setSelectedCheckoutPackage(tierParam);
        setActiveView('checkout');
        params.delete('checkout');
        const nextQs = params.toString();
        const nextUrl = `${window.location.pathname}${nextQs ? `?${nextQs}` : ''}${window.location.hash}`;
        window.history.replaceState({}, '', nextUrl);
      }
    } catch {}
  }, [setActiveView]);

  // ==================== CLEANUP EXPIRED PAYMENT SLIPS (3 DAYS) & REJECTED ORDERS (7 DAYS) ====================
  const runExpiredSlipCleanup = useCallback(async (_existingOrders?: any[]): Promise<string[]> => {
    if (currentUserRef.current?.role !== 'admin') return [];
    try {
      const res = await callGateway<{ cleanedIds?: string[] }>('admin_run_expired_slip_cleanup', {});
      const cleanedIds = Array.isArray(res.cleanedIds) ? res.cleanedIds : [];
      if (cleanedIds.length > 0) {
        const cleanSet = new Set(cleanedIds);
        setOrders((prev) =>
          prev
            .filter((o) => !(o.status === 'rejected' && cleanSet.has(o.id)))
            .map((o) => (cleanSet.has(o.id) ? { ...o, slipUrl: undefined, slipStoragePath: undefined } : o))
        );
      }
      return cleanedIds;
    } catch {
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
  const authEpochRef = useRef(0);
  const isLoggingOutRef = useRef(false);
  const lecturerAuthEpochRef = useRef(0);
  const isLoggingOutLecturerRef = useRef(false);
  const inflightRefreshRef = useRef<Promise<void> | null>(null);
  const realtimeDebounceRef = useRef<number | null>(null);
  const lastSyncCompletedAtRef = useRef<number>(0);
  const syncFingerprintsRef = useRef<Record<string, string>>({});
  const pendingWhatsappOverridesRef = useRef<
    Map<string, { whatsappSentAt?: string; whatsappSentBy?: string; expiresAt: number }>
  >(new Map());

  const commitIfChanged = useCallback(
    <T,>(key: string, nextValue: T, setter: React.Dispatch<React.SetStateAction<T>>) => {
      try {
        const nextHash = JSON.stringify(nextValue);
        if (syncFingerprintsRef.current[key] === nextHash) {
          return false;
        }
        syncFingerprintsRef.current[key] = nextHash;
      } catch {}
      setter(nextValue);
      return true;
    },
    []
  );

  // ==================== FULL LIVE SYNC VIA SERVER GATEWAY (/api/bootstrap) ====================
  const refreshData = useCallback(async (options?: boolean | { force?: boolean; silent?: boolean }) => {
    const force = typeof options === 'boolean' ? options : Boolean(options?.force);
    const silent = typeof options === 'object' && options !== null ? Boolean(options.silent) : false;

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return;
    }
    if (isLoggingOutRef.current) {
      return;
    }
    if (inflightRefreshRef.current && !force) {
      return inflightRefreshRef.current;
    }
    if (silent && !force && Date.now() - lastSyncCompletedAtRef.current < 300_000) {
      return;
    }

    const seq = ++refreshSeqRef.current;
    const authEpochAtStart = authEpochRef.current;
    const lecEpochAtStart = lecturerAuthEpochRef.current;
    if (!silent) {
      setIsDbSyncing(true);
    }

    const job = (async () => {
      try {
        const res = await fetchBootstrapState<{
        ok?: boolean;
        session?: Record<string, any>;
        capabilities?: Record<string, any>;
        data?: Record<string, any>;
      }>({ force });
      if (
        seq !== refreshSeqRef.current ||
        authEpochAtStart !== authEpochRef.current ||
        isLoggingOutRef.current
      ) {
        return;
      }
      if (!res?.ok || !res.data) return;

      const { session, capabilities: caps, data } = res;

      if (typeof caps?.hasDedicatedResourceTable === 'boolean') {
        hasDedicatedResourceTableRef.current = caps.hasDedicatedResourceTable;
      }
      if (typeof caps?.hasResourceCategoryColumn === 'boolean') {
        hasResourceCategoryColumnRef.current = caps.hasResourceCategoryColumn;
      }
      if (typeof caps?.hasDedicatedVideoTable === 'boolean') {
        hasDedicatedVideoTableRef.current = caps.hasDedicatedVideoTable;
      }
      if (typeof caps?.hasDedicatedPayHereTable === 'boolean') {
        hasDedicatedPayHereTableRef.current = caps.hasDedicatedPayHereTable;
        setPayhereSecurityActive(caps.hasDedicatedPayHereTable);
      }
      if (typeof caps?.hasDedicatedLegalTable === 'boolean') {
        hasDedicatedLegalTableRef.current = caps.hasDedicatedLegalTable;
      }
      if (typeof caps?.hasDedicatedTicketTable === 'boolean') {
        hasDedicatedTicketTableRef.current = caps.hasDedicatedTicketTable;
      }
      if (typeof caps?.hasDedicatedLecturerTables === 'boolean') {
        hasDedicatedLecturerTablesRef.current = caps.hasDedicatedLecturerTables;
      }
      if (typeof caps?.hasStudentsVideoColumn === 'boolean') {
        hasStudentsVideoColumnRef.current = caps.hasStudentsVideoColumn;
      }

      if (session?.hasAdminPaymentSession) {
        hasAdminPaymentSessionRef.current = true;
        setNeedsAdminPaymentUnlock(false);
      } else {
        hasAdminPaymentSessionRef.current = false;
      }

      if (
        session?.lecturerId &&
        !isLoggingOutLecturerRef.current &&
        lecturerAuthEpochRef.current === lecEpochAtStart
      ) {
        setLoggedInLecturerId(session.lecturerId);
      }
      if (session?.hasPublisherSession) {
        setIsPublisherLoggedIn(true);
      }

      if (session?.role === 'student' && data.selfStudent) {
        const mappedSelf = mapStudentFromDb(data.selfStudent);
        const { user: checkedSelf } = checkPackageExpired(mappedSelf);
        commitIfChanged<User | null>('currentUser', checkedSelf, setCurrentUser);

        // Merge lecturer lesson watched progress from dedicated table + study_progress fallback
        const nextProgressMap: Record<string, LecturerLessonProgressRecord> = {};
        const watchedMap = checkedSelf.studyProgress?.lecturerWatchedLessons || {};
        const posMap = checkedSelf.studyProgress?.lecturerLessonPositions || {};
        for (const [lid, completedAt] of Object.entries(watchedMap)) {
          nextProgressMap[lid] = {
            lessonId: lid,
            courseId: '',
            watched: true,
            watchedSeconds: 0,
            durationSeconds: 0,
            lastPositionSeconds: posMap[lid] || 0,
            completedAt,
            updatedAt: completedAt || new Date().toISOString(),
          };
        }
        for (const [lid, pos] of Object.entries(posMap)) {
          if (!nextProgressMap[lid]) {
            nextProgressMap[lid] = {
              lessonId: lid,
              courseId: '',
              watched: false,
              watchedSeconds: 0,
              durationSeconds: 0,
              lastPositionSeconds: pos,
              updatedAt: new Date().toISOString(),
            };
          }
        }
        if (Array.isArray(data.lecturerLessonProgress)) {
          for (const row of data.lecturerLessonProgress) {
            const lid = String(row.lesson_id || '');
            if (!lid) continue;
            const prev = nextProgressMap[lid];
            nextProgressMap[lid] = {
              lessonId: lid,
              courseId: String(row.course_id || prev?.courseId || ''),
              watched: Boolean(row.watched || prev?.watched),
              watchedSeconds: Math.max(Number(row.watched_seconds ?? 0), prev?.watchedSeconds ?? 0),
              durationSeconds: Math.max(Number(row.duration_seconds ?? 0), prev?.durationSeconds ?? 0),
              lastPositionSeconds: Number(row.last_position_seconds ?? prev?.lastPositionSeconds ?? 0),
              completedAt: row.completed_at || prev?.completedAt || undefined,
              updatedAt: String(row.updated_at || prev?.updatedAt || new Date().toISOString()),
            };
          }
        }
        commitIfChanged('lecturerLessonProgress', nextProgressMap, setLecturerLessonProgress);
      } else if (session?.role === 'admin') {
        const nextAdmin: User =
          currentUserRef.current?.role === 'admin'
            ? currentUserRef.current
            : {
                id: session.userId || 'admin',
                name: 'Administrator',
                email: '',
                whatsapp: '',
                role: 'admin',
                packageTier: 'premium',
                packageValidUntil: 'unlimited',
                isActive: true,
                approvalStatus: 'approved',
                username: session.username || '',
                dailyQuestionsSolvedToday: 0,
                totalQuestionsSolved: 0,
                lastActiveDate: new Date().toISOString().split('T')[0],
              };
        commitIfChanged<User | null>('currentUser', nextAdmin, setCurrentUser);
      } else if (session?.role === 'guest') {
        if (!session?.lecturerId && !session?.hasPublisherSession && !session?.hasAdminPaymentSession) {
          clearGatewayToken();
        }
        clearPersistedUser();
        commitIfChanged<Record<string, LecturerLessonProgressRecord>>(
          'lecturerLessonProgress',
          {},
          setLecturerLessonProgress
        );
        if (currentUserRef.current) {
          syncFingerprintsRef.current['currentUser'] = 'null';
          setCurrentUser(null);
        }
      }

      if (Array.isArray(data.packages) && data.packages.length > 0) {
        const orderRank: Record<string, number> = { free: 0, silver: 1, gold: 2, premium: 3 };
        const mapped = data.packages
          .map(mapPackageFromDb)
          .sort((a: PackageConfig, b: PackageConfig) => (orderRank[a.tier] ?? 9) - (orderRank[b.tier] ?? 9));
        commitIfChanged('packages', mapped, setPackages);
      }

      const isSlimBootstrap = Boolean(caps?.egressOptimized);

      if (typeof data.questionsCount === 'number' && data.questionsCount >= 0) {
        setQuestionsCount((prev) =>
          questionsLoadedRef.current ? Math.max(prev, data.questionsCount) : data.questionsCount
        );
      }
      if (typeof data.dictionaryCount === 'number' && data.dictionaryCount >= 0) {
        setDictionaryCount((prev) =>
          dictLoadedRef.current
            ? Math.max(prev, data.dictionaryCount)
            : Math.max(PDF_DICTIONARY_WORDS.length, data.dictionaryCount)
        );
      }

      if (session?.role === 'admin' && Array.isArray(data.students) && (!isSlimBootstrap || data.students.length > 0)) {
        const nowMs = Date.now();
        pendingWhatsappOverridesRef.current.forEach((ov, sid) => {
          if (ov.expiresAt <= nowMs) {
            pendingWhatsappOverridesRef.current.delete(sid);
          }
        });
        const mappedStudents = data.students.map((row: any) => {
          const checked = checkPackageExpired(mapStudentFromDb(row)).user;
          const ov = pendingWhatsappOverridesRef.current.get(checked.id);
          if (ov && ov.expiresAt > nowMs) {
            return {
              ...checked,
              whatsappSentAt: ov.whatsappSentAt,
              whatsappSentBy: ov.whatsappSentBy,
            };
          }
          return checked;
        });
        commitIfChanged('users', mappedStudents, setUsers);
      } else if (session?.role === 'student' && data.selfStudent) {
        commitIfChanged('users', [checkPackageExpired(mapStudentFromDb(data.selfStudent)).user], setUsers);
      } else if (session?.role === 'guest') {
        commitIfChanged<User[]>('users', [], setUsers);
      }

      if (Array.isArray(data.orders) && (!isSlimBootstrap || data.orders.length > 0)) {
        const mappedOrders = data.orders.map(mapOrderFromDb);
        const changed = commitIfChanged('orders', mappedOrders, setOrders);
        if (session?.role === 'admin' && changed) {
          void runExpiredSlipCleanup();
        }
      }

      if (Array.isArray(data.payhereNotifications) && (!isSlimBootstrap || data.payhereNotifications.length > 0)) {
        commitIfChanged(
          'payhereNotifications',
          data.payhereNotifications.map(mapPayHereNotifFromDb),
          setPayhereNotifications
        );
      }

      if (Array.isArray(data.payherePaymentLinks) && data.payherePaymentLinks.length > 0) {
        commitIfChanged(
          'payherePaymentLinks',
          data.payherePaymentLinks.map(mapPayHereLinkFromDb),
          setPayherePaymentLinks
        );
      }

      const bankAccountList = Array.isArray(data.bankAccounts)
        ? data.bankAccounts.map(mapBankAccountFromDb)
        : [];
      const qrMethodList = Array.isArray(data.paymentQrMethods)
        ? data.paymentQrMethods.map(mapPaymentQrFromDb)
        : [];

      if (bankAccountList.length > 0) {
        commitIfChanged('bankAccounts', bankAccountList, setBankAccounts);
      }
      if (qrMethodList.length > 0) {
        commitIfChanged('paymentQrMethods', qrMethodList, setPaymentQrMethods);
      }

      const notifRows = Array.isArray(data.notificationAds) ? data.notificationAds : [];

      if (data.paymentMethodsVisibility && typeof data.paymentMethodsVisibility === 'object') {
        const v = data.paymentMethodsVisibility as Partial<PaymentMethodsVisibility>;
        const nextVis: PaymentMethodsVisibility = {
          payhere: v.payhere !== false,
          bank: v.bank !== false,
          qr: v.qr !== false,
        };
        if (nextVis.payhere || nextVis.bank || nextVis.qr) {
          commitIfChanged('paymentMethodsVisibility', nextVis, setPaymentMethodsVisibility);
        }
      } else {
        const visRow = notifRows.find(
          (r: any) => r.id === 'eps_payment_methods_visibility_store'
        );
        if (visRow && typeof visRow.message === 'string') {
          try {
            const parsed = JSON.parse(visRow.message) as Partial<PaymentMethodsVisibility>;
            const nextVis: PaymentMethodsVisibility = {
              payhere: parsed?.payhere !== false,
              bank: parsed?.bank !== false,
              qr: parsed?.qr !== false,
            };
            if (nextVis.payhere || nextVis.bank || nextVis.qr) {
              commitIfChanged('paymentMethodsVisibility', nextVis, setPaymentMethodsVisibility);
            }
          } catch {}
        }
      }

      if (data.bankSettings) {
        const mappedBank = mapBankFromDb(data.bankSettings);
        commitIfChanged('bankSettings', mappedBank, setBankSettings);
        const hasStoreRow = notifRows.some((r: any) => r.id === 'eps_bank_accounts_store');
        if (bankAccountList.length === 0 && !hasStoreRow && mappedBank.accountNumber) {
          commitIfChanged(
            'bankAccounts',
            [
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
            ],
            setBankAccounts
          );
        }
      }

      if (notifRows.length > 0) {
        let parsedBanksFromDb: BankAccount[] = [];
        const bankStoreRow = notifRows.find((r: any) => r.id === 'eps_bank_accounts_store');
        if (bankAccountList.length === 0 && bankStoreRow && typeof bankStoreRow.message === 'string') {
          try {
            const parsedBanks = JSON.parse(bankStoreRow.message) as BankAccount[];
            if (Array.isArray(parsedBanks)) {
              parsedBanksFromDb = parsedBanks;
              setBankAccounts(parsedBanks);
            }
          } catch {}
        }

        const qrStoreRow = notifRows.find((r: any) => r.id === 'eps_payment_qr_store');
        if (qrMethodList.length === 0 && qrStoreRow && typeof qrStoreRow.message === 'string') {
          try {
            const parsedQrs = JSON.parse(qrStoreRow.message) as PaymentQrMethod[];
            if (Array.isArray(parsedQrs)) {
              setPaymentQrMethods(parsedQrs);
            }
          } catch {}
        } else if (qrMethodList.length === 0 && !qrStoreRow) {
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
          const settingsQr = data.bankSettings?.qr_code_url ? String(data.bankSettings.qr_code_url) : '';
          if (settingsQr && !seenQrUrls.has(settingsQr) && !settingsQr.includes('api.qrserver.com')) {
            legacyQrs.push({
              id: 'qr_migrated_default',
              title: 'LankaQR Payment',
              merchantName: data.bankSettings?.account_name || 'EPS Sri Lanka',
              qrCodeUrl: settingsQr,
              isActive: true,
            });
          }
          if (legacyQrs.length > 0) {
            setPaymentQrMethods(legacyQrs);
          }
        }

        if (!caps?.hasDedicatedPayHereTable) {
          const payhereStoreRow = notifRows.find((r: any) => r.id === 'eps_payhere_links_store');
          if (payhereStoreRow && typeof payhereStoreRow.message === 'string') {
            try {
              const parsedLinks = JSON.parse(payhereStoreRow.message) as PayHerePaymentLink[];
              if (Array.isArray(parsedLinks) && parsedLinks.length > 0) {
                setPayherePaymentLinks(parsedLinks);
              }
            } catch {}
          }
        }
      }

      const rawExamRows = Array.isArray(data.exams) ? data.exams : [];
      const existingExamById = new Map<string, UBTExam>(examsRef.current.map((ex) => [ex.id, ex]));
      const mappedRemoteExams =
        rawExamRows.length > 0
          ? rawExamRows.map((row: any) => {
              const mapped = mapExamFromDb(row);
              const existing = existingExamById.get(mapped.id);
              // Preserve already-loaded full question arrays during slim header bootstrap
              if (
                mapped.examMode !== 'omr' &&
                mapped.questions.length === 0 &&
                existing &&
                existing.questions.length > 0
              ) {
                return {
                  ...mapped,
                  questions: existing.questions,
                  questionCount: existing.questions.length,
                };
              }
              return mapped;
            })
          : examsRef.current;
      const resolvedExamsForMerge = mergeBuiltInComplexExams(mappedRemoteExams);
      commitIfChanged('exams', resolvedExamsForMerge, setExams);

      // Hydrate questions ONLY when actually included in payload (lazy loaded on demand via ensureQuestionsLoaded)
      if (Array.isArray(data.questions) && (!isSlimBootstrap || data.questions.length > 0)) {
        const dbQuestions = data.questions.map(mapQuestionFromDb);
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
        questionsLoadedRef.current = true;
        setQuestionsCount(mergedResult.merged.length);
        commitIfChanged('questions', mergedResult.merged, setQuestions);
      }

      if (Array.isArray(data.examAttempts) && (!isSlimBootstrap || data.examAttempts.length > 0)) {
        commitIfChanged('examAttempts', data.examAttempts.map(mapAttemptFromDb), setExamAttempts);
      }

      if (Array.isArray(data.dictionaryWords) && (!isSlimBootstrap || data.dictionaryWords.length > 0)) {
        const mergedDictByKorean = new Map<string, DictionaryWord>();
        const dbDictList = data.dictionaryWords
          .map(mapDictFromDb)
          .filter((w) => w.korean.trim() && w.sinhala.trim());
        for (const w of dbDictList) {
          const kKey = w.korean.trim().toLowerCase();
          if (!mergedDictByKorean.has(kKey)) mergedDictByKorean.set(kKey, w);
        }
        for (const pdfW of PDF_DICTIONARY_WORDS) {
          const kKey = pdfW.korean.trim().toLowerCase();
          if (!mergedDictByKorean.has(kKey)) mergedDictByKorean.set(kKey, pdfW);
        }
        const finalDictWords = Array.from(mergedDictByKorean.values());
        dictLoadedRef.current = true;
        setDictionaryCount(finalDictWords.length);
        commitIfChanged('dictionaryWords', finalDictWords, setDictionaryWords);
      }
      const finalDictWords = dictionaryWordsRef.current;

      const dbCatNames = Array.isArray(data.dictionaryCategories)
        ? data.dictionaryCategories.map((c: any) => String(c.name || '').trim()).filter(Boolean)
        : [];
      commitIfChanged(
        'dictionaryCategories',
        Array.from(
          new Set([
            ...DEFAULT_CATEGORIES,
            ...PDF_DICTIONARY_CATEGORIES,
            ...dbCatNames,
            ...finalDictWords.map((w) => w.category).filter(Boolean),
          ])
        ),
        setDictionaryCategories
      );

      let parsedReviewMetaFromDb: Record<string, StudentReviewMeta> = {
        ...reviewMetaMapRef.current,
      };
      const metaRow = notifRows.find((r: any) => r.id === STUDENT_REVIEWS_META_RECORD_ID);
      if (metaRow && typeof metaRow.message === 'string') {
        try {
          const parsed = JSON.parse(metaRow.message) as Record<string, StudentReviewMeta>;
          if (parsed && typeof parsed === 'object') {
            parsedReviewMetaFromDb = { ...parsedReviewMetaFromDb, ...parsed };
            reviewMetaMapRef.current = parsedReviewMetaFromDb;
          }
        } catch {}
      }

      if (
        Array.isArray(data.reviews) &&
        data.reviews.length > 0 &&
        !(isSlimBootstrap && adminSectionsLoadedRef.current.has('reviews'))
      ) {
        commitIfChanged(
          'reviews',
          data.reviews
            .map(mapReviewFromDb)
            .map((r: StudentReview) => applyReviewMeta(r, parsedReviewMetaFromDb)),
          setReviews
        );
      } else if (Object.keys(parsedReviewMetaFromDb).length > 0) {
        setReviews((prev) => {
          const next = prev.map((r) => applyReviewMeta(r, parsedReviewMetaFromDb));
          try {
            if (JSON.stringify(prev) === JSON.stringify(next)) return prev;
          } catch {}
          return next;
        });
      }

      if (Array.isArray(data.bannerAds) && data.bannerAds.length > 0) {
        commitIfChanged('bannerAds', data.bannerAds.map(mapBannerFromDb), setBannerAds);
      }
      if (Array.isArray(data.popupAds) && data.popupAds.length > 0) {
        commitIfChanged('popupAds', data.popupAds.map(mapPopupFromDb), setPopupAds);
      }

      const legacyResRows = notifRows.filter((r: any) => typeof r.id === 'string' && r.id.startsWith('res_'));
      const legacyVidRows = notifRows.filter((r: any) => typeof r.id === 'string' && r.id.startsWith('vid_'));

      const adRows = notifRows.filter(
        (r: any) =>
          !(
            typeof r.id === 'string' &&
            (r.id.startsWith('res_') ||
              r.id.startsWith('vid_') ||
              r.id.startsWith('ticket_') ||
              r.id === 'dict_trending_counts' ||
              r.id === 'eps_bank_accounts_store' ||
              r.id === 'eps_payment_qr_store' ||
              r.id === 'eps_payment_methods_visibility_store' ||
              r.id === 'eps_payhere_links_store' ||
              r.id === 'eps_legal_policies_store' ||
              r.id === STUDENT_REVIEWS_META_RECORD_ID ||
              r.id === 'eps_lecturer_portal_store' ||
              r.id === 'eps_dict_device_usage')
          )
      );
      if (adRows.length > 0) {
        commitIfChanged('notificationAds', adRows.map(mapNotifFromDb), setNotificationAds);
      }

      if (Array.isArray(data.supportTickets) && (!isSlimBootstrap || data.supportTickets.length > 0)) {
        const ticketMap = new Map<string, SupportTicket>();
        for (const row of data.supportTickets) {
          const parsed = mapSupportTicketFromDb(row);
          ticketMap.set(parsed.id, parsed);
        }
        const legacyTicketRows = notifRows.filter(
          (r: any) => typeof r.id === 'string' && r.id.startsWith('ticket_')
        );
        for (const row of legacyTicketRows) {
          const parsed = mapSupportTicketFromLegacyRow(row);
          if (parsed && !ticketMap.has(parsed.id)) {
            ticketMap.set(parsed.id, parsed);
          }
        }
        commitIfChanged(
          'supportTickets',
          Array.from(ticketMap.values()).sort(
            (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          ),
          setSupportTickets
        );
      }

      // Sync Legal Policies
      {
        const nextLegal = createDefaultLegalPolicies();
        let hasRemoteLegal = false;
        const legalStoreRow = notifRows.find((r: any) => r.id === 'eps_legal_policies_store');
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

        const isLegacySparseLecturerDoc = (
          key: LegalPolicyKey,
          enDoc?: LegalPolicyDocument | null,
          siDoc?: LegalPolicyDocument | null
        ) => {
          if (key !== 'lecturer_terms' && key !== 'lecturer_privacy') return false;
          const minSections = key === 'lecturer_terms' ? 6 : 5;
          const enCount = Array.isArray(enDoc?.sections) ? enDoc!.sections.length : 0;
          const siCount = Array.isArray(siDoc?.sections) ? siDoc!.sections.length : 0;
          return enCount < minSections || siCount < minSections;
        };

        const presentLegalIds = new Set<string>();
        if (Array.isArray(data.legalPolicies) && data.legalPolicies.length > 0) {
          for (const row of data.legalPolicies) {
            const k = row?.id as LegalPolicyKey;
            if (ALL_LEGAL_POLICY_KEYS.includes(k) && row.en_doc && row.si_doc) {
              const enDoc = row.en_doc as LegalPolicyDocument;
              const siDoc = row.si_doc as LegalPolicyDocument;
              if (!isLegacySparseLecturerDoc(k, enDoc, siDoc)) {
                presentLegalIds.add(k);
                nextLegal[k] = {
                  en: enDoc,
                  si: siDoc,
                  updatedAt: row.updated_at || undefined,
                };
                hasRemoteLegal = true;
              }
            }
          }
        }

        if (
          session?.role === 'admin' &&
          caps?.hasDedicatedLegalTable &&
          presentLegalIds.size < ALL_LEGAL_POLICY_KEYS.length
        ) {
          for (const k of ALL_LEGAL_POLICY_KEYS) {
            if (!presentLegalIds.has(k)) {
              void callGateway('admin_persist_legal_policy', {
                key: k,
                path: getLegalPolicyPath(k),
                entry: {
                  en: nextLegal[k].en,
                  si: nextLegal[k].si,
                  updatedAt: nextLegal[k].updatedAt || new Date().toISOString(),
                },
                fullMap: nextLegal,
              }).catch(() => {});
            }
          }
        }

        const normalizeLegalSupportEmail = (doc: LegalPolicyDocument): LegalPolicyDocument => ({
          ...doc,
          sections: (doc.sections || []).map((sec) => ({
            ...sec,
            paragraphs: sec.paragraphs?.map((p) =>
              p.replace(/epssrilanka\.help@gmail\.com/gi, 'support@epssrilanka.lk')
            ),
            bullets: sec.bullets?.map((b) =>
              b.replace(/epssrilanka\.help@gmail\.com/gi, 'support@epssrilanka.lk')
            ),
            highlights: sec.highlights?.map((h) => ({
              ...h,
              value: h.value.replace(/epssrilanka\.help@gmail\.com/gi, 'support@epssrilanka.lk'),
            })),
            subsections: sec.subsections?.map((sub) => ({
              ...sub,
              paragraphs: sub.paragraphs?.map((p) =>
                p.replace(/epssrilanka\.help@gmail\.com/gi, 'support@epssrilanka.lk')
              ),
              bullets: sub.bullets?.map((b) =>
                b.replace(/epssrilanka\.help@gmail\.com/gi, 'support@epssrilanka.lk')
              ),
            })),
          })),
        });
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
        ALL_LEGAL_POLICY_KEYS.forEach((k) => {
          if (nextLegal[k]?.en && nextLegal[k]?.si) {
            nextLegal[k] = {
              ...nextLegal[k],
              en: normalizeLegalSupportEmail(nextLegal[k].en),
              si: normalizeLegalSupportEmail(nextLegal[k].si),
            };
          }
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
          commitIfChanged('legalPolicies', nextLegal, setLegalPolicies);
        }
      }

      // Sync StudyResources & VideoPackages
      if (caps?.hasDedicatedResourceTable && Array.isArray(data.studyResources) && data.studyResources.length > 0) {
        const legacyParsed = legacyResRows
          .map(mapStudyResourceFromDb)
          .filter((r): r is StudyResource => r !== null);
        const legacyMap = new Map<string, StudyResource>();
        legacyParsed.forEach((r) => legacyMap.set(r.id, r));
        const primaryList = data.studyResources.map((row: any) => {
          const parsed = mapStudyResourceFromTable(row);
          if (!parsed.category) {
            const fallback = legacyMap.get(parsed.id);
            if (fallback?.category) parsed.category = fallback.category;
          }
          return parsed;
        });
        const seenIds = new Set(primaryList.map((r: StudyResource) => r.id));
        const missingFromTable = legacyParsed.filter((r) => !seenIds.has(r.id));
        commitIfChanged('studyResources', [...primaryList, ...missingFromTable], setStudyResources);
      } else if (legacyResRows.length > 0) {
        const parsedRes = legacyResRows
          .map(mapStudyResourceFromDb)
          .filter((r): r is StudyResource => r !== null);
        if (parsedRes.length > 0) commitIfChanged('studyResources', parsedRes, setStudyResources);
      }

      if (caps?.hasDedicatedVideoTable && Array.isArray(data.videoPackages) && data.videoPackages.length > 0) {
        commitIfChanged('videoPackages', data.videoPackages.map(mapVideoPackageFromTable), setVideoPackages);
      } else if (legacyVidRows.length > 0) {
        const parsedVids = legacyVidRows
          .map(mapVideoPackageFromDb)
          .filter((v): v is VideoPackage => v !== null);
        commitIfChanged('videoPackages', parsedVids, setVideoPackages);
      } else {
        commitIfChanged<VideoPackage[]>('videoPackages', [], setVideoPackages);
      }

      // Sync Lecturer Portal Store (supports both Admin/Owner snake_case and Public camelCase, with fallbackStore merge)
      const fbStore =
        data.fallbackLecturerStore && typeof data.fallbackLecturerStore === 'object'
          ? (data.fallbackLecturerStore as Partial<LecturerPortalStoreSnapshot>)
          : null;
      const fbLecturerMap = new Map<string, LecturerProfile>();
      for (const fl of Array.isArray(fbStore?.lecturers) ? fbStore!.lecturers : []) {
        if (fl?.id) fbLecturerMap.set(String(fl.id), fl);
      }
      const fbCourseMap = new Map<string, LecturerCoursePackage>();
      for (const fc of Array.isArray(fbStore?.courses) ? fbStore!.courses : []) {
        if (fc?.id) fbCourseMap.set(String(fc.id), fc);
      }
      const fbSaleMap = new Map<string, LecturerSaleRecord>();
      for (const fs of Array.isArray(fbStore?.sales) ? fbStore!.sales : []) {
        if (fs?.id) fbSaleMap.set(String(fs.id), fs);
      }

      const dbLecturers: LecturerProfile[] = Array.isArray(data.lecturers)
        ? data.lecturers.map((r: any) => {
            const fbL = fbLecturerMap.get(String(r.id));
            return {
              id: String(r.id),
              fullName: String(r.fullName ?? r.full_name ?? ''),
              photoUrl: r.photoUrl || r.photo_url || fbL?.photoUrl || undefined,
              coverBannerUrl: r.coverBannerUrl || r.cover_banner_url || fbL?.coverBannerUrl || undefined,
              qualification: r.qualification || fbL?.qualification || undefined,
              subject: r.subject || fbL?.subject || undefined,
              batchYear: r.batchYear || r.batch_year || fbL?.batchYear || undefined,
              nicNumber: r.nicNumber || r.nic_number || fbL?.nicNumber || undefined,
              whatsapp: String(r.whatsapp || fbL?.whatsapp || ''),
              email: String(r.email || fbL?.email || ''),
              bio: r.bio || fbL?.bio || undefined,
              bankName: String(r.bankName ?? r.bank_name ?? fbL?.bankName ?? ''),
              bankBranch: String(r.bankBranch ?? r.bank_branch ?? fbL?.bankBranch ?? ''),
              bankAccountHolder: String(r.bankAccountHolder ?? r.bank_account_holder ?? fbL?.bankAccountHolder ?? ''),
              bankAccountNumber: String(r.bankAccountNumber ?? r.bank_account_number ?? fbL?.bankAccountNumber ?? ''),
              commissionPercent: Number(r.commissionPercent ?? r.commission_percent ?? 70),
              fullYearPackageEnabled: Boolean(
                r.fullYearPackageEnabled ?? r.full_year_package_enabled ?? fbL?.fullYearPackageEnabled ?? false
              ),
              fullYearPackageTitle:
                r.fullYearPackageTitle || r.full_year_package_title || fbL?.fullYearPackageTitle || undefined,
              fullYearPackagePrice: Number(
                r.fullYearPackagePrice ?? r.full_year_package_price ?? fbL?.fullYearPackagePrice ?? 0
              ),
              fullYearPackageValidityDays: Number(
                r.fullYearPackageValidityDays ??
                  r.full_year_package_validity_days ??
                  fbL?.fullYearPackageValidityDays ??
                  -1
              ),
              fullYearPackagePayhereUrl:
                r.fullYearPackagePayhereUrl ||
                r.full_year_package_payhere_url ||
                fbL?.fullYearPackagePayhereUrl ||
                undefined,
              fullYearPackagePayhereCode:
                r.fullYearPackagePayhereCode ||
                r.full_year_package_payhere_code ||
                fbL?.fullYearPackagePayhereCode ||
                undefined,
              isActive: Boolean(r.isActive ?? r.is_active),
              isPublished:
                r.isPublished !== undefined
                  ? Boolean(r.isPublished)
                  : r.is_published !== undefined
                  ? Boolean(r.is_published)
                  : fbL?.isPublished !== undefined
                  ? Boolean(fbL.isPublished)
                  : true,
              approvalStatus: (r.approvalStatus || r.approval_status || 'approved') as any,
              termsAccepted: Boolean(r.termsAccepted ?? r.terms_accepted ?? true),
              privacyAccepted: Boolean(r.privacyAccepted ?? r.privacy_accepted ?? true),
              termsAcceptedAt: r.termsAcceptedAt || r.terms_accepted_at || undefined,
              createdAt: String(r.createdAt || r.created_at || new Date().toISOString()),
              updatedAt: r.updatedAt || r.updated_at || undefined,
            };
          })
        : [];
      const dbModulesByCourse = new Map<string, LecturerCourseModule[]>();
      for (const m of Array.isArray(data.lecturerModules) ? data.lecturerModules : []) {
        const cid = String(m.course_id);
        const list = dbModulesByCourse.get(cid) || [];
        list.push({
          id: String(m.id),
          courseId: cid,
          moduleNumber: Number(m.module_number ?? list.length + 1),
          title: String(m.title || ''),
          description: m.description || undefined,
          price: Number(m.price ?? 0),
          isFree: Boolean(m.is_free),
          validityDays: m.validity_days !== undefined && m.validity_days !== null ? Number(m.validity_days) : -1,
          payhereUrl: m.payhere_url || undefined,
          payhereCode: m.payhere_code || undefined,
          isActive: m.is_active !== false,
        });
        dbModulesByCourse.set(cid, list);
      }
      const dbLessonsByCourse = new Map<string, any[]>();
      for (const l of Array.isArray(data.lecturerLessons) ? data.lecturerLessons : []) {
        const cid = String(l.course_id);
        const fbCourse = fbCourseMap.get(cid);
        const fbLesson = fbCourse?.lessons?.find((fl) => fl.id === String(l.id));
        const list = dbLessonsByCourse.get(cid) || [];
        list.push({
          id: String(l.id),
          courseId: cid,
          moduleId: l.module_id ? String(l.module_id) : fbLesson?.moduleId || undefined,
          lessonNumber: Number(l.lesson_number ?? 1),
          title: String(l.title || ''),
          description: l.description || fbLesson?.description || undefined,
          youtubeUrl: String(l.youtube_url || ''),
          price: Number(l.price ?? 0),
          durationText: l.duration_text || fbLesson?.durationText || undefined,
          lessonType: (l.lesson_type || fbLesson?.lessonType || 'video') as 'video' | 'tute',
          validityDays:
            l.validity_days !== undefined && l.validity_days !== null
              ? Number(l.validity_days)
              : fbLesson?.validityDays ?? -1,
          payhereUrl: l.payhere_url || fbLesson?.payhereUrl || undefined,
          payhereCode: l.payhere_code || fbLesson?.payhereCode || undefined,
          isFreePreview: Boolean(l.is_free_preview),
          isActive: Boolean(l.is_active),
        });
        dbLessonsByCourse.set(cid, list);
      }
      const dbCourses: LecturerCoursePackage[] = Array.isArray(data.lecturerCourses)
        ? data.lecturerCourses.map((c: any) => {
            const fbCourse = fbCourseMap.get(String(c.id));
            const rawModules = dbModulesByCourse.get(String(c.id)) || fbCourse?.modules || [];
            const rawLessons = (dbLessonsByCourse.get(String(c.id)) || []).sort(
              (a, b) => a.lessonNumber - b.lessonNumber
            );
            return {
              id: String(c.id),
              lecturerId: String(c.lecturer_id),
              title: String(c.title || ''),
              koreanTitle: c.korean_title || fbCourse?.koreanTitle || undefined,
              descriptionSinhala: String(c.description_sinhala || ''),
              thumbnailUrl: c.thumbnail_url || fbCourse?.thumbnailUrl || undefined,
              courseType:
                c.course_type === 'class' || c.course_type === 'study_pack'
                  ? c.course_type
                  : fbCourse?.courseType || 'study_pack',
              batchYear: c.batch_year || fbCourse?.batchYear || undefined,
              subject: c.subject || fbCourse?.subject || undefined,
              packagePrice: Number(c.package_price ?? 0),
              isFree: Boolean(c.is_free ?? fbCourse?.isFree ?? false),
              validityDays:
                c.validity_days !== undefined && c.validity_days !== null
                  ? Number(c.validity_days)
                  : fbCourse?.validityDays ?? -1,
              youtubePlaylistUrl: c.youtube_playlist_url || undefined,
              payhereUrl: c.payhere_url || undefined,
              payhereCode: c.payhere_code || undefined,
              allowSingleLessonPurchase: Boolean(c.allow_single_lesson_purchase ?? true),
              isActive: Boolean(c.is_active ?? true),
              modules: [...rawModules].sort((a, b) => a.moduleNumber - b.moduleNumber),
              lessons: rawLessons,
              createdAt: String(c.created_at || new Date().toISOString()),
              updatedAt: c.updated_at || undefined,
            };
          })
        : [];
      const dbSettings: LecturerPayoutSettings = data.lecturerPayoutSettings
        ? {
            payhereFeePercent: Number(data.lecturerPayoutSettings.payhere_fee_percent ?? 4),
            serviceFeeType: data.lecturerPayoutSettings.service_fee_type === 'percentage' ? 'percentage' : 'fixed',
            serviceFeeValue: Number(data.lecturerPayoutSettings.service_fee_value ?? 70),
            taxType: data.lecturerPayoutSettings.tax_type === 'percentage' ? 'percentage' : 'fixed',
            taxValue: Number(data.lecturerPayoutSettings.tax_value ?? 35),
            updatedAt: String(data.lecturerPayoutSettings.updated_at || new Date().toISOString()),
          }
        : lecturerStoreRef.current.payoutSettings;
      const dbSales: LecturerSaleRecord[] = Array.isArray(data.lecturerSales)
        ? data.lecturerSales.map((s: any) => {
            const fbSale = fbSaleMap.get(String(s.id));
            const scope =
              fbSale?.purchaseScope ||
              (s.purchase_scope === 'year_package' ||
              s.purchase_scope === 'single_lesson' ||
              s.purchase_scope === 'module_package'
                ? s.purchase_scope
                : 'full_package');
            return {
              id: String(s.id),
              orderId: String(s.order_id || ''),
              cartBatchId: s.cart_batch_id || fbSale?.cartBatchId || undefined,
              lecturerId: String(s.lecturer_id),
              courseId: s.course_id || fbSale?.courseId || undefined,
              courseTitle: String(s.course_title || fbSale?.courseTitle || ''),
              moduleId: s.module_id || fbSale?.moduleId || undefined,
              moduleTitle: s.module_title || fbSale?.moduleTitle || undefined,
              lessonId: s.lesson_id || fbSale?.lessonId || undefined,
              lessonTitle: s.lesson_title || fbSale?.lessonTitle || undefined,
              batchYear: s.batch_year || fbSale?.batchYear || undefined,
              purchaseScope: scope as LecturerPurchaseScope,
              validityDays:
                s.validity_days !== undefined && s.validity_days !== null
                  ? Number(s.validity_days)
                  : fbSale?.validityDays ?? -1,
              accessExpiresAt: s.access_expires_at || fbSale?.accessExpiresAt || null,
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
            };
          })
        : [];
      const dbWithdrawals: LecturerWithdrawal[] = Array.isArray(data.lecturerWithdrawals)
        ? data.lecturerWithdrawals.map((w: any) => ({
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
        : [];
      const dbNotifs: LecturerNotification[] = Array.isArray(data.lecturerNotifications)
        ? data.lecturerNotifications.map((n: any) => ({
            id: String(n.id),
            lecturerId: String(n.lecturer_id),
            withdrawalId: n.withdrawal_id || null,
            statusStep: String(n.status_step || ''),
            title: String(n.title || ''),
            message: String(n.message || ''),
            isRead: Boolean(n.is_read),
            createdAt: String(n.created_at || new Date().toISOString()),
          }))
        : [];

      if (
        caps?.hasDedicatedLecturerTables &&
        (dbLecturers.length > 0 || dbCourses.length > 0 || dbSales.length > 0 || dbWithdrawals.length > 0)
      ) {
        const seenSaleIds = new Set(dbSales.map((s) => s.id));
        const extraFbSales = Array.isArray(fbStore?.sales)
          ? (fbStore!.sales as LecturerSaleRecord[]).filter((fs) => !seenSaleIds.has(fs.id))
          : [];
        const preserveLecturerFinance = isSlimBootstrap && adminSectionsLoadedRef.current.has('lecturers');
        const nextSnapCore = {
          lecturers:
            preserveLecturerFinance && lecturerStoreRef.current.lecturers.length > dbLecturers.length
              ? lecturerStoreRef.current.lecturers
              : dbLecturers,
          courses: dbCourses,
          sales:
            preserveLecturerFinance && lecturerStoreRef.current.sales.length > 0 && dbSales.length === 0
              ? lecturerStoreRef.current.sales
              : [...dbSales, ...extraFbSales],
          withdrawals:
            preserveLecturerFinance && dbWithdrawals.length === 0
              ? lecturerStoreRef.current.withdrawals
              : dbWithdrawals,
          notifications:
            preserveLecturerFinance && dbNotifs.length === 0
              ? lecturerStoreRef.current.notifications
              : dbNotifs,
          payoutSettings: dbSettings,
        };
        const nextHash = JSON.stringify(nextSnapCore);
        if (syncFingerprintsRef.current['lecturerStore'] !== nextHash) {
          syncFingerprintsRef.current['lecturerStore'] = nextHash;
          setLecturerStore({
            ...nextSnapCore,
            updatedAt: new Date().toISOString(),
          });
        }
      } else if (fbStore && Array.isArray(fbStore.lecturers)) {
        const nextSnapCore = {
          lecturers: fbStore.lecturers || [],
          courses: Array.isArray(fbStore.courses) ? fbStore.courses : [],
          sales: Array.isArray(fbStore.sales) ? fbStore.sales : [],
          withdrawals: Array.isArray(fbStore.withdrawals) ? fbStore.withdrawals : [],
          notifications: Array.isArray(fbStore.notifications) ? fbStore.notifications : [],
          payoutSettings: (fbStore.payoutSettings as LecturerPayoutSettings) || DEFAULT_LECTURER_PAYOUT_SETTINGS,
        };
          const nextHash = JSON.stringify(nextSnapCore);
          if (syncFingerprintsRef.current['lecturerStore'] !== nextHash) {
            syncFingerprintsRef.current['lecturerStore'] = nextHash;
            setLecturerStore({
              ...nextSnapCore,
              updatedAt: fbStore.updatedAt || new Date().toISOString(),
            });
          }
        }

      if (session?.role === 'student' && Array.isArray(data.lecturerVideoCart)) {
        const dbCartRows = data.lecturerVideoCart as any[];
        if (dbCartRows.length > 0) {
          const lecLookup = new Map<string, LecturerProfile>();
          for (const l of dbLecturers) lecLookup.set(l.id, l);
          const courseLookup = new Map<string, LecturerCoursePackage>();
          for (const c of dbCourses) courseLookup.set(c.id, c);

          const hydratedCart: LecturerVideoCartItem[] = dbCartRows
            .filter((row) => row && row.item_key && row.lecturer_id)
            .map((row) => {
              const lecObj = lecLookup.get(String(row.lecturer_id));
              const cObj = row.course_id ? courseLookup.get(String(row.course_id)) : undefined;
              const mObj =
                cObj && row.module_id
                  ? (cObj.modules || []).find((m) => m.id === String(row.module_id))
                  : undefined;
              const lObj =
                cObj && row.lesson_id
                  ? cObj.lessons.find((l) => l.id === String(row.lesson_id))
                  : undefined;
              const scope = (row.purchase_scope || 'full_package') as LecturerPurchaseScope;
              return {
                key: String(row.item_key),
                lecturerId: String(row.lecturer_id),
                lecturerName: lecObj?.fullName || 'EPS Lecturer',
                courseId: row.course_id ? String(row.course_id) : undefined,
                courseTitle:
                  scope === 'year_package'
                    ? lecObj?.fullYearPackageTitle || `${lecObj?.fullName || 'Teacher'} Year Package`
                    : cObj?.title || 'Video Course',
                moduleId: row.module_id ? String(row.module_id) : undefined,
                moduleTitle: mObj ? `Unit ${String(mObj.moduleNumber).padStart(2, '0')} — ${mObj.title}` : undefined,
                lessonId: row.lesson_id ? String(row.lesson_id) : undefined,
                lessonTitle: lObj ? `#${String(lObj.lessonNumber).padStart(2, '0')} ${lObj.title}` : undefined,
                scope,
                price: Number(row.unit_price ?? 0),
                validityDays: Number(row.validity_days ?? -1),
                payhereRaw:
                  scope === 'year_package'
                    ? lecObj?.fullYearPackagePayhereUrl || lecObj?.fullYearPackagePayhereCode
                    : scope === 'module_package'
                    ? mObj?.payhereUrl || mObj?.payhereCode
                    : scope === 'single_lesson'
                    ? lObj?.payhereUrl || lObj?.payhereCode
                    : cObj?.payhereUrl || cObj?.payhereCode,
                thumbnailUrl: cObj?.thumbnailUrl || lecObj?.photoUrl,
                addedAt: String(row.created_at || new Date().toISOString()),
              };
            });

          const localCart = lecturerVideoCartRef.current;
          const seenKeys = new Set(hydratedCart.map((i) => i.key));
          const mergedCart = [
            ...hydratedCart,
            ...localCart.filter((li) => !seenKeys.has(li.key)),
          ];
          const cartHash = JSON.stringify(mergedCart.map((i) => i.key));
          if (syncFingerprintsRef.current['lecturerVideoCart'] !== cartHash) {
            syncFingerprintsRef.current['lecturerVideoCart'] = cartHash;
            setLecturerVideoCart(mergedCart);
            try {
              localStorage.setItem('eps_lecturer_video_cart_v1', JSON.stringify(mergedCart));
            } catch {}
          }
        }
      }
      lastSyncCompletedAtRef.current = Date.now();
    } catch (err) {
      const isHidden = typeof document !== 'undefined' && document.visibilityState === 'hidden';
      if (!isHidden && !isTransientNetworkError(err)) {
        console.warn('[Gateway] Refresh error:', err);
      }
    } finally {
      inflightRefreshRef.current = null;
      if (!silent) {
        setIsDbSyncing(false);
      }
    }
    })();

    inflightRefreshRef.current = job;
    return job;
  }, [commitIfChanged, runExpiredSlipCleanup]);

  // Initial load + quiet visibility-aware background polling (zero intrusive sync UI flashes)
  useEffect(() => {
    void refreshData({ silent: true });

    const triggerDebouncedRefresh = () => {
      if (realtimeDebounceRef.current) {
        window.clearTimeout(realtimeDebounceRef.current);
      }
      realtimeDebounceRef.current = window.setTimeout(() => {
        if (typeof document === 'undefined' || document.visibilityState === 'visible') {
          void refreshData({ silent: true });
        }
      }, 600);
    };

    const pollInterval = window.setInterval(() => {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        void refreshData({ silent: true });
      }
    }, 600_000);

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        triggerDebouncedRefresh();
      }
    };

    window.addEventListener('focus', triggerDebouncedRefresh);
    window.addEventListener('online', triggerDebouncedRefresh);
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      if (realtimeDebounceRef.current) {
        window.clearTimeout(realtimeDebounceRef.current);
      }
      window.clearInterval(pollInterval);
      window.removeEventListener('focus', triggerDebouncedRefresh);
      window.removeEventListener('online', triggerDebouncedRefresh);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [refreshData]);

  // Periodic background sweep (every 30 minutes) to auto-delete expired slips when Admin is signed in
  useEffect(() => {
    const timer = setInterval(() => {
      void runExpiredSlipCleanup();
    }, 30 * 60 * 1000);
    return () => clearInterval(timer);
  }, [runExpiredSlipCleanup]);

  // ==================== ON-DEMAND EGRESS-SAFE SECTION LOADERS ====================
  const ensureQuestionsLoaded = useCallback(
    async (force = false) => {
      if (questionsLoadedRef.current && !force) return;
      if (questionsInflightRef.current && !force) return questionsInflightRef.current;
      const job = (async () => {
        setIsLoadingQuestions(true);
        try {
          const res = await callGateway<{ ok?: boolean; questions?: any[] }>('fetch_questions_bank', {});
          if (res?.ok && Array.isArray(res.questions)) {
            const dbQuestions = res.questions.map(mapQuestionFromDb);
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
            const builtInById = new Map<string, UBTExam>(COMPLEX_UBT_EXAMS.map((ex) => [ex.id, ex]));
            const hydratedExams = examsRef.current.map((ex) => {
              if (ex.examMode === 'omr' || ex.category === 'OMR Paper') return ex;
              if (Array.isArray(ex.questions) && ex.questions.length > 0) return ex;
              return builtInById.get(ex.id) || ex;
            });
            const currRes = mergeCurriculumQuestionsIntoBank(withInitial, INITIAL_QUESTIONS, dismissed);
            const mergedResult = mergeUbtQuestionsIntoBank(currRes.merged, hydratedExams, dismissed);
            hasHydratedQuestionsFromDbRef.current = true;
            questionsLoadedRef.current = true;
            setQuestionsCount(mergedResult.merged.length);
            commitIfChanged('questions', mergedResult.merged, setQuestions);
          }
        } catch (err) {
          if (!isTransientNetworkError(err)) console.warn('[LazyLoad] questions error:', err);
        } finally {
          questionsInflightRef.current = null;
          setIsLoadingQuestions(false);
        }
      })();
      questionsInflightRef.current = job;
      return job;
    },
    [commitIfChanged]
  );

  const ensureDictionaryLoaded = useCallback(
    async (force = false) => {
      if (dictLoadedRef.current && !force) return;
      if (dictInflightRef.current && !force) return dictInflightRef.current;
      const job = (async () => {
        setIsLoadingDictionary(true);
        try {
          const res = await callGateway<{ ok?: boolean; dictionaryWords?: any[] }>('fetch_dictionary_words', {});
          if (res?.ok && Array.isArray(res.dictionaryWords)) {
            const mergedDictByKorean = new Map<string, DictionaryWord>();
            const dbDictList = res.dictionaryWords
              .map(mapDictFromDb)
              .filter((w) => w.korean.trim() && w.sinhala.trim());
            for (const w of dbDictList) {
              const kKey = w.korean.trim().toLowerCase();
              if (!mergedDictByKorean.has(kKey)) mergedDictByKorean.set(kKey, w);
            }
            for (const pdfW of PDF_DICTIONARY_WORDS) {
              const kKey = pdfW.korean.trim().toLowerCase();
              if (!mergedDictByKorean.has(kKey)) mergedDictByKorean.set(kKey, pdfW);
            }
            const finalDictWords = Array.from(mergedDictByKorean.values());
            dictLoadedRef.current = true;
            setDictionaryCount(finalDictWords.length);
            commitIfChanged('dictionaryWords', finalDictWords, setDictionaryWords);
            setDictionaryCategories((prev) =>
              Array.from(new Set([...prev, ...finalDictWords.map((w) => w.category).filter(Boolean)]))
            );
          }
        } catch (err) {
          if (!isTransientNetworkError(err)) console.warn('[LazyLoad] dictionary error:', err);
        } finally {
          dictInflightRef.current = null;
          setIsLoadingDictionary(false);
        }
      })();
      dictInflightRef.current = job;
      return job;
    },
    [commitIfChanged]
  );

  const ensureExamLoaded = useCallback(async (examId: string, force = false): Promise<UBTExam | null> => {
    const cleanId = String(examId || '').trim();
    if (!cleanId) return null;
    const existing = examsRef.current.find((e) => e.id === cleanId);
    if (existing && (existing.examMode === 'omr' || (existing.questions.length > 0 && !force))) {
      examLoadedIdsRef.current.add(cleanId);
      return existing;
    }
    const inflight = examInflightRef.current.get(cleanId);
    if (inflight && !force) return inflight;

    const job = (async () => {
      try {
        const res = await callGateway<{ ok?: boolean; exam?: any }>('fetch_exam_detail', { examId: cleanId });
        if (res?.ok && res.exam) {
          const fullExam = sanitizeUbtExam(mapExamFromDb(res.exam));
          examLoadedIdsRef.current.add(cleanId);
          setExams((prev) => {
            const idx = prev.findIndex((e) => e.id === cleanId);
            if (idx === -1) return sortUbtExamsSimpleToComplex([...prev, fullExam]);
            const next = [...prev];
            next[idx] = { ...fullExam, questionCount: fullExam.questions.length };
            return next;
          });
          return fullExam;
        }
      } catch (err) {
        if (!isTransientNetworkError(err)) console.warn('[LazyLoad] exam error:', err);
      } finally {
        examInflightRef.current.delete(cleanId);
      }
      return existing || null;
    })();
    examInflightRef.current.set(cleanId, job);
    return job;
  }, []);

  const ensureMyOrdersLoaded = useCallback(
    async (force = false) => {
      if (currentUserRef.current?.role !== 'student') return;
      if (myOrdersLoadedRef.current && !force) return;
      try {
        const res = await callGateway<{ ok?: boolean; orders?: any[] }>('fetch_my_orders', {});
        if (res?.ok && Array.isArray(res.orders)) {
          myOrdersLoadedRef.current = true;
          commitIfChanged('orders', res.orders.map(mapOrderFromDb), setOrders);
        }
      } catch (err) {
        if (!isTransientNetworkError(err)) console.warn('[LazyLoad] myOrders error:', err);
      }
    },
    [commitIfChanged]
  );

  const ensureMyAttemptsLoaded = useCallback(
    async (force = false) => {
      if (currentUserRef.current?.role !== 'student') return;
      if (myAttemptsLoadedRef.current && !force) return;
      try {
        const res = await callGateway<{ ok?: boolean; examAttempts?: any[] }>('fetch_my_attempts', {});
        if (res?.ok && Array.isArray(res.examAttempts)) {
          myAttemptsLoadedRef.current = true;
          commitIfChanged('examAttempts', res.examAttempts.map(mapAttemptFromDb), setExamAttempts);
        }
      } catch (err) {
        if (!isTransientNetworkError(err)) console.warn('[LazyLoad] myAttempts error:', err);
      }
    },
    [commitIfChanged]
  );

  const ensureAdminSectionLoaded = useCallback(
    async (
      section: 'orders' | 'students' | 'attempts' | 'tickets' | 'payhere' | 'reviews' | 'lecturers' | 'all',
      force = false
    ) => {
      const targets =
        section === 'all'
          ? (['orders', 'students', 'attempts', 'tickets', 'payhere', 'reviews', 'lecturers'] as const)
          : ([section] as const);
      const isAdm = currentUserRef.current?.role === 'admin';
      const jobs: Promise<void>[] = [];

      for (const t of targets) {
        if (!force && adminSectionsLoadedRef.current.has(t)) continue;
        if (t !== 'lecturers' && !isAdm) continue;

        if (t === 'orders') {
          jobs.push(
            callGateway<{ ok?: boolean; orders?: any[] }>('fetch_admin_orders', {})
              .then((res) => {
                if (res?.ok && Array.isArray(res.orders)) {
                  adminSectionsLoadedRef.current.add('orders');
                  commitIfChanged('orders', res.orders.map(mapOrderFromDb), setOrders);
                }
              })
              .catch(() => {})
          );
        } else if (t === 'students') {
          jobs.push(
            callGateway<{ ok?: boolean; students?: any[] }>('fetch_admin_students', {})
              .then((res) => {
                if (res?.ok && Array.isArray(res.students)) {
                  adminSectionsLoadedRef.current.add('students');
                  const nowMs = Date.now();
                  const mapped = res.students.map((row: any) => {
                    const checked = checkPackageExpired(mapStudentFromDb(row)).user;
                    const ov = pendingWhatsappOverridesRef.current.get(checked.id);
                    if (ov && ov.expiresAt > nowMs) {
                      return { ...checked, whatsappSentAt: ov.whatsappSentAt, whatsappSentBy: ov.whatsappSentBy };
                    }
                    return checked;
                  });
                  commitIfChanged('users', mapped, setUsers);
                }
              })
              .catch(() => {})
          );
        } else if (t === 'attempts') {
          jobs.push(
            callGateway<{ ok?: boolean; examAttempts?: any[] }>('fetch_admin_attempts', {})
              .then((res) => {
                if (res?.ok && Array.isArray(res.examAttempts)) {
                  adminSectionsLoadedRef.current.add('attempts');
                  commitIfChanged('examAttempts', res.examAttempts.map(mapAttemptFromDb), setExamAttempts);
                }
              })
              .catch(() => {})
          );
        } else if (t === 'tickets') {
          jobs.push(
            callGateway<{ ok?: boolean; supportTickets?: any[]; hasDedicatedTicketTable?: boolean }>(
              'fetch_admin_tickets',
              {}
            )
              .then((res) => {
                if (res?.ok && Array.isArray(res.supportTickets)) {
                  adminSectionsLoadedRef.current.add('tickets');
                  if (typeof res.hasDedicatedTicketTable === 'boolean') {
                    hasDedicatedTicketTableRef.current = res.hasDedicatedTicketTable;
                  }
                  const list = res.supportTickets
                    .map(mapSupportTicketFromDb)
                    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
                  commitIfChanged('supportTickets', list, setSupportTickets);
                }
              })
              .catch(() => {})
          );
        } else if (t === 'payhere') {
          jobs.push(
            callGateway<{ ok?: boolean; payhereNotifications?: any[] }>('fetch_admin_payhere_notifs', {})
              .then((res) => {
                if (res?.ok && Array.isArray(res.payhereNotifications)) {
                  adminSectionsLoadedRef.current.add('payhere');
                  commitIfChanged(
                    'payhereNotifications',
                    res.payhereNotifications.map(mapPayHereNotifFromDb),
                    setPayhereNotifications
                  );
                }
              })
              .catch(() => {})
          );
        } else if (t === 'reviews') {
          jobs.push(
            callGateway<{ ok?: boolean; reviews?: any[] }>('fetch_admin_reviews', {})
              .then((res) => {
                if (res?.ok && Array.isArray(res.reviews)) {
                  adminSectionsLoadedRef.current.add('reviews');
                  commitIfChanged(
                    'reviews',
                    res.reviews
                      .map(mapReviewFromDb)
                      .map((r: StudentReview) => applyReviewMeta(r, reviewMetaMapRef.current)),
                    setReviews
                  );
                }
              })
              .catch(() => {})
          );
        } else if (t === 'lecturers') {
          jobs.push(
            callGateway<{
              ok?: boolean;
              lecturers?: any[];
              lecturerSales?: any[];
              lecturerWithdrawals?: any[];
              lecturerNotifications?: any[];
              fallbackLecturerStore?: Partial<LecturerPortalStoreSnapshot> | null;
            }>('fetch_lecturer_finance', {})
              .then((res) => {
                if (!res?.ok) return;
                adminSectionsLoadedRef.current.add('lecturers');
                const fb = res.fallbackLecturerStore || null;
                const fbLecMap = new Map<string, LecturerProfile>();
                for (const fl of Array.isArray(fb?.lecturers) ? fb!.lecturers : []) {
                  if (fl?.id) fbLecMap.set(String(fl.id), fl);
                }
                const mappedLecturers: LecturerProfile[] = Array.isArray(res.lecturers)
                  ? res.lecturers.map((r: any) => {
                      const fbL = fbLecMap.get(String(r.id));
                      return {
                        id: String(r.id),
                        fullName: String(r.fullName ?? r.full_name ?? ''),
                        photoUrl: r.photoUrl || r.photo_url || fbL?.photoUrl || undefined,
                        coverBannerUrl: r.coverBannerUrl || r.cover_banner_url || fbL?.coverBannerUrl || undefined,
                        qualification: r.qualification || fbL?.qualification || undefined,
                        subject: r.subject || fbL?.subject || undefined,
                        batchYear: r.batchYear || r.batch_year || fbL?.batchYear || undefined,
                        nicNumber: r.nicNumber || r.nic_number || fbL?.nicNumber || undefined,
                        whatsapp: String(r.whatsapp || fbL?.whatsapp || ''),
                        email: String(r.email || fbL?.email || ''),
                        bio: r.bio || fbL?.bio || undefined,
                        bankName: String(r.bankName ?? r.bank_name ?? fbL?.bankName ?? ''),
                        bankBranch: String(r.bankBranch ?? r.bank_branch ?? fbL?.bankBranch ?? ''),
                        bankAccountHolder: String(r.bankAccountHolder ?? r.bank_account_holder ?? fbL?.bankAccountHolder ?? ''),
                        bankAccountNumber: String(r.bankAccountNumber ?? r.bank_account_number ?? fbL?.bankAccountNumber ?? ''),
                        commissionPercent: Number(r.commissionPercent ?? r.commission_percent ?? 70),
                        fullYearPackageEnabled: Boolean(r.fullYearPackageEnabled ?? r.full_year_package_enabled ?? fbL?.fullYearPackageEnabled ?? false),
                        fullYearPackageTitle: r.fullYearPackageTitle || r.full_year_package_title || fbL?.fullYearPackageTitle || undefined,
                        fullYearPackagePrice: Number(r.fullYearPackagePrice ?? r.full_year_package_price ?? fbL?.fullYearPackagePrice ?? 0),
                        fullYearPackageValidityDays: Number(r.fullYearPackageValidityDays ?? r.full_year_package_validity_days ?? fbL?.fullYearPackageValidityDays ?? -1),
                        fullYearPackagePayhereUrl: r.fullYearPackagePayhereUrl || r.full_year_package_payhere_url || fbL?.fullYearPackagePayhereUrl || undefined,
                        fullYearPackagePayhereCode: r.fullYearPackagePayhereCode || r.full_year_package_payhere_code || fbL?.fullYearPackagePayhereCode || undefined,
                        isActive: Boolean(r.isActive ?? r.is_active),
                        isPublished: r.isPublished !== undefined ? Boolean(r.isPublished) : r.is_published !== undefined ? Boolean(r.is_published) : fbL?.isPublished !== undefined ? Boolean(fbL.isPublished) : true,
                        approvalStatus: (r.approvalStatus || r.approval_status || 'approved') as any,
                        termsAccepted: Boolean(r.termsAccepted ?? r.terms_accepted ?? true),
                        privacyAccepted: Boolean(r.privacyAccepted ?? r.privacy_accepted ?? true),
                        termsAcceptedAt: r.termsAcceptedAt || r.terms_accepted_at || undefined,
                        createdAt: String(r.createdAt || r.created_at || new Date().toISOString()),
                        updatedAt: r.updatedAt || r.updated_at || undefined,
                      };
                    })
                  : [];
                const fbSaleMap = new Map<string, LecturerSaleRecord>();
                for (const fs of Array.isArray(fb?.sales) ? fb!.sales : []) {
                  if (fs?.id) fbSaleMap.set(String(fs.id), fs);
                }
                const mappedSales: LecturerSaleRecord[] = Array.isArray(res.lecturerSales)
                  ? res.lecturerSales.map((s: any) => {
                      const fbSale = fbSaleMap.get(String(s.id));
                      return {
                        id: String(s.id),
                        orderId: String(s.order_id || ''),
                        cartBatchId: s.cart_batch_id || fbSale?.cartBatchId || undefined,
                        lecturerId: String(s.lecturer_id),
                        courseId: s.course_id || fbSale?.courseId || undefined,
                        courseTitle: String(s.course_title || fbSale?.courseTitle || ''),
                        moduleId: s.module_id || fbSale?.moduleId || undefined,
                        moduleTitle: s.module_title || fbSale?.moduleTitle || undefined,
                        lessonId: s.lesson_id || fbSale?.lessonId || undefined,
                        lessonTitle: s.lesson_title || fbSale?.lessonTitle || undefined,
                        batchYear: s.batch_year || fbSale?.batchYear || undefined,
                        purchaseScope: (fbSale?.purchaseScope || s.purchase_scope || 'full_package') as LecturerPurchaseScope,
                        validityDays: s.validity_days !== undefined && s.validity_days !== null ? Number(s.validity_days) : fbSale?.validityDays ?? -1,
                        accessExpiresAt: s.access_expires_at || fbSale?.accessExpiresAt || null,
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
                      };
                    })
                  : [];
                const mappedWithdrawals: LecturerWithdrawal[] = Array.isArray(res.lecturerWithdrawals)
                  ? res.lecturerWithdrawals.map((w: any) => ({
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
                  : [];
                const mappedNotifs: LecturerNotification[] = Array.isArray(res.lecturerNotifications)
                  ? res.lecturerNotifications.map((n: any) => ({
                      id: String(n.id),
                      lecturerId: String(n.lecturer_id),
                      withdrawalId: n.withdrawal_id || null,
                      statusStep: String(n.status_step || ''),
                      title: String(n.title || ''),
                      message: String(n.message || ''),
                      isRead: Boolean(n.is_read),
                      createdAt: String(n.created_at || new Date().toISOString()),
                    }))
                  : [];
                setLecturerStore((prev) => {
                  const seenSaleIds = new Set(mappedSales.map((s) => s.id));
                  const extraFbSales = Array.isArray(fb?.sales)
                    ? (fb!.sales as LecturerSaleRecord[]).filter((fs) => !seenSaleIds.has(fs.id))
                    : [];
                  return {
                    ...prev,
                    lecturers: mappedLecturers.length > 0 ? mappedLecturers : prev.lecturers,
                    sales: [...mappedSales, ...extraFbSales],
                    withdrawals: mappedWithdrawals.length > 0 ? mappedWithdrawals : (Array.isArray(fb?.withdrawals) ? fb!.withdrawals : prev.withdrawals),
                    notifications: mappedNotifs.length > 0 ? mappedNotifs : (Array.isArray(fb?.notifications) ? fb!.notifications : prev.notifications),
                    updatedAt: new Date().toISOString(),
                  };
                });
              })
              .catch(() => {})
          );
        }
      }
      if (jobs.length > 0) await Promise.all(jobs);
    },
    [commitIfChanged]
  );

  const fetchOrderSlip = useCallback(async (orderId: string): Promise<string> => {
    const cleanId = String(orderId || '').trim();
    if (!cleanId) return '';
    const cached = orderSlipCacheRef.current.get(cleanId);
    if (cached) return cached;
    try {
      const res = await callGateway<{ ok?: boolean; slipUrl?: string }>('fetch_order_slip', {
        orderId: cleanId,
      });
      if (res?.ok && res.slipUrl) {
        orderSlipCacheRef.current.set(cleanId, res.slipUrl);
        return res.slipUrl;
      }
    } catch {}
    return '';
  }, []);

  // Restore 72-hour persistent UI session state asynchronously (actual auth is verified via server HttpOnly cookie on /api/bootstrap)
  useEffect(() => {
    let active = true;
    const startEpoch = authEpochRef.current;
    if (!currentUserRef.current && !isLoggingOutRef.current) {
      void readPersistedUserAsync<User>().then((restored) => {
        if (
          !active ||
          !restored ||
          currentUserRef.current ||
          isLoggingOutRef.current ||
          authEpochRef.current !== startEpoch
        ) {
          return;
        }
        setCurrentUser(restored);
        if (activeViewRef.current === 'home') {
          setActiveView(restored.role === 'admin' ? 'admin' : 'dashboard');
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
    const lecEpochAtBoot = lecturerAuthEpochRef.current;
    void readPersistedLecturerAsync().then((lecSession) => {
      if (
        !active ||
        isLoggingOutLecturerRef.current ||
        lecturerAuthEpochRef.current !== lecEpochAtBoot ||
        !lecSession?.lecturerId
      ) {
        return;
      }
      setLoggedInLecturerId((prev) => prev || lecSession.lecturerId);
    });
    return () => {
      active = false;
    };
  }, [setActiveView]);

  // Prevent logged-in students or admins from landing on public auth/home pages
  useEffect(() => {
    if (
      currentUser?.role === 'student' &&
      (activeView === 'home' || activeView === 'login' || activeView === 'register')
    ) {
      setActiveView('dashboard');
    } else if (
      currentUser?.role === 'admin' &&
      (activeView === 'home' || activeView === 'login' || activeView === 'register')
    ) {
      setActiveView('admin');
    }
  }, [currentUser, activeView, setActiveView]);

  // 72-Hour multi-layer session persistence (never wipe storage on initial null mount before async hydration)
  const prevPersistedUserRef = useRef<User | null>(currentUser);
  useEffect(() => {
    if (currentUser) {
      savePersistedUser(currentUser);
      prevPersistedUserRef.current = currentUser;
    } else if (prevPersistedUserRef.current) {
      prevPersistedUserRef.current = null;
      clearPersistedUser();
    }
  }, [currentUser]);

  // Clear any legacy localStorage DB caches on startup so all data flows live with Supabase
  useEffect(() => {
    try {
      const legacyKeys: string[] = [];
      for (let i = 0; i < window.localStorage.length; i++) {
        const k = window.localStorage.key(i);
        if (
          k &&
          k.startsWith('eps_') &&
          k !== 'eps_device_id' &&
          k !== 'eps_legal_lang' &&
          k !== 'eps_player_volume' &&
          k !== 'eps_student_session_72h' &&
          k !== 'eps_gateway_token_72h' &&
          k !== 'eps_auth_session' &&
          !k.startsWith('eps_watched_')
        ) {
          legacyKeys.push(k);
        }
      }
      legacyKeys.forEach((k) => window.localStorage.removeItem(k));
    } catch {}
  }, []);

  // Sync UBT exam edits into Question Bank in memory without premature DB writes before DB hydration (Admin only)
  useEffect(() => {
    if (!hasHydratedQuestionsFromDbRef.current) return;
    if (currentUserRef.current?.role !== 'admin') return;
    const syncRes = mergeUbtQuestionsIntoBank(questionsRef.current, exams, getDismissedUbtKeys());
    if (syncRes.changed) {
      setQuestions(syncRes.merged);
      const toPersist = [...syncRes.newlyAdded, ...syncRes.updatedFromExam];
      if (toPersist.length > 0) {
        void upsertQuestionsInBatches(toPersist);
      }
    }
  }, [exams]);

  // Keep initial online count stable at context root (live stepping is isolated inside LiveStatsAndReviewsSection)

  // Package Configuration update (Gateway + State)
  const updatePackageConfig = (tier: PackageTier, updates: Partial<PackageConfig>) => {
    setPackages((prev) => {
      const next = prev.map((p) => (p.tier === tier ? { ...p, ...updates } : p));
      const updated = next.find((p) => p.tier === tier);
      if (updated && currentUserRef.current?.role === 'admin') {
        void callGateway('admin_update_package_config', { packageRow: mapPackageToDb(updated) }).then(
          (res) => {
            if (!res.ok) {
              setNotification(`පැකේජ විස්තර ඩේටාබේස් එකේ සුරැකීමේ දෝෂය: ${res.error || 'Error'}`);
            } else {
              setNotification(`${tier.toUpperCase()} පැකේජ විස්තර සාර්ථකව යාවත්කාලීන කරන ලදී.`);
            }
          }
        );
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

  // Lightweight activation polling (every 30s, ~150 bytes) when logged-in student is pending Admin approval
  useEffect(() => {
    if (currentUser?.role !== 'student' || currentUser.isActive === true) return;
    const poll = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void callGateway<{ ok?: boolean; isActive?: boolean }>('check_my_activation', {})
          .then((res) => {
            if (res?.ok && res.isActive === true) {
              void refreshData({ force: true, silent: true });
            }
          })
          .catch(() => {});
      }
    }, 30_000);
    return () => window.clearInterval(poll);
  }, [currentUser?.role, currentUser?.isActive, refreshData]);

  // Guest per-device audio searches stored per 8 AM cycle in sessionStorage
  const [guestAudioSearchesToday, setGuestAudioSearchesToday] = useState<string[]>(() => {
    try {
      const raw = window.sessionStorage.getItem(`eps_audio_q_${getColombo8amCycleKey()}`);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const studentStudyProgress: StudentStudyProgress = useMemo(() => {
    if (currentUser?.studyProgress) {
      return currentUser.studyProgress;
    }
    return mapStudyProgressFromDb(null);
  }, [currentUser?.studyProgress]);

  const syncStudyProgress = useCallback(async () => {
    if (!currentUserRef.current || currentUserRef.current.role !== 'student') return;
    try {
      const res = await callGateway<{ studyProgress?: StudentStudyProgress }>(
        'sync_student_study_progress',
        {}
      );
      if (res.ok && res.studyProgress) {
        const mapped = mapStudyProgressFromDb(res.studyProgress);
        setCurrentUser((prev) =>
          prev
            ? {
                ...prev,
                dailyQuestionsSolvedToday: mapped.questionsUsedTodayCount ?? 0,
                studyProgress: mapped,
              }
            : null
        );
      }
    } catch {}
  }, []);

  // Re-sync 8:00 AM daily unlock rollover every minute while student dashboard/session is open
  const last8amCycleRef = useRef<string>(getColombo8amCycleKey());
  useEffect(() => {
    if (currentUser?.role !== 'student' || currentUser?.isActive !== true) return;
    const timer = window.setInterval(() => {
      const cur = getColombo8amCycleKey();
      if (cur !== last8amCycleRef.current) {
        last8amCycleRef.current = cur;
        setSearchedDictWordsToday([]);
        void syncStudyProgress();
      }
    }, 30000);
    return () => window.clearInterval(timer);
  }, [currentUser?.role, currentUser?.isActive, syncStudyProgress]);

  // Dynamic Dictionary Search Limits + Cross-Device Student Tracking (ALL tiers including Gold & Premium)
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

  const effectiveDictWordsToday = useMemo(() => {
    const cycle = getColombo8amCycleKey();
    const stuWords =
      currentUser?.role === 'student' && studentStudyProgress.dictSearchCycle === cycle
        ? studentStudyProgress.dictSearchesToday || []
        : [];
    return Array.from(new Set([...searchedDictWordsToday, ...stuWords]));
  }, [currentUser?.role, searchedDictWordsToday, studentStudyProgress]);

  const dailyDictionarySearches = effectiveDictWordsToday.length;

  const canSearchDictionary =
    currentUser?.role === 'student' && currentUser.isActive !== true
      ? false
      : isUnlimitedDictionary
      ? true
      : dailyDictionarySearches < maxDailyDictionarySearches;

  const hasSearchedWordToday = (wordKey: string): boolean => {
    const clean = wordKey.trim().toLowerCase();
    if (!clean) return false;
    return effectiveDictWordsToday.includes(clean);
  };

  const incrementDictionarySearch = (wordKey?: string): boolean => {
    const cleanWord = (wordKey || '').trim().toLowerCase();
    const cycle = getColombo8amCycleKey();

    if (currentUser?.role === 'student' && currentUser.isActive !== true) {
      return false;
    }

    if (cleanWord && effectiveDictWordsToday.includes(cleanWord)) {
      return true;
    }

    if (!isUnlimitedDictionary && dailyDictionarySearches >= maxDailyDictionarySearches) {
      return false;
    }

    const token = cleanWord || `__search_${dailyDictionarySearches + 1}`;
    setSearchedDictWordsToday((prev) => (prev.includes(token) ? prev : [...prev, token]));

    if (currentUser?.role === 'student') {
      setCurrentUser((prev) => {
        if (!prev) return null;
        const baseProg = mapStudyProgressFromDb(prev.studyProgress);
        const existingToday =
          baseProg.dictSearchCycle === cycle ? baseProg.dictSearchesToday || [] : [];
        const nextDictWords = existingToday.includes(token)
          ? existingToday
          : [...existingToday, token];
        const nextProg = applyOptimisticDailyActivity(
          {
            ...baseProg,
            dictSearchCycle: cycle,
            dictSearchesToday: nextDictWords,
          },
          'dictionary',
          1
        );
        return { ...prev, studyProgress: nextProg };
      });

      void callGateway<{ studyProgress?: StudentStudyProgress }>('record_dictionary_search', {
        word: token,
      })
        .then((res) => {
          if (res.ok && res.studyProgress) {
            const mapped = mapStudyProgressFromDb(res.studyProgress);
            setCurrentUser((u) => (u ? { ...u, studyProgress: mapped } : null));
          }
        })
        .catch(() => {});
    }

    fetch('/api/dictionary/quota/increment', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        deviceId: deviceIdRef.current,
        word: token,
        limit: isUnlimitedDictionary ? 9999 : maxDailyDictionarySearches,
      }),
    }).catch(() => {});

    return true;
  };

  const audioSearchQuota = useMemo(() => {
    const cycle = getColombo8amCycleKey();
    if (currentUser?.role === 'admin') {
      return {
        used: 0,
        max: Infinity,
        limit: 9999,
        remaining: Infinity,
        unlimited: true,
        canSearch: true,
        limitReached: false,
      };
    }
    if (currentUser?.role === 'student') {
      const tier = currentUser.packageTier || 'free';
      const pkg = packages.find((p) => p.tier === tier);
      const rawLimit = pkg?.dailyAudioSearchesLimit;
      const resolvedMax =
        rawLimit && rawLimit > 0
          ? rawLimit >= 9999 || rawLimit === -1
            ? Infinity
            : rawLimit
          : tier === 'silver'
          ? 30
          : tier === 'gold' || tier === 'premium'
          ? Infinity
          : 10;
      const used =
        studentStudyProgress.audioSearchCycle === cycle
          ? studentStudyProgress.audioSearchesToday.length
          : 0;
      if (currentUser.isActive !== true) {
        return {
          used: 0,
          max: 0,
          limit: 0,
          remaining: 0,
          unlimited: false,
          canSearch: false,
          limitReached: true,
        };
      }
      if (resolvedMax === Infinity) {
        return {
          used,
          max: Infinity,
          limit: 9999,
          remaining: Infinity,
          unlimited: true,
          canSearch: true,
          limitReached: false,
        };
      }
      const remaining = Math.max(0, resolvedMax - used);
      return {
        used,
        max: resolvedMax,
        limit: resolvedMax,
        remaining,
        unlimited: false,
        canSearch: remaining > 0,
        limitReached: remaining <= 0,
      };
    }
    // Guest audio search limit: 10/day
    const max = 10;
    const used = guestAudioSearchesToday.length;
    const remaining = Math.max(0, max - used);
    return {
      used,
      max,
      limit: max,
      remaining,
      unlimited: false,
      canSearch: remaining > 0,
      limitReached: remaining <= 0,
    };
  }, [currentUser, packages, studentStudyProgress, guestAudioSearchesToday]);

  const recordAudioSearch = useCallback(
    async (
      query: string
    ): Promise<{ allowed: boolean; limitReached: boolean; used: number; limit: number }> => {
      const clean = query.trim().toLowerCase();
      if (!clean) {
        return {
          allowed: audioSearchQuota.canSearch,
          limitReached: audioSearchQuota.limitReached,
          used: audioSearchQuota.used,
          limit: audioSearchQuota.max === Infinity ? 9999 : audioSearchQuota.max,
        };
      }
      if (currentUserRef.current?.role === 'admin') {
        return { allowed: true, limitReached: false, used: 0, limit: 9999 };
      }
      if (currentUserRef.current?.role === 'student') {
        if (currentUserRef.current.isActive !== true) {
          return { allowed: false, limitReached: true, used: 0, limit: 0 };
        }
        const cycle = getColombo8amCycleKey();
        const curSearches =
          currentUserRef.current.studyProgress?.audioSearchCycle === cycle
            ? currentUserRef.current.studyProgress.audioSearchesToday || []
            : [];
        if (!curSearches.includes(clean)) {
          // Optimistically reflect usage & activity immediately
          setCurrentUser((prev) => {
            if (!prev) return null;
            const baseProg = mapStudyProgressFromDb(prev.studyProgress);
            const list =
              baseProg.audioSearchCycle === cycle ? baseProg.audioSearchesToday : [];
            if (list.includes(clean)) return prev;
            const nextProg = applyOptimisticDailyActivity(
              {
                ...baseProg,
                audioSearchCycle: cycle,
                audioSearchesToday: [...list, clean],
              },
              'books_audio_video',
              1
            );
            return { ...prev, studyProgress: nextProg };
          });
        }

        const res = await callGateway<{
          allowed?: boolean;
          limitReached?: boolean;
          used?: number;
          limit?: number;
          studyProgress?: StudentStudyProgress;
        }>('record_audio_search', { query: clean });

        if (res.studyProgress) {
          const mapped = mapStudyProgressFromDb(res.studyProgress);
          setCurrentUser((prev) => (prev ? { ...prev, studyProgress: mapped } : null));
        }
        const limit = Number(res.limit ?? (audioSearchQuota.max === Infinity ? 9999 : audioSearchQuota.max));
        const used = Number(res.used ?? audioSearchQuota.used);
        const allowed = Boolean(res.allowed ?? (limit >= 9999 || used < limit));
        return {
          allowed,
          limitReached: Boolean(res.limitReached ?? !allowed),
          used,
          limit,
        };
      }

      // Guest flow (10 searches/day)
      const cycleKey = `eps_audio_q_${getColombo8amCycleKey()}`;
      if (guestAudioSearchesToday.includes(clean)) {
        return { allowed: true, limitReached: false, used: guestAudioSearchesToday.length, limit: 10 };
      }
      if (guestAudioSearchesToday.length >= 10) {
        return { allowed: false, limitReached: true, used: guestAudioSearchesToday.length, limit: 10 };
      }
      const next = [...guestAudioSearchesToday, clean];
      setGuestAudioSearchesToday(next);
      try {
        window.sessionStorage.setItem(cycleKey, JSON.stringify(next));
      } catch {}
      return { allowed: true, limitReached: false, used: next.length, limit: 10 };
    },
    [audioSearchQuota, guestAudioSearchesToday]
  );

  const trackedSessionActivityKeysRef = useRef<Set<string>>(new Set());

  const recordStudyActivity = useCallback(
    (
      section: 'beginner' | 'books_audio_video',
      amount = 1,
      dedupeKey?: string
    ) => {
      const stu = currentUserRef.current;
      if (!stu || stu.role !== 'student' || stu.isActive !== true) return;

      const today = getColomboDateKey();
      if (dedupeKey) {
        const scopedKey = `${stu.id}:${today}:${section}:${dedupeKey}`;
        if (trackedSessionActivityKeysRef.current.has(scopedKey)) {
          return;
        }
        trackedSessionActivityKeysRef.current.add(scopedKey);
      }

      const safeAmt = Math.max(1, Math.min(20, Math.floor(Number(amount) || 1)));
      setCurrentUser((prev) => {
        if (!prev) return null;
        return {
          ...prev,
          studyProgress: applyOptimisticDailyActivity(prev.studyProgress, section, safeAmt),
        };
      });

      void callGateway<{ studyProgress?: StudentStudyProgress }>('record_study_activity', {
        section,
        amount: safeAmt,
      })
        .then((res) => {
          if (res.ok && res.studyProgress) {
            const mapped = mapStudyProgressFromDb(res.studyProgress);
            setCurrentUser((u) => (u ? { ...u, studyProgress: mapped } : null));
          }
        })
        .catch(() => {});
    },
    []
  );

  const recordBeginnerChapterStep = useCallback(
    async (
      chapterId: 'chapter1' | 'chapter2' | 'chapter3' | 'chapter4' | 'chapter5',
      step: {
        visitedTab?: string;
        completedSet?: 'set1' | 'set2' | 'set3';
        setScore?: number;
      }
    ): Promise<void> => {
      const stu = currentUserRef.current;
      if (!stu || stu.role !== 'student' || stu.isActive !== true) {
        return;
      }

      let didChangeLocally = false;
      setCurrentUser((prev) => {
        if (!prev) return null;
        const prevProg = prev.studyProgress || mapStudyProgressFromDb(null);
        const prevMap = { ...(prevProg.beginnerChapterProgress || {}) };
        const curEntry: BeginnerChapterStepProgress = prevMap[chapterId] || {
          visitedTabs: [],
          completedSets: [],
          setScores: {},
        };
        const nextVisited = [...curEntry.visitedTabs];
        if (
          step.visitedTab &&
          !nextVisited.includes(step.visitedTab) &&
          nextVisited.length < 15
        ) {
          nextVisited.push(step.visitedTab);
          didChangeLocally = true;
        }
        const nextSets = [...curEntry.completedSets];
        const nextScores = { ...curEntry.setScores };
        if (step.completedSet) {
          if (!nextSets.includes(step.completedSet)) {
            nextSets.push(step.completedSet);
            didChangeLocally = true;
          }
          const scoreVal = Math.max(0, Math.floor(Number(step.setScore ?? 0) || 0));
          if (scoreVal > Number(nextScores[step.completedSet] ?? -1)) {
            nextScores[step.completedSet] = scoreVal;
            didChangeLocally = true;
          }
        }
        if (!didChangeLocally) return prev;
        prevMap[chapterId] = {
          visitedTabs: nextVisited,
          completedSets: nextSets,
          setScores: nextScores,
        };
        return {
          ...prev,
          studyProgress: {
            ...prevProg,
            beginnerChapterProgress: prevMap,
          },
        };
      });

      const res = await callGateway<{ studyProgress?: StudentStudyProgress }>(
        'record_beginner_chapter_step',
        {
          chapterId,
          visitedTab: step.visitedTab,
          completedSet: step.completedSet,
          setScore: step.setScore,
        }
      );
      if (res.ok && res.studyProgress) {
        const mapped = mapStudyProgressFromDb(res.studyProgress);
        setCurrentUser((u) => (u ? { ...u, studyProgress: mapped } : null));
      }
    },
    []
  );

  const completeBeginnerChapter = useCallback(
    async (
      chapterId: 'chapter1' | 'chapter2' | 'chapter3' | 'chapter4' | 'chapter5'
    ): Promise<{ ok: boolean; error?: string }> => {
      const stu = currentUserRef.current;
      if (!stu || stu.role !== 'student' || stu.isActive !== true) {
        return { ok: true };
      }

      const res = await callGateway<{ studyProgress?: StudentStudyProgress }>(
        'complete_beginner_chapter',
        { chapterId }
      );
      if (res.studyProgress) {
        const mapped = mapStudyProgressFromDb(res.studyProgress);
        setCurrentUser((u) => (u ? { ...u, studyProgress: mapped } : null));
      }
      if (!res.ok) {
        return { ok: false, error: res.error || 'පාඩම සුරැකීමේ දෝෂයකි.' };
      }
      return { ok: true };
    },
    []
  );

  const acknowledgeBeginnerUnlock = useCallback(async (chapterId: string) => {
    const stu = currentUserRef.current;
    if (!stu || stu.role !== 'student') return;
    setCurrentUser((prev) => {
      if (!prev || !prev.studyProgress) return prev;
      return {
        ...prev,
        studyProgress: {
          ...prev.studyProgress,
          beginnerSeenUnlockChapterId: chapterId,
        },
      };
    });
    const res = await callGateway<{ studyProgress?: StudentStudyProgress }>(
      'ack_beginner_chapter_unlock',
      { chapterId }
    );
    if (res.ok && res.studyProgress) {
      const mapped = mapStudyProgressFromDb(res.studyProgress);
      setCurrentUser((u) => (u ? { ...u, studyProgress: mapped } : null));
    }
  }, []);

  // Dynamic Question bank limits (aligned with 8:00 AM New section batch when active student)
  const canSolveQuestionToday = () => {
    if (currentUser?.role === 'admin') {
      return { allowed: true, remaining: 9999, max: 9999 };
    }
    if (currentUser?.role === 'student' && currentUser.isActive !== true) {
      return { allowed: false, remaining: 0, max: 0 };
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

    if (currentUser.studyProgress) {
      const newCount = currentUser.studyProgress.questionNewIds.length;
      return {
        allowed: newCount > 0,
        remaining: newCount,
        max,
      };
    }

    const remaining = Math.max(0, max - (currentUser.dailyQuestionsSolvedToday || 0));
    return {
      allowed: remaining > 0,
      remaining,
      max,
    };
  };

  const canStartUbtExamToday = () => {
    if (currentUser?.role === 'admin') {
      return { allowed: true, remaining: 9999, max: 9999 };
    }
    if (currentUser?.role === 'student' && currentUser.isActive !== true) {
      return { allowed: false, remaining: 0, max: 0 };
    }
    const userTier = currentUser?.packageTier || 'free';
    const pkg = packages.find((p) => p.tier === userTier);
    const max =
      pkg?.dailyUbtExamsLimit ??
      (userTier === 'free' ? 1 : userTier === 'silver' ? 2 : userTier === 'gold' ? 3 : 9999);

    if (max >= 9999 || max === -1) {
      return { allowed: true, remaining: 9999, max: 9999 };
    }

    if (!currentUser || currentUser.role === 'guest') {
      const today = getColomboDateKey();
      const doneCount = examAttempts.filter((a) => (a.date || '').startsWith(today)).length;
      return { allowed: doneCount < max, remaining: Math.max(0, max - doneCount), max };
    }

    if (currentUser.studyProgress) {
      const newCount = currentUser.studyProgress.ubtNewExamIds.length;
      return {
        allowed: newCount > 0,
        remaining: newCount,
        max,
      };
    }

    const today = getColomboDateKey();
    const userDoneToday = examAttempts.filter(
      (a) => a.userId === currentUser.id && (a.date || '').startsWith(today)
    ).length;
    return {
      allowed: userDoneToday < max,
      remaining: Math.max(0, max - userDoneToday),
      max,
    };
  };

  // Authoritative unified Package Usage Summary for Student Dashboard ("මගේ පැකේජය සහ ගෙවීම්" & Overview)
  const packageUsageSummary: PackageUsageSummary = useMemo(() => {
    const cycle = getColombo8amCycleKey();
    const today = getColomboDateKey();
    const tier: PackageTier = currentUser?.packageTier || 'free';
    const isInactive = currentUser?.role === 'student' && currentUser.isActive !== true;
    const pkg = packages.find((p) => p.tier === tier);

    const normalizeLimit = (raw: number | undefined, fallback: number): number => {
      if (raw === undefined || raw === null || Number.isNaN(raw)) return fallback;
      if (raw === -1 || raw >= 9999) return 9999;
      return Math.max(1, raw);
    };

    const qLimit = normalizeLimit(
      pkg?.dailyQuestionsLimit,
      tier === 'silver' ? 20 : tier === 'gold' ? 50 : tier === 'premium' ? 9999 : 5
    );
    const ubtLimit = normalizeLimit(
      pkg?.dailyUbtExamsLimit,
      tier === 'silver' ? 2 : tier === 'gold' ? 3 : tier === 'premium' ? 9999 : 1
    );
    const dictLimit = normalizeLimit(
      pkg?.dailyDictionarySearchesLimit === 10 && tier === 'free'
        ? 50
        : pkg?.dailyDictionarySearchesLimit,
      tier === 'silver' ? 100 : tier === 'gold' || tier === 'premium' ? 9999 : 50
    );
    const audioLimit = normalizeLimit(
      pkg?.dailyAudioSearchesLimit,
      tier === 'silver' ? 30 : tier === 'gold' || tier === 'premium' ? 9999 : 10
    );

    const prog = studentStudyProgress;
    const todayLog = prog.dailyActivityLog?.[today];

    // Questions used today
    const qFromBatch =
      qLimit < 9999 &&
      !prog.questionCycleRecycled &&
      prog.questionBatchCycle === cycle &&
      prog.questionNewIds.length <= qLimit
        ? Math.max(0, qLimit - prog.questionNewIds.length)
        : 0;
    const qUsed = Math.max(
      prog.usageCycle === cycle ? prog.questionsUsedTodayCount || 0 : 0,
      todayLog?.questionsSolved || 0,
      qFromBatch,
      currentUser?.lastActiveDate === today ? currentUser.dailyQuestionsSolvedToday || 0 : 0
    );

    // UBT exams used today
    const ubtAttemptsToday = currentUser
      ? examAttempts.filter((a) => {
          if (a.userId !== currentUser.id || !a.date) return false;
          return getColomboDateKey(new Date(a.date)) === today;
        }).length
      : 0;
    const ubtFromBatch =
      ubtLimit < 9999 &&
      !prog.ubtCycleRecycled &&
      prog.ubtBatchCycle === cycle &&
      prog.ubtNewExamIds.length <= ubtLimit
        ? Math.max(0, ubtLimit - prog.ubtNewExamIds.length)
        : 0;
    const ubtUsed = Math.max(
      prog.usageCycle === cycle ? prog.ubtUsedTodayCount || 0 : 0,
      todayLog?.ubtExams || 0,
      ubtAttemptsToday,
      ubtFromBatch
    );

    // Dictionary searches today
    const dictUsed = Math.max(
      dailyDictionarySearches,
      todayLog?.dictionarySearches || 0
    );

    // Audio searches today
    const audioUsed =
      prog.audioSearchCycle === cycle ? prog.audioSearchesToday.length : 0;

    const buildMetric = (
      used: number,
      limit: number,
      batchRemaining?: number
    ): PackageQuotaMetric => {
      const isUnlimited = limit >= 9999;
      const remaining = isInactive
        ? 0
        : isUnlimited
        ? Infinity
        : batchRemaining !== undefined
        ? Math.min(limit, Math.max(0, batchRemaining))
        : Math.max(0, limit - used);
      const pct = isUnlimited
        ? used > 0
          ? 100
          : 0
        : Math.min(100, Math.round((used / Math.max(1, limit)) * 100));
      return { used, limit, remaining, isUnlimited, pct };
    };

    return {
      tier,
      isInactive,
      cycleKey: cycle,
      questions: buildMetric(
        qUsed,
        qLimit,
        currentUser?.studyProgress ? prog.questionNewIds.length : undefined
      ),
      ubt: buildMetric(
        ubtUsed,
        ubtLimit,
        currentUser?.studyProgress ? prog.ubtNewExamIds.length : undefined
      ),
      dictionary: buildMetric(dictUsed, dictLimit),
      audio: buildMetric(audioUsed, audioLimit),
    };
  }, [currentUser, packages, studentStudyProgress, examAttempts, dailyDictionarySearches]);

  const recordQuestionSolved = (questionId?: string) => {
    if (!currentUser) {
      const today = getColomboDateKey();
      const guestDone = parseInt(getSessionItem(`eps_guest_q_${today}`) || '0', 10);
      setSessionItem(`eps_guest_q_${today}`, (guestDone + 1).toString());
      return;
    }
    setCurrentUser((prev) => {
      if (!prev) return null;
      const cycle = getColombo8amCycleKey();
      const today = getColomboDateKey();
      let nextStudyProgress = mapStudyProgressFromDb(prev.studyProgress);
      const sameCycle = nextStudyProgress.usageCycle === cycle;
      const nextUsedToday = (sameCycle ? nextStudyProgress.questionsUsedTodayCount || 0 : 0) + 1;

      if (questionId) {
        const wasInNew = nextStudyProgress.questionNewIds.includes(questionId);
        const nextNew = wasInNew
          ? nextStudyProgress.questionNewIds.filter((id) => id !== questionId)
          : nextStudyProgress.questionNewIds;
        const nextComp = nextStudyProgress.questionCompletedIds.includes(questionId)
          ? nextStudyProgress.questionCompletedIds
          : [...nextStudyProgress.questionCompletedIds, questionId];
        nextStudyProgress = {
          ...nextStudyProgress,
          questionNewIds: nextNew,
          questionCompletedIds: nextComp,
          questionBatchCycle:
            wasInNew && nextNew.length === 0 ? cycle : nextStudyProgress.questionBatchCycle,
          questionLastCompletedAt:
            wasInNew && nextNew.length === 0
              ? new Date().toISOString()
              : nextStudyProgress.questionLastCompletedAt,
        };
      }

      nextStudyProgress = applyOptimisticDailyActivity(
        {
          ...nextStudyProgress,
          usageCycle: cycle,
          questionsUsedTodayCount: nextUsedToday,
        },
        'questions',
        1
      );

      const updatedUser: User = {
        ...prev,
        dailyQuestionsSolvedToday: nextUsedToday,
        totalQuestionsSolved: prev.totalQuestionsSolved + 1,
        lastActiveDate: today,
        studyProgress: nextStudyProgress,
      };
      if (updatedUser.role === 'student') {
        void callGateway<{ studyProgress?: StudentStudyProgress }>('record_question_solved', {
          questionId,
          dailyQuestionsSolvedToday: nextUsedToday,
          totalQuestionsSolved: updatedUser.totalQuestionsSolved,
          lastActiveDate: today,
        })
          .then((res) => {
            if (res.ok && res.studyProgress) {
              const mapped = mapStudyProgressFromDb(res.studyProgress);
              setCurrentUser((u) => (u ? { ...u, studyProgress: mapped } : null));
            }
          })
          .catch(() => {});
      }
      return updatedUser;
    });
  };

  // ==================== SECURE AUTHENTICATION VIA GATEWAY ====================
  const login = async (
    identifier: string,
    password: string,
    options?: { skipRedirect?: boolean }
  ): Promise<LoginResult> => {
    const cleanIdentifier = sanitizeMobileAuthInput(identifier).replace(/\s+/g, ' ').trim();
    const cleanPassword = sanitizeMobilePasswordInput(password);

    if (!cleanIdentifier || !cleanPassword) {
      return { success: false, error: 'කරුණාකර Username සහ Password ඇතුළත් කරන්න.' };
    }

    try {
      const res = await callGateway<{
        user?: User;
        student?: Record<string, unknown>;
        expired?: boolean;
        hasAdminPaymentSession?: boolean;
      }>('login', {
        identifier: cleanIdentifier,
        password: cleanPassword,
      });

      if (res.ok && res.user?.role === 'admin') {
        isLoggingOutRef.current = false;
        authEpochRef.current += 1;
        refreshSeqRef.current += 1;
        hasAdminPaymentSessionRef.current = Boolean(res.hasAdminPaymentSession);
        setNeedsAdminPaymentUnlock(!res.hasAdminPaymentSession);
        savePersistedUser(res.user);
        currentUserRef.current = res.user;
        setCurrentUser(res.user);
        if (!options?.skipRedirect) {
          setActiveView('admin');
        }
        setNotification(`සාදරයෙන් පිළිගනිමු, ${res.user.name}! Admin Panel විවෘත කරන ලදී.`);
        void refreshData(true);
        return { success: true };
      }

      if (res.ok && res.student) {
        isLoggingOutRef.current = false;
        authEpochRef.current += 1;
        refreshSeqRef.current += 1;
        const mapped = mapStudentFromDb(res.student);
        const { user: validStudent, expired } = checkPackageExpired(mapped);
        savePersistedUser(validStudent);
        currentUserRef.current = validStudent;
        setCurrentUser(validStudent);
        setUsers([validStudent]);
        if (!options?.skipRedirect) {
          setActiveView('dashboard');
        }
        setNotification(
          expired || res.expired
            ? `සාදරයෙන් පිළිගනිමු ${validStudent.name}! ඔබගේ පැකේජයේ කාලසීමාව අවසන් වී ඇති බැවින් Free Plan වෙත මාරු වී ඇත.`
            : validStudent.isActive !== true
            ? `සාදරයෙන් පිළිගනිමු, ${validStudent.name}! ඔබගේ ගිණුම Admin අනුමැතිය ලැබෙන තෙක් රැඳී පවතී.`
            : `සාදරයෙන් පිළිගනිමු, ${validStudent.name}!`
        );
        void refreshData(true);
        return { success: true };
      }

      return {
        success: false,
        error: res.error || 'ඇතුළත් කළ Username හෝ Password වැරදියි. කරුණාකර නැවත පරීක්ෂා කරන්න.',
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
    const cleanPassword = sanitizeMobilePasswordInput(payload.password || '') || cleanWhatsapp;

    if (!cleanName || !cleanNic || !cleanWhatsapp) {
      return { success: false, error: 'කරුණාකර නම, NIC අංකය සහ WhatsApp අංකය ඇතුළත් කරන්න.' };
    }

    try {
      const res = await callGateway<{ student?: Record<string, unknown> }>('register_student', {
        name: cleanName,
        nic: cleanNic,
        whatsapp: cleanWhatsapp,
        email: cleanEmail,
        password: cleanPassword,
      });

      if (res.ok && res.student) {
        isLoggingOutRef.current = false;
        authEpochRef.current += 1;
        refreshSeqRef.current += 1;
        const newStudent = mapStudentFromDb({
          ...res.student,
          package_tier: 'free',
          package_valid_until: 'pending',
          is_active: false,
          approval_status: 'pending',
        });
        savePersistedUser(newStudent);
        currentUserRef.current = newStudent;
        setUsers((prev) => [newStudent, ...prev]);
        setCurrentUser(newStudent);
        if (!payload.skipRedirect) {
          setActiveView('dashboard');
        }
        setNotification(
          `ලියාපදිංචිය සම්පූර්ණයි, ${newStudent.name}! Admin විසින් ඔබගේ ගිණුම සක්‍රිය කළ පසු සියලු පහසුකම් විවෘත වනු ඇත.`
        );
        void refreshData(true);
        return { success: true };
      }

      return {
        success: false,
        error: res.error || 'ලියාපදිංචි වීමේදී ඩේටාබේස් දෝෂයක් ඇති විය.',
      };
    } catch (err) {
      console.error('[Auth] Register error:', err);
      return { success: false, error: 'ලියාපදිංචි වීමේ දෝෂයකි. කරුණාකර නැවත උත්සාහ කරන්න.' };
    }
  };

  const logout = () => {
    const logoutEpoch = ++authEpochRef.current;
    refreshSeqRef.current += 1;
    isLoggingOutRef.current = true;
    inflightRefreshRef.current = null;
    invalidateGatewayAuthState();
    adminPaymentTokenRef.current = null;
    hasAdminPaymentSessionRef.current = false;
    setNeedsAdminPaymentUnlock(false);
    setPayhereNotifications([]);
    setSupportTickets([]);
    setUsers([]);
    setOrders([]);
    setLecturerLessonProgress({});
    clearPersistedUser();
    setCurrentUser(null);
    setActiveView('home');
    setNotification('ගිණුමෙන් ඉවත් විය.');

    void (async () => {
      try {
        await Promise.allSettled([
          clearPersistedUserAsync(),
          clearGatewayTokenCompletelyAsync(),
          callGateway('logout', {}),
        ]);
      } finally {
        if (authEpochRef.current === logoutEpoch) {
          isLoggingOutRef.current = false;
          void refreshData(true);
        }
      }
    })();
  };

  const switchUserRole = (role: 'guest' | 'student', tier: PackageTier = 'premium') => {
    if (role === 'guest') {
      clearGatewayToken();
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

  // ==================== PAYMENT ORDER SUBMISSION (SERVER GATEWAY) ====================
  const submitPaymentOrder = async (orderData: SubmitOrderPayload): Promise<SubmitOrderResult> => {
    try {
      const activeUser = currentUserRef.current;
      if (activeUser && activeUser.role === 'student') {
        const elig = evaluateTargetPlanEligibility(activeUser, orderData.packageTier);
        if (!elig.allowed) {
          return {
            success: false,
            error: elig.messageEn,
          };
        }
      }

      let slipDataUrl = orderData.slipUrl;
      if (orderData.slipRawFile) {
        try {
          slipDataUrl = await fileToDataUrl(orderData.slipRawFile);
        } catch {}
      }

      const res = await callGateway<{ order?: PaymentOrder; student?: Record<string, unknown> }>(
        'submit_payment_order',
        {
          fullName: orderData.fullName.trim(),
          whatsapp: orderData.whatsapp.trim(),
          email: orderData.email.trim(),
          nic: orderData.nic?.trim() || undefined,
          city: orderData.city?.trim() || undefined,
          packageTier: orderData.packageTier,
          amount: orderData.amount,
          promoCode: orderData.promoCode?.trim().toUpperCase() || undefined,
          publisherId: orderData.publisherId,
          originalAmount: orderData.originalAmount,
          discountAmount: orderData.discountAmount,
          paymentMethod: orderData.paymentMethod,
          transactionId: orderData.transactionId.trim(),
          slipUrl: orderData.slipUrl,
          slipDataUrl,
        }
      );

      if (!res.ok || !res.order) {
        return {
          success: false,
          error: res.error || 'ගෙවීම් විස්තර සුරැකීමේදී දෝෂයක් ඇති විය.',
        };
      }

      const newOrder = res.order;
      setOrders((prev) => [newOrder, ...prev.filter((o) => o.id !== newOrder.id)]);
      if (res.student) {
        const mappedStudent = mapStudentFromDb(res.student);
        setUsers((prev) => {
          const exists = prev.some((u) => u.id === mappedStudent.id);
          return exists ? prev.map((u) => (u.id === mappedStudent.id ? mappedStudent : u)) : [mappedStudent, ...prev];
        });
        if (currentUser && currentUser.id === mappedStudent.id) {
          setCurrentUser(mappedStudent);
        }
      }

      return { success: true, order: newOrder };
    } catch (err: any) {
      console.error('[Gateway] submitPaymentOrder exception:', err);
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
    if (order.reviewedAt && order.slipDeleteAt) return;

    const nowIso = order.reviewedAt || new Date().toISOString();
    const deleteAtIso =
      order.slipDeleteAt || new Date(new Date(nowIso).getTime() + 3 * 86400000).toISOString();

    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId ? { ...o, reviewedAt: nowIso, slipDeleteAt: deleteAtIso } : o
      )
    );

    await callGateway('admin_mark_payment_slip_viewed', {
      orderId,
      reviewedAt: nowIso,
      slipDeleteAt: deleteAtIso,
    }).catch(() => {});
  };

  // ==================== APPROVE ORDER -> EXACT PACKAGE DURATION + 3-DAY SLIP AUTO-DELETE ====================
  const approvePaymentOrder = async (orderId: string, assignedUsername?: string) => {
    const order = orders.find((o) => o.id === orderId);
    if (!order) return;

    const existingLocal = users.find((u) => doesStudentOwnOrder(u, order));
    const isExistingStudentAccount = Boolean(existingLocal);
    const username =
      assignedUsername ||
      existingLocal?.username ||
      order.nic?.trim() ||
      `eps_${order.fullName.split(' ')[0].toLowerCase()}_${Math.floor(100 + Math.random() * 900)}`;

    const isVideoCourseOrder = order.packageTier === 'video_course';
    const targetPkg = !isVideoCourseOrder ? packages.find((p) => p.tier === order.packageTier) : undefined;
    const durationDays = isVideoCourseOrder
      ? PREMIUM_DURATION_DAYS
      : resolvePlatformPackageDurationDays(order.packageTier, targetPkg?.durationDays);

    const validity = isVideoCourseOrder
      ? 'free'
      : computeNextPlatformExpiryDate(
          order.packageTier as PackageTier,
          durationDays,
          existingLocal || null
        );

    const nowIso = new Date().toISOString();
    const reviewedIso = order.reviewedAt || nowIso;
    const deleteAtIso =
      order.slipDeleteAt || new Date(new Date(reviewedIso).getTime() + 3 * 86400000).toISOString();

    const studentIdToSync = existingLocal?.id || order.studentId || `user_${Date.now()}`;
    const preservedTier: PackageTier = existingLocal?.packageTier || 'free';
    const preservedValidUntil =
      existingLocal?.packageValidUntil && existingLocal.packageValidUntil !== 'pending'
        ? normalizeStudentExpiryDateValue(
            preservedTier,
            existingLocal.packageValidUntil,
            existingLocal.activatedAt || existingLocal.createdAt
          )
        : 'free';

    const syncedStudent: User = existingLocal
      ? {
          ...existingLocal,
          id: studentIdToSync,
          name: order.fullName || existingLocal.name,
          email: order.email || existingLocal.email,
          whatsapp: order.whatsapp || existingLocal.whatsapp,
          packageTier: isVideoCourseOrder ? preservedTier : (order.packageTier as PackageTier),
          username,
          packageValidUntil: isVideoCourseOrder ? preservedValidUntil : validity,
          videoPackageActive: isVideoCourseOrder ? true : Boolean(existingLocal.videoPackageActive),
          isActive: true,
          approvalStatus: 'approved',
          activatedAt: nowIso,
        }
      : {
          id: studentIdToSync,
          name: order.fullName,
          email: order.email,
          whatsapp: order.whatsapp,
          role: 'student',
          packageTier: isVideoCourseOrder ? 'free' : (order.packageTier as PackageTier),
          username,
          packageValidUntil: isVideoCourseOrder ? 'free' : validity,
          videoPackageActive: isVideoCourseOrder,
          isActive: true,
          approvalStatus: 'approved',
          activatedAt: nowIso,
          dailyQuestionsSolvedToday: 0,
          totalQuestionsSolved: 0,
          lastActiveDate: new Date().toISOString().split('T')[0],
        };

    const res = await callGateway('admin_approve_payment_order', {
      orderId,
      approvedAt: nowIso,
      reviewedAt: reviewedIso,
      slipDeleteAt: deleteAtIso,
      assignedUsername: username,
      studentId: studentIdToSync,
      studentRow: mapStudentToDb(syncedStudent, hasStudentsVideoColumnRef.current),
      isVideoCourse: isVideoCourseOrder,
      isExistingStudentAccount,
      upsertCredentials:
        username && order.whatsapp
          ? {
              p_student_id: syncedStudent.id,
              p_nic: order.nic || username,
              p_whatsapp: order.whatsapp,
              p_login_username: username,
              p_password: order.whatsapp,
            }
          : undefined,
    });

    if (!res.ok) {
      setNotification(`අනුමත කිරීමේදී දෝෂයක් ඇති විය: ${res.error || 'Error'}`);
      return;
    }

    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? {
              ...o,
              studentId: studentIdToSync,
              status: 'approved',
              approvedAt: nowIso,
              reviewedAt: reviewedIso,
              slipDeleteAt: deleteAtIso,
              assignedUsername: username,
            }
          : o
      )
    );

    setUsers((prev) => {
      const exists = prev.some((u) => u.id === syncedStudent.id);
      return exists ? prev.map((u) => (u.id === syncedStudent.id ? syncedStudent : u)) : [syncedStudent, ...prev];
    });

    if (currentUser && (currentUser.id === studentIdToSync || doesStudentOwnOrder(currentUser, order))) {
      setCurrentUser(syncedStudent);
    }

    if (isVideoCourseOrder) {
      setNotification(
        `ගෙවීම අනුමත විය! සම්පූර්ණ වීඩියෝ පාඨමාලා පැකේජය සක්‍රිය කළ අතර ස්ලිප් පත දින 3කින් ස්වයංක්‍රීයව මැකේ.`
      );
    } else {
      const durationDisplay = `${validity} දක්වා (දින ${durationDays})`;
      setNotification(
        `ගෙවීම අනුමත විය! ${order.packageTier.toUpperCase()} පැකේජය (${durationDisplay}) සක්‍රිය කළ අතර ස්ලිප් පත දින 3කින් ස්වයංක්‍රීයව මැකේ.`
      );
    }
  };

  // ==================== ACCEPT PAYHERE WEBHOOK SIGNATURE -> AUTO-ACTIVATE STUDENT PACKAGE ====================
  const acceptPayHereWebhookSignature = async (
    notif: PayHereNotificationRecord
  ): Promise<{
    success: boolean;
    order?: PaymentOrder;
    student?: User;
    isLecturerCourseOrder?: boolean;
    error?: string;
  }> => {
    const matchedLecturerSales = lecturerStoreRef.current.sales.filter(
      (s) =>
        s.orderId === notif.orderId ||
        s.cartBatchId === notif.orderId ||
        s.transactionId === notif.orderId ||
        (notif.paymentId && s.transactionId === notif.paymentId)
    );
    const isLecturerOrder =
      matchedLecturerSales.length > 0 ||
      String(notif.custom2 || '').toLowerCase() === 'lecturer_course';

    const matchedOrder = !isLecturerOrder
      ? orders.find(
          (o) =>
            o.id === notif.orderId ||
            o.id === `ord_ph_${notif.orderId}` ||
            o.transactionId === notif.orderId ||
            (notif.paymentId &&
              (o.transactionId === notif.paymentId || o.payherePaymentId === notif.paymentId))
        )
      : undefined;

    if (matchedOrder && matchedOrder.status === 'pending') {
      await approvePaymentOrder(matchedOrder.id);
      const updatedOrder: PaymentOrder = {
        ...matchedOrder,
        status: 'approved',
        approvedAt: new Date().toISOString(),
        payhereSignature: matchedOrder.payhereSignature || notif.md5sig,
        payhereSignatureVerified: true,
        payherePaymentId: matchedOrder.payherePaymentId || notif.paymentId,
      };
      const matchedStu = users.find((u) => doesStudentOwnOrder(u, matchedOrder));
      return { success: true, order: updatedOrder, student: matchedStu };
    }

    const res = await callGateway<{
      order?: any;
      student?: any;
      isNewStudent?: boolean;
      isLecturerCourseOrder?: boolean;
      approvedLecturerSales?: any[];
      error?: string;
    }>('admin_accept_payhere_signature', {
      orderId: notif.orderId,
      paymentId: notif.paymentId,
      md5sig: notif.md5sig,
      amount: notif.payhereAmount,
      method: notif.method,
      custom1: notif.custom1,
      custom2: notif.custom2,
    });

    if (!res.ok) {
      const msg = res.error || 'PayHere Signature අනුමත කිරීමේදී දෝෂයක් ඇති විය.';
      setNotification(msg);
      return { success: false, error: msg };
    }

    const mappedStudent = res.student ? mapStudentFromDb(res.student) : undefined;
    if (mappedStudent) {
      setUsers((prev) => {
        const exists = prev.some((u) => u.id === mappedStudent.id);
        return exists
          ? prev.map((u) => (u.id === mappedStudent.id ? mappedStudent : u))
          : [mappedStudent, ...prev];
      });
      if (currentUser && currentUser.id === mappedStudent.id) {
        setCurrentUser(mappedStudent);
      }
    }

    if (res.isLecturerCourseOrder || isLecturerOrder) {
      await refreshData(true);
      setNotification(
        'PayHere Signature තහවුරු වී අනුමත කරන ලදී! සිසුවාගේ ගුරු වීඩියෝ පාඨමාලා ප්‍රවේශය සක්‍රිය කෙරුණි.'
      );
      return { success: true, isLecturerCourseOrder: true, student: mappedStudent };
    }

    const mappedOrder = res.order ? mapOrderFromDb(res.order) : matchedOrder;

    if (mappedOrder) {
      setOrders((prev) => {
        const exists = prev.some((o) => o.id === mappedOrder.id);
        return exists
          ? prev.map((o) => (o.id === mappedOrder.id ? mappedOrder : o))
          : [mappedOrder, ...prev];
      });
    }

    const tierLabel = mappedOrder?.packageTier === 'video_course'
      ? 'සම්පූර්ණ වීඩියෝ පාඨමාලාව (2 Years)'
      : `${String(mappedOrder?.packageTier || 'silver').toUpperCase()} පැකේජය`;
    setNotification(
      `PayHere Signature තහවුරු වී අනුමත කරන ලදී! සිසුවාගේ ගිණුමට ${tierLabel} ස්වයංක්‍රීයව සක්‍රිය කරන ලදී.`
    );
    return { success: true, order: mappedOrder, student: mappedStudent };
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

    const res = await callGateway('admin_reject_payment_order', {
      orderId,
      adminNotes: notes,
      reviewedAt: reviewedIso,
      rejectedAt: rejectedIso,
      slipDeleteAt: deleteAtIso,
    });

    if (!res.ok) {
      setNotification(`ප්‍රතික්ෂේප කිරීමේදී දෝෂයක් ඇති විය: ${res.error || 'Error'}`);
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
    setNotification(
      'ඇණවුම ප්‍රතික්ෂේප විය. ස්ලිප් පත දින 3කින්ද, මෙම Rejected වාර්තාව දින 7කින්ද ඩේටාබේස් එකෙන් ස්වයංක්‍රීයව මැකේ.'
    );
  };

  // ==================== ADMIN: TRACK STUDENT WHATSAPP LOGIN CREDENTIALS DISPATCH ====================
  const markStudentWhatsAppSent = async (studentId: string, sent: boolean = true): Promise<boolean> => {
    if (currentUser?.role !== 'admin') return false;
    const nowIso = new Date().toISOString();
    const adminName = currentUser.username || 'admin';
    const prevStudent = users.find((u) => u.id === studentId);
    const prevOrders = orders;

    pendingWhatsappOverridesRef.current.set(studentId, {
      whatsappSentAt: sent ? nowIso : undefined,
      whatsappSentBy: sent ? adminName : undefined,
      expiresAt: Date.now() + 20_000,
    });

    setUsers((prev) =>
      prev.map((u) =>
        u.id === studentId
          ? {
              ...u,
              whatsappSentAt: sent ? nowIso : undefined,
              whatsappSentBy: sent ? adminName : undefined,
            }
          : u
      )
    );
    setOrders((prev) =>
      prev.map((o) =>
        o.status === 'approved' &&
        (o.studentId === studentId || (prevStudent ? doesStudentOwnOrder(prevStudent, o) : false))
          ? {
              ...o,
              credentialsSentAt: sent ? nowIso : undefined,
              credentialsSentBy: sent ? adminName : undefined,
            }
          : o
      )
    );

    try {
      const res = await callGateway<{
        whatsappSentAt?: string | null;
        whatsappSentBy?: string | null;
      }>('admin_mark_student_whatsapp_sent', {
        studentId,
        sent,
        nowIso,
      });
      if (!res.ok) throw new Error(res.error || 'Failed to mark WhatsApp sent');

      const finalSentAt = res.whatsappSentAt || undefined;
      const finalSentBy = res.whatsappSentBy || undefined;
      pendingWhatsappOverridesRef.current.set(studentId, {
        whatsappSentAt: finalSentAt,
        whatsappSentBy: finalSentBy,
        expiresAt: Date.now() + 12_000,
      });

      setUsers((prev) =>
        prev.map((u) =>
          u.id === studentId
            ? {
                ...u,
                whatsappSentAt: finalSentAt,
                whatsappSentBy: finalSentBy,
              }
            : u
        )
      );
      setNotification(
        sent
          ? 'WhatsApp Login තොරතුරු යැවූ ලැයිස්තුවට සජීවීව සුරකින ලදී!'
          : 'WhatsApp යැවීමට ඇති නව ගිණුම් ලැයිස්තුවට නැවත ගෙන එන ලදී.'
      );
      return true;
    } catch (err: any) {
      pendingWhatsappOverridesRef.current.delete(studentId);
      if (prevStudent) {
        setUsers((prev) => prev.map((u) => (u.id === studentId ? prevStudent : u)));
      }
      setOrders(prevOrders);
      setNotification(
        `ඩේටාබේස් යාවත්කාලීන කිරීම අසාර්ථකයි: ${err?.message || 'කරුණාකර නැවත උත්සාහ කරන්න.'}`
      );
      return false;
    }
  };

  // ==================== ADMIN: TRACK PAYHERE WHATSAPP CREDENTIALS DISPATCH ====================
  const markPayHereCredentialsSent = async (orderId: string, sent: boolean = true): Promise<boolean> => {
    if (currentUser?.role !== 'admin') return false;
    const prevOrder = orders.find((o) => o.id === orderId);
    const matchedStudent =
      (prevOrder?.studentId ? users.find((u) => u.id === prevOrder.studentId) : undefined) ||
      (prevOrder ? users.find((u) => doesStudentOwnOrder(u, prevOrder)) : undefined);
    const matchedStudentId = matchedStudent?.id || prevOrder?.studentId || '';
    const prevStudent = matchedStudent;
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
    if (matchedStudentId) {
      pendingWhatsappOverridesRef.current.set(matchedStudentId, {
        whatsappSentAt: sent ? nowIso : undefined,
        whatsappSentBy: sent ? adminName : undefined,
        expiresAt: Date.now() + 20_000,
      });
      setUsers((prev) =>
        prev.map((u) =>
          u.id === matchedStudentId
            ? {
                ...u,
                whatsappSentAt: sent ? nowIso : undefined,
                whatsappSentBy: sent ? adminName : undefined,
              }
            : u
        )
      );
    }

    try {
      const res = await callGateway<{
        data?: {
          success?: boolean;
          credentials_sent_at?: string | null;
          credentials_sent_by?: string | null;
          studentId?: string;
        };
      }>('admin_mark_payhere_credentials_sent', {
        orderId,
        studentId: matchedStudentId || undefined,
        sent,
        nowIso,
      });

      if (!res.ok) {
        throw new Error(res.error || 'Failed to update credentials status');
      }

      const finalAt = res.data?.credentials_sent_at ?? (sent ? nowIso : null);
      const finalBy = res.data?.credentials_sent_by ?? (sent ? adminName : null);
      const resolvedStudentId = res.data?.studentId || matchedStudentId;

      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId
            ? {
                ...o,
                credentialsSentAt: finalAt || undefined,
                credentialsSentBy: finalBy || undefined,
              }
            : o
        )
      );

      if (resolvedStudentId) {
        pendingWhatsappOverridesRef.current.set(resolvedStudentId, {
          whatsappSentAt: finalAt || undefined,
          whatsappSentBy: finalBy || undefined,
          expiresAt: Date.now() + 12_000,
        });
        setUsers((prev) =>
          prev.map((u) =>
            u.id === resolvedStudentId
              ? {
                  ...u,
                  whatsappSentAt: finalAt || undefined,
                  whatsappSentBy: finalBy || undefined,
                }
              : u
          )
        );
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
      if (matchedStudentId) {
        pendingWhatsappOverridesRef.current.delete(matchedStudentId);
        if (prevStudent) {
          setUsers((prev) => prev.map((u) => (u.id === matchedStudentId ? prevStudent : u)));
        }
      }
      setNotification(
        `ඩේටාබේස් යාවත්කාලීන කිරීම අසාර්ථකයි: ${err?.message || 'කරුණාකර නැවත උත්සාහ කරන්න.'}`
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
    if (currentUserRef.current?.role === 'admin') {
      void callGateway('admin_upsert_row', {
        table: 'dictionary_words',
        row: mapDictToDb(newWord),
      });
    }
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
        const resolvedCategory =
          (input.category && input.category.trim()) ||
          classifyDictionaryCategory(cleanKorean, cleanSinhala, cleanEnglish);
        const pron = getKoreanPronunciation(cleanKorean);
        const resolvedPron = (input.pronunciation && input.pronunciation.trim()) || pron.romanized;

        const res = await callGateway<{ word?: Record<string, unknown> }>('persist_dictionary_word', {
          korean: cleanKorean,
          pronunciation: resolvedPron,
          sinhala: cleanSinhala,
          english: cleanEnglish,
          category: resolvedCategory,
        });

        if (!res.ok || !res.word) {
          return null;
        }

        const saved = mapDictFromDb(res.word);
        mergeAutoSavedDictionaryWord(saved);
        return saved;
      } catch (err) {
        console.error('[Gateway] persistSearchedDictionaryWord error:', err);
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
      if (updated && currentUserRef.current?.role === 'admin') {
        void callGateway('admin_upsert_row', {
          table: 'dictionary_words',
          row: mapDictToDb(updated),
        });
      }
      return next;
    });
    setNotification('වචනය සංශෝධනය කරන ලදී.');
  };

  const deleteDictionaryWord = (id: string) => {
    setDictionaryWords((prev) => prev.filter((w) => w.id !== id));
    if (currentUserRef.current?.role === 'admin') {
      void callGateway('admin_delete_row', { table: 'dictionary_words', val: id });
    }
    setNotification('වචනය ඩිලීට් කරන ලදී.');
  };

  // ==================== QUESTIONS CRUD ====================
  const addQuestion = (q: Omit<Question, 'id'>) => {
    const newQ: Question = {
      ...q,
      id: `q_${Date.now()}`,
    };
    setQuestions((prev) => [newQ, ...prev]);
    if (currentUserRef.current?.role === 'admin') {
      void callGateway('admin_upsert_row', { table: 'questions', row: mapQuestionToDb(newQ) });
    }
    setNotification('නව ප්‍රශ්නය ප්‍රශ්න බැංකුවට එක් කළා.');
  };

  const updateQuestion = (id: string, updates: Partial<Question>) => {
    setQuestions((prev) => {
      const next = prev.map((q) => (q.id === id ? { ...q, ...updates } : q));
      const updated = next.find((q) => q.id === id);
      if (updated && currentUserRef.current?.role === 'admin') {
        void callGateway('admin_upsert_row', {
          table: 'questions',
          row: mapQuestionToDb(updated),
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
    if (currentUserRef.current?.role === 'admin') {
      void callGateway('admin_delete_row', { table: 'questions', val: id });
    }
    setNotification('ප්‍රශ්නය ඩිලීට් කරන ලදී.');
  };

  const syncUbtQuestionsToBank = useCallback(
    (forceRestoreDismissed = false): number => {
      if (forceRestoreDismissed) {
        dismissedUbtKeysRef.current.clear();
      }
      const dismissed = forceRestoreDismissed ? new Set<string>() : getDismissedUbtKeys();
      const builtInById = new Map<string, UBTExam>(COMPLEX_UBT_EXAMS.map((ex) => [ex.id, ex]));
      const examsForSync = examsRef.current.map((ex) => {
        if (ex.examMode === 'omr' || ex.category === 'OMR Paper') return ex;
        if (Array.isArray(ex.questions) && ex.questions.length > 0) return ex;
        return builtInById.get(ex.id) || ex;
      });
      const currRes = mergeCurriculumQuestionsIntoBank(
        questionsRef.current,
        INITIAL_QUESTIONS,
        dismissed
      );
      const syncRes = mergeUbtQuestionsIntoBank(currRes.merged, examsForSync, dismissed);
      if (currRes.changed || syncRes.changed) {
        setQuestions(syncRes.merged);
        setQuestionsCount(syncRes.merged.length);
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
            ? `නිවැරදි කළ ප්‍රශ්න ${syncedTotal}ක් ප්‍රශ්න බැංකුව හා Database එකට සාර්ථකව Sync කළා!`
            : 'සියලුම විෂය මාලා සහ UBT ප්‍රශ්න දැනටමත් Database එකේ යාවත්කාලීනව ඇත.'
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
    if (currentUserRef.current?.role === 'admin') {
      void callGateway('admin_upsert_row', { table: 'ubt_exams', row: mapExamToDb(newExam) });
    }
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
      if (currentUserRef.current?.role === 'admin') {
        void callGateway('admin_upsert_row', {
          table: 'ubt_exams',
          row: mapExamToDb(updatedExamObj),
        });
      }
      syncExamQuestionsImmediate(updatedExamObj);
    }
    setNotification('විභාග පත්‍රය සහ ප්‍රශ්න බැංකුව යාවත්කාලීන කරන ලදී.');
  };

  const deleteExam = (id: string) => {
    deletedExamIdsRef.current.add(id);
    setExams((prev) => prev.filter((e) => e.id !== id));
    if (currentUserRef.current?.role === 'admin') {
      void callGateway('admin_delete_row', { table: 'ubt_exams', val: id });
    }
    setNotification('විභාග පත්‍රය ඉවත් කරන ලදී.');
  };

  const recordExamAttempt = (attempt: Omit<ExamAttempt, 'id' | 'date'>): ExamAttempt => {
    const newAttempt: ExamAttempt = {
      ...attempt,
      id: `att_${Date.now()}`,
      date: new Date().toISOString(),
    };
    setExamAttempts((prev) => [newAttempt, ...prev]);

    if (currentUserRef.current && currentUserRef.current.role !== 'guest') {
      setCurrentUser((prev) => {
        if (!prev) return prev;
        const cycle = getColombo8amCycleKey();
        const baseProg = mapStudyProgressFromDb(prev.studyProgress);
        const sameCycle = baseProg.usageCycle === cycle;
        const nextUbtUsed = (sameCycle ? baseProg.ubtUsedTodayCount || 0 : 0) + 1;

        const wasInNew = baseProg.ubtNewExamIds.includes(attempt.examId);
        const nextNew = wasInNew
          ? baseProg.ubtNewExamIds.filter((id) => id !== attempt.examId)
          : baseProg.ubtNewExamIds;
        const nextComp = baseProg.ubtCompletedExamIds.includes(attempt.examId)
          ? baseProg.ubtCompletedExamIds
          : [...baseProg.ubtCompletedExamIds, attempt.examId];

        const nextProg = applyOptimisticDailyActivity(
          {
            ...baseProg,
            ubtNewExamIds: nextNew,
            ubtCompletedExamIds: nextComp,
            ubtBatchCycle:
              wasInNew && nextNew.length === 0 ? cycle : baseProg.ubtBatchCycle,
            ubtLastCompletedAt:
              wasInNew && nextNew.length === 0
                ? new Date().toISOString()
                : baseProg.ubtLastCompletedAt,
            usageCycle: cycle,
            ubtUsedTodayCount: nextUbtUsed,
          },
          'ubt_exam',
          1,
          attempt.totalQuestions || 0
        );

        return {
          ...prev,
          studyProgress: nextProg,
        };
      });

      void callGateway<{ studyProgress?: StudentStudyProgress }>('record_exam_attempt', {
        attemptRow: mapAttemptToDb(newAttempt),
      })
        .then((res) => {
          if (res.ok && res.studyProgress) {
            const mapped = mapStudyProgressFromDb(res.studyProgress);
            setCurrentUser((prev) => (prev ? { ...prev, studyProgress: mapped } : null));
          }
        })
        .catch(() => {});
    }
    return newAttempt;
  };

  const unlockAdminPaymentSession = useCallback(
    async (password: string): Promise<{ success: boolean; error?: string }> => {
      if (!password) {
        return { success: false, error: 'කරුණාකර Admin මුරපදය ඇතුළත් කරන්න.' };
      }
      try {
        const res = await callGateway<{ data?: { token?: string; error?: string } }>(
          'admin_verify_payment_session',
          { password }
        );
        if (res.ok) {
          if (typeof res.data?.token === 'string') {
            adminPaymentTokenRef.current = res.data.token;
          }
          hasAdminPaymentSessionRef.current = true;
          setNeedsAdminPaymentUnlock(false);
          setNotification('Admin ගෙවීම් ආරක්ෂණ සැසිය සාර්ථකව සක්‍රිය කරන ලදී!');
          return { success: true };
        }
        return {
          success: false,
          error: res.error || res.data?.error || 'Admin මුරපදය වැරදියි.',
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
      if (!cleanPin) {
        return { success: false, error: 'කරුණාකර ආරක්ෂක PIN අංකය ඇතුළත් කරන්න.' };
      }
      try {
        const res = await callGateway<{ data?: { token?: string; error?: string } }>(
          'admin_verify_payment_session',
          { pin: cleanPin }
        );
        if (res.ok) {
          if (typeof res.data?.token === 'string' && res.data.token) {
            adminPaymentTokenRef.current = res.data.token;
          }
          hasAdminPaymentSessionRef.current = true;
          setNeedsAdminPaymentUnlock(false);
          return { success: true };
        }
        return {
          success: false,
          error: res.error || res.data?.error || 'ආරක්ෂක PIN අංකය වැරදියි.',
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
    if (hasAdminPaymentSessionRef.current) {
      return '__COOKIE_SESSION__';
    }
    setNeedsAdminPaymentUnlock(true);
    setNotification(
      'ආරක්ෂක පියවරක් ලෙස Admin මුරපදය තහවුරු කරන්න (වෙනස්කම් සුරැකීමට).'
    );
    return null;
  };

  const handleSecuredRpcError = (errorMsg?: string): boolean => {
    const msg = String(errorMsg || '');
    if (msg.includes('ADMIN_SESSION_REQUIRED') || msg.includes('Unauthorized')) {
      adminPaymentTokenRef.current = null;
      hasAdminPaymentSessionRef.current = false;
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

    const bankSettingsRow = primary
      ? mapBankToDb({
          bankName: primary.bankName,
          accountName: primary.accountName,
          accountNumber: primary.accountNumber,
          branch: primary.branch,
          qrCodeUrl: primaryQr?.qrCodeUrl || bankSettings.qrCodeUrl || primary.qrCodeUrl || '',
          whatsappAdminNumber: '',
          supportPhone: '',
        })
      : null;

    const res = await callGateway('admin_save_bank_accounts', {
      useRpc: Boolean(hasDedicatedPayHereTableRef.current && adminToken),
      accounts: nextAccounts,
      bankSettingsRow,
    });

    if (!res.ok) {
      if (!handleSecuredRpcError(res.error)) {
        setNotification(`බැංකු ගිණුම් ඩේටාබේස් යාවත්කාලීන දෝෂය: ${res.error || 'Error'}`);
      }
      return false;
    }
    return true;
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

    const res = await callGateway('admin_save_payment_qr_methods', {
      useRpc: Boolean(hasDedicatedPayHereTableRef.current && adminToken),
      qrMethods: nextQrs,
      bankSettingsRow: updatedSettings ? mapBankToDb(updatedSettings) : null,
    });

    if (!res.ok) {
      if (!handleSecuredRpcError(res.error)) {
        setNotification(`QR ගෙවීම් ක්‍රම ඩේටාබේස් යාවත්කාලීන දෝෂය: ${res.error || 'Error'}`);
      }
      return false;
    }
    return true;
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

  const updatePaymentMethodsVisibility = async (
    next: PaymentMethodsVisibility
  ): Promise<boolean> => {
    const normalized: PaymentMethodsVisibility = {
      payhere: Boolean(next.payhere),
      bank: Boolean(next.bank),
      qr: Boolean(next.qr),
    };
    if (!normalized.payhere && !normalized.bank && !normalized.qr) {
      setNotification('අවම වශයෙන් එක් ගෙවීම් ක්‍රමයක්වත් සක්‍රියව තිබිය යුතුය.');
      return false;
    }
    const prev = paymentMethodsVisibilityRef.current;
    paymentMethodsVisibilityRef.current = normalized;
    setPaymentMethodsVisibility(normalized);
    syncFingerprintsRef.current['paymentMethodsVisibility'] = JSON.stringify(normalized);
    const res = await callGateway<{ visibility?: PaymentMethodsVisibility }>(
      'admin_save_payment_methods_visibility',
      { visibility: normalized }
    );
    if (!res.ok) {
      paymentMethodsVisibilityRef.current = prev;
      setPaymentMethodsVisibility(prev);
      syncFingerprintsRef.current['paymentMethodsVisibility'] = JSON.stringify(prev);
      setNotification(
        `ගෙවීම් ක්‍රම සැකසුම් ඩේටාබේස් යාවත්කාලීන දෝෂය: ${res.error || 'Error'}`
      );
      return false;
    }
    setNotification('ගෙවීම් ක්‍රම පෙන්වීම/සැඟවීම ඩේටාබේස් එකේ සුරැකුණි.');
    return true;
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
    }

    const next = [...payherePaymentLinksRef.current, newLink];
    const res = await callGateway<{ data?: { link?: Record<string, unknown> } }>(
      'admin_upsert_payhere_link',
      {
        useRpc: hasDedicatedPayHereTableRef.current,
        id: newLink.id,
        packageTier: newLink.packageTier,
        title: newLink.title,
        amount: newLink.amount,
        payhereUrl: newLink.payhereUrl,
        description: newLink.description || null,
        isActive: newLink.isActive,
        sortOrder: newLink.sortOrder,
        allLinks: next,
      }
    );

    if (!res.ok) {
      if (!handleSecuredRpcError(res.error)) {
        setNotification(`දෝෂයකි: ${res.error || 'Save failed'}`);
      }
      return false;
    }

    const savedRow = res.data?.link ? mapPayHereLinkFromDb(res.data.link) : newLink;
    setPayherePaymentLinks((prev) => [...prev, savedRow]);
    setNotification('නව PayHere Payment Link එක ආරක්ෂිතව ඩේටාබේස් එකට එක් කළා!');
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
    }

    const next = payherePaymentLinksRef.current.map((l) => (l.id === id ? merged : l));
    const res = await callGateway<{ data?: { link?: Record<string, unknown> } }>(
      'admin_upsert_payhere_link',
      {
        useRpc: hasDedicatedPayHereTableRef.current,
        id: merged.id,
        packageTier: merged.packageTier,
        title: merged.title,
        amount: merged.amount,
        payhereUrl: merged.payhereUrl,
        description: merged.description || null,
        isActive: merged.isActive,
        sortOrder: merged.sortOrder,
        allLinks: next,
      }
    );

    if (!res.ok) {
      if (!handleSecuredRpcError(res.error)) {
        setNotification(`දෝෂයකි: ${res.error || 'Update failed'}`);
      }
      return false;
    }

    const savedRow = res.data?.link ? mapPayHereLinkFromDb(res.data.link) : merged;
    setPayherePaymentLinks((prev) => prev.map((l) => (l.id === id ? savedRow : l)));
    setNotification('PayHere Payment Link තොරතුරු ආරක්ෂිතව යාවත්කාලීන කරන ලදී.');
    return true;
  };

  const deletePayHerePaymentLink = async (id: string): Promise<boolean> => {
    if (hasDedicatedPayHereTableRef.current) {
      const token = requireAdminTokenForSecuredWrite();
      if (!token) return false;
    }

    const next = payherePaymentLinksRef.current.filter((l) => l.id !== id);
    const res = await callGateway('admin_delete_payhere_link', {
      useRpc: hasDedicatedPayHereTableRef.current,
      id,
      allLinks: next,
    });

    if (!res.ok) {
      if (!handleSecuredRpcError(res.error)) {
        setNotification(`දෝෂයකි: ${res.error || 'Delete failed'}`);
      }
      return false;
    }

    setPayherePaymentLinks(next);
    setNotification('PayHere Payment Link එක ඉවත් කරන ලදී.');
    return true;
  };

  const refreshPayHereNotifications = useCallback(async () => {
    if (
      !hasDedicatedPayHereTableRef.current ||
      (!adminPaymentTokenRef.current && !hasAdminPaymentSessionRef.current)
    ) {
      return;
    }
    try {
      const res = await callGateway<{
        needsUnlock?: boolean;
        data?: { success?: boolean; items?: any[] };
      }>('admin_list_payhere_notifications', { limit: 50 });
      if (res.ok && res.data?.success && Array.isArray(res.data.items)) {
        setPayhereNotifications(res.data.items.map(mapPayHereNotifFromDb));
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
        const res = await callGateway<{ data?: { success?: boolean } }>(
          'register_payhere_checkout_intent',
          payload
        );
        return Boolean(res.ok && res.data?.success);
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
      if (pkg !== 'silver' && pkg !== 'gold' && pkg !== 'premium') {
        return {
          valid: false,
          error: 'Promo Code වලංගු වන්නේ Silver, Gold සහ Premium පැකේජ සඳහා පමණි.',
        };
      }
      try {
        const res = await callGateway<{ data?: any }>('validate_promo_code', {
          code: clean,
          packageTier: pkg,
          basePrice: basePrice ?? null,
        });
        const data = res.data;
        if (!res.ok || !data) {
          return {
            valid: false,
            error: res.error || 'Promo Code පරීක්ෂා කිරීමේදී දෝෂයක් ඇති විය.',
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

  const loginPublisher = useCallback(
    async (email: string, nic: string): Promise<{ success: boolean; error?: string }> => {
      const cleanEmail = sanitizeMobileAuthInput(email).replace(/\s+/g, '').toLowerCase();
      const rawPass = sanitizeMobilePasswordInput(nic);

      if (!cleanEmail || !rawPass.replace(/\s+/g, '')) {
        return {
          success: false,
          error: 'Please enter both your Username and Password.',
        };
      }

      try {
        const res = await callGateway<{ publisherToken?: string }>('login_publisher', {
          email: cleanEmail,
          password: rawPass,
        });

        if (!res.ok || !res.publisherToken) {
          const msg = String(res.error || '');
          return {
            success: false,
            error:
              msg && !msg.includes('හෝ')
                ? msg
                : 'Invalid Username or Password. Please check your credentials and try again.',
          };
        }

        refreshSeqRef.current += 1;
        const token = String(res.publisherToken);
        publisherTokenRef.current = token;
        savePersistedPublisher({ token, email: cleanEmail });
        setIsPublisherLoggedIn(true);
        setNotification('Signed in to the Publisher Portal successfully!');
        void refreshData(true);
        return { success: true };
      } catch (err: any) {
        return { success: false, error: err?.message || 'Publisher sign-in failed. Please try again.' };
      }
    },
    [refreshData]
  );

  const logoutPublisher = useCallback(() => {
    refreshSeqRef.current += 1;
    publisherTokenRef.current = null;
    clearPersistedPublisher();
    setIsPublisherLoggedIn(false);
    void callGateway('logout_publisher', {}).catch(() => {});
    setNotification('Signed out from Publisher Portal.');
  }, []);

  const fetchPublisherDashboard = useCallback(async (): Promise<PublisherDashboardPayload | null> => {
    const token = publisherTokenRef.current;
    if (!token) return null;
    try {
      const res = await callGateway<{ data?: any }>('fetch_publisher_dashboard', { token });
      const data = res.data;
      if (!res.ok || !data?.success) {
        const errCode = String(data?.error || res.error || '');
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
      const res = await callGateway<{ data?: any }>('request_publisher_withdrawal', { token });
      const data = res.data;
      if (!res.ok || !data?.success) {
        return {
          success: false,
          error: data?.error || res.error || 'Failed to submit withdrawal request.',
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
    await callGateway('mark_publisher_notifications_read', { token }).catch(() => {});
  }, []);

  const fetchAdminPublishersAndWithdrawals = useCallback(async () => {
    try {
      const res = await callGateway<{ data?: any }>('admin_publishers_rpc', {
        rpcName: 'admin_list_publishers_and_withdrawals',
        params: {},
      });
      const data = res.data;
      if (!res.ok || !data?.success) {
        return {
          ok: false,
          publishers: [],
          withdrawals: [],
          error: data?.error || res.error || 'Publisher දත්ත පූරණය අසාර්ථකයි.',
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
    try {
      const res = await callGateway<{ data?: any }>('admin_publishers_rpc', {
        rpcName: 'admin_upsert_publisher',
        params: {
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
        },
      });
      const data = res.data;
      if (!res.ok || !data?.success) {
        return { ok: false, error: data?.error || res.error || 'Publisher save failed' };
      }
      setNotification('Content Creator / Publisher සහ Promo Code ඩේටාබේස් එකේ සුරකින ලදී!');
      return {
        ok: true,
        publisherId: data.id,
        promoCode: data.promo_code,
      };
    } catch (err: any) {
      return { ok: false, error: err?.message || 'Save failed' };
    }
  }, []);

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
        const res = await callGateway<{ data?: any }>('register_pending_publisher', {
          fullName: sanitizeMobileAuthInput(payload.fullName),
          dateOfBirth: payload.dateOfBirth?.trim() || '',
          nicNumber: sanitizeMobileAuthInput(payload.nicNumber).replace(/\s+/g, '').toUpperCase(),
          whatsapp: sanitizeMobileAuthInput(payload.whatsapp),
          email: sanitizeMobileAuthInput(payload.email).replace(/\s+/g, '').toLowerCase(),
          bankName: payload.bankName?.trim() || '',
          bankBranch: payload.bankBranch?.trim() || '',
          bankAccountHolder: payload.bankAccountHolder?.trim() || '',
          bankAccountNumber: payload.bankAccountNumber?.trim() || '',
          channelUrl: payload.channelUrl?.trim() || '',
          requestedPromoCode: payload.requestedPromoCode?.trim() || '',
          notes: payload.notes?.trim() || '',
        });
        const data = res.data;
        if (!res.ok || !data?.success) {
          return {
            success: false,
            error: data?.error || res.error || 'ලියාපදිංචි ඉල්ලීම යොමු කිරීම අසාර්ථකයි.',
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
      try {
        const res = await callGateway<{ data?: any }>('admin_publishers_rpc', {
          rpcName: 'admin_approve_pending_publisher',
          params: {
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
          },
        });
        const data = res.data;
        if (!res.ok || !data?.success) {
          return {
            ok: false,
            error: data?.error || res.error || 'Creator අනුමත කිරීම අසාර්ථකයි.',
          };
        }
        setNotification(`Content Creator අනුමත කර Promo Code (${data.promo_code}) සක්‍රිය කරන ලදී!`);
        return { ok: true, promoCode: data.promo_code };
      } catch (err: any) {
        return { ok: false, error: err?.message || 'Creator අනුමත කිරීම අසාර්ථකයි.' };
      }
    },
    []
  );

  const rejectPendingPublisher = useCallback(
    async (publisherId: string, reason?: string): Promise<boolean> => {
      const res = await callGateway<{ data?: any }>('admin_publishers_rpc', {
        rpcName: 'admin_reject_pending_publisher',
        params: {
          p_publisher_id: publisherId,
          p_reason: reason || '',
        },
      });
      const data = res.data;
      if (!res.ok || !data?.success) {
        setNotification(data?.error || res.error || 'Creator ඉල්ලීම ප්‍රතික්ෂේප කිරීම අසාර්ථකයි.');
        return false;
      }
      setNotification('Pending Creator ඉල්ලීම ප්‍රතික්ෂේප කරන ලදී.');
      return true;
    },
    []
  );

  const deleteAdminPublisher = useCallback(async (id: string): Promise<boolean> => {
    const res = await callGateway<{ data?: any }>('admin_publishers_rpc', {
      rpcName: 'admin_delete_publisher',
      params: { p_publisher_id: id },
    });
    const data = res.data;
    if (!res.ok || !data?.success) {
      setNotification(data?.error || res.error || 'Publisher ඉවත් කිරීම අසාර්ථකයි.');
      return false;
    }
    setNotification('Content Creator / Publisher ඉවත් කරන ලදී.');
    return true;
  }, []);

  const updateAdminWithdrawalStatus = useCallback(
    async (
      withdrawalId: string,
      status: PublisherWithdrawalStatus,
      bankReference?: string,
      adminNote?: string
    ): Promise<{ ok: boolean; error?: string }> => {
      const res = await callGateway<{ data?: any }>('admin_publishers_rpc', {
        rpcName: 'admin_update_withdrawal_status',
        params: {
          p_withdrawal_id: withdrawalId,
          p_status: status,
          p_bank_reference: bankReference || null,
          p_admin_note: adminNote || null,
        },
      });
      const data = res.data;
      if (!res.ok || !data?.success) {
        return { ok: false, error: data?.error || res.error || 'Status update failed' };
      }
      setNotification('Withdrawal තත්ත්වය යාවත්කාලීන කර Publisher වෙත Notification යවන ලදී.');
      return { ok: true };
    },
    []
  );

  // ==================== LECTURER (TEACHER) PORTAL & VIDEO MARKETPLACE ACTIONS ====================
  const persistLecturerStore = useCallback(async (nextSnap: LecturerPortalStoreSnapshot) => {
    const stamped: LecturerPortalStoreSnapshot = {
      ...nextSnap,
      updatedAt: new Date().toISOString(),
    };
    setLecturerStore(stamped);
    lecturerStoreRef.current = stamped;
  }, []);

  const loginLecturer = useCallback(
    async (email: string, nic: string): Promise<{ success: boolean; error?: string }> => {
      const cleanEmail = sanitizeMobileAuthInput(email).replace(/\s+/g, '').toLowerCase();
      const rawPass = sanitizeMobilePasswordInput(nic);
      if (!cleanEmail || !rawPass.replace(/\s+/g, '')) {
        return { success: false, error: 'Please enter both your Username and Password.' };
      }

      try {
        const res = await callGateway<{ lecturer?: LecturerProfile }>('login_lecturer', {
          email: cleanEmail,
          password: rawPass,
        });

        if (!res.ok || !res.lecturer?.id) {
          return {
            success: false,
            error:
              res.error || 'Invalid Username or Password. Please check your credentials and try again.',
          };
        }

        refreshSeqRef.current += 1;
        const matchedLecturer = res.lecturer;
        setLecturerStore((prev) => {
          const exists = prev.lecturers.some((l) => l.id === matchedLecturer.id);
          const nextLecturers = exists
            ? prev.lecturers.map((l) => (l.id === matchedLecturer.id ? { ...l, ...matchedLecturer } : l))
            : [matchedLecturer, ...prev.lecturers];
          const nextSnap = { ...prev, lecturers: nextLecturers };
          lecturerStoreRef.current = nextSnap;
          return nextSnap;
        });
        lecturerAuthEpochRef.current += 1;
        isLoggingOutLecturerRef.current = false;
        savePersistedLecturer({
          lecturerId: matchedLecturer.id,
          email: matchedLecturer.email || cleanEmail,
        });
        setLoggedInLecturerId(matchedLecturer.id);
        setNotification(`Welcome back, ${matchedLecturer.fullName}!`);
        void refreshData(true);
        return { success: true };
      } catch {
        return {
          success: false,
          error: 'Unable to reach the server. Please try again shortly.',
        };
      }
    },
    [refreshData]
  );

  const logoutLecturer = useCallback(() => {
    const lecLogoutEpoch = ++lecturerAuthEpochRef.current;
    refreshSeqRef.current += 1;
    isLoggingOutLecturerRef.current = true;
    const hasOtherAuthSession = Boolean(currentUserRef.current) || isPublisherLoggedIn;
    if (!hasOtherAuthSession) {
      invalidateGatewayAuthState();
    }
    clearPersistedLecturer();
    setLoggedInLecturerId(null);
    setNotification('Signed out from the Lecturer Portal.');

    void (async () => {
      try {
        await Promise.allSettled([
          clearPersistedLecturerAsync(),
          !hasOtherAuthSession ? clearGatewayTokenCompletelyAsync() : Promise.resolve(),
          callGateway('logout_lecturer', {}),
        ]);
      } finally {
        if (lecturerAuthEpochRef.current === lecLogoutEpoch) {
          isLoggingOutLecturerRef.current = false;
          void refreshData(true);
        }
      }
    })();
  }, [isPublisherLoggedIn, refreshData]);

  const registerLecturer = useCallback(
    async (payload: {
      fullName: string;
      nicNumber: string;
      whatsapp: string;
      email: string;
      photoUrl?: string;
      photoDataUrl?: string;
      bio?: string;
      bankName: string;
      bankBranch: string;
      bankAccountHolder: string;
      bankAccountNumber: string;
      termsAccepted?: boolean;
      privacyAccepted?: boolean;
    }): Promise<{ success: boolean; error?: string; id?: string }> => {
      const cleanEmail = sanitizeMobileAuthInput(payload.email).replace(/\s+/g, '').toLowerCase();
      const cleanNic = sanitizeMobileAuthInput(payload.nicNumber).replace(/\s+/g, '').toUpperCase();
      if (!cleanEmail || !cleanNic || !payload.fullName.trim()) {
        return { success: false, error: 'Full Name, Email, and NIC Number are required.' };
      }

      const res = await callGateway<{ id?: string; photoUrl?: string }>('register_lecturer', {
        fullName: payload.fullName.trim(),
        nicNumber: cleanNic,
        whatsapp: payload.whatsapp.trim(),
        email: cleanEmail,
        photoDataUrl: payload.photoDataUrl,
        photoUrl: payload.photoUrl?.trim() || undefined,
        bio: payload.bio?.trim() || undefined,
        bankName: payload.bankName.trim(),
        bankBranch: payload.bankBranch.trim(),
        bankAccountHolder: payload.bankAccountHolder.trim(),
        bankAccountNumber: payload.bankAccountNumber.trim(),
        termsAccepted: Boolean(payload.termsAccepted),
        privacyAccepted: Boolean(payload.privacyAccepted),
        fallbackSnapshot: lecturerStoreRef.current,
      });

      if (!res.ok) {
        return { success: false, error: res.error || 'Registration failed. Please try again.' };
      }

      const nowIso = new Date().toISOString();
      const newLec: LecturerProfile = {
        id: res.id || `lec_${Date.now()}`,
        fullName: payload.fullName.trim(),
        photoUrl: res.photoUrl || payload.photoUrl?.trim() || undefined,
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
        termsAccepted: Boolean(payload.termsAccepted),
        privacyAccepted: Boolean(payload.privacyAccepted),
        termsAcceptedAt: nowIso,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      await persistLecturerStore({
        ...lecturerStoreRef.current,
        lecturers: [newLec, ...lecturerStoreRef.current.lecturers],
      });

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
        return { ok: false, error: 'Lecturer Full Name and Email are required.' };
      }

      const existing = payload.id
        ? lecturerStoreRef.current.lecturers.find((l) => l.id === payload.id)
        : undefined;

      const duplicate = lecturerStoreRef.current.lecturers.find(
        (l) => l.email.trim().toLowerCase() === cleanEmail && l.id !== payload.id
      );
      if (duplicate) {
        return { ok: false, error: 'Another lecturer is already using this email address.' };
      }

      const cleanNic = payload.nicNumber
        ? sanitizeMobileAuthInput(payload.nicNumber).replace(/\s+/g, '').toUpperCase()
        : existing?.nicNumber || '';

      const saved: LecturerProfile = {
        id: existing?.id || `lec_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        fullName: payload.fullName.trim(),
        photoUrl: payload.photoUrl?.trim() || undefined,
        coverBannerUrl: payload.coverBannerUrl?.trim() || undefined,
        qualification: payload.qualification?.trim() || undefined,
        subject: payload.subject?.trim() || undefined,
        batchYear: payload.batchYear?.trim() || undefined,
        nicNumber: cleanNic,
        whatsapp: payload.whatsapp.trim(),
        email: cleanEmail,
        bio: payload.bio?.trim() || undefined,
        bankName: payload.bankName.trim(),
        bankBranch: payload.bankBranch.trim(),
        bankAccountHolder: payload.bankAccountHolder.trim(),
        bankAccountNumber: payload.bankAccountNumber.trim(),
        commissionPercent: Math.max(1, Math.min(100, Number(payload.commissionPercent ?? 70))),
        fullYearPackageEnabled: Boolean(payload.fullYearPackageEnabled),
        fullYearPackageTitle: payload.fullYearPackageTitle?.trim() || undefined,
        fullYearPackagePrice: Math.max(0, Number(payload.fullYearPackagePrice ?? 0)),
        fullYearPackageValidityDays:
          payload.fullYearPackageValidityDays !== undefined
            ? Number(payload.fullYearPackageValidityDays)
            : -1,
        fullYearPackagePayhereUrl: payload.fullYearPackagePayhereUrl?.trim() || undefined,
        fullYearPackagePayhereCode: payload.fullYearPackagePayhereCode?.trim() || undefined,
        isActive: Boolean(payload.isActive),
        isPublished: payload.isPublished !== false,
        approvalStatus: payload.approvalStatus || 'approved',
        createdAt: existing?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      const nextLecturers = existing
        ? lecturerStoreRef.current.lecturers.map((l) => (l.id === saved.id ? saved : l))
        : [saved, ...lecturerStoreRef.current.lecturers];

      const nextSnap: LecturerPortalStoreSnapshot = {
        ...lecturerStoreRef.current,
        lecturers: nextLecturers,
      };
      await persistLecturerStore(nextSnap);

      if (currentUserRef.current?.role === 'admin') {
        void callGateway('admin_lecturer_sync', {
          op: 'upsert_lecturer',
          lecturerRow: {
            id: saved.id,
            full_name: saved.fullName,
            photo_url: saved.photoUrl || null,
            cover_banner_url: saved.coverBannerUrl || null,
            qualification: saved.qualification || null,
            subject: saved.subject || null,
            batch_year: saved.batchYear || null,
            nic_number: saved.nicNumber || '',
            whatsapp: saved.whatsapp,
            email: saved.email,
            bio: saved.bio || null,
            bank_name: saved.bankName,
            bank_branch: saved.bankBranch,
            bank_account_holder: saved.bankAccountHolder,
            bank_account_number: saved.bankAccountNumber,
            commission_percent: saved.commissionPercent,
            full_year_package_enabled: Boolean(saved.fullYearPackageEnabled),
            full_year_package_title: saved.fullYearPackageTitle || null,
            full_year_package_price: saved.fullYearPackagePrice ?? 0,
            full_year_package_validity_days: saved.fullYearPackageValidityDays ?? -1,
            full_year_package_payhere_url: saved.fullYearPackagePayhereUrl || null,
            full_year_package_payhere_code: saved.fullYearPackagePayhereCode || null,
            is_active: saved.isActive,
            is_published: saved.isPublished !== false,
            approval_status: saved.approvalStatus,
          },
          fallbackStoreSnapshot: nextSnap,
        });
      }

      setNotification(
        existing
          ? `Lecturer "${saved.fullName}" updated successfully.`
          : `Lecturer "${saved.fullName}" added successfully.`
      );
      return { ok: true, lecturer: saved };
    },
    [persistLecturerStore]
  );

  const toggleAdminLecturerPublish = useCallback(
    async (lecturerId: string, isPublished: boolean): Promise<boolean> => {
      const target = lecturerStoreRef.current.lecturers.find((l) => l.id === lecturerId);
      if (!target) return false;
      const nowIso = new Date().toISOString();
      const nextLecturers = lecturerStoreRef.current.lecturers.map((l) =>
        l.id === lecturerId ? { ...l, isPublished, updatedAt: nowIso } : l
      );
      const nextSnap: LecturerPortalStoreSnapshot = {
        ...lecturerStoreRef.current,
        lecturers: nextLecturers,
      };
      await persistLecturerStore(nextSnap);
      if (currentUserRef.current?.role === 'admin') {
        void callGateway('admin_lecturer_sync', {
          op: 'toggle_lecturer_publish',
          id: lecturerId,
          isPublished,
          fallbackStoreSnapshot: nextSnap,
        });
      }
      setNotification(
        isPublished
          ? `"${target.fullName}" වෙබ් අඩවියේ ප්‍රසිද්ධ (Published) කරන ලදී.`
          : `"${target.fullName}" වෙබ් අඩවියෙන් සඟවන (Hidden) ලදී.`
      );
      return true;
    },
    [persistLecturerStore]
  );

  const acceptRejectLecturer = useCallback(
    async (
      lecturerId: string,
      decision: 'approved' | 'rejected',
      note?: string
    ): Promise<boolean> => {
      const target = lecturerStoreRef.current.lecturers.find((l) => l.id === lecturerId);
      if (!target) return false;
      const nowIso = new Date().toISOString();
      const nextLecturers = lecturerStoreRef.current.lecturers.map((l) =>
        l.id === lecturerId
          ? {
              ...l,
              approvalStatus: decision,
              isActive: decision === 'approved',
              approvalNote: note?.trim() || undefined,
              updatedAt: nowIso,
            }
          : l
      );
      const nextSnap: LecturerPortalStoreSnapshot = {
        ...lecturerStoreRef.current,
        lecturers: nextLecturers,
      };
      await persistLecturerStore(nextSnap);
      await callGateway('admin_lecturer_sync', {
        op: 'accept_reject_lecturer',
        id: lecturerId,
        decision,
        note: note?.trim() || null,
        fallbackStoreSnapshot: nextSnap,
      });
      setNotification(
        decision === 'approved'
          ? `Lecturer "${target.fullName}" approved and activated.`
          : `Lecturer "${target.fullName}" registration rejected.`
      );
      return true;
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
      if (currentUserRef.current?.role === 'admin') {
        void callGateway('admin_lecturer_sync', {
          op: 'delete_lecturer',
          id,
          fallbackStoreSnapshot: nextSnap,
        });
      }
      setNotification('Lecturer removed.');
      return true;
    },
    [persistLecturerStore]
  );

  const saveAdminLecturerCourse = useCallback(
    async (
      payload: Omit<LecturerCoursePackage, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
    ): Promise<{ ok: boolean; course?: LecturerCoursePackage; error?: string }> => {
      if (!payload.lecturerId || !payload.title.trim()) {
        return { ok: false, error: 'Please select a lecturer and enter a course title.' };
      }

      const existing = payload.id
        ? lecturerStoreRef.current.courses.find((c) => c.id === payload.id)
        : undefined;
      const courseId = existing?.id || `lc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

      const normalizedModules: LecturerCourseModule[] = (payload.modules || [])
        .filter((m) => m.title && m.title.trim())
        .map((m, idx) => ({
          id: m.id || `lm_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
          courseId,
          moduleNumber: Number(m.moduleNumber ?? idx + 1),
          title: m.title.trim(),
          description: m.description?.trim() || undefined,
          price: Boolean(m.isFree) ? 0 : Math.max(0, Number(m.price ?? 0)),
          isFree: Boolean(m.isFree),
          validityDays:
            m.validityDays !== undefined && m.validityDays !== null ? Number(m.validityDays) : -1,
          payhereUrl: m.payhereUrl?.trim() || undefined,
          payhereCode: m.payhereCode?.trim() || undefined,
          isActive: m.isActive !== false,
        }))
        .sort((a, b) => a.moduleNumber - b.moduleNumber);

      const normalizedLessons = (payload.lessons || [])
        .map((l, idx) => ({
          ...l,
          id: l.id || `ll_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
          courseId,
          moduleId: l.moduleId || normalizedModules[0]?.id || undefined,
          lessonNumber: Number(l.lessonNumber ?? idx + 1),
          title: l.title.trim(),
          youtubeUrl: l.youtubeUrl.trim(),
          price: Math.max(0, Number(l.price ?? 0)),
          lessonType: l.lessonType || 'video',
          validityDays:
            l.validityDays !== undefined && l.validityDays !== null ? Number(l.validityDays) : -1,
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
        courseType: payload.courseType || 'study_pack',
        batchYear: payload.batchYear?.trim() || undefined,
        subject: payload.subject?.trim() || undefined,
        packagePrice: Boolean(payload.isFree) ? 0 : Math.max(0, Number(payload.packagePrice ?? 0)),
        isFree: Boolean(payload.isFree),
        validityDays:
          payload.validityDays !== undefined && payload.validityDays !== null
            ? Number(payload.validityDays)
            : -1,
        youtubePlaylistUrl: payload.youtubePlaylistUrl?.trim() || undefined,
        payhereUrl: payload.payhereUrl?.trim() || undefined,
        payhereCode: payload.payhereCode?.trim() || undefined,
        allowSingleLessonPurchase: Boolean(payload.allowSingleLessonPurchase),
        isActive: Boolean(payload.isActive),
        modules: normalizedModules,
        lessons: normalizedLessons,
        createdAt: existing?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      const nextCourses = existing
        ? lecturerStoreRef.current.courses.map((c) => (c.id === savedCourse.id ? savedCourse : c))
        : [savedCourse, ...lecturerStoreRef.current.courses];

      const nextSnap: LecturerPortalStoreSnapshot = {
        ...lecturerStoreRef.current,
        courses: nextCourses,
      };
      await persistLecturerStore(nextSnap);

      if (currentUserRef.current?.role === 'admin') {
        void callGateway('admin_lecturer_sync', {
          op: 'upsert_course',
          courseRow: {
            id: savedCourse.id,
            lecturer_id: savedCourse.lecturerId,
            title: savedCourse.title,
            korean_title: savedCourse.koreanTitle || null,
            description_sinhala: savedCourse.descriptionSinhala,
            thumbnail_url: savedCourse.thumbnailUrl || null,
            course_type: savedCourse.courseType || 'study_pack',
            batch_year: savedCourse.batchYear || null,
            subject: savedCourse.subject || null,
            package_price: savedCourse.packagePrice,
            is_free: Boolean(savedCourse.isFree),
            validity_days: savedCourse.validityDays ?? -1,
            youtube_playlist_url: savedCourse.youtubePlaylistUrl || null,
            payhere_url: savedCourse.payhereUrl || null,
            payhere_code: savedCourse.payhereCode || null,
            allow_single_lesson_purchase: savedCourse.allowSingleLessonPurchase,
            is_active: savedCourse.isActive,
          },
          moduleRows: (savedCourse.modules || []).map((m) => ({
            id: m.id,
            course_id: savedCourse.id,
            module_number: m.moduleNumber,
            title: m.title,
            description: m.description || null,
            price: m.price,
            is_free: Boolean(m.isFree),
            validity_days: m.validityDays ?? -1,
            payhere_url: m.payhereUrl || null,
            payhere_code: m.payhereCode || null,
            is_active: m.isActive,
          })),
          lessonRows: savedCourse.lessons.map((l) => ({
            id: l.id,
            course_id: savedCourse.id,
            module_id: l.moduleId || null,
            lesson_number: l.lessonNumber,
            title: l.title,
            description: l.description || null,
            youtube_url: l.youtubeUrl,
            price: l.price,
            duration_text: l.durationText || null,
            lesson_type: l.lessonType || 'video',
            validity_days: l.validityDays ?? -1,
            payhere_url: l.payhereUrl || null,
            payhere_code: l.payhereCode || null,
            is_free_preview: Boolean(l.isFreePreview),
            is_active: l.isActive,
          })),
          fallbackStoreSnapshot: nextSnap,
        });
      }

      setNotification('Course package and lessons saved successfully.');
      return { ok: true, course: savedCourse };
    },
    [persistLecturerStore]
  );

  const deleteAdminLecturerCourse = useCallback(
    async (id: string): Promise<boolean> => {
      const nextSnap: LecturerPortalStoreSnapshot = {
        ...lecturerStoreRef.current,
        courses: lecturerStoreRef.current.courses.filter((c) => c.id !== id),
      };
      await persistLecturerStore(nextSnap);
      if (currentUserRef.current?.role === 'admin') {
        void callGateway('admin_lecturer_sync', {
          op: 'delete_course',
          id,
          fallbackStoreSnapshot: nextSnap,
        });
      }
      setNotification('Lecturer course removed.');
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
      const nextSnap: LecturerPortalStoreSnapshot = {
        ...lecturerStoreRef.current,
        payoutSettings: nextSettings,
      };
      await persistLecturerStore(nextSnap);
      if (currentUserRef.current?.role === 'admin') {
        void callGateway('admin_lecturer_sync', {
          op: 'upsert_payout_settings',
          settingsRow: {
            id: 'default',
            payhere_fee_percent: nextSettings.payhereFeePercent,
            service_fee_type: nextSettings.serviceFeeType,
            service_fee_value: nextSettings.serviceFeeValue,
            tax_type: nextSettings.taxType,
            tax_value: nextSettings.taxValue,
            updated_at: nextSettings.updatedAt,
          },
          fallbackStoreSnapshot: nextSnap,
        });
      }
      setNotification('Lecturer payout fees and tax settings saved.');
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

    const nextSnap: LecturerPortalStoreSnapshot = {
      ...snap,
      sales: nextSales,
      withdrawals: [newWithdrawal, ...snap.withdrawals],
      notifications: [notif, ...snap.notifications],
    };
    await persistLecturerStore(nextSnap);

    const res = await callGateway('request_lecturer_withdrawal', {
      dbWithdrawalRow: {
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
      },
      saleIds: Array.from(eligibleIds),
      withdrawalId,
      fallbackStoreSnapshot: nextSnap,
    });

    if (!res.ok) {
      return { success: false, error: res.error || 'Failed to submit withdrawal request.' };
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

      const nextSnap: LecturerPortalStoreSnapshot = {
        ...snap,
        withdrawals: snap.withdrawals.map((w) => (w.id === withdrawalId ? updated : w)),
        notifications: [notif, ...snap.notifications],
      };
      await persistLecturerStore(nextSnap);

      if (currentUserRef.current?.role === 'admin') {
        void callGateway('admin_lecturer_sync', {
          op: 'advance_withdrawal',
          id: updated.id,
          withdrawalPatch: {
            status: updated.status,
            bank_reference: updated.bankReference || null,
            admin_note: updated.adminNote || null,
            accepted_at: updated.acceptedAt || null,
            checking_at: updated.checkingAt || null,
            pending_bank_at: updated.pendingBankAt || null,
            completed_at: updated.completedAt || null,
          },
          fallbackStoreSnapshot: nextSnap,
        });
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
      const nextSnap: LecturerPortalStoreSnapshot = {
        ...snap,
        notifications: snap.notifications.map((n) =>
          n.lecturerId === targetId ? { ...n, isRead: true } : n
        ),
      };
      await persistLecturerStore(nextSnap);
      void callGateway('mark_lecturer_notifications_read', {
        lecturerId: targetId,
        fallbackStoreSnapshot: nextSnap,
      }).catch(() => {});
    },
    [loggedInLecturerId, persistLecturerStore]
  );

  const saveLecturerLessonProgress = useCallback(
    async (params: {
      courseId: string;
      lessonId: string;
      watched?: boolean;
      watchedSeconds?: number;
      durationSeconds?: number;
      lastPositionSeconds?: number;
    }) => {
      const user = currentUserRef.current;
      if (!user || user.role !== 'student') return;
      const nowIso = new Date().toISOString();
      const prev = lecturerLessonProgressRef.current[params.lessonId];
      const nextWatched = Boolean(params.watched || prev?.watched);
      const completedAt = prev?.completedAt || (nextWatched ? nowIso : undefined);
      const optimisticRec: LecturerLessonProgressRecord = {
        lessonId: params.lessonId,
        courseId: params.courseId,
        watched: nextWatched,
        watchedSeconds: Math.max(prev?.watchedSeconds ?? 0, Number(params.watchedSeconds ?? 0)),
        durationSeconds: Math.max(prev?.durationSeconds ?? 0, Number(params.durationSeconds ?? 0)),
        lastPositionSeconds: Math.max(0, Math.round(Number(params.lastPositionSeconds ?? prev?.lastPositionSeconds ?? 0))),
        completedAt,
        updatedAt: nowIso,
      };
      setLecturerLessonProgress((cur) => ({ ...cur, [params.lessonId]: optimisticRec }));
      setCurrentUser((cur) => {
        if (!cur || cur.role !== 'student') return cur;
        const baseProg = mapStudyProgressFromDb(cur.studyProgress);
        return {
          ...cur,
          studyProgress: {
            ...baseProg,
            lecturerWatchedLessons: {
              ...(baseProg.lecturerWatchedLessons || {}),
              ...(nextWatched && completedAt ? { [params.lessonId]: completedAt } : {}),
            },
            lecturerLessonPositions: {
              ...(baseProg.lecturerLessonPositions || {}),
              [params.lessonId]: optimisticRec.lastPositionSeconds,
            },
          },
        };
      });

      const res = await callGateway<{
        progress?: LecturerLessonProgressRecord;
        studyProgress?: StudentStudyProgress;
      }>('save_lecturer_lesson_progress', {
        courseId: params.courseId,
        lessonId: params.lessonId,
        watched: nextWatched,
        watchedSeconds: optimisticRec.watchedSeconds,
        durationSeconds: optimisticRec.durationSeconds,
        lastPositionSeconds: optimisticRec.lastPositionSeconds,
      }).catch(() => ({ ok: false as const }));

      if (res.ok && res.studyProgress) {
        const mapped = mapStudyProgressFromDb(res.studyProgress);
        setCurrentUser((cur) => (cur ? { ...cur, studyProgress: mapped } : null));
      }
    },
    []
  );

  const getLecturerItemAccessStatus = useCallback(
    (
      courseId: string,
      lessonId?: string,
      lecturerId?: string,
      moduleId?: string,
      nowMs: number = Date.now()
    ): {
      hasAccess: boolean;
      scope?: LecturerPurchaseScope | 'free_preview' | 'admin';
      daysRemaining: number | null;
      expiresAtIso: string | null;
      isExpired: boolean;
    } => {
      if (currentUser?.role === 'admin') {
        return { hasAccess: true, scope: 'admin', daysRemaining: null, expiresAtIso: null, isExpired: false };
      }

      const courseObj = courseId ? lecturerStore.courses.find((c) => c.id === courseId) : undefined;
      const targetLecturerId = lecturerId || courseObj?.lecturerId || '';
      const lessonObj = lessonId && courseObj ? courseObj.lessons.find((l) => l.id === lessonId) : undefined;
      const resolvedModuleId = moduleId || lessonObj?.moduleId || '';
      const moduleObj =
        resolvedModuleId && courseObj
          ? (courseObj.modules || []).find((m) => m.id === resolvedModuleId)
          : undefined;

      if (
        Boolean(courseObj?.isFree) ||
        Boolean(moduleObj?.isFree) ||
        Boolean(lessonObj?.isFreePreview)
      ) {
        return {
          hasAccess: true,
          scope: 'free_preview',
          daysRemaining: null,
          expiresAtIso: null,
          isExpired: false,
        };
      }

      // Paid content strictly requires a logged-in active student account
      if (!currentUser || currentUser.role !== 'student' || currentUser.isActive !== true) {
        return { hasAccess: false, daysRemaining: null, expiresAtIso: null, isExpired: false };
      }

      const userId = currentUser.id;
      const userEmail = (currentUser.email || '').trim().toLowerCase();
      const userPhone = normalizeFullPhone(currentUser.whatsapp);

      const matchingSales = lecturerStore.sales.filter((s) => {
        if (s.status !== 'approved') return false;
        const ownerMatch =
          Boolean(userId && s.studentUserId === userId) ||
          (!s.studentUserId &&
            Boolean(userEmail) &&
            (s.studentEmail || '').trim().toLowerCase() === userEmail &&
            Boolean(userPhone) &&
            normalizeFullPhone(s.studentWhatsapp) === userPhone);
        if (!ownerMatch) return false;

        if (s.purchaseScope === 'year_package') {
          return Boolean(targetLecturerId && s.lecturerId === targetLecturerId);
        }
        if (!courseId || s.courseId !== courseId) return false;
        if (s.purchaseScope === 'full_package') return true;
        if (s.purchaseScope === 'module_package') {
          return Boolean(resolvedModuleId && s.moduleId === resolvedModuleId);
        }
        return Boolean(lessonId && s.lessonId === lessonId);
      });

      if (matchingSales.length === 0) {
        return { hasAccess: false, daysRemaining: null, expiresAtIso: null, isExpired: false };
      }

      let latestExpired: { expiresAtIso: string | null } | null = null;
      for (const s of matchingSales) {
        const exp = getSaleExpiryStatus(s, nowMs);
        if (exp.isActive) {
          return {
            hasAccess: true,
            scope: s.purchaseScope,
            daysRemaining: exp.daysRemaining,
            expiresAtIso: exp.expiresAtIso,
            isExpired: false,
          };
        }
        if (exp.isExpired) {
          latestExpired = { expiresAtIso: exp.expiresAtIso };
        }
      }

      return {
        hasAccess: false,
        daysRemaining: 0,
        expiresAtIso: latestExpired?.expiresAtIso || null,
        isExpired: Boolean(latestExpired),
      };
    },
    [currentUser, lecturerStore.courses, lecturerStore.sales]
  );

  const hasLecturerItemAccess = useCallback(
    (courseId: string, lessonId?: string, lecturerId?: string, moduleId?: string): boolean => {
      return getLecturerItemAccessStatus(courseId, lessonId, lecturerId, moduleId).hasAccess;
    },
    [getLecturerItemAccessStatus]
  );

  const submitLecturerCourseOrder = useCallback(
    async (payload: {
      lecturerId?: string;
      courseId?: string;
      moduleId?: string;
      lessonId?: string;
      purchaseScope: LecturerPurchaseScope;
      studentName: string;
      studentWhatsapp: string;
      studentEmail: string;
      paymentMethod: 'payhere' | 'bank' | 'qr';
      transactionId: string;
      slipUrl?: string;
      slipRawFile?: File | null;
    }): Promise<{ success: boolean; sale?: LecturerSaleRecord; error?: string }> => {
      const activeBuyer = currentUserRef.current;
      if (!activeBuyer || (activeBuyer.role !== 'student' && activeBuyer.role !== 'admin')) {
        return {
          success: false,
          error:
            'ගුරුවරුන්ගේ වීඩියෝ පැකේජ මිලදී ගැනීමට පෙර කරුණාකර ගිණුමට පිවිසෙන්න හෝ නව ගිණුමක් සාදන්න.',
        };
      }

      const snap = lecturerStoreRef.current;

      const course = payload.courseId ? snap.courses.find((c) => c.id === payload.courseId) : undefined;
      const targetLecturerId = payload.lecturerId || course?.lecturerId || '';
      const lecturer = snap.lecturers.find((l) => l.id === targetLecturerId);

      if (!lecturer) {
        return { success: false, error: 'Course lecturer not found.' };
      }

      if (payload.purchaseScope !== 'year_package' && !course) {
        return { success: false, error: 'Selected course not found.' };
      }

      const mod =
        payload.purchaseScope === 'module_package' && course && payload.moduleId
          ? (course.modules || []).find((m) => m.id === payload.moduleId)
          : undefined;

      if (payload.purchaseScope === 'module_package' && !mod) {
        return { success: false, error: 'Selected main module not found.' };
      }

      const lesson =
        payload.purchaseScope === 'single_lesson' && course && payload.lessonId
          ? course.lessons.find((l) => l.id === payload.lessonId)
          : undefined;

      if (payload.purchaseScope === 'single_lesson' && !lesson) {
        return { success: false, error: 'Selected lesson not found.' };
      }

      let grossAmount = 0;
      let validityDays = -1;
      let resolvedCourseTitle = '';

      if (payload.purchaseScope === 'year_package') {
        grossAmount = Number(lecturer.fullYearPackagePrice || 0);
        validityDays =
          lecturer.fullYearPackageValidityDays !== undefined
            ? Number(lecturer.fullYearPackageValidityDays)
            : -1;
        resolvedCourseTitle =
          lecturer.fullYearPackageTitle?.trim() ||
          `${lecturer.fullName} — ${lecturer.batchYear || ''} Complete Course Package`.trim();
      } else if (payload.purchaseScope === 'module_package' && mod && course) {
        grossAmount = Number(mod.price || 0);
        validityDays = resolveEffectiveValidityDays(mod.validityDays, course.validityDays);
        resolvedCourseTitle = course.title;
      } else if (payload.purchaseScope === 'single_lesson' && lesson && course) {
        grossAmount = Number(lesson.price || 0);
        validityDays = resolveEffectiveValidityDays(lesson.validityDays, course.validityDays);
        resolvedCourseTitle = course.title;
      } else if (course) {
        grossAmount = Number(course.packagePrice || 0);
        validityDays =
          course.validityDays !== undefined && course.validityDays !== null
            ? Number(course.validityDays)
            : -1;
        resolvedCourseTitle = course.title;
      }

      const breakdown = computeLecturerSaleBreakdown({
        grossAmount,
        paymentMethod: payload.paymentMethod,
        payhereFeePercent: snap.payoutSettings.payhereFeePercent,
        commissionPercent: lecturer.commissionPercent,
      });

      const saleId = `ls_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const orderId = `LCO-${Date.now().toString().slice(-6)}`;

      let slipDataUrl: string | undefined;
      if (payload.slipRawFile) {
        try {
          slipDataUrl = await fileToDataUrl(payload.slipRawFile);
        } catch {}
      }

      const nowIso = new Date().toISOString();
      const newSale: LecturerSaleRecord = {
        id: saleId,
        orderId,
        lecturerId: lecturer.id,
        courseId: course?.id,
        courseTitle: resolvedCourseTitle,
        moduleId: mod?.id || lesson?.moduleId,
        moduleTitle: mod ? `Unit ${String(mod.moduleNumber).padStart(2, '0')} — ${mod.title}` : undefined,
        lessonId: lesson?.id,
        lessonTitle: lesson ? `#${String(lesson.lessonNumber).padStart(2, '0')} ${lesson.title}` : undefined,
        batchYear: course?.batchYear || lecturer.batchYear || undefined,
        purchaseScope: payload.purchaseScope,
        validityDays,
        accessExpiresAt: null,
        studentUserId: activeBuyer.id,
        studentName: payload.studentName.trim() || activeBuyer.name,
        studentWhatsapp: payload.studentWhatsapp.trim() || activeBuyer.whatsapp,
        studentEmail: payload.studentEmail.trim() || activeBuyer.email,
        paymentMethod: payload.paymentMethod,
        grossAmount: breakdown.grossAmount,
        payhereFeePercent: breakdown.payhereFeePercent,
        payhereFeeAmount: breakdown.payhereFeeAmount,
        netAfterGateway: breakdown.netAfterGateway,
        commissionPercent: breakdown.commissionPercent,
        lecturerEarningAmount: breakdown.lecturerEarningAmount,
        status: 'pending',
        slipUrl: payload.slipUrl,
        transactionId: payload.transactionId.trim() || orderId,
        purchasedAt: nowIso,
        approvedAt: undefined,
      };

      const nextSnap: LecturerPortalStoreSnapshot = {
        ...snap,
        sales: [newSale, ...snap.sales],
      };

      const res = await callGateway<{ slipUrl?: string }>('submit_lecturer_course_order', {
        saleId,
        slipUrl: payload.slipUrl,
        slipDataUrl,
        dbSaleRow: {
          id: newSale.id,
          order_id: newSale.orderId,
          lecturer_id: newSale.lecturerId,
          course_id: newSale.courseId || null,
          course_title: newSale.courseTitle,
          module_id: newSale.moduleId || null,
          module_title: newSale.moduleTitle || null,
          lesson_id: newSale.lessonId || null,
          lesson_title: newSale.lessonTitle || null,
          batch_year: newSale.batchYear || null,
          purchase_scope: newSale.purchaseScope,
          validity_days: newSale.validityDays ?? -1,
          access_expires_at: null,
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
          transaction_id: newSale.transactionId || null,
          purchased_at: newSale.purchasedAt,
          approved_at: null,
        },
        fallbackStoreSnapshot: nextSnap,
      });

      if (!res.ok) {
        return { success: false, error: res.error || 'Failed to submit course order.' };
      }

      const finalSale: LecturerSaleRecord = res.slipUrl ? { ...newSale, slipUrl: res.slipUrl } : newSale;
      await persistLecturerStore({
        ...snap,
        sales: [finalSale, ...snap.sales],
      });

      setNotification(
        payload.paymentMethod === 'payhere'
          ? 'Your PayHere payment reference has been submitted for admin verification. Access will unlock once approved.'
          : 'ඔබගේ බැංකු / QR ගෙවීම් විස්තර Admin පරීක්ෂාවට යොමු කෙරුණි!'
      );
      return { success: true, sale: finalSale };
    },
    [persistLecturerStore]
  );

  const persistLecturerVideoCart = useCallback((nextCart: LecturerVideoCartItem[]) => {
    setLecturerVideoCart(nextCart);
    try {
      localStorage.setItem('eps_lecturer_video_cart_v1', JSON.stringify(nextCart));
    } catch {}
    if (currentUserRef.current?.role === 'student') {
      void callGateway('sync_video_cart', { items: nextCart }).catch(() => {});
    }
  }, []);

  const addToLecturerVideoCart = useCallback(
    (item: Omit<LecturerVideoCartItem, 'addedAt'>) => {
      const current = lecturerVideoCartRef.current;
      if (current.some((x) => x.key === item.key)) {
        setNotification('මෙම අයිතමය දැනටමත් ඔබගේ Cart එකේ ඇත.');
        return;
      }
      const next: LecturerVideoCartItem[] = [
        { ...item, addedAt: new Date().toISOString() },
        ...current,
      ];
      persistLecturerVideoCart(next);
      setNotification('වීඩියෝ පාඨමාලාව ඔබගේ Shopping Cart එකට එක් කෙරුණි!');
    },
    [persistLecturerVideoCart]
  );

  const removeFromLecturerVideoCart = useCallback(
    (key: string) => {
      const next = lecturerVideoCartRef.current.filter((x) => x.key !== key);
      persistLecturerVideoCart(next);
    },
    [persistLecturerVideoCart]
  );

  const clearLecturerVideoCart = useCallback(() => {
    persistLecturerVideoCart([]);
  }, [persistLecturerVideoCart]);

  const isInLecturerVideoCart = useCallback(
    (key: string): boolean => lecturerVideoCart.some((x) => x.key === key),
    [lecturerVideoCart]
  );

  const submitLecturerVideoCartOrders = useCallback(
    async (payload: {
      items: LecturerVideoCartItem[];
      studentName: string;
      studentWhatsapp: string;
      studentEmail: string;
      paymentMethod: 'payhere' | 'bank' | 'qr';
      transactionId: string;
      slipUrl?: string;
      slipRawFile?: File | null;
    }): Promise<{ success: boolean; sales?: LecturerSaleRecord[]; cartBatchId?: string; error?: string }> => {
      const activeBuyer = currentUserRef.current;
      if (!activeBuyer || (activeBuyer.role !== 'student' && activeBuyer.role !== 'admin')) {
        return {
          success: false,
          error:
            'ගුරුවරුන්ගේ වීඩියෝ පැකේජ මිලදී ගැනීමට පෙර කරුණාකර ගිණුමට පිවිසෙන්න හෝ නව ගිණුමක් සාදන්න.',
        };
      }
      if (!payload.items || payload.items.length === 0) {
        return { success: false, error: 'ඔබගේ Cart එක හිස්ය.' };
      }

      const snap = lecturerStoreRef.current;
      const cartBatchId = `CB-${Date.now().toString(36).toUpperCase()}`;
      let slipDataUrl: string | undefined;
      if (payload.slipRawFile) {
        try {
          slipDataUrl = await fileToDataUrl(payload.slipRawFile);
        } catch {}
      }

      const nowIso = new Date().toISOString();
      const createdSales: LecturerSaleRecord[] = [];
      const dbSaleRows: Record<string, unknown>[] = [];

      payload.items.forEach((item, idx) => {
        const lecturer = snap.lecturers.find((l) => l.id === item.lecturerId);
        if (!lecturer) return;
        const course = item.courseId ? snap.courses.find((c) => c.id === item.courseId) : undefined;
        const breakdown = computeLecturerSaleBreakdown({
          grossAmount: Number(item.price || 0),
          paymentMethod: payload.paymentMethod,
          payhereFeePercent: snap.payoutSettings.payhereFeePercent,
          commissionPercent: lecturer.commissionPercent,
        });
        const saleId = `ls_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 5)}`;
        const orderId = `LCO-${Date.now().toString().slice(-6)}-${idx + 1}`;
        const newSale: LecturerSaleRecord = {
          id: saleId,
          orderId,
          cartBatchId,
          lecturerId: lecturer.id,
          courseId: course?.id || item.courseId,
          courseTitle: item.courseTitle,
          moduleId: item.moduleId,
          moduleTitle: item.moduleTitle,
          lessonId: item.lessonId,
          lessonTitle: item.lessonTitle,
          batchYear: course?.batchYear || lecturer.batchYear || undefined,
          purchaseScope: item.scope,
          validityDays: item.validityDays ?? -1,
          accessExpiresAt: null,
          studentUserId: activeBuyer.id,
          studentName: payload.studentName.trim() || activeBuyer.name,
          studentWhatsapp: payload.studentWhatsapp.trim() || activeBuyer.whatsapp,
          studentEmail: payload.studentEmail.trim() || activeBuyer.email,
          paymentMethod: payload.paymentMethod,
          grossAmount: breakdown.grossAmount,
          payhereFeePercent: breakdown.payhereFeePercent,
          payhereFeeAmount: breakdown.payhereFeeAmount,
          netAfterGateway: breakdown.netAfterGateway,
          commissionPercent: breakdown.commissionPercent,
          lecturerEarningAmount: breakdown.lecturerEarningAmount,
          status: 'pending',
          slipUrl: payload.slipUrl,
          transactionId: payload.transactionId.trim() || cartBatchId,
          purchasedAt: nowIso,
          approvedAt: undefined,
        };
        createdSales.push(newSale);
        dbSaleRows.push({
          id: newSale.id,
          order_id: newSale.orderId,
          cart_batch_id: cartBatchId,
          lecturer_id: newSale.lecturerId,
          course_id: newSale.courseId || null,
          course_title: newSale.courseTitle,
          module_id: newSale.moduleId || null,
          module_title: newSale.moduleTitle || null,
          lesson_id: newSale.lessonId || null,
          lesson_title: newSale.lessonTitle || null,
          batch_year: newSale.batchYear || null,
          purchase_scope: newSale.purchaseScope,
          validity_days: newSale.validityDays ?? -1,
          access_expires_at: null,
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
          transaction_id: newSale.transactionId || null,
          purchased_at: newSale.purchasedAt,
          approved_at: null,
        });
      });

      if (createdSales.length === 0) {
        return { success: false, error: 'Cart අයිතම සැකසීම අසාර්ථකයි.' };
      }

      const nextSnap: LecturerPortalStoreSnapshot = {
        ...snap,
        sales: [...createdSales, ...snap.sales],
      };

      const res = await callGateway<{ slipUrl?: string }>('submit_lecturer_course_order', {
        cartBatchId,
        clearCart: true,
        slipUrl: payload.slipUrl,
        slipDataUrl,
        dbSaleRows,
        fallbackStoreSnapshot: nextSnap,
      });

      if (!res.ok) {
        return { success: false, error: res.error || 'ඇණවුම සම්පූර්ණ කිරීම අසාර්ථකයි.' };
      }

      const finalSales = res.slipUrl
        ? createdSales.map((s) => ({ ...s, slipUrl: res.slipUrl }))
        : createdSales;
      await persistLecturerStore({
        ...snap,
        sales: [...finalSales, ...snap.sales],
      });
      persistLecturerVideoCart([]);

      setNotification(
        payload.paymentMethod === 'payhere'
          ? 'ඔබගේ Cart ඇණවුම PayHere විස්තර සමඟ Admin අනුමැතිය සඳහා යොමු කෙරුණි!'
          : 'ඔබගේ Cart බැංකු / QR ගෙවීම් විස්තර Admin පරීක්ෂාවට යොමු කෙරුණි!'
      );
      return { success: true, sales: finalSales, cartBatchId };
    },
    [persistLecturerStore, persistLecturerVideoCart]
  );

  const approveLecturerSaleOrder = useCallback(
    async (saleId: string): Promise<boolean> => {
      const snap = lecturerStoreRef.current;
      const target = snap.sales.find((s) => s.id === saleId);
      if (!target || target.status === 'approved') return false;

      const nowIso = new Date().toISOString();
      const computedExpiresAt =
        target.accessExpiresAt || computeExpiryDateIso(target.purchasedAt || nowIso, target.validityDays);
      const updated: LecturerSaleRecord = {
        ...target,
        status: 'approved',
        approvedAt: nowIso,
        accessExpiresAt: computedExpiresAt,
      };
      const notif: LecturerNotification = {
        id: `ln_${Date.now()}_appr`,
        lecturerId: target.lecturerId,
        statusStep: 'sale_credited',
        title: 'Course Order Approved & Credited',
        message: `Order for "${target.lessonTitle || target.moduleTitle || target.courseTitle}" by ${target.studentName} has been approved. Net LKR ${target.lecturerEarningAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })} has been credited to your Main Balance.`,
        isRead: false,
        createdAt: nowIso,
      };

      const nextSnap: LecturerPortalStoreSnapshot = {
        ...snap,
        sales: snap.sales.map((s) => (s.id === saleId ? updated : s)),
        notifications: [notif, ...snap.notifications],
      };
      await persistLecturerStore(nextSnap);

      if (target.studentUserId) {
        setUsers((prev) =>
          prev.map((u) =>
            u.id === target.studentUserId && (u.isActive !== true || u.packageValidUntil === 'pending')
              ? {
                  ...u,
                  isActive: true,
                  approvalStatus: 'approved',
                  packageValidUntil:
                    u.packageValidUntil === 'pending' ? 'unlimited' : u.packageValidUntil,
                }
              : u
          )
        );
      }

      if (currentUserRef.current?.role === 'admin') {
        void callGateway('admin_lecturer_sync', {
          op: 'sale_decision',
          saleId,
          studentUserId: target.studentUserId || null,
          salePatch: {
            status: 'approved',
            approved_at: nowIso,
            access_expires_at: computedExpiresAt,
          },
          fallbackStoreSnapshot: nextSnap,
        });
      }

      setNotification('Lecturer course order approved and earnings credited to Main Balance!');
      return true;
    },
    [persistLecturerStore]
  );

  const rejectLecturerSaleOrder = useCallback(
    async (saleId: string): Promise<boolean> => {
      const snap = lecturerStoreRef.current;
      const nextSnap: LecturerPortalStoreSnapshot = {
        ...snap,
        sales: snap.sales.map((s) => (s.id === saleId ? { ...s, status: 'rejected' } : s)),
      };
      await persistLecturerStore(nextSnap);
      if (currentUserRef.current?.role === 'admin') {
        void callGateway('admin_lecturer_sync', {
          op: 'sale_decision',
          saleId,
          salePatch: { status: 'rejected' },
          fallbackStoreSnapshot: nextSnap,
        });
      }
      setNotification('Lecturer course order rejected.');
      return true;
    },
    [persistLecturerStore]
  );

  const invokeAdminPayHereApi = useCallback(
    async (
      payload: Record<string, unknown>
    ): Promise<{ ok: boolean; status?: number; error?: string; [key: string]: unknown }> => {
      const token = adminPaymentTokenRef.current;
      if (!token && !hasAdminPaymentSessionRef.current) {
        setNeedsAdminPaymentUnlock(true);
        return {
          ok: false,
          status: 401,
          error: 'PayHere API භාවිතයට පෙර Admin මුරපදය තහවුරු කරන්න (Unlock Security Session).',
        };
      }

      try {
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        const authTok = token || getGatewayToken();
        if (authTok) headers.Authorization = `Bearer ${authTok}`;

        const res = await fetch('/api/payhere/merchant-api', {
          method: 'POST',
          credentials: 'include',
          headers,
          body: JSON.stringify(payload),
        });
        const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
        if (res.status === 401) {
          adminPaymentTokenRef.current = null;
          hasAdminPaymentSessionRef.current = false;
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
      if (!hasDedicatedPayHereTableRef.current && currentUserRef.current?.role === 'admin') {
        void callGateway('admin_upsert_row', {
          table: 'bank_settings',
          row: mapBankToDb(next),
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
      if (currentUserRef.current?.role === 'admin') {
        void callGateway('admin_upsert_row', {
          table: 'dictionary_categories',
          row: { name: trimmed },
        });
      }
      setNotification(`'${trimmed}' නව කාණ්ඩය සාර්ථකව එක් කළා.`);
    }
  };

  const deleteDictionaryCategory = (category: string) => {
    setDictionaryCategories((prev) => prev.filter((c) => c !== category));
    if (currentUserRef.current?.role === 'admin') {
      void callGateway('admin_delete_row', {
        table: 'dictionary_categories',
        col: 'name',
        val: category,
      });
    }
    setNotification(`'${category}' කාණ්ඩය ඉවත් කරන ලදී.`);
  };

  // ==================== STUDENT ACTIONS ====================
  const updateStudentUser = (id: string, updates: Partial<User>) => {
    setUsers((prev) => {
      const next = prev.map((u) => (u.id === id ? { ...u, ...updates } : u));
      const updated = next.find((u) => u.id === id);
      if (updated && currentUserRef.current?.role === 'admin') {
        void callGateway('admin_update_student', {
          studentRow: mapStudentToDb(updated, hasStudentsVideoColumnRef.current),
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
    if (currentUserRef.current?.role === 'admin') {
      void callGateway('admin_delete_student', { studentId: id });
    }
    if (currentUser?.id === id) {
      setCurrentUser(null);
    }
    setNotification('සිසුවාගේ ගිණුම ඉවත් කරන ලදී.');
  };

  const upgradeStudentPackage = (id: string, tier: PackageTier, validUntil?: string) => {
    const targetPkg = packages.find((p) => p.tier === tier);
    const targetUser = users.find((u) => u.id === id);
    const durationDays = resolvePlatformPackageDurationDays(tier, targetPkg?.durationDays);

    const validity =
      tier === 'free'
        ? validUntil || 'free'
        : validUntil && /^\d{4}-\d{2}-\d{2}$/.test(validUntil)
        ? validUntil
        : computeNextPlatformExpiryDate(tier, durationDays, targetUser || null);
    const nowIso = new Date().toISOString();

    setUsers((prev) =>
      prev.map((u) =>
        u.id === id
          ? {
              ...u,
              packageTier: tier,
              packageValidUntil: validity,
              isActive: true,
              approvalStatus: 'approved',
              activatedAt: nowIso,
            }
          : u
      )
    );
    if (currentUserRef.current?.role === 'admin') {
      void callGateway('admin_upgrade_student_package', {
        studentId: id,
        tier,
        validUntil: validity,
      });
    }

    if (currentUser?.id === id) {
      setCurrentUser((prev) =>
        prev
          ? {
              ...prev,
              packageTier: tier,
              packageValidUntil: validity,
              isActive: true,
              approvalStatus: 'approved',
              activatedAt: nowIso,
            }
          : null
      );
    }
    setNotification(`සිසුවාගේ පැකේජය ${tier.toUpperCase()} දක්වා සාර්ථකව මාරු කරන ලදී.`);
  };

  const toggleStudentActivation = async (id: string, active: boolean): Promise<boolean> => {
    const target = users.find((u) => u.id === id);
    if (!target) return false;
    const nowIso = new Date().toISOString();
    const res = await callGateway<{
      isActive?: boolean;
      approvalStatus?: 'pending' | 'approved' | 'rejected';
      packageValidUntil?: string;
      activatedAt?: string;
    }>('admin_set_student_activation', { studentId: id, active });

    if (!res.ok) {
      setNotification(`සිසු ගිණුම යාවත්කාලීන කිරීම අසාර්ථකයි: ${res.error || 'Error'}`);
      return false;
    }

    const nextPatch: Partial<User> = {
      isActive: res.isActive ?? active,
      approvalStatus: res.approvalStatus ?? (active ? 'approved' : 'pending'),
      packageValidUntil:
        res.packageValidUntil ??
        (active && target.packageValidUntil === 'pending' && target.packageTier === 'free'
          ? 'free'
          : !active && target.packageTier === 'free'
          ? 'pending'
          : target.packageValidUntil),
      activatedAt: active ? res.activatedAt || nowIso : undefined,
    };

    setUsers((prev) => prev.map((u) => (u.id === id ? { ...u, ...nextPatch } : u)));
    if (currentUser?.id === id) {
      setCurrentUser((prev) => (prev ? { ...prev, ...nextPatch } : null));
    }
    setNotification(
      active
        ? `${target.name} ගේ ගිණුම සක්‍රිය (Active) කරන ලදී.`
        : `${target.name} ගේ ගිණුම අක්‍රිය (Pending Approval) කරන ලදී.`
    );
    return true;
  };

  // ==================== SEPARATE PAID 60-LESSON VIDEO PACKAGE ACCESS HELPERS ====================
  const studentHasVideoAccess = useCallback(
    (user: User | null | undefined): boolean => {
      if (!user) return false;
      if (user.role === 'admin') return true;
      if (user.role === 'student' && user.isActive !== true) return false;
      if (user.videoPackageActive) return true;
      return orders.some(
        (o) =>
          o.status === 'approved' &&
          o.packageTier === 'video_course' &&
          doesStudentOwnOrder(user, o)
      );
    },
    [orders]
  );

  const hasVideoPackageAccess = studentHasVideoAccess(currentUser);

  const canDownloadPdfBooks = useMemo(() => {
    if (!currentUser) return false;
    if (currentUser.role === 'admin') return true;
    if (currentUser.role !== 'student') return false;
    if (currentUser.isActive !== true) return false;
    if (!['silver', 'gold', 'premium'].includes(currentUser.packageTier)) return false;
    const validUntil = currentUser.packageValidUntil;
    if (validUntil === 'expired' || validUntil === 'pending') return false;
    if (!validUntil || validUntil === 'unlimited') return true;
    const expiryMs = new Date(`${validUntil}T23:59:59`).getTime();
    if (!Number.isNaN(expiryMs) && expiryMs < Date.now()) return false;
    return true;
  }, [currentUser]);

  const canDownloadAudioPack = useMemo(() => {
    if (!currentUser) return false;
    if (currentUser.role === 'admin') return true;
    if (currentUser.role !== 'student') return false;
    if (currentUser.isActive !== true) return false;
    if (currentUser.packageTier !== 'premium') return false;
    const validUntil = currentUser.packageValidUntil;
    if (validUntil === 'expired' || validUntil === 'pending') return false;
    if (!validUntil || validUntil === 'unlimited') return true;
    const expiryMs = new Date(`${validUntil}T23:59:59`).getTime();
    if (!Number.isNaN(expiryMs) && expiryMs < Date.now()) return false;
    return true;
  }, [currentUser]);

  // Backward-compatible alias for PDF/paid materials
  const canDownloadPaidContent = canDownloadPdfBooks;

  const hasPendingVideoOrder = Boolean(
    currentUser &&
      currentUser.role === 'student' &&
      orders.some(
        (o) =>
          o.status === 'pending' &&
          o.packageTier === 'video_course' &&
          doesStudentOwnOrder(currentUser, o)
      )
  );

  const grantStudentVideoAccess = async (id: string, active: boolean) => {
    const target = users.find((u) => u.id === id);
    if (!target) return;

    setUsers((prev) =>
      prev.map((u) =>
        u.id === id
          ? {
              ...u,
              videoPackageActive: active,
              ...(active ? { isActive: true, approvalStatus: 'approved' as const } : {}),
            }
          : u
      )
    );
    if (currentUser?.id === id) {
      setCurrentUser((prev) =>
        prev
          ? {
              ...prev,
              videoPackageActive: active,
              ...(active ? { isActive: true, approvalStatus: 'approved' as const } : {}),
            }
          : null
      );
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
        studentId: target.id,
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
      const fbTier =
        target.packageTier === 'silver' || target.packageTier === 'gold' || target.packageTier === 'premium'
          ? target.packageTier
          : 'silver';
      await callGateway('admin_grant_student_video_access', {
        studentId: id,
        active: true,
        orderRow: payload,
        fallbackTier: fbTier,
      });
      setNotification(`${target.name} හට සම්පූර්ණ වීඩියෝ පාඨමාලා පැකේජය (2 Years) සක්‍රිය කරන ලදී!`);
    } else {
      const matchingIds = orders
        .filter(
          (o) =>
            o.packageTier === 'video_course' &&
            o.status === 'approved' &&
            (o.id === adminGrantOrderId || doesStudentOwnOrder(target, o))
        )
        .map((o) => o.id);
      if (matchingIds.length > 0) {
        setOrders((prev) =>
          prev.map((o) => (matchingIds.includes(o.id) ? { ...o, status: 'rejected' } : o))
        );
      }
      await callGateway('admin_grant_student_video_access', {
        studentId: id,
        active: false,
        revokeOrderIds: matchingIds,
      });
      setNotification(`${target.name} ගේ සම්පූර්ණ වීඩියෝ පාඨමාලා ප්‍රවේශය ඉවත් කරන ලදී.`);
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
    if (currentUserRef.current?.role === 'admin') {
      void callGateway('admin_upsert_row', {
        table: 'student_reviews',
        row: mapReviewToDb(newRev),
      });
    }
    setNotification('ඔබගේ ඇගයීම සාර්ථකව ඇතුළත් කරන ලදී. ස්තූතියි!');
  };

  const updateReview = (id: string, updates: Partial<StudentReview>) => {
    setReviews((prev) => {
      const next = prev.map((r) => (r.id === id ? { ...r, ...updates } : r));
      const updated = next.find((r) => r.id === id);
      if (updated && currentUserRef.current?.role === 'admin') {
        void callGateway('admin_upsert_row', {
          table: 'student_reviews',
          row: mapReviewToDb(updated),
        });
      }
      return next;
    });
    setNotification('ඇගයීම සාර්ථකව යාවත්කාලීන කරන ලදී.');
  };

  const deleteReview = (id: string) => {
    setReviews((prev) => prev.filter((r) => r.id !== id));
    if (currentUserRef.current?.role === 'admin') {
      void callGateway('admin_delete_row', { table: 'student_reviews', val: id });
    }
    setNotification('ඇගයීම ඉවත් කරන ලදී.');
  };

  const toggleReviewVisibility = (id: string) => {
    setReviews((prev) => {
      const next = prev.map((r) => (r.id === id ? { ...r, isVisible: !r.isVisible } : r));
      const updated = next.find((r) => r.id === id);
      if (updated && currentUserRef.current?.role === 'admin') {
        void callGateway('admin_patch_row', {
          table: 'student_reviews',
          id,
          patch: { is_visible: updated.isVisible },
        });
      }
      return next;
    });
  };

  const persistReviewMetaMap = useCallback(async (nextMap: Record<string, StudentReviewMeta>) => {
    reviewMetaMapRef.current = nextMap;
    if (currentUserRef.current?.role === 'admin') {
      await callGateway('admin_upsert_row', {
        table: 'notification_ads',
        row: {
          id: STUDENT_REVIEWS_META_RECORD_ID,
          title: 'EPS Student Reviews Meta',
          message: JSON.stringify(nextMap),
          image_url: null,
          action_text: null,
          action_url: null,
          target_placement: 'all',
          type: 'info',
          is_active: false,
        },
      }).catch(() => {});
    }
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
    if (user.role === 'student' && user.isActive !== true) {
      return { ok: false, error: 'Your account is awaiting Admin activation.' };
    }
    const isPaidStudent =
      user.role === 'admin' ||
      (user.packageTier !== 'free' &&
        user.packageValidUntil !== 'expired' &&
        user.packageValidUntil !== 'pending') ||
      Boolean(user.videoPackageActive) ||
      orders.some((o) => o.status === 'approved' && doesStudentOwnOrder(user, o));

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

    const res = await callGateway('submit_student_review', {
      reviewRow: mapReviewToDb(newRev),
      reviewMetaColumns: {
        student_id: newRev.studentId || null,
        student_username: newRev.studentUsername || null,
        package_tier: newRev.packageTier || null,
        approval_status: 'pending',
        notified_accepted: false,
        submitted_at: nowIso,
      },
      metaMap: nextMetaMap,
    });

    if (!res.ok) {
      return { ok: false, error: res.error || 'ඇගයීම යොමු කිරීම අසාර්ථකයි.' };
    }

    reviewMetaMapRef.current = nextMetaMap;
    setReviews((prev) => [newRev, ...prev]);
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

    await callGateway('admin_patch_row', {
      table: 'student_reviews',
      id,
      patch: { is_verified: true, is_visible: true },
    });
    void callGateway('admin_patch_row', {
      table: 'student_reviews',
      id,
      patch: { approval_status: 'approved', notified_accepted: false, reviewed_at: nowIso },
    }).catch(() => {});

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

    await callGateway('admin_patch_row', {
      table: 'student_reviews',
      id,
      patch: { is_verified: false, is_visible: false },
    });
    void callGateway('admin_patch_row', {
      table: 'student_reviews',
      id,
      patch: { approval_status: 'rejected', notified_accepted: true, reviewed_at: nowIso },
    }).catch(() => {});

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
    reviewMetaMapRef.current = nextMap;

    await callGateway('acknowledge_review_notifications', {
      reviewIds,
      metaMap: nextMap,
    }).catch(() => {});
  };

  // ==================== BANNER ADS HANDLERS ====================
  const addBannerAd = (ad: Omit<BannerAd, 'id'>) => {
    const newAd: BannerAd = {
      ...ad,
      id: `banner_${Date.now()}`,
    };
    setBannerAds((prev) => [...prev, newAd]);
    if (currentUserRef.current?.role === 'admin') {
      void callGateway('admin_upsert_row', { table: 'banner_ads', row: mapBannerToDb(newAd) });
    }
    setNotification('බැනර් දැන්වීම සාර්ථකව එක් කරන ලදී.');
  };

  const updateBannerAd = (id: string, updates: Partial<BannerAd>) => {
    setBannerAds((prev) => {
      const next = prev.map((b) => (b.id === id ? { ...b, ...updates } : b));
      const updated = next.find((b) => b.id === id);
      if (updated && currentUserRef.current?.role === 'admin') {
        void callGateway('admin_upsert_row', {
          table: 'banner_ads',
          row: mapBannerToDb(updated),
        });
      }
      return next;
    });
    setNotification('බැනර් දැන්වීම යාවත්කාලීන කරන ලදී.');
  };

  const deleteBannerAd = (id: string) => {
    setBannerAds((prev) => prev.filter((b) => b.id !== id));
    if (currentUserRef.current?.role === 'admin') {
      void callGateway('admin_delete_row', { table: 'banner_ads', val: id });
    }
    setNotification('බැනර් දැන්වීම ඉවත් කරන ලදී.');
  };

  const toggleBannerAdActive = (id: string) => {
    setBannerAds((prev) => {
      const next = prev.map((b) => (b.id === id ? { ...b, isActive: !b.isActive } : b));
      const updated = next.find((b) => b.id === id);
      if (updated && currentUserRef.current?.role === 'admin') {
        void callGateway('admin_patch_row', {
          table: 'banner_ads',
          id,
          patch: { is_active: updated.isActive },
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
    if (currentUserRef.current?.role === 'admin') {
      void callGateway('admin_upsert_row', { table: 'popup_ads', row: mapPopupToDb(newPopup) });
    }
    setNotification('Popup දැන්වීම සාර්ථකව එක් කරන ලදී.');
  };

  const updatePopupAd = (id: string, updates: Partial<PopupAd>) => {
    setPopupAds((prev) => {
      const next = prev.map((p) => (p.id === id ? { ...p, ...updates } : p));
      const updated = next.find((p) => p.id === id);
      if (updated && currentUserRef.current?.role === 'admin') {
        void callGateway('admin_upsert_row', { table: 'popup_ads', row: mapPopupToDb(updated) });
      }
      return next;
    });
    setNotification('Popup දැන්වීම යාවත්කාලීන කරන ලදී.');
  };

  const deletePopupAd = (id: string) => {
    setPopupAds((prev) => prev.filter((p) => p.id !== id));
    if (currentUserRef.current?.role === 'admin') {
      void callGateway('admin_delete_row', { table: 'popup_ads', val: id });
    }
    setNotification('Popup දැන්වීම ඉවත් කරන ලදී.');
  };

  const togglePopupAdActive = (id: string) => {
    setPopupAds((prev) => {
      const next = prev.map((p) => (p.id === id ? { ...p, isActive: !p.isActive } : p));
      const updated = next.find((p) => p.id === id);
      if (updated && currentUserRef.current?.role === 'admin') {
        void callGateway('admin_patch_row', {
          table: 'popup_ads',
          id,
          patch: { is_active: updated.isActive },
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
    if (currentUserRef.current?.role === 'admin') {
      void callGateway('admin_upsert_row', {
        table: 'notification_ads',
        row: mapNotifToDb(newNotif),
      });
    }
    setNotification('දැනුම්දීමේ දැන්වීම සාර්ථකව එක් කරන ලදී.');
  };

  const updateNotificationAd = (id: string, updates: Partial<NotificationAd>) => {
    setNotificationAds((prev) => {
      const next = prev.map((n) => (n.id === id ? { ...n, ...updates } : n));
      const updated = next.find((n) => n.id === id);
      if (updated && currentUserRef.current?.role === 'admin') {
        void callGateway('admin_upsert_row', {
          table: 'notification_ads',
          row: mapNotifToDb(updated),
        });
      }
      return next;
    });
    setNotification('දැනුම්දීමේ දැන්වීම යාවත්කාලීන කරන ලදී.');
  };

  const deleteNotificationAd = (id: string) => {
    setNotificationAds((prev) => prev.filter((n) => n.id !== id));
    if (currentUserRef.current?.role === 'admin') {
      void callGateway('admin_delete_row', { table: 'notification_ads', val: id });
    }
    setNotification('දැනුම්දීමේ දැන්වීම ඉවත් කරන ලදී.');
  };

  const toggleNotificationAdActive = (id: string) => {
    setNotificationAds((prev) => {
      const next = prev.map((n) => (n.id === id ? { ...n, isActive: !n.isActive } : n));
      const updated = next.find((n) => n.id === id);
      if (updated && currentUserRef.current?.role === 'admin') {
        void callGateway('admin_patch_row', {
          table: 'notification_ads',
          id,
          patch: { is_active: updated.isActive },
        });
      }
      return next;
    });
  };

  // ==================== STUDY RESOURCES (PDF + AUDIO + ACCESS TIERS) HANDLERS ====================
  const syncStudyResourceUpsert = (item: StudyResource) => {
    if (currentUserRef.current?.role !== 'admin') return;
    if (hasDedicatedResourceTableRef.current) {
      void callGateway('admin_upsert_row', {
        table: 'study_resources',
        row: mapStudyResourceToTable(item, hasResourceCategoryColumnRef.current),
      }).then((res) => {
        if (!res.ok && hasResourceCategoryColumnRef.current && String(res.error || '').includes('category')) {
          hasResourceCategoryColumnRef.current = false;
          void callGateway('admin_upsert_row', {
            table: 'study_resources',
            row: mapStudyResourceToTable(item, false),
          });
        }
      });
    }
    void callGateway('admin_upsert_row', {
      table: 'notification_ads',
      row: mapStudyResourceToDb(item),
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
    if (currentUserRef.current?.role === 'admin') {
      if (hasDedicatedResourceTableRef.current) {
        void callGateway('admin_delete_row', { table: 'study_resources', val: id });
      }
      void callGateway('admin_delete_row', { table: 'notification_ads', val: id });
    }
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
    if (currentUserRef.current?.role !== 'admin') return;
    if (hasDedicatedVideoTableRef.current) {
      void callGateway('admin_upsert_row', {
        table: 'video_packages',
        row: mapVideoPackageToTable(item),
      });
    }
    void callGateway('admin_upsert_row', {
      table: 'notification_ads',
      row: mapVideoPackageToDb(item),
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
    if (currentUserRef.current?.role === 'admin') {
      if (hasDedicatedVideoTableRef.current) {
        void callGateway('admin_delete_row', { table: 'video_packages', val: id });
      }
      void callGateway('admin_delete_row', { table: 'notification_ads', val: id });
    }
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

  // ==================== FREE PLAN SUPPORT TICKETS (GATEWAY UPLOAD + PERMANENT DELETE) ====================
  const submitSupportTicket = async (
    payload: SubmitSupportTicketPayload
  ): Promise<SupportTicket> => {
    const res = await callGateway<{ ticket?: SupportTicket }>('submit_support_ticket', {
      studentId: payload.studentId,
      studentUsername: payload.studentUsername,
      packageTier: payload.packageTier || 'free',
      fullName: payload.fullName.trim(),
      nic: payload.nic.trim(),
      whatsapp: payload.whatsapp.trim(),
      email: payload.email.trim(),
      title: payload.title.trim(),
      description: payload.description.trim(),
      attachmentName: payload.attachmentName,
      attachmentType: payload.attachmentType,
      attachmentData: payload.attachmentData,
    });

    const ticket: SupportTicket = res.ticket || {
      id: `tkt_${Date.now()}`,
      studentId: payload.studentId,
      studentUsername: payload.studentUsername,
      packageTier: payload.packageTier || 'free',
      fullName: payload.fullName.trim(),
      nic: payload.nic.trim(),
      whatsapp: payload.whatsapp.trim(),
      email: payload.email.trim(),
      title: payload.title.trim(),
      description: payload.description.trim(),
      attachmentName: payload.attachmentName,
      attachmentType: payload.attachmentType,
      attachmentData: payload.attachmentData,
      status: 'open',
      createdAt: new Date().toISOString(),
    };

    setSupportTickets((prev) => [ticket, ...prev]);
    setNotification('ඔබගේ පැමිණිල්ල සාර්ථකව Admin කණ්ඩායම වෙත යොමු කරන ලදී!');
    return ticket;
  };

  const endAndDeleteSupportTicket = async (ticketId: string): Promise<void> => {
    const localMatch = supportTicketsRef.current.find((t) => t.id === ticketId);
    setSupportTickets((prev) => prev.filter((t) => t.id !== ticketId));
    await callGateway('admin_end_delete_support_ticket', {
      ticketId,
      attachmentData: localMatch?.attachmentData,
    }).catch(() => {});
    setNotification(
      'පැමිණිල්ල විසඳා අවසන් කර සියලුම දත්ත සහ PDF/Screenshot ගොනු ස්ථිරවම ඉවත් කරන ලදී.'
    );
  };

  // ==================== LIVE LEGAL POLICIES (/terms, /privacy, /refund, /lecturer/*) HANDLERS ====================
  const persistLegalPolicyMap = async (
    key: LegalPolicyKey,
    nextEntry: { en: LegalPolicyDocument; si: LegalPolicyDocument; updatedAt: string },
    nextMap: LegalPoliciesMap
  ): Promise<boolean> => {
    const resolvedPath = getLegalPolicyPath(key);
    const res = await callGateway('admin_persist_legal_policy', {
      key,
      path: resolvedPath,
      entry: nextEntry,
      fullMap: nextMap,
    });
    return Boolean(res.ok);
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
      setNotification('දේශීයව සුරකින ලදී — සේවාදායක සම්බන්ධතාවය පරීක්ෂා කරන්න.');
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
        lecturerLessonProgress,
        loggedInLecturerId,
        isLecturerLoggedIn: Boolean(loggedInLecturerId),
        loginLecturer,
        logoutLecturer,
        registerLecturer,
        fetchLecturerDashboard,
        saveAdminLecturer,
        toggleAdminLecturerPublish,
        acceptRejectLecturer,
        deleteAdminLecturer,
        saveAdminLecturerCourse,
        deleteAdminLecturerCourse,
        saveAdminLecturerPayoutSettings,
        requestLecturerWithdrawal,
        advanceAdminLecturerWithdrawal,
        markLecturerNotificationsRead,
        saveLecturerLessonProgress,
        submitLecturerCourseOrder,
        approveLecturerSaleOrder,
        rejectLecturerSaleOrder,
        hasLecturerItemAccess,
        getLecturerItemAccessStatus,
        lecturerVideoCart,
        addToLecturerVideoCart,
        removeFromLecturerVideoCart,
        clearLecturerVideoCart,
        isInLecturerVideoCart,
        submitLecturerVideoCartOrders,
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
        selectedNoticeItem,
        setSelectedNoticeItem,
        openNoticeInPage,
        selectedEpsServiceTab,
        setSelectedEpsServiceTab,
        openEpsService,
        navigateBannerOrNoticeTarget,
        activeExamId,
        setActiveExamId,
        activeModal,
        setActiveModal,
        selectedCheckoutPackage,
        setSelectedCheckoutPackage,
        checkoutMode,
        setCheckoutMode,
        directCheckoutItems,
        setDirectCheckoutItems,
        openPlanCheckout,
        openLecturerCheckout,
        viewingSlipUrl,
        setViewingSlipUrl,
        hasVideoPackageAccess,
        hasPendingVideoOrder,
        studentHasVideoAccess,
        canDownloadPaidContent,
        canDownloadPdfBooks,
        canDownloadAudioPack,
        dailyDictionarySearches,
        maxDailyDictionarySearches,
        incrementDictionarySearch,
        hasSearchedWordToday,
        canSearchDictionary,
        audioSearchQuota,
        recordAudioSearch,
        studentStudyProgress,
        packageUsageSummary,
        syncStudyProgress,
        recordStudyActivity,
        targetBeginnerModule,
        setTargetBeginnerModule,
        recordBeginnerChapterStep,
        completeBeginnerChapter,
        acknowledgeBeginnerUnlock,
        canSolveQuestionToday,
        canStartUbtExamToday,
        recordQuestionSolved,
        login,
        registerStudent,
        logout,
        switchUserRole,
        submitPaymentOrder,
        markPaymentSlipViewed,
        approvePaymentOrder,
        acceptPayHereWebhookSignature,
        rejectPaymentOrder,
        markPayHereCredentialsSent,
        markStudentWhatsAppSent,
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
        toggleStudentActivation,
        grantStudentVideoAccess,
        legalPolicies,
        updateLegalPolicy,
        resetLegalPolicy,
        supportTickets,
        submitSupportTicket,
        endAndDeleteSupportTicket,
        menuLanguage,
        setMenuLanguage,
        notification,
        setNotification,
        isDbSyncing,
        questionsCount: Math.max(questionsCount, questions.length),
        dictionaryCount: Math.max(dictionaryCount, dictionaryWords.length),
        isLoadingQuestions,
        isLoadingDictionary,
        ensureQuestionsLoaded,
        ensureDictionaryLoaded,
        ensureExamLoaded,
        ensureMyOrdersLoaded,
        ensureMyAttemptsLoaded,
        ensureAdminSectionLoaded,
        fetchOrderSlip,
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
