import React from 'react';
import { useApp } from '../context/AppContext';
import { PackagesSection } from './PackagesSection';
import { ArrowLeft, ArrowRight, CreditCard, LogIn, ShoppingCart, UserPlus } from 'lucide-react';

export const PackagesPage: React.FC = () => {
  const {
    currentUser,
    setActiveView,
    openPlanCheckout,
    lecturerVideoCart,
    openLecturerCheckout,
  } = useApp();
  const isStudent = currentUser?.role === 'student';

  return (
    <div className="min-h-[calc(100vh-80px)] bg-white">
      <div className="bg-slate-50 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setActiveView(isStudent ? 'dashboard' : 'home')}
            className="min-h-[44px] sm:min-h-0 py-2 px-3.5 rounded-xl bg-white border border-slate-200 hover:border-[#092B63] text-xs font-bold text-[#092B63] inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{isStudent ? 'ඩෑෂ්බෝඩ් එකට ආපසු' : 'මුල් පිටුවට ආපසු'}</span>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            {!currentUser && (
              <>
                <button
                  type="button"
                  onClick={() => setActiveView('login')}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:border-[#092B63] text-xs font-bold text-[#092B63] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>Login</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveView('register')}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:border-[#092B63] text-xs font-bold text-[#092B63] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Register</span>
                </button>
              </>
            )}
            {lecturerVideoCart.length > 0 && (
              <button
                type="button"
                onClick={() => openLecturerCheckout(lecturerVideoCart, true)}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <ShoppingCart className="w-3.5 h-3.5" />
                <span>Cart ({lecturerVideoCart.length})</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => openPlanCheckout('premium')}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#092B63] hover:bg-[#164B9B] text-white text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <CreditCard className="w-3.5 h-3.5 text-amber-300" />
              <span>Checkout & Upgrade</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      <PackagesSection />
    </div>
  );
};
