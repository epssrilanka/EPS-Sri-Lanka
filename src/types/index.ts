export type UserRole = 'guest' | 'student' | 'admin';

export type PackageTier = 'free' | 'silver' | 'gold' | 'premium';

export type CheckoutPackageSelection = 'silver' | 'gold' | 'premium' | 'video_course';

export const VIDEO_COURSE_PRICES: Record<PackageTier, number> = {
  free: 5500,
  silver: 5000,
  gold: 4000,
  premium: 3000,
};

export interface PackageConfig {
  tier: PackageTier;
  name: string;
  badge: string;
  subtitle: string;
  regularPrice: number;
  discountedPrice: number;
  discountPercentage?: number;
  durationText: string;
  durationDays: number; // 0 for free, 30 for silver, 180 for gold, 730 for premium (2 years)
  dailyQuestionsLimit: number; // e.g. 5, 20, 50, 9999 for unlimited
  dailyUbtExamsLimit: number; // e.g. 1, 2, 3, 9999 for unlimited
  dailyDictionarySearchesLimit: number; // e.g. 50, 100, 9999 for unlimited
  dailyAudioSearchesLimit?: number; // e.g. 10, 30, 9999 for unlimited
  features: string[];
  isPopular?: boolean;
}

export interface DailySectionActivity {
  date: string; // YYYY-MM-DD (Asia/Colombo)
  beginner: number;
  ubtExams: number;
  ubtQuestions: number;
  questionsSolved: number;
  dictionarySearches: number;
  booksAudioVideo: number;
  total: number;
}

export type StudyActivitySectionKey =
  | 'beginner'
  | 'ubt_exam'
  | 'questions'
  | 'dictionary'
  | 'books_audio_video';

export interface PackageQuotaMetric {
  used: number;
  limit: number; // 9999 for unlimited
  remaining: number; // Infinity for unlimited
  isUnlimited: boolean;
  pct: number; // 0-100
}

export interface PackageUsageSummary {
  tier: PackageTier;
  isInactive: boolean;
  cycleKey: string;
  questions: PackageQuotaMetric;
  ubt: PackageQuotaMetric;
  dictionary: PackageQuotaMetric;
  audio: PackageQuotaMetric;
}

export interface BeginnerChapterStepProgress {
  visitedTabs: string[];
  completedSets: string[];
  setScores: Record<string, number>;
}

export type EpsServiceTabKey =
  | 'all'
  | 'registration'
  | 'admission'
  | 'dates'
  | 'passport'
  | 'news';

export interface NoticeTargetSelection {
  kind: 'notification' | 'banner' | 'popup';
  id: string;
}

export interface StudentStudyProgress {
  ubtNewExamIds: string[];
  ubtCompletedExamIds: string[];
  ubtBatchCycle: string; // YYYY-MM-DD in 8:00 AM Asia/Colombo window
  ubtLastCompletedAt?: string;
  questionNewIds: string[];
  questionCompletedIds: string[];
  questionBatchCycle: string; // YYYY-MM-DD in 8:00 AM Asia/Colombo window
  questionLastCompletedAt?: string;
  questionCycleRecycled?: boolean;
  ubtCycleRecycled?: boolean;
  audioSearchCycle: string;
  audioSearchesToday: string[];
  usageCycle?: string; // YYYY-MM-DD in 8:00 AM Asia/Colombo window for daily counters
  ubtUsedTodayCount?: number;
  questionsUsedTodayCount?: number;
  dictSearchCycle?: string;
  dictSearchesToday?: string[];
  dailyActivityLog?: Record<string, DailySectionActivity>;
  beginnerCompletedChapters?: Record<string, string>;
  beginnerChapterProgress?: Record<string, BeginnerChapterStepProgress>;
  beginnerUnlockedCount?: number;
  beginnerNextUnlockAt?: string;
  beginnerNewlyUnlockedChapterId?: string;
  beginnerNewlyUnlockedAt?: string;
  beginnerSeenUnlockChapterId?: string;
  lecturerWatchedLessons?: Record<string, string>;
  lecturerLessonPositions?: Record<string, number>;
}

export type BeginnerTextbookChapterId =
  | 'chapter1'
  | 'chapter2'
  | 'chapter3'
  | 'chapter4'
  | 'chapter5';

export const BEGINNER_TEXTBOOK_CHAPTER_META: readonly {
  id: BeginnerTextbookChapterId;
  num: number;
  shortTitleSi: string;
  titleSi: string;
}[] = [
  {
    id: 'chapter1',
    num: 1,
    shortTitleSi: '1 වන පාඩම (자기소개)',
    titleSi: '1 වන පාඩම: 자기소개 (Self Introduction · තමන්ව හඳුන්වා දීම)',
  },
  {
    id: 'chapter2',
    num: 2,
    shortTitleSi: '2 වන පාඩම (생활용품)',
    titleSi: '2 වන පාඩම: 생활용품 (Daily Necessities · දෛනික අවශ්‍ය ද්‍රව්‍ය)',
  },
  {
    id: 'chapter3',
    num: 3,
    shortTitleSi: '3 වන පාඩම (위치와 장소)',
    titleSi: '3 වන පාඩම: 위치와 장소 (Locations & Places · ස්ථාන සහ පිහිටීම)',
  },
  {
    id: 'chapter4',
    num: 4,
    shortTitleSi: '4 වන පාඩම (동작과 사물)',
    titleSi: '4 වන පාඩම: 동작과 사물 (Actions & Objects · ක්‍රියාවන් සහ වස්තූන්)',
  },
  {
    id: 'chapter5',
    num: 5,
    shortTitleSi: '5 වන පාඩම (날짜와 요일)',
    titleSi: '5 වන පාඩම: 날짜와 요일 (Dates & Days · දින සහ සතියේ දවස්)',
  },
] as const;

export interface User {
  id: string;
  name: string;
  email: string;
  whatsapp: string;
  role: UserRole;
  packageTier: PackageTier;
  packageValidUntil?: string; // ISO date or 'unlimited' or 'expired' or 'pending'
  isActive?: boolean;
  approvalStatus?: 'pending' | 'approved' | 'rejected';
  activatedAt?: string;
  createdAt?: string;
  whatsappSentAt?: string;
  whatsappSentBy?: string;
  videoPackageActive?: boolean;
  avatar?: string;
  username?: string;
  dailyQuestionsSolvedToday: number;
  totalQuestionsSolved: number;
  lastActiveDate: string;
  studyProgress?: StudentStudyProgress;
}

export interface DictionaryWord {
  id: string;
  korean: string;
  pronunciation: string;
  sinhala: string;
  english?: string;
  category: string;
  exampleSentenceKorean?: string;
  exampleSentenceSinhala?: string;
  dateAdded: string;
}

export interface QuestionOption {
  id: number;
  text: string;
  imageUrl?: string;
  audioScriptKorean?: string;
}

export interface QuestionVocabGloss {
  ko: string;
  si: string;
}

export interface Question {
  id: string;
  type: 'reading' | 'listening';
  chapter: number;
  questionKorean: string;
  questionSinhala?: string;
  optionMeaningsSinhala?: string[];
  vocabGlossarySinhala?: QuestionVocabGloss[];
  audioScriptKorean?: string; // Spoken TTS transcript used when prompt text hides transcript
  audioUrl?: string; // for listening
  imageUrl?: string;
  options: QuestionOption[];
  correctAnswer: number; // 1-4
  explanationSinhala?: string;
  difficulty: 'easy' | 'medium' | 'hard';
  sourceExamId?: string;
  sourceExamTitle?: string;
}

export interface UBTExam {
  id: string;
  title: string;
  sinhalaTitle?: string;
  description?: string;
  durationMinutes: number;
  totalMarks: number;
  packageTier: 'free' | 'silver' | 'gold' | 'premium' | 'all';
  isFreeOnHomepage: boolean;
  questions: Question[];
  questionCount?: number;
  category: 'Full Mock' | 'Reading Special' | 'Listening Special' | 'Past Paper Model' | 'OMR Paper';
  examMode?: 'ubt' | 'omr';
  sortOrder?: number;
  omrPdfUrl?: string;
  omrTotalQuestions?: number;
  omrAnswerKey?: Record<number, number>; // Question number (1-N) -> Correct option (1-4)
  omrAllowedTiers?: PackageTier[];
}

export interface ExamAttempt {
  id: string;
  examId: string;
  examTitle: string;
  userId: string;
  date: string;
  readingScore: number;
  listeningScore: number;
  totalScore: number;
  totalQuestions: number;
  correctAnswersCount: number;
  passed: boolean;
  userAnswers: Record<string, number>;
}

export interface PaymentOrder {
  id: string;
  studentId?: string;
  fullName: string;
  whatsapp: string;
  email: string;
  nic?: string;
  city?: string;
  packageTier: CheckoutPackageSelection;
  amount: number;
  paymentMethod: 'bank' | 'qr' | 'payhere';
  transactionId: string;
  slipUrl?: string;
  hasInlineSlip?: boolean;
  slipStoragePath?: string;
  status: 'pending' | 'approved' | 'rejected';
  submittedAt: string;
  approvedAt?: string;
  reviewedAt?: string;
  rejectedAt?: string;
  slipDeleteAt?: string;
  assignedUsername?: string;
  adminNotes?: string;
  autoActivated?: boolean;
  isNewAccount?: boolean;
  credentialsSentAt?: string;
  credentialsSentBy?: string;
  promoCode?: string;
  publisherId?: string;
  originalAmount?: number;
  discountAmount?: number;
  payhereSignature?: string;
  payhereSignatureVerified?: boolean;
  payherePaymentId?: string;
  payhereStatusCode?: number;
}

export type PublisherValueType = 'percentage' | 'fixed';
export type PublisherCommissionBase = 'net_after_gateway' | 'paid_amount';
export type PublisherApprovalStatus = 'pending' | 'approved' | 'rejected';
export type PublisherWithdrawalStatus =
  | 'requested'
  | 'accepted'
  | 'checking'
  | 'pending_bank'
  | 'completed';

export interface PublisherProfile {
  id: string;
  fullName: string;
  dateOfBirth: string;
  nicNumber?: string; // Visible ONLY to Admin for initial setup / WhatsApp dispatch
  whatsapp: string;
  email: string; // Login Username
  bankName: string;
  bankBranch: string;
  bankAccountHolder: string;
  bankAccountNumber: string;
  promoCode: string;
  requestedPromoCode?: string;
  approvalStatus?: PublisherApprovalStatus;
  discountType: PublisherValueType;
  discountValue: number;
  commissionType: PublisherValueType;
  commissionValue: number;
  payhereFeePercent: number;
  serviceFeeType: PublisherValueType;
  serviceFeeValue: number;
  transactionFeeType: PublisherValueType;
  transactionFeeValue: number;
  commissionBase: PublisherCommissionBase;
  validFrom?: string;
  validUntil?: string | null;
  isLifetime: boolean;
  allowedPackages: CheckoutPackageSelection[];
  channelUrl?: string;
  notes?: string;
  isActive: boolean;
  createdAt?: string;
  rejectedAt?: string;
  mainBalance?: number;
  pendingBalance?: number;
  completedTotal?: number;
  totalReferrals?: number;
}

export interface PromoCodeValidation {
  valid: boolean;
  error?: string;
  publisherId?: string;
  creatorName?: string;
  promoCode?: string;
  discountType?: PublisherValueType;
  discountValue?: number;
  originalAmount?: number;
  discountAmount?: number;
  finalAmount?: number;
  isLifetime?: boolean;
  validUntil?: string | null;
}

export interface PublisherSaleRecord {
  id: string;
  orderId?: string;
  studentName: string; // Publisher sees ONLY studentName
  studentUsername?: string; // Only returned inside Admin Audit reports
  packageTier: CheckoutPackageSelection | string;
  paymentMethod: 'bank' | 'qr' | 'payhere' | string;
  originalAmount: number;
  discountAmount: number;
  paidAmount: number;
  payhereFeePercent: number;
  payhereFeeAmount: number;
  serviceFeeType?: PublisherValueType | string;
  serviceFeeValue?: number;
  serviceFeeAmount?: number;
  transactionFeeType?: PublisherValueType | string;
  transactionFeeValue?: number;
  transactionFeeAmount?: number;
  netAmount: number;
  commissionType: PublisherValueType | string;
  commissionValue: number;
  commissionAmount: number;
  withdrawalId?: string | null;
  earnedAt: string;
}

export interface PublisherWithdrawal {
  id: string;
  publisherId: string;
  publisherName?: string;
  publisherEmail?: string;
  publisherWhatsapp?: string;
  promoCode?: string;
  amount: number;
  commissionsCount: number;
  status: PublisherWithdrawalStatus;
  bankName: string;
  bankBranch: string;
  bankAccountHolder: string;
  bankAccountNumber: string;
  bankReference?: string | null;
  adminNote?: string | null;
  requestedAt: string;
  acceptedAt?: string | null;
  checkingAt?: string | null;
  pendingBankAt?: string | null;
  completedAt?: string | null;
  updatedByAdmin?: string | null;
  commissions?: PublisherSaleRecord[];
}

export interface PublisherNotification {
  id: string;
  withdrawalId?: string | null;
  statusStep: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface PublisherDashboardPayload {
  publisher: PublisherProfile;
  balances: {
    mainBalance: number;
    pendingBalance: number;
    completedTotal: number;
    thisMonthEarned: number;
    totalReferrals: number;
  };
  sales: PublisherSaleRecord[];
  withdrawals: PublisherWithdrawal[];
  notifications: PublisherNotification[];
}

export interface PayHerePaymentLink {
  id: string;
  packageTier: CheckoutPackageSelection;
  title: string;
  amount: number;
  payhereUrl: string;
  payId?: string;
  description?: string;
  isActive: boolean;
  sortOrder: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface PayHereNotificationRecord {
  id: string;
  merchantId?: string;
  orderId: string;
  paymentId?: string;
  payhereAmount?: number;
  payhereCurrency?: string;
  statusCode?: number;
  statusMessage?: string;
  method?: string;
  md5sig?: string;
  md5sigVerified: boolean;
  custom1?: string;
  custom2?: string;
  receivedAt: string;
}

export interface BankAccount {
  id: string;
  bankName: string;
  accountName: string;
  accountNumber: string;
  branch: string;
  logoUrl: string;
  qrCodeUrl: string;
  isActive: boolean;
  createdAt?: string;
}

export interface PaymentQrMethod {
  id: string;
  title: string;
  merchantName?: string;
  qrCodeUrl: string;
  isActive: boolean;
  createdAt?: string;
}

export interface BankSettings {
  bankName: string;
  accountName: string;
  accountNumber: string;
  branch: string;
  qrCodeUrl: string;
  whatsappAdminNumber: string;
  supportPhone: string;
}

export interface BookResource {
  id: string;
  title: string;
  koreanTitle: string;
  descriptionSinhala: string;
  coverImage: string;
  chaptersCount: number;
  fileSize: string;
  downloadUrl: string;
  chapters: { number: number; titleSinhala: string; titleKorean: string }[];
}

export interface AudioTrack {
  id: string;
  trackNumber: number;
  chapter: number;
  title: string;
  duration: string;
  audioUrl: string;
  koreanTopic: string;
}

export const STUDY_RESOURCE_CATEGORIES = [
  'පෙළපොත් (Standard Textbooks)',
  'ශ්‍රව්‍ය පුහුණු (Listening & Audio)',
  'ව්‍යාකරණ සහ වචන (Grammar & Vocabulary)',
  'විභාග ප්‍රශ්න පත්‍ර (Past & Model Papers)',
  'වැඩබිම් සහ වෙනත් (Workplace & Other)',
] as const;

export interface StudyResource {
  id: string;
  title: string;
  koreanTitle?: string;
  descriptionSinhala?: string;
  category?: string;
  pdfUrl: string;
  fileSize?: string;
  audioTitle?: string;
  audioUrl?: string;
  audioDuration?: string;
  showOnHomepage: boolean;
  allowedTiers: PackageTier[];
  isActive: boolean;
  chapters?: { number: number; titleSinhala: string; titleKorean: string }[];
  dateAdded: string;
}

export function inferStudyResourceCategory(res: Pick<StudyResource, 'category' | 'title' | 'koreanTitle' | 'descriptionSinhala'>): string {
  if (res.category && res.category.trim()) {
    return res.category.trim();
  }
  const text = `${res.title || ''} ${res.koreanTitle || ''} ${res.descriptionSinhala || ''}`.toLowerCase();
  if (/표준교재|textbook|පෙළපොත|eps[-\s]*topik\s*book/.test(text)) {
    return 'පෙළපොත් (Standard Textbooks)';
  }
  if (/ප්‍රශ්න|paper|mock|ubt|omr|exam|විභාග|기출|모의고사/.test(text)) {
    return 'විභාග ප්‍රශ්න පත්‍ර (Past & Model Papers)';
  }
  if (/ව්‍යාකරණ|grammar|වචන|vocab|dictionary|ශබ්දකෝෂ|문법|어휘|단어/.test(text)) {
    return 'ව්‍යාකරණ සහ වචන (Grammar & Vocabulary)';
  }
  if (/listening|ශ්‍රවණ|듣기|audio\s*pack/.test(text) && !/book|පෙළපොත|표준교재/.test(text)) {
    return 'ශ්‍රව්‍ය පුහුණු (Listening & Audio)';
  }
  if (/book|පොත/.test(text)) {
    return 'පෙළපොත් (Standard Textbooks)';
  }
  return 'වැඩබිම් සහ වෙනත් (Workplace & Other)';
}

export interface VideoPackage {
  id: string;
  title: string;
  koreanTitle?: string;
  descriptionSinhala?: string;
  videoSourceUrl: string; // Google Drive Folder URL, ZIP URL, Single Video URL, or YouTube URL
  totalLessons?: number;
  allowedTiers: PackageTier[]; // Only students on selected tiers see this package
  isActive: boolean;
  dateAdded: string;
}

export interface StudentReview {
  id: string;
  studentName: string;
  district?: string;
  koreanStatus?: string; // e.g. 'EPS-TOPIK 2025 සමත් (185/200)', 'දකුණු කොරියාවේ සේවය කරයි', 'UBT 90+ Marks'
  rating: number; // 1 - 5
  description: string;
  date: string;
  isVerified: boolean;
  isVisible: boolean;
  avatarUrl?: string;
  studentId?: string;
  studentUsername?: string;
  packageTier?: PackageTier;
  approvalStatus?: 'pending' | 'approved' | 'rejected';
  notifiedAccepted?: boolean;
  submittedAt?: string;
  reviewedAt?: string;
}

export interface BannerAd {
  id: string;
  title: string;
  subtitle?: string;
  imageUrl: string; // Google Drive link or direct URL
  targetUrl?: string;
  badgeText?: string;
  isActive: boolean;
  order: number;
}

export interface PopupAd {
  id: string;
  title: string;
  description: string;
  imageUrl?: string; // Google Drive link or direct URL
  ctaText?: string;
  ctaUrl?: string;
  delaySeconds: number; // seconds after landing
  targetPlacement: 'home' | 'dashboard' | 'all';
  isActive: boolean;
}

export interface NotificationAd {
  id: string;
  title: string;
  message: string;
  imageUrl?: string;
  actionText?: string;
  actionUrl?: string;
  targetPlacement: 'home' | 'dashboard' | 'all';
  type: 'info' | 'success' | 'warning' | 'urgent';
  isActive: boolean;
}

export type SupportChatMessageStatus = 'sent' | 'delivered' | 'read';
export type SupportChatSessionStatus = 'active' | 'ended';

export interface SupportChatMessage {
  id: string;
  sessionId: string;
  senderRole: 'student' | 'admin';
  senderId: string;
  senderName: string;
  message: string;
  attachmentName?: string;
  attachmentType?: string;
  attachmentData?: string;
  status: SupportChatMessageStatus;
  createdAt: string;
  deliveredAt?: string;
  readAt?: string;
}

export interface SupportChatSession {
  id: string;
  studentId: string;
  studentName: string;
  studentUsername: string;
  studentEmail?: string;
  studentWhatsapp?: string;
  studentPackageTier: PackageTier;
  hasVideoPackageAccess?: boolean;
  status: SupportChatSessionStatus;
  startedAt: string;
  endedAt?: string;
  endedBy?: 'admin' | 'student';
  studentOnline: boolean;
  studentLastSeenAt: string;
  adminOnline: boolean;
  adminLastSeenAt: string;
  unreadForAdmin: number;
  unreadForStudent: number;
  lastMessageText?: string;
  lastMessageAt?: string;
}

export interface SupportChatFeedback {
  id: string;
  sessionId: string;
  studentId: string;
  studentName: string;
  studentUsername: string;
  studentPackageTier: PackageTier;
  rating: number | null;
  feedbackText?: string;
  skipped: boolean;
  createdAt: string;
}

export interface SupportTicket {
  id: string;
  studentId?: string;
  studentUsername?: string;
  fullName: string;
  nic: string;
  whatsapp: string;
  email: string;
  title: string;
  description: string;
  attachmentName?: string;
  attachmentType?: string;
  attachmentData?: string;
  packageTier: PackageTier;
  status: 'open' | 'ended';
  createdAt: string;
}

export type PublisherChatSenderRole = 'publisher' | 'admin';

export interface PublisherChatMessage {
  id: string;
  sessionId: string;
  senderRole: PublisherChatSenderRole;
  senderName: string;
  message: string;
  attachmentName?: string;
  attachmentType?: string;
  attachmentData?: string;
  isRead: boolean;
  createdAt: string;
  readAt?: string | null;
}

export interface PublisherChatSession {
  id: string;
  publisherId?: string | null;
  chatToken?: string;
  publisherName: string;
  publisherEmail: string;
  publisherWhatsapp?: string;
  promoCode?: string;
  isApprovedPublisher: boolean;
  status: 'active' | 'ended';
  unreadForAdmin: number;
  unreadForPublisher: number;
  lastMessageText?: string;
  lastMessageAt?: string;
  createdAt: string;
  updatedAt?: string;
  publisherDetails?: PublisherProfile | null;
}

// ==================== LECTURER (TEACHER) PORTAL & VIDEO MARKETPLACE ====================

export type LecturerValueType = 'percentage' | 'fixed';
export type LecturerApprovalStatus = 'pending' | 'approved' | 'rejected';
export type LecturerWithdrawalStatus =
  | 'requested'
  | 'accepted'
  | 'checking'
  | 'pending_bank'
  | 'completed';

export type LecturerCourseType = 'class' | 'study_pack';
export type LecturerPurchaseScope =
  | 'year_package'
  | 'full_package'
  | 'module_package'
  | 'single_lesson';

export interface LecturerProfile {
  id: string;
  fullName: string;
  photoUrl?: string;
  coverBannerUrl?: string;
  qualification?: string;
  subject?: string;
  batchYear?: string;
  nicNumber?: string;
  whatsapp: string;
  email: string;
  bio?: string;
  bankName: string;
  bankBranch: string;
  bankAccountHolder: string;
  bankAccountNumber: string;
  commissionPercent: number; // e.g., 70 means Lecturer gets 70% of net after gateway fee
  fullYearPackageEnabled?: boolean;
  fullYearPackageTitle?: string;
  fullYearPackagePrice?: number;
  fullYearPackageValidityDays?: number; // -1 = Unlimited/Lifetime, >0 = N days from purchase/approval
  fullYearPackagePayhereUrl?: string;
  fullYearPackagePayhereCode?: string;
  isActive: boolean;
  isPublished?: boolean; // Admin controls Public vs Hidden while adding packages/lessons
  approvalStatus: LecturerApprovalStatus;
  termsAccepted?: boolean;
  privacyAccepted?: boolean;
  termsAcceptedAt?: string;
  approvalNote?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface LecturerCourseModule {
  id: string;
  courseId: string;
  moduleNumber: number;
  title: string;
  description?: string;
  price?: number; // Optional individual Main Lesson / Unit price in LKR
  isFree?: boolean; // Admin can mark an entire Main Unit / Module as FREE
  validityDays?: number; // -1 = Unlimited/Lifetime, 0 = Inherit Course validity, >0 = N days
  payhereUrl?: string;
  payhereCode?: string;
  isActive: boolean;
}

export interface LecturerLessonItem {
  id: string;
  courseId: string;
  moduleId?: string; // Parent Main Lesson / Unit ID inside the course package
  lessonNumber: number;
  title: string;
  description?: string;
  youtubeUrl: string;
  price: number; // Individual lesson purchase price in LKR
  durationText?: string;
  lessonType?: 'video' | 'tute';
  validityDays?: number; // -1 = Unlimited/Lifetime, 0 = Inherit Course validity, >0 = N days
  payhereUrl?: string;
  payhereCode?: string;
  isFreePreview?: boolean;
  isActive: boolean;
}

export interface LecturerCoursePackage {
  id: string;
  lecturerId: string;
  title: string;
  koreanTitle?: string;
  descriptionSinhala: string;
  thumbnailUrl?: string;
  courseType?: LecturerCourseType;
  batchYear?: string;
  subject?: string;
  packagePrice: number; // Full course package price in LKR
  isFree?: boolean; // Admin can mark entire Course Package as FREE
  validityDays?: number; // -1 = Unlimited/Lifetime, >0 = N days from purchase/approval
  youtubePlaylistUrl?: string;
  payhereUrl?: string;
  payhereCode?: string;
  allowSingleLessonPurchase: boolean;
  isActive: boolean;
  modules?: LecturerCourseModule[];
  lessons: LecturerLessonItem[];
  createdAt: string;
  updatedAt?: string;
}

export interface LecturerLessonProgressRecord {
  lessonId: string;
  courseId: string;
  watched: boolean;
  watchedSeconds: number;
  durationSeconds: number;
  lastPositionSeconds: number;
  completedAt?: string;
  updatedAt: string;
}

export interface LecturerVideoCartItem {
  key: string; // e.g., year:<lecturerId> | course:<courseId> | module:<moduleId> | lesson:<lessonId>
  lecturerId: string;
  lecturerName: string;
  courseId?: string;
  courseTitle: string;
  moduleId?: string;
  moduleTitle?: string;
  lessonId?: string;
  lessonTitle?: string;
  scope: LecturerPurchaseScope;
  price: number;
  validityDays: number;
  payhereRaw?: string;
  thumbnailUrl?: string;
  addedAt: string;
}

export interface LecturerSaleRecord {
  id: string;
  orderId: string;
  cartBatchId?: string;
  lecturerId: string;
  courseId?: string;
  courseTitle: string;
  moduleId?: string;
  moduleTitle?: string;
  lessonId?: string;
  lessonTitle?: string;
  batchYear?: string;
  purchaseScope: LecturerPurchaseScope;
  validityDays?: number; // -1 = Lifetime/Unlimited, >0 = N days
  accessExpiresAt?: string | null;
  studentUserId?: string;
  studentName: string;
  studentWhatsapp?: string;
  studentEmail?: string;
  paymentMethod: 'payhere' | 'bank' | 'qr';
  grossAmount: number;
  payhereFeePercent: number;
  payhereFeeAmount: number;
  netAfterGateway: number;
  commissionPercent: number;
  lecturerEarningAmount: number;
  status: 'pending' | 'approved' | 'rejected';
  withdrawalId?: string | null;
  slipUrl?: string;
  transactionId?: string;
  purchasedAt: string;
  approvedAt?: string;
}

export interface LecturerPayoutSettings {
  payhereFeePercent: number; // Default 4%
  serviceFeeType: LecturerValueType; // 'fixed' | 'percentage'
  serviceFeeValue: number;
  taxType: LecturerValueType; // 'fixed' | 'percentage'
  taxValue: number;
  updatedAt: string;
}

export interface LecturerWithdrawal {
  id: string;
  lecturerId: string;
  lecturerName?: string;
  lecturerEmail?: string;
  lecturerWhatsapp?: string;
  grossAmount: number;
  serviceFeeAmount: number;
  taxAmount: number;
  netPayoutAmount: number;
  salesCount: number;
  status: LecturerWithdrawalStatus;
  bankName: string;
  bankBranch: string;
  bankAccountHolder: string;
  bankAccountNumber: string;
  bankReference?: string | null;
  adminNote?: string | null;
  requestedAt: string;
  acceptedAt?: string | null;
  checkingAt?: string | null;
  pendingBankAt?: string | null;
  completedAt?: string | null;
}

export interface LecturerNotification {
  id: string;
  lecturerId: string;
  withdrawalId?: string | null;
  statusStep: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface LecturerDashboardPayload {
  lecturer: LecturerProfile;
  payoutSettings: LecturerPayoutSettings;
  balances: {
    mainBalance: number;
    pendingBalance: number;
    completedTotal: number;
    thisMonthEarned: number;
    totalSalesCount: number;
    projectedServiceFee: number;
    projectedTaxFee: number;
    projectedNetPayout: number;
  };
  courses: LecturerCoursePackage[];
  sales: LecturerSaleRecord[];
  withdrawals: LecturerWithdrawal[];
  notifications: LecturerNotification[];
}

export interface PaymentMethodsVisibility {
  payhere: boolean;
  bank: boolean;
  qr: boolean;
}
