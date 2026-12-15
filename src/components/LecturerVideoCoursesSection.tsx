import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  LecturerCoursePackage,
  LecturerLessonItem,
  LecturerProfile,
  LecturerPurchaseScope,
} from '../types';
import {
  computeSingleLessonsTotal,
  formatLkrCurrency,
  formatValidityShortLabel,
  formatValiditySinhalaLabel,
  getNameInitials,
  getSafeMediaImageUrl,
  getSafeYouTubeEmbedUrl,
  getYouTubeThumbnailUrl,
  resolveEffectiveValidityDays,
} from '../utils/lecturerUtils';
import { parsePayHereLinkOrCode } from '../utils/payhereUtils';
import { openSafeExternalLink } from '../utils/imageUtils';
import {
  ArrowLeft,
  Award,
  BookOpen,
  Building,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock,
  CreditCard,
  ExternalLink,
  FileText,
  Filter,
  GraduationCap,
  Layers,
  Lock,
  PlayCircle,
  QrCode,
  Search,
  ShieldCheck,
  Sparkles,
  Upload,
  Video,
  Wallet,
  X,
} from 'lucide-react';

interface LecturerVideoCoursesSectionProps {
  variant?: 'home' | 'full';
}

type MarketplaceViewMode = 'teachers' | 'teacher_profile' | 'course_detail';

interface CheckoutTarget {
  lecturer: LecturerProfile;
  course?: LecturerCoursePackage;
  lesson?: LecturerLessonItem;
  scope: LecturerPurchaseScope;
}

const CARD_BACKGROUNDS = [
  'bg-gradient-to-br from-amber-100 via-amber-50 to-orange-100',
  'bg-gradient-to-br from-rose-100 via-rose-50 to-pink-100',
  'bg-gradient-to-br from-indigo-100 via-blue-50 to-sky-100',
  'bg-gradient-to-br from-emerald-100 via-teal-50 to-cyan-100',
  'bg-gradient-to-br from-violet-100 via-purple-50 to-fuchsia-100',
  'bg-gradient-to-br from-sky-100 via-cyan-50 to-blue-100',
];

export const LecturerVideoCoursesSection: React.FC<LecturerVideoCoursesSectionProps> = ({
  variant = 'home',
}) => {
  const {
    lecturers,
    lecturerCourses,
    lecturerSales,
    lecturerPayoutSettings,
    currentUser,
    bankAccounts,
    paymentQrMethods,
    paymentMethodsVisibility,
    hasLecturerItemAccess,
    getLecturerItemAccessStatus,
    submitLecturerCourseOrder,
    recordStudyActivity,
  } = useApp();

  const [viewMode, setViewMode] = useState<MarketplaceViewMode>('teachers');
  const [selectedLecturerId, setSelectedLecturerId] = useState<string | null>(null);
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null);
  const [profileTab, setProfileTab] = useState<'classes' | 'study_packs' | 'all'>('all');

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedYearFilter, setSelectedYearFilter] = useState('all');
  const [selectedSubjectFilter, setSelectedSubjectFilter] = useState('all');

  const [activeLessonId, setActiveLessonId] = useState<string | null>(null);
  const playerStageRef = useRef<HTMLDivElement | null>(null);
  const sectionTopRef = useRef<HTMLDivElement | null>(null);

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

  const activeLecturers = useMemo(
    () => lecturers.filter((l) => l.isActive && l.approvalStatus === 'approved'),
    [lecturers]
  );

  const activeLecturerMap = useMemo(() => {
    const map = new Map<string, LecturerProfile>();
    for (const l of activeLecturers) {
      map.set(l.id, l);
    }
    return map;
  }, [activeLecturers]);

  const activeCourses = useMemo(
    () => lecturerCourses.filter((c) => c.isActive && activeLecturerMap.has(c.lecturerId)),
    [activeLecturerMap, lecturerCourses]
  );

  const coursesByLecturer = useMemo(() => {
    const map = new Map<string, LecturerCoursePackage[]>();
    for (const c of activeCourses) {
      const list = map.get(c.lecturerId) || [];
      list.push(c);
      map.set(c.lecturerId, list);
    }
    return map;
  }, [activeCourses]);

  const availableYears = useMemo(() => {
    const set = new Set<string>();
    for (const l of activeLecturers) {
      if (l.batchYear?.trim()) set.add(l.batchYear.trim());
    }
    for (const c of activeCourses) {
      if (c.batchYear?.trim()) set.add(c.batchYear.trim());
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [activeCourses, activeLecturers]);

  const availableSubjects = useMemo(() => {
    const set = new Set<string>();
    for (const l of activeLecturers) {
      if (l.subject?.trim()) set.add(l.subject.trim());
    }
    for (const c of activeCourses) {
      if (c.subject?.trim()) set.add(c.subject.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [activeCourses, activeLecturers]);

  const filteredLecturers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeLecturers.filter((lec) => {
      const lecCourses = coursesByLecturer.get(lec.id) || [];
      const matchesName =
        !q ||
        lec.fullName.toLowerCase().includes(q) ||
        (lec.qualification || '').toLowerCase().includes(q) ||
        (lec.subject || '').toLowerCase().includes(q) ||
        lecCourses.some((c) => c.title.toLowerCase().includes(q));

      const matchesYear =
        selectedYearFilter === 'all' ||
        (lec.batchYear || '').trim() === selectedYearFilter ||
        lecCourses.some((c) => (c.batchYear || '').trim() === selectedYearFilter);

      const matchesSubject =
        selectedSubjectFilter === 'all' ||
        (lec.subject || '').trim() === selectedSubjectFilter ||
        lecCourses.some((c) => (c.subject || '').trim() === selectedSubjectFilter);

      return matchesName && matchesYear && matchesSubject;
    });
  }, [activeLecturers, coursesByLecturer, searchQuery, selectedSubjectFilter, selectedYearFilter]);

  const selectedLecturer = useMemo(
    () => (selectedLecturerId ? activeLecturerMap.get(selectedLecturerId) || null : null),
    [activeLecturerMap, selectedLecturerId]
  );

  const selectedCourse = useMemo(
    () => (selectedCourseId ? activeCourses.find((c) => c.id === selectedCourseId) || null : null),
    [activeCourses, selectedCourseId]
  );

  useEffect(() => {
    if (viewMode === 'teacher_profile' && !selectedLecturer) {
      setViewMode('teachers');
      setSelectedLecturerId(null);
    }
    if (viewMode === 'course_detail' && (!selectedCourse || !activeLecturerMap.has(selectedCourse.lecturerId))) {
      setViewMode(selectedLecturer ? 'teacher_profile' : 'teachers');
      setSelectedCourseId(null);
    }
  }, [activeLecturerMap, selectedCourse, selectedLecturer, viewMode]);

  const activeBanks = useMemo(() => bankAccounts.filter((b) => b.isActive), [bankAccounts]);
  const activeQrs = useMemo(() => paymentQrMethods.filter((q) => q.isActive), [paymentQrMethods]);

  const pendingSaleSet = useMemo(() => {
    const set = new Set<string>();
    if (!currentUser || currentUser.role === 'guest') return set;
    for (const s of lecturerSales) {
      if (s.status !== 'pending') continue;
      if (s.studentUserId && s.studentUserId !== currentUser.id) continue;
      if (s.purchaseScope === 'year_package') set.add(`year:${s.lecturerId}`);
      if (s.purchaseScope === 'full_package' && s.courseId) set.add(`course:${s.courseId}`);
      if (s.purchaseScope === 'single_lesson' && s.lessonId) set.add(`lesson:${s.lessonId}`);
    }
    return set;
  }, [currentUser, lecturerSales]);

  const scrollToTopOfSection = () => {
    sectionTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const openTeacherProfile = (lec: LecturerProfile) => {
    const lecCourses = coursesByLecturer.get(lec.id) || [];
    const hasClasses = lecCourses.some((c) => c.courseType === 'class');
    const hasPacks = lecCourses.some((c) => c.courseType !== 'class');
    setSelectedLecturerId(lec.id);
    setSelectedCourseId(null);
    setActiveLessonId(null);
    if (hasClasses && !hasPacks) {
      setProfileTab('classes');
    } else if (hasPacks && !hasClasses) {
      setProfileTab('study_packs');
    } else if (hasClasses && hasPacks) {
      setProfileTab('classes');
    } else {
      setProfileTab('all');
    }
    setViewMode('teacher_profile');
    scrollToTopOfSection();
  };

  const openCourseDetail = (course: LecturerCoursePackage) => {
    setSelectedLecturerId(course.lecturerId);
    setSelectedCourseId(course.id);
    const activeLessons = course.lessons.filter((l) => l.isActive);
    const firstUnlocked =
      activeLessons.find(
        (l) => l.isFreePreview || hasLecturerItemAccess(course.id, l.id, course.lecturerId)
      ) || null;
    setActiveLessonId(firstUnlocked?.id || null);
    setViewMode('course_detail');
    scrollToTopOfSection();
  };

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
      target.scope === 'year_package'
        ? target.lecturer.fullYearPackagePayhereCode || target.lecturer.fullYearPackagePayhereUrl || ''
        : target.scope === 'single_lesson'
        ? target.lesson?.payhereCode || target.lesson?.payhereUrl || ''
        : target.course?.payhereCode || target.course?.payhereUrl || '';
    if (rawPh && paymentMethodsVisibility.payhere) {
      setPayMethod('payhere');
    } else if (paymentMethodsVisibility.bank) {
      setPayMethod('bank');
    } else if (paymentMethodsVisibility.qr) {
      setPayMethod('qr');
    } else {
      setPayMethod('payhere');
    }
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
      lecturerId: checkoutTarget.lecturer.id,
      courseId: checkoutTarget.course?.id,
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

  if (activeLecturers.length === 0) {
    if (variant === 'home') return null;
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-2">
        <GraduationCap className="w-8 h-8 text-[#092B63] mx-auto" />
        <h3 className="text-base font-black text-slate-900">
          ගුරුවරුන්ගේ වීඩියෝ පාඨමාලා අංශය
        </h3>
        <p className="text-xs text-slate-500 max-w-md mx-auto">
          ලියාපදිංචි වී Admin විසින් අනුමත කළ ගුරුවරුන් සහ ඔවුන්ගේ පාඨමාලා මෙහි දිස්වනු ඇත.
        </p>
      </div>
    );
  }

  return (
    <div ref={sectionTopRef} className="space-y-6">
      {/* ==================== STAGE 1: TEACHERS DIRECTORY ==================== */}
      {viewMode === 'teachers' && (
        <div className="space-y-6">
          {/* EPS Sri Lanka Academy Hero Banner */}
          <div className="relative overflow-hidden rounded-3xl bg-linear-to-r from-[#092B63] via-[#123D85] to-[#0B1E42] text-white border border-blue-900/60 shadow-lg">
            <div className="absolute -right-12 -top-16 w-72 h-72 rounded-full bg-amber-400/15 blur-2xl pointer-events-none" />
            <div className="absolute right-10 bottom-0 w-44 h-44 rounded-full bg-blue-400/10 blur-xl pointer-events-none" />

            <div className="relative z-10 p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="space-y-2.5 max-w-2xl">
                <div className="inline-flex items-center gap-2 text-amber-300 text-xs font-extrabold uppercase tracking-wider">
                  <GraduationCap className="w-4 h-4" />
                  <span>EPS Sri Lanka · ප්‍රවීණ ගුරු මණ්ඩලය</span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-black tracking-tight leading-tight">
                  දක්ෂ ගුරුවරුන්ගෙන් EPS-TOPIK වීඩියෝ පාඨමාලා හදාරන්න
                </h2>
                <p className="text-xs sm:text-sm text-blue-100 leading-relaxed">
                  ඔබ කැමති ගුරුවරයා තෝරා සම්පූර්ණ වසරේ පැකේජ, පන්ති (Classes), Study Packs හෝ ඔබට අවශ්‍ය තනි පාඩම් පමණක් වුවද මිලදී ගෙන නැරඹිය හැක.
                </p>
                <div className="pt-1 flex flex-wrap items-center gap-4 text-xs font-bold text-blue-100 tabular-nums">
                  <span>ලියාපදිංචි ගුරුවරුන් {activeLecturers.length}</span>
                  <span aria-hidden="true">·</span>
                  <span>සක්‍රිය පාඨමාලා {activeCourses.length}</span>
                </div>
              </div>

              {/* Dynamic Registered Teacher Portrait Strip */}
              <div className="flex items-center -space-x-3 shrink-0 self-start lg:self-center">
                {activeLecturers.slice(0, 5).map((lec) => {
                  const photo = getSafeMediaImageUrl(lec.photoUrl);
                  return photo ? (
                    <img
                      key={lec.id}
                      src={photo}
                      alt={lec.fullName}
                      className="w-12 h-12 sm:w-14 sm:h-14 rounded-full object-cover border-2 border-amber-300 bg-white shadow-md"
                    />
                  ) : (
                    <div
                      key={lec.id}
                      className="w-12 h-12 sm:w-14 sm:h-14 rounded-full border-2 border-amber-300 bg-amber-400 text-[#092B63] font-black text-xs flex items-center justify-center shadow-md"
                    >
                      {getNameInitials(lec.fullName)}
                    </div>
                  );
                })}
                {activeLecturers.length > 5 && (
                  <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full border-2 border-white/40 bg-white/15 text-white font-black text-xs flex items-center justify-center backdrop-blur-xs">
                    +{activeLecturers.length - 5}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Filter Sidebar + Teachers Grid */}
          <div className="flex flex-col lg:flex-row gap-6 items-start">
            {/* Left Filter Sidebar */}
            <aside className="w-full lg:w-64 shrink-0 bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4 shadow-xs">
              <div className="space-y-2">
                <label className="block text-xs font-black text-slate-800">
                  Search Teacher
                </label>
                <div className="flex items-center">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Type teacher name..."
                    className="w-full px-3 py-2 rounded-l-xl border border-r-0 border-slate-300 text-xs focus:outline-none focus:border-[#092B63]"
                  />
                  <span className="px-3 py-2 rounded-r-xl bg-[#092B63] text-white border border-[#092B63] flex items-center justify-center">
                    <Search className="w-4 h-4" />
                  </span>
                </div>
              </div>

              <div className="space-y-2.5 pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-slate-800 flex items-center gap-1.5">
                    <Filter className="w-3.5 h-3.5 text-[#092B63]" />
                    <span>Filters</span>
                  </span>
                  {(searchQuery || selectedYearFilter !== 'all' || selectedSubjectFilter !== 'all') && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setSelectedYearFilter('all');
                        setSelectedSubjectFilter('all');
                      }}
                      className="text-[11px] font-bold text-blue-700 hover:underline cursor-pointer"
                    >
                      Reset
                    </button>
                  )}
                </div>

                <select
                  value={selectedYearFilter}
                  onChange={(e) => setSelectedYearFilter(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 focus:outline-none focus:border-[#092B63]"
                >
                  <option value="all">By Exam Year (All)</option>
                  {availableYears.map((yr) => (
                    <option key={yr} value={yr}>
                      {yr}
                    </option>
                  ))}
                </select>

                <select
                  value={selectedSubjectFilter}
                  onChange={(e) => setSelectedSubjectFilter(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 focus:outline-none focus:border-[#092B63]"
                >
                  <option value="all">By Subject (All)</option>
                  {availableSubjects.map((subj) => (
                    <option key={subj} value={subj}>
                      {subj}
                    </option>
                  ))}
                </select>
              </div>
            </aside>

            {/* Right Teacher Cards Grid */}
            <div className="flex-1 w-full">
              {filteredLecturers.length === 0 ? (
                <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center space-y-2">
                  <p className="text-sm font-black text-slate-800">
                    ඔබ සෙවූ ගුරුවරයා හමු නොවීය
                  </p>
                  <p className="text-xs text-slate-500">
                    වෙනත් නමක් හෝ Filter විකල්පයක් උත්සාහ කර බලන්න.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                  {filteredLecturers.map((lec, idx) => {
                    const photo = getSafeMediaImageUrl(lec.photoUrl);
                    const lecCourses = coursesByLecturer.get(lec.id) || [];
                    const bgClass = CARD_BACKGROUNDS[idx % CARD_BACKGROUNDS.length];
                    const yearAccess = getLecturerItemAccessStatus('', undefined, lec.id);

                    return (
                      <div
                        key={lec.id}
                        className="bg-white rounded-2xl border border-slate-200 shadow-xs hover:shadow-md transition-shadow overflow-hidden flex flex-col justify-between"
                      >
                        <div>
                          {/* Pastel Portrait Stage */}
                          <div className={`relative h-48 ${bgClass} flex items-end justify-center pt-4 px-4 overflow-hidden`}>
                            {photo ? (
                              <img
                                src={photo}
                                alt={lec.fullName}
                                loading="lazy"
                                className="h-44 w-44 object-cover object-top rounded-t-2xl shadow-sm border-2 border-white/80"
                              />
                            ) : (
                              <div className="w-28 h-28 mb-6 rounded-2xl bg-[#092B63] text-amber-300 font-black text-2xl flex items-center justify-center shadow-md">
                                {getNameInitials(lec.fullName)}
                              </div>
                            )}

                            {yearAccess.hasAccess && yearAccess.scope === 'year_package' && (
                              <span className="absolute top-3 right-3 px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-black shadow-xs">
                                Year Pack Active
                              </span>
                            )}
                          </div>

                          <div className="p-4 space-y-1.5">
                            <h3 className="text-base font-black text-slate-900 truncate">
                              {lec.fullName}
                            </h3>
                            <p className="text-xs font-semibold text-slate-600 truncate">
                              {lec.subject || lec.qualification || 'EPS-TOPIK Korean'}
                            </p>
                            <div className="text-[11px] font-bold text-slate-500 flex flex-wrap items-center gap-1.5 pt-0.5 tabular-nums">
                              <span>පාඨමාලා {lecCourses.length}</span>
                              {lec.batchYear && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>{lec.batchYear}</span>
                                </>
                              )}
                              {lec.fullYearPackageEnabled && Number(lec.fullYearPackagePrice || 0) > 0 && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="text-indigo-700">
                                    Year Pack {formatLkrCurrency(lec.fullYearPackagePrice || 0)}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="px-4 pb-4">
                          <button
                            type="button"
                            onClick={() => openTeacherProfile(lec)}
                            className="w-full py-2.5 px-4 rounded-xl bg-[#1D4ED8] hover:bg-[#092B63] text-white text-xs font-black tracking-wide uppercase transition-colors cursor-pointer"
                          >
                            පාඨමාලා බලන්න · SEE CLASSES
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== STAGE 2: TEACHER PROFILE PAGE ==================== */}
      {viewMode === 'teacher_profile' && selectedLecturer && (() => {
        const lec = selectedLecturer;
        const lecPhoto = getSafeMediaImageUrl(lec.photoUrl);
        const coverUrl = getSafeMediaImageUrl(lec.coverBannerUrl);
        const lecCourses = coursesByLecturer.get(lec.id) || [];
        const classCourses = lecCourses.filter((c) => c.courseType === 'class');
        const studyPackCourses = lecCourses.filter((c) => c.courseType !== 'class');
        const displayedCourses =
          profileTab === 'classes'
            ? classCourses
            : profileTab === 'study_packs'
            ? studyPackCourses
            : lecCourses;

        const yearPackStatus = getLecturerItemAccessStatus('', undefined, lec.id);
        const isYearPackActive = yearPackStatus.hasAccess && yearPackStatus.scope === 'year_package';
        const isYearPackPending = pendingSaleSet.has(`year:${lec.id}`);

        return (
          <div className="space-y-5">
            {/* Breadcrumb Back Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setViewMode('teachers')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-black text-[#092B63] cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>සියලුම ගුරුවරුන් (All Teachers)</span>
              </button>
              <div className="text-xs font-bold text-slate-500 flex items-center gap-1.5">
                <span>Teachers</span>
                <ChevronRight className="w-3.5 h-3.5" />
                <span className="text-[#092B63] font-black">{lec.fullName}</span>
              </div>
            </div>

            {/* Teacher Cover Hero Banner */}
            <div className="relative rounded-2xl overflow-hidden border border-slate-200 bg-linear-to-r from-[#092B63] via-[#123E8A] to-slate-900 text-white min-h-[180px] sm:min-h-[210px] flex items-center">
              {coverUrl && (
                <img
                  src={coverUrl}
                  alt={`${lec.fullName} cover`}
                  className="absolute inset-0 w-full h-full object-cover opacity-35"
                />
              )}
              <div className="absolute inset-0 bg-linear-to-r from-[#092B63]/95 via-[#092B63]/75 to-transparent" />

              <div className="relative z-10 w-full p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5">
                <div className="space-y-2 max-w-2xl">
                  <div className="inline-flex items-center gap-1.5 text-amber-300 text-xs font-extrabold uppercase tracking-wider">
                    <Award className="w-4 h-4" />
                    <span>EPS Sri Lanka · Verified Lecturer</span>
                    {lec.batchYear && <span>· {lec.batchYear}</span>}
                  </div>
                  <h2 className="text-2xl sm:text-4xl font-black tracking-tight">
                    {lec.subject || 'EPS-TOPIK Korean'}
                  </h2>
                  <p className="text-xs sm:text-sm text-blue-100">
                    {lec.fullName}
                    {lec.qualification ? ` — ${lec.qualification}` : ''}
                  </p>
                </div>

                {lecPhoto && (
                  <img
                    src={lecPhoto}
                    alt={lec.fullName}
                    className="hidden sm:block w-28 h-28 md:w-36 md:h-36 rounded-2xl object-cover border-2 border-amber-300/80 shadow-xl shrink-0"
                  />
                )}
              </div>
            </div>

            {/* Left Profile Card + Right Course Tabs */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left Sticky Profile Card */}
              <div className="lg:col-span-4 xl:col-span-3 space-y-4 lg:sticky lg:top-20">
                <div className="bg-white rounded-2xl border border-slate-200 p-5 text-center space-y-3 shadow-xs">
                  {lecPhoto ? (
                    <img
                      src={lecPhoto}
                      alt={lec.fullName}
                      className="w-28 h-28 mx-auto rounded-full object-cover border-4 border-blue-50 shadow-sm"
                    />
                  ) : (
                    <div className="w-28 h-28 mx-auto rounded-full bg-[#092B63] text-amber-300 font-black text-2xl flex items-center justify-center">
                      {getNameInitials(lec.fullName)}
                    </div>
                  )}

                  <div>
                    <h3 className="text-lg font-black text-slate-900">{lec.fullName}</h3>
                    {lec.qualification && (
                      <p className="text-xs font-semibold text-slate-600 mt-0.5">{lec.qualification}</p>
                    )}
                    {(lec.subject || lec.batchYear) && (
                      <p className="text-[11px] font-bold text-[#092B63] mt-1">
                        {[lec.subject, lec.batchYear].filter(Boolean).join(' · ')}
                      </p>
                    )}
                  </div>

                  {lec.bio && (
                    <p className="text-xs text-slate-600 leading-relaxed pt-2 border-t border-slate-100 text-left">
                      {lec.bio}
                    </p>
                  )}

                  <div className="pt-2 border-t border-slate-100 text-[11px] font-bold text-slate-500 flex items-center justify-center gap-2 tabular-nums">
                    <BookOpen className="w-3.5 h-3.5 text-[#092B63]" />
                    <span>සක්‍රිය පාඨමාලා {lecCourses.length}ක්</span>
                  </div>
                </div>

                {/* Teacher Complete Year Package Promo Card (if enabled by Admin) */}
                {lec.fullYearPackageEnabled && Number(lec.fullYearPackagePrice || 0) > 0 && (
                  <div className="rounded-2xl border border-indigo-200 bg-linear-to-br from-[#092B63] to-indigo-900 text-white p-5 space-y-3 shadow-md">
                    <div className="inline-flex items-center gap-1.5 text-amber-300 text-[11px] font-black uppercase tracking-wider">
                      <Layers className="w-3.5 h-3.5" />
                      <span>Complete Year Package</span>
                    </div>
                    <h4 className="text-sm font-black leading-snug">
                      {lec.fullYearPackageTitle || `${lec.batchYear || ''} සම්පූර්ණ වසරේ පැකේජය`}
                    </h4>
                    <p className="text-[11px] text-blue-100 leading-relaxed">
                      මෙම ගුරුවරයාගේ සියලුම පන්ති සහ Study Packs එකවර මෙම පැකේජයෙන් විවෘත කරගන්න.
                    </p>
                    <div className="pt-1 space-y-1 text-xs tabular-nums">
                      <div className="text-xl font-black text-amber-300">
                        {formatLkrCurrency(lec.fullYearPackagePrice || 0)}
                      </div>
                      <div className="text-[11px] text-blue-100 flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-amber-300" />
                        <span>{formatValiditySinhalaLabel(lec.fullYearPackageValidityDays)}</span>
                      </div>
                    </div>

                    {isYearPackActive ? (
                      <div className="p-2.5 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-xs font-black flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>
                          සක්‍රියයි{' '}
                          {yearPackStatus.daysRemaining !== null
                            ? `(තව දින ${yearPackStatus.daysRemaining}ක්)`
                            : '(Lifetime)'}
                        </span>
                      </div>
                    ) : isYearPackPending ? (
                      <div className="p-2.5 rounded-xl bg-amber-400/20 border border-amber-300/40 text-amber-200 text-xs font-black">
                        Admin අනුමැතිය පොරොත්තුවෙන් (Pending Approval)
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          openCheckout({
                            lecturer: lec,
                            scope: 'year_package',
                          })
                        }
                        className="w-full py-2.5 px-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs cursor-pointer transition-colors"
                      >
                        සම්පූර්ණ පැකේජය මිලදී ගන්න
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Right Tabs + Course Cards Grid */}
              <div className="lg:col-span-8 xl:col-span-9 space-y-4">
                <div className="border-b border-slate-200 flex items-center gap-6">
                  {(
                    [
                      { id: 'classes', label: `Classes (${classCourses.length})` },
                      { id: 'study_packs', label: `Study Packs (${studyPackCourses.length})` },
                      { id: 'all', label: `All Courses (${lecCourses.length})` },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setProfileTab(tab.id)}
                      className={`pb-3 text-sm font-black border-b-2 transition-colors cursor-pointer ${
                        profileTab === tab.id
                          ? 'border-[#1D4ED8] text-[#1D4ED8]'
                          : 'border-transparent text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {displayedCourses.length === 0 ? (
                  <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center space-y-2">
                    <Video className="w-8 h-8 text-slate-400 mx-auto" />
                    <p className="text-sm font-black text-slate-800">
                      මෙම අංශයේ පාඨමාලා තවමත් එක් කර නොමැත
                    </p>
                    <p className="text-xs text-slate-500">
                      ගුරුවරයාගේ අනෙකුත් Tabs පරීක්ෂා කරන්න හෝ ඉක්මනින් නැවත පරීක්ෂා කරන්න.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                    {displayedCourses.map((course) => {
                      const activeLessons = course.lessons.filter((l) => l.isActive);
                      const thumbUrl =
                        getSafeMediaImageUrl(course.thumbnailUrl) ||
                        (activeLessons[0] ? getYouTubeThumbnailUrl(activeLessons[0].youtubeUrl) : null);
                      const courseAccess = getLecturerItemAccessStatus(course.id, undefined, lec.id);
                      const isPending = pendingSaleSet.has(`course:${course.id}`);

                      return (
                        <div
                          key={course.id}
                          onClick={() => openCourseDetail(course)}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              openCourseDetail(course);
                            }
                          }}
                          className="bg-white rounded-2xl border border-slate-200 hover:border-[#1D4ED8]/60 hover:shadow-md transition-all overflow-hidden flex flex-col justify-between cursor-pointer text-left"
                        >
                          <div>
                            <div className="relative aspect-[16/9] bg-slate-100 flex items-center justify-center overflow-hidden">
                              {thumbUrl ? (
                                <img
                                  src={thumbUrl}
                                  alt={course.title}
                                  loading="lazy"
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <div className="flex flex-col items-center justify-center text-slate-300 gap-1">
                                  <GraduationCap className="w-12 h-12" />
                                </div>
                              )}
                              <span className="absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-md bg-blue-100/95 text-[#092B63] text-[10px] font-black shadow-xs">
                                {course.courseType === 'class' ? 'Class' : 'Study Pack'}
                              </span>
                              {courseAccess.hasAccess && (
                                <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-black flex items-center gap-1">
                                  <CheckCircle2 className="w-3 h-3" />
                                  <span>Active</span>
                                </span>
                              )}
                            </div>

                            <div className="p-4 space-y-2.5">
                              <div>
                                <h4 className="text-sm font-black text-slate-900 line-clamp-2">
                                  {course.title}
                                </h4>
                                {course.koreanTitle && (
                                  <p className="text-[11px] font-bold text-indigo-700 mt-0.5 truncate">
                                    {course.koreanTitle}
                                  </p>
                                )}
                              </div>

                              <div className="space-y-1.5 text-xs text-slate-600">
                                <div className="flex items-center gap-1.5 font-bold text-[#1D4ED8]">
                                  <PlayCircle className="w-3.5 h-3.5 shrink-0" />
                                  <span>{activeLessons.length} Lessons</span>
                                </div>
                                <div className="flex items-center gap-1.5">
                                  <BookOpen className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                  <span className="truncate">
                                    Subject: {course.subject || lec.subject || 'EPS-TOPIK Korean'}
                                  </span>
                                </div>
                                <div className="flex items-center gap-1.5 font-bold text-slate-800 tabular-nums">
                                  <Wallet className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                  <span>Fee: {formatLkrCurrency(course.packagePrice)}</span>
                                </div>
                                <div className="flex items-center gap-1.5">
                                  <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                  <span>Valid For: {formatValidityShortLabel(course.validityDays)}</span>
                                </div>
                              </div>
                            </div>
                          </div>

                          <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-[11px] font-black">
                            {courseAccess.hasAccess ? (
                              <span className="text-emerald-700">
                                විවෘතයි{' '}
                                {courseAccess.daysRemaining !== null
                                  ? `· තව දින ${courseAccess.daysRemaining}ක්`
                                  : '· Lifetime'}
                              </span>
                            ) : isPending ? (
                              <span className="text-amber-700">Admin අනුමැතිය පොරොත්තුවෙන්</span>
                            ) : (
                              <span className="text-[#092B63]">පාඩම් බලන්න සහ මිලදී ගන්න</span>
                            )}
                            <ChevronRight className="w-4 h-4 text-[#092B63]" />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* ==================== STAGE 3: COURSE / STUDY PACK DETAIL & LESSON PLAYER ==================== */}
      {viewMode === 'course_detail' && selectedCourse && (() => {
        const course = selectedCourse;
        const lec = activeLecturerMap.get(course.lecturerId);
        if (!lec) return null;

        const lecPhoto = getSafeMediaImageUrl(lec.photoUrl);
        const activeLessons = course.lessons.filter((l) => l.isActive);
        const courseAccess = getLecturerItemAccessStatus(course.id, undefined, lec.id);
        const isCoursePending = pendingSaleSet.has(`course:${course.id}`);
        const individualSum = computeSingleLessonsTotal(activeLessons);
        const savings = Math.max(0, individualSum - course.packagePrice);

        const activeLesson =
          (activeLessonId ? activeLessons.find((l) => l.id === activeLessonId) : null) || null;
        const activeLessonAccess = activeLesson
          ? getLecturerItemAccessStatus(course.id, activeLesson.id, lec.id)
          : null;
        const canWatchSelected = Boolean(
          activeLesson && (activeLesson.isFreePreview || activeLessonAccess?.hasAccess)
        );
        const selectedEmbedUrl =
          canWatchSelected && activeLesson ? getSafeYouTubeEmbedUrl(activeLesson.youtubeUrl) : null;
        const firstFreePreview = activeLessons.find((l) => l.isFreePreview) || null;
        const thumbUrl =
          getSafeMediaImageUrl(course.thumbnailUrl) ||
          (activeLessons[0] ? getYouTubeThumbnailUrl(activeLessons[0].youtubeUrl) : null);

        return (
          <div className="space-y-5">
            {/* Top Back Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setViewMode('teacher_profile')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-black text-[#092B63] cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>{lec.fullName}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('teachers')}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-600 cursor-pointer"
                >
                  <span>සියලුම ගුරුවරුන්</span>
                </button>
              </div>
              <div className="text-xs font-bold text-slate-500">
                {course.courseType === 'class' ? 'Class' : 'Study Pack'}
                {course.batchYear ? ` · ${course.batchYear}` : ''}
              </div>
            </div>

            {/* Deep Blue Course Header Banner */}
            <div className="rounded-2xl bg-[#092B63] text-white p-6 sm:p-8 shadow-md space-y-3">
              <div className="text-[11px] font-black text-amber-300 uppercase tracking-wider">
                EPS Sri Lanka · {course.courseType === 'class' ? 'Online Class' : 'Study Pack'}
                {course.subject ? ` · ${course.subject}` : ''}
              </div>
              <h2 className="text-2xl sm:text-3xl font-black tracking-tight">
                {course.title}
              </h2>
              {course.koreanTitle && (
                <p className="text-sm font-bold text-blue-100">{course.koreanTitle}</p>
              )}
              <div className="flex flex-wrap items-center gap-5 pt-1 text-xs font-bold text-blue-100 tabular-nums">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-amber-300" />
                  <span>Valid For: {formatValidityShortLabel(course.validityDays)}</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Wallet className="w-4 h-4 text-amber-300" />
                  <span>Fee: {formatLkrCurrency(course.packagePrice)}</span>
                </span>
                {courseAccess.hasAccess && (
                  <span className="inline-flex items-center gap-1.5 text-emerald-300">
                    <ShieldCheck className="w-4 h-4" />
                    <span>
                      Unlocked
                      {courseAccess.daysRemaining !== null
                        ? ` (${courseAccess.daysRemaining} Days Left)`
                        : ' (Lifetime)'}
                    </span>
                  </span>
                )}
              </div>
            </div>

            {/* 2-Column Interactive Player Stage + Sticky Purchase Sidebar */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left Video Stage & Description */}
              <div className="lg:col-span-8 space-y-4">
                <div
                  ref={playerStageRef}
                  className="bg-slate-950 rounded-2xl overflow-hidden border border-slate-200 shadow-sm"
                >
                  {selectedEmbedUrl && activeLesson ? (
                    <div>
                      <div className="aspect-video w-full bg-black">
                        <iframe
                          src={selectedEmbedUrl}
                          title={`${course.title} — ${activeLesson.title}`}
                          className="w-full h-full"
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                        />
                      </div>
                      <div className="px-4 py-3 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-2 text-xs border-t border-white/10">
                        <div className="font-black flex items-center gap-2">
                          <PlayCircle className="w-4 h-4 text-amber-400 shrink-0" />
                          <span>
                            #{String(activeLesson.lessonNumber).padStart(2, '0')} · {activeLesson.title}
                          </span>
                        </div>
                        {activeLesson.durationText && (
                          <span className="text-slate-300 font-semibold">{activeLesson.durationText}</span>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="aspect-video w-full bg-linear-to-br from-slate-900 via-[#092B63] to-slate-950 flex flex-col items-center justify-center text-center p-6 text-white space-y-4">
                      <div className="w-14 h-14 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center">
                        {courseAccess.hasAccess ? (
                          <PlayCircle className="w-7 h-7 text-amber-300" />
                        ) : (
                          <Lock className="w-7 h-7 text-amber-300" />
                        )}
                      </div>
                      <div className="space-y-1 max-w-md">
                        <div className="text-sm sm:text-base font-black">
                          {courseAccess.hasAccess
                            ? 'පහත පාඩම් ලැයිස්තුවෙන් ඔබට නැරඹිය යුතු පාඩම තෝරන්න'
                            : activeLessons.length > 0
                            ? 'මෙම පාඨමාලාවේ වීඩියෝ නැරඹීමට පැකේජය හෝ තනි පාඩම මිලදී ගන්න'
                            : 'පාඩම් ඉක්මනින් එක් කෙරෙනු ඇත'}
                        </div>
                        <p className="text-xs text-blue-200">
                          {course.title} · {lec.fullName}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center justify-center gap-2.5">
                        {firstFreePreview && (
                          <button
                            type="button"
                            onClick={() => setActiveLessonId(firstFreePreview.id)}
                            className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
                          >
                            <PlayCircle className="w-4 h-4" />
                            <span>නොමිලේ පෙරදසුන නරඹන්න</span>
                          </button>
                        )}
                        {!courseAccess.hasAccess && !isCoursePending && (
                          <button
                            type="button"
                            onClick={() =>
                              openCheckout({
                                lecturer: lec,
                                course,
                                scope: 'full_package',
                              })
                            }
                            className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black cursor-pointer"
                          >
                            BUY ONLINE · {formatLkrCurrency(course.packagePrice)}
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Course Description */}
                <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
                  <h3 className="text-sm font-black text-slate-900">{course.title}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-line">
                    {course.descriptionSinhala}
                  </p>
                  {courseAccess.hasAccess && course.youtubePlaylistUrl && (
                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={() => openSafeExternalLink(course.youtubePlaylistUrl!)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-[#092B63] text-xs font-black cursor-pointer"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>සම්පූර්ණ Playlist විවෘත කරන්න</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Right Purchase & Teacher Sidebar */}
              <div className="lg:col-span-4 space-y-4">
                {/* Purchase Summary Card */}
                <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 shadow-sm">
                  <div className="aspect-[16/9] rounded-xl overflow-hidden bg-amber-50 border border-amber-100 flex items-center justify-center">
                    {thumbUrl ? (
                      <img
                        src={thumbUrl}
                        alt={course.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="flex flex-col items-center gap-1.5 text-amber-600">
                        <BookOpen className="w-10 h-10" />
                        <span className="text-[11px] font-black uppercase tracking-wider">
                          {course.courseType === 'class' ? 'Online Class' : 'Study Pack'}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="space-y-2 text-xs text-slate-700 tabular-nums">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-slate-500">
                        <Calendar className="w-3.5 h-3.5" />
                        <span>Valid for</span>
                      </span>
                      <span className="font-black text-slate-900">
                        {formatValidityShortLabel(course.validityDays)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-slate-500">
                        <Wallet className="w-3.5 h-3.5" />
                        <span>Fee</span>
                      </span>
                      <span className="font-black text-[#092B63] text-sm">
                        {formatLkrCurrency(course.packagePrice)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-slate-500">
                        <Video className="w-3.5 h-3.5" />
                        <span>Lessons</span>
                      </span>
                      <span className="font-black text-slate-900">{activeLessons.length}</span>
                    </div>
                  </div>

                  {savings > 0 && course.allowSingleLessonPurchase && !courseAccess.hasAccess && (
                    <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] font-bold text-emerald-800 text-center">
                      තනි පාඩම් වෙන වෙනම ගැනීමට වඩා {formatLkrCurrency(savings)} ක් ඉතිරි වේ!
                    </div>
                  )}

                  {courseAccess.hasAccess ? (
                    <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 space-y-1 text-xs">
                      <div className="font-black flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>
                          {courseAccess.scope === 'year_package'
                            ? 'Complete Year Package Active'
                            : 'Course Package Active'}
                        </span>
                      </div>
                      <div className="text-[11px] font-semibold text-emerald-800">
                        {courseAccess.daysRemaining !== null
                          ? `තව දින ${courseAccess.daysRemaining}ක් වලංගුයි`
                          : 'සදහටම වලංගුයි (Lifetime)'}
                        {courseAccess.expiresAtIso
                          ? ` · අවසන් දිනය: ${new Date(courseAccess.expiresAtIso).toLocaleDateString()}`
                          : ''}
                      </div>
                    </div>
                  ) : courseAccess.isExpired ? (
                    <div className="space-y-2.5">
                      <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-[11px] font-bold">
                        මෙම පාඨමාලාවේ වලංගු කාලසීමාව අවසන් වී ඇත. නැවත නැරඹීමට පැකේජය අලුත් කරන්න.
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          openCheckout({
                            lecturer: lec,
                            course,
                            scope: 'full_package',
                          })
                        }
                        className="w-full py-3 rounded-xl bg-[#1D4ED8] hover:bg-[#092B63] text-white font-black text-xs uppercase tracking-wide cursor-pointer transition-colors"
                      >
                        RENEW ONLINE · {formatLkrCurrency(course.packagePrice)}
                      </button>
                    </div>
                  ) : isCoursePending ? (
                    <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-black text-center">
                      ඔබගේ ගෙවීම Admin අනුමැතිය පොරොත්තුවෙන් පවතී (Pending Verification)
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        openCheckout({
                          lecturer: lec,
                          course,
                          scope: 'full_package',
                        })
                      }
                      className="w-full py-3 rounded-xl bg-[#1D4ED8] hover:bg-[#092B63] text-white font-black text-xs uppercase tracking-wide cursor-pointer transition-colors shadow-sm"
                    >
                      BUY ONLINE
                    </button>
                  )}

                  {lec.fullYearPackageEnabled &&
                    Number(lec.fullYearPackagePrice || 0) > 0 &&
                    !courseAccess.hasAccess && (
                      <button
                        type="button"
                        onClick={() =>
                          openCheckout({
                            lecturer: lec,
                            scope: 'year_package',
                          })
                        }
                        className="w-full py-2 px-3 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-900 text-[11px] font-black cursor-pointer transition-colors"
                      >
                        හෝ {lec.fullYearPackageTitle || 'සම්පූර්ණ වසරේ පැකේජය'} ({formatLkrCurrency(lec.fullYearPackagePrice || 0)}) →
                      </button>
                    )}
                </div>

                {/* Teacher Mini Card */}
                <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3 shadow-xs">
                  <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                    Teacher
                  </div>
                  <div className="flex items-center gap-3">
                    {lecPhoto ? (
                      <img
                        src={lecPhoto}
                        alt={lec.fullName}
                        className="w-12 h-12 rounded-full object-cover border border-slate-200 shrink-0"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-full bg-[#092B63] text-amber-300 font-black text-sm flex items-center justify-center shrink-0">
                        {getNameInitials(lec.fullName)}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="text-sm font-black text-slate-900 truncate">{lec.fullName}</div>
                      <div className="text-[11px] text-slate-500 truncate">
                        {lec.qualification || lec.subject || 'EPS Sri Lanka Lecturer'}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setViewMode('teacher_profile')}
                    className="w-full py-2 rounded-xl border border-blue-200 hover:bg-blue-50 text-[#1D4ED8] text-xs font-black uppercase tracking-wide cursor-pointer transition-colors"
                  >
                    VIEW TEACHER
                  </button>
                </div>
              </div>
            </div>

            {/* Study Pack Lessons Interactive Table */}
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
              <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-black text-slate-900">
                  Study Pack Lessons ({activeLessons.length})
                </h3>
                {course.allowSingleLessonPurchase && !courseAccess.hasAccess && (
                  <span className="text-[11px] font-bold text-indigo-700">
                    ඔබට අවශ්‍ය තනි පාඩම් පමණක් වුවද වෙන වෙනම මිලදී ගත හැක
                  </span>
                )}
              </div>

              {activeLessons.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  මෙම පාඨමාලාව සඳහා පාඩම් තවමත් එක් කර නොමැත.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-black uppercase text-[10px] tracking-wider">
                      <tr>
                        <th className="px-4 py-3 w-14">ID</th>
                        <th className="px-4 py-3">LESSON NAME</th>
                        <th className="px-4 py-3">TYPE</th>
                        <th className="px-4 py-3">DURATION</th>
                        <th className="px-4 py-3">VALIDITY</th>
                        <th className="px-4 py-3 text-right">ACTION</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {activeLessons.map((lesson) => {
                        const lessonAccess = getLecturerItemAccessStatus(
                          course.id,
                          lesson.id,
                          lec.id
                        );
                        const canPlay = Boolean(lesson.isFreePreview || lessonAccess.hasAccess);
                        const isLessonPending = pendingSaleSet.has(`lesson:${lesson.id}`);
                        const effectiveValidity = resolveEffectiveValidityDays(
                          lesson.validityDays,
                          course.validityDays
                        );
                        const isSelected = activeLesson?.id === lesson.id;
                        const embedUrl = getSafeYouTubeEmbedUrl(lesson.youtubeUrl);

                        return (
                          <tr
                            key={lesson.id}
                            className={`transition-colors ${
                              isSelected ? 'bg-blue-50/70' : 'hover:bg-slate-50/70'
                            }`}
                          >
                            <td className="px-4 py-3.5 font-black text-slate-700 tabular-nums">
                              {lesson.lessonNumber}
                            </td>
                            <td className="px-4 py-3.5">
                              <div className="font-bold text-slate-900 flex flex-wrap items-center gap-1.5">
                                <span>{lesson.title}</span>
                                {lesson.isFreePreview && (
                                  <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-black">
                                    Free Preview
                                  </span>
                                )}
                              </div>
                              {lesson.description && (
                                <p className="text-[11px] text-slate-500 mt-0.5">{lesson.description}</p>
                              )}
                            </td>
                            <td className="px-4 py-3.5 text-slate-600 font-semibold">
                              <span className="inline-flex items-center gap-1">
                                <FileText className="w-3.5 h-3.5 text-slate-400" />
                                <span>{lesson.lessonType === 'tute' ? 'tute' : 'video'}</span>
                              </span>
                            </td>
                            <td className="px-4 py-3.5 text-slate-700 font-semibold whitespace-nowrap tabular-nums">
                              {lesson.durationText || '-'}
                            </td>
                            <td className="px-4 py-3.5 text-slate-600 whitespace-nowrap tabular-nums">
                              {lessonAccess.hasAccess &&
                              lessonAccess.scope === 'single_lesson' &&
                              lessonAccess.daysRemaining !== null ? (
                                <span className="font-bold text-emerald-700">
                                  තව දින {lessonAccess.daysRemaining}ක්
                                </span>
                              ) : (
                                formatValidityShortLabel(effectiveValidity)
                              )}
                            </td>
                            <td className="px-4 py-3.5 text-right whitespace-nowrap">
                              {canPlay ? (
                                <button
                                  type="button"
                                  disabled={!embedUrl}
                                  onClick={() => {
                                    if (!embedUrl) return;
                                    recordStudyActivity('books_audio_video', 1, `lec_lesson_${lesson.id}`);
                                    setActiveLessonId(lesson.id);
                                    playerStageRef.current?.scrollIntoView({
                                      behavior: 'smooth',
                                      block: 'center',
                                    });
                                  }}
                                  className={`px-3 py-1.5 rounded-lg text-[11px] font-black inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 ${
                                    isSelected
                                      ? 'bg-[#092B63] text-white'
                                      : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                  }`}
                                >
                                  <PlayCircle className="w-3.5 h-3.5" />
                                  <span>{isSelected ? 'Playing' : 'නරඹන්න'}</span>
                                </button>
                              ) : isLessonPending ? (
                                <span className="text-[11px] font-bold text-amber-700">
                                  Pending Approval
                                </span>
                              ) : course.allowSingleLessonPurchase && lesson.price > 0 ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    openCheckout({
                                      lecturer: lec,
                                      course,
                                      lesson,
                                      scope: 'single_lesson',
                                    })
                                  }
                                  className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-black inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <CreditCard className="w-3.5 h-3.5" />
                                  <span>Buy ({formatLkrCurrency(lesson.price)})</span>
                                </button>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-400">
                                  <Lock className="w-3.5 h-3.5" />
                                  <span>පැකේජය සමඟ</span>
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
            </div>
          </div>
        );
      })()}

      {/* ==================== UNIFIED CHECKOUT MODAL (ALL 3 SCOPES) ==================== */}
      {checkoutTarget && (() => {
        const scope = checkoutTarget.scope;
        const isYearPack = scope === 'year_package';
        const isSingle = scope === 'single_lesson' && Boolean(checkoutTarget.lesson);

        const rawPhInput = isYearPack
          ? checkoutTarget.lecturer.fullYearPackagePayhereCode ||
            checkoutTarget.lecturer.fullYearPackagePayhereUrl ||
            ''
          : isSingle
          ? checkoutTarget.lesson?.payhereCode || checkoutTarget.lesson?.payhereUrl || ''
          : checkoutTarget.course?.payhereCode || checkoutTarget.course?.payhereUrl || '';

        const parsedPh = rawPhInput ? parsePayHereLinkOrCode(rawPhInput) : null;

        const checkoutPrice = isYearPack
          ? Number(checkoutTarget.lecturer.fullYearPackagePrice || 0)
          : isSingle
          ? Number(checkoutTarget.lesson?.price || 0)
          : Number(checkoutTarget.course?.packagePrice || 0);

        const effectiveValidity = isYearPack
          ? checkoutTarget.lecturer.fullYearPackageValidityDays ?? -1
          : isSingle
          ? resolveEffectiveValidityDays(
              checkoutTarget.lesson?.validityDays,
              checkoutTarget.course?.validityDays
            )
          : checkoutTarget.course?.validityDays ?? -1;

        const checkoutTitle = isYearPack
          ? checkoutTarget.lecturer.fullYearPackageTitle ||
            `${checkoutTarget.lecturer.fullName} — Complete Year Package`
          : isSingle
          ? `${checkoutTarget.course?.title || ''} · ${checkoutTarget.lesson?.title || ''}`
          : checkoutTarget.course?.title || '';

        return (
          <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
            <div className="relative w-full max-w-lg bg-white rounded-3xl border border-slate-200 shadow-2xl overflow-hidden my-6">
              <div className="bg-[#092B63] text-white p-4 sm:p-5 flex items-center justify-between gap-2">
                <div>
                  <div className="text-[11px] font-bold text-amber-300 uppercase">
                    {isYearPack
                      ? 'Complete Teacher Year Package'
                      : isSingle
                      ? 'Single Lesson Checkout'
                      : 'Course Package Checkout'}
                  </div>
                  <h3 className="text-base font-black">{checkoutTitle}</h3>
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
                <div className="p-3.5 rounded-2xl bg-blue-50 border border-blue-200 flex items-center justify-between gap-2">
                  <div className="space-y-0.5">
                    <div className="text-[11px] text-slate-600">
                      ගුරුවරයා: <strong>{checkoutTarget.lecturer.fullName}</strong>
                    </div>
                    <div className="text-lg font-black text-[#092B63] tabular-nums">
                      ගෙවිය යුතු මුදල: {formatLkrCurrency(checkoutPrice)}
                    </div>
                    <div className="text-[11px] font-bold text-indigo-800 flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      <span>වලංගු කාලසීමාව: {formatValiditySinhalaLabel(effectiveValidity)}</span>
                    </div>
                  </div>
                  <ShieldCheck className="w-6 h-6 text-emerald-600 shrink-0" />
                </div>

                {/* Payment Method Switcher */}
                <div
                  className={`grid gap-2 ${
                    [
                      paymentMethodsVisibility.payhere,
                      paymentMethodsVisibility.bank,
                      paymentMethodsVisibility.qr,
                    ].filter(Boolean).length === 1
                      ? 'grid-cols-1'
                      : [
                          paymentMethodsVisibility.payhere,
                          paymentMethodsVisibility.bank,
                          paymentMethodsVisibility.qr,
                        ].filter(Boolean).length === 2
                      ? 'grid-cols-2'
                      : 'grid-cols-3'
                  }`}
                >
                  {paymentMethodsVisibility.payhere && (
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
                      <span>Card Payment</span>
                    </button>
                  )}
                  {paymentMethodsVisibility.bank && (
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
                  )}
                  {paymentMethodsVisibility.qr && (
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
                  )}
                </div>

                {payMethod === 'payhere' && parsedPh?.valid && parsedPh?.normalizedUrl && (
                  <div className="p-3.5 rounded-2xl bg-indigo-50 border border-indigo-200 space-y-2.5">
                    <div className="font-black text-indigo-950 flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-amber-600" />
                      <span>PayHere Link / Code ගෙවීම ({parsedPh.payId || 'Online Checkout'})</span>
                    </div>
                    <p className="text-[11px] text-indigo-900 leading-relaxed">
                      1. පහත &quot;PayHere වෙත යන්න&quot; බොත්තම ඔබා ගෙවීම සිදු කරන්න. 2. ඉන්පසු ඔබගේ විස්තර සහ PayHere Payment ID ඇතුළත් කර Admin අනුමැතිය සඳහා යොමු කරන්න. Admin තහවුරු කිරීමෙන් පසු දින කාලසීමාව සක්‍රිය වී වීඩියෝ විවෘත වේ! (PayHere {lecturerPayoutSettings.payhereFeePercent}% ගාස්තුව අදාළ වේ.)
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
    </div>
  );
};
