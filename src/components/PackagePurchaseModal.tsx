import React, { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { CheckoutPackageSelection, PromoCodeValidation, VIDEO_COURSE_PRICES } from '../types';
import {
  AlertTriangle,
  ArrowRight,
  Building,
  CheckCircle2,
  Copy,
  CreditCard,
  ExternalLink,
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
  X,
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
    activeModal,
    setActiveModal,
    selectedCheckoutPackage,
    setSelectedCheckoutPackage,
    bankSettings,
    bankAccounts,
    paymentQrMethods,
    packages,
    currentUser,
    login,
    submitPaymentOrder,
    validatePromoCode,
    setNotification,
  } = useApp();

  const isLoggedInStudent = currentUser?.role === 'student';

  // Multi-step state for NEW student checkout: 1: Details, 2: Package, 3: Payment & Slip, 4: Success
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  // Step state for LOGGED-IN student fast upgrade: 1: Package + Payment + Slip, 2: Success
  const [upgradeDone, setUpgradeDone] = useState(false);

  // Guest mode switcher inside Step 1: 'new' (register new account) vs 'existing' (quick login to upgrade)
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

  // Payment Fields (Shared)
  const [paymentMethod, setPaymentMethod] = useState<'bank' | 'qr' | 'payhere'>('bank');
  const [transactionId, setTransactionId] = useState('');
  const [slipFile, setSlipFile] = useState<string | null>(null);
  const [slipRawFile, setSlipRawFile] = useState<File | null>(null);
  const [slipFileName, setSlipFileName] = useState<string | null>(null);
  const [isPdfSlip, setIsPdfSlip] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isPreparingPayHere, setIsPreparingPayHere] = useState(false);
  const [payhereCheckoutError, setPayhereCheckoutError] = useState('');
  const [payhereDomainWarning, setPayhereDomainWarning] = useState<{
    currentHost: string;
    registeredDomain: string;
    liveSiteUrl: string;
    isWwwMismatch: boolean;
  } | null>(null);
  const [showManualPayHereForm, setShowManualPayHereForm] = useState(false);
  const [copiedBankId, setCopiedBankId] = useState<string | null>(null);

  // Reset transient confirmation states when modal opens & auto-apply ?promo= affiliate link param
  useEffect(() => {
    let cancelled = false;
    if (activeModal === 'checkout') {
      setUpgradeDone(false);
      setStep(1);
      setAccountMode('new');
      setLoginError('');
      setShowManualPayHereForm(false);
      setIsPreparingPayHere(false);
      setPayhereCheckoutError('');
      setPayhereDomainWarning(null);
      try {
        const qp = new URLSearchParams(window.location.search).get('promo');
        const cleanedCode = qp ? qp.trim().toUpperCase() : '';
        if (cleanedCode) {
          setPromoCodeInput(cleanedCode);
          if (!appliedPromo?.valid || appliedPromo.promoCode !== cleanedCode) {
            let basePrice = 1500;
            if (selectedCheckoutPackage === 'video_course') {
              basePrice =
                currentUser?.role === 'student'
                  ? VIDEO_COURSE_PRICES[currentUser?.packageTier || 'free']
                  : VIDEO_COURSE_PRICES.free;
            } else {
              const found = packages.find((p) => p.tier === selectedCheckoutPackage);
              if (found) {
                basePrice = found.discountedPrice;
              } else {
                basePrice =
                  selectedCheckoutPackage === 'silver'
                    ? 1500
                    : selectedCheckoutPackage === 'gold'
                    ? 4500
                    : 6000;
              }
            }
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
  }, [activeModal]);

  if (activeModal !== 'checkout') return null;

  const studentCurrentTier = currentUser?.packageTier || 'free';

  const getPkgInfo = (tier: 'free' | CheckoutPackageSelection) => {
    if (tier === 'video_course') {
      const price = isLoggedInStudent
        ? VIDEO_COURSE_PRICES[studentCurrentTier]
        : VIDEO_COURSE_PRICES.free;
      return {
        name: 'පාඩම් 60 වීඩියෝ පැකේජය',
        price,
        duration: 'ජීවිත කාලයටම (Life Time)',
      };
    }
    const found = packages.find((p) => p.tier === tier);
    if (found) {
      return {
        name: found.name,
        price: found.discountedPrice,
        duration: found.durationText,
      };
    }
    if (tier === 'free') {
      return { name: 'Free Package', price: 0, duration: 'නොමිලේ' };
    }
    return tier === 'silver'
      ? { name: 'Silver Package', price: 1500, duration: 'මාස 1ක් (දින 30)' }
      : tier === 'gold'
      ? { name: 'Gold Package', price: 4500, duration: 'මාස 6ක් (දින 180)' }
      : { name: 'Premium Package', price: 6000, duration: 'Unlimited (සදහටම)' };
  };

  const packagePrices: Record<CheckoutPackageSelection, { name: string; price: number; duration: string }> = {
    silver: getPkgInfo('silver'),
    gold: getPkgInfo('gold'),
    premium: getPkgInfo('premium'),
    video_course: getPkgInfo('video_course'),
  };

  const currentPkgInfo = packagePrices[selectedCheckoutPackage];
  const studentCurrentPkgInfo = getPkgInfo(studentCurrentTier);

  const originalPrice = currentPkgInfo.price;
  const hasActivePromo = Boolean(appliedPromo?.valid && appliedPromo.promoCode);
  const discountAmount = hasActivePromo ? Number(appliedPromo?.discountAmount ?? 0) : 0;
  const finalPayablePrice = hasActivePromo
    ? Math.max(0, Number(appliedPromo?.finalAmount ?? originalPrice))
    : originalPrice;

  const handleApplyPromoCode = async (overrideCode?: string, targetTier?: CheckoutPackageSelection) => {
    const code = (overrideCode ?? promoCodeInput).trim().toUpperCase();
    const pkgTier = targetTier ?? selectedCheckoutPackage;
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
    setPayhereDomainWarning(null);
    setPayhereCheckoutError('');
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

  const handleStartPayHereIntegrationsCheckout = async (forceSubmit = false) => {
    if (isPreparingPayHere) return;
    setPayhereCheckoutError('');
    if (forceSubmit) {
      setPayhereDomainWarning(null);
    }

    const effectiveName = isLoggedInStudent ? currentUser.name : fullName.trim();
    const effectiveWhatsapp = isLoggedInStudent ? currentUser.whatsapp : whatsapp.trim();
    if (!effectiveName || !effectiveWhatsapp) {
      setPayhereCheckoutError('කරුණාකර ඔබගේ සම්පූර්ණ නම සහ WhatsApp අංකය ඇතුළත් කර නැවත උත්සාහ කරන්න.');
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
        environment?: string;
        currentHost?: string;
        registeredDomain?: string;
        domainAuthorized?: boolean;
        isWwwMismatch?: boolean;
        liveSiteUrl?: string;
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
          sessionData.error || 'PayHere Checkout ආරම්භ කිරීමට නොහැකි විය. කරුණාකර නැවත උත්සාහ කරන්න.'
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
          'PayHere Integrations (Merchant ID & Merchant Secret) සේවාදායකයේ (Server Secrets) තවම සකසා නොමැත. එතෙක් Bank Transfer හෝ LankaQR මගින් ගෙවීම් සිදු කළ හැක.'
        );
        return;
      }

      if (sessionData.domainAuthorized === false && !forceSubmit) {
        setIsPreparingPayHere(false);
        const regDomain = sessionData.registeredDomain || 'epssrilanka.lk';
        setPayhereDomainWarning({
          currentHost: sessionData.currentHost || window.location.hostname,
          registeredDomain: regDomain,
          liveSiteUrl:
            sessionData.liveSiteUrl ||
            `https://${regDomain}/?checkout=${encodeURIComponent(selectedCheckoutPackage)}`,
          isWwwMismatch: Boolean(sessionData.isWwwMismatch),
        });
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

    // Logged in! Modal stays open and automatically switches to fast logged-in upgrade mode.
    setLoginPassword('');
  };

  const handleProceedToStep2 = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !whatsapp.trim()) {
      setNotification('කරුණාකර ඔබගේ නම සහ WhatsApp අංකය ඇතුළත් කරන්න.');
      return;
    }
    setStep(2);
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transactionId.trim()) {
      setNotification('කරුණාකර ගෙවීම් Transaction ID හෝ Reference අංකය ඇතුළත් කරන්න.');
      return;
    }
    if (paymentMethod !== 'payhere' && !slipRawFile && !slipFile) {
      setNotification('කරුණාකර ඔබගේ බැංකු ගෙවීම් Slip පත Upload කරන්න.');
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
    if (!effectivePromo && typedPromo) {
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

    if (isLoggedInStudent) {
      setUpgradeDone(true);
    } else {
      setStep(4);
    }
  };

  const resetAndClose = () => {
    if (isSubmitting || isLoggingIn) return;
    setActiveModal(null);
    setStep(1);
    setUpgradeDone(false);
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
  };

  const renderPromoCodeWidget = () => (
    <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2.5 text-xs">
      <div className="flex items-center justify-between gap-2">
        <label className="font-extrabold text-slate-800 flex items-center gap-1.5">
          <Tag className="w-3.5 h-3.5 text-[#092B63]" />
          <span>Promo Code (වට්ටම් කේතයක් ඇත්නම් යොදන්න)</span>
        </label>
        {hasActivePromo && (
          <button
            type="button"
            onClick={handleRemovePromoCode}
            className="text-[11px] font-bold text-rose-600 hover:underline cursor-pointer"
          >
            ඉවත් කරන්න
          </button>
        )}
      </div>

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
            <span className="text-[10px] font-bold text-emerald-700 block uppercase">අවසන් මුදල</span>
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
            className="flex-1 px-3 py-2 rounded-lg border border-slate-300 bg-white font-mono uppercase tracking-wider text-xs focus:outline-none focus:ring-2 focus:ring-[#092B63]/20 focus:border-[#092B63]"
          />
          <button
            type="button"
            disabled={isApplyingPromo || !promoCodeInput.trim()}
            onClick={() => void handleApplyPromoCode()}
            className="px-4 py-2 rounded-lg bg-[#092B63] hover:bg-[#164B9B] disabled:opacity-50 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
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
  );

  const renderPaymentDetailsAndSlipForm = (showBackToStep2: boolean) => (
    <>
      {/* Payment Method Switcher */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs font-bold">
        <button
          type="button"
          onClick={() => setPaymentMethod('bank')}
          className={`py-3 px-3 rounded-xl border flex items-center justify-center gap-2 transition-all cursor-pointer ${
            paymentMethod === 'bank'
              ? 'border-[#092B63] bg-blue-50/70 text-[#092B63] ring-2 ring-[#092B63]/20'
              : 'border-slate-200 text-slate-600 hover:bg-slate-50'
          }`}
        >
          <Building className="w-4 h-4 shrink-0" />
          <span>Bank Transfer</span>
        </button>

        <button
          type="button"
          onClick={() => setPaymentMethod('qr')}
          className={`py-3 px-3 rounded-xl border flex items-center justify-center gap-2 transition-all cursor-pointer ${
            paymentMethod === 'qr'
              ? 'border-emerald-700 bg-emerald-50/70 text-emerald-800 ring-2 ring-emerald-700/20'
              : 'border-slate-200 text-slate-600 hover:bg-slate-50'
          }`}
        >
          <QrCode className="w-4 h-4 shrink-0" />
          <span>LankaQR</span>
        </button>

        <button
          type="button"
          onClick={() => setPaymentMethod('payhere')}
          className={`py-3 px-3 rounded-xl border flex items-center justify-center gap-2 transition-all cursor-pointer ${
            paymentMethod === 'payhere'
              ? 'border-indigo-700 bg-indigo-50/70 text-indigo-800 ring-2 ring-indigo-700/20'
              : 'border-slate-200 text-slate-600 hover:bg-slate-50'
          }`}
        >
          <CreditCard className="w-4 h-4 shrink-0" />
          <span>PayHere Online</span>
        </button>
      </div>

      {/* Bank Details Display (Single or Multiple Bank Accounts) */}
      {paymentMethod === 'bank' && (
        <div className="space-y-3 text-xs">
          {displayBanks.length === 0 ? (
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-center text-slate-500">
              දැනට සක්‍රිය බැංකු ගිණුම් තොරතුරු එක් කර නොමැත.
            </div>
          ) : (
            displayBanks.map((acc) => (
              <div
                key={acc.id}
                className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2.5"
              >
                <div className="flex items-center gap-3 border-b border-slate-200 pb-2.5">
                  <div className="w-11 h-11 rounded-lg bg-white border border-slate-200 flex items-center justify-center overflow-hidden shrink-0">
                    {acc.logoUrl?.trim() ? (
                      <img
                        src={acc.logoUrl.trim()}
                        alt={acc.bankName}
                        className="w-full h-full object-contain p-1"
                      />
                    ) : (
                      <Building className="w-5 h-5 text-[#092B63]" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="font-extrabold text-slate-900 text-sm truncate">
                      {acc.bankName}
                    </div>
                    {acc.branch && (
                      <div className="text-[11px] text-slate-500 truncate">
                        ශාඛාව: {acc.branch}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap justify-between items-center gap-2 border-b border-slate-200/70 pb-2">
                  <span className="text-slate-500">ගිණුමේ නම:</span>
                  <span className="font-bold text-slate-900 text-right break-words">{acc.accountName}</span>
                </div>

                <div className="flex flex-wrap justify-between items-center gap-2">
                  <span className="text-slate-500">ගිණුම් අංකය:</span>
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-mono font-black text-slate-900 text-xs sm:text-sm tabular-nums break-all">
                      {acc.accountNumber}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyAccount(acc.id, acc.accountNumber)}
                      className="text-blue-700 hover:text-blue-900 p-1 rounded hover:bg-blue-100 cursor-pointer"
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
            ))
          )}
        </div>
      )}

      {/* QR Code Display (Separate PNG QR Payment Method) */}
      {paymentMethod === 'qr' && (
        <div className="space-y-3 text-xs">
          {displayQrMethods.length === 0 ? (
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-center text-slate-500">
              දැනට QR කේතයක් Upload කර නොමැත. කරුණාකර Bank Transfer තෝරන්න.
            </div>
          ) : (
            <div className={`grid gap-3 ${displayQrMethods.length > 1 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'}`}>
              {displayQrMethods.map((qr) => (
                <div
                  key={qr.id}
                  className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-center space-y-3"
                >
                  <div className="flex items-center justify-center gap-2">
                    <QrCode className="w-4 h-4 text-emerald-700 shrink-0" />
                    <span className="font-extrabold text-slate-900 truncate">{qr.title}</span>
                  </div>
                  <div className="flex justify-center">
                    <div className="p-2.5 bg-white rounded-xl border border-slate-200 shadow-xs">
                      {qr.qrCodeUrl?.trim() ? (
                        <img
                          src={qr.qrCodeUrl.trim()}
                          alt={`${qr.title} QR Code`}
                          className="w-36 h-36 sm:w-40 sm:h-40 max-w-full object-contain mx-auto"
                        />
                      ) : (
                        <div className="w-36 h-36 sm:w-40 sm:h-40 flex items-center justify-center bg-slate-50 rounded-lg">
                          <QrCode className="w-12 h-12 text-slate-400" />
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="text-slate-700">
                    <p className="font-bold">LankaQR සහය දක්වන ඕනෑම බැංකු ඇප් එකකින් ස්කෑන් කර ගෙවන්න.</p>
                    {qr.merchantName && (
                      <p className="text-[11px] text-slate-600 font-semibold mt-0.5">
                        Pay to: {qr.merchantName}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Bank & QR Discounted Amount Reminder */}
      {(paymentMethod === 'bank' || paymentMethod === 'qr') && hasActivePromo && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-2.5 flex items-center justify-between gap-2 text-xs">
          <span className="font-bold text-emerald-900">
            Promo ({appliedPromo?.promoCode}) වට්ටම අඩු කළ පසු ගෙවිය යුතු මුදල:
          </span>
          <span className="text-base font-black text-emerald-900 tabular-nums">
            රු. {finalPayablePrice.toLocaleString()}
          </span>
        </div>
      )}

      {/* PayHere Integrations Direct Card/Wallet Checkout */}
      {paymentMethod === 'payhere' && (
        <div className="space-y-3 text-xs">
          <div className="bg-gradient-to-br from-indigo-50/90 via-blue-50/60 to-white border-2 border-indigo-200 rounded-2xl p-4 sm:p-5 space-y-3.5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="space-y-0.5">
                <div className="text-[10px] font-black uppercase tracking-wider text-indigo-700 flex flex-wrap items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-indigo-700" />
                  <span>PayHere Integrations · Secure Gateway</span>
                </div>
                <h5 className="font-black text-sm sm:text-base text-slate-900">
                  {currentPkgInfo.name}
                </h5>
                <p className="text-[11px] text-slate-600">
                  වලංගු කාලය: <strong>{currentPkgInfo.duration}</strong> · කාඩ්පත් සහ Digital Wallets
                </p>
              </div>
              <div className="text-right">
                {hasActivePromo && (
                  <div className="text-[11px] text-slate-400 line-through tabular-nums">
                    රු. {originalPrice.toLocaleString()}
                  </div>
                )}
                <div className="text-xl font-black text-indigo-900 tabular-nums">
                  රු. {finalPayablePrice.toLocaleString()}
                </div>
                <div className="text-[10px] font-bold text-indigo-700">
                  ස්වයංක්‍රීයව ගණනය කළ නිවැරදි මුදල
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold text-slate-600 bg-white/80 border border-indigo-100 rounded-xl px-3 py-2">
              <span>සහය දක්වන ගෙවීම් ක්‍රම:</span>
              <span className="text-indigo-900">Visa</span>
              <span>·</span>
              <span className="text-indigo-900">MasterCard</span>
              <span>·</span>
              <span className="text-indigo-900">Amex</span>
              <span>·</span>
              <span className="text-indigo-900">FriMi</span>
              <span>·</span>
              <span className="text-indigo-900">Genie</span>
              <span>·</span>
              <span className="text-indigo-900">iPay</span>
              <span>·</span>
              <span className="text-indigo-900">ComBank Q+</span>
              <span>·</span>
              <span className="text-indigo-900">Google Pay</span>
            </div>

            {payhereDomainWarning && (
              <div className="bg-amber-50 border-2 border-amber-300 rounded-xl p-3.5 text-[11px] text-amber-950 space-y-2.5">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-extrabold text-xs text-amber-950">
                      PayHere Live Gateway ආරක්ෂක දැනුම්දීම (PH-0013 වැළැක්වීම)
                    </p>
                    <p className="leading-relaxed">
                      {payhereDomainWarning.isWwwMismatch ? (
                        <>
                          PayHere Portal හි ලියාපදිංචි කර ඇත්තේ{' '}
                          <code className="font-mono font-bold bg-white/80 px-1 rounded">
                            {payhereDomainWarning.registeredDomain}
                          </code>{' '}
                          නමුත් ඔබ දැනට සිටින්නේ{' '}
                          <code className="font-mono font-bold bg-white/80 px-1 rounded">
                            {payhereDomainWarning.currentHost}
                          </code>{' '}
                          මතය. PayHere මගින් <strong>PH-0013 (Unauthorized payment request)</strong> දෝෂය ලැබීම වැළැක්වීමට ප්‍රධාන Domain එක වෙත යන්න.
                        </>
                      ) : (
                        <>
                          PayHere Live Mode අනුමත කර ඇත්තේ{' '}
                          <code className="font-mono font-bold bg-white/80 px-1 rounded">
                            {payhereDomainWarning.registeredDomain}
                          </code>{' '}
                          Domain එක සඳහා පමණි. ඔබ දැනට සිටින Preview / Staging Domain එක (
                          <code className="font-mono font-bold bg-white/80 px-1 rounded break-all">
                            {payhereDomainWarning.currentHost}
                          </code>
                          ) PayHere මගින් <strong>Unauthorized payment request / PH-0013</strong> ලෙස ප්‍රතික්ෂේප කෙරේ.
                        </>
                      )}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  <a
                    href={payhereDomainWarning.liveSiteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-indigo-700 hover:bg-indigo-800 text-white font-extrabold text-[11px] shadow-xs"
                  >
                    <span>{payhereDomainWarning.registeredDomain} වෙතින් ගෙවන්න</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                  <button
                    type="button"
                    onClick={() => void handleStartPayHereIntegrationsCheckout(true)}
                    className="px-3 py-2 rounded-lg bg-white hover:bg-amber-100 border border-amber-300 text-amber-950 font-bold text-[11px] cursor-pointer"
                  >
                    Force Submit (දැනටමත් Add කර ඇත්නම්)
                  </button>
                </div>
              </div>
            )}

            {payhereCheckoutError && (
              <div className="bg-amber-50 border border-amber-300 rounded-xl p-3 text-[11px] text-amber-950 space-y-2">
                <p className="font-bold leading-relaxed">{payhereCheckoutError}</p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('bank')}
                    className="px-3 py-1.5 rounded-lg bg-[#092B63] text-white font-bold cursor-pointer"
                  >
                    Bank Transfer තෝරන්න
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('qr')}
                    className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white font-bold cursor-pointer"
                  >
                    LankaQR තෝරන්න
                  </button>
                </div>
              </div>
            )}

            <button
              type="button"
              disabled={isPreparingPayHere}
              onClick={() => void handleStartPayHereIntegrationsCheckout(false)}
              className="w-full py-3.5 px-4 rounded-xl bg-indigo-700 hover:bg-indigo-800 disabled:opacity-65 text-white font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
            >
              {isPreparingPayHere ? (
                <Loader2 className="w-4 h-4 animate-spin text-amber-300" />
              ) : (
                <CreditCard className="w-4 h-4 text-amber-300" />
              )}
              <span>
                {isPreparingPayHere
                  ? 'PayHere ආරක්ෂිත පද්ධතියට සම්බන්ධ වෙමින්...'
                  : `PayHere හරහා දැන් ගෙවන්න (රු. ${finalPayablePrice.toLocaleString()})`}
              </span>
              <ExternalLink className="w-3.5 h-3.5 opacity-85" />
            </button>
          </div>

          <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-3.5 text-[11px] text-slate-800 leading-relaxed space-y-1">
            <p className="font-extrabold flex items-center gap-1.5 text-[#092B63]">
              <ShieldCheck className="w-3.5 h-3.5 text-[#092B63] shrink-0" />
              <span>Webhook Signature මගින් ක්ෂණික පැකේජ සක්‍රිය කිරීම:</span>
            </p>
            <p>
              ඔබ තෝරාගත් <strong>{currentPkgInfo.name}</strong> සඳහා නිවැරදි මුදල වන <strong>රු. {finalPayablePrice.toLocaleString()}</strong> පමණක් PayHere හරහා අය කෙරේ. ගෙවීම සාර්ථක වූ සැණින් Webhook Signature එක Admin වෙත යොමු වන අතර Admin එය Accept කළ ක්ෂණිකව ඔබගේ පැකේජය ස්වයංක්‍රීයව සක්‍රිය වේ.
            </p>
          </div>
        </div>
      )}

      {paymentMethod === 'payhere' && !showManualPayHereForm ? (
        <div className={`pt-2 flex flex-wrap items-center ${showBackToStep2 ? 'justify-between' : 'justify-end'} gap-2.5 text-xs`}>
          {showBackToStep2 && (
            <button
              type="button"
              disabled={isPreparingPayHere}
              onClick={() => setStep(2)}
              className="px-4 py-2 text-xs font-bold text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              ← ආපසු
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowManualPayHereForm(true)}
            className="text-[11px] font-bold text-indigo-700 hover:text-indigo-900 underline cursor-pointer"
          >
            දැනටමත් PayHere ගෙවීම සිදු කර ඇත්නම් Reference ID අතින් Submit කරන්න
          </button>
        </div>
      ) : (
        <>
          {/* Transaction ID & Slip Upload */}
          <div className="space-y-3 pt-1 text-xs">
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                {paymentMethod === 'payhere'
                  ? 'PayHere Payment ID / Order Reference අංකය *'
                  : 'Transaction ID / Reference Number (ගනුදෙනු අංකය) *'}
              </label>
              <input
                type="text"
                required
                value={transactionId}
                onChange={(e) => setTransactionId(e.target.value)}
                placeholder={
                  paymentMethod === 'payhere'
                    ? 'උදා: PH-320025120312 හෝ PayHere Reference ID'
                    : 'උදා: TXN-99823412 හෝ බැංකු රිසිට්පත් අංකය'
                }
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#092B63]/20 focus:border-[#092B63]"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">
                {paymentMethod === 'payhere'
                  ? 'PayHere Receipt Screenshot / PDF (විකල්ප - PayHere සඳහා අත්‍යවශ්‍ය නොවේ)'
                  : 'Payment Slip / Receipt පත Upload කරන්න (පින්තූරය හෝ PDF) *'}
              </label>
              <div className="border-2 border-dashed border-slate-300 rounded-xl p-4 text-center bg-slate-50/50 hover:bg-slate-50 transition-colors">
                <input
                  type="file"
                  accept="image/*,.pdf"
                  onChange={handleFileUpload}
                  className="hidden"
                  id="slip-upload-input"
                />
                <label htmlFor="slip-upload-input" className="cursor-pointer block">
                  <Upload className="w-6 h-6 text-slate-600 mx-auto mb-1.5" />
                  <span className="font-bold text-[#092B63] hover:underline">
                    {slipFile ? 'ස්ලිප් පත වෙනස් කරන්න' : 'ස්ලිප් පත තෝරන්න (Select Slip Image / PDF)'}
                  </span>
                  <p className="text-[10px] text-slate-600 mt-1">JPG, PNG, PDF උපරිම 10MB</p>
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
                    className="text-xs text-red-600 hover:underline font-semibold shrink-0 cursor-pointer"
                  >
                    ඉවත් කරන්න
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className={`pt-3 flex flex-wrap items-center ${showBackToStep2 ? 'justify-between' : 'justify-end'} gap-2.5 sm:gap-3`}>
            {showBackToStep2 && (
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setStep(2)}
                className="px-4 py-2 text-xs font-bold text-slate-600 hover:text-slate-900 disabled:opacity-50 cursor-pointer"
              >
                ← ආපසු
              </button>
            )}
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full sm:w-auto justify-center px-5 sm:px-6 py-2.5 rounded-xl text-xs font-bold text-white bg-[#092B63] hover:bg-[#164B9B] disabled:opacity-70 shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <span>
                {isSubmitting
                  ? 'සුරකිමින් පවතී...'
                  : paymentMethod === 'payhere'
                  ? 'PayHere ගෙවීම් විස්තර Submit කරන්න'
                  : 'ගෙවීම් ස්ලිප්පත Submit කරන්න'}
              </span>
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            </button>
          </div>
        </>
      )}
    </>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-slate-900/75 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden my-4 sm:my-8">
        {/* Modal Header */}
        <div className="bg-[#092B63] text-white p-4 sm:p-5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-white/15 flex items-center justify-center font-black text-amber-300">
              EPS
            </div>
            <div>
              <h3 className="font-extrabold text-base text-white">
                {isLoggedInStudent ? 'පැකේජය Upgrade / වෙනස් කිරීම' : 'පැකේජ ලියාපදිංචිය හා ගෙවීම්'}
              </h3>
              <p className="text-xs text-blue-100">
                {isLoggedInStudent
                  ? `ගිණුම: ${currentUser.name} (${currentUser.username || currentUser.whatsapp})`
                  : accountMode === 'existing' && step === 1
                  ? 'දැනටමත් ගිණුමක් ඇති සිසුන් සඳහා Login'
                  : `පියවර ${step} / 4`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* ==================== LOGGED-IN STUDENT: FAST UPGRADE FLOW (NO NEW ACCOUNT CREATION) ==================== */}
        {isLoggedInStudent ? (
          <>
            <div className="grid grid-cols-2 border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-center">
              <div
                className={`py-2.5 border-r border-slate-200 ${
                  !upgradeDone ? 'text-[#092B63] bg-blue-50' : 'text-emerald-700 bg-emerald-50'
                }`}
              >
                1. පැකේජය තෝරා ස්ලිප් පත Upload කරන්න
              </div>
              <div
                className={`py-2.5 ${
                  upgradeDone ? 'text-emerald-700 bg-emerald-50' : 'text-slate-600'
                }`}
              >
                2. තහවුරු කිරීම (Submitted)
              </div>
            </div>

            {!upgradeDone ? (
              <form onSubmit={handleSubmitOrder} className="p-4 sm:p-6 space-y-5 max-h-[78dvh] overflow-y-auto">
                {/* Current Package vs Target Package Banner */}
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      දැනට ඔබ සිටින පැකේජය
                    </div>
                    <div className="text-base font-black text-slate-900 mt-0.5 flex items-center gap-2">
                      <span>{studentCurrentPkgInfo.name}</span>
                      <span className="text-xs font-bold text-emerald-700">· {getValidityText()}</span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      WhatsApp: {currentUser.whatsapp}
                    </div>
                  </div>

                  <div className="text-left sm:text-right border-t sm:border-t-0 pt-2 sm:pt-0 border-slate-200">
                    <div className="text-[11px] font-bold text-[#092B63]">තෝරාගත් Upgrade පැකේජය</div>
                    <div className="text-lg font-black text-[#092B63] tabular-nums">
                      {currentPkgInfo.name} · රු. {finalPayablePrice.toLocaleString()}
                    </div>
                    {hasActivePromo && (
                      <div className="text-[11px] font-bold text-emerald-700 tabular-nums">
                        මුල් මිල: රු. {originalPrice.toLocaleString()} (- රු. {discountAmount.toLocaleString()})
                      </div>
                    )}
                  </div>
                </div>

                {/* Quick Target Package Selector */}
                <div className="space-y-2 text-xs">
                  <label className="font-bold text-slate-700 flex items-center justify-between">
                    <span>මිලදී ගැනීමට හෝ Upgrade වීමට පැකේජය තෝරන්න:</span>
                    <span className="text-[11px] text-slate-500 font-normal">
                      {currentPkgInfo.duration}
                    </span>
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {(['silver', 'gold', 'premium', 'video_course'] as const).map((tier) => {
                      const isCurrentTier = tier !== 'video_course' && studentCurrentTier === tier;
                      const isSelected = selectedCheckoutPackage === tier;
                      const isVideoTier = tier === 'video_course';
                      return (
                        <button
                          key={tier}
                          type="button"
                          onClick={() => handlePackageSwitch(tier)}
                          className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                            isSelected
                              ? 'border-[#092B63] bg-blue-50/70 text-[#092B63] ring-1 ring-[#092B63]'
                              : isVideoTier
                              ? 'border-amber-300 bg-amber-50/50 hover:border-amber-400 text-slate-800'
                              : 'border-slate-200 hover:border-slate-300 text-slate-700 bg-white'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-extrabold capitalize flex items-center gap-1">
                              {isVideoTier && <Film className="w-3 h-3 text-amber-600 shrink-0" />}
                              <span>{isVideoTier ? '60 Videos' : tier}</span>
                            </span>
                            {isCurrentTier && (
                              <span className="text-[9px] font-bold text-emerald-700">දැනට</span>
                            )}
                          </div>
                          <div className="text-sm font-black mt-0.5 tabular-nums">
                            රු. {packagePrices[tier].price.toLocaleString()}
                          </div>
                          <div className="text-[10px] text-slate-500 truncate mt-0.5">
                            {isVideoTier ? 'Life Time' : packagePrices[tier].duration}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {renderPromoCodeWidget()}

                {selectedCheckoutPackage === 'video_course' && (
                  <div className="bg-amber-50/80 border border-amber-300 rounded-xl p-3.5 text-xs space-y-1.5">
                    <div className="font-extrabold text-amber-950 flex items-center gap-1.5">
                      <Film className="w-4 h-4 text-amber-700 shrink-0" />
                      <span>පාඩම් 60 වීඩියෝ පැකේජය (Life Time Add-on)</span>
                    </div>
                    <p className="text-amber-900 leading-relaxed text-[11px]">
                      ඔබගේ <strong className="uppercase">{studentCurrentTier}</strong> ගිණුම සඳහා මිල <strong>රු. {finalPayablePrice.toLocaleString()}</strong> කි. මෙය අනුමත වූ පසු ඔබගේ දැනට පවතින <strong>{studentCurrentTier.toUpperCase()}</strong> පැකේජය එලෙසම පවතින අතර පාඩම් 60 වීඩියෝ සදාකාලිකව (Life Time) විවෘත වේ.
                    </p>
                  </div>
                )}

                {/* Bank / QR Details + Slip Upload + Submit */}
                {renderPaymentDetailsAndSlipForm(false)}
              </form>
            ) : (
              <div className="p-5 sm:p-8 text-center space-y-5">
                <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 mx-auto flex items-center justify-center">
                  <CheckCircle2 className="w-10 h-10" />
                </div>

                <div className="space-y-2">
                  <h4 className="text-xl font-black text-[#092B63]">
                    {selectedCheckoutPackage === 'video_course'
                      ? 'පාඩම් 60 වීඩියෝ පැකේජ ඉල්ලීම සාර්ථකව ලැබුණි!'
                      : `${currentPkgInfo.name} Upgrade ඉල්ලීම සාර්ථකව ලැබුණි!`}
                  </h4>
                  <p className="text-xs text-slate-500 tabular-nums">
                    ඇණවුම් අංකය (Transaction ID): <strong className="text-slate-800">{transactionId}</strong>
                  </p>
                </div>

                <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 text-left space-y-2.5">
                  <div className="flex items-center gap-2 text-emerald-900 font-extrabold text-sm">
                    <Sparkles className="w-5 h-5 text-emerald-600 shrink-0" />
                    <span>ඔබගේ දැනට පවතින ගිණුමට ස්වයංක්‍රීයව එක් වේ:</span>
                  </div>
                  <p className="text-xs text-emerald-950 leading-relaxed">
                    Admin විසින් ඔබගේ බැංකු ස්ලිප්පත පරීක්ෂා කළ වහාම, දැනට පවතින{' '}
                    <strong>{currentUser.username || currentUser.whatsapp}</strong> ගිණුමට{' '}
                    <strong>{currentPkgInfo.name}</strong> සක්‍රිය වනු ඇත. ඔබට පැවති Username සහ
                    Password ඒ ආකාරයෙන්ම භාවිතා කළ හැකිය.
                  </p>
                </div>

                <div className="flex justify-center pt-1">
                  <button
                    type="button"
                    onClick={resetAndClose}
                    className="px-6 py-2.5 rounded-xl text-xs font-bold text-white bg-[#092B63] hover:bg-[#164B9B] transition-colors cursor-pointer"
                  >
                    ඩෑෂ්බෝඩ් එකට යන්න
                  </button>
                </div>
              </div>
            )}
          </>
        ) : (
          /* ==================== GUEST / NOT LOGGED IN FLOW ==================== */
          <>
            {/* Step Progress Indicators (shown for new student registration checkout) */}
            {accountMode === 'new' && (
              <div className="grid grid-cols-2 sm:grid-cols-4 border-b border-slate-200 bg-slate-50 text-[10px] sm:text-[11px] font-bold text-center">
                <div
                  className={`py-2 px-1 border-r border-b sm:border-b-0 border-slate-200 ${
                    step >= 1 ? 'text-[#092B63] bg-blue-50' : 'text-slate-600'
                  }`}
                >
                  1. විස්තර
                </div>
                <div
                  className={`py-2 px-1 sm:border-r border-b sm:border-b-0 border-slate-200 ${
                    step >= 2 ? 'text-[#092B63] bg-blue-50' : 'text-slate-600'
                  }`}
                >
                  2. පැකේජය
                </div>
                <div
                  className={`py-2 px-1 border-r border-slate-200 ${
                    step >= 3 ? 'text-[#092B63] bg-blue-50' : 'text-slate-600'
                  }`}
                >
                  3. ගෙවීම
                </div>
                <div
                  className={`py-2 px-1 ${
                    step === 4 ? 'text-emerald-700 bg-emerald-50' : 'text-slate-600'
                  }`}
                >
                  4. තහවුරු කිරීම
                </div>
              </div>
            )}

            {/* Step 1: Account Mode Toggle (Existing Student Login vs New Student Registration) */}
            {step === 1 && (
              <div className="p-4 sm:p-6 space-y-5 max-h-[78dvh] overflow-y-auto">
                {/* Mode Toggle Banner */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 sm:gap-2 p-1 bg-slate-100 rounded-xl text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => {
                      setAccountMode('new');
                      setLoginError('');
                    }}
                    className={`py-2 px-3 rounded-lg transition-colors cursor-pointer ${
                      accountMode === 'new'
                        ? 'bg-white text-[#092B63] shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    නව ගිණුමක් සඳහා
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAccountMode('existing');
                      setLoginError('');
                    }}
                    className={`py-2 px-3 rounded-lg transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
                      accountMode === 'existing'
                        ? 'bg-[#092B63] text-white shadow-2xs'
                        : 'text-[#092B63] hover:bg-blue-50'
                    }`}
                  >
                    <UserCheck className="w-3.5 h-3.5 shrink-0" />
                    <span>දැනටමත් ගිණුමක් ඇත (Upgrade)</span>
                  </button>
                </div>

                {accountMode === 'existing' ? (
                  /* Existing Student Inline Login -> Automatically jumps to Fast Upgrade Mode */
                  <form onSubmit={handleQuickExistingLogin} className="space-y-4">
                    <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-4 space-y-1">
                      <h4 className="text-sm font-extrabold text-[#092B63]">
                        ඔබට දැනටමත් ගිණුමක් තිබේ නම් නව ගිණුමක් සෑදීම අවශ්‍ය නොවේ
                      </h4>
                      <p className="text-xs text-slate-600">
                        ඔබගේ ගිණුමට Login වූ සැණින් දැනට සිටින පැකේජය පෙන්වා කෙලින්ම{' '}
                        <strong>{currentPkgInfo.name}</strong> වෙත Upgrade වීමට Slip පත Upload කළ හැක.
                      </p>
                    </div>

                    {loginError && (
                      <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 font-semibold">
                        {loginError}
                      </div>
                    )}

                    <div className="space-y-3 text-xs">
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
                          className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#092B63]/20 focus:border-[#092B63]"
                        />
                      </div>
                      <div>
                        <label htmlFor="pkg-login-password" className="block font-bold text-slate-700 mb-1">Password *</label>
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
                            className="w-full px-3.5 py-2.5 pr-10 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#092B63]/20 focus:border-[#092B63]"
                          />
                          <button
                            type="button"
                            onClick={() => setShowLoginPassword((prev) => !prev)}
                            aria-label={showLoginPassword ? 'Hide password' : 'Show password'}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 bg-transparent text-slate-600 hover:text-slate-900 p-1 cursor-pointer"
                            tabIndex={-1}
                          >
                            {showLoginPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="pt-2 flex justify-end">
                      <button
                        type="submit"
                        disabled={isLoggingIn}
                        className="w-full sm:w-auto px-6 py-2.5 rounded-xl text-xs font-bold text-white bg-[#092B63] hover:bg-[#164B9B] disabled:opacity-60 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <LogIn className="w-4 h-4" />
                        <span>
                          {isLoggingIn ? 'පරීක්ෂා වෙමින්...' : 'Login වී පැකේජය Upgrade කරන්න →'}
                        </span>
                      </button>
                    </div>
                  </form>
                ) : (
                  /* Brand New Student Details Form */
                  <form onSubmit={handleProceedToStep2} method="post" action="#checkout-details" className="space-y-4">
                    <div className="space-y-1">
                      <h4 className="font-bold text-slate-900 text-sm">
                        පියවර 1: ඔබගේ පෞද්ගලික විස්තර ඇතුළත් කරන්න
                      </h4>
                      <p className="text-xs text-slate-500">
                        නව ගිණුම සක්‍රිය කළ පසු Username සහ Password යවනු ලබන්නේ මෙම WhatsApp අංකයටයි.
                      </p>
                    </div>

                    <div className="space-y-3 text-xs">
                      <div>
                        <label htmlFor="pkg-reg-fullname" className="block font-bold text-slate-700 mb-1">සම්පූර්ණ නම *</label>
                        <input
                          id="pkg-reg-fullname"
                          name="name"
                          type="text"
                          autoComplete="name"
                          required
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="උදා: කසුන් මධුශංක"
                          className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#092B63]/20 focus:border-[#092B63]"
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
                          placeholder="දුරකථන අංකය ඇතුළත් කරන්න"
                          className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#092B63]/20 focus:border-[#092B63]"
                        />
                        <span className="text-[10px] text-emerald-600 font-semibold mt-0.5 block">
                          ✓ නිවැරදි WhatsApp අංකයක් ලබාදෙන්න. ලොගින් තොරතුරු ලැබෙන්නේ මෙයටයි.
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#092B63]/20 focus:border-[#092B63]"
                          />
                        </div>
                        <div>
                          <label htmlFor="pkg-reg-nic" className="block font-bold text-slate-700 mb-1">
                            ජාතික හැඳුනුම්පත් අංකය (NIC)
                          </label>
                          <input
                            id="pkg-reg-nic"
                            name="nic"
                            type="text"
                            autoCapitalize="characters"
                            spellCheck={false}
                            value={nic}
                            onChange={(e) => setNic(e.target.value)}
                            placeholder="උදා: 199812345678"
                            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#092B63]/20 focus:border-[#092B63]"
                          />
                        </div>
                      </div>

                      <div>
                        <label htmlFor="pkg-reg-city" className="block font-bold text-slate-700 mb-1">නගරය / දිස්ත්‍රික්කය</label>
                        <input
                          id="pkg-reg-city"
                          name="city"
                          type="text"
                          autoComplete="address-level2"
                          value={city}
                          onChange={(e) => setCity(e.target.value)}
                          placeholder="උදා: කුරුණෑගල / කොළඹ / මහනුවර"
                          className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#092B63]/20 focus:border-[#092B63]"
                        />
                      </div>
                    </div>

                    <div className="pt-2 flex justify-end">
                      <button
                        type="submit"
                        className="w-full sm:w-auto justify-center px-5 sm:px-6 py-2.5 rounded-xl text-xs font-bold text-white bg-[#092B63] hover:bg-[#164B9B] shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <span>මීළඟ පියවර (පැකේජය තහවුරු කරන්න)</span>
                        <ArrowRight className="w-4 h-4 shrink-0" />
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}

            {/* Step 2: Package Confirmation & Upsell (New Student Checkout) */}
            {step === 2 && (
              <div className="p-4 sm:p-6 space-y-5">
                <div className="space-y-1">
                  <h4 className="font-bold text-slate-900 text-sm">
                    පියවර 2: තෝරාගත් පැකේජය සමාලෝචනය කරන්න
                  </h4>
                  <p className="text-xs text-slate-500">
                    ඔබට අවශ්‍ය නම් මෙහිදී ඉහළ පැකේජයකට මාරු වී වැඩි වාසි ලබාගත හැක.
                  </p>
                </div>

                <div className="bg-slate-50 border-2 border-[#092B63] rounded-xl p-4 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-blue-900 bg-blue-100 px-2 py-0.5 rounded">
                      තෝරාගත් පැකේජය
                    </span>
                    <h5 className="font-extrabold text-slate-900 text-lg mt-1">{currentPkgInfo.name}</h5>
                    <p className="text-xs text-slate-600">වලංගු කාලය: {currentPkgInfo.duration}</p>
                  </div>
                  <div className="text-right">
                    {hasActivePromo && (
                      <div className="text-xs text-slate-400 line-through tabular-nums">
                        රු. {originalPrice.toLocaleString()}
                      </div>
                    )}
                    <span className="text-2xl font-black text-[#092B63] tabular-nums">
                      රු. {finalPayablePrice.toLocaleString()}
                    </span>
                    {hasActivePromo && (
                      <div className="text-[11px] font-bold text-emerald-700 tabular-nums">
                        Promo ({appliedPromo?.promoCode}): - රු. {discountAmount.toLocaleString()}
                      </div>
                    )}
                  </div>
                </div>

                {selectedCheckoutPackage !== 'premium' && selectedCheckoutPackage !== 'video_course' && (
                  <div className="bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-300 rounded-xl p-4 space-y-2">
                    <div className="flex items-center gap-1.5 text-xs font-extrabold text-amber-900">
                      <Flame className="w-4 h-4 text-amber-600" />
                      <span>විශේෂ නිර්දේශය: Premium Lifetime Plan එකට මාරු වන්න!</span>
                    </div>
                    <p className="text-xs text-amber-800 leading-relaxed">
                      තවත් <strong>රු. {packagePrices.premium.price - currentPkgInfo.price}ක්</strong>{' '}
                      පමණක් එකතු කිරීමෙන් සදාකාලිකවම (Lifetime) Unlimited Exams, Unlimited Dictionary
                      සහ 2,000+ ප්‍රශ්න සම්පූර්ණයෙන්ම ලබාගත හැක!
                    </p>
                    <button
                      type="button"
                      onClick={() => handlePackageSwitch('premium')}
                      className="mt-1 px-3.5 py-1.5 rounded-lg text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 transition-colors flex items-center gap-1 cursor-pointer"
                    >
                      <span>Premium වෙත Upgrade කරන්න (රු. {packagePrices.premium.price})</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {selectedCheckoutPackage === 'video_course' && (
                  <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-4 space-y-1.5 text-xs">
                    <div className="font-extrabold text-[#092B63] flex items-center gap-1.5">
                      <Film className="w-4 h-4 text-amber-600" />
                      <span>පාඩම් 60 වීඩියෝ පැකේජ මිල ගණන් (Life Time):</span>
                    </div>
                    <p className="text-slate-700 leading-relaxed">
                      Free සිසුන්: <strong>රු. 5,500</strong> · Silver: <strong>රු. 5,000</strong> · Gold: <strong>රු. 4,000</strong> · Premium: <strong>රු. 3,000</strong>.
                      ඔබට දැනටමත් Silver/Gold/Premium ගිණුමක් ඇත්නම් පියවර 1 හි &ldquo;දැනටමත් ගිණුමක් ඇත (Upgrade)&rdquo; වෙතින් Login වී වට්ටම් මිලට ලබාගන්න!
                    </p>
                  </div>
                )}

                <div className="space-y-2 text-xs">
                  <label className="font-bold text-slate-700 block">වෙනත් පැකේජයක් තෝරාගන්න:</label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {(['silver', 'gold', 'premium', 'video_course'] as const).map((tier) => (
                      <button
                        key={tier}
                        type="button"
                        onClick={() => handlePackageSwitch(tier)}
                        className={`p-2.5 rounded-lg border text-left transition-all cursor-pointer ${
                          selectedCheckoutPackage === tier
                            ? 'border-[#092B63] bg-blue-50/60 font-bold text-[#092B63] ring-1 ring-[#092B63]'
                            : 'border-slate-200 hover:border-slate-300 text-slate-700'
                        }`}
                      >
                        <div className="text-[11px] font-bold capitalize">
                          {tier === 'video_course' ? '60 Videos' : tier}
                        </div>
                        <div className="text-xs font-extrabold mt-0.5 tabular-nums">
                          රු. {packagePrices[tier].price.toLocaleString()}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {renderPromoCodeWidget()}

                <div className="pt-4 flex flex-wrap justify-between items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="px-4 py-2 text-xs font-bold text-slate-600 hover:text-slate-900 cursor-pointer"
                  >
                    ← ආපසු
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="w-full sm:w-auto justify-center px-5 sm:px-6 py-2.5 rounded-xl text-xs font-bold text-white bg-[#092B63] hover:bg-[#164B9B] shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <span>මීළඟ පියවර (ගෙවීම් ක්‍රමය තෝරන්න)</span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </button>
                </div>
              </div>
            )}

            {/* Step 3: Payment Method & Slip Upload (New Student Checkout) */}
            {step === 3 && (
              <form onSubmit={handleSubmitOrder} className="p-4 sm:p-6 space-y-5 max-h-[78dvh] overflow-y-auto">
                <div className="space-y-1">
                  <h4 className="font-bold text-slate-900 text-sm">
                    පියවර 3: ගෙවීම් ක්‍රමය සහ Slip පත Upload කරන්න
                  </h4>
                  <p className="text-xs text-slate-500">
                    ගෙවිය යුතු මුළු මුදල:{' '}
                    {hasActivePromo && (
                      <span className="line-through mr-1.5 text-slate-400 tabular-nums">
                        රු. {originalPrice.toLocaleString()}
                      </span>
                    )}
                    <strong className="text-slate-900 font-extrabold tabular-nums">
                      රු. {finalPayablePrice.toLocaleString()} ({currentPkgInfo.name})
                    </strong>
                    {hasActivePromo && (
                      <span className="ml-1.5 text-emerald-700 font-bold">
                        [Promo: {appliedPromo?.promoCode}]
                      </span>
                    )}
                  </p>
                </div>

                {renderPromoCodeWidget()}

                {renderPaymentDetailsAndSlipForm(true)}
              </form>
            )}

            {/* Step 4: Submission Confirmation (New Student Checkout) */}
            {step === 4 && (
              <div className="p-5 sm:p-8 text-center space-y-6">
                <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 mx-auto flex items-center justify-center">
                  <CheckCircle2 className="w-10 h-10" />
                </div>

                <div className="space-y-2">
                  <h4 className="text-xl font-black text-[#092B63]">
                    ඔබගේ ලියාපදිංචි විස්තර සහ Slip පත සාර්ථකව ලැබුණි!
                  </h4>
                  <p className="text-xs text-slate-500 tabular-nums">
                    ඇණවුම් අංකය (Transaction ID): <strong className="text-slate-800">{transactionId}</strong>
                  </p>
                </div>

                <div className="bg-emerald-50 border-2 border-emerald-300 rounded-2xl p-5 text-left space-y-3">
                  <div className="flex items-center gap-2 text-emerald-900 font-extrabold text-sm">
                    <MessageSquare className="w-5 h-5 text-emerald-600" />
                    <span>WhatsApp මගින් ලොගින් තොරතුරු ලබාදීම:</span>
                  </div>
                  <p className="text-xs text-emerald-950 font-medium leading-relaxed">
                    ඔබ ලබා දී ඇති WhatsApp අංකයට (<strong className="underline">{whatsapp}</strong>)
                    ලියාපදිංචි <strong>Username</strong> සහ <strong>Password</strong> පැය{' '}
                    <strong>2ත් පැය 6ත්</strong> අතර කාලයක් තුළදී EPS Sri Lanka පරිපාලකවරයෙකු (Admin)
                    විසින් WhatsApp මගින් එවනු ලැබේ.
                  </p>
                  <div className="text-[11px] text-emerald-800 pt-1 border-t border-emerald-200/80 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span>
                      ගෙවීම් පරීක්ෂා කර ඔබගේ ගිණුම සක්‍රිය කළ වහාම ඔබට සම්පූර්ණ ප්‍රශ්න 2,000+ සහ UBT
                      විභාග සඳහා ප්‍රවේශය ලැබෙනු ඇත.
                    </span>
                  </div>
                </div>

                <div className="flex justify-center pt-2">
                  <button
                    type="button"
                    onClick={resetAndClose}
                    className="px-6 py-2.5 rounded-xl text-xs font-bold text-white bg-[#092B63] hover:bg-[#164B9B] transition-colors cursor-pointer"
                  >
                    වසන්න (Close)
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
