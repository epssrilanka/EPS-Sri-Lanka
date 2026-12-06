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

function decodeImageElement(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    let settled = false;
    const img = new Image();
    const timer = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve(null);
      }
    }, 3500);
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

/**
 * Loads the website's original EPS Sri Lanka logo cleanly as a Data URL
 * via fetch -> Blob -> FileReader so Canvas toDataURL() never fails or taints.
 */
async function loadOriginalWebsiteLogo(): Promise<HTMLImageElement | null> {
  const resolvedUrl =
    typeof window !== 'undefined'
      ? new URL('/assets/logo-optimized.webp', window.location.origin).toString()
      : '/assets/logo-optimized.webp';

  try {
    const resp = await fetch(resolvedUrl, { cache: 'force-cache' });
    if (resp.ok) {
      const blob = await resp.blob();
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('FileReader error'));
        reader.readAsDataURL(blob);
      });
      if (dataUrl) {
        const loaded = await decodeImageElement(dataUrl);
        if (loaded && loaded.naturalWidth > 0) return loaded;
      }
    }
  } catch {
    // Fallback to direct same-origin load
  }

  return decodeImageElement(resolvedUrl);
}

function formatLkDateTime(raw?: string | null): string {
  if (!raw) return '—';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return raw;
  try {
    return d.toLocaleString('en-US', {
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

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  const safe = text || '—';
  if (ctx.measureText(safe).width <= maxWidth) return safe;
  let out = safe;
  while (out.length > 1 && ctx.measureText(`${out}…`).width > maxWidth) {
    out = out.slice(0, -1);
  }
  return `${out}…`;
}

/**
 * Generates an Executive, English-Only Official Remittance Advice / Pay Sheet PDF
 * featuring the original EPS Sri Lanka website logo and a tight, seamless top-to-bottom layout
 * without blank gaps or floating bottom islands.
 */
export async function downloadPublisherPaySheetPdf(
  publisher: PublisherProfile,
  withdrawal: PublisherWithdrawal
): Promise<void> {
  const W = 1240;
  const H = 1754;
  const logoImg = await loadOriginalWebsiteLogo();
  const fontStack = "'Plus Jakarta Sans', 'Segoe UI', system-ui, -apple-system, sans-serif";
  const monoStack = "'Consolas', 'Courier New', monospace";

  const sales: PublisherSaleRecord[] = Array.isArray(withdrawal.commissions)
    ? withdrawal.commissions
    : [];

  const totalGrossPaid = sales.reduce((acc, s) => acc + Number(s.paidAmount || 0), 0);
  const totalGatewayFees = sales.reduce((acc, s) => acc + Number(s.payhereFeeAmount || 0), 0);
  const totalServiceAndTxFees = sales.reduce(
    (acc, s) => acc + Number(s.serviceFeeAmount || 0) + Number(s.transactionFeeAmount || 0),
    0
  );
  const totalAllFees = totalGatewayFees + totalServiceAndTxFees;
  const netCommissionSum =
    sales.length > 0
      ? sales.reduce((acc, s) => acc + Number(s.commissionAmount || 0), 0)
      : Number(withdrawal.amount || 0);

  // Page 1 holds letterhead + summary + partner/bank + timeline + up to 16 ledger rows + flowing Totals & Seal
  const ROWS_FIRST_PAGE = 16;
  const ROWS_EXTRA_PAGE = 29;

  const chunks: PublisherSaleRecord[][] = [];
  if (sales.length === 0) {
    chunks.push([]);
  } else {
    chunks.push(sales.slice(0, ROWS_FIRST_PAGE));
    let cursor = ROWS_FIRST_PAGE;
    while (cursor < sales.length) {
      chunks.push(sales.slice(cursor, cursor + ROWS_EXTRA_PAGE));
      cursor += ROWS_EXTRA_PAGE;
    }
  }

  const pdf = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const innerX = 64;
  const innerW = W - innerX * 2; // 1112px crisp corporate print width
  const isCompleted = withdrawal.status === 'completed';

  let runningIndex = 0;

  chunks.forEach((chunk, pageIdx) => {
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');

    // Pure Crisp White Paper Sheet
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, W, H);

    // Subtle top brand bar (4px)
    ctx.fillStyle = '#092B63';
    ctx.fillRect(0, 0, W, 8);

    let y = 44;

    if (pageIdx === 0) {
      // ===== 1. CLEAN EXECUTIVE LETTERHEAD WITH ORIGINAL WEBSITE LOGO =====
      const logoAreaH = 88;
      if (logoImg && logoImg.naturalWidth > 0) {
        const scale = Math.min(265 / logoImg.naturalWidth, logoAreaH / logoImg.naturalHeight);
        const dw = logoImg.naturalWidth * scale;
        const dh = logoImg.naturalHeight * scale;
        ctx.drawImage(logoImg, innerX, y + (logoAreaH - dh) / 2, dw, dh);
      } else {
        ctx.fillStyle = '#092B63';
        ctx.font = `900 28px ${fontStack}`;
        ctx.fillText('EPS Sri Lanka (EPSSL)', innerX, y + 52);
      }

      // Company Corporate Header Right-Aligned
      ctx.textAlign = 'right';
      ctx.fillStyle = '#092B63';
      ctx.font = `800 18px ${fontStack}`;
      ctx.fillText('EPS SRI LANKA (EPSSL)', innerX + innerW, y + 26);

      ctx.fillStyle = '#475569';
      ctx.font = `600 12px ${fontStack}`;
      ctx.fillText(
        'No. 183/E, Wevellagara Road, Bollatha, Ganemulla, Sri Lanka.',
        innerX + innerW,
        y + 48
      );
      ctx.fillText(
        'Email: epssrilanka.help@gmail.com   ·   WhatsApp: +94 71 959 1100',
        innerX + innerW,
        y + 68
      );
      ctx.fillStyle = '#1E40AF';
      ctx.font = `700 12px ${fontStack}`;
      ctx.fillText('https://eps-sri-lanka.pages.dev/', innerX + innerW, y + 86);
      ctx.textAlign = 'left';

      y += logoAreaH + 14;

      // Crisp Corporate Double Divider (Navy + Gold)
      ctx.fillStyle = '#092B63';
      ctx.fillRect(innerX, y, innerW, 3);
      ctx.fillStyle = '#D97706';
      ctx.fillRect(innerX, y + 4, 180, 2);

      y += 24;

      // ===== 2. DOCUMENT TITLE & METADATA BAR =====
      ctx.fillStyle = '#0F172A';
      ctx.font = `900 26px ${fontStack}`;
      ctx.fillText('PARTNER REMITTANCE PAY SHEET', innerX, y + 8);

      ctx.fillStyle = '#475569';
      ctx.font = `600 13px ${fontStack}`;
      ctx.fillText(
        'Official Content Creator & Affiliate Commission Settlement Advice',
        innerX,
        y + 30
      );

      // Status Stamp Pill on Right
      const statusLabel = isCompleted
        ? 'PAID & SETTLED'
        : withdrawal.status.toUpperCase().replace('_', ' ');
      const pillW = 196;
      const pillX = innerX + innerW - pillW;
      drawRoundedRect(ctx, pillX, y - 16, pillW, 32, 6);
      ctx.fillStyle = isCompleted ? '#ECFDF5' : '#FEF3C7';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = isCompleted ? '#10B981' : '#F59E0B';
      ctx.stroke();
      ctx.fillStyle = isCompleted ? '#047857' : '#92400E';
      ctx.font = `800 12.5px ${fontStack}`;
      ctx.textAlign = 'center';
      ctx.fillText(statusLabel, pillX + pillW / 2, y + 4);
      ctx.textAlign = 'left';

      y += 46;

      // Metadata inline bar
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(innerX, y, innerW, 34);
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1;
      ctx.strokeRect(innerX, y, innerW, 34);

      ctx.fillStyle = '#334155';
      ctx.font = `600 12px ${monoStack}`;
      ctx.fillText(`Pay Sheet Ref: ${withdrawal.id}`, innerX + 14, y + 21);
      ctx.fillText(`Promo Code: ${publisher.promoCode}`, innerX + 430, y + 21);
      ctx.textAlign = 'right';
      ctx.fillText(`Issued: ${formatLkDateTime(new Date().toISOString())}`, innerX + innerW - 14, y + 21);
      ctx.textAlign = 'left';

      y += 50;

      // ===== 3. 4-COLUMN PAYOUT KPI SUMMARY STRIP =====
      const kpiGap = 14;
      const kpiW = (innerW - kpiGap * 3) / 4;
      const kpiH = 76;
      const kpis = [
        {
          label: 'TOTAL NET PAYOUT',
          value: formatLkr(withdrawal.amount),
          accent: isCompleted ? '#047857' : '#092B63',
          bg: isCompleted ? '#ECFDF5' : '#EFF6FF',
          border: isCompleted ? '#6EE7B7' : '#93C5FD',
        },
        {
          label: 'GROSS STUDENT PAID',
          value: sales.length > 0 ? formatLkr(totalGrossPaid) : formatLkr(withdrawal.amount),
          accent: '#0F172A',
          bg: '#FFFFFF',
          border: '#CBD5E1',
        },
        {
          label: 'GATEWAY, SERVICE & TX FEES',
          value: sales.length > 0 && totalAllFees > 0 ? `-${formatLkr(totalAllFees)}` : 'LKR 0.00',
          accent: totalAllFees > 0 ? '#B91C1C' : '#475569',
          bg: '#FFFFFF',
          border: '#CBD5E1',
        },
        {
          label: 'STUDENTS SETTLED',
          value: `${withdrawal.commissionsCount} Enrollment${withdrawal.commissionsCount === 1 ? '' : 's'}`,
          accent: '#092B63',
          bg: '#FFFFFF',
          border: '#CBD5E1',
        },
      ];

      kpis.forEach((k, idx) => {
        const kx = innerX + idx * (kpiW + kpiGap);
        drawRoundedRect(ctx, kx, y, kpiW, kpiH, 8);
        ctx.fillStyle = k.bg;
        ctx.fill();
        ctx.lineWidth = 1.2;
        ctx.strokeStyle = k.border;
        ctx.stroke();

        ctx.fillStyle = '#64748B';
        ctx.font = `700 10.5px ${fontStack}`;
        ctx.fillText(k.label, kx + 14, y + 24);

        ctx.fillStyle = k.accent;
        ctx.font = `800 19px ${monoStack}`;
        ctx.fillText(truncateText(ctx, k.value, kpiW - 28), kx + 14, y + 54);
      });

      y += kpiH + 18;

      // ===== 4. PARTNER & BANK DESTINATION DETAILS GRID =====
      const colGap = 18;
      const colW = (innerW - colGap) / 2;
      const drawDetailTable = (
        bx: number,
        by: number,
        heading: string,
        rows: Array<[string, string, boolean?]>
      ) => {
        const headerBarH = 30;
        const rowH = 29;
        const bh = headerBarH + rows.length * rowH;

        ctx.fillStyle = '#F8FAFC';
        ctx.fillRect(bx, by, colW, headerBarH);
        ctx.strokeStyle = '#CBD5E1';
        ctx.lineWidth = 1;
        ctx.strokeRect(bx, by, colW, bh);

        ctx.fillStyle = '#092B63';
        ctx.font = `800 11.5px ${fontStack}`;
        ctx.fillText(heading, bx + 14, by + 19);

        let ry = by + headerBarH;
        rows.forEach(([lbl, val, isMono]) => {
          ctx.strokeStyle = '#E2E8F0';
          ctx.beginPath();
          ctx.moveTo(bx, ry);
          ctx.lineTo(bx + colW, ry);
          ctx.stroke();

          ctx.fillStyle = '#64748B';
          ctx.font = `600 11.5px ${fontStack}`;
          ctx.fillText(lbl, bx + 14, ry + 19);

          ctx.fillStyle = '#0F172A';
          ctx.font = isMono ? `700 11.5px ${monoStack}` : `700 11.5px ${fontStack}`;
          ctx.textAlign = 'right';
          ctx.fillText(truncateText(ctx, val || '—', colW * 0.58), bx + colW - 14, ry + 19);
          ctx.textAlign = 'left';
          ry += rowH;
        });
        return bh;
      };

      const leftH = drawDetailTable(innerX, y, 'PARTNER & COMMISSION DETAILS', [
        ['Partner Full Name', publisher.fullName],
        ['Assigned Promo Code', publisher.promoCode, true],
        ['Partner Email', publisher.email],
        [
          'Commission Structure',
          publisher.commissionType === 'percentage'
            ? `${publisher.commissionValue}% (${publisher.commissionBase === 'paid_amount' ? 'Gross Paid' : 'Net After Fee'})`
            : formatLkr(publisher.commissionValue),
        ],
      ]);

      const rightH = drawDetailTable(innerX + colW + colGap, y, 'BANK TRANSFER DESTINATION', [
        ['Bank Name', withdrawal.bankName || publisher.bankName],
        ['Branch Name', withdrawal.bankBranch || publisher.bankBranch],
        ['Account Holder', withdrawal.bankAccountHolder || publisher.bankAccountHolder],
        [
          'Account No. / Ref',
          `${withdrawal.bankAccountNumber || publisher.bankAccountNumber || '—'}${
            withdrawal.bankReference ? ` · ${withdrawal.bankReference}` : ''
          }`,
          true,
        ],
      ]);

      y += Math.max(leftH, rightH) + 18;

      // ===== 5. COMPACT 5-STEP SETTLEMENT PROCESSING TIMELINE =====
      const tlH = 82;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(innerX, y, innerW, tlH);
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 1;
      ctx.strokeRect(innerX, y, innerW, tlH);

      ctx.fillStyle = '#092B63';
      ctx.font = `800 11px ${fontStack}`;
      ctx.fillText('SETTLEMENT PROCESSING TIMELINE (SLST)', innerX + 14, y + 20);

      const timelineSteps: Array<{ label: string; date?: string | null }> = [
        { label: '1. Requested', date: withdrawal.requestedAt },
        { label: '2. Accepted', date: withdrawal.acceptedAt },
        { label: '3. Checking', date: withdrawal.checkingAt },
        { label: '4. Pending Bank', date: withdrawal.pendingBankAt },
        { label: '5. Completed', date: withdrawal.completedAt },
      ];
      const stepW = (innerW - 28) / 5;
      timelineSteps.forEach((st, idx) => {
        const sx = innerX + 14 + idx * stepW;
        const done = Boolean(st.date);
        ctx.fillStyle = done ? (isCompleted ? '#059669' : '#092B63') : '#E2E8F0';
        ctx.fillRect(sx, y + 30, stepW - 8, 5);

        ctx.fillStyle = done ? '#0F172A' : '#94A3B8';
        ctx.font = `700 11.5px ${fontStack}`;
        ctx.fillText(st.label, sx, y + 52);

        ctx.fillStyle = done ? '#047857' : '#94A3B8';
        ctx.font = `600 10px ${monoStack}`;
        ctx.fillText(done ? formatLkDateTime(st.date) : 'Pending', sx, y + 69);
      });

      y += tlH + 22;
    } else {
      // Continuation page compact letterhead strip
      if (logoImg && logoImg.naturalWidth > 0) {
        const scale = Math.min(150 / logoImg.naturalWidth, 44 / logoImg.naturalHeight);
        ctx.drawImage(logoImg, innerX, y, logoImg.naturalWidth * scale, logoImg.naturalHeight * scale);
      }
      ctx.fillStyle = '#092B63';
      ctx.font = `800 17px ${fontStack}`;
      ctx.fillText(
        `PARTNER REMITTANCE PAY SHEET (Page ${pageIdx + 1} of ${chunks.length})`,
        innerX + 170,
        y + 18
      );
      ctx.fillStyle = '#64748B';
      ctx.font = `600 11.5px ${monoStack}`;
      ctx.fillText(
        `Pay Sheet ID: ${withdrawal.id}  ·  Partner: ${publisher.fullName} (${publisher.promoCode})`,
        innerX + 170,
        y + 38
      );
      y += 60;
      ctx.fillStyle = '#092B63';
      ctx.fillRect(innerX, y, innerW, 2);
      y += 20;
    }

    // ===== 6. ITEMIZED ENROLLMENT COMMISSIONS LEDGER TABLE =====
    ctx.fillStyle = '#092B63';
    ctx.font = `800 12.5px ${fontStack}`;
    ctx.fillText(
      pageIdx === 0
        ? `ITEMIZED ENROLLMENT COMMISSIONS (${sales.length} RECORD${sales.length === 1 ? '' : 'S'})`
        : 'ITEMIZED ENROLLMENT COMMISSIONS (CONTINUED)',
      innerX,
      y
    );
    y += 10;

    const headerH = 34;
    ctx.fillStyle = '#092B63';
    ctx.fillRect(innerX, y, innerW, headerH);

    const cols = [
      { x: innerX + 12, label: '#', align: 'left' as const },
      { x: innerX + 48, label: 'Date', align: 'left' as const },
      { x: innerX + 175, label: 'Student Name', align: 'left' as const },
      { x: innerX + 410, label: 'Package', align: 'left' as const },
      { x: innerX + 585, label: 'Method', align: 'left' as const },
      { x: innerX + 785, label: 'Paid (LKR)', align: 'right' as const },
      { x: innerX + 920, label: 'Fees (PH/Svc/Tx)', align: 'right' as const },
      { x: innerX + innerW - 12, label: 'Commission (LKR)', align: 'right' as const },
    ];

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 11.5px ${fontStack}`;
    cols.forEach((c) => {
      ctx.textAlign = c.align;
      ctx.fillText(c.label, c.x, y + 21);
    });
    ctx.textAlign = 'left';
    y += headerH;

    if (chunk.length === 0) {
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(innerX, y, innerW, 48);
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1;
      ctx.strokeRect(innerX, y, innerW, 48);
      ctx.fillStyle = '#475569';
      ctx.font = `600 12px ${fontStack}`;
      ctx.fillText(
        `Consolidated payout covering ${withdrawal.commissionsCount} referred enrollment(s) totaling ${formatLkr(withdrawal.amount)}.`,
        innerX + 14,
        y + 29
      );
      y += 48;
    } else {
      const rowH = 38;
      chunk.forEach((sale, rIdx) => {
        runningIndex += 1;
        if (rIdx % 2 === 1) {
          ctx.fillStyle = '#F8FAFC';
          ctx.fillRect(innerX, y, innerW, rowH);
        }
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(innerX, y + rowH);
        ctx.lineTo(innerX + innerW, y + rowH);
        ctx.stroke();

        const isPh =
          (sale.paymentMethod || '').toLowerCase() === 'payhere' ||
          Number(sale.payhereFeeAmount || 0) > 0;
        const rowTotalFees =
          Number(sale.payhereFeeAmount || 0) +
          Number(sale.serviceFeeAmount || 0) +
          Number(sale.transactionFeeAmount || 0);

        ctx.fillStyle = '#64748B';
        ctx.font = `600 11px ${monoStack}`;
        ctx.fillText(String(runningIndex), cols[0].x, y + 23);

        ctx.fillStyle = '#475569';
        ctx.fillText(formatLkDateTime(sale.earnedAt).split(',')[0] || '—', cols[1].x, y + 23);

        ctx.fillStyle = '#0F172A';
        ctx.font = `700 11.5px ${fontStack}`;
        ctx.fillText(truncateText(ctx, sale.studentName || 'EPS Student', 220), cols[2].x, y + 23);

        ctx.fillStyle = '#334155';
        ctx.font = `600 11.5px ${fontStack}`;
        ctx.fillText(
          truncateText(ctx, getCheckoutPackageDisplayName(sale.packageTier), 160),
          cols[3].x,
          y + 23
        );

        ctx.fillStyle = isPh ? '#3730A3' : '#475569';
        ctx.font = `700 11px ${fontStack}`;
        ctx.fillText(isPh ? 'PayHere' : 'Bank / QR', cols[4].x, y + 23);

        ctx.textAlign = 'right';
        ctx.fillStyle = '#0F172A';
        ctx.font = `700 11.5px ${monoStack}`;
        ctx.fillText(
          Number(sale.paidAmount || 0).toLocaleString('en-US', { minimumFractionDigits: 2 }),
          cols[5].x,
          y + 23
        );

        ctx.fillStyle = rowTotalFees > 0 ? '#B91C1C' : '#64748B';
        ctx.fillText(
          rowTotalFees > 0
            ? `-${rowTotalFees.toLocaleString('en-US', { minimumFractionDigits: 2 })}`
            : '0.00',
          cols[6].x,
          y + 23
        );

        ctx.fillStyle = '#047857';
        ctx.font = `800 11.5px ${monoStack}`;
        ctx.fillText(
          Number(sale.commissionAmount || 0).toLocaleString('en-US', { minimumFractionDigits: 2 }),
          cols[7].x,
          y + 23
        );
        ctx.textAlign = 'left';

        y += rowH;
      });
    }

    // ===== 7. FLOWING TOTALS BAND + NOTES + ELECTRONIC VERIFICATION SEAL =====
    // Anchored directly below the table (never stranded at the bottom with empty gaps!)
    if (pageIdx === chunks.length - 1) {
      // Ledger Totals Summary Band directly connected to table bottom
      const totalBarH = 42;
      ctx.fillStyle = isCompleted ? '#ECFDF5' : '#EFF6FF';
      ctx.fillRect(innerX, y, innerW, totalBarH);
      ctx.strokeStyle = isCompleted ? '#6EE7B7' : '#93C5FD';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(innerX, y, innerW, totalBarH);

      ctx.fillStyle = '#092B63';
      ctx.font = `800 12px ${fontStack}`;
      ctx.fillText(
        `LEDGER TOTAL (${withdrawal.commissionsCount} ENROLLMENT${withdrawal.commissionsCount === 1 ? '' : 'S'})`,
        cols[1].x,
        y + 26
      );

      ctx.textAlign = 'right';
      if (sales.length > 0) {
        ctx.fillStyle = '#0F172A';
        ctx.font = `800 12px ${monoStack}`;
        ctx.fillText(
          totalGrossPaid.toLocaleString('en-US', { minimumFractionDigits: 2 }),
          cols[5].x,
          y + 26
        );

        ctx.fillStyle = totalAllFees > 0 ? '#B91C1C' : '#475569';
        ctx.fillText(
          totalAllFees > 0
            ? `-${totalAllFees.toLocaleString('en-US', { minimumFractionDigits: 2 })}`
            : '0.00',
          cols[6].x,
          y + 26
        );
      }

      ctx.fillStyle = '#047857';
      ctx.font = `900 13.5px ${monoStack}`;
      ctx.fillText(formatLkr(netCommissionSum || withdrawal.amount), cols[7].x, y + 26);
      ctx.textAlign = 'left';

      y += totalBarH + 18;

      if (withdrawal.bankReference || withdrawal.adminNote) {
        ctx.fillStyle = '#F8FAFC';
        ctx.fillRect(innerX, y, innerW, 38);
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 1;
        ctx.strokeRect(innerX, y, innerW, 38);

        ctx.fillStyle = '#334155';
        ctx.font = `600 11.5px ${fontStack}`;
        const noteLine = [
          withdrawal.bankReference ? `Bank Reference: ${withdrawal.bankReference}` : '',
          withdrawal.adminNote ? `Admin Note: ${withdrawal.adminNote}` : '',
        ]
          .filter(Boolean)
          .join('   ·   ');
        ctx.fillText(truncateText(ctx, noteLine, innerW - 28), innerX + 14, y + 23);
        y += 52;
      }

      // Flowing Official Verification Seal right underneath totals
      const sealH = 86;
      drawRoundedRect(ctx, innerX, y, innerW, sealH, 8);
      ctx.fillStyle = '#F8FAFC';
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = '#CBD5E1';
      ctx.stroke();

      ctx.fillStyle = '#092B63';
      ctx.font = `800 12px ${fontStack}`;
      ctx.fillText('EPS SRI LANKA · ELECTRONIC REMITTANCE VERIFICATION SEAL', innerX + 18, y + 26);

      ctx.fillStyle = '#475569';
      ctx.font = `500 11.5px ${fontStack}`;
      ctx.fillText(
        `Authorized by: ${withdrawal.updatedByAdmin || 'EPS Finance Administration'}  ·  Generated: ${formatLkDateTime(
          new Date().toISOString()
        )} (Asia/Colombo)`,
        innerX + 18,
        y + 48
      );
      ctx.fillText(
        'This electronically verified remittance statement certifies the exact affiliate commission credited to the registered partner.',
        innerX + 18,
        y + 68
      );

      ctx.textAlign = 'right';
      ctx.fillStyle = '#64748B';
      ctx.font = `700 10.5px ${fontStack}`;
      ctx.fillText('VERIFIED TOTAL PAYOUT', innerX + innerW - 18, y + 28);
      ctx.fillStyle = isCompleted ? '#047857' : '#092B63';
      ctx.font = `900 22px ${monoStack}`;
      ctx.fillText(formatLkr(netCommissionSum || withdrawal.amount), innerX + innerW - 18, y + 60);
      ctx.textAlign = 'left';
    }

    // Subtle single-line page footer
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(innerX, H - 52);
    ctx.lineTo(innerX + innerW, H - 52);
    ctx.stroke();

    ctx.fillStyle = '#94A3B8';
    ctx.font = `600 10.5px ${fontStack}`;
    ctx.fillText('EPS Sri Lanka Partner Governance · Official Remittance Advice', innerX, H - 30);
    ctx.textAlign = 'right';
    ctx.fillText(`Page ${pageIdx + 1} of ${chunks.length}`, innerX + innerW, H - 30);
    ctx.textAlign = 'left';

    const imgData = canvas.toDataURL('image/png', 1.0);
    if (pageIdx > 0) pdf.addPage();
    pdf.addImage(imgData, 'PNG', 0, 0, pageWidth, pageHeight, undefined, 'FAST');
  });

  const safeCode = (publisher.promoCode || 'PAYSHEET').replace(/[^a-zA-Z0-9_-]/g, '');
  pdf.save(`EPS-Publisher-PaySheet-${safeCode}-${withdrawal.id.slice(-8)}.pdf`);
}

/**
 * Generates Admin Full Accounting & Audit PDF Report for a Publisher Withdrawal.
 */
export async function downloadAdminWithdrawalAuditPdf(
  withdrawal: PublisherWithdrawal
): Promise<void> {
  const W = 1240;
  const H = 1754;
  const logoImg = await loadOriginalWebsiteLogo();
  const fontStack = "'Noto Sans Sinhala', 'Iskoola Pota', 'Segoe UI', system-ui, -apple-system, sans-serif";
  const monoStack = "'Consolas', 'Courier New', monospace";

  const sales: PublisherSaleRecord[] = Array.isArray(withdrawal.commissions)
    ? withdrawal.commissions
    : [];

  const pdf = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();

  const ROWS_PER_FIRST_PAGE = 17;
  const ROWS_PER_EXTRA_PAGE = 28;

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
    const innerX = 64;
    const innerW = W - innerX * 2;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#092B63';
    ctx.fillRect(0, 0, W, 8);

    let y = 44;

    if (pageIdx === 0) {
      if (logoImg && logoImg.naturalWidth > 0) {
        const scale = Math.min(250 / logoImg.naturalWidth, 84 / logoImg.naturalHeight);
        ctx.drawImage(logoImg, innerX, y, logoImg.naturalWidth * scale, logoImg.naturalHeight * scale);
      }
      ctx.textAlign = 'right';
      ctx.fillStyle = '#092B63';
      ctx.font = `800 18px ${fontStack}`;
      ctx.fillText('EPS SRI LANKA (EPSSL) — ADMIN AUDIT REPORT', innerX + innerW, y + 26);
      ctx.fillStyle = '#475569';
      ctx.font = `600 12px ${monoStack}`;
      ctx.fillText(`Withdrawal ID: ${withdrawal.id}`, innerX + innerW, y + 50);
      ctx.fillStyle = withdrawal.status === 'completed' ? '#047857' : '#92400E';
      ctx.font = `800 13px ${fontStack}`;
      ctx.fillText(
        withdrawal.status === 'completed' ? 'PAID & SETTLED' : `STATUS: ${withdrawal.status.toUpperCase()}`,
        innerX + innerW,
        y + 74
      );
      ctx.textAlign = 'left';

      y += 96;
      ctx.fillStyle = '#092B63';
      ctx.fillRect(innerX, y, innerW, 3);
      y += 22;

      const totalGrossPaid = sales.reduce((acc, s) => acc + Number(s.paidAmount || 0), 0);
      const totalGatewayFees = sales.reduce((acc, s) => acc + Number(s.payhereFeeAmount || 0), 0);
      const totalExtraFees = sales.reduce(
        (acc, s) => acc + Number(s.serviceFeeAmount || 0) + Number(s.transactionFeeAmount || 0),
        0
      );

      drawRoundedRect(ctx, innerX, y, innerW, 114, 10);
      ctx.fillStyle = '#EFF6FF';
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = '#BFDBFE';
      ctx.stroke();

      ctx.fillStyle = '#1E40AF';
      ctx.font = `800 15px ${fontStack}`;
      ctx.fillText('පබ්ලිශර්ට ගෙවිය යුතු මුළු මුදල (TOTAL PAYABLE AMOUNT)', innerX + 22, y + 34);

      ctx.fillStyle = '#092B63';
      ctx.font = `900 36px ${monoStack}`;
      ctx.fillText(formatLkr(withdrawal.amount), innerX + 22, y + 84);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#334155';
      ctx.font = `700 13.5px ${fontStack}`;
      ctx.fillText(`මුළු සිසු ගෙවීම්: ${formatLkr(totalGrossPaid)}`, innerX + innerW - 22, y + 34);
      ctx.fillText(
        `PayHere: -${formatLkr(totalGatewayFees)} · Service/Tx: -${formatLkr(totalExtraFees)}`,
        innerX + innerW - 22,
        y + 62
      );
      ctx.fillText(`සිසුන් ගණන: ${sales.length} · Promo: ${withdrawal.promoCode || '—'}`, innerX + innerW - 22, y + 90);
      ctx.textAlign = 'left';

      y += 132;

      drawRoundedRect(ctx, innerX, y, innerW, 128, 10);
      ctx.fillStyle = '#F8FAFC';
      ctx.fill();
      ctx.strokeStyle = '#E2E8F0';
      ctx.stroke();

      ctx.fillStyle = '#092B63';
      ctx.font = `800 15px ${fontStack}`;
      ctx.fillText('පබ්ලිශර් සහ බැංකු ගිණුම් විස්තර (Publisher & Bank Transfer Details)', innerX + 22, y + 30);

      ctx.fillStyle = '#0F172A';
      ctx.font = `700 13.5px ${fontStack}`;
      ctx.fillText(`නම: ${withdrawal.publisherName || '—'}`, innerX + 22, y + 60);
      ctx.fillText(`Email: ${withdrawal.publisherEmail || '—'}`, innerX + 22, y + 86);
      ctx.fillText(`WhatsApp: ${withdrawal.publisherWhatsapp || '—'}`, innerX + 22, y + 112);

      ctx.fillText(`බැංකුව: ${withdrawal.bankName || '—'} (${withdrawal.bankBranch || '—'})`, innerX + 550, y + 60);
      ctx.fillText(`ගිණුම් හිමියා: ${withdrawal.bankAccountHolder || '—'}`, innerX + 550, y + 86);
      ctx.font = `800 14px ${monoStack}`;
      ctx.fillText(`ගිණුම් අංකය: ${withdrawal.bankAccountNumber || '—'}`, innerX + 550, y + 112);

      y += 150;
    } else {
      ctx.fillStyle = '#092B63';
      ctx.font = `800 18px ${fontStack}`;
      ctx.fillText(
        `EPS Sri Lanka — Admin Payout Audit Report (Page ${pageIdx + 1} / ${chunks.length})`,
        innerX,
        y + 18
      );
      ctx.fillStyle = '#64748B';
      ctx.font = `600 13px ${monoStack}`;
      ctx.fillText(`Withdrawal ID: ${withdrawal.id} · Promo: ${withdrawal.promoCode || '—'}`, innerX, y + 42);
      y += 66;
    }

    ctx.fillStyle = '#092B63';
    ctx.fillRect(innerX, y, innerW, 40);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `800 13px ${fontStack}`;
    const cols = [
      { x: innerX + 14, label: '#' },
      { x: innerX + 54, label: 'සිසුවාගේ නම (Student)' },
      { x: innerX + 280, label: 'Username' },
      { x: innerX + 455, label: 'පැකේජය' },
      { x: innerX + 645, label: 'ගෙවූ මුදල' },
      { x: innerX + 795, label: 'All Fees (PH/Svc/Tx)' },
      { x: innerX + 955, label: 'කොමිස් මුදල' },
    ];
    cols.forEach((c) => ctx.fillText(c.label, c.x, y + 25));

    y += 42;

    if (chunk.length === 0) {
      ctx.fillStyle = '#64748B';
      ctx.font = `600 14px ${fontStack}`;
      ctx.fillText('මෙම විත්ඩ්‍රෝවල් ඉල්ලීමට අදාළ සිසු ගෙවීම් විස්තර හමු නොවීය.', innerX + 16, y + 32);
      y += 52;
    } else {
      chunk.forEach((sale, rIdx) => {
        runningRowNumber += 1;
        const rowH = 44;
        if (rIdx % 2 === 1) {
          ctx.fillStyle = '#F8FAFC';
          ctx.fillRect(innerX, y, innerW, rowH);
        }
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(innerX, y + rowH);
        ctx.lineTo(innerX + innerW, y + rowH);
        ctx.stroke();

        const rowAllFees =
          Number(sale.payhereFeeAmount || 0) +
          Number(sale.serviceFeeAmount || 0) +
          Number(sale.transactionFeeAmount || 0);

        ctx.fillStyle = '#475569';
        ctx.font = `700 13px ${monoStack}`;
        ctx.fillText(String(runningRowNumber), cols[0].x, y + 27);

        ctx.fillStyle = '#0F172A';
        ctx.font = `700 13px ${fontStack}`;
        ctx.fillText(truncateText(ctx, sale.studentName || 'Student', 210), cols[1].x, y + 27);

        ctx.fillStyle = '#334155';
        ctx.font = `700 12px ${monoStack}`;
        ctx.fillText(truncateText(ctx, sale.studentUsername || '—', 160), cols[2].x, y + 27);

        ctx.fillStyle = '#1E40AF';
        ctx.font = `700 12px ${fontStack}`;
        ctx.fillText(truncateText(ctx, getCheckoutPackageDisplayName(sale.packageTier), 175), cols[3].x, y + 27);

        ctx.fillStyle = '#0F172A';
        ctx.font = `700 13px ${monoStack}`;
        ctx.fillText(Number(sale.paidAmount || 0).toLocaleString('en-US', { minimumFractionDigits: 2 }), cols[4].x, y + 27);

        ctx.fillStyle = rowAllFees > 0 ? '#B91C1C' : '#64748B';
        ctx.font = `700 13px ${monoStack}`;
        ctx.fillText(
          rowAllFees > 0
            ? `-${rowAllFees.toLocaleString('en-US', { minimumFractionDigits: 2 })}`
            : '0.00',
          cols[5].x,
          y + 27
        );

        ctx.fillStyle = '#047857';
        ctx.font = `800 13px ${monoStack}`;
        ctx.fillText(Number(sale.commissionAmount || 0).toLocaleString('en-US', { minimumFractionDigits: 2 }), cols[6].x, y + 27);

        y += rowH;
      });
    }

    // Flowing Verified Total Banner right beneath table (no gap!)
    if (pageIdx === chunks.length - 1) {
      y += 18;
      drawRoundedRect(ctx, innerX, y, innerW, 74, 10);
      ctx.fillStyle = '#ECFDF5';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#34D399';
      ctx.stroke();

      ctx.fillStyle = '#065F46';
      ctx.font = `800 16px ${fontStack}`;
      ctx.fillText(
        'නිල තහවුරු කළ මුළු ගෙවිය යුතු මුදල (Verified Total Payable):',
        innerX + 22,
        y + 44
      );

      ctx.textAlign = 'right';
      ctx.font = `900 24px ${monoStack}`;
      ctx.fillText(formatLkr(withdrawal.amount), innerX + innerW - 22, y + 46);
      ctx.textAlign = 'left';
    }

    const imgData = canvas.toDataURL('image/png', 1.0);
    if (pageIdx > 0) pdf.addPage();
    pdf.addImage(imgData, 'PNG', 0, 0, pageWidth, pageHeight, undefined, 'FAST');
  });

  const safeCode = (withdrawal.promoCode || 'AUDIT').replace(/[^a-zA-Z0-9_-]/g, '');
  pdf.save(`EPS-Admin-Publisher-Audit-${safeCode}-${withdrawal.id.slice(-8)}.pdf`);
}
