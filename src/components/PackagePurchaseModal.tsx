import React, { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { CheckoutPackageSelection, PromoCodeValidation, VIDEO_COURSE_PRICES } from '../types';
import {
  ArrowLeft,
  ArrowRight,
  Building,
  CheckCircle2,
  Copy,
  CreditCard,
  Eye,
  EyeOff,
  FileText,
  Film,
  Flame,
  Loader2,
  LogIn,
  MessageSquare,
  QrCode,
  ShieldCheck,
  Sparkles,
  Tag,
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

export const PackagePurchaseModal: React.FC = () => {
  const {
    activeView,
    setActiveView,
    selectedCheckoutPackage,
    setSelectedCheckoutPackage,
    bankSettings,
    bankAccounts,
    paymentQrMethods,
    paymentMethodsVisibility,
    packages,
    currentUser,
    login,
    submitPaymentOrder,
    validatePromoCode,
    setNotification,
  } = useApp();

  const isLoggedInStudent = currentUser?.role === 'student';

  // Submission completion state (shows clean confirmation view after Bank/QR order submit)
  const [orderSubmitted, setOrderSubmitted] = useState(false);

  // Guest mode switcher: 'new' (register new account) vs 'existing' (quick login to upgrade)
  const [accountMode, setAccountMode] = useState<'new' | 'existing'>('new');
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  // New Student Registration Form Fields
  const [fullName, setFullName] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [email, setEmail] = useState('');
  const [nic, setNic] = useState('');
  const [city, setCity] = useState('');

  // Promo Code State
  const [promoCodeInput, setPromoCodeInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<PromoCodeValidation | null>(null);
  const [isApplyingPromo, setIsApplyingPromo] = useState(false);
  const [promoError, setPromoError] = useState('');

  // Payment Fields (Shared) — Card Payment (PayHere) is default when enabled
  const availablePaymentMethods: Array<'payhere' | 'bank' | 'qr'> = [];
  if (paymentMethodsVisibility.payhere) availablePaymentMethods.push('payhere');
  if (paymentMethodsVisibility.bank) availablePaymentMethods.push('bank');
  if (paymentMethodsVisibility.qr) availablePaymentMethods.push('qr');
  const defaultVisibleMethod: 'payhere' | 'bank' | 'qr' =
    availablePaymentMethods[0] || 'payhere';

  const [paymentMethod, setPaymentMethod] = useState<'bank' | 'qr' | 'payhere'>(
    defaultVisibleMethod
  );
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

  // Ensure selected paymentMethod always matches Admin visibility toggles (Card Payment default)
  useEffect(() => {
    if (!paymentMethodsVisibility[paymentMethod]) {
      setPaymentMethod(defaultVisibleMethod);
    }
  }, [paymentMethodsVisibility, paymentMethod, defaultVisibleMethod]);

  // Reset transient confirmation states when entering /checkout page & auto-apply ?promo= affiliate link param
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
        selectedCheckoutPackage === 'silver' ||
        selectedCheckoutPackage === 'gold' ||
        selectedCheckoutPackage === 'premium';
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
              : selectedCheckoutPackage === 'silver'
              ? 1500
              : selectedCheckoutPackage === 'gold'
              ? 4500
              : 6000;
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
                setPromoError(res.error || 'වලංගු නොවන Promo Code එකකි.');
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

  const studentCurrentTier = currentUser?.packageTier || 'free';

  const getPkgInfo = (tier: 'free' | CheckoutPackageSelection) => {
    if (tier === 'video_course') {
      const price = isLoggedInStudent
        ? VIDEO_COURSE_PRICES[studentCurrentTier]
        : VIDEO_COURSE_PRICES.free;
      return {
        name: 'සම්පූර්ණ වීඩියෝ පාඨමාලාව',
        badge: 'Life Time Video Course',
        subtitle: 'මුල සිට අගට EPS-TOPIK විභාග විෂය නිර්දේශය ආවරණය කරන සම්පූර්ණ වීඩියෝ පාඨමාලා මාලාව.',
        price,
        regularPrice: VIDEO_COURSE_PRICES.free,
        duration: 'ජීවිත කාලයටම (Life Time)',
        features: [
          'සම්පූර්ණ HD වීඩියෝ දේශන මාලාව',
          'ව්‍යාකරණ (Grammar) සහ වචන මාලාව සරල සිංහලෙන්',
          'දැනට පවතින පැකේජය එලෙසම තබා Life Time ප්‍රවේශය',
          'ජංගම දුරකථන සහ පරිගණක ඕනෑම උපාංගයකින් නැරඹිය හැක',
        ],
        dailyQuestionsLimit: null as number | null,
        dailyUbtExamsLimit: null as number | null,
        dailyDictionarySearchesLimit: null as number | null,
      };
    }

    const found = packages.find((p) => p.tier === tier);
    if (found) {
      return {
        name: found.name,
        badge: found.badge || '',
        subtitle: found.subtitle || '',
        price: found.discountedPrice,
        regularPrice: found.regularPrice,
        duration: found.durationText,
        features: found.features || [],
        dailyQuestionsLimit: found.dailyQuestionsLimit,
        dailyUbtExamsLimit: found.dailyUbtExamsLimit,
        dailyDictionarySearchesLimit: found.dailyDictionarySearchesLimit,
      };
    }

    if (tier === 'free') {
      return {
        name: 'Free Package',
        badge: 'Starter',
        subtitle: 'නොමිලේ ආරම්භක පැකේජය',
        price: 0,
        regularPrice: 0,
        duration: 'නොමිලේ',
        features: ['මූලික අභ්‍යාස සහ ශබ්දකෝෂ පහසුකම'],
        dailyQuestionsLimit: 5,
        dailyUbtExamsLimit: 1,
        dailyDictionarySearchesLimit: 50,
      };
    }

    if (tier === 'silver') {
      return {
        name: 'Silver Package',
        badge: 'මාසික සැලැස්ම',
        subtitle: 'දින 30ක් පුරා දෛනික ප්‍රශ්න සහ UBT විභාග පුහුණුව සඳහා සුදුසුයි.',
        price: 1500,
        regularPrice: 2000,
        duration: 'මාස 1ක් (දින 30)',
        features: [
          'දිනකට ප්‍රශ්න 20ක් සහ UBT විභාග 2ක්',
          'දිනකට ශබ්දකෝෂ සෙවුම් 100ක්',
          'මුල සිට කොරියානු පාඩම්: Unlimited (සියලුම පාඩම් ලොක් නොවී දිනකට ඇති තරම්)',
          'Reading & Listening සම්පූර්ණ විවරණ',
        ],
        dailyQuestionsLimit: 20,
        dailyUbtExamsLimit: 2,
        dailyDictionarySearchesLimit: 100,
      };
    }

    if (tier === 'gold') {
      return {
        name: 'Gold Package',
        badge: 'මාස 6 සැලැස්ම',
        subtitle: 'විභාගය ඉලක්ක කරගත් දීර්ඝකාලීන පුහුණුව සඳහා වඩාත් ජනප්‍රිය සැලැස්ම.',
        price: 4500,
        regularPrice: 6000,
        duration: 'මාස 6ක් (දින 180)',
        features: [
          'දිනකට ප්‍රශ්න 50ක් සහ UBT විභාග 3ක්',
          'Unlimited ශබ්දකෝෂ සහ Audio පහසුකම්',
          'මුල සිට කොරියානු පාඩම්: Unlimited (සියලුම පාඩම් ලොක් නොවී දිනකට ඇති තරම්)',
          'Past Papers සහ OMR පුහුණු ප්‍රශ්න පත්‍ර',
        ],
        dailyQuestionsLimit: 50,
        dailyUbtExamsLimit: 3,
        dailyDictionarySearchesLimit: 9999,
      };
    }

    return {
      name: 'Premium Package',
      badge: 'Best Value · Lifetime',
      subtitle: 'සීමාවකින් තොරව සියලුම ප්‍රශ්න, UBT විභාග, පොත් සහ ශබ්දකෝෂ සදාකාලිකව ලබාගන්න.',
      price: 6000,
      regularPrice: 8500,
      duration: 'Unlimited (සදහටම)',
      features: [
        'Unlimited දෛනික ප්‍රශ්න 2,000+ සහ සියලුම UBT විභාග',
        'Unlimited කොරියන්-සිංහල ශබ්දකෝෂය සහ Audio',
        'මුල සිට කොරියානු පාඩම්: Unlimited (සියලුම පාඩම් ලොක් නොවී දිනකට ඇති තරම්)',
        'පොත් සහ සියලුම ඉගෙනුම් මොඩියුල සඳහා පූර්ණ ප්‍රවේශය',
      ],
      dailyQuestionsLimit: 9999,
      dailyUbtExamsLimit: 9999,
      dailyDictionarySearchesLimit: 9999,
    };
  };

  const packagePrices: Record<CheckoutPackageSelection, ReturnType<typeof getPkgInfo>> = {
    silver: getPkgInfo('silver'),
    gold: getPkgInfo('gold'),
    premium: getPkgInfo('premium'),
    video_course: getPkgInfo('video_course'),
  };

  const currentPkgInfo = packagePrices[selectedCheckoutPackage];
  const studentCurrentPkgInfo = getPkgInfo(studentCurrentTier);

  const originalPrice = currentPkgInfo.price;
  const isPromoEligiblePackage =
    selectedCheckoutPackage === 'silver' ||
    selectedCheckoutPackage === 'gold' ||
    selectedCheckoutPackage === 'premium';
  const hasActivePromo = Boolean(
    isPromoEligiblePackage && appliedPromo?.valid && appliedPromo.promoCode
  );
  const discountAmount = hasActivePromo ? Number(appliedPromo?.discountAmount ?? 0) : 0;
  const finalPayablePrice = hasActivePromo
    ? Math.max(0, Number(appliedPromo?.finalAmount ?? originalPrice))
    : originalPrice;

  const handleApplyPromoCode = async (overrideCode?: string, targetTier?: CheckoutPackageSelection) => {
    const code = (overrideCode ?? promoCodeInput).trim().toUpperCase();
    const pkgTier = targetTier ?? selectedCheckoutPackage;
    if (pkgTier !== 'silver' && pkgTier !== 'gold' && pkgTier !== 'premium') {
      setAppliedPromo(null);
      setPromoError('Promo Code වලංගු වන්නේ Silver, Gold සහ Premium පැකේජ සඳහා පමණි.');
      return;
    }
    const basePrice = packagePrices[pkgTier].price;
    if (!code) {
      setPromoError('කරුණාකර Promo Code එක ඇතුළත් කරන්න.');
      setAppliedPromo(null);
      return;
    }
    setIsApplyingPromo(true);
    setPromoError('');
    const res = await validatePromoCode(code, pkgTier, basePrice);
    setIsApplyingPromo(false);
    if (!res.valid) {
      setAppliedPromo(null);
      setPromoError(res.error || 'වලංගු නොවන Promo Code එකකි.');
      return;
    }
    setPromoCodeInput(res.promoCode || code);
    setAppliedPromo(res);
    setNotification(
      `Promo Code (${res.promoCode}) යොදන ලදී! රු. ${(res.discountAmount || 0).toLocaleString()} ක වට්ටමක් හිමිවිය.`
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
    if (tier !== 'silver' && tier !== 'gold' && tier !== 'premium') {
      setAppliedPromo(null);
      setPromoCodeInput('');
      setPromoError('');
      return;
    }
    if (appliedPromo?.valid && appliedPromo.promoCode) {
      void handleApplyPromoCode(appliedPromo.promoCode, tier);
    }
  };

  const getValidityText = () => {
    const v = currentUser?.packageValidUntil;
    if (!v || v === 'unlimited') {
      return studentCurrentTier === 'free' ? 'නොමිලේ සැලැස්ම' : 'සදාකාලිකව වලංගුයි';
    }
    if (v === 'pending') return 'අනුමැතිය බලාපොරොත්තුවෙන්';
    if (v === 'expired') return 'කාලසීමාව අවසන්';
    return `${v} දක්වා වලංගුයි`;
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

  const focusGuestMissingField = (missingName: boolean) => {
    try {
      const targetId = missingName ? 'pkg-reg-fullname' : 'pkg-reg-whatsapp';
      const el = document.getElementById(targetId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el.focus();
      }
    } catch {}
  };

  const handleStartPayHereIntegrationsCheckout = async () => {
    if (isPreparingPayHere) return;
    setPayhereCheckoutError('');

    const effectiveName = isLoggedInStudent ? currentUser.name : fullName.trim();
    const effectiveWhatsapp = isLoggedInStudent ? currentUser.whatsapp : whatsapp.trim();
    if (!effectiveName || !effectiveWhatsapp) {
      setPayhereCheckoutError(
        'Card Payment සිදු කිරීමට පෙර කරුණාකර වම් පස ඇති ඔබගේ සම්පූර්ණ නම සහ WhatsApp අංකය ඇතුළත් කරන්න.'
      );
      if (!isLoggedInStudent) {
        focusGuestMissingField(!effectiveName);
      }
      return;
    }

    const effectiveEmail = isLoggedInStudent
      ? currentUser.email || `${currentUser.whatsapp.replace(/\D/g, '')}@epssrilanka.lk`
      : email.trim() || `${whatsapp.replace(/\D/g, '')}@epssrilanka.lk`;
    const effectiveNic = isLoggedInStudent ? currentUser.username || '' : nic.trim();
    const intentToken = `phi_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    setIsPreparingPayHere(true);

    try {
      const sessionRes = await fetch('/api/payhere/create-checkout-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          intentToken,
          packageTier: selectedCheckoutPackage,
          studentUserId: isLoggedInStudent ? currentUser.id : undefined,
          promoCode: hasActivePromo ? appliedPromo?.promoCode : undefined,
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
        configured?: boolean;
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
          sessionData.error || 'Card Payment ආරම්භ කිරීමට නොහැකි විය. කරුණාකර නැවත උත්සාහ කරන්න.'
        );
        return;
      }

      if (
        sessionData.mode !== 'checkout_form' ||
        !sessionData.checkoutUrl ||
        !sessionData.fields
      ) {
        setIsPreparingPayHere(false);
        setPayhereCheckoutError(
          'Card Payment (PayHere Merchant ID & Merchant Secret) සේවාදායකයේ (Server Secrets) තවම සකසා නොමැත.'
        );
        return;
      }

      const verifiedAmount = Number(sessionData.finalAmount ?? finalPayablePrice);

      try {
        const pendingContext: PendingPayHereCheckoutContext = {
          intentToken,
          packageTier: selectedCheckoutPackage,
          packageName: currentPkgInfo.name,
          amount: verifiedAmount,
          originalAmount: hasActivePromo ? Number(sessionData.originalAmount ?? originalPrice) : undefined,
          discountAmount: hasActivePromo ? Number(sessionData.discountAmount ?? discountAmount) : undefined,
          promoCode: sessionData.promoCode || (hasActivePromo ? appliedPromo?.promoCode : undefined),
          linkId: 'payhere_integrations_api',
          linkTitle: `PayHere Checkout (${currentPkgInfo.name})`,
          fullName: effectiveName,
          whatsapp: effectiveWhatsapp,
          email: effectiveEmail,
          nic: effectiveNic || undefined,
          city: isLoggedInStudent ? undefined : city.trim() || undefined,
          startedAt: new Date().toISOString(),
        };
        window.sessionStorage.setItem(PENDING_PAYHERE_SESSION_KEY, JSON.stringify(pendingContext));
        setPendingPayHereIntentCookie(intentToken);
      } catch {
        // Ignore storage restrictions
      }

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
      setPayhereCheckoutError('PayHere ද්වාරයට සම්බන්ධ වීමේ ජාල දෝෂයකි. කරුණාකර නැවත උත්සාහ කරන්න.');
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
      setNotification('ගොනුවේ ප්‍රමාණය 10MB ට වඩා අඩු විය යුතුය.');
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
            const compressed = canvas.toDataURL('image/jpeg', 0.72);
            setSlipFile(compressed);
          } else {
            setSlipFile(rawDataUrl);
          }
        };
        img.onerror = () => {
          setSlipFile(rawDataUrl);
        };
        img.src = rawDataUrl;
      };
      reader.readAsDataURL(file);
    } else if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
      setIsPdfSlip(true);
      const reader = new FileReader();
      reader.onload = (event) => {
        setSlipFile((event.target?.result as string) || null);
      };
      reader.readAsDataURL(file);
    } else {
      setSlipRawFile(null);
      setSlipFileName(null);
      setSlipFile(null);
      setNotification('කරුණාකර JPG, PNG හෝ PDF ගොනුවක් පමණක් තෝරන්න.');
    }
  };

  const handleQuickExistingLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    const cleanId = sanitizeMobileAuthInput(loginIdentifier);
    const cleanPw = sanitizeMobilePasswordInput(loginPassword);
    if (!cleanId || !cleanPw) {
      setLoginError('කරුණාකර Username සහ Password ඇතුළත් කරන්න.');
      return;
    }

    setIsLoggingIn(true);
    const res = await login(cleanId, cleanPw);
    setIsLoggingIn(false);

    if (!res.success) {
      setLoginError(res.error || 'ලොගින් තොරතුරු වැරදියි.');
      return;
    }

    setLoginPassword('');
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isLoggedInStudent && (!fullName.trim() || !whatsapp.trim())) {
      setNotification('කරුණාකර ඔබගේ සම්පූර්ණ නම සහ WhatsApp අංකය ඇතුළත් කරන්න.');
      focusGuestMissingField(!fullName.trim());
      return;
    }
    if (!transactionId.trim()) {
      setNotification('කරුණාකර ගෙවීම් Transaction ID හෝ Reference අංකය ඇතුළත් කරන්න.');
      return;
    }
    if (!slipRawFile && !slipFile) {
      setNotification('කරුණාකර ඔබගේ ගෙවීම් Slip පත Upload කරන්න.');
      return;
    }

    const effectiveName = isLoggedInStudent ? currentUser.name : fullName;
    const effectiveWhatsapp = isLoggedInStudent ? currentUser.whatsapp : whatsapp;
    const effectiveEmail = isLoggedInStudent
      ? currentUser.email || `${currentUser.whatsapp.replace(/\D/g, '')}@epssrilanka.lk`
      : email || `${whatsapp.replace(/\D/g, '')}@epssrilanka.lk`;
    const effectiveNic = isLoggedInStudent ? currentUser.username || '' : nic;

    setIsSubmitting(true);

    let effectivePromo = hasActivePromo ? appliedPromo : null;
    const typedPromo = promoCodeInput.trim().toUpperCase();
    if (!effectivePromo && typedPromo && isPromoEligiblePackage) {
      const checkRes = await validatePromoCode(typedPromo, selectedCheckoutPackage, originalPrice);
      if (!checkRes.valid) {
        setIsSubmitting(false);
        setPromoError(checkRes.error || 'වලංගු නොවන Promo Code එකකි.');
        setNotification(checkRes.error || 'කරුණාකර වලංගු Promo Code එකක් ඇතුළත් කරන්න.');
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
      setNotification(
        result.error || 'ගෙවීම් විස්තර සුරැකීමේදී දෝෂයක් ඇති විය. කරුණාකර නැවත උත්සාහ කරන්න.'
      );
      return;
    }

    try {
      confetti({
        particleCount: 80,
        spread: 60,
        origin: { y: 0.6 },
      });
    } catch {
      // ignore in headless environments
    }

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
    setFullName('');
    setWhatsapp('');
    setEmail('');
    setNic('');
    setCity('');
    setPromoError('');
    setTransactionId('');
    setSlipFile(null);
    setSlipRawFile(null);
    setSlipFileName(null);
    setIsPdfSlip(false);
    setActiveView(isLoggedInStudent ? 'dashboard' : 'home');
  };

  const formatQuotaLabel = (val: number | null) => {
    if (val === null) return null;
    return val >= 9999 ? 'Unlimited' : `${val}`;
  };

  const getPackageAccentTheme = (tier: CheckoutPackageSelection) => {
    switch (tier) {
      case 'silver':
        return {
          cardSelected: 'border-sky-600 bg-sky-50/90 text-sky-950 ring-2 ring-sky-500/25 shadow-sm',
          titleColor: 'text-sky-900',
          priceColor: 'text-sky-700',
          detailBorder: 'border-sky-200 bg-gradient-to-br from-sky-50/80 via-white to-blue-50/40',
          checkColor: 'text-sky-600',
        };
      case 'gold':
        return {
          cardSelected: 'border-amber-500 bg-amber-50/90 text-amber-950 ring-2 ring-amber-500/25 shadow-sm',
          titleColor: 'text-amber-900',
          priceColor: 'text-amber-700',
          detailBorder: 'border-amber-200 bg-gradient-to-br from-amber-50/80 via-white to-orange-50/30',
          checkColor: 'text-amber-600',
        };
      case 'video_course':
        return {
          cardSelected: 'border-rose-500 bg-rose-50/90 text-rose-950 ring-2 ring-rose-500/25 shadow-sm',
          titleColor: 'text-rose-900',
          priceColor: 'text-rose-700',
          detailBorder: 'border-rose-200 bg-gradient-to-br from-rose-50/75 via-white to-amber-50/35',
          checkColor: 'text-rose-600',
        };
      case 'premium':
      default:
        return {
          cardSelected: 'border-[#092B63] bg-indigo-50/85 text-[#092B63] ring-2 ring-[#092B63]/25 shadow-sm',
          titleColor: 'text-[#092B63]',
          priceColor: 'text-indigo-700',
          detailBorder: 'border-indigo-200 bg-gradient-to-br from-indigo-50/80 via-white to-sky-50/50',
          checkColor: 'text-indigo-600',
        };
    }
  };

  const selectedTheme = getPackageAccentTheme(selectedCheckoutPackage);

  const renderPackageSelectionAndDetails = () => (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-black text-[#092B63]">
            1. පැකේජය තෝරාගන්න
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            ඔබට ගැළපෙන පැකේජය මත ක්ලික් කර සම්පූර්ණ විස්තර පරීක්ෂා කරන්න.
          </p>
        </div>
        <span className="text-xs font-bold text-indigo-700">
          {currentPkgInfo.duration}
        </span>
      </div>

      {/* Package Selector Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {(['silver', 'gold', 'premium', 'video_course'] as const).map((tier) => {
          const isCurrentTier = isLoggedInStudent && tier !== 'video_course' && studentCurrentTier === tier;
          const isSelected = selectedCheckoutPackage === tier;
          const isVideoTier = tier === 'video_course';
          const pkg = packagePrices[tier];
          const theme = getPackageAccentTheme(tier);

          return (
            <button
              key={tier}
              type="button"
              onClick={() => handlePackageSwitch(tier)}
              className={`checkout-card-interactive p-3.5 rounded-xl border text-left cursor-pointer flex flex-col justify-between gap-1.5 ${
                isSelected
                  ? theme.cardSelected
                  : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70 text-slate-700'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className={`text-xs font-black capitalize flex items-center gap-1 ${isSelected ? theme.titleColor : 'text-slate-800'}`}>
                  {isVideoTier && <Film className="w-3.5 h-3.5 text-rose-600 shrink-0" />}
                  <span>{isVideoTier ? 'Video Course' : tier}</span>
                </span>
                {isSelected ? (
                  <CheckCircle2 className={`w-4 h-4 shrink-0 ${theme.checkColor}`} />
                ) : isCurrentTier ? (
                  <span className="text-[10px] font-bold text-emerald-700">දැනට</span>
                ) : null}
              </div>

              <div>
                <div className={`text-base font-black tabular-nums leading-tight ${isSelected ? theme.priceColor : 'text-[#092B63]'}`}>
                  රු. {pkg.price.toLocaleString()}
                </div>
                <div className="text-[11px] text-slate-500 truncate mt-0.5">
                  {isVideoTier ? 'Life Time' : pkg.duration}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected Package Full Details Card */}
      <div
        key={selectedCheckoutPackage}
        className={`checkout-panel-enter rounded-2xl border p-4 sm:p-5 space-y-4 ${selectedTheme.detailBorder}`}
      >
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-slate-200/80 pb-3.5">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
              <span className={selectedTheme.priceColor}>තෝරාගත් පැකේජයේ විස්තර</span>
              {currentPkgInfo.badge && (
                <>
                  <span className="text-slate-300" aria-hidden="true">·</span>
                  <span className="text-slate-600">{currentPkgInfo.badge}</span>
                </>
              )}
            </div>
            <h3 className={`text-lg sm:text-xl font-black tracking-tight ${selectedTheme.titleColor}`}>
              {currentPkgInfo.name}
            </h3>
            {currentPkgInfo.subtitle && (
              <p className="text-xs text-slate-600 leading-relaxed max-w-2xl">
                {currentPkgInfo.subtitle}
              </p>
            )}
          </div>

          <div className="text-left sm:text-right shrink-0">
            {currentPkgInfo.regularPrice > currentPkgInfo.price && (
              <div className="text-xs text-slate-400 line-through tabular-nums">
                රු. {currentPkgInfo.regularPrice.toLocaleString()}
              </div>
            )}
            <div className={`text-2xl font-black tabular-nums ${selectedTheme.priceColor}`}>
              රු. {currentPkgInfo.price.toLocaleString()}
            </div>
            <div className="text-[11px] font-semibold text-slate-600">
              කාලසීමාව: {currentPkgInfo.duration}
            </div>
          </div>
        </div>

        {/* Daily Limits Summary (for Silver/Gold/Premium) */}
        {selectedCheckoutPackage !== 'video_course' ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 bg-white/85 border border-slate-200/80 rounded-xl p-3 text-center">
            <div className="py-1">
              <div className="text-[11px] font-semibold text-slate-500">දෛනික ප්‍රශ්න</div>
              <div className={`text-sm sm:text-base font-black tabular-nums mt-0.5 ${selectedTheme.titleColor}`}>
                {formatQuotaLabel(currentPkgInfo.dailyQuestionsLimit)}
              </div>
            </div>
            <div className="py-1 sm:border-x border-slate-200/80">
              <div className="text-[11px] font-semibold text-slate-500">දෛනික UBT විභාග</div>
              <div className={`text-sm sm:text-base font-black tabular-nums mt-0.5 ${selectedTheme.titleColor}`}>
                {formatQuotaLabel(currentPkgInfo.dailyUbtExamsLimit)}
              </div>
            </div>
            <div className="py-1 sm:border-r border-slate-200/80">
              <div className="text-[11px] font-semibold text-slate-500">ශබ්දකෝෂ සෙවුම්</div>
              <div className={`text-sm sm:text-base font-black tabular-nums mt-0.5 ${selectedTheme.titleColor}`}>
                {formatQuotaLabel(currentPkgInfo.dailyDictionarySearchesLimit)}
              </div>
            </div>
            <div className="py-1">
              <div className="text-[11px] font-semibold text-slate-500">මුල සිට පාඩම්</div>
              <div className="text-sm sm:text-base font-black mt-0.5 text-emerald-700">
                Unlimited ✓
              </div>
            </div>
          </div>
        ) : (
          <div className="bg-white/85 border border-rose-200/80 rounded-xl p-3 text-xs text-slate-700 leading-relaxed">
            <span className="font-bold text-rose-800">පැකේජ මිල ගණන් (Life Time):</span>{' '}
            Free: <strong className="tabular-nums">රු. 5,500</strong> · Silver:{' '}
            <strong className="tabular-nums">රු. 5,000</strong> · Gold:{' '}
            <strong className="tabular-nums">රු. 4,000</strong> · Premium:{' '}
            <strong className="tabular-nums">රු. 3,000</strong>
          </div>
        )}

        {/* Included Features List */}
        {(() => {
          const baseFeatures = currentPkgInfo.features || [];
          const displayedFeatures =
            selectedCheckoutPackage !== 'video_course' &&
            !baseFeatures.some((f) => f.includes('මුල සිට'))
              ? [
                  ...baseFeatures,
                  'මුල සිට කොරියානු පාඩම්: Unlimited (සියලුම පාඩම් ලොක් නොවී දිනකට ඇති තරම්)',
                ]
              : baseFeatures;

          if (displayedFeatures.length === 0) return null;
          return (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              {displayedFeatures.map((feat, idx) => (
                <div key={idx} className="flex items-start gap-2 text-slate-700">
                  <CheckCircle2 className={`w-4 h-4 shrink-0 mt-0.5 ${selectedTheme.checkColor}`} />
                  <span className="leading-snug font-medium">{feat}</span>
                </div>
              ))}
            </div>
          );
        })()}

        {/* Helpful Upgrade Callout for Silver/Gold */}
        {selectedCheckoutPackage !== 'premium' && selectedCheckoutPackage !== 'video_course' && (
          <div className="bg-amber-50/90 border border-amber-200 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
            <div className="flex items-start gap-2 text-amber-950">
              <Flame className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>
                තවත් <strong>රු. {(packagePrices.premium.price - currentPkgInfo.price).toLocaleString()}</strong> කින්
                සදාකාලික <strong>Premium Lifetime</strong> පැකේජයට මාරු විය හැක!
              </span>
            </div>
            <button
              type="button"
              onClick={() => handlePackageSwitch('premium')}
              className="min-h-[44px] sm:min-h-0 px-3.5 py-2 sm:py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs sm:text-[11px] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              Premium තෝරන්න
            </button>
          </div>
        )}
      </div>
    </div>
  );

  const renderPromoCodeWidget = () => (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-black text-[#092B63] flex items-center gap-2">
          <Tag className="w-4 h-4 text-amber-600 shrink-0" />
          <span>2. Promo Code (වට්ටම් කේතයක් ඇත්නම් යොදන්න)</span>
        </h2>
        {hasActivePromo && (
          <button
            type="button"
            onClick={handleRemovePromoCode}
            className="text-xs font-bold text-rose-600 hover:underline cursor-pointer"
          >
            ඉවත් කරන්න
          </button>
        )}
      </div>

      {!isPromoEligiblePackage ? (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5 text-xs text-amber-900 font-semibold">
          Promo Code වලංගු වන්නේ <strong>Silver, Gold සහ Premium</strong> පැකේජ ලබා ගැනීමේදී පමණි.
        </div>
      ) : (
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2.5 text-xs">
          {hasActivePromo ? (
            <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-black text-emerald-900 text-xs flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Promo Code: {appliedPromo?.promoCode} සක්‍රියයි!</span>
                </div>
                <div className="text-[11px] text-emerald-800 mt-0.5 tabular-nums">
                  මුල් මිල: <span className="line-through">රු. {originalPrice.toLocaleString()}</span> · වට්ටම:{' '}
                  <strong>- රු. {discountAmount.toLocaleString()}</strong>
                </div>
              </div>
              <div className="text-right">
                <span className="text-[10px] font-bold text-emerald-700 block">අවසන් මුදල</span>
                <span className="text-base font-black text-emerald-900 tabular-nums">
                  රු. {finalPayablePrice.toLocaleString()}
                </span>
              </div>
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={promoCodeInput}
                onChange={(e) => {
                  setPromoCodeInput(e.target.value.toUpperCase());
                  if (promoError) setPromoError('');
                }}
                placeholder="උදා: KASUN10"
                className="flex-1 min-h-[44px] px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white font-mono uppercase tracking-wider text-base sm:text-xs focus:outline-none focus:ring-2 focus:ring-[#092B63]/20 focus:border-[#092B63]"
              />
              <button
                type="button"
                disabled={isApplyingPromo || !promoCodeInput.trim()}
                onClick={() => void handleApplyPromoCode()}
                className="min-h-[44px] px-5 py-2.5 rounded-lg bg-[#092B63] hover:bg-[#164B9B] disabled:opacity-50 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer shrink-0 transition-colors"
              >
                {isApplyingPromo && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>යොදන්න (Apply)</span>
              </button>
            </div>
          )}

          {promoError && (
            <div className="text-[11px] font-bold text-rose-600">{promoError}</div>
          )}
        </div>
      )}
    </div>
  );

  const renderPaymentMethodSelector = () => (
    <div className="space-y-3">
      <div>
        <h2 className="text-base font-black text-[#092B63]">
          3. ගෙවීම් ක්‍රමය තෝරන්න
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          ඔබ කැමති ගෙවීම් ක්‍රමය තේරූ විට දකුණු පස ඇති ඇණවුම් සාරාංශය යටතේ අදාළ ගෙවීම් පියවර දිස්වේ.
        </p>
      </div>

      <div
        className={`grid gap-2.5 text-xs font-bold ${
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
            className={`checkout-card-interactive p-3.5 rounded-xl border text-left flex items-center gap-3 cursor-pointer ${
              paymentMethod === 'payhere'
                ? 'border-indigo-700 bg-indigo-50/90 text-indigo-950 ring-2 ring-indigo-600/25 shadow-sm'
                : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
            }`}
          >
            <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
              paymentMethod === 'payhere' ? 'bg-indigo-700 text-white' : 'bg-slate-100 text-slate-600'
            }`}>
              <CreditCard className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="font-black text-xs leading-tight">Card Payment</div>
              <div className="text-[10px] font-semibold text-slate-500 mt-0.5 truncate">
                Visa / Master / Wallets
              </div>
            </div>
          </button>
        )}

        {paymentMethodsVisibility.bank && (
          <button
            type="button"
            onClick={() => setPaymentMethod('bank')}
            className={`checkout-card-interactive p-3.5 rounded-xl border text-left flex items-center gap-3 cursor-pointer ${
              paymentMethod === 'bank'
                ? 'border-[#092B63] bg-sky-50/90 text-[#092B63] ring-2 ring-[#092B63]/20 shadow-sm'
                : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
            }`}
          >
            <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
              paymentMethod === 'bank' ? 'bg-[#092B63] text-white' : 'bg-slate-100 text-slate-600'
            }`}>
              <Building className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="font-black text-xs leading-tight">Bank Transfer</div>
              <div className="text-[10px] font-semibold text-slate-500 mt-0.5 truncate">
                බැංකු තැන්පතු / Slip
              </div>
            </div>
          </button>
        )}

        {paymentMethodsVisibility.qr && (
          <button
            type="button"
            onClick={() => setPaymentMethod('qr')}
            className={`checkout-card-interactive p-3.5 rounded-xl border text-left flex items-center gap-3 cursor-pointer ${
              paymentMethod === 'qr'
                ? 'border-emerald-700 bg-emerald-50/90 text-emerald-950 ring-2 ring-emerald-700/20 shadow-sm'
                : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
            }`}
          >
            <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
              paymentMethod === 'qr' ? 'bg-emerald-700 text-white' : 'bg-slate-100 text-slate-600'
            }`}>
              <QrCode className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="font-black text-xs leading-tight">LankaQR</div>
              <div className="text-[10px] font-semibold text-slate-500 mt-0.5 truncate">
                Scan &amp; Pay Slip
              </div>
            </div>
          </button>
        )}
      </div>
    </div>
  );

  // Right-Column Dynamic Payment Action Panel (Placed directly below "ඇණවුම් සාරාංශය (Order Summary)")
  const renderRightColumnPaymentExecution = () => {
    if (!isLoggedInStudent && accountMode === 'existing') {
      return (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-2 text-center">
          <LogIn className="w-6 h-6 text-[#092B63] mx-auto" />
          <p className="text-xs font-bold text-slate-800">
            පැකේජය Upgrade කිරීම සඳහා පළමුව වම් පසින් Login වන්න.
          </p>
          <p className="text-[11px] text-slate-500">
            Login වූ වහාම ඔබට මෙතැනින් කෙලින්ම ගෙවීම් සිදු කළ හැක.
          </p>
        </div>
      );
    }

    return (
      <div
        key={paymentMethod}
        className="checkout-panel-enter bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-4"
      >
        {/* CASE 1: Card Payment (PayHere) — Direct Gateway Open, Larger Non-Clickable Banner, NO Submit Button */}
        {paymentMethod === 'payhere' && paymentMethodsVisibility.payhere && (
          <div className="space-y-4 text-xs">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <div className="text-[11px] font-black text-indigo-700 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-indigo-700 shrink-0" />
                  <span>ක්ෂණික කාඩ්පත් ගෙවීම (PayHere)</span>
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  ගෙවීම සම්පූර්ණ වූ සැණින් ගිණුම ස්වයංක්‍රීයව සක්‍රිය වේ.
                </p>
              </div>
            </div>

            {payhereCheckoutError && (
              <div className="bg-amber-50 border border-amber-300 rounded-xl p-3 text-[11px] text-amber-950 space-y-2">
                <p className="font-bold leading-relaxed">{payhereCheckoutError}</p>
                {(paymentMethodsVisibility.bank || paymentMethodsVisibility.qr) && (
                  <div className="flex flex-wrap gap-2">
                    {paymentMethodsVisibility.bank && (
                      <button
                        type="button"
                        onClick={() => setPaymentMethod('bank')}
                        className="px-3 py-1.5 rounded-lg bg-[#092B63] text-white font-bold cursor-pointer"
                      >
                        Bank Transfer තෝරන්න
                      </button>
                    )}
                    {paymentMethodsVisibility.qr && (
                      <button
                        type="button"
                        onClick={() => setPaymentMethod('qr')}
                        className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white font-bold cursor-pointer"
                      >
                        LankaQR තෝරන්න
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              disabled={isPreparingPayHere}
              onClick={() => void handleStartPayHereIntegrationsCheckout()}
              className="payhere-cta-btn group w-full min-h-[56px] py-3.5 sm:py-4 px-4 sm:px-5 rounded-xl bg-gradient-to-r from-[#092B63] via-[#124191] to-[#1B57B2] hover:from-[#0D377E] hover:to-[#2264C9] disabled:opacity-65 text-white font-extrabold text-xs sm:text-sm flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 shadow-md ring-2 ring-indigo-300/60 hover:ring-amber-300/80 cursor-pointer"
            >
              <div className="flex items-center gap-2.5 sm:gap-3">
                {isPreparingPayHere ? (
                  <Loader2 className="w-5 h-5 animate-spin text-amber-300 shrink-0" />
                ) : (
                  <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-white text-[#1A4DFF] font-black text-xs tracking-tight shadow-xs shrink-0">
                    Pay<span className="text-[#FF8A00]">Here</span>
                  </span>
                )}
                <div className="text-left">
                  <div className="font-black tracking-tight text-sm sm:text-base leading-tight tabular-nums">
                    {isPreparingPayHere
                      ? 'PayHere ගෙවීම් පිටුව විවෘත වෙමින්...'
                      : `Card Payment · රු. ${finalPayablePrice.toLocaleString()}`}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 ml-auto shrink-0">
                <span className="inline-flex items-center justify-center bg-white rounded px-1.5 py-0.5 shadow-2xs" aria-label="Visa">
                  <svg viewBox="0 0 48 16" className="h-3.5 w-auto" role="img" aria-hidden="true">
                    <text x="1" y="13" fill="#1A1F71" fontFamily="Arial, sans-serif" fontWeight="900" fontStyle="italic" fontSize="14" letterSpacing="-0.5">
                      VISA
                    </text>
                  </svg>
                </span>
                <span className="inline-flex items-center justify-center bg-white rounded px-1.5 py-0.5 shadow-2xs" aria-label="Mastercard">
                  <svg viewBox="0 0 36 22" className="h-3.5 w-auto" role="img" aria-hidden="true">
                    <circle cx="13" cy="11" r="8" fill="#EB001B" />
                    <circle cx="23" cy="11" r="8" fill="#F79E1B" fillOpacity="0.9" />
                  </svg>
                </span>
                <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-white/15 group-hover:bg-white/25 transition-colors ml-1">
                  <ArrowRight className="w-4 h-4 text-amber-300 payhere-cta-arrow" />
                </span>
              </div>
            </button>

            {/* Larger Non-Clickable PayHere Trust Banner (Zero external redirect) */}
            <div className="bg-slate-900 rounded-xl p-4 space-y-2.5 text-center">
              <div
                className="mx-auto w-full max-w-[300px] rounded-lg overflow-hidden select-none pointer-events-none flex justify-center"
                aria-label="PayHere Supported Payment Methods"
              >
                {bannerImgFailed ? (
                  <div className="w-full py-3 px-4 bg-[#092B63] text-white rounded-lg text-xs font-black tracking-tight flex items-center justify-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-amber-300" />
                    <span>PayHere Verified · Visa · MasterCard · Amex · FriMi · Genie</span>
                  </div>
                ) : (
                  <img
                    src="https://www.payhere.lk/downloads/images/payhere_square_banner_dark.png"
                    alt="PayHere Supported Payment Methods"
                    width={300}
                    referrerPolicy="no-referrer"
                    onError={() => setBannerImgFailed(true)}
                    className="w-full h-auto block"
                    draggable={false}
                  />
                )}
              </div>
              <div className="flex flex-wrap items-center justify-center gap-1.5 text-[11px] font-semibold text-slate-300">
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
              </div>
            </div>
          </div>
        )}

        {/* CASE 2: Bank Transfer (Bank Details + Transaction ID + Slip Upload + Submit Button) */}
        {paymentMethod === 'bank' && paymentMethodsVisibility.bank && (
          <div className="space-y-4 text-xs">
            <div className="border-b border-slate-100 pb-2.5">
              <h3 className="font-black text-sm text-[#092B63] flex items-center gap-1.5">
                <Building className="w-4 h-4 text-[#092B63]" />
                <span>බැංකු තැන්පතු විස්තර (Bank Transfer)</span>
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                පහත ගිණුමට මුදල් තැන්පත් කර Transaction ID සහ ස්ලිප්පත Submit කරන්න.
              </p>
            </div>

            {displayBanks.length === 0 ? (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-center text-slate-500">
                දැනට සක්‍රිය බැංකු ගිණුම් තොරතුරු එක් කර නොමැත.
              </div>
            ) : (
              <div className="space-y-2.5">
                {displayBanks.map((acc) => (
                  <div
                    key={acc.id}
                    className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2"
                  >
                    <div className="flex items-center gap-2.5 border-b border-slate-200 pb-2">
                      <div className="w-10 h-10 rounded-lg bg-white border border-slate-200 flex items-center justify-center overflow-hidden shrink-0">
                        {acc.logoUrl?.trim() && !failedImages[`bank_${acc.id}`] ? (
                          <img
                            src={acc.logoUrl.trim()}
                            alt={acc.bankName}
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setFailedImages((prev) => ({ ...prev, [`bank_${acc.id}`]: true }))
                            }
                            className="w-full h-full object-contain p-1"
                          />
                        ) : (
                          <Building className="w-5 h-5 text-[#092B63]" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="font-extrabold text-slate-900 text-xs sm:text-sm truncate">
                          {acc.bankName}
                        </div>
                        {acc.branch && (
                          <div className="text-[11px] text-slate-500 truncate">
                            ශාඛාව: {acc.branch}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex justify-between items-center gap-2 text-[11px]">
                      <span className="text-slate-500">ගිණුමේ නම:</span>
                      <span className="font-bold text-slate-900 text-right break-words">
                        {acc.accountName}
                      </span>
                    </div>

                    <div className="flex justify-between items-center gap-2 text-[11px]">
                      <span className="text-slate-500">ගිණුම් අංකය:</span>
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="font-mono font-black text-slate-900 text-xs tabular-nums break-all">
                          {acc.accountNumber}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyAccount(acc.id, acc.accountNumber)}
                          className="text-blue-700 hover:text-blue-900 min-w-[40px] min-h-[40px] sm:min-w-0 sm:min-h-0 p-1.5 rounded-lg hover:bg-blue-100 cursor-pointer shrink-0 flex items-center justify-center"
                          title="Copy Account Number"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        {copiedBankId === acc.id && (
                          <span className="text-[10px] text-emerald-600 font-bold">Copied!</span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* CASE 3: LankaQR (QR Scan Details + Transaction ID + Slip Upload + Submit Button) */}
        {paymentMethod === 'qr' && paymentMethodsVisibility.qr && (
          <div className="space-y-4 text-xs">
            <div className="border-b border-slate-100 pb-2.5">
              <h3 className="font-black text-sm text-emerald-800 flex items-center gap-1.5">
                <QrCode className="w-4 h-4 text-emerald-700" />
                <span>LankaQR මගින් ගෙවන්න</span>
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                පහත QR කේතය ස්කෑන් කර ගෙවීමෙන් පසු Transaction ID සහ ස්ලිප්පත Submit කරන්න.
              </p>
            </div>

            {displayQrMethods.length === 0 ? (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-center text-slate-500">
                දැනට QR කේතයක් Upload කර නොමැත.
              </div>
            ) : (
              <div className="space-y-3">
                {displayQrMethods.map((qr) => (
                  <div
                    key={qr.id}
                    className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-center space-y-2.5"
                  >
                    <div className="font-extrabold text-slate-900 truncate">{qr.title}</div>
                    <div className="flex justify-center">
                      <div className="p-2.5 bg-white rounded-xl border border-slate-200 shadow-xs">
                        {qr.qrCodeUrl?.trim() && !failedImages[`qr_${qr.id}`] ? (
                          <img
                            src={qr.qrCodeUrl.trim()}
                            alt={`${qr.title} QR Code`}
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setFailedImages((prev) => ({ ...prev, [`qr_${qr.id}`]: true }))
                            }
                            className="w-40 h-40 max-w-full object-contain mx-auto"
                          />
                        ) : (
                          <div className="w-40 h-40 flex items-center justify-center bg-slate-50 rounded-lg">
                            <QrCode className="w-12 h-12 text-slate-400" />
                          </div>
                        )}
                      </div>
                    </div>
                    {qr.merchantName && (
                      <p className="text-[11px] text-slate-600 font-semibold">
                        Pay to: {qr.merchantName}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Shared Transaction ID + Slip Upload + Submit Button (ONLY for Bank Transfer & LankaQR) */}
        {(paymentMethod === 'bank' || paymentMethod === 'qr') && (
          <div className="space-y-3.5 pt-2 border-t border-slate-200 text-xs">
            {hasActivePromo && (
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-3.5 py-2 flex items-center justify-between gap-2 text-[11px]">
                <span className="font-bold text-emerald-900">
                  Promo ({appliedPromo?.promoCode}) පසු ගෙවිය යුතු මුදල:
                </span>
                <span className="text-sm font-black text-emerald-900 tabular-nums">
                  රු. {finalPayablePrice.toLocaleString()}
                </span>
              </div>
            )}

            <div>
              <label htmlFor="checkout-txn-id" className="block font-bold text-slate-700 mb-1">
                Transaction ID / Reference Number (ගනුදෙනු අංකය) *
              </label>
              <input
                id="checkout-txn-id"
                type="text"
                required
                value={transactionId}
                onChange={(e) => setTransactionId(e.target.value)}
                placeholder="උදා: TXN-99823412 හෝ බැංකු රිසිට්පත් අංකය"
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-lg border border-slate-300 text-base sm:text-xs focus:outline-none focus:ring-2 focus:ring-[#092B63]/20 focus:border-[#092B63]"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Payment Slip / Receipt පත Upload කරන්න (පින්තූරය හෝ PDF) *
              </label>
              <div className="border-2 border-dashed border-slate-300 rounded-xl p-4 text-center bg-slate-50/70 hover:bg-slate-50 transition-colors">
                <input
                  type="file"
                  accept="image/*,.pdf"
                  onChange={handleFileUpload}
                  className="hidden"
                  id="slip-upload-input"
                />
                <label htmlFor="slip-upload-input" className="cursor-pointer block py-1">
                  <Upload className="w-6 h-6 text-[#092B63] mx-auto mb-1.5" />
                  <span className="font-bold text-[#092B63] hover:underline">
                    {slipFile ? 'ස්ලිප් පත වෙනස් කරන්න' : 'ස්ලිප් පත තෝරන්න (Select Slip Image / PDF)'}
                  </span>
                  <p className="text-[10px] text-slate-500 mt-1">JPG, PNG, PDF උපරිම 10MB</p>
                </label>
              </div>

              {(slipFile || slipRawFile) && (
                <div className="mt-2 p-2.5 bg-emerald-50 border border-emerald-200 rounded-lg flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {isPdfSlip || !slipFile ? (
                      <div className="w-10 h-10 rounded border border-emerald-300 bg-white flex items-center justify-center shrink-0">
                        <FileText className="w-5 h-5 text-red-600" />
                      </div>
                    ) : (
                      <img
                        src={slipFile}
                        alt="Slip Preview"
                        className="w-10 h-10 object-cover rounded border shrink-0"
                      />
                    )}
                    <div className="min-w-0">
                      <span className="text-xs text-emerald-800 font-bold block">
                        ස්ලිප් පත සාර්ථකව තෝරාගන්නා ලදී
                      </span>
                      {slipFileName && (
                        <span className="text-[10px] text-emerald-700 truncate block">{slipFileName}</span>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => {
                      setSlipFile(null);
                      setSlipRawFile(null);
                      setSlipFileName(null);
                      setIsPdfSlip(false);
                    }}
                    className="min-h-[36px] px-2 text-xs text-red-600 hover:underline font-semibold shrink-0 cursor-pointer"
                  >
                    ඉවත් කරන්න
                  </button>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full min-h-[48px] justify-center px-5 py-3 rounded-xl text-sm font-black text-white bg-gradient-to-r from-[#092B63] to-[#164B9B] hover:from-[#0C3578] hover:to-[#1C5CC0] disabled:opacity-70 shadow-sm flex items-center gap-2 transition-all cursor-pointer"
            >
              {isSubmitting && <Loader2 className="w-4 h-4 animate-spin shrink-0" />}
              <span>
                {isSubmitting ? 'සුරකිමින් පවතී...' : 'ගෙවීම් විස්තර Submit කරන්න'}
              </span>
              <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
            </button>
          </div>
        )}
      </div>
    );
  };

  const renderOrderSummarySidebar = () => (
    <aside className="lg:col-span-5 min-w-0 lg:sticky lg:top-24 space-y-4">
      {/* International Deep Royal Blue Order Summary Panel */}
      <div className="rounded-2xl bg-gradient-to-br from-[#061A40] via-[#092B63] to-[#114294] text-white p-5 sm:p-6 shadow-md space-y-4">
        <div className="border-b border-white/15 pb-3.5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-sky-300">
            ඇණවුම් සාරාංශය (Order Summary)
          </div>
          <h2 className="text-xl font-black text-white mt-1">
            {currentPkgInfo.name}
          </h2>
          <p className="text-xs text-blue-100 mt-0.5">
            වලංගු කාලය: <strong className="text-amber-300">{currentPkgInfo.duration}</strong>
          </p>
        </div>

        {(isLoggedInStudent || fullName.trim() || whatsapp.trim()) && (
          <div className="space-y-1.5 text-xs border-b border-white/15 pb-3.5">
            <div className="text-[11px] font-bold text-sky-300">සිසුවාගේ තොරතුරු</div>
            <div className="flex justify-between gap-2">
              <span className="text-blue-200">නම:</span>
              <span className="font-bold text-white text-right">
                {isLoggedInStudent ? currentUser.name : fullName.trim() || '—'}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-blue-200">WhatsApp:</span>
              <span className="font-mono font-bold text-white tabular-nums">
                {isLoggedInStudent ? currentUser.whatsapp : whatsapp.trim() || '—'}
              </span>
            </div>
          </div>
        )}

        <div className="space-y-2 text-xs">
          <div className="flex items-center justify-between text-blue-100">
            <span>පැකේජ ගාස්තුව</span>
            <span className="font-bold text-white tabular-nums">
              රු. {originalPrice.toLocaleString()}
            </span>
          </div>
          {hasActivePromo && (
            <div className="flex items-center justify-between text-emerald-300 font-bold">
              <span>Promo වට්ටම ({appliedPromo?.promoCode})</span>
              <span className="tabular-nums">- රු. {discountAmount.toLocaleString()}</span>
            </div>
          )}
          <div className="pt-3 border-t border-white/15 flex items-center justify-between">
            <span className="font-extrabold text-white text-sm">ගෙවිය යුතු මුළු මුදල</span>
            <span className="text-2xl sm:text-3xl font-black text-amber-300 tabular-nums">
              රු. {finalPayablePrice.toLocaleString()}
            </span>
          </div>
        </div>

        <div className="bg-white/10 border border-white/15 rounded-xl p-3 space-y-1.5 text-[11px] text-blue-100">
          <div className="flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />
            <span>Visa, MasterCard, Amex, FriMi, Genie, Google Pay, Bank Transfer සහ LankaQR සහය දක්වයි.</span>
          </div>
          <div className="flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-sky-300 shrink-0 mt-0.5" />
            <span>ගෙවීම තහවුරු වූ වහාම ගිණුම සක්‍රිය කෙරේ.</span>
          </div>
        </div>
      </div>

      {/* Dynamic Payment Execution Directly Below Order Summary */}
      {renderRightColumnPaymentExecution()}
    </aside>
  );

  // ==================== CONFIRMATION SCREEN AFTER BANK / QR ORDER SUBMISSION ====================
  if (orderSubmitted) {
    return (
      <section className="bg-gradient-to-b from-slate-50 via-blue-50/35 to-slate-50 min-h-[calc(100vh-80px)] py-8 sm:py-12 pb-[max(2rem,env(safe-area-inset-bottom))] overflow-x-hidden">
        <div className="max-w-2xl mx-auto px-3.5 sm:px-6 checkout-section-enter">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-10 text-center space-y-6">
            <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 mx-auto flex items-center justify-center">
              <CheckCircle2 className="w-10 h-10" />
            </div>

            <div className="space-y-2">
              <h1 className="text-2xl font-black text-[#092B63]">
                {isLoggedInStudent
                  ? selectedCheckoutPackage === 'video_course'
                    ? 'සම්පූර්ණ වීඩියෝ පාඨමාලා ඉල්ලීම සාර්ථකව ලැබුණි!'
                    : `${currentPkgInfo.name} Upgrade ඉල්ලීම සාර්ථකව ලැබුණි!`
                  : 'ඔබගේ ලියාපදිංචි විස්තර සහ ගෙවීම් ස්ලිප්පත සාර්ථකව ලැබුණි!'}
              </h1>
              <p className="text-xs text-slate-600 tabular-nums">
                ඇණවුම් අංකය (Transaction ID): <strong className="text-slate-900">{transactionId}</strong>
              </p>
            </div>

            {isLoggedInStudent ? (
              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 text-left space-y-2.5">
                <div className="flex items-center gap-2 text-emerald-900 font-extrabold text-sm">
                  <Sparkles className="w-5 h-5 text-emerald-600 shrink-0" />
                  <span>ඔබගේ දැනට පවතින ගිණුමට ස්වයංක්‍රීයව එක් වේ:</span>
                </div>
                <p className="text-xs text-emerald-950 leading-relaxed">
                  Admin විසින් ඔබගේ ගෙවීම් ස්ලිප්පත පරීක්ෂා කළ වහාම, දැනට පවතින{' '}
                  <strong>{currentUser.username || currentUser.whatsapp}</strong> ගිණුමට{' '}
                  <strong>{currentPkgInfo.name}</strong> සක්‍රිය වනු ඇත.
                </p>
              </div>
            ) : (
              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 text-left space-y-3">
                <div className="flex items-center gap-2 text-emerald-900 font-extrabold text-sm">
                  <MessageSquare className="w-5 h-5 text-emerald-600 shrink-0" />
                  <span>WhatsApp මගින් ලොගින් තොරතුරු ලබාදීම:</span>
                </div>
                <p className="text-xs text-emerald-950 font-medium leading-relaxed">
                  ඔබ ලබා දී ඇති WhatsApp අංකයට (<strong className="underline">{whatsapp}</strong>)
                  ලියාපදිංචි <strong>Username</strong> සහ <strong>Password</strong> පැය{' '}
                  <strong>2ත් පැය 6ත්</strong> අතර කාලයක් තුළදී EPS Sri Lanka පරිපාලකවරයෙකු (Admin)
                  විසින් WhatsApp මගින් එවනු ලැබේ.
                </p>
              </div>
            )}

            <div className="pt-2">
              <button
                type="button"
                onClick={resetAndClose}
                className="min-h-[44px] px-6 py-3 rounded-xl text-xs sm:text-sm font-bold text-white bg-[#092B63] hover:bg-[#164B9B] transition-colors cursor-pointer"
              >
                {isLoggedInStudent ? 'ඩෑෂ්බෝඩ් එකට යන්න' : 'මුල් පිටුවට යන්න'}
              </button>
            </div>
          </div>
        </div>
      </section>
    );
  }

  const leftColumnContent = (
    <div className="lg:col-span-7 min-w-0 space-y-6 checkout-section-enter">
      {/* Logged-in Student Account Strip OR Guest Registration/Login Switch */}
      {isLoggedInStudent ? (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-bold text-indigo-700">
              දැනට සක්‍රිය ගිණුම
            </div>
            <div className="text-base font-black text-slate-900 mt-0.5 flex flex-wrap items-center gap-2">
              <span>{studentCurrentPkgInfo.name}</span>
              <span className="text-xs font-bold text-emerald-700">· {getValidityText()}</span>
            </div>
            <div className="text-xs text-slate-500 mt-0.5">
              {currentUser.name} · WhatsApp: <span className="font-mono">{currentUser.whatsapp}</span>
            </div>
          </div>

          <div className="text-left sm:text-right border-t sm:border-t-0 pt-2.5 sm:pt-0 border-slate-100">
            <div className="text-[11px] font-bold text-slate-500">තෝරාගත් Upgrade පැකේජය</div>
            <div className="text-base font-black text-[#092B63] tabular-nums">
              {currentPkgInfo.name} · රු. {finalPayablePrice.toLocaleString()}
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 sm:p-6 space-y-5">
          {/* Guest Account Mode Switcher */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-1.5 bg-[#061A40] rounded-2xl border border-[#092B63] shadow-inner text-xs">
            <button
              type="button"
              onClick={() => {
                setAccountMode('new');
                setLoginError('');
              }}
              className={`min-h-[44px] py-2.5 px-3.5 rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer border ${
                accountMode === 'new'
                  ? 'bg-amber-400 text-[#061A40] border-amber-300 font-black shadow-md'
                  : 'bg-[#0E3170] text-blue-100 border-blue-400/30 hover:bg-[#174494] hover:text-white font-bold'
              }`}
            >
              {accountMode === 'new' && <CheckCircle2 className="w-4 h-4 text-[#061A40] shrink-0" />}
              <span>නව ගිණුමක් සඳහා</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setAccountMode('existing');
                setLoginError('');
              }}
              className={`min-h-[44px] py-2.5 px-3.5 rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer border ${
                accountMode === 'existing'
                  ? 'bg-amber-400 text-[#061A40] border-amber-300 font-black shadow-md'
                  : 'bg-[#0E3170] text-blue-100 border-blue-400/30 hover:bg-[#174494] hover:text-white font-bold'
              }`}
            >
              {accountMode === 'existing' ? (
                <CheckCircle2 className="w-4 h-4 text-[#061A40] shrink-0" />
              ) : (
                <UserCheck className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>දැනටමත් ගිණුමක් ඇත (Upgrade)</span>
            </button>
          </div>

          {accountMode === 'existing' ? (
            <form onSubmit={handleQuickExistingLogin} className="space-y-4">
              <div className="bg-sky-50/80 border border-sky-200 rounded-xl p-4 space-y-1">
                <h2 className="text-sm font-black text-[#092B63]">
                  ඔබගේ ගිණුමට Login වී Upgrade වන්න
                </h2>
                <p className="text-xs text-slate-600">
                  Login වූ වහාම නව ගිණුමක් සෑදීමකින් තොරව කෙලින්ම <strong>{currentPkgInfo.name}</strong> වෙත Upgrade විය හැක.
                </p>
              </div>

              {loginError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 font-semibold">
                  {loginError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label htmlFor="pkg-login-identifier" className="block font-bold text-slate-700 mb-1">
                    Username *
                  </label>
                  <input
                    id="pkg-login-identifier"
                    name="username"
                    type="text"
                    autoComplete="username"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    required
                    value={loginIdentifier}
                    onChange={(e) => setLoginIdentifier(e.target.value)}
                    placeholder="Username"
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-lg border border-slate-300 text-base sm:text-xs focus:outline-none focus:ring-2 focus:ring-[#092B63]/20 focus:border-[#092B63]"
                  />
                </div>
                <div>
                  <label htmlFor="pkg-login-password" className="block font-bold text-slate-700 mb-1">
                    Password *
                  </label>
                  <div className="relative">
                    <input
                      id="pkg-login-password"
                      name="password"
                      type={showLoginPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      required
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="Password"
                      className="w-full min-h-[44px] px-3.5 py-2.5 pr-11 rounded-lg border border-slate-300 text-base sm:text-xs focus:outline-none focus:ring-2 focus:ring-[#092B63]/20 focus:border-[#092B63]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPassword((prev) => !prev)}
                      aria-label={showLoginPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-1 top-1/2 -translate-y-1/2 bg-transparent text-slate-600 hover:text-slate-900 min-w-[40px] min-h-[40px] flex items-center justify-center cursor-pointer"
                      tabIndex={-1}
                    >
                      {showLoginPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={isLoggingIn}
                  className="w-full sm:w-auto min-h-[44px] px-6 py-2.5 rounded-xl text-xs font-bold text-white bg-[#092B63] hover:bg-[#164B9B] disabled:opacity-60 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <LogIn className="w-4 h-4" />
                  <span>{isLoggingIn ? 'පරීක්ෂා වෙමින්...' : 'Login වී Upgrade කරන්න'}</span>
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-4">
              <div>
                <h2 className="text-base font-black text-[#092B63]">
                  සිසුවාගේ තොරතුරු (ලියාපදිංචි විස්තර)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  ගිණුම සක්‍රිය කළ පසු Username සහ Password ඔබගේ WhatsApp අංකයට එවනු ලැබේ.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label htmlFor="pkg-reg-fullname" className="block font-bold text-slate-700 mb-1">
                    සම්පූර්ණ නම *
                  </label>
                  <input
                    id="pkg-reg-fullname"
                    name="name"
                    type="text"
                    autoComplete="name"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="උදා: කසුන් මධුශංක"
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-lg border border-slate-300 text-base sm:text-xs focus:outline-none focus:ring-2 focus:ring-[#092B63]/20 focus:border-[#092B63]"
                  />
                </div>

                <div>
                  <label htmlFor="pkg-reg-whatsapp" className="block font-bold text-slate-700 mb-1">
                    WhatsApp දුරකථන අංකය *
                  </label>
                  <input
                    id="pkg-reg-whatsapp"
                    name="tel"
                    type="tel"
                    autoComplete="tel"
                    inputMode="tel"
                    required
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    placeholder="07X XXX XXXX"
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-lg border border-slate-300 text-base sm:text-xs focus:outline-none focus:ring-2 focus:ring-[#092B63]/20 focus:border-[#092B63]"
                  />
                </div>

                <div>
                  <label htmlFor="pkg-reg-email" className="block font-bold text-slate-700 mb-1">
                    Email ලිපිනය (විකල්ප)
                  </label>
                  <input
                    id="pkg-reg-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    inputMode="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@gmail.com"
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-lg border border-slate-300 text-base sm:text-xs focus:outline-none focus:ring-2 focus:ring-[#092B63]/20 focus:border-[#092B63]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label htmlFor="pkg-reg-nic" className="block font-bold text-slate-700 mb-1">
                      NIC (විකල්ප)
                    </label>
                    <input
                      id="pkg-reg-nic"
                      name="nic"
                      type="text"
                      autoCapitalize="characters"
                      spellCheck={false}
                      value={nic}
                      onChange={(e) => setNic(e.target.value)}
                      placeholder="1998..."
                      className="w-full min-h-[44px] px-3 py-2.5 rounded-lg border border-slate-300 text-base sm:text-xs focus:outline-none focus:ring-2 focus:ring-[#092B63]/20 focus:border-[#092B63]"
                    />
                  </div>
                  <div>
                    <label htmlFor="pkg-reg-city" className="block font-bold text-slate-700 mb-1">
                      නගරය
                    </label>
                    <input
                      id="pkg-reg-city"
                      name="city"
                      type="text"
                      autoComplete="address-level2"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="කොළඹ"
                      className="w-full min-h-[44px] px-3 py-2.5 rounded-lg border border-slate-300 text-base sm:text-xs focus:outline-none focus:ring-2 focus:ring-[#092B63]/20 focus:border-[#092B63]"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Package Selection, Details, Promo Code & Payment Method Selector */}
      {(isLoggedInStudent || accountMode === 'new') && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 sm:p-6 space-y-7">
          {renderPackageSelectionAndDetails()}

          <div className="border-t border-slate-100 pt-6">
            {renderPromoCodeWidget()}
          </div>

          <div className="border-t border-slate-100 pt-6">
            {renderPaymentMethodSelector()}
          </div>
        </div>
      )}
    </div>
  );

  return (
    <section className="bg-gradient-to-b from-slate-50 via-blue-50/35 to-slate-50 min-h-[calc(100vh-80px)] py-6 sm:py-10 pb-[max(2rem,env(safe-area-inset-bottom))] overflow-x-hidden">
      <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 space-y-6">
        {/* Top Page Header Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-5">
          <div className="space-y-1">
            <button
              type="button"
              onClick={resetAndClose}
              className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-0 py-1.5 sm:py-0 text-xs font-bold text-slate-600 hover:text-[#092B63] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{isLoggedInStudent ? 'ඩෑෂ්බෝඩ් එකට ආපසු' : 'මුල් පිටුවට ආපසු'}</span>
            </button>
            <h1 className="text-xl sm:text-3xl font-black text-[#092B63] tracking-tight">
              {isLoggedInStudent ? 'පැකේජය Upgrade හා ගෙවීම්' : 'පැකේජ මිලදී ගැනීම්'}
            </h1>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
              <span className="font-semibold text-indigo-700">Card Payment</span>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-[#092B63]">Bank Transfer</span>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-emerald-700">LankaQR</span>
            </div>
          </div>
        </div>

        {/* Dedicated 2-Column Checkout Split: Left = Package Selection/Details + Promo + Payment Method | Right = Blue Order Summary + Dynamic Payment Action */}
        {!isLoggedInStudent && accountMode === 'existing' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
            {leftColumnContent}
            {renderOrderSummarySidebar()}
          </div>
        ) : (
          <form
            onSubmit={handleSubmitOrder}
            className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start"
          >
            {leftColumnContent}
            {renderOrderSummarySidebar()}
          </form>
        )}
      </div>
    </section>
  );
};
