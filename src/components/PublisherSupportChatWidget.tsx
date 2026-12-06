import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  CheckCheck,
  Download,
  FileText,
  Headphones,
  Loader2,
  Maximize2,
  MessageCircle,
  Paperclip,
  Send,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { supabase } from '../lib/supabase';
import type { PublisherChatMessage, PublisherChatSession } from '../types';
import { playSupportAlertChime } from '../utils/browserNotifications';
import {
  getAttachmentDownloadHref,
  prepareSupportAttachment,
  uploadSupportAttachmentToStorage,
  type PreparedAttachment,
} from '../utils/chatAttachments';
import {
  clearPersistedPublisherChat,
  readPersistedPublisherChatAsync,
  readPersistedPublisherChatSync,
  savePersistedPublisherChat,
} from '../utils/persistentSession';
import { openSafeExternalLink } from '../utils/imageUtils';

export const PublisherSupportChatWidget: React.FC = () => {
  const { activeView, isPublisherLoggedIn, getPublisherAuthToken, setNotification } = useApp();

  // Strictly English on /publisher dashboard; bilingual toggle on /publisher/register & policy pages
  const isStrictEnglish = activeView === 'publisher';
  const [lang, setLang] = useState<'en' | 'si'>('en');
  const effectiveLang: 'en' | 'si' = isStrictEnglish ? 'en' : lang;

  const [isOpen, setIsOpen] = useState(false);
  const [session, setSession] = useState<PublisherChatSession | null>(null);
  const [messages, setMessages] = useState<PublisherChatMessage[]>([]);
  const [chatToken, setChatToken] = useState<string>(() => {
    return readPersistedPublisherChatSync()?.chatToken || '';
  });

  const [isOpening, setIsOpening] = useState(false);
  const [chatError, setChatError] = useState('');

  // Composer state
  const [draft, setDraft] = useState('');
  const [pendingAttachment, setPendingAttachment] = useState<PreparedAttachment | null>(null);
  const [isPreparingAttachment, setIsPreparingAttachment] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [previewImage, setPreviewImage] = useState<{ src: string; name: string } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const isOpenRef = useRef(isOpen);
  const prevUnreadRef = useRef<number>(0);
  const openingInFlightRef = useRef<Promise<{ sessionId: string; chatToken: string } | null> | null>(
    null
  );

  useEffect(() => {
    isOpenRef.current = isOpen;
  }, [isOpen]);

  const copy = useMemo(() => {
    if (effectiveLang === 'si') {
      return {
        launcherTitle: 'Partner Live Chat',
        headerTitle: 'EPS Partner & Creator Live Chat',
        headerSub: 'සෘජු Admin සහාය · Screenshots සහ PDF ගොනු අමුණා එවන්න',
        placeholder: 'පණිවිඩයක් ලියන්න හෝ Screenshot / PDF අමුණන්න...',
        connecting: 'Partner Support සමඟ සම්බන්ධ වෙමින් පවතී...',
        endedNote: 'මෙම කතාබහ Admin විසින් අවසන් කර ඇත. නව කතාබහක් අරඹන්න.',
        newChatBtn: 'නව Chat එකක් අරඹන්න',
        emptyThread:
          'හෙලෝ! ඔබට Promo Code, කොමිස් ගණනය, Payouts හෝ ලියාපදිංචිය ගැන ඕනෑම ප්‍රශ්නයක් මෙහි කෙළින්ම විමසන්න (Screenshots හෝ PDF ද ඇමිණිය හැක).',
        attachTitle: 'Screenshot හෝ PDF අමුණන්න',
      };
    }
    return {
      launcherTitle: 'Partner Live Chat',
      headerTitle: 'EPS Partner Live Chat',
      headerSub: 'Direct Admin assistance · Send messages, screenshots & PDFs',
      placeholder: 'Type a message or attach a screenshot / PDF...',
      connecting: 'Connecting to Partner Support...',
      endedNote: 'This support session has been closed by Admin.',
      newChatBtn: 'Start New Conversation',
      emptyThread:
        'Welcome to EPS Partner Live Chat! Send a direct message or upload a screenshot/PDF for help with promo codes, fees, or payouts.',
      attachTitle: 'Attach Screenshot or PDF',
    };
  }, [effectiveLang]);

  const scrollToBottom = useCallback(() => {
    window.setTimeout(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  }, []);

  const markAsRead = useCallback(
    async (sid: string, cTok: string) => {
      const pubToken = isPublisherLoggedIn ? getPublisherAuthToken() : null;
      if (!sid || (!pubToken && !cTok)) return;
      try {
        await supabase.rpc('mark_publisher_chat_read', {
          p_session_id: sid,
          p_publisher_token: pubToken || null,
          p_chat_token: cTok || null,
        });
      } catch {}
    },
    [getPublisherAuthToken, isPublisherLoggedIn]
  );

  const openOrResumeSession = useCallback(
    async (opts?: {
      tokenOverride?: string | null;
      forceNew?: boolean;
    }): Promise<{ sessionId: string; chatToken: string } | null> => {
      if (openingInFlightRef.current && !opts?.forceNew) {
        return openingInFlightRef.current;
      }

      const task = (async () => {
        const pubToken = isPublisherLoggedIn ? getPublisherAuthToken() : null;
        const existingTok = opts?.forceNew
          ? ''
          : opts?.tokenOverride !== undefined
          ? opts.tokenOverride || ''
          : chatToken;

        setIsOpening(true);
        setChatError('');
        try {
          const { data, error } = await supabase.rpc('open_publisher_chat_session', {
            p_publisher_token: pubToken || null,
            p_name: '',
            p_email: '',
            p_whatsapp: '',
            p_existing_chat_token: pubToken ? null : existingTok || null,
          });

          if (error) {
            setChatError(error.message || 'Unable to connect to Partner Support.');
            return null;
          }

          const res = data as {
            success?: boolean;
            error?: string;
            chatToken?: string;
            session?: PublisherChatSession;
            messages?: PublisherChatMessage[];
          } | null;

          if (!res?.success || !res.session) {
            // If a stale existing chat token failed, retry cleanly once as a fresh direct session
            if (existingTok && !opts?.forceNew) {
              clearPersistedPublisherChat();
              setChatToken('');
              const retry = await supabase.rpc('open_publisher_chat_session', {
                p_publisher_token: pubToken || null,
                p_name: '',
                p_email: '',
                p_whatsapp: '',
                p_existing_chat_token: null,
              });
              const retryRes = retry.data as {
                success?: boolean;
                error?: string;
                chatToken?: string;
                session?: PublisherChatSession;
                messages?: PublisherChatMessage[];
              } | null;
              if (!retry.error && retryRes?.success && retryRes.session) {
                const freshTok = retryRes.chatToken || '';
                setSession(retryRes.session);
                setMessages(Array.isArray(retryRes.messages) ? retryRes.messages : []);
                if (freshTok) {
                  setChatToken(freshTok);
                  savePersistedPublisherChat({
                    sessionId: retryRes.session.id,
                    chatToken: freshTok,
                  });
                }
                scrollToBottom();
                return { sessionId: retryRes.session.id, chatToken: freshTok };
              }
            }
            if (res?.error) setChatError(res.error);
            return null;
          }

          const resolvedTok = res.chatToken || existingTok || '';
          setSession(res.session);
          setMessages(Array.isArray(res.messages) ? res.messages : []);
          if (resolvedTok) {
            setChatToken(resolvedTok);
            savePersistedPublisherChat({ sessionId: res.session.id, chatToken: resolvedTok });
          }

          if (isOpenRef.current && res.session.unreadForPublisher > 0) {
            void markAsRead(res.session.id, resolvedTok);
          }
          scrollToBottom();
          return { sessionId: res.session.id, chatToken: resolvedTok };
        } catch (err: any) {
          setChatError(err?.message || 'Unable to connect to Partner Support.');
          return null;
        } finally {
          setIsOpening(false);
          openingInFlightRef.current = null;
        }
      })();

      openingInFlightRef.current = task;
      return task;
    },
    [chatToken, getPublisherAuthToken, isPublisherLoggedIn, markAsRead, scrollToBottom]
  );

  const refreshSnapshot = useCallback(
    async (sidOverride?: string, tokOverride?: string) => {
      const sid = sidOverride || session?.id;
      if (!sid) return;
      const pubToken = isPublisherLoggedIn ? getPublisherAuthToken() : null;
      const tok = tokOverride !== undefined ? tokOverride : chatToken;
      if (!pubToken && !tok) return;

      try {
        const { data, error } = await supabase.rpc('get_publisher_chat_snapshot', {
          p_session_id: sid,
          p_publisher_token: pubToken || null,
          p_chat_token: tok || null,
        });
        if (error) return;
        const res = data as {
          success?: boolean;
          session?: PublisherChatSession;
          messages?: PublisherChatMessage[];
        } | null;
        if (!res?.success || !res.session) return;

        const nextUnread = res.session.unreadForPublisher || 0;
        if (nextUnread > prevUnreadRef.current && !isOpenRef.current) {
          playSupportAlertChime();
        }
        prevUnreadRef.current = nextUnread;

        setSession(res.session);
        setMessages(Array.isArray(res.messages) ? res.messages : []);

        if (isOpenRef.current && nextUnread > 0) {
          void markAsRead(res.session.id, tok);
        }
      } catch {}
    },
    [chatToken, getPublisherAuthToken, isPublisherLoggedIn, markAsRead, session?.id]
  );

  // Restore existing partner or guest chat session silently on mount / login
  useEffect(() => {
    if (isPublisherLoggedIn) {
      void openOrResumeSession();
      return;
    }
    let cancelled = false;
    void readPersistedPublisherChatAsync().then((saved) => {
      if (cancelled) return;
      if (saved?.chatToken) {
        setChatToken(saved.chatToken);
        void openOrResumeSession({ tokenOverride: saved.chatToken });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [isPublisherLoggedIn]);

  // Auto-open direct session immediately when widget is opened (no form!)
  useEffect(() => {
    if (isOpen && !session && !isOpening) {
      void openOrResumeSession();
    }
  }, [isOpen, isOpening, openOrResumeSession, session]);

  // Real-time push on non-PII publisher_chat_signals + 10s fallback polling
  useEffect(() => {
    if (!session?.id) return;
    const channel = supabase
      .channel(`eps-pub-chat-${session.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'publisher_chat_signals',
          filter: `session_id=eq.${session.id}`,
        },
        () => {
          void refreshSnapshot();
        }
      )
      .subscribe();

    const interval = window.setInterval(() => {
      void refreshSnapshot();
    }, 10000);

    const onVis = () => {
      if (document.visibilityState === 'visible') {
        void refreshSnapshot();
      }
    };
    document.addEventListener('visibilitychange', onVis);

    return () => {
      supabase.removeChannel(channel);
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [refreshSnapshot, session?.id]);

  useEffect(() => {
    if (isOpen && session?.id && session.unreadForPublisher > 0) {
      void markAsRead(session.id, chatToken);
    }
    if (isOpen) {
      scrollToBottom();
    }
  }, [chatToken, isOpen, markAsRead, scrollToBottom, session?.id, session?.unreadForPublisher]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setIsPreparingAttachment(true);
    try {
      const prepared = await prepareSupportAttachment(file);
      setPendingAttachment(prepared);
    } catch (err) {
      setNotification(err instanceof Error ? err.message : 'Attachment error');
    } finally {
      setIsPreparingAttachment(false);
    }
  };

  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (isSending) return;
    const text = draft.trim();
    if (!text && !pendingAttachment) return;

    setIsSending(true);
    setChatError('');
    try {
      let activeSessionId = session?.id || '';
      let activeChatTok = chatToken;

      if (!activeSessionId) {
        const opened = await openOrResumeSession();
        if (!opened?.sessionId) {
          setChatError('Unable to initialize live chat session. Please retry.');
          return;
        }
        activeSessionId = opened.sessionId;
        activeChatTok = opened.chatToken;
      }

      const pubToken = isPublisherLoggedIn ? getPublisherAuthToken() : null;
      let attachmentPayload = pendingAttachment;
      if (attachmentPayload) {
        attachmentPayload = await uploadSupportAttachmentToStorage({
          folder: 'live-chat',
          entityId: activeSessionId,
          prepared: attachmentPayload,
        });
      }

      const { data, error } = await supabase.rpc('send_publisher_chat_message', {
        p_session_id: activeSessionId,
        p_message: text,
        p_attachment_name: attachmentPayload?.attachmentName || null,
        p_attachment_type: attachmentPayload?.attachmentType || null,
        p_attachment_data: attachmentPayload?.attachmentData || null,
        p_publisher_token: pubToken || null,
        p_chat_token: activeChatTok || null,
      });

      if (error || !(data as { success?: boolean })?.success) {
        setChatError(
          (data as { error?: string })?.error || error?.message || 'Failed to send message.'
        );
        return;
      }

      setDraft('');
      setPendingAttachment(null);
      await refreshSnapshot(activeSessionId, activeChatTok);
      scrollToBottom();
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Failed to send message.');
    } finally {
      setIsSending(false);
    }
  };

  const unreadCount = session?.unreadForPublisher || 0;

  return (
    <>
      {/* Floating Chat Launcher */}
      {!isOpen && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label={copy.launcherTitle}
          className="fixed bottom-5 right-5 z-[110] inline-flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-[#092B63] hover:bg-[#164B9B] text-white shadow-xl border border-blue-400/30 font-extrabold text-xs cursor-pointer transition-transform hover:-translate-y-0.5"
        >
          <div className="relative">
            <MessageCircle className="w-5 h-5 text-amber-300" />
            {unreadCount > 0 && (
              <span className="absolute -top-2 -right-2 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-black flex items-center justify-center">
                {unreadCount}
              </span>
            )}
          </div>
          <span>{copy.launcherTitle}</span>
        </button>
      )}

      {/* Drawer / Modal */}
      {isOpen && (
        <div className="fixed bottom-4 right-4 left-4 sm:left-auto sm:w-[395px] z-[120] bg-white rounded-3xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[82vh]">
          {/* Header */}
          <div className="bg-[#092B63] text-white px-4 py-3.5 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                <Headphones className="w-5 h-5 text-amber-300" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-black truncate">{copy.headerTitle}</div>
                <div className="text-[10px] text-blue-100 truncate">{copy.headerSub}</div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {!isStrictEnglish && (
                <button
                  type="button"
                  onClick={() => setLang((prev) => (prev === 'en' ? 'si' : 'en'))}
                  className="px-2 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-[10px] font-bold cursor-pointer"
                >
                  {effectiveLang === 'en' ? 'සිංහල' : 'EN'}
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-1.5 rounded-lg hover:bg-white/15 text-white cursor-pointer"
                aria-label="Close chat"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Direct Chat Messages Stream (zero intake forms) */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50 min-h-[270px] max-h-[400px]">
            {isOpening && !session ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-5 text-xs text-slate-600 flex items-center justify-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-[#092B63]" />
                <span>{copy.connecting}</span>
              </div>
            ) : messages.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-4 text-xs text-slate-600 leading-relaxed text-center">
                {copy.emptyThread}
              </div>
            ) : (
              messages.map((m) => {
                const isSelf = m.senderRole === 'publisher';
                const isPdf =
                  m.attachmentType === 'application/pdf' ||
                  (m.attachmentName || '').toLowerCase().endsWith('.pdf');
                return (
                  <div key={m.id} className={`flex ${isSelf ? 'justify-end' : 'justify-start'}`}>
                    <div
                      className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-xs space-y-1.5 shadow-2xs ${
                        isSelf
                          ? 'bg-[#092B63] text-white rounded-br-sm'
                          : 'bg-white border border-slate-200 text-slate-800 rounded-bl-sm'
                      }`}
                    >
                      <div
                        className={`text-[10px] font-bold ${
                          isSelf ? 'text-blue-200' : 'text-[#092B63]'
                        }`}
                      >
                        {m.senderName}
                      </div>

                      {m.message && (
                        <p className="whitespace-pre-wrap break-words leading-relaxed">
                          {m.message}
                        </p>
                      )}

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
                                isSelf
                                  ? 'bg-white/15 text-white hover:bg-white/25'
                                  : 'bg-slate-100 text-[#092B63] hover:bg-slate-200'
                              }`}
                            >
                              <FileText className="w-3.5 h-3.5" />
                              <span className="truncate max-w-[160px]">
                                {m.attachmentName || 'Document.pdf'}
                              </span>
                              <Download className="w-3 h-3" />
                            </button>
                          ) : m.attachmentData?.trim() ? (
                            <div className="relative group inline-block">
                              <img
                                src={m.attachmentData}
                                alt={m.attachmentName || 'Attachment'}
                                onClick={() =>
                                  setPreviewImage({
                                    src: m.attachmentData!,
                                    name: m.attachmentName || 'Image',
                                  })
                                }
                                className="max-h-44 rounded-xl border border-black/10 cursor-pointer object-cover"
                              />
                              <span className="absolute bottom-1.5 right-1.5 p-1 rounded-md bg-black/60 text-white opacity-80">
                                <Maximize2 className="w-3 h-3" />
                              </span>
                            </div>
                          ) : null}
                        </div>
                      )}

                      <div
                        className={`flex items-center justify-end gap-1 text-[10px] ${
                          isSelf ? 'text-blue-200' : 'text-slate-400'
                        }`}
                      >
                        <span>
                          {new Date(m.createdAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                        {isSelf &&
                          (m.isRead ? (
                            <CheckCheck className="w-3 h-3 text-emerald-300" />
                          ) : (
                            <Check className="w-3 h-3" />
                          ))}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
            <div ref={messagesEndRef} />
          </div>

          {chatError && (
            <div className="px-3 py-1.5 bg-rose-50 border-t border-rose-200 text-[11px] text-rose-700 font-bold flex items-center justify-between gap-2">
              <span className="truncate">{chatError}</span>
              {!session && (
                <button
                  type="button"
                  onClick={() => void openOrResumeSession({ forceNew: true })}
                  className="underline shrink-0 cursor-pointer"
                >
                  Retry
                </button>
              )}
            </div>
          )}

          {session?.status === 'ended' ? (
            <div className="p-3 bg-slate-100 border-t border-slate-200 text-center space-y-2 text-xs">
              <p className="text-slate-700 font-semibold">{copy.endedNote}</p>
              <button
                type="button"
                onClick={() => {
                  clearPersistedPublisherChat();
                  setSession(null);
                  setMessages([]);
                  setChatToken('');
                  void openOrResumeSession({ forceNew: true });
                }}
                className="px-4 py-2 rounded-xl bg-[#092B63] text-white font-bold cursor-pointer"
              >
                {copy.newChatBtn}
              </button>
            </div>
          ) : (
            <form
              onSubmit={handleSendMessage}
              className="p-3 bg-white border-t border-slate-200 space-y-2 shrink-0"
            >
              {pendingAttachment && (
                <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-blue-50 border border-blue-200 text-[11px] text-[#092B63] font-bold">
                  <span className="truncate">{pendingAttachment.attachmentName}</span>
                  <button
                    type="button"
                    onClick={() => setPendingAttachment(null)}
                    className="p-0.5 text-rose-600 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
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
                  disabled={isPreparingAttachment || isSending}
                  onClick={() => fileInputRef.current?.click()}
                  title={copy.attachTitle}
                  className="p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer shrink-0"
                >
                  {isPreparingAttachment ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Paperclip className="w-4 h-4" />
                  )}
                </button>

                <input
                  type="text"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={copy.placeholder}
                  className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:border-[#092B63]"
                />

                <button
                  type="submit"
                  disabled={isSending || isOpening || (!draft.trim() && !pendingAttachment)}
                  className="p-2.5 rounded-xl bg-[#092B63] hover:bg-[#164B9B] disabled:opacity-50 text-white cursor-pointer shrink-0"
                >
                  {isSending ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Image Lightbox Modal */}
      {previewImage &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[200] bg-black/80 flex items-center justify-center p-4"
            onClick={() => setPreviewImage(null)}
          >
            <div
              className="relative max-w-3xl max-h-[90vh] bg-white rounded-2xl p-2"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setPreviewImage(null)}
                className="absolute -top-3 -right-3 p-1.5 rounded-full bg-slate-900 text-white shadow-md cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
              {previewImage.src && (
                <img
                  src={previewImage.src}
                  alt={previewImage.name}
                  className="max-h-[82vh] rounded-xl object-contain"
                />
              )}
            </div>
          </div>,
          document.body
        )}
    </>
  );
};
