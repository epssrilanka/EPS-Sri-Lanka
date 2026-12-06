import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  BookOpen,
  GraduationCap,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  ShieldCheck,
  UserCheck,
  X,
  FileQuestion,
  Search,
  LifeBuoy,
  Languages,
} from 'lucide-react';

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

  const handleNav = (view: 'home' | 'beginner' | 'ubt_exam' | 'dashboard' | 'questions' | 'dictionary' | 'admin' | 'books' | 'audio' | 'support') => {
    setActiveView(view);
    setMobileMenuOpen(false);
  };

  return (
    <>
      {/* Main Navigation - Strict 3-Zone Contract */}
      <header className="sticky top-0 z-40 bg-white lg:bg-white/95 lg:backdrop-blur-md border-b border-slate-200 shadow-xs">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 sm:h-24 md:h-28 flex items-center justify-between gap-2 sm:gap-4">
          {/* Zone 1: Full High-Resolution Official PNG Logo */}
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
            className="flex items-center text-left group bg-transparent focus:outline-none transition-transform hover:opacity-95 shrink-0 min-w-0 cursor-pointer"
            title="EPS Sri Lanka - Your Korean Dream, Our Support"
          >
            <img
              src="/assets/logo-optimized.webp"
              alt="EPS Sri Lanka - Your Korean Dream, Our Support"
              decoding="async"
              fetchPriority="high"
              className="h-12 sm:h-[84px] md:h-[92px] w-auto max-w-[130px] sm:max-w-[260px] xl:max-w-[320px] object-contain"
            />
          </button>

          {/* Zone 2: Navigation Links (Single-line, clear Sinhala labels) */}
          <nav className="hidden xl:flex items-center gap-4 2xl:gap-6 text-sm font-semibold text-slate-700">
            {currentUser?.role === 'student' ? (
              <>
                <button
                  onClick={() => handleNav('dashboard')}
                  className={`hover:text-[#092B63] transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
                    activeView === 'dashboard' ? 'text-[#092B63] font-bold border-b-2 border-[#092B63] pb-1' : ''
                  }`}
                >
                  <LayoutDashboard className="w-4 h-4 text-[#092B63]" />
                  <span>ප්‍රධාන පුවරුව</span>
                </button>
                <button
                  onClick={() => handleNav('beginner')}
                  className={`hover:text-[#092B63] transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
                    activeView === 'beginner' ? 'text-[#092B63] font-bold border-b-2 border-[#092B63] pb-1' : ''
                  }`}
                >
                  <Languages className="w-4 h-4 text-[#C51D3A]" />
                  <span>මුල සිට ඉගෙනුම</span>
                </button>
                <button
                  onClick={() => handleNav('ubt_exam')}
                  className={`hover:text-[#092B63] transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
                    activeView === 'ubt_exam' ? 'text-[#092B63] font-bold border-b-2 border-[#092B63] pb-1' : ''
                  }`}
                >
                  <GraduationCap className="w-4 h-4 text-[#164B9B]" />
                  <span>UBT විභාග</span>
                </button>
                <button
                  onClick={() => handleNav('questions')}
                  className={`hover:text-[#092B63] transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
                    activeView === 'questions' ? 'text-[#092B63] font-bold border-b-2 border-[#092B63] pb-1' : ''
                  }`}
                >
                  <FileQuestion className="w-4 h-4 text-emerald-600" />
                  <span>ප්‍රශ්න බැංකුව</span>
                </button>
                <button
                  onClick={() => handleNav('dictionary')}
                  className={`hover:text-[#092B63] transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
                    activeView === 'dictionary' ? 'text-[#092B63] font-bold border-b-2 border-[#092B63] pb-1' : ''
                  }`}
                >
                  <Search className="w-4 h-4 text-amber-600" />
                  <span>ඩික්ෂනරිය</span>
                </button>
                <button
                  onClick={() => handleNav('books')}
                  className={`hover:text-[#092B63] transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
                    activeView === 'books' ? 'text-[#092B63] font-bold border-b-2 border-[#092B63] pb-1' : ''
                  }`}
                >
                  <BookOpen className="w-4 h-4 text-blue-600" />
                  <span>පොත් & ශබ්ද</span>
                </button>
                <button
                  onClick={() => handleNav('support')}
                  className={`hover:text-[#092B63] transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
                    activeView === 'support' ? 'text-[#092B63] font-bold border-b-2 border-[#092B63] pb-1' : ''
                  }`}
                >
                  <LifeBuoy className="w-4 h-4 text-rose-600" />
                  <span>Support</span>
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={() => handleNav('home')}
                  className={`hover:text-[#092B63] transition-colors whitespace-nowrap shrink-0 ${
                    activeView === 'home' ? 'text-[#092B63] font-bold border-b-2 border-[#092B63] pb-1' : ''
                  }`}
                >
                  මුල් පිටුව
                </button>
                <button
                  onClick={() => handleNav('beginner')}
                  className={`hover:text-[#092B63] transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
                    activeView === 'beginner' ? 'text-[#092B63] font-bold border-b-2 border-[#092B63] pb-1' : ''
                  }`}
                >
                  <Languages className="w-4 h-4 text-[#C51D3A]" />
                  <span>මුල සිට ඉගෙනුම</span>
                </button>
                <button
                  onClick={() => handleNav('ubt_exam')}
                  className={`hover:text-[#092B63] transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                    activeView === 'ubt_exam' ? 'text-[#092B63] font-bold border-b-2 border-[#092B63] pb-1' : ''
                  }`}
                >
                  <GraduationCap className="w-4 h-4 text-[#164B9B]" />
                  <span>UBT Exams</span>
                </button>
                <button
                  onClick={() => handleNav('questions')}
                  className={`hover:text-[#092B63] transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                    activeView === 'questions' ? 'text-[#092B63] font-bold border-b-2 border-[#092B63] pb-1' : ''
                  }`}
                >
                  <FileQuestion className="w-4 h-4 text-emerald-600" />
                  <span>ප්‍රශ්න බැංකුව (2000+)</span>
                </button>
                <button
                  onClick={() => handleNav('dictionary')}
                  className={`hover:text-[#092B63] transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                    activeView === 'dictionary' ? 'text-[#092B63] font-bold border-b-2 border-[#092B63] pb-1' : ''
                  }`}
                >
                  <Search className="w-4 h-4 text-amber-600" />
                  <span>ඩික්ෂනරිය</span>
                </button>
                <button
                  onClick={() => handleNav('books')}
                  className={`hover:text-[#092B63] transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                    activeView === 'books' ? 'text-[#092B63] font-bold border-b-2 border-[#092B63] pb-1' : ''
                  }`}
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
                        const el = document.getElementById('packages');
                        if (el) el.scrollIntoView({ behavior: 'smooth' });
                      }, 100);
                    }
                  }}
                  className="hover:text-[#092B63] transition-colors whitespace-nowrap shrink-0"
                >
                  පැකේජ
                </a>
                <button
                  onClick={() => handleNav('support')}
                  className={`hover:text-[#092B63] transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
                    activeView === 'support' ? 'text-[#092B63] font-bold border-b-2 border-[#092B63] pb-1' : ''
                  }`}
                >
                  <LifeBuoy className="w-4 h-4 text-rose-600" />
                  <span>Support</span>
                </button>
              </>
            )}
          </nav>

          {/* Zone 3: Actions & Account controls */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {currentUser ? (
              <div className="flex items-center gap-1.5 sm:gap-2">
                {currentUser.role === 'admin' ? (
                  <button
                    onClick={() => handleNav('admin')}
                    className={`px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-lg text-[11px] sm:text-xs font-bold whitespace-nowrap shrink-0 transition-colors flex items-center gap-1 sm:gap-1.5 cursor-pointer ${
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
                    onClick={() => handleNav('dashboard')}
                    className={`px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-lg text-[11px] sm:text-xs font-bold whitespace-nowrap shrink-0 transition-colors flex items-center gap-1 sm:gap-1.5 cursor-pointer ${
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
                  onClick={logout}
                  className="p-2 text-slate-600 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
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
                  className="px-2.5 sm:px-3.5 py-2 text-xs font-bold text-[#092B63] bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 flex items-center gap-1 cursor-pointer"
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
                  className="px-2.5 sm:px-4 py-2 text-[11px] sm:text-xs font-bold text-white bg-[#092B63] hover:bg-[#164B9B] rounded-lg transition-colors whitespace-nowrap shrink-0 shadow-xs flex items-center gap-1 sm:gap-1.5 cursor-pointer"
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
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="xl:hidden p-2 text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer shrink-0"
              aria-label="Toggle Menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileMenuOpen && (
          <div className="xl:hidden border-t border-slate-200 bg-white px-4 pt-3 pb-6 space-y-2 max-h-[calc(100dvh-4.5rem)] overflow-y-auto shadow-lg">
            {currentUser?.role !== 'student' && (
              <button
                onClick={() => handleNav('home')}
                className="w-full text-left px-3 py-2 font-medium text-slate-800 hover:bg-slate-50 rounded"
              >
                මුල් පිටුව
              </button>
            )}

            {currentUser?.role === 'student' && (
              <button
                onClick={() => handleNav('dashboard')}
                className="w-full text-left px-3 py-2 font-bold text-[#092B63] bg-blue-50 rounded flex items-center gap-2"
              >
                <LayoutDashboard className="w-4 h-4" />
                <span>ප්‍රධාන පුවරුව (Dashboard Overview)</span>
              </button>
            )}

            <button
              onClick={() => handleNav('beginner')}
              className="w-full text-left px-3 py-2 font-bold text-[#C51D3A] bg-rose-50/70 hover:bg-rose-50 rounded flex items-center gap-2"
            >
              <Languages className="w-4 h-4 text-[#C51D3A]" />
              <span>මුල සිට කොරියානු ඉගෙනුම (Beginners)</span>
            </button>

            <button
              onClick={() => handleNav('ubt_exam')}
              className="w-full text-left px-3 py-2 font-medium text-slate-800 hover:bg-slate-50 rounded flex items-center gap-2"
            >
              <GraduationCap className="w-4 h-4 text-blue-700" />
              <span>UBT Exams (Online විභාග)</span>
            </button>
            <button
              onClick={() => handleNav('questions')}
              className="w-full text-left px-3 py-2 font-medium text-slate-800 hover:bg-slate-50 rounded flex items-center gap-2"
            >
              <FileQuestion className="w-4 h-4 text-emerald-600" />
              <span>ප්‍රශ්න බැංකුව (2000+)</span>
            </button>
            <button
              onClick={() => handleNav('dictionary')}
              className="w-full text-left px-3 py-2 font-medium text-slate-800 hover:bg-slate-50 rounded flex items-center gap-2"
            >
              <Search className="w-4 h-4 text-amber-600" />
              <span>කොරියානු-සිංහල ඩික්ෂනරිය</span>
            </button>
            <button
              onClick={() => handleNav('books')}
              className="w-full text-left px-3 py-2 font-medium text-slate-800 hover:bg-slate-50 rounded flex items-center gap-2"
            >
              <BookOpen className="w-4 h-4 text-blue-600" />
              <span>නොමිලේ පොත් & Audio Pack</span>
            </button>
            <button
              onClick={() => handleNav('support')}
              className="w-full text-left px-3 py-2 font-medium text-slate-800 hover:bg-slate-50 rounded flex items-center gap-2"
            >
              <LifeBuoy className="w-4 h-4 text-rose-600" />
              <span>Support &amp; පැමිණිලි</span>
            </button>

            {currentUser && (
              <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                {currentUser.role === 'admin' ? (
                  <button
                    onClick={() => handleNav('admin')}
                    className="flex-1 text-left px-3 py-2 font-bold text-blue-900 bg-blue-50 rounded"
                  >
                    Admin Panel වෙත යන්න
                  </button>
                ) : (
                  <div className="px-3 py-1 text-xs text-slate-600 font-semibold">
                    {currentUser.name} · {currentUser.packageTier.toUpperCase()}
                  </div>
                )}
                <button
                  onClick={() => {
                    setMobileMenuOpen(false);
                    logout();
                  }}
                  className="px-3 py-2 text-xs font-bold text-red-600 bg-red-50 rounded-lg"
                >
                  ඉවත් වන්න
                </button>
              </div>
            )}
          </div>
        )}
      </header>
    </>
  );
};
