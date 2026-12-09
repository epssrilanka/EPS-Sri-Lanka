import { callGateway } from './gatewayClient';
import type {
  PackageTier,
  SupportChatFeedback,
  SupportChatMessage,
  SupportChatMessageStatus,
  SupportChatSession,
  User,
} from '../types';

function mapSessionRow(row: Record<string, unknown>): SupportChatSession {
  return {
    id: String(row.id),
    studentId: String(row.student_id || ''),
    studentName: String(row.student_name || 'Student'),
    studentUsername: String(row.student_username || ''),
    studentEmail: row.student_email ? String(row.student_email) : undefined,
    studentWhatsapp: row.student_whatsapp ? String(row.student_whatsapp) : undefined,
    studentPackageTier: String(row.student_package_tier || row.package_tier || 'silver') as PackageTier,
    hasVideoPackageAccess: Boolean(row.has_video_package),
    status: row.status === 'ended' ? 'ended' : 'active',
    startedAt: String(row.started_at || row.created_at || new Date().toISOString()),
    endedAt: row.ended_at ? String(row.ended_at) : undefined,
    endedBy: row.ended_by === 'student' || row.ended_by === 'admin' ? row.ended_by : undefined,
    studentOnline: Boolean(row.student_is_online ?? row.is_student_online),
    studentLastSeenAt: String(
      row.student_last_seen_at || row.started_at || row.created_at || new Date().toISOString()
    ),
    adminOnline: Boolean(row.admin_is_online ?? row.is_admin_online),
    adminLastSeenAt: String(
      row.admin_last_seen_at || row.started_at || row.created_at || new Date().toISOString()
    ),
    unreadForAdmin: Number(row.unread_for_admin || 0),
    unreadForStudent: Number(row.unread_for_student || 0),
    lastMessageText: row.last_message_text ? String(row.last_message_text) : undefined,
    lastMessageAt: row.last_message_at ? String(row.last_message_at) : undefined,
  };
}

function mapMessageRow(row: Record<string, unknown>): SupportChatMessage {
  let parsedText = String(row.text ?? row.message ?? '');
  let attName = row.attachment_name ? String(row.attachment_name) : undefined;
  let attType = row.attachment_type ? String(row.attachment_type) : undefined;
  let attData = row.attachment_data ? String(row.attachment_data) : undefined;
  if (!attData && parsedText.startsWith('__EPS_ATT__')) {
    try {
      const packed = JSON.parse(parsedText.slice('__EPS_ATT__'.length));
      parsedText = String(packed.t || '');
      attName = packed.n ? String(packed.n) : undefined;
      attType = packed.y ? String(packed.y) : undefined;
      attData = packed.d ? String(packed.d) : undefined;
    } catch {
      // Ignore malformed packed payload
    }
  }
  return {
    id: String(row.id),
    sessionId: String(row.session_id),
    senderRole: row.sender_role === 'admin' ? 'admin' : 'student',
    senderId: String(row.sender_id || ''),
    senderName: String(row.sender_name || ''),
    message: parsedText,
    attachmentName: attName,
    attachmentType: attType,
    attachmentData: attData,
    status: String(row.delivery_status || row.status || 'sent') as SupportChatMessageStatus,
    createdAt: String(row.created_at || new Date().toISOString()),
    deliveredAt: row.delivered_at ? String(row.delivered_at) : undefined,
    readAt: row.read_at ? String(row.read_at) : undefined,
  };
}

export async function parseJsonResponseSafe(res: Response): Promise<any | null> {
  const ct = (res.headers.get('content-type') || '').toLowerCase();
  if (!ct.includes('application/json')) return null;
  try {
    return await res.json();
  } catch {
    return null;
  }
}

export async function fetchStudentSnapshotDirect(studentId: string): Promise<{
  session: SupportChatSession | null;
  messages: SupportChatMessage[];
}> {
  const res = await callGateway<{
    session?: Record<string, unknown> | null;
    messages?: Record<string, unknown>[];
  }>('chat_student_snapshot', { studentId });

  if (!res.ok || !res.session) {
    return { session: null, messages: [] };
  }

  return {
    session: mapSessionRow(res.session),
    messages: Array.isArray(res.messages) ? res.messages.map(mapMessageRow) : [],
  };
}

export async function openOrCreateStudentSessionDirect(
  user: User,
  hasVideoPackageAccess: boolean
): Promise<{ session: SupportChatSession | null; messages: SupportChatMessage[] }> {
  const existing = await fetchStudentSnapshotDirect(user.id);
  if (existing.session) return existing;

  const res = await callGateway<{ session?: Record<string, unknown> }>('chat_open_student_session', {
    student: {
      id: user.id,
      name: user.name,
      username: user.username || user.id,
      email: user.email || undefined,
      whatsapp: user.whatsapp || undefined,
      packageTier: user.packageTier,
      hasVideoPackageAccess,
    },
  });

  if (!res.ok || !res.session) {
    return { session: null, messages: [] };
  }

  return {
    session: mapSessionRow(res.session),
    messages: [],
  };
}

export async function sendChatMessageDirect(params: {
  sessionId: string;
  senderRole: 'student' | 'admin';
  senderId: string;
  senderName: string;
  message: string;
  attachmentName?: string;
  attachmentType?: string;
  attachmentData?: string;
}): Promise<SupportChatMessage | null> {
  const cleanMsg = params.message.trim().slice(0, 2000);
  const res = await callGateway<{ message?: Record<string, unknown> }>('chat_send_message', {
    sessionId: params.sessionId,
    senderRole: params.senderRole,
    senderId: params.senderId,
    senderName: params.senderName,
    text: cleanMsg || (params.attachmentName ? `📎 ${params.attachmentName}` : ''),
    attachmentName: params.attachmentName || null,
    attachmentType: params.attachmentType || null,
    attachmentData: params.attachmentData || null,
  });

  if (!res.ok || !res.message) {
    return null;
  }

  return mapMessageRow(res.message);
}

export async function markSessionReadDirect(
  sessionId: string,
  readerRole: 'student' | 'admin'
): Promise<void> {
  await callGateway('chat_mark_read', { sessionId, readerRole }).catch(() => {});
}

export async function fetchAdminBootstrapDirect(): Promise<{
  sessions: SupportChatSession[];
  messagesBySession: Record<string, SupportChatMessage[]>;
  feedbackList: SupportChatFeedback[];
}> {
  const res = await callGateway<{
    sessions?: Record<string, unknown>[];
    messages?: Record<string, unknown>[];
  }>('chat_admin_bootstrap', {});

  const sessions = Array.isArray(res.sessions) ? res.sessions.map(mapSessionRow) : [];
  const activeIds = new Set(sessions.map((s) => s.id));
  const messagesBySession: Record<string, SupportChatMessage[]> = {};

  if (Array.isArray(res.messages)) {
    for (const raw of res.messages) {
      const m = mapMessageRow(raw);
      if (!activeIds.has(m.sessionId)) continue;
      if (!messagesBySession[m.sessionId]) messagesBySession[m.sessionId] = [];
      messagesBySession[m.sessionId].push(m);
    }
  }

  return { sessions, messagesBySession, feedbackList: [] };
}

export async function endSessionDirect(sessionId: string): Promise<void> {
  await callGateway('chat_admin_end_session', { sessionId }).catch(() => {});
}

export async function submitFeedbackDirect(params: {
  sessionId: string;
  user: User;
  rating: number | null;
  feedbackText?: string;
  skipped: boolean;
}): Promise<void> {
  await callGateway('chat_submit_feedback', {
    sessionId: params.sessionId,
    feedback: {
      studentId: params.user.id,
      studentName: params.user.name,
      studentUsername: params.user.username || params.user.id,
      studentPackageTier: params.user.packageTier,
      rating: params.skipped ? null : params.rating,
      feedbackText: params.skipped ? null : params.feedbackText || null,
      skipped: params.skipped,
      createdAt: new Date().toISOString(),
    },
  }).catch(() => {});
}
