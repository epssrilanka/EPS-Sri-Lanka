import { jsPDF } from 'jspdf';
import { CheckoutPackageSelection } from '../types';
import { getCheckoutPackageDisplayName } from './payhereUtils';

export interface PayHereReceiptData {
  orderId: string;
  transactionId: string;
  studentName?: string | null;
  username?: string | null;
  whatsapp?: string | null;
  email?: string | null;
  packageTier?: CheckoutPackageSelection | string | null;
  packageName?: string | null;
  amount?: number | null;
  originalAmount?: number | null;
  discountAmount?: number | null;
  promoCode?: string | null;
  currency?: string | null;
  validUntil?: string | null;
  paidAt?: string | null;
  method?: string | null;
  isNewStudent?: boolean;
  initialPassword?: string | null;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function loadLogoImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    let settled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';

    const timer = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve(null);
      }
    }, 1800);

    img.onload = () => {
      if (!settled) {
        settled = true;
        window.clearTimeout(timer);
        resolve(img);
      }
    };
    img.onerror = () => {
      if (!settled) {
        settled = true;
        window.clearTimeout(timer);
        resolve(null);
      }
    };
    img.src = src;
  });
}

function formatPaidDateTime(raw?: string | null): string {
  const d = raw ? new Date(raw) : new Date();
  if (Number.isNaN(d.getTime())) return new Date().toLocaleString('en-LK');
  try {
    return d.toLocaleString('en-LK', {
      timeZone: 'Asia/Colombo',
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    });
  } catch {
    return d.toLocaleString();
  }
}

function formatValidityLabel(validUntil?: string | null): string {
  if (!validUntil) return 'සක්‍රියයි (Active)';
  if (validUntil === 'unlimited') return 'සදාකාලිකව (Lifetime Access)';
  return `${validUntil} දක්වා වලංගුයි`;
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = (text || '').split(/\s+/).filter(Boolean);
  if (words.length === 0) return ['—'];
  const lines: string[] = [];
  let current = words[0];
  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines;
}

export async function downloadPayHereReceiptPdf(data: PayHereReceiptData): Promise<void> {
  const W = 1240;
  const H = 1754;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize canvas context for PDF receipt');
  }

  const fontStack = "'Noto Sans Sinhala', 'Iskoola Pota', 'Segoe UI', system-ui, -apple-system, sans-serif";
  const monoStack = "'Consolas', 'Courier New', monospace";

  // Page background
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, W, H);

  // Outer card sheet
  const marginX = 56;
  const cardX = marginX;
  const cardY = 48;
  const cardW = W - marginX * 2;
  const cardH = H - 96;

  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 28);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#E2E8F0';
  ctx.stroke();

  // Header Navy Gradient Banner
  const headerH = 260;
  ctx.save();
  drawRoundedRect(ctx, cardX, cardY, cardW, headerH, 28);
  ctx.clip();
  const headerGrad = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY + headerH);
  headerGrad.addColorStop(0, '#092B63');
  headerGrad.addColorStop(0.55, '#0E3A80');
  headerGrad.addColorStop(1, '#164B9B');
  ctx.fillStyle = headerGrad;
  ctx.fillRect(cardX, cardY, cardW, headerH + 30);

  // Subtle decorative glow circle
  ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.beginPath();
  ctx.arc(cardX + cardW - 90, cardY + 50, 170, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Bottom edge square-off for header banner
  ctx.fillStyle = '#0E3A80';
  ctx.fillRect(cardX, cardY + headerH - 28, cardW, 28);

  // Logo Badge
  const logoImg = await loadLogoImage('/assets/logo-optimized.webp');
  const logoBoxX = cardX + 54;
  const logoBoxY = cardY + 46;
  const logoBoxSize = 112;
  drawRoundedRect(ctx, logoBoxX, logoBoxY, logoBoxSize, logoBoxSize, 20);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();

  if (logoImg) {
    const pad = 10;
    const avail = logoBoxSize - pad * 2;
    const ratio = Math.min(avail / logoImg.width, avail / logoImg.height);
    const drawW = logoImg.width * ratio;
    const drawH = logoImg.height * ratio;
    ctx.drawImage(
      logoImg,
      logoBoxX + (logoBoxSize - drawW) / 2,
      logoBoxY + (logoBoxSize - drawH) / 2,
      drawW,
      drawH
    );
  } else {
    ctx.fillStyle = '#092B63';
    ctx.font = `900 32px ${fontStack}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('EPS', logoBoxX + logoBoxSize / 2, logoBoxY + logoBoxSize / 2);
  }

  // Brand Title & Receipt Heading
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#93C5FD';
  ctx.font = `800 18px ${fontStack}`;
  ctx.fillText('OFFICIAL PAYMENT RECEIPT · නිල ගෙවීම් රිසීට්පත', cardX + 190, cardY + 52);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `900 42px ${fontStack}`;
  ctx.fillText('EPS SRI LANKA (EPSSL)', cardX + 190, cardY + 84);

  ctx.fillStyle = '#DBEAFE';
  ctx.font = `600 20px ${fontStack}`;
  ctx.fillText('Your Korean Dream, Our Support · https://eps-sri-lanka.pages.dev', cardX + 190, cardY + 142);

  // Paid Stamp Pill inside Header Bottom-Left
  const pillX = cardX + 54;
  const pillY = cardY + 186;
  const pillW = 470;
  const pillH = 48;
  drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 24);
  ctx.fillStyle = '#059669';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#6EE7B7';
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 20px ${fontStack}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('✓ PAID & AUTO-ACTIVATED · ගෙවීම තහවුරු කරන ලදී', pillX + pillW / 2, pillY + pillH / 2 + 1);

  // Receipt Date badge on Header Bottom-Right
  const issuedStr = formatPaidDateTime(data.paidAt);
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#E0E7FF';
  ctx.font = `600 19px ${fontStack}`;
  ctx.fillText(`Issued: ${issuedStr}`, cardX + cardW - 54, pillY + pillH / 2);

  // Summary Amount Banner
  let cursorY = cardY + headerH + 38;
  const innerX = cardX + 54;
  const innerW = cardW - 108;

  const pkgName =
    (data.packageName || '').trim() ||
    (data.packageTier ? getCheckoutPackageDisplayName(data.packageTier as CheckoutPackageSelection) : 'EPS Sri Lanka Package');
  const currency = (data.currency || 'LKR').toUpperCase();
  const amountNum = typeof data.amount === 'number' && Number.isFinite(data.amount) ? data.amount : 0;
  const formattedAmount =
    amountNum > 0
      ? `${currency} ${amountNum.toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
      : 'Verified PayHere Order';

  drawRoundedRect(ctx, innerX, cursorY, innerW, 132, 20);
  ctx.fillStyle = '#ECFDF5';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#6EE7B7';
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#065F46';
  ctx.font = `800 18px ${fontStack}`;
  ctx.fillText('TOTAL PAID · ගෙවූ මුළු මුදල (PAYHERE ONLINE)', innerX + 32, cursorY + 24);

  ctx.fillStyle = '#064E3B';
  ctx.font = `900 44px ${fontStack}`;
  ctx.fillText(formattedAmount, innerX + 32, cursorY + 58);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#047857';
  ctx.font = `800 20px ${fontStack}`;
  ctx.fillText(pkgName, innerX + innerW - 32, cursorY + 42);

  ctx.fillStyle = '#065F46';
  ctx.font = `700 18px ${fontStack}`;
  ctx.fillText(formatValidityLabel(data.validUntil), innerX + innerW - 32, cursorY + 76);

  cursorY += 164;

  // Section Header: Transaction & Student Details
  ctx.textAlign = 'left';
  ctx.fillStyle = '#092B63';
  ctx.font = `900 24px ${fontStack}`;
  ctx.fillText('Transaction & Student Details · ගනුදෙනු සහ සිසු විස්තර', innerX, cursorY);
  cursorY += 42;

  const rows: Array<{ label: string; value: string; mono?: boolean }> = [
    { label: 'Receipt / Order ID', value: data.orderId || data.transactionId || '—', mono: true },
    { label: 'PayHere Payment Reference', value: data.transactionId || data.orderId || '—', mono: true },
    { label: 'Payment Method · ගෙවීම් ක්‍රමය', value: data.method ? `PayHere (${data.method})` : 'PayHere Online Payment Gateway' },
    { label: 'Paid Date & Time · දිනය සහ වේලාව', value: issuedStr },
    { label: 'Student Name · සිසුවාගේ නම', value: (data.studentName || '').trim() || 'EPS Sri Lanka Student' },
    { label: 'Login Username · පිවිසුම් නාමය', value: (data.username || '').trim() || 'Active Student Account', mono: true },
    { label: 'WhatsApp Number · WhatsApp අංකය', value: (data.whatsapp || '').trim() || '—', mono: true },
    { label: 'Email Address · විද්‍යුත් තැපෑල', value: (data.email || '').trim() || '—' },
    { label: 'Activated Package · සක්‍රිය කළ පැකේජය', value: pkgName },
    { label: 'Access Validity · වලංගු කාලසීමාව', value: formatValidityLabel(data.validUntil) },
  ];

  const rowHeight = 68;
  const tableH = rows.length * rowHeight;
  drawRoundedRect(ctx, innerX, cursorY, innerW, tableH, 18);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#CBD5E1';
  ctx.stroke();

  rows.forEach((row, idx) => {
    const ry = cursorY + idx * rowHeight;
    if (idx % 2 === 1) {
      ctx.save();
      ctx.beginPath();
      if (idx === rows.length - 1) {
        drawRoundedRect(ctx, innerX + 1, ry, innerW - 2, rowHeight - 1, 18);
      } else {
        ctx.rect(innerX + 1, ry, innerW - 2, rowHeight);
      }
      ctx.fillStyle = '#F8FAFC';
      ctx.fill();
      ctx.restore();
    }

    if (idx > 0) {
      ctx.beginPath();
      ctx.moveTo(innerX, ry);
      ctx.lineTo(innerX + innerW, ry);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#E2E8F0';
      ctx.stroke();
    }

    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#475569';
    ctx.font = `700 20px ${fontStack}`;
    ctx.fillText(row.label, innerX + 28, ry + rowHeight / 2);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#0F172A';
    ctx.font = row.mono ? `800 21px ${monoStack}` : `800 20px ${fontStack}`;
    const displayVal = row.value.length > 46 ? `${row.value.slice(0, 43)}...` : row.value;
    ctx.fillText(displayVal, innerX + innerW - 28, ry + rowHeight / 2);
  });

  cursorY += tableH + 34;

  // Optional Login Note for New Student
  if (data.isNewStudent && data.username) {
    drawRoundedRect(ctx, innerX, cursorY, innerW, 134, 18);
    ctx.fillStyle = '#EFF6FF';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#93C5FD';
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#1E3A8A';
    ctx.font = `900 20px ${fontStack}`;
    ctx.fillText('මුල් වරට Login වීම සඳහා ඔබගේ නව ගිණුම් තොරතුරු (New Account Credentials):', innerX + 28, cursorY + 18);

    ctx.fillStyle = '#1E40AF';
    ctx.font = `700 19px ${fontStack}`;
    const pwdLabel = (data.initialPassword || data.whatsapp || '').trim();
    const guideText = pwdLabel
      ? `Username: ${data.username}   |   Password: ${pwdLabel}`
      : `ඔබගේ Username එක ලෙස "${data.username}" සහ ආරම්භක Password එක ලෙස ඔබ ලබා දුන් WhatsApp අංකය භාවිතා කර Login වන්න.`;
    const wrapped = wrapText(ctx, guideText, innerW - 56);
    wrapped.slice(0, 2).forEach((line, i) => {
      ctx.fillText(line, innerX + 28, cursorY + 52 + i * 26);
    });
    if (pwdLabel) {
      ctx.fillStyle = '#3B82F6';
      ctx.font = `600 16px ${fontStack}`;
      ctx.fillText('ඉහත Username සහ Password භාවිතා කර දැන්ම EPS Sri Lanka වෙබ් අඩවියට Login විය හැක.', innerX + 28, cursorY + 92);
    }
    cursorY += 154;
  }

  // Footer
  const footerY = cardY + cardH - 150;
  ctx.beginPath();
  ctx.moveTo(innerX, footerY);
  ctx.lineTo(innerX + innerW, footerY);
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#E2E8F0';
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#0F172A';
  ctx.font = `800 20px ${fontStack}`;
  ctx.fillText('EPS Sri Lanka (EPSSL) — Official Authorized Digital Payment Receipt', W / 2, footerY + 24);

  ctx.fillStyle = '#475569';
  ctx.font = `600 18px ${fontStack}`;
  ctx.fillText(
    'No. 183/E, Wevellagara Road, Bollatha, Ganemulla, Sri Lanka · WhatsApp: 0719591100',
    W / 2,
    footerY + 58
  );

  ctx.fillStyle = '#64748B';
  ctx.font = `600 17px ${fontStack}`;
  ctx.fillText(
    'Email: epssrilanka.help@gmail.com · System-verified PayHere transaction receipt (no signature required)',
    W / 2,
    footerY + 90
  );

  const imgData = canvas.toDataURL('image/png', 0.96);
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });
  doc.addImage(imgData, 'PNG', 0, 0, 210, 297, undefined, 'FAST');

  const rawRef = (data.orderId || data.transactionId || Date.now().toString()).replace(/[^a-zA-Z0-9_-]/g, '_');
  doc.save(`EPS_Sri_Lanka_Receipt_${rawRef}.pdf`);
}
