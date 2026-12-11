import React, { useEffect, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  BookOpen,
  ChevronDown,
  FileQuestion,
  GraduationCap,
  Home,
  Languages,
  LayoutDashboard,
  LifeBuoy,
  LogIn,
  LogOut,
  Menu,
  Package,
  Search,
  ShieldCheck,
  UserCheck,
  Video,
  X,
} from 'lucide-react';

type HeaderNavTarget =
  | 'home'
  | 'beginner'
  | 'ubt_exam'
  | 'dashboard'
  | 'questions'
  | 'dictionary'
  | 'admin'
  | 'books'
  | 'audio'
  | 'videos'
  | 'support';

type DropdownGroupKey = 'learn' | 'practice';

export const Header: React.FC = () => {
  const {
    currentUser,
    activeView,
    setActiveView,
    setActiveModal,
    setSelectedCheckoutPackage,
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

  const handleScrollToPackages = (e?: React.MouseEvent) => {
    setMobileMenuOpen(false);
    setOpenDropdown(null);
    if (activeView !== 'home') {
      e?.preventDefault();
      setActiveView('home');
      window.setTimeout(() => {
        document.getElementById('packages')?.scrollIntoView({ behavior: 'smooth' });
      }, 120);
    } else {
      e?.preventDefault();
      document.getElementById('packages')?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const isLearnGroupActive = ['beginner', 'books', 'audio', 'dictionary', 'videos'].includes(
    activeView
  );
  const isPracticeGroupActive = ['ubt_exam', 'questions'].includes(activeView);

  const navBtnClass = (isActive: boolean) =>
    `nav-item-animated px-3 py-2 rounded-xl text-[13px] font-bold transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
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
      title: 'පොත් සහ ශබ්ද පට',
      subtitle: 'EPS පොත් 1 & 2 (PDF) සහ Audio Pack',
      icon: <BookOpen className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />,
    },
    {
      target: 'dictionary',
      title: 'කොරියානු ඩික්ෂනරිය',
      subtitle: 'සිංහල අර්ථ හා ශබ්ද උච්චාරණය',
      icon: <Search className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />,
    },
    {
      target: 'videos',
      title: 'පාඩම් 60 වීඩියෝ',
      subtitle: 'සම්පූර්ණ වීඩියෝ පාඨමාලාව (Lifetime)',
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

          {/* Category 4: Packages (Non-student or quick compare) */}
          {currentUser?.role !== 'student' && (
            <a
              href="#packages"
              onClick={handleScrollToPackages}
              className={navBtnClass(false)}
            >
              <Package className="w-4 h-4 text-amber-600" />
              <span>පැකේජ</span>
            </a>
          )}

          {/* Category 5: Support */}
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
              <button
                type="button"
                onClick={() => setActiveModal('login')}
                className="px-2.5 sm:px-3.5 py-2 text-xs font-bold text-[#092B63] bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors whitespace-nowrap shrink-0 flex items-center gap-1 cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Login</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedCheckoutPackage('premium');
                  setActiveModal('checkout');
                }}
                className="px-2.5 sm:px-4 py-2 text-[11px] sm:text-xs font-bold text-white bg-[#092B63] hover:bg-[#164B9B] rounded-xl transition-colors whitespace-nowrap shrink-0 shadow-xs flex items-center gap-1 sm:gap-1.5 cursor-pointer"
              >
                <UserCheck className="w-3.5 h-3.5 text-amber-300" />
                <span>පැකේජ</span>
                <span className="hidden sm:inline">ලබාගන්න</span>
              </button>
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

          {currentUser?.role !== 'student' && (
            <button
              type="button"
              onClick={() => handleScrollToPackages()}
              className="w-full text-left px-3.5 py-2.5 font-bold text-slate-800 hover:bg-slate-50 rounded-xl flex items-center gap-2.5 text-xs"
            >
              <Package className="w-4 h-4 text-amber-600 shrink-0" />
              <span>පැකේජ සහ මිල ගණන්</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => handleNav('support')}
            className="w-full text-left px-3.5 py-2.5 font-bold text-slate-800 hover:bg-slate-50 rounded-xl flex items-center gap-2.5 text-xs"
          >
            <LifeBuoy className="w-4 h-4 text-rose-600 shrink-0" />
            <span>සහය &amp; Support</span>
          </button>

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
