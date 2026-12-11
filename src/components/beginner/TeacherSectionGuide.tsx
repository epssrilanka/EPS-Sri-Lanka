import React, { useState } from 'react';
import type { TeacherAudioSegment } from './useKoreanAudio';
import type { TeacherGuidedLesson } from '../../data/beginnerCourse/chapter1SelfIntroData';
import { ChevronDown, ChevronUp, GraduationCap, Square, Volume2 } from 'lucide-react';

interface TeacherSectionGuideProps {
  lesson: TeacherGuidedLesson | undefined;
  playingKey: string | null;
  activeSegmentIdx: number | null;
  onPlaySequence: (segments: TeacherAudioSegment[], key: string) => void;
  onPlaySingle: (koText: string, key: string) => void;
  onStop: () => void;
  guideKey: string;
}

export const TeacherSectionGuide: React.FC<TeacherSectionGuideProps> = ({
  lesson,
  playingKey,
  activeSegmentIdx,
  onPlaySequence,
  onPlaySingle,
  onStop,
  guideKey,
}) => {
  const [expanded, setExpanded] = useState(true);

  if (!lesson || lesson.segments.length === 0) return null;

  const isPlayingThisGuide = playingKey === guideKey;

  const handleTogglePlayAll = () => {
    if (isPlayingThisGuide) {
      onStop();
      return;
    }
    setExpanded(true);
    onPlaySequence(lesson.segments, guideKey);
  };

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#092B63] text-white flex items-center justify-center shrink-0">
            <GraduationCap className="w-5 h-5" />
          </div>
          <div className="space-y-0.5">
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[#C51D3A]">
              <span>ගුරු පැහැදිලි කිරීම · Teacher Lesson Guide</span>
              <span aria-hidden="true">·</span>
              <span className="text-slate-500 font-semibold">සාමාන්‍ය කථන වේගයෙන් උච්චාරණය</span>
            </div>
            <h3 className="text-sm sm:text-base font-black text-slate-900">
              {lesson.titleSi}
            </h3>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleTogglePlayAll}
            className={`px-4 py-2.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              isPlayingThisGuide
                ? 'bg-[#C51D3A] text-white hover:bg-red-700'
                : 'bg-[#092B63] text-white hover:bg-[#164B9B]'
            }`}
          >
            {isPlayingThisGuide ? (
              <>
                <Square className="w-3.5 h-3.5 fill-current" />
                <span>පැහැදිලි කිරීම නවත්වන්න</span>
              </>
            ) : (
              <>
                <Volume2 className="w-4 h-4" />
                <span>සම්පූර්ණ ගුරු පැහැදිලි කිරීම අසන්න</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            aria-label={expanded ? 'Hide lesson script' : 'Show lesson script'}
            className="p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer shrink-0"
          >
            {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1 border-t border-slate-100">
          {lesson.segments.map((seg, idx) => {
            const isSegmentActive = isPlayingThisGuide && activeSegmentIdx === idx;
            const singleKey = `${guideKey}_seg_${idx}`;
            const isSinglePlaying = playingKey === singleKey;
            const isKo = seg.lang === 'ko';

            return (
              <div
                key={`${guideKey}_${idx}`}
                className={`p-3.5 rounded-xl border transition-colors flex flex-col justify-between gap-2 ${
                  isSegmentActive || isSinglePlaying
                    ? 'bg-blue-50/70 border-[#092B63]'
                    : isKo
                    ? 'bg-slate-50 border-slate-200'
                    : 'bg-white border-slate-200'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500 tabular-nums">
                      <span>{String(idx + 1).padStart(2, '0')}</span>
                      <span aria-hidden="true">·</span>
                      <span className={isKo ? 'text-[#C51D3A]' : 'text-[#092B63]'}>
                        {isKo ? 'කොරියානු උච්චාරණය' : 'ගුරු පැහැදිලි කිරීම'}
                      </span>
                    </div>
                    {isKo ? (
                      <>
                        <div className="text-base font-black text-[#092B63] leading-snug">
                          {seg.koreanText || seg.text}
                        </div>
                        {seg.labelSi && (
                          <div className="text-xs text-slate-700 font-medium leading-relaxed">
                            {seg.labelSi}
                          </div>
                        )}
                      </>
                    ) : (
                      <>
                        {seg.labelSi && (
                          <div className="text-xs font-extrabold text-slate-900">
                            {seg.labelSi}
                          </div>
                        )}
                        <p className="text-xs text-slate-700 leading-relaxed">{seg.text}</p>
                      </>
                    )}
                  </div>

                  {isKo && (
                    <button
                      type="button"
                      onClick={() => {
                        if (isSinglePlaying) {
                          onStop();
                        } else {
                          onPlaySingle(seg.text, singleKey);
                        }
                      }}
                      className={`p-2 rounded-lg shrink-0 cursor-pointer transition-colors ${
                        isSinglePlaying || isSegmentActive
                          ? 'bg-[#092B63] text-white'
                          : 'bg-white border border-slate-200 text-[#092B63] hover:bg-[#092B63] hover:text-white'
                      }`}
                      title="කොරියානු උච්චාරණය අසන්න"
                    >
                      {isSinglePlaying ? (
                        <Square className="w-3.5 h-3.5 fill-current" />
                      ) : (
                        <Volume2 className="w-3.5 h-3.5" />
                      )}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
