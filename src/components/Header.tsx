import React, { useEffect, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  BookOpen,
  ChevronDown,
  FileQuestion,
  GraduationCap,
  Languages,
  LayoutDashboard,
  LifeBuoy,
  LogIn,
  LogOut,
  Menu,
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
  const [moreDropdownOpen, setMoreDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setMoreDropdownOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMoreDropdownOpen(false);
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const handleNav = (view: HeaderNavTarget) => {
    setActiveView(view);
    setMobileMenuOpen(false);
    setMoreDropdownOpen(false);
  };

  const navBtnClass = (isActive: boolean) =>
    `nav-item-animated px-2 py-1.5 rounded-lg text-[13px] font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
      isActive
        ? 'text-[#092B63] font-extrabold bg-blue-50/70'
        : 'text-slate-700 hover:text-[#092B63] hover:bg-slate-50'
    }`;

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
            className="h-12 sm:h-16 md:h-20 w-auto max-w-[130px] sm:max-w-[220px] xl:max-w-[260px] object-contain"
          />
        </button>

        {/* Zone 2: Clean Single-Line Navigation Links */}
        <nav className="hidden xl:flex items-center gap-1.5 2xl:gap-2.5" aria-label="Main Navigation">
          {currentUser?.role === 'student' ? (
            <>
              <button
                type="button"
                data-active={activeView === 'dashboard'}
                onClick={() => handleNav('dashboard')}
                className={navBtnClass(activeView === 'dashboard')}
              >
                <LayoutDashboard className="w-4 h-4 text-[#092B63]" />
                <span>ප්‍රධාන පුවරුව</span>
              </button>
              <button
                type="button"
                data-active={activeView === 'beginner'}
                onClick={() => handleNav('beginner')}
                className={navBtnClass(activeView === 'beginner')}
              >
                <Languages className="w-4 h-4 text-[#C51D3A]" />
                <span>මුල සිට ඉගෙනුම</span>
              </button>
              <button
                type="button"
                data-active={activeView === 'ubt_exam'}
                onClick={() => handleNav('ubt_exam')}
                className={navBtnClass(activeView === 'ubt_exam')}
              >
                <GraduationCap className="w-4 h-4 text-[#164B9B]" />
                <span>UBT විභාග</span>
              </button>
              <button
                type="button"
                data-active={activeView === 'questions'}
                onClick={() => handleNav('questions')}
                className={navBtnClass(activeView === 'questions')}
              >
                <FileQuestion className="w-4 h-4 text-emerald-600" />
                <span>ප්‍රශ්න බැංකුව</span>
              </button>
              <button
                type="button"
                data-active={activeView === 'dictionary'}
                onClick={() => handleNav('dictionary')}
                className={navBtnClass(activeView === 'dictionary')}
              >
                <Search className="w-4 h-4 text-amber-600" />
                <span>ඩික්ෂනරිය</span>
              </button>
              <button
                type="button"
                data-active={activeView === 'videos'}
                onClick={() => handleNav('videos')}
                className={navBtnClass(activeView === 'videos')}
              >
                <Video className="w-4 h-4 text-indigo-600" />
                <span>වීඩියෝ පාඨමාලා</span>
              </button>
              <button
                type="button"
                data-active={activeView === 'books'}
                onClick={() => handleNav('books')}
                className={navBtnClass(activeView === 'books')}
              >
                <BookOpen className="w-4 h-4 text-blue-600" />
                <span>පොත් & ශබ්ද</span>
              </button>
              <button
                type="button"
                data-active={activeView === 'support'}
                onClick={() => handleNav('support')}
                className={navBtnClass(activeView === 'support')}
              >
                <LifeBuoy className="w-4 h-4 text-rose-600" />
                <span>Support</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                data-active={activeView === 'home'}
                onClick={() => handleNav('home')}
                className={navBtnClass(activeView === 'home')}
              >
                <span>මුල් පිටුව</span>
              </button>
              <button
                type="button"
                data-active={activeView === 'beginner'}
                onClick={() => handleNav('beginner')}
                className={navBtnClass(activeView === 'beginner')}
              >
                <Languages className="w-4 h-4 text-[#C51D3A]" />
                <span>මුල සිට</span>
              </button>
              <button
                type="button"
                data-active={activeView === 'ubt_exam'}
                onClick={() => handleNav('ubt_exam')}
                className={navBtnClass(activeView === 'ubt_exam')}
              >
                <GraduationCap className="w-4 h-4 text-[#164B9B]" />
                <span>UBT Exams</span>
              </button>
              <button
                type="button"
                data-active={activeView === 'questions'}
                onClick={() => handleNav('questions')}
                className={navBtnClass(activeView === 'questions')}
              >
                <FileQuestion className="w-4 h-4 text-emerald-600" />
                <span>ප්‍රශ්න 2000+</span>
              </button>
              <button
                type="button"
                data-active={activeView === 'dictionary'}
                onClick={() => handleNav('dictionary')}
                className={navBtnClass(activeView === 'dictionary')}
              >
                <Search className="w-4 h-4 text-amber-600" />
                <span>ඩික්ෂනරිය</span>
              </button>
              <button
                type="button"
                data-active={activeView === 'videos'}
                onClick={() => handleNav('videos')}
                className={navBtnClass(activeView === 'videos')}
              >
                <Video className="w-4 h-4 text-indigo-600" />
                <span>වීඩියෝ පාඨමාලා</span>
              </button>
              <button
                type="button"
                data-active={activeView === 'books'}
                onClick={() => handleNav('books')}
                className={navBtnClass(activeView === 'books')}
              >
                <BookOpen className="w-4 h-4 text-blue-600" />
                <span>පොත් & ශබ්ද</span>
              </button>
              <a
                href="#packages"
                onClick={(e) => {
                  if (activeView !== 'home') {
                    e.preventDefault();
                    setActiveView('home');
                    setTimeout(() => {
                      document.getElementById('packages')?.scrollIntoView({ behavior: 'smooth' });
                    }, 100);
                  }
                }}
                className={navBtnClass(false)}
              >
                <span>පැකේජ</span>
              </a>

              {/* Portals & Support Dropdown */}
              <div className="relative" ref={dropdownRef}>
                <button
                  type="button"
                  aria-expanded={moreDropdownOpen}
                  onClick={() => setMoreDropdownOpen((v) => !v)}
                  className={navBtnClass(activeView === 'support')}
                >
                  <span>තවත්</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform duration-200 ${
                      moreDropdownOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {moreDropdownOpen && (
                  <div className="nav-dropdown-enter absolute right-0 mt-2 w-60 bg-white rounded-2xl border border-slate-200 shadow-xl p-1.5 z-50">
                    <button
                      type="button"
                      onClick={() => handleNav('support')}
                      className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-slate-50 text-xs font-bold text-slate-800 flex items-center gap-2.5 cursor-pointer transition-colors"
                    >
                      <LifeBuoy className="w-4 h-4 text-rose-600 shrink-0" />
                      <div>
                        <div>Support &amp; පැමිණිලි</div>
                        <div className="text-[10px] font-normal text-slate-500">ගැටලු සහ උදව්</div>
                      </div>
                    </button>
                  </div>
                )}
              </div>
            </>
          )}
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

              <div className="hidden sm:flex flex-col text-right">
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

          {/* Mobile menu hamburger */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="xl:hidden p-2 text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-xl cursor-pointer shrink-0 transition-colors"
            aria-label="Toggle Menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Animated Mobile Nav Drawer */}
      {mobileMenuOpen && (
        <div className="mobile-drawer-enter xl:hidden border-t border-slate-200 bg-white px-4 pt-3 pb-6 space-y-1.5 max-h-[calc(100dvh-4.5rem)] overflow-y-auto shadow-lg">
          {currentUser?.role !== 'student' && (
            <button
              type="button"
              onClick={() => handleNav('home')}
              className="w-full text-left px-3 py-2.5 font-semibold text-slate-800 hover:bg-slate-50 rounded-xl"
            >
              මුල් පිටුව
            </button>
          )}

          {currentUser?.role === 'student' && (
            <button
              type="button"
              onClick={() => handleNav('dashboard')}
              className="w-full text-left px-3 py-2.5 font-bold text-[#092B63] bg-blue-50 rounded-xl flex items-center gap-2"
            >
              <LayoutDashboard className="w-4 h-4" />
              <span>ප්‍රධාන පුවරුව (Dashboard Overview)</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => handleNav('beginner')}
            className="w-full text-left px-3 py-2.5 font-bold text-[#C51D3A] bg-rose-50/70 hover:bg-rose-50 rounded-xl flex items-center gap-2"
          >
            <Languages className="w-4 h-4 text-[#C51D3A]" />
            <span>මුල සිට කොරියානු ඉගෙනුම (Beginners)</span>
          </button>

          <button
            type="button"
            onClick={() => handleNav('ubt_exam')}
            className="w-full text-left px-3 py-2.5 font-medium text-slate-800 hover:bg-slate-50 rounded-xl flex items-center gap-2"
          >
            <GraduationCap className="w-4 h-4 text-blue-700" />
            <span>UBT Exams (Online විභාග)</span>
          </button>
          <button
            type="button"
            onClick={() => handleNav('questions')}
            className="w-full text-left px-3 py-2.5 font-medium text-slate-800 hover:bg-slate-50 rounded-xl flex items-center gap-2"
          >
            <FileQuestion className="w-4 h-4 text-emerald-600" />
            <span>ප්‍රශ්න බැංකුව (2000+)</span>
          </button>
          <button
            type="button"
            onClick={() => handleNav('dictionary')}
            className="w-full text-left px-3 py-2.5 font-medium text-slate-800 hover:bg-slate-50 rounded-xl flex items-center gap-2"
          >
            <Search className="w-4 h-4 text-amber-600" />
            <span>කොරියානු-සිංහල ඩික්ෂනරිය</span>
          </button>
          <button
            type="button"
            onClick={() => handleNav('videos')}
            className="w-full text-left px-3 py-2.5 font-bold text-indigo-800 bg-indigo-50/70 hover:bg-indigo-50 rounded-xl flex items-center gap-2"
          >
            <Video className="w-4 h-4 text-indigo-600" />
            <span>වීඩියෝ පාඨමාලා (Video Courses)</span>
          </button>
          <button
            type="button"
            onClick={() => handleNav('books')}
            className="w-full text-left px-3 py-2.5 font-medium text-slate-800 hover:bg-slate-50 rounded-xl flex items-center gap-2"
          >
            <BookOpen className="w-4 h-4 text-blue-600" />
            <span>නොමිලේ පොත් &amp; Audio Pack</span>
          </button>
          <button
            type="button"
            onClick={() => handleNav('support')}
            className="w-full text-left px-3 py-2.5 font-medium text-slate-800 hover:bg-slate-50 rounded-xl flex items-center gap-2"
          >
            <LifeBuoy className="w-4 h-4 text-rose-600" />
            <span>Support &amp; පැමිණිලි</span>
          </button>

          {currentUser && (
            <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
              {currentUser.role === 'admin' ? (
                <button
                  type="button"
                  onClick={() => handleNav('admin')}
                  className="flex-1 text-left px-3 py-2 font-bold text-blue-900 bg-blue-50 rounded-xl"
                >
                  Admin Panel වෙත යන්න
                </button>
              ) : (
                <div className="px-3 py-1 text-xs text-slate-600 font-semibold">
                  {currentUser.name} · {currentUser.packageTier.toUpperCase()}
                </div>
              )}
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  logout();
                }}
                className="px-3 py-2 text-xs font-bold text-red-600 bg-red-50 rounded-xl"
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
