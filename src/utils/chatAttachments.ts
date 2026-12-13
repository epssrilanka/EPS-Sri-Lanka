import { callGateway } from './gatewayClient';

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
  const isImage =
    file.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|heic|heif)$/i.test(lowerName);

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
  if (/^(slips|support-tickets|live-chat|lecturer-photos)\//.test(trimmed)) {
    return trimmed.split('?')[0];
  }
  return null;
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

  const res = await callGateway<{
    attachmentName?: string;
    attachmentType?: string;
    attachmentData?: string;
  }>('upload_support_attachment', {
    folder,
    entityId,
    attachmentName: prepared.attachmentName,
    attachmentType: prepared.attachmentType,
    attachmentData: prepared.attachmentData,
  });

  if (!res.ok) {
    throw new Error(res.error || 'ගොනුව උඩුගත කිරීම අසාර්ථකයි.');
  }

  return {
    attachmentName: res.attachmentName || prepared.attachmentName,
    attachmentType: res.attachmentType || prepared.attachmentType,
    attachmentData: res.attachmentData || prepared.attachmentData,
  };
}

export async function deleteSupportAttachmentsFromStorage(
  urlsOrPaths: Array<string | null | undefined>
): Promise<void> {
  const urls = Array.from(
    new Set(
      urlsOrPaths
        .map((u) => (typeof u === 'string' ? u.trim() : ''))
        .filter((u) => Boolean(extractPaymentSlipsStoragePath(u)))
    )
  );
  if (urls.length === 0) return;

  await callGateway('delete_support_attachments', { urls }).catch(() => {});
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

export function normalizeSriLankanWhatsAppPhone(rawPhone: string): string {
  const digits = (rawPhone || '').replace(/\D/g, '');
  if (digits.startsWith('0') && digits.length === 10) {
    return `94${digits.slice(1)}`;
  }
  if (digits.length === 9 && digits.startsWith('7')) {
    return `94${digits}`;
  }
  return digits;
}

export function formatWhatsAppWebUrl(rawPhone: string, prefillMessage: string): string {
  const normalized = normalizeSriLankanWhatsAppPhone(rawPhone);
  const encodedMsg = encodeURIComponent(prefillMessage);
  return normalized
    ? `https://wa.me/${normalized}?text=${encodedMsg}`
    : `https://wa.me/?text=${encodedMsg}`;
}

export function formatWhatsAppDirectUrl(rawPhone: string, prefillMessage: string): string {
  const normalized = normalizeSriLankanWhatsAppPhone(rawPhone);
  const encodedMsg = encodeURIComponent(prefillMessage);
  const webFallbackUrl = formatWhatsAppWebUrl(rawPhone, prefillMessage);

  if (typeof navigator !== 'undefined') {
    const ua = navigator.userAgent || '';
    const params = normalized
      ? `phone=${encodeURIComponent(normalized)}&text=${encodedMsg}`
      : `text=${encodedMsg}`;

    // Target official WhatsApp Business Android package (com.whatsapp.w4b) with automatic wa.me fallback
    if (/android/i.test(ua)) {
      return `intent://send?${params}#Intent;scheme=whatsapp;package=com.whatsapp.w4b;S.browser_fallback_url=${encodeURIComponent(
        webFallbackUrl
      )};end`;
    }

    // Target WhatsApp Business iOS URL scheme
    if (/iphone|ipad|ipod/i.test(ua)) {
      return `whatsapp-smb://send?${params}`;
    }
  }

  return webFallbackUrl;
}

export function openWhatsAppBusinessDirect(
  rawPhone: string,
  prefillMessage: string,
  event?: { preventDefault?: () => void }
): void {
  const webFallbackUrl = formatWhatsAppWebUrl(rawPhone, prefillMessage);
  const normalized = normalizeSriLankanWhatsAppPhone(rawPhone);
  const encodedMsg = encodeURIComponent(prefillMessage);
  const params = normalized
    ? `phone=${encodeURIComponent(normalized)}&text=${encodedMsg}`
    : `text=${encodedMsg}`;

  if (typeof navigator !== 'undefined' && typeof window !== 'undefined') {
    const ua = navigator.userAgent || '';

    if (/android/i.test(ua)) {
      event?.preventDefault?.();
      const intentUrl = `intent://send?${params}#Intent;scheme=whatsapp;package=com.whatsapp.w4b;S.browser_fallback_url=${encodeURIComponent(
        webFallbackUrl
      )};end`;
      window.location.assign(intentUrl);
      return;
    }

    if (/iphone|ipad|ipod/i.test(ua)) {
      event?.preventDefault?.();
      const smbUrl = `whatsapp-smb://send?${params}`;
      let didLeavePage = false;
      const onVisibilityOrHide = () => {
        if (document.visibilityState === 'hidden') didLeavePage = true;
      };
      document.addEventListener('visibilitychange', onVisibilityOrHide);
      window.addEventListener('pagehide', onVisibilityOrHide, { once: true });

      window.location.assign(smbUrl);

      window.setTimeout(() => {
        document.removeEventListener('visibilitychange', onVisibilityOrHide);
        if (!didLeavePage && document.visibilityState === 'visible') {
          window.location.assign(webFallbackUrl);
        }
      }, 1350);
      return;
    }
  }

  // Desktop fallback: if triggered from a button (not an <a> tag), open wa.me in a new tab
  if (!event) {
    try {
      const a = document.createElement('a');
      a.href = webFallbackUrl;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch {
      // ignore
    }
  }
}
