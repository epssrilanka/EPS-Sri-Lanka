import React from 'react';
import {
  clearAppCachesAndReload,
  isDynamicImportError,
  triggerGuardedChunkReload,
} from '../utils/lazyWithRetry';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  fallbackTitle?: string;
  resetKey?: string | number;
  onRetry?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

const LEGACY_CACHE_KEYS = [
  'eps_current_user',
  'eps_orders',
  'eps_users',
  'eps_dictionary',
  'eps_questions',
  'eps_exams',
  'eps_study_resources',
  'eps_video_packages',
  'eps_banner_ads',
  'eps_popup_ads',
  'eps_notification_ads',
];

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false });
    }
  }

  componentDidCatch(error: unknown) {
    console.error('[App ErrorBoundary]', error);
    if (isDynamicImportError(error)) {
      triggerGuardedChunkReload('boundary');
    }
  }

  private handleReload = () => {
    if (this.props.onRetry) {
      this.setState({ hasError: false });
      this.props.onRetry();
      return;
    }
    void clearAppCachesAndReload();
  };

  private handleResetAndReload = () => {
    void clearAppCachesAndReload({
      clearStorageKeys: LEGACY_CACHE_KEYS,
      clearSessionStorage: true,
    });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[60vh] bg-slate-50 flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white rounded-3xl border border-slate-200 shadow-lg p-7 text-center space-y-5">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-[#092B63] text-amber-300 font-black text-xl flex items-center justify-center shadow-sm">
              EPS
            </div>
            <div className="space-y-2">
              <h2 className="text-lg font-extrabold text-slate-900">
                {this.props.fallbackTitle || 'පිටුව පූරණය කිරීමේදී තාවකාලික දෝෂයක් ඇතිවිය'}
              </h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                ඔබගේ දුරකථන බ්‍රවුසරයේ තාවකාලික Cache ගැටලුවක් නිසා මෙය සිදුවිය හැක. පහත බොත්තම ඔබා පිටුව නැවත අරඹන්න.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <button
                type="button"
                onClick={this.handleReload}
                className="flex-1 py-2.5 px-4 rounded-xl text-xs font-bold text-white bg-[#092B63] hover:bg-[#164B9B] cursor-pointer"
              >
                නැවත පූරණය කරන්න (Reload)
              </button>
              <button
                type="button"
                onClick={this.handleResetAndReload}
                className="flex-1 py-2.5 px-4 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 cursor-pointer"
              >
                Cache මකා නැවත අරඹන්න
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
