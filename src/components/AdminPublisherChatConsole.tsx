import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Loader2,
  Mail,
  MessageCircle,
  Paperclip,
  Phone,
  RefreshCw,
  Send,
  Tag,
  UserCheck,
  X,
  XCircle,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { supabase } from '../lib/supabase';
import type { PublisherChatMessage, PublisherChatSession, PublisherProfile } from '../types';
import {
  formatWhatsAppDirectUrl,
  getAttachmentDownloadHref,
  prepareSupportAttachment,
  uploadSupportAttachmentToStorage,
  type PreparedAttachment,
} from '../utils/chatAttachments';
import { openSafeExternalLink } from '../utils/imageUtils';

interface AdminPublisherChatConsoleProps {
  onUnreadCountChange?: (count: number) => void;
}

function formatFeeValue(type?: 'percentage' | 'fixed', value?: number): string {
  const num = Number(value ?? 0);
  if (num <= 0) return 'LKR 0';
  return type === 'percentage' ? `${num}%` : `රු. ${num.toLocaleString()}`;
}

export const AdminPublisherChatConsole: React.FC<AdminPublisherChatConsoleProps> = ({
  onUnreadCountChange,
}) => {
  const { currentUser, setNotification } = useApp();
  const adminActor = currentUser?.username || 'admin';

  const [sessions, setSessions] = useState<PublisherChatSession[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<PublisherChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [draft, setDraft] = useState('');
  const [pendingAttachment, setPendingAttachment] = useState<PreparedAttachment | null>(null);
  const [isPreparing, setIsPreparing] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [showAccountDetails, setShowAccountDetails] = useState(true);
  const [copiedPromo, setCopiedPromo] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  const loadChats = useCallback(
    async (targetSessionId?: string | null) => {
      const sid = targetSessionId !== undefined ? targetSessionId : selectedId;
      try {
        const { data, error } = await supabase.rpc('admin_list_publisher_chats', {
          p_admin_username: adminActor,
          p_session_id: sid || null,
        });
        if (error) return;
        const res = data as {
          success?: boolean;
          sessions?: PublisherChatSession[];
          messages?: PublisherChatMessage[];
          totalUnread?: number;
        } | null;

        if (!res?.success) return;
        const nextSessions = Array.isArray(res.sessions) ? res.sessions : [];
        setSessions(nextSessions);
        onUnreadCountChange?.(Number(res.totalUnread || 0));

        if (sid) {
          setMessages(Array.isArray(res.messages) ? res.messages : []);
        } else if (nextSessions.length > 0) {
          const firstId = nextSessions[0].id;
          setSelectedId(firstId);
          const { data: msgRes } = await supabase.rpc('admin_list_publisher_chats', {
            p_admin_username: adminActor,
            p_session_id: firstId,
          });
          const typedMsg = msgRes as { messages?: PublisherChatMessage[] } | null;
          setMessages(Array.isArray(typedMsg?.messages) ? typedMsg!.messages! : []);
        } else {
          setMessages([]);
        }
      } finally {
        setIsLoading(false);
      }
    },
    [adminActor, onUnreadCountChange, selectedId]
  );

  useEffect(() => {
    void loadChats();
  }, [loadChats]);

  useEffect(() => {
    const channel = supabase
      .channel('eps-admin-publisher-chat-signals')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'publisher_chat_signals' },
        () => {
          void loadChats(selectedId);
        }
      )
      .subscribe();

    const timer = window.setInterval(() => {
      void loadChats(selectedId);
    }, 10000);

    return () => {
      supabase.removeChannel(channel);
      window.clearInterval(timer);
    };
  }, [loadChats, selectedId]);

  const handleSelectSession = async (s: PublisherChatSession) => {
    setSelectedId(s.id);
    if (s.unreadForAdmin > 0) {
      await supabase.rpc('admin_mark_publisher_chat_read', {
        p_session_id: s.id,
        p_admin_username: adminActor,
      });
    }
    await loadChats(s.id);
    window.setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setIsPreparing(true);
    try {
      const prepared = await prepareSupportAttachment(file);
      setPendingAttachment(prepared);
    } catch (err) {
      setNotification(err instanceof Error ? err.message : 'ගොනුව සැකසීමට නොහැකි විය.');
    } finally {
      setIsPreparing(false);
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId || isSending) return;
    const msg = draft.trim();
    if (!msg && !pendingAttachment) return;

    setIsSending(true);
    try {
      let attachmentPayload = pendingAttachment;
      if (attachmentPayload) {
        attachmentPayload = await uploadSupportAttachmentToStorage({
          folder: 'live-chat',
          entityId: selectedId,
          prepared: attachmentPayload,
        });
      }

      const { data, error } = await supabase.rpc('admin_send_publisher_chat_reply', {
        p_session_id: selectedId,
        p_message: msg,
        p_attachment_name: attachmentPayload?.attachmentName || null,
        p_attachment_type: attachmentPayload?.attachmentType || null,
        p_attachment_data: attachmentPayload?.attachmentData || null,
        p_admin_username: adminActor,
      });

      if (error || !(data as { success?: boolean })?.success) {
        setNotification((data as { error?: string })?.error || error?.message || 'පිළිතුර යැවීම අසාර්ථකයි.');
        return;
      }

      setDraft('');
      setPendingAttachment(null);
      await loadChats(selectedId);
      window.setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);
    } finally {
      setIsSending(false);
    }
  };

  const handleEndSession = async (sid: string) => {
    await supabase.rpc('admin_end_publisher_chat_session', {
      p_session_id: sid,
      p_admin_username: adminActor,
    });
    await loadChats(sid);
    setNotification('Partner Live Chat සැසිය අවසන් කරන ලදී.');
  };

  const activeSession = sessions.find((s) => s.id === selectedId) || null;
  const pubDetails: PublisherProfile | null = activeSession?.publisherDetails || null;

  return (
    <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h4 className="text-base font-black text-slate-900 flex items-center gap-2">
            <MessageCircle className="w-5 h-5 text-[#092B63]" />
            <span>Partner &amp; Content Creators Live Chat</span>
          </h4>
          <p className="text-xs text-slate-500 mt-0.5">
            ලියාපදිංචි Publishers සහ Partner අමුත්තන් සමඟ සජීවීව කතාබස් කිරීම, Screenshots/PDF බැලීම සහ Publisher Account Details පරීක්ෂා කිරීම.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadChats(selectedId)}
          className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          <span>Refresh Chats</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[560px]">
        {/* Left Session List */}
        <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-slate-200 divide-y divide-slate-100 max-h-[640px] overflow-y-auto">
          {sessions.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              {isLoading ? 'පූරණය වෙමින් පවතී...' : 'තවම Partner Live Chat පණිවිඩ නොමැත.'}
            </div>
          ) : (
            sessions.map((s) => {
              const isSelected = s.id === selectedId;
              const pd = s.publisherDetails;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => void handleSelectSession(s)}
                  className={`w-full text-left p-4 transition-colors cursor-pointer space-y-1.5 ${
                    isSelected ? 'bg-blue-50/80 border-l-4 border-l-[#092B63]' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-black text-xs text-slate-900 truncate">
                      {pd?.fullName || s.publisherName}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {s.unreadForAdmin > 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-black">
                          {s.unreadForAdmin}
                        </span>
                      )}
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                          s.status === 'active'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {s.status === 'active' ? 'Active' : 'Ended'}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                    <span
                      className={`px-1.5 py-0.5 rounded font-bold ${
                        pd?.approvalStatus === 'approved' || s.isApprovedPublisher
                          ? 'bg-blue-100 text-[#092B63]'
                          : pd?.approvalStatus === 'pending'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {pd?.approvalStatus === 'approved' || s.isApprovedPublisher
                        ? 'Approved Partner'
                        : pd?.approvalStatus === 'pending'
                        ? 'Pending Applicant'
                        : 'Direct Partner Visitor'}
                    </span>
                    {(pd?.promoCode || s.promoCode) && (
                      <span className="inline-flex items-center gap-0.5 font-mono font-bold text-[#092B63]">
                        <Tag className="w-3 h-3" />
                        {pd?.promoCode || s.promoCode}
                      </span>
                    )}
                  </div>

                  <div className="text-[11px] text-slate-500 truncate">
                    {s.lastMessageText || pd?.email || s.publisherEmail || 'Direct Live Chat'}
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Right Conversation Pane */}
        <div className="lg:col-span-8 flex flex-col bg-slate-50/70">
          {!activeSession ? (
            <div className="flex-1 flex items-center justify-center p-10 text-xs text-slate-500">
              පිළිතුරු ලබාදීමට සහ Publisher ගිණුම් විස්තර බැලීමට වම්පසින් කතාබහක් තෝරන්න.
            </div>
          ) : (
            <>
              {/* Conversation Header Bar */}
              <div className="bg-white border-b border-slate-200 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5 text-xs">
                  <div className="font-black text-slate-900 flex flex-wrap items-center gap-2">
                    <span>{pubDetails?.fullName || activeSession.publisherName}</span>
                    {(pubDetails?.approvalStatus === 'approved' || activeSession.isApprovedPublisher) && (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    )}
                    {(pubDetails?.promoCode || activeSession.promoCode) && (
                      <button
                        type="button"
                        onClick={() => {
                          const code = pubDetails?.promoCode || activeSession.promoCode || '';
                          void navigator.clipboard.writeText(code);
                          setCopiedPromo(true);
                          setTimeout(() => setCopiedPromo(false), 1600);
                        }}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-blue-50 border border-blue-200 font-mono text-[11px] font-black text-[#092B63] cursor-pointer"
                        title="Copy Promo Code"
                      >
                        <span>{pubDetails?.promoCode || activeSession.promoCode}</span>
                        {copiedPromo ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                      </button>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {pubDetails?.email || activeSession.publisherEmail || 'Direct Partner Chat Session'}
                    {(pubDetails?.whatsapp || activeSession.publisherWhatsapp)
                      ? ` · ${pubDetails?.whatsapp || activeSession.publisherWhatsapp}`
                      : ''}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAccountDetails((prev) => !prev)}
                    className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#092B63] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    <span>Account Details</span>
                    {showAccountDetails ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </button>

                  {activeSession.status === 'active' && (
                    <button
                      type="button"
                      onClick={() => void handleEndSession(activeSession.id)}
                      className="px-3 py-1.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>End Chat</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Publisher Account Details Card inside Live Chat */}
              {showAccountDetails && (
                <div className="bg-blue-50/50 border-b border-slate-200 px-5 py-3.5 text-xs space-y-3">
                  {pubDetails ? (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-black text-[#092B63] uppercase tracking-wider text-[11px]">
                            Publisher Account Details
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                              pubDetails.approvalStatus === 'approved'
                                ? pubDetails.isActive
                                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                                  : 'bg-rose-100 text-rose-800 border border-rose-200'
                                : pubDetails.approvalStatus === 'pending'
                                ? 'bg-amber-100 text-amber-900 border border-amber-200'
                                : 'bg-rose-100 text-rose-800 border border-rose-200'
                            }`}
                          >
                            {pubDetails.approvalStatus === 'approved'
                              ? pubDetails.isActive
                                ? 'Approved & Active'
                                : 'Approved (Inactive)'
                              : pubDetails.approvalStatus === 'pending'
                              ? 'Pending Approval'
                              : 'Rejected'}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-bold text-slate-600">
                            {pubDetails.isLifetime
                              ? 'Validity: Lifetime'
                              : pubDetails.validUntil
                              ? `Valid Until: ${pubDetails.validUntil.slice(0, 10)}`
                              : 'Custom Date'}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {pubDetails.whatsapp && (
                            <button
                              type="button"
                              onClick={() =>
                                openSafeExternalLink(
                                  formatWhatsAppDirectUrl(
                                    pubDetails.whatsapp,
                                    `ආයුබෝවන් ${pubDetails.fullName}, EPS Sri Lanka Partner Support වෙතින් ඔබව සම්බන්ධ කර ගන්නෙමු.`
                                  )
                                )
                              }
                              className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Phone className="w-3 h-3" />
                              <span>WhatsApp: {pubDetails.whatsapp}</span>
                            </button>
                          )}
                          {pubDetails.channelUrl && (
                            <button
                              type="button"
                              onClick={() => openSafeExternalLink(pubDetails.channelUrl!)}
                              className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-[#092B63] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <ExternalLink className="w-3 h-3" />
                              <span>Channel</span>
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                        {/* Identity & Contact */}
                        <div className="bg-white rounded-xl border border-slate-200 p-3 space-y-1">
                          <div className="text-[10px] font-bold text-slate-400 uppercase">
                            Contact &amp; Identity
                          </div>
                          <div className="font-bold text-slate-900 flex items-center gap-1.5 truncate">
                            <Mail className="w-3 h-3 text-[#092B63] shrink-0" />
                            <span className="truncate">{pubDetails.email || '—'}</span>
                          </div>
                          <div className="text-[11px] text-slate-600">
                            NIC: <strong className="font-mono">{pubDetails.nicNumber || '—'}</strong>
                            {pubDetails.dateOfBirth ? ` · DOB: ${pubDetails.dateOfBirth}` : ''}
                          </div>
                          <div className="text-[11px] text-slate-600 truncate">
                            Packages:{' '}
                            <strong className="uppercase">
                              {(pubDetails.allowedPackages || []).join(', ') || 'All'}
                            </strong>
                          </div>
                        </div>

                        {/* Promo & Fee Terms */}
                        <div className="bg-white rounded-xl border border-slate-200 p-3 space-y-1">
                          <div className="text-[10px] font-bold text-slate-400 uppercase">
                            Promo, Commission &amp; Fee Terms
                          </div>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px]">
                            <span>
                              Discount:{' '}
                              <strong>
                                {formatFeeValue(pubDetails.discountType, pubDetails.discountValue)}
                              </strong>
                            </span>
                            <span>
                              Comm:{' '}
                              <strong className="text-emerald-700">
                                {formatFeeValue(pubDetails.commissionType, pubDetails.commissionValue)}
                              </strong>
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-600">
                            PayHere Fee: <strong>{pubDetails.payhereFeePercent}%</strong> · Service:{' '}
                            <strong>
                              {formatFeeValue(pubDetails.serviceFeeType, pubDetails.serviceFeeValue)}
                            </strong>{' '}
                            · Tx:{' '}
                            <strong>
                              {formatFeeValue(
                                pubDetails.transactionFeeType,
                                pubDetails.transactionFeeValue
                              )}
                            </strong>
                          </div>
                          <div className="text-[10px] text-slate-500">
                            Base:{' '}
                            {pubDetails.commissionBase === 'paid_amount'
                              ? 'Gross Paid Amount'
                              : 'Net After Gateway, Service & Tx Fees'}
                          </div>
                        </div>

                        {/* Bank & Live Balances */}
                        <div className="bg-white rounded-xl border border-slate-200 p-3 space-y-1">
                          <div className="text-[10px] font-bold text-slate-400 uppercase flex items-center gap-1">
                            <Building2 className="w-3 h-3 text-[#092B63]" />
                            <span>Bank &amp; Wallet Summary</span>
                          </div>
                          <div className="text-[11px] text-slate-700 truncate">
                            {pubDetails.bankAccountNumber
                              ? `${pubDetails.bankName} (${pubDetails.bankBranch || '-'}) · ${pubDetails.bankAccountNumber}`
                              : 'Bank details not added'}
                          </div>
                          <div className="grid grid-cols-3 gap-1 pt-0.5 text-[10px] tabular-nums">
                            <div className="bg-blue-50 rounded px-1.5 py-1">
                              <span className="text-slate-500 block">Main</span>
                              <strong className="text-[#092B63]">
                                {(pubDetails.mainBalance ?? 0).toLocaleString()}
                              </strong>
                            </div>
                            <div className="bg-amber-50 rounded px-1.5 py-1">
                              <span className="text-slate-500 block">Pending</span>
                              <strong className="text-amber-800">
                                {(pubDetails.pendingBalance ?? 0).toLocaleString()}
                              </strong>
                            </div>
                            <div className="bg-emerald-50 rounded px-1.5 py-1">
                              <span className="text-slate-500 block">
                                Paid ({pubDetails.totalReferrals ?? 0})
                              </span>
                              <strong className="text-emerald-800">
                                {(pubDetails.completedTotal ?? 0).toLocaleString()}
                              </strong>
                            </div>
                          </div>
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className="bg-white rounded-xl border border-slate-200 px-3.5 py-2.5 text-[11px] text-slate-600 flex flex-wrap items-center justify-between gap-2">
                      <span>
                        මෙම කතාබහ <strong>ලියාපදිංචි Publisher ගිණුමකට පිවිසීමට පෙර</strong> ආරම්භ කරන ලද සෘජු Partner Visitor සැසියකි. පරිශීලකයා `/publisher` වෙත පිවිසි විගස ඔහුගේ Publisher Account Details ස්වයංක්‍රීයව මෙහි සම්බන්ධ වේ.
                      </span>
                      <span className="font-mono text-[10px] text-slate-400">
                        Session ID: {activeSession.id.slice(0, 8)}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* Message Thread */}
              <div className="flex-1 overflow-y-auto p-5 space-y-3 max-h-[380px]">
                {messages.map((m) => {
                  const isAdmin = m.senderRole === 'admin';
                  const isPdf =
                    m.attachmentType === 'application/pdf' ||
                    (m.attachmentName || '').toLowerCase().endsWith('.pdf');
                  return (
                    <div key={m.id} className={`flex ${isAdmin ? 'justify-end' : 'justify-start'}`}>
                      <div
                        className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-xs space-y-1.5 ${
                          isAdmin
                            ? 'bg-[#092B63] text-white rounded-br-sm'
                            : 'bg-white border border-slate-200 text-slate-800 rounded-bl-sm'
                        }`}
                      >
                        <div className={`text-[10px] font-bold ${isAdmin ? 'text-blue-200' : 'text-[#092B63]'}`}>
                          {m.senderName}
                        </div>
                        {m.message && <p className="whitespace-pre-wrap break-words">{m.message}</p>}
                        {m.attachmentData && (
                          <div className="pt-1">
                            {isPdf ? (
                              <button
                                type="button"
                                onClick={() =>
                                  openSafeExternalLink(
                                    getAttachmentDownloadHref(m.attachmentData!, m.attachmentName)
                                  )
                                }
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                                  isAdmin ? 'bg-white/15 text-white' : 'bg-slate-100 text-[#092B63]'
                                }`}
                              >
                                <FileText className="w-3.5 h-3.5" />
                                <span>{m.attachmentName || 'Document.pdf'}</span>
                                <Download className="w-3 h-3" />
                              </button>
                            ) : m.attachmentData?.trim() ? (
                              <img
                                src={m.attachmentData}
                                alt={m.attachmentName || 'Attachment'}
                                onClick={() => openSafeExternalLink(m.attachmentData!)}
                                className="max-h-48 rounded-xl border border-black/10 cursor-pointer object-cover"
                              />
                            ) : null}
                          </div>
                        )}
                        <div className={`text-[10px] text-right ${isAdmin ? 'text-blue-200' : 'text-slate-400'}`}>
                          {new Date(m.createdAt).toLocaleString()}
                        </div>
                      </div>
                    </div>
                  );
                })}
                <div ref={endRef} />
              </div>

              {activeSession.status === 'active' ? (
                <form onSubmit={handleSendReply} className="p-4 bg-white border-t border-slate-200 space-y-2">
                  {pendingAttachment && (
                    <div className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-blue-50 border border-blue-200 text-xs font-bold text-[#092B63]">
                      <span className="truncate">{pendingAttachment.attachmentName}</span>
                      <button
                        type="button"
                        onClick={() => setPendingAttachment(null)}
                        className="text-rose-600 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                  <div className="flex items-center gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*,application/pdf"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={isPreparing || isSending}
                      onClick={() => fileInputRef.current?.click()}
                      title="Screenshot හෝ PDF අමුණන්න"
                      className="p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                    >
                      {isPreparing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Paperclip className="w-4 h-4" />}
                    </button>
                    <input
                      type="text"
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      placeholder="Creator හට පිළිතුරක් ලියන්න..."
                      className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs focus:outline-none focus:border-[#092B63]"
                    />
                    <button
                      type="submit"
                      disabled={isSending || (!draft.trim() && !pendingAttachment)}
                      className="px-4 py-2.5 rounded-xl bg-[#092B63] hover:bg-[#164B9B] disabled:opacity-50 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                    >
                      {isSending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                      <span>Send</span>
                    </button>
                  </div>
                </form>
              ) : (
                <div className="p-4 bg-slate-100 border-t border-slate-200 text-center text-xs text-slate-600 font-bold">
                  මෙම Chat සැසිය අවසන් කර ඇත.
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
