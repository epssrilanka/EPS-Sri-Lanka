import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  ExternalLink,
  FileText,
  LifeBuoy,
  Mail,
  Maximize2,
  MessageCircle,
  Phone,
  Search,
  Trash2,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  formatWhatsAppDirectUrl,
  getAttachmentDownloadHref,
  openWhatsAppBusinessDirect,
} from '../utils/chatAttachments';

const formatTicketDate = (iso?: string) => {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString('en-GB', {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
};

export const AdminSupportTicketsPanel: React.FC = () => {
  const { supportTickets, endAndDeleteSupportTicket } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [confirmEndId, setConfirmEndId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [previewImage, setPreviewImage] = useState<{ src: string; name: string } | null>(null);

  const filteredTickets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = !q
      ? supportTickets
      : supportTickets.filter(
          (t) =>
            String(t.fullName || '').toLowerCase().includes(q) ||
            String(t.nic || '').toLowerCase().includes(q) ||
            String(t.whatsapp || '').toLowerCase().includes(q) ||
            String(t.email || '').toLowerCase().includes(q) ||
            String(t.title || '').toLowerCase().includes(q) ||
            String(t.description || '').toLowerCase().includes(q)
        );
    return [...list].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }, [supportTickets, searchQuery]);

  const handleConfirmEndAndDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await endAndDeleteSupportTicket(id);
      setConfirmEndId(null);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Search */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h3 className="text-lg font-black text-slate-900 flex items-center gap-2">
            <LifeBuoy className="w-5 h-5 text-[#092B63]" />
            <span>සිසුන්ගේ පැමිණිලි & දෝෂ වාර්තා (Support Tickets)</span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Free Plan ඇතුළු සිසුන් එවූ පැමිණිලි පරීක්ෂා කර Direct WhatsApp මඟින් සම්බන්ධ වී විසඳූ පසු ඩේටාබේස් එකෙන් ඉවත් කරන්න.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="නම, NIC, WhatsApp හෝ Title..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-[#092B63]"
            />
          </div>
          <span className="text-xs font-extrabold text-[#092B63] bg-blue-50 border border-blue-200 px-3 py-2 rounded-xl tabular-nums shrink-0">
            විසඳිය යුතු: {supportTickets.length}
          </span>
        </div>
      </div>

      {/* Tickets List */}
      {filteredTickets.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center space-y-2">
          <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto opacity-80" />
          <h4 className="text-sm font-black text-slate-900">
            {supportTickets.length === 0
              ? 'දැනට පැමිණිලි හෝ දෝෂ වාර්තා නොමැත'
              : 'සෙවුමට ගැළපෙන පැමිණිලි හමු නොවීය'}
          </h4>
          <p className="text-xs text-slate-500">
            සිසුවෙකු Support පිටුව හරහා පැමිණිල්ලක් යොමු කළ වහාම මෙහි සජීවීව දිස්වනු ඇත.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {filteredTickets.map((ticket) => {
            const hasAttachment = Boolean(ticket.attachmentData);
            const isImage = Boolean(
              hasAttachment && ticket.attachmentType?.startsWith('image/')
            );
            const isPdf = Boolean(
              hasAttachment &&
                (ticket.attachmentType === 'application/pdf' ||
                  ticket.attachmentName?.toLowerCase().endsWith('.pdf'))
            );
            const whatsappHref = formatWhatsAppDirectUrl(
              ticket.whatsapp,
              `ආයුබෝවන් ${ticket.fullName},\nEPS Sri Lanka Support කණ්ඩායමෙනි.\nඔබ යොමු කළ "${ticket.title}" පැමිණිල්ල සම්බන්ධයෙන් සම්බන්ධ වෙමු.`
            );

            return (
              <div
                key={ticket.id}
                className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 shadow-2xs space-y-4"
              >
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  {/* Left: Student Identity & Complaint Details */}
                  <div className="space-y-3 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-black text-base text-slate-900">
                        {ticket.title}
                      </span>
                      <span className="font-mono text-[11px] text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                        {ticket.id}
                      </span>
                      <span className="font-bold uppercase text-[11px] text-[#092B63] bg-blue-50 px-2 py-0.5 rounded">
                        {ticket.packageTier || 'free'} Plan
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-700 bg-slate-50 border border-slate-200/80 rounded-xl px-3.5 py-2.5">
                      <span className="flex items-center gap-1.5 font-bold text-slate-900">
                        <UserIcon className="w-3.5 h-3.5 text-[#092B63]" />
                        <span>{ticket.fullName}</span>
                        {ticket.studentUsername && (
                          <span className="font-mono text-slate-500 font-normal">
                            (@{ticket.studentUsername})
                          </span>
                        )}
                      </span>
                      <span className="flex items-center gap-1.5 tabular-nums">
                        <CreditCard className="w-3.5 h-3.5 text-slate-500" />
                        <span>NIC: {ticket.nic}</span>
                      </span>
                      <span className="flex items-center gap-1.5 tabular-nums font-bold text-emerald-700">
                        <Phone className="w-3.5 h-3.5" />
                        <span>{ticket.whatsapp}</span>
                      </span>
                      <span className="flex items-center gap-1.5">
                        <Mail className="w-3.5 h-3.5 text-slate-500" />
                        <span>{ticket.email}</span>
                      </span>
                      <span className="flex items-center gap-1.5 text-slate-500 tabular-nums">
                        <Clock className="w-3.5 h-3.5" />
                        <span>{formatTicketDate(ticket.createdAt)}</span>
                      </span>
                    </div>

                    <div className="p-3.5 rounded-xl bg-slate-50/70 border border-slate-200/70 text-xs sm:text-sm text-slate-800 leading-relaxed whitespace-pre-wrap break-words">
                      {ticket.description}
                    </div>

                    {/* Attachment Viewer */}
                    {hasAttachment && ticket.attachmentData && (
                      <div className="pt-1">
                        {isImage ? (
                          <div className="inline-flex flex-col sm:flex-row sm:items-center gap-3 p-2.5 rounded-xl border border-slate-200 bg-slate-50">
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewImage({
                                  src: ticket.attachmentData!,
                                  name: ticket.attachmentName || 'Screenshot.jpg',
                                })
                              }
                              className="relative group rounded-lg overflow-hidden border border-slate-200 cursor-pointer shrink-0"
                            >
                              <img
                                src={ticket.attachmentData}
                                alt={ticket.attachmentName || 'Screenshot'}
                                className="w-36 h-24 object-cover"
                              />
                              <span className="absolute inset-0 bg-slate-900/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-[11px] font-bold gap-1">
                                <Maximize2 className="w-3.5 h-3.5" />
                                <span>බලන්න</span>
                              </span>
                            </button>
                            <div className="space-y-1.5 text-xs">
                              <div className="font-bold text-slate-800 truncate max-w-[220px]">
                                {ticket.attachmentName || 'Screenshot'}
                              </div>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPreviewImage({
                                      src: ticket.attachmentData!,
                                      name: ticket.attachmentName || 'Screenshot.jpg',
                                    })
                                  }
                                  className="px-2.5 py-1.5 rounded-lg bg-[#092B63] text-white text-[11px] font-bold cursor-pointer"
                                >
                                  විශාල කර බලන්න
                                </button>
                                <a
                                  href={getAttachmentDownloadHref(ticket.attachmentData, ticket.attachmentName || 'screenshot.jpg')}
                                  download={ticket.attachmentName || 'screenshot.jpg'}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 text-[11px] font-bold flex items-center gap-1"
                                >
                                  <Download className="w-3 h-3" />
                                  <span>බාගන්න</span>
                                </a>
                              </div>
                            </div>
                          </div>
                        ) : isPdf ? (
                          <a
                            href={getAttachmentDownloadHref(ticket.attachmentData, ticket.attachmentName || 'support_document.pdf')}
                            download={ticket.attachmentName || 'support_document.pdf'}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 text-[#092B63] text-xs font-bold transition-colors"
                          >
                            <FileText className="w-4 h-4 text-rose-600 shrink-0" />
                            <span className="truncate max-w-[260px]">
                              {ticket.attachmentName || 'Attachment.pdf'}
                            </span>
                            <Download className="w-4 h-4 shrink-0" />
                          </a>
                        ) : null}
                      </div>
                    )}
                  </div>

                  {/* Right: Direct WhatsApp & End/Delete Actions */}
                  <div className="flex flex-col sm:flex-row lg:flex-col gap-2.5 shrink-0 lg:w-64">
                    <a
                      href={whatsappHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) =>
                        openWhatsAppBusinessDirect(
                          ticket.whatsapp,
                          `ආයුබෝවන් ${ticket.fullName},\nEPS Sri Lanka Support කණ්ඩායමෙනි.\nඔබ යොමු කළ "${ticket.title}" පැමිණිල්ල සම්බන්ධයෙන් සම්බන්ධ වෙමු.`,
                          e
                        )
                      }
                      className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-xs transition-colors whitespace-nowrap"
                    >
                      <MessageCircle className="w-4 h-4 shrink-0" />
                      <span>WhatsApp Business පණිවිඩයක්</span>
                      <ExternalLink className="w-3.5 h-3.5 opacity-80 shrink-0" />
                    </a>

                    {confirmEndId === ticket.id ? (
                      <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 space-y-2">
                        <p className="text-[11px] font-bold text-rose-900 leading-snug">
                          මෙම පැමිණිල්ල සහ අමුණා ඇති PDF/Screenshot ඩේටාබේස් එකෙන් ස්ථිරවම මැකී යයි. තහවුරු කරන්නද?
                        </p>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={deletingId === ticket.id}
                            onClick={() => void handleConfirmEndAndDelete(ticket.id)}
                            className="flex-1 py-2 px-3 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold cursor-pointer disabled:opacity-50"
                          >
                            {deletingId === ticket.id ? 'මැකෙමින්...' : 'ඔව්, මකන්න'}
                          </button>
                          <button
                            type="button"
                            disabled={deletingId === ticket.id}
                            onClick={() => setConfirmEndId(null)}
                            className="py-2 px-3 rounded-lg bg-white border border-slate-300 text-slate-700 text-[11px] font-bold cursor-pointer"
                          >
                            නැත
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmEndId(ticket.id)}
                        className="w-full py-2.5 px-4 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Trash2 className="w-4 h-4 shrink-0" />
                        <span>විසඳා අවසන් කරන්න (End &amp; Delete)</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Lightbox Image Viewer Modal */}
      {previewImage && (
        <div
          className="fixed inset-0 z-[95] bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPreviewImage(null)}
        >
          <div
            className="relative max-w-3xl w-full bg-white rounded-2xl overflow-hidden shadow-2xl border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 bg-[#092B63] text-white flex items-center justify-between gap-3">
              <span className="text-xs font-bold truncate">{previewImage.name}</span>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={getAttachmentDownloadHref(previewImage.src, previewImage.name)}
                  download={previewImage.name}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-bold flex items-center gap-1"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>බාගන්න</span>
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewImage(null)}
                  className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="p-3 bg-slate-900 flex items-center justify-center max-h-[78dvh] overflow-auto">
              <img
                src={previewImage.src}
                alt={previewImage.name}
                className="max-h-[72dvh] w-auto object-contain rounded-lg"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
