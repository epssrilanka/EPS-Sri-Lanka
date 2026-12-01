import React from 'react';
import { useApp } from '../context/AppContext';

export const Footer: React.FC = () => {
  const { setActiveView, packages } = useApp();

  return (
    <footer className="bg-[#071D42] text-slate-300 pt-16 pb-12 border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          {/* Brand Col */}
          <div className="lg:col-span-2 space-y-4">
            <button onClick={() => setActiveView('home')} className="block text-left group cursor-pointer max-w-full" title="EPS Sri Lanka">
              <div className="bg-white/95 hover:bg-white rounded-2xl p-2.5 inline-block shadow-md transition-colors max-w-full">
                <img
                  src="/assets/logo-optimized.webp"
                  alt="EPS Sri Lanka - Your Korean Dream, Our Support"
                  loading="lazy"
                  decoding="async"
                  className="h-14 sm:h-16 w-auto max-w-full sm:max-w-[240px] object-contain"
                />
              </div>
            </button>

            <p className="text-xs text-slate-200 max-w-sm leading-relaxed">
              ශ්‍රී ලංකාවේ සිසුන්ට EPS-TOPIK කොරියානු භාෂා ප්‍රවීණතා විභාගය සඳහා අවශ්‍ය නිල පොත්, ශබ්ද පැකේජ, ඩික්ෂනරි වචන මාලාව, ප්‍රශ්න 2,000+ සහ UBT Online Exams සපයන විශ්වාසනීයම ඉගෙනුම් වේදිකාව.
            </p>
          </div>

          {/* Quick Links */}
          <div className="space-y-3 text-xs">
            <h4 className="font-extrabold text-white uppercase tracking-wider">ඉගෙනුම් මෙවලම්</h4>
            <ul className="space-y-2 text-slate-200">
              <li>
                <button onClick={() => setActiveView('ubt_exam')} className="hover:text-white transition-colors cursor-pointer">
                  UBT Online Exams 100+
                </button>
              </li>
              <li>
                <button onClick={() => setActiveView('questions')} className="hover:text-white transition-colors cursor-pointer">
                  ප්‍රශ්න 2,000+ බැංකුව
                </button>
              </li>
              <li>
                <button onClick={() => setActiveView('dictionary')} className="hover:text-white transition-colors cursor-pointer">
                  කොරියානු – සිංහල ඩික්ෂනරිය
                </button>
              </li>
              <li>
                <button onClick={() => setActiveView('books')} className="hover:text-white transition-colors cursor-pointer">
                  පොත් 1 & 2 PDF බාගත කිරීම
                </button>
              </li>
            </ul>
          </div>

          {/* Packages — synced live with PackageConfig prices */}
          <div className="space-y-3 text-xs">
            <h4 className="font-extrabold text-white uppercase tracking-wider">පැකේජ</h4>
            <ul className="space-y-2 text-slate-200">
              {packages.map((pkg) => {
                const isPremium = pkg.tier === 'premium';
                return (
                  <li key={pkg.tier}>
                    <a
                      href="#packages"
                      onClick={(e) => {
                        e.preventDefault();
                        setActiveView('home');
                        setTimeout(() => {
                          document.getElementById('packages')?.scrollIntoView({ behavior: 'smooth' });
                        }, 80);
                      }}
                      className={`transition-colors ${
                        isPremium ? 'text-amber-300 hover:text-amber-200 font-bold' : 'hover:text-white'
                      }`}
                    >
                      {isPremium ? '⭐ ' : ''}
                      {pkg.name} (රු. {pkg.discountedPrice.toLocaleString()})
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="pt-8 border-t border-slate-700 flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] text-slate-300 text-center sm:text-left">
          <div>
            © 2026 EPS Sri Lanka. All Rights Reserved. Sri Lanka to South Korea Foreign Employment & TOPIK Preparation.
          </div>
          <div className="flex items-center gap-4 text-slate-200">
            <span>🇱🇰 ශ්‍රී ලංකා</span>
            <span>⇄</span>
            <span>🇰🇷 දකුණු කොරියාව</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
