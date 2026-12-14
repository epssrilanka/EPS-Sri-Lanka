import type { Question, UBTExam } from '../types';
import { STARTER_EXAMS_SINHALA_META } from './starterExamsSinhalaMeta';

function makeChapter5Question(
  examId: string,
  examTitle: string,
  idx: number,
  spec: {
    type: 'reading' | 'listening';
    prompt: string;
    audioScriptKorean?: string;
    imageUrl?: string;
    opts: (string | { text: string; imageUrl?: string })[];
    correct: number;
  }
): Question {
  const id = `${examId}_q${String(idx + 1).padStart(2, '0')}`;
  const meta = STARTER_EXAMS_SINHALA_META[id];
  return {
    id,
    type: spec.type,
    chapter: 5,
    questionKorean: spec.prompt,
    questionSinhala: meta?.questionSinhala,
    vocabGlossarySinhala: meta?.vocabGlossarySinhala,
    optionMeaningsSinhala: meta?.optionMeaningsSinhala,
    explanationSinhala: meta?.explanationSinhala,
    audioScriptKorean: spec.audioScriptKorean,
    imageUrl: spec.imageUrl,
    options: spec.opts.map((opt, optIdx) => {
      const normalized = typeof opt === 'string' ? { text: opt } : opt;
      return {
        id: optIdx + 1,
        text: normalized.text,
        imageUrl: normalized.imageUrl,
      };
    }),
    correctAnswer: spec.correct,
    difficulty: 'easy',
    sourceExamId: examId,
    sourceExamTitle: examTitle,
  };
}

// ==================== CHAPTER 05 EXAMS (5. 날짜와 요일 · Pages 90–99) ====================
const CH5_EX1_ID = 'exam_ch05_dates_days_01';
const CH5_EX1_TITLE = 'Chapter 05 날짜와 요일 UBT 01 (Textbook p.98–99 Days & 에(시간) · 20 Qs)';
const CH5_EX2_ID = 'exam_ch05_dates_days_02';
const CH5_EX2_TITLE = 'Chapter 05 날짜와 요일 UBT 02 (Months, Dates & Past -았/었- · 20 Qs)';

export const CHAPTER5_UBT_EXAMS: UBTExam[] = [
  {
    id: CH5_EX1_ID,
    title: CH5_EX1_TITLE,
    sinhalaTitle: 'පාඩම 05 UBT විභාගය 01 (සතියේ දවස් · 에(시간) & 양력/음력 · ප්‍රශ්න 20)',
    description:
      '5. 날짜와 요일 පාඩමේ පොතෙන් ලබාගත් සැබෑ රූප රාමු, p.98–99 කියවීමේ හා ශ්‍රවණ ප්‍රශ්න සහ 요일 · 에(시간) ව්‍යාකරණ ඇතුළත් Reading 10 + Listening 10.',
    durationMinutes: 25,
    totalMarks: 200,
    packageTier: 'free',
    isFreeOnHomepage: false,
    category: 'Full Mock',
    questions: [
      // Reading 1-10 (Exact Book p.98 Reading + Genuine Book p.92-97 items)
      makeChapter5Question(CH5_EX1_ID, CH5_EX1_TITLE, 0, {
        type: 'reading',
        prompt: '다음 단어와 관계있는 것을 고르십시오.\n\n7월 15일',
        opts: [{ text: '날짜' }, { text: '요일' }, { text: '나라' }, { text: '직업' }],
        correct: 1,
      }),
      makeChapter5Question(CH5_EX1_ID, CH5_EX1_TITLE, 1, {
        type: 'reading',
        prompt: '다음 단어와 관계있는 것을 고르십시오.\n\n토요일, 일요일',
        opts: [{ text: '날짜' }, { text: '이름' }, { text: '장소' }, { text: '주말' }],
        correct: 4,
      }),
      makeChapter5Question(CH5_EX1_ID, CH5_EX1_TITLE, 2, {
        type: 'reading',
        prompt: '다음 중 밑줄 친 부분이 맞는 문장을 고르십시오.',
        opts: [
          { text: '가방은 책상 위에 갔어요.' },
          { text: '어제 친구를 만나었어요.' },
          { text: '민민아웅 씨는 커피를 마셨어요.' },
          { text: '어제는 바쁘지 않았어어요.' },
        ],
        correct: 3,
      }),
      makeChapter5Question(CH5_EX1_ID, CH5_EX1_TITLE, 3, {
        type: 'reading',
        prompt: '다음 중 밑줄 친 부분이 맞는 문장을 고르십시오.',
        opts: [
          { text: '오늘에 기숙사에 왔어요.' },
          { text: '수요일에 일을 해요.' },
          { text: '저는 회사에서 갔어요.' },
          { text: '동생은 집으로 먹었어요.' },
        ],
        correct: 2,
      }),
      makeChapter5Question(CH5_EX1_ID, CH5_EX1_TITLE, 4, {
        type: 'reading',
        prompt: '다음 글을 읽고 내용과 같은 것을 고르십시오.\n\n한국의 달력을 보면 큰 숫자와 함께 작은 숫자로 날짜가 적혀 있는 것을 볼 수 있습니다. 큰 숫자는 양력을 기준으로 한 날짜이고, 작은 숫자는 음력을 기준으로 한 날짜입니다. 한국에서는 양력과 함께 음력을 아직 사용하기 때문에 달력에도 양력과 음력을 함께 표시해 줍니다.',
        opts: [
          { text: '한국 달력의 작은 숫자는 양력입니다.' },
          { text: '한국에서는 양력만 사용합니다.' },
          { text: '한국의 달력에는 양력과 음력이 함께 표시되어 있습니다.' },
          { text: '한국의 달력에는 요일이 적혀 있지 않습니다.' },
        ],
        correct: 3,
      }),
      makeChapter5Question(CH5_EX1_ID, CH5_EX1_TITLE, 5, {
        type: 'reading',
        prompt: '다음 그림을 보고 알맞은 문장을 고르십시오.',
        imageUrl: '/assets/chapter5/items/sunday_rest.jpg',
        opts: [
          { text: '일요일에 쉬어요.' },
          { text: '토요일에 일해요.' },
          { text: '화요일에 병원에 가요.' },
          { text: '목요일에 미용실에 가요.' },
        ],
        correct: 1,
      }),
      makeChapter5Question(CH5_EX1_ID, CH5_EX1_TITLE, 6, {
        type: 'reading',
        prompt: '다음 그림을 보고 알맞은 문장을 고르십시오.',
        imageUrl: '/assets/chapter5/items/hospital.jpg',
        opts: [
          { text: '화요일에 은행에 가요.' },
          { text: '화요일에 병원에 가요.' },
          { text: '화요일에 식당에 가요.' },
          { text: '화요일에 시장에 가요.' },
        ],
        correct: 2,
      }),
      makeChapter5Question(CH5_EX1_ID, CH5_EX1_TITLE, 7, {
        type: 'reading',
        prompt: '다음 그림을 보고 알맞은 문장을 고르십시오.',
        imageUrl: '/assets/chapter5/items/hair_salon.jpg',
        opts: [
          { text: '목요일에 미용실에 가요.' },
          { text: '목요일에 약국에 가요.' },
          { text: '목요일에 커피숍에 가요.' },
          { text: '목요일에 편의점에 가요.' },
        ],
        correct: 1,
      }),
      makeChapter5Question(CH5_EX1_ID, CH5_EX1_TITLE, 8, {
        type: 'reading',
        prompt: '빈칸에 들어갈 알맞은 것을 고르십시오.\n\n어제가 일요일이에요. 오늘이 (          )이에요.',
        opts: [{ text: '월요일' }, { text: '화요일' }, { text: '금요일' }, { text: '토요일' }],
        correct: 1,
      }),
      makeChapter5Question(CH5_EX1_ID, CH5_EX1_TITLE, 9, {
        type: 'reading',
        prompt: '다음 중 "월요일 → 수요일 → 금요일 → 일요일" 활동으로 바른 것을 고르십시오.',
        imageUrl: '/assets/chapter5/scenes/week_strip.jpg',
        opts: [
          { text: '월요일에는 시장에 가고, 수요일에는 운동해요.' },
          { text: '월요일에는 영화를 보고, 금요일에는 쉬어요.' },
          { text: '일요일에는 병원에 가고, 토요일에는 은행에 가요.' },
          { text: '화요일에는 쇼핑하고, 목요일에는 일해요.' },
        ],
        correct: 1,
      }),
      // Listening 11-20 (Exact Book p.99 Track 52 + Textbook drills)
      makeChapter5Question(CH5_EX1_ID, CH5_EX1_TITLE, 10, {
        type: 'listening',
        prompt: '다음을 듣고 빈칸에 알맞은 것을 고르십시오.\n\n오늘은 [          ]입니다.',
        audioScriptKorean: '오늘은 목요일입니다.',
        opts: [{ text: '월요일' }, { text: '목요일' }, { text: '금요일' }, { text: '일요일' }],
        correct: 2,
      }),
      makeChapter5Question(CH5_EX1_ID, CH5_EX1_TITLE, 11, {
        type: 'listening',
        prompt: '다음을 듣고 들은 내용과 관계있는 그림을 고르십시오.',
        audioScriptKorean: '내일이 몇 월 며칠이에요? 10월 17일이에요.',
        opts: [
          { text: '①', imageUrl: '/assets/chapter5/exam/date_apr17.jpg' },
          { text: '②', imageUrl: '/assets/chapter5/exam/date_jul7.jpg' },
          { text: '③', imageUrl: '/assets/chapter5/exam/date_oct17.jpg' },
          { text: '④', imageUrl: '/assets/chapter5/exam/date_nov7.jpg' },
        ],
        correct: 3,
      }),
      makeChapter5Question(CH5_EX1_ID, CH5_EX1_TITLE, 12, {
        type: 'listening',
        prompt: '다음을 듣고 물음에 알맞은 대답을 고르십시오.',
        audioScriptKorean: '수요일에 일해요?',
        opts: [
          { text: '네, 수요일이에요.' },
          { text: '네, 수요일에 일해요.' },
          { text: '아니요, 수요일을 좋아해요.' },
          { text: '아니요, 수요일에 일이 많아요.' },
        ],
        correct: 2,
      }),
      makeChapter5Question(CH5_EX1_ID, CH5_EX1_TITLE, 13, {
        type: 'listening',
        prompt: '다음을 듣고 물음에 알맞은 대답을 고르십시오.',
        audioScriptKorean: '오늘이 무슨 요일이에요?',
        opts: [
          { text: '오늘입니다.' },
          { text: '주말입니다.' },
          { text: '화요일입니다.' },
          { text: '2월 9일입니다.' },
        ],
        correct: 3,
      }),
      makeChapter5Question(CH5_EX1_ID, CH5_EX1_TITLE, 14, {
        type: 'listening',
        prompt: '다음을 듣고 두 사람은 무엇에 대해 말하고 있는지 고르십시오.',
        audioScriptKorean: '8월 7일이 무슨 요일이에요? 월요일이에요.',
        opts: [{ text: '날씨' }, { text: '요일' }, { text: '음식' }, { text: '이름' }],
        correct: 2,
      }),
      makeChapter5Question(CH5_EX1_ID, CH5_EX1_TITLE, 15, {
        type: 'listening',
        prompt: '다음을 듣고 알맞은 그림을 고르십시오.',
        audioScriptKorean: '토요일에 일해요.',
        opts: [
          { text: '①', imageUrl: '/assets/chapter5/items/work.jpg' },
          { text: '②', imageUrl: '/assets/chapter5/items/sunday_rest.jpg' },
          { text: '③', imageUrl: '/assets/chapter5/items/hospital.jpg' },
          { text: '④', imageUrl: '/assets/chapter5/items/hair_salon.jpg' },
        ],
        correct: 1,
      }),
      makeChapter5Question(CH5_EX1_ID, CH5_EX1_TITLE, 16, {
        type: 'listening',
        prompt: '다음을 듣고 푸캄 씨가 일요일에 하는 일을 고르십시오.',
        audioScriptKorean: '푸캄 씨, 주말에 뭐 해요? 토요일에 한국어를 공부해요. 일요일에 운동해요.',
        opts: [
          { text: '운동을 해요.' },
          { text: '요리를 해요.' },
          { text: '영화를 봐요.' },
          { text: '미용실에 가요.' },
        ],
        correct: 1,
      }),
      makeChapter5Question(CH5_EX1_ID, CH5_EX1_TITLE, 17, {
        type: 'listening',
        prompt: '다음을 듣고 올바른 발음을 고르십시오.',
        audioScriptKorean: '강의',
        opts: [{ text: '주의' }, { text: '강의' }, { text: '예의' }, { text: '우리의' }],
        correct: 2,
      }),
      makeChapter5Question(CH5_EX1_ID, CH5_EX1_TITLE, 18, {
        type: 'listening',
        prompt: '다음을 듣고 대답으로 알맞은 것을 고르십시오.',
        audioScriptKorean: '손님, 뭐 드시겠어요?',
        opts: [
          { text: '비빔밥 주세요.' },
          { text: '화요일이에요.' },
          { text: '토요일에 운동해요.' },
          { text: '친구가 왔어요.' },
        ],
        correct: 1,
      }),
      makeChapter5Question(CH5_EX1_ID, CH5_EX1_TITLE, 19, {
        type: 'listening',
        prompt: '다음을 듣고 관계있는 날짜 그림을 고르십시오.',
        audioScriptKorean: '생일이 언제예요? 사월 십칠일이에요.',
        opts: [
          { text: '①', imageUrl: '/assets/chapter5/exam/date_apr17.jpg' },
          { text: '②', imageUrl: '/assets/chapter5/exam/date_jul7.jpg' },
          { text: '③', imageUrl: '/assets/chapter5/exam/date_oct17.jpg' },
          { text: '④', imageUrl: '/assets/chapter5/exam/date_nov7.jpg' },
        ],
        correct: 1,
      }),
    ],
  },
  {
    id: CH5_EX2_ID,
    title: CH5_EX2_TITLE,
    sinhalaTitle: 'පාඩම 05 UBT විභාගය 02 (මාස · දින & අතීත කාල -았/었- · ප්‍රශ්න 20)',
    description:
      '5. 날짜와 요일 පාඩමේ මාස 12 (유월/시월), 날짜 (월/일), අතීත කාල -았/었- රූප සහ උපන්දින සංවාද Reading 10 + Listening 10.',
    durationMinutes: 25,
    totalMarks: 200,
    packageTier: 'free',
    isFreeOnHomepage: false,
    category: 'Full Mock',
    questions: [
      makeChapter5Question(CH5_EX2_ID, CH5_EX2_TITLE, 0, {
        type: 'reading',
        prompt: '다음 그림을 보고 알맞은 문장을 고르십시오.',
        imageUrl: '/assets/chapter5/items/past_company.jpg',
        opts: [
          { text: '어제 회사에 갔어요.' },
          { text: '어제 커피를 마셨어요.' },
          { text: '어제 텔레비전을 봤어요.' },
          { text: '어제 일했어요.' },
        ],
        correct: 1,
      }),
      makeChapter5Question(CH5_EX2_ID, CH5_EX2_TITLE, 1, {
        type: 'reading',
        prompt: '다음 그림을 보고 알맞은 문장을 고르십시오.',
        imageUrl: '/assets/chapter5/items/past_coffee.jpg',
        opts: [
          { text: '어제 밥을 먹었어요.' },
          { text: '어제 커피를 마셨어요.' },
          { text: '어제 책을 읽었어요.' },
          { text: '어제 운동했어요.' },
        ],
        correct: 2,
      }),
      makeChapter5Question(CH5_EX2_ID, CH5_EX2_TITLE, 2, {
        type: 'reading',
        prompt: '다음 그림을 보고 알맞은 문장을 고르십시오.',
        imageUrl: '/assets/chapter5/items/past_tv.jpg',
        opts: [
          { text: '어제 영화를 찍었어요.' },
          { text: '어제 텔레비전을 봤어요.' },
          { text: '어제 음악을 들었어요.' },
          { text: '어제 공부를 했어요.' },
        ],
        correct: 2,
      }),
      makeChapter5Question(CH5_EX2_ID, CH5_EX2_TITLE, 3, {
        type: 'reading',
        prompt: '다음 중 "6월"과 "10월"의 올바른 읽기를 고르십시오.',
        opts: [
          { text: '육월 · 십월' },
          { text: '유월 · 시월' },
          { text: '유월 · 십일월' },
          { text: '육일 · 십일' },
        ],
        correct: 2,
      }),
      makeChapter5Question(CH5_EX2_ID, CH5_EX2_TITLE, 4, {
        type: 'reading',
        prompt: '다음 5월 달력을 보고 대화를 완성하십시오.\n\n가: 5월 27일에 뭐 했어요?\n나: (                ).',
        imageUrl: '/assets/chapter5/scenes/may_calendar_quiz.jpg',
        opts: [
          { text: '쇼핑했어요' },
          { text: '운동했어요' },
          { text: '요리했어요' },
          { text: '공부했어요' },
        ],
        correct: 1,
      }),
      makeChapter5Question(CH5_EX2_ID, CH5_EX2_TITLE, 5, {
        type: 'reading',
        prompt: '다음 그림의 음식 이름은 무엇입니까?\n\n생일에 주로 먹는 한국 음식입니다.',
        imageUrl: '/assets/chapter5/scenes/seaweed_soup.jpg',
        opts: [{ text: '비빔밥' }, { text: '김치찌개' }, { text: '미역국' }, { text: '불고기' }],
        correct: 3,
      }),
      makeChapter5Question(CH5_EX2_ID, CH5_EX2_TITLE, 6, {
        type: 'reading',
        prompt: '빈칸에 들어갈 알맞은 말을 고르십시오.\n\n작년에 한국에 (          ).',
        opts: [{ text: '와요' }, { text: '왔어요' }, { text: '갔을' }, { text: '오고 있어요' }],
        correct: 2,
      }),
      makeChapter5Question(CH5_EX2_ID, CH5_EX2_TITLE, 7, {
        type: 'reading',
        prompt: '다음 2월 달력 그림에서 "음 1.1"과 같이 작은 글씨는 무엇을 나타냅니까?',
        imageUrl: '/assets/chapter5/culture/solar_lunar_cal.jpg',
        opts: [{ text: '음력 날짜' }, { text: '양력 날짜' }, { text: '생일 날짜' }, { text: '근무 시간' }],
        correct: 1,
      }),
      makeChapter5Question(CH5_EX2_ID, CH5_EX2_TITLE, 8, {
        type: 'reading',
        prompt: '다음 중 한국의 공휴일 설명으로 맞는 것을 고르십시오.',
        opts: [
          { text: '설날과 추석은 양력을 기준으로 합니다.' },
          { text: '크리스마스(12월 25일)는 음력을 기준으로 합니다.' },
          { text: '부처님의 탄생일(4월 8일)은 음력을 기준으로 기념합니다.' },
          { text: '회사나 학교의 일정은 음력을 기준으로 합니다.' },
        ],
        correct: 3,
      }),
      makeChapter5Question(CH5_EX2_ID, CH5_EX2_TITLE, 9, {
        type: 'reading',
        prompt: '다음 그림을 보고 빈칸에 알맞은 것을 고르십시오.\n\n가: 생일에 뭐 했어요?\n나: 친구가 기숙사에 와서 (                ).',
        imageUrl: '/assets/chapter5/scenes/dialogue2_scene.jpg',
        opts: [
          { text: '케이크를 먹었어요' },
          { text: '수영을 했어요' },
          { text: '병원에 갔어요' },
          { text: '신문을 읽었어요' },
        ],
        correct: 1,
      }),
      // Listening 11-20
      makeChapter5Question(CH5_EX2_ID, CH5_EX2_TITLE, 10, {
        type: 'listening',
        prompt: '다음을 듣고 관계있는 날짜 그림을 고르십시오.',
        audioScriptKorean: '오늘은 칠월 칠일이에요.',
        opts: [
          { text: '①', imageUrl: '/assets/chapter5/exam/date_apr17.jpg' },
          { text: '②', imageUrl: '/assets/chapter5/exam/date_jul7.jpg' },
          { text: '③', imageUrl: '/assets/chapter5/exam/date_oct17.jpg' },
          { text: '④', imageUrl: '/assets/chapter5/exam/date_nov7.jpg' },
        ],
        correct: 2,
      }),
      makeChapter5Question(CH5_EX2_ID, CH5_EX2_TITLE, 11, {
        type: 'listening',
        prompt: '다음을 듣고 관계있는 날짜 그림을 고르십시오.',
        audioScriptKorean: '십일월 칠일에 한국에 왔어요.',
        opts: [
          { text: '①', imageUrl: '/assets/chapter5/exam/date_apr17.jpg' },
          { text: '②', imageUrl: '/assets/chapter5/exam/date_jul7.jpg' },
          { text: '③', imageUrl: '/assets/chapter5/exam/date_oct17.jpg' },
          { text: '④', imageUrl: '/assets/chapter5/exam/date_nov7.jpg' },
        ],
        correct: 4,
      }),
      makeChapter5Question(CH5_EX2_ID, CH5_EX2_TITLE, 12, {
        type: 'listening',
        prompt: '다음을 듣고 물음에 알맞은 대답을 고르십시오.',
        audioScriptKorean: '생일이 언제예요?',
        opts: [
          { text: '5월 20일이에요.' },
          { text: '화요일에 가요.' },
          { text: '케이크를 먹었어요.' },
          { text: '기숙사에 있어요.' },
        ],
        correct: 1,
      }),
      makeChapter5Question(CH5_EX2_ID, CH5_EX2_TITLE, 13, {
        type: 'listening',
        prompt: '다음을 듣고 물음에 알맞은 대답을 고르십시오.',
        audioScriptKorean: '생일에 뭐 했어요?',
        opts: [
          { text: '미역국을 먹었어요.' },
          { text: '내일 일요일이에요.' },
          { text: '10월 1일이에요.' },
          { text: '주말에 운동해요.' },
        ],
        correct: 1,
      }),
      makeChapter5Question(CH5_EX2_ID, CH5_EX2_TITLE, 14, {
        type: 'listening',
        prompt: '다음을 듣고 알맞은 그림을 고르십시오.',
        audioScriptKorean: '어제 일했어요.',
        opts: [
          { text: '①', imageUrl: '/assets/chapter5/items/past_work.jpg' },
          { text: '②', imageUrl: '/assets/chapter5/items/past_coffee.jpg' },
          { text: '③', imageUrl: '/assets/chapter5/items/past_tv.jpg' },
          { text: '④', imageUrl: '/assets/chapter5/items/past_company.jpg' },
        ],
        correct: 1,
      }),
      makeChapter5Question(CH5_EX2_ID, CH5_EX2_TITLE, 15, {
        type: 'listening',
        prompt: '다음을 듣고 알맞은 그림을 고르십시오.',
        audioScriptKorean: '어제 텔레비전을 봤어요.',
        opts: [
          { text: '①', imageUrl: '/assets/chapter5/items/past_company.jpg' },
          { text: '②', imageUrl: '/assets/chapter5/items/past_coffee.jpg' },
          { text: '③', imageUrl: '/assets/chapter5/items/past_tv.jpg' },
          { text: '④', imageUrl: '/assets/chapter5/items/past_work.jpg' },
        ],
        correct: 3,
      }),
      makeChapter5Question(CH5_EX2_ID, CH5_EX2_TITLE, 16, {
        type: 'listening',
        prompt: '다음을 듣고 들은 날짜를 고르십시오.',
        audioScriptKorean: '유월 이십일일',
        opts: [{ text: '6월 21일' }, { text: '8월 7일' }, { text: '10월 22일' }, { text: '3월 15일' }],
        correct: 1,
      }),
      makeChapter5Question(CH5_EX2_ID, CH5_EX2_TITLE, 17, {
        type: 'listening',
        prompt: '다음을 듣고 내용과 같은 것을 고르십시오.',
        audioScriptKorean: '프엉 씨, 생일에 뭐 했어요? 친구가 기숙사에 왔어요. 그리고 같이 미역국을 먹었어요.',
        opts: [
          { text: '프엉 씨는 생일에 미역국을 먹었어요.' },
          { text: '프엉 씨는 병원에 갔어요.' },
          { text: '프엉 씨는 혼자 쇼핑했어요.' },
          { text: '프엉 씨는 회사에서 잤어요.' },
        ],
        correct: 1,
      }),
      makeChapter5Question(CH5_EX2_ID, CH5_EX2_TITLE, 18, {
        type: 'listening',
        prompt: '다음을 듣고 질문에 맞는 답을 고르십시오.',
        audioScriptKorean: '어제 뭐 했어요? 지난주에 산 책을 읽었어요.',
        opts: [
          { text: '어제 책을 읽었어요.' },
          { text: '어제 커피를 마셨어요.' },
          { text: '어제 회사를 쉬었어요.' },
          { text: '어제 케이크를 만들었어요.' },
        ],
        correct: 1,
      }),
      makeChapter5Question(CH5_EX2_ID, CH5_EX2_TITLE, 19, {
        type: 'listening',
        prompt: '다음을 듣고 오늘이 무슨 요일인지 고르십시오.',
        audioScriptKorean: '오늘은 금요일이고, 내일은 주말 토요일이에요.',
        opts: [{ text: '목요일' }, { text: '금요일' }, { text: '토요일' }, { text: '일요일' }],
        correct: 2,
      }),
    ],
  },
];
