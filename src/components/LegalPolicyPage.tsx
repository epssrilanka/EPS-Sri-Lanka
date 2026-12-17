import React, { useState, useEffect } from 'react';
import { ArrowLeft, Globe, Mail, MapPin, Phone, ExternalLink } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  getLegalPolicyDocument,
  LECTURER_LEGAL_POLICY_LINKS,
  LEGAL_POLICY_LINKS,
  PUBLISHER_LEGAL_POLICY_LINKS,
  type LegalLanguage,
  type LegalPolicyKey,
} from '../data/legalPoliciesData';

interface LegalPolicyPageProps {
  policyKey: LegalPolicyKey;
}

const STORAGE_LANG_KEY = 'eps_legal_lang';

export const LegalPolicyPage: React.FC<LegalPolicyPageProps> = ({ policyKey }) => {
  const { setActiveView, currentUser, legalPolicies } = useApp();

  const [language, setLanguage] = useState<LegalLanguage>(() => {
    try {
      const saved = window.sessionStorage.getItem(STORAGE_LANG_KEY);
      if (saved === 'si' || saved === 'en') return saved;
    } catch {}
    return 'en';
  });

  useEffect(() => {
    try {
      window.sessionStorage.setItem(STORAGE_LANG_KEY, language);
    } catch {}
  }, [language]);

  const doc = getLegalPolicyDocument(policyKey, language, legalPolicies);
  const isPublisherPolicy = policyKey === 'publisher_terms' || policyKey === 'publisher_privacy';
  const isLecturerPolicy = policyKey === 'lecturer_terms' || policyKey === 'lecturer_privacy';
  const navLinks = isPublisherPolicy
    ? PUBLISHER_LEGAL_POLICY_LINKS
    : isLecturerPolicy
    ? LECTURER_LEGAL_POLICY_LINKS
    : LEGAL_POLICY_LINKS;

  useEffect(() => {
    const prevTitle = document.title;
    document.title = `${doc.navLabel} | EPS Sri Lanka (EPSSL)`;
    return () => {
      document.title = prevTitle;
    };
  }, [doc.navLabel]);

  const homePath = isPublisherPolicy
    ? '/publisher'
    : isLecturerPolicy
    ? '/lecturer/register'
    : currentUser?.role === 'student'
    ? '/dashboard'
    : '/';
  const handleBackHome = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    if (isPublisherPolicy) {
      setActiveView('publisher');
      return;
    }
    if (isLecturerPolicy) {
      setActiveView('lecturer_register');
      return;
    }
    setActiveView(
      currentUser?.role === 'student'
        ? 'dashboard'
        : currentUser?.role === 'admin'
        ? 'admin'
        : 'home'
    );
  };

  const handlePolicyLinkClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    targetKey: LegalPolicyKey
  ) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    setActiveView(targetKey);
  };

  const renderBulletList = (items?: string[], ordered?: boolean) => {
    if (!items || items.length === 0) return null;
    if (ordered) {
      return (
        <ol className="space-y-2 pl-5 list-decimal text-[15px] leading-[1.75] text-slate-700 marker:text-[#092B63] marker:font-semibold">
          {items.map((item, idx) => (
            <li key={idx} className="pl-1">
              {item}
            </li>
          ))}
        </ol>
      );
    }
    return (
      <ul className="space-y-2 pl-5 list-disc text-[15px] leading-[1.75] text-slate-700 marker:text-[#092B63]">
        {items.map((item, idx) => (
          <li key={idx} className="pl-1">
            {item}
          </li>
        ))}
      </ul>
    );
  };

  return (
    <div className="bg-slate-50/70 min-h-[calc(100vh-8rem)] border-t border-slate-100">
      {/* Sticky / Clean Legal Utility & Language Bar */}
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 min-w-0">
            <a
              href={homePath}
              onClick={handleBackHome}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#092B63] hover:text-[#164B9B] hover:underline underline-offset-4 whitespace-nowrap shrink-0 min-h-[40px]"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" />
              <span>
                {isPublisherPolicy
                  ? language === 'si'
                    ? 'පබ්ලිෂර් පුවරුවට ආපසු'
                    : 'Back to Publisher Portal'
                  : isLecturerPolicy
                  ? language === 'si'
                    ? 'කථිකාචාර්ය ලියාපදිංචියට ආපසු'
                    : 'Back to Lecturer Registration'
                  : language === 'si'
                  ? currentUser?.role === 'student'
                    ? 'Dashboard වෙත ආපසු'
                    : 'මුල් පිටුවට ආපසු'
                  : currentUser?.role === 'student'
                  ? 'Back to Dashboard'
                  : 'Back to Home'}
              </span>
            </a>

            <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
              /
            </span>

            <nav
              aria-label="Legal Policy Pages"
              className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm font-medium"
            >
              {navLinks.map((link) => {
                const isActive = link.key === policyKey;
                const label = language === 'si' ? link.labelSi : link.labelEn;
                return (
                  <a
                    key={link.key}
                    href={link.path}
                    onClick={(e) => handlePolicyLinkClick(e, link.key)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`py-1.5 transition-colors whitespace-nowrap ${
                      isActive
                        ? 'text-[#092B63] font-bold border-b-2 border-[#092B63]'
                        : 'text-slate-600 hover:text-slate-900 hover:underline underline-offset-4'
                    }`}
                  >
                    {label}
                  </a>
                );
              })}
            </nav>
          </div>

          {/* Language Toggle (Sinhala / English) */}
          <div
            className="flex items-center gap-2 self-start sm:self-auto shrink-0"
            role="group"
            aria-label={language === 'si' ? 'භාෂාව තෝරන්න' : 'Select language'}
          >
            <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 whitespace-nowrap">
              <Globe className="w-3.5 h-3.5 text-slate-400" />
              <span>{language === 'si' ? 'භාෂාව:' : 'Language:'}</span>
            </span>
            <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg border border-slate-200">
              <button
                type="button"
                onClick={() => setLanguage('en')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[36px] ${
                  language === 'en'
                    ? 'bg-white text-[#092B63] shadow-xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => setLanguage('si')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[36px] ${
                  language === 'si'
                    ? 'bg-white text-[#092B63] shadow-xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                සිංහල
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Document Body Container */}
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        <div className="grid grid-cols-1 lg:grid-cols-[240px_1fr] gap-8 lg:gap-10 items-start">
          {/* Desktop Section Outline Sidebar */}
          <aside className="hidden lg:block sticky top-32 bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-slate-500">
                {language === 'si' ? 'පටුන' : 'On this page'}
              </p>
              <p className="text-sm font-bold text-slate-900 leading-snug">{doc.navLabel}</p>
            </div>
            <nav aria-label="Document Sections" className="border-t border-slate-100 pt-3">
              <ul className="space-y-1.5 text-xs">
                {doc.sections.map((sec) => (
                  <li key={sec.id}>
                    <a
                      href={`#${sec.id}`}
                      onClick={(e) => {
                        e.preventDefault();
                        document
                          .getElementById(sec.id)
                          ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                      }}
                      className="block py-1 text-slate-600 hover:text-[#092B63] transition-colors leading-snug"
                    >
                      {sec.heading}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          </aside>

          {/* Main Policy Article */}
          <article className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-8 lg:p-10 min-w-0">
            {/* Document Header */}
            <header className="pb-6 border-b border-slate-200 space-y-2.5">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-slate-500">
                <span>{doc.brandTitle}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{doc.effectiveDateLabel}</span>
                <span aria-hidden="true">·</span>
                <span>{doc.path}</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight text-balance">
                {doc.title}
              </h1>
            </header>

            {/* Sections */}
            <div className="divide-y divide-slate-200">
              {doc.sections.map((section) => (
                <section
                  key={section.id}
                  id={section.id}
                  className="py-7 first:pt-7 last:pb-2 scroll-mt-28 space-y-4 max-w-[68ch]"
                >
                  <h2 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
                    {section.heading}
                  </h2>

                  {/* Render leading paragraphs interleaved deterministically with lists */}
                  {(() => {
                    const pList = section.paragraphs || [];
                    const bAfter =
                      section.bullets && section.bullets.length > 0
                        ? section.bulletsAfter ?? Math.max(0, pList.length - 1)
                        : -99;
                    const oAfter =
                      section.orderedItems && section.orderedItems.length > 0
                        ? section.orderedAfter ?? Math.max(0, pList.length - 1)
                        : -99;

                    if (pList.length === 0) {
                      return (
                        <>
                          {renderBulletList(section.bullets, false)}
                          {renderBulletList(section.orderedItems, true)}
                        </>
                      );
                    }

                    return pList.map((p, idx) => (
                      <React.Fragment key={idx}>
                        <p className="text-[15px] leading-[1.75] text-slate-700">{p}</p>
                        {bAfter === idx && renderBulletList(section.bullets, false)}
                        {oAfter === idx && renderBulletList(section.orderedItems, true)}
                      </React.Fragment>
                    ));
                  })()}

                  {/* Subsections (Pricing Tiers, Refund Exceptions, Payment Methods) */}
                  {section.subsections && section.subsections.length > 0 && (
                    <div className="space-y-5 pt-2">
                      {section.subsections.map((sub, sIdx) => (
                        <div
                          key={sIdx}
                          className="bg-slate-50 border border-slate-200/90 rounded-xl p-4 sm:p-5 space-y-3"
                        >
                          <h3 className="text-base font-bold text-[#092B63] tabular-nums">
                            {sub.title}
                          </h3>
                          {sub.paragraphs?.map((sp, spIdx) => (
                            <p key={spIdx} className="text-[15px] leading-[1.7] text-slate-700">
                              {sp}
                            </p>
                          ))}
                          {renderBulletList(sub.bullets, false)}
                          {sub.note && (
                            <p className="text-xs sm:text-[13px] leading-relaxed text-slate-600 pt-1 border-t border-slate-200">
                              {sub.note}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Contact / Organization Details Block */}
                  {section.highlights && section.highlights.length > 0 && (
                    <dl className="bg-slate-50 border border-slate-200 rounded-xl divide-y divide-slate-200 text-sm">
                      {section.highlights.map((item, hIdx) => {
                        const isEmail = item.value.includes('@');
                        const isUrl = item.value.startsWith('http');
                        const isPhone = /0719591100/.test(item.value);
                        return (
                          <div
                            key={hIdx}
                            className="px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-4"
                          >
                            <dt className="font-semibold text-slate-600 shrink-0">{item.label}</dt>
                            <dd className="text-slate-900 font-medium break-words">
                              {isEmail ? (
                                <a
                                  href={`mailto:${item.value}`}
                                  className="inline-flex items-center gap-1.5 text-[#092B63] hover:underline"
                                >
                                  <Mail className="w-3.5 h-3.5 shrink-0" />
                                  <span>{item.value}</span>
                                </a>
                              ) : isUrl ? (
                                <a
                                  href={item.value}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 text-[#092B63] hover:underline break-all"
                                >
                                  <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                                  <span>{item.value}</span>
                                </a>
                              ) : isPhone ? (
                                <a
                                  href="https://wa.me/94719591100"
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 text-[#092B63] hover:underline tabular-nums"
                                >
                                  <Phone className="w-3.5 h-3.5 shrink-0" />
                                  <span>{item.value}</span>
                                </a>
                              ) : item.label.toLowerCase().includes('address') ||
                                item.label.includes('ලිපිනය') ? (
                                <span className="inline-flex items-start gap-1.5">
                                  <MapPin className="w-3.5 h-3.5 shrink-0 mt-1 text-slate-500" />
                                  <span>{item.value}</span>
                                </span>
                              ) : (
                                item.value
                              )}
                            </dd>
                          </div>
                        );
                      })}
                    </dl>
                  )}
                </section>
              ))}
            </div>

            {/* Bottom Policy Cross-Navigation */}
            <div className="mt-10 pt-6 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="text-xs text-slate-500">
                © 2026 EPS Sri Lanka (EPSSL). All Rights Reserved.
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-semibold">
                {navLinks.map((link) => (
                  <a
                    key={link.key}
                    href={link.path}
                    onClick={(e) => handlePolicyLinkClick(e, link.key)}
                    className={`transition-colors whitespace-nowrap ${
                      link.key === policyKey
                        ? 'text-[#092B63] font-bold underline underline-offset-4'
                        : 'text-slate-600 hover:text-[#092B63] hover:underline underline-offset-4'
                    }`}
                  >
                    {language === 'si' ? link.labelSi : link.labelEn}
                  </a>
                ))}
              </div>
            </div>
          </article>
        </div>
      </div>
    </div>
  );
};
