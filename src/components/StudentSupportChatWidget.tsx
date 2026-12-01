import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  BellOff,
  Check,
  CheckCheck,
  Headphones,
  MessageCircle,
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
    }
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

  // Connect authoritative WebSocket for live support chat whenever eligible paid student is signed in
  useEffect(() => {
    if (!isEligiblePaidStudent || !currentUser?.id) {
      return;
    }

    let disposed = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let pingTimer: ReturnType<typeof setInterval> | null = null;
    let retryAttempt = 0;

    const connect = () => {
      if (disposed) return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = `${proto}//${window.location.host}/ws/support-chat?role=student&studentId=${encodeURIComponent(
        currentUser.id
      )}`;
      const ws = new WebSocket(url);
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

    connect();

    return () => {
      disposed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (pingTimer) clearInterval(pingTimer);
      if (typingStopTimerRef.current) clearTimeout(typingStopTimerRef.current);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [isEligiblePaidStudent, currentUser?.id, sendReadReceipt]);

  const openOrStartSession = useCallback(async () => {
    if (!currentUser?.id) return;
    setIsStartingSession(true);
    setFeedbackCompletedNote(null);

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
      if (res.ok) {
        const data = await res.json();
        if (data.session) {
          setSession(data.session);
          if (Array.isArray(data.messages)) setMessages(data.messages);
          if (data.adminPresence) setAdminPresence(data.adminPresence);
        }
      }
    } catch {
      // Rely on WebSocket session:opened response
    } finally {
      setIsStartingSession(false);
    }
  }, [currentUser?.id]);

  const handleToggleChat = async () => {
    const nextOpen = !isOpen;
    setIsOpen(nextOpen);

    if (nextOpen) {
      const perm = await requestBrowserNotificationPermission();
      setNotifPerm(perm);

      if (!session && !awaitingFeedbackSession) {
        await openOrStartSession();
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

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = draft.trim();
    if (!clean || !currentUser?.id) return;

    if (notifPerm === 'default') {
      requestBrowserNotificationPermission().then(setNotifPerm);
    }

    let activeSess = session;
    if (!activeSess) {
      await openOrStartSession();
      activeSess = sessionRef.current;
    }

    if (typingStopTimerRef.current) {
      clearTimeout(typingStopTimerRef.current);
    }
    emitTyping(false);

    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(
        JSON.stringify({
          type: 'message:send',
          sessionId: activeSess?.id || '',
          message: clean,
        })
      );
      setDraft('');
      scrollToBottom();
    } else {
      setNotification('සම්බන්ධතාවය නැවත සැකසෙමින් පවතී. මොහොතකින් උත්සාහ කරන්න.');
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
      await fetch('/api/chat/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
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

  if (!isEligiblePaidStudent) {
    return null;
  }

  return (
    <div className="fixed bottom-3 right-3 sm:bottom-5 sm:right-5 z-40 flex flex-col items-end gap-2.5 sm:gap-3 max-w-[calc(100vw-1.5rem)]">
      {/* Floating Live Support Chat Window */}
      {isOpen && (
        <div
          role="dialog"
          aria-label="Live Support Chat"
          className="w-[calc(100vw-1.5rem)] sm:w-[400px] max-w-[400px] h-[min(530px,calc(100dvh-5.5rem))] bg-white border border-slate-200 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        >
          {/* Chat Header */}
          <div className="bg-[#092B63] text-white px-4 py-3.5 flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                <Headphones className="w-4 h-4 text-amber-300" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-black truncate flex items-center gap-2">
                  <span>සජීවී පාරිභෝගික සහය</span>
                  {currentUser?.packageTier === 'premium' && (
                    <span className="text-[10px] font-bold text-amber-300 uppercase">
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
                  onClick={() => requestBrowserNotificationPermission().then(setNotifPerm)}
                  title={
                    notifPerm === 'granted'
                      ? 'Browser Notifications සක්‍රියයි'
                      : 'Browser Notifications සක්‍රිය කරන්න'
                  }
                  className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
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
                title="වසන්න"
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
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
                    ඔබගේ පෞද්ගලිකත්වය සඳහා මෙම සෙෂන් එකේ සම්පූර්ණ චැට් ඉතිහාසය ඩේටාබේස් එකෙන් ඉවත් කර ඇත.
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
                          className="p-1.5 rounded-lg hover:bg-amber-50 transition-transform hover:scale-110 cursor-pointer"
                        >
                          <Star
                            className={`w-7 h-7 ${
                              filled
                                ? 'fill-amber-400 text-amber-400'
                                : 'text-slate-300'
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
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#092B63]/20 focus:border-[#092B63] resize-none"
                  />
                </div>
              </div>

              <div className="pt-4 space-y-2">
                <button
                  type="button"
                  disabled={isSubmittingFeedback || rating === 0}
                  onClick={() => handleSubmitFeedback(false)}
                  className="w-full py-2.5 px-4 rounded-xl text-xs font-bold text-white bg-[#092B63] hover:bg-[#164B9B] disabled:opacity-50 transition-colors cursor-pointer"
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
                  className="w-full py-2 px-4 rounded-xl text-xs font-bold text-slate-600 bg-white border border-slate-200 hover:bg-slate-100 transition-colors cursor-pointer"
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
                onClick={openOrStartSession}
                className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-[#092B63] hover:bg-[#164B9B] transition-colors cursor-pointer"
              >
                {isStartingSession ? 'ආරම්භ වෙමින්...' : 'නව චැට් සෙෂන් එකක් අරඹන්න →'}
              </button>
            </div>
          ) : (
            /* Active Live Chat Thread */
            <>
              <div className="flex-1 overflow-y-auto px-4 py-3 bg-slate-50 space-y-3">
                {/* Session Started Meta */}
                {session && (
                  <div className="text-center text-[11px] text-slate-600 font-medium tabular-nums py-1">
                    නව සෙෂන් එක ආරම්භ කළේ · {formatChatTime(session.startedAt)}
                    {!isConnected && ' · Reconnecting...'}
                  </div>
                )}

                {messages.length === 0 ? (
                  <div className="bg-white border border-slate-200 rounded-xl p-4 text-xs text-slate-600 space-y-1.5">
                    <div className="font-extrabold text-slate-900">
                      ආයුබෝවන් {currentUser?.name}!
                    </div>
                    <p className="leading-relaxed">
                      ඔබගේ ගැටලුව හෝ විමසීම පහතින් ටයිප් කර යවන්න. අපගේ කණ්ඩායම සජීවීව පිළිතුරු ලබා දෙනු ඇත.
                    </p>
                  </div>
                ) : (
                  messages.map((m) => {
                    const isMine = m.senderRole === 'student';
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
                          className={`max-w-[82%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed shadow-2xs break-words whitespace-pre-wrap ${
                            isMine
                              ? 'bg-[#092B63] text-white rounded-br-sm'
                              : 'bg-white text-slate-800 border border-slate-200 rounded-bl-sm'
                          }`}
                        >
                          <div>{m.message}</div>
                          <div
                            className={`mt-1 flex items-center justify-end gap-1 text-[10px] tabular-nums ${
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

              {/* Message Composer */}
              <form
                onSubmit={handleSendMessage}
                className="p-3 bg-white border-t border-slate-200 flex items-center gap-2 shrink-0"
              >
                <input
                  type="text"
                  value={draft}
                  onChange={(e) => handleDraftChange(e.target.value)}
                  onBlur={() => emitTyping(false)}
                  placeholder="ඔබගේ පණිවිඩය ටයිප් කරන්න..."
                  maxLength={1500}
                  className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-xs text-slate-900 placeholder:text-slate-500 focus:outline-none focus:border-[#092B63]"
                />
                <button
                  type="submit"
                  disabled={!draft.trim()}
                  aria-label="පණිවිඩය යවන්න"
                  className="w-10 h-10 rounded-xl bg-[#092B63] hover:bg-[#164B9B] disabled:opacity-45 text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </>
          )}
        </div>
      )}

      {/* Floating Support Trigger Button */}
      <button
        type="button"
        onClick={handleToggleChat}
        aria-label="සජීවී චැට් සහය"
        className="h-11 sm:h-12 px-3.5 sm:px-4 rounded-full bg-[#092B63] hover:bg-[#164B9B] text-white shadow-xl border border-blue-800 flex items-center gap-2 sm:gap-2.5 text-xs font-extrabold transition-transform active:scale-95 cursor-pointer whitespace-nowrap max-w-full"
      >
        <Headphones className="w-4 h-4 text-amber-300 shrink-0" />
        <span>සජීවී සහය (Live Chat)</span>
        {unreadCount > 0 && (
          <span className="min-w-5 h-5 px-1.5 rounded-full bg-amber-400 text-slate-950 text-[11px] font-black flex items-center justify-center tabular-nums">
            {unreadCount}
          </span>
        )}
      </button>
    </div>
  );
};
