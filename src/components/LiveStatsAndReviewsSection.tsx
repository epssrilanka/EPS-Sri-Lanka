import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  Award,
  CheckCircle2,
  Clock,
  Heart,
  MapPin,
  MessageSquare,
  Plus,
  Send,
  Sparkles,
  Star,
  TrendingUp,
  UserCheck,
  Users,
  X,
} from 'lucide-react';

export const LiveStatsAndReviewsSection: React.FC = () => {
  const { liveMembersCount, reviews, addReview } = useApp();

  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [newStudentName, setNewStudentName] = useState('');
  const [newDistrict, setNewDistrict] = useState('කොළඹ');
  const [newStatus, setNewStatus] = useState('EPS-TOPIK සූදානම් වෙමින්');
  const [newRating, setNewRating] = useState(5);
  const [newDescription, setNewDescription] = useState('');

  const visibleReviews = reviews.filter(r => r.isVisible);

  const handleSubmitReview = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStudentName.trim() || !newDescription.trim()) return;

    addReview({
      studentName: newStudentName.trim(),
      district: newDistrict,
      koreanStatus: newStatus,
      rating: newRating,
      description: newDescription.trim(),
      isVerified: true,
      isVisible: true,
    });

    setNewStudentName('');
    setNewDescription('');
    setReviewModalOpen(false);
  };

  const DISTRICTS = [
    'කොළඹ', 'ගම්පහ', 'කළුතර', 'මහනුවර', 'මාතලේ', 'නුවරඑළිය', 'ගාල්ල', 'මාතර', 'හම්බන්තොට',
    'යාපනය', 'කිලිනොච්චිය', 'මන්නාරම', 'වවුනියාව', 'මුලතිව්', 'මඩකලපුව', 'අම්පාර', 'ත්‍රිකුණාමලය',
    'කුරුණෑගල', 'පුත්තලම', 'අනුරාධපුරය', 'පොළොන්නරුව', 'බදුල්ල', 'බණ්ඩාරවෙල', 'මොණරාගල', 'රත්නපුර', 'කෑගල්ල'
  ];

  return (
    <section className="py-16 sm:py-20 bg-gradient-to-b from-slate-50 via-white to-blue-50/40 border-b border-slate-200/80 relative overflow-hidden">
      {/* Background ambient lighting */}
      <div className="absolute top-1/4 left-0 w-96 max-w-[85vw] h-96 bg-blue-100/40 rounded-full blur-3xl pointer-events-none -z-10" />
      <div className="absolute bottom-10 right-0 w-96 max-w-[85vw] h-96 bg-amber-100/40 rounded-full blur-3xl pointer-events-none -z-10" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-14 sm:space-y-16">
        
        {/* ================= SECTION 1: LIVE COUNTER & COMMUNITY STATS ================= */}
        <div>
          <div className="text-center max-w-3xl mx-auto space-y-3 mb-10">
            <div className="inline-flex items-center gap-2 bg-emerald-50 border border-emerald-200 text-emerald-800 px-3.5 sm:px-4 py-1.5 rounded-full text-xs font-bold shadow-2xs max-w-full">
              <span className="relative flex h-2.5 w-2.5 shrink-0">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
              </span>
              <span>සජීවීව සම්බන්ධ වී සිටින සිසුන් (Live Active Counter)</span>
            </div>
            <h2 className="text-2xl sm:text-4xl font-black text-[#092B63] tracking-tight">
              ශ්‍රී ලංකාවේ විශාලතම <span className="text-[#C51D3A]">EPS-TOPIK සිසු ප්‍රජාව</span>
            </h2>
            <p className="text-slate-600 text-sm sm:text-base leading-relaxed">
              සෑම විනාඩියකදීම මෙරට පුරා දහස් ගණනක් සිසුන් අපගේ පරිගණක විභාග පද්ධතිය සහ ශබ්දකෝෂය මගින් කොරියානු සිහිනය ජය ගැනීමට සූදානම් වේ.
            </p>
          </div>

          {/* Key Metric Highlights Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            
            {/* 1. Live Active Counter (100 - 1000 oscillating every 5 mins) */}
            <div className="bg-emerald-950 bg-gradient-to-br from-emerald-900 via-[#073627] to-slate-900 rounded-3xl p-6 text-white shadow-xl border border-emerald-500/30 relative overflow-hidden group lg:hover:scale-[1.02] transition-transform">
              <div className="absolute -right-6 -bottom-6 w-32 h-32 bg-emerald-500/20 rounded-full blur-2xl pointer-events-none" />
              <div className="flex items-center justify-between mb-4">
                <span className="inline-flex items-center gap-2 bg-emerald-500/25 text-emerald-200 border border-emerald-400/50 text-[11px] font-black px-3 py-1 rounded-full uppercase tracking-wider">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  Live Online
                </span>
                <Clock className="w-5 h-5 text-emerald-300" />
              </div>

              <div className="space-y-1">
                <div className="text-4xl sm:text-5xl font-black tracking-tight text-emerald-300 tabular-nums flex items-baseline gap-1">
                  <span>{liveMembersCount}</span>
                  <span className="text-lg font-bold text-emerald-300">+</span>
                </div>
                <div className="text-sm font-bold text-white">දැනට සක්‍රීය සිසුන්</div>
                <div className="text-[11px] text-emerald-100 pt-1">
                  සෑම විනාඩි 5කට වරක් යාවත්කාලීන වේ
                </div>
              </div>
            </div>

            {/* 2. Registered Members (15,000+) */}
            <div className="bg-[#092B63] bg-gradient-to-br from-[#092B63] via-[#0D387A] to-slate-900 rounded-3xl p-6 text-white shadow-xl border border-blue-500/30 relative overflow-hidden group lg:hover:scale-[1.02] transition-transform">
              <div className="absolute -right-6 -bottom-6 w-32 h-32 bg-blue-500/20 rounded-full blur-2xl pointer-events-none" />
              <div className="flex items-center justify-between mb-4">
                <span className="inline-flex items-center gap-1.5 bg-blue-500/25 text-blue-100 border border-blue-400/40 text-[11px] font-black px-3 py-1 rounded-full uppercase tracking-wider">
                  <UserCheck className="w-3.5 h-3.5 text-amber-300" />
                  Total Registered
                </span>
                <Users className="w-5 h-5 text-blue-200" />
              </div>

              <div className="space-y-1">
                <div className="text-4xl sm:text-5xl font-black tracking-tight text-white tabular-nums flex items-baseline gap-1">
                  <span>15,000</span>
                  <span className="text-amber-300 font-extrabold">+</span>
                </div>
                <div className="text-sm font-bold text-white">ලියාපදිංචි සාමාජිකයින්</div>
                <div className="text-[11px] text-blue-100 pt-1">
                  ශ්‍රී ලංකාවේ සියලුම දිස්ත්‍රික්ක 25න්ම
                </div>
              </div>
            </div>

            {/* 3. Success Rate & Ratings */}
            <div className="bg-amber-800 bg-gradient-to-br from-amber-600 via-amber-700 to-amber-900 rounded-3xl p-6 text-white shadow-xl border border-amber-400/30 relative overflow-hidden group lg:hover:scale-[1.02] transition-transform">
              <div className="absolute -right-6 -bottom-6 w-32 h-32 bg-amber-400/20 rounded-full blur-2xl pointer-events-none" />
              <div className="flex items-center justify-between mb-4">
                <span className="inline-flex items-center gap-1.5 bg-amber-400/25 text-amber-50 border border-amber-300/50 text-[11px] font-black px-3 py-1 rounded-full uppercase tracking-wider">
                  <Star className="w-3.5 h-3.5 fill-amber-300 text-amber-300" />
                  4.9 / 5.0 Rating
                </span>
                <Award className="w-5 h-5 text-amber-100" />
              </div>

              <div className="space-y-1">
                <div className="text-4xl sm:text-5xl font-black tracking-tight text-white tabular-nums flex items-baseline gap-1">
                  <span>99.4</span>
                  <span className="text-amber-100 font-extrabold">%</span>
                </div>
                <div className="text-sm font-bold text-white">සිසු තෘප්තිමත්භාවය</div>
                <div className="text-[11px] text-amber-50 pt-1">
                  3,450+ ශිෂ්‍ය ඇගයීම් සහ අදහස් මත
                </div>
              </div>
            </div>

            {/* 4. Exams & Resources */}
            <div className="bg-slate-900 bg-gradient-to-br from-slate-900 via-indigo-950 to-[#092B63] rounded-3xl p-6 text-white shadow-xl border border-indigo-500/30 relative overflow-hidden group lg:hover:scale-[1.02] transition-transform">
              <div className="absolute -right-6 -bottom-6 w-32 h-32 bg-indigo-500/20 rounded-full blur-2xl pointer-events-none" />
              <div className="flex items-center justify-between mb-4">
                <span className="inline-flex items-center gap-1.5 bg-indigo-500/25 text-indigo-100 border border-indigo-400/40 text-[11px] font-black px-3 py-1 rounded-full uppercase tracking-wider">
                  <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
                  Exam Practice
                </span>
                <Sparkles className="w-5 h-5 text-indigo-200" />
              </div>

              <div className="space-y-1">
                <div className="text-4xl sm:text-5xl font-black tracking-tight text-indigo-100 tabular-nums flex items-baseline gap-1">
                  <span>100</span>
                  <span className="text-indigo-200 font-extrabold">+</span>
                </div>
                <div className="text-sm font-bold text-white">UBT පරිගණක විභාග</div>
                <div className="text-[11px] text-indigo-100 pt-1">
                  ප්‍රශ්න 2,000+ බැංකුව සහ නොමිලේ ශබ්ද
                </div>
              </div>
            </div>

          </div>
        </div>

        {/* ================= SECTION 2: STUDENT REVIEWS & RATINGS ================= */}
        <div className="space-y-8 pt-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-4 border-b border-slate-200 pb-5">
            <div>
              <div className="inline-flex items-center gap-1.5 text-amber-600 text-xs font-bold mb-1">
                <Star className="w-4 h-4 fill-amber-500 text-amber-500" />
                <span>විශ්වාසනීය ශිෂ්‍ය ඇගයීම් • Genuine Student Feedback</span>
              </div>
              <h3 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
                අපගේ සිසුන් පවසන්නේ කුමක්ද?
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                කොරියානු රැකියා විභාගය ජයගත් සහ පුහුණුවන සිසුන් EPS Sri Lanka අත්දැකීම බෙදාහදා ගන්නා ආකාරය.
              </p>
            </div>

            <button
              onClick={() => setReviewModalOpen(true)}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl text-xs font-bold bg-[#092B63] hover:bg-[#164B9B] text-white shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4 text-amber-300" />
              <span>ඔබගේ ඇගයීම එක් කරන්න</span>
            </button>
          </div>

          {/* Testimonial Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {visibleReviews.map((rev, index) => {
              const bgGradients = [
                'from-blue-600 to-indigo-700',
                'from-emerald-600 to-teal-700',
                'from-amber-600 to-orange-700',
                'from-purple-600 to-pink-700',
                'from-rose-600 to-red-700',
              ];
              const gradient = bgGradients[index % bgGradients.length];

              return (
                <div
                  key={rev.id}
                  className="bg-white rounded-2xl border border-slate-200/90 shadow-sm hover:shadow-md transition-all p-4 sm:p-6 space-y-4 flex flex-col justify-between group"
                >
                  <div className="space-y-3">
                    {/* Stars and verified badge */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1 text-amber-400">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star
                            key={i}
                            className={`w-4 h-4 ${
                              i < rev.rating
                                ? 'fill-amber-400 text-amber-400'
                                : 'text-slate-200'
                            }`}
                          />
                        ))}
                      </div>

                      {rev.isVerified && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                          <span>තහවුරු කළ සිසුවෙක්</span>
                        </span>
                      )}
                    </div>

                    {/* Review text */}
                    <p className="text-xs sm:text-sm text-slate-700 leading-relaxed italic">
                      "{rev.description}"
                    </p>
                  </div>

                  {/* Student details footer */}
                  <div className="pt-4 border-t border-slate-100 flex items-center gap-3">
                    <div
                      className={`w-10 h-10 rounded-full bg-[#092B63] bg-gradient-to-br ${gradient} text-white font-black text-sm flex items-center justify-center shadow-xs shrink-0`}
                    >
                      {rev.studentName.charAt(0)}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="font-bold text-xs text-slate-900 truncate">
                        {rev.studentName}
                      </div>
                      <div className="flex items-center gap-2 text-[11px] text-slate-600">
                        {rev.district && (
                          <span className="inline-flex items-center gap-0.5">
                            <MapPin className="w-2.5 h-2.5 text-slate-500" />
                            <span>{rev.district}</span>
                          </span>
                        )}
                        {rev.koreanStatus && (
                          <>
                            <span>•</span>
                            <span className="text-blue-700 font-semibold truncate">
                              {rev.koreanStatus}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

      </div>

      {/* ================= MODAL: SUBMIT STUDENT REVIEW ================= */}
      {reviewModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/75 backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-4 sm:p-8 shadow-2xl border border-slate-200 space-y-5 animate-in fade-in zoom-in-95 duration-200 max-h-[92dvh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Star className="w-5 h-5 text-amber-500 fill-amber-500" />
                <h3 className="font-black text-lg text-slate-900">ඔබගේ ඇගයීම සහ අදහස් එක් කරන්න</h3>
              </div>
              <button
                type="button"
                onClick={() => setReviewModalOpen(false)}
                className="p-1.5 text-slate-600 bg-slate-100 hover:text-slate-900 hover:bg-slate-200 rounded-full cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitReview} className="space-y-4 text-xs font-semibold">
              <div>
                <label className="block text-slate-700 mb-1">ඔබගේ සම්පූර්ණ නම *</label>
                <input
                  type="text"
                  required
                  placeholder="උදා: කසුන් මධුසංක"
                  value={newStudentName}
                  onChange={(e) => setNewStudentName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:border-[#092B63]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 mb-1">දිස්ත්‍රික්කය</label>
                  <select
                    value={newDistrict}
                    onChange={(e) => setNewDistrict(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:border-[#092B63] bg-white"
                  >
                    {DISTRICTS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-slate-700 mb-1">තත්ත්වය / විභාග මට්ටම</label>
                  <input
                    type="text"
                    placeholder="උදා: EPS-TOPIK Pass 185/200"
                    value={newStatus}
                    onChange={(e) => setNewStatus(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:border-[#092B63]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 mb-1.5">තරු ශ්‍රේණිගත කිරීම (Rating)</label>
                <div className="flex items-center gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      type="button"
                      key={star}
                      onClick={() => setNewRating(star)}
                      className="p-1 hover:scale-110 transition-transform"
                    >
                      <Star
                        className={`w-7 h-7 ${
                          star <= newRating
                            ? 'text-amber-400 fill-amber-400'
                            : 'text-slate-300'
                        }`}
                      />
                    </button>
                  ))}
                  <span className="text-amber-700 font-black text-sm ml-2">
                    {newRating} / 5 තරු
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-slate-700 mb-1">ඔබගේ අදහස / විස්තරය (Review Description) *</label>
                <textarea
                  required
                  rows={4}
                  placeholder="EPS Sri Lanka වෙබ් අඩවියේ UBT Exams, ඩික්ෂනරිය, සහ පොත් වලින් ඔබේ අධ්‍යාපනයට ලැබුණු සහය පිළිබඳව ලියන්න..."
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:border-[#092B63]"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setReviewModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  අවලංගු කරන්න
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-[#092B63] hover:bg-[#164B9B] text-white font-bold flex items-center gap-1.5 shadow-md cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  <span>ඇගයීම පළ කරන්න</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
};
