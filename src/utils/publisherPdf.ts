import { jsPDF } from 'jspdf';
import { PublisherProfile, PublisherSaleRecord, PublisherWithdrawal } from '../types';
import { getCheckoutPackageDisplayName } from './payhereUtils';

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

function formatLkDateTime(raw?: string | null): string {
  if (!raw) return '—';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return raw;
  try {
    return d.toLocaleString('en-LK', {
      timeZone: 'Asia/Colombo',
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return d.toLocaleString();
  }
}

function formatLkr(n: number): string {
  return `LKR ${Number(n || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function drawLetterhead(
  ctx: CanvasRenderingContext2D,
  logoImg: HTMLImageElement | null,
  W: number,
  title: string,
  subtitle: string,
  badgeText: string
) {
  const fontStack = "'Noto Sans Sinhala', 'Iskoola Pota', 'Segoe UI', system-ui, -apple-system, sans-serif";
  const cardX = 56;
  const cardY = 44;
  const cardW = W - 112;
  const headerH = 220;

  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, W, 1754);

  drawRoundedRect(ctx, cardX, cardY, cardW, 1754 - 88, 24);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#E2E8F0';
  ctx.stroke();

  ctx.save();
  drawRoundedRect(ctx, cardX, cardY, cardW, headerH, 24);
  ctx.clip();
  const grad = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY + headerH);
  grad.addColorStop(0, '#092B63');
  grad.addColorStop(0.6, '#0E3A80');
  grad.addColorStop(1, '#164B9B');
  ctx.fillStyle = grad;
  ctx.fillRect(cardX, cardY, cardW, headerH + 24);
  ctx.restore();

  ctx.fillStyle = '#0E3A80';
  ctx.fillRect(cardX, cardY + headerH - 24, cardW, 24);

  const logoBoxX = cardX + 46;
  const logoBoxY = cardY + 38;
  drawRoundedRect(ctx, logoBoxX, logoBoxY, 134, 88, 16);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  if (logoImg) {
    const scale = Math.min(116 / logoImg.naturalWidth, 70 / logoImg.naturalHeight);
    const dw = logoImg.naturalWidth * scale;
    const dh = logoImg.naturalHeight * scale;
    ctx.drawImage(logoImg, logoBoxX + (134 - dw) / 2, logoBoxY + (88 - dh) / 2, dw, dh);
  } else {
    ctx.fillStyle = '#092B63';
    ctx.font = `900 28px ${fontStack}`;
    ctx.textAlign = 'center';
    ctx.fillText('EPS SL', logoBoxX + 67, logoBoxY + 54);
    ctx.textAlign = 'left';
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 32px ${fontStack}`;
  ctx.fillText('EPS Sri Lanka (EPSSL)', logoBoxX + 154, cardY + 74);

  ctx.fillStyle = '#FCD34D';
  ctx.font = `700 18px ${fontStack}`;
  ctx.fillText('Official Affiliate & Content Creator Financial Document', logoBoxX + 154, cardY + 104);

  ctx.fillStyle = '#DBEAFE';
  ctx.font = `600 15px ${fontStack}`;
  ctx.fillText('https://epssrilanka.lk  ·  epssrilanka.help@gmail.com', logoBoxX + 154, cardY + 130);

  // Badge on top right
  drawRoundedRect(ctx, cardX + cardW - 310, cardY + 38, 264, 42, 21);
  ctx.fillStyle = 'rgba(16, 185, 129, 0.2)';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#34D399';
  ctx.stroke();
  ctx.fillStyle = '#A7F3D0';
  ctx.font = `800 16px ${fontStack}`;
  ctx.textAlign = 'center';
  ctx.fillText(badgeText, cardX + cardW - 178, cardY + 65);
  ctx.textAlign = 'left';

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 26px ${fontStack}`;
  ctx.fillText(title, logoBoxX, cardY + 188);

  ctx.fillStyle = '#BFDBFE';
  ctx.font = `600 16px ${fontStack}`;
  ctx.fillText(subtitle, logoBoxX + 540, cardY + 188);
}

/**
 * Generates an Official Letterhead Pay Sheet PDF for a Content Creator / Publisher's Withdrawal
 */
export async function downloadPublisherPaySheetPdf(
  publisher: PublisherProfile,
  withdrawal: PublisherWithdrawal
): Promise<void> {
  const W = 1240;
  const H = 1754;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  const logoImg = await loadLogoImage('/assets/logo-optimized.webp');
  const fontStack = "'Noto Sans Sinhala', 'Iskoola Pota', 'Segoe UI', system-ui, -apple-system, sans-serif";
  const monoStack = "'Consolas', 'Courier New', monospace";

  drawLetterhead(
    ctx,
    logoImg,
    W,
    'පබ්ලිශර් ගෙවීම් පත්‍රිකාව (Publisher Pay Sheet)',
    `Pay Sheet ID: ${withdrawal.id}`,
    withdrawal.status === 'completed' ? 'PAYMENT COMPLETED' : withdrawal.status.toUpperCase()
  );

  const cardX = 56;
  const cardW = W - 112;
  let y = 304;

  // Amount Highlight Card
  drawRoundedRect(ctx, cardX + 44, y, cardW - 88, 150, 20);
  ctx.fillStyle = withdrawal.status === 'completed' ? '#ECFDF5' : '#EFF6FF';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = withdrawal.status === 'completed' ? '#A7F3D0' : '#BFDBFE';
  ctx.stroke();

  ctx.fillStyle = withdrawal.status === 'completed' ? '#047857' : '#1D4ED8';
  ctx.font = `800 18px ${fontStack}`;
  ctx.fillText('විත්ඩ්‍රෝ කළ මුළු මුදල (TOTAL WITHDRAWAL PAYOUT)', cardX + 78, y + 44);

  ctx.fillStyle = '#092B63';
  ctx.font = `900 46px ${fontStack}`;
  ctx.fillText(formatLkr(withdrawal.amount), cardX + 78, y + 106);

  ctx.fillStyle = '#334155';
  ctx.font = `700 17px ${fontStack}`;
  ctx.textAlign = 'right';
  ctx.fillText(`ඇතුළත් සිසු ගෙවීම් ගණන: ${withdrawal.commissionsCount}`, cardX + cardW - 78, y + 66);
  ctx.fillText(
    `ගෙවීම අවසන් කළ දිනය: ${formatLkDateTime(withdrawal.completedAt || withdrawal.requestedAt)}`,
    cardX + cardW - 78,
    y + 102
  );
  ctx.textAlign = 'left';

  y += 186;

  // Two Side-by-Side Detail Boxes: Publisher Info + Bank Info
  const boxW = (cardW - 88 - 28) / 2;
  const drawDetailCard = (
    bx: number,
    by: number,
    heading: string,
    rows: [string, string, boolean?][]
  ) => {
    const bh = 74 + rows.length * 48;
    drawRoundedRect(ctx, bx, by, boxW, bh, 18);
    ctx.fillStyle = '#F8FAFC';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#E2E8F0';
    ctx.stroke();

    ctx.fillStyle = '#092B63';
    ctx.font = `800 19px ${fontStack}`;
    ctx.fillText(heading, bx + 26, by + 40);

    let ry = by + 80;
    for (const [label, value, isMono] of rows) {
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(bx + 24, ry - 26);
      ctx.lineTo(bx + boxW - 24, ry - 26);
      ctx.stroke();

      ctx.fillStyle = '#64748B';
      ctx.font = `600 15px ${fontStack}`;
      ctx.fillText(label, bx + 26, ry);

      ctx.fillStyle = '#0F172A';
      ctx.font = isMono ? `800 16px ${monoStack}` : `800 16px ${fontStack}`;
      ctx.textAlign = 'right';
      ctx.fillText(value || '—', bx + boxW - 26, ry);
      ctx.textAlign = 'left';
      ry += 48;
    }
    return bh;
  };

  const h1 = drawDetailCard(cardX + 44, y, 'පබ්ලිශර්ගේ තොරතුරු (Creator Details)', [
    ['සම්පූර්ණ නම', publisher.fullName],
    ['Promo Code', publisher.promoCode, true],
    ['Email (Username)', publisher.email],
    ['WhatsApp අංකය', publisher.whatsapp, true],
    ['කොමිස් අනුපාතය', publisher.commissionType === 'percentage' ? `${publisher.commissionValue}%` : formatLkr(publisher.commissionValue)],
  ]);

  const h2 = drawDetailCard(cardX + 44 + boxW + 28, y, 'බැංකු ගිණුම් තොරතුරු (Bank Account)', [
    ['බැංකුව (Bank)', withdrawal.bankName || publisher.bankName],
    ['ශාඛාව (Branch)', withdrawal.bankBranch || publisher.bankBranch],
    ['ගිණුම් හිමියා', withdrawal.bankAccountHolder || publisher.bankAccountHolder],
    ['ගිණුම් අංකය', withdrawal.bankAccountNumber || publisher.bankAccountNumber, true],
    ['Bank Ref / Note', withdrawal.bankReference || 'Verified Transfer', true],
  ]);

  y += Math.max(h1, h2) + 34;

  // Timeline & Processing Verification Table
  drawRoundedRect(ctx, cardX + 44, y, cardW - 88, 340, 20);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#CBD5E1';
  ctx.stroke();

  ctx.fillStyle = '#092B63';
  ctx.font = `800 20px ${fontStack}`;
  ctx.fillText('විත්ඩ්‍රෝවල් ක්‍රියාවලි සටහන (Payout Processing Timeline)', cardX + 74, y + 44);

  const steps: [string, string | null | undefined, string][] = [
    ['1. විත්ඩ්‍රෝවල් ඉල්ලීම යොමු කළ වේලාව (Requested)', withdrawal.requestedAt, 'Publisher Submitted'],
    ['2. ඉල්ලීම භාරගත් වේලාව (Accepted)', withdrawal.acceptedAt, 'Admin Accepted'],
    ['3. ගිණුම් පරීක්ෂාව (Checking Mode)', withdrawal.checkingAt, 'Accounts Verified'],
    ['4. බැංකු ගෙවීම සූදානම් (Pending Bank)', withdrawal.pendingBankAt, 'Queued for Transfer'],
    ['5. මුදල් ගෙවා අවසන් කළ වේලාව (Completed)', withdrawal.completedAt, withdrawal.updatedByAdmin || 'Admin Settled'],
  ];

  let sy = y + 92;
  for (const [label, dt, tag] of steps) {
    ctx.strokeStyle = '#F1F5F9';
    ctx.beginPath();
    ctx.moveTo(cardX + 70, sy - 26);
    ctx.lineTo(cardX + cardW - 70, sy - 26);
    ctx.stroke();

    ctx.fillStyle = dt ? '#0F172A' : '#94A3B8';
    ctx.font = `700 16px ${fontStack}`;
    ctx.fillText(label, cardX + 74, sy);

    ctx.fillStyle = dt ? '#047857' : '#94A3B8';
    ctx.font = `700 15px ${monoStack}`;
    ctx.textAlign = 'right';
    ctx.fillText(dt ? `${formatLkDateTime(dt)}  [${tag}]` : 'Pending', cardX + cardW - 74, sy);
    ctx.textAlign = 'left';
    sy += 48;
  }

  y += 380;

  // Footer Official Verification Seal
  drawRoundedRect(ctx, cardX + 44, H - 220, cardW - 88, 120, 16);
  ctx.fillStyle = '#F8FAFC';
  ctx.fill();
  ctx.strokeStyle = '#CBD5E1';
  ctx.stroke();

  ctx.fillStyle = '#092B63';
  ctx.font = `800 17px ${fontStack}`;
  ctx.fillText('EPS Sri Lanka — නිල පරිගණකගත ගෙවීම් පත්‍රිකාව (Official Electronic Pay Sheet)', cardX + 74, H - 172);
  ctx.fillStyle = '#475569';
  ctx.font = `500 15px ${fontStack}`;
  ctx.fillText(
    `Generated on ${formatLkDateTime(new Date().toISOString())} · This document certifies the exact commission settlement transferred to the creator.`,
    cardX + 74,
    H - 134
  );

  const imgData = canvas.toDataURL('image/png', 1.0);
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  pdf.addImage(imgData, 'PNG', 0, 0, pageWidth, pageHeight, undefined, 'FAST');
  const safeCode = (publisher.promoCode || 'PAYSHEET').replace(/[^a-zA-Z0-9_-]/g, '');
  pdf.save(`EPS-Publisher-PaySheet-${safeCode}-${withdrawal.id.slice(-8)}.pdf`);
}

/**
 * Generates Admin Full Accounting & Audit PDF Report for a Publisher Withdrawal
 * Includes Bank Account details + every student's Name, Username, Package, Paid Amount,
 * PayHere 4% Fee Deduction, Creator Commission & 100% Exact Total Payable Amount.
 */
export async function downloadAdminWithdrawalAuditPdf(
  withdrawal: PublisherWithdrawal
): Promise<void> {
  const W = 1240;
  const H = 1754;
  const logoImg = await loadLogoImage('/assets/logo-optimized.webp');
  const fontStack = "'Noto Sans Sinhala', 'Iskoola Pota', 'Segoe UI', system-ui, -apple-system, sans-serif";
  const monoStack = "'Consolas', 'Courier New', monospace";

  const sales: PublisherSaleRecord[] = Array.isArray(withdrawal.commissions)
    ? withdrawal.commissions
    : [];

  const pdf = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();

  const ROWS_PER_FIRST_PAGE = 14;
  const ROWS_PER_EXTRA_PAGE = 26;

  const chunks: PublisherSaleRecord[][] = [];
  if (sales.length === 0) {
    chunks.push([]);
  } else {
    chunks.push(sales.slice(0, ROWS_PER_FIRST_PAGE));
    let idx = ROWS_PER_FIRST_PAGE;
    while (idx < sales.length) {
      chunks.push(sales.slice(idx, idx + ROWS_PER_EXTRA_PAGE));
      idx += ROWS_PER_EXTRA_PAGE;
    }
  }

  let runningRowNumber = 0;

  chunks.forEach((chunk, pageIdx) => {
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d')!;
    const cardX = 56;
    const cardW = W - 112;

    if (pageIdx === 0) {
      drawLetterhead(
        ctx,
        logoImg,
        W,
        'පබ්ලිශර් සම්පූර්ණ ගිණුම් වාර්තාව (Admin Audit & Payout Report)',
        `Withdrawal ID: ${withdrawal.id}`,
        withdrawal.status === 'completed' ? 'PAID & SETTLED' : `STATUS: ${withdrawal.status.toUpperCase()}`
      );
    } else {
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(0, 0, W, H);
      drawRoundedRect(ctx, cardX, 44, cardW, H - 88, 24);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#E2E8F0';
      ctx.stroke();

      ctx.fillStyle = '#092B63';
      ctx.font = `800 22px ${fontStack}`;
      ctx.fillText(
        `EPS Sri Lanka — Admin Payout Audit Report (Page ${pageIdx + 1} / ${chunks.length})`,
        cardX + 44,
        102
      );
      ctx.fillStyle = '#64748B';
      ctx.font = `600 15px ${fontStack}`;
      ctx.fillText(`Withdrawal ID: ${withdrawal.id} · Promo: ${withdrawal.promoCode || '—'}`, cardX + 44, 132);
    }

    let y = pageIdx === 0 ? 296 : 168;

    if (pageIdx === 0) {
      // Summary Banner (Total Payable + Totals)
      const totalGrossPaid = sales.reduce((acc, s) => acc + Number(s.paidAmount || 0), 0);
      const totalGatewayFees = sales.reduce((acc, s) => acc + Number(s.payhereFeeAmount || 0), 0);

      drawRoundedRect(ctx, cardX + 40, y, cardW - 80, 130, 18);
      ctx.fillStyle = '#EFF6FF';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#BFDBFE';
      ctx.stroke();

      ctx.fillStyle = '#1E40AF';
      ctx.font = `800 17px ${fontStack}`;
      ctx.fillText('පබ්ලිශර්ට ගෙවිය යුතු මුළු මුදල (TOTAL PAYABLE AMOUNT)', cardX + 68, y + 40);

      ctx.fillStyle = '#092B63';
      ctx.font = `900 42px ${fontStack}`;
      ctx.fillText(formatLkr(withdrawal.amount), cardX + 68, y + 96);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#334155';
      ctx.font = `700 16px ${fontStack}`;
      ctx.fillText(`මුළු සිසු ගෙවීම් එකතුව: ${formatLkr(totalGrossPaid)}`, cardX + cardW - 68, y + 46);
      ctx.fillText(`PayHere 4% අඩුවීම් එකතුව: -${formatLkr(totalGatewayFees)}`, cardX + cardW - 68, y + 78);
      ctx.fillText(`සිසුන් ගණන: ${sales.length} · Promo: ${withdrawal.promoCode || '—'}`, cardX + cardW - 68, y + 108);
      ctx.textAlign = 'left';

      y += 156;

      // Publisher & Bank Account Box
      drawRoundedRect(ctx, cardX + 40, y, cardW - 80, 168, 18);
      ctx.fillStyle = '#F8FAFC';
      ctx.fill();
      ctx.strokeStyle = '#E2E8F0';
      ctx.stroke();

      ctx.fillStyle = '#092B63';
      ctx.font = `800 18px ${fontStack}`;
      ctx.fillText('පබ්ලිශර් සහ බැංකු ගිණුම් විස්තර (Publisher & Bank Transfer Details)', cardX + 68, y + 36);

      ctx.fillStyle = '#0F172A';
      ctx.font = `700 15px ${fontStack}`;
      ctx.fillText(`නම: ${withdrawal.publisherName || '—'}`, cardX + 68, y + 72);
      ctx.fillText(`Email: ${withdrawal.publisherEmail || '—'}`, cardX + 68, y + 104);
      ctx.fillText(`WhatsApp: ${withdrawal.publisherWhatsapp || '—'}`, cardX + 68, y + 136);

      ctx.fillText(`බැංකුව: ${withdrawal.bankName || '—'} (${withdrawal.bankBranch || '—'})`, cardX + 580, y + 72);
      ctx.fillText(`ගිණුම් හිමියා: ${withdrawal.bankAccountHolder || '—'}`, cardX + 580, y + 104);
      ctx.font = `800 16px ${monoStack}`;
      ctx.fillText(`ගිණුම් අංකය: ${withdrawal.bankAccountNumber || '—'}`, cardX + 580, y + 136);

      y += 196;
    }

    // Itemized Table Header
    ctx.fillStyle = '#092B63';
    drawRoundedRect(ctx, cardX + 40, y, cardW - 80, 48, 10);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `800 14px ${fontStack}`;
    const cols = [
      { x: cardX + 56, label: '#' },
      { x: cardX + 96, label: 'සිසුවාගේ නම (Student)' },
      { x: cardX + 320, label: 'Username' },
      { x: cardX + 485, label: 'පැකේජය' },
      { x: cardX + 655, label: 'ගෙවූ මුදල' },
      { x: cardX + 805, label: 'PayHere (4%)' },
      { x: cardX + 950, label: 'කොමිස් මුදල' },
    ];
    cols.forEach((c) => ctx.fillText(c.label, c.x, y + 30));

    y += 56;

    if (chunk.length === 0) {
      ctx.fillStyle = '#64748B';
      ctx.font = `600 16px ${fontStack}`;
      ctx.fillText('මෙම විත්ඩ්‍රෝවල් ඉල්ලීමට අදාළ සිසු ගෙවීම් විස්තර හමු නොවීය.', cardX + 60, y + 40);
    } else {
      chunk.forEach((sale, rIdx) => {
        runningRowNumber += 1;
        const rowH = 54;
        if (rIdx % 2 === 1) {
          ctx.fillStyle = '#F8FAFC';
          ctx.fillRect(cardX + 40, y, cardW - 80, rowH);
        }
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(cardX + 40, y + rowH);
        ctx.lineTo(cardX + cardW - 40, y + rowH);
        ctx.stroke();

        ctx.fillStyle = '#475569';
        ctx.font = `700 14px ${monoStack}`;
        ctx.fillText(String(runningRowNumber), cols[0].x, y + 32);

        ctx.fillStyle = '#0F172A';
        ctx.font = `700 14px ${fontStack}`;
        const sName = (sale.studentName || 'Student').slice(0, 24);
        ctx.fillText(sName, cols[1].x, y + 32);

        ctx.fillStyle = '#334155';
        ctx.font = `700 13px ${monoStack}`;
        ctx.fillText((sale.studentUsername || '—').slice(0, 18), cols[2].x, y + 32);

        ctx.fillStyle = '#1E40AF';
        ctx.font = `700 13px ${fontStack}`;
        ctx.fillText(getCheckoutPackageDisplayName(sale.packageTier).slice(0, 20), cols[3].x, y + 32);

        ctx.fillStyle = '#0F172A';
        ctx.font = `700 14px ${monoStack}`;
        ctx.fillText(Number(sale.paidAmount || 0).toLocaleString('en-US', { minimumFractionDigits: 2 }), cols[4].x, y + 32);

        ctx.fillStyle = Number(sale.payhereFeeAmount || 0) > 0 ? '#B91C1C' : '#64748B';
        ctx.font = `700 14px ${monoStack}`;
        ctx.fillText(
          Number(sale.payhereFeeAmount || 0) > 0
            ? `-${Number(sale.payhereFeeAmount).toLocaleString('en-US', { minimumFractionDigits: 2 })}`
            : '0.00',
          cols[5].x,
          y + 32
        );

        ctx.fillStyle = '#047857';
        ctx.font = `800 14px ${monoStack}`;
        ctx.fillText(Number(sale.commissionAmount || 0).toLocaleString('en-US', { minimumFractionDigits: 2 }), cols[6].x, y + 32);

        y += rowH;
      });
    }

    // Bottom Total Row on Last Page
    if (pageIdx === chunks.length - 1) {
      drawRoundedRect(ctx, cardX + 40, H - 170, cardW - 80, 86, 14);
      ctx.fillStyle = '#ECFDF5';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#34D399';
      ctx.stroke();

      ctx.fillStyle = '#065F46';
      ctx.font = `800 18px ${fontStack}`;
      ctx.fillText(
        `නිල තහවුරු කළ මුළු ගෙවිය යුතු මුදල (Verified Total Payable):`,
        cardX + 68,
        H - 120
      );

      ctx.textAlign = 'right';
      ctx.font = `900 26px ${monoStack}`;
      ctx.fillText(formatLkr(withdrawal.amount), cardX + cardW - 68, H - 118);
      ctx.textAlign = 'left';
    }

    const imgData = canvas.toDataURL('image/png', 1.0);
    if (pageIdx > 0) pdf.addPage();
    pdf.addImage(imgData, 'PNG', 0, 0, pageWidth, pageHeight, undefined, 'FAST');
  });

  const safeCode = (withdrawal.promoCode || 'AUDIT').replace(/[^a-zA-Z0-9_-]/g, '');
  pdf.save(`EPS-Admin-Publisher-Audit-${safeCode}-${withdrawal.id.slice(-8)}.pdf`);
}
