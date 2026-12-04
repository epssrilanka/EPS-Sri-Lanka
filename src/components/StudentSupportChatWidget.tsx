import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Bell,
  BellOff,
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
  Star,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { SupportChatMessage, SupportChatSession } from '../types';
import {
  getBrowserNotificationPermission,
  playSupportAlertChime,
  requestBrowserNotificationPermission,
  sendBrowserNotification,
} from '../utils/browserNotifications';
import {
  getAttachmentDownloadHref,
  prepareSupportAttachment,
  uploadSupportAttachmentToStorage,
  type PreparedAttachment,
} from '../utils/chatAttachments';
import {
  fetchStudentSnapshotDirect,
  markSessionReadDirect,
  openOrCreateStudentSessionDirect,
  parseJsonResponseSafe,
  sendChatMessageDirect,
  submitFeedbackDirect,
} from '../utils/chatDirectFallback';

interface PresenceState {
  isOnline: boolean;
  lastSeenAt: string;
}

const formatChatTime = (iso?: string) => {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
};

const formatLastSeenDateTime = (iso?: string) => {
  if (!iso) return '—';
  try {
    const d = new Date(iso);
    return d.toLocaleString('en-GB', {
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

export const StudentSupportChatWidget: React.FC = () => {
  const { currentUser, canDownloadPaidContent, hasVideoPackageAccess, setNotification } = useApp();

  // Enabled for Silver, Gold, Premium, AND active 60-Lesson Video Package students
  const isEligiblePaidStudent = Boolean(
    currentUser?.role === 'student' && (canDownloadPaidContent || hasVideoPackageAccess)
  );

  const [isOpen, setIsOpen] = useState(false);
  const [session, setSession] = useState<SupportChatSession | null>(null);
  const [messages, setMessages] = useState<SupportChatMessage[]>([]);
  const [awaitingFeedbackSession, setAwaitingFeedbackSession] =
    useState<SupportChatSession | null>(null);
  const [adminPresence, setAdminPresence] = useState<PresenceState>({
    isOnline: false,
    lastSeenAt: new Date().toISOString(),
  });
  const [adminTyping, setAdminTyping] = useState(false);

  const [draft, setDraft] = useState('');
  const [pendingAttachment, setPendingAttachment] = useState<PreparedAttachment | null>(null);
  const [isPreparingAttachment, setIsPreparingAttachment] = useState(false);
  const [isSendingMessage, setIsSendingMessage] = useState(false);
  const [previewImage, setPreviewImage] = useState<{ src: string; name: string } | null>(null);

  const [isConnected, setIsConnected] = useState(false);
  const [isStartingSession, setIsStartingSession] = useState(false);
  const [notifPerm, setNotifPerm] = useState<NotificationPermission | 'unsupported'>(() =>
    getBrowserNotificationPermission()
  );

  // Feedback state
  const [rating, setRating] = useState<number>(0);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [feedbackText, setFeedbackText] = useState('');
  const [isSubmittingFeedback, setIsSubmittingFeedback] = useState(false);
  const [feedbackCompletedNote, setFeedbackCompletedNote] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const isOpenRef = useRef(isOpen);
  const sessionRef = useRef<SupportChatSession | null>(session);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const typingStopTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTypingEmitRef = useRef<number>(0);

  useEffect(() => {
    isOpenRef.current = isOpen;
  }, [isOpen]);

  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  const scrollToBottom = useCallback(() => {
    requestAnimationFrame(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    });
  }, []);

  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
    }
  }, [isOpen, messages.length, adminTyping, scrollToBottom]);

  const sendReadReceipt = useCallback((targetSessionId: string) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'messages:read', sessionId: targetSessionId }));
      return;
    }
    fetch(`/api/chat/session/${encodeURIComponent(targetSessionId)}/read`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ readerRole: 'student' }),
    })
      .then(async (res) => {
        const data = res.ok ? await parseJsonResponseSafe(res) : null;
        if (!data?.ok) {
          await markSessionReadDirect(targetSessionId, 'student');
        }
      })
      .catch(() => {
        void markSessionReadDirect(targetSessionId, 'student').catch(() => {});
      });
  }, []);

  // Mark incoming admin messages read immediately when drawer is open
  useEffect(() => {
    if (!isOpen || !session || session.status !== 'active') return;
    const hasUnread =
      session.unreadForStudent > 0 ||
      messages.some((m) => m.senderRole === 'admin' && m.status !== 'read');
    if (hasUnread) {
      sendReadReceipt(session.id);
    }
  }, [isOpen, session, messages, sendReadReceipt]);

  const fetchStudentSnapshot = useCallback(async () => {
    if (!isEligiblePaidStudent || !currentUser?.id) return;
    try {
      const res = await fetch(`/api/chat/student/${encodeURIComponent(currentUser.id)}`);
      const data = res.ok ? await parseJsonResponseSafe(res) : null;
      if (data?.ok) {
        setSession(data.session || null);
        setMessages(Array.isArray(data.messages) ? data.messages : []);
        if (data.awaitingFeedbackSession) {
          setAwaitingFeedbackSession(data.awaitingFeedbackSession);
        } else if (data.session) {
          setAwaitingFeedbackSession(null);
        }
        if (data.adminPresence) setAdminPresence(data.adminPresence);
        return;
      }
    } catch {
      // Fallback to direct Supabase query
    }

    try {
      const direct = await fetchStudentSnapshotDirect(currentUser.id);
      setSession(direct.session);
      setMessages(direct.messages);
      if (direct.session) {
        setAwaitingFeedbackSession(null);
      }
    } catch {
      // ignore transient network errors
    }
  }, [isEligiblePaidStudent, currentUser?.id]);

  // Initial REST snapshot load so mobile devices get state even before WS connects
  useEffect(() => {
    if (!isEligiblePaidStudent || !currentUser?.id) return;
    void fetchStudentSnapshot();
  }, [isEligiblePaidStudent, currentUser?.id, fetchStudentSnapshot]);

  // Mobile REST polling fallback whenever chat drawer is open and WebSocket isn't open
  useEffect(() => {
    if (!isEligiblePaidStudent || !currentUser?.id || !isOpen || isConnected) return;
    const poll = setInterval(() => {
      void fetchStudentSnapshot();
    }, 3000);
    return () => clearInterval(poll);
  }, [isEligiblePaidStudent, currentUser?.id, isOpen, isConnected, fetchStudentSnapshot]);

  // Connect authoritative WebSocket for live support chat whenever eligible student is signed in
  useEffect(() => {
    if (!isEligiblePaidStudent || !currentUser?.id) {
      return;
    }

    let disposed = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let pingTimer: ReturnType<typeof setInterval> | null = null;
    let retryAttempt = 0;

    const clearSocketTimers = () => {
      if (reconnectTimer) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      if (pingTimer) {
        clearInterval(pingTimer);
        pingTimer = null;
      }
    };

    const connect = () => {
      if (disposed) return;
      if (
        wsRef.current &&
        (wsRef.current.readyState === WebSocket.OPEN ||
          wsRef.current.readyState === WebSocket.CONNECTING)
      ) {
        return;
      }
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = `${proto}//${window.location.host}/ws/support-chat?role=student&studentId=${encodeURIComponent(
        currentUser.id
      )}`;
      let ws: WebSocket;
      try {
        ws = new WebSocket(url);
      } catch {
        setIsConnected(false);
        return;
      }
      wsRef.current = ws;

      ws.onopen = () => {
        if (disposed) {
          ws.close();
          return;
        }
        retryAttempt = 0;
        setIsConnected(true);
        if (pingTimer) clearInterval(pingTimer);
        pingTimer = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'ping' }));
          }
        }, 25000);
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(String(event.data));
          switch (data.type) {
            case 'init:student': {
              setSession(data.session || null);
              setMessages(Array.isArray(data.messages) ? data.messages : []);
              setAwaitingFeedbackSession(data.awaitingFeedbackSession || null);
              if (data.adminPresence) setAdminPresence(data.adminPresence);
              break;
            }
            case 'session:opened':
            case 'session:updated': {
              if (data.session && data.session.studentId === currentUser.id) {
                setSession(data.session);
                if (Array.isArray(data.messages)) {
                  setMessages(data.messages);
                }
                if (data.adminPresence) setAdminPresence(data.adminPresence);
                setIsStartingSession(false);
              }
              break;
            }
            case 'message:new': {
              const incoming: SupportChatMessage | undefined = data.message;
              if (!incoming) break;
              if (data.session) setSession(data.session);
              setMessages((prev) =>
                prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming]
              );
              if (incoming.senderRole === 'admin') {
                setAdminTyping(false);
                if (isOpenRef.current && !document.hidden) {
                  sendReadReceipt(incoming.sessionId);
                } else {
                  playSupportAlertChime(false);
                  void sendBrowserNotification({
                    title: 'EPS Sri Lanka සපෝර්ට් ටීම් පිළිතුරක්!',
                    body: incoming.message,
                    tag: `eps-student-reply-${incoming.sessionId}`,
                    onClick: () => setIsOpen(true),
                  });
                }
              }
              break;
            }
            case 'messages:delivered': {
              const ids: string[] = Array.isArray(data.messageIds) ? data.messageIds : [];
              if (ids.length === 0) break;
              const idSet = new Set(ids);
              setMessages((prev) =>
                prev.map((m) =>
                  idSet.has(m.id) && m.status === 'sent'
                    ? { ...m, status: 'delivered', deliveredAt: data.deliveredAt }
                    : m
                )
              );
              break;
            }
            case 'messages:read': {
              const ids: string[] = Array.isArray(data.messageIds) ? data.messageIds : [];
              const idSet = new Set(ids);
              if (data.session) setSession(data.session);
              setMessages((prev) =>
                prev.map((m) =>
                  idSet.has(m.id) || (data.readerRole && m.senderRole !== data.readerRole)
                    ? { ...m, status: 'read', readAt: data.readAt }
                    : m
                )
              );
              break;
            }
            case 'presence:update': {
              if (data.targetRole === 'admin') {
                setAdminPresence({
                  isOnline: Boolean(data.isOnline),
                  lastSeenAt: data.lastSeenAt || new Date().toISOString(),
                });
              }
              break;
            }
            case 'typing:update': {
              if (
                data.role === 'admin' &&
                (!sessionRef.current || data.sessionId === sessionRef.current.id)
              ) {
                setAdminTyping(Boolean(data.isTyping));
              }
              break;
            }
            case 'session:ended': {
              const endedSess: SupportChatSession | undefined = data.session;
              setSession(null);
              setMessages([]);
              setPendingAttachment(null);
              setAdminTyping(false);
              setDraft('');
              if (endedSess) {
                setAwaitingFeedbackSession(endedSess);
                setRating(0);
                setHoverRating(0);
                setFeedbackText('');
                setFeedbackCompletedNote(null);
              }
              if (!isOpenRef.current || document.hidden) {
                playSupportAlertChime(false);
                void sendBrowserNotification({
                  title: 'සහය සෙෂන් එක අවසන් කරන ලදී',
                  body: 'අපගේ සේවාව පිළිබඳ ඔබගේ ඇගයීම ලබා දෙන්න.',
                  tag: `eps-student-ended-${data.sessionId}`,
                  onClick: () => setIsOpen(true),
                });
              }
              break;
            }
            case 'feedback:ack': {
              setAwaitingFeedbackSession(null);
              setIsSubmittingFeedback(false);
              break;
            }
          }
        } catch {
          // Ignore malformed WS payloads
        }
      };

      ws.onclose = () => {
        if (pingTimer) {
          clearInterval(pingTimer);
          pingTimer = null;
        }
        if (wsRef.current === ws) {
          wsRef.current = null;
        }
        setIsConnected(false);
        if (!disposed) {
          const delay = Math.min(10000, 1000 * Math.pow(1.6, retryAttempt));
          retryAttempt += 1;
          reconnectTimer = setTimeout(connect, delay);
        }
      };

      ws.onerror = () => {
        ws.close();
      };
    };

    const handleResumeSync = () => {
      if (disposed) return;
      if (document.visibilityState === 'hidden') return;
      void fetchStudentSnapshot();
      const ws = wsRef.current;
      if (!ws || ws.readyState === WebSocket.CLOSED || ws.readyState === WebSocket.CLOSING) {
        clearSocketTimers();
        retryAttempt = 0;
        connect();
      } else if (ws.readyState === WebSocket.OPEN) {
        try {
          ws.send(JSON.stringify({ type: 'ping' }));
        } catch {
          ws.close();
        }
      }
    };

    connect();
    window.addEventListener('online', handleResumeSync);
    window.addEventListener('focus', handleResumeSync);
    window.addEventListener('pageshow', handleResumeSync);
    document.addEventListener('visibilitychange', handleResumeSync);

    return () => {
      disposed = true;
      window.removeEventListener('online', handleResumeSync);
      window.removeEventListener('focus', handleResumeSync);
      window.removeEventListener('pageshow', handleResumeSync);
      document.removeEventListener('visibilitychange', handleResumeSync);
      clearSocketTimers();
      if (typingStopTimerRef.current) clearTimeout(typingStopTimerRef.current);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [isEligiblePaidStudent, currentUser?.id, sendReadReceipt, fetchStudentSnapshot]);

  const openOrStartSession = useCallback(async (): Promise<SupportChatSession | null> => {
    if (!currentUser?.id) return null;
    setIsStartingSession(true);
    setFeedbackCompletedNote(null);

    try {
      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'session:open' }));
      }

      try {
        const res = await fetch('/api/chat/session/open', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ studentId: currentUser.id }),
        });
        const data = res.ok ? await parseJsonResponseSafe(res) : null;
        if (data?.session) {
          setSession(data.session);
          sessionRef.current = data.session;
          if (Array.isArray(data.messages)) setMessages(data.messages);
          if (data.adminPresence) setAdminPresence(data.adminPresence);
          return data.session as SupportChatSession;
        }
      } catch {
        // Fallback directly to Supabase when Express chat endpoint is unavailable
      }

      try {
        const direct = await openOrCreateStudentSessionDirect(currentUser, hasVideoPackageAccess);
        if (direct.session) {
          setSession(direct.session);
          sessionRef.current = direct.session;
          setMessages(direct.messages);
          return direct.session;
        }
      } catch {
        // Ignore fallback error
      }
      return sessionRef.current;
    } finally {
      setIsStartingSession(false);
    }
  }, [currentUser, hasVideoPackageAccess]);

  // Synchronous UI open on touch/click (never trigger permission prompts on open)
  const handleToggleChat = () => {
    const nextOpen = !isOpen;
    setIsOpen(nextOpen);

    if (nextOpen) {
      if (!session && !awaitingFeedbackSession) {
        void openOrStartSession();
      } else {
        void fetchStudentSnapshot();
      }
    }
  };

  const emitTyping = (typingState: boolean) => {
    const ws = wsRef.current;
    const activeId = sessionRef.current?.id;
    if (!ws || ws.readyState !== WebSocket.OPEN || !activeId) return;
    ws.send(JSON.stringify({ type: 'typing', sessionId: activeId, isTyping: typingState }));
  };

  const handleDraftChange = (val: string) => {
    setDraft(val);
    const now = Date.now();
    if (val.trim().length > 0 && now - lastTypingEmitRef.current > 1100) {
      lastTypingEmitRef.current = now;
      emitTyping(true);
    }
    if (typingStopTimerRef.current) clearTimeout(typingStopTimerRef.current);
    if (!val.trim()) {
      emitTyping(false);
      return;
    }
    typingStopTimerRef.current = setTimeout(() => {
      emitTyping(false);
    }, 2000);
  };

  const handleSelectFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setIsPreparingAttachment(true);
    try {
      const prepared = await prepareSupportAttachment(file);
      setPendingAttachment(prepared);
    } catch (err: any) {
      setNotification(
        err?.message || 'PDF හෝ Screenshot ගොනුව සැකසීමේදී දෝෂයක් ඇති විය.'
      );
    } finally {
      setIsPreparingAttachment(false);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = draft.trim();
    const att = pendingAttachment;
    if ((!clean && !att) || !currentUser?.id || isSendingMessage) return;

    setIsSendingMessage(true);
    try {
      let activeSess = sessionRef.current;
      if (!activeSess) {
        activeSess = await openOrStartSession();
      }

      if (typingStopTimerRef.current) {
        clearTimeout(typingStopTimerRef.current);
      }
      emitTyping(false);

      let uploadedAtt = att;
      if (att && att.attachmentData.startsWith('data:')) {
        try {
          uploadedAtt = await uploadSupportAttachmentToStorage({
            folder: 'live-chat',
            entityId: activeSess?.id || currentUser.id,
            prepared: att,
          });
        } catch {
          uploadedAtt = att;
        }
      }

      const clientMsgId = `cmsg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

      // Guaranteed authoritative delivery via HTTP REST (persists to DB + pushes instantaneously to Admin WS)
      // Avoids half-open/stale mobile WebSocket drops on iOS Safari & Android Chrome after phone sleep/network switch.
      let savedViaApi = false;
      try {
        const res = await fetch('/api/chat/message/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: clientMsgId,
            senderRole: 'student',
            studentId: currentUser.id,
            senderId: currentUser.id,
            senderName: currentUser.name,
            sessionId: activeSess?.id || '',
            message: clean,
            attachmentName: uploadedAtt?.attachmentName,
            attachmentType: uploadedAtt?.attachmentType,
            attachmentData: uploadedAtt?.attachmentData,
          }),
        });
        const data = res.ok ? await parseJsonResponseSafe(res) : null;
        if (data?.ok && data?.message) {
          savedViaApi = true;
          if (data.session) {
            setSession(data.session);
            sessionRef.current = data.session;
          }
          setMessages((prev) =>
            prev.some((m) => m.id === data.message.id) ? prev : [...prev, data.message]
          );
        }
      } catch {
        savedViaApi = false;
      }

      if (!savedViaApi) {
        let ensuredSession = activeSess;
        if (!ensuredSession) {
          const directOpened = await openOrCreateStudentSessionDirect(
            currentUser,
            hasVideoPackageAccess
          );
          ensuredSession = directOpened.session;
          if (ensuredSession) {
            setSession(ensuredSession);
            sessionRef.current = ensuredSession;
          }
        }
        if (!ensuredSession) {
          throw new Error('Failed to open live chat session');
        }
        const directMsg = await sendChatMessageDirect({
          id: clientMsgId,
          sessionId: ensuredSession.id,
          senderRole: 'student',
          senderId: currentUser.id,
          senderName: currentUser.name,
          message: clean,
          attachmentName: uploadedAtt?.attachmentName,
          attachmentType: uploadedAtt?.attachmentType,
          attachmentData: uploadedAtt?.attachmentData,
        });
        if (!directMsg) {
          throw new Error('Failed to send message directly');
        }
        setMessages((prev) =>
          prev.some((m) => m.id === directMsg.id) ? prev : [...prev, directMsg]
        );
      }

      setDraft('');
      setPendingAttachment(null);
      scrollToBottom();
    } catch {
      setNotification('පණිවිඩය යැවීමට නොහැකි විය. අන්තර්ජාල සම්බන්ධතාවය පරීක්ෂා කර නැවත උත්සාහ කරන්න.');
    } finally {
      setIsSendingMessage(false);
    }
  };

  const handleSubmitFeedback = async (skipped: boolean) => {
    if (!awaitingFeedbackSession || !currentUser?.id) return;
    setIsSubmittingFeedback(true);

    const payload = {
      sessionId: awaitingFeedbackSession.id,
      studentId: currentUser.id,
      rating: skipped ? null : rating || 5,
      feedbackText: skipped ? undefined : feedbackText.trim() || undefined,
      skipped,
    };

    try {
      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'feedback:submit', ...payload }));
      }
      let savedViaApi = false;
      try {
        const res = await fetch('/api/chat/feedback', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = res.ok ? await parseJsonResponseSafe(res) : null;
        if (data?.ok) savedViaApi = true;
      } catch {
        savedViaApi = false;
      }
      if (!savedViaApi) {
        await submitFeedbackDirect({
          sessionId: awaitingFeedbackSession.id,
          user: currentUser,
          rating: payload.rating,
          feedbackText: payload.feedbackText,
          skipped,
        });
      }
      setAwaitingFeedbackSession(null);
      setFeedbackCompletedNote(
        skipped
          ? 'ඔබට ඕනෑම වේලාවක නව සෙෂන් එකක් ආරම්භ කළ හැක.'
          : 'ඔබගේ වටිනා ඇගයීමට ස්තූතියි! අලුත් ප්‍රශ්නයක් ඇත්නම් නව සෙෂන් එකක් අරඹන්න.'
      );
    } finally {
      setIsSubmittingFeedback(false);
    }
  };

  const unreadCount = useMemo(() => {
    if (!session) return 0;
    return Math.max(
      session.unreadForStudent,
      messages.filter((m) => m.senderRole === 'admin' && m.status !== 'read').length
    );
  }, [session, messages]);

  if (!isEligiblePaidStudent || typeof document === 'undefined') {
    return null;
  }

  return createPortal(
    <>
      <div className="fixed bottom-3 right-3 sm:bottom-5 sm:right-5 z-[80] flex flex-col items-end gap-2.5 sm:gap-3 pointer-events-none">
        {/* Floating Live Support Chat Window — Mobile bottom-sheet & Desktop floating card */}
        {isOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Live Support Chat"
            className="pointer-events-auto fixed inset-x-2 bottom-2 h-[min(560px,calc(100dvh-4.5rem))] sm:static sm:w-[400px] sm:max-w-[400px] sm:h-[min(560px,calc(100dvh-6rem))] bg-white border border-slate-200 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Chat Header */}
            <div className="bg-[#092B63] text-white px-4 py-3 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                  <Headphones className="w-4 h-4 text-amber-300" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-black truncate flex items-center gap-2">
                    <span>සජීවී පාරිභෝගික සහය</span>
                    {currentUser?.packageTier === 'premium' && (
                      <span className="text-[10px] font-bold text-amber-300 uppercase shrink-0">
                        Priority
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-blue-100 truncate flex items-center gap-1.5 tabular-nums">
                    {adminTyping ? (
                      <span className="text-emerald-300 font-bold">
                        සපෝර්ට් ටීම් ටයිප් කරමින් පවතී...
                      </span>
                    ) : adminPresence.isOnline ? (
                      <>
                        <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
                        <span className="text-emerald-200 font-semibold">Online · සජීවීයි</span>
                      </>
                    ) : (
                      <span>
                        අවසන් වරට Online: {formatLastSeenDateTime(adminPresence.lastSeenAt)}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {notifPerm !== 'unsupported' && (
                  <button
                    type="button"
                    onClick={() => {
                      try {
                        void requestBrowserNotificationPermission()
                          .then(setNotifPerm)
                          .catch(() => {});
                      } catch {}
                    }}
                    title={
                      notifPerm === 'granted'
                        ? 'Browser Notifications සක්‍රියයි'
                        : 'Browser Notifications සක්‍රිය කරන්න'
                    }
                    className={`min-w-10 min-h-10 sm:min-w-8 sm:min-h-8 flex items-center justify-center rounded-lg transition-colors cursor-pointer ${
                      notifPerm === 'granted'
                        ? 'bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30'
                        : 'bg-white/10 text-amber-300 hover:bg-white/20'
                    }`}
                  >
                    {notifPerm === 'granted' ? (
                      <Bell className="w-4 h-4" />
                    ) : (
                      <BellOff className="w-4 h-4" />
                    )}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  aria-label="චැට් කවුළුව වසන්න"
                  title="වසන්න"
                  className="min-w-10 min-h-10 sm:min-w-8 sm:min-h-8 flex items-center justify-center rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5 sm:w-4 sm:h-4" />
                </button>
              </div>
            </div>

            {/* Post-Session Feedback & Rating Mode */}
            {awaitingFeedbackSession ? (
              <div className="flex-1 overflow-y-auto p-5 flex flex-col justify-between bg-slate-50">
                <div className="space-y-4">
                  <div className="p-3.5 rounded-xl bg-white border border-slate-200 text-xs text-slate-600 leading-relaxed">
                    <div className="font-extrabold text-slate-900 mb-1">
                      චැට් සෙෂන් එක අවසන් කරන ලදී
                    </div>
                    <span>
                      ඔබගේ පෞද්ගලිකත්වය සඳහා මෙම සෙෂන් එකේ සම්පූර්ණ චැට් ඉතිහාසය සහ සියලුම PDF / Screenshot ගොනු ඩේටාබේස් එකෙන් ස්ථිරවම ඉවත් කර ඇත.
                    </span>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
                    <div>
                      <h4 className="text-sm font-black text-slate-900">
                        අපගේ පාරිභෝගික සේවාව කෙසේද?
                      </h4>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        තරු 1 සිට 5 දක්වා ඔබගේ ඇගයීම ලබා දෙන්න
                      </p>
                    </div>

                    <div className="flex items-center justify-center gap-2 py-2">
                      {[1, 2, 3, 4, 5].map((starVal) => {
                        const filled = starVal <= (hoverRating || rating);
                        return (
                          <button
                            key={starVal}
                            type="button"
                            onMouseEnter={() => setHoverRating(starVal)}
                            onMouseLeave={() => setHoverRating(0)}
                            onClick={() => setRating(starVal)}
                            aria-label={`Rate ${starVal} stars`}
                            className="p-2 rounded-lg hover:bg-amber-50 transition-transform hover:scale-110 cursor-pointer"
                          >
                            <Star
                              className={`w-7 h-7 ${
                                filled ? 'fill-amber-400 text-amber-400' : 'text-slate-300'
                              }`}
                            />
                          </button>
                        );
                      })}
                    </div>

                    <textarea
                      value={feedbackText}
                      onChange={(e) => setFeedbackText(e.target.value)}
                      rows={3}
                      maxLength={800}
                      placeholder="සේවාව පිළිබඳ ඔබගේ අදහස් මෙහි ලියන්න (විකල්ප)..."
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm sm:text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#092B63]/20 focus:border-[#092B63] resize-none"
                    />
                  </div>
                </div>

                <div className="pt-4 space-y-2 pb-[env(safe-area-inset-bottom,0px)]">
                  <button
                    type="button"
                    disabled={isSubmittingFeedback || rating === 0}
                    onClick={() => handleSubmitFeedback(false)}
                    className="w-full py-3 px-4 rounded-xl text-xs font-bold text-white bg-[#092B63] hover:bg-[#164B9B] disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    {isSubmittingFeedback
                      ? 'යවමින් පවතී...'
                      : rating === 0
                      ? 'කරුණාකර තරු ප්‍රමාණයක් (★) තෝරන්න'
                      : 'ඇගයීම යවන්න (Submit Feedback)'}
                  </button>
                  <button
                    type="button"
                    disabled={isSubmittingFeedback}
                    onClick={() => handleSubmitFeedback(true)}
                    className="w-full py-2.5 px-4 rounded-xl text-xs font-bold text-slate-600 bg-white border border-slate-200 hover:bg-slate-100 transition-colors cursor-pointer"
                  >
                    මගහරින්න (Skip)
                  </button>
                </div>
              </div>
            ) : !session && feedbackCompletedNote ? (
              /* Fresh Post-Feedback Screen to Start Brand-New Session */
              <div className="flex-1 p-6 flex flex-col items-center justify-center text-center bg-slate-50 space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center">
                  <MessageCircle className="w-6 h-6" />
                </div>
                <div className="space-y-1.5">
                  <h4 className="text-sm font-black text-slate-900">නව සහය සෙෂන් එකක්</h4>
                  <p className="text-xs text-slate-600 leading-relaxed max-w-xs">
                    {feedbackCompletedNote}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isStartingSession}
                  onClick={() => void openOrStartSession()}
                  className="px-5 py-3 rounded-xl text-xs font-bold text-white bg-[#092B63] hover:bg-[#164B9B] transition-colors cursor-pointer"
                >
                  {isStartingSession ? 'ආරම්භ වෙමින්...' : 'නව චැට් සෙෂන් එකක් අරඹන්න →'}
                </button>
              </div>
            ) : (
              /* Active Live Chat Thread */
              <>
                <div className="flex-1 overflow-y-auto overscroll-contain px-3.5 sm:px-4 py-3 bg-slate-50 space-y-3">
                  {/* Session Started Meta */}
                  {session && (
                    <div className="text-center text-[11px] text-slate-600 font-medium tabular-nums py-1">
                      නව සෙෂන් එක ආරම්භ කළේ · {formatChatTime(session.startedAt)}
                      {!isConnected && ' · Live Sync Active'}
                    </div>
                  )}

                  {messages.length === 0 ? (
                    <div className="bg-white border border-slate-200 rounded-xl p-4 text-xs text-slate-600 space-y-1.5">
                      <div className="font-extrabold text-slate-900">
                        ආයුබෝවන් {currentUser?.name}!
                      </div>
                      <p className="leading-relaxed">
                        ඔබගේ ගැටලුව, Screenshot හෝ PDF ගොනුව පහතින් එක් කර යවන්න. සෙෂන් එක අවසන් කළ පසු සියලුම දත්ත සහ ගොනු ඩේටාබේස් එකෙන් ඉවත් වේ.
                      </p>
                    </div>
                  ) : (
                    messages.map((m) => {
                      const isMine = m.senderRole === 'student';
                      const isImageAtt = Boolean(
                        m.attachmentData && m.attachmentType?.startsWith('image/')
                      );
                      const isPdfAtt = Boolean(
                        m.attachmentData &&
                          (m.attachmentType === 'application/pdf' ||
                            m.attachmentName?.toLowerCase().endsWith('.pdf'))
                      );

                      return (
                        <div
                          key={m.id}
                          className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                        >
                          {!isMine && (
                            <span className="text-[10px] font-bold text-slate-500 mb-0.5 px-1">
                              Support Team
                            </span>
                          )}
                          <div
                            className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed shadow-2xs break-words whitespace-pre-wrap space-y-2 ${
                              isMine
                                ? 'bg-[#092B63] text-white rounded-br-sm'
                                : 'bg-white text-slate-800 border border-slate-200 rounded-bl-sm'
                            }`}
                          >
                            {isImageAtt && m.attachmentData && (
                              <button
                                type="button"
                                onClick={() =>
                                  setPreviewImage({
                                    src: m.attachmentData!,
                                    name: m.attachmentName || 'Screenshot',
                                  })
                                }
                                className="relative block rounded-xl overflow-hidden border border-black/10 group cursor-pointer w-full text-left"
                              >
                                <img
                                  src={m.attachmentData}
                                  alt={m.attachmentName || 'Attachment'}
                                  className="max-h-52 w-full object-cover bg-slate-100"
                                />
                                <span className="absolute bottom-1.5 right-1.5 bg-slate-900/75 text-white text-[10px] font-bold px-2 py-0.5 rounded-md flex items-center gap-1">
                                  <Maximize2 className="w-3 h-3" />
                                  <span>විශාල කරන්න</span>
                                </span>
                              </button>
                            )}

                            {isPdfAtt && m.attachmentData && (
                              <a
                                href={getAttachmentDownloadHref(m.attachmentData, m.attachmentName)}
                                download={m.attachmentName || 'attachment.pdf'}
                                target="_blank"
                                rel="noopener noreferrer"
                                className={`flex items-center justify-between gap-2.5 p-2.5 rounded-xl border text-[11px] font-bold transition-colors ${
                                  isMine
                                    ? 'bg-white/10 border-white/20 text-white hover:bg-white/20'
                                    : 'bg-slate-50 border-slate-200 text-[#092B63] hover:bg-slate-100'
                                }`}
                              >
                                <span className="flex items-center gap-2 min-w-0">
                                  <FileText className="w-4 h-4 shrink-0 text-amber-400" />
                                  <span className="truncate">{m.attachmentName || 'Document.pdf'}</span>
                                </span>
                                <Download className="w-4 h-4 shrink-0" />
                              </a>
                            )}

                            {m.message && !(m.attachmentData && m.message.startsWith('📎 ')) && (
                              <div>{m.message}</div>
                            )}

                            <div
                              className={`flex items-center justify-end gap-1 text-[10px] tabular-nums ${
                                isMine ? 'text-blue-100' : 'text-slate-600'
                              }`}
                            >
                              <span>{formatChatTime(m.createdAt)}</span>
                              {isMine && (
                                <span
                                  title={
                                    m.status === 'read'
                                      ? 'කියවා ඇත (Read)'
                                      : m.status === 'delivered'
                                      ? 'ලැබී ඇත (Online)'
                                      : 'යවා ඇත (Offline)'
                                  }
                                  className="inline-flex items-center"
                                >
                                  {m.status === 'sent' ? (
                                    <Check className="w-3.5 h-3.5 text-slate-300" />
                                  ) : m.status === 'delivered' ? (
                                    <CheckCheck className="w-3.5 h-3.5 text-slate-300" />
                                  ) : (
                                    <CheckCheck className="w-3.5 h-3.5 text-sky-400" />
                                  )}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}

                  {adminTyping && (
                    <div className="flex items-start">
                      <div className="bg-white border border-slate-200 rounded-2xl rounded-bl-sm px-3.5 py-2 text-[11px] font-semibold text-slate-500">
                        ටයිප් කරමින් පවතී...
                      </div>
                    </div>
                  )}
                  <div ref={messagesEndRef} />
                </div>

                {/* Pending PDF / Screenshot Preview Bar */}
                {pendingAttachment && (
                  <div className="px-3 py-2 bg-blue-50 border-t border-blue-200 flex items-center justify-between gap-2 text-xs shrink-0">
                    <div className="flex items-center gap-2 min-w-0">
                      {pendingAttachment.attachmentType.startsWith('image/') ? (
                        <img
                          src={pendingAttachment.attachmentData}
                          alt="Preview"
                          className="w-9 h-9 rounded-lg object-cover border border-blue-200 shrink-0"
                        />
                      ) : (
                        <div className="w-9 h-9 rounded-lg bg-[#092B63] text-white flex items-center justify-center shrink-0">
                          <FileText className="w-4 h-4" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="font-bold text-[#092B63] truncate">
                          {pendingAttachment.attachmentName}
                        </div>
                        <div className="text-[10px] text-slate-600">
                          යැවීමට සූදානම් (PDF / Screenshot)
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPendingAttachment(null)}
                      aria-label="ගොනුව ඉවත් කරන්න"
                      className="min-w-8 min-h-8 flex items-center justify-center rounded-lg text-rose-700 hover:bg-rose-100 cursor-pointer shrink-0"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}

                {/* Message Composer */}
                <form
                  onSubmit={handleSendMessage}
                  noValidate
                  className="p-2.5 sm:p-3 pb-[calc(env(safe-area-inset-bottom,0px)+0.65rem)] sm:pb-3 bg-white border-t border-slate-200 flex items-center gap-1.5 sm:gap-2 shrink-0"
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*,application/pdf,.pdf"
                    onChange={handleSelectFile}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={isPreparingAttachment || isSendingMessage}
                    onClick={() => fileInputRef.current?.click()}
                    title="Screenshot හෝ PDF ගොනුවක් අමුණන්න"
                    aria-label="Screenshot හෝ PDF අමුණන්න"
                    className="min-w-11 min-h-11 sm:min-w-10 sm:min-h-10 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-700 flex items-center justify-center shrink-0 transition-colors cursor-pointer disabled:opacity-50 touch-manipulation"
                  >
                    {isPreparingAttachment ? (
                      <Loader2 className="w-4 h-4 animate-spin text-[#092B63]" />
                    ) : (
                      <Paperclip className="w-4 h-4" />
                    )}
                  </button>
                  <input
                    type="text"
                    value={draft}
                    enterKeyHint="send"
                    onChange={(e) => handleDraftChange(e.target.value)}
                    onBlur={() => emitTyping(false)}
                    placeholder="පණිවිඩය හෝ ගැටලුව ටයිප් කරන්න..."
                    maxLength={1500}
                    className="flex-1 min-w-0 min-h-11 sm:min-h-10 px-3 sm:px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-base sm:text-xs text-slate-900 placeholder:text-slate-500 focus:outline-none focus:border-[#092B63]"
                  />
                  <button
                    type="submit"
                    disabled={(!draft.trim() && !pendingAttachment) || isSendingMessage}
                    aria-label="පණිවිඩය යවන්න"
                    className="min-w-11 min-h-11 sm:min-w-10 sm:min-h-10 rounded-xl bg-[#092B63] hover:bg-[#164B9B] disabled:opacity-45 text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer touch-manipulation"
                  >
                    {isSendingMessage ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Send className="w-4 h-4" />
                    )}
                  </button>
                </form>
              </>
            )}
          </div>
        )}

        {/* Floating Support Trigger Button */}
        {!isOpen && (
          <button
            type="button"
            onClick={handleToggleChat}
            aria-label="සජීවී චැට් සහය"
            className="pointer-events-auto min-h-12 px-4 rounded-full bg-[#092B63] hover:bg-[#164B9B] text-white shadow-xl border border-blue-800 flex items-center gap-2 text-xs font-extrabold transition-transform active:scale-95 cursor-pointer whitespace-nowrap touch-manipulation"
          >
            <Headphones className="w-4 h-4 text-amber-300 shrink-0" />
            <span>සජීවී සහය (Live Chat)</span>
            {unreadCount > 0 && (
              <span className="min-w-5 h-5 px-1.5 rounded-full bg-amber-400 text-slate-950 text-[11px] font-black flex items-center justify-center tabular-nums">
                {unreadCount}
              </span>
            )}
          </button>
        )}
      </div>

      {/* Fullscreen Image Preview Lightbox */}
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
    </>,
    document.body
  );
};
