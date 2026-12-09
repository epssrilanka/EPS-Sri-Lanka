import type { IncomingMessage } from 'http';
import type http from 'http';
import type express from 'express';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { WebSocketServer, WebSocket } from 'ws';
import type {
  PackageTier,
  SupportChatFeedback,
  SupportChatMessage,
  SupportChatMessageStatus,
  SupportChatSession,
} from './src/types';

interface PresenceEntry {
  isOnline: boolean;
  lastSeenAt: string;
}

interface VerifiedStudentRecord {
  id: string;
  name: string;
  username: string;
  email: string;
  whatsapp: string;
  packageTier: PackageTier;
  packageValidUntil: string;
  hasVideoPackageAccess: boolean;
  isPaidEligible: boolean;
}

interface AttachedSocketMeta {
  role: 'student' | 'admin';
  studentId?: string;
}

const STORAGE_BUCKET = 'payment-slips';

function getSupabaseUrl(): string {
  return (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
}

function getSupabaseKey(): string {
  return (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    ''
  ).trim();
}

let cachedSupabaseServerClient: SupabaseClient | null = null;
let cachedSupabaseClientKey = '';

function getSupabaseServerClient(): SupabaseClient | null {
  const url = getSupabaseUrl();
  const key = getSupabaseKey();
  if (!url || !key) return null;
  const sig = `${url}::${key}`;
  if (!cachedSupabaseServerClient || cachedSupabaseClientKey !== sig) {
    cachedSupabaseServerClient = createClient(url, key);
    cachedSupabaseClientKey = sig;
  }
  return cachedSupabaseServerClient;
}

function extractChatStoragePath(urlOrPath?: string | null): string | null {
  if (!urlOrPath || typeof urlOrPath !== 'string') return null;
  const trimmed = urlOrPath.trim();
  if (!trimmed || trimmed.startsWith('data:')) return null;
  const match = trimmed.match(/\/storage\/v1\/object\/public\/payment-slips\/(.+)$/);
  if (match?.[1]) {
    return decodeURIComponent(match[1].split('?')[0]);
  }
  if (/^live-chat\//.test(trimmed)) {
    return trimmed.split('?')[0];
  }
  return null;
}

function buildSafeChatFileName(rawName: string, mimeType: string): string {
  const ext =
    mimeType === 'application/pdf'
      ? 'pdf'
      : mimeType === 'image/png'
      ? 'png'
      : mimeType === 'image/webp'
      ? 'webp'
      : 'jpg';
  const base = (rawName || 'attachment')
    .replace(/\.[^/.]+$/, '')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 48);
  return `${base || 'file'}.${ext}`;
}

async function uploadChatAttachmentToStorage(params: {
  sessionId: string;
  msgId: string;
  attachmentName: string;
  attachmentType: string;
  dataUrl: string;
}): Promise<string | null> {
  const match = params.dataUrl.match(/^data:([^;]+);base64,(.*)$/);
  if (!match) return null;
  const contentType = match[1] || params.attachmentType || 'application/octet-stream';
  const buffer = Buffer.from(match[2], 'base64');
  const safeSession = params.sessionId.replace(/[^a-zA-Z0-9_-]/g, '_');
  const safeName = buildSafeChatFileName(params.attachmentName, contentType);
  const storagePath = `live-chat/${safeSession}/${params.msgId}_${safeName}`;

  const client = getSupabaseServerClient();
  if (!client) return null;

  const { error } = await client.storage
    .from(STORAGE_BUCKET)
    .upload(storagePath, buffer, {
      contentType,
      cacheControl: '3600',
      upsert: true,
    });
  if (error) {
    console.warn('[SupportChat Storage] Upload error:', error.message);
    return null;
  }
  const { data } = client.storage.from(STORAGE_BUCKET).getPublicUrl(storagePath);
  return data?.publicUrl || null;
}

async function deleteChatAttachmentsFromStorage(
  sessionId: string,
  urls: Array<string | null | undefined>
): Promise<void> {
  const client = getSupabaseServerClient();
  if (!client) return;
  const paths = new Set<string>();
  for (const u of urls) {
    const p = extractChatStoragePath(u);
    if (p) paths.add(p);
  }
  const safeSession = sessionId.replace(/[^a-zA-Z0-9_-]/g, '_');
  try {
    const { data: listed } = await client.storage
      .from(STORAGE_BUCKET)
      .list(`live-chat/${safeSession}`);
    if (Array.isArray(listed)) {
      for (const obj of listed) {
        if (obj?.name) paths.add(`live-chat/${safeSession}/${obj.name}`);
      }
    }
  } catch {
    // ignore listing errors
  }

  if (paths.size === 0) return;
  const { error } = await client.storage
    .from(STORAGE_BUCKET)
    .remove(Array.from(paths));
  if (error) {
    console.warn('[SupportChat Storage] Remove error:', error.message);
  }
}

const DEMO_PAID_FALLBACKS: Record<string, VerifiedStudentRecord> = {
  user_student_premium: {
    id: 'user_student_premium',
    name: 'කසුන් මධුශංක (Kasun)',
    username: 'kasun_eps2026',
    email: 'kasun@gmail.com',
    whatsapp: '0714567890',
    packageTier: 'premium',
    packageValidUntil: 'unlimited',
    hasVideoPackageAccess: true,
    isPaidEligible: true,
  },
  user_student_silver: {
    id: 'user_student_silver',
    name: 'නිමල් පෙරේරා (Nimal)',
    username: 'nimal_silver',
    email: 'nimal@gmail.com',
    whatsapp: '0789876543',
    packageTier: 'silver',
    packageValidUntil: '2026-12-15',
    hasVideoPackageAccess: false,
    isPaidEligible: true,
  },
};

function sbHeaders(extra?: Record<string, string>): Record<string, string> {
  const key = getSupabaseKey();
  return {
    apikey: key,
    Authorization: `Bearer ${key}`,
    'Content-Type': 'application/json',
    ...extra,
  };
}

function isPlanActiveAndPaid(
  tier: string | null | undefined,
  validUntil: string | null | undefined,
  hasVideo: boolean
): boolean {
  if (hasVideo) return true;
  if (!tier || !['silver', 'gold', 'premium'].includes(tier)) return false;
  if (validUntil === 'expired' || validUntil === 'pending') return false;
  if (!validUntil || validUntil === 'unlimited') return true;
  const expiryMs = new Date(`${validUntil}T23:59:59`).getTime();
  if (!Number.isNaN(expiryMs) && expiryMs < Date.now()) return false;
  return true;
}

export function attachSupportChatServer(app: express.Application, httpServer: http.Server) {
  const activeSessions = new Map<string, SupportChatSession>();
  const sessionMessages = new Map<string, SupportChatMessage[]>();
  const awaitingFeedbackByStudent = new Map<string, SupportChatSession>();
  const feedbackList: SupportChatFeedback[] = [];

  const studentSockets = new Map<string, Set<WebSocket>>();
  const adminSockets = new Set<WebSocket>();
  const socketMeta = new WeakMap<WebSocket, AttachedSocketMeta>();

  const studentsPresence = new Map<string, PresenceEntry>();
  const adminPresence: PresenceEntry = {
    isOnline: false,
    lastSeenAt: new Date().toISOString(),
  };

  const typingTimers = new Map<string, ReturnType<typeof setTimeout>>();

  let supabaseChatTablesAvailable = true;
  let loggedMissingSchema = false;

  async function sbFetch(pathAndQuery: string, init?: RequestInit): Promise<Response | null> {
    const sbUrl = getSupabaseUrl();
    const sbKey = getSupabaseKey();
    if (!sbUrl || !sbKey) return null;
    try {
      const res = await fetch(`${sbUrl}/rest/v1/${pathAndQuery}`, {
        ...init,
        headers: {
          ...sbHeaders(),
          ...(init?.headers as Record<string, string> | undefined),
        },
      });
      if (!res.ok) {
        const text = await res.text().catch(() => '');
        if (text.includes('PGRST205') || text.includes('42P01')) {
          supabaseChatTablesAvailable = false;
          if (!loggedMissingSchema) {
            loggedMissingSchema = true;
            console.log(
              '[SupportChat] Run supabase_support_chat_schema.sql in Supabase SQL Editor for dedicated chat tables; fallback sync active.'
            );
          }
          return null;
        }
      }
      return res;
    } catch {
      return null;
    }
  }

  async function verifyPaidStudent(studentId: string): Promise<VerifiedStudentRecord | null> {
    const cleanId = studentId.trim();
    if (!cleanId) return null;

    const sbUrl = getSupabaseUrl();
    const sbKey = getSupabaseKey();
    try {
      if (sbUrl && sbKey) {
        const res = await fetch(
          `${sbUrl}/rest/v1/students?select=*&id=eq.${encodeURIComponent(cleanId)}&limit=1`,
          { headers: sbHeaders() }
        );
        if (res.ok) {
          const rows = (await res.json()) as Array<Record<string, unknown>>;
          if (rows.length > 0) {
            const row = rows[0];
            const tier = (String(row.package_tier || 'free') as PackageTier) || 'free';
            const validUntil = String(row.package_valid_until || 'unlimited');
            let hasVideo = Boolean(row.video_package_active);
            const phone = String(row.whatsapp || '');
            const phoneTail = phone.replace(/\D/g, '').slice(-9);
            const email = String(row.email || '');
            const username = String(row.username || phone || cleanId);

            if (phoneTail || email) {
              const ordRes = await fetch(
                `${sbUrl}/rest/v1/payment_orders?select=package_tier,whatsapp,email,admin_notes,status,submitted_at&status=eq.approved&order=submitted_at.desc&limit=300`,
                { headers: sbHeaders() }
              );
            if (ordRes.ok) {
              const ordRows = (await ordRes.json()) as Array<Record<string, unknown>>;
              const matchesStudent = (o: Record<string, unknown>) => {
                const oTail = String(o.whatsapp || '').replace(/\D/g, '').slice(-9);
                const oEmail = String(o.email || '').trim().toLowerCase();
                return (
                  (phoneTail && oTail === phoneTail) ||
                  (email && oEmail === email.trim().toLowerCase())
                );
              };

              if (!hasVideo) {
                hasVideo = ordRows.some(
                  (o) =>
                    matchesStudent(o) &&
                    (o.package_tier === 'video_course' ||
                      String(o.admin_notes || '').includes('[VIDEO_COURSE_ADDON]'))
                );
              }
            }
          }

          const eligible = isPlanActiveAndPaid(tier, validUntil, hasVideo);
          if (row.last_seen_at && !studentsPresence.has(cleanId)) {
            studentsPresence.set(cleanId, {
              isOnline: Boolean(row.is_online),
              lastSeenAt: String(row.last_seen_at),
            });
          }
            return {
              id: cleanId,
              name: String(row.name || 'සිසුවා'),
              username,
              email,
              whatsapp: phone,
              packageTier: tier,
              packageValidUntil: validUntil,
              hasVideoPackageAccess: hasVideo,
              isPaidEligible: eligible,
            };
          }
        }
      }
    } catch {
      // Fallback checked below for preview accounts
    }

    if (DEMO_PAID_FALLBACKS[cleanId]) {
      return DEMO_PAID_FALLBACKS[cleanId];
    }
    return null;
  }

  function sendJson(ws: WebSocket, payload: unknown) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  }

  function broadcastToAdmins(payload: unknown) {
    for (const ws of adminSockets) {
      sendJson(ws, payload);
    }
  }

  function broadcastToStudent(studentId: string, payload: unknown) {
    const sockets = studentSockets.get(studentId);
    if (!sockets) return;
    for (const ws of sockets) {
      sendJson(ws, payload);
    }
  }

  function isStudentOnline(studentId: string): boolean {
    const set = studentSockets.get(studentId);
    return Boolean(set && set.size > 0);
  }

  function getStudentActiveSession(studentId: string): SupportChatSession | null {
    for (const sess of activeSessions.values()) {
      if (sess.studentId === studentId && sess.status === 'active') {
        return sess;
      }
    }
    return null;
  }

  async function syncSessionUpsertToDb(sess: SupportChatSession) {
    if (!supabaseChatTablesAvailable) return;
    await sbFetch('support_chat_sessions', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify({
        id: sess.id,
        student_id: sess.studentId,
        student_name: sess.studentName,
        student_username: sess.studentUsername,
        student_email: sess.studentEmail || null,
        student_whatsapp: sess.studentWhatsapp || null,
        student_package_tier: sess.studentPackageTier,
        has_video_package: Boolean(sess.hasVideoPackageAccess),
        status: sess.status,
        started_at: sess.startedAt,
        ended_at: sess.endedAt || null,
        ended_by: sess.endedBy || null,
        student_is_online: sess.studentOnline,
        student_last_seen_at: sess.studentLastSeenAt,
        admin_is_online: sess.adminOnline,
        admin_last_seen_at: sess.adminLastSeenAt,
        unread_for_admin: sess.unreadForAdmin,
        unread_for_student: sess.unreadForStudent,
        last_message_text: sess.lastMessageText || null,
        last_message_at: sess.lastMessageAt || null,
      }),
    });
  }

  async function syncMessageInsertToDb(msg: SupportChatMessage) {
    if (!supabaseChatTablesAvailable) return;
    const basePayload: Record<string, unknown> = {
      id: msg.id,
      session_id: msg.sessionId,
      sender_role: msg.senderRole,
      sender_id: msg.senderId,
      sender_name: msg.senderName,
      message: msg.message,
      delivery_status: msg.status,
      created_at: msg.createdAt,
      delivered_at: msg.deliveredAt || null,
      read_at: msg.readAt || null,
    };

    const withAttachmentPayload: Record<string, unknown> = {
      ...basePayload,
      attachment_name: msg.attachmentName || null,
      attachment_type: msg.attachmentType || null,
      attachment_data: msg.attachmentData || null,
    };

    const res = await sbFetch('support_chat_messages', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify(withAttachmentPayload),
    });

    // If attachment columns have not been added via SQL yet, gracefully fall back to embedding in message column
    if (res && !res.ok && msg.attachmentData) {
      const packedMsg = `__EPS_ATT__${JSON.stringify({
        t: msg.message,
        n: msg.attachmentName || 'file',
        y: msg.attachmentType || 'application/octet-stream',
        d: msg.attachmentData,
      })}`;
      await sbFetch('support_chat_messages', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify({
          ...basePayload,
          message: packedMsg,
        }),
      });
    }
  }

  async function syncMessagesStatusToDb(
    messageIds: string[],
    status: SupportChatMessageStatus,
    timestampIso: string
  ) {
    if (!supabaseChatTablesAvailable || messageIds.length === 0) return;
    const inList = messageIds.map((id) => `"${id.replace(/"/g, '')}"`).join(',');
    const patch: Record<string, string> = { delivery_status: status };
    if (status === 'delivered') patch.delivered_at = timestampIso;
    if (status === 'read') patch.read_at = timestampIso;
    await sbFetch(`support_chat_messages?id=in.(${encodeURIComponent(inList)})`, {
      method: 'PATCH',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify(patch),
    });
  }

  async function syncStudentPresenceToDb(studentId: string, isOnline: boolean, lastSeenAt: string) {
    const sbUrl = getSupabaseUrl();
    const sbKey = getSupabaseKey();
    // Best-effort update on public.students if columns exist
    if (sbUrl && sbKey) {
      fetch(`${sbUrl}/rest/v1/students?id=eq.${encodeURIComponent(studentId)}`, {
        method: 'PATCH',
        headers: { ...sbHeaders(), Prefer: 'return=minimal' },
        body: JSON.stringify({ is_online: isOnline, last_seen_at: lastSeenAt }),
      }).catch(() => {});
    }

    const active = getStudentActiveSession(studentId);
    if (active && supabaseChatTablesAvailable) {
      await sbFetch(`support_chat_sessions?id=eq.${encodeURIComponent(active.id)}`, {
        method: 'PATCH',
        headers: { Prefer: 'return=minimal' },
        body: JSON.stringify({
          student_is_online: isOnline,
          student_last_seen_at: lastSeenAt,
        }),
      });
    }
  }

  async function persistFeedbackToDb(fb: SupportChatFeedback) {
    if (supabaseChatTablesAvailable) {
      const res = await sbFetch('support_chat_feedback', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify({
          id: fb.id,
          session_id: fb.sessionId,
          student_id: fb.studentId,
          student_name: fb.studentName,
          student_username: fb.studentUsername,
          student_package_tier: fb.studentPackageTier,
          rating: fb.rating,
          feedback_text: fb.feedbackText || null,
          skipped: fb.skipped,
          created_at: fb.createdAt,
        }),
      });
      if (res && res.ok) return;
    }

    const sbUrl = getSupabaseUrl();
    const sbKey = getSupabaseKey();
    if (!sbUrl || !sbKey) return;

    // Also mirror safely in notification_ads fallback until support_chat_feedback SQL is executed
    await fetch(`${sbUrl}/rest/v1/notification_ads`, {
      method: 'POST',
      headers: { ...sbHeaders(), Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify({
        id: `chatfb_${fb.id}`,
        title: fb.studentName,
        message: JSON.stringify(fb),
        target_placement: 'dashboard',
        type: 'info',
        is_active: false,
      }),
    }).catch(() => {});
  }

  async function hydrateFromDatabase() {
    try {
      // Load active sessions if dedicated tables exist
      const sessRes = await sbFetch(
        'support_chat_sessions?select=*&status=eq.active&order=started_at.desc'
      );
      if (sessRes && sessRes.ok) {
        const rows = (await sessRes.json()) as Array<Record<string, unknown>>;
        for (const row of rows) {
          const sess: SupportChatSession = {
            id: String(row.id),
            studentId: String(row.student_id),
            studentName: String(row.student_name),
            studentUsername: String(row.student_username || ''),
            studentEmail: row.student_email ? String(row.student_email) : undefined,
            studentWhatsapp: row.student_whatsapp ? String(row.student_whatsapp) : undefined,
            studentPackageTier: (String(row.student_package_tier || 'silver') as PackageTier),
            hasVideoPackageAccess: Boolean(row.has_video_package),
            status: 'active',
            startedAt: String(row.started_at),
            studentOnline: false,
            studentLastSeenAt: String(row.student_last_seen_at || row.started_at),
            adminOnline: adminSockets.size > 0,
            adminLastSeenAt: String(row.admin_last_seen_at || adminPresence.lastSeenAt),
            unreadForAdmin: Number(row.unread_for_admin || 0),
            unreadForStudent: Number(row.unread_for_student || 0),
            lastMessageText: row.last_message_text ? String(row.last_message_text) : undefined,
            lastMessageAt: row.last_message_at ? String(row.last_message_at) : undefined,
          };
          activeSessions.set(sess.id, sess);
          studentsPresence.set(sess.studentId, {
            isOnline: false,
            lastSeenAt: sess.studentLastSeenAt,
          });
        }

        const msgRes = await sbFetch(
          'support_chat_messages?select=*&order=created_at.asc'
        );
        if (msgRes && msgRes.ok) {
          const msgRows = (await msgRes.json()) as Array<Record<string, unknown>>;
          for (const m of msgRows) {
            const sid = String(m.session_id);
            if (!activeSessions.has(sid)) continue;
            const list = sessionMessages.get(sid) || [];
            let parsedText = String(m.message || '');
            let attName = m.attachment_name ? String(m.attachment_name) : undefined;
            let attType = m.attachment_type ? String(m.attachment_type) : undefined;
            let attData = m.attachment_data ? String(m.attachment_data) : undefined;
            if (!attData && parsedText.startsWith('__EPS_ATT__')) {
              try {
                const packed = JSON.parse(parsedText.slice('__EPS_ATT__'.length));
                parsedText = String(packed.t || '');
                attName = packed.n ? String(packed.n) : undefined;
                attType = packed.y ? String(packed.y) : undefined;
                attData = packed.d ? String(packed.d) : undefined;
              } catch {}
            }
            list.push({
              id: String(m.id),
              sessionId: sid,
              senderRole: m.sender_role === 'admin' ? 'admin' : 'student',
              senderId: String(m.sender_id),
              senderName: String(m.sender_name),
              message: parsedText,
              attachmentName: attName,
              attachmentType: attType,
              attachmentData: attData,
              status: (String(m.delivery_status || 'sent') as SupportChatMessageStatus),
              createdAt: String(m.created_at),
              deliveredAt: m.delivered_at ? String(m.delivered_at) : undefined,
              readAt: m.read_at ? String(m.read_at) : undefined,
            });
            sessionMessages.set(sid, list);
          }
        }
      }

      // Hydrate feedback from dedicated table + notification_ads fallback
      const fbSeen = new Set<string>();
      const fbRes = await sbFetch(
        'support_chat_feedback?select=*&order=created_at.desc&limit=100'
      );
      if (fbRes && fbRes.ok) {
        const fbRows = (await fbRes.json()) as Array<Record<string, unknown>>;
        for (const f of fbRows) {
          const item: SupportChatFeedback = {
            id: String(f.id),
            sessionId: String(f.session_id),
            studentId: String(f.student_id),
            studentName: String(f.student_name),
            studentUsername: String(f.student_username || ''),
            studentPackageTier: (String(f.student_package_tier || 'silver') as PackageTier),
            rating: typeof f.rating === 'number' ? f.rating : null,
            feedbackText: f.feedback_text ? String(f.feedback_text) : undefined,
            skipped: Boolean(f.skipped),
            createdAt: String(f.created_at),
          };
          feedbackList.push(item);
          fbSeen.add(item.id);
        }
      }

      const sbUrl = getSupabaseUrl();
      const sbKey = getSupabaseKey();
      const fallbackFbRes =
        sbUrl && sbKey
          ? await fetch(
              `${sbUrl}/rest/v1/notification_ads?select=id,message&id=like.chatfb_*&limit=100`,
              { headers: sbHeaders() }
            ).catch(() => null)
          : null;
      if (fallbackFbRes && fallbackFbRes.ok) {
        const rows = (await fallbackFbRes.json()) as Array<{ id: string; message: string }>;
        for (const r of rows) {
          try {
            const parsed = JSON.parse(r.message) as SupportChatFeedback;
            if (parsed?.id && !fbSeen.has(parsed.id)) {
              feedbackList.push(parsed);
              fbSeen.add(parsed.id);
            }
          } catch {
            // Ignore malformed fallback rows
          }
        }
      }
      feedbackList.sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    } catch {
      // Ignore startup hydrate errors silently
    }
  }

  void hydrateFromDatabase();

  async function openOrCreateStudentSession(student: VerifiedStudentRecord): Promise<SupportChatSession> {
    const existing = getStudentActiveSession(student.id);
    if (existing) {
      return existing;
    }

    const nowIso = new Date().toISOString();
    const online = isStudentOnline(student.id);
    studentsPresence.set(student.id, { isOnline: online, lastSeenAt: nowIso });
    awaitingFeedbackByStudent.delete(student.id);

    const newSession: SupportChatSession = {
      id: `chat_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      studentId: student.id,
      studentName: student.name,
      studentUsername: student.username,
      studentEmail: student.email || undefined,
      studentWhatsapp: student.whatsapp || undefined,
      studentPackageTier: student.packageTier,
      hasVideoPackageAccess: student.hasVideoPackageAccess,
      status: 'active',
      startedAt: nowIso,
      studentOnline: online,
      studentLastSeenAt: nowIso,
      adminOnline: adminSockets.size > 0,
      adminLastSeenAt: adminPresence.lastSeenAt,
      unreadForAdmin: 0,
      unreadForStudent: 0,
    };

    activeSessions.set(newSession.id, newSession);
    sessionMessages.set(newSession.id, []);
    await syncSessionUpsertToDb(newSession);

    broadcastToStudent(student.id, {
      type: 'session:updated',
      session: newSession,
    });
    broadcastToAdmins({
      type: 'session:updated',
      session: newSession,
    });
    return newSession;
  }

  async function handleSendMessage(params: {
    sessionId: string;
    senderRole: 'student' | 'admin';
    senderId: string;
    senderName: string;
    rawMessage: string;
    attachmentName?: string;
    attachmentType?: string;
    attachmentData?: string;
  }): Promise<SupportChatMessage | null> {
    const sess = activeSessions.get(params.sessionId);
    if (!sess || sess.status !== 'active') return null;

    if (params.senderRole === 'student' && sess.studentId !== params.senderId) {
      return null;
    }

    const cleanMessage = params.rawMessage.trim().slice(0, 2000);
    const isDataUri =
      typeof params.attachmentData === 'string' &&
      params.attachmentData.startsWith('data:') &&
      params.attachmentData.length <= 6_000_000;
    const sbUrl = getSupabaseUrl();
    const isStorageUrl =
      Boolean(sbUrl) &&
      typeof params.attachmentData === 'string' &&
      params.attachmentData.startsWith(`${sbUrl}/storage/v1/object/public/${STORAGE_BUCKET}/`);
    const hasAttachment = isDataUri || isStorageUrl;
    if (!cleanMessage && !hasAttachment) return null;

    const msgId = `cmsg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const attachmentName = hasAttachment
      ? String(params.attachmentName || 'attachment').slice(0, 180)
      : undefined;
    const attachmentType = hasAttachment
      ? String(params.attachmentType || 'application/octet-stream').slice(0, 100)
      : undefined;

    let attachmentData: string | undefined = isStorageUrl ? params.attachmentData : undefined;
    if (isDataUri && params.attachmentData) {
      const uploadedUrl = await uploadChatAttachmentToStorage({
        sessionId: sess.id,
        msgId,
        attachmentName: attachmentName || 'attachment',
        attachmentType: attachmentType || 'application/octet-stream',
        dataUrl: params.attachmentData,
      });
      attachmentData = uploadedUrl || params.attachmentData;
    }

    const nowIso = new Date().toISOString();
    const recipientOnline =
      params.senderRole === 'student'
        ? adminSockets.size > 0
        : isStudentOnline(sess.studentId);

    const msg: SupportChatMessage = {
      id: msgId,
      sessionId: sess.id,
      senderRole: params.senderRole,
      senderId: params.senderId,
      senderName: params.senderName,
      message: cleanMessage || (attachmentName ? `📎 ${attachmentName}` : ''),
      attachmentName,
      attachmentType,
      attachmentData,
      status: recipientOnline ? 'delivered' : 'sent',
      createdAt: nowIso,
      deliveredAt: recipientOnline ? nowIso : undefined,
    };

    const existingList = sessionMessages.get(sess.id) || [];
    if (!existingList.some((m) => m.id === msg.id)) {
      existingList.push(msg);
      sessionMessages.set(sess.id, existingList);
    }

    sess.lastMessageText = cleanMessage || (attachmentName ? `📎 ${attachmentName}` : 'Attachment');
    sess.lastMessageAt = nowIso;
    if (params.senderRole === 'student') {
      sess.unreadForAdmin += 1;
      sess.studentOnline = isStudentOnline(sess.studentId);
      sess.studentLastSeenAt = nowIso;
    } else {
      sess.unreadForStudent += 1;
      sess.adminOnline = adminSockets.size > 0;
      sess.adminLastSeenAt = nowIso;
    }

    await syncSessionUpsertToDb(sess);
    await syncMessageInsertToDb(msg);

    const payload = {
      type: 'message:new',
      sessionId: sess.id,
      message: msg,
      session: sess,
      notifyPriority:
        params.senderRole === 'student' && sess.studentPackageTier === 'premium',
    };

    broadcastToStudent(sess.studentId, payload);
    broadcastToAdmins(payload);
    return msg;
  }

  async function handleMarkRead(sessionId: string, readerRole: 'student' | 'admin') {
    const sess = activeSessions.get(sessionId);
    if (!sess || sess.status !== 'active') return;

    const list = sessionMessages.get(sessionId) || [];
    const nowIso = new Date().toISOString();
    const updatedIds: string[] = [];

    for (const m of list) {
      if (m.senderRole !== readerRole && m.status !== 'read') {
        m.status = 'read';
        m.deliveredAt = m.deliveredAt || nowIso;
        m.readAt = nowIso;
        updatedIds.push(m.id);
      }
    }

    let changedUnread = false;
    if (readerRole === 'admin' && sess.unreadForAdmin > 0) {
      sess.unreadForAdmin = 0;
      changedUnread = true;
    } else if (readerRole === 'student' && sess.unreadForStudent > 0) {
      sess.unreadForStudent = 0;
      changedUnread = true;
    }

    if (updatedIds.length > 0 || changedUnread) {
      void syncMessagesStatusToDb(updatedIds, 'read', nowIso);
      void syncSessionUpsertToDb(sess);

      const readPayload = {
        type: 'messages:read',
        sessionId,
        readerRole,
        messageIds: updatedIds,
        readAt: nowIso,
        session: sess,
      };
      broadcastToStudent(sess.studentId, readPayload);
      broadcastToAdmins(readPayload);
    }
  }

  async function handleEndSession(sessionId: string, endedBy: 'admin' | 'student' = 'admin') {
    const sess = activeSessions.get(sessionId);
    if (!sess) return false;

    const nowIso = new Date().toISOString();
    sess.status = 'ended';
    sess.endedAt = nowIso;
    sess.endedBy = endedBy;
    sess.unreadForAdmin = 0;
    sess.unreadForStudent = 0;
    sess.lastMessageText = undefined;

    // Collect all attachment Storage URLs from memory & DB before deleting
    const attachmentUrlsToDelete: string[] = [];
    for (const m of sessionMessages.get(sessionId) || []) {
      if (m.attachmentData) attachmentUrlsToDelete.push(m.attachmentData);
    }

    if (supabaseChatTablesAvailable) {
      try {
        const dbMsgsRes = await sbFetch(
          `support_chat_messages?select=attachment_data,message&session_id=eq.${encodeURIComponent(sessionId)}`
        );
        if (dbMsgsRes && dbMsgsRes.ok) {
          const rows = (await dbMsgsRes.json()) as Array<{
            attachment_data?: string | null;
            message?: string | null;
          }>;
          for (const r of rows) {
            if (r.attachment_data) attachmentUrlsToDelete.push(r.attachment_data);
            if (r.message && r.message.startsWith('__EPS_ATT__')) {
              try {
                const packed = JSON.parse(r.message.slice('__EPS_ATT__'.length));
                if (packed?.d) attachmentUrlsToDelete.push(String(packed.d));
              } catch {}
            }
          }
        }
      } catch {}
    }

    // 1. Delete chat history from server memory immediately
    sessionMessages.delete(sessionId);
    activeSessions.delete(sessionId);

    // Clear any active typing timers for this session
    for (const key of [`${sessionId}:student`, `${sessionId}:admin`]) {
      const t = typingTimers.get(key);
      if (t) {
        clearTimeout(t);
        typingTimers.delete(key);
      }
    }

    // 2. Delete uploaded PDF / Screenshot files from Supabase Storage Bucket
    await deleteChatAttachmentsFromStorage(sessionId, attachmentUrlsToDelete);

    // 3. Delete chat messages from Supabase DB + mark session ended (also triggers PostgreSQL auto-delete trigger)
    if (supabaseChatTablesAvailable) {
      await sbFetch(`support_chat_messages?session_id=eq.${encodeURIComponent(sessionId)}`, {
        method: 'DELETE',
        headers: { Prefer: 'return=minimal' },
      });
      await sbFetch(`support_chat_sessions?id=eq.${encodeURIComponent(sessionId)}`, {
        method: 'PATCH',
        headers: { Prefer: 'return=minimal' },
        body: JSON.stringify({
          status: 'ended',
          ended_at: nowIso,
          ended_by: endedBy,
          unread_for_admin: 0,
          unread_for_student: 0,
          last_message_text: null,
        }),
      });
    }

    // 3. Queue post-session rating/feedback prompt for student (cleared once submitted or skipped)
    awaitingFeedbackByStudent.set(sess.studentId, { ...sess });

    const endPayload = {
      type: 'session:ended',
      sessionId,
      studentId: sess.studentId,
      endedAt: nowIso,
      endedBy,
      session: sess,
    };
    broadcastToStudent(sess.studentId, endPayload);
    broadcastToAdmins(endPayload);
    return true;
  }

  async function handleSubmitFeedback(params: {
    sessionId: string;
    studentId: string;
    rating: number | null;
    feedbackText?: string;
    skipped: boolean;
  }): Promise<SupportChatFeedback | null> {
    const pendingSession = awaitingFeedbackByStudent.get(params.studentId);
    const verified = await verifyPaidStudent(params.studentId);
    if (!pendingSession && !verified) return null;

    const normalizedRating =
      !params.skipped && typeof params.rating === 'number'
        ? Math.min(5, Math.max(1, Math.round(params.rating)))
        : null;

    const fb: SupportChatFeedback = {
      id: `fb_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      sessionId: params.sessionId || pendingSession?.id || `chat_${Date.now()}`,
      studentId: params.studentId,
      studentName: pendingSession?.studentName || verified?.name || 'සිසුවා',
      studentUsername: pendingSession?.studentUsername || verified?.username || params.studentId,
      studentPackageTier:
        pendingSession?.studentPackageTier || verified?.packageTier || 'silver',
      rating: normalizedRating,
      feedbackText:
        !params.skipped && params.feedbackText ? params.feedbackText.trim().slice(0, 1000) : undefined,
      skipped: Boolean(params.skipped),
      createdAt: new Date().toISOString(),
    };

    awaitingFeedbackByStudent.delete(params.studentId);
    if (!fb.skipped || fb.rating !== null || fb.feedbackText) {
      feedbackList.unshift(fb);
    } else {
      feedbackList.unshift(fb);
    }

    void persistFeedbackToDb(fb);

    broadcastToAdmins({
      type: 'feedback:new',
      feedback: fb,
    });
    broadcastToStudent(params.studentId, {
      type: 'feedback:ack',
      sessionId: fb.sessionId,
      skipped: fb.skipped,
    });

    return fb;
  }

  function handleTypingEvent(sessionId: string, role: 'student' | 'admin', isTyping: boolean) {
    const sess = activeSessions.get(sessionId);
    if (!sess || sess.status !== 'active') return;

    const timerKey = `${sessionId}:${role}`;
    const prevTimer = typingTimers.get(timerKey);
    if (prevTimer) {
      clearTimeout(prevTimer);
      typingTimers.delete(timerKey);
    }

    const payload = {
      type: 'typing:update',
      sessionId,
      role,
      studentId: sess.studentId,
      isTyping,
    };

    if (role === 'student') {
      broadcastToAdmins(payload);
    } else {
      broadcastToStudent(sess.studentId, payload);
    }

    if (isTyping) {
      const timeout = setTimeout(() => {
        typingTimers.delete(timerKey);
        const stopPayload = {
          type: 'typing:update',
          sessionId,
          role,
          studentId: sess.studentId,
          isTyping: false,
        };
        if (role === 'student') broadcastToAdmins(stopPayload);
        else broadcastToStudent(sess.studentId, stopPayload);
      }, 3200);
      typingTimers.set(timerKey, timeout);
    }
  }

  function markPendingDeliveredForStudent(studentId: string) {
    const active = getStudentActiveSession(studentId);
    if (!active) return;
    const list = sessionMessages.get(active.id) || [];
    const nowIso = new Date().toISOString();
    const updatedIds: string[] = [];
    for (const m of list) {
      if (m.senderRole === 'admin' && m.status === 'sent') {
        m.status = 'delivered';
        m.deliveredAt = nowIso;
        updatedIds.push(m.id);
      }
    }
    if (updatedIds.length > 0) {
      void syncMessagesStatusToDb(updatedIds, 'delivered', nowIso);
      broadcastToAdmins({
        type: 'messages:delivered',
        sessionId: active.id,
        messageIds: updatedIds,
        deliveredAt: nowIso,
      });
    }
  }

  function markPendingDeliveredForAdmin() {
    const nowIso = new Date().toISOString();
    for (const sess of activeSessions.values()) {
      const list = sessionMessages.get(sess.id) || [];
      const updatedIds: string[] = [];
      for (const m of list) {
        if (m.senderRole === 'student' && m.status === 'sent') {
          m.status = 'delivered';
          m.deliveredAt = nowIso;
          updatedIds.push(m.id);
        }
      }
      if (updatedIds.length > 0) {
        void syncMessagesStatusToDb(updatedIds, 'delivered', nowIso);
        broadcastToStudent(sess.studentId, {
          type: 'messages:delivered',
          sessionId: sess.id,
          messageIds: updatedIds,
          deliveredAt: nowIso,
        });
      }
    }
  }

  // ==================== WEBSOCKET SERVER (/ws/support-chat) ====================
  const wss = new WebSocketServer({ noServer: true, maxPayload: 8 * 1024 * 1024 });

  httpServer.on('upgrade', async (req: IncomingMessage, socket, head) => {
    try {
      const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
      if (reqUrl.pathname !== '/ws/support-chat') {
        return;
      }

      const roleParam = reqUrl.searchParams.get('role');
      const studentId = (reqUrl.searchParams.get('studentId') || '').trim();
      const adminId = (reqUrl.searchParams.get('adminId') || '').trim();

      if (roleParam === 'student') {
        const verified = await verifyPaidStudent(studentId);
        if (!verified || !verified.isPaidEligible) {
          socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
          socket.destroy();
          return;
        }
      } else if (roleParam === 'admin') {
        if (!adminId || adminId.startsWith('user_student')) {
          socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
          socket.destroy();
          return;
        }
      } else {
        socket.write('HTTP/1.1 400 Bad Request\r\n\r\n');
        socket.destroy();
        return;
      }

      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit('connection', ws, req, roleParam, studentId);
      });
    } catch {
      socket.destroy();
    }
  });

  wss.on(
    'connection',
    (
      ws: WebSocket,
      _req: IncomingMessage,
      role: 'student' | 'admin',
      studentId: string
    ) => {
      const nowIso = new Date().toISOString();
      socketMeta.set(ws, { role, studentId: role === 'student' ? studentId : undefined });

      if (role === 'student') {
        let set = studentSockets.get(studentId);
        const wasOffline = !set || set.size === 0;
        if (!set) {
          set = new Set();
          studentSockets.set(studentId, set);
        }
        set.add(ws);

        studentsPresence.set(studentId, { isOnline: true, lastSeenAt: nowIso });
        const activeSess = getStudentActiveSession(studentId);
        if (activeSess) {
          activeSess.studentOnline = true;
          activeSess.studentLastSeenAt = nowIso;
          activeSess.adminOnline = adminSockets.size > 0;
          activeSess.adminLastSeenAt = adminPresence.lastSeenAt;
        }

        if (wasOffline) {
          void syncStudentPresenceToDb(studentId, true, nowIso);
          markPendingDeliveredForStudent(studentId);
          broadcastToAdmins({
            type: 'presence:update',
            targetRole: 'student',
            studentId,
            isOnline: true,
            lastSeenAt: nowIso,
            sessionId: activeSess?.id,
          });
        }

        const pendingFbSession = awaitingFeedbackByStudent.get(studentId) || null;
        sendJson(ws, {
          type: 'init:student',
          session: activeSess || null,
          messages: activeSess ? sessionMessages.get(activeSess.id) || [] : [],
          awaitingFeedbackSession: pendingFbSession,
          adminPresence,
        });
      } else {
        const wasOffline = adminSockets.size === 0;
        adminSockets.add(ws);
        adminPresence.isOnline = true;
        adminPresence.lastSeenAt = nowIso;

        for (const sess of activeSessions.values()) {
          sess.adminOnline = true;
          sess.adminLastSeenAt = nowIso;
        }

        if (wasOffline) {
          markPendingDeliveredForAdmin();
          for (const sid of studentSockets.keys()) {
            broadcastToStudent(sid, {
              type: 'presence:update',
              targetRole: 'admin',
              isOnline: true,
              lastSeenAt: nowIso,
            });
          }
        }

        const sessionsArray = Array.from(activeSessions.values()).sort(
          (a, b) =>
            new Date(b.lastMessageAt || b.startedAt).getTime() -
            new Date(a.lastMessageAt || a.startedAt).getTime()
        );
        const messagesBySession: Record<string, SupportChatMessage[]> = {};
        for (const sess of sessionsArray) {
          messagesBySession[sess.id] = sessionMessages.get(sess.id) || [];
        }
        const presenceObj: Record<string, PresenceEntry> = {};
        for (const [sid, p] of studentsPresence.entries()) {
          presenceObj[sid] = p;
        }

        sendJson(ws, {
          type: 'init:admin',
          sessions: sessionsArray,
          messagesBySession,
          feedbackList: feedbackList.slice(0, 100),
          studentsPresence: presenceObj,
        });
      }

      ws.on('message', async (raw) => {
        try {
          const data = JSON.parse(raw.toString()) as Record<string, unknown>;
          const meta = socketMeta.get(ws);
          if (!meta) return;

          if (data.type === 'ping') {
            const tNow = new Date().toISOString();
            if (meta.role === 'student' && meta.studentId) {
              studentsPresence.set(meta.studentId, { isOnline: true, lastSeenAt: tNow });
              const activeSess = getStudentActiveSession(meta.studentId);
              if (activeSess) {
                activeSess.studentOnline = true;
                activeSess.studentLastSeenAt = tNow;
              }
            } else if (meta.role === 'admin') {
              adminPresence.isOnline = true;
              adminPresence.lastSeenAt = tNow;
            }
            sendJson(ws, { type: 'pong', ts: tNow });
            return;
          }

          if (data.type === 'session:open' && meta.role === 'student' && meta.studentId) {
            const verified = await verifyPaidStudent(meta.studentId);
            if (!verified || !verified.isPaidEligible) {
              sendJson(ws, {
                type: 'error',
                message: 'Live Support ලබාගත හැක්කේ සක්‍රිය Paid Package ඇති සිසුන්ට පමණි.',
              });
              return;
            }
            const sess = await openOrCreateStudentSession(verified);
            sendJson(ws, {
              type: 'session:opened',
              session: sess,
              messages: sessionMessages.get(sess.id) || [],
              adminPresence,
            });
            return;
          }

          if (data.type === 'message:send') {
            const sessionId = String(data.sessionId || '');
            const text = String(data.message || '');
            const attachmentName =
              typeof data.attachmentName === 'string' ? data.attachmentName : undefined;
            const attachmentType =
              typeof data.attachmentType === 'string' ? data.attachmentType : undefined;
            const attachmentData =
              typeof data.attachmentData === 'string' ? data.attachmentData : undefined;
            if (meta.role === 'student' && meta.studentId) {
              const verified = await verifyPaidStudent(meta.studentId);
              if (!verified || !verified.isPaidEligible) return;
              let targetSess = sessionId ? activeSessions.get(sessionId) : null;
              if (!targetSess) {
                targetSess = await openOrCreateStudentSession(verified);
              }
              await handleSendMessage({
                sessionId: targetSess.id,
                senderRole: 'student',
                senderId: verified.id,
                senderName: verified.name,
                rawMessage: text,
                attachmentName,
                attachmentType,
                attachmentData,
              });
            } else if (meta.role === 'admin') {
              await handleSendMessage({
                sessionId,
                senderRole: 'admin',
                senderId: String(data.senderId || 'admin'),
                senderName: String(data.senderName || 'EPS Sri Lanka Support'),
                rawMessage: text,
                attachmentName,
                attachmentType,
                attachmentData,
              });
            }
            return;
          }

          if (data.type === 'messages:read') {
            const sessionId = String(data.sessionId || '');
            if (sessionId) {
              await handleMarkRead(sessionId, meta.role);
            }
            return;
          }

          if (data.type === 'typing') {
            const sessionId = String(data.sessionId || '');
            const isTyping = Boolean(data.isTyping);
            if (sessionId) {
              handleTypingEvent(sessionId, meta.role, isTyping);
            }
            return;
          }

          if (data.type === 'session:end' && meta.role === 'admin') {
            const sessionId = String(data.sessionId || '');
            if (sessionId) {
              await handleEndSession(sessionId, 'admin');
            }
            return;
          }

          if (data.type === 'feedback:submit' && meta.role === 'student' && meta.studentId) {
            await handleSubmitFeedback({
              sessionId: String(data.sessionId || ''),
              studentId: meta.studentId,
              rating: typeof data.rating === 'number' ? data.rating : null,
              feedbackText:
                typeof data.feedbackText === 'string' ? data.feedbackText : undefined,
              skipped: Boolean(data.skipped),
            });
          }
        } catch {
          // Ignore malformed client WS messages
        }
      });

      ws.on('close', () => {
        const meta = socketMeta.get(ws);
        if (!meta) return;
        const closedAt = new Date().toISOString();

        if (meta.role === 'student' && meta.studentId) {
          const set = studentSockets.get(meta.studentId);
          if (set) {
            set.delete(ws);
            if (set.size === 0) {
              studentSockets.delete(meta.studentId);
              studentsPresence.set(meta.studentId, { isOnline: false, lastSeenAt: closedAt });
              const activeSess = getStudentActiveSession(meta.studentId);
              if (activeSess) {
                activeSess.studentOnline = false;
                activeSess.studentLastSeenAt = closedAt;
              }
              void syncStudentPresenceToDb(meta.studentId, false, closedAt);
              broadcastToAdmins({
                type: 'presence:update',
                targetRole: 'student',
                studentId: meta.studentId,
                isOnline: false,
                lastSeenAt: closedAt,
                sessionId: activeSess?.id,
              });
            }
          }
        } else if (meta.role === 'admin') {
          adminSockets.delete(ws);
          if (adminSockets.size === 0) {
            adminPresence.isOnline = false;
            adminPresence.lastSeenAt = closedAt;
            for (const sess of activeSessions.values()) {
              sess.adminOnline = false;
              sess.adminLastSeenAt = closedAt;
            }
            for (const sid of studentSockets.keys()) {
              broadcastToStudent(sid, {
                type: 'presence:update',
                targetRole: 'admin',
                isOnline: false,
                lastSeenAt: closedAt,
              });
            }
          }
        }
      });
    }
  );

  // ==================== REST ENDPOINTS FOR BOOTSTRAP & MOBILE FALLBACK ====================
  const jsonParser = (req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (req.body && typeof req.body === 'object') return next();
    const chunks: Buffer[] = [];
    let totalBytes = 0;
    const MAX_JSON_BYTES = 7 * 1024 * 1024;
    req.on('data', (chunk: Buffer) => {
      totalBytes += chunk.length;
      if (totalBytes <= MAX_JSON_BYTES) {
        chunks.push(chunk);
      }
    });
    req.on('end', () => {
      if (totalBytes > MAX_JSON_BYTES) {
        res.status(413).json({ ok: false, error: 'Payload too large (max 6MB).' });
        return;
      }
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        req.body = raw ? JSON.parse(raw) : {};
      } catch {
        req.body = {};
      }
      next();
    });
  };

  app.get('/api/chat/student/:studentId', async (req, res) => {
    const studentId = String(req.params.studentId || '').trim();
    const verified = await verifyPaidStudent(studentId);
    if (!verified || !verified.isPaidEligible) {
      res.status(403).json({
        ok: false,
        error: 'Live Support available only for active paid package students.',
      });
      return;
    }
    const active = getStudentActiveSession(studentId);
    res.json({
      ok: true,
      session: active,
      messages: active ? sessionMessages.get(active.id) || [] : [],
      awaitingFeedbackSession: awaitingFeedbackByStudent.get(studentId) || null,
      adminPresence,
    });
  });

  app.post('/api/chat/session/open', jsonParser, async (req, res) => {
    const studentId = String(req.body?.studentId || '').trim();
    const verified = await verifyPaidStudent(studentId);
    if (!verified || !verified.isPaidEligible) {
      res.status(403).json({
        ok: false,
        error: 'Live Support available only for active paid package students.',
      });
      return;
    }
    const session = await openOrCreateStudentSession(verified);
    res.json({
      ok: true,
      session,
      messages: sessionMessages.get(session.id) || [],
      adminPresence,
    });
  });

  app.post('/api/chat/message/send', jsonParser, async (req, res) => {
    const senderRole = req.body?.senderRole === 'admin' ? 'admin' : 'student';
    const sessionId = String(req.body?.sessionId || '').trim();
    const rawMessage = String(req.body?.message || '');
    const attachmentName =
      typeof req.body?.attachmentName === 'string' ? req.body.attachmentName : undefined;
    const attachmentType =
      typeof req.body?.attachmentType === 'string' ? req.body.attachmentType : undefined;
    const attachmentData =
      typeof req.body?.attachmentData === 'string' ? req.body.attachmentData : undefined;

    if (senderRole === 'student') {
      const studentId = String(req.body?.studentId || '').trim();
      const verified = await verifyPaidStudent(studentId);
      if (!verified || !verified.isPaidEligible) {
        res.status(403).json({ ok: false, error: 'Paid or Video package required.' });
        return;
      }
      let targetSess = sessionId ? activeSessions.get(sessionId) : null;
      if (!targetSess) {
        targetSess = await openOrCreateStudentSession(verified);
      }
      const msg = await handleSendMessage({
        sessionId: targetSess.id,
        senderRole: 'student',
        senderId: verified.id,
        senderName: verified.name,
        rawMessage,
        attachmentName,
        attachmentType,
        attachmentData,
      });
      res.json({ ok: Boolean(msg), session: targetSess, message: msg });
      return;
    }

    const adminHeader = String(req.headers['x-admin-id'] || req.body?.senderId || '').trim();
    if (!adminHeader || adminHeader.startsWith('user_student')) {
      res.status(403).json({ ok: false, error: 'Admin authorization required.' });
      return;
    }
    const msg = await handleSendMessage({
      sessionId,
      senderRole: 'admin',
      senderId: adminHeader,
      senderName: String(req.body?.senderName || 'EPS Sri Lanka Support'),
      rawMessage,
      attachmentName,
      attachmentType,
      attachmentData,
    });
    res.json({ ok: Boolean(msg), message: msg });
  });

  app.post('/api/chat/session/:sessionId/read', jsonParser, async (req, res) => {
    const sessionId = String(req.params.sessionId || '').trim();
    const readerRole = req.body?.readerRole === 'admin' ? 'admin' : 'student';
    if (sessionId) {
      await handleMarkRead(sessionId, readerRole);
    }
    res.json({ ok: true });
  });

  app.get('/api/chat/admin/bootstrap', (req, res) => {
    const adminHeader = String(req.headers['x-admin-id'] || '').trim();
    if (!adminHeader || adminHeader.startsWith('user_student')) {
      res.status(403).json({ ok: false, error: 'Admin authorization required.' });
      return;
    }
    const sessions = Array.from(activeSessions.values()).sort(
      (a, b) =>
        new Date(b.lastMessageAt || b.startedAt).getTime() -
        new Date(a.lastMessageAt || a.startedAt).getTime()
    );
    const messagesBySession: Record<string, SupportChatMessage[]> = {};
    for (const s of sessions) {
      messagesBySession[s.id] = sessionMessages.get(s.id) || [];
    }
    const presenceObj: Record<string, PresenceEntry> = {};
    for (const [sid, p] of studentsPresence.entries()) {
      presenceObj[sid] = p;
    }
    res.json({
      ok: true,
      sessions,
      messagesBySession,
      feedbackList: feedbackList.slice(0, 100),
      studentsPresence: presenceObj,
      adminPresence,
    });
  });

  app.post('/api/chat/session/:sessionId/end', async (req, res) => {
    const adminHeader = String(req.headers['x-admin-id'] || '').trim();
    if (!adminHeader || adminHeader.startsWith('user_student')) {
      res.status(403).json({ ok: false, error: 'Admin authorization required.' });
      return;
    }
    const sessionId = String(req.params.sessionId || '').trim();
    const ended = await handleEndSession(sessionId, 'admin');
    res.json({ ok: ended });
  });

  app.post('/api/chat/feedback', jsonParser, async (req, res) => {
    const fb = await handleSubmitFeedback({
      sessionId: String(req.body?.sessionId || ''),
      studentId: String(req.body?.studentId || '').trim(),
      rating: typeof req.body?.rating === 'number' ? req.body.rating : null,
      feedbackText:
        typeof req.body?.feedbackText === 'string' ? req.body.feedbackText : undefined,
      skipped: Boolean(req.body?.skipped),
    });
    if (!fb) {
      res.status(400).json({ ok: false });
      return;
    }
    res.json({ ok: true, feedback: fb });
  });
}
