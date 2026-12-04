import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Bell,
  BellOff,
  Check,
  CheckCheck,
  Clock,
  Crown,
  Download,
  FileText,
  GraduationCap,
  Headphones,
  Loader2,
  Mail,
  Maximize2,
  MessageSquare,
  Paperclip,
  Phone,
  Power,
  Search,
  Send,
  Star,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { supabase } from '../lib/supabase';
import type {
  SupportChatFeedback,
  SupportChatMessage,
  SupportChatSession,
  User,
} from '../types';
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
  endSessionDirect,
  fetchAdminBootstrapDirect,
  markSessionReadDirect,
  parseJsonResponseSafe,
  sendChatMessageDirect,
} from '../utils/chatDirectFallback';

interface PresenceEntry {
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

const formatDateTime = (iso?: string) => {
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

export interface AdminSupportChatState {
  isConnected: boolean;
  sessions: SupportChatSession[];
  messagesBySession: Record<string, SupportChatMessage[]>;
  feedbackList: SupportChatFeedback[];
  studentsPresence: Record<string, PresenceEntry>;
  typingBySession: Record<string, boolean>;
  selectedSessionId: string | null;
  setSelectedSessionId: React.Dispatch<React.SetStateAction<string | null>>;
  totalUnread: number;
  notifPerm: NotificationPermission | 'unsupported';
  requestNotifications: () => Promise<void>;
  sendReply: (
    sessionId: string,
    text: string,
    attachment?: PreparedAttachment | null
  ) => Promise<void>;
  emitTyping: (sessionId: string, isTyping: boolean) => void;
  markSessionRead: (sessionId: string) => void;
  endSession: (sessionId: string) => Promise<void>;
}

export function useAdminSupportChat(options: {
  enabled: boolean;
  isViewingChatTab: boolean;
  adminId?: string;
  adminName?: string;
  onFocusSessionFromNotification?: (sessionId: string) => void;
}): AdminSupportChatState {
  const { setNotification } = useApp();
  const { enabled, isViewingChatTab, adminId, adminName, onFocusSessionFromNotification } =
    options;

  const [isConnected, setIsConnected] = useState(false);
  const [sessions, setSessions] = useState<SupportChatSession[]>([]);
  const [messagesBySession, setMessagesBySession] = useState<
    Record<string, SupportChatMessage[]>
  >({});
  const [feedbackList, setFeedbackList] = useState<SupportChatFeedback[]>([]);
  const [studentsPresence, setStudentsPresence] = useState<Record<string, PresenceEntry>>({});
  const [typingBySession, setTypingBySession] = useState<Record<string, boolean>>({});
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const [notifPerm, setNotifPerm] = useState<NotificationPermission | 'unsupported'>(() =>
    getBrowserNotificationPermission()
  );

  const wsRef = useRef<WebSocket | null>(null);
  const selectedSessionIdRef = useRef<string | null>(selectedSessionId);
  const isViewingTabRef = useRef(isViewingChatTab);
  const onFocusRef = useRef(onFocusSessionFromNotification);

  useEffect(() => {
    selectedSessionIdRef.current = selectedSessionId;
  }, [selectedSessionId]);

  useEffect(() => {
    isViewingTabRef.current = isViewingChatTab;
  }, [isViewingChatTab]);

  useEffect(() => {
    onFocusRef.current = onFocusSessionFromNotification;
  }, [onFocusSessionFromNotification]);

  const requestNotifications = useCallback(async () => {
    const perm = await requestBrowserNotificationPermission();
    setNotifPerm(perm);
  }, []);

  const markSessionRead = useCallback((sessionId: string) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'messages:read', sessionId }));
    } else {
      fetch(`/api/chat/session/${encodeURIComponent(sessionId)}/read`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ readerRole: 'admin' }),
      })
        .then(async (res) => {
          const data = res.ok ? await parseJsonResponseSafe(res) : null;
          if (!data?.ok) {
            await markSessionReadDirect(sessionId, 'admin');
          }
        })
        .catch(() => {
          void markSessionReadDirect(sessionId, 'admin').catch(() => {});
        });
    }
    setSessions((prev) =>
      prev.map((s) => (s.id === sessionId ? { ...s, unreadForAdmin: 0 } : s))
    );
  }, []);

  const fetchAdminBootstrap = useCallback(async () => {
    if (!enabled) return;
    try {
      const res = await fetch('/api/chat/admin/bootstrap', {
        headers: { 'x-admin-id': adminId || 'admin_master' },
      });
      const data = res.ok ? await parseJsonResponseSafe(res) : null;
      if (data?.ok) {
        const incomingSessions: SupportChatSession[] = Array.isArray(data.sessions)
          ? data.sessions
          : [];
        setSessions(incomingSessions);
        setMessagesBySession(data.messagesBySession || {});
        setFeedbackList(Array.isArray(data.feedbackList) ? data.feedbackList : []);
        setStudentsPresence(data.studentsPresence || {});
        if (!selectedSessionIdRef.current && incomingSessions.length > 0) {
          setSelectedSessionId(incomingSessions[0].id);
        }
        return;
      }
    } catch {
      // Fallback directly to Supabase when Express chat endpoint is unavailable
    }

    try {
      const direct = await fetchAdminBootstrapDirect();
      setSessions(direct.sessions);
      setMessagesBySession(direct.messagesBySession);
      setFeedbackList(direct.feedbackList);
      const presenceMap: Record<string, PresenceEntry> = {};
      for (const s of direct.sessions) {
        presenceMap[s.studentId] = {
          isOnline: s.studentOnline,
          lastSeenAt: s.studentLastSeenAt,
        };
      }
      setStudentsPresence(presenceMap);
      if (!selectedSessionIdRef.current && direct.sessions.length > 0) {
        setSelectedSessionId(direct.sessions[0].id);
      }
    } catch {
      // ignore transient network errors
    }
  }, [enabled, adminId]);

  // Initial REST bootstrap + fallback polling when WS is disconnected
  useEffect(() => {
    if (!enabled) return;
    void fetchAdminBootstrap();
  }, [enabled, fetchAdminBootstrap]);

  useEffect(() => {
    if (!enabled || isConnected) return;
    const poll = setInterval(() => {
      void fetchAdminBootstrap();
    }, 3500);
    return () => clearInterval(poll);
  }, [enabled, isConnected, fetchAdminBootstrap]);

  // Supabase Realtime sync layer so even direct-Supabase fallback messages from phones appear immediately
  useEffect(() => {
    if (!enabled) return;
    const channel = supabase
      .channel('admin-support-chat-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'support_chat_sessions' },
        () => {
          void fetchAdminBootstrap();
        }
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'support_chat_messages' },
        () => {
          void fetchAdminBootstrap();
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [enabled, fetchAdminBootstrap]);

  useEffect(() => {
    if (!enabled) return;

    let disposed = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let pingTimer: ReturnType<typeof setInterval> | null = null;
    let retryAttempt = 0;

    const connect = () => {
      if (disposed) return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = `${proto}//${window.location.host}/ws/support-chat?role=admin&adminId=${encodeURIComponent(
        adminId || 'admin_master'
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
            case 'init:admin': {
              const incomingSessions: SupportChatSession[] = Array.isArray(data.sessions)
                ? data.sessions
                : [];
              setSessions(incomingSessions);
              setMessagesBySession(data.messagesBySession || {});
              setFeedbackList(Array.isArray(data.feedbackList) ? data.feedbackList : []);
              setStudentsPresence(data.studentsPresence || {});
              if (!selectedSessionIdRef.current && incomingSessions.length > 0) {
                setSelectedSessionId(incomingSessions[0].id);
              }
              break;
            }
            case 'session:updated': {
              const sess: SupportChatSession | undefined = data.session;
              if (!sess) break;
              setSessions((prev) => {
                const exists = prev.some((s) => s.id === sess.id);
                const next = exists
                  ? prev.map((s) => (s.id === sess.id ? sess : s))
                  : [sess, ...prev];
                return next.sort(
                  (a, b) =>
                    new Date(b.lastMessageAt || b.startedAt).getTime() -
                    new Date(a.lastMessageAt || a.startedAt).getTime()
                );
              });
              setStudentsPresence((prev) => ({
                ...prev,
                [sess.studentId]: {
                  isOnline: sess.studentOnline,
                  lastSeenAt: sess.studentLastSeenAt,
                },
              }));
              if (!selectedSessionIdRef.current) {
                setSelectedSessionId(sess.id);
              }
              break;
            }
            case 'message:new': {
              const msg: SupportChatMessage | undefined = data.message;
              const sess: SupportChatSession | undefined = data.session;
              if (!msg) break;

              setMessagesBySession((prev) => {
                const existing = prev[msg.sessionId] || [];
                if (existing.some((m) => m.id === msg.id)) return prev;
                return { ...prev, [msg.sessionId]: [...existing, msg] };
              });

              if (sess) {
                setSessions((prev) => {
                  const exists = prev.some((s) => s.id === sess.id);
                  const next = exists
                    ? prev.map((s) => (s.id === sess.id ? sess : s))
                    : [sess, ...prev];
                  return next.sort(
                    (a, b) =>
                      new Date(b.lastMessageAt || b.startedAt).getTime() -
                      new Date(a.lastMessageAt || a.startedAt).getTime()
                  );
                });
              }

              if (msg.senderRole === 'student') {
                setTypingBySession((prev) => ({ ...prev, [msg.sessionId]: false }));

                const currentlyViewingThis =
                  isViewingTabRef.current &&
                  selectedSessionIdRef.current === msg.sessionId &&
                  !document.hidden;

                if (currentlyViewingThis) {
                  markSessionRead(msg.sessionId);
                }

                // Instant Browser Notification + Chime for PREMIUM package students!
                if (data.notifyPriority && sess) {
                  playSupportAlertChime(true);
                  setNotification(
                    `👑 Premium ශිෂ්‍ය සහය ඉල්ලීම: ${sess.studentName} (@${sess.studentUsername})`
                  );
                  void sendBrowserNotification({
                    title: `👑 Premium Live Support: ${sess.studentName}`,
                    body: `@${sess.studentUsername}: ${msg.message}`,
                    tag: `eps-admin-premium-${sess.id}`,
                    onClick: () => {
                      setSelectedSessionId(sess.id);
                      onFocusRef.current?.(sess.id);
                    },
                  });
                } else if (!currentlyViewingThis && sess) {
                  playSupportAlertChime(false);
                }
              }
              break;
            }
            case 'messages:delivered': {
              const sessionId = String(data.sessionId || '');
              const ids: string[] = Array.isArray(data.messageIds) ? data.messageIds : [];
              if (!sessionId || ids.length === 0) break;
              const idSet = new Set(ids);
              setMessagesBySession((prev) => ({
                ...prev,
                [sessionId]: (prev[sessionId] || []).map((m) =>
                  idSet.has(m.id) && m.status === 'sent'
                    ? { ...m, status: 'delivered', deliveredAt: data.deliveredAt }
                    : m
                ),
              }));
              break;
            }
            case 'messages:read': {
              const sessionId = String(data.sessionId || '');
              const ids: string[] = Array.isArray(data.messageIds) ? data.messageIds : [];
              if (!sessionId) break;
              const idSet = new Set(ids);
              setMessagesBySession((prev) => ({
                ...prev,
                [sessionId]: (prev[sessionId] || []).map((m) =>
                  idSet.has(m.id) || (data.readerRole && m.senderRole !== data.readerRole)
                    ? { ...m, status: 'read', readAt: data.readAt }
                    : m
                ),
              }));
              if (data.session) {
                setSessions((prev) =>
                  prev.map((s) => (s.id === sessionId ? data.session : s))
                );
              }
              break;
            }
            case 'presence:update': {
              if (data.targetRole === 'student' && data.studentId) {
                const entry: PresenceEntry = {
                  isOnline: Boolean(data.isOnline),
                  lastSeenAt: data.lastSeenAt || new Date().toISOString(),
                };
                setStudentsPresence((prev) => ({ ...prev, [data.studentId]: entry }));
                setSessions((prev) =>
                  prev.map((s) =>
                    s.studentId === data.studentId
                      ? {
                          ...s,
                          studentOnline: entry.isOnline,
                          studentLastSeenAt: entry.lastSeenAt,
                        }
                      : s
                  )
                );
              }
              break;
            }
            case 'typing:update': {
              if (data.role === 'student' && data.sessionId) {
                setTypingBySession((prev) => ({
                  ...prev,
                  [data.sessionId]: Boolean(data.isTyping),
                }));
              }
              break;
            }
            case 'session:ended': {
              const endedId = String(data.sessionId || '');
              if (!endedId) break;
              setSessions((prev) => prev.filter((s) => s.id !== endedId));
              setMessagesBySession((prev) => {
                const copy = { ...prev };
                delete copy[endedId];
                return copy;
              });
              setTypingBySession((prev) => {
                const copy = { ...prev };
                delete copy[endedId];
                return copy;
              });
              if (selectedSessionIdRef.current === endedId) {
                setSelectedSessionId(null);
              }
              break;
            }
            case 'feedback:new': {
              const fb: SupportChatFeedback | undefined = data.feedback;
              if (!fb) break;
              setFeedbackList((prev) =>
                prev.some((f) => f.id === fb.id) ? prev : [fb, ...prev]
              );
              if (!fb.skipped && fb.rating) {
                setNotification(
                  `⭐ ${fb.studentName} විසින් තරු ${fb.rating}/5 ඇගයීමක් ලබා දෙන ලදී!`
                );
              }
              break;
            }
          }
        } catch {
          // Ignore malformed payloads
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

    const handleResumeAdminSync = () => {
      if (disposed || document.visibilityState === 'hidden') return;
      void fetchAdminBootstrap();
      const ws = wsRef.current;
      if (!ws || ws.readyState === WebSocket.CLOSED || ws.readyState === WebSocket.CLOSING) {
        if (reconnectTimer) {
          clearTimeout(reconnectTimer);
          reconnectTimer = null;
        }
        retryAttempt = 0;
        connect();
      }
    };

    window.addEventListener('online', handleResumeAdminSync);
    window.addEventListener('focus', handleResumeAdminSync);
    document.addEventListener('visibilitychange', handleResumeAdminSync);

    return () => {
      disposed = true;
      window.removeEventListener('online', handleResumeAdminSync);
      window.removeEventListener('focus', handleResumeAdminSync);
      document.removeEventListener('visibilitychange', handleResumeAdminSync);
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (pingTimer) clearInterval(pingTimer);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [enabled, adminId, markSessionRead, setNotification, fetchAdminBootstrap]);

  // Automatically select first available session when sessions change
  useEffect(() => {
    if (selectedSessionId && sessions.some((s) => s.id === selectedSessionId)) return;
    setSelectedSessionId(sessions[0]?.id || null);
  }, [sessions, selectedSessionId]);

  // Mark messages as read whenever admin views an active session
  useEffect(() => {
    if (!isViewingChatTab || !selectedSessionId) return;
    const msgs = messagesBySession[selectedSessionId] || [];
    const sess = sessions.find((s) => s.id === selectedSessionId);
    const hasUnread =
      Boolean(sess && sess.unreadForAdmin > 0) ||
      msgs.some((m) => m.senderRole === 'student' && m.status !== 'read');
    if (hasUnread) {
      markSessionRead(selectedSessionId);
    }
  }, [isViewingChatTab, selectedSessionId, messagesBySession, sessions, markSessionRead]);

  const sendReply = useCallback(
    async (sessionId: string, text: string, attachment?: PreparedAttachment | null) => {
      const clean = text.trim();
      if ((!clean && !attachment) || !sessionId) return;

      let uploadedAtt = attachment;
      if (attachment && attachment.attachmentData.startsWith('data:')) {
        try {
          uploadedAtt = await uploadSupportAttachmentToStorage({
            folder: 'live-chat',
            entityId: sessionId,
            prepared: attachment,
          });
        } catch {
          uploadedAtt = attachment;
        }
      }

      const clientMsgId = `cmsg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

      // Authoritative HTTP REST send (persists to DB + pushes instantaneously to student WS)
      let savedMessage: SupportChatMessage | null = null;
      try {
        const res = await fetch('/api/chat/message/send', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-admin-id': adminId || 'admin_master',
          },
          body: JSON.stringify({
            id: clientMsgId,
            senderRole: 'admin',
            sessionId,
            senderId: adminId || 'admin_master',
            senderName: adminName || 'EPS Sri Lanka Support',
            message: clean,
            attachmentName: uploadedAtt?.attachmentName,
            attachmentType: uploadedAtt?.attachmentType,
            attachmentData: uploadedAtt?.attachmentData,
          }),
        });
        const data = res.ok ? await parseJsonResponseSafe(res) : null;
        if (data?.ok && data?.message) {
          savedMessage = data.message as SupportChatMessage;
        }
      } catch {
        savedMessage = null;
      }

      if (!savedMessage) {
        savedMessage = await sendChatMessageDirect({
          id: clientMsgId,
          sessionId,
          senderRole: 'admin',
          senderId: adminId || 'admin_master',
          senderName: adminName || 'EPS Sri Lanka Support',
          message: clean,
          attachmentName: uploadedAtt?.attachmentName,
          attachmentType: uploadedAtt?.attachmentType,
          attachmentData: uploadedAtt?.attachmentData,
        });
      }

      if (savedMessage) {
        const appended = savedMessage;
        setMessagesBySession((prev) => {
          const existing = prev[sessionId] || [];
          if (existing.some((m) => m.id === appended.id)) return prev;
          return { ...prev, [sessionId]: [...existing, appended] };
        });
      } else {
        throw new Error('Failed to send reply');
      }
    },
    [adminId, adminName]
  );

  const emitTyping = useCallback((sessionId: string, isTyping: boolean) => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN || !sessionId) return;
    ws.send(JSON.stringify({ type: 'typing', sessionId, isTyping }));
  }, []);

  const endSession = useCallback(
    async (sessionId: string) => {
      if (!sessionId) return;
      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'session:end', sessionId }));
      }
      let endedViaApi = false;
      try {
        const res = await fetch(`/api/chat/session/${encodeURIComponent(sessionId)}/end`, {
          method: 'POST',
          headers: { 'x-admin-id': adminId || 'admin_master' },
        });
        const data = res.ok ? await parseJsonResponseSafe(res) : null;
        if (data?.ok) endedViaApi = true;
      } catch {
        endedViaApi = false;
      }
      if (!endedViaApi) {
        await endSessionDirect(sessionId);
      }

      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
      setMessagesBySession((prev) => {
        const copy = { ...prev };
        delete copy[sessionId];
        return copy;
      });
      setNotification(
        'චැට් සෙෂන් එක අවසන් කර සියලුම චැට් ඉතිහාසය සහ PDF/Screenshot ගොනු ඩේටාබේස් එකෙන් ඉවත් කරන ලදී.'
      );
    },
    [adminId, setNotification]
  );

  const totalUnread = useMemo(
    () => sessions.reduce((acc, s) => acc + (s.unreadForAdmin || 0), 0),
    [sessions]
  );

  return {
    isConnected,
    sessions,
    messagesBySession,
    feedbackList,
    studentsPresence,
    typingBySession,
    selectedSessionId,
    setSelectedSessionId,
    totalUnread,
    notifPerm,
    requestNotifications,
    sendReply,
    emitTyping,
    markSessionRead,
    endSession,
  };
}

interface AdminSupportChatPanelProps {
  chatState: AdminSupportChatState;
}

export const AdminSupportChatPanel: React.FC<AdminSupportChatPanelProps> = ({ chatState }) => {
  const { users, examAttempts, orders, studentHasVideoAccess, setNotification } = useApp();
  const {
    isConnected,
    sessions,
    messagesBySession,
    feedbackList,
    studentsPresence,
    typingBySession,
    selectedSessionId,
    setSelectedSessionId,
    notifPerm,
    requestNotifications,
    sendReply,
    emitTyping,
    endSession,
  } = chatState;

  const [subMode, setSubMode] = useState<'chats' | 'feedback'>('chats');
  const [searchQuery, setSearchQuery] = useState('');
  const [replyDraft, setReplyDraft] = useState('');
  const [pendingAttachment, setPendingAttachment] = useState<PreparedAttachment | null>(null);
  const [isPreparingAttachment, setIsPreparingAttachment] = useState(false);
  const [isSendingReply, setIsSendingReply] = useState(false);
  const [previewImage, setPreviewImage] = useState<{ src: string; name: string } | null>(null);

  const [showProfilePane, setShowProfilePane] = useState(true);
  const [isEndingSession, setIsEndingSession] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTypingSentRef = useRef(0);

  const filteredSessions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = !q
      ? sessions
      : sessions.filter(
          (s) =>
            s.studentName.toLowerCase().includes(q) ||
            s.studentUsername.toLowerCase().includes(q) ||
            s.studentPackageTier.toLowerCase().includes(q)
        );
    return [...list].sort((a, b) => {
      const aPrem = a.studentPackageTier === 'premium' ? 1 : 0;
      const bPrem = b.studentPackageTier === 'premium' ? 1 : 0;
      if (a.unreadForAdmin !== b.unreadForAdmin) {
        return b.unreadForAdmin - a.unreadForAdmin;
      }
      if (aPrem !== bPrem) return bPrem - aPrem;
      return (
        new Date(b.lastMessageAt || b.startedAt).getTime() -
        new Date(a.lastMessageAt || a.startedAt).getTime()
      );
    });
  }, [sessions, searchQuery]);

  const selectedSession = useMemo(
    () => sessions.find((s) => s.id === selectedSessionId) || null,
    [sessions, selectedSessionId]
  );

  const selectedMessages = useMemo(
    () => (selectedSession ? messagesBySession[selectedSession.id] || [] : []),
    [selectedSession, messagesBySession]
  );

  const selectedStudentProfile: User | null = useMemo(() => {
    if (!selectedSession) return null;
    return (
      users.find((u) => u.id === selectedSession.studentId) ||
      users.find(
        (u) =>
          u.username &&
          selectedSession.studentUsername &&
          u.username.toLowerCase() === selectedSession.studentUsername.toLowerCase()
      ) ||
      null
    );
  }, [selectedSession, users]);

  const selectedStudentExams = useMemo(() => {
    if (!selectedSession) return [];
    return examAttempts.filter((a) => a.userId === selectedSession.studentId);
  }, [selectedSession, examAttempts]);

  const selectedStudentOrders = useMemo(() => {
    if (!selectedSession) return [];
    const tail = (selectedSession.studentWhatsapp || selectedStudentProfile?.whatsapp || '')
      .replace(/\D/g, '')
      .slice(-9);
    return orders.filter(
      (o) => tail && o.whatsapp.replace(/\D/g, '').slice(-9) === tail
    );
  }, [selectedSession, selectedStudentProfile, orders]);

  useEffect(() => {
    requestAnimationFrame(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    });
  }, [selectedMessages.length, selectedSessionId, typingBySession]);

  const handleReplyChange = (val: string) => {
    setReplyDraft(val);
    if (!selectedSession) return;

    const now = Date.now();
    if (val.trim().length > 0 && now - lastTypingSentRef.current > 1100) {
      lastTypingSentRef.current = now;
      emitTyping(selectedSession.id, true);
    }
    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    if (!val.trim()) {
      emitTyping(selectedSession.id, false);
      return;
    }
    typingTimerRef.current = setTimeout(() => {
      emitTyping(selectedSession.id, false);
    }, 2000);
  };

  const handleSelectAttachment = async (e: React.ChangeEvent<HTMLInputElement>) => {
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

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSession || (!replyDraft.trim() && !pendingAttachment) || isSendingReply) return;
    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    emitTyping(selectedSession.id, false);
    setIsSendingReply(true);
    try {
      await sendReply(selectedSession.id, replyDraft, pendingAttachment);
      setReplyDraft('');
      setPendingAttachment(null);
    } catch {
      setNotification('පිළිතුර යැවීමට නොහැකි විය. අන්තර්ජාල සම්බන්ධතාවය පරීක්ෂා කර නැවත උත්සාහ කරන්න.');
    } finally {
      setIsSendingReply(false);
    }
  };

  const handleEndSelectedSession = async () => {
    if (!selectedSession || isEndingSession) return;
    setIsEndingSession(true);
    try {
      await endSession(selectedSession.id);
    } finally {
      setIsEndingSession(false);
    }
  };

  const ratedFeedbacks = useMemo(
    () => feedbackList.filter((f) => !f.skipped && typeof f.rating === 'number'),
    [feedbackList]
  );

  const avgRating = useMemo(() => {
    if (ratedFeedbacks.length === 0) return '0.0';
    const sum = ratedFeedbacks.reduce((acc, f) => acc + (f.rating || 0), 0);
    return (sum / ratedFeedbacks.length).toFixed(1);
  }, [ratedFeedbacks]);

  const selectedPresence = selectedSession
    ? studentsPresence[selectedSession.studentId] || {
        isOnline: selectedSession.studentOnline,
        lastSeenAt: selectedSession.studentLastSeenAt,
      }
    : null;

  return (
    <div className="space-y-5">
      {/* Header & Controls Strip */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h3 className="text-lg font-black text-slate-900 flex items-center gap-2">
            <Headphones className="w-5 h-5 text-[#092B63]" />
            <span>සජීවී පාරිභෝගික සහය මධ්‍යස්ථානය (Live Support Console)</span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-2">
            <span>Silver, Gold, Premium හා වීඩියෝ පැකේජ ලබාගත් සිසුන් සමඟ සජීවීව සම්බන්ධ වන්න.</span>
            <span>·</span>
            <span
              className={`font-bold ${
                isConnected ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              {isConnected ? 'WebSocket සම්බන්ධයි (Online)' : 'Live Sync Active'}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Sub-mode switcher */}
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-xl max-w-full">
            <button
              type="button"
              onClick={() => setSubMode('chats')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors sm:whitespace-nowrap cursor-pointer ${
                subMode === 'chats'
                  ? 'bg-white text-[#092B63] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              සජීවී සෙෂන් ({sessions.length})
            </button>
            <button
              type="button"
              onClick={() => setSubMode('feedback')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors sm:whitespace-nowrap cursor-pointer ${
                subMode === 'feedback'
                  ? 'bg-white text-[#092B63] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              ඇගයීම් & Feedback ({feedbackList.length})
            </button>
          </div>

          {notifPerm !== 'unsupported' && (
            <button
              type="button"
              onClick={requestNotifications}
              className={`px-3 py-2 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition-colors sm:whitespace-nowrap max-w-full cursor-pointer ${
                notifPerm === 'granted'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-amber-50 border-amber-300 text-amber-900 hover:bg-amber-100'
              }`}
            >
              {notifPerm === 'granted' ? (
                <Bell className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <BellOff className="w-3.5 h-3.5 text-amber-600" />
              )}
              <span>
                {notifPerm === 'granted'
                  ? 'Premium Browser Alerts On'
                  : 'Browser Notifications සක්‍රිය කරන්න'}
              </span>
            </button>
          )}
        </div>
      </div>

      {subMode === 'feedback' ? (
        /* ==================== RATINGS & FEEDBACK VIEW ==================== */
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <div className="text-xs font-bold text-slate-500">සාමාන්‍ය ඇගයීම (Avg Rating)</div>
              <div className="mt-1 flex items-center gap-2">
                <span className="text-3xl font-black text-[#092B63] tabular-nums">
                  {avgRating}
                </span>
                <Star className="w-6 h-6 fill-amber-400 text-amber-400" />
                <span className="text-xs text-slate-600">/ 5.0</span>
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <div className="text-xs font-bold text-slate-500">මුළු ප්‍රතිචාර (Rated)</div>
              <div className="mt-1 text-3xl font-black text-emerald-700 tabular-nums">
                {ratedFeedbacks.length}
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <div className="text-xs font-bold text-slate-500">මගහැරිය (Skipped)</div>
              <div className="mt-1 text-3xl font-black text-slate-600 tabular-nums">
                {feedbackList.filter((f) => f.skipped).length}
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-4 sm:px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-black text-slate-900">
                සෙෂන් අවසානයේ සිසුන් ලබා දුන් රේටින් සහ ප්‍රතිචාර
              </h4>
              <span className="text-xs text-slate-500 tabular-nums">
                මුළු: {feedbackList.length}
              </span>
            </div>

            {feedbackList.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-500">
                තවමත් කිසිදු චැට් ඇගයීමක් ලැබී නොමැත. සෙෂන් එකක් අවසන් කළ පසු සිසුවා ලබා දෙන රේටින් මෙහි දිස්වේ.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {feedbackList.map((fb) => (
                  <div
                    key={fb.id}
                    className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-3 hover:bg-slate-50/70"
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-extrabold text-slate-900 text-sm">
                          {fb.studentName}
                        </span>
                        <span className="text-slate-500">·</span>
                        <span className="font-mono text-slate-600">@{fb.studentUsername}</span>
                        <span className="text-slate-500">·</span>
                        <span className="font-bold uppercase text-[#092B63]">
                          {fb.studentPackageTier}
                        </span>
                      </div>

                      {fb.skipped ? (
                        <div className="text-xs italic text-slate-500">
                          සිසුවා ඇගයීම මගහැරියේය (Skipped feedback)
                        </div>
                      ) : (
                        <>
                          <div className="flex items-center gap-1">
                            {[1, 2, 3, 4, 5].map((n) => (
                              <Star
                                key={n}
                                className={`w-4 h-4 ${
                                  (fb.rating || 0) >= n
                                    ? 'fill-amber-400 text-amber-400'
                                    : 'text-slate-200'
                                }`}
                              />
                            ))}
                            <span className="ml-1.5 text-xs font-bold text-slate-700 tabular-nums">
                              {fb.rating}/5
                            </span>
                          </div>
                          {fb.feedbackText && (
                            <p className="text-xs text-slate-700 leading-relaxed pt-0.5">
                              {fb.feedbackText}
                            </p>
                          )}
                        </>
                      )}
                    </div>

                    <div className="text-[11px] text-slate-500 tabular-nums shrink-0">
                      {formatDateTime(fb.createdAt)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* ==================== 3-COLUMN LIVE CHAT CONSOLE ==================== */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch lg:min-h-[600px]">
          {/* Column 1: Live Support Session Requests Queue */}
          <div className="lg:col-span-3 min-w-0 bg-white rounded-2xl border border-slate-200 flex flex-col overflow-hidden">
            <div className="p-3.5 border-b border-slate-100 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-slate-900">
                  සජීවී චැට් ඉල්ලීම් ({filteredSessions.length})
                </span>
              </div>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="නම හෝ Username සොයන්න..."
                  className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-900 placeholder:text-slate-500 focus:outline-none focus:bg-white focus:border-[#092B63]"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
              {filteredSessions.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500 space-y-2">
                  <MessageSquare className="w-7 h-7 mx-auto opacity-40" />
                  <p>දැනට සජීවී සහය ඉල්ලීම් නොමැත. සිසුවෙකු චැට් ඇරඹූ වහාම මෙහි දිස්වේ.</p>
                </div>
              ) : (
                filteredSessions.map((sess) => {
                  const active = selectedSessionId === sess.id;
                  const pres = studentsPresence[sess.studentId] || {
                    isOnline: sess.studentOnline,
                    lastSeenAt: sess.studentLastSeenAt,
                  };
                  const isTyping = Boolean(typingBySession[sess.id]);
                  const isPremium = sess.studentPackageTier === 'premium';

                  return (
                    <button
                      key={sess.id}
                      type="button"
                      onClick={() => setSelectedSessionId(sess.id)}
                      className={`w-full text-left p-3.5 transition-colors cursor-pointer space-y-1.5 ${
                        active
                          ? 'bg-blue-50/80 border-r-2 border-r-[#092B63]'
                          : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold text-slate-900 truncate flex items-center gap-1.5">
                            {isPremium && (
                              <Crown className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                            )}
                            <span className="truncate">{sess.studentName}</span>
                          </div>
                          <div className="text-[11px] font-mono text-slate-500 truncate">
                            @{sess.studentUsername} ·{' '}
                            <span
                              className={`font-sans font-bold uppercase ${
                                isPremium ? 'text-amber-700' : 'text-[#092B63]'
                              }`}
                            >
                              {sess.studentPackageTier}
                              {sess.hasVideoPackageAccess ? ' + Video' : ''}
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-col items-end gap-1 shrink-0">
                          <span className="text-[10px] text-slate-500 tabular-nums">
                            {formatChatTime(sess.lastMessageAt || sess.startedAt)}
                          </span>
                          {sess.unreadForAdmin > 0 && (
                            <span className="min-w-5 h-5 px-1.5 rounded-full bg-[#092B63] text-white text-[10px] font-black flex items-center justify-center tabular-nums">
                              {sess.unreadForAdmin}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="text-[11px] truncate">
                        {isTyping ? (
                          <span className="text-emerald-700 font-bold">
                            ටයිප් කරමින් පවතී...
                          </span>
                        ) : sess.lastMessageText ? (
                          <span className="text-slate-600">{sess.lastMessageText}</span>
                        ) : (
                          <span className="text-slate-500 italic">නව සෙෂන් ඉල්ලීමක්</span>
                        )}
                      </div>

                      <div className="text-[10px] flex items-center gap-1.5 tabular-nums">
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            pres.isOnline ? 'bg-emerald-500' : 'bg-slate-400'
                          }`}
                        />
                        <span
                          className={
                            pres.isOnline ? 'text-emerald-700 font-bold' : 'text-slate-500'
                          }
                        >
                          {pres.isOnline
                            ? 'Online'
                            : `Last seen: ${formatDateTime(pres.lastSeenAt)}`}
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Column 2: Active Conversation & Instant Reply Thread */}
          <div
            className={`${
              showProfilePane ? 'lg:col-span-6' : 'lg:col-span-9'
            } min-w-0 bg-white rounded-2xl border border-slate-200 flex flex-col overflow-hidden min-h-[460px] sm:min-h-[540px] max-h-[680px]`}
          >
            {!selectedSession ? (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-600 space-y-2">
                <Headphones className="w-10 h-10 opacity-30" />
                <div className="text-sm font-bold text-slate-600">
                  සංවාදයක් තෝරන්න
                </div>
                <p className="text-xs max-w-sm">
                  වම් පස ලැයිස්තුවෙන් සිසුවෙකු තෝරා ඔහුගේ සම්පූර්ණ විස්තර බලා සජීවීව පිළිතුරු සපයන්න.
                </p>
              </div>
            ) : (
              <>
                {/* Conversation Header */}
                <div className="px-3.5 sm:px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 bg-slate-50/70">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-sm font-black text-slate-900 truncate">
                        {selectedSession.studentName}
                      </h4>
                      <span className="text-xs font-mono text-slate-500">
                        @{selectedSession.studentUsername}
                      </span>
                    </div>
                    <div className="text-[11px] flex flex-wrap items-center gap-2 mt-0.5 tabular-nums">
                      {typingBySession[selectedSession.id] ? (
                        <span className="text-emerald-700 font-bold">
                          ටයිප් කරමින් පවතී... (Typing...)
                        </span>
                      ) : selectedPresence?.isOnline ? (
                        <span className="text-emerald-700 font-bold flex items-center gap-1">
                          <span className="w-2 h-2 rounded-full bg-emerald-500" />
                          Online දැන් සම්බන්ධයි
                        </span>
                      ) : (
                        <span className="text-slate-500">
                          අවසන් වරට Online: {formatDateTime(selectedPresence?.lastSeenAt)}
                        </span>
                      )}
                      <span className="text-slate-300">·</span>
                      <span className="text-slate-500">
                        ආරම්භ කළේ: {formatChatTime(selectedSession.startedAt)}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setShowProfilePane((p) => !p)}
                      className="px-3 py-1.5 rounded-xl text-xs font-bold border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 cursor-pointer"
                    >
                      {showProfilePane ? 'Profile සඟවන්න' : 'Profile බලන්න'}
                    </button>
                    <button
                      type="button"
                      disabled={isEndingSession}
                      onClick={handleEndSelectedSession}
                      className="px-3.5 py-1.5 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-50 flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Power className="w-3.5 h-3.5" />
                      <span>{isEndingSession ? 'අවසන් වෙමින්...' : 'සෙෂන් එක අවසන් කරන්න'}</span>
                    </button>
                  </div>
                </div>

                {/* Chat Messages Stream */}
                <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-3 bg-slate-50">
                  {selectedMessages.length === 0 ? (
                    <div className="text-center py-8 text-xs text-slate-600">
                      සිසුවා සෙෂන් එක විවෘත කර ඇත. පණිවිඩයක් යවා සංවාදය අරඹන්න.
                    </div>
                  ) : (
                    selectedMessages.map((m) => {
                      const isAdmin = m.senderRole === 'admin';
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
                          className={`flex flex-col ${isAdmin ? 'items-end' : 'items-start'}`}
                        >
                          <div
                            className={`max-w-[78%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed break-words whitespace-pre-wrap shadow-2xs space-y-2 ${
                              isAdmin
                                ? 'bg-[#092B63] text-white rounded-br-sm'
                                : 'bg-white text-slate-900 border border-slate-200 rounded-bl-sm'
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
                                className="relative block rounded-xl overflow-hidden border border-black/10 cursor-pointer w-full text-left"
                              >
                                <img
                                  src={m.attachmentData}
                                  alt={m.attachmentName || 'Screenshot'}
                                  className="max-h-56 w-full object-cover bg-slate-100"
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
                                  isAdmin
                                    ? 'bg-white/10 border-white/20 text-white hover:bg-white/20'
                                    : 'bg-slate-50 border-slate-200 text-[#092B63] hover:bg-slate-100'
                                }`}
                              >
                                <span className="flex items-center gap-2 min-w-0">
                                  <FileText className="w-4 h-4 shrink-0 text-amber-500" />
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
                                isAdmin ? 'text-blue-200' : 'text-slate-500'
                              }`}
                            >
                              <span>{formatChatTime(m.createdAt)}</span>
                              {isAdmin && (
                                <span
                                  title={
                                    m.status === 'read'
                                      ? 'සිසුවා කියවා ඇත (Read)'
                                      : m.status === 'delivered'
                                      ? 'සිසුවා Online (Delivered)'
                                      : 'සිසුවා Offline (Sent)'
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

                  {typingBySession[selectedSession.id] && (
                    <div className="flex items-start">
                      <div className="bg-white border border-slate-200 rounded-2xl rounded-bl-sm px-3.5 py-2 text-[11px] font-semibold text-slate-500">
                        {selectedSession.studentName} ටයිප් කරමින් පවතී...
                      </div>
                    </div>
                  )}
                  <div ref={messagesEndRef} />
                </div>

                {/* Pending Attachment Bar */}
                {pendingAttachment && (
                  <div className="px-3.5 py-2 bg-blue-50 border-t border-blue-200 flex items-center justify-between gap-2 text-xs">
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
                      <span className="font-bold text-[#092B63] truncate">
                        {pendingAttachment.attachmentName}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPendingAttachment(null)}
                      className="p-1.5 rounded-lg text-rose-700 hover:bg-rose-100 cursor-pointer shrink-0"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}

                {/* Admin Reply Form */}
                <form
                  onSubmit={handleSendReply}
                  className="p-3 bg-white border-t border-slate-200 flex items-center gap-2"
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*,application/pdf,.pdf"
                    onChange={handleSelectAttachment}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={isPreparingAttachment || isSendingReply}
                    onClick={() => fileInputRef.current?.click()}
                    title="Screenshot හෝ PDF ගොනුවක් අමුණන්න"
                    className="p-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 cursor-pointer shrink-0 disabled:opacity-50"
                  >
                    {isPreparingAttachment ? (
                      <Loader2 className="w-4 h-4 animate-spin text-[#092B63]" />
                    ) : (
                      <Paperclip className="w-4 h-4" />
                    )}
                  </button>
                  <input
                    type="text"
                    value={replyDraft}
                    onChange={(e) => handleReplyChange(e.target.value)}
                    onBlur={() => emitTyping(selectedSession.id, false)}
                    placeholder="සිසුවාට පිළිතුරක් ටයිප් කරන්න..."
                    maxLength={1500}
                    className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-[#092B63]"
                  />
                  <button
                    type="submit"
                    disabled={(!replyDraft.trim() && !pendingAttachment) || isSendingReply}
                    className="px-4 py-2.5 rounded-xl bg-[#092B63] hover:bg-[#164B9B] disabled:opacity-45 text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                  >
                    {isSendingReply ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Send className="w-3.5 h-3.5" />
                    )}
                    <span>යවන්න</span>
                  </button>
                </form>
              </>
            )}
          </div>

          {/* Column 3: Full Student Profile Inspector */}
          {showProfilePane && (
            <div className="lg:col-span-3 min-w-0 bg-white rounded-2xl border border-slate-200 p-4 space-y-4 overflow-y-auto">
              <div className="text-xs font-black text-slate-900 border-b border-slate-100 pb-2.5 flex items-center gap-1.5">
                <UserIcon className="w-4 h-4 text-[#092B63]" />
                <span>සිසුවාගේ ප්‍රොෆයිල් විස්තර</span>
              </div>

              {!selectedSession ? (
                <div className="text-xs text-slate-500 py-8 text-center">
                  සිසුවෙකු තෝරාගත් විට සම්පූර්ණ ප්‍රොෆයිල් තොරතුරු මෙහි පෙන්වයි.
                </div>
              ) : (
                <div className="space-y-4 text-xs">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-xl bg-[#092B63] text-white flex items-center justify-center font-black text-base shrink-0">
                      {selectedSession.studentName.slice(0, 1)}
                    </div>
                    <div className="min-w-0">
                      <div className="font-extrabold text-slate-900 truncate">
                        {selectedStudentProfile?.name || selectedSession.studentName}
                      </div>
                      <div className="font-mono text-[11px] text-slate-500 truncate">
                        @{selectedStudentProfile?.username || selectedSession.studentUsername}
                      </div>
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500">පැකේජය:</span>
                      <span
                        className={`font-black uppercase ${
                          (selectedStudentProfile?.packageTier ||
                            selectedSession.studentPackageTier) === 'premium'
                            ? 'text-amber-700'
                            : 'text-[#092B63]'
                        }`}
                      >
                        {selectedStudentProfile?.packageTier ||
                          selectedSession.studentPackageTier}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500">වලංගු කාලය:</span>
                      <span className="font-bold text-slate-800 tabular-nums">
                        {selectedStudentProfile?.packageValidUntil || 'Active'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500">පාඩම් 60 වීඩියෝ:</span>
                      <span
                        className={`font-bold ${
                          studentHasVideoAccess(selectedStudentProfile) ||
                          selectedSession.hasVideoPackageAccess
                            ? 'text-emerald-700'
                            : 'text-slate-500'
                        }`}
                      >
                        {studentHasVideoAccess(selectedStudentProfile) ||
                        selectedSession.hasVideoPackageAccess
                          ? 'Active ✓'
                          : 'නැත'}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-2 text-[11px] text-slate-600">
                    {(selectedStudentProfile?.whatsapp || selectedSession.studentWhatsapp) && (
                      <div className="flex items-center gap-2">
                        <Phone className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span className="font-semibold tabular-nums">
                          {selectedStudentProfile?.whatsapp || selectedSession.studentWhatsapp}
                        </span>
                      </div>
                    )}
                    {(selectedStudentProfile?.email || selectedSession.studentEmail) && (
                      <div className="flex items-center gap-2">
                        <Mail className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                        <span className="truncate">
                          {selectedStudentProfile?.email || selectedSession.studentEmail}
                        </span>
                      </div>
                    )}
                    <div className="flex items-center gap-2">
                      <Clock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                      <span className="tabular-nums">
                        {selectedPresence?.isOnline
                          ? 'Online Now'
                          : `Last seen: ${formatDateTime(selectedPresence?.lastSeenAt)}`}
                      </span>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-100 space-y-2">
                    <div className="text-[11px] font-bold text-slate-500">
                      අධ්‍යයන ප්‍රගතිය (Study Stats)
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-[11px]">
                      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                        <div className="text-slate-500">අද ප්‍රශ්න</div>
                        <div className="text-base font-black text-[#092B63] tabular-nums">
                          {selectedStudentProfile?.dailyQuestionsSolvedToday ?? 0}
                        </div>
                      </div>
                      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                        <div className="text-slate-500">මුළු ප්‍රශ්න</div>
                        <div className="text-base font-black text-slate-900 tabular-nums">
                          {selectedStudentProfile?.totalQuestionsSolved ?? 0}
                        </div>
                      </div>
                      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                        <div className="text-slate-500 flex items-center gap-1">
                          <GraduationCap className="w-3 h-3" />
                          <span>UBT විභාග</span>
                        </div>
                        <div className="text-base font-black text-slate-900 tabular-nums">
                          {selectedStudentExams.length}
                        </div>
                      </div>
                      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                        <div className="text-slate-500 flex items-center gap-1">
                          <Award className="w-3 h-3" />
                          <span>ඉහළම ලකුණු</span>
                        </div>
                        <div className="text-base font-black text-emerald-700 tabular-nums">
                          {selectedStudentExams.length > 0
                            ? Math.max(...selectedStudentExams.map((e) => e.totalScore))
                            : 0}
                        </div>
                      </div>
                    </div>
                    <div className="text-[11px] text-slate-500 tabular-nums">
                      ගෙවීම් ඇණවුම්: {selectedStudentOrders.length} · අවසන් ක්‍රියාකාරී දිනය:{' '}
                      {selectedStudentProfile?.lastActiveDate || '—'}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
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
