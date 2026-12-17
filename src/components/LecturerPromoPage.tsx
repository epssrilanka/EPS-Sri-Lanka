import React, { useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  CreditCard,
  FileText,
  GraduationCap,
  Landmark,
  Layers,
  Lock,
  MessageCircle,
  PlaySquare,
  Scale,
  ShieldCheck,
  TrendingUp,
  UserPlus,
  Wallet,
} from 'lucide-react';
import { formatLkrCurrency } from '../utils/lecturerUtils';
import { formatWhatsAppDirectUrl, openWhatsAppBusinessDirect } from '../utils/chatAttachments';

type PromoLang = 'si' | 'en';

export const LecturerPromoPage: React.FC = () => {
  const { setActiveView, lecturerPayoutSettings } = useApp();
  const [lang, setLang] = useState<PromoLang>('si');

  const payhereFeePct = Number(lecturerPayoutSettings?.payhereFeePercent ?? 4);
  const serviceFeeText =
    Number(lecturerPayoutSettings?.serviceFeeValue ?? 0) > 0
      ? lecturerPayoutSettings?.serviceFeeType === 'fixed'
        ? formatLkrCurrency(Number(lecturerPayoutSettings.serviceFeeValue))
        : `${Number(lecturerPayoutSettings.serviceFeeValue)}%`
      : lang === 'si'
      ? '0% (දැනට නොමිලේ)'
      : '0% (Currently Waived)';
  const taxFeeText =
    Number(lecturerPayoutSettings?.taxValue ?? 0) > 0
      ? lecturerPayoutSettings?.taxType === 'fixed'
        ? formatLkrCurrency(Number(lecturerPayoutSettings.taxValue))
        : `${Number(lecturerPayoutSettings.taxValue)}%`
      : lang === 'si'
      ? '0% (අදාළ නොවේ)'
      : '0% (None)';

  const samplePayHerePreview = useMemo(() => {
    const gross = 10000;
    const phFee = Math.round((gross * payhereFeePct) / 100);
    const afterGateway = gross - phFee;
    const lecturerShare = Math.round(afterGateway * 0.7);
    return { gross, phFee, afterGateway, lecturerShare };
  }, [payhereFeePct]);

  const sampleBankPreview = useMemo(() => {
    const gross = 10000;
    const lecturerShare = Math.round(gross * 0.7);
    return { gross, lecturerShare };
  }, []);

  const benefits = useMemo(
    () =>
      lang === 'si'
        ? [
            {
              num: '01',
              icon: Award,
              title: 'ඔබේ නමින් වෙන්වූ Lecturer Profile එකක්',
              desc: 'මුල් පිටුවේ සහ පාඨමාලා පිටුවේ ඔබේ ඡායාරූපය, අධ්‍යාපන සුදුසුකම්, කණ්ඩායම් වසර (Batch Year) සහ පැතිකඩ විස්තර සමඟ දිවයින පුරා සිසුන් අතර ඔබේ සන්නාමය ප්‍රදර්ශනය වේ.',
            },
            {
              num: '02',
              icon: Layers,
              title: 'නම්‍යශීලී පාඨමාලා සහ මිල සැකසුම්',
              desc: 'සම්පූර්ණ වාර්ෂික පැකේජ (Full Year Pass), සම්පූර්ණ පාඨමාලා, තනි පරිච්ඡේද (Chapters), එක් වීඩියෝ පාඩමක් හෝ නොමිලේ ආදර්ශ පාඩම් (Free Trial) ලෙස ඔබට අවශ්‍ය පරිදි විකුණා ගත හැක.',
            },
            {
              num: '03',
              icon: CreditCard,
              title: 'PayHere සහ Bank Slip ස්වයංක්‍රීය ගෙවීම්',
              desc: 'සිසුන්ට Visa, Mastercard, LankaQR හරහා ක්ෂණිකව (PayHere) හෝ බැංකු තැන්පතු රිසිට්පත් මගින් ගෙවීම් කළ හැක. ඇඩ්මින් අනුමැතියත් සමඟ සිසුන්ට වහාම ප්‍රවේශය විවෘත වේ.',
            },
            {
              num: '04',
              icon: Lock,
              title: 'වීඩියෝ ආරක්ෂාව සහ Auto-Expiry පාලනය',
              desc: 'Unlisted වීඩියෝ පාඩම් මිලදී ගත් සිසුන්ගේ Dashboard තුළ පමණක් ආරක්ෂිතව ධාවනය වේ. ඔබ තෝරන දින ගණන (දින 7, 30, 90, 365 හෝ Lifetime) අවසන් වූ විට ප්‍රවේශය ස්වයංක්‍රීයව නවතී.',
            },
            {
              num: '05',
              icon: Wallet,
              title: 'සජීවී ආදායම් Wallet හා බැංකු Withdrawals',
              desc: 'සෑම ඇණවුමකින්ම ලැබෙන ඔබේ ශුද්ධ ආදායම සජීවීව බලා ගැනීමටත්, ඕනෑම වේලාවක ඔබේ පෞද්ගලික බැංකු ගිණුමට මුදල් ලබාගැනීමේ (Withdrawal) ඉල්ලීම් යැවීමටත් හැකිය.',
            },
            {
              num: '06',
              icon: GraduationCap,
              title: 'පරිපාලන සහ ශිෂ්‍ය සහාය සේවාව අපෙන්',
              desc: 'සිසුන්ගේ ගෙවීම් රිසිට්පත් පරීක්ෂාව, තාක්ෂණික ගැටලු නිරාකරණය සහ ගිණුම් කළමනාකරණය EPS Sri Lanka පරිපාලක කණ්ඩායම විසින් සිදු කරන බැවින් ඔබට ඉගැන්වීමට පමණක් අවධානය යොමු කළ හැක.',
            },
          ]
        : [
            {
              num: '01',
              icon: Award,
              title: 'Dedicated Lecturer Showcase Profile',
              desc: 'Featured directly on the EPS Sri Lanka Home & Packages pages with your photo, academic qualifications, teaching batch year, and instructor bio.',
            },
            {
              num: '02',
              icon: Layers,
              title: 'Flexible Package, Chapter & Lesson Pricing',
              desc: 'Monetize Full Year Passes, Complete Courses, individual Chapters/Modules, standalone Video Lessons, or offer Free Trial previews to attract enrollments.',
            },
            {
              num: '03',
              icon: CreditCard,
              title: 'PayHere Card/QR & Verified Bank Transfers',
              desc: 'Accept Visa, Mastercard, LankaQR via PayHere or direct bank deposit slips. Student access unlocks automatically upon verified payment or Admin approval.',
            },
            {
              num: '04',
              icon: Lock,
              title: 'Gated Video Security & Auto-Expiry Access',
              desc: 'Your unlisted video lessons play exclusively inside verified student dashboards and automatically lock once your chosen validity window (7d to 365d or Lifetime) ends.',
            },
            {
              num: '05',
              icon: Wallet,
              title: 'Real-Time Earnings Wallet & Bank Payouts',
              desc: 'Monitor every sale, gross amount, gateway deduction, and net share live. Submit direct bank withdrawal requests and track status from Request to Bank Transfer.',
            },
            {
              num: '06',
              icon: GraduationCap,
              title: 'Dedicated Admin & Student Support Handling',
              desc: 'Slip verification, student account troubleshooting, and technical maintenance are managed by EPS Sri Lanka so you stay focused solely on teaching.',
            },
          ],
    [lang]
  );

  const lecturerResponsibilities = useMemo(
    () =>
      lang === 'si'
        ? [
            'සම්පූර්ණ නම, ජාතික හැඳුනුම්පත් අංකය (NIC), WhatsApp අංකය, විද්‍යුත් තැපෑල සහ අධ්‍යාපන/ඉගැන්වීමේ සුදුසුකම් නිවැරදිව ලබා දීම.',
            'කොමිස් මුදල් බැර කිරීම සඳහා ඔබේ නමින් ඇති වලංගු ශ්‍රී ලංකා බැංකු ගිණුම් විස්තර ලබා දීම.',
            'ඔබ විසින්ම නිර්මාණය කරන ලද මුල් කොරියානු භාෂා වීඩියෝ පාඩම්, පැවරුම් හා පාඨමාලා අන්තර්ගතයන් පමණක් ප්‍රකාශයට පත් කිරීම (Copyright උල්ලංඝනය නොකිරීම).',
            'සිසුන් වෙනත් බාහිර WhatsApp/Telegram සමූහ හෝ වෙනත් වෙබ් අඩවි වෙත හරවා යැවීමෙන් වැළකී වේදිකාවේ ගෞරවය සහ නීති රීති රැකීම.',
          ]
        : [
            'Accurate identity & contact submission: Full name, National ID (NIC), WhatsApp number, email address, and verified Korean teaching credentials.',
            'Valid Sri Lankan bank account details held in the lecturer’s name for verified payout settlements.',
            '100% original Korean / EPS-TOPIK video lessons and study materials owned by you with zero unauthorized third-party copyrighted clips.',
            'Compliance with platform rules: no external sales solicitation, misleading exam guarantees, or redirecting enrolled students off-platform.',
          ],
    [lang]
  );

  const dataProtectionPoints = useMemo(
    () =>
      lang === 'si'
        ? [
            'NIC අංකය, පෞද්ගලික WhatsApp අංකය, විද්‍යුත් තැපෑල, මුරපද (Salted Hash) සහ බැංකු ගිණුම් විස්තර සිසුන්ට හෝ මහජනතාවට කිසි විටෙකත් ප්‍රදර්ශනය නොවේ.',
            'වීඩියෝ පාඨමාලා සහ සටහන්වල සම්පූර්ණ බුද්ධිමය දේපළ අයිතිය (Intellectual Property) 100% ක්ම ඔබ සතුව පවතී.',
            'ගෙවීම් සිදු නොකළ සිසුන්ට වීඩියෝ URL හෝ අන්තර්ගතය විවෘත නොවන පරිදි ආරක්ෂිත පද්ධති පාලන ක්‍රියාත්මක වේ.',
            'පෞද්ගලික තොරතුරු තෙවන පාර්ශවීය අලෙවිකරණ ආයතන වෙත කිසි විටෙකත් විකිණීම හෝ හුවමාරු කිරීම සිදු නොකෙරේ.',
          ]
        : [
            'Strict field isolation: Your NIC, personal WhatsApp, email, salted password credentials, and banking information are never exposed to students or public pages.',
            '100% Intellectual Property retention: You retain full copyright and ownership over every video lesson, audio guide, and chapter note you upload.',
            'Restricted playback security: Unlisted lecture links remain gated inside authorized student dashboards and expire automatically on schedule.',
            'Zero third-party monetization of lecturer data: Credentials are used strictly for verification, payout processing, and legal compliance.',
          ],
    [lang]
  );

  const onboardingSteps = useMemo(
    () =>
      lang === 'si'
        ? [
            {
              step: '01',
              title: 'අයදුම්පත සම්පූර්ණ කරන්න',
              desc: 'නව කථිකාචාර්ය ලියාපදිංචි පිටුව හරහා ඔබේ විස්තර, සුදුසුකම් හා බැංකු තොරතුරු ඇතුළත් කර නීති රීතිවලට එකඟ වන්න.',
            },
            {
              step: '02',
              title: 'ඇඩ්මින් අනුමැතිය ලබාගන්න',
              desc: 'EPS Sri Lanka පරිපාලක කණ්ඩායම ඔබේ අනන්‍යතාවය සහ සුදුසුකම් පරීක්ෂා කර කෙටි කලකින් ගිණුම සක්‍රීය කරනු ලැබේ.',
            },
            {
              step: '03',
              title: 'පාඨමාලා හා පාඩම් එක් කරන්න',
              desc: 'Lecturer Portal තුළින් පරිච්ඡේද, වීඩියෝ පාඩම්, පැකේජ මිල ගණන් සහ වලංගු කාලසීමාවන් පහසුවෙන් සකසන්න.',
            },
            {
              step: '04',
              title: 'විකුණුම් හා ආදායම් ලබාගන්න',
              desc: 'මුල් පිටුවේ පළ වූ පසු සිසුන් මිලදී ගන්නා සෑම පැකේජයකින්ම ඔබේ කොමිස් මුදල Wallet එකට එක් වී බැංකු ගිණුමට ලබාගත හැක.',
            },
          ]
        : [
            {
              step: '01',
              title: 'Submit Your Application',
              desc: 'Complete the Lecturer Registration form with your teaching credentials, payout bank details, and policy acceptance.',
            },
            {
              step: '02',
              title: 'Admin Verification & Approval',
              desc: 'Our administration team reviews your credentials and activates your dedicated Lecturer Portal profile.',
            },
            {
              step: '03',
              title: 'Structure & Upload Lessons',
              desc: 'Organize courses into modules, attach unlisted video lessons, set prices, and choose student access validity durations.',
            },
            {
              step: '04',
              title: 'Publish & Withdraw Earnings',
              desc: 'Once published to students nationwide, monitor real-time enrollments and submit bank withdrawal requests anytime.',
            },
          ],
    [lang]
  );

  const inquiryText =
    lang === 'si'
      ? 'ආයුබෝවන්! EPS Sri Lanka හි කොරියානු භාෂා කථිකාචාර්යවරයෙකු (Lecturer) ලෙස සම්බන්ධ වීම පිළිබඳව වැඩිදුර තොරතුරු දැනගැනීමට කැමැත්තෙමි.'
      : 'Hello! I would like more information about joining EPS Sri Lanka as a Korean Language Lecturer.';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Utility Navigation */}
      <div className="bg-[#06183A] border-b border-white/10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setActiveView('home')}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-100 hover:text-white transition-colors whitespace-nowrap cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" />
              <span>{lang === 'si' ? 'මුල් පිටුවට' : 'Home'}</span>
            </button>
            <span className="text-white/25 hidden sm:inline">|</span>
            <span className="text-xs font-bold text-white/80 truncate hidden sm:inline">
              EPS Sri Lanka · Lecturer Partner Program
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="inline-flex rounded-lg border border-white/15 bg-white/5 p-0.5 text-xs font-bold">
              <button
                type="button"
                onClick={() => setLang('si')}
                className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  lang === 'si' ? 'bg-white text-[#06183A]' : 'text-blue-100 hover:text-white'
                }`}
              >
                සිංහල
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  lang === 'en' ? 'bg-white text-[#06183A]' : 'text-blue-100 hover:text-white'
                }`}
              >
                English
              </button>
            </div>

            <button
              type="button"
              onClick={() => setActiveView('lecturer')}
              className="hidden sm:inline-flex items-center px-3.5 py-1.5 rounded-lg border border-white/20 text-xs font-bold text-white hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap"
            >
              {lang === 'si' ? 'ගිණුමට පිවිසෙන්න' : 'Lecturer Login'}
            </button>
            <button
              type="button"
              onClick={() => setActiveView('lecturer_register')}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#C51D3A] hover:bg-[#a6162f] text-xs font-extrabold text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              <UserPlus className="w-3.5 h-3.5 shrink-0" />
              <span>{lang === 'si' ? 'ලියාපදිංචි වන්න' : 'Apply Now'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Hero Editorial Split */}
      <section className="relative bg-[#06183A] text-white overflow-hidden border-b border-slate-800">
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none opacity-15"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(255,255,255,0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.08) 1px, transparent 1px)',
            backgroundSize: '44px 44px',
          }}
        />
        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-20 grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <p className="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-amber-300">
              {lang === 'si'
                ? 'EPS Sri Lanka · කොරියානු භාෂා කථිකාචාර්ය හවුල්කාරිත්වය'
                : 'EPS Sri Lanka · Korean Language Lecturer Partnership'}
            </p>

            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight leading-[1.15] text-white">
              {lang === 'si'
                ? 'ඔබේ කොරියානු භාෂා වීඩියෝ පාඨමාලා දිවයින පුරා EPS සිසුන් වෙත ගෙන යන්න.'
                : 'Publish your Korean language video courses to EPS-TOPIK students islandwide.'}
            </h1>

            <p className="text-sm sm:text-base text-blue-100/90 leading-relaxed max-w-2xl">
              {lang === 'si'
                ? 'තාක්ෂණික ගැටලු, වෙබ් අඩවි නඩත්තුව හෝ ගෙවීම් පරීක්ෂා කිරීමේ වෙහෙසකින් තොරව, ආරක්ෂිත වීඩියෝ විකාශන පද්ධතියක් සහ විනිවිද පෙනෙන කොමිස් ක්‍රමවේදයක් සමඟ ඔබේ ඉගැන්වීම් ඩිජිටල් අධ්‍යාපන පද්ධතියකට එක් කරන්න.'
                : 'Bring your EPS-TOPIK video courses, chapter lessons, and study packs onto a unified portal with PayHere & bank transfer checkout, automated access expiry, and real-time withdrawal tracking.'}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => setActiveView('lecturer_register')}
                className="px-6 py-3.5 rounded-xl bg-[#C51D3A] hover:bg-[#a6162f] text-white text-sm font-black inline-flex items-center gap-2 transition-colors shadow-sm cursor-pointer whitespace-nowrap"
              >
                <UserPlus className="w-4 h-4 shrink-0" />
                <span>
                  {lang === 'si' ? 'කථිකාචාර්ය ලියාපදිංචිය අරඹන්න' : 'Apply as a Lecturer'}
                </span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => setActiveView('lecturer')}
                className="px-5 py-3.5 rounded-xl border border-white/25 bg-white/5 hover:bg-white/15 text-white text-sm font-bold transition-colors cursor-pointer whitespace-nowrap"
              >
                {lang === 'si' ? 'දැනටමත් ගිණුමක් ඇත (Login)' : 'Existing Lecturer Sign In'}
              </button>
            </div>

            <div className="pt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-semibold text-blue-100/80">
              <button
                type="button"
                onClick={() => setActiveView('lecturer_terms')}
                className="underline underline-offset-4 hover:text-white cursor-pointer"
              >
                {lang === 'si' ? 'කථිකාචාර්ය නීති සහ කොන්දේසි (Terms)' : 'Lecturer Terms & Conditions'}
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => setActiveView('lecturer_privacy')}
                className="underline underline-offset-4 hover:text-white cursor-pointer"
              >
                {lang === 'si' ? 'පෞද්ගලිකත්ව ප්‍රතිපත්තිය (Privacy Policy)' : 'Lecturer Privacy Policy'}
              </button>
            </div>
          </div>

          {/* Right Side Financial Transparency Ledger Card */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-white/15 bg-[#092354]/90 p-6 sm:p-7 space-y-5 shadow-xl">
              <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-4">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                    {lang === 'si' ? 'විනිවිද පෙනෙන ආදායම් ව්‍යුහය' : 'Transparent Settlement Ledger'}
                  </p>
                  <h2 className="text-lg font-black text-white mt-0.5">
                    {lang === 'si' ? 'ආදායම් බෙදීමේ සාම්පල සටහන' : 'Live Commission & Fee Structure'}
                  </h2>
                </div>
                <TrendingUp className="w-5 h-5 text-emerald-400 shrink-0 mt-1" />
              </div>

              <div className="grid grid-cols-2 gap-3 tabular-nums">
                <div className="rounded-xl bg-white/5 border border-white/10 p-3.5">
                  <div className="text-[11px] font-bold text-blue-200">
                    {lang === 'si' ? 'සම්මත කථිකාචාර්ය කොටස' : 'Standard Lecturer Share'}
                  </div>
                  <div className="text-2xl font-black text-white mt-1">70%</div>
                  <div className="text-[11px] text-blue-200/75 mt-0.5">
                    {lang === 'si' ? 'සාකච්ඡා මත වෙනස් කළ හැක' : 'Adjustable per agreement'}
                  </div>
                </div>
                <div className="rounded-xl bg-white/5 border border-white/10 p-3.5">
                  <div className="text-[11px] font-bold text-blue-200">
                    {lang === 'si' ? 'PayHere ගේට්වේ ගාස්තුව' : 'PayHere Gateway Fee'}
                  </div>
                  <div className="text-2xl font-black text-amber-300 mt-1">{payhereFeePct}%</div>
                  <div className="text-[11px] text-blue-200/75 mt-0.5">
                    {lang === 'si' ? 'Bank Transfer සඳහා 0%' : '0% on Bank Transfers'}
                  </div>
                </div>
              </div>

              <div className="rounded-xl bg-white/5 border border-white/10 p-4 space-y-2.5 text-xs tabular-nums">
                <div className="font-extrabold text-white">
                  {lang === 'si'
                    ? 'උදාහරණ ගණනය (රු. 10,000 පාඨමාලා අලෙවියක්)'
                    : 'Sample Math on LKR 10,000 Course Sale'}
                </div>
                <div className="flex items-center justify-between text-blue-100">
                  <span>{lang === 'si' ? 'Bank Transfer මගින් (ගාස්තු රහිත):' : 'Via Bank Transfer (0% gateway):'}</span>
                  <span className="font-black text-emerald-300">
                    {formatLkrCurrency(sampleBankPreview.lecturerShare)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-blue-100">
                  <span>
                    {lang === 'si'
                      ? `PayHere Online (${payhereFeePct}% ගාස්තුවට පසු):`
                      : `Via PayHere (after ${payhereFeePct}% fee):`}
                  </span>
                  <span className="font-black text-emerald-300">
                    {formatLkrCurrency(samplePayHerePreview.lecturerShare)}
                  </span>
                </div>
                <div className="pt-2 border-t border-white/10 flex items-center justify-between text-[11px] text-blue-200/80">
                  <span>{lang === 'si' ? 'වේදිකා සේවා / බදු ගාස්තු:' : 'Platform Service / Tax:'}</span>
                  <span className="font-bold text-white">
                    {serviceFeeText} · {taxFeeText}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Editorial Content */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-16">
        {/* Section 01: Benefits Received by Lecturers */}
        <section className="space-y-8">
          <div className="max-w-3xl space-y-2">
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#092B63]">
              {lang === 'si' ? '01 · කථිකාචාර්ය ප්‍රතිලාභ' : '01 · Platform Benefits'}
            </p>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900">
              {lang === 'si'
                ? 'EPS Sri Lanka සමඟ එක්වන කථිකාචාර්යවරයෙකුට ලැබෙන දේවල්'
                : 'Everything You Receive as an EPS Sri Lanka Lecturer'}
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              {lang === 'si'
                ? 'සිසුන් වෙත පාඨමාලා අලෙවි කිරීමේ සිට ආදායම් බැංකු ගිණුමට ලබාගැනීම දක්වා සම්පූර්ණ යටිතල පහසුකම් එකම ගිණුමකින් හිමිවේ.'
                : 'From course presentation and secure video delivery to automated enrollments and bank payout settlements, all operational infrastructure is built in.'}
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
            {benefits.map((item) => {
              const Icon = item.icon;
              return (
                <article
                  key={item.num}
                  className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3 hover:border-[#092B63]/35 transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black tracking-widest text-[#C51D3A] tabular-nums">
                      {item.num}
                    </span>
                    <Icon className="w-5 h-5 text-[#092B63]" />
                  </div>
                  <h3 className="text-base font-black text-slate-900 leading-snug">{item.title}</h3>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{item.desc}</p>
                </article>
              );
            })}
          </div>
        </section>

        {/* Section 02: Responsibilities & Data Security Split */}
        <section className="grid lg:grid-cols-2 gap-6">
          {/* What We Collect & Lecturer Obligations */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-5">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div className="space-y-1">
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#092B63]">
                  {lang === 'si' ? '02 · ලබාගන්නා තොරතුරු හා වගකීම්' : '02 · Submissions & Obligations'}
                </p>
                <h2 className="text-xl font-black text-slate-900">
                  {lang === 'si'
                    ? 'කථිකාචාර්යවරයාගෙන් ලබාගන්නා දේවල්'
                    : 'What We Require From Lecturers'}
                </h2>
              </div>
              <Scale className="w-5 h-5 text-[#092B63] shrink-0 mt-1" />
            </div>

            <ul className="space-y-3.5 text-xs sm:text-sm text-slate-700 leading-relaxed">
              {lecturerResponsibilities.map((point, index) => (
                <li key={index} className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#092B63] shrink-0 mt-0.5" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Data Privacy & IP Protection */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-5">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div className="space-y-1">
                <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-700">
                  {lang === 'si' ? '03 · දත්ත හා අන්තර්ගත ආරක්ෂාව' : '03 · Data & IP Protection'}
                </p>
                <h2 className="text-xl font-black text-slate-900">
                  {lang === 'si'
                    ? 'දත්ත ආරක්ෂාව සහ බුද්ධිමය දේපළ අයිතිය'
                    : 'Privacy Isolation & Copyright Ownership'}
                </h2>
              </div>
              <ShieldCheck className="w-5 h-5 text-emerald-700 shrink-0 mt-1" />
            </div>

            <ul className="space-y-3.5 text-xs sm:text-sm text-slate-700 leading-relaxed">
              {dataProtectionPoints.map((point, index) => (
                <li key={index} className="flex items-start gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Section 03: Payment Methods & Settlement Comparison */}
        <section className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="space-y-1">
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#092B63]">
                {lang === 'si' ? '04 · ගෙවීම් සහ ආපසු ගැනීම්' : '04 · Payout & Withdrawal Rules'}
              </p>
              <h2 className="text-xl sm:text-2xl font-black text-slate-900">
                {lang === 'si'
                  ? 'ගෙවීම් ක්‍රම සහ බැංකු ගිණුමට මුදල් ලබාගැනීමේ ක්‍රියාවලිය'
                  : 'How Orders Clear & How Bank Payouts Work'}
              </h2>
            </div>
            <Landmark className="w-6 h-6 text-[#092B63] shrink-0" />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-3 pr-4 font-extrabold">{lang === 'si' ? 'විස්තරය' : 'Item'}</th>
                  <th className="py-3 px-4 font-extrabold">PayHere Online</th>
                  <th className="py-3 pl-4 font-extrabold">Bank Transfer / Deposit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700 tabular-nums">
                <tr>
                  <td className="py-3.5 pr-4 font-bold text-slate-900">
                    {lang === 'si' ? 'ශිෂ්‍ය ප්‍රවේශය විවෘත වීම' : 'Student Access Activation'}
                  </td>
                  <td className="py-3.5 px-4">
                    {lang === 'si'
                      ? 'ගෙවීම් තහවුරු වූ වහාම (ස්වයංක්‍රීය + ඇඩ්මින් තහවුරු කිරීම)'
                      : 'Instant / verified PayHere signature'}
                  </td>
                  <td className="py-3.5 pl-4">
                    {lang === 'si'
                      ? 'ඇඩ්මින් බැංකු රිසිට්පත අනුමත කළ වහාම'
                      : 'Upon Admin bank slip verification'}
                  </td>
                </tr>
                <tr>
                  <td className="py-3.5 pr-4 font-bold text-slate-900">
                    {lang === 'si' ? 'ගේට්වේ ගාස්තුව (Gateway Fee)' : 'Payment Gateway Fee'}
                  </td>
                  <td className="py-3.5 px-4 font-bold text-amber-700">
                    {payhereFeePct}% {lang === 'si' ? 'මුළු මුදලින්' : 'of gross'}
                  </td>
                  <td className="py-3.5 pl-4 font-bold text-emerald-700">0%</td>
                </tr>
                <tr>
                  <td className="py-3.5 pr-4 font-bold text-slate-900">
                    {lang === 'si' ? 'කථිකාචාර්ය ආදායම් කොටස' : 'Lecturer Commission Rate'}
                  </td>
                  <td className="py-3.5 px-4 font-black text-[#092B63]" colSpan={2}>
                    {lang === 'si'
                      ? 'සම්මත 70% (ඇඩ්මින් සමඟ එකඟ වූ ප්‍රතිශතය අනුව වෙනස් කළ හැක)'
                      : '70% Standard (customizable per Admin-Lecturer agreement)'}
                  </td>
                </tr>
                <tr>
                  <td className="py-3.5 pr-4 font-bold text-slate-900">
                    {lang === 'si' ? 'මුදල් ආපසු ගැනීමේ අදියර' : 'Withdrawal Status Flow'}
                  </td>
                  <td className="py-3.5 px-4 text-slate-600" colSpan={2}>
                    Requested → Accepted → Checking → Pending Bank → Completed
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* Section 04: 4-Step Onboarding Process */}
        <section className="space-y-6">
          <div className="space-y-1.5">
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#092B63]">
              {lang === 'si' ? '05 · ආරම්භ කරන ආකාරය' : '05 · Onboarding Process'}
            </p>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900">
              {lang === 'si'
                ? 'සරල පියවර 4කින් ඔබේ පාඨමාලා ප්‍රකාශයට පත් කරන්න'
                : 'Start Teaching in 4 Simple Steps'}
            </h2>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {onboardingSteps.map((s) => (
              <div
                key={s.step}
                className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2.5"
              >
                <div className="text-sm font-black text-[#C51D3A] tabular-nums">STEP {s.step}</div>
                <h3 className="text-base font-black text-slate-900">{s.title}</h3>
                <p className="text-xs text-slate-600 leading-relaxed">{s.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Legal Agreements & Final CTA */}
        <section className="rounded-3xl bg-[#06183A] text-white p-8 sm:p-10 space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2.5 max-w-2xl">
              <p className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
                {lang === 'si' ? 'ලියාපදිංචිය සඳහා සූදානම්ද?' : 'Ready to Join EPS Sri Lanka?'}
              </p>
              <h2 className="text-2xl sm:text-3xl font-black text-white">
                {lang === 'si'
                  ? 'අදම කථිකාචාර්යවරයෙකු ලෙස ලියාපදිංචි වී ඔබේ පාඨමාලා අරඹන්න.'
                  : 'Submit your Lecturer application today and publish your courses.'}
              </h2>
              <p className="text-xs sm:text-sm text-blue-100/85 leading-relaxed">
                {lang === 'si'
                  ? 'ලියාපදිංචි වීමට පෙර සම්පූර්ණ කථිකාචාර්ය නීති රීති සහ පෞද්ගලිකත්ව ප්‍රතිපත්තිය කියවා තහවුරු කර ගන්න.'
                  : 'Review the complete Lecturer Terms & Conditions and Privacy Policy before submitting your application.'}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row lg:flex-col gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setActiveView('lecturer_register')}
                className="px-6 py-3.5 rounded-xl bg-[#C51D3A] hover:bg-[#a6162f] text-white text-sm font-black inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <UserPlus className="w-4 h-4 shrink-0" />
                <span>{lang === 'si' ? 'දැන්ම ලියාපදිංචි වන්න' : 'Register as Lecturer'}</span>
              </button>

              <a
                href={formatWhatsAppDirectUrl('', inquiryText)}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => openWhatsAppBusinessDirect('', inquiryText, e)}
                className="px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span>{lang === 'si' ? 'WhatsApp මගින් විමසන්න' : 'Inquire via WhatsApp'}</span>
              </a>
            </div>
          </div>

          <div className="pt-5 border-t border-white/15 flex flex-wrap items-center justify-between gap-4 text-xs text-blue-100/85">
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => setActiveView('lecturer_terms')}
                className="inline-flex items-center gap-1.5 hover:text-white underline underline-offset-4 cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>{lang === 'si' ? 'නීති සහ කොන්දේසි (Terms & Conditions)' : 'Lecturer Terms & Conditions'}</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveView('lecturer_privacy')}
                className="inline-flex items-center gap-1.5 hover:text-white underline underline-offset-4 cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>{lang === 'si' ? 'පෞද්ගලිකත්ව ප්‍රතිපත්තිය (Privacy Policy)' : 'Lecturer Privacy Policy'}</span>
              </button>
            </div>
            <button
              type="button"
              onClick={() => setActiveView('lecturer')}
              className="inline-flex items-center gap-1.5 font-bold text-white hover:text-amber-300 transition-colors cursor-pointer"
            >
              <PlaySquare className="w-3.5 h-3.5" />
              <span>{lang === 'si' ? 'Lecturer Portal පිවිසුම' : 'Lecturer Portal Login'}</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};
