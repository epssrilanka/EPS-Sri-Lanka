import React from 'react';
import { useApp } from '../context/AppContext';
import { Clock, GraduationCap, Play, Sparkles } from 'lucide-react';

export const FreeExamsBanner: React.FC = () => {
  const { exams, setActiveExamId, setActiveView } = useApp();

  const freeExams = exams.filter((e) => e.isFreeOnHomepage || e.packageTier === 'free');

  return (
    <section className="py-16 bg-gradient-to-b from-white via-blue-50/40 to-white border-b border-slate-200" id="free-exams">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-widest text-[#092B63] bg-blue-100/70 px-3 py-1 rounded-full border border-blue-200 mb-2">
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              <span>නොමිලේ ආදර්ශ විභාග</span>
            </div>
            <h2 className="text-3xl font-extrabold text-[#092B63]">
              ලියාපදිංචි නොවී නොමිලේ UBT විභාගයක් උත්සාහ කරන්න
            </h2>
            <p className="text-slate-600 text-sm mt-1">
              සැබෑ විභාග කාලය (50 Mins) සහ පරිගණක අතුරුමුහුණතේ ක්‍රියාකාරිත්වය අත්හදා බලන්න.
            </p>
          </div>

          <button
            onClick={() => setActiveView('ubt_exam')}
            className="text-xs font-bold text-[#092B63] hover:underline shrink-0"
          >
            සියලුම විභාග 100+ බලන්න →
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {freeExams.map((ex) => (
            <div
              key={ex.id}
              className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col justify-between hover:border-blue-300 hover:shadow-md transition-all group"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[11px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded">
                      නොමිලේ (Free Model Exam)
                    </span>
                    {ex.examMode === 'omr' && (
                      <span className="text-[10px] font-black text-indigo-800 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded">
                        OMR PDF Exam
                      </span>
                    )}
                  </div>
                  <span className="text-xs font-bold text-slate-500 flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    <span>{ex.durationMinutes} මිනිත්තු</span>
                  </span>
                </div>

                <h3 className="text-lg font-bold text-slate-900 group-hover:text-[#092B63] transition-colors">
                  {ex.title}
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">{ex.description}</p>
                <div className="text-[11px] text-slate-600 font-medium">
                  ප්‍රශ්න {ex.examMode === 'omr' ? (ex.omrTotalQuestions || 40) : ex.questions.length}ක් ·{' '}
                  {ex.examMode === 'omr' ? 'PDF Paper + OMR Answer Sheet' : 'කියවීම සහ ඇසීම ඇතුළත් වේ'} · මුළු ලකුණු {ex.totalMarks}
                </div>
              </div>

              <div className="pt-5 border-t border-slate-100 flex items-center justify-between mt-4">
                <span className="text-xs font-bold text-emerald-700">ක්ෂණික ලකුණු බැලීමේ පහසුකම</span>
                <button
                  onClick={() => {
                    setActiveExamId(ex.id);
                    setActiveView('ubt_exam');
                  }}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#092B63] hover:bg-[#164B9B] transition-colors flex items-center gap-1.5 shadow-2xs"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Exam එක අරඹන්න</span>
                </button>
              </div>
            </div>
          ))}
        </div>

      </div>
    </section>
  );
};
