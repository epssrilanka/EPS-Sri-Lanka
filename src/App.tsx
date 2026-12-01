import React, { Suspense, lazy } from 'react';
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
import { StudentDashboard } from './components/StudentDashboard';
import { AuthModal } from './components/AuthModal';
import { PackagePurchaseModal } from './components/PackagePurchaseModal';
import { NotificationToast } from './components/NotificationToast';
import { HomeBannerSlider } from './components/HomeBannerSlider';
import { LiveStatsAndReviewsSection } from './components/LiveStatsAndReviewsSection';
import { NotificationAdBanner } from './components/NotificationAdBanner';
import { PopupAdModal } from './components/PopupAdModal';
import { Footer } from './components/Footer';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Lock, LogIn } from 'lucide-react';

const AdminPanel = lazy(() =>
  import('./components/AdminPanel').then((m) => ({ default: m.AdminPanel }))
);

const MainContent: React.FC = () => {
  const { activeView, currentUser } = useApp();
  const isStudent = currentUser?.role === 'student';

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip flex flex-col bg-white text-slate-900 font-sans selection:bg-blue-100 selection:text-[#092B63]">
      <Header />
      {!isStudent && <NotificationAdBanner />}

      <main className="flex-1 w-full min-w-0">
        <ErrorBoundary>
          {isStudent ? (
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

              {activeView === 'ubt_exam' && <UBTExamSimulator />}

              {activeView === 'questions' && <QuestionsPractice />}

              {activeView === 'dictionary' && <DictionarySection />}

              {activeView === 'books' && <FreeResourcesSection />}

              {activeView === 'dashboard' &&
                (currentUser ? (
                  <StudentDashboard />
                ) : (
                  <AuthRequiredGate mode="student" />
                ))}

              {activeView === 'admin' &&
                (currentUser?.role === 'admin' ? (
                  <Suspense fallback={null}>
                    <AdminPanel />
                  </Suspense>
                ) : (
                  <AuthRequiredGate mode="admin" />
                ))}
            </>
          )}
        </ErrorBoundary>
      </main>

      {!isStudent && <Footer />}

      {/* Global Modals & Notifications */}
      <AuthModal />
      <PackagePurchaseModal />
      <NotificationToast />
      {!isStudent && <PopupAdModal />}
    </div>
  );
};

const AuthRequiredGate: React.FC<{ mode: 'student' | 'admin' }> = ({ mode }) => {
  const { setActiveModal, setActiveView } = useApp();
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
            onClick={() => setActiveModal('login')}
            className="px-6 py-2.5 rounded-xl text-xs font-bold text-white bg-[#092B63] hover:bg-[#164B9B] shadow-xs flex items-center gap-1.5 cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            <span>ගිණුමට පිවිසෙන්න (Login)</span>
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
    <ErrorBoundary>
      <AppProvider>
        <MainContent />
      </AppProvider>
    </ErrorBoundary>
  );
}
