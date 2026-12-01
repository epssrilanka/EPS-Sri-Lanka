import React, { useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { AlertCircle, CheckCircle2, Sparkles, X } from 'lucide-react';

export const NotificationToast: React.FC = () => {
  const { notification, setNotification, setSelectedCheckoutPackage, setActiveModal } = useApp();

  useEffect(() => {
    if (!notification) return;
    const t = setTimeout(() => {
      setNotification(null);
    }, 5000);
    return () => clearTimeout(t);
  }, [notification, setNotification]);

  if (!notification) return null;

  const isUpgradePrompt = notification.includes('පැකේජයක් මිළදී ගන්න');

  return (
    <div
      className={`fixed bottom-3 left-3 right-3 sm:left-auto sm:bottom-6 sm:right-6 z-[90] w-auto sm:w-full max-w-full sm:max-w-md px-3.5 sm:px-4 py-3 sm:py-3.5 rounded-2xl shadow-2xl border flex items-center justify-between gap-2.5 sm:gap-3 text-xs font-semibold animate-in fade-in slide-in-from-bottom-3 duration-200 ${
        isUpgradePrompt
          ? 'bg-amber-950 text-amber-50 border-amber-400/70'
          : 'bg-[#092B63] text-white border-blue-400/40'
      }`}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        {isUpgradePrompt ? (
          <AlertCircle className="w-5 h-5 text-amber-400 shrink-0" />
        ) : (
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
        )}
        <span className="leading-snug">{notification}</span>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        {isUpgradePrompt && (
          <button
            type="button"
            onClick={() => {
              setSelectedCheckoutPackage('silver');
              setActiveModal('checkout');
              setNotification(null);
            }}
            className="px-2.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-black flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <Sparkles className="w-3 h-3" />
            <span>පැකේජ ගන්න</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => setNotification(null)}
          className="p-1 hover:bg-white/10 rounded-lg text-slate-300 hover:text-white cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
