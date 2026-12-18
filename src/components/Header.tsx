import React, { useEffect, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  Bell,
  BookOpen,
  CalendarDays,
  ChevronDown,
  ClipboardCheck,
  Compass,
  FileBadge2,
  FileQuestion,
  GraduationCap,
  Headphones,
  Home,
  IdCard,
  Languages,
  LayoutDashboard,
  LifeBuoy,
  LogIn,
  LogOut,
  Menu,
  Newspaper,
  Package,
  Search,
  ShieldCheck,
  UserPlus,
  Video,
  X,
} from 'lucide-react';
import type { EpsServiceTabKey } from '../types';

type HeaderNavTarget =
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
  | 'notices'
  | 'eps_services'
  | 'support';

type DropdownGroupKey = 'learn' | 'practice' | 'eps';

export const Header: React.FC = () => {
  const {
    currentUser,
    activeView,
    setActiveView,
    selectedEpsServiceTab,
    openEpsService,
    menuLanguage,
    setMenuLanguage,
    logout,
  } = useApp();

  const isSi = menuLanguage === 'si';

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openDropdown, setOpenDropdown] = useState<DropdownGroupKey | null>(null);
  const [mobileOpenGroup, setMobileOpenGroup] = useState<DropdownGroupKey | null>('learn');
  const navContainerRef = useRef<HTMLElement | null>(null);
  const hoverCloseTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (navContainerRef.current && !navContainerRef.current.contains(e.target as Node)) {
        setOpenDropdown(null);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenDropdown(null);
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
      if (hoverCloseTimerRef.current) {
        window.clearTimeout(hoverCloseTimerRef.current);
      }
    };
  }, []);

  const clearHoverTimer = () => {
    if (hoverCloseTimerRef.current) {
      window.clearTimeout(hoverCloseTimerRef.current);
      hoverCloseTimerRef.current = null;
    }
  };

  const handleGroupMouseEnter = (group: DropdownGroupKey) => {
    clearHoverTimer();
    setOpenDropdown(group);
  };

  const handleGroupMouseLeave = () => {
    clearHoverTimer();
    hoverCloseTimerRef.current = window.setTimeout(() => {
      setOpenDropdown(null);
    }, 120);
  };

  const handleNav = (view: HeaderNavTarget) => {
    setActiveView(view);
    setMobileMenuOpen(false);
    setOpenDropdown(null);
  };

  const isLearnGroupActive = ['beginner', 'books', 'audio', 'dictionary', 'videos'].includes(
    activeView
  );
  const isPracticeGroupActive = ['ubt_exam', 'questions'].includes(activeView);
  const isEpsGroupActive = ['notices', 'eps_services'].includes(activeView);

  const handleOpenEpsTab = (tab: EpsServiceTabKey) => {
    openEpsService(tab);
    setMobileMenuOpen(false);
    setOpenDropdown(null);
  };

  const navBtnClass = (isActive: boolean) =>
    `nav-item-animated px-2 xl:px-2.5 py-2 rounded-xl text-xs xl:text-[13px] font-bold transition-colors whitespace-nowrap shrink-0 flex items-center gap-1 xl:gap-1.5 cursor-pointer ${
      isActive
        ? 'text-[#092B63] font-extrabold bg-blue-50/80'
        : 'text-slate-700 hover:text-[#092B63] hover:bg-slate-50'
    }`;

  const dropdownItemClass = (isActive: boolean) =>
    `w-full text-left px-3 py-2.5 rounded-xl flex items-start gap-2.5 cursor-pointer transition-colors ${
      isActive
        ? 'bg-blue-50/90 text-[#092B63]'
        : 'hover:bg-slate-50 text-slate-800'
    }`;

  const learnMenuItems: Array<{
    target: HeaderNavTarget;
    title: string;
    subtitle: string;
    icon: React.ReactNode;
  }> = [
    {
      target: 'beginner',
      title: isSi ? 'මුල සිට ඉගෙනුම' : 'Beginner Korean (Hangul)',
      subtitle: isSi
        ? 'කොරියානු අක්ෂර මාලාව, ස්වර, ව්‍යංජන සහ උච්චාරණය'
        : 'Korean alphabet, vowels, consonants & pronunciation',
      icon: <Languages className="w-4 h-4 text-[#C51D3A] shrink-0 mt-0.5" />,
    },
    {
      target: 'books',
      title: isSi ? 'පොත් (PDF පොත්)' : 'EPS-TOPIK Textbooks (PDF)',
      subtitle: isSi
        ? 'නිල EPS-TOPIK පොත් 1 & 2 සහ අධ්‍යයන මාර්ගෝපදේශ'
        : 'Official EPS-TOPIK Books 1 & 2 and study guides',
      icon: <BookOpen className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />,
    },
    {
      target: 'audio',
      title: isSi ? 'ශ්‍රව්‍ය පට (Audio)' : 'Listening Audio Pack',
      subtitle: isSi
        ? 'නිල කොරියානු සවන්දීමේ ශ්‍රව්‍ය පට සහ පුහුණුව'
        : 'Official Korean listening tracks & audio practice',
      icon: <Headphones className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />,
    },
    {
      target: 'dictionary',
      title: isSi ? 'ශබ්දකෝෂය (Dictionary)' : 'Korean–Sinhala Dictionary',
      subtitle: isSi
        ? 'ක්ෂණික කොරියානු–සිංහල පරිවර්තනය සහ හඬ උච්චාරණය'
        : 'Instant Korean translation, phonetics & voice',
      icon: <Search className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />,
    },
    {
      target: 'videos',
      title: isSi ? 'වීඩියෝ පාඨමාලා' : 'Video Courses & Classes',
      subtitle: isSi
        ? 'ප්‍රවීණ ගුරුවරුන්ගේ පාඨමාලා සහ සම්පූර්ණ වීඩියෝ පාඩම්'
        : 'Expert lecturer courses & full video lessons',
      icon: <Video className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />,
    },
  ];

  const practiceMenuItems: Array<{
    target: HeaderNavTarget;
    title: string;
    subtitle: string;
    icon: React.ReactNode;
  }> = [
    {
      target: 'ubt_exam',
      title: isSi ? 'UBT විභාග' : 'UBT Online Exams',
      subtitle: isSi
        ? 'සැබෑ EPS-TOPIK UBT කාල සීමිත ආදර්ශ විභාග පත්‍ර'
        : 'Realistic timed EPS-TOPIK UBT mock exam papers',
      icon: <GraduationCap className="w-4 h-4 text-[#164B9B] shrink-0 mt-0.5" />,
    },
    {
      target: 'questions',
      title: isSi ? 'ප්‍රශ්න 2000+' : '2,000+ Question Bank',
      subtitle: isSi
        ? 'සිංහල පැහැදිලි කිරීම් සහිත දෛනික EPS-TOPIK පුහුණුව'
        : 'Daily EPS-TOPIK practice with Sinhala answers',
      icon: <FileQuestion className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />,
    },
  ];

  const epsServiceMenuItems: Array<{
    key: string;
    title: string;
    subtitle: string;
    icon: React.ReactNode;
    onSelect: () => void;
    isActive: boolean;
  }> = [
    {
      key: 'notices',
      title: isSi ? 'දැන්වීම් (Notices)' : 'Notices & Announcements',
      subtitle: isSi
        ? 'නවතම දැනුම්දීම්, විභාග නිවේදන සහ යාවත්කාලීන'
        : 'Latest notifications, exam alerts & updates',
      icon: <Bell className="w-4 h-4 text-[#C51D3A] shrink-0 mt-0.5" />,
      onSelect: () => handleNav('notices'),
      isActive: activeView === 'notices',
    },
    {
      key: 'registration',
      title: isSi ? 'EPS විභාග ලියාපදිංචිය' : 'EPS Exam Registration',
      subtitle: isSi
        ? 'SLBFE EPS-TOPIK ඔන්ලයින් ලියාපදිංචි මාර්ගෝපදේශය'
        : 'SLBFE EPS-TOPIK online registration guide',
      icon: <ClipboardCheck className="w-4 h-4 text-[#092B63] shrink-0 mt-0.5" />,
      onSelect: () => handleOpenEpsTab('registration'),
      isActive: activeView === 'eps_services' && selectedEpsServiceTab === 'registration',
    },
    {
      key: 'admission',
      title: isSi ? 'ප්‍රවේශ පත්‍ර (Admission)' : 'Admission Card Portal',
      subtitle: isSi
        ? 'SLBFE කොරියානු විභාග ප්‍රවේශ පත්‍ර පරීක්ෂාව'
        : 'Check & download SLBFE Korean exam admission',
      icon: <FileBadge2 className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />,
      onSelect: () => handleOpenEpsTab('admission'),
      isActive: activeView === 'eps_services' && selectedEpsServiceTab === 'admission',
    },
    {
      key: 'dates',
      title: isSi ? 'EPS විභාග දින' : 'EPS Exam Dates',
      subtitle: isSi
        ? 'නිල EPS-TOPIK කාලසටහන් සහ විභාග දින දර්ශනය'
        : 'Official EPS-TOPIK schedules & exam calendar',
      icon: <CalendarDays className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />,
      onSelect: () => handleOpenEpsTab('dates'),
      isActive: activeView === 'eps_services' && selectedEpsServiceTab === 'dates',
    },
    {
      key: 'passport',
      title: isSi ? 'විදේශ ගමන් බලපත්‍ර සේවා' : 'Passport Services',
      subtitle: isSi
        ? 'ශ්‍රී ලංකා ආගමන හා විගමන පාස්පෝට් අයදුම් උපදෙස්'
        : 'Sri Lanka immigration & passport application help',
      icon: <IdCard className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />,
      onSelect: () => handleOpenEpsTab('passport'),
      isActive: activeView === 'eps_services' && selectedEpsServiceTab === 'passport',
    },
    {
      key: 'news',
      title: isSi ? 'EPS පුවත් සහ යාවත්කාලීන' : 'EPS News & Updates',
      subtitle: isSi
        ? 'නවතම SLBFE සහ කොරියා රැකියා පුවත්'
        : 'Latest SLBFE & Korea EPS employment news',
      icon: <Newspaper className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />,
      onSelect: () => handleOpenEpsTab('news'),
      isActive: activeView === 'eps_services' && selectedEpsServiceTab === 'news',
    },
  ];

  return (
    <header className="sticky top-0 z-40 w-full max-w-full bg-white lg:bg-white/95 lg:backdrop-blur-md border-b border-slate-200/90 shadow-xs">
      <div className="max-w-7xl mx-auto px-2.5 sm:px-5 lg:px-6 xl:px-8 h-14 sm:h-18 md:h-20 flex items-center justify-between gap-1.5 sm:gap-3 min-w-0">
        {/* Zone 1: Brand Logo */}
        <button
          type="button"
          onClick={() =>
            handleNav(
              currentUser?.role === 'student'
                ? 'dashboard'
                : currentUser?.role === 'admin'
                ? 'admin'
                : 'home'
            )
          }
          className="flex items-center text-left group bg-transparent focus:outline-none transition-opacity hover:opacity-90 shrink-0 min-w-0 cursor-pointer"
          title="EPS Sri Lanka - Your Korean Dream, Our Support"
        >
          <img
            src="/assets/logo-optimized.webp"
            alt="EPS Sri Lanka - Your Korean Dream, Our Support"
            decoding="async"
            fetchPriority="high"
            className="h-9 sm:h-12 xl:h-16 w-auto max-w-[92px] sm:max-w-[145px] xl:max-w-[185px] object-contain"
          />
        </button>

        {/* Zone 2: Condensed Single-Line Category Navigation (Visible lg+) */}
        <nav
          ref={navContainerRef}
          className="hidden lg:flex items-center gap-0.5 xl:gap-1.5 min-w-0"
          aria-label="Main Navigation"
        >
          {/* Category 1: Home / Student Dashboard */}
          {currentUser?.role === 'student' ? (
            <button
              type="button"
              data-active={activeView === 'dashboard'}
              onClick={() => handleNav('dashboard')}
              className={navBtnClass(activeView === 'dashboard')}
            >
              <LayoutDashboard className="w-3.5 h-3.5 xl:w-4 xl:h-4 text-[#092B63] shrink-0" />
              <span>{isSi ? 'මගේ පුවරුව' : 'Dashboard'}</span>
            </button>
          ) : (
            <button
              type="button"
              data-active={activeView === 'home'}
              onClick={() => handleNav('home')}
              className={navBtnClass(activeView === 'home')}
            >
              <Home className="w-3.5 h-3.5 xl:w-4 xl:h-4 text-[#092B63] shrink-0" />
              <span>{isSi ? 'මුල් පිටුව' : 'Home'}</span>
            </button>
          )}

          {/* Category 2: Learning Resources Dropdown */}
          <div
            className="relative"
            onMouseEnter={() => handleGroupMouseEnter('learn')}
            onMouseLeave={handleGroupMouseLeave}
          >
            <button
              type="button"
              data-active={isLearnGroupActive}
              aria-expanded={openDropdown === 'learn'}
              aria-haspopup="menu"
              onClick={() =>
                setOpenDropdown((prev) => (prev === 'learn' ? null : 'learn'))
              }
              className={navBtnClass(isLearnGroupActive || openDropdown === 'learn')}
            >
              <BookOpen className="w-3.5 h-3.5 xl:w-4 xl:h-4 text-[#C51D3A] shrink-0" />
              <span>{isSi ? 'ඉගෙනුම්' : 'Resources'}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform duration-200 ${
                  openDropdown === 'learn' ? 'rotate-180' : ''
                }`}
              />
            </button>

            {openDropdown === 'learn' && (
              <div className="absolute left-0 top-full pt-2 w-72 max-w-[calc(100vw-2rem)] z-50">
                <div
                  role="menu"
                  className="nav-dropdown-enter bg-white rounded-2xl border border-slate-200 shadow-xl p-2 space-y-1"
                >
                  {learnMenuItems.map((item) => (
                    <button
                      key={item.target}
                      type="button"
                      role="menuitem"
                      onClick={() => handleNav(item.target)}
                      className={dropdownItemClass(activeView === item.target)}
                    >
                      {item.icon}
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold">{item.title}</div>
                        <div className="text-[11px] text-slate-500 font-normal leading-snug">
                          {item.subtitle}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Category 3: Exams & Practice Dropdown */}
          <div
            className="relative"
            onMouseEnter={() => handleGroupMouseEnter('practice')}
            onMouseLeave={handleGroupMouseLeave}
          >
            <button
              type="button"
              data-active={isPracticeGroupActive}
              aria-expanded={openDropdown === 'practice'}
              aria-haspopup="menu"
              onClick={() =>
                setOpenDropdown((prev) => (prev === 'practice' ? null : 'practice'))
              }
              className={navBtnClass(isPracticeGroupActive || openDropdown === 'practice')}
            >
              <GraduationCap className="w-3.5 h-3.5 xl:w-4 xl:h-4 text-[#164B9B] shrink-0" />
              <span>{isSi ? 'විභාග' : 'Exams'}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform duration-200 ${
                  openDropdown === 'practice' ? 'rotate-180' : ''
                }`}
              />
            </button>

            {openDropdown === 'practice' && (
              <div className="absolute left-0 top-full pt-2 w-68 max-w-[calc(100vw-2rem)] z-50">
                <div
                  role="menu"
                  className="nav-dropdown-enter bg-white rounded-2xl border border-slate-200 shadow-xl p-2 space-y-1"
                >
                  {practiceMenuItems.map((item) => (
                    <button
                      key={item.target}
                      type="button"
                      role="menuitem"
                      onClick={() => handleNav(item.target)}
                      className={dropdownItemClass(activeView === item.target)}
                    >
                      {item.icon}
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold">{item.title}</div>
                        <div className="text-[11px] text-slate-500 font-normal leading-snug">
                          {item.subtitle}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Category 4: EPS Exam Services & Notices Dropdown */}
          <div
            className="relative"
            onMouseEnter={() => handleGroupMouseEnter('eps')}
            onMouseLeave={handleGroupMouseLeave}
          >
            <button
              type="button"
              data-active={isEpsGroupActive}
              aria-expanded={openDropdown === 'eps'}
              aria-haspopup="menu"
              onClick={() =>
                setOpenDropdown((prev) => (prev === 'eps' ? null : 'eps'))
              }
              className={navBtnClass(isEpsGroupActive || openDropdown === 'eps')}
            >
              <Compass className="w-3.5 h-3.5 xl:w-4 xl:h-4 text-emerald-700 shrink-0" />
              <span>{isSi ? 'EPS සේවා' : 'EPS Services'}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform duration-200 ${
                  openDropdown === 'eps' ? 'rotate-180' : ''
                }`}
              />
            </button>

            {openDropdown === 'eps' && (
              <div className="absolute right-0 xl:left-0 xl:right-auto top-full pt-2 w-76 max-w-[calc(100vw-2rem)] z-50">
                <div
                  role="menu"
                  className="nav-dropdown-enter bg-white rounded-2xl border border-slate-200 shadow-xl p-2 space-y-1"
                >
                  {epsServiceMenuItems.map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      role="menuitem"
                      onClick={item.onSelect}
                      className={dropdownItemClass(item.isActive)}
                    >
                      {item.icon}
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold">{item.title}</div>
                        <div className="text-[11px] text-slate-500 font-normal leading-snug">
                          {item.subtitle}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Category 5: Packages (Dedicated Page) */}
          {currentUser?.role !== 'student' && (
            <a
              href="/packages"
              data-active={activeView === 'packages'}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                e.preventDefault();
                handleNav('packages');
              }}
              className={navBtnClass(activeView === 'packages')}
            >
              <Package className="w-3.5 h-3.5 xl:w-4 xl:h-4 text-amber-600 shrink-0" />
              <span>{isSi ? 'පැකේජ' : 'Packages'}</span>
            </a>
          )}

          {/* Category 6: Support */}
          <button
            type="button"
            data-active={activeView === 'support'}
            onClick={() => handleNav('support')}
            className={navBtnClass(activeView === 'support')}
          >
            <LifeBuoy className="w-3.5 h-3.5 xl:w-4 xl:h-4 text-rose-600 shrink-0" />
            <span>{isSi ? 'සහය' : 'Support'}</span>
          </button>
        </nav>

        {/* Zone 3: Actions & Account controls */}
        <div className="flex items-center gap-1 sm:gap-2 shrink-0 min-w-0">
          {/* Menu Language Toggle (Sinhala / English) */}
          <div
            role="group"
            aria-label="Menu Language"
            className="hidden sm:inline-flex items-center rounded-xl border border-slate-200 bg-slate-100 p-0.5 shrink-0"
          >
            <button
              type="button"
              onClick={() => setMenuLanguage('si')}
              className={`px-2 py-1 rounded-lg text-[11px] font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                isSi
                  ? 'bg-[#092B63] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              title="මෙනුව සිංහලෙන් බලන්න"
            >
              සිං
            </button>
            <button
              type="button"
              onClick={() => setMenuLanguage('en')}
              className={`px-2 py-1 rounded-lg text-[11px] font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                !isSi
                  ? 'bg-[#092B63] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              title="Switch menu to English"
            >
              EN
            </button>
          </div>

          <button
            type="button"
            onClick={() => setMenuLanguage(isSi ? 'en' : 'si')}
            className="sm:hidden px-2 py-1.5 rounded-lg border border-slate-200 bg-slate-100 hover:bg-slate-200 text-[11px] font-extrabold text-[#092B63] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            title={isSi ? 'Switch menu to English' : 'මෙනුව සිංහලෙන් බලන්න'}
            aria-label="Switch Menu Language"
          >
            {isSi ? 'EN' : 'සිං'}
          </button>

          {currentUser ? (
            <div className="flex items-center gap-1 sm:gap-2">
              {currentUser.role === 'admin' ? (
                <button
                  type="button"
                  onClick={() => handleNav('admin')}
                  className={`px-2 sm:px-3 py-1.5 sm:py-2 rounded-xl text-[11px] sm:text-xs font-bold whitespace-nowrap shrink-0 transition-colors flex items-center gap-1 sm:gap-1.5 cursor-pointer ${
                    activeView === 'admin'
                      ? 'bg-[#092B63] text-white shadow-sm'
                      : 'bg-blue-50 text-[#092B63] hover:bg-blue-100 border border-blue-200'
                  }`}
                >
                  <ShieldCheck className="hidden sm:inline w-4 h-4 text-amber-500 shrink-0" />
                  <span className="xl:hidden">{isSi ? 'ඇඩ්මින්' : 'Admin'}</span>
                  <span className="hidden xl:inline">{isSi ? 'පරිපාලක' : 'Admin Panel'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleNav('dashboard')}
                  className={`lg:hidden px-2 sm:px-3 py-1.5 sm:py-2 rounded-xl text-[11px] sm:text-xs font-bold whitespace-nowrap shrink-0 transition-colors flex items-center gap-1 sm:gap-1.5 cursor-pointer ${
                    activeView === 'dashboard'
                      ? 'bg-[#092B63] text-white shadow-sm'
                      : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
                  }`}
                >
                  <LayoutDashboard className="hidden sm:inline w-4 h-4 shrink-0" />
                  <span>{isSi ? 'පුවරුව' : 'Dashboard'}</span>
                </button>
              )}

              <div className="hidden 2xl:flex flex-col text-right">
                <span className="text-xs font-bold text-slate-900 truncate max-w-[100px]">
                  {currentUser.name}
                </span>
                <span className="text-[10px] font-semibold text-emerald-600 uppercase">
                  {currentUser.role === 'admin' ? 'Administrator' : `${currentUser.packageTier} Plan`}
                </span>
              </div>

              <button
                type="button"
                onClick={logout}
                className="p-1.5 sm:p-2 text-slate-600 hover:text-red-600 hover:bg-red-50 rounded-xl transition-colors cursor-pointer shrink-0"
                title={isSi ? 'ඉවත් වන්න' : 'Logout'}
                aria-label={isSi ? 'ඉවත් වන්න' : 'Logout'}
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1 sm:gap-2">
              <a
                href="/login"
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                  e.preventDefault();
                  handleNav('login');
                }}
                className={`px-2 sm:px-3 py-1.5 sm:py-2 text-[11px] sm:text-xs font-bold rounded-lg sm:rounded-xl transition-colors whitespace-nowrap shrink-0 flex items-center gap-1 cursor-pointer ${
                  activeView === 'login'
                    ? 'bg-[#092B63] text-white shadow-xs'
                    : 'text-[#092B63] bg-slate-100 hover:bg-slate-200'
                }`}
              >
                <LogIn className="hidden sm:inline w-3.5 h-3.5 shrink-0" />
                <span>{isSi ? 'පිවිසෙන්න' : 'Login'}</span>
              </a>
              <a
                href="/register"
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                  e.preventDefault();
                  handleNav('register');
                }}
                className={`max-[359px]:hidden px-2 sm:px-3.5 py-1.5 sm:py-2 text-[11px] sm:text-xs font-bold rounded-lg sm:rounded-xl transition-colors whitespace-nowrap shrink-0 shadow-xs flex items-center gap-1 sm:gap-1.5 cursor-pointer ${
                  activeView === 'register'
                    ? 'bg-[#C51D3A] text-white'
                    : 'text-white bg-[#092B63] hover:bg-[#164B9B]'
                }`}
              >
                <UserPlus className="hidden sm:inline w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span>{isSi ? 'ලියාපදිංචි' : 'Register'}</span>
              </a>
            </div>
          )}

          {/* Mobile / Tablet menu hamburger */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="lg:hidden p-1.5 sm:p-2 text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg sm:rounded-xl cursor-pointer shrink-0 transition-colors"
            aria-label="Toggle Menu"
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Animated Mobile / Tablet Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="mobile-drawer-enter lg:hidden border-t border-slate-200 bg-white px-3 sm:px-4 pt-3 pb-6 space-y-2 max-h-[calc(100dvh-3.5rem)] overflow-y-auto overflow-x-hidden shadow-lg">
          {/* Mobile Menu Language Bar */}
          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200">
            <span className="text-[11px] font-extrabold text-slate-700">
              {isSi ? 'මෙනු භාෂාව (Menu)' : 'Menu Language'}
            </span>
            <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white p-0.5">
              <button
                type="button"
                onClick={() => setMenuLanguage('si')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-extrabold transition-colors cursor-pointer ${
                  isSi ? 'bg-[#092B63] text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                සිංහල
              </button>
              <button
                type="button"
                onClick={() => setMenuLanguage('en')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-extrabold transition-colors cursor-pointer ${
                  !isSi ? 'bg-[#092B63] text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                English
              </button>
            </div>
          </div>

          {currentUser?.role === 'student' ? (
            <button
              type="button"
              onClick={() => handleNav('dashboard')}
              className="w-full text-left px-3.5 py-2.5 font-bold text-[#092B63] bg-blue-50 rounded-xl flex items-center gap-2.5 text-sm"
            >
              <LayoutDashboard className="w-4 h-4 shrink-0" />
              <span>{isSi ? 'මගේ Dashboard' : 'My Dashboard'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleNav('home')}
              className="w-full text-left px-3.5 py-2.5 font-bold text-slate-800 hover:bg-slate-50 rounded-xl flex items-center gap-2.5 text-sm"
            >
              <Home className="w-4 h-4 text-[#092B63] shrink-0" />
              <span>{isSi ? 'මුල් පිටුව' : 'Home'}</span>
            </button>
          )}

          {/* Mobile Accordion Group 1: Learning Resources */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 overflow-hidden">
            <button
              type="button"
              onClick={() =>
                setMobileOpenGroup((prev) => (prev === 'learn' ? null : 'learn'))
              }
              className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-black text-slate-900 cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-[#C51D3A]" />
                <span>{isSi ? 'ඉගෙනුම් සම්පත්' : 'Learning Resources'}</span>
              </span>
              <ChevronDown
                className={`w-4 h-4 text-slate-500 transition-transform duration-200 ${
                  mobileOpenGroup === 'learn' ? 'rotate-180' : ''
                }`}
              />
            </button>
            {mobileOpenGroup === 'learn' && (
              <div className="px-2 pb-2 space-y-1 border-t border-slate-200/80 pt-1.5 bg-white">
                {learnMenuItems.map((item) => (
                  <button
                    key={item.target}
                    type="button"
                    onClick={() => handleNav(item.target)}
                    className={`w-full text-left px-3 py-2 rounded-xl flex items-center gap-2.5 text-xs font-bold ${
                      activeView === item.target
                        ? 'bg-blue-50 text-[#092B63]'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {item.icon}
                    <span>{item.title}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Mobile Accordion Group 2: Exams & Practice */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 overflow-hidden">
            <button
              type="button"
              onClick={() =>
                setMobileOpenGroup((prev) => (prev === 'practice' ? null : 'practice'))
              }
              className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-black text-slate-900 cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <GraduationCap className="w-4 h-4 text-[#164B9B]" />
                <span>{isSi ? 'විභාග සහ පුහුණු' : 'Exams & Practice'}</span>
              </span>
              <ChevronDown
                className={`w-4 h-4 text-slate-500 transition-transform duration-200 ${
                  mobileOpenGroup === 'practice' ? 'rotate-180' : ''
                }`}
              />
            </button>
            {mobileOpenGroup === 'practice' && (
              <div className="px-2 pb-2 space-y-1 border-t border-slate-200/80 pt-1.5 bg-white">
                {practiceMenuItems.map((item) => (
                  <button
                    key={item.target}
                    type="button"
                    onClick={() => handleNav(item.target)}
                    className={`w-full text-left px-3 py-2 rounded-xl flex items-center gap-2.5 text-xs font-bold ${
                      activeView === item.target
                        ? 'bg-blue-50 text-[#092B63]'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {item.icon}
                    <span>{item.title}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Mobile Accordion Group 3: EPS Exam Services & Notices */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 overflow-hidden">
            <button
              type="button"
              onClick={() =>
                setMobileOpenGroup((prev) => (prev === 'eps' ? null : 'eps'))
              }
              className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-black text-slate-900 cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <Compass className="w-4 h-4 text-emerald-700" />
                <span>{isSi ? 'EPS සේවා & නිවේදන' : 'EPS Services & Notices'}</span>
              </span>
              <ChevronDown
                className={`w-4 h-4 text-slate-500 transition-transform duration-200 ${
                  mobileOpenGroup === 'eps' ? 'rotate-180' : ''
                }`}
              />
            </button>
            {mobileOpenGroup === 'eps' && (
              <div className="px-2 pb-2 space-y-1 border-t border-slate-200/80 pt-1.5 bg-white">
                {epsServiceMenuItems.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={item.onSelect}
                    className={`w-full text-left px-3 py-2 rounded-xl flex items-center gap-2.5 text-xs font-bold ${
                      item.isActive
                        ? 'bg-blue-50 text-[#092B63]'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {item.icon}
                    <span>{item.title}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {currentUser?.role !== 'student' && (
            <button
              type="button"
              onClick={() => handleNav('packages')}
              className={`w-full text-left px-3.5 py-2.5 font-bold rounded-xl flex items-center gap-2.5 text-xs ${
                activeView === 'packages'
                  ? 'bg-blue-50 text-[#092B63]'
                  : 'text-slate-800 hover:bg-slate-50'
              }`}
            >
              <Package className="w-4 h-4 text-amber-600 shrink-0" />
              <span>{isSi ? 'පැකේජ සහ මිල ගණන්' : 'Packages & Pricing'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => handleNav('support')}
            className={`w-full text-left px-3.5 py-2.5 font-bold rounded-xl flex items-center gap-2.5 text-xs ${
              activeView === 'support'
                ? 'bg-blue-50 text-[#092B63]'
                : 'text-slate-800 hover:bg-slate-50'
            }`}
          >
            <LifeBuoy className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{isSi ? 'සහය & Support' : 'Support & Help'}</span>
          </button>

          {!currentUser && (
            <div className="pt-2 border-t border-slate-100 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleNav('login')}
                className={`px-3 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap ${
                  activeView === 'login'
                    ? 'bg-[#092B63] text-white'
                    : 'bg-slate-100 text-[#092B63] hover:bg-slate-200'
                }`}
              >
                <LogIn className="w-3.5 h-3.5 shrink-0" />
                <span>{isSi ? 'පිවිසෙන්න' : 'Login'}</span>
              </button>
              <button
                type="button"
                onClick={() => handleNav('register')}
                className={`px-3 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap ${
                  activeView === 'register'
                    ? 'bg-[#C51D3A] text-white'
                    : 'bg-[#092B63] text-white hover:bg-[#164B9B]'
                }`}
              >
                <UserPlus className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span>{isSi ? 'ලියාපදිංචි වන්න' : 'Register'}</span>
              </button>
            </div>
          )}

          {currentUser && (
            <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
              {currentUser.role === 'admin' ? (
                <button
                  type="button"
                  onClick={() => handleNav('admin')}
                  className="flex-1 text-left px-3 py-2 font-bold text-blue-900 bg-blue-50 rounded-xl text-xs"
                >
                  {isSi ? 'Admin Panel වෙත යන්න' : 'Open Admin Panel'}
                </button>
              ) : (
                <div className="px-3 py-1 text-xs text-slate-600 font-semibold truncate">
                  {currentUser.name} · {currentUser.packageTier.toUpperCase()}
                </div>
              )}
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  logout();
                }}
                className="px-3 py-2 text-xs font-bold text-red-600 bg-red-50 rounded-xl shrink-0"
              >
                {isSi ? 'ඉවත් වන්න' : 'Logout'}
              </button>
            </div>
          )}
        </div>
      )}
    </header>
  );
};
