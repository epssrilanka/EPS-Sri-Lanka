import React from 'react';
import { motion } from 'motion/react';
import { useApp } from '../context/AppContext';
import { sortUbtExamsSimpleToComplex } from '../utils/ubtExamSanitizer';
import { Clock, Play, Sparkles } from 'lucide-react';

export const FreeExamsBanner: React.FC = () => {
  const { exams, setActiveExamId, setActiveView } = useApp();

  const freeExams = sortUbtExamsSimpleToComplex(
    exams.filter((e) => e.isFreeOnHomepage)
  ).slice(0, 6);

  return (
    <section
      className="py-16 bg-gradient-to-b from-white via-blue-50/40 to-white border-b border-slate-200 overflow-x-clip"
      id="free-exams"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <motion.div
            initial={{ opacity: 0, x: -24 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, amount: 0.05 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-widest text-[#092B63] bg-blue-100/70 px-3 py-1 rounded-full border border-blue-200 mb-2">
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              <span>නොමිලේ ආදර්ශ විභාග</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#092B63]">
              ලියාපදිංචි නොවී නොමිලේ UBT විභාගයක් උත්සාහ කරන්න
            </h2>
            <p className="text-slate-600 text-sm mt-1">
              සැබෑ විභාග කාලය (50 Mins) සහ පරිගණක අතුරුමුහුණතේ ක්‍රියාකාරිත්වය අත්හදා බලන්න.
            </p>
          </motion.div>

          <motion.button
            type="button"
            initial={{ opacity: 0, x: 24 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, amount: 0.05 }}
            transition={{ duration: 0.28, delay: 0.03, ease: [0.22, 1, 0.36, 1] }}
            onClick={() => setActiveView('ubt_exam')}
            className="text-xs font-bold text-[#092B63] bg-blue-50 hover:bg-blue-100 border border-blue-200 px-3.5 py-2 rounded-xl shrink-0 self-start md:self-auto cursor-pointer transition-colors"
          >
            සියලුම විභාග 100+ බලන්න →
          </motion.button>
        </div>

        {/* Fast Sequential One-by-One Slide-In from Right Side */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {freeExams.map((ex, idx) => (
            <motion.div
              key={ex.id}
              initial={{ opacity: 0, x: 32 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, amount: 0.05 }}
              transition={{
                duration: 0.28,
                delay: Math.min(idx * 0.04, 0.16),
                ease: [0.22, 1, 0.36, 1],
              }}
              className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 flex flex-col justify-between hover:border-[#092B63]/40 hover:shadow-lg hover:-translate-y-1 transition-[transform,box-shadow,border-color] duration-200 group"
            >
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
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
                  <span className="text-xs font-bold text-slate-500 flex items-center gap-1 tabular-nums">
                    <Clock className="w-3.5 h-3.5" />
                    <span>{ex.durationMinutes} මිනිත්තු</span>
                  </span>
                </div>

                <h3 className="text-lg font-bold text-slate-900 group-hover:text-[#092B63] transition-colors">
                  {ex.title}
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">{ex.description}</p>
                <div className="text-[11px] text-slate-600 font-medium tabular-nums">
                  {ex.examMode === 'omr'
                    ? `ප්‍රශ්න ${ex.omrTotalQuestions || 40}ක් · PDF Paper + OMR Answer Sheet`
                    : (ex.questionCount || ex.questions.length) > 0
                    ? `ප්‍රශ්න ${ex.questionCount || ex.questions.length}ක් · කියවීම සහ ඇසීම ඇතුළත් වේ`
                    : 'කියවීම සහ ඇසීම ඇතුළත් වේ'}{' '}
                  · මුළු ලකුණු {ex.totalMarks}
                </div>
              </div>

              <div className="pt-5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 mt-4">
                <span className="text-xs font-bold text-emerald-700">ක්ෂණික ලකුණු බැලීමේ පහසුකම</span>
                <button
                  type="button"
                  onClick={() => {
                    setActiveExamId(ex.id);
                    setActiveView('ubt_exam');
                  }}
                  className="w-full sm:w-auto px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-[#092B63] hover:bg-[#164B9B] transition-colors flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Exam එක අරඹන්න</span>
                </button>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};
