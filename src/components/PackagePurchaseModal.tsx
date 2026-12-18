import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  CheckoutPackageSelection,
  LecturerVideoCartItem,
  PackageTier,
  PromoCodeValidation,
  VIDEO_COURSE_PRICES,
} from '../types';
import {
  ArrowLeft,
  ArrowRight,
  Building,
  Calendar,
  CheckCircle2,
  Copy,
  CreditCard,
  Eye,
  EyeOff,
  FileText,
  Film,
  GraduationCap,
  Loader2,
  Lock,
  LogIn,
  QrCode,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Tag,
  Trash2,
  Upload,
  UserCheck,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { sanitizeMobileAuthInput, sanitizeMobilePasswordInput } from '../utils/persistentSession';
import {
  PENDING_PAYHERE_SESSION_KEY,
  PendingPayHereCheckoutContext,
  setPendingPayHereIntentCookie,
} from '../utils/payhereUtils';
import {
  evaluateTargetPlanEligibility,
  getPackageExpiryStatus,
} from '../utils/packageValidity';

const ENGLISH_PLAN_META: Record<
  CheckoutPackageSelection | 'free',
  {
    name: string;
    shortName: string;
    duration: string;
    description: string;
    defaultPrice: number;
    defaultRegularPrice: number;
    features: string[];
  }
> = {
  free: {
    name: 'Free Starter Plan',
    shortName: 'Free',
    duration: 'Free Plan',
    description: 'Starter access with daily basic practice.',
    defaultPrice: 0,
    defaultRegularPrice: 0,
    features: ['5 Daily Questions', '1 Daily UBT Exam', '50 Dictionary Searches'],
  },
  silver: {
    name: 'Silver Package',
    shortName: 'Silver',
    duration: '1 Month (30 Days)',
    description: 'Structured 30-day UBT practice & beginner lessons.',
    defaultPrice: 1500,
    defaultRegularPrice: 2000,
    features: ['20 Daily Questions', '2 Daily UBT Exams', '100 Dictionary Searches', 'Unlimited Beginner Lessons'],
  },
  gold: {
    name: 'Gold Package',
    shortName: 'Gold',
    duration: '6 Months (180 Days)',
    description: '6-month exam mastery with unlimited audio & dictionary.',
    defaultPrice: 4500,
    defaultRegularPrice: 6000,
    features: ['50 Daily Questions', '3 Daily UBT Exams', 'Unlimited Dictionary & Audio', 'Past Papers & OMR'],
  },
  premium: {
    name: 'Premium Package',
    shortName: 'Premium',
    duration: '2 Years (730 Days)',
    description: 'Full unlimited access to all UBT exams, questions & resources for 2 years.',
    defaultPrice: 6000,
    defaultRegularPrice: 8500,
    features: ['Unlimited Daily Questions', 'Unlimited UBT Exams', 'Unlimited Dictionary & Audio', 'Full Books & Resources'],
  },
  video_course: {
    name: 'Complete Video Course Add-on',
    shortName: 'Video Add-on',
    duration: '2 Years (730 Days)',
    description: 'Complete EPS-TOPIK Textbook 1 & 2 video curriculum.',
    defaultPrice: 5500,
    defaultRegularPrice: 5500,
    features: ['Complete HD Video Lessons', 'Grammar & Vocabulary in Sinhala', 'Runs Alongside Any Plan', 'Mobile & Desktop Access'],
  },
};

const getSafeBankLogoUrl = (raw?: string): string | null => {
  const val = String(raw || '').trim();
  if (!val) return null;
  if (val.startsWith('/') && !val.startsWith('//')) return val;
  if (/^data:image\/(?:png|jpe?g|webp|gif|svg\+xml);base64,/i.test(val)) return val;
  try {
    const parsed = new URL(val);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
};

export const PackagePurchaseModal: React.FC = () => {
  const {
    activeView,
    setActiveView,
    selectedCheckoutPackage,
    setSelectedCheckoutPackage,
    checkoutMode,
    setCheckoutMode,
    directCheckoutItems,
    setDirectCheckoutItems,
    lecturerVideoCart,
    removeFromLecturerVideoCart,
    clearLecturerVideoCart,
    submitLecturerCourseOrder,
    submitLecturerVideoCartOrders,
    bankSettings,
    bankAccounts,
    paymentQrMethods,
    paymentMethodsVisibility,
    packages,
    currentUser,
    login,
    registerStudent,
    submitPaymentOrder,
    validatePromoCode,
    setNotification,
  } = useApp();

  const isLoggedInStudent = currentUser?.role === 'student';

  // Confirmation view after manual Bank/QR submission
  const [orderSubmitted, setOrderSubmitted] = useState(false);
  const [submittedSummaryTitle, setSubmittedSummaryTitle] = useState('');

  // Guest Account Mode
  const [accountMode, setAccountMode] = useState<'new' | 'existing'>('new');
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  // Guest Registration Details
  const [fullName, setFullName] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [email, setEmail] = useState('');
  const [nic, setNic] = useState('');
  const [city, setCity] = useState('');

  // Promo Code State (Silver / Gold / Premium ONLY)
  const [promoCodeInput, setPromoCodeInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<PromoCodeValidation | null>(null);
  const [isApplyingPromo, setIsApplyingPromo] = useState(false);
  const [promoError, setPromoError] = useState('');

  // Available Payment Methods (PayHere Default)
  const availablePaymentMethods = useMemo(() => {
    const methods: Array<'payhere' | 'bank' | 'qr'> = [];
    if (paymentMethodsVisibility.payhere) methods.push('payhere');
    if (paymentMethodsVisibility.bank) methods.push('bank');
    if (paymentMethodsVisibility.qr) methods.push('qr');
    return methods.length > 0 ? methods : (['payhere'] as Array<'payhere' | 'bank' | 'qr'>);
  }, [paymentMethodsVisibility]);

  const defaultVisibleMethod = availablePaymentMethods[0] || 'payhere';
  const [paymentMethod, setPaymentMethod] = useState<'payhere' | 'bank' | 'qr'>(defaultVisibleMethod);

  // Manual Bank/QR state
  const [transactionId, setTransactionId] = useState('');
  const [slipFile, setSlipFile] = useState<string | null>(null);
  const [slipRawFile, setSlipRawFile] = useState<File | null>(null);
  const [slipFileName, setSlipFileName] = useState<string | null>(null);
  const [isPdfSlip, setIsPdfSlip] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isPreparingPayHere, setIsPreparingPayHere] = useState(false);
  const [payhereCheckoutError, setPayhereCheckoutError] = useState('');
  const [copiedBankId, setCopiedBankId] = useState<string | null>(null);
  const [bannerImgFailed, setBannerImgFailed] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!paymentMethodsVisibility[paymentMethod]) {
      setPaymentMethod(defaultVisibleMethod);
    }
  }, [paymentMethodsVisibility, paymentMethod, defaultVisibleMethod]);

  const isTeacherCartMode = checkoutMode === 'lecturer_cart';
  const isUsingDirectItems = isTeacherCartMode && directCheckoutItems.length > 0;
  const activeTeacherItems: LecturerVideoCartItem[] = useMemo(
    () => (isUsingDirectItems ? directCheckoutItems : lecturerVideoCart),
    [isUsingDirectItems, directCheckoutItems, lecturerVideoCart]
  );

  const teacherCartTotal = useMemo(
    () => activeTeacherItems.reduce((sum, item) => sum + Math.max(0, Number(item.price || 0)), 0),
    [activeTeacherItems]
  );

  const studentCurrentTier: PackageTier = currentUser?.packageTier || 'free';
  const expiryStatus = useMemo(
    () => (isLoggedInStudent ? getPackageExpiryStatus(currentUser) : null),
    [isLoggedInStudent, currentUser]
  );

  // Auto-select highest eligible tier if student arrives on checkout with locked tier
  useEffect(() => {
    if (isLoggedInStudent && !isTeacherCartMode) {
      const elig = evaluateTargetPlanEligibility(currentUser, selectedCheckoutPackage);
      if (!elig.allowed) {
        if (evaluateTargetPlanEligibility(currentUser, 'premium').allowed) {
          setSelectedCheckoutPackage('premium');
        } else if (evaluateTargetPlanEligibility(currentUser, 'gold').allowed) {
          setSelectedCheckoutPackage('gold');
        }
      }
    }
  }, [isLoggedInStudent, isTeacherCartMode, currentUser, selectedCheckoutPackage, setSelectedCheckoutPackage]);

  // Reset transient checkout state & auto-apply ?promo= query param
  useEffect(() => {
    let cancelled = false;
    if (activeView === 'checkout') {
      setOrderSubmitted(false);
      setAccountMode('new');
      setLoginError('');
      setIsPreparingPayHere(false);
      setPayhereCheckoutError('');
      setPaymentMethod(defaultVisibleMethod);

      const promoEligible =
        checkoutMode === 'plan' &&
        (selectedCheckoutPackage === 'silver' ||
          selectedCheckoutPackage === 'gold' ||
          selectedCheckoutPackage === 'premium');

      if (!promoEligible) {
        setAppliedPromo(null);
        setPromoCodeInput('');
        setPromoError('');
      }

      try {
        const qp = promoEligible ? new URLSearchParams(window.location.search).get('promo') : null;
        const cleanedCode = qp ? qp.trim().toUpperCase() : '';
        if (cleanedCode && promoEligible) {
          setPromoCodeInput(cleanedCode);
          if (!appliedPromo?.valid || appliedPromo.promoCode !== cleanedCode) {
            const found = packages.find((p) => p.tier === selectedCheckoutPackage);
            const basePrice = found
              ? found.discountedPrice
              : ENGLISH_PLAN_META[selectedCheckoutPackage].defaultPrice;
            setIsApplyingPromo(true);
            setPromoError('');
            void validatePromoCode(cleanedCode, selectedCheckoutPackage, basePrice).then((res) => {
              if (cancelled) return;
              setIsApplyingPromo(false);
              if (res.valid) {
                setPromoCodeInput(res.promoCode || cleanedCode);
                setAppliedPromo(res);
              } else {
                setAppliedPromo(null);
                setPromoError(res.error || 'Invalid promo code.');
              }
            });
          }
        }
      } catch {}
    }
    return () => {
      cancelled = true;
    };
  }, [activeView]);

  const getPlanPricing = (tier: 'free' | CheckoutPackageSelection) => {
    const meta = ENGLISH_PLAN_META[tier];
    if (tier === 'video_course') {
      const price = isLoggedInStudent
        ? VIDEO_COURSE_PRICES[studentCurrentTier]
        : VIDEO_COURSE_PRICES.free;
      return {
        ...meta,
        price,
        regularPrice: VIDEO_COURSE_PRICES.free,
      };
    }
    const found = packages.find((p) => p.tier === tier);
    return {
      ...meta,
      price: found ? found.discountedPrice : meta.defaultPrice,
      regularPrice: found ? found.regularPrice : meta.defaultRegularPrice,
    };
  };

  const planCatalog: Record<CheckoutPackageSelection, ReturnType<typeof getPlanPricing>> = {
    silver: getPlanPricing('silver'),
    gold: getPlanPricing('gold'),
    premium: getPlanPricing('premium'),
    video_course: getPlanPricing('video_course'),
  };

  const activePlanInfo = planCatalog[selectedCheckoutPackage];
  const currentPlanEligibility = useMemo(
    () =>
      isTeacherCartMode
        ? null
        : evaluateTargetPlanEligibility(currentUser, selectedCheckoutPackage),
    [isTeacherCartMode, currentUser, selectedCheckoutPackage]
  );

  const isPromoEligible =
    !isTeacherCartMode &&
    (selectedCheckoutPackage === 'silver' ||
      selectedCheckoutPackage === 'gold' ||
      selectedCheckoutPackage === 'premium');

  const hasActivePromo = Boolean(isPromoEligible && appliedPromo?.valid && appliedPromo.promoCode);
  const originalPrice = isTeacherCartMode ? teacherCartTotal : activePlanInfo.price;
  const discountAmount = hasActivePromo ? Number(appliedPromo?.discountAmount ?? 0) : 0;
  const finalPayablePrice = isTeacherCartMode
    ? teacherCartTotal
    : hasActivePromo
    ? Math.max(0, Number(appliedPromo?.finalAmount ?? originalPrice))
    : originalPrice;

  const handleApplyPromoCode = async (overrideCode?: string, targetTier?: CheckoutPackageSelection) => {
    const code = (overrideCode ?? promoCodeInput).trim().toUpperCase();
    const pkgTier = targetTier ?? selectedCheckoutPackage;
    if (isTeacherCartMode || !['silver', 'gold', 'premium'].includes(pkgTier)) {
      setAppliedPromo(null);
      setPromoError('Promo codes apply only to Silver, Gold & Premium plans.');
      return;
    }
    const basePrice = planCatalog[pkgTier].price;
    if (!code) {
      setPromoError('Please enter a promo code.');
      setAppliedPromo(null);
      return;
    }
    setIsApplyingPromo(true);
    setPromoError('');
    const res = await validatePromoCode(code, pkgTier, basePrice);
    setIsApplyingPromo(false);
    if (!res.valid) {
      setAppliedPromo(null);
      setPromoError(res.error || 'Invalid or expired promo code.');
      return;
    }
    setPromoCodeInput(res.promoCode || code);
    setAppliedPromo(res);
    setNotification(
      `Promo code ${res.promoCode} applied! You saved LKR ${(res.discountAmount || 0).toLocaleString()}.`
    );
  };

  const handleRemovePromoCode = () => {
    setAppliedPromo(null);
    setPromoCodeInput('');
    setPromoError('');
  };

  const handlePackageSwitch = (tier: CheckoutPackageSelection) => {
    setSelectedCheckoutPackage(tier);
    setPayhereCheckoutError('');
    if (!['silver', 'gold', 'premium'].includes(tier)) {
      setAppliedPromo(null);
      setPromoCodeInput('');
      setPromoError('');
      return;
    }
    if (appliedPromo?.valid && appliedPromo.promoCode) {
      void handleApplyPromoCode(appliedPromo.promoCode, tier);
    }
  };

  const handleModeSwitch = (mode: 'plan' | 'lecturer_cart') => {
    setCheckoutMode(mode);
    setPayhereCheckoutError('');
    if (mode === 'lecturer_cart') {
      setAppliedPromo(null);
      setPromoError('');
    }
  };

  const handleRemoveTeacherItem = (key: string) => {
    if (isUsingDirectItems) {
      setDirectCheckoutItems(directCheckoutItems.filter((item) => item.key !== key));
    } else {
      removeFromLecturerVideoCart(key);
    }
  };

  const activeBanks = (bankAccounts || []).filter((b) => b.isActive);
  const displayBanks =
    activeBanks.length > 0
      ? activeBanks
      : bankSettings.accountNumber
      ? [
          {
            id: 'default',
            bankName: bankSettings.bankName,
            accountName: bankSettings.accountName,
            accountNumber: bankSettings.accountNumber,
            branch: bankSettings.branch,
            logoUrl: '',
            qrCodeUrl: bankSettings.qrCodeUrl,
            isActive: true,
          },
        ]
      : [];

  const activeStandaloneQrs = (paymentQrMethods || []).filter((q) => q.isActive && Boolean(q.qrCodeUrl));
  const legacyQrItems = displayBanks
    .filter((b) => Boolean(b.qrCodeUrl))
    .map((b) => ({
      id: `legacy_${b.id}`,
      title: b.bankName,
      merchantName: b.accountName,
      qrCodeUrl: b.qrCodeUrl,
      isActive: true,
    }));
  const displayQrMethods = activeStandaloneQrs.length > 0 ? activeStandaloneQrs : legacyQrItems;

  const focusGuestMissingField = (fieldId: string) => {
    try {
      const el = document.getElementById(fieldId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el.focus();
      }
    } catch {}
  };

  const handleQuickExistingLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    const cleanId = sanitizeMobileAuthInput(loginIdentifier);
    const cleanPw = sanitizeMobilePasswordInput(loginPassword);
    if (!cleanId || !cleanPw) {
      setLoginError('Please enter your Username and Password.');
      return;
    }

    setIsLoggingIn(true);
    const res = await login(cleanId, cleanPw, { skipRedirect: true });
    setIsLoggingIn(false);

    if (!res.success) {
      setLoginError(res.error || 'Invalid Username or Password.');
      return;
    }
    setLoginPassword('');
  };

  const ensureStudentAccountForTeacherPurchase = async (): Promise<{
    ok: boolean;
    error?: string;
    name: string;
    whatsapp: string;
    email: string;
    nic: string;
  }> => {
    if (isLoggedInStudent && currentUser) {
      return {
        ok: true,
        name: currentUser.name,
        whatsapp: currentUser.whatsapp,
        email: currentUser.email || `${currentUser.whatsapp.replace(/\D/g, '')}@epssrilanka.lk`,
        nic: currentUser.username || '',
      };
    }

    if (accountMode === 'existing') {
      return {
        ok: false,
        error: 'Please log in to your student account first to complete this teacher course purchase.',
        name: '',
        whatsapp: '',
        email: '',
        nic: '',
      };
    }

    const cleanName = fullName.trim();
    const cleanWa = whatsapp.trim();
    const cleanNic = nic.trim();
    const cleanEmail = email.trim() || `${cleanWa.replace(/\D/g, '')}@epssrilanka.lk`;

    if (!cleanName || !cleanWa) {
      focusGuestMissingField(!cleanName ? 'pkg-reg-fullname' : 'pkg-reg-whatsapp');
      return {
        ok: false,
        error: 'Please enter your Full Name and WhatsApp Number.',
        name: '',
        whatsapp: '',
        email: '',
        nic: '',
      };
    }

    const resolvedNic = cleanNic || cleanWa.replace(/\D/g, '');
    const regRes = await registerStudent({
      name: cleanName,
      nic: resolvedNic,
      whatsapp: cleanWa,
      email: cleanEmail,
      password: cleanWa,
      skipRedirect: true,
    });

    if (!regRes.success) {
      return {
        ok: false,
        error:
          regRes.error ||
          'Account already exists or details invalid. Try logging in under Existing Account.',
        name: '',
        whatsapp: '',
        email: '',
        nic: '',
      };
    }

    return {
      ok: true,
      name: cleanName,
      whatsapp: cleanWa,
      email: cleanEmail,
      nic: resolvedNic,
    };
  };

  const handleCursorSpotlightMove = (e: React.MouseEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    e.currentTarget.style.setProperty('--mx', `${x}px`);
    e.currentTarget.style.setProperty('--my', `${y}px`);
  };

  const handlePayHerePayNow = async () => {
    if (isPreparingPayHere) return;
    setPayhereCheckoutError('');

    if (!isTeacherCartMode && currentPlanEligibility && !currentPlanEligibility.allowed) {
      setPayhereCheckoutError(currentPlanEligibility.messageEn);
      return;
    }

    if (isTeacherCartMode && activeTeacherItems.length === 0) {
      setPayhereCheckoutError('Your Teacher Video Cart is empty. Select a course or lesson first.');
      return;
    }

    if (!isTeacherCartMode && !isLoggedInStudent && accountMode === 'existing') {
      setPayhereCheckoutError('Please sign in to your existing account first.');
      return;
    }

    setIsPreparingPayHere(true);

    try {
      let effectiveName = isLoggedInStudent ? currentUser.name : fullName.trim();
      let effectiveWhatsapp = isLoggedInStudent ? currentUser.whatsapp : whatsapp.trim();
      let effectiveEmail = isLoggedInStudent
        ? currentUser.email || `${currentUser.whatsapp.replace(/\D/g, '')}@epssrilanka.lk`
        : email.trim() || `${whatsapp.replace(/\D/g, '')}@epssrilanka.lk`;
      let effectiveNic = isLoggedInStudent ? currentUser.username || '' : nic.trim();

      if (!effectiveName || !effectiveWhatsapp) {
        setIsPreparingPayHere(false);
        setPayhereCheckoutError('Please fill in your Full Name and WhatsApp Number before proceeding.');
        if (!isLoggedInStudent) {
          focusGuestMissingField(!effectiveName ? 'pkg-reg-fullname' : 'pkg-reg-whatsapp');
        }
        return;
      }

      const intentToken = `phi_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      let checkoutPackageTier: string = selectedCheckoutPackage;
      let teacherOrderRefId: string | undefined;
      let teacherItemLabel: string | undefined;

      if (isTeacherCartMode) {
        const stuReady = await ensureStudentAccountForTeacherPurchase();
        if (!stuReady.ok) {
          setIsPreparingPayHere(false);
          setPayhereCheckoutError(stuReady.error || 'Unable to verify student account.');
          return;
        }
        effectiveName = stuReady.name;
        effectiveWhatsapp = stuReady.whatsapp;
        effectiveEmail = stuReady.email;
        effectiveNic = stuReady.nic;

        if (activeTeacherItems.length === 1) {
          const single = activeTeacherItems[0];
          const res = await submitLecturerCourseOrder({
            lecturerId: single.lecturerId,
            courseId: single.courseId,
            moduleId: single.moduleId,
            lessonId: single.lessonId,
            purchaseScope: single.scope,
            studentName: effectiveName,
            studentWhatsapp: effectiveWhatsapp,
            studentEmail: effectiveEmail,
            paymentMethod: 'payhere',
            transactionId: intentToken,
          });
          if (!res.success || !res.sale) {
            setIsPreparingPayHere(false);
            setPayhereCheckoutError(res.error || 'Could not initialize teacher course order.');
            return;
          }
          teacherOrderRefId = res.sale.orderId;
          teacherItemLabel = single.lessonTitle || single.moduleTitle || single.courseTitle;
        } else {
          const res = await submitLecturerVideoCartOrders({
            items: activeTeacherItems,
            studentName: effectiveName,
            studentWhatsapp: effectiveWhatsapp,
            studentEmail: effectiveEmail,
            paymentMethod: 'payhere',
            transactionId: intentToken,
          });
          if (!res.success || !res.cartBatchId) {
            setIsPreparingPayHere(false);
            setPayhereCheckoutError(res.error || 'Could not initialize video cart checkout.');
            return;
          }
          teacherOrderRefId = res.cartBatchId;
          teacherItemLabel = `${activeTeacherItems.length} Teacher Video Items`;
        }

        if (!isUsingDirectItems) {
          clearLecturerVideoCart();
        } else {
          setDirectCheckoutItems([]);
        }
        checkoutPackageTier = 'lecturer_course';
      }

      const sessionRes = await fetch('/api/payhere/create-checkout-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          intentToken,
          packageTier: checkoutPackageTier,
          orderId: teacherOrderRefId,
          amount: finalPayablePrice,
          itemLabel: teacherItemLabel,
          studentUserId: isLoggedInStudent ? currentUser?.id : undefined,
          promoCode: !isTeacherCartMode && hasActivePromo ? appliedPromo?.promoCode : undefined,
          fullName: effectiveName,
          whatsapp: effectiveWhatsapp,
          email: effectiveEmail,
          nic: effectiveNic || undefined,
          city: isLoggedInStudent ? undefined : city.trim() || 'Colombo',
          origin: window.location.origin,
        }),
      });

      const sessionData = (await sessionRes.json().catch(() => ({}))) as {
        ok?: boolean;
        mode?: string;
        environment?: string;
        domainAuthorized?: boolean;
        registeredDomain?: string;
        checkoutUrl?: string;
        orderId?: string;
        finalAmount?: number;
        originalAmount?: number;
        discountAmount?: number;
        promoCode?: string;
        fields?: Record<string, string>;
        error?: string;
      };

      if (!sessionRes.ok || !sessionData.ok) {
        setIsPreparingPayHere(false);
        setPayhereCheckoutError(
          sessionData.error || 'Unable to start PayHere checkout. Please verify your details and try again.'
        );
        return;
      }

      if (sessionData.mode !== 'checkout_form' || !sessionData.checkoutUrl || !sessionData.fields) {
        setIsPreparingPayHere(false);
        setPayhereCheckoutError(
          'PayHere Merchant ID and Merchant Secret are not configured on the server.'
        );
        return;
      }

      if (sessionData.environment === 'live' && sessionData.domainAuthorized === false) {
        setIsPreparingPayHere(false);
        setPayhereCheckoutError(
          `Live PayHere payments are authorized only on https://${sessionData.registeredDomain || 'epssrilanka.lk'}.`
        );
        return;
      }

      const verifiedAmount = Number(sessionData.finalAmount ?? finalPayablePrice);

      try {
        const pendingContext: PendingPayHereCheckoutContext = {
          intentToken,
          packageTier: (isTeacherCartMode ? 'video_course' : selectedCheckoutPackage) as CheckoutPackageSelection,
          packageName: isTeacherCartMode
            ? teacherItemLabel || 'Teacher Video Courses'
            : activePlanInfo.name,
          amount: verifiedAmount,
          originalAmount: hasActivePromo ? Number(sessionData.originalAmount ?? originalPrice) : undefined,
          discountAmount: hasActivePromo ? Number(sessionData.discountAmount ?? discountAmount) : undefined,
          promoCode: sessionData.promoCode || (hasActivePromo ? appliedPromo?.promoCode : undefined),
          linkId: 'payhere_integrations_api',
          linkTitle: `PayHere Checkout (${isTeacherCartMode ? 'Teacher Video Courses' : activePlanInfo.name})`,
          fullName: effectiveName,
          whatsapp: effectiveWhatsapp,
          email: effectiveEmail,
          nic: effectiveNic || undefined,
          city: isLoggedInStudent ? undefined : city.trim() || undefined,
          startedAt: new Date().toISOString(),
        };
        window.sessionStorage.setItem(PENDING_PAYHERE_SESSION_KEY, JSON.stringify(pendingContext));
        setPendingPayHereIntentCookie(intentToken);
      } catch {}

      let inIframe = false;
      try {
        inIframe = window.self !== window.top;
      } catch {
        inIframe = true;
      }

      const form = document.createElement('form');
      form.method = 'POST';
      form.action = sessionData.checkoutUrl;
      form.target = inIframe ? '_blank' : '_self';
      form.acceptCharset = 'UTF-8';
      form.style.display = 'none';
      Object.entries(sessionData.fields).forEach(([k, v]) => {
        const input = document.createElement('input');
        input.type = 'hidden';
        input.name = k;
        input.value = String(v);
        form.appendChild(input);
      });
      document.body.appendChild(form);
      form.submit();
      window.setTimeout(() => {
        try {
          document.body.removeChild(form);
        } catch {}
      }, 1500);

      setIsPreparingPayHere(false);
    } catch {
      setIsPreparingPayHere(false);
      setPayhereCheckoutError('Network error while connecting to PayHere. Please try again.');
    }
  };

  const handleCopyAccount = (bankId: string, accountNumber: string) => {
    navigator.clipboard.writeText(accountNumber);
    setCopiedBankId(bankId);
    setTimeout(() => setCopiedBankId((prev) => (prev === bankId ? null : prev)), 2000);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setNotification('File size must be under 10 MB.');
      return;
    }

    setSlipRawFile(file);
    setSlipFileName(file.name);

    if (file.type.startsWith('image/')) {
      setIsPdfSlip(false);
      const reader = new FileReader();
      reader.onload = (event) => {
        const rawDataUrl = event.target?.result as string;
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          let width = img.width;
          let height = img.height;
          const maxDimension = 900;
          if (width > maxDimension || height > maxDimension) {
            if (width > height) {
              height = Math.round((height * maxDimension) / width);
              width = maxDimension;
            } else {
              width = Math.round((width * maxDimension) / height);
              height = maxDimension;
            }
          }
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0, width, height);
            setSlipFile(canvas.toDataURL('image/jpeg', 0.72));
          } else {
            setSlipFile(rawDataUrl);
          }
        };
        img.onerror = () => setSlipFile(rawDataUrl);
        img.src = rawDataUrl;
      };
      reader.readAsDataURL(file);
    } else if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
      setIsPdfSlip(true);
      const reader = new FileReader();
      reader.onload = (event) => setSlipFile((event.target?.result as string) || null);
      reader.readAsDataURL(file);
    } else {
      setSlipRawFile(null);
      setSlipFileName(null);
      setSlipFile(null);
      setNotification('Please select a JPG, PNG, or PDF file.');
    }
  };

  const handleSubmitManualOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setPayhereCheckoutError('');

    if (!isTeacherCartMode && currentPlanEligibility && !currentPlanEligibility.allowed) {
      setNotification(currentPlanEligibility.messageEn);
      return;
    }

    if (isTeacherCartMode && activeTeacherItems.length === 0) {
      setNotification('Your Teacher Video Cart is empty.');
      return;
    }

    if (!isLoggedInStudent && (!fullName.trim() || !whatsapp.trim())) {
      setNotification('Please enter your Full Name and WhatsApp Number.');
      focusGuestMissingField(!fullName.trim() ? 'pkg-reg-fullname' : 'pkg-reg-whatsapp');
      return;
    }

    if (!transactionId.trim()) {
      setNotification('Please enter your Transaction ID or Reference Number.');
      return;
    }
    if (!slipRawFile && !slipFile) {
      setNotification('Please upload your payment slip or receipt.');
      return;
    }

    setIsSubmitting(true);

    if (isTeacherCartMode) {
      const stuReady = await ensureStudentAccountForTeacherPurchase();
      if (!stuReady.ok) {
        setIsSubmitting(false);
        setNotification(stuReady.error || 'Account verification failed.');
        return;
      }

      if (activeTeacherItems.length === 1) {
        const single = activeTeacherItems[0];
        const res = await submitLecturerCourseOrder({
          lecturerId: single.lecturerId,
          courseId: single.courseId,
          moduleId: single.moduleId,
          lessonId: single.lessonId,
          purchaseScope: single.scope,
          studentName: stuReady.name,
          studentWhatsapp: stuReady.whatsapp,
          studentEmail: stuReady.email,
          paymentMethod,
          transactionId: transactionId.trim(),
          slipUrl: slipFile || undefined,
          slipRawFile,
        });
        setIsSubmitting(false);
        if (!res.success) {
          setNotification(res.error || 'Failed to submit course order.');
          return;
        }
        setSubmittedSummaryTitle(single.lessonTitle || single.moduleTitle || single.courseTitle);
      } else {
        const res = await submitLecturerVideoCartOrders({
          items: activeTeacherItems,
          studentName: stuReady.name,
          studentWhatsapp: stuReady.whatsapp,
          studentEmail: stuReady.email,
          paymentMethod,
          transactionId: transactionId.trim(),
          slipUrl: slipFile || undefined,
          slipRawFile,
        });
        setIsSubmitting(false);
        if (!res.success) {
          setNotification(res.error || 'Failed to submit cart order.');
          return;
        }
        setSubmittedSummaryTitle(`${activeTeacherItems.length} Teacher Video Items`);
      }

      if (!isUsingDirectItems) clearLecturerVideoCart();
      else setDirectCheckoutItems([]);
    } else {
      const effectiveName = isLoggedInStudent ? currentUser.name : fullName;
      const effectiveWhatsapp = isLoggedInStudent ? currentUser.whatsapp : whatsapp;
      const effectiveEmail = isLoggedInStudent
        ? currentUser.email || `${currentUser.whatsapp.replace(/\D/g, '')}@epssrilanka.lk`
        : email || `${whatsapp.replace(/\D/g, '')}@epssrilanka.lk`;
      const effectiveNic = isLoggedInStudent ? currentUser.username || '' : nic;

      let effectivePromo = hasActivePromo ? appliedPromo : null;
      const typedPromo = promoCodeInput.trim().toUpperCase();
      if (!effectivePromo && typedPromo && isPromoEligible) {
        const checkRes = await validatePromoCode(typedPromo, selectedCheckoutPackage, originalPrice);
        if (!checkRes.valid) {
          setIsSubmitting(false);
          setPromoError(checkRes.error || 'Invalid promo code.');
          setNotification(checkRes.error || 'Please enter a valid promo code.');
          return;
        }
        setAppliedPromo(checkRes);
        effectivePromo = checkRes;
      }

      const submitAmount = effectivePromo?.valid
        ? Math.max(0, Number(effectivePromo.finalAmount ?? finalPayablePrice))
        : finalPayablePrice;
      const submitDiscount = effectivePromo?.valid ? Number(effectivePromo.discountAmount ?? 0) : undefined;

      const result = await submitPaymentOrder({
        fullName: effectiveName,
        whatsapp: effectiveWhatsapp,
        email: effectiveEmail,
        nic: effectiveNic,
        city: isLoggedInStudent ? undefined : city,
        packageTier: selectedCheckoutPackage,
        amount: submitAmount,
        promoCode: effectivePromo?.valid ? effectivePromo.promoCode : undefined,
        publisherId: effectivePromo?.valid ? effectivePromo.publisherId : undefined,
        originalAmount: effectivePromo?.valid ? originalPrice : undefined,
        discountAmount: submitDiscount,
        paymentMethod,
        transactionId,
        slipUrl: slipFile || undefined,
        slipRawFile,
      });
      setIsSubmitting(false);

      if (!result.success) {
        setNotification(result.error || 'Failed to save payment order. Please try again.');
        return;
      }
      setSubmittedSummaryTitle(activePlanInfo.name);
    }

    try {
      confetti({ particleCount: 75, spread: 60, origin: { y: 0.6 } });
    } catch {}

    setOrderSubmitted(true);
    try {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {}
  };

  const resetAndClose = () => {
    if (isSubmitting || isLoggingIn || isPreparingPayHere) return;
    setOrderSubmitted(false);
    setAccountMode('new');
    setLoginIdentifier('');
    setLoginPassword('');
    setLoginError('');
    setTransactionId('');
    setSlipFile(null);
    setSlipRawFile(null);
    setSlipFileName(null);
    setIsPdfSlip(false);
    setActiveView(isLoggedInStudent ? 'dashboard' : 'home');
  };

  // ==================== CONFIRMATION SCREEN AFTER BANK / QR ORDER ====================
  if (orderSubmitted) {
    return (
      <section className="bg-slate-50 min-h-[calc(100vh-80px)] py-10">
        <div className="max-w-xl mx-auto px-4 checkout-section-enter">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 text-center space-y-5">
            <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-600 mx-auto flex items-center justify-center">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <div className="space-y-1.5">
              <h1 className="text-xl sm:text-2xl font-black text-[#092B63]">
                Payment Receipt Submitted Successfully
              </h1>
              <p className="text-xs text-slate-600">
                Order: <strong className="text-slate-900">{submittedSummaryTitle || activePlanInfo.name}</strong> · Ref:{' '}
                <strong className="font-mono text-slate-900">{transactionId}</strong>
              </p>
            </div>
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 text-left text-xs text-emerald-950 leading-relaxed">
              {isLoggedInStudent ? (
                <span>
                  Once our admin team verifies your receipt, your account (
                  <strong>{currentUser?.username || currentUser?.whatsapp}</strong>) will be activated immediately.
                </span>
              ) : (
                <span>
                  Once verified (within 2–6 hours), your login Username and Password will be sent via WhatsApp to{' '}
                  <strong className="underline">{whatsapp}</strong>.
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={resetAndClose}
              className="px-6 py-2.5 rounded-xl text-xs font-bold text-white bg-[#092B63] hover:bg-[#164B9B] cursor-pointer"
            >
              {isLoggedInStudent ? 'Back to Dashboard' : 'Return to Home'}
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="bg-slate-50 min-h-[calc(100vh-76px)] py-4 sm:py-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] overflow-x-hidden">
      <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 space-y-4">
        {/* Compact Top Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={resetAndClose}
              className="py-1.5 px-3 rounded-lg bg-white border border-slate-200 hover:border-[#092B63] text-xs font-bold text-slate-700 hover:text-[#092B63] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{isLoggedInStudent ? 'Dashboard' : 'Home'}</span>
            </button>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-2xl font-black text-[#092B63] tracking-tight truncate">
                Secure E-Commerce Checkout
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 font-semibold">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            {[
              paymentMethodsVisibility.payhere ? 'PayHere Cards & Wallets' : null,
              paymentMethodsVisibility.bank ? 'Bank Transfer' : null,
              paymentMethodsVisibility.qr ? 'LankaQR' : null,
            ]
              .filter(Boolean)
              .map((label, idx) => (
                <React.Fragment key={String(label)}>
                  {idx > 0 && <span className="text-slate-300">·</span>}
                  <span>{label}</span>
                </React.Fragment>
              ))}
          </div>
        </div>

        {/* Wide 2-Column Non-Scrolling Desktop Split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-start">
          {/* LEFT COLUMN: 3 Compact Color-Coded Sections */}
          <div className="lg:col-span-7 min-w-0 space-y-3.5 checkout-section-enter">
            {/* SECTION 1 (SLATE/NAVY): Student Account */}
            <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-2xs">
              <div className="bg-slate-100/80 border-b border-slate-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-black uppercase tracking-wider text-[#092B63] flex items-center gap-1.5">
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>1. Student Account</span>
                </span>
                {!isLoggedInStudent && (
                  <div className="flex items-center gap-1 bg-slate-200/80 p-0.5 rounded-lg text-[11px] font-bold">
                    <button
                      type="button"
                      onClick={() => {
                        setAccountMode('new');
                        setLoginError('');
                      }}
                      className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
                        accountMode === 'new'
                          ? 'bg-[#092B63] text-white'
                          : 'text-slate-700 hover:text-slate-900'
                      }`}
                    >
                      New Account
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAccountMode('existing');
                        setLoginError('');
                      }}
                      className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
                        accountMode === 'existing'
                          ? 'bg-[#092B63] text-white'
                          : 'text-slate-700 hover:text-slate-900'
                      }`}
                    >
                      Existing Login
                    </button>
                  </div>
                )}
              </div>

              <div className="p-4">
                {isLoggedInStudent ? (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                    <div>
                      <div className="font-black text-slate-900 text-sm">{currentUser.name}</div>
                      <div className="text-slate-600 tabular-nums">
                        Username: <span className="font-mono font-bold text-[#092B63]">{currentUser.username || currentUser.whatsapp}</span>
                        {' · '}WhatsApp: <span className="font-mono">{currentUser.whatsapp}</span>
                      </div>
                    </div>
                    <div className="sm:text-right">
                      <div className="font-black text-indigo-700 uppercase">
                        Active: {studentCurrentTier}
                      </div>
                      {expiryStatus?.isActivePaid && expiryStatus.expiresAt && (
                        <div className="text-[11px] font-semibold text-emerald-700 tabular-nums inline-flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          <span>Expires {expiryStatus.expiresAt} ({expiryStatus.daysRemaining}d left)</span>
                        </div>
                      )}
                    </div>
                  </div>
                ) : accountMode === 'existing' ? (
                  <form onSubmit={handleQuickExistingLogin} className="space-y-3">
                    {loginError && (
                      <div className="p-2.5 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 font-semibold">
                        {loginError}
                      </div>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 text-xs items-end">
                      <div className="sm:col-span-5">
                        <label htmlFor="pkg-login-identifier" className="block font-bold text-slate-700 mb-1">
                          Username *
                        </label>
                        <input
                          id="pkg-login-identifier"
                          type="text"
                          required
                          value={loginIdentifier}
                          onChange={(e) => setLoginIdentifier(e.target.value)}
                          placeholder="Username"
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs focus:outline-none focus:border-[#092B63]"
                        />
                      </div>
                      <div className="sm:col-span-4">
                        <label htmlFor="pkg-login-password" className="block font-bold text-slate-700 mb-1">
                          Password *
                        </label>
                        <div className="relative">
                          <input
                            id="pkg-login-password"
                            type={showLoginPassword ? 'text' : 'password'}
                            required
                            value={loginPassword}
                            onChange={(e) => setLoginPassword(e.target.value)}
                            placeholder="Password"
                            className="w-full px-3 py-2 pr-9 rounded-lg border border-slate-300 text-xs focus:outline-none focus:border-[#092B63]"
                          />
                          <button
                            type="button"
                            onClick={() => setShowLoginPassword((p) => !p)}
                            className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-500 cursor-pointer"
                            aria-label="Toggle Password"
                          >
                            {showLoginPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </div>
                      <div className="sm:col-span-3">
                        <button
                          type="submit"
                          disabled={isLoggingIn}
                          className="w-full py-2 px-3 rounded-lg bg-[#092B63] hover:bg-[#164B9B] text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <LogIn className="w-3.5 h-3.5" />
                          <span>{isLoggingIn ? 'Signing in...' : 'Sign In'}</span>
                        </button>
                      </div>
                    </div>
                  </form>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
                    <div>
                      <label htmlFor="pkg-reg-fullname" className="block font-bold text-slate-700 mb-1">
                        Full Name *
                      </label>
                      <input
                        id="pkg-reg-fullname"
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Kasun Madushanka"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs focus:outline-none focus:border-[#092B63]"
                      />
                    </div>
                    <div>
                      <label htmlFor="pkg-reg-whatsapp" className="block font-bold text-slate-700 mb-1">
                        WhatsApp Number *
                      </label>
                      <input
                        id="pkg-reg-whatsapp"
                        type="tel"
                        inputMode="tel"
                        required
                        value={whatsapp}
                        onChange={(e) => setWhatsapp(e.target.value)}
                        placeholder="07X XXX XXXX"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs focus:outline-none focus:border-[#092B63]"
                      />
                    </div>
                    <div>
                      <label htmlFor="pkg-reg-email" className="block font-bold text-slate-700 mb-1">
                        Email (Optional)
                      </label>
                      <input
                        id="pkg-reg-email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="name@gmail.com"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs focus:outline-none focus:border-[#092B63]"
                      />
                    </div>
                    <div>
                      <label htmlFor="pkg-reg-nic" className="block font-bold text-slate-700 mb-1">
                        NIC {isTeacherCartMode ? '(Recommended)' : '(Optional)'}
                      </label>
                      <input
                        id="pkg-reg-nic"
                        type="text"
                        value={nic}
                        onChange={(e) => setNic(e.target.value)}
                        placeholder="1998XXXXXXXX"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs focus:outline-none focus:border-[#092B63]"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* SECTION 2 (INDIGO PLANS OR EMERALD TEACHER CART) */}
            <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-2xs">
              <div
                className={`border-b px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 ${
                  isTeacherCartMode
                    ? 'bg-emerald-50/90 border-emerald-200'
                    : 'bg-indigo-50/90 border-indigo-200'
                }`}
              >
                <span
                  className={`text-xs font-black uppercase tracking-wider flex items-center gap-1.5 ${
                    isTeacherCartMode ? 'text-emerald-900' : 'text-indigo-950'
                  }`}
                >
                  {isTeacherCartMode ? (
                    <GraduationCap className="w-4 h-4 text-emerald-700" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5 text-indigo-700" />
                  )}
                  <span>
                    {isTeacherCartMode
                      ? '2. Teacher Video Cart Items'
                      : '2. Select EPS Platform Package'}
                  </span>
                </span>

                <div className="flex items-center gap-1 bg-white border border-slate-200 p-0.5 rounded-lg text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => handleModeSwitch('plan')}
                    className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
                      !isTeacherCartMode
                        ? 'bg-indigo-700 text-white'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    Platform Plans
                  </button>
                  <button
                    type="button"
                    onClick={() => handleModeSwitch('lecturer_cart')}
                    className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors inline-flex items-center gap-1 ${
                      isTeacherCartMode
                        ? 'bg-emerald-700 text-white'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <ShoppingCart className="w-3 h-3" />
                    <span>Teacher Cart ({activeTeacherItems.length})</span>
                  </button>
                </div>
              </div>

              <div className="p-4 space-y-3">
                {isTeacherCartMode ? (
                  activeTeacherItems.length === 0 ? (
                    <div className="text-center py-6 space-y-2.5 bg-slate-50 rounded-xl border border-dashed border-slate-300">
                      <p className="text-xs font-bold text-slate-600">
                        No teacher courses or lessons selected yet.
                      </p>
                      <button
                        type="button"
                        onClick={() => setActiveView('packages')}
                        className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                      >
                        Browse Teachers & Courses →
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {activeTeacherItems.map((item) => (
                        <div
                          key={item.key}
                          className="rounded-xl border border-emerald-200/80 bg-emerald-50/30 p-3 flex items-center justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="text-[11px] font-bold text-emerald-800">
                              Teacher: {item.lecturerName}
                            </div>
                            <div className="font-black text-slate-900 truncate">
                              {item.lessonTitle || item.moduleTitle || item.courseTitle}
                            </div>
                            <div className="text-[11px] text-slate-600 truncate">
                              {item.courseTitle}
                              {item.moduleTitle && item.lessonTitle ? ` · ${item.moduleTitle}` : ''}
                              {' · '}
                              Valid: {item.validityDays && item.validityDays > 0 ? `${item.validityDays} Days` : '2 Years Access'}
                            </div>
                          </div>
                          <div className="flex items-center gap-2.5 shrink-0">
                            <span className="font-black text-slate-900 tabular-nums">
                              LKR {Number(item.price || 0).toLocaleString()}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleRemoveTeacherItem(item.key)}
                              className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                              aria-label="Remove item"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                      <div className="flex items-center justify-between text-[11px] pt-1">
                        <button
                          type="button"
                          onClick={() => setActiveView('packages')}
                          className="font-bold text-emerald-700 hover:underline cursor-pointer"
                        >
                          + Add More Lessons / Courses
                        </button>
                        {isUsingDirectItems && lecturerVideoCart.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setDirectCheckoutItems([])}
                            className="font-bold text-indigo-700 hover:underline cursor-pointer"
                          >
                            Switch to Saved Cart ({lecturerVideoCart.length})
                          </button>
                        )}
                      </div>
                    </div>
                  )
                ) : (
                  <>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {(['silver', 'gold', 'premium', 'video_course'] as const).map((tier) => {
                        const pkg = planCatalog[tier];
                        const isSelected = selectedCheckoutPackage === tier;
                        const elig = isLoggedInStudent
                          ? evaluateTargetPlanEligibility(currentUser, tier)
                          : null;
                        const isLocked = Boolean(elig && !elig.allowed);
                        const isCurrent = isLoggedInStudent && tier === studentCurrentTier;

                        return (
                          <button
                            key={tier}
                            type="button"
                            disabled={isLocked}
                            onClick={() => handlePackageSwitch(tier)}
                            className={`checkout-card-interactive p-3 rounded-xl border text-left flex flex-col justify-between gap-1 ${
                              isLocked
                                ? 'border-slate-200 bg-slate-100/80 text-slate-400 cursor-not-allowed opacity-75'
                                : isSelected
                                ? 'border-indigo-700 bg-indigo-50/90 text-indigo-950 ring-2 ring-indigo-600/20 cursor-pointer'
                                : 'border-slate-200 bg-white hover:border-slate-300 text-slate-800 cursor-pointer'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-xs font-black flex items-center gap-1">
                                {tier === 'video_course' && (
                                  <Film className="w-3 h-3 text-rose-600 shrink-0" />
                                )}
                                <span>{pkg.shortName}</span>
                              </span>
                              {isLocked ? (
                                <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              ) : isSelected ? (
                                <CheckCircle2 className="w-3.5 h-3.5 text-indigo-700 shrink-0" />
                              ) : isCurrent ? (
                                <span className="text-[10px] font-bold text-emerald-700">Active</span>
                              ) : null}
                            </div>
                            <div>
                              <div className="text-sm font-black tabular-nums">
                                LKR {pkg.price.toLocaleString()}
                              </div>
                              <div className="text-[10px] text-slate-500 truncate">
                                {pkg.duration}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    {/* Compact Spec Strip */}
                    <div className="rounded-xl border border-indigo-100 bg-indigo-50/40 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="space-y-0.5">
                        <div className="font-black text-[#092B63]">
                          {activePlanInfo.name} · <span className="text-indigo-700">{activePlanInfo.duration}</span>
                        </div>
                        <div className="text-[11px] text-slate-600">
                          {activePlanInfo.features.join(' · ')}
                        </div>
                      </div>
                      {currentPlanEligibility && !currentPlanEligibility.allowed && (
                        <div className="w-full text-[11px] font-bold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-2.5 py-1.5">
                          {currentPlanEligibility.messageEn}
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* SECTION 3: Compact 2-Column Row (Amber Promo Code + Violet Payment Method) */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5">
              {/* Compact Promo Code Card (5 Cols) */}
              <div className="md:col-span-5 rounded-2xl border border-amber-200/90 bg-white overflow-hidden shadow-2xs">
                <div className="bg-amber-50 border-b border-amber-200/80 px-3.5 py-2 flex items-center justify-between">
                  <span className="text-xs font-black uppercase tracking-wider text-amber-900 flex items-center gap-1.5">
                    <Tag className="w-3.5 h-3.5 text-amber-700" />
                    <span>3. Promo Code</span>
                  </span>
                  {hasActivePromo && (
                    <button
                      type="button"
                      onClick={handleRemovePromoCode}
                      className="text-[11px] font-bold text-rose-600 hover:underline cursor-pointer"
                    >
                      Remove
                    </button>
                  )}
                </div>
                <div className="p-3.5 text-xs">
                  {!isPromoEligible ? (
                    <p className="text-[11px] font-semibold text-amber-900 leading-relaxed">
                      Promo codes apply only to <strong>Silver, Gold & Premium</strong> plans.
                    </p>
                  ) : hasActivePromo ? (
                    <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-2.5 space-y-0.5">
                      <div className="font-black text-emerald-900 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span>Applied: {appliedPromo?.promoCode}</span>
                      </div>
                      <div className="text-[11px] text-emerald-800 tabular-nums">
                        Discount: <strong>- LKR {discountAmount.toLocaleString()}</strong>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={promoCodeInput}
                          onChange={(e) => {
                            setPromoCodeInput(e.target.value.toUpperCase());
                            if (promoError) setPromoError('');
                          }}
                          placeholder="CODE"
                          className="w-full min-w-0 px-2.5 py-2 rounded-lg border border-slate-300 font-mono uppercase text-xs focus:outline-none focus:border-[#092B63]"
                        />
                        <button
                          type="button"
                          disabled={isApplyingPromo || !promoCodeInput.trim()}
                          onClick={() => void handleApplyPromoCode()}
                          className="px-3 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white font-bold text-xs shrink-0 cursor-pointer"
                        >
                          {isApplyingPromo ? '...' : 'Apply'}
                        </button>
                      </div>
                      {promoError && (
                        <div className="text-[11px] font-semibold text-rose-600">{promoError}</div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Payment Method Card (7 Cols) */}
              <div className="md:col-span-7 rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-2xs">
                <div className="bg-violet-50 border-b border-violet-200/80 px-3.5 py-2">
                  <span className="text-xs font-black uppercase tracking-wider text-violet-950 flex items-center gap-1.5">
                    <CreditCard className="w-3.5 h-3.5 text-violet-700" />
                    <span>4. Payment Method</span>
                  </span>
                </div>
                <div
                  className={`p-3.5 grid gap-2 text-xs font-bold ${
                    availablePaymentMethods.length === 1
                      ? 'grid-cols-1'
                      : availablePaymentMethods.length === 2
                      ? 'grid-cols-1 sm:grid-cols-2'
                      : 'grid-cols-1 sm:grid-cols-3'
                  }`}
                >
                  {paymentMethodsVisibility.payhere && (
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('payhere')}
                      className={`p-2.5 rounded-xl border text-left cursor-pointer transition-colors ${
                        paymentMethod === 'payhere'
                          ? 'border-indigo-700 bg-indigo-50 text-indigo-950 ring-1 ring-indigo-600/30'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <div className="font-black">PayHere</div>
                      <div className="text-[10px] font-medium text-slate-500">Cards / Wallets</div>
                    </button>
                  )}
                  {paymentMethodsVisibility.bank && (
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('bank')}
                      className={`p-2.5 rounded-xl border text-left cursor-pointer transition-colors ${
                        paymentMethod === 'bank'
                          ? 'border-[#092B63] bg-blue-50 text-[#092B63] ring-1 ring-[#092B63]/30'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <div className="font-black">Bank Transfer</div>
                      <div className="text-[10px] font-medium text-slate-500">Upload Slip</div>
                    </button>
                  )}
                  {paymentMethodsVisibility.qr && (
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('qr')}
                      className={`p-2.5 rounded-xl border text-left cursor-pointer transition-colors ${
                        paymentMethod === 'qr'
                          ? 'border-emerald-700 bg-emerald-50 text-emerald-950 ring-1 ring-emerald-600/30'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <div className="font-black">LankaQR</div>
                      <div className="text-[10px] font-medium text-slate-500">Scan & Pay</div>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: Order Summary + Animated PAY NOW + PayHere Banner & Logos Below */}
          <aside className="lg:col-span-5 min-w-0 lg:sticky lg:top-20 space-y-3.5">
            {/* Deep Navy Summary Card */}
            <div className="rounded-2xl bg-gradient-to-br from-[#061A40] via-[#092B63] to-[#0E3A80] text-white p-5 shadow-md space-y-3.5">
              <div className="border-b border-white/15 pb-3">
                <div className="text-[11px] font-bold uppercase tracking-wider text-sky-300">
                  Order Summary
                </div>
                <h2 className="text-lg font-black text-white mt-0.5 truncate">
                  {isTeacherCartMode
                    ? `Teacher Video Cart (${activeTeacherItems.length} item${activeTeacherItems.length === 1 ? '' : 's'})`
                    : activePlanInfo.name}
                </h2>
                <p className="text-xs text-blue-100">
                  Validity:{' '}
                  <strong className="text-amber-300">
                    {isTeacherCartMode ? 'Per-Item Course Validity' : activePlanInfo.duration}
                  </strong>
                </p>
              </div>

              <div className="space-y-1.5 text-xs tabular-nums">
                <div className="flex items-center justify-between text-blue-100">
                  <span>Subtotal</span>
                  <span className="font-bold text-white">LKR {originalPrice.toLocaleString()}</span>
                </div>
                {hasActivePromo && (
                  <div className="flex items-center justify-between text-emerald-300 font-bold">
                    <span>Promo Discount ({appliedPromo?.promoCode})</span>
                    <span>- LKR {discountAmount.toLocaleString()}</span>
                  </div>
                )}
                <div className="pt-2.5 border-t border-white/15 flex items-center justify-between">
                  <span className="font-extrabold text-white text-sm">Total Payable</span>
                  <span className="text-2xl sm:text-3xl font-black text-amber-300">
                    LKR {finalPayablePrice.toLocaleString()}
                  </span>
                </div>
              </div>

              {/* PayHere Action Right Inside / Below Summary */}
              {paymentMethod === 'payhere' && paymentMethodsVisibility.payhere && (
                <div className="space-y-3 pt-1">
                  {payhereCheckoutError && (
                    <div className="p-2.5 rounded-xl bg-rose-950/70 border border-rose-400/50 text-rose-100 text-xs font-semibold">
                      {payhereCheckoutError}
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={
                      isPreparingPayHere ||
                      (!isTeacherCartMode && Boolean(currentPlanEligibility && !currentPlanEligibility.allowed)) ||
                      (isTeacherCartMode && activeTeacherItems.length === 0)
                    }
                    onMouseMove={handleCursorSpotlightMove}
                    onClick={() => void handlePayHerePayNow()}
                    className="payhere-cta-btn auth-mouse-btn group w-full min-h-[54px] py-3.5 px-5 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-55 text-slate-950 font-black text-sm flex items-center justify-between gap-3 shadow-lg cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5">
                      {isPreparingPayHere ? (
                        <Loader2 className="w-5 h-5 animate-spin text-slate-950 shrink-0" />
                      ) : (
                        <ShieldCheck className="w-5 h-5 text-slate-950 shrink-0" />
                      )}
                      <span className="tracking-tight tabular-nums">
                        {isPreparingPayHere
                          ? 'Opening PayHere Checkout...'
                          : `PAY NOW · LKR ${finalPayablePrice.toLocaleString()}`}
                      </span>
                    </div>
                    <ArrowRight className="w-4 h-4 text-slate-950 auth-btn-icon payhere-cta-arrow shrink-0" />
                  </button>

                  {/* PayHere Banner & Payment Logos Directly Below PAY NOW */}
                  <div className="bg-slate-950/55 border border-white/15 rounded-xl p-3 space-y-2 text-center">
                    <div className="mx-auto w-full max-w-[260px] rounded-lg overflow-hidden select-none pointer-events-none flex justify-center">
                      {bannerImgFailed ? (
                        <div className="w-full py-2 px-3 bg-[#092B63] text-white rounded-lg text-[11px] font-black flex items-center justify-center gap-1.5">
                          <ShieldCheck className="w-4 h-4 text-amber-300" />
                          <span>Secured by PayHere Sri Lanka</span>
                        </div>
                      ) : (
                        <img
                          src="https://www.payhere.lk/downloads/images/payhere_square_banner_dark.png"
                          alt="PayHere Supported Payment Methods"
                          width={260}
                          referrerPolicy="no-referrer"
                          onError={() => setBannerImgFailed(true)}
                          className="w-full h-auto block"
                          draggable={false}
                        />
                      )}
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-1.5 text-[11px] font-semibold text-blue-100">
                      <span>Visa</span>
                      <span>·</span>
                      <span>MasterCard</span>
                      <span>·</span>
                      <span>Amex</span>
                      <span>·</span>
                      <span>FriMi</span>
                      <span>·</span>
                      <span>Genie</span>
                      <span>·</span>
                      <span>Google Pay</span>
                      {paymentMethodsVisibility.qr && (
                        <>
                          <span>·</span>
                          <span>LankaQR</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Manual Bank Transfer / LankaQR Panel Below Summary */}
            {((paymentMethod === 'bank' && paymentMethodsVisibility.bank) ||
              (paymentMethod === 'qr' && paymentMethodsVisibility.qr)) && (
              <form
                onSubmit={handleSubmitManualOrder}
                className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3.5 text-xs shadow-2xs"
              >
                {paymentMethod === 'bank' ? (
                  <div className="space-y-2.5">
                    <h3 className="font-black text-sm text-[#092B63] flex items-center gap-1.5">
                      <Building className="w-4 h-4" />
                      <span>Bank Transfer Details</span>
                    </h3>
                    {displayBanks.map((acc) => {
                      const safeBankLogo = getSafeBankLogoUrl(acc.logoUrl);
                      const showBankLogo = Boolean(safeBankLogo && !failedImages[`bank_logo_${acc.id}`]);
                      return (
                        <div key={acc.id} className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2">
                          <div className="flex items-center gap-3">
                            {showBankLogo ? (
                              <div className="w-11 h-11 rounded-lg bg-white border border-slate-200 p-1 flex items-center justify-center shrink-0 overflow-hidden">
                                <img
                                  src={safeBankLogo!}
                                  alt={`${acc.bankName} Logo`}
                                  referrerPolicy="no-referrer"
                                  onError={() =>
                                    setFailedImages((prev) => ({
                                      ...prev,
                                      [`bank_logo_${acc.id}`]: true,
                                    }))
                                  }
                                  className="w-full h-full object-contain"
                                />
                              </div>
                            ) : (
                              <div className="w-11 h-11 rounded-lg bg-blue-50 border border-blue-200 text-[#092B63] flex items-center justify-center shrink-0">
                                <Building className="w-5 h-5" />
                              </div>
                            )}
                            <div className="min-w-0 flex-1">
                              <div className="font-extrabold text-slate-900 leading-snug">
                                {acc.bankName} {acc.branch ? `(${acc.branch})` : ''}
                              </div>
                              <div className="text-slate-600 truncate">
                                Account Name: {acc.accountName}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center justify-between gap-2 bg-white border border-slate-200 rounded-lg px-3 py-1.5">
                            <span className="font-mono font-black text-slate-900 tabular-nums">
                              {acc.accountNumber}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCopyAccount(acc.id, acc.accountNumber)}
                              className="text-[#092B63] font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Copy className="w-3.5 h-3.5" />
                              <span>{copiedBankId === acc.id ? 'Copied!' : 'Copy'}</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <h3 className="font-black text-sm text-emerald-800 flex items-center gap-1.5">
                      <QrCode className="w-4 h-4" />
                      <span>Scan LankaQR Code</span>
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {displayQrMethods.map((qr) => (
                        <div key={qr.id} className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-center space-y-1.5">
                          <div className="font-bold text-slate-900 truncate">{qr.title}</div>
                          {qr.qrCodeUrl && !failedImages[`qr_${qr.id}`] && (
                            <img
                              src={qr.qrCodeUrl}
                              alt={qr.title}
                              referrerPolicy="no-referrer"
                              onError={() => setFailedImages((p) => ({ ...p, [`qr_${qr.id}`]: true }))}
                              className="w-28 h-28 object-contain mx-auto bg-white p-1 rounded border"
                            />
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <label htmlFor="checkout-txn-id" className="block font-bold text-slate-700 mb-1">
                    Transaction Reference Number *
                  </label>
                  <input
                    id="checkout-txn-id"
                    type="text"
                    required
                    value={transactionId}
                    onChange={(e) => setTransactionId(e.target.value)}
                    placeholder="e.g. TXN-99823412"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs focus:outline-none focus:border-[#092B63]"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Upload Payment Receipt (JPG, PNG, or PDF) *
                  </label>
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    onChange={handleFileUpload}
                    className="hidden"
                    id="slip-upload-input"
                  />
                  <label
                    htmlFor="slip-upload-input"
                    className="block border-2 border-dashed border-slate-300 rounded-xl p-3 text-center bg-slate-50 hover:bg-slate-100 cursor-pointer"
                  >
                    <Upload className="w-4 h-4 text-[#092B63] mx-auto mb-1" />
                    <span className="font-bold text-[#092B63]">
                      {slipFileName ? `Selected: ${slipFileName}` : 'Select Receipt Image / PDF'}
                    </span>
                  </label>
                  {isPdfSlip && slipFileName && (
                    <div className="mt-1.5 flex items-center gap-1.5 text-[11px] font-bold text-emerald-700">
                      <FileText className="w-3.5 h-3.5" />
                      <span>PDF Ready</span>
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-3 rounded-xl bg-[#092B63] hover:bg-[#164B9B] disabled:opacity-60 text-white font-black text-xs inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{isSubmitting ? 'Submitting...' : `Submit Receipt · LKR ${finalPayablePrice.toLocaleString()}`}</span>
                </button>
              </form>
            )}
          </aside>
        </div>
      </div>
    </section>
  );
};
