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
    logout,
  } = useApp();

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
    `nav-item-animated px-2.5 xl:px-3 py-2 rounded-xl text-[13px] font-bold transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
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
      title: 'මුල සිට කොරියානු',
      subtitle: 'හෝඩිය, ස්වර හා ව්‍යංජන අකුරු',
      icon: <Languages className="w-4 h-4 text-[#C51D3A] shrink-0 mt-0.5" />,
    },
    {
      target: 'books',
      title: 'පොත් 1 & 2 (PDF)',
      subtitle: 'නිල EPS-TOPIK පෙළ පොත් සහ අත්පොත්',
      icon: <BookOpen className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />,
    },
    {
      target: 'audio',
      title: 'ශබ්ද පට (Audio Pack)',
      subtitle: 'Listening & Audio පුහුණු පට',
      icon: <Headphones className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />,
    },
    {
      target: 'dictionary',
      title: 'කොරියානු ඩික්ෂනරිය',
      subtitle: 'සිංහල අර්ථ හා ශබ්ද උච්චාරණය',
      icon: <Search className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />,
    },
    {
      target: 'videos',
      title: 'සම්පූර්ණ වීඩියෝ පාඨමාලාව',
      subtitle: 'ගුරු පන්ති සහ සම්පූර්ණ වීඩියෝ පාඨමාලා',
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
      title: 'UBT Online Exams',
      subtitle: 'දිනපතා සැබෑ විභාග ආකෘති පත්‍ර',
      icon: <GraduationCap className="w-4 h-4 text-[#164B9B] shrink-0 mt-0.5" />,
    },
    {
      target: 'questions',
      title: 'ප්‍රශ්න බැංකුව 2000+',
      subtitle: 'සිංහල විවරණ සහිත දෛනික පුහුණුව',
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
      title: 'Notifications සහ නිවේදන',
      subtitle: 'නවතම Notifications සහ විශේෂ දැන්වීම්',
      icon: <Bell className="w-4 h-4 text-[#C51D3A] shrink-0 mt-0.5" />,
      onSelect: () => handleNav('notices'),
      isActive: activeView === 'notices',
    },
    {
      key: 'registration',
      title: 'විභාග ලියාපදිංචිය (Register)',
      subtitle: 'SLBFE EPS-TOPIK විභාගයට ලියාපදිංචි වීම',
      icon: <ClipboardCheck className="w-4 h-4 text-[#092B63] shrink-0 mt-0.5" />,
      onSelect: () => handleOpenEpsTab('registration'),
      isActive: activeView === 'eps_services' && selectedEpsServiceTab === 'registration',
    },
    {
      key: 'admission',
      title: 'Admission ලබා ගැනීම',
      subtitle: 'SLBFE Korean Exam Admission Portal',
      icon: <FileBadge2 className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />,
      onSelect: () => handleOpenEpsTab('admission'),
      isActive: activeView === 'eps_services' && selectedEpsServiceTab === 'admission',
    },
    {
      key: 'dates',
      title: 'විභාග දින ලබා ගැනීම',
      subtitle: 'විභාග කාලසටහන් සහ දින පරීක්ෂාව',
      icon: <CalendarDays className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />,
      onSelect: () => handleOpenEpsTab('dates'),
      isActive: activeView === 'eps_services' && selectedEpsServiceTab === 'dates',
    },
    {
      key: 'passport',
      title: 'පාස්පෝට් සකස් කරගැනීම',
      subtitle: 'ආගමන විගමන නිල සේවා සහ උපදෙස්',
      icon: <IdCard className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />,
      onSelect: () => handleOpenEpsTab('passport'),
      isActive: activeView === 'eps_services' && selectedEpsServiceTab === 'passport',
    },
    {
      key: 'news',
      title: 'EPS NEWS & Updates',
      subtitle: 'SLBFE Official Latest NEWS',
      icon: <Newspaper className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />,
      onSelect: () => handleOpenEpsTab('news'),
      isActive: activeView === 'eps_services' && selectedEpsServiceTab === 'news',
    },
  ];

  return (
    <header className="sticky top-0 z-40 bg-white lg:bg-white/95 lg:backdrop-blur-md border-b border-slate-200/90 shadow-xs">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 sm:h-20 md:h-24 flex items-center justify-between gap-2 sm:gap-4">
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
            className="h-11 sm:h-16 md:h-20 w-auto max-w-[125px] sm:max-w-[210px] xl:max-w-[250px] object-contain"
          />
        </button>

        {/* Zone 2: Condensed 4-5 Category Animated Navigation (Visible lg+) */}
        <nav
          ref={navContainerRef}
          className="hidden lg:flex items-center gap-1 xl:gap-2"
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
              <LayoutDashboard className="w-4 h-4 text-[#092B63]" />
              <span>මගේ Dashboard</span>
            </button>
          ) : (
            <button
              type="button"
              data-active={activeView === 'home'}
              onClick={() => handleNav('home')}
              className={navBtnClass(activeView === 'home')}
            >
              <Home className="w-4 h-4 text-[#092B63]" />
              <span>මුල් පිටුව</span>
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
              <BookOpen className="w-4 h-4 text-[#C51D3A]" />
              <span>ඉගෙනුම් සම්පත්</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform duration-200 ${
                  openDropdown === 'learn' ? 'rotate-180' : ''
                }`}
              />
            </button>

            {openDropdown === 'learn' && (
              <div className="absolute left-0 top-full pt-2 w-72 z-50">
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
              <GraduationCap className="w-4 h-4 text-[#164B9B]" />
              <span>විභාග සහ පුහුණු</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform duration-200 ${
                  openDropdown === 'practice' ? 'rotate-180' : ''
                }`}
              />
            </button>

            {openDropdown === 'practice' && (
              <div className="absolute left-0 top-full pt-2 w-68 z-50">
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
              <Compass className="w-4 h-4 text-emerald-700" />
              <span>EPS සේවා &amp; නිවේදන</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform duration-200 ${
                  openDropdown === 'eps' ? 'rotate-180' : ''
                }`}
              />
            </button>

            {openDropdown === 'eps' && (
              <div className="absolute left-0 top-full pt-2 w-76 z-50">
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
              <Package className="w-4 h-4 text-amber-600" />
              <span>පැකේජ</span>
            </a>
          )}

          {/* Category 6: Support */}
          <button
            type="button"
            data-active={activeView === 'support'}
            onClick={() => handleNav('support')}
            className={navBtnClass(activeView === 'support')}
          >
            <LifeBuoy className="w-4 h-4 text-rose-600" />
            <span>සහය</span>
          </button>
        </nav>

        {/* Zone 3: Actions & Account controls */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          {currentUser ? (
            <div className="flex items-center gap-1.5 sm:gap-2">
              {currentUser.role === 'admin' ? (
                <button
                  type="button"
                  onClick={() => handleNav('admin')}
                  className={`px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl text-[11px] sm:text-xs font-bold whitespace-nowrap shrink-0 transition-colors flex items-center gap-1 sm:gap-1.5 cursor-pointer ${
                    activeView === 'admin'
                      ? 'bg-[#092B63] text-white shadow-sm'
                      : 'bg-blue-50 text-[#092B63] hover:bg-blue-100 border border-blue-200'
                  }`}
                >
                  <ShieldCheck className="w-4 h-4 text-amber-500 shrink-0" />
                  <span className="sm:hidden">Admin</span>
                  <span className="hidden sm:inline">Admin Panel</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleNav('dashboard')}
                  className={`px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl text-[11px] sm:text-xs font-bold whitespace-nowrap shrink-0 transition-colors flex items-center gap-1 sm:gap-1.5 cursor-pointer ${
                    activeView === 'dashboard'
                      ? 'bg-[#092B63] text-white shadow-sm'
                      : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
                  }`}
                >
                  <LayoutDashboard className="w-4 h-4 shrink-0" />
                  <span className="sm:hidden">Dashboard</span>
                  <span className="hidden sm:inline">මගේ Dashboard</span>
                </button>
              )}

              <div className="hidden xl:flex flex-col text-right">
                <span className="text-xs font-bold text-slate-900 truncate max-w-[120px]">
                  {currentUser.name}
                </span>
                <span className="text-[10px] font-semibold text-emerald-600 uppercase">
                  {currentUser.role === 'admin' ? 'Administrator' : `${currentUser.packageTier} Plan`}
                </span>
              </div>

              <button
                type="button"
                onClick={logout}
                className="p-2 text-slate-600 hover:text-red-600 hover:bg-red-50 rounded-xl transition-colors cursor-pointer"
                title="ඉවත් වන්න (Logout)"
                aria-label="Logout"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 sm:gap-2">
              <a
                href="/login"
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                  e.preventDefault();
                  handleNav('login');
                }}
                className={`px-2.5 sm:px-3.5 py-2 text-xs font-bold rounded-xl transition-colors whitespace-nowrap shrink-0 flex items-center gap-1 cursor-pointer ${
                  activeView === 'login'
                    ? 'bg-[#092B63] text-white shadow-xs'
                    : 'text-[#092B63] bg-slate-100 hover:bg-slate-200'
                }`}
              >
                <LogIn className="w-3.5 h-3.5 shrink-0" />
                <span>Login</span>
              </a>
              <a
                href="/register"
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                  e.preventDefault();
                  handleNav('register');
                }}
                className={`px-2.5 sm:px-4 py-2 text-[11px] sm:text-xs font-bold rounded-xl transition-colors whitespace-nowrap shrink-0 shadow-xs flex items-center gap-1 sm:gap-1.5 cursor-pointer ${
                  activeView === 'register'
                    ? 'bg-[#C51D3A] text-white'
                    : 'text-white bg-[#092B63] hover:bg-[#164B9B]'
                }`}
              >
                <UserPlus className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span>Register</span>
              </a>
            </div>
          )}

          {/* Mobile / Tablet menu hamburger */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="lg:hidden p-2 text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-xl cursor-pointer shrink-0 transition-colors"
            aria-label="Toggle Menu"
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Animated Mobile / Tablet Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="mobile-drawer-enter lg:hidden border-t border-slate-200 bg-white px-3 sm:px-4 pt-3 pb-6 space-y-2 max-h-[calc(100dvh-4rem)] overflow-y-auto shadow-lg">
          {currentUser?.role === 'student' ? (
            <button
              type="button"
              onClick={() => handleNav('dashboard')}
              className="w-full text-left px-3.5 py-2.5 font-bold text-[#092B63] bg-blue-50 rounded-xl flex items-center gap-2.5 text-sm"
            >
              <LayoutDashboard className="w-4 h-4 shrink-0" />
              <span>මගේ Dashboard</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleNav('home')}
              className="w-full text-left px-3.5 py-2.5 font-bold text-slate-800 hover:bg-slate-50 rounded-xl flex items-center gap-2.5 text-sm"
            >
              <Home className="w-4 h-4 text-[#092B63] shrink-0" />
              <span>මුල් පිටුව</span>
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
                <span>ඉගෙනුම් සම්පත්</span>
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
                <span>විභාග සහ පුහුණු</span>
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
                <span>EPS සේවා &amp; නිවේදන</span>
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
              <span>පැකේජ සහ මිල ගණන්</span>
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
            <span>සහය &amp; Support</span>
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
                <span>Login</span>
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
                <span>Register</span>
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
                  Admin Panel වෙත යන්න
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
                ඉවත් වන්න
              </button>
            </div>
          )}
        </div>
      )}
    </header>
  );
};
