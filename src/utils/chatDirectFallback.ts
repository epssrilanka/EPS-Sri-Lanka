import { supabase } from '../lib/supabase';
import type {
  PackageTier,
  SupportChatFeedback,
  SupportChatMessage,
  SupportChatMessageStatus,
  SupportChatSession,
  User,
} from '../types';
import { deleteSupportAttachmentsFromStorage } from './chatAttachments';

function mapSessionRow(row: Record<string, unknown>): SupportChatSession {
  return {
    id: String(row.id),
    studentId: String(row.student_id),
    studentName: String(row.student_name || 'Student'),
    studentUsername: String(row.student_username || ''),
    studentEmail: row.student_email ? String(row.student_email) : undefined,
    studentWhatsapp: row.student_whatsapp ? String(row.student_whatsapp) : undefined,
    studentPackageTier: String(row.student_package_tier || 'silver') as PackageTier,
    hasVideoPackageAccess: Boolean(row.has_video_package),
    status: row.status === 'ended' ? 'ended' : 'active',
    startedAt: String(row.started_at || new Date().toISOString()),
    endedAt: row.ended_at ? String(row.ended_at) : undefined,
    endedBy: row.ended_by === 'student' || row.ended_by === 'admin' ? row.ended_by : undefined,
    studentOnline: Boolean(row.student_is_online),
    studentLastSeenAt: String(row.student_last_seen_at || row.started_at || new Date().toISOString()),
    adminOnline: Boolean(row.admin_is_online),
    adminLastSeenAt: String(row.admin_last_seen_at || row.started_at || new Date().toISOString()),
    unreadForAdmin: Number(row.unread_for_admin || 0),
    unreadForStudent: Number(row.unread_for_student || 0),
    lastMessageText: row.last_message_text ? String(row.last_message_text) : undefined,
    lastMessageAt: row.last_message_at ? String(row.last_message_at) : undefined,
  };
}

function mapMessageRow(row: Record<string, unknown>): SupportChatMessage {
  let parsedText = String(row.message || '');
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
    status: String(row.delivery_status || 'sent') as SupportChatMessageStatus,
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
  const { data: sessRows } = await supabase
    .from('support_chat_sessions')
    .select('*')
    .eq('student_id', studentId)
    .eq('status', 'active')
    .order('started_at', { ascending: false })
    .limit(1);

  const row = Array.isArray(sessRows) && sessRows[0] ? (sessRows[0] as Record<string, unknown>) : null;
  if (!row) return { session: null, messages: [] };
  const session = mapSessionRow(row);

  const { data: msgRows } = await supabase
    .from('support_chat_messages')
    .select('*')
    .eq('session_id', session.id)
    .order('created_at', { ascending: true });

  const messages = Array.isArray(msgRows)
    ? msgRows.map((m) => mapMessageRow(m as Record<string, unknown>))
    : [];

  return { session, messages };
}

export async function openOrCreateStudentSessionDirect(
  user: User,
  hasVideoPackageAccess: boolean
): Promise<{ session: SupportChatSession | null; messages: SupportChatMessage[] }> {
  const existing = await fetchStudentSnapshotDirect(user.id);
  if (existing.session) return existing;

  const nowIso = new Date().toISOString();
  const newSession: SupportChatSession = {
    id: `chat_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    studentId: user.id,
    studentName: user.name,
    studentUsername: user.username || user.id,
    studentEmail: user.email || undefined,
    studentWhatsapp: user.whatsapp || undefined,
    studentPackageTier: user.packageTier,
    hasVideoPackageAccess,
    status: 'active',
    startedAt: nowIso,
    studentOnline: true,
    studentLastSeenAt: nowIso,
    adminOnline: false,
    adminLastSeenAt: nowIso,
    unreadForAdmin: 0,
    unreadForStudent: 0,
  };

  const { data: upsertedRow, error } = await supabase
    .from('support_chat_sessions')
    .upsert({
      id: newSession.id,
      student_id: newSession.studentId,
      student_name: newSession.studentName,
      student_username: newSession.studentUsername,
      student_email: newSession.studentEmail || null,
      student_whatsapp: newSession.studentWhatsapp || null,
      student_package_tier: newSession.studentPackageTier,
      has_video_package: newSession.hasVideoPackageAccess,
      status: 'active',
      started_at: newSession.startedAt,
      student_is_online: true,
      student_last_seen_at: nowIso,
      admin_is_online: false,
      admin_last_seen_at: nowIso,
      unread_for_admin: 0,
      unread_for_student: 0,
    })
    .select('*')
    .maybeSingle();

  if (error) {
    const retry = await fetchStudentSnapshotDirect(user.id);
    if (retry.session) return retry;
    throw new Error(error.message || 'Failed to create support session');
  }

  return {
    session: upsertedRow ? mapSessionRow(upsertedRow as Record<string, unknown>) : newSession,
    messages: [],
  };
}

export async function sendChatMessageDirect(params: {
  id?: string;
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
  const msgId = params.id || `cmsg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const nowIso = new Date().toISOString();

  const msg: SupportChatMessage = {
    id: msgId,
    sessionId: params.sessionId,
    senderRole: params.senderRole,
    senderId: params.senderId,
    senderName: params.senderName,
    message: cleanMsg || (params.attachmentName ? `📎 ${params.attachmentName}` : ''),
    attachmentName: params.attachmentName,
    attachmentType: params.attachmentType,
    attachmentData: params.attachmentData,
    status: 'sent',
    createdAt: nowIso,
  };

  const { error } = await supabase.from('support_chat_messages').upsert(
    {
      id: msg.id,
      session_id: msg.sessionId,
      sender_role: msg.senderRole,
      sender_id: msg.senderId,
      sender_name: msg.senderName,
      message: msg.message,
      attachment_name: msg.attachmentName || null,
      attachment_type: msg.attachmentType || null,
      attachment_data: msg.attachmentData || null,
      delivery_status: 'sent',
      created_at: msg.createdAt,
    },
    { onConflict: 'id', ignoreDuplicates: true }
  );

  if (error) {
    return null;
  }

  const { data: sessRow } = await supabase
    .from('support_chat_sessions')
    .select('unread_for_admin, unread_for_student')
    .eq('id', params.sessionId)
    .maybeSingle();

  const nextUnreadAdmin =
    params.senderRole === 'student' ? Number(sessRow?.unread_for_admin || 0) + 1 : undefined;
  const nextUnreadStudent =
    params.senderRole === 'admin' ? Number(sessRow?.unread_for_student || 0) + 1 : undefined;

  await supabase
    .from('support_chat_sessions')
    .update({
      last_message_text: cleanMsg || (params.attachmentName ? `📎 ${params.attachmentName}` : 'Attachment'),
      last_message_at: nowIso,
      ...(params.senderRole === 'student'
        ? {
            student_is_online: true,
            student_last_seen_at: nowIso,
            ...(nextUnreadAdmin !== undefined ? { unread_for_admin: nextUnreadAdmin } : {}),
          }
        : {
            admin_is_online: true,
            admin_last_seen_at: nowIso,
            ...(nextUnreadStudent !== undefined ? { unread_for_student: nextUnreadStudent } : {}),
          }),
    })
    .eq('id', params.sessionId);

  return msg;
}

export async function markSessionReadDirect(
  sessionId: string,
  readerRole: 'student' | 'admin'
): Promise<void> {
  const nowIso = new Date().toISOString();
  const senderToMark = readerRole === 'admin' ? 'student' : 'admin';
  await supabase
    .from('support_chat_messages')
    .update({ delivery_status: 'read', read_at: nowIso })
    .eq('session_id', sessionId)
    .eq('sender_role', senderToMark)
    .neq('delivery_status', 'read');

  await supabase
    .from('support_chat_sessions')
    .update(readerRole === 'admin' ? { unread_for_admin: 0 } : { unread_for_student: 0 })
    .eq('id', sessionId);
}

export async function fetchAdminBootstrapDirect(): Promise<{
  sessions: SupportChatSession[];
  messagesBySession: Record<string, SupportChatMessage[]>;
  feedbackList: SupportChatFeedback[];
}> {
  const [sessRes, msgRes, fbRes] = await Promise.all([
    supabase
      .from('support_chat_sessions')
      .select('*')
      .eq('status', 'active')
      .order('started_at', { ascending: false }),
    supabase.from('support_chat_messages').select('*').order('created_at', { ascending: true }),
    supabase
      .from('support_chat_feedback')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100),
  ]);

  const sessions = Array.isArray(sessRes.data)
    ? sessRes.data.map((r) => mapSessionRow(r as Record<string, unknown>))
    : [];
  const activeIds = new Set(sessions.map((s) => s.id));
  const messagesBySession: Record<string, SupportChatMessage[]> = {};

  if (Array.isArray(msgRes.data)) {
    for (const raw of msgRes.data) {
      const m = mapMessageRow(raw as Record<string, unknown>);
      if (!activeIds.has(m.sessionId)) continue;
      if (!messagesBySession[m.sessionId]) messagesBySession[m.sessionId] = [];
      messagesBySession[m.sessionId].push(m);
    }
  }

  const feedbackList: SupportChatFeedback[] = Array.isArray(fbRes.data)
    ? fbRes.data.map((f: any) => ({
        id: String(f.id),
        sessionId: String(f.session_id),
        studentId: String(f.student_id),
        studentName: String(f.student_name),
        studentUsername: String(f.student_username || ''),
        studentPackageTier: String(f.student_package_tier || 'silver') as PackageTier,
        rating: typeof f.rating === 'number' ? f.rating : null,
        feedbackText: f.feedback_text ? String(f.feedback_text) : undefined,
        skipped: Boolean(f.skipped),
        createdAt: String(f.created_at),
      }))
    : [];

  return { sessions, messagesBySession, feedbackList };
}

export async function endSessionDirect(sessionId: string): Promise<void> {
  const urls: string[] = [];
  const { data: msgRows } = await supabase
    .from('support_chat_messages')
    .select('attachment_data')
    .eq('session_id', sessionId);

  if (Array.isArray(msgRows)) {
    for (const row of msgRows as Array<{ attachment_data?: string | null }>) {
      if (row.attachment_data) urls.push(row.attachment_data);
    }
  }

  await deleteSupportAttachmentsFromStorage(urls);
  await supabase.from('support_chat_messages').delete().eq('session_id', sessionId);
  await supabase
    .from('support_chat_sessions')
    .update({
      status: 'ended',
      ended_at: new Date().toISOString(),
      ended_by: 'admin',
      unread_for_admin: 0,
      unread_for_student: 0,
      last_message_text: null,
    })
    .eq('id', sessionId);
}

export async function submitFeedbackDirect(params: {
  sessionId: string;
  user: User;
  rating: number | null;
  feedbackText?: string;
  skipped: boolean;
}): Promise<void> {
  await supabase.from('support_chat_feedback').insert({
    id: `chatfb_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    session_id: params.sessionId,
    student_id: params.user.id,
    student_name: params.user.name,
    student_username: params.user.username || params.user.id,
    student_package_tier: params.user.packageTier,
    rating: params.skipped ? null : params.rating,
    feedback_text: params.skipped ? null : params.feedbackText || null,
    skipped: params.skipped,
    created_at: new Date().toISOString(),
  });
}
