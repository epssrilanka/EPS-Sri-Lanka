import React, { Suspense, useEffect } from 'react';
import { MotionConfig } from 'motion/react';
import { AppProvider, useApp } from './context/AppContext';
import { Header } from './components/Header';
import { Hero } from './components/Hero';
import { FeaturesSection } from './components/FeaturesSection';
import { FreeExamsBanner } from './components/FreeExamsBanner';
import { PackagesSection } from './components/PackagesSection';
import { FreeResourcesSection } from './components/FreeResourcesSection';
import { VisionSection } from './components/VisionSection';
import { DictionarySection } from './components/DictionarySection';
import { QuestionsPractice } from './components/QuestionsPractice';
import { UBTExamSimulator } from './components/UBTExamSimulator';
import { BeginnerKoreanSection } from './components/BeginnerKoreanSection';
import { StudentDashboard } from './components/StudentDashboard';
import { AuthPage } from './components/AuthPage';
import { PackagesPage } from './components/PackagesPage';
import { PackagePurchaseModal } from './components/PackagePurchaseModal';
import { NotificationToast } from './components/NotificationToast';
import { HomeBannerSlider } from './components/HomeBannerSlider';
import { LiveStatsAndReviewsSection } from './components/LiveStatsAndReviewsSection';
import { NotificationAdBanner } from './components/NotificationAdBanner';
import { PopupAdModal } from './components/PopupAdModal';
import { Footer } from './components/Footer';
import { LegalPolicyPage } from './components/LegalPolicyPage';
import { SupportTicketPage } from './components/SupportTicketPage';
import { PayHereReturnPage } from './components/PayHereReturnPage';
import { NoticesAndAnnouncementsPage } from './components/NoticesAndAnnouncementsPage';
import { EpsServicesHubPage } from './components/EpsServicesHubPage';
import { StudentSupportChatWidget } from './components/StudentSupportChatWidget';
import { PublisherSupportChatWidget } from './components/PublisherSupportChatWidget';
import { ErrorBoundary } from './components/ErrorBoundary';
import { lazyWithRetry } from './utils/lazyWithRetry';
import { getSeasonalSchedule } from './utils/seasonalTheme';
import { applySeoMetadata } from './utils/seoConfig';
import { GlobalPageSnowfallCanvas } from './components/SeasonalDecorations';
import { Loader2, Lock, LogIn } from 'lucide-react';

import { VideoPackageSection } from './components/VideoPackageSection';

const AdminPanel = lazyWithRetry(
  () => import('./components/AdminPanel').then((m) => ({ default: m.AdminPanel })),
  'AdminPanel'
);

const PublisherPortalPage = lazyWithRetry(
  () => import('./components/PublisherPortalPage').then((m) => ({ default: m.PublisherPortalPage })),
  'PublisherPortalPage'
);

const PublisherRegisterPage = lazyWithRetry(
  () => import('./components/PublisherRegisterPage').then((m) => ({ default: m.PublisherRegisterPage })),
  'PublisherRegisterPage'
);

const LecturerPortalPage = lazyWithRetry(
  () => import('./components/LecturerPortalPage').then((m) => ({ default: m.LecturerPortalPage })),
  'LecturerPortalPage'
);

const LecturerPromoPage = lazyWithRetry(
  () => import('./components/LecturerPromoPage').then((m) => ({ default: m.LecturerPromoPage })),
  'LecturerPromoPage'
);

const AdminLoadingFallback: React.FC = () => (
  <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3 p-8 text-center">
    <Loader2 className="w-8 h-8 text-[#092B63] animate-spin" />
    <p className="text-sm font-bold text-slate-700">පූරණය වෙමින් පවතී...</p>
  </div>
);

const MainContent: React.FC = () => {
  const { activeView, selectedEpsServiceTab, currentUser } = useApp();

  useEffect(() => {
    applySeoMetadata(activeView, selectedEpsServiceTab);
  }, [activeView, selectedEpsServiceTab]);

  const isStudent = currentUser?.role === 'student';
  const { heroLoginSeason, packagesSeason } = getSeasonalSchedule();
  const isLegalView =
    activeView === 'terms' ||
    activeView === 'privacy' ||
    activeView === 'refund' ||
    activeView === 'publisher_terms' ||
    activeView === 'publisher_privacy' ||
    activeView === 'lecturer_terms' ||
    activeView === 'lecturer_privacy';
  const isAuthView = activeView === 'login' || activeView === 'register';
  const isPackagesView = activeView === 'packages';
  const isThankYouView = activeView === 'thankyou';
  const isCheckoutView = activeView === 'checkout';
  const isNoticesView = activeView === 'notices';
  const isEpsServicesView = activeView === 'eps_services';
  const isPublisherView =
    activeView === 'publisher' ||
    activeView === 'publisher_register' ||
    activeView === 'publisher_terms' ||
    activeView === 'publisher_privacy';
  const isLecturerView =
    activeView === 'lecturer' ||
    activeView === 'lecturer_register' ||
    activeView === 'lecturer_terms' ||
    activeView === 'lecturer_privacy';
  const isLecturerPromoView = activeView === 'lecturer_promo';
  const showFixedSnow =
    (activeView === 'home' && !isStudent) || isAuthView || isPackagesView;

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip flex flex-col bg-white text-slate-900 font-sans selection:bg-blue-100 selection:text-[#092B63]">
      {showFixedSnow && (
        <GlobalPageSnowfallCanvas
          phase={isPackagesView ? packagesSeason : heroLoginSeason}
        />
      )}
      <Header />
      {!isLegalView && !isAuthView && !isThankYouView && !isCheckoutView && !isPublisherView && !isLecturerView && !isLecturerPromoView && <NotificationAdBanner />}

      <main className="flex-1 w-full min-w-0">
        <ErrorBoundary resetKey={`${activeView}-${currentUser?.id || 'guest'}`}>
          {isLegalView ? (
            <LegalPolicyPage policyKey={activeView} />
          ) : isThankYouView ? (
            <PayHereReturnPage />
          ) : isCheckoutView ? (
            <PackagePurchaseModal />
          ) : isPackagesView ? (
            <PackagesPage />
          ) : isNoticesView ? (
            <NoticesAndAnnouncementsPage />
          ) : isEpsServicesView ? (
            <EpsServicesHubPage />
          ) : activeView === 'publisher_register' ? (
            <Suspense fallback={<AdminLoadingFallback />}>
              <PublisherRegisterPage />
            </Suspense>
          ) : isPublisherView ? (
            <Suspense fallback={<AdminLoadingFallback />}>
              <PublisherPortalPage />
            </Suspense>
          ) : isLecturerPromoView ? (
            <Suspense fallback={<AdminLoadingFallback />}>
              <LecturerPromoPage />
            </Suspense>
          ) : isLecturerView ? (
            <Suspense fallback={<AdminLoadingFallback />}>
              <LecturerPortalPage />
            </Suspense>
          ) : isAuthView && !currentUser ? (
            <AuthPage mode={activeView} />
          ) : isStudent ? (
            <StudentDashboard />
          ) : (
            <>
              {activeView === 'home' && (
                <>
                  <HomeBannerSlider />
                  <Hero />
                  <LiveStatsAndReviewsSection />
                  <FeaturesSection />
                  <FreeExamsBanner />
                  <PackagesSection />
                  <FreeResourcesSection />
                  <VisionSection />
                </>
              )}

              {activeView === 'beginner' && <BeginnerKoreanSection />}

              {activeView === 'ubt_exam' && <UBTExamSimulator />}

              {activeView === 'questions' && <QuestionsPractice />}

              {activeView === 'dictionary' && <DictionarySection />}

              {(activeView === 'books' || activeView === 'audio') && <FreeResourcesSection />}

              {activeView === 'videos' && (
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                  <VideoPackageSection />
                </div>
              )}

              {activeView === 'support' && <SupportTicketPage />}

              {activeView === 'dashboard' &&
                (currentUser ? (
                  <StudentDashboard />
                ) : (
                  <AuthRequiredGate mode="student" />
                ))}

              {activeView === 'admin' &&
                (currentUser?.role === 'admin' ? (
                  <ErrorBoundary resetKey={`admin-${currentUser.id}`}>
                    <Suspense fallback={<AdminLoadingFallback />}>
                      <AdminPanel />
                    </Suspense>
                  </ErrorBoundary>
                ) : (
                  <AuthRequiredGate mode="admin" />
                ))}
            </>
          )}
        </ErrorBoundary>
      </main>

      {(!isStudent || isLegalView || isAuthView || isPackagesView || isThankYouView || isCheckoutView || isNoticesView || isEpsServicesView || isPublisherView || isLecturerView || isLecturerPromoView || activeView === 'support') && <Footer />}

      {/* Live Chat & Notifications */}
      <NotificationToast />
      {isPublisherView ? <PublisherSupportChatWidget /> : <StudentSupportChatWidget />}
      {!isLegalView && !isAuthView && !isThankYouView && !isCheckoutView && !isNoticesView && !isPublisherView && !isLecturerView && !isLecturerPromoView && activeView !== 'support' && activeView !== 'admin' && <PopupAdModal />}
    </div>
  );
};

const AuthRequiredGate: React.FC<{ mode: 'student' | 'admin' }> = ({ mode }) => {
  const { setActiveView } = useApp();
  return (
    <div className="max-w-lg mx-auto my-20 px-4">
      <div className="bg-white rounded-3xl border border-slate-200 shadow-lg p-8 text-center space-y-5">
        <div className="w-14 h-14 rounded-2xl bg-blue-50 text-[#092B63] mx-auto flex items-center justify-center">
          <Lock className="w-7 h-7" />
        </div>
        <div className="space-y-1.5">
          <h2 className="text-xl font-black text-slate-900">
            {mode === 'admin'
              ? 'පරිපාලක ගිණුමට පිවිසීම අවශ්‍යයි'
              : 'ඔබගේ ගිණුමට පිවිසීම අවශ්‍යයි'}
          </h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            {mode === 'admin'
              ? 'Admin Portal වෙත පිවිසීම සඳහා වලංගු පරිපාලක ගිණුමකින් Login විය යුතුය.'
              : 'Student Dashboard වෙත පිවිසීම සඳහා ඔබට ලියාපදිංචි ගිණුමක් තිබිය යුතුය.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          <button
            type="button"
            onClick={() => setActiveView('login')}
            className="px-6 py-2.5 rounded-xl text-xs font-bold text-white bg-[#092B63] hover:bg-[#164B9B] shadow-xs flex items-center gap-1.5 cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            <span>ගිණුමට පිවිසෙන්න (Login)</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveView('register')}
            className="px-5 py-2.5 rounded-xl text-xs font-bold text-[#092B63] bg-blue-50 hover:bg-blue-100 cursor-pointer"
          >
            Register වන්න
          </button>
          <button
            type="button"
            onClick={() => setActiveView('home')}
            className="px-5 py-2.5 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 cursor-pointer"
          >
            මුල් පිටුවට
          </button>
        </div>
      </div>
    </div>
  );
};

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ErrorBoundary>
        <AppProvider>
          <MainContent />
        </AppProvider>
      </ErrorBoundary>
    </MotionConfig>
  );
}
