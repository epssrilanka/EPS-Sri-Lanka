import React from 'react';
import { useApp, type AppViewType } from '../context/AppContext';
import { LEGAL_POLICY_LINKS } from '../data/legalPoliciesData';
import type { EpsServiceTabKey } from '../types';

export const Footer: React.FC = () => {
  const { activeView, setActiveView, selectedEpsServiceTab, openEpsService, packages, currentUser } = useApp();

  const handleRouteNav = (
    e: React.MouseEvent<HTMLAnchorElement>,
    view: AppViewType
  ) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    setActiveView(view);
  };

  const handleEpsRouteNav = (
    e: React.MouseEvent<HTMLAnchorElement>,
    tab: EpsServiceTabKey
  ) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    openEpsService(tab);
  };

  const linkClass = (isActive: boolean, accent = false) =>
    `inline-block transition-colors hover:underline underline-offset-4 ${
      isActive
        ? 'text-amber-300 font-bold'
        : accent
        ? 'text-amber-300 hover:text-amber-200 font-semibold'
        : 'text-slate-200 hover:text-white'
    }`;

  const learningLinks: Array<{ view: AppViewType; href: string; label: string }> = [
    { view: 'beginner', href: '/beginner-korean', label: 'මුල සිට කොරියානු (Beginner Korean)' },
    { view: 'ubt_exam', href: '/ubt-exams', label: 'UBT Online Exams 100+' },
    { view: 'questions', href: '/question-bank', label: 'ප්‍රශ්න 2,000+ (Question Bank)' },
    { view: 'dictionary', href: '/dictionary', label: 'කොරියානු – සිංහල Dictionary' },
    { view: 'books', href: '/books-and-audio', label: 'EPS පොත් 1 & 2 (PDF)' },
    { view: 'audio', href: '/audio-pack', label: 'ශබ්ද පට (Audio Pack)' },
    { view: 'videos', href: '/video-courses', label: 'සම්පූර්ණ වීඩියෝ පාඨමාලාව (Video Courses)' },
  ];

  const epsServiceLinks: Array<{ tab: EpsServiceTabKey; href: string; label: string }> = [
    { tab: 'all', href: '/eps-services', label: 'EPS Exam Services Hub' },
    { tab: 'registration', href: '/eps-services/exam-registration', label: 'විභාග ලියාපදිංචිය (Registration)' },
    { tab: 'admission', href: '/eps-services/admission', label: 'Admission Card Portal' },
    { tab: 'dates', href: '/eps-services/exam-dates', label: 'විභාග දින (Exam Dates)' },
    { tab: 'passport', href: '/eps-services/passport', label: 'පාස්පෝට් සේවා (Passport)' },
    { tab: 'news', href: '/eps-services/eps-news', label: 'SLBFE & EPS NEWS' },
  ];

  return (
    <footer className="bg-[#071D42] text-slate-300 pt-14 pb-10 border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Top Brand Row */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6 pb-8 border-b border-slate-700/70">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <a
              href="/"
              onClick={(e) => handleRouteNav(e, 'home')}
              className="inline-block bg-white/95 hover:bg-white rounded-2xl p-2.5 shadow-md transition-colors shrink-0 w-fit"
              title="EPS Sri Lanka"
            >
              <img
                src="/assets/logo-optimized.webp"
                alt="EPS Sri Lanka - Your Korean Dream, Our Support"
                loading="lazy"
                decoding="async"
                className="h-12 sm:h-14 w-auto max-w-[220px] object-contain"
              />
            </a>
            <div className="space-y-1">
              <div className="text-base font-extrabold text-white tracking-tight">
                EPS Sri Lanka
              </div>
              <div className="text-xs font-semibold text-amber-300">
                Your Korean Dream, Our Support
              </div>
              <p className="text-xs text-slate-300 max-w-xl leading-relaxed">
                ශ්‍රී ලංකාවේ සිසුන්ට EPS-TOPIK කොරියානු භාෂා විභාගය සඳහා අවශ්‍ය නිල පොත්, Audio Pack, ඩික්ෂනරිය, ප්‍රශ්න 2,000+ සහ UBT Online Exams සපයන විශ්වාසනීයම ඉගෙනුම් වේදිකාව.
              </p>
            </div>
          </div>

          {!currentUser && (
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <a
                href="/login"
                onClick={(e) => handleRouteNav(e, 'login')}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-white/10 hover:bg-white/20 text-white border border-white/20 transition-colors whitespace-nowrap"
              >
                Student Login
              </a>
              <a
                href="/register"
                onClick={(e) => handleRouteNav(e, 'register')}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-amber-400 hover:bg-amber-300 text-[#071D42] transition-colors whitespace-nowrap"
              >
                Register Free
              </a>
            </div>
          )}
        </div>

        {/* 4 Cleanly Separated Footer Sections */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          {/* Section 1: Learning & Exams */}
          <div className="space-y-3 text-xs">
            <h4 className="font-extrabold text-white uppercase tracking-wider pb-1 border-b border-slate-700/70">
              ඉගෙනුම් සහ විභාග
            </h4>
            <ul className="space-y-2.5">
              {learningLinks.map((item) => (
                <li key={item.view}>
                  <a
                    href={item.href}
                    onClick={(e) => handleRouteNav(e, item.view)}
                    className={linkClass(activeView === item.view)}
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Section 2: Packages & Student Accounts */}
          <div className="space-y-3 text-xs">
            <h4 className="font-extrabold text-white uppercase tracking-wider pb-1 border-b border-slate-700/70">
              පැකේජ සහ ගිණුම්
            </h4>
            <ul className="space-y-2.5">
              <li>
                <a
                  href="/packages"
                  onClick={(e) => handleRouteNav(e, 'packages')}
                  className={linkClass(activeView === 'packages', true)}
                >
                  පැකේජ සංසන්දනය (Packages)
                </a>
              </li>
              {packages.map((pkg) => (
                <li key={pkg.tier}>
                  <a
                    href="/packages"
                    onClick={(e) => handleRouteNav(e, 'packages')}
                    className={linkClass(false, pkg.tier === 'premium')}
                  >
                    {pkg.tier === 'premium' ? '⭐ ' : ''}
                    {pkg.name} (රු. {pkg.discountedPrice.toLocaleString()})
                  </a>
                </li>
              ))}
              <li>
                <a
                  href="/checkout"
                  onClick={(e) => handleRouteNav(e, 'checkout')}
                  className={linkClass(activeView === 'checkout')}
                >
                  පැකේජ මිලදී ගැනීම් (Checkout)
                </a>
              </li>
              {!currentUser && (
                <>
                  <li>
                    <a
                      href="/login"
                      onClick={(e) => handleRouteNav(e, 'login')}
                      className={linkClass(activeView === 'login')}
                    >
                      Student Login
                    </a>
                  </li>
                  <li>
                    <a
                      href="/register"
                      onClick={(e) => handleRouteNav(e, 'register')}
                      className={linkClass(activeView === 'register')}
                    >
                      Student Register
                    </a>
                  </li>
                </>
              )}
              {currentUser?.role === 'admin' ? (
                <li>
                  <a
                    href="/admin"
                    onClick={(e) => handleRouteNav(e, 'admin')}
                    className={linkClass(activeView === 'admin')}
                  >
                    Admin Panel
                  </a>
                </li>
              ) : (
                <li>
                  <a
                    href="/dashboard"
                    onClick={(e) => handleRouteNav(e, 'dashboard')}
                    className={linkClass(activeView === 'dashboard')}
                  >
                    Student Dashboard
                  </a>
                </li>
              )}
            </ul>
          </div>

          {/* Section 3: EPS Services & NEWS */}
          <div className="space-y-3 text-xs">
            <h4 className="font-extrabold text-white uppercase tracking-wider pb-1 border-b border-slate-700/70">
              EPS සේවා සහ NEWS
            </h4>
            <ul className="space-y-2.5">
              <li>
                <a
                  href="/notifications"
                  onClick={(e) => handleRouteNav(e, 'notices')}
                  className={linkClass(activeView === 'notices', true)}
                >
                  Notifications සහ දැන්වීම්
                </a>
              </li>
              {epsServiceLinks.map((item) => {
                const isActive =
                  activeView === 'eps_services' && selectedEpsServiceTab === item.tab;
                return (
                  <li key={item.tab}>
                    <a
                      href={item.href}
                      onClick={(e) => handleEpsRouteNav(e, item.tab)}
                      className={linkClass(isActive, item.tab === 'news')}
                    >
                      {item.label}
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Section 4: Support, Partner Portals & Legal */}
          <div className="space-y-3 text-xs">
            <h4 className="font-extrabold text-white uppercase tracking-wider pb-1 border-b border-slate-700/70">
              සහය සහ නීතිමය
            </h4>
            <ul className="space-y-2.5">
              <li>
                <a
                  href="/support"
                  onClick={(e) => handleRouteNav(e, 'support')}
                  className={linkClass(activeView === 'support')}
                >
                  Support &amp; පැමිණිලි
                </a>
              </li>
              <li>
                <a
                  href="/publisher"
                  onClick={(e) => handleRouteNav(e, 'publisher')}
                  className={linkClass(activeView === 'publisher')}
                >
                  Publisher Portal
                </a>
              </li>
              <li>
                <a
                  href="/lecturer"
                  onClick={(e) => handleRouteNav(e, 'lecturer')}
                  className={linkClass(activeView === 'lecturer')}
                >
                  Lecturer Portal
                </a>
              </li>
              {LEGAL_POLICY_LINKS.map((link) => (
                <li key={link.key}>
                  <a
                    href={link.path}
                    onClick={(e) => handleRouteNav(e, link.key)}
                    className={linkClass(activeView === link.key)}
                  >
                    {link.labelEn}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="pt-8 border-t border-slate-700 flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] text-slate-300 text-center sm:text-left">
          <div>
            © 2026 EPS Sri Lanka (EPSSL). All Rights Reserved.
          </div>
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-slate-200">
            {LEGAL_POLICY_LINKS.map((link, idx) => (
              <React.Fragment key={link.key}>
                {idx > 0 && (
                  <span className="text-slate-500" aria-hidden="true">
                    ·
                  </span>
                )}
                <a
                  href={link.path}
                  onClick={(e) => handleRouteNav(e, link.key)}
                  className="hover:text-white hover:underline underline-offset-4 transition-colors"
                >
                  {link.labelEn}
                </a>
              </React.Fragment>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
};
