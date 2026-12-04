import 'dotenv/config';
import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import JSZip from 'jszip';
import { createClient } from '@supabase/supabase-js';
import { GoogleGenAI, Type } from '@google/genai';
import { WebSocketServer, WebSocket } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

const SUPABASE_URL =
  process.env.VITE_SUPABASE_URL || 'https://nouuxmyguxacbovetdwf.supabase.co';
const SUPABASE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.VITE_SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5vdXV4bXlndXhhY2JvdmV0ZHdmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQ0ODQ2NjAsImV4cCI6MjExMDA2MDY2MH0.XF-qUNf8OUcz5IzK5YR_P80Y89JD_mU4xEaQdSHhYGs';

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

const geminiKey = process.env.GEMINI_API_KEY;
const ai =
  geminiKey && geminiKey !== 'MY_GEMINI_API_KEY'
    ? new GoogleGenAI({ apiKey: geminiKey })
    : null;

function getColomboDateKey(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Colombo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function isSafeExternalUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

interface PopularWordStat {
  query: string;
  korean: string;
  sinhala: string;
  english?: string;
  pronunciation?: string;
  sinhalaPronunciation?: string;
  category?: string;
  hits: number;
  lastSearchedAt: string;
}

const popularWordsMap = new Map<string, PopularWordStat>();
const dailyDeviceQuotaMap = new Map<string, { date: string; words: string[] }>();

function getTopPopularWords(): PopularWordStat[] {
  return Array.from(popularWordsMap.values())
    .sort((a, b) => b.hits - a.hits)
    .slice(0, 12);
}

function recordPopularHit(entry: Partial<PopularWordStat>): void {
  const key = (entry.korean || entry.query || '').trim().toLowerCase();
  if (!key) return;
  const existing = popularWordsMap.get(key);
  if (existing) {
    existing.hits += 1;
    existing.lastSearchedAt = new Date().toISOString();
  } else {
    popularWordsMap.set(key, {
      query: entry.query || entry.korean || key,
      korean: entry.korean || entry.query || key,
      sinhala: entry.sinhala || '',
      english: entry.english,
      pronunciation: entry.pronunciation,
      sinhalaPronunciation: entry.sinhalaPronunciation,
      category: entry.category || 'general',
      hits: 1,
      lastSearchedAt: new Date().toISOString(),
    });
  }
}

function getDeviceQuota(deviceId: string): { date: string; words: string[] } {
  const today = getColomboDateKey();
  const existing = dailyDeviceQuotaMap.get(deviceId);
  if (!existing || existing.date !== today) {
    const fresh = { date: today, words: [] };
    dailyDeviceQuotaMap.set(deviceId, fresh);
    return fresh;
  }
  return existing;
}

async function getPayHereAccessToken(): Promise<{
  token: string;
  baseUrl: string;
}> {
  const appId = (process.env.PAYHERE_APP_ID || '').trim();
  const appSecret = (process.env.PAYHERE_APP_SECRET || '').trim();
  const isSandbox = (process.env.PAYHERE_ENV || 'live').toLowerCase() === 'sandbox';
  const baseUrl = isSandbox
    ? 'https://sandbox.payhere.lk/merchant/v1'
    : 'https://www.payhere.lk/merchant/v1';

  if (!appId || !appSecret) {
    throw new Error('PAYHERE_APP_ID and PAYHERE_APP_SECRET are not configured on the server.');
  }

  const credentials = Buffer.from(`${appId}:${appSecret}`).toString('base64');
  const res = await fetch(`${baseUrl}/oauth/token`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${credentials}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
  });
  const data = (await res.json().catch(() => ({}))) as {
    access_token?: string;
    error_description?: string;
    msg?: string;
  };
  if (!res.ok || !data.access_token) {
    throw new Error(data.error_description || data.msg || 'Failed to obtain PayHere OAuth token');
  }
  return { token: data.access_token, baseUrl };
}

function cleanAuthTextServer(raw: string): string {
  if (!raw) return '';
  return raw
    .replace(/[\u200B-\u200F\u202A-\u202E\u2060\uFEFF\u00AD]/g, '')
    .replace(/[\u00A0\u1680\u2000-\u200A\u202F\u205F\u3000]/g, ' ')
    .replace(/[\u2010-\u2015\u2212]/g, '-')
    .replace(/[\uFF10-\uFF19]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .replace(/[\uFF21-\uFF3A]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .replace(/[\uFF41-\uFF5A]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .trim();
}

function extractSriLankanLocal9Server(raw: string): string | null {
  const cleaned = cleanAuthTextServer(raw);
  if (!cleaned || !/^[+\d\s().-]+$/.test(cleaned)) return null;
  const digits = cleaned.replace(/\D/g, '');
  if (digits.length === 10 && digits.startsWith('0')) return digits.slice(1);
  if (digits.length === 11 && digits.startsWith('94')) return digits.slice(2);
  if (digits.length === 12 && digits.startsWith('094')) return digits.slice(3);
  if (digits.length === 9 && /^[1-9]/.test(digits)) return digits;
  return null;
}

function normalizeSriLankanPhoneServer(raw: string): string {
  const cleaned = cleanAuthTextServer(raw);
  const local9 = extractSriLankanLocal9Server(cleaned);
  if (local9 && (local9.startsWith('7') || cleaned.replace(/\D/g, '').startsWith('94'))) {
    return `0${local9}`;
  }
  return cleaned;
}

function buildIdentifierCandidatesServer(raw: string): string[] {
  const cleaned = cleanAuthTextServer(raw);
  if (!cleaned) return [];
  const candidates: string[] = [];
  const push = (val: string) => {
    const v = val.trim();
    if (v && !candidates.includes(v)) candidates.push(v);
  };
  push(cleaned);
  const compact = cleaned.replace(/\s+/g, '');
  push(compact);
  if (/^[0-9]{9}[vx]$/i.test(compact) || /^[0-9]{12}$/.test(compact)) {
    push(compact.toUpperCase());
    push(compact.toLowerCase());
  }
  const local9 = extractSriLankanLocal9Server(cleaned);
  if (local9) {
    push(`0${local9}`);
    push(`94${local9}`);
    push(`+94${local9}`);
    push(local9);
  }
  return candidates.slice(0, 6);
}

function buildPasswordCandidatesServer(raw: string): string[] {
  if (!raw) return [];
  const candidates: string[] = [];
  const push = (val: string) => {
    if (val && !candidates.includes(val)) candidates.push(val);
  };
  const cleaned = cleanAuthTextServer(raw);
  if (cleaned) push(cleaned);
  push(raw);
  const local9 = extractSriLankanLocal9Server(cleaned);
  if (local9) {
    push(`0${local9}`);
    push(`94${local9}`);
    push(`+94${local9}`);
    push(local9);
  }
  return candidates.slice(0, 5);
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));
  app.use(express.urlencoded({ extended: true, limit: '15mb' }));

  // --------------------------------------------------------------------------
  // Mobile-Resilient Auth Endpoints (Android & iOS Safari/Chrome/WebViews)
  // --------------------------------------------------------------------------
  app.post('/api/auth/login', async (req, res) => {
    const body = (req.body || {}) as { identifier?: string; password?: string };
    const rawIdentifier = String(body.identifier || '');
    const rawPassword = String(body.password || '');

    const idCandidates = buildIdentifierCandidatesServer(rawIdentifier);
    const pwCandidates = buildPasswordCandidatesServer(rawPassword);
    const cleanId = idCandidates[0] || cleanAuthTextServer(rawIdentifier);

    if (!cleanId || pwCandidates.length === 0) {
      res.json({
        ok: false,
        verified: true,
        error: 'කරුණාකර Username (හෝ NIC/Email) සහ Password ඇතුළත් කරන්න.',
      });
      return;
    }

    try {
      let sawRpcError = false;

      // 1. Admin verification
      for (const pwTry of pwCandidates.slice(0, 2)) {
        const { data: adminRes, error: adminErr } = await supabase.rpc('verify_admin_login', {
          p_username: cleanId,
          p_password: pwTry,
        });
        if (adminErr) sawRpcError = true;
        if (!adminErr && adminRes?.success && adminRes?.user) {
          let adminPaymentToken: string | null = null;
          try {
            const { data: sessRes } = await supabase.rpc('admin_create_payment_session', {
              p_username: adminRes.user.username || cleanId,
              p_password: pwTry,
            });
            if (sessRes?.success && typeof sessRes.token === 'string') {
              adminPaymentToken = sessRes.token;
            }
          } catch {
            // Safe fallback
          }
          res.json({ ok: true, role: 'admin', user: adminRes.user, adminPaymentToken });
          return;
        }
      }

      // 2. Student verification with normalized phone / NIC / whitespace candidates
      for (const idTry of idCandidates) {
        const { data: firstRes, error: firstErr } = await supabase.rpc('verify_student_login', {
          p_identifier: idTry,
          p_password: pwCandidates[0],
        });
        if (firstErr) {
          sawRpcError = true;
          continue;
        }
        if (firstRes?.success && firstRes?.student) {
          res.json({ ok: true, role: 'student', student: firstRes.student });
          return;
        }
        if (firstRes?.error === 'Invalid password') {
          for (let i = 1; i < pwCandidates.length; i++) {
            const { data: retryRes, error: retryErr } = await supabase.rpc('verify_student_login', {
              p_identifier: idTry,
              p_password: pwCandidates[i],
            });
            if (!retryErr && retryRes?.success && retryRes?.student) {
              res.json({ ok: true, role: 'student', student: retryRes.student });
              return;
            }
          }
          res.json({
            ok: false,
            verified: true,
            error:
              'ඇතුළත් කළ Username/NIC හෝ Password (WhatsApp අංකය) වැරදියි. කරුණාකර නැවත පරීක්ෂා කරන්න.',
          });
          return;
        }
      }

      if (!sawRpcError) {
        res.json({
          ok: false,
          verified: true,
          error:
            'ඇතුළත් කළ Username/NIC හෝ Password (WhatsApp අංකය) වැරදියි. කරුණාකර නැවත පරීක්ෂා කරන්න.',
        });
        return;
      }

      res.json({ ok: false, verified: false, error: 'Database RPC unavailable' });
    } catch (err) {
      res.status(502).json({
        ok: false,
        verified: false,
        error: err instanceof Error ? err.message : 'Auth proxy error',
      });
    }
  });

  app.post('/api/auth/register', async (req, res) => {
    const body = (req.body || {}) as {
      id?: string;
      name?: string;
      nic?: string;
      whatsapp?: string;
      email?: string;
      password?: string;
    };

    const cleanName = cleanAuthTextServer(String(body.name || ''));
    const cleanNicRaw = cleanAuthTextServer(String(body.nic || '')).replace(/\s+/g, '');
    const cleanNic = /^[0-9]{9}[vx]$/i.test(cleanNicRaw) ? cleanNicRaw.toUpperCase() : cleanNicRaw;
    const cleanWhatsapp = normalizeSriLankanPhoneServer(String(body.whatsapp || ''));
    const cleanEmailRaw = body.email ? cleanAuthTextServer(String(body.email)) : '';
    const cleanEmail = cleanEmailRaw || `${cleanWhatsapp.replace(/\D/g, '')}@epssrilanka.lk`;
    const cleanPassword = body.password
      ? normalizeSriLankanPhoneServer(String(body.password)) || cleanAuthTextServer(String(body.password))
      : cleanWhatsapp;
    const studentId = cleanAuthTextServer(String(body.id || '')) || `user_${Date.now()}`;

    if (!cleanName || !cleanNic || !cleanWhatsapp) {
      res.json({
        ok: false,
        verified: true,
        error: 'කරුණාකර නම, NIC අංකය සහ WhatsApp අංකය ඇතුළත් කරන්න.',
      });
      return;
    }

    try {
      const { data, error } = await supabase.rpc('register_student_account', {
        p_id: studentId,
        p_name: cleanName,
        p_nic: cleanNic,
        p_whatsapp: cleanWhatsapp,
        p_email: cleanEmail,
        p_password: cleanPassword,
      });

      if (!error && data?.success && data?.student) {
        res.json({ ok: true, student: data.student });
        return;
      }
      if (!error && data?.error) {
        res.json({ ok: false, verified: true, error: data.error });
        return;
      }
      res.json({ ok: false, verified: false, error: error?.message || 'Registration failed' });
    } catch (err) {
      res.status(502).json({
        ok: false,
        verified: false,
        error: err instanceof Error ? err.message : 'Register proxy error',
      });
    }
  });

  // --------------------------------------------------------------------------
  // Dictionary Endpoints
  // --------------------------------------------------------------------------
  app.get('/api/dictionary/popular', (_req, res) => {
    res.json({ ok: true, popularWords: getTopPopularWords() });
  });

  app.post('/api/dictionary/hit', (req, res) => {
    const body = req.body as Partial<PopularWordStat>;
    if (body && (body.korean || body.query)) {
      recordPopularHit(body);
    }
    res.json({ ok: true, popularWords: getTopPopularWords() });
  });

  app.get('/api/dictionary/quota', (req, res) => {
    const deviceId = String(req.query.deviceId || '').trim();
    if (!deviceId) {
      res.json({ ok: false, words: [] });
      return;
    }
    const q = getDeviceQuota(deviceId);
    res.json({ ok: true, date: q.date, words: q.words });
  });

  app.post('/api/dictionary/quota/increment', (req, res) => {
    const { deviceId, word, limit } = (req.body || {}) as {
      deviceId?: string;
      word?: string;
      limit?: number;
    };
    const cleanDev = (deviceId || '').trim();
    const cleanWord = (word || '').trim().toLowerCase();
    if (!cleanDev) {
      res.json({ ok: false });
      return;
    }
    const q = getDeviceQuota(cleanDev);
    if (cleanWord && !q.words.includes(cleanWord)) {
      if (typeof limit === 'number' && limit > 0 && q.words.length >= limit) {
        res.status(429).json({ ok: false, error: 'DAILY_LIMIT_REACHED' });
        return;
      }
      q.words.push(cleanWord);
    }
    res.json({ ok: true, date: q.date, words: q.words });
  });

  app.get('/api/dictionary/lookup', async (req, res) => {
    const query = String(req.query.q || '').trim();
    const preview = String(req.query.preview || '') === '1';
    const deviceId = String(req.query.deviceId || '').trim();
    const limit = Number(req.query.limit || 0);

    if (!query) {
      res.status(400).json({ ok: false, error: 'Missing query' });
      return;
    }

    if (!preview && deviceId && limit > 0) {
      const q = getDeviceQuota(deviceId);
      const norm = query.toLowerCase();
      if (!q.words.includes(norm) && q.words.length >= limit) {
        res.status(429).json({ ok: false, error: 'DAILY_LIMIT_REACHED' });
        return;
      }
    }

    if (!ai) {
      res.json({ ok: false, fallbackRequired: true });
      return;
    }

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: `Translate and explain this EPS-TOPIK vocabulary word/phrase for a Sri Lankan student: "${query}". Provide accurate Korean (Hangul), natural Sinhala meaning, concise English meaning, romanized pronunciation, Sinhala phonetic pronunciation, and an EPS-TOPIK category.`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              korean: { type: Type.STRING },
              sinhala: { type: Type.STRING },
              english: { type: Type.STRING },
              pronunciation: { type: Type.STRING },
              sinhalaPronunciation: { type: Type.STRING },
              category: { type: Type.STRING },
            },
            required: ['korean', 'sinhala', 'english', 'pronunciation', 'sinhalaPronunciation', 'category'],
          },
        },
      });
      const parsed = JSON.parse(response.text || '{}') as Partial<PopularWordStat>;
      if (!parsed.korean || !parsed.sinhala) {
        res.json({ ok: false });
        return;
      }
      const entry = {
        query,
        sourceLang: /[\uAC00-\uD7A3]/.test(query)
          ? 'ko'
          : /[\u0D80-\u0DFF]/.test(query)
          ? 'si'
          : 'en',
        korean: parsed.korean,
        sinhala: parsed.sinhala,
        english: parsed.english || '',
        pronunciation: parsed.pronunciation || '',
        sinhalaPronunciation: parsed.sinhalaPronunciation || '',
        category: parsed.category || 'general',
      };
      if (!preview) {
        recordPopularHit(entry);
      }
      res.json({ ok: true, entry, popularWords: getTopPopularWords() });
    } catch {
      res.json({ ok: false });
    }
  });

  app.get('/api/dictionary/tts', async (req, res) => {
    const text = String(req.query.text || '').trim().slice(0, 200);
    if (!text) {
      res.status(400).end();
      return;
    }
    try {
      const ttsUrl = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(
        text
      )}&tl=ko&client=tw-ob`;
      const upstream = await fetch(ttsUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0',
          Referer: 'https://translate.google.com/',
        },
      });
      if (!upstream.ok) {
        res.status(502).end();
        return;
      }
      res.setHeader('Content-Type', upstream.headers.get('content-type') || 'audio/mpeg');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      const buf = Buffer.from(await upstream.arrayBuffer());
      res.send(buf);
    } catch {
      res.status(502).end();
    }
  });

  // --------------------------------------------------------------------------
  // PDF Info / Proxy / Warm Endpoints
  // --------------------------------------------------------------------------
  app.get('/api/pdf-info', async (req, res) => {
    const rawUrl = String(req.query.url || '').trim();
    if (!isSafeExternalUrl(rawUrl)) {
      res.status(400).json({ ok: false, length: 0, acceptRanges: false, message: 'Invalid URL' });
      return;
    }
    try {
      const headRes = await fetch(rawUrl, { method: 'HEAD', redirect: 'follow' });
      const length = Number(headRes.headers.get('content-length') || 0);
      const acceptRanges = (headRes.headers.get('accept-ranges') || '').toLowerCase() === 'bytes';
      res.json({
        ok: headRes.ok,
        length: Number.isFinite(length) ? length : 0,
        acceptRanges,
      });
    } catch {
      res.json({ ok: false, length: 0, acceptRanges: false });
    }
  });

  app.get('/api/pdf-proxy', async (req, res) => {
    const rawUrl = String(req.query.url || '').trim();
    if (!isSafeExternalUrl(rawUrl)) {
      res.status(400).json({ error: 'Invalid URL' });
      return;
    }
    try {
      const headers: Record<string, string> = {};
      if (req.headers.range) {
        headers.Range = String(req.headers.range);
      }
      const upstream = await fetch(rawUrl, { headers, redirect: 'follow' });
      res.status(upstream.status);
      const passHeaders = ['content-type', 'content-length', 'content-range', 'accept-ranges'];
      for (const h of passHeaders) {
        const val = upstream.headers.get(h);
        if (val) res.setHeader(h, val);
      }
      if (!upstream.headers.get('content-type')) {
        res.setHeader('Content-Type', 'application/pdf');
      }
      const buf = Buffer.from(await upstream.arrayBuffer());
      res.send(buf);
    } catch {
      res.status(502).json({ error: 'Failed to proxy PDF' });
    }
  });

  app.post('/api/pdf-warm', (_req, res) => {
    res.json({ ok: true });
  });

  // --------------------------------------------------------------------------
  // Audio / ZIP Tracks Endpoints
  // --------------------------------------------------------------------------
  app.get('/api/zip-tracks', async (req, res) => {
    const rawUrl = String(req.query.url || '').trim();
    if (!isSafeExternalUrl(rawUrl)) {
      res.json({ isZip: false, tracks: [], errorCode: 'INVALID_URL' });
      return;
    }
    try {
      const upstream = await fetch(rawUrl, { redirect: 'follow' });
      if (!upstream.ok) {
        res.json({ isZip: false, tracks: [], errorCode: 'FETCH_FAILED' });
        return;
      }
      const ct = (upstream.headers.get('content-type') || '').toLowerCase();
      const lowerUrl = rawUrl.toLowerCase();
      const looksZip =
        ct.includes('zip') ||
        ct.includes('octet-stream') ||
        lowerUrl.includes('.zip');

      if (!looksZip && ct.startsWith('audio/')) {
        res.json({
          isZip: false,
          tracks: [{ name: path.basename(new URL(rawUrl).pathname) || 'Audio', url: rawUrl }],
        });
        return;
      }

      const buf = Buffer.from(await upstream.arrayBuffer());
      const zip = await JSZip.loadAsync(buf);
      const audioExts = /\.(mp3|wav|m4a|ogg|aac|flac|webm)$/i;
      const tracks = Object.keys(zip.files)
        .filter((name) => !zip.files[name].dir && audioExts.test(name))
        .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
        .map((entryName) => ({
          name: path.basename(entryName),
          entryPath: entryName,
          url: `/api/audio-proxy?url=${encodeURIComponent(rawUrl)}&entry=${encodeURIComponent(entryName)}`,
        }));

      res.json({ isZip: true, tracks });
    } catch {
      res.json({ isZip: false, tracks: [], errorCode: 'FETCH_FAILED' });
    }
  });

  app.get('/api/audio-proxy', async (req, res) => {
    const rawUrl = String(req.query.url || '').trim();
    const entry = String(req.query.entry || '').trim();
    if (!isSafeExternalUrl(rawUrl)) {
      res.status(400).end();
      return;
    }
    try {
      const upstream = await fetch(rawUrl, { redirect: 'follow' });
      if (!upstream.ok) {
        res.status(upstream.status).end();
        return;
      }
      const buf = Buffer.from(await upstream.arrayBuffer());
      if (entry) {
        const zip = await JSZip.loadAsync(buf);
        const file = zip.file(entry);
        if (!file) {
          res.status(404).end();
          return;
        }
        const entryBuf = await file.async('nodebuffer');
        res.setHeader('Content-Type', 'audio/mpeg');
        res.setHeader('Content-Length', String(entryBuf.length));
        res.send(entryBuf);
        return;
      }
      res.setHeader('Content-Type', upstream.headers.get('content-type') || 'audio/mpeg');
      res.send(buf);
    } catch {
      res.status(502).end();
    }
  });

  // --------------------------------------------------------------------------
  // Video Pack / Proxy Endpoints
  // --------------------------------------------------------------------------
  app.get('/api/video-pack', (_req, res) => {
    res.json({
      sourceType: 'single_video',
      totalVideos: 0,
      videos: [],
      errorCode: 'UNAVAILABLE_VIDEO_API',
    });
  });

  app.get('/api/video-proxy', async (req, res) => {
    const rawUrl = String(req.query.url || '').trim();
    if (!isSafeExternalUrl(rawUrl)) {
      res.status(400).end();
      return;
    }
    try {
      const headers: Record<string, string> = {};
      if (req.headers.range) headers.Range = String(req.headers.range);
      const upstream = await fetch(rawUrl, { headers, redirect: 'follow' });
      res.status(upstream.status);
      for (const h of ['content-type', 'content-length', 'content-range', 'accept-ranges']) {
        const val = upstream.headers.get(h);
        if (val) res.setHeader(h, val);
      }
      const buf = Buffer.from(await upstream.arrayBuffer());
      res.send(buf);
    } catch {
      res.status(502).end();
    }
  });

  // --------------------------------------------------------------------------
  // PayHere Endpoints
  // --------------------------------------------------------------------------
  app.post('/api/payhere/create-checkout-session', async (req, res) => {
    const merchantId = (process.env.PAYHERE_MERCHANT_ID || '').trim();
    const merchantSecret = (process.env.PAYHERE_MERCHANT_SECRET || '').trim();
    if (!merchantId || !merchantSecret) {
      res.json({ ok: false, error: 'PayHere merchant credentials not configured' });
      return;
    }

    const body = (req.body || {}) as {
      intentToken?: string;
      packageTier?: string;
      baseAmount?: number;
      promoCode?: string;
      fullName?: string;
      whatsapp?: string;
      email?: string;
      nic?: string;
      city?: string;
      origin?: string;
    };

    const promoCode = (body.promoCode || '').trim();
    const tier = (body.packageTier || 'silver').trim();
    let finalAmount = Number(body.baseAmount || 0);
    let publisherId: string | null = null;
    let originalAmount = finalAmount;
    let discountAmount = 0;

    if (promoCode) {
      const { data: promoRes } = await supabase.rpc('validate_promo_code_for_checkout', {
        p_promo_code: promoCode,
        p_package_tier: tier,
        p_base_price: finalAmount || null,
      });
      if (promoRes && promoRes.valid) {
        finalAmount = Number(promoRes.final_amount ?? finalAmount);
        originalAmount = Number(promoRes.original_amount ?? originalAmount);
        discountAmount = Number(promoRes.discount_amount ?? 0);
        publisherId = promoRes.publisher_id || null;
      }
    }

    const orderId = `EPS_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const amountFormatted = finalAmount.toFixed(2);
    const currency = 'LKR';
    const secretMd5 = crypto.createHash('md5').update(merchantSecret).digest('hex').toUpperCase();
    const hash = crypto
      .createHash('md5')
      .update(`${merchantId}${orderId}${amountFormatted}${currency}${secretMd5}`)
      .digest('hex')
      .toUpperCase();

    if (body.intentToken) {
      await supabase.rpc('register_payhere_checkout_intent', {
        p_intent_token: body.intentToken,
        p_full_name: body.fullName || 'EPS Student',
        p_whatsapp: body.whatsapp || '',
        p_email: body.email || null,
        p_nic: body.nic || null,
        p_city: body.city || null,
        p_package_tier: tier,
        p_amount: finalAmount,
        p_link_id: 'dynamic_checkout',
        p_link_title: `PayHere Checkout (${tier})`,
        p_pay_id: null,
        p_promo_code: promoCode || null,
        p_publisher_id: publisherId,
        p_original_amount: originalAmount,
        p_discount_amount: discountAmount,
      });
    }

    const origin = body.origin || process.env.APP_URL || `http://localhost:${PORT}`;
    const isSandbox = (process.env.PAYHERE_ENV || 'live').toLowerCase() === 'sandbox';
    const checkoutUrl = isSandbox
      ? 'https://sandbox.payhere.lk/pay/checkout'
      : 'https://www.payhere.lk/pay/checkout';

    const nameParts = (body.fullName || 'EPS Student').trim().split(/\s+/);
    const firstName = nameParts[0] || 'EPS';
    const lastName = nameParts.slice(1).join(' ') || 'Student';

    res.json({
      ok: true,
      mode: 'checkout_form',
      checkoutUrl,
      fields: {
        merchant_id: merchantId,
        return_url: `${origin}/thankyou`,
        cancel_url: `${origin}/?payhere_cancelled=1`,
        notify_url: `${origin}/api/payhere/notify`,
        order_id: orderId,
        items: `EPS Sri Lanka - ${tier.toUpperCase()}`,
        currency,
        amount: amountFormatted,
        first_name: firstName,
        last_name: lastName,
        email: body.email || 'student@epssrilanka.lk',
        phone: body.whatsapp || '',
        address: body.city || 'Colombo',
        city: body.city || 'Colombo',
        country: 'Sri Lanka',
        custom_1: body.intentToken || '',
        custom_2: tier,
        hash,
      },
    });
  });

  app.post('/api/payhere/notify', async (req, res) => {
    const payload = (req.body || {}) as Record<string, string>;
    const merchantId = payload.merchant_id || '';
    const orderId = payload.order_id || '';
    const payhereAmount = payload.payhere_amount || '';
    const payhereCurrency = payload.payhere_currency || '';
    const statusCode = Number(payload.status_code);
    const md5sig = (payload.md5sig || '').toUpperCase();
    const merchantSecret = (process.env.PAYHERE_MERCHANT_SECRET || '').trim();

    let verified = false;
    if (merchantSecret && md5sig) {
      const secretMd5 = crypto.createHash('md5').update(merchantSecret).digest('hex').toUpperCase();
      const expected = crypto
        .createHash('md5')
        .update(`${merchantId}${orderId}${payhereAmount}${payhereCurrency}${statusCode}${secretMd5}`)
        .digest('hex')
        .toUpperCase();
      verified = expected === md5sig;
    }

    await supabase.rpc('record_payhere_notification', {
      p_merchant_id: merchantId,
      p_order_id: orderId,
      p_payment_id: payload.payment_id || null,
      p_payhere_amount: payhereAmount ? Number(payhereAmount) : null,
      p_payhere_currency: payhereCurrency || null,
      p_status_code: Number.isFinite(statusCode) ? statusCode : null,
      p_status_message: payload.status_message || null,
      p_method: payload.method || null,
      p_md5sig_verified: verified,
      p_custom_1: payload.custom_1 || null,
      p_custom_2: payload.custom_2 || null,
      p_raw_payload: payload,
    });

    if (verified && statusCode === 2) {
      await supabase.rpc('auto_activate_payhere_order', {
        p_order_id: orderId,
        p_payment_id: payload.payment_id || null,
        p_intent_token: payload.custom_1 || null,
      });
    }

    res.status(200).send('OK');
  });

  app.post('/api/payhere/verify-payment', async (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const orderId = String(body.orderId || '').trim();
    const paymentId = String(body.paymentId || '').trim();
    const intentToken = String(body.intentToken || '').trim();

    if (orderId || paymentId) {
      const { data } = await supabase.rpc('auto_activate_payhere_order', {
        p_order_id: orderId || paymentId,
        p_payment_id: paymentId || null,
        p_intent_token: intentToken || null,
        p_full_name: body.fullName ? String(body.fullName) : null,
        p_whatsapp: body.whatsapp ? String(body.whatsapp) : null,
        p_email: body.email ? String(body.email) : null,
        p_nic: body.nic ? String(body.nic) : null,
        p_city: body.city ? String(body.city) : null,
        p_package_tier: body.packageTier ? String(body.packageTier) : null,
        p_amount: typeof body.amount === 'number' ? body.amount : null,
      });
      if (data && typeof data === 'object' && (data as { activated?: boolean }).activated) {
        res.json(data);
        return;
      }
    }

    if (intentToken) {
      const { data } = await supabase.rpc('verify_payhere_intent_status_and_activate', {
        p_intent_token: intentToken,
        p_whatsapp: body.whatsapp ? String(body.whatsapp) : null,
        p_email: body.email ? String(body.email) : null,
      });
      res.json(data || { success: false, activated: false });
      return;
    }

    res.json({ success: false, activated: false, reason: 'VERIFICATION_REQUIRED' });
  });

  app.post('/api/payhere/merchant-api', async (req, res) => {
    const authHeader = req.headers.authorization || '';
    const adminToken = authHeader.replace(/^Bearer\s+/i, '').trim();
    if (!adminToken) {
      res.status(401).json({ ok: false, error: 'Missing admin session token' });
      return;
    }

    const { data: verifyRes } = await supabase.rpc('verify_admin_payment_token', {
      p_admin_token: adminToken,
    });
    if (!verifyRes?.valid) {
      res.status(401).json({ ok: false, error: 'Admin session expired or invalid' });
      return;
    }

    const { action, orderId, paymentId } = (req.body || {}) as {
      action?: string;
      orderId?: string;
      paymentId?: string;
    };

    try {
      const { token, baseUrl } = await getPayHereAccessToken();
      if (action === 'search' || action === 'verify') {
        const ref = (orderId || paymentId || '').trim();
        const searchRes = await fetch(
          `${baseUrl}/payment/search?order_id=${encodeURIComponent(ref)}`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        const json = await searchRes.json().catch(() => ({}));
        res.json({ ok: searchRes.ok, data: json });
        return;
      }
      res.json({ ok: false, error: `Unsupported action: ${action || 'unknown'}` });
    } catch (err) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'PayHere Merchant API error',
      });
    }
  });

  // --------------------------------------------------------------------------
  // Authoritative Support Chat Engine (WebSocket + HTTP REST + Supabase)
  // --------------------------------------------------------------------------
  type ChatWs = WebSocket & {
    isAlive?: boolean;
    chatRole?: 'student' | 'admin';
    studentId?: string;
    adminId?: string;
  };

  const studentSockets = new Map<string, Set<ChatWs>>();
  const adminSockets = new Set<ChatWs>();
  let adminLastSeenAt = new Date().toISOString();

  const isAdminOnlineNow = () => adminSockets.size > 0;
  const isStudentOnlineNow = (studentId: string) => (studentSockets.get(studentId)?.size || 0) > 0;

  const sendWsJson = (ws: WebSocket, payload: unknown) => {
    if (ws.readyState === WebSocket.OPEN) {
      try {
        ws.send(JSON.stringify(payload));
      } catch {
        // Ignore closed socket writes
      }
    }
  };

  const broadcastToAdmins = (payload: unknown) => {
    for (const sock of adminSockets) {
      sendWsJson(sock, payload);
    }
  };

  const broadcastToStudent = (studentId: string, payload: unknown) => {
    const sockets = studentSockets.get(studentId);
    if (!sockets) return;
    for (const sock of sockets) {
      sendWsJson(sock, payload);
    }
  };

  const mapChatSessionRow = (row: Record<string, unknown>) => {
    const sId = String(row.student_id);
    const liveOnline = isStudentOnlineNow(sId);
    return {
      id: String(row.id),
      studentId: sId,
      studentName: String(row.student_name || 'Student'),
      studentUsername: String(row.student_username || ''),
      studentEmail: row.student_email ? String(row.student_email) : undefined,
      studentWhatsapp: row.student_whatsapp ? String(row.student_whatsapp) : undefined,
      studentPackageTier: String(row.student_package_tier || 'silver'),
      hasVideoPackageAccess: Boolean(row.has_video_package),
      status: row.status === 'ended' ? ('ended' as const) : ('active' as const),
      startedAt: String(row.started_at || new Date().toISOString()),
      endedAt: row.ended_at ? String(row.ended_at) : undefined,
      endedBy:
        row.ended_by === 'student' || row.ended_by === 'admin'
          ? (row.ended_by as 'student' | 'admin')
          : undefined,
      studentOnline: liveOnline || Boolean(row.student_is_online),
      studentLastSeenAt: String(row.student_last_seen_at || row.started_at || new Date().toISOString()),
      adminOnline: isAdminOnlineNow() || Boolean(row.admin_is_online),
      adminLastSeenAt: String(row.admin_last_seen_at || adminLastSeenAt),
      unreadForAdmin: Number(row.unread_for_admin || 0),
      unreadForStudent: Number(row.unread_for_student || 0),
      lastMessageText: row.last_message_text ? String(row.last_message_text) : undefined,
      lastMessageAt: row.last_message_at ? String(row.last_message_at) : undefined,
    };
  };

  const mapChatMessageRow = (row: Record<string, unknown>) => {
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
      senderRole: row.sender_role === 'admin' ? ('admin' as const) : ('student' as const),
      senderId: String(row.sender_id || ''),
      senderName: String(row.sender_name || ''),
      message: parsedText,
      attachmentName: attName,
      attachmentType: attType,
      attachmentData: attData,
      status: String(row.delivery_status || 'sent') as 'sent' | 'delivered' | 'read',
      createdAt: String(row.created_at || new Date().toISOString()),
      deliveredAt: row.delivered_at ? String(row.delivered_at) : undefined,
      readAt: row.read_at ? String(row.read_at) : undefined,
    };
  };

  const mapChatFeedbackRow = (f: Record<string, unknown>) => ({
    id: String(f.id),
    sessionId: String(f.session_id),
    studentId: String(f.student_id),
    studentName: String(f.student_name || 'Student'),
    studentUsername: String(f.student_username || ''),
    studentPackageTier: String(f.student_package_tier || 'silver'),
    rating: typeof f.rating === 'number' ? f.rating : null,
    feedbackText: f.feedback_text ? String(f.feedback_text) : undefined,
    skipped: Boolean(f.skipped),
    createdAt: String(f.created_at || new Date().toISOString()),
  });

  const getAdminPresencePayload = () => ({
    isOnline: isAdminOnlineNow(),
    lastSeenAt: adminLastSeenAt,
  });

  const fetchStudentChatState = async (studentId: string) => {
    const { data: sessRows } = await supabase
      .from('support_chat_sessions')
      .select('*')
      .eq('student_id', studentId)
      .eq('status', 'active')
      .order('started_at', { ascending: false })
      .limit(1);

    const row = Array.isArray(sessRows) && sessRows[0] ? (sessRows[0] as Record<string, unknown>) : null;
    if (!row) {
      return { session: null, messages: [] as ReturnType<typeof mapChatMessageRow>[] };
    }
    const session = mapChatSessionRow(row);
    const { data: msgRows } = await supabase
      .from('support_chat_messages')
      .select('*')
      .eq('session_id', session.id)
      .order('created_at', { ascending: true });

    const messages = Array.isArray(msgRows)
      ? msgRows.map((m) => mapChatMessageRow(m as Record<string, unknown>))
      : [];
    return { session, messages };
  };

  const openOrCreateStudentChatSession = async (studentId: string) => {
    const existing = await fetchStudentChatState(studentId);
    if (existing.session) {
      return existing;
    }

    const { data: studentRow } = await supabase
      .from('students')
      .select('id, name, username, email, whatsapp, package_tier, video_package_active')
      .eq('id', studentId)
      .maybeSingle();

    const nowIso = new Date().toISOString();
    const newId = `chat_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const insertPayload = {
      id: newId,
      student_id: studentId,
      student_name: String(studentRow?.name || 'EPS Student'),
      student_username: String(studentRow?.username || studentId),
      student_email: studentRow?.email ? String(studentRow.email) : null,
      student_whatsapp: studentRow?.whatsapp ? String(studentRow.whatsapp) : null,
      student_package_tier: String(studentRow?.package_tier || 'silver'),
      has_video_package: Boolean(studentRow?.video_package_active),
      status: 'active',
      started_at: nowIso,
      student_is_online: isStudentOnlineNow(studentId) || true,
      student_last_seen_at: nowIso,
      admin_is_online: isAdminOnlineNow(),
      admin_last_seen_at: adminLastSeenAt,
      unread_for_admin: 0,
      unread_for_student: 0,
    };

    const { data: createdRow, error } = await supabase
      .from('support_chat_sessions')
      .upsert(insertPayload)
      .select('*')
      .maybeSingle();

    if (error) {
      const retry = await fetchStudentChatState(studentId);
      if (retry.session) return retry;
      throw new Error(error.message || 'Failed to open chat session');
    }

    const session = mapChatSessionRow((createdRow || insertPayload) as Record<string, unknown>);
    broadcastToAdmins({ type: 'session:updated', session });
    return { session, messages: [] as ReturnType<typeof mapChatMessageRow>[] };
  };

  const insertAndBroadcastChatMessage = async (params: {
    id?: string;
    sessionId?: string;
    senderRole: 'student' | 'admin';
    studentId?: string;
    senderId?: string;
    senderName?: string;
    message?: string;
    attachmentName?: string;
    attachmentType?: string;
    attachmentData?: string;
  }) => {
    const cleanText = String(params.message || '').trim().slice(0, 2000);
    const hasAtt = Boolean(params.attachmentData || params.attachmentName);
    if (!cleanText && !hasAtt) {
      throw new Error('Empty message');
    }

    let sessionRow: Record<string, unknown> | null = null;
    if (params.sessionId) {
      const { data } = await supabase
        .from('support_chat_sessions')
        .select('*')
        .eq('id', params.sessionId)
        .eq('status', 'active')
        .maybeSingle();
      if (data) sessionRow = data as Record<string, unknown>;
    }

    if (!sessionRow && params.senderRole === 'student' && params.studentId) {
      const opened = await openOrCreateStudentChatSession(params.studentId);
      const { data: refetch } = await supabase
        .from('support_chat_sessions')
        .select('*')
        .eq('id', opened.session.id)
        .maybeSingle();
      sessionRow = (refetch || null) as Record<string, unknown> | null;
    }

    if (!sessionRow) {
      throw new Error('Active support chat session not found');
    }

    const activeSessionId = String(sessionRow.id);
    const activeStudentId = String(sessionRow.student_id);
    const msgId =
      params.id && String(params.id).trim()
        ? String(params.id).trim()
        : `cmsg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    // Idempotency: if this message ID already exists (HTTP + WS retry), return existing without duplicating
    const { data: existingMsgRow } = await supabase
      .from('support_chat_messages')
      .select('*')
      .eq('id', msgId)
      .maybeSingle();

    if (existingMsgRow) {
      const existingMsg = mapChatMessageRow(existingMsgRow as Record<string, unknown>);
      const existingSess = mapChatSessionRow(sessionRow);
      return { message: existingMsg, session: existingSess };
    }

    const nowIso = new Date().toISOString();
    const recipientOnline =
      params.senderRole === 'student' ? isAdminOnlineNow() : isStudentOnlineNow(activeStudentId);
    const deliveryStatus = recipientOnline ? 'delivered' : 'sent';
    const finalMessageText =
      cleanText || (params.attachmentName ? `📎 ${params.attachmentName}` : 'Attachment');

    const senderId =
      params.senderId || (params.senderRole === 'student' ? activeStudentId : 'admin_master');
    const senderName =
      params.senderName ||
      (params.senderRole === 'student'
        ? String(sessionRow.student_name || 'Student')
        : 'EPS Sri Lanka Support');

    const { error: insErr } = await supabase.from('support_chat_messages').insert({
      id: msgId,
      session_id: activeSessionId,
      sender_role: params.senderRole,
      sender_id: senderId,
      sender_name: senderName,
      message: finalMessageText,
      attachment_name: params.attachmentName || null,
      attachment_type: params.attachmentType || null,
      attachment_data: params.attachmentData || null,
      delivery_status: deliveryStatus,
      created_at: nowIso,
      delivered_at: recipientOnline ? nowIso : null,
    });

    if (insErr) {
      // Handle race condition duplicate primary key cleanly
      const { data: raceRow } = await supabase
        .from('support_chat_messages')
        .select('*')
        .eq('id', msgId)
        .maybeSingle();
      if (raceRow) {
        return {
          message: mapChatMessageRow(raceRow as Record<string, unknown>),
          session: mapChatSessionRow(sessionRow),
        };
      }
      throw new Error(insErr.message || 'Failed to save message');
    }

    const sessionUpdate: Record<string, unknown> = {
      last_message_text: finalMessageText,
      last_message_at: nowIso,
    };
    if (params.senderRole === 'student') {
      sessionUpdate.student_is_online = true;
      sessionUpdate.student_last_seen_at = nowIso;
      sessionUpdate.unread_for_admin = Number(sessionRow.unread_for_admin || 0) + 1;
    } else {
      sessionUpdate.admin_is_online = true;
      sessionUpdate.admin_last_seen_at = nowIso;
      adminLastSeenAt = nowIso;
      sessionUpdate.unread_for_student = Number(sessionRow.unread_for_student || 0) + 1;
    }

    const { data: updatedSessRow } = await supabase
      .from('support_chat_sessions')
      .update(sessionUpdate)
      .eq('id', activeSessionId)
      .select('*')
      .maybeSingle();

    const session = mapChatSessionRow((updatedSessRow || { ...sessionRow, ...sessionUpdate }) as Record<string, unknown>);
    const message = {
      id: msgId,
      sessionId: activeSessionId,
      senderRole: params.senderRole,
      senderId,
      senderName,
      message: finalMessageText,
      attachmentName: params.attachmentName,
      attachmentType: params.attachmentType,
      attachmentData: params.attachmentData,
      status: deliveryStatus as 'sent' | 'delivered' | 'read',
      createdAt: nowIso,
      deliveredAt: recipientOnline ? nowIso : undefined,
    };

    const eventPayload = {
      type: 'message:new',
      message,
      session,
      notifyPriority: params.senderRole === 'student' && session.studentPackageTier === 'premium',
    };

    broadcastToAdmins(eventPayload);
    broadcastToStudent(session.studentId, eventPayload);

    return { message, session };
  };

  const markChatSessionRead = async (sessionId: string, readerRole: 'student' | 'admin') => {
    const nowIso = new Date().toISOString();
    const targetSenderRole = readerRole === 'admin' ? 'student' : 'admin';

    const { data: updatedMsgs } = await supabase
      .from('support_chat_messages')
      .update({ delivery_status: 'read', read_at: nowIso })
      .eq('session_id', sessionId)
      .eq('sender_role', targetSenderRole)
      .neq('delivery_status', 'read')
      .select('id');

    const { data: updatedSess } = await supabase
      .from('support_chat_sessions')
      .update(readerRole === 'admin' ? { unread_for_admin: 0 } : { unread_for_student: 0 })
      .eq('id', sessionId)
      .select('*')
      .maybeSingle();

    if (updatedSess) {
      const session = mapChatSessionRow(updatedSess as Record<string, unknown>);
      const messageIds = Array.isArray(updatedMsgs)
        ? updatedMsgs.map((m) => String((m as { id: string }).id))
        : [];
      const payload = {
        type: 'messages:read',
        sessionId,
        readerRole,
        readAt: nowIso,
        messageIds,
        session,
      };
      broadcastToAdmins(payload);
      broadcastToStudent(session.studentId, payload);
    }
  };

  const endSupportChatSession = async (sessionId: string) => {
    const { data: sessRow } = await supabase
      .from('support_chat_sessions')
      .select('*')
      .eq('id', sessionId)
      .maybeSingle();

    const { data: msgRows } = await supabase
      .from('support_chat_messages')
      .select('attachment_data')
      .eq('session_id', sessionId);

    if (Array.isArray(msgRows)) {
      const storagePaths: string[] = [];
      for (const r of msgRows as Array<{ attachment_data?: string | null }>) {
        const val = r.attachment_data || '';
        const match = val.match(/\/storage\/v1\/object\/public\/payment-slips\/(.+)$/);
        if (match?.[1]) {
          storagePaths.push(decodeURIComponent(match[1].split('?')[0]));
        }
      }
      if (storagePaths.length > 0) {
        await supabase.storage.from('payment-slips').remove(Array.from(new Set(storagePaths)));
      }
    }

    await supabase.from('support_chat_messages').delete().eq('session_id', sessionId);

    const nowIso = new Date().toISOString();
    const { data: endedRow } = await supabase
      .from('support_chat_sessions')
      .update({
        status: 'ended',
        ended_at: nowIso,
        ended_by: 'admin',
        unread_for_admin: 0,
        unread_for_student: 0,
        last_message_text: null,
      })
      .eq('id', sessionId)
      .select('*')
      .maybeSingle();

    const session = endedRow
      ? mapChatSessionRow(endedRow as Record<string, unknown>)
      : sessRow
      ? mapChatSessionRow({ ...(sessRow as Record<string, unknown>), status: 'ended', ended_at: nowIso })
      : null;

    const payload = { type: 'session:ended', sessionId, session };
    broadcastToAdmins(payload);
    if (session?.studentId) {
      broadcastToStudent(session.studentId, payload);
    }
  };

  const submitSupportChatFeedback = async (params: {
    sessionId: string;
    studentId: string;
    rating: number | null;
    feedbackText?: string;
    skipped: boolean;
  }) => {
    const { data: studentRow } = await supabase
      .from('students')
      .select('name, username, package_tier')
      .eq('id', params.studentId)
      .maybeSingle();

    const fbRow = {
      id: `chatfb_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      session_id: params.sessionId,
      student_id: params.studentId,
      student_name: String(studentRow?.name || 'EPS Student'),
      student_username: String(studentRow?.username || params.studentId),
      student_package_tier: String(studentRow?.package_tier || 'silver'),
      rating: params.skipped ? null : params.rating,
      feedback_text: params.skipped ? null : params.feedbackText || null,
      skipped: params.skipped,
      created_at: new Date().toISOString(),
    };

    await supabase.from('support_chat_feedback').insert(fbRow);
    const feedback = mapChatFeedbackRow(fbRow);
    broadcastToStudent(params.studentId, { type: 'feedback:ack', sessionId: params.sessionId });
    broadcastToAdmins({ type: 'feedback:new', feedback });
    return feedback;
  };

  const getAdminChatBootstrap = async () => {
    const [sessRes, msgRes, fbRes] = await Promise.all([
      supabase
        .from('support_chat_sessions')
        .select('*')
        .eq('status', 'active')
        .order('last_message_at', { ascending: false, nullsFirst: false })
        .order('started_at', { ascending: false }),
      supabase.from('support_chat_messages').select('*').order('created_at', { ascending: true }),
      supabase
        .from('support_chat_feedback')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100),
    ]);

    const sessions = Array.isArray(sessRes.data)
      ? sessRes.data.map((r) => mapChatSessionRow(r as Record<string, unknown>))
      : [];
    const activeIds = new Set(sessions.map((s) => s.id));
    const messagesBySession: Record<string, ReturnType<typeof mapChatMessageRow>[]> = {};

    if (Array.isArray(msgRes.data)) {
      for (const raw of msgRes.data) {
        const m = mapChatMessageRow(raw as Record<string, unknown>);
        if (!activeIds.has(m.sessionId)) continue;
        if (!messagesBySession[m.sessionId]) messagesBySession[m.sessionId] = [];
        messagesBySession[m.sessionId].push(m);
      }
    }

    const feedbackList = Array.isArray(fbRes.data)
      ? fbRes.data.map((f) => mapChatFeedbackRow(f as Record<string, unknown>))
      : [];

    const studentsPresence: Record<string, { isOnline: boolean; lastSeenAt: string }> = {};
    for (const s of sessions) {
      studentsPresence[s.studentId] = {
        isOnline: isStudentOnlineNow(s.studentId) || s.studentOnline,
        lastSeenAt: s.studentLastSeenAt,
      };
    }

    return { sessions, messagesBySession, feedbackList, studentsPresence };
  };

  // HTTP REST Support Chat Endpoints (Authoritative & synced live to WebSockets)
  app.get('/api/chat/student/:studentId', async (req, res) => {
    try {
      const studentId = String(req.params.studentId || '').trim();
      if (!studentId) {
        res.status(400).json({ ok: false, error: 'Missing studentId' });
        return;
      }
      const state = await fetchStudentChatState(studentId);
      res.json({
        ok: true,
        session: state.session,
        messages: state.messages,
        awaitingFeedbackSession: null,
        adminPresence: getAdminPresencePayload(),
      });
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'Chat fetch error' });
    }
  });

  app.post('/api/chat/session/open', async (req, res) => {
    try {
      const studentId = String((req.body || {}).studentId || '').trim();
      if (!studentId) {
        res.status(400).json({ ok: false, error: 'Missing studentId' });
        return;
      }
      const state = await openOrCreateStudentChatSession(studentId);
      res.json({
        ok: true,
        session: state.session,
        messages: state.messages,
        adminPresence: getAdminPresencePayload(),
      });
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'Session open error' });
    }
  });

  app.post('/api/chat/message/send', async (req, res) => {
    try {
      const body = (req.body || {}) as {
        id?: string;
        messageId?: string;
        sessionId?: string;
        senderRole?: 'student' | 'admin';
        studentId?: string;
        senderId?: string;
        senderName?: string;
        message?: string;
        attachmentName?: string;
        attachmentType?: string;
        attachmentData?: string;
      };
      const senderRole = body.senderRole === 'admin' ? 'admin' : 'student';
      const result = await insertAndBroadcastChatMessage({
        id: body.id || body.messageId,
        sessionId: body.sessionId,
        senderRole,
        studentId: body.studentId || body.senderId,
        senderId: body.senderId,
        senderName: body.senderName,
        message: body.message,
        attachmentName: body.attachmentName,
        attachmentType: body.attachmentType,
        attachmentData: body.attachmentData,
      });
      res.json({ ok: true, message: result.message, session: result.session });
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'Message send error' });
    }
  });

  app.post('/api/chat/session/:sessionId/read', async (req, res) => {
    try {
      const sessionId = String(req.params.sessionId || '').trim();
      const readerRole = (req.body || {}).readerRole === 'admin' ? 'admin' : 'student';
      if (sessionId) {
        await markChatSessionRead(sessionId, readerRole);
      }
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'Read receipt error' });
    }
  });

  app.post('/api/chat/session/:sessionId/end', async (req, res) => {
    try {
      const sessionId = String(req.params.sessionId || '').trim();
      if (sessionId) {
        await endSupportChatSession(sessionId);
      }
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'End session error' });
    }
  });

  app.post('/api/chat/feedback', async (req, res) => {
    try {
      const body = (req.body || {}) as {
        sessionId?: string;
        studentId?: string;
        rating?: number | null;
        feedbackText?: string;
        skipped?: boolean;
      };
      if (!body.sessionId || !body.studentId) {
        res.status(400).json({ ok: false, error: 'Missing sessionId or studentId' });
        return;
      }
      const feedback = await submitSupportChatFeedback({
        sessionId: String(body.sessionId),
        studentId: String(body.studentId),
        rating: typeof body.rating === 'number' ? body.rating : null,
        feedbackText: body.feedbackText ? String(body.feedbackText) : undefined,
        skipped: Boolean(body.skipped),
      });
      res.json({ ok: true, feedback });
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'Feedback error' });
    }
  });

  app.get('/api/chat/admin/bootstrap', async (_req, res) => {
    try {
      const bootstrap = await getAdminChatBootstrap();
      res.json({ ok: true, ...bootstrap });
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'Bootstrap error' });
    }
  });

  // --------------------------------------------------------------------------
  // Vite Dev Middleware or Static Production Build
  // --------------------------------------------------------------------------
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (request, socket, head) => {
    try {
      const parsed = new URL(request.url || '/', `http://localhost:${PORT}`);
      if (parsed.pathname !== '/ws/support-chat') {
        return;
      }
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    } catch {
      socket.destroy();
    }
  });

  wss.on('connection', async (rawWs, req) => {
    const ws = rawWs as ChatWs;
    ws.isAlive = true;

    const parsed = new URL(req.url || '/', `http://localhost:${PORT}`);
    const role = parsed.searchParams.get('role') === 'admin' ? 'admin' : 'student';
    const studentId = (parsed.searchParams.get('studentId') || '').trim();
    const adminId = (parsed.searchParams.get('adminId') || 'admin_master').trim();

    ws.chatRole = role;
    ws.studentId = studentId;
    ws.adminId = adminId;

    ws.on('pong', () => {
      ws.isAlive = true;
    });

    if (role === 'admin') {
      adminSockets.add(ws);
      const nowIso = new Date().toISOString();
      adminLastSeenAt = nowIso;

      // Mark admin online in active sessions & deliver any queued student messages
      await supabase
        .from('support_chat_sessions')
        .update({ admin_is_online: true, admin_last_seen_at: nowIso })
        .eq('status', 'active');

      for (const sId of studentSockets.keys()) {
        broadcastToStudent(sId, {
          type: 'presence:update',
          targetRole: 'admin',
          isOnline: true,
          lastSeenAt: nowIso,
        });
      }

      const { data: undelivered } = await supabase
        .from('support_chat_messages')
        .update({ delivery_status: 'delivered', delivered_at: nowIso })
        .eq('sender_role', 'student')
        .eq('delivery_status', 'sent')
        .select('id, session_id');

      if (Array.isArray(undelivered) && undelivered.length > 0) {
        const bySess = new Map<string, string[]>();
        for (const u of undelivered as Array<{ id: string; session_id: string }>) {
          const list = bySess.get(u.session_id) || [];
          list.push(u.id);
          bySess.set(u.session_id, list);
        }
        const bootstrap = await getAdminChatBootstrap();
        for (const sess of bootstrap.sessions) {
          const ids = bySess.get(sess.id);
          if (ids?.length) {
            broadcastToStudent(sess.studentId, {
              type: 'messages:delivered',
              sessionId: sess.id,
              messageIds: ids,
              deliveredAt: nowIso,
            });
          }
        }
        sendWsJson(ws, { type: 'init:admin', ...bootstrap });
      } else {
        const bootstrap = await getAdminChatBootstrap();
        sendWsJson(ws, { type: 'init:admin', ...bootstrap });
      }
    } else if (studentId) {
      const set = studentSockets.get(studentId) || new Set<ChatWs>();
      set.add(ws);
      studentSockets.set(studentId, set);

      const nowIso = new Date().toISOString();
      await supabase
        .from('students')
        .update({ is_online: true, last_seen_at: nowIso })
        .eq('id', studentId);

      await supabase
        .from('support_chat_sessions')
        .update({ student_is_online: true, student_last_seen_at: nowIso })
        .eq('student_id', studentId)
        .eq('status', 'active');

      broadcastToAdmins({
        type: 'presence:update',
        targetRole: 'student',
        studentId,
        isOnline: true,
        lastSeenAt: nowIso,
      });

      const state = await fetchStudentChatState(studentId);
      if (state.session) {
        const { data: undelivered } = await supabase
          .from('support_chat_messages')
          .update({ delivery_status: 'delivered', delivered_at: nowIso })
          .eq('session_id', state.session.id)
          .eq('sender_role', 'admin')
          .eq('delivery_status', 'sent')
          .select('id');

        if (Array.isArray(undelivered) && undelivered.length > 0) {
          broadcastToAdmins({
            type: 'messages:delivered',
            sessionId: state.session.id,
            messageIds: undelivered.map((u) => String((u as { id: string }).id)),
            deliveredAt: nowIso,
          });
        }
      }

      sendWsJson(ws, {
        type: 'init:student',
        session: state.session,
        messages: state.messages,
        awaitingFeedbackSession: null,
        adminPresence: getAdminPresencePayload(),
      });
    }

    ws.on('message', async (rawBuf) => {
      try {
        const msgData = JSON.parse(String(rawBuf)) as Record<string, unknown>;
        const type = String(msgData.type || '');

        switch (type) {
          case 'ping': {
            ws.isAlive = true;
            sendWsJson(ws, { type: 'pong', ts: Date.now() });
            break;
          }
          case 'session:open': {
            if (ws.chatRole === 'student' && ws.studentId) {
              const opened = await openOrCreateStudentChatSession(ws.studentId);
              sendWsJson(ws, {
                type: 'session:opened',
                session: opened.session,
                messages: opened.messages,
                adminPresence: getAdminPresencePayload(),
              });
            }
            break;
          }
          case 'message:send': {
            await insertAndBroadcastChatMessage({
              id: msgData.id ? String(msgData.id) : msgData.messageId ? String(msgData.messageId) : undefined,
              sessionId: msgData.sessionId ? String(msgData.sessionId) : undefined,
              senderRole: ws.chatRole === 'admin' ? 'admin' : 'student',
              studentId: ws.studentId,
              senderId: msgData.senderId ? String(msgData.senderId) : ws.studentId || ws.adminId,
              senderName: msgData.senderName ? String(msgData.senderName) : undefined,
              message: msgData.message ? String(msgData.message) : '',
              attachmentName: msgData.attachmentName ? String(msgData.attachmentName) : undefined,
              attachmentType: msgData.attachmentType ? String(msgData.attachmentType) : undefined,
              attachmentData: msgData.attachmentData ? String(msgData.attachmentData) : undefined,
            });
            break;
          }
          case 'messages:read': {
            const sessionId = String(msgData.sessionId || '').trim();
            if (sessionId) {
              await markChatSessionRead(sessionId, ws.chatRole === 'admin' ? 'admin' : 'student');
            }
            break;
          }
          case 'typing': {
            const sessionId = String(msgData.sessionId || '').trim();
            const isTyping = Boolean(msgData.isTyping);
            if (!sessionId) break;
            if (ws.chatRole === 'student') {
              broadcastToAdmins({
                type: 'typing:update',
                role: 'student',
                sessionId,
                isTyping,
              });
            } else {
              const { data: sRow } = await supabase
                .from('support_chat_sessions')
                .select('student_id')
                .eq('id', sessionId)
                .maybeSingle();
              if (sRow?.student_id) {
                broadcastToStudent(String(sRow.student_id), {
                  type: 'typing:update',
                  role: 'admin',
                  sessionId,
                  isTyping,
                });
              }
            }
            break;
          }
          case 'session:end': {
            if (ws.chatRole === 'admin') {
              const sessionId = String(msgData.sessionId || '').trim();
              if (sessionId) {
                await endSupportChatSession(sessionId);
              }
            }
            break;
          }
          case 'feedback:submit': {
            if (ws.chatRole === 'student' && ws.studentId) {
              const sessionId = String(msgData.sessionId || '').trim();
              if (sessionId) {
                await submitSupportChatFeedback({
                  sessionId,
                  studentId: ws.studentId,
                  rating: typeof msgData.rating === 'number' ? msgData.rating : null,
                  feedbackText: msgData.feedbackText ? String(msgData.feedbackText) : undefined,
                  skipped: Boolean(msgData.skipped),
                });
              }
            }
            break;
          }
        }
      } catch {
        // Ignore malformed client WS messages
      }
    });

    ws.on('close', async () => {
      const nowIso = new Date().toISOString();
      if (ws.chatRole === 'admin') {
        adminSockets.delete(ws);
        if (!isAdminOnlineNow()) {
          adminLastSeenAt = nowIso;
          await supabase
            .from('support_chat_sessions')
            .update({ admin_is_online: false, admin_last_seen_at: nowIso })
            .eq('status', 'active');
          for (const sId of studentSockets.keys()) {
            broadcastToStudent(sId, {
              type: 'presence:update',
              targetRole: 'admin',
              isOnline: false,
              lastSeenAt: nowIso,
            });
          }
        }
      } else if (ws.studentId) {
        const set = studentSockets.get(ws.studentId);
        if (set) {
          set.delete(ws);
          if (set.size === 0) {
            studentSockets.delete(ws.studentId);
          }
        }
        if (!isStudentOnlineNow(ws.studentId)) {
          await supabase
            .from('students')
            .update({ is_online: false, last_seen_at: nowIso })
            .eq('id', ws.studentId);
          await supabase
            .from('support_chat_sessions')
            .update({ student_is_online: false, student_last_seen_at: nowIso })
            .eq('student_id', ws.studentId)
            .eq('status', 'active');
          broadcastToAdmins({
            type: 'presence:update',
            targetRole: 'student',
            studentId: ws.studentId,
            isOnline: false,
            lastSeenAt: nowIso,
          });
        }
      }
    });
  });

  // Prune dead/half-open mobile sockets promptly every 30s
  const heartbeatInterval = setInterval(() => {
    for (const rawClient of wss.clients) {
      const client = rawClient as ChatWs;
      if (client.isAlive === false) {
        client.terminate();
        continue;
      }
      client.isAlive = false;
      try {
        client.ping();
      } catch {
        // Ignore ping errors on closing sockets
      }
    }
  }, 30000);

  wss.on('close', () => clearInterval(heartbeatInterval));

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`EPS Sri Lanka server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
