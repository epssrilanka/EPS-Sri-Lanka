import React, { useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { LecturerCoursePackage, LecturerLessonItem, LecturerProfile } from '../types';
import {
  computeSingleLessonsTotal,
  formatLkrCurrency,
  getNameInitials,
  getSafeMediaImageUrl,
  getSafeYouTubeEmbedUrl,
  getYouTubeThumbnailUrl,
} from '../utils/lecturerUtils';
import { parsePayHereLinkOrCode } from '../utils/payhereUtils';
import { openSafeExternalLink } from '../utils/imageUtils';
import {
  BookOpen,
  Building,
  CheckCircle2,
  Clock,
  CreditCard,
  ExternalLink,
  GraduationCap,
  Lock,
  PlayCircle,
  QrCode,
  ShieldCheck,
  Sparkles,
  Upload,
  Video,
  X,
} from 'lucide-react';

interface CheckoutTarget {
  course: LecturerCoursePackage;
  lecturer: LecturerProfile;
  lesson?: LecturerLessonItem;
  scope: 'full_package' | 'single_lesson';
}

export const LecturerVideoCoursesSection: React.FC = () => {
  const {
    lecturers,
    lecturerCourses,
    lecturerPayoutSettings,
    currentUser,
    bankAccounts,
    paymentQrMethods,
    hasLecturerItemAccess,
    submitLecturerCourseOrder,
  } = useApp();

  const [expandedCourseId, setExpandedCourseId] = useState<string | null>(null);
  const [checkoutTarget, setCheckoutTarget] = useState<CheckoutTarget | null>(null);
  const [payMethod, setPayMethod] = useState<'payhere' | 'bank' | 'qr'>('payhere');
  const [studentName, setStudentName] = useState(() => currentUser?.name || '');
  const [studentWhatsapp, setStudentWhatsapp] = useState(() => currentUser?.whatsapp || '');
  const [studentEmail, setStudentEmail] = useState(() => currentUser?.email || '');
  const [txId, setTxId] = useState('');
  const [slipFile, setSlipFile] = useState<File | null>(null);
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');
  const [payhereOpenedUrl, setPayhereOpenedUrl] = useState<string | null>(null);

  const [playingVideo, setPlayingVideo] = useState<{ title: string; embedUrl: string } | null>(null);

  const activeLecturerMap = useMemo(() => {
    const map = new Map<string, LecturerProfile>();
    for (const l of lecturers) {
      if (l.isActive && l.approvalStatus === 'approved') {
        map.set(l.id, l);
      }
    }
    return map;
  }, [lecturers]);

  const activeCourses = useMemo(
    () =>
      lecturerCourses.filter(
        (c) => c.isActive && activeLecturerMap.has(c.lecturerId)
      ),
    [activeLecturerMap, lecturerCourses]
  );

  const activeBanks = useMemo(() => bankAccounts.filter((b) => b.isActive), [bankAccounts]);
  const activeQrs = useMemo(() => paymentQrMethods.filter((q) => q.isActive), [paymentQrMethods]);

  const openCheckout = (target: CheckoutTarget) => {
    setCheckoutTarget(target);
    setStudentName(currentUser?.name || '');
    setStudentWhatsapp(currentUser?.whatsapp || '');
    setStudentEmail(currentUser?.email || '');
    setTxId('');
    setSlipFile(null);
    setCheckoutError('');
    setPayhereOpenedUrl(null);

    const rawPh =
      target.scope === 'single_lesson'
        ? target.lesson?.payhereCode || target.lesson?.payhereUrl || ''
        : target.course.payhereCode || target.course.payhereUrl || '';
    setPayMethod(rawPh ? 'payhere' : 'bank');
  };

  const handleConfirmPurchase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkoutTarget) return;
    setCheckoutError('');

    if (!studentName.trim() || !studentWhatsapp.trim() || !studentEmail.trim()) {
      setCheckoutError('කරුණාකර ඔබගේ නම, WhatsApp අංකය සහ Email ලිපිනය ඇතුළත් කරන්න.');
      return;
    }

    if ((payMethod === 'bank' || payMethod === 'qr') && !txId.trim() && !slipFile) {
      setCheckoutError('කරුණාකර ගෙවීම් යොමු අංකය (Reference ID) හෝ Slip පතක් අමුණන්න.');
      return;
    }

    setCheckoutBusy(true);
    const res = await submitLecturerCourseOrder({
      courseId: checkoutTarget.course.id,
      lessonId: checkoutTarget.lesson?.id,
      purchaseScope: checkoutTarget.scope,
      studentName,
      studentWhatsapp,
      studentEmail,
      paymentMethod: payMethod,
      transactionId:
        txId.trim() || (payMethod === 'payhere' ? `PH-${Date.now().toString().slice(-6)}` : ''),
      slipRawFile: slipFile,
    });
    setCheckoutBusy(false);

    if (!res.success) {
      setCheckoutError(res.error || 'ඇණවුම සම්පූර්ණ කිරීම අසාර්ථකයි.');
      return;
    }

    setCheckoutTarget(null);
  };

  if (activeCourses.length === 0) {
    return null;
  }

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-amber-50 text-[#092B63] flex items-center justify-center shrink-0">
            <GraduationCap className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg font-black text-slate-900">
              ප්‍රවීණ ගුරුවරුන්ගේ විශේෂ වීඩියෝ පාඨමාලා (Lecturer Video Courses)
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              සම්පූර්ණ පාඨමාලා පැකේජය හෝ ඔබට අවශ්‍ය තනි පාඩම් පමණක් වුවද PayHere / බැංකු හරහා මිලදී ගෙන නැරඹිය හැක.
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {activeCourses.map((course) => {
          const lec = activeLecturerMap.get(course.lecturerId);
          if (!lec) return null;

          const activeLessons = course.lessons.filter((l) => l.isActive);
          const lecPhoto = getSafeMediaImageUrl(lec.photoUrl);
          const thumbUrl =
            getSafeMediaImageUrl(course.thumbnailUrl) ||
            (activeLessons[0] ? getYouTubeThumbnailUrl(activeLessons[0].youtubeUrl) : null);
          const hasFullAccess = hasLecturerItemAccess(course.id);
          const isExpanded = expandedCourseId === course.id;
          const individualSum = computeSingleLessonsTotal(activeLessons);
          const savings = Math.max(0, individualSum - course.packagePrice);

          return (
            <div
              key={course.id}
              className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden flex flex-col justify-between"
            >
              <div>
                {thumbUrl && (
                  <div className="aspect-[16/7] w-full bg-slate-900 relative overflow-hidden">
                    <img
                      src={thumbUrl}
                      alt={course.title}
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-linear-to-t from-slate-950/75 via-transparent to-transparent" />
                    <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between gap-2 text-white">
                      <span className="px-2.5 py-1 rounded-md bg-amber-400 text-slate-950 text-[11px] font-black">
                        පාඩම් {activeLessons.length}ක්
                      </span>
                      {hasFullAccess && (
                        <span className="px-2.5 py-1 rounded-md bg-emerald-500 text-white text-[11px] font-black flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>සම්පූර්ණයෙන් විවෘතයි</span>
                        </span>
                      )}
                    </div>
                  </div>
                )}

                <div className="p-5 space-y-4">
                  {/* Lecturer Identity Row (Photo + Full Name) */}
                  <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
                    {lecPhoto ? (
                      <img
                        src={lecPhoto}
                        alt={lec.fullName}
                        loading="lazy"
                        className="w-12 h-12 rounded-xl object-cover border border-slate-200 shrink-0"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-xl bg-[#092B63] text-amber-300 font-black text-sm flex items-center justify-center shrink-0">
                        {getNameInitials(lec.fullName)}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="text-[11px] font-bold text-slate-500 uppercase">පාඨමාලා ගුරුවරයා</div>
                      <div className="text-sm font-black text-[#092B63] truncate">{lec.fullName}</div>
                      {lec.bio && (
                        <div className="text-[11px] text-slate-600 line-clamp-1">{lec.bio}</div>
                      )}
                    </div>
                  </div>

                  {/* Course Details */}
                  <div className="space-y-1">
                    <h3 className="text-base font-black text-slate-900">{course.title}</h3>
                    {course.koreanTitle && (
                      <p className="text-xs font-bold text-indigo-700">{course.koreanTitle}</p>
                    )}
                    <p className="text-xs text-slate-600 leading-relaxed">{course.descriptionSinhala}</p>
                  </div>

                  {/* Pricing Box */}
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-[11px] font-bold text-slate-500">සම්පූර්ණ පාඨමාලා පැකේජය</div>
                      <div className="text-xl font-black text-[#092B63] tabular-nums">
                        {formatLkrCurrency(course.packagePrice)}
                      </div>
                      {savings > 0 && course.allowSingleLessonPurchase && (
                        <div className="text-[10px] font-bold text-emerald-700">
                          තනි පාඩම් වලට වඩා {formatLkrCurrency(savings)} ක් ඉතිරි වේ!
                        </div>
                      )}
                    </div>

                    {!hasFullAccess && (
                      <button
                        type="button"
                        onClick={() =>
                          openCheckout({
                            course,
                            lecturer: lec,
                            scope: 'full_package',
                          })
                        }
                        className="px-4 py-2.5 rounded-xl bg-[#092B63] hover:bg-[#164B9B] text-white text-xs font-black flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <CreditCard className="w-4 h-4 text-amber-300" />
                        <span>සම්පූර්ණ පැකේජය මිලදී ගන්න</span>
                      </button>
                    )}
                  </div>

                  {/* Lessons Toggle */}
                  <div>
                    <button
                      type="button"
                      onClick={() => setExpandedCourseId(isExpanded ? null : course.id)}
                      className="w-full py-2 px-3 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#092B63] text-xs font-black flex items-center justify-between cursor-pointer transition-colors"
                    >
                      <span className="flex items-center gap-1.5">
                        <BookOpen className="w-4 h-4" />
                        <span>
                          පාඩම් ලැයිස්තුව ({activeLessons.length}) — {course.allowSingleLessonPurchase ? 'තනි පාඩම් මිලදී ගැනීමද ඇත' : 'පාඩම් බලන්න'}
                        </span>
                      </span>
                      <span>{isExpanded ? 'සඟවන්න ▲' : 'පෙන්වන්න ▼'}</span>
                    </button>

                    {isExpanded && (
                      <div className="mt-3 space-y-2">
                        {activeLessons.map((lesson) => {
                          const hasLessonAccess =
                            hasFullAccess ||
                            Boolean(lesson.isFreePreview) ||
                            hasLecturerItemAccess(course.id, lesson.id);
                          const embedUrl = getSafeYouTubeEmbedUrl(lesson.youtubeUrl);

                          return (
                            <div
                              key={lesson.id}
                              className="p-3 rounded-xl border border-slate-200 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs"
                            >
                              <div className="min-w-0 space-y-0.5">
                                <div className="font-bold text-slate-900 flex flex-wrap items-center gap-1.5">
                                  <span className="px-1.5 py-0.5 rounded bg-slate-100 text-[#092B63] font-black text-[10px] tabular-nums">
                                    #{String(lesson.lessonNumber).padStart(2, '0')}
                                  </span>
                                  <span>{lesson.title}</span>
                                  {lesson.isFreePreview && (
                                    <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-black">
                                      නොමිලේ පෙරදසුන
                                    </span>
                                  )}
                                </div>
                                {lesson.description && (
                                  <p className="text-[11px] text-slate-500">{lesson.description}</p>
                                )}
                                <div className="text-[11px] text-slate-500 flex items-center gap-2">
                                  {lesson.durationText && (
                                    <span className="inline-flex items-center gap-1">
                                      <Clock className="w-3 h-3" />
                                      {lesson.durationText}
                                    </span>
                                  )}
                                  {course.allowSingleLessonPurchase && !hasLessonAccess && (
                                    <span className="font-black text-[#092B63]">
                                      තනි පාඩම: {formatLkrCurrency(lesson.price)}
                                    </span>
                                  )}
                                </div>
                              </div>

                              <div className="flex items-center gap-2 shrink-0">
                                {hasLessonAccess ? (
                                  <button
                                    type="button"
                                    disabled={!embedUrl}
                                    onClick={() =>
                                      embedUrl &&
                                      setPlayingVideo({
                                        title: `${course.title} — ${lesson.title}`,
                                        embedUrl,
                                      })
                                    }
                                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold flex items-center gap-1 cursor-pointer"
                                  >
                                    <PlayCircle className="w-3.5 h-3.5" />
                                    <span>නරඹන්න</span>
                                  </button>
                                ) : course.allowSingleLessonPurchase && lesson.price > 0 ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      openCheckout({
                                        course,
                                        lecturer: lec,
                                        lesson,
                                        scope: 'single_lesson',
                                      })
                                    }
                                    className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-black flex items-center gap-1 cursor-pointer"
                                  >
                                    <Video className="w-3.5 h-3.5" />
                                    <span>මිලදී ගන්න ({formatLkrCurrency(lesson.price)})</span>
                                  </button>
                                ) : (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500">
                                    <Lock className="w-3.5 h-3.5" />
                                    <span>පැකේජය සමඟ විවෘත වේ</span>
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Checkout Modal for Course Package or Individual Lesson */}
      {checkoutTarget && (() => {
        const isSingle = checkoutTarget.scope === 'single_lesson' && checkoutTarget.lesson;
        const rawPhInput = isSingle
          ? checkoutTarget.lesson?.payhereCode || checkoutTarget.lesson?.payhereUrl || ''
          : checkoutTarget.course.payhereCode || checkoutTarget.course.payhereUrl || '';
        const parsedPh = rawPhInput ? parsePayHereLinkOrCode(rawPhInput) : null;
        const checkoutPrice = isSingle
          ? Number(checkoutTarget.lesson?.price || 0)
          : Number(checkoutTarget.course.packagePrice || 0);

        return (
          <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
            <div className="relative w-full max-w-lg bg-white rounded-3xl border border-slate-200 shadow-2xl overflow-hidden my-6">
              <div className="bg-[#092B63] text-white p-4 sm:p-5 flex items-center justify-between gap-2">
                <div>
                  <div className="text-[11px] font-bold text-amber-300 uppercase">
                    {isSingle ? 'Single Lesson Checkout' : 'Full Course Package Checkout'}
                  </div>
                  <h3 className="text-base font-black">
                    {isSingle
                      ? `${checkoutTarget.course.title} · ${checkoutTarget.lesson?.title}`
                      : checkoutTarget.course.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setCheckoutTarget(null)}
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleConfirmPurchase} className="p-5 space-y-4 text-xs">
                <div className="p-3.5 rounded-2xl bg-blue-50 border border-blue-200 flex items-center justify-between">
                  <div>
                    <div className="text-[11px] text-slate-600">ගුරුවරයා: <strong>{checkoutTarget.lecturer.fullName}</strong></div>
                    <div className="text-lg font-black text-[#092B63] tabular-nums">
                      ගෙවිය යුතු මුදල: {formatLkrCurrency(checkoutPrice)}
                    </div>
                  </div>
                  <ShieldCheck className="w-6 h-6 text-emerald-600 shrink-0" />
                </div>

                {/* Payment Method Switcher */}
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    disabled={!parsedPh?.valid || !parsedPh?.normalizedUrl}
                    onClick={() => setPayMethod('payhere')}
                    className={`py-2 px-2 rounded-xl border font-bold text-[11px] flex flex-col items-center gap-1 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                      payMethod === 'payhere'
                        ? 'bg-[#092B63] text-white border-[#092B63]'
                        : 'bg-white text-slate-700 border-slate-200'
                    }`}
                  >
                    <CreditCard className="w-4 h-4" />
                    <span>PayHere Link</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPayMethod('bank')}
                    className={`py-2 px-2 rounded-xl border font-bold text-[11px] flex flex-col items-center gap-1 cursor-pointer ${
                      payMethod === 'bank'
                        ? 'bg-[#092B63] text-white border-[#092B63]'
                        : 'bg-white text-slate-700 border-slate-200'
                    }`}
                  >
                    <Building className="w-4 h-4" />
                    <span>Bank Transfer</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPayMethod('qr')}
                    className={`py-2 px-2 rounded-xl border font-bold text-[11px] flex flex-col items-center gap-1 cursor-pointer ${
                      payMethod === 'qr'
                        ? 'bg-[#092B63] text-white border-[#092B63]'
                        : 'bg-white text-slate-700 border-slate-200'
                    }`}
                  >
                    <QrCode className="w-4 h-4" />
                    <span>LankaQR</span>
                  </button>
                </div>

                {payMethod === 'payhere' && parsedPh?.valid && parsedPh?.normalizedUrl && (
                  <div className="p-3.5 rounded-2xl bg-indigo-50 border border-indigo-200 space-y-2.5">
                    <div className="font-black text-indigo-950 flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-amber-600" />
                      <span>PayHere Link / Code ගෙවීම ({parsedPh.payId || 'Online Checkout'})</span>
                    </div>
                    <p className="text-[11px] text-indigo-900 leading-relaxed">
                      1. පහත "PayHere වෙත යන්න" බොත්තම ඔබා ගෙවීම සිදු කරන්න. 2. ඉන්පසු ඔබගේ විස්තර සහ PayHere Payment ID ඇතුළත් කර Admin අනුමැතිය සඳහා යොමු කරන්න. Admin තහවුරු කිරීමෙන් පසු වීඩියෝ විවෘත වේ! (PayHere {lecturerPayoutSettings.payhereFeePercent}% ගාස්තුව අදාළ වේ.)
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        openSafeExternalLink(parsedPh.normalizedUrl);
                        setPayhereOpenedUrl(parsedPh.normalizedUrl);
                      }}
                      className="w-full py-2.5 px-3 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white font-black flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <ExternalLink className="w-4 h-4" />
                      <span>PayHere වෙත යන්න (Pay {formatLkrCurrency(checkoutPrice)})</span>
                    </button>
                    {payhereOpenedUrl && (
                      <div className="text-[11px] font-bold text-emerald-700">
                        PayHere පිටුව විවෘත කෙරුණි. ගෙවීමෙන් පසු Payment ID ඇතුළත් කර පහත බොත්තම ඔබා Admin වෙත යොමු කරන්න.
                      </div>
                    )}
                  </div>
                )}

                {payMethod === 'bank' && activeBanks.length > 0 && (
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                    <div className="font-bold text-slate-800">බැංකු ගිණුම් විස්තර:</div>
                    {activeBanks.slice(0, 2).map((b) => (
                      <div key={b.id} className="text-[11px] text-slate-700">
                        <strong>{b.bankName}</strong> ({b.branch}) · {b.accountName} ·{' '}
                        <span className="font-mono font-bold">{b.accountNumber}</span>
                      </div>
                    ))}
                  </div>
                )}

                {payMethod === 'qr' && activeQrs.length > 0 && (
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-center space-y-2">
                    <div className="font-bold text-slate-800">{activeQrs[0].title}</div>
                    {getSafeMediaImageUrl(activeQrs[0].qrCodeUrl) && (
                      <img
                        src={getSafeMediaImageUrl(activeQrs[0].qrCodeUrl)!}
                        alt={activeQrs[0].title}
                        className="w-36 h-36 mx-auto rounded-xl border border-slate-200 object-contain bg-white"
                      />
                    )}
                  </div>
                )}

                {checkoutError && (
                  <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-bold">
                    {checkoutError}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">සම්පූර්ණ නම *</label>
                    <input
                      type="text"
                      required
                      value={studentName}
                      onChange={(e) => setStudentName(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">WhatsApp අංකය *</label>
                    <input
                      type="text"
                      required
                      value={studentWhatsapp}
                      onChange={(e) => setStudentWhatsapp(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Email ලිපිනය *</label>
                    <input
                      type="email"
                      required
                      value={studentEmail}
                      onChange={(e) => setStudentEmail(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      {payMethod === 'payhere' ? 'PayHere Reference (විකල්ප)' : 'Transaction / Slip Ref *'}
                    </label>
                    <input
                      type="text"
                      value={txId}
                      onChange={(e) => setTxId(e.target.value)}
                      placeholder={payMethod === 'payhere' ? '3200...' : 'Receipt No'}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
                    />
                  </div>
                </div>

                {(payMethod === 'bank' || payMethod === 'qr') && (
                  <label className="flex items-center gap-2 p-2.5 rounded-xl border border-dashed border-slate-300 bg-slate-50 cursor-pointer">
                    <Upload className="w-4 h-4 text-[#092B63]" />
                    <span className="font-bold text-slate-700 truncate">
                      {slipFile ? slipFile.name : 'ගෙවීම් රිසිට්පත (Slip Image) තෝරන්න'}
                    </span>
                    <input
                      type="file"
                      accept="image/*,.pdf"
                      className="hidden"
                      onChange={(e) => setSlipFile(e.target.files?.[0] || null)}
                    />
                  </label>
                )}

                <button
                  type="submit"
                  disabled={checkoutBusy}
                  className="w-full py-3 rounded-xl bg-[#092B63] hover:bg-[#164B9B] disabled:opacity-60 text-white font-black text-sm cursor-pointer transition-colors"
                >
                  {checkoutBusy
                    ? 'සැකසෙමින් පවතී...'
                    : payMethod === 'payhere'
                    ? 'PayHere ගෙවීම් විස්තර Admin වෙත යොමු කරන්න'
                    : 'බැංකු / QR ගෙවීම Admin වෙත යොමු කරන්න'}
                </button>
              </form>
            </div>
          </div>
        );
      })()}

      {/* Embedded YouTube Player Modal */}
      {playingVideo && (
        <div className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-4xl bg-slate-900 rounded-2xl overflow-hidden border border-white/15 shadow-2xl">
            <div className="px-4 py-3 flex items-center justify-between border-b border-white/10 text-white">
              <span className="text-sm font-black truncate">{playingVideo.title}</span>
              <button
                type="button"
                onClick={() => setPlayingVideo(null)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="aspect-video w-full bg-black">
              <iframe
                src={playingVideo.embedUrl}
                title={playingVideo.title}
                className="w-full h-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
