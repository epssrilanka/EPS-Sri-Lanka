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

  const handleNav = (view: 'home' | 'ubt_exam' | 'dashboard' | 'questions' | 'dictionary' | 'admin' | 'books' | 'audio') => {
    setActiveView(view);
    setMobileMenuOpen(false);
  };

  return (
    <>
      {/* Main Navigation - Strict 3-Zone Contract */}
      <header className="sticky top-0 z-40 bg-white lg:bg-white/95 lg:backdrop-blur-md border-b border-slate-200 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-24 sm:h-28 flex items-center justify-between gap-6">
          {/* Zone 1: Full High-Resolution Official PNG Logo */}
          <button
            onClick={() =>
              handleNav(
                currentUser?.role === 'student'
                  ? 'dashboard'
                  : currentUser?.role === 'admin'
                  ? 'admin'
                  : 'home'
              )
            }
            className="flex items-center text-left group focus:outline-none transition-transform hover:opacity-95 shrink-0 cursor-pointer"
            title="EPS Sri Lanka - Your Korean Dream, Our Support"
          >
            <img
              src="/assets/logo-optimized.webp"
              alt="EPS Sri Lanka - Your Korean Dream, Our Support"
              decoding="async"
              fetchPriority="high"
              className="h-[72px] sm:h-[88px] md:h-[96px] w-auto max-w-[260px] sm:max-w-[340px] object-contain"
            />
          </button>

          {/* Zone 2: Navigation Links (Single-line, clear Sinhala labels) */}
          <nav className="hidden lg:flex items-center gap-7 text-sm font-semibold text-slate-700">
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
              </>
            )}
          </nav>

          {/* Zone 3: Actions & Account controls */}
          <div className="flex items-center gap-3 shrink-0">
            {currentUser ? (
              <div className="flex items-center gap-2">
                {currentUser.role === 'admin' ? (
                  <button
                    onClick={() => handleNav('admin')}
                    className={`px-3.5 py-2 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-colors flex items-center gap-1.5 ${
                      activeView === 'admin'
                        ? 'bg-[#092B63] text-white shadow-sm'
                        : 'bg-blue-50 text-[#092B63] hover:bg-blue-100 border border-blue-200'
                    }`}
                  >
                    <ShieldCheck className="w-4 h-4 text-amber-500" />
                    <span>Admin Panel</span>
                  </button>
                ) : (
                  <button
                    onClick={() => handleNav('dashboard')}
                    className={`px-3.5 py-2 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-colors flex items-center gap-1.5 ${
                      activeView === 'dashboard'
                        ? 'bg-[#092B63] text-white shadow-sm'
                        : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
                    }`}
                  >
                    <LayoutDashboard className="w-4 h-4" />
                    <span>මගේ Dashboard</span>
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
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setActiveModal('login')}
                  className="px-3.5 py-2 text-xs font-bold text-[#092B63] hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0 flex items-center gap-1"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>Login</span>
                </button>
                <button
                  onClick={() => {
                    setSelectedCheckoutPackage('premium');
                    setActiveModal('checkout');
                  }}
                  className="px-4 py-2 text-xs font-bold text-white bg-[#092B63] hover:bg-[#164B9B] rounded-lg transition-colors whitespace-nowrap shrink-0 shadow-xs flex items-center gap-1.5"
                >
                  <UserCheck className="w-3.5 h-3.5 text-amber-300" />
                  <span>පැකේජ ලබාගන්න</span>
                </button>
              </div>
            )}

            {/* Mobile menu hamburger */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-2 text-slate-700 hover:bg-slate-100 rounded-lg"
              aria-label="Toggle Menu"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-slate-200 bg-white px-4 pt-3 pb-6 space-y-2">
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
