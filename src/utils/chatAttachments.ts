import { supabase } from '../lib/supabase';

export interface PreparedAttachment {
  attachmentName: string;
  attachmentType: string;
  attachmentData: string;
}

const MAX_PDF_BYTES = 3.5 * 1024 * 1024;
const MAX_FALLBACK_IMAGE_BYTES = 3.5 * 1024 * 1024;
export const SUPPORT_ATTACHMENTS_BUCKET = 'payment-slips';

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('ගොනුව කියවීමට නොහැකි විය.'));
      }
    };
    reader.onerror = () => reject(new Error('ගොනුව කියවීමට නොහැකි විය.'));
    reader.readAsDataURL(file);
  });
}

function compressImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const maxSide = 1280;
        let { width, height } = img;
        if (width > maxSide || height > maxSide) {
          const ratio = Math.min(maxSide / width, maxSide / height);
          width = Math.max(1, Math.round(width * ratio));
          height = Math.max(1, Math.round(height * ratio));
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          readFileAsDataUrl(file).then(resolve).catch(reject);
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
        URL.revokeObjectURL(objectUrl);
        resolve(dataUrl);
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('රූපය සැකසීමට නොහැකි විය.'));
    };
    img.src = objectUrl;
  });
}

export async function prepareSupportAttachment(file: File): Promise<PreparedAttachment> {
  const lowerName = (file.name || '').toLowerCase();
  const isPdf = file.type === 'application/pdf' || lowerName.endsWith('.pdf');
  const isImage = file.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|heic|heif)$/i.test(lowerName);

  if (!isPdf && !isImage) {
    throw new Error('කරුණාකර PDF ගොනුවක් හෝ Screenshot / ඡායාරූපයක් (JPG, PNG, WebP) පමණක් තෝරන්න.');
  }

  if (isPdf) {
    if (file.size > MAX_PDF_BYTES) {
      throw new Error('PDF ගොනුව 3.5 MB ට වඩා කුඩා විය යුතුය.');
    }
    const dataUrl = await readFileAsDataUrl(file);
    return {
      attachmentName: file.name || 'document.pdf',
      attachmentType: 'application/pdf',
      attachmentData: dataUrl,
    };
  }

  // Image / Mobile Screenshot
  try {
    const compressed = await compressImageFile(file);
    return {
      attachmentName: file.name || 'screenshot.jpg',
      attachmentType: 'image/jpeg',
      attachmentData: compressed,
    };
  } catch {
    if (file.size > MAX_FALLBACK_IMAGE_BYTES) {
      throw new Error('රූප ගොනුව 3.5 MB ට වඩා කුඩා විය යුතුය.');
    }
    const raw = await readFileAsDataUrl(file);
    return {
      attachmentName: file.name || 'screenshot.png',
      attachmentType: file.type || 'image/png',
      attachmentData: raw,
    };
  }
}

export function extractPaymentSlipsStoragePath(urlOrPath?: string | null): string | null {
  if (!urlOrPath || typeof urlOrPath !== 'string') return null;
  const trimmed = urlOrPath.trim();
  if (!trimmed || trimmed.startsWith('data:')) return null;

  const publicMatch = trimmed.match(/\/storage\/v1\/object\/public\/payment-slips\/(.+)$/);
  if (publicMatch?.[1]) {
    return decodeURIComponent(publicMatch[1].split('?')[0]);
  }
  if (/^(slips|support-tickets|live-chat)\//.test(trimmed)) {
    return trimmed.split('?')[0];
  }
  return null;
}

function dataUrlToBlob(dataUrl: string, fallbackType?: string): { blob: Blob; contentType: string } {
  const match = dataUrl.match(/^data:([^;]+);base64,(.*)$/);
  if (!match) {
    throw new Error('වලංගු නොවන ගොනු දත්ත ආකෘතියකි.');
  }
  const contentType = match[1] || fallbackType || 'application/octet-stream';
  const binary = atob(match[2]);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return { blob: new Blob([bytes], { type: contentType }), contentType };
}

function buildSafeStorageFileName(rawName: string, contentType: string): string {
  const extFromMime =
    contentType === 'application/pdf'
      ? 'pdf'
      : contentType === 'image/png'
      ? 'png'
      : contentType === 'image/webp'
      ? 'webp'
      : 'jpg';
  const cleanBase = (rawName || 'attachment')
    .replace(/\.[^/.]+$/, '')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 48);
  return `${cleanBase || 'file'}.${extFromMime}`;
}

export async function uploadSupportAttachmentToStorage(params: {
  folder: 'support-tickets' | 'live-chat';
  entityId: string;
  prepared: PreparedAttachment;
}): Promise<PreparedAttachment> {
  const { folder, entityId, prepared } = params;
  if (!prepared.attachmentData) return prepared;

  // Already a Storage public URL
  if (!prepared.attachmentData.startsWith('data:')) {
    return prepared;
  }

  const { blob, contentType } = dataUrlToBlob(prepared.attachmentData, prepared.attachmentType);
  const safeEntity = entityId.replace(/[^a-zA-Z0-9_-]/g, '_');
  const safeFile = buildSafeStorageFileName(prepared.attachmentName, contentType);
  const storagePath = `${folder}/${safeEntity}_${Date.now()}_${safeFile}`;

  const { error } = await supabase.storage
    .from(SUPPORT_ATTACHMENTS_BUCKET)
    .upload(storagePath, blob, {
      contentType,
      cacheControl: '3600',
      upsert: true,
    });

  if (error) {
    throw new Error(`ගොනුව Supabase Storage වෙත උඩුගත කිරීම අසාර්ථකයි: ${error.message}`);
  }

  const { data } = supabase.storage.from(SUPPORT_ATTACHMENTS_BUCKET).getPublicUrl(storagePath);
  if (!data?.publicUrl) {
    throw new Error('Supabase Storage URL ලබාගැනීමට නොහැකි විය.');
  }

  return {
    attachmentName: prepared.attachmentName,
    attachmentType: contentType,
    attachmentData: data.publicUrl,
  };
}

export async function deleteSupportAttachmentsFromStorage(
  urlsOrPaths: Array<string | null | undefined>
): Promise<void> {
  const paths = Array.from(
    new Set(
      urlsOrPaths
        .map((u) => extractPaymentSlipsStoragePath(u))
        .filter((p): p is string => Boolean(p))
    )
  );
  if (paths.length === 0) return;

  const { error } = await supabase.storage.from(SUPPORT_ATTACHMENTS_BUCKET).remove(paths);
  if (error) {
    console.warn('[Storage] Failed removing support attachments:', error.message);
  }
}

export function getAttachmentDownloadHref(src: string, fileName?: string): string {
  if (!src) return '';
  if (src.includes('/storage/v1/object/public/')) {
    const cleanName = (fileName || 'attachment').trim();
    const sep = src.includes('?') ? '&' : '?';
    return `${src}${sep}download=${encodeURIComponent(cleanName)}`;
  }
  return src;
}

export function formatWhatsAppDirectUrl(rawPhone: string, prefillMessage: string): string {
  const digits = (rawPhone || '').replace(/\D/g, '');
  let normalized = digits;
  if (digits.startsWith('0') && digits.length === 10) {
    normalized = `94${digits.slice(1)}`;
  } else if (digits.length === 9 && digits.startsWith('7')) {
    normalized = `94${digits}`;
  } else if (!digits.startsWith('94') && digits.length > 0 && digits.length <= 10) {
    normalized = digits;
  }
  const encodedMsg = encodeURIComponent(prefillMessage);
  return normalized ? `https://wa.me/${normalized}?text=${encodedMsg}` : `https://wa.me/?text=${encodedMsg}`;
}
