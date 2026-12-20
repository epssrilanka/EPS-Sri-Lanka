import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Eye,
  FileText,
  GraduationCap,
  HelpCircle,
  History,
  Loader2,
  Mail,
  MessageCircle,
  Paperclip,
  Plus,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
  Video,
  X,
  XCircle,
} from 'lucide-react';
import { callGateway } from '../utils/gatewayClient';
import {
  DEFAULT_EMAIL_REPLY_TO,
  PUBLISHER_OUTREACH_EMAIL_SUBJECT,
  PUBLISHER_PROPOSAL_PDF_FILENAME,
  PUBLISHER_PROPOSAL_PDF_PATH,
  PUBLISHER_PROPOSAL_PDF_URL,
  buildPublisherOutreachEmailBody,
  buildPublisherOutreachWhatsAppMessage,
  fetchProposalPdfAsBase64,
} from '../data/publisherOutreachTemplates';

interface EmailConfigStatus {
  configured: boolean;
  fromEmail: string;
  fromName: string;
  replyTo: string;
  missingVars: string[];
}

interface StudentRecipient {
  id: string;
  name: string;
  email: string;
  tier: string;
  isActive: boolean;
  source: 'db';
}

interface LecturerRecipient {
  id: string;
  name: string;
  email: string;
  status: string;
  subject?: string;
}

interface CreatorRecipient {
  id: string;
  name: string;
  email: string;
  status: string;
  promoCode?: string;
}

interface CustomContact {
  id: string;
  email: string;
  name: string;
  group: 'student' | 'custom';
  addedAt: string;
}

interface EmailCampaignLog {
  id: string;
  subject: string;
  fromEmail: string;
  replyTo?: string;
  audienceSummary: string;
  totalCount: number;
  sentCount: number;
  failedCount: number;
  errors: Array<{ email: string; error: string }>;
  createdAt: string;
  updatedAt: string;
}

type AudienceTab = 'all' | 'students' | 'lecturers' | 'creators' | 'custom';
type StudentSubFilter = 'all' | 'free' | 'silver' | 'gold' | 'premium' | 'pending' | 'custom';

interface UnifiedRecipient {
  key: string;
  email: string;
  name: string;
  category: 'students' | 'lecturers' | 'creators' | 'custom';
  badge: string;
  badgeTone: string;
  customId?: string;
  tier?: string;
  isActive?: boolean;
  isCustom?: boolean;
}

interface SendResultItem {
  email: string;
  ok: boolean;
  error?: string;
  messageId?: string;
}

const EMAIL_RE = /^[^\s@<>(),;:"'\\]+@[^\s@<>(),;:"'\\]+\.[^\s@<>(),;:"'\\]{2,}$/;
const BATCH_SIZE = 5;

const QUICK_TEMPLATES: Array<{ label: string; subject: string; message: string }> = [
  {
    label: 'සාමාන්‍ය නිවේදනයක්',
    subject: 'EPS Sri Lanka - වැදගත් නිවේදනයයි',
    message:
      'හිතවත් {{name}},\n\nEPS Sri Lanka වෙබ් අඩවියේ නවතම යාවත්කාලීන කිරීමක් පිළිබඳව ඔබව දැනුවත් කිරීමට කැමැත්තෙමු.\n\nවැඩි විස්තර සඳහා https://epssrilanka.lk වෙත පිවිසෙන්න.\n\nස්තුතියි,\nEPS Sri Lanka කණ්ඩායම',
  },
  {
    label: 'විභාග / UBT දැනුම්දීම',
    subject: 'EPS-TOPIK විභාග & නව UBT ප්‍රශ්න පත්‍ර දැනුම්දීම',
    message:
      'හිතවත් {{name}},\n\nEPS-TOPIK විභාගයට සූදානම් වන ඔබ සඳහා නව UBT ආදර්ශ ප්‍රශ්න පත්‍ර සහ පාඩම් සම්පත් දැන් EPS Sri Lanka හි යාවත්කාලීන කර ඇත.\n\nඅදම ඔබගේ ඩෑෂ්බෝඩ් එකට පිවිස පුහුණු වන්න: https://epssrilanka.lk\n\nසුබ පැතුම්,\nEPS Sri Lanka',
  },
  {
    label: 'පැකේජ යාවත්කාලීන',
    subject: 'EPS Sri Lanka - ඔබගේ පැකේජය පිළිබඳ දැනුම්දීම',
    message:
      'හිතවත් {{name}},\n\nඔබගේ EPS Sri Lanka පැකේජයේ කාලසීමාව සහ අලුත් කරගැනීමේ විස්තර පරීක්ෂා කර බැලීමට ඔබගේ ගිණුමට ලොග් වන්න.\n\nඋපකාර අවශ්‍ය නම් අපගේ වෙබ් අඩවියේ සහය සේවාව හා සම්බන්ධ වන්න: https://epssrilanka.lk\n\nස්තුතියි,\nEPS Sri Lanka',
  },
  {
    label: 'ලෙක්චර / ක්‍රියේටර් දැනුම්දීම',
    subject: 'EPS Sri Lanka Partner Update - නව දැනුම්දීම',
    message:
      'හිතවත් {{name}},\n\nEPS Sri Lanka ගුරු / අන්තර්ගත නිර්මාපක හවුල්කරුවන් සඳහා වන වැදගත් යාවත්කාලීනයක් මෙයින් දැනුම් දෙමු.\n\nකරුණාකර ඔබගේ Dashboard එකට පිවිස නවතම විස්තර පරීක්ෂා කරන්න: https://epssrilanka.lk\n\nස්තුතියි,\nEPS Sri Lanka Admin',
  },
];

function parseBulkEmails(
  rawText: string,
  defaultGroup: 'student' | 'custom'
): Array<{ email: string; name: string; group: 'student' | 'custom' }> {
  const lines = rawText
    .split(/[\r\n;]+/)
    .map((l) => l.trim())
    .filter(Boolean);
  const out: Array<{ email: string; name: string; group: 'student' | 'custom' }> = [];
  const seen = new Set<string>();

  for (const line of lines) {
    // Support "Name <email@domain.com>"
    const angleMatch = line.match(/^([^<]+)<\s*([^>\s]+)\s*>$/);
    if (angleMatch) {
      const name = angleMatch[1].replace(/^["']|["']$/g, '').trim();
      const email = angleMatch[2].trim().toLowerCase();
      if (EMAIL_RE.test(email) && !seen.has(email)) {
        seen.add(email);
        out.push({ email, name, group: defaultGroup });
      }
      continue;
    }

    // Support comma-separated "email, name" or "name, email" or multiple emails on one line
    const parts = line
      .split(',')
      .map((p) => p.trim())
      .filter(Boolean);
    if (parts.length === 2) {
      const firstIsEmail = EMAIL_RE.test(parts[0].toLowerCase());
      const secondIsEmail = EMAIL_RE.test(parts[1].toLowerCase());
      if (firstIsEmail && !secondIsEmail) {
        const email = parts[0].toLowerCase();
        if (!seen.has(email)) {
          seen.add(email);
          out.push({ email, name: parts[1], group: defaultGroup });
        }
        continue;
      }
      if (!firstIsEmail && secondIsEmail) {
        const email = parts[1].toLowerCase();
        if (!seen.has(email)) {
          seen.add(email);
          out.push({ email, name: parts[0], group: defaultGroup });
        }
        continue;
      }
    }

    for (const token of parts) {
      const clean = token.trim().toLowerCase();
      if (EMAIL_RE.test(clean) && !seen.has(clean)) {
        seen.add(clean);
        out.push({ email: clean, name: '', group: defaultGroup });
      }
    }
  }
  return out;
}

export const AdminEmailSection: React.FC = () => {
  const [viewMode, setViewMode] = useState<'compose' | 'history'>('compose');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [showSetupGuide, setShowSetupGuide] = useState(false);

  const [config, setConfig] = useState<EmailConfigStatus>({
    configured: false,
    fromEmail: 'no-reply@epssrilanka.lk',
    fromName: 'EPS Sri Lanka',
    replyTo: '',
    missingVars: [],
  });
  const [students, setStudents] = useState<StudentRecipient[]>([]);
  const [lecturers, setLecturers] = useState<LecturerRecipient[]>([]);
  const [creators, setCreators] = useState<CreatorRecipient[]>([]);
  const [customContacts, setCustomContacts] = useState<CustomContact[]>([]);
  const [logs, setLogs] = useState<EmailCampaignLog[]>([]);

  const [audienceTab, setAudienceTab] = useState<AudienceTab>('students');
  const [studentFilter, setStudentFilter] = useState<StudentSubFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedEmails, setSelectedEmails] = useState<Set<string>>(new Set());

  // Add New Email State
  const [showAddForm, setShowAddForm] = useState(false);
  const [addMode, setAddMode] = useState<'single' | 'bulk'>('single');
  const [newEmail, setNewEmail] = useState('');
  const [newName, setNewName] = useState('');
  const [newGroup, setNewGroup] = useState<'student' | 'custom'>('student');
  const [bulkText, setBulkText] = useState('');
  const [addingContact, setAddingContact] = useState(false);
  const [addFeedback, setAddFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Composer State
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [replyTo, setReplyTo] = useState('');
  const [attachProposalPdf, setAttachProposalPdf] = useState(false);
  const [copiedOutreach, setCopiedOutreach] = useState<'wa' | 'pdf' | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [confirmingSend, setConfirmingSend] = useState(false);

  // Sending Progress State
  const [isSending, setIsSending] = useState(false);
  const [sendProgress, setSendProgress] = useState<{
    total: number;
    processed: number;
    sent: number;
    failed: number;
  }>({ total: 0, processed: 0, sent: 0, failed: 0 });
  const [sendResults, setSendResults] = useState<SendResultItem[]>([]);
  const [sendNotice, setSendNotice] = useState<{ type: 'ok' | 'err' | 'warn'; text: string } | null>(null);
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);
  const cancelSendRef = useRef(false);

  const [verifyingConfig, setVerifyingConfig] = useState(false);
  const [verifyReport, setVerifyReport] = useState<{
    ok: boolean;
    configured: boolean;
    accountIdFormatOk: boolean;
    tokenType: string;
    tokenPrefix: string;
    tokenLength: number;
    tokenCleanedNote: string | null;
    tokenStatus: string;
    tokenActive: boolean;
    summary: string;
    hints: string[];
  } | null>(null);

  const handleVerifyConfig = async () => {
    setVerifyingConfig(true);
    setVerifyReport(null);
    try {
      const res = await callGateway<{
        ok?: boolean;
        configured?: boolean;
        accountIdFormatOk?: boolean;
        tokenType?: string;
        tokenPrefix?: string;
        tokenLength?: number;
        tokenCleanedNote?: string | null;
        tokenStatus?: string;
        tokenActive?: boolean;
        summary?: string;
        hints?: string[];
        error?: string;
      }>('admin_email_verify_config', {});
      setVerifyReport({
        ok: Boolean(res?.ok),
        configured: Boolean(res?.configured),
        accountIdFormatOk: Boolean(res?.accountIdFormatOk),
        tokenType: String(res?.tokenType || 'unknown'),
        tokenPrefix: String(res?.tokenPrefix || 'unknown'),
        tokenLength: Number(res?.tokenLength || 0),
        tokenCleanedNote: typeof res?.tokenCleanedNote === 'string' ? res.tokenCleanedNote : null,
        tokenStatus: String(res?.tokenStatus || 'unknown'),
        tokenActive: Boolean(res?.tokenActive),
        summary: String(res?.summary || res?.error || 'පරීක්ෂාව අසාර්ථකයි.'),
        hints: Array.isArray(res?.hints) ? res.hints : [],
      });
    } catch (err) {
      setVerifyReport({
        ok: false,
        configured: config.configured,
        accountIdFormatOk: false,
        tokenType: 'unknown',
        tokenPrefix: 'unknown',
        tokenLength: 0,
        tokenCleanedNote: null,
        tokenStatus: 'error',
        tokenActive: false,
        summary: err instanceof Error ? err.message : 'Network error verifying token.',
        hints: [],
      });
    } finally {
      setVerifyingConfig(false);
    }
  };

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await callGateway<{
        ok?: boolean;
        error?: string;
        config?: EmailConfigStatus;
        students?: StudentRecipient[];
        lecturers?: LecturerRecipient[];
        creators?: CreatorRecipient[];
        customContacts?: CustomContact[];
        logs?: EmailCampaignLog[];
      }>('admin_email_overview', {});

      if (!res?.ok) {
        setLoadError(res?.error || 'ඊමේල් දත්ත ලබාගැනීමට නොහැකි විය.');
      } else {
        if (res.config) setConfig(res.config);
        setStudents(Array.isArray(res.students) ? res.students : []);
        setLecturers(Array.isArray(res.lecturers) ? res.lecturers : []);
        setCreators(Array.isArray(res.creators) ? res.creators : []);
        setCustomContacts(Array.isArray(res.customContacts) ? res.customContacts : []);
        setLogs(Array.isArray(res.logs) ? res.logs : []);
      }
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Network error loading Email Center.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  // Build unified recipient lists
  const studentUnified = useMemo<UnifiedRecipient[]>(() => {
    const dbItems: UnifiedRecipient[] = students.map((s) => ({
      key: `stu:${s.email}`,
      email: s.email,
      name: s.name || 'Student',
      category: 'students',
      badge: `${s.tier.toUpperCase()}${s.isActive ? '' : ' • Pending'}`,
      badgeTone:
        s.tier === 'premium'
          ? 'bg-amber-100 text-amber-800 border-amber-200'
          : s.tier === 'gold'
            ? 'bg-yellow-100 text-yellow-800 border-yellow-200'
            : s.tier === 'silver'
              ? 'bg-slate-200 text-slate-800 border-slate-300'
              : 'bg-blue-50 text-blue-700 border-blue-200',
      tier: s.tier,
      isActive: s.isActive,
      isCustom: false,
    }));
    const customStu: UnifiedRecipient[] = customContacts
      .filter((c) => c.group === 'student')
      .map((c) => ({
        key: `cstu:${c.email}`,
        email: c.email,
        name: c.name || c.email.split('@')[0],
        category: 'students',
        badge: 'නව / Custom',
        badgeTone: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        customId: c.id,
        isCustom: true,
        isActive: true,
      }));
    const seen = new Set<string>();
    return [...customStu, ...dbItems].filter((item) => {
      if (seen.has(item.email)) return false;
      seen.add(item.email);
      return true;
    });
  }, [students, customContacts]);

  const lecturerUnified = useMemo<UnifiedRecipient[]>(
    () =>
      lecturers.map((l) => ({
        key: `lec:${l.email}`,
        email: l.email,
        name: l.name || 'Lecturer',
        category: 'lecturers',
        badge: l.subject ? `Lecturer • ${l.subject}` : `Lecturer • ${l.status}`,
        badgeTone: 'bg-indigo-50 text-indigo-700 border-indigo-200',
      })),
    [lecturers]
  );

  const creatorUnified = useMemo<UnifiedRecipient[]>(
    () =>
      creators.map((c) => ({
        key: `cre:${c.email}`,
        email: c.email,
        name: c.name || 'Content Creator',
        category: 'creators',
        badge: c.promoCode ? `Creator • ${c.promoCode}` : `Creator • ${c.status}`,
        badgeTone: 'bg-purple-50 text-purple-700 border-purple-200',
      })),
    [creators]
  );

  const customUnified = useMemo<UnifiedRecipient[]>(
    () =>
      customContacts.map((c) => ({
        key: `cust:${c.email}`,
        email: c.email,
        name: c.name || c.email.split('@')[0],
        category: c.group === 'student' ? 'students' : 'custom',
        badge: c.group === 'student' ? 'Student (Custom)' : 'External Custom',
        badgeTone: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        customId: c.id,
        isCustom: true,
      })),
    [customContacts]
  );

  const allUnified = useMemo<UnifiedRecipient[]>(() => {
    const map = new Map<string, UnifiedRecipient>();
    for (const item of [...lecturerUnified, ...creatorUnified, ...studentUnified, ...customUnified]) {
      if (!map.has(item.email)) map.set(item.email, item);
    }
    return Array.from(map.values());
  }, [lecturerUnified, creatorUnified, studentUnified, customUnified]);

  const emailLookup = useMemo(() => {
    const map = new Map<string, UnifiedRecipient>();
    for (const item of allUnified) map.set(item.email, item);
    return map;
  }, [allUnified]);

  const visibleRecipients = useMemo(() => {
    let base: UnifiedRecipient[] = [];
    if (audienceTab === 'all') base = allUnified;
    else if (audienceTab === 'students') {
      base = studentUnified.filter((s) => {
        if (studentFilter === 'all') return true;
        if (studentFilter === 'custom') return Boolean(s.isCustom);
        if (studentFilter === 'pending') return s.isActive === false;
        return s.tier === studentFilter;
      });
    } else if (audienceTab === 'lecturers') base = lecturerUnified;
    else if (audienceTab === 'creators') base = creatorUnified;
    else base = customUnified;

    const q = searchQuery.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (r) =>
        r.email.toLowerCase().includes(q) ||
        r.name.toLowerCase().includes(q) ||
        r.badge.toLowerCase().includes(q)
    );
  }, [
    audienceTab,
    studentFilter,
    searchQuery,
    allUnified,
    studentUnified,
    lecturerUnified,
    creatorUnified,
    customUnified,
  ]);

  const toggleEmail = (email: string) => {
    setSelectedEmails((prev) => {
      const next = new Set(prev);
      if (next.has(email)) next.delete(email);
      else next.add(email);
      return next;
    });
  };

  const selectAllVisible = () => {
    setSelectedEmails((prev) => {
      const next = new Set(prev);
      for (const r of visibleRecipients) next.add(r.email);
      return next;
    });
  };

  const deselectAllVisible = () => {
    setSelectedEmails((prev) => {
      const next = new Set(prev);
      for (const r of visibleRecipients) next.delete(r.email);
      return next;
    });
  };

  const selectQuickGroup = (group: AudienceTab) => {
    const list =
      group === 'all'
        ? allUnified
        : group === 'students'
          ? studentUnified
          : group === 'lecturers'
            ? lecturerUnified
            : group === 'creators'
              ? creatorUnified
              : customUnified;
    setSelectedEmails(new Set(list.map((r) => r.email)));
    setAudienceTab(group);
  };

  const handleAddCustomEmails = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddFeedback(null);

    const entries =
      addMode === 'single'
        ? (() => {
            const clean = newEmail.trim().toLowerCase();
            if (!EMAIL_RE.test(clean)) return [];
            return [{ email: clean, name: newName.trim(), group: newGroup }];
          })()
        : parseBulkEmails(bulkText, newGroup);

    if (entries.length === 0) {
      setAddFeedback({
        type: 'err',
        text: 'වලංගු ඊමේල් ලිපිනයක් ඇතුළත් කරන්න (උදා: student@gmail.com).',
      });
      return;
    }

    setAddingContact(true);
    try {
      const res = await callGateway<{
        ok?: boolean;
        error?: string;
        addedCount?: number;
        skippedCount?: number;
        customContacts?: CustomContact[];
      }>('admin_email_add_custom', { entries });

      if (!res?.ok) {
        setAddFeedback({ type: 'err', text: res?.error || 'ඊමේල් එකතු කිරීමට නොහැකි විය.' });
        return;
      }

      if (Array.isArray(res.customContacts)) {
        setCustomContacts(res.customContacts);
      }
      // Automatically select newly added valid emails for quick sending
      setSelectedEmails((prev) => {
        const next = new Set(prev);
        for (const item of entries) next.add(item.email);
        return next;
      });
      setAddFeedback({
        type: 'ok',
        text: `ඊමේල් ${res.addedCount ?? entries.length} ක් සාර්ථකව එකතු කර තෝරාගත් ලැයිස්තුවට එක් කරන ලදී.${res.skippedCount ? ` (${res.skippedCount} ක් මඟ හැරිනි / දැනටමත් ඇත)` : ''}`,
      });
      setNewEmail('');
      setNewName('');
      setBulkText('');
    } catch (err) {
      setAddFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'ඊමේල් එකතු කිරීම අසාර්ථක විය.',
      });
    } finally {
      setAddingContact(false);
    }
  };

  const handleDeleteCustomContact = async (contactId: string, email: string) => {
    try {
      const res = await callGateway<{
        ok?: boolean;
        customContacts?: CustomContact[];
      }>('admin_email_delete_custom', { id: contactId, email });
      if (res?.ok && Array.isArray(res.customContacts)) {
        setCustomContacts(res.customContacts);
        setSelectedEmails((prev) => {
          const next = new Set(prev);
          next.delete(email);
          return next;
        });
      }
    } catch {
      // ignore non-critical error
    }
  };

  const selectedList = useMemo<Array<{ email: string; name: string; category: string }>>(() => {
    return Array.from(selectedEmails).map((email) => {
      const found = emailLookup.get(email);
      return {
        email,
        name: found?.name || '',
        category: found?.category || 'custom',
      };
    });
  }, [selectedEmails, emailLookup]);

  const audienceSummaryLabel = useMemo(() => {
    const counts = { students: 0, lecturers: 0, creators: 0, custom: 0 };
    for (const r of selectedList) {
      if (r.category === 'students') counts.students++;
      else if (r.category === 'lecturers') counts.lecturers++;
      else if (r.category === 'creators') counts.creators++;
      else counts.custom++;
    }
    const parts: string[] = [];
    if (counts.students) parts.push(`Students: ${counts.students}`);
    if (counts.lecturers) parts.push(`Lecturers: ${counts.lecturers}`);
    if (counts.creators) parts.push(`Creators: ${counts.creators}`);
    if (counts.custom) parts.push(`Custom: ${counts.custom}`);
    return parts.join(' • ') || 'Selected';
  }, [selectedList]);

  const handleRequestSend = () => {
    setSendNotice(null);
    if (!config.configured) {
      setShowSetupGuide(true);
      setSendNotice({
        type: 'err',
        text: `Cloudflare Email Sending සේවාව සකසා නොමැත. අඩු විචල්‍යයන්: ${config.missingVars.join(', ')}`,
      });
      return;
    }
    if (selectedList.length === 0) {
      setSendNotice({ type: 'err', text: 'කරුණාකර අවම වශයෙන් එක් ඊමේල් ලබන්නෙකු තෝරන්න.' });
      return;
    }
    if (!subject.trim()) {
      setSendNotice({ type: 'err', text: 'ඊමේල් මාතෘකාව (Subject) ඇතුළත් කරන්න.' });
      return;
    }
    if (!message.trim()) {
      setSendNotice({ type: 'err', text: 'ඊමේල් පණිවිඩය (Message) ඇතුළත් කරන්න.' });
      return;
    }
    if (replyTo.trim() && !EMAIL_RE.test(replyTo.trim().toLowerCase())) {
      setSendNotice({ type: 'err', text: 'Reply-To ඊමේල් ලිපිනය නිවැරදි නොවේ.' });
      return;
    }

    if (selectedList.length > 1) {
      setConfirmingSend(true);
      return;
    }
    void executeBatchSend();
  };

  const executeBatchSend = async () => {
    setConfirmingSend(false);
    setIsSending(true);
    setSendResults([]);
    setSendNotice(null);
    cancelSendRef.current = false;

    const total = selectedList.length;
    const campaignId = `camp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    let processed = 0;
    let sent = 0;
    let failed = 0;
    const allResults: SendResultItem[] = [];

    setSendProgress({ total, processed: 0, sent: 0, failed: 0 });

    let emailAttachments: Array<{ filename: string; content: string; type: string }> | undefined;
    if (attachProposalPdf) {
      try {
        const pdfBase64 = await fetchProposalPdfAsBase64();
        emailAttachments = [
          {
            filename: PUBLISHER_PROPOSAL_PDF_FILENAME,
            content: pdfBase64,
            type: 'application/pdf',
          },
        ];
      } catch (err) {
        setIsSending(false);
        setSendNotice({
          type: 'err',
          text:
            err instanceof Error
              ? err.message
              : 'Proposal PDF ගොනුව ඇමිණීමට නොහැකි විය. නැවත උත්සාහ කරන්න.',
        });
        return;
      }
    }

    for (let i = 0; i < total; i += BATCH_SIZE) {
      if (cancelSendRef.current) break;
      const chunk = selectedList.slice(i, i + BATCH_SIZE);
      try {
        const res = await callGateway<{
          ok?: boolean;
          error?: string;
          sentCount?: number;
          failedCount?: number;
          results?: SendResultItem[];
        }>(
          'admin_send_email',
          {
            recipients: chunk,
            subject: subject.trim(),
            message: message.trim(),
            replyTo: replyTo.trim().toLowerCase() || DEFAULT_EMAIL_REPLY_TO,
            audienceSummary: audienceSummaryLabel,
            campaignId,
            attachments: emailAttachments,
          }
        );

        if (!res?.ok) {
          const errText = res?.error || 'Batch send failed.';
          for (const item of chunk) {
            allResults.push({ email: item.email, ok: false, error: errText });
            failed++;
          }
          processed += chunk.length;
          setSendProgress({ total, processed, sent, failed });
          setSendResults([...allResults]);
          // Stop early if config/auth error
          if (errText.toLowerCase().includes('not configured') || errText.toLowerCase().includes('token')) {
            break;
          }
        } else {
          const chunkResults = Array.isArray(res.results) ? res.results : [];
          sent += Number(res.sentCount || 0);
          failed += Number(res.failedCount || 0);
          allResults.push(...chunkResults);
          processed += chunk.length;
          setSendProgress({ total, processed, sent, failed });
          setSendResults([...allResults]);
        }
      } catch (err) {
        const errText = err instanceof Error ? err.message : 'Network error.';
        for (const item of chunk) {
          allResults.push({ email: item.email, ok: false, error: errText });
          failed++;
        }
        processed += chunk.length;
        setSendProgress({ total, processed, sent, failed });
        setSendResults([...allResults]);
      }
    }

    setIsSending(false);
    if (cancelSendRef.current) {
      setSendNotice({
        type: 'warn',
        text: `යැවීම නතර කරන ලදී. යවන ලදී: ${sent} | අසාර්ථකයි: ${failed} | සැකසූ ගණන: ${processed}/${total}`,
      });
    } else if (failed === 0 && sent > 0) {
      setSendNotice({
        type: 'ok',
        text: `සාර්ථකයි! ඊමේල් ${sent} ක් ${config.fromEmail} හරහා යවන ලදී.`,
      });
    } else {
      setSendNotice({
        type: sent > 0 ? 'warn' : 'err',
        text: `යවන ලදී: ${sent} | අසාර්ථකයි: ${failed}. පහතින් දෝෂ විස්තර පරීක්ෂා කරන්න.`,
      });
    }

    // Refresh sent logs quietly
    void loadOverview();
  };

  const progressPct =
    sendProgress.total > 0 ? Math.min(100, Math.round((sendProgress.processed / sendProgress.total) * 100)) : 0;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-br from-[#092B63] via-[#0d3b82] to-[#0f4c9c] rounded-3xl p-5 sm:p-7 text-white shadow-lg border border-blue-900/40">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 bg-white/10 backdrop-blur-xs border border-white/20 rounded-full px-3 py-1 text-xs font-bold text-amber-300">
              <Mail className="w-3.5 h-3.5" />
              <span>Cloudflare Email Sending • {config.fromEmail}</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black tracking-tight">
              ඊමේල් යැවීමේ මධ්‍යස්ථානය (Email Center)
            </h2>
            <p className="text-xs sm:text-sm text-blue-100 max-w-2xl leading-relaxed">
              සිසුන්ට (ඩේටාබේස් + නව ඊමේල්), ලෙක්චරවරුන්ට, කන්ටෙන්ට් ක්‍රියේටර්ස්ලට හෝ සියලුම දෙනාට එකවර{' '}
              <span className="font-mono text-amber-200 font-semibold">{config.fromEmail}</span> ලිපිනයෙන් නිල
              ඊමේල් පණිවිඩ යවන්න.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setViewMode('compose')}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1.5 transition cursor-pointer ${
                viewMode === 'compose'
                  ? 'bg-amber-400 text-slate-950 shadow-sm'
                  : 'bg-white/10 text-white hover:bg-white/20 border border-white/20'
              }`}
            >
              <Send className="w-4 h-4" />
              <span>ඊමේල් යවන්න</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('history')}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1.5 transition cursor-pointer ${
                viewMode === 'history'
                  ? 'bg-amber-400 text-slate-950 shadow-sm'
                  : 'bg-white/10 text-white hover:bg-white/20 border border-white/20'
              }`}
            >
              <History className="w-4 h-4" />
              <span>යැවූ ඉතිහාසය ({logs.length})</span>
            </button>
            <button
              type="button"
              onClick={() => void handleVerifyConfig()}
              disabled={verifyingConfig}
              className="px-3 py-2 rounded-xl text-xs font-bold bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-100 border border-emerald-300/30 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {verifyingConfig ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-300" />
              )}
              <span>Test Token</span>
            </button>
            <button
              type="button"
              onClick={() => setShowSetupGuide((v) => !v)}
              className="px-3 py-2 rounded-xl text-xs font-bold bg-white/10 hover:bg-white/20 border border-white/20 flex items-center gap-1.5 cursor-pointer"
            >
              <HelpCircle className="w-4 h-4 text-amber-300" />
              <span>Cloudflare Setup</span>
            </button>
            <button
              type="button"
              onClick={() => void loadOverview()}
              disabled={loading}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 cursor-pointer disabled:opacity-50"
              title="Refresh"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* Summary Counters */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5">
          <button
            type="button"
            onClick={() => {
              setViewMode('compose');
              selectQuickGroup('students');
            }}
            className="text-left bg-white/10 hover:bg-white/15 border border-white/15 rounded-2xl p-3 transition cursor-pointer"
          >
            <div className="text-[11px] text-blue-200 font-semibold flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-amber-300" />
              සිසුන් (Students)
            </div>
            <div className="text-xl font-black mt-0.5">{studentUnified.length}</div>
          </button>
          <button
            type="button"
            onClick={() => {
              setViewMode('compose');
              selectQuickGroup('lecturers');
            }}
            className="text-left bg-white/10 hover:bg-white/15 border border-white/15 rounded-2xl p-3 transition cursor-pointer"
          >
            <div className="text-[11px] text-blue-200 font-semibold flex items-center gap-1.5">
              <GraduationCap className="w-3.5 h-3.5 text-emerald-300" />
              ලෙක්චරවරුන් (Lecturers)
            </div>
            <div className="text-xl font-black mt-0.5">{lecturerUnified.length}</div>
          </button>
          <button
            type="button"
            onClick={() => {
              setViewMode('compose');
              selectQuickGroup('creators');
            }}
            className="text-left bg-white/10 hover:bg-white/15 border border-white/15 rounded-2xl p-3 transition cursor-pointer"
          >
            <div className="text-[11px] text-blue-200 font-semibold flex items-center gap-1.5">
              <Video className="w-3.5 h-3.5 text-purple-300" />
              ක්‍රියේටර්ස් (Creators)
            </div>
            <div className="text-xl font-black mt-0.5">{creatorUnified.length}</div>
          </button>
          <button
            type="button"
            onClick={() => {
              setViewMode('compose');
              selectQuickGroup('all');
            }}
            className="text-left bg-white/10 hover:bg-white/15 border border-white/15 rounded-2xl p-3 transition cursor-pointer"
          >
            <div className="text-[11px] text-blue-200 font-semibold flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-sky-300" />
              සියලුම දෙනා (Unique)
            </div>
            <div className="text-xl font-black mt-0.5">{allUnified.length}</div>
          </button>
        </div>
      </div>

      {/* Live Token Verification Report */}
      {verifyReport && (
        <div
          className={`rounded-3xl border p-4 sm:p-5 space-y-2.5 ${
            verifyReport.ok
              ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
              : 'bg-rose-50 border-rose-200 text-rose-950'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              {verifyReport.ok ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              )}
              <div>
                <div className="font-black text-sm">{verifyReport.summary}</div>
                <div className="flex flex-wrap gap-2 mt-1.5 text-[11px] font-bold">
                  <span
                    className={`px-2 py-0.5 rounded-full ${
                      verifyReport.tokenActive
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-rose-100 text-rose-800'
                    }`}
                  >
                    Token: {verifyReport.tokenActive ? 'ACTIVE' : verifyReport.tokenStatus.toUpperCase()}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full ${
                      verifyReport.accountIdFormatOk
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-rose-100 text-rose-800'
                    }`}
                  >
                    Account ID Format: {verifyReport.accountIdFormatOk ? 'OK (32-hex)' : 'INVALID'}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-700">
                    Type: {verifyReport.tokenType.toUpperCase()}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-700 font-mono">
                    Prefix: {verifyReport.tokenPrefix} ({verifyReport.tokenLength} chars)
                  </span>
                  {verifyReport.tokenCleanedNote && (
                    <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-200">
                      Cleaned: {verifyReport.tokenCleanedNote}
                    </span>
                  )}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setVerifyReport(null)}
              className="p-1 rounded-lg hover:bg-black/5 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          {verifyReport.hints.length > 0 && (
            <ul className="list-disc pl-6 space-y-1 text-xs leading-relaxed">
              {verifyReport.hints.map((h, i) => (
                <li key={i}>{h}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Server Config Status & Setup Guide */}
      {!loading && (!config.configured || showSetupGuide) && (
        <div
          className={`rounded-3xl border p-5 space-y-3 ${
            config.configured
              ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
              : 'bg-amber-50 border-amber-300 text-amber-950'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              {config.configured ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              )}
              <div>
                <h3 className="font-black text-sm sm:text-base">
                  {config.configured
                    ? `Cloudflare Email Sending සක්‍රීයයි (${config.fromEmail})`
                    : 'Cloudflare Email Sending සැකසුම් සම්පූර්ණ කරන්න'}
                </h3>
                {!config.configured && (
                  <p className="text-xs sm:text-sm mt-0.5 text-amber-900">
                    ඊමේල් යැවීමට පෙර Cloudflare Pages → <strong>Settings → Variables and Secrets</strong> හි
                    පහත server-side විචල්‍යයන් ඇතුළත් කර Redeploy කරන්න. (ආරක්ෂාව සඳහා API Token මෙම UI එකේ
                    ඇතුළත් නොකරයි.)
                  </p>
                )}
              </div>
            </div>
            {showSetupGuide && (
              <button
                type="button"
                onClick={() => setShowSetupGuide(false)}
                className="p-1 rounded-lg hover:bg-black/5 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div className="bg-white/80 rounded-2xl border border-slate-200/80 p-3.5 space-y-1">
              <div className="font-mono font-bold text-[#092B63]">
                CLOUDFLARE_ACCOUNT_ID{' '}
                {config.missingVars.includes('CLOUDFLARE_ACCOUNT_ID') && (
                  <span className="text-[10px] bg-rose-100 text-rose-700 px-1.5 py-0.5 rounded font-sans">
                    අඩුයි
                  </span>
                )}
              </div>
              <p className="text-slate-600 leading-relaxed">
                Cloudflare Dashboard → දකුණු පැත්තේ තීරුවේ <strong>Account ID</strong> (හෝ URL එකේ{' '}
                <code className="bg-slate-100 px-1 rounded">dash.cloudflare.com/&lt;ACCOUNT_ID&gt;</code>).
              </p>
            </div>

            <div className="bg-white/80 rounded-2xl border border-slate-200/80 p-3.5 space-y-1">
              <div className="font-mono font-bold text-[#092B63]">
                CLOUDFLARE_EMAIL_API_TOKEN{' '}
                {config.missingVars.includes('CLOUDFLARE_EMAIL_API_TOKEN') && (
                  <span className="text-[10px] bg-rose-100 text-rose-700 px-1.5 py-0.5 rounded font-sans">
                    අඩුයි
                  </span>
                )}
              </div>
              <p className="text-slate-600 leading-relaxed">
                Cloudflare → <strong>My Profile → API Tokens</strong> (<strong>Account → Email Sending → Edit</strong>{' '}
                අවසරය සහිතව ඔබ සෑදූ Token එක <strong>Secret</strong> ලෙස එක් කරන්න).
              </p>
            </div>

            <div className="bg-white/80 rounded-2xl border border-slate-200/80 p-3.5 space-y-1">
              <div className="font-mono font-bold text-[#092B63]">CLOUDFLARE_EMAIL_FROM</div>
              <p className="text-slate-600 leading-relaxed">
                අගය: <code className="bg-slate-100 px-1 rounded font-semibold">no-reply@epssrilanka.lk</code>.
                Cloudflare → <strong>Email → Email Sending</strong> හි{' '}
                <strong>epssrilanka.lk</strong> ඩොමේනය verify (SPF/DKIM/DMARC DNS) කර තිබිය යුතුය.
              </p>
            </div>

            <div className="bg-white/80 rounded-2xl border border-slate-200/80 p-3.5 space-y-1">
              <div className="font-mono font-bold text-[#092B63]">
                CLOUDFLARE_EMAIL_FROM_NAME / REPLY_TO <span className="font-sans font-normal text-slate-500">(විකල්ප)</span>
              </div>
              <p className="text-slate-600 leading-relaxed">
                From Name: <code className="bg-slate-100 px-1 rounded">EPS Sri Lanka</code> • Reply-To: සිසුන් පිළිතුරු
                එවිය යුතු ඊමේල් ලිපිනය (උදා: <code className="bg-slate-100 px-1 rounded">{DEFAULT_EMAIL_REPLY_TO}</code>).
              </p>
            </div>
          </div>
        </div>
      )}

      {loadError && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-2xl p-4 text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{loadError}</span>
        </div>
      )}

      {viewMode === 'history' ? (
        /* SENT HISTORY VIEW */
        <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-black text-slate-900 text-base sm:text-lg flex items-center gap-2">
              <History className="w-5 h-5 text-[#092B63]" />
              මෑතකදී යැවූ ඊමේල් ඉතිහාසය ({logs.length})
            </h3>
          </div>

          {logs.length === 0 ? (
            <div className="text-center py-12 text-slate-500 text-sm">
              තවම ඊමේල් කිසිවක් යවා නොමැත.
            </div>
          ) : (
            <div className="space-y-3">
              {logs.map((log) => {
                const isExpanded = expandedLogId === log.id;
                return (
                  <div
                    key={log.id}
                    className="border border-slate-200 rounded-2xl p-4 hover:border-slate-300 transition bg-slate-50/50"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900 text-sm sm:text-base truncate">
                          {log.subject}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 mt-1">
                          <span className="flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" />
                            {new Date(log.createdAt).toLocaleString()}
                          </span>
                          <span>From: {log.fromEmail}</span>
                          <span className="font-medium text-slate-700">{log.audienceSummary}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">
                          යැවූ: {log.sentCount}
                        </span>
                        {log.failedCount > 0 && (
                          <span className="px-2.5 py-1 rounded-full bg-rose-100 text-rose-800 text-xs font-bold">
                            අසාර්ථක: {log.failedCount}
                          </span>
                        )}
                        {log.errors?.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setExpandedLogId(isExpanded ? null : log.id)}
                            className="p-1.5 rounded-lg bg-slate-200/70 hover:bg-slate-200 text-slate-700 cursor-pointer"
                          >
                            {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                          </button>
                        )}
                      </div>
                    </div>

                    {isExpanded && log.errors?.length > 0 && (
                      <div className="mt-3 pt-3 border-t border-slate-200 space-y-1.5 text-xs">
                        {log.errors.map((err, idx) => (
                          <div key={idx} className="flex items-start gap-2 text-rose-700 bg-rose-50 px-3 py-1.5 rounded-xl">
                            <XCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                            <div>
                              <span className="font-mono font-semibold">{err.email}</span>: {err.error}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* COMPOSE & RECIPIENT SELECTION VIEW */
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* LEFT: RECIPIENTS & ADD NEW EMAILS */}
          <div className="xl:col-span-6 bg-white rounded-3xl border border-slate-200 p-5 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-black text-slate-900 text-base">
                  1. ලබන්නන් තෝරන්න (Recipients)
                </h3>
                <p className="text-xs text-slate-500">
                  තෝරාගත් ගණන: <strong className="text-[#092B63]">{selectedEmails.size}</strong> ({audienceSummaryLabel})
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowAddForm((v) => !v);
                  setAddFeedback(null);
                  if (audienceTab === 'custom') setNewGroup('custom');
                  else if (audienceTab === 'students') setNewGroup('student');
                }}
                className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>නව ඊමේල් එකතු කරන්න</span>
              </button>
            </div>

            {/* Inline Add New Email Box */}
            {showAddForm && (
              <form
                onSubmit={handleAddCustomEmails}
                className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex gap-1.5 bg-white p-1 rounded-xl border border-emerald-200">
                    <button
                      type="button"
                      onClick={() => setAddMode('single')}
                      className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                        addMode === 'single' ? 'bg-emerald-600 text-white' : 'text-slate-600'
                      }`}
                    >
                      එකක් (Single)
                    </button>
                    <button
                      type="button"
                      onClick={() => setAddMode('bulk')}
                      className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                        addMode === 'bulk' ? 'bg-emerald-600 text-white' : 'text-slate-600'
                      }`}
                    >
                      ගොඩක් (Bulk Paste)
                    </button>
                  </div>

                  <select
                    value={newGroup}
                    onChange={(e) => setNewGroup(e.target.value as 'student' | 'custom')}
                    className="text-xs font-semibold bg-white border border-emerald-200 rounded-xl px-2.5 py-1.5 text-slate-700"
                  >
                    <option value="student">සිසුන් කාණ්ඩයට (Student)</option>
                    <option value="custom">වෙනත් / අමතර (Custom)</option>
                  </select>
                </div>

                {addMode === 'single' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      placeholder="නම (විකල්පයි)"
                      className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                    <input
                      type="email"
                      value={newEmail}
                      onChange={(e) => setNewEmail(e.target.value)}
                      placeholder="student@gmail.com"
                      required
                      className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                ) : (
                  <textarea
                    value={bulkText}
                    onChange={(e) => setBulkText(e.target.value)}
                    rows={4}
                    placeholder={
                      'එක් පේළියකට එකක් බැගින් හෝ කොමා වලින් වෙන් කර Paste කරන්න:\nkasun@gmail.com\nNimal Perera, nimal@gmail.com\nSaman <saman@gmail.com>'
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                )}

                {addFeedback && (
                  <div
                    className={`text-xs font-semibold px-3 py-2 rounded-xl ${
                      addFeedback.type === 'ok'
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-rose-100 text-rose-800'
                    }`}
                  >
                    {addFeedback.text}
                  </div>
                )}

                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddForm(false)}
                    className="px-3 py-1.5 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-200/70 cursor-pointer"
                  >
                    වසන්න
                  </button>
                  <button
                    type="submit"
                    disabled={addingContact}
                    className="px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    {addingContact ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                    <span>සුරකින්න & තෝරන්න</span>
                  </button>
                </div>
              </form>
            )}

            {/* Category Filter Tabs */}
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'students', label: `සිසුන් (${studentUnified.length})` },
                  { id: 'lecturers', label: `ලෙක්චරවරුන් (${lecturerUnified.length})` },
                  { id: 'creators', label: `ක්‍රියේටර්ස් (${creatorUnified.length})` },
                  { id: 'custom', label: `නව/අමතර (${customUnified.length})` },
                  { id: 'all', label: `සියලුම අය (${allUnified.length})` },
                ] as Array<{ id: AudienceTab; label: string }>
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setAudienceTab(tab.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                    audienceTab === tab.id
                      ? 'bg-[#092B63] text-white shadow-xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Students sub-filter */}
            {audienceTab === 'students' && (
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {(
                  [
                    { id: 'all', label: 'සියල්ල' },
                    { id: 'free', label: 'Free' },
                    { id: 'silver', label: 'Silver' },
                    { id: 'gold', label: 'Gold' },
                    { id: 'premium', label: 'Premium' },
                    { id: 'pending', label: 'Pending' },
                    { id: 'custom', label: 'නව එකතු කළ' },
                  ] as Array<{ id: StudentSubFilter; label: string }>
                ).map((sf) => (
                  <button
                    key={sf.id}
                    type="button"
                    onClick={() => setStudentFilter(sf.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                      studentFilter === sf.id
                        ? 'bg-amber-400 text-slate-950 border-amber-500'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {sf.label}
                  </button>
                ))}
              </div>
            )}

            {/* Search + Select All Controls */}
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="නම හෝ ඊමේල් සොයන්න..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs sm:text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#092B63]"
                />
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={selectAllVisible}
                  className="px-2.5 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#092B63] text-[11px] font-bold cursor-pointer"
                >
                  පෙනෙන සියල්ල තෝරන්න ({visibleRecipients.length})
                </button>
                <button
                  type="button"
                  onClick={deselectAllVisible}
                  className="px-2.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 text-[11px] font-bold cursor-pointer"
                >
                  ඉවත් කරන්න
                </button>
                {selectedEmails.size > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedEmails(new Set())}
                    className="px-2.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-bold cursor-pointer"
                  >
                    හිස් කරන්න
                  </button>
                )}
              </div>
            </div>

            {/* Recipient Scroll List */}
            <div className="border border-slate-200 rounded-2xl max-h-[380px] overflow-y-auto divide-y divide-slate-100">
              {loading ? (
                <div className="py-12 flex items-center justify-center gap-2 text-slate-500 text-sm">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>ලබන්නන් ලෝඩ් වෙමින් පවතී...</span>
                </div>
              ) : visibleRecipients.length === 0 ? (
                <div className="py-10 text-center text-slate-500 text-xs sm:text-sm px-4">
                  මෙම කාණ්ඩය යටතේ ඊමේල් ලිපින හමු නොවීය.
                </div>
              ) : (
                visibleRecipients.map((r) => {
                  const checked = selectedEmails.has(r.email);
                  return (
                    <div
                      key={r.key}
                      className={`flex items-center gap-3 px-3.5 py-2.5 transition ${
                        checked ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleEmail(r.email)}
                        className="w-4 h-4 rounded accent-[#092B63] cursor-pointer shrink-0"
                      />
                      <button
                        type="button"
                        onClick={() => toggleEmail(r.email)}
                        className="flex-1 min-w-0 text-left cursor-pointer"
                      >
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-slate-900 text-xs sm:text-sm truncate">
                            {r.name}
                          </span>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${r.badgeTone}`}
                          >
                            {r.badge}
                          </span>
                        </div>
                        <div className="text-[11px] sm:text-xs font-mono text-slate-500 truncate">
                          {r.email}
                        </div>
                      </button>
                      {r.customId && (
                        <button
                          type="button"
                          onClick={() => void handleDeleteCustomContact(r.customId!, r.email)}
                          className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-100 cursor-pointer shrink-0"
                          title="Delete custom email"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* RIGHT: EMAIL COMPOSER */}
          <div className="xl:col-span-6 bg-white rounded-3xl border border-slate-200 p-5 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-black text-slate-900 text-base">
                  2. පණිවිඩය සකසන්න (Compose)
                </h3>
                <p className="text-xs text-slate-500">
                  From: <span className="font-mono font-bold text-[#092B63]">{config.fromEmail}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPreview((v) => !v)}
                className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>{showPreview ? 'සංස්කරණය කරන්න' : 'පෙරදසුන (Preview)'}</span>
              </button>
            </div>

            {/* Quick Templates */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap gap-1.5">
                {QUICK_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.label}
                    type="button"
                    onClick={() => {
                      setSubject(tpl.subject);
                      setMessage(tpl.message);
                      setShowPreview(false);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-[11px] font-bold cursor-pointer"
                  >
                    + {tpl.label}
                  </button>
                ))}
              </div>

              {/* Publisher Partner Outreach Templates & Proposal PDF */}
              <div className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-[11px] font-black text-[#092B63] flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                    <span>Publisher Partner Outreach Templates (Email + WhatsApp + Proposal PDF)</span>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setSubject(PUBLISHER_OUTREACH_EMAIL_SUBJECT);
                      setMessage(buildPublisherOutreachEmailBody());
                      setReplyTo(DEFAULT_EMAIL_REPLY_TO);
                      setAttachProposalPdf(true);
                      setShowPreview(false);
                      setSendNotice({
                        type: 'ok',
                        text: 'Publisher Invite Email Template + Proposal PDF ඇමුණුම සකසන ලදී! [Content Creator Name / Page Name] සහ [YouTube / Facebook / TikTok] අවශ්‍ය පරිදි වෙනස් කර යවන්න.',
                      });
                    }}
                    className="px-3 py-1.5 rounded-xl bg-[#092B63] hover:bg-[#164B9B] text-white text-[11px] font-bold flex items-center gap-1.5 cursor-pointer shadow-xs"
                  >
                    <Mail className="w-3.5 h-3.5 text-amber-300" />
                    <span>Publisher Invite Email + PDF</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard
                        .writeText(buildPublisherOutreachWhatsAppMessage())
                        .catch(() => {});
                      setCopiedOutreach('wa');
                      window.setTimeout(() => setCopiedOutreach(null), 2000);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedOutreach === 'wa' ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <MessageCircle className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {copiedOutreach === 'wa' ? 'WhatsApp Copy විය!' : 'WhatsApp Invite Copy'}
                    </span>
                  </button>

                  <a
                    href={PUBLISHER_PROPOSAL_PDF_PATH}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded-xl bg-white hover:bg-slate-50 text-[#092B63] border border-indigo-200 text-[11px] font-bold flex items-center gap-1.5"
                  >
                    <FileText className="w-3.5 h-3.5 text-rose-600" />
                    <span>Proposal PDF</span>
                  </a>

                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard
                        .writeText(PUBLISHER_PROPOSAL_PDF_URL)
                        .catch(() => {});
                      setCopiedOutreach('pdf');
                      window.setTimeout(() => setCopiedOutreach(null), 2000);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedOutreach === 'pdf' ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedOutreach === 'pdf' ? 'PDF Link Copy විය!' : 'PDF Link Copy'}</span>
                  </button>
                </div>
              </div>
            </div>

            {showPreview ? (
              /* SAFE REACT EMAIL PREVIEW */
              <div className="rounded-2xl border border-slate-200 overflow-hidden bg-slate-100 p-3 sm:p-4">
                <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
                  <div className="bg-gradient-to-br from-[#092B63] to-[#0f3d85] px-5 py-4 text-white">
                    <div className="text-[10px] tracking-widest uppercase text-amber-300 font-bold">
                      EPS SRI LANKA • OFFICIAL NOTICE
                    </div>
                    <div className="text-base font-black mt-1">
                      {(subject || 'ඊමේල් මාතෘකාව').replace(/\{\{\s*name\s*\}\}/gi, 'Kasun')}
                    </div>
                  </div>
                  <div className="p-5 text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">
                    {(message || 'ඔබගේ පණිවිඩය මෙහි පෙන්වයි...').replace(/\{\{\s*name\s*\}\}/gi, 'Kasun')}
                  </div>
                  {attachProposalPdf && (
                    <div className="mx-5 mb-4 px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-900 flex items-center gap-2">
                      <Paperclip className="w-3.5 h-3.5 shrink-0" />
                      <span>Attached PDF: {PUBLISHER_PROPOSAL_PDF_FILENAME}</span>
                    </div>
                  )}
                  <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 text-[11px] text-slate-600 space-y-2">
                    <div>
                      මෙම ඊමේල් පණිවිඩය <strong className="text-[#092B63]">EPS Sri Lanka</strong> ({config.fromEmail})
                      මගින් යවන ලදී.
                    </div>
                    <div className="px-3 py-2 rounded-lg bg-blue-50 border border-blue-200 text-blue-950">
                      <strong>වැදගත් / Important:</strong> මෙම ඊමේල් ලිපිනයට ({config.fromEmail}) කෙළින්ම පිළිතුරු නොයවන්න.
                      <br />
                      පිළිතුරු යැවීම සඳහා / To reply, email:{' '}
                      <strong className="underline">
                        {replyTo.trim() || config.replyTo || DEFAULT_EMAIL_REPLY_TO}
                      </strong>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
                  <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={attachProposalPdf}
                      onChange={(e) => setAttachProposalPdf(e.target.checked)}
                      className="w-4 h-4 rounded accent-[#092B63]"
                    />
                    <Paperclip className="w-3.5 h-3.5 text-[#092B63]" />
                    <span>Publisher Proposal PDF අමුණන්න (Attach PDF)</span>
                  </label>
                  <a
                    href={PUBLISHER_PROPOSAL_PDF_PATH}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[11px] font-bold text-[#092B63] hover:underline"
                  >
                    PDF බලන්න
                  </a>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Reply-To ඊමේල් ලිපිනය (විකල්පයි — Default: {DEFAULT_EMAIL_REPLY_TO})
                  </label>
                  <input
                    type="email"
                    value={replyTo}
                    onChange={(e) => setReplyTo(e.target.value)}
                    placeholder={config.replyTo || DEFAULT_EMAIL_REPLY_TO}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs sm:text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#092B63]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    මාතෘකාව (Subject) *
                  </label>
                  <input
                    type="text"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    maxLength={180}
                    placeholder="උදා: EPS-TOPIK නවතම විභාග දැනුම්දීම"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#092B63]"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-bold text-slate-700">
                      පණිවිඩය (Message Body) *
                    </label>
                    <button
                      type="button"
                      onClick={() => setMessage((m) => `${m}${m ? ' ' : ''}{{name}}`)}
                      className="text-[11px] font-mono font-bold text-[#092B63] bg-blue-50 hover:bg-blue-100 px-2 py-0.5 rounded-md cursor-pointer"
                    >
                      + {'{{name}}'} (නම එක් කරන්න)
                    </button>
                  </div>
                  <textarea
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    rows={8}
                    maxLength={20000}
                    placeholder="සිංහලෙන් හෝ ඉංග්‍රීසියෙන් ඔබගේ ඊමේල් පණිවිඩය ලියන්න..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm leading-relaxed focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#092B63]"
                  />
                  <div className="text-[11px] text-slate-400 text-right mt-0.5">
                    {message.length.toLocaleString()} / 20,000
                  </div>
                </div>
              </div>
            )}

            {/* Inline Bulk Confirmation */}
            {confirmingSend && (
              <div className="bg-amber-50 border border-amber-300 rounded-2xl p-4 space-y-3">
                <div className="text-sm font-black text-amber-950">
                  ලබන්නන් {selectedList.length} දෙනෙකුට ඊමේල් යැවීම තහවුරු කරන්නද?
                </div>
                <div className="text-xs text-amber-900">
                  From: <span className="font-mono font-bold">{config.fromEmail}</span> • {audienceSummaryLabel}
                </div>
                <div className="flex items-center gap-2 justify-end">
                  <button
                    type="button"
                    onClick={() => setConfirmingSend(false)}
                    className="px-3.5 py-1.5 rounded-xl bg-white border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer"
                  >
                    අවලංගු කරන්න
                  </button>
                  <button
                    type="button"
                    onClick={() => void executeBatchSend()}
                    className="px-4 py-1.5 rounded-xl bg-[#092B63] hover:bg-blue-900 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>ඔව්, දැන්ම යවන්න</span>
                  </button>
                </div>
              </div>
            )}

            {/* Live Progress Bar */}
            {(isSending || sendProgress.total > 0) && (
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-2.5">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-slate-700 flex items-center gap-1.5">
                    {isSending && <Loader2 className="w-3.5 h-3.5 animate-spin text-[#092B63]" />}
                    {isSending ? 'ඊමේල් යවමින් පවතී...' : 'යැවීමේ ප්‍රතිඵලය'}
                  </span>
                  <span className="text-[#092B63]">
                    {sendProgress.processed} / {sendProgress.total} ({progressPct}%)
                  </span>
                </div>
                <div className="h-2.5 bg-slate-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#092B63] to-emerald-500 transition-all duration-300"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] font-bold">
                  <span className="text-emerald-700">සාර්ථකයි: {sendProgress.sent}</span>
                  <span className="text-rose-700">අසාර්ථකයි: {sendProgress.failed}</span>
                  {isSending && (
                    <button
                      type="button"
                      onClick={() => {
                        cancelSendRef.current = true;
                      }}
                      className="text-rose-700 hover:underline cursor-pointer"
                    >
                      නවත්වන්න
                    </button>
                  )}
                </div>
              </div>
            )}

            {sendNotice && (
              <div
                className={`rounded-2xl p-3.5 text-xs sm:text-sm font-semibold flex items-start gap-2 border ${
                  sendNotice.type === 'ok'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : sendNotice.type === 'warn'
                      ? 'bg-amber-50 border-amber-200 text-amber-900'
                      : 'bg-rose-50 border-rose-200 text-rose-800'
                }`}
              >
                {sendNotice.type === 'ok' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                )}
                <span>{sendNotice.text}</span>
              </div>
            )}

            {/* Failed email breakdown */}
            {sendResults.some((r) => !r.ok) && (
              <div className="bg-rose-50/70 border border-rose-200 rounded-2xl p-3.5 max-h-48 overflow-y-auto space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <div className="font-bold text-rose-900">අසාර්ථක වූ ඊමේල්:</div>
                  <button
                    type="button"
                    onClick={() => {
                      const failedEmails = sendResults
                        .filter((r) => !r.ok && EMAIL_RE.test(r.email))
                        .map((r) => r.email);
                      if (failedEmails.length > 0) {
                        setSelectedEmails(new Set(failedEmails));
                      }
                    }}
                    className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold cursor-pointer shrink-0"
                  >
                    අසාර්ථක ඒවා පමණක් තෝරන්න
                  </button>
                </div>
                {sendResults
                  .filter((r) => !r.ok)
                  .map((r, i) => (
                    <div key={`${r.email}-${i}`} className="text-rose-800">
                      <span className="font-mono font-semibold">{r.email}</span>: {r.error}
                    </div>
                  ))}
              </div>
            )}

            {/* Primary Send Button */}
            <button
              type="button"
              disabled={isSending || selectedList.length === 0}
              onClick={handleRequestSend}
              className="w-full py-3.5 rounded-2xl bg-[#092B63] hover:bg-blue-900 text-white font-black text-sm sm:text-base flex items-center justify-center gap-2 shadow-md transition disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {isSending ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>යවමින් පවතී ({sendProgress.processed}/{sendProgress.total})...</span>
                </>
              ) : (
                <>
                  <Send className="w-5 h-5" />
                  <span>
                    ඊමේල් යවන්න ({selectedList.length} ලබන්නන්)
                  </span>
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
