import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { useApp } from '../context/AppContext';
import { getLegalPolicyDocument } from '../data/legalPoliciesData';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BarChart3,
  Building2,
  CheckCircle2,
  ExternalLink,
  FileText,
  Globe,
  KeyRound,
  Loader2,
  LogIn,
  Scale,
  ShieldCheck,
  Sparkles,
  Tag,
  UserPlus,
  Wallet,
  X,
} from 'lucide-react';

type LangMode = 'si' | 'en';

export const PublisherRegisterPage: React.FC = () => {
  const { registerPendingPublisher, setActiveView, setNotification, legalPolicies } = useApp();
  const [lang, setLang] = useState<LangMode>('si');

  // Self-registration form fields
  const [fullName, setFullName] = useState('');
  const [dob, setDob] = useState('');
  const [nic, setNic] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [email, setEmail] = useState('');
  const [channelUrl, setChannelUrl] = useState('');
  const [requestedPromo, setRequestedPromo] = useState('');
  const [bankName, setBankName] = useState('');
  const [bankBranch, setBankBranch] = useState('');
  const [bankHolder, setBankHolder] = useState('');
  const [bankAccNo, setBankAccNo] = useState('');
  const [notes, setNotes] = useState('');

  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [acceptedPrivacy, setAcceptedPrivacy] = useState(false);
  const [previewPolicy, setPreviewPolicy] = useState<'publisher_terms' | 'publisher_privacy' | null>(
    null
  );

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [submittedInfo, setSubmittedInfo] = useState<{
    fullName: string;
    email: string;
    requestedPromoCode: string;
  } | null>(null);

  const t = {
    badge:
      lang === 'si'
        ? 'EPS Sri Lanka · Content Creator Affiliate Program'
        : 'EPS Sri Lanka · Content Creator Affiliate Program',
    heroTitle:
      lang === 'si'
        ? 'කොරියානු සිහිනය ජයගන්නා සිසුන්ට මඟ පෙන්වා ස්ථාවර ආදායමක් උපයන්න!'
        : 'Partner With EPS Sri Lanka & Earn 10% Commission on Every Enrollment!',
    heroDesc:
      lang === 'si'
        ? 'ඔබ YouTube, TikTok, Facebook හෝ Instagram Content Creator කෙනෙක් නම්, EPS Sri Lanka හි නිල ප්‍රවර්ධන හවුල්කරුවෙකු (Content Creator / Publisher) ලෙස ලියාපදිංචි වී ඔබටම වෙන්වූ අනන්‍ය Promo Code එකක් ලබාගන්න.'
        : 'Are you a YouTube, TikTok, Facebook, or Instagram Content Creator? Register as an official EPS Sri Lanka Content Creator / Publisher, receive your unique 1-to-1 Promo Code, give students exclusive discounts, and earn transparent commissions.',
    applyBtn:
      lang === 'si' ? 'දැන්ම ලියාපදිංචි වන්න (Register Now)' : 'Apply Now — Free Registration',
    loginBtn: lang === 'si' ? 'දැනටමත් ගිණුමක් තිබේද? Login වන්න' : 'Already Approved? Publisher Login',
    benefitsHeading:
      lang === 'si'
        ? 'වැඩසටහනට සම්බන්ධ වීමෙන් ඔබට ලැබෙන ප්‍රතිලාභ'
        : 'Why Join the EPS Sri Lanka Creator Program?',
    benefitsSub:
      lang === 'si'
        ? 'ලියාපදිංචි වීමට පෙර ඔබට හිමිවන සියලුම වරප්‍රසාද සහ ආදායම් ගණනය වන ආකාරය පරීක්ෂා කරන්න.'
        : 'Review every program benefit, commission rule, and payout feature before submitting your application.',
    benefits:
      lang === 'si'
        ? [
            {
              icon: Tag,
              title: '10% කොමිස් මුදලක් (Every Sale Commission)',
              desc: 'ඔබගේ Promo Code එක හරහා සිසුන් Silver, Gold, Premium හෝ 60-Lesson Video පැකේජයක් මිලදී ගන්නා සෑම අවස්ථාවකම ශුද්ධ ගෙවූ මුදලින් 10% කොමිස් මුදලක් ඔබගේ ගිණුමට එක්වේ.',
              tone: 'bg-blue-50 text-[#092B63] border-blue-200',
            },
            {
              icon: Sparkles,
              title: 'සිසුන්ට විශේෂ වට්ටමක් + අනන්‍ය Promo Code',
              desc: 'ඔබගේ නමින් අනන්‍ය (1-to-1 Unique) Promo Code එකක් සහ සෘජු Share Link එකක් ලැබෙන අතර එමගින් සිසුන්ටද සැබෑ මිලෙන් වට්ටමක් හිමිවේ.',
              tone: 'bg-amber-50 text-amber-800 border-amber-200',
            },
            {
              icon: BarChart3,
              title: 'සජීවී ආදායම් පුවරුව & Prasthara (Live Dashboard)',
              desc: '/publisher පිවිසුම හරහා දිනපතා, සතිපතා, මාසික සහ වාර්ෂික ආදායම් ප්‍රස්ථාර සජීවීව බැලිය හැක.',
              tone: 'bg-emerald-50 text-emerald-800 border-emerald-200',
            },
            {
              icon: Wallet,
              title: 'සෘජු බැංකු ගෙවීම් & Pay Sheet PDF',
              desc: 'Main Balance හි එකතු වන මුදල් ඕනෑම වේලාවක Withdraw ඉල්ලීමක් හරහා ඔබගේ බැංකු ගිණුමට ලබාගත හැකි අතර නිල Pay Sheet PDF බාගත කළ හැක.',
              tone: 'bg-indigo-50 text-indigo-800 border-indigo-200',
            },
            {
              icon: ShieldCheck,
              title: 'පැහැදිලි ගණනය කිරීම (PayHere 4% / Bank 0%)',
              desc: 'Bank Transfer හෝ LankaQR ගෙවීම් සඳහා කිසිදු Gateway ගාස්තුවක් (0%) අඩු නොවේ. PayHere කාඩ් ගෙවීම් සඳහා පමණක් 4% Gateway ගාස්තුව අඩු කර කොමිස් ගණනය වේ.',
              tone: 'bg-purple-50 text-purple-800 border-purple-200',
            },
            {
              icon: Award,
              title: 'Admin අනුමැතිය සහ WhatsApp මඟ පෙන්වීම',
              desc: 'අයදුම්පත යොමු කළ පසු Admin විසින් පරීක්ෂා කර අනුමත කළ විගස ඔබගේ Promo Code සහ Login විස්තර WhatsApp හරහා එවනු ලැබේ.',
              tone: 'bg-rose-50 text-rose-800 border-rose-200',
            },
          ]
        : [
            {
              icon: Tag,
              title: '10% Commission on Every Enrollment',
              desc: 'Earn 10% commission whenever a student subscribes to Silver, Gold, Premium, or the 60-Lesson Video Course using your Promo Code.',
              tone: 'bg-blue-50 text-[#092B63] border-blue-200',
            },
            {
              icon: Sparkles,
              title: 'Unique 1-to-1 Promo Code & Share Link',
              desc: 'Receive your own exclusive Promo Code and direct referral URL (?promo=CODE) that automatically applies a discount for your audience.',
              tone: 'bg-amber-50 text-amber-800 border-amber-200',
            },
            {
              icon: BarChart3,
              title: 'Real-Time Earnings & Charts (/publisher)',
              desc: 'Track Daily, Weekly, Monthly, and Yearly earnings with interactive charts, real-time notifications, and full sales breakdowns.',
              tone: 'bg-emerald-50 text-emerald-800 border-emerald-200',
            },
            {
              icon: Wallet,
              title: 'Direct Bank Payouts & Pay Sheet PDF',
              desc: 'Request withdrawals anytime from your Main Balance to your Sri Lankan bank account and download official Pay Sheet PDF receipts.',
              tone: 'bg-indigo-50 text-indigo-800 border-indigo-200',
            },
            {
              icon: ShieldCheck,
              title: 'Transparent Math (PayHere 4% / Bank 0%)',
              desc: 'Bank Transfer & LankaQR payments incur 0% gateway fees. Online PayHere orders deduct only the 4% gateway fee before your 10% commission.',
              tone: 'bg-purple-50 text-purple-800 border-purple-200',
            },
            {
              icon: Award,
              title: 'Fast Admin Review & WhatsApp Onboarding',
              desc: 'Once you apply, our Admin team activates your Promo Code and sends your login credentials directly to your WhatsApp number.',
              tone: 'bg-rose-50 text-rose-800 border-rose-200',
            },
          ],
    formTitle:
      lang === 'si'
        ? 'Content Creator ස්වයං ලියාපදිංචි අයදුම්පත'
        : 'Content Creator Registration Form',
    formSub:
      lang === 'si'
        ? 'ඔබගේ Email ලිපිනය Username ලෙසත්, NIC අංකය Password ලෙසත් Admin අනුමැතියෙන් පසු /publisher පිවිසුමට භාවිතා වේ.'
        : 'After Admin approval, your Email becomes your Username and your NIC Number becomes your Login Password for /publisher.',
    sec1: lang === 'si' ? '1. පෞද්ගලික සහ පිවිසුම් තොරතුරු' : '1. Personal & Login Details',
    sec2: lang === 'si' ? '2. සමාජ මාධ්‍ය සහ කැමති Promo Code' : '2. Social Channel & Preferred Promo Code',
    sec3: lang === 'si' ? '3. බැංකු ගිණුම් තොරතුරු (කොමිස් මුදල් ලබාගැනීමට)' : '3. Bank Account Details (For Payouts)',
    submitBtn: lang === 'si' ? 'අයදුම්පත යොමු කරන්න (Submit Application)' : 'Submit Creator Application',
    submittingBtn: lang === 'si' ? 'යොමු වෙමින් පවතී...' : 'Submitting...',
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!fullName.trim() || !nic.trim() || !whatsapp.trim() || !email.trim()) {
      setFormError(
        lang === 'si'
          ? 'කරුණාකර සම්පූර්ණ නම, NIC අංකය, WhatsApp අංකය සහ Email ලිපිනය සම්පූර්ණ කරන්න.'
          : 'Please complete Full Name, NIC Number, WhatsApp Number, and Email Address.'
      );
      return;
    }

    if (!acceptedTerms || !acceptedPrivacy) {
      setFormError(
        lang === 'si'
          ? 'කරුණාකර Publisher Terms & Conditions සහ Publisher Privacy Policy යන කොටු දෙකටම (✓) ටික් යොදා ඔබගේ එකඟතාවය තහවුරු කරන්න.'
          : 'Please tick BOTH checkboxes to confirm your agreement to the Publisher Terms & Conditions and Publisher Privacy Policy.'
      );
      document.getElementById('publisher-legal-consent')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    const consentStamp = new Date().toLocaleString('en-LK', {
      timeZone: 'Asia/Colombo',
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
    const consentNote = `[POLICIES ACCEPTED: Publisher Terms & Conditions + Publisher Privacy Policy confirmed on ${consentStamp} SLST]`;
    const mergedNotes = notes.trim() ? `${notes.trim()}\n${consentNote}` : consentNote;

    setIsSubmitting(true);
    const res = await registerPendingPublisher({
      fullName: fullName.trim(),
      dateOfBirth: dob.trim(),
      nicNumber: nic.trim(),
      whatsapp: whatsapp.trim(),
      email: email.trim().toLowerCase(),
      channelUrl: channelUrl.trim(),
      requestedPromoCode: requestedPromo.trim().toUpperCase().replace(/\s+/g, ''),
      bankName: bankName.trim(),
      bankBranch: bankBranch.trim(),
      bankAccountHolder: bankHolder.trim(),
      bankAccountNumber: bankAccNo.trim(),
      notes: mergedNotes,
    });
    setIsSubmitting(false);

    if (!res.success) {
      setFormError(res.error || 'ලියාපදිංචි කිරීම අසාර්ථකයි.');
      return;
    }

    setSubmittedInfo({
      fullName: fullName.trim(),
      email: email.trim().toLowerCase(),
      requestedPromoCode: res.requestedPromoCode || '',
    });
    setNotification(
      lang === 'si'
        ? 'ඔබගේ Creator අයදුම්පත Admin අනුමැතිය සඳහා යොමු කරන ලදී!'
        : 'Your Creator application has been submitted for Admin approval!'
    );
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-20">
      {/* Top Hero Banner with Bilingual Toggle */}
      <div className="bg-[#092B63] text-white border-b border-blue-900">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setActiveView('home')}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-100 hover:text-white cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{lang === 'si' ? 'මුල් පිටුවට' : 'Back to Home'}</span>
            </button>

            <div className="flex items-center gap-2">
              <div className="inline-flex items-center bg-white/10 border border-white/20 rounded-xl p-1 text-xs font-bold">
                <Globe className="w-3.5 h-3.5 text-amber-300 mx-2" />
                <button
                  type="button"
                  onClick={() => setLang('si')}
                  className={`px-3 py-1 rounded-lg transition-colors cursor-pointer ${
                    lang === 'si' ? 'bg-amber-400 text-[#092B63] font-black' : 'text-white hover:bg-white/10'
                  }`}
                >
                  සිංහල
                </button>
                <button
                  type="button"
                  onClick={() => setLang('en')}
                  className={`px-3 py-1 rounded-lg transition-colors cursor-pointer ${
                    lang === 'en' ? 'bg-amber-400 text-[#092B63] font-black' : 'text-white hover:bg-white/10'
                  }`}
                >
                  English
                </button>
              </div>
            </div>
          </div>

          <div className="max-w-3xl space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-amber-400/15 border border-amber-300/30 text-amber-300 text-xs font-extrabold">
              <Tag className="w-3.5 h-3.5" />
              <span>{t.badge}</span>
            </div>
            <h1 className="text-2xl sm:text-4xl font-black tracking-tight leading-tight">
              {t.heroTitle}
            </h1>
            <p className="text-sm sm:text-base text-blue-100 leading-relaxed">
              {t.heroDesc}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() =>
                  document.getElementById('creator-reg-form')?.scrollIntoView({ behavior: 'smooth' })
                }
                className="px-5 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#092B63] font-black text-xs sm:text-sm inline-flex items-center gap-2 shadow-sm cursor-pointer transition-colors"
              >
                <UserPlus className="w-4 h-4" />
                <span>{t.applyBtn}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setActiveView('publisher')}
                className="px-5 py-3 rounded-xl bg-white/10 hover:bg-white/20 border border-white/25 text-white font-bold text-xs sm:text-sm inline-flex items-center gap-2 cursor-pointer transition-colors"
              >
                <LogIn className="w-4 h-4" />
                <span>{t.loginBtn}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 mt-10 space-y-12">
        {/* SECTION 1: PROGRAM BENEFITS BEFORE FORM */}
        <section className="space-y-6">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <h2 className="text-xl sm:text-2xl font-black text-slate-900">
              {t.benefitsHeading}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600">
              {t.benefitsSub}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {t.benefits.map((b, idx) => {
              const Icon = b.icon;
              return (
                <div
                  key={idx}
                  className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-2xs space-y-3 hover:border-[#092B63]/30 transition-colors"
                >
                  <div className={`w-11 h-11 rounded-xl border flex items-center justify-center ${b.tone}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="text-sm sm:text-base font-black text-slate-900">
                    {b.title}
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {b.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* SECTION 2: SELF-REGISTRATION FORM OR SUCCESS CONFIRMATION */}
        <section id="creator-reg-form" className="scroll-mt-8">
          {submittedInfo ? (
            <div className="max-w-2xl mx-auto bg-white rounded-3xl border border-emerald-200 shadow-lg p-7 sm:p-10 text-center space-y-5">
              <div className="w-16 h-16 rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-200 mx-auto flex items-center justify-center">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <div className="space-y-2">
                <h2 className="text-xl sm:text-2xl font-black text-slate-900">
                  {lang === 'si'
                    ? `ස්තුතියි ${submittedInfo.fullName}! ඔබගේ අයදුම්පත සාර්ථකව ලැබුණි.`
                    : `Thank you ${submittedInfo.fullName}! Application Received.`}
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  {lang === 'si'
                    ? 'ඔබගේ ගිණුම දැනට "Pending Approval" තත්ත්වයේ පවතී. Admin විසින් ඔබගේ තොරතුරු පරීක්ෂා කර අනන්‍ය Promo Code එක සක්‍රිය කළ පසු WhatsApp හරහා ඔබට දැනුම් දෙනු ඇත.'
                    : 'Your Creator account is currently Pending Approval. Once our Admin reviews your application and activates your unique Promo Code, we will notify you via WhatsApp.'}
                </p>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 text-xs text-left space-y-1.5">
                <div>
                  <span className="text-slate-500">Login Email (Username): </span>
                  <strong className="text-slate-900">{submittedInfo.email}</strong>
                </div>
                <div>
                  <span className="text-slate-500">Login Password: </span>
                  <strong className="text-slate-900">
                    {lang === 'si' ? 'ඔබ ඇතුළත් කළ NIC අංකය' : 'Your submitted NIC Number'}
                  </strong>
                </div>
                {submittedInfo.requestedPromoCode && (
                  <div>
                    <span className="text-slate-500">Requested Promo Code: </span>
                    <strong className="font-mono text-[#092B63]">{submittedInfo.requestedPromoCode}</strong>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setActiveView('publisher')}
                  className="px-5 py-2.5 rounded-xl bg-[#092B63] hover:bg-[#164B9B] text-white text-xs font-bold flex items-center gap-2 cursor-pointer"
                >
                  <LogIn className="w-4 h-4" />
                  <span>{lang === 'si' ? 'Publisher Login පිටුවට' : 'Go to Publisher Login'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveView('home')}
                  className="px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                >
                  {lang === 'si' ? 'මුල් පිටුවට' : 'Back to Home'}
                </button>
              </div>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              className="bg-white rounded-3xl border border-slate-200 shadow-lg overflow-hidden"
            >
              <div className="bg-slate-900 text-white p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <h2 className="text-lg sm:text-xl font-black flex items-center gap-2">
                    <UserPlus className="w-5 h-5 text-amber-300" />
                    <span>{t.formTitle}</span>
                  </h2>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {t.formSub}
                  </p>
                </div>
                <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 text-amber-300 text-[11px] font-bold shrink-0">
                  <FileText className="w-3.5 h-3.5" />
                  <span>10% Commission · Pending Review</span>
                </div>
              </div>

              <div className="p-6 sm:p-8 space-y-7 text-xs">
                {formError && (
                  <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 font-bold">
                    {formError}
                  </div>
                )}

                {/* Group 1: Personal & Login Info */}
                <div className="space-y-4">
                  <h3 className="text-xs font-black uppercase tracking-wider text-[#092B63] flex items-center gap-2 border-b border-slate-100 pb-2">
                    <KeyRound className="w-4 h-4" />
                    <span>{t.sec1}</span>
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        {lang === 'si' ? 'සම්පූර්ණ නම *' : 'Full Name *'}
                      </label>
                      <input
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder={lang === 'si' ? 'උදා: කසුන් පෙරේරා' : 'e.g. Kasun Perera'}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#092B63]/20 focus:border-[#092B63]"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        {lang === 'si' ? 'උපන් දිනය (Date of Birth)' : 'Date of Birth'}
                      </label>
                      <input
                        type="date"
                        value={dob}
                        onChange={(e) => setDob(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        {lang === 'si' ? 'NIC අංකය (Login Password) *' : 'NIC Number (Login Password) *'}
                      </label>
                      <input
                        type="text"
                        required
                        value={nic}
                        onChange={(e) => setNic(e.target.value)}
                        placeholder="981234567V / 200012345678"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-mono"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        {lang === 'si' ? 'WhatsApp අංකය *' : 'WhatsApp Number *'}
                      </label>
                      <input
                        type="text"
                        required
                        value={whatsapp}
                        onChange={(e) => setWhatsapp(e.target.value)}
                        placeholder="0771234567"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-mono"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block font-bold text-slate-700 mb-1">
                        {lang === 'si' ? 'Email ලිපිනය (Login Username) *' : 'Email Address (Login Username) *'}
                      </label>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="creator@gmail.com"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                      />
                    </div>
                  </div>
                </div>

                {/* Group 2: Social Channel & Requested Promo */}
                <div className="space-y-4">
                  <h3 className="text-xs font-black uppercase tracking-wider text-[#092B63] flex items-center gap-2 border-b border-slate-100 pb-2">
                    <Tag className="w-4 h-4" />
                    <span>{t.sec2}</span>
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        {lang === 'si'
                          ? 'YouTube / TikTok / Facebook Channel Link'
                          : 'Social Media Channel / Page URL'}
                      </label>
                      <input
                        type="text"
                        value={channelUrl}
                        onChange={(e) => setChannelUrl(e.target.value)}
                        placeholder="https://youtube.com/@yourchannel"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        {lang === 'si'
                          ? 'කැමති Promo Code නම (විකල්ප / Admin අනුමත කරයි)'
                          : 'Preferred Promo Code (Optional — confirmed by Admin)'}
                      </label>
                      <input
                        type="text"
                        value={requestedPromo}
                        onChange={(e) =>
                          setRequestedPromo(e.target.value.toUpperCase().replace(/\s+/g, ''))
                        }
                        placeholder="KASUN10"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-mono font-bold uppercase"
                      />
                    </div>
                  </div>
                </div>

                {/* Group 3: Bank Account Details */}
                <div className="space-y-4">
                  <h3 className="text-xs font-black uppercase tracking-wider text-[#092B63] flex items-center gap-2 border-b border-slate-100 pb-2">
                    <Building2 className="w-4 h-4" />
                    <span>{t.sec3}</span>
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        {lang === 'si' ? 'බැංකුවේ නම' : 'Bank Name'}
                      </label>
                      <input
                        type="text"
                        value={bankName}
                        onChange={(e) => setBankName(e.target.value)}
                        placeholder="BOC / Commercial / HNB"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        {lang === 'si' ? 'ශාඛාව (Branch)' : 'Branch'}
                      </label>
                      <input
                        type="text"
                        value={bankBranch}
                        onChange={(e) => setBankBranch(e.target.value)}
                        placeholder="Kurunegala / Colombo"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        {lang === 'si' ? 'ගිණුම් හිමියාගේ නම' : 'Account Holder Name'}
                      </label>
                      <input
                        type="text"
                        value={bankHolder}
                        onChange={(e) => setBankHolder(e.target.value)}
                        placeholder="K. Perera"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        {lang === 'si' ? 'ගිණුම් අංකය' : 'Account Number'}
                      </label>
                      <input
                        type="text"
                        value={bankAccNo}
                        onChange={(e) => setBankAccNo(e.target.value)}
                        placeholder="8001234567"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-mono"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    {lang === 'si' ? 'අමතර සටහන් (විකල්ප)' : 'Additional Notes (Optional)'}
                  </label>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder={
                      lang === 'si'
                        ? 'ඔබගේ Follower ගණන හෝ ප්‍රවර්ධන සැලසුම ගැන කෙටියෙන් සඳහන් කරන්න...'
                        : 'Briefly share your audience size or promotion plan...'
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                  />
                </div>

                {/* Group 4: Mandatory Publisher Terms & Privacy Acceptance */}
                <div
                  id="publisher-legal-consent"
                  className={`border rounded-2xl p-4 sm:p-5 space-y-3 transition-colors ${
                    acceptedTerms && acceptedPrivacy
                      ? 'bg-emerald-50/60 border-emerald-300'
                      : 'bg-blue-50/60 border-blue-200'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-black text-[#092B63] flex items-center gap-1.5">
                      <Scale className="w-4 h-4" />
                      <span>
                        {lang === 'si'
                          ? 'නීතිමය කොන්දේසි සහ රහස්‍යතා ප්‍රතිපත්තිය (දෙකටම ටික් යොදා තහවුරු කරන්න *)'
                          : 'Mandatory Policy Consent (Tick Both Checkboxes Below *)'}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-[11px] font-bold">
                      <button
                        type="button"
                        onClick={() => setActiveView('publisher_terms')}
                        className="inline-flex items-center gap-1 text-[#092B63] hover:underline cursor-pointer"
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span>/publisher/terms</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveView('publisher_privacy')}
                        className="inline-flex items-center gap-1 text-[#092B63] hover:underline cursor-pointer"
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span>/publisher/privacy</span>
                      </button>
                    </div>
                  </div>

                  <label
                    className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer leading-relaxed transition-colors ${
                      acceptedTerms
                        ? 'bg-white border-emerald-300 text-slate-900'
                        : 'bg-white/90 border-slate-200 text-slate-800 hover:border-[#092B63]/40'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={acceptedTerms}
                      onChange={(e) => setAcceptedTerms(e.target.checked)}
                      className="mt-0.5 w-4 h-4 accent-[#092B63] shrink-0"
                    />
                    <span className="flex-1">
                      {lang === 'si'
                        ? 'මම EPS Sri Lanka හි '
                        : 'I confirm that I have read and agree to the '}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setPreviewPolicy('publisher_terms');
                        }}
                        className="font-extrabold text-[#092B63] underline underline-offset-2 cursor-pointer"
                      >
                        {lang === 'si'
                          ? 'Content Creator & Publisher Terms & Conditions'
                          : 'Publisher Terms & Conditions'}
                      </button>
                      {lang === 'si'
                        ? ' (කොමිස් ගණනය, PayHere 4% ගාස්තු, Service & Transaction ගාස්තු සහ Withdrawals නීති) කියවා සම්පූර්ණයෙන්ම එකඟ වන බව තහවුරු කරමි. *'
                        : ' (commission calculation, PayHere 4% gateway fee, Service & Transaction fees, and payout rules). *'}
                    </span>
                    {acceptedTerms && (
                      <span className="text-[11px] font-extrabold text-emerald-700 shrink-0">✓ Accepted</span>
                    )}
                  </label>

                  <label
                    className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer leading-relaxed transition-colors ${
                      acceptedPrivacy
                        ? 'bg-white border-emerald-300 text-slate-900'
                        : 'bg-white/90 border-slate-200 text-slate-800 hover:border-[#092B63]/40'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={acceptedPrivacy}
                      onChange={(e) => setAcceptedPrivacy(e.target.checked)}
                      className="mt-0.5 w-4 h-4 accent-[#092B63] shrink-0"
                    />
                    <span className="flex-1">
                      {lang === 'si'
                        ? 'මම මගේ NIC, බැංකු ගිණුම් විස්තර සහ ආදායම් දත්ත ආරක්ෂාව සම්බන්ධ '
                        : 'I confirm that I have read and accept the '}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setPreviewPolicy('publisher_privacy');
                        }}
                        className="font-extrabold text-[#092B63] underline underline-offset-2 cursor-pointer"
                      >
                        {lang === 'si'
                          ? 'Publisher Privacy Policy'
                          : 'Publisher Privacy Policy'}
                      </button>
                      {lang === 'si'
                        ? ' කියවා ඊට එකඟ වන බව තහවුරු කරමි. *'
                        : ' governing partner verification, bank data security, and student privacy boundaries. *'}
                    </span>
                    {acceptedPrivacy && (
                      <span className="text-[11px] font-extrabold text-emerald-700 shrink-0">✓ Accepted</span>
                    )}
                  </label>

                  {acceptedTerms && acceptedPrivacy && (
                    <div className="flex items-center gap-2 text-[11px] font-bold text-emerald-800 pt-0.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>
                        {lang === 'si'
                          ? 'නියමයන් (Terms) සහ පෞද්ගලික ප්‍රතිපත්තිය (Privacy Policy) දෙකම සනාථ කර ඇත — අයදුම්පත සමඟ සටහන් වේ.'
                          : 'Both Publisher Terms & Conditions and Privacy Policy consent confirmed — will be recorded with your application.'}
                      </span>
                    </div>
                  )}
                </div>

                <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4">
                  <button
                    type="button"
                    onClick={() => setActiveView('publisher')}
                    className="text-xs font-bold text-[#092B63] hover:underline cursor-pointer"
                  >
                    {lang === 'si'
                      ? 'දැනටමත් අනුමත Creator ගිණුමක් තිබේද? Login වන්න →'
                      : 'Already approved? Login to Publisher Dashboard →'}
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="px-6 py-3 rounded-xl bg-[#092B63] hover:bg-[#164B9B] disabled:opacity-60 text-white font-black text-xs sm:text-sm flex items-center gap-2 shadow-sm cursor-pointer transition-colors"
                  >
                    {isSubmitting ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 text-amber-300" />
                    )}
                    <span>{isSubmitting ? t.submittingBtn : t.submitBtn}</span>
                  </button>
                </div>
              </div>
            </form>
          )}
        </section>
      </div>

      {/* Inline Policy Preview Modal */}
      {previewPolicy &&
        typeof document !== 'undefined' &&
        createPortal(
          (() => {
            const doc = getLegalPolicyDocument(previewPolicy, lang, legalPolicies);
            return (
              <div
                className="fixed inset-0 z-[150] bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4"
                onClick={() => setPreviewPolicy(null)}
              >
                <div
                  className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="bg-[#092B63] text-white px-5 py-4 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-[11px] font-bold text-amber-300">{doc.path}</div>
                      <h3 className="text-sm sm:text-base font-black">{doc.title}</h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPreviewPolicy(null)}
                      className="p-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5 text-xs sm:text-sm text-slate-700">
                    {doc.sections.map((sec) => (
                      <div key={sec.id} className="space-y-2 border-b border-slate-100 pb-4 last:border-b-0">
                        <h4 className="font-black text-[#092B63]">{sec.heading}</h4>
                        {sec.paragraphs?.map((p, idx) => (
                          <p key={idx} className="leading-relaxed">
                            {p}
                          </p>
                        ))}
                        {sec.bullets && sec.bullets.length > 0 && (
                          <ul className="list-disc pl-5 space-y-1">
                            {sec.bullets.map((b, bIdx) => (
                              <li key={bIdx}>{b}</li>
                            ))}
                          </ul>
                        )}
                        {sec.orderedItems && sec.orderedItems.length > 0 && (
                          <ol className="list-decimal pl-5 space-y-1">
                            {sec.orderedItems.map((o, oIdx) => (
                              <li key={oIdx}>{o}</li>
                            ))}
                          </ol>
                        )}
                        {sec.subsections && sec.subsections.length > 0 && (
                          <div className="space-y-2.5 pt-1">
                            {sec.subsections.map((sub, sIdx) => (
                              <div
                                key={sIdx}
                                className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-1.5"
                              >
                                <div className="font-bold text-[#092B63]">{sub.title}</div>
                                {sub.paragraphs?.map((sp, spIdx) => (
                                  <p key={spIdx} className="leading-relaxed text-slate-700">
                                    {sp}
                                  </p>
                                ))}
                                {sub.bullets && sub.bullets.length > 0 && (
                                  <ul className="list-disc pl-5 space-y-1 text-slate-700">
                                    {sub.bullets.map((sb, sbIdx) => (
                                      <li key={sbIdx}>{sb}</li>
                                    ))}
                                  </ul>
                                )}
                                {sub.note && (
                                  <p className="text-[11px] font-semibold text-slate-600 pt-1 border-t border-slate-200">
                                    {sub.note}
                                  </p>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                        {sec.highlights && sec.highlights.length > 0 && (
                          <dl className="bg-slate-50 border border-slate-200 rounded-xl divide-y divide-slate-200 text-xs">
                            {sec.highlights.map((h, hIdx) => (
                              <div key={hIdx} className="px-3 py-2 flex flex-wrap justify-between gap-2">
                                <dt className="font-semibold text-slate-600">{h.label}</dt>
                                <dd className="font-medium text-slate-900">{h.value}</dd>
                              </div>
                            ))}
                          </dl>
                        )}
                      </div>
                    ))}
                  </div>

                  <div className="p-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        const target = previewPolicy;
                        setPreviewPolicy(null);
                        setActiveView(target);
                      }}
                      className="text-[#092B63] font-bold hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>{lang === 'si' ? 'සම්පූර්ණ පිටුව විවෘත කරන්න' : 'Open Full Policy Page'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (previewPolicy === 'publisher_terms') setAcceptedTerms(true);
                        if (previewPolicy === 'publisher_privacy') setAcceptedPrivacy(true);
                        setPreviewPolicy(null);
                      }}
                      className="px-4 py-2 rounded-xl bg-[#092B63] hover:bg-[#164B9B] text-white font-bold cursor-pointer"
                    >
                      {lang === 'si' ? 'කියවා එකඟ වෙමි' : 'Accept & Close'}
                    </button>
                  </div>
                </div>
              </div>
            );
          })(),
          document.body
        )}
    </div>
  );
};
