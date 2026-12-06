import { detectQueryLanguage } from './koreanPronunciation';

export function countSinhalaBaseLetters(text: string): number {
  return (text.match(/[\u0D85-\u0DC6]/g) || []).length;
}

const VALID_SINGLE_SINHALA_WORDS = new Set(['ලේ', 'තේ', 'රෑ', 'නෑ', 'බෑ', 'මේ', 'ඒ', 'පෑ']);

export function classifyDictionaryCategory(
  korean: string,
  sinhala: string,
  english?: string
): string {
  const haystack = `${korean} ${sinhala} ${english || ''}`.toLowerCase();

  if (
    /(helmet|mask|glove|boot|vest|goggle|safety|protect|harness|earplug|ආරක්ෂිත|හිස්වැසු|අත්වැසු|මුඛ|සපත්තු|안전|마스크|장갑|보안|보호)/.test(
      haystack
    )
  ) {
    return 'ආරක්ෂිත උපකරණ (Safety Gear)';
  }
  if (
    /(hammer|wrench|drill|saw|pliers|screwdriver|ladder|knife|tool|tape|bolt|screw|grinder|spanner|cutter|මිටිය|යතුර|කියත|මෙවලම|පිහිය|මුවහත්|ආයුධ|망치|드릴|공구|톱|펜치|니퍼|드라이버|나사|스패너|커터|절단기|사포|그라인더|대패|장도리)/.test(
      haystack
    )
  ) {
    return 'වැඩබිම් මෙවලම් (Tools)';
  }
  if (
    /(machine|crane|forklift|press|motor|weld|switch|generator|conveyor|engine|යන්ත්‍ර|වෙල්ඩින්|දොඹකර|මෝටර|기계|용접|지게차|프레스|스위치|크레인)/.test(
      haystack
    )
  ) {
    return 'යන්ත්‍රෝපකරණ (Machinery)';
  }
  if (
    /(hospital|clinic|doctor|nurse|medicine|pharmacy|sick|pain|fever|hurt|ambulance|emergency|blood|health|dental|clinic|prescription|රෝහල|වෛද්‍ය|බෙහෙත්|උණ|වේදනා|අසනීප|ප්‍රතිකාර|සායනය|병원|의사|약국|아프|감기|치료|응급|치과|내과|외과|안과|진료|처방|환자)/.test(
      haystack
    ) ||
    /(?:^|[\s(/])ලේ(?=$|[\s)/,])/.test(sinhala)
  ) {
    return 'සෞඛ්‍ය හා වෛද්‍ය (Health & Medical)';
  }
  if (
    /(salary|wage|pay|money|bank|bonus|overtime|tax|insurance|contract|passport|visa|account|allowance|වැටුප|පඩි|සල්ලි|මුදල්|බැංකු|වීසා|කොන්ත්‍රාත්|රක්ෂණ|දීමනා|월급|돈|급여|임금|수당|은행|통장|계좌|계약|보험|여권|비자|출입국)/.test(
      haystack
    )
  ) {
    return 'වැටුප් හා කොන්ත්‍රාත් (Salary & Contract)';
  }
  if (
    /(shift|break|rest|leave|holiday|vacation|overtime|night shift|schedule|hour|minute|timetable|නිවාඩු|විවේක|වැඩ මුර|රාත්‍රී|වේලාව|කාලසටහන|교대|휴게|휴가|야간|근무|시간|휴일|공휴일|일정)/.test(
      haystack
    )
  ) {
    return 'වැඩ මුරය (Work Shift)';
  }
  if (
    /(factory|workshop|warehouse|office|boss|manager|coworker|colleague|workplace|danger|warning|work|job|company|කර්මාන්තශාලා|වැඩපොළ|කාර්යාල|අනතුරු|වැඩ|සේවා|ආයතන|공장|회사|작업|일하다|사무실|위험|창고|직장|사업장|근로자)/.test(
      haystack
    )
  ) {
    return 'වැඩබිම (Workplace)';
  }
  if (
    /(hello|goodbye|thank|sorry|welcome|excuse|morning|night|please|greeting|ආයුබෝවන්|ස්තූති|ස්තුති|සමාවෙන්න|සුභ|안녕|감사|미안|죄송|반갑|고맙|인사)/.test(
      haystack
    )
  ) {
    return 'සුබ පැතුම් (Greetings)';
  }
  if (
    /(farm|greenhouse|crop|vegetable|seed|soil|tractor|pig|cow|harvest|cowherd|agriculture|weed|fertilizer|pesticide|කෘෂි|ගොවි|එළවළු|වගා|පැළ|පොහොර|වල්පැල|농장|비닐하우스|채소|수확|농업|밭|논|축사|잡초|비료|농약|모종)/.test(
      haystack
    )
  ) {
    return 'කෘෂිකර්මාන්තය (Agriculture)';
  }
  if (
    /(steel|metal|plastic|pack|packaging|wood|paint|glass|assemble|produce|manufactur|iron|නිෂ්පාදන|ඇසුරුම්|යකඩ|ලී|ප්ලාස්ටික්|පින්තාරු|포장|조립|철|플라스틱|제조|생산|페인트)/.test(
      haystack
    )
  ) {
    return 'කර්මාන්ත (Manufacturing)';
  }
  if (
    /(house|home|room|dorm|dormitory|bed|kitchen|bathroom|toilet|rent|aircon|heater|apartment|clean|laundry|ගෙදර|නිවස|කාමර|නේවාසිකාගාර|කුස්සි|වැසිකිළි|ඇඳ|ලොන්ඩ්‍රි|집|방|기숙사|화장실|부엌|청소|숙소|세탁실|휴게실|샤워실)/.test(
      haystack
    )
  ) {
    return 'නවාතැන් (Living)';
  }
  if (
    /(ratio|percent|percentage|graph|chart|half|more than|less than|increase|decrease|average|අනුපාතය|ප්‍රතිශතය|ප්‍රස්තාර|භාගය|සාමාන්‍ය|비율|절반|이상|이하|미만|증가|감소|상승|하락|그래프)/.test(
      haystack
    )
  ) {
    return 'ප්‍රස්තාර වචන (Chart & Graph Terms)';
  }
  if (
    /^(zero|one|two|three|four|five|six|seven|eight|nine|ten|hundred|thousand|일|이|삼|사|오|육|칠|팔|구|십|백|천|만|하나|둘|셋|넷|다섯|එක|දෙක|තුන|හතර|පහ|දහය)$/.test(
      haystack.trim()
    )
  ) {
    return 'සංඛ්‍යා';
  }

  return 'දෛනික ජීවිතය (Daily Life)';
}

export function isCompleteWordEntry(
  korean: string,
  sinhala: string,
  _english?: string,
  rawQuery?: string
): boolean {
  const k = korean.trim();
  const s = sinhala.trim();
  if (!k || !s) return false;
  if (k.length > 90 || s.length > 150) return false;
  if (/^\d+\s*[-.]/.test(k) || /^\d+\s*[-.]/.test(s)) return false;

  // Reject standalone Hangul Jamo (incomplete Korean characters) or missing Hangul syllables
  if (/[\u1100-\u11FF\u3130-\u318F]/.test(k)) return false;
  if (!/[\uAC00-\uD7A3]/.test(k)) return false;

  // Must contain actual Sinhala characters (prevents echoing raw untranslated English/Korean into DB)
  if (!/[\u0D80-\u0DFF]/.test(s)) return false;

  // Reject Sinhala ending with trailing ZWJ (mid-typing conjunct fragment)
  if (/\u200D$/.test(s)) return false;

  // Reject single-letter / single-base-character Sinhala fragments unless known valid 1-syllable word
  const sinhalaBaseCount = countSinhalaBaseLetters(s);
  if (sinhalaBaseCount < 2 && !VALID_SINGLE_SINHALA_WORDS.has(s)) return false;

  // Validate rawQuery if provided so partial keystrokes never get persisted
  if (rawQuery) {
    const q = rawQuery.trim();
    const qLang = detectQueryLanguage(q);
    if (/[\u1100-\u11FF\u3130-\u318F]/.test(q)) return false;
    if (qLang === 'si') {
      if (/\u200D$/.test(q)) return false;
      if (countSinhalaBaseLetters(q) < 2 && !VALID_SINGLE_SINHALA_WORDS.has(q)) return false;
    } else if (qLang === 'en') {
      if (q.replace(/[^a-zA-Z]/g, '').length < 2) return false;
    }
  }

  return true;
}

export function sanitizeOptionalEnglish(english?: string): string | undefined {
  if (!english) return undefined;
  const clean = english.trim();
  if (!clean || clean.includes('***')) return undefined;
  // Reject 1-char Latin noise unless it's a valid numeral
  if (clean.length === 1 && !/^\d$/.test(clean)) return undefined;
  return clean;
}
