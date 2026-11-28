import React, { useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  AlertCircle,
  ArrowRight,
  Bookmark,
  CheckCircle2,
  FileQuestion,
  Headphones,
  HelpCircle,
  Lock,
  RotateCcw,
  Volume2,
  XCircle,
} from 'lucide-react';
import { Question } from '../types';
import { ProtectedQuestionImage } from './ProtectedQuestionImage';

export const QuestionsPractice: React.FC = () => {
  const {
    questions,
    currentUser,
    canSolveQuestionToday,
    recordQuestionSolved,
    setActiveModal,
    setSelectedCheckoutPackage,
    setNotification,
  } = useApp();

  const [activeTab, setActiveTab] = useState<'all' | 'reading' | 'listening'>('all');
  const [selectedChapter, setSelectedChapter] = useState<number | 'all'>('all');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [isAnswerSubmitted, setIsAnswerSubmitted] = useState(false);
  const [bookmarkedIds, setBookmarkedIds] = useState<string[]>([]);
  const questionCardTopRef = useRef<HTMLDivElement | null>(null);

  // Filter questions
  const filteredQuestions = questions.filter((q) => {
    const matchType = activeTab === 'all' || q.type === activeTab;
    const matchChapter = selectedChapter === 'all' || q.chapter === selectedChapter;
    return matchType && matchChapter;
  });

  const currentQuestion: Question | undefined = filteredQuestions[currentIndex] || filteredQuestions[0];

  const quota = canSolveQuestionToday();

  const handleSelectOption = (optId: number) => {
    if (isAnswerSubmitted) return;
    setSelectedOption(optId);
  };

  const handleCheckAnswer = () => {
    if (!selectedOption) {
      setNotification('කරුණාකර පිළිතුරක් තෝරන්න.');
      return;
    }
    if (!quota.allowed) {
      setNotification('අද දින ප්‍රශ්න සීමාව සම්පූර්ණයි.');
      return;
    }

    setIsAnswerSubmitted(true);
    recordQuestionSolved();
  };

  const handleNextQuestion = () => {
    setSelectedOption(null);
    setIsAnswerSubmitted(false);
    if (currentIndex < filteredQuestions.length - 1) {
      setCurrentIndex(currentIndex + 1);
    } else {
      setCurrentIndex(0);
    }
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        const el = questionCardTopRef.current;
        if (!el) return;
        const siteHeader = document.querySelector('header');
        const headerBottom = siteHeader ? Math.max(0, siteHeader.getBoundingClientRect().bottom) : 0;
        const stickyOffset = Math.max(headerBottom, 88) + 12;
        const targetTop = el.getBoundingClientRect().top + window.scrollY - stickyOffset;
        window.scrollTo({ top: Math.max(0, targetTop), behavior: 'smooth' });
      });
    });
  };

  const toggleBookmark = (id: string) => {
    if (bookmarkedIds.includes(id)) {
      setBookmarkedIds(bookmarkedIds.filter((b) => b !== id));
      setNotification('Bookmark ඉවත් කළා.');
    } else {
      setBookmarkedIds([...bookmarkedIds, id]);
      setNotification('ප්‍රශ්නය Bookmark කරන ලදී.');
    }
  };

  // Play audio for listening questions
  const playAudioForQuestion = (text: string) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'ko-KR';
      utterance.rate = 0.8;
      window.speechSynthesis.speak(utterance);
    }
  };

  return (
    <section className="py-16 bg-white min-h-[700px]" id="questions">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        
        {/* Header & Quota bar */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-slate-200 pb-6">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-widest text-emerald-800 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200 mb-2">
              <FileQuestion className="w-3.5 h-3.5" />
              <span>ප්‍රශ්න 2,000+ බැංකුව</span>
            </div>
            <h2 className="text-3xl font-extrabold text-[#092B63]">
              දෛනික EPS-TOPIK ප්‍රශ්න පුහුණුව
            </h2>
            <p className="text-slate-600 text-sm mt-1">
              සෑම ප්‍රශ්නයකටම නිවැරදි පිළිතුර සහ සවිස්තරාත්මක සිංහල විවරණය සමඟ අධ්‍යයනය කරන්න.
            </p>
          </div>

          {/* User Quota Card */}
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 min-w-[240px] shadow-2xs">
            <div className="flex justify-between items-center text-xs font-bold mb-1">
              <span className="text-slate-700">දෛනික ප්‍රශ්න සීමාව:</span>
              <span className="text-[#092B63] font-black tabular-nums">
                {currentUser?.role === 'admin' || currentUser?.packageTier === 'premium'
                  ? 'Unlimited'
                  : `${quota.remaining} / ${quota.max} ඉතිරි`}
              </span>
            </div>
            <div className="text-[11px] text-slate-500">
              {currentUser
                ? `${currentUser.packageTier.toUpperCase()} පැකේජය (අද විසඳූ ගණන: ${currentUser.dailyQuestionsSolvedToday})`
                : 'Free Guest (නොමිලේ පෙරදසුන් 5ක්)'}
            </div>
            {!quota.allowed && (
              <button
                onClick={() => {
                  setSelectedCheckoutPackage('premium');
                  setActiveModal('checkout');
                }}
                className="mt-2 text-xs font-bold text-amber-900 bg-amber-100 hover:bg-amber-200 py-1 px-2.5 rounded-lg w-full text-center block transition-colors"
              >
                පැකේජයක් ගෙන Unlimited කරගන්න →
              </button>
            )}
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-xl text-xs font-bold">
            <button
              onClick={() => {
                setActiveTab('all');
                setCurrentIndex(0);
              }}
              className={`px-3 py-1.5 rounded-lg transition-colors ${
                activeTab === 'all' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              සියල්ල ({questions.length})
            </button>
            <button
              onClick={() => {
                setActiveTab('reading');
                setCurrentIndex(0);
              }}
              className={`px-3 py-1.5 rounded-lg transition-colors ${
                activeTab === 'reading' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              කියවීම - Reading ({questions.filter((q) => q.type === 'reading').length})
            </button>
            <button
              onClick={() => {
                setActiveTab('listening');
                setCurrentIndex(0);
              }}
              className={`px-3 py-1.5 rounded-lg transition-colors ${
                activeTab === 'listening' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              ඇසීම - Listening ({questions.filter((q) => q.type === 'listening').length})
            </button>
          </div>

          <div className="flex items-center gap-2 text-xs font-bold text-slate-500">
            <span>ප්‍රශ්නය:</span>
            <span className="text-slate-900 font-extrabold tabular-nums">
              {currentIndex + 1} / {filteredQuestions.length}
            </span>
          </div>
        </div>

        {/* Current Question Card */}
        {currentQuestion ? (
          <div
            ref={questionCardTopRef}
            className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 sm:p-8 space-y-6 scroll-mt-28"
          >
            
            {/* Question Header Meta */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div className="flex items-center gap-2">
                <span className="text-xs font-black bg-[#092B63] text-white px-2.5 py-1 rounded-md">
                  ප්‍රශ්නය {currentIndex + 1}
                </span>
                <span className="text-xs font-bold text-slate-500 bg-slate-100 px-2 py-1 rounded-md">
                  පාඩම (Chapter) {currentQuestion.chapter}
                </span>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider ${
                    currentQuestion.type === 'reading'
                      ? 'bg-blue-50 text-blue-700'
                      : 'bg-indigo-50 text-indigo-700'
                  }`}
                >
                  {currentQuestion.type === 'reading' ? '읽기 (Reading)' : '듣기 (Listening)'}
                </span>
              </div>

              <button
                onClick={() => toggleBookmark(currentQuestion.id)}
                className={`p-2 rounded-lg transition-colors ${
                  bookmarkedIds.includes(currentQuestion.id)
                    ? 'text-amber-600 bg-amber-50'
                    : 'text-slate-500 hover:text-slate-700 hover:bg-slate-100'
                }`}
                title="Bookmark ප්‍රශ්නය"
              >
                <Bookmark className="w-4 h-4" />
              </button>
            </div>

            {/* Question Text */}
            <div className="space-y-3">
              <h3 className="text-xl sm:text-2xl font-black text-slate-900 leading-snug whitespace-pre-line">
                {currentQuestion.questionKorean}
              </h3>
              {currentQuestion.questionSinhala && (
                <p className="text-xs sm:text-sm font-medium text-slate-600 leading-relaxed whitespace-pre-line">
                  {currentQuestion.questionSinhala}
                </p>
              )}

              {/* Listening Audio Control if type is listening */}
              {currentQuestion.type === 'listening' && (
                <div className="bg-indigo-50/70 border border-indigo-200 rounded-xl p-3.5 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-indigo-600 text-white flex items-center justify-center">
                      <Headphones className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-indigo-900">ශ්‍රවණ පරීක්ෂණය (Audio Track)</div>
                      <div className="text-[11px] text-indigo-700">කථනයට සවන් දී නිවැරදි පිළිතුර තෝරන්න</div>
                    </div>
                  </div>
                  <button
                    onClick={() => playAudioForQuestion(currentQuestion.questionKorean)}
                    className="px-4 py-2 rounded-lg bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs"
                  >
                    <Volume2 className="w-4 h-4" />
                    <span>හඬ අසන්න</span>
                  </button>
                </div>
              )}

              {/* Question Image if any */}
              {currentQuestion.imageUrl && (
                <ProtectedQuestionImage url={currentQuestion.imageUrl} alt="Question Graphic" />
              )}
            </div>

            {/* 4 Choices */}
            <div
              className={
                currentQuestion.options.some((o) => Boolean(o.imageUrl))
                  ? 'grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2'
                  : 'space-y-3 pt-2'
              }
            >
              {currentQuestion.options.map((opt) => {
                const isSelected = selectedOption === opt.id;
                const isCorrect = opt.id === currentQuestion.correctAnswer;
                
                let optionClasses = 'border-slate-200 bg-white hover:border-blue-300';
                if (isSelected && !isAnswerSubmitted) {
                  optionClasses = 'border-[#092B63] bg-blue-50/60 ring-2 ring-[#092B63]/20 font-bold';
                } else if (isAnswerSubmitted) {
                  if (isCorrect) {
                    optionClasses = 'border-emerald-500 bg-emerald-50/80 text-emerald-950 font-bold ring-2 ring-emerald-500/30';
                  } else if (isSelected && !isCorrect) {
                    optionClasses = 'border-red-400 bg-red-50 text-red-950';
                  }
                }

                return (
                  <button
                    key={opt.id}
                    onClick={() => handleSelectOption(opt.id)}
                    className={`w-full p-4 rounded-xl border text-left transition-all flex flex-col gap-2 text-xs sm:text-sm cursor-pointer ${optionClasses}`}
                  >
                    <div className="flex items-center justify-between w-full gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-6 h-6 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${
                            isSelected
                              ? 'bg-[#092B63] text-white'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {opt.id}
                        </span>
                        {opt.text && <span>{opt.text}</span>}
                      </div>

                      {isAnswerSubmitted && (
                        <div className="shrink-0">
                          {isCorrect ? (
                            <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                          ) : isSelected ? (
                            <XCircle className="w-5 h-5 text-red-500" />
                          ) : null}
                        </div>
                      )}
                    </div>

                    {opt.imageUrl && (
                      <div className="w-full flex justify-center pt-1">
                        <ProtectedQuestionImage
                          url={opt.imageUrl}
                          alt={`Option ${opt.id}`}
                          size="option"
                          allowParentClick
                        />
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Action Bar: Check Answer or Next */}
            <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
              <div>
                {!isAnswerSubmitted ? (
                  <button
                    onClick={handleCheckAnswer}
                    disabled={!selectedOption || !quota.allowed}
                    className="px-6 py-2.5 rounded-xl text-xs font-bold text-white bg-[#092B63] hover:bg-[#164B9B] disabled:opacity-50 disabled:cursor-not-allowed shadow-xs transition-colors"
                  >
                    පිළිතුර පරීක්ෂා කරන්න
                  </button>
                ) : (
                  <button
                    onClick={handleNextQuestion}
                    className="px-6 py-2.5 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 shadow-xs flex items-center gap-1.5 transition-colors"
                  >
                    <span>මීළඟ ප්‍රශ්නය</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    setSelectedOption(null);
                    setIsAnswerSubmitted(false);
                  }}
                  className="p-2 text-slate-600 hover:text-slate-800 rounded-lg hover:bg-slate-100 text-xs flex items-center gap-1"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              </div>
            </div>

            {/* Answer Explanation in Sinhala */}
            {isAnswerSubmitted && (
              <div
                className={`rounded-xl p-5 border text-xs leading-relaxed space-y-1.5 ${
                  selectedOption === currentQuestion.correctAnswer
                    ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
                    : 'bg-amber-50/80 border-amber-200 text-amber-950'
                }`}
              >
                <div className="font-extrabold flex items-center gap-1.5">
                  <HelpCircle className="w-4 h-4 text-emerald-700" />
                  <span>
                    {selectedOption === currentQuestion.correctAnswer
                      ? '✓ නිවැරදියි!'
                      : `✗ වැරදියි. නිවැරදි පිළිතුර විකල්ප අංක ${currentQuestion.correctAnswer} වේ.`}
                  </span>
                </div>
                {currentQuestion.explanationSinhala && (
                  <p className="text-slate-800">{currentQuestion.explanationSinhala}</p>
                )}
              </div>
            )}

          </div>
        ) : null}

      </div>
    </section>
  );
};
