import React, { useEffect, useState } from 'react';
import type { BeginnerQuizQuestion } from '../../data/beginnerCourse/hangulData';
import { ArrowRight, CheckCircle2, RotateCcw, Volume2, XCircle } from 'lucide-react';
import { useKoreanAudio } from './useKoreanAudio';
import { useApp } from '../../context/AppContext';

interface BeginnerAssignmentRunnerProps {
  titleSi: string;
  subtitleSi: string;
  questions: BeginnerQuizQuestion[];
  bestScore?: number;
  totalQuestionsCount: number;
  onComplete: (correctCount: number, totalCount: number) => void;
}

export const BeginnerAssignmentRunner: React.FC<BeginnerAssignmentRunnerProps> = ({
  titleSi,
  subtitleSi,
  questions,
  bestScore,
  onComplete,
}) => {
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedMap, setSelectedMap] = useState<Record<string, number>>({});
  const [finished, setFinished] = useState(false);
  const { playingKey, playKorean } = useKoreanAudio();
  const { recordStudyActivity } = useApp();

  useEffect(() => {
    setCurrentIdx(0);
    setSelectedMap({});
    setFinished(false);
  }, [questions]);

  if (questions.length === 0) return null;

  const currentQ = questions[currentIdx] || questions[0];
  const chosenIdx = selectedMap[currentQ.id];
  const hasAnswered = typeof chosenIdx === 'number';
  const isCorrect = hasAnswered && chosenIdx === currentQ.correctIndex;

  const answeredCount = Object.keys(selectedMap).length;
  const currentScore = questions.reduce(
    (acc, q) => (selectedMap[q.id] === q.correctIndex ? acc + 1 : acc),
    0
  );

  const handleSelectOption = (optIdx: number) => {
    if (hasAnswered) return;
    const nextMap = { ...selectedMap, [currentQ.id]: optIdx };
    setSelectedMap(nextMap);
    recordStudyActivity('beginner', 1, `bq_${currentQ.id}`);

    if (Object.keys(nextMap).length === questions.length) {
      const totalRight = questions.reduce(
        (acc, q) => (nextMap[q.id] === q.correctIndex ? acc + 1 : acc),
        0
      );
      onComplete(totalRight, questions.length);
    }
  };

  const handleNext = () => {
    if (currentIdx + 1 < questions.length) {
      setCurrentIdx((prev) => prev + 1);
    } else {
      setFinished(true);
      onComplete(currentScore, questions.length);
    }
  };

  const handleRestart = () => {
    setSelectedMap({});
    setCurrentIdx(0);
    setFinished(false);
  };

  if (finished) {
    const pct = Math.round((currentScore / questions.length) * 100);
    const passed = pct >= 70;
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-5">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
              පැවරුම අවසන් · Assignment Complete
            </div>
            <h3 className="text-xl sm:text-2xl font-black text-slate-900 mt-1">{titleSi}</h3>
          </div>
          <div className="text-left sm:text-right tabular-nums">
            <div className={`text-3xl font-black ${passed ? 'text-emerald-700' : 'text-amber-700'}`}>
              {currentScore} / {questions.length} ({pct}%)
            </div>
            <div className="text-xs font-semibold text-slate-500">
              {passed ? 'විශිෂ්ටයි! ඔබ මෙම පැවරුම සමත් විය.' : 'නැවත උත්සාහ කර ලකුණු 70% ඉක්මවන්න.'}
            </div>
          </div>
        </div>

        {/* Review summary list */}
        <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
          {questions.map((q, idx) => {
            const ans = selectedMap[q.id];
            const right = ans === q.correctIndex;
            return (
              <div
                key={q.id}
                className={`p-4 rounded-xl border text-xs space-y-1.5 ${
                  right ? 'bg-emerald-50/40 border-emerald-200' : 'bg-red-50/40 border-red-200'
                }`}
              >
                <div className="flex items-start justify-between gap-2 font-bold text-slate-900">
                  <span>
                    {idx + 1}. {q.promptSi}
                  </span>
                  {right ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                  ) : (
                    <XCircle className="w-4 h-4 text-red-700 shrink-0" />
                  )}
                </div>
                <div className="text-slate-700">
                  නිවැරදි පිළිතුර: <strong className="text-emerald-800">{q.options[q.correctIndex]}</strong>
                  {!right && typeof ans === 'number' && (
                    <span className="text-red-700 ml-3">ඔබ තේරුවේ: {q.options[ans]}</span>
                  )}
                </div>
                <p className="text-slate-600">{q.explanationSi}</p>
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <button
            type="button"
            onClick={handleRestart}
            className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-[#092B63] hover:bg-[#164B9B] transition-colors flex items-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>පැවරුම නැවත කරන්න</span>
          </button>
          {typeof bestScore === 'number' && (
            <div className="text-xs font-semibold text-slate-600 tabular-nums">
              මෙතෙක් ඉහළම ලකුණු: {Math.max(bestScore, currentScore)} / {questions.length}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-7 space-y-6">
      {/* Header & Progress Bar */}
      <div className="space-y-3 border-b border-slate-100 pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base sm:text-lg font-black text-slate-900">{titleSi}</h3>
            <p className="text-xs text-slate-600">{subtitleSi}</p>
          </div>
          <div className="text-xs font-bold text-[#092B63] tabular-nums">
            ප්‍රශ්නය {currentIdx + 1} / {questions.length} · ලකුණු: {currentScore}/{answeredCount}
          </div>
        </div>
        <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-[#092B63] transition-all duration-300"
            style={{ width: `${Math.round(((currentIdx + 1) / questions.length) * 100)}%` }}
          />
        </div>
      </div>

      {/* Question Prompt */}
      <div className="space-y-4">
        <div className="text-sm sm:text-base font-bold text-slate-900 leading-relaxed">
          {currentQ.promptSi}
        </div>

        {(currentQ.promptKo || currentQ.audioText) && (
          <div className="flex flex-wrap items-center gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200">
            {currentQ.promptKo && (
              <div className="text-xl sm:text-2xl font-black text-[#092B63] tracking-wide">
                {currentQ.promptKo}
              </div>
            )}
            {currentQ.audioText && (
              <button
                type="button"
                onClick={() => playKorean(currentQ.audioText || '', `q_${currentQ.id}`)}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold border flex items-center gap-1.5 transition-colors cursor-pointer ${
                  playingKey === `q_${currentQ.id}`
                    ? 'bg-[#092B63] text-white border-[#092B63]'
                    : 'bg-white text-[#092B63] border-slate-300 hover:border-[#092B63]'
                }`}
              >
                <Volume2 className="w-4 h-4" />
                <span>හඬට සවන් දෙන්න</span>
              </button>
            )}
          </div>
        )}

        {/* Answer Options */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {currentQ.options.map((opt, idx) => {
            const isChosen = chosenIdx === idx;
            const isRightOpt = idx === currentQ.correctIndex;
            let btnStyle =
              'bg-white border-slate-200 hover:border-[#092B63] hover:bg-blue-50/40 text-slate-900';

            if (hasAnswered) {
              if (isRightOpt) {
                btnStyle = 'bg-emerald-50 border-emerald-500 text-emerald-950 font-bold';
              } else if (isChosen) {
                btnStyle = 'bg-red-50 border-red-400 text-red-900';
              } else {
                btnStyle = 'bg-slate-50 border-slate-200 text-slate-500 opacity-75';
              }
            }

            return (
              <button
                key={idx}
                type="button"
                disabled={hasAnswered}
                onClick={() => handleSelectOption(idx)}
                className={`p-3.5 rounded-xl border text-left text-xs sm:text-sm font-semibold transition-all flex items-center justify-between gap-2 ${
                  hasAnswered ? 'cursor-default' : 'cursor-pointer'
                } ${btnStyle}`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span className="w-6 h-6 rounded-lg bg-slate-100 text-slate-700 font-black text-xs flex items-center justify-center shrink-0">
                    {idx + 1}
                  </span>
                  <span className="break-words">{opt}</span>
                </span>
                {hasAnswered && isRightOpt && <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />}
                {hasAnswered && isChosen && !isRightOpt && <XCircle className="w-4 h-4 text-red-600 shrink-0" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* Instant Explanation & Next Button */}
      {hasAnswered && (
        <div
          className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
            isCorrect ? 'bg-emerald-50/70 border-emerald-200' : 'bg-amber-50/70 border-amber-200'
          }`}
        >
          <div className="space-y-1 text-xs">
            <div className={`font-black ${isCorrect ? 'text-emerald-800' : 'text-red-800'}`}>
              {isCorrect ? 'නිවැරදියි!' : 'වැරදියි — නිවැරදි පැහැදිලි කිරීම බලන්න:'}
            </div>
            <p className="text-slate-700 leading-relaxed">{currentQ.explanationSi}</p>
          </div>
          <button
            type="button"
            onClick={handleNext}
            className="px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-[#092B63] hover:bg-[#164B9B] whitespace-nowrap shrink-0 flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <span>{currentIdx + 1 < questions.length ? 'ඊළඟ ප්‍රශ්නය' : 'ප්‍රතිඵල බලන්න'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
};
