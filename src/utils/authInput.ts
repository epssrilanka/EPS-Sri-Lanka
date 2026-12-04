export function cleanAuthText(raw: string): string {
  if (!raw) return '';
  return raw
    // Remove invisible / zero-width / directional formatting characters often injected by mobile keyboards & autofill
    .replace(/[\u200B-\u200F\u202A-\u202E\u2060\uFEFF\u00AD]/g, '')
    // Normalize non-breaking and Unicode spaces to regular ASCII space
    .replace(/[\u00A0\u1680\u2000-\u200A\u202F\u205F\u3000]/g, ' ')
    // Normalize Unicode dashes/minus signs
    .replace(/[\u2010-\u2015\u2212]/g, '-')
    // Convert fullwidth digits/letters (mobile IME edge case) to ASCII
    .replace(/[\uFF10-\uFF19]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .replace(/[\uFF21-\uFF3A]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .replace(/[\uFF41-\uFF5A]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .trim();
}

function extractSriLankanLocal9(raw: string): string | null {
  const cleaned = cleanAuthText(raw);
  if (!cleaned) return null;
  // Ensure string only consists of phone characters (+, -, spaces, parentheses, digits)
  if (!/^[+\d\s().-]+$/.test(cleaned)) return null;
  const digits = cleaned.replace(/\D/g, '');
  if (digits.length === 10 && digits.startsWith('0')) {
    return digits.slice(1);
  }
  if (digits.length === 11 && digits.startsWith('94')) {
    return digits.slice(2);
  }
  if (digits.length === 12 && digits.startsWith('094')) {
    return digits.slice(3);
  }
  if (digits.length === 9 && /^[1-9]/.test(digits)) {
    return digits;
  }
  return null;
}

export function normalizeSriLankanPhone(raw: string): string {
  const cleaned = cleanAuthText(raw);
  const local9 = extractSriLankanLocal9(cleaned);
  if (local9 && local9.startsWith('7')) {
    return `0${local9}`;
  }
  if (local9 && cleaned.replace(/\D/g, '').startsWith('94')) {
    return `0${local9}`;
  }
  return cleaned;
}

export function buildIdentifierCandidates(raw: string): string[] {
  const cleaned = cleanAuthText(raw);
  if (!cleaned) return [];

  const candidates: string[] = [];
  const push = (val: string) => {
    const v = val.trim();
    if (v && !candidates.includes(v)) {
      candidates.push(v);
    }
  };

  push(cleaned);

  // Compact whitespace/dash variant for NIC / usernames
  const compact = cleaned.replace(/\s+/g, '');
  push(compact);

  // NIC variants (old 9 digits + V/X or 12 digits)
  if (/^[0-9]{9}[vx]$/i.test(compact) || /^[0-9]{12}$/.test(compact)) {
    push(compact.toUpperCase());
    push(compact.toLowerCase());
  }

  // Sri Lankan phone formats (+94, 94, missing leading 0, spaces)
  const local9 = extractSriLankanLocal9(cleaned);
  if (local9) {
    push(`0${local9}`);
    push(`94${local9}`);
    push(`+94${local9}`);
    push(local9);
  }

  return candidates.slice(0, 6);
}

export function buildPasswordCandidates(raw: string): string[] {
  if (!raw) return [];
  const candidates: string[] = [];
  const push = (val: string) => {
    if (val && !candidates.includes(val)) {
      candidates.push(val);
    }
  };

  const cleaned = cleanAuthText(raw);
  // Prefer cleaned password first so accidental mobile trailing spaces/zero-width chars resolve on first try,
  // while keeping raw input as a candidate in case an existing password literally contains spaces.
  if (cleaned) push(cleaned);
  push(raw);

  const local9 = extractSriLankanLocal9(cleaned);
  if (local9) {
    push(`0${local9}`);
    push(`94${local9}`);
    push(`+94${local9}`);
    push(local9);
  }

  return candidates.slice(0, 5);
}
