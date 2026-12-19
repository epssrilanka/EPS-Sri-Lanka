import React from 'react';
import { motion } from 'motion/react';
import { useApp } from '../context/AppContext';
import { Compass, HeartHandshake, ShieldCheck, Target } from 'lucide-react';

export const VisionSection: React.FC = () => {
  const { setActiveModal, setSelectedCheckoutPackage } = useApp();

  return (
    <section className="py-20 bg-slate-50/70 border-b border-slate-200 overflow-x-clip" id="about">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        {/* Section Heading */}
        <div className="text-center max-w-3xl mx-auto space-y-3">
          <motion.div
            initial={{ opacity: 0, x: -24 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, amount: 0.05 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-widest text-[#C51D3A] bg-red-50 px-3 py-1 rounded-full border border-red-200"
          >
            <Compass className="w-3.5 h-3.5" />
            <span>අපගේ දැක්ම සහ මෙහෙවර</span>
          </motion.div>
          <motion.h2
            initial={{ opacity: 0, x: 24 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, amount: 0.05 }}
            transition={{ duration: 0.28, delay: 0.03, ease: [0.22, 1, 0.36, 1] }}
            className="text-2xl sm:text-4xl font-extrabold text-[#092B63]"
          >
            ශ්‍රී ලංකාවේ සිසුන්ගේ කොරියානු සිහිනයට අපෙන් පූර්ණ සහාය
          </motion.h2>
          <motion.p
            initial={{ opacity: 0, y: 10 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.05 }}
            transition={{ duration: 0.26, delay: 0.05, ease: [0.22, 1, 0.36, 1] }}
            className="text-slate-600 text-sm leading-relaxed"
          >
            විදේශ සේවා නියුක්ති කාර්යාංශය සහ HRD Korea මගින් පවත්වනු ලබන EPS-TOPIK විභාගයට මුහුණ දෙන සෑම ශ්‍රී ලාංකික තරුණ තරුණියකටම සාධාරණ, ගුණාත්මක සහ සරල තාක්ෂණික ඉගෙනුම් පහසුකම් සැලසීම අපගේ ප්‍රමුඛ අරමුණයි.
          </motion.p>
        </div>

        {/* 3 Vision Pillars */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <motion.div
            initial={{ opacity: 0, x: -26 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, amount: 0.05 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3 shadow-2xs hover:-translate-y-1 hover:shadow-md transition-[transform,box-shadow] duration-200"
          >
            <div className="w-12 h-12 rounded-xl bg-blue-50 text-[#092B63] flex items-center justify-center">
              <Target className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-slate-900">නොමිලේ අධ්‍යාපනික සම්පත්</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              මූලික අධ්‍යයන පොත් දෙක සහ සම්පූර්ණ ශබ්ද පැකේජය කිසිදු ගෙවීමකින් තොරව සෑම සිසුවෙකුටම නොමිලේ බාගත කරගැනීමේ අවස්ථාව සලසා දෙමින් සමාන ඉගෙනුම් අවස්ථා තහවුරු කිරීම.
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.05 }}
            transition={{ duration: 0.28, delay: 0.04, ease: [0.22, 1, 0.36, 1] }}
            className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3 shadow-2xs hover:-translate-y-1 hover:shadow-md transition-[transform,box-shadow] duration-200"
          >
            <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-slate-900">සැබෑ UBT තාක්ෂණික අත්දැකීම</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              කොරියාවේ නිල විභාග ශාලාවේ ඇති පරිගණක අතුරුමුහුණතට සහ කාල සීමාවට සමාන තාක්ෂණයක් යටතේ ශ්‍රී ලංකාවේ සිටම පෙරහුරු විභාග 100කට වැඩි සංඛ්‍යාවකට මුහුණ දීමේ අවස්ථාව.
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, x: 26 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, amount: 0.05 }}
            transition={{ duration: 0.28, delay: 0.07, ease: [0.22, 1, 0.36, 1] }}
            className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3 shadow-2xs hover:-translate-y-1 hover:shadow-md transition-[transform,box-shadow] duration-200"
          >
            <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <HeartHandshake className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-slate-900">ක්ෂණික සහ විශ්වාසනීය පාරිභෝගික සහාය</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              ස්ලිප් පත් upload කළ පසු WhatsApp මගින් පැය 2ත් 6ත් අතර කාලයකදී පරිශීලක නාම ලබාදෙමින්, සිසුන්ගේ සියලුම තාක්ෂණික ගැටලු සඳහා නිරන්තර මඟපෙන්වීම.
            </p>
          </motion.div>
        </div>

        {/* Banner CTA */}
        <div className="bg-[#092B63] bg-gradient-to-r from-[#092B63] to-[#164B9B] rounded-3xl p-5 sm:p-10 text-white flex flex-col md:flex-row items-center justify-between gap-6 shadow-xl overflow-hidden">
          <motion.div
            initial={{ opacity: 0, x: -24 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, amount: 0.05 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-2 text-center md:text-left"
          >
            <h3 className="text-xl sm:text-2xl font-black text-white">ඔබේ කොරියානු ඉලක්කය අදම සැබෑ කරගන්න.</h3>
            <p className="text-xs sm:text-sm text-blue-100 max-w-xl">
              දැන්ම ලියාපදිංචි වී නොමිලේ සම්පත් ලබාගන්න, නැතහොත් වැඩිම වාසි සහිත අවුරුදු 2ක Premium පැකේජය තෝරාගන්න.
            </p>
          </motion.div>

          <motion.button
            type="button"
            initial={{ opacity: 0, x: 24 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, amount: 0.05 }}
            transition={{ duration: 0.28, delay: 0.04, ease: [0.22, 1, 0.36, 1] }}
            onClick={() => {
              setSelectedCheckoutPackage('premium');
              setActiveModal('checkout');
            }}
            className="w-full md:w-auto px-6 py-3.5 rounded-xl text-xs font-black uppercase tracking-wider text-slate-950 bg-amber-400 hover:bg-amber-300 shadow-md transition-colors shrink-0 cursor-pointer"
          >
            පැකේජ ලබාගන්න →
          </motion.button>
        </div>
      </div>
    </section>
  );
};
