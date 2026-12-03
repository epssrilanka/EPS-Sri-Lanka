import React, { useState, useRef } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Headphones,
  LifeBuoy,
  Loader2,
  Mail,
  MessageSquare,
  Paperclip,
  Phone,
  Send,
  ShieldCheck,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  prepareSupportAttachment,
  type PreparedAttachment,
} from '../utils/chatAttachments';

export const SupportTicketPage: React.FC = () => {
  const { currentUser, submitSupportTicket, setActiveView, setNotification } = useApp();

  const [fullName, setFullName] = useState(currentUser?.name || '');
  const [nic, setNic] = useState('');
  const [whatsapp, setWhatsapp] = useState(currentUser?.whatsapp || '');
  const [email, setEmail] = useState(currentUser?.email || '');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [attachment, setAttachment] = useState<PreparedAttachment | null>(null);
  const [isPreparingFile, setIsPreparingFile] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedRefId, setSubmittedRefId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setFormError(null);
    setIsPreparingFile(true);
    try {
      const prepared = await prepareSupportAttachment(file);
      setAttachment(prepared);
    } catch (err: any) {
      const msg = err?.message || 'PDF හෝ Screenshot ගොනුව සැකසීමේදී දෝෂයක් ඇති විය.';
      setFormError(msg);
      setNotification(msg);
    } finally {
      setIsPreparingFile(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!fullName.trim() || !nic.trim() || !whatsapp.trim() || !email.trim() || !title.trim() || !description.trim()) {
      setFormError('කරුණාකර සියලුම අනිවාර්ය තොරතුරු නිවැරැදිව පුරවන්න.');
      return;
    }

    setIsSubmitting(true);
    try {
      const ticket = await submitSupportTicket({
        studentId: currentUser?.id,
        studentUsername: currentUser?.username,
        packageTier: currentUser?.packageTier || 'free',
        fullName: fullName.trim(),
        nic: nic.trim(),
        whatsapp: whatsapp.trim(),
        email: email.trim(),
        title: title.trim(),
        description: description.trim(),
        attachmentName: attachment?.attachmentName,
        attachmentType: attachment?.attachmentType,
        attachmentData: attachment?.attachmentData,
      });
      setSubmittedRefId(ticket.id);
      setTitle('');
      setDescription('');
      setAttachment(null);
    } catch {
      setFormError('පැමිණිල්ල යැවීමේදී දෝෂයක් ඇති විය. නැවත උත්සාහ කරන්න.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="bg-slate-50 py-8 sm:py-12 min-h-[70vh]">
      <div className="max-w-3xl mx-auto px-3 sm:px-6 space-y-6">
        {/* Header Hero Card */}
        <div className="bg-[#092B63] text-white rounded-3xl p-6 sm:p-8 shadow-lg border border-blue-900 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-white/15 flex items-center justify-center shrink-0">
                <LifeBuoy className="w-6 h-6 text-amber-300" />
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl font-black tracking-tight">
                  EPS Sri Lanka පාරිභෝගික සහය (Support)
                </h1>
                <p className="text-xs sm:text-sm text-blue-100 mt-0.5">
                  Free Plan සිසුන් සහ සියලුම පරිශීලකයින් සඳහා පැමිණිලි, ගැටලු සහ දෝෂ වාර්තා කිරීමේ මධ්‍යස්ථානය
                </p>
              </div>
            </div>

            {currentUser?.role !== 'student' && (
              <button
                type="button"
                onClick={() => setActiveView('home')}
                className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-bold text-white cursor-pointer whitespace-nowrap"
              >
                ← මුල් පිටුවට
              </button>
            )}
          </div>

          <div className="pt-2 border-t border-white/15 flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] text-blue-100">
            <span className="flex items-center gap-1.5">
              <Headphones className="w-3.5 h-3.5 text-amber-300" />
              <span>පැමිණිල්ල ලැබුණු වහාම Admin කණ්ඩායම WhatsApp හරහා ඔබව සම්බන්ධ කරගනු ඇත</span>
            </span>
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-300" />
              <span>ගැටලුව විසඳූ පසු ඔබගේ දත්ත හා ගොනු ස්වයංක්‍රීයව ඉවත් කෙරේ</span>
            </span>
          </div>
        </div>

        {/* Success Confirmation State */}
        {submittedRefId ? (
          <div className="bg-white rounded-3xl border border-emerald-200 p-6 sm:p-10 text-center space-y-5 shadow-sm">
            <div className="w-16 h-16 rounded-2xl bg-emerald-50 text-emerald-600 mx-auto flex items-center justify-center border border-emerald-200">
              <CheckCircle2 className="w-9 h-9" />
            </div>
            <div className="space-y-2 max-w-md mx-auto">
              <h2 className="text-xl font-black text-slate-900">
                ඔබගේ පැමිණිල්ල / දෝෂ වාර්තාව සාර්ථකව යොමු කරන ලදී!
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                අපගේ පරිපාලක කණ්ඩායම විසින් ඔබගේ ඉල්ලීම පරීක්ෂා කර ලබා දුන් <strong>WhatsApp අංකය</strong> හෝ Email මඟින් ඉක්මනින් ප්‍රතිචාර දක්වනු ඇත.
              </p>
              <div className="inline-block px-3 py-1.5 rounded-lg bg-slate-100 border border-slate-200 font-mono text-xs font-bold text-slate-700">
                Ticket ID: {submittedRefId}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setSubmittedRefId(null)}
                className="px-5 py-2.5 rounded-xl bg-[#092B63] hover:bg-[#164B9B] text-white text-xs font-bold cursor-pointer"
              >
                තවත් පැමිණිල්ලක් යොමු කරන්න
              </button>
              <button
                type="button"
                onClick={() => setActiveView(currentUser?.role === 'student' ? 'dashboard' : 'home')}
                className="px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold cursor-pointer"
              >
                ආපසු යන්න
              </button>
            </div>
          </div>
        ) : (
          /* Support Ticket Form */
          <form
            onSubmit={handleSubmit}
            className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-8 shadow-sm space-y-5"
          >
            <div className="border-b border-slate-100 pb-4">
              <h2 className="text-base sm:text-lg font-black text-slate-900 flex items-center gap-2">
                <MessageSquare className="w-5 h-5 text-[#092B63]" />
                <span>පැමිණිලි හෝ දෝෂ වාර්තා පෝරමය (Support Form)</span>
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                ඔබ මුහුණ දුන් ගැටලුව, ගෙවීම් විමසීම හෝ තාක්ෂණික දෝෂය පහතින් සවිස්තරව සඳහන් කරන්න.
              </p>
            </div>

            {formError && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label htmlFor="support-fullname" className="font-bold text-slate-800 block mb-1.5">
                  සම්පූර්ණ නම (Full Name) *
                </label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="support-fullname"
                    name="name"
                    autoComplete="name"
                    required
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="උදා: කසුන් පෙරේරා"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 text-sm sm:text-xs text-slate-900 focus:outline-none focus:border-[#092B63]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="support-nic" className="font-bold text-slate-800 block mb-1.5">
                  ජාතික හැඳුනුම්පත් අංකය (NIC) *
                </label>
                <input
                  id="support-nic"
                  name="nic"
                  autoCapitalize="characters"
                  spellCheck={false}
                  required
                  type="text"
                  value={nic}
                  onChange={(e) => setNic(e.target.value)}
                  placeholder="උදා: 200012345678 හෝ 981234567V"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm sm:text-xs text-slate-900 focus:outline-none focus:border-[#092B63]"
                />
              </div>

              <div>
                <label htmlFor="support-whatsapp" className="font-bold text-slate-800 block mb-1.5">
                  WhatsApp අංකය *
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-emerald-600 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="support-whatsapp"
                    name="tel"
                    autoComplete="tel"
                    inputMode="tel"
                    required
                    type="tel"
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    placeholder="උදා: 0771234567"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 text-sm sm:text-xs text-slate-900 focus:outline-none focus:border-[#092B63]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="support-email" className="font-bold text-slate-800 block mb-1.5">
                  Email ලිපිනය *
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="support-email"
                    name="email"
                    autoComplete="email"
                    inputMode="email"
                    required
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="example@gmail.com"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 text-sm sm:text-xs text-slate-900 focus:outline-none focus:border-[#092B63]"
                  />
                </div>
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="support-title" className="font-bold text-slate-800 block mb-1.5">
                  දෝෂයේ හෝ ගැටලුවේ මාතෘකාව (Issue Title) *
                </label>
                <input
                  id="support-title"
                  name="title"
                  required
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={140}
                  placeholder="උදා: ප්‍රශ්න බැංකුවේ ශබ්ද පටය වාදනය නොවීම / ගිණුම සම්බන්ධ ගැටලුව"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm sm:text-xs text-slate-900 focus:outline-none focus:border-[#092B63]"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="support-description" className="font-bold text-slate-800 block mb-1.5">
                  සම්පූර්ණ විස්තරය (Description) *
                </label>
                <textarea
                  id="support-description"
                  name="description"
                  required
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  maxLength={2500}
                  placeholder="ඔබ මුහුණ දුන් ගැටලුව පිළිබඳ සම්පූර්ණ විස්තරය මෙහි ලියන්න..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm sm:text-xs text-slate-900 focus:outline-none focus:border-[#092B63] resize-y"
                />
              </div>

              {/* Optional PDF or Screenshot Upload */}
              <div className="sm:col-span-2 space-y-2">
                <label className="font-bold text-slate-800 block">
                  Screenshot හෝ PDF ගොනුවක් අමුණන්න (විකල්ප / Optional)
                </label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*,application/pdf,.pdf"
                  onChange={handleFileChange}
                  className="hidden"
                />

                {!attachment ? (
                  <button
                    type="button"
                    disabled={isPreparingFile}
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full p-4 rounded-2xl border-2 border-dashed border-slate-300 hover:border-[#092B63] bg-slate-50 hover:bg-blue-50/40 transition-colors flex flex-col sm:flex-row items-center justify-center gap-2 text-slate-700 cursor-pointer"
                  >
                    {isPreparingFile ? (
                      <>
                        <Loader2 className="w-5 h-5 animate-spin text-[#092B63]" />
                        <span className="font-bold">ගොනුව සකසමින් පවතී...</span>
                      </>
                    ) : (
                      <>
                        <Paperclip className="w-5 h-5 text-[#092B63]" />
                        <span className="font-bold">
                          Screenshot (JPG/PNG) හෝ PDF ගොනුවක් තෝරන්න (Max 3.5 MB)
                        </span>
                      </>
                    )}
                  </button>
                ) : (
                  <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {attachment.attachmentType.startsWith('image/') ? (
                        <img
                          src={attachment.attachmentData}
                          alt="Attachment Preview"
                          className="w-12 h-12 rounded-lg object-cover border border-blue-200 shrink-0"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-lg bg-[#092B63] text-white flex items-center justify-center shrink-0">
                          <FileText className="w-5 h-5" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="font-bold text-[#092B63] truncate">
                          {attachment.attachmentName}
                        </div>
                        <div className="text-[11px] text-slate-600">
                          ගොනුව අමුණා ඇත ✓ (විසඳූ පසු ඩේටාබේස් එකෙන් ඉවත් වේ)
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setAttachment(null)}
                      className="p-2 rounded-lg text-rose-700 hover:bg-rose-100 cursor-pointer shrink-0"
                      title="ඉවත් කරන්න"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-[11px] text-slate-500">
                ඔබගේ තොරතුරු රහස්‍යභාවයෙන් යුතුව සුරැකේ.
              </p>
              <button
                type="submit"
                disabled={isSubmitting || isPreparingFile}
                className="px-6 py-3 rounded-xl bg-[#092B63] hover:bg-[#164B9B] disabled:opacity-50 text-white text-xs font-black shadow-md flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>යොමු කරමින් පවතී...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>පැමිණිල්ල යොමු කරන්න (Submit Ticket)</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </section>
  );
};
