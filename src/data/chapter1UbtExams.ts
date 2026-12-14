import type { Question, UBTExam } from '../types';
import { STARTER_EXAMS_SINHALA_META } from './starterExamsSinhalaMeta';

const FLAG_SVGS = {
  sri_lanka: '/assets/chapter1/flags/sri_lanka.jpg',
  nepal: '/assets/chapter1/flags/nepal.jpg',
  korea: '/assets/chapter1/flags/korea.jpg',
  vietnam: '/assets/chapter1/flags/vietnam.jpg',
  thailand: '/assets/chapter1/flags/thailand.jpg',
};

const SCENE_SVGS = {
  carpenter: '/assets/chapter1/occupations/carpenter.jpg',
  doctor: '/assets/chapter1/occupations/doctor.jpg',
  cook: '/assets/chapter1/occupations/cook.jpg',
  arcCard: '/assets/chapter1/scenes/arc_card_huyen.jpg',
  bowing: '/assets/chapter1/scenes/etiquette_bowing.jpg',
  handshake: '/assets/chapter1/scenes/etiquette_handshake.jpg',
};

function makeExamQuestion(
  examId: string,
  examTitle: string,
  idx: number,
  spec: {
    type: 'reading' | 'listening';
    prompt: string;
    audioScriptKorean?: string;
    imageUrl?: string;
    opts: [string, string, string, string];
    correct: number;
  }
): Question {
  const id = `${examId}_q${String(idx + 1).padStart(2, '0')}`;
  const meta = STARTER_EXAMS_SINHALA_META[id];
  return {
    id,
    type: spec.type,
    chapter: 1,
    questionKorean: spec.prompt,
    questionSinhala: meta?.questionSinhala,
    vocabGlossarySinhala: meta?.vocabGlossarySinhala,
    optionMeaningsSinhala: meta?.optionMeaningsSinhala,
    explanationSinhala: meta?.explanationSinhala,
    audioScriptKorean: spec.audioScriptKorean,
    imageUrl: spec.imageUrl,
    options: spec.opts.map((text, optIdx) => ({
      id: optIdx + 1,
      text,
    })),
    correctAnswer: spec.correct,
    difficulty: 'easy',
    sourceExamId: examId,
    sourceExamTitle: examTitle,
  };
}

const EXAM1_ID = 'exam_ch01_self_intro_01';
const EXAM1_TITLE = 'Chapter 01 자기소개 UBT 01 (Countries, Occupations & 입니다/입니까 · 20 Qs)';

const EXAM1_QUESTIONS: Question[] = [
  // Reading 1 - 10
  makeExamQuestion(EXAM1_ID, EXAM1_TITLE, 0, {
    type: 'reading',
    prompt: '다음 국기는 어느 나라입니까?',
    imageUrl: FLAG_SVGS.sri_lanka,
    opts: ['스리랑카', '네팔', '방글라데시', '필리핀'],
    correct: 1,
  }),
  makeExamQuestion(EXAM1_ID, EXAM1_TITLE, 1, {
    type: 'reading',
    prompt: '다음 국기는 어느 나라입니까?',
    imageUrl: FLAG_SVGS.nepal,
    opts: ['라오스', '네팔', '캄보디아', '몽골'],
    correct: 2,
  }),
  makeExamQuestion(EXAM1_ID, EXAM1_TITLE, 2, {
    type: 'reading',
    prompt: '다음 그림에 맞는 직업을 고르십시오.',
    imageUrl: SCENE_SVGS.carpenter,
    opts: ['농부', '어부', '목수', '점원'],
    correct: 3,
  }),
  makeExamQuestion(EXAM1_ID, EXAM1_TITLE, 3, {
    type: 'reading',
    prompt: '다음 그림에 맞는 직업을 고르십시오.',
    imageUrl: SCENE_SVGS.doctor,
    opts: ['경찰관', '소방관', '선생님', '의사'],
    correct: 4,
  }),
  makeExamQuestion(EXAM1_ID, EXAM1_TITLE, 4, {
    type: 'reading',
    prompt: '빈칸에 들어갈 가장 알맞은 것을 고르십시오.\n\n가: 어느 나라 (        )입니까?\n나: 저는 동티모르 사람입니다.',
    opts: ['이름', '사람', '국적', '직업'],
    correct: 2,
  }),
  makeExamQuestion(EXAM1_ID, EXAM1_TITLE, 5, {
    type: 'reading',
    prompt: '빈칸에 들어갈 가장 알맞은 것을 고르십시오.\n\n가: 이름이 무엇(        )?\n나: 제 이름은 아궁입니다.',
    opts: ['입니까', '입니다', '은', '는'],
    correct: 1,
  }),
  makeExamQuestion(EXAM1_ID, EXAM1_TITLE, 6, {
    type: 'reading',
    prompt: '빈칸에 들어갈 가장 알맞은 것을 고르십시오.\n\n저는 마두(        ). 네팔 사람입니다.',
    opts: ['입니까', '누구', '입니다', '어느'],
    correct: 3,
  }),
  makeExamQuestion(EXAM1_ID, EXAM1_TITLE, 7, {
    type: 'reading',
    prompt: '다음 단어와 관계있는 것은 무엇입니까?\n\n[ 한국 · 베트남 · 스리랑카 · 태국 ]',
    opts: ['직업', '이름', '나라', '인사'],
    correct: 3,
  }),
  makeExamQuestion(EXAM1_ID, EXAM1_TITLE, 8, {
    type: 'reading',
    prompt: '다음 단어와 관계있는 것은 무엇입니까?\n\n[ 학생 · 근로자 · 회사원 · 간호사 ]',
    opts: ['국적', '직업', '나라', '인사'],
    correct: 2,
  }),
  makeExamQuestion(EXAM1_ID, EXAM1_TITLE, 9, {
    type: 'reading',
    prompt: '다음 신분증에 대한 설명으로 맞는 것을 고르십시오.',
    imageUrl: SCENE_SVGS.arcCard,
    opts: [
      '이 사람은 태국 사람입니다.',
      '이 사람의 이름은 마두입니다.',
      '이 사람은 베트남 사람입니다.',
      '이 사람은 한국 사람입니다.',
    ],
    correct: 3,
  }),
  // Listening 11 - 20
  makeExamQuestion(EXAM1_ID, EXAM1_TITLE, 10, {
    type: 'listening',
    prompt: '들은 것을 고르십시오.',
    audioScriptKorean: '스리랑카',
    opts: ['스리랑카', '인도네시아', '우즈베키스탄', '파키스탄'],
    correct: 1,
  }),
  makeExamQuestion(EXAM1_ID, EXAM1_TITLE, 11, {
    type: 'listening',
    prompt: '들은 것을 고르십시오.',
    audioScriptKorean: '소방관',
    opts: ['경찰관', '공무원', '소방관', '운전기사'],
    correct: 3,
  }),
  makeExamQuestion(EXAM1_ID, EXAM1_TITLE, 12, {
    type: 'listening',
    prompt: '들은 것을 고르십시오.',
    audioScriptKorean: '회사원입니다.',
    opts: ['학생입니다.', '근로자입니다.', '기술자입니다.', '회사원입니다.'],
    correct: 4,
  }),
  makeExamQuestion(EXAM1_ID, EXAM1_TITLE, 13, {
    type: 'listening',
    prompt: '들은 것을 고르십시오.',
    audioScriptKorean: '동티모르',
    opts: ['동티모르', '캄보디아', '미얀마', '라오스'],
    correct: 1,
  }),
  makeExamQuestion(EXAM1_ID, EXAM1_TITLE, 14, {
    type: 'listening',
    prompt: '다음을 듣고 질문에 알맞은 대답을 고르십시오.',
    audioScriptKorean: '어느 나라 사람입니까?',
    opts: ['제 이름은 아궁입니다.', '네, 근로자입니다.', '저는 네팔 사람입니다.', '잘 부탁드립니다.'],
    correct: 3,
  }),
  makeExamQuestion(EXAM1_ID, EXAM1_TITLE, 15, {
    type: 'listening',
    prompt: '다음을 듣고 질문에 알맞은 대답을 고르십시오.',
    audioScriptKorean: '이름이 무엇입니까?',
    opts: ['다린두입니다.', '스리랑카입니다.', '선생님입니다.', '회사원입니다.'],
    correct: 1,
  }),
  makeExamQuestion(EXAM1_ID, EXAM1_TITLE, 16, {
    type: 'listening',
    prompt: '다음을 듣고 질문에 알맞은 대답을 고르십시오.',
    audioScriptKorean: '칼로 씨는 근로자입니까?',
    opts: ['필리핀 사람입니다.', '네, 근로자입니다.', '제 이름은 칼로입니다.', '어느 나라 사람입니까?'],
    correct: 2,
  }),
  makeExamQuestion(EXAM1_ID, EXAM1_TITLE, 17, {
    type: 'listening',
    prompt: '다음을 듣고 알맞은 나라를 고르십시오.',
    audioScriptKorean: '안녕하세요? 저는 닛차난입니다. 태국 사람입니다.',
    opts: ['중국', '몽골', '태국', '베트남'],
    correct: 3,
  }),
  makeExamQuestion(EXAM1_ID, EXAM1_TITLE, 18, {
    type: 'listening',
    prompt: '다음을 듣고 이 사람의 직업을 고르십시오.',
    audioScriptKorean: '아딧 씨는 회사원입니까? 아니요, 저는 요리사입니다.',
    opts: ['회사원', '간호사', '요리사', '점원'],
    correct: 3,
  }),
  makeExamQuestion(EXAM1_ID, EXAM1_TITLE, 19, {
    type: 'listening',
    prompt: '다음 대화에 이어질 말로 가장 알맞은 것을 고르십시오.',
    audioScriptKorean: '만나서 반갑습니다. 저는 리리입니다.',
    opts: ['어느 나라입니까?', '아니요, 아닙니다.', '잘 부탁드립니다.', '누구입니까?'],
    correct: 3,
  }),
];

const EXAM2_ID = 'exam_ch01_self_intro_02';
const EXAM2_TITLE = 'Chapter 01 자기소개 UBT 02 (은/는, Greeting Etiquette & Reading · 20 Qs)';

const EXAM2_QUESTIONS: Question[] = [
  // Reading 1 - 10
  makeExamQuestion(EXAM2_ID, EXAM2_TITLE, 0, {
    type: 'reading',
    prompt: '다음 국기는 어느 나라입니까?',
    imageUrl: FLAG_SVGS.korea,
    opts: ['중국', '한국', '몽골', '라오스'],
    correct: 2,
  }),
  makeExamQuestion(EXAM2_ID, EXAM2_TITLE, 1, {
    type: 'reading',
    prompt: '다음 국기는 어느 나라입니까?',
    imageUrl: FLAG_SVGS.vietnam,
    opts: ['베트남', '미얀마', '태국', '캄보디아'],
    correct: 1,
  }),
  makeExamQuestion(EXAM2_ID, EXAM2_TITLE, 2, {
    type: 'reading',
    prompt: '다음 그림에 맞는 직업을 고르십시오.',
    imageUrl: SCENE_SVGS.cook,
    opts: ['농부', '어부', '요리사', '운전기사'],
    correct: 3,
  }),
  makeExamQuestion(EXAM2_ID, EXAM2_TITLE, 3, {
    type: 'reading',
    prompt: '빈칸에 들어갈 가장 알맞은 것을 고르십시오.\n\n푸캄(        ) 태국 사람입니다.',
    opts: ['은', '는', '씨', '저'],
    correct: 1,
  }),
  makeExamQuestion(EXAM2_ID, EXAM2_TITLE, 4, {
    type: 'reading',
    prompt: '빈칸에 들어갈 가장 알맞은 것을 고르십시오.\n\n자야(        ) 간호사입니다.',
    opts: ['은', '는', '입니까', '사람'],
    correct: 2,
  }),
  makeExamQuestion(EXAM2_ID, EXAM2_TITLE, 5, {
    type: 'reading',
    prompt: '빈칸에 들어갈 가장 알맞은 것을 고르십시오.\n\n가: 어부입니까?\n나: (        ), 저는 농부입니다.',
    opts: ['네', '어느', '아니요', '누구'],
    correct: 3,
  }),
  makeExamQuestion(EXAM2_ID, EXAM2_TITLE, 6, {
    type: 'reading',
    prompt: '다음 그림에 맞는 한국의 인사 예절은 무엇입니까?',
    imageUrl: SCENE_SVGS.bowing,
    opts: [
      '친한 친구에게 손을 흔들며 "안녕?"이라고 말합니다.',
      '웃어른께 고개를 숙여 "안녕하세요?"라고 인사합니다.',
      '왼손으로만 악수합니다.',
      '밤에만 인사합니다.',
    ],
    correct: 2,
  }),
  makeExamQuestion(EXAM2_ID, EXAM2_TITLE, 7, {
    type: 'reading',
    prompt: '다음 그림의 악수 예절에 대한 설명으로 맞는 것을 고르십시오.',
    imageUrl: SCENE_SVGS.handshake,
    opts: [
      '웃어른과 악수할 때는 왼손으로 오른팔을 받치고 합니다.',
      '한 손만 주머니에 넣고 악수합니다.',
      '친구에게만 이렇게 악수합니다.',
      '고개를 들지 않고 뒤로 돌아섭니다.',
    ],
    correct: 1,
  }),
  makeExamQuestion(EXAM2_ID, EXAM2_TITLE, 8, {
    type: 'reading',
    prompt: '다음을 읽고 질문에 맞지 않는 것을 고르십시오.\n\n안녕하세요? 제 이름은 다린두입니다. 저는 스리랑카 사람입니다. 직업은 기술자입니다. 잘 부탁드립니다.',
    opts: [
      '다린두는 스리랑카에서 왔습니다.',
      '다린두의 직업은 기술자입니다.',
      '다린두는 한국 사람입니다.',
      '다린두가 자기소개를 하고 있습니다.',
    ],
    correct: 3,
  }),
  makeExamQuestion(EXAM2_ID, EXAM2_TITLE, 9, {
    type: 'reading',
    prompt: '다음 국기는 어느 나라입니까?',
    imageUrl: FLAG_SVGS.thailand,
    opts: ['인도네시아', '라오스', '필리핀', '태국'],
    correct: 4,
  }),
  // Listening 11 - 20
  makeExamQuestion(EXAM2_ID, EXAM2_TITLE, 10, {
    type: 'listening',
    prompt: '들은 것을 고르십시오.',
    audioScriptKorean: '간호사',
    opts: ['의사', '간호사', '요리사', '기술자'],
    correct: 2,
  }),
  makeExamQuestion(EXAM2_ID, EXAM2_TITLE, 11, {
    type: 'listening',
    prompt: '들은 것을 고르십시오.',
    audioScriptKorean: '공무원',
    opts: ['경찰관', '회사원', '공무원', '소방관'],
    correct: 3,
  }),
  makeExamQuestion(EXAM2_ID, EXAM2_TITLE, 12, {
    type: 'listening',
    prompt: '들은 것을 고르십시오.',
    audioScriptKorean: '아기',
    opts: ['아기', '어제', '오리', '어느'],
    correct: 1,
  }),
  makeExamQuestion(EXAM2_ID, EXAM2_TITLE, 13, {
    type: 'listening',
    prompt: '들은 것을 고르십시오.',
    audioScriptKorean: '우즈베키스탄',
    opts: ['키르기스스탄', '타지키스탄', '우즈베키스탄', '파키스탄'],
    correct: 3,
  }),
  makeExamQuestion(EXAM2_ID, EXAM2_TITLE, 14, {
    type: 'listening',
    prompt: '다음을 듣고 알맞은 대답을 고르십시오.',
    audioScriptKorean: '저는 마두입니다. 어느 나라 사람입니까?',
    opts: ['저는 동티모르 사람입니다.', '네, 선생님입니다.', '잘 부탁드립니다.', '제 직업은 목수입니다.'],
    correct: 1,
  }),
  makeExamQuestion(EXAM2_ID, EXAM2_TITLE, 15, {
    type: 'listening',
    prompt: '다음을 듣고 바트의 국적을 고르십시오.',
    audioScriptKorean: '안녕하세요? 바트 씨는 어느 나라 사람입니까? 저는 몽골 사람입니다. 근로자입니다.',
    opts: ['중국', '몽골', '스리랑카', '필리핀'],
    correct: 2,
  }),
  makeExamQuestion(EXAM2_ID, EXAM2_TITLE, 16, {
    type: 'listening',
    prompt: '다음을 듣고 리리의 직업을 고르십시오.',
    audioScriptKorean: '리리 씨는 회사원입니까? 아니요, 저는 중국 사람이고 학생입니다.',
    opts: ['회사원', '선생님', '학생', '점원'],
    correct: 3,
  }),
  makeExamQuestion(EXAM2_ID, EXAM2_TITLE, 17, {
    type: 'listening',
    prompt: '다음을 듣고 맞는 문장을 고르십시오.',
    audioScriptKorean: '수루 씨는 간호사입니까? 네, 간호사입니다.',
    opts: [
      '수루 씨는 의사입니다.',
      '수루 씨는 간호사입니다.',
      '수루 씨는 요리사입니다.',
      '수루 씨는 어부입니다.',
    ],
    correct: 2,
  }),
  makeExamQuestion(EXAM2_ID, EXAM2_TITLE, 18, {
    type: 'listening',
    prompt: '다음을 듣고 누구인지 고르십시오.',
    audioScriptKorean: '모니카 씨는 학교에서 한국어를 가르칩니다.',
    opts: ['학생', '선생님', '경찰관', '운전기사'],
    correct: 2,
  }),
  makeExamQuestion(EXAM2_ID, EXAM2_TITLE, 19, {
    type: 'listening',
    prompt: '다음을 듣고 한국에서 웃어른께 어떻게 인사하는지 고르십시오.',
    audioScriptKorean: '한국에서는 어른께 고개를 숙여서 안녕하십니까 라고 인사합니다.',
    opts: [
      '고개를 숙여서 인사합니다.',
      '손을 흔들며 반말로 인사합니다.',
      '인사하지 않고 지나갑니다.',
      '앉아서만 인사합니다.',
    ],
    correct: 1,
  }),
];

export const CHAPTER1_UBT_EXAMS: UBTExam[] = [
  {
    id: EXAM1_ID,
    title: EXAM1_TITLE,
    sinhalaTitle: 'නව විෂය නිර්දේශ පාඩම 01 UBT 01 · රටවල්, රැකියා සහ 입니다/입니까? (ප්‍රශ්න 20)',
    description:
      '2026–2027 නව විෂය නිර්දේශයේ පළමු පාඩම (1. 자기소개) ආශ්‍රයෙන් රටවල් 18 කොඩි, රැකියා නාම සහ 입니다/입니까? ව්‍යාකරණ ඇතුළත් Reading 10 + Listening 10 ප්‍රශ්න 20ක UBT විභාගය.',
    durationMinutes: 25,
    totalMarks: 200,
    packageTier: 'free',
    isFreeOnHomepage: true,
    category: 'Past Paper Model',
    questions: EXAM1_QUESTIONS,
  },
  {
    id: EXAM2_ID,
    title: EXAM2_TITLE,
    sinhalaTitle: 'නව විෂය නිර්දේශ පාඩම 01 UBT 02 · 은/는, ආචාර සමාචාර සහ ශ්‍රවණ (ප්‍රශ්න 20)',
    description:
      'පළමු පාඩමේ 은/는 නිපාතය, කොරියානු ආචාර සමාචාර (인사 예절), දෙබස් අවබෝධය සහ ශ්‍රවණ කුසලතා පරීක්ෂා කරන Reading 10 + Listening 10 ප්‍රශ්න 20ක දෙවන UBT විභාගය.',
    durationMinutes: 25,
    totalMarks: 200,
    packageTier: 'free',
    isFreeOnHomepage: true,
    category: 'Past Paper Model',
    questions: EXAM2_QUESTIONS,
  },
];
