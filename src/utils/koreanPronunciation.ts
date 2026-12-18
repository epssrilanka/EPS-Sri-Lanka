// Deterministic Korean Hangul phonological pronunciation engine
// Produces both Revised Romanization and Sinhala phonetic script reading.

const INITIAL_CONSONANTS = [
  'ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ', 'ㅅ',
  'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ',
] as const;

const MEDIAL_VOWELS = [
  'ㅏ', 'ㅐ', 'ㅑ', 'ㅒ', 'ㅓ', 'ㅔ', 'ㅕ', 'ㅖ', 'ㅗ', 'ㅘ',
  'ㅙ', 'ㅚ', 'ㅛ', 'ㅜ', 'ㅝ', 'ㅞ', 'ㅟ', 'ㅠ', 'ㅡ', 'ㅢ', 'ㅣ',
] as const;

const FINAL_CONSONANTS = [
  '', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ',
  'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ',
  'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ',
] as const;

const INITIAL_ROMAN: Record<string, string> = {
  'ㄱ': 'g', 'ㄲ': 'kk', 'ㄴ': 'n', 'ㄷ': 'd', 'ㄸ': 'tt',
  'ㄹ': 'r', 'ㅁ': 'm', 'ㅂ': 'b', 'ㅃ': 'pp', 'ㅅ': 's',
  'ㅆ': 'ss', 'ㅇ': '', 'ㅈ': 'j', 'ㅉ': 'jj', 'ㅊ': 'ch',
  'ㅋ': 'k', 'ㅌ': 't', 'ㅍ': 'p', 'ㅎ': 'h',
};

const MEDIAL_ROMAN: Record<string, string> = {
  'ㅏ': 'a', 'ㅐ': 'ae', 'ㅑ': 'ya', 'ㅒ': 'yae', 'ㅓ': 'eo',
  'ㅔ': 'e', 'ㅕ': 'yeo', 'ㅖ': 'ye', 'ㅗ': 'o', 'ㅘ': 'wa',
  'ㅙ': 'wae', 'ㅚ': 'oe', 'ㅛ': 'yo', 'ㅜ': 'u', 'ㅝ': 'wo',
  'ㅞ': 'we', 'ㅟ': 'wi', 'ㅠ': 'yu', 'ㅡ': 'eu', 'ㅢ': 'ui', 'ㅣ': 'i',
};

const FINAL_ROMAN: Record<string, string> = {
  '': '', 'ㄱ': 'k', 'ㄲ': 'k', 'ㄳ': 'k', 'ㄴ': 'n', 'ㄵ': 'n',
  'ㄶ': 'n', 'ㄷ': 't', 'ㄹ': 'l', 'ㄺ': 'k', 'ㄻ': 'm', 'ㄼ': 'l',
  'ㄽ': 'l', 'ㄾ': 'l', 'ㄿ': 'p', 'ㅀ': 'l', 'ㅁ': 'm', 'ㅂ': 'p',
  'ㅄ': 'p', 'ㅅ': 't', 'ㅆ': 't', 'ㅇ': 'ng', 'ㅈ': 't', 'ㅊ': 't',
  'ㅋ': 'k', 'ㅌ': 't', 'ㅍ': 'p', 'ㅎ': 't',
};

// Base Sinhala consonant onsets (with inherent vowel removed when combined)
const INITIAL_SINHALA_BASE: Record<string, string> = {
  'ㄱ': 'ග', 'ㄲ': 'ක්', 'ㄴ': 'න', 'ㄷ': 'ද', 'ㄸ': 'ත්',
  'ㄹ': 'ර', 'ㅁ': 'ම', 'ㅂ': 'බ', 'ㅃ': 'ප්', 'ㅅ': 'ස',
  'ㅆ': 'ස්', 'ㅇ': '', 'ㅈ': 'ජ', 'ㅉ': 'ච්', 'ㅊ': 'ච',
  'ㅋ': 'ක', 'ㅌ': 'ත', 'ㅍ': 'ප', 'ㅎ': 'හ',
};

// Word-initial voiceless feel for ㄱ->ක, ㄷ->ද/ත, ㅂ->බ/ප, ㅈ->ජ/ච
const INITIAL_SINHALA_WORD_START: Record<string, string> = {
  'ㄱ': 'ක',
  'ㄷ': 'ද',
  'ㅂ': 'බ',
  'ㅈ': 'ජ',
};

// Sinhala vowel signs (when following a consonant) vs standalone vowels (when initial is ㅇ)
const VOWEL_SIGNS: Record<string, string> = {
  'ㅏ': 'ා',
  'ㅐ': 'ැ',
  'ㅑ': '්‍යා',
  'ㅒ': '්‍යැ',
  'ㅓ': 'ො',
  'ㅔ': 'ෙ',
  'ㅕ': '්‍යො',
  'ㅖ': '්‍යෙ',
  'ㅗ': 'ෝ',
  'ㅘ': '්වා',
  'ㅙ': '්වැ',
  'ㅚ': '්වෙ',
  'ㅛ': '්‍යෝ',
  'ㅜ': 'ූ',
  'ㅝ': '්වො',
  'ㅞ': '්වෙ',
  'ㅟ': '්වි',
  'ㅠ': '්‍යූ',
  'ㅡ': 'ූ',
  'ㅢ': 'ුයි',
  'ㅣ': 'ී',
};

const STANDALONE_VOWELS: Record<string, string> = {
  'ㅏ': 'ආ',
  'ㅐ': 'ඇ',
  'ㅑ': 'යා',
  'ㅒ': 'යැ',
  'ㅓ': 'ඔ',
  'ㅔ': 'එ',
  'ㅕ': 'යො',
  'ㅖ': 'යෙ',
  'ㅗ': 'ඕ',
  'ㅘ': 'වා',
  'ㅙ': 'වැ',
  'ㅚ': 'වේ',
  'ㅛ': 'යෝ',
  'ㅜ': 'උ',
  'ㅝ': 'වො',
  'ㅞ': 'වෙ',
  'ㅟ': 'වි',
  'ㅠ': 'යූ',
  'ㅡ': 'උ',
  'ㅢ': 'උයි',
  'ㅣ': 'ඊ',
};

const FINAL_SINHALA: Record<string, string> = {
  '': '',
  'ㄱ': 'ක්',
  'ㄲ': 'ක්',
  'ㄳ': 'ක්',
  'ㄴ': 'න්',
  'ㄵ': 'න්',
  'ㄶ': 'න්',
  'ㄷ': 'ත්',
  'ㄹ': 'ල්',
  'ㄺ': 'ක්',
  'ㄻ': 'ම්',
  'ㄼ': 'ල්',
  'ㄽ': 'ල්',
  'ㄾ': 'ල්',
  'ㄿ': 'ප්',
  'ㅀ': 'ල්',
  'ㅁ': 'ම්',
  'ㅂ': 'ප්',
  'ㅄ': 'ප්',
  'ㅅ': 'ත්',
  'ㅆ': 'ත්',
  'ㅇ': 'ං',
  'ㅈ': 'ත්',
  'ㅊ': 'ත්',
  'ㅋ': 'ක්',
  'ㅌ': 'ත්',
  'ㅍ': 'ප්',
  'ㅎ': 'ත්',
};

interface JamoSyllable {
  init: string;
  med: string;
  fin: string;
  isWordStart: boolean;
}

function isHangulSyllable(code: number): boolean {
  return code >= 0xac00 && code <= 0xd7a3;
}

function decomposeSyllable(code: number, isWordStart: boolean): JamoSyllable {
  const offset = code - 0xac00;
  const initIdx = Math.floor(offset / 588);
  const medIdx = Math.floor((offset % 588) / 28);
  const finIdx = offset % 28;
  return {
    init: INITIAL_CONSONANTS[initIdx],
    med: MEDIAL_VOWELS[medIdx],
    fin: FINAL_CONSONANTS[finIdx],
    isWordStart,
  };
}

const DOUBLE_CODA_SPLIT: Record<string, [string, string]> = {
  'ㄳ': ['ㄱ', 'ㅅ'],
  'ㄵ': ['ㄴ', 'ㅈ'],
  'ㄺ': ['ㄹ', 'ㄱ'],
  'ㄻ': ['ㄹ', 'ㅁ'],
  'ㄼ': ['ㄹ', 'ㅂ'],
  'ㄽ': ['ㄹ', 'ㅅ'],
  'ㄾ': ['ㄹ', 'ㅌ'],
  'ㄿ': ['ㄹ', 'ㅍ'],
  'ㅄ': ['ㅂ', 'ㅅ'],
};

const ASPIRATE_MAP: Record<string, string> = {
  'ㄱ': 'ㅋ',
  'ㄷ': 'ㅌ',
  'ㅂ': 'ㅍ',
  'ㅈ': 'ㅊ',
};

function applyKoreanPhonology(syllables: JamoSyllable[]): JamoSyllable[] {
  const out = syllables.map((s) => ({ ...s }));
  for (let i = 0; i < out.length - 1; i++) {
    const curr = out[i];
    const next = out[i + 1];
    if (!curr.fin) continue;

    // 1. Silent ㅎ before vowel (좋아 -> 조아) or aspiration with ㄱ/ㄷ/ㅂ/ㅈ (좋다 -> 조타)
    if (curr.fin === 'ㅎ' || curr.fin === 'ㄶ' || curr.fin === 'ㅀ') {
      const rem = curr.fin === 'ㄶ' ? 'ㄴ' : curr.fin === 'ㅀ' ? 'ㄹ' : '';
      if (next.init === 'ㅇ') {
        curr.fin = rem;
        continue;
      }
      if (ASPIRATE_MAP[next.init]) {
        curr.fin = rem;
        next.init = ASPIRATE_MAP[next.init];
        continue;
      }
      if (next.init === 'ㅅ') {
        curr.fin = rem;
        next.init = 'ㅆ';
        continue;
      }
    }

    // 2. Aspiration when coda meets ㅎ (입학 -> 이팍, 축하 -> 추카)
    if (next.init === 'ㅎ' && ASPIRATE_MAP[curr.fin]) {
      next.init = ASPIRATE_MAP[curr.fin];
      curr.fin = '';
      continue;
    }

    // 3. Liaison (연음) when next initial is ㅇ
    if (next.init === 'ㅇ') {
      if (curr.fin !== 'ㅇ') {
        if (DOUBLE_CODA_SPLIT[curr.fin]) {
          const [keep, carry] = DOUBLE_CODA_SPLIT[curr.fin];
          curr.fin = keep;
          next.init = carry;
        } else {
          next.init = curr.fin;
          curr.fin = '';
        }
        continue;
      }
    }

    // 4. Liquidization (ㄴ+ㄹ or ㄹ+ㄴ -> ㄹ+ㄹ)
    if ((curr.fin === 'ㄴ' && next.init === 'ㄹ') || (curr.fin === 'ㄹ' && next.init === 'ㄴ')) {
      curr.fin = 'ㄹ';
      next.init = 'ㄹ';
      continue;
    }

    // 5. Nasalization before ㄴ / ㅁ (감사합니다 -> 감사함니다, 한국말 -> 한궁말, 작년 -> 장년)
    if (next.init === 'ㄴ' || next.init === 'ㅁ') {
      if (['ㄱ', 'ㄲ', 'ㅋ', 'ㄳ', 'ㄺ'].includes(curr.fin)) {
        curr.fin = 'ㅇ';
      } else if (['ㄷ', 'ㅅ', 'ㅆ', 'ㅈ', 'ㅊ', 'ㅌ'].includes(curr.fin)) {
        curr.fin = 'ㄴ';
      } else if (['ㅂ', 'ㅍ', 'ㅄ', 'ㄿ'].includes(curr.fin)) {
        curr.fin = 'ㅁ';
      }
    }
  }
  return out;
}

function renderRomanWord(syllables: JamoSyllable[]): string {
  const adjusted = applyKoreanPhonology(syllables);
  return adjusted
    .map((s) => `${INITIAL_ROMAN[s.init] ?? ''}${MEDIAL_ROMAN[s.med] ?? ''}${FINAL_ROMAN[s.fin] ?? ''}`)
    .join('-');
}

const STANDALONE_SHORT_VOWELS: Record<string, string> = {
  'ㅏ': 'අ',
  'ㅐ': 'ඇ',
  'ㅑ': 'ය',
  'ㅒ': 'යැ',
  'ㅓ': 'ඔ',
  'ㅔ': 'එ',
  'ㅕ': 'යො',
  'ㅖ': 'යෙ',
  'ㅗ': 'ඔ',
  'ㅘ': 'වා',
  'ㅙ': 'වැ',
  'ㅚ': 'වෙ',
  'ㅛ': 'යො',
  'ㅜ': 'උ',
  'ㅝ': 'වො',
  'ㅞ': 'වෙ',
  'ㅟ': 'වි',
  'ㅠ': 'යු',
  'ㅡ': 'උ',
  'ㅢ': 'උයි',
  'ㅣ': 'ඉ',
};

function renderSinhalaSyllable(s: JamoSyllable): string {
  if (s.init === 'ㅇ') {
    const baseVowel = s.fin
      ? STANDALONE_SHORT_VOWELS[s.med] || 'අ'
      : STANDALONE_VOWELS[s.med] || 'අ';
    return `${baseVowel}${FINAL_SINHALA[s.fin] || ''}`;
  }

  let onset =
    (s.isWordStart && INITIAL_SINHALA_WORD_START[s.init]) ||
    INITIAL_SINHALA_BASE[s.init] ||
    '';

  // Double consonants like ㄲ (ක්ක), ㅃ (ප්ප), ㄸ (ත්ත), ㅆ (ස්ස), ㅉ (ච්ච)
  if (s.init === 'ㄲ') onset = 'ක්ක';
  else if (s.init === 'ㄸ') onset = 'ත්ත';
  else if (s.init === 'ㅃ') onset = 'ප්ප';
  else if (s.init === 'ㅆ') onset = 'ස්ස';
  else if (s.init === 'ㅉ') onset = 'ච්ච';

  let vowelPart = VOWEL_SIGNS[s.med] ?? '';
  if (s.med === 'ㅏ' && s.fin) {
    vowelPart = '';
  } else if (s.med === 'ㅓ' && s.fin) {
    vowelPart = 'ො';
  } else if (s.med === 'ㅗ' && s.fin) {
    vowelPart = 'ො';
  } else if (s.med === 'ㅜ' && s.fin) {
    vowelPart = 'ු';
  } else if (s.med === 'ㅡ' && s.fin) {
    vowelPart = 'ු';
  } else if (s.med === 'ㅣ' && s.fin) {
    vowelPart = 'ි';
  }

  return `${onset}${vowelPart}${FINAL_SINHALA[s.fin] || ''}`;
}

function renderSinhalaWord(syllables: JamoSyllable[]): string {
  const adjusted = applyKoreanPhonology(syllables);
  return adjusted.map(renderSinhalaSyllable).join('-');
}

export interface KoreanPronunciationResult {
  romanized: string;
  sinhala: string;
}

export function getKoreanPronunciation(text: string): KoreanPronunciationResult {
  const clean = text.trim().normalize('NFC');
  if (!clean) return { romanized: '', sinhala: '' };

  const romanParts: string[] = [];
  const sinhalaParts: string[] = [];

  let currentBlock: JamoSyllable[] = [];
  const flushBlock = () => {
    if (currentBlock.length === 0) return;
    romanParts.push(renderRomanWord(currentBlock));
    sinhalaParts.push(renderSinhalaWord(currentBlock));
    currentBlock = [];
  };

  for (let i = 0; i < clean.length; i++) {
    const code = clean.charCodeAt(i);
    if (isHangulSyllable(code)) {
      currentBlock.push(decomposeSyllable(code, currentBlock.length === 0));
    } else {
      flushBlock();
      const ch = clean[i];
      if (ch === ' ') {
        if (romanParts[romanParts.length - 1] !== ' ') romanParts.push(' ');
        if (sinhalaParts[sinhalaParts.length - 1] !== ' ') sinhalaParts.push(' ');
      }
    }
  }
  flushBlock();

  return {
    romanized: romanParts.join('').replace(/\s+/g, ' ').trim(),
    sinhala: sinhalaParts.join('').replace(/\s+/g, ' ').trim(),
  };
}

export function detectQueryLanguage(text: string): 'ko' | 'si' | 'en' {
  const clean = text.trim().normalize('NFC');
  if (/[\uAC00-\uD7AF\u1100-\u11FF\u3130-\u318F]/.test(clean)) {
    return 'ko';
  }
  if (/[\u0D80-\u0DFF]/.test(clean)) {
    return 'si';
  }
  return 'en';
}
