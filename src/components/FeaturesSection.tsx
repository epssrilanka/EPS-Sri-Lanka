import React from 'react';
import { motion } from 'motion/react';
import { useApp } from '../context/AppContext';
import {
  BookOpen,
  Headphones,
  Search,
  CheckCircle,
  Laptop,
  LineChart,
  ArrowRight,
  Languages,
} from 'lucide-react';

export const FeaturesSection: React.FC = () => {
  const { setActiveView } = useApp();

  const features = [
    {
      id: 'beginner',
      icon: Languages,
      iconColor: 'text-[#C51D3A]',
      bgColor: 'bg-rose-50',
      badge: 'මුල සිට ස්වයං ඉගෙනුම · 100% Free',
      badgeColor: 'text-[#C51D3A] bg-rose-50 border-rose-200',
      title: 'කිසිදු දැනුමක් නැති අයට — මුල සිට කොරියානු',
      description:
        'අක්ෂර නිර්මාණය, ස්වර, ව්‍යංජන, වේලාව ගණනය, අත්‍යවශ්‍ය ව්‍යාකරණ 88 සහ සංස්කෘතික පාඩම් 60 හඬ උච්චාරණය හා පැවරුම් සමඟ තනිවම පාඩම් කරන්න.',
      actionLabel: 'මුල සිට පාඩම් අරඹන්න',
      action: () => setActiveView('beginner'),
    },
    {
      id: 'books',
      icon: BookOpen,
      iconColor: 'text-blue-700',
      bgColor: 'bg-blue-50',
      badge: 'ඔන්ලයින් කියවීම නොමිලේ',
      badgeColor: 'text-emerald-700 bg-emerald-50 border-emerald-200',
      title: 'EPS-TOPIK සම්මත පොත් දෙකේ PDF',
      description:
        'කොරියානු මානව සම්පත් දෙපාර්තමේන්තුවේ (HRD Korea) නිල සම්මත පොත් දෙක (Book 1 & 2) සිංහල මාධ්‍යයෙන් ඔන්ලයින් නොමිලේ කියවිය හැකි අතර Silver, Gold සහ Premium සිසුන්ට බාගත කළ හැක.',
      actionLabel: 'පොත් කියවන්න',
      action: () => setActiveView('books'),
    },
    {
      id: 'audio',
      icon: Headphones,
      iconColor: 'text-indigo-700',
      bgColor: 'bg-indigo-50',
      badge: 'දිනපතා සෙවුම් · Premium Download',
      badgeColor: 'text-indigo-800 bg-indigo-50 border-indigo-200',
      title: 'EPS-TOPIK ශබ්ද පැකේජය (Audio Pack)',
      description:
        'විභාගයේ ශ්‍රවණ පරීක්ෂණය (Listening) ජයගැනීමට අවශ්‍ය සියලුම පාඩම්වල නිල ශබ්ද පට පැකේජය. Free (දිනකට 10), Silver (30), Gold/Premium සඳහා Unlimited සෙවුම් හා Premium සිසුන්ට Download පහසුකම.',
      actionLabel: 'ශබ්ද පට අසන්න',
      action: () => setActiveView('books'),
    },
    {
      id: 'dict',
      icon: Search,
      iconColor: 'text-amber-700',
      bgColor: 'bg-amber-50',
      badge: 'Free දවසට 50ක් · Unlimited Gold/Premium',
      badgeColor: 'text-amber-800 bg-amber-50 border-amber-200',
      title: 'කොරියානු – සිංහල ඩික්ෂනරිය',
      description:
        'Free සිසුන්ට දිනකට වචන 50ක්ද, Silver පැකේජයට දිනකට 100ක්ද, Gold සහ Premium පැකේජ මිලදී ගත් සිසුන් සඳහා දහස් ගණනක් වචන Unlimited සෙවීමේ පහසුකම.',
      actionLabel: 'වචන සොයන්න',
      action: () => setActiveView('dictionary'),
    },
    {
      id: 'questions',
      icon: CheckCircle,
      iconColor: 'text-emerald-700',
      bgColor: 'bg-emerald-50',
      badge: 'ප්‍රශ්න 2,000+ බැංකුව',
      badgeColor: 'text-blue-800 bg-blue-50 border-blue-200',
      title: 'ප්‍රශ්න 2000+ සහ නිවැරදි පිළිතුරු',
      description:
        'පාඩම් 60ම ආවරණය වන පරිදි සකස් කරන ලද කියවීම සහ ඇසීමේ ප්‍රශ්න 2,000කට අධික සංඛ්‍යාවක් සිංහල පැහැදිලි කිරීම් සහ නිවැරදි පිළිතුරු සමඟ පුහුණු වීමේ අවස්ථාව.',
      actionLabel: 'ප්‍රශ්න පුහුණු වන්න',
      action: () => setActiveView('questions'),
    },
    {
      id: 'ubt',
      icon: Laptop,
      iconColor: 'text-[#092B63]',
      bgColor: 'bg-sky-50',
      badge: 'UBT Online Exams 100+',
      badgeColor: 'text-[#092B63] bg-sky-100 border-sky-200',
      title: 'සැබෑ UBT තාක්ෂණික Online Exams',
      description:
        'කොරියාවේ නිල පරිගණක විභාග ශාලාවේ ඇති UBT පද්ධතියටම සමාන අතුරුමුහුණතක් යටතේ කාල ගණකය (Timer) සමඟ විභාග 100කට වැඩි ප්‍රමාණයක් කර ක්ෂණික ලකුණු බලාගත හැක.',
      actionLabel: 'Exam Simulator වෙත යන්න',
      action: () => setActiveView('ubt_exam'),
    },
    {
      id: 'dashboard',
      icon: LineChart,
      iconColor: 'text-purple-700',
      bgColor: 'bg-purple-50',
      badge: 'ප්‍රගති වාර්තා & Analytics',
      badgeColor: 'text-purple-800 bg-purple-50 border-purple-200',
      title: 'ප්‍රස්ථාරගත Student Dashboard',
      description:
        'දවසට කර ඇති ප්‍රශ්න ගණන, මෙතෙක් කළ මුළු ප්‍රශ්න සංඛ්‍යාව, UBT ලකුණු වර්ධනය සහ ශක්තිමත්/දුර්වල පාඩම් ප්‍රස්ථාරගතව පෙන්වන සම්පූර්ණ කළමනාකරණ පුවරුව.',
      actionLabel: 'Dashboard විස්තර',
      action: () => setActiveView('dashboard'),
    },
  ];

  return (
    <section className="py-20 bg-slate-50/70 border-b border-slate-200/80 overflow-x-clip" id="features">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-10 sm:mb-14 space-y-3">
          <motion.div
            initial={{ opacity: 0, x: -24 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, amount: 0.05 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-3"
          >
            <div className="text-xs font-black uppercase tracking-widest text-[#C51D3A]">
              විශේෂාංග සහ පහසුකම්
            </div>
            <h2 className="text-2xl sm:text-4xl font-extrabold text-[#092B63] tracking-tight">
              ඔබේ EPS-TOPIK සාර්ථකත්වයට අවශ්‍ය සියල්ල එකම තැනකින්
            </h2>
          </motion.div>
          <motion.p
            initial={{ opacity: 0, x: 24 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, amount: 0.05 }}
            transition={{ duration: 0.28, delay: 0.03, ease: [0.22, 1, 0.36, 1] }}
            className="text-slate-600 text-sm sm:text-base leading-relaxed"
          >
            ශ්‍රී ලාංකික සිසුන්ට කොරියානු භාෂා ප්‍රවීණතා විභාගය පහසුවෙන් සහ ඉහළම ලකුණු සහිතව සමත් වීමට උපකාරී වන ප්‍රමුඛතම මෙවලම්.
          </motion.p>
        </div>

        {/* Features 3-Column Grid with Snappy Page-Turn Reveal */}
        <div
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
          style={{ perspective: '1000px' }}
        >
          {features.map((feat, idx) => {
            const Icon = feat.icon;
            return (
              <motion.div
                key={feat.id}
                initial={{
                  opacity: 0,
                  rotateY: -12,
                  x: idx % 2 === 0 ? -18 : 18,
                  scale: 0.97,
                }}
                whileInView={{ opacity: 1, rotateY: 0, x: 0, scale: 1 }}
                viewport={{ once: true, amount: 0.05 }}
                transition={{
                  duration: 0.3,
                  delay: Math.min(idx * 0.03, 0.14),
                  ease: [0.22, 1, 0.36, 1],
                }}
                style={{ transformOrigin: 'left center' }}
                className="page-turn-card bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-6 flex flex-col justify-between hover:border-blue-300 hover:shadow-lg group"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                    <div className={`w-11 h-11 sm:w-12 sm:h-12 rounded-xl ${feat.bgColor} flex items-center justify-center shrink-0`}>
                      <Icon className={`w-6 h-6 ${feat.iconColor}`} />
                    </div>
                    <span className={`text-[11px] font-bold px-2.5 py-1 rounded-md border ${feat.badgeColor}`}>
                      {feat.badge}
                    </span>
                  </div>

                  <h3 className="text-lg font-bold text-slate-900 group-hover:text-[#092B63] transition-colors mb-2">
                    {feat.title}
                  </h3>

                  <p className="text-slate-600 text-xs sm:text-sm leading-relaxed mb-6">
                    {feat.description}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={feat.action}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#092B63] bg-transparent hover:text-[#164B9B] group-hover:translate-x-1 transition-transform py-1 cursor-pointer"
                >
                  <span>{feat.actionLabel}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
