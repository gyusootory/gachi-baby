/**
 * 가치육아 v8 — 시기별 성장 스토리텔링
 *
 * 출산 전: 임신 주차별 평균 크기(머리~발끝/머리~엉덩이)와 발육 이야기
 *   근거 · 질병관리청·보건복지부 임신육아종합포털 아이사랑 「태아성장 및 모체변화」
 *   19주까지는 머리엉덩길이(CRL), 20주부터는 머리발끝길이 기준 평균값.
 * 출산 후: 월령·연령별 키·몸무게 범위와 발달 특징
 *   근거 · 질병관리청·대한소아청소년과학회 「2017 소아청소년 성장도표」
 *   36개월 미만은 WHO 성장 기준, 36개월 이상은 국내 자료. 값은 50백분위(또래 가운데) 기준.
 *
 * 두 표 모두 '평균적인 아이'의 값이라 개인차가 크고, 의료진의 측정치가 언제나 우선이다.
 * 화면 문구도 그 점을 짧게 알려 준다.
 */
import type { Child } from '../types';
import { ageInMonths, ageInMonthsDays, correctedBirthDate, diffDays, isPreterm } from '../lib/date';

/** 아이콘 자세 — 화면(BabyStageIcon)이 이 값으로 그림을 고른다 */
export type StageIcon =
  /* 출산 전 */
  | 'seed'
  | 'embryo'
  | 'fetus'
  | 'fetus-big'
  | 'due'
  /* 출산 후 */
  | 'swaddle'
  | 'lie'
  | 'tummy'
  | 'sit'
  | 'crawl'
  | 'cruise'
  | 'walk'
  | 'toddler'
  | 'talker'
  | 'preschool'
  | 'kid'
  | 'big-kid';

export interface PrenatalStage {
  week: number;
  /** 키(cm) — 19주까지 머리엉덩길이, 20주부터 머리발끝길이 */
  lengthCm: number;
  /** 몸무게(g) */
  weightG: number;
  /** 과일·채소 비유 */
  size: string;
  /** 히어로 한 줄 제목 — '양배추만 해요' */
  tag: string;
  /** 히어로 한 줄 이야기 */
  line: string;
  /** 상세 시트 본문 2~4문장 */
  story: string;
  /** 핵심 포인트 2개 */
  points: string[];
  /** 이 시기 부모가 챙길 일 2~3가지 */
  parentRole: string[];
  icon: StageIcon;
}

export interface PostnatalStage {
  id: string;
  fromMonths: number;
  toMonths: number;
  /** '신생아기' */
  name: string;
  /** 화면에 쓰는 기간 표기 — '0~1개월' */
  period: string;
  heightRange: string;
  weightRange: string;
  tag: string;
  line: string;
  story: string;
  points: string[];
  /** 부모에게 건네는 한 줄 */
  tip: string;
  /** 이 시기 부모가 챙길 일 2~3가지 */
  parentRole: string[];
  icon: StageIcon;
}

/* ------------------------------------------------------------------ */
/* 출산 전 — 임신 4~42주 (평균 크기 · 아이사랑 태아성장 기준)          */
/* ------------------------------------------------------------------ */

export const PRENATAL: PrenatalStage[] = [
  {
    week: 4,
    lengthCm: 0.1,
    weightG: 0,
    size: '양귀비 씨앗',
    tag: '씨앗만 해요',
    line: '자궁에 자리를 잡고, 세포가 쉬지 않고 나뉘기 시작했어요.',
    story:
      '수정란이 나팔관을 지나 자궁내막에 착상했어요. 아직 양귀비 씨앗만 한 크기지만, 세포가 쉬지 않고 나뉘며 몸의 첫 설계도를 그리는 중이에요. 이 무렵에는 엄마도 임신인 걸 아직 알아채기 어려워요.',
    points: ['착상이 끝나고 세포 분열이 시작돼요', '아직 1g도 되지 않는 크기예요'],
    parentRole: ['엽산을 매일 챙겨 먹기 시작해요', '산부인과에서 임신 확인 진료를 받아요', '술·담배와 임의 약 복용을 먼저 끊어요'],
    icon: 'seed',
  },
  {
    week: 5,
    lengthCm: 0.2,
    weightG: 0,
    size: '참깨 한 톨',
    tag: '참깨만 해요',
    line: '심장과 간, 위의 원형이 만들어지기 시작했어요.',
    story:
      '질초음파로 임신낭이 보이기 시작하는 때예요. 참깨 한 톨만 한 배아 안에서 심장과 간, 위 같은 장기의 원형이 생겨나고, 태반과 탯줄이 자리 잡을 준비를 해요.',
    points: ['초음파로 임신낭이 보이기 시작해요', '장기의 원형이 만들어져요'],
    parentRole: ['엽산 400~800㎍을 꾸준히 먹어요', '카페인과 찬 음식은 줄여요', '임신 확인서로 회사·보험에 알려요'],
    icon: 'seed',
  },
  {
    week: 6,
    lengthCm: 0.4,
    weightG: 0,
    size: '렌틸콩',
    tag: '렌틸콩만 해요',
    line: '아주 작은 심장이 처음으로 뛰기 시작했어요.',
    story:
      '초음파에서 심장박동이 보이기 시작해요. 뇌와 척수를 이루는 신경세포의 상당 부분이 이 무렵에 만들어지고, 엄마와 아기를 잇는 태반과 탯줄도 차근차근 자리를 잡아요.',
    points: ['심장 박동이 초음파에 잡혀요', '뇌·척수 신경세포의 80%가 이때 생겨요'],
    parentRole: ['심장 박동 확인 초음파를 받아요', '입덧이 시작되면 소량씩 자주 먹어요', '첫 정기검진 날짜를 잡아 둬요'],
    icon: 'seed',
  },
  {
    week: 7,
    lengthCm: 1,
    weightG: 0.3,
    size: '블루베리',
    tag: '블루베리만 해요',
    line: '머리와 몸통, 팔과 다리가 나뉘어 보이기 시작했어요.',
    story:
      '물고기 같던 모습에서 머리·몸통·팔다리가 구분되는 2등신으로 바뀌어요. 머리가 몸의 절반을 차지할 만큼 크고, 그 안에서 뇌가 빠르게 자라고 있어요.',
    points: ['머리·몸통·팔다리가 나뉘어요', '머리가 몸의 절반을 차지해요'],
    parentRole: ['물을 조금씩 자주 마셔 탈수를 막아요', '냄새 자극을 피하고 먹는 걸 먼저 챙겨요', '임신 초기라 무리한 운동·여행을 미뤄요'],
    icon: 'seed',
  },
  {
    week: 8,
    lengthCm: 1.6,
    weightG: 1,
    size: '라즈베리',
    tag: '라즈베리만 해요',
    line: '손가락과 발가락이 생겼어요. 사람다운 모습이 갖춰져요.',
    story:
      '손가락과 발가락이 생기고 눈과 귀의 신경이 자리를 잡아요. 팔다리를 꼼지락거리는 첫 움직임이 시작되지만, 아직 엄마가 느끼기에는 너무 작아요.',
    points: ['손가락·발가락이 생겨요', '태반과 탯줄이 자리를 잡아요'],
    parentRole: ['혈액·소변 등 초기 산전검사를 받아요', '단백질과 철분을 곁들인 식사를 해요', '사우나처럼 체온을 확 올리는 일을 피해요'],
    icon: 'embryo',
  },
  {
    week: 9,
    lengthCm: 2.3,
    weightG: 2,
    size: '포도알',
    tag: '포도알만 해요',
    line: '얼굴 윤곽이 잡히고, 양수 속에서 몸을 움직여요.',
    story:
      '귀가 발달하기 시작하고 이가 될 돌기가 생겨요. 피부가 두 층으로 나뉘고, 아기는 양수 속에서 몸을 굼실굼실 움직이며 헤엄을 쳐요.',
    points: ['귀와 치아 돌기가 생겨요', '양수 속에서 몸을 움직여요'],
    parentRole: ['기형아 검사 일정을 병원과 확인해요', '치과 치료가 필요하면 상담부터 받아요', '발이 붓기 전에 편한 신발을 준비해요'],
    icon: 'embryo',
  },
  {
    week: 10,
    lengthCm: 3.1,
    weightG: 4,
    size: '금귤',
    tag: '금귤만 해요',
    line: '손가락 다섯 개가 또렷해지고, 얼굴이 사람처럼 돼요.',
    story:
      '꼬리처럼 보이던 부분이 사라지고 몸이 곧게 펴져요. 손가락과 발가락 다섯 개가 또렷해지고 눈꺼풀·입술·아래턱 같은 얼굴의 기초가 만들어져요.',
    points: ['손·발가락 다섯 개가 또렷해져요', '눈꺼풀과 입술이 생겨요'],
    parentRole: ['1차 기형아 검사(목덜미투명대) 시기예요', '체중이 갑자기 늘지 않게 식사를 조절해요', '배에 손을 얹고 태담을 시작해요'],
    icon: 'embryo',
  },
  {
    week: 11,
    lengthCm: 4.1,
    weightG: 7,
    size: '무화과',
    tag: '무화과만 해요',
    line: '한 달 새 키가 네 배로 자랐어요. 장기가 자리를 잡아요.',
    story:
      '키가 한 달 만에 네 배 가까이 자라는 시기예요. 심장·간·장이 제자리를 잡고 몸에 가는 솜털이 나기 시작해요. 손가락 사이를 덮고 있던 막도 이때 사라져요.',
    points: ['한 달 새 키가 약 4배로 자라요', '몸에 가는 솜털이 나기 시작해요'],
    parentRole: ['NIPT 같은 선택 검사는 상담 후 정해요', '피로하면 눕고 밤잠을 넉넉히 자요', '출퇴근 시간과 업무 강도를 조정해요'],
    icon: 'embryo',
  },
  {
    week: 12,
    lengthCm: 5.4,
    weightG: 14,
    size: '라임',
    tag: '라임만 해요',
    line: '머리가 탁구공만 해졌어요. 손톱도 자라기 시작해요.',
    story:
      '뇌가 빠르게 자라 머리 크기가 몸 전체의 3분의 1쯤 돼요. 근육과 뼈가 단단해지고 손톱과 배내털이 자라요. 첫 정기검진과 기형아 검사가 몰려 있는 때이기도 해요.',
    points: ['머리가 몸의 1/3을 차지해요', '손톱과 배내털이 자라요'],
    parentRole: ['1차 정기검진과 기형아 검사를 마무리해요', '검사 결과를 한곳에 모아 정리해요', '유산 위험이 줄어드는 때라 조금 숨을 돌려요'],
    icon: 'embryo',
  },
  {
    week: 13,
    lengthCm: 7.4,
    weightG: 23,
    size: '레몬',
    tag: '레몬만 해요',
    line: '손가락 끝에 지문이 될 무늬가 새겨지기 시작했어요.',
    story:
      '피부에 지방이 오르고 심장이 힘차게 뛰어 얼굴에 붉은 기운이 돌아요. 눈이 콧등 쪽으로 모이고, 손가락 끝에는 나중에 지문이 될 무늬가 새겨져요.',
    points: ['지문이 될 무늬가 생겨요', '눈이 제자리로 모여요'],
    parentRole: ['입덧이 줄면 단백질·철분을 챙겨요', '출산휴가·육아휴직 계획을 회사와 맞춰요', '산모수첩 기록 방식을 정해 둬요'],
    icon: 'embryo',
  },
  {
    week: 14,
    lengthCm: 8.7,
    weightG: 43,
    size: '복숭아',
    tag: '복숭아만 해요',
    line: '태반이 거의 완성돼 자궁에 뿌리를 내렸어요.',
    story:
      '태반이 거의 완성되어 엄마 자궁에 뿌리를 내려요. 굽었던 몸을 조금씩 펴고, 피부가 두꺼워져 속을 감싸 보호하기 시작해요. 성별을 확인할 수 있는 때이기도 해요.',
    points: ['태반이 거의 완성됐어요', '굽었던 몸을 펴기 시작해요'],
    parentRole: ['2차 기형아 검사 일정을 확인해요', '배가 나오기 시작하니 허리 낀 옷을 바꿔요', '의자와 베개를 고쳐 앉는 자세를 펴요'],
    icon: 'fetus',
  },
  {
    week: 15,
    lengthCm: 10.1,
    weightG: 70,
    size: '사과',
    tag: '사과만 해요',
    line: '콩팥이 자리 잡아 양수로 소변을 보기 시작했어요.',
    story:
      '콩팥이 자리 잡아 양수로 소변을 보기 시작해요. 양수를 마시고 다시 내보내며 연습하고, 목에 있던 폐와 심장이 가슴으로 자리를 옮겨요.',
    points: ['소변을 만들기 시작해요', '폐와 심장이 가슴으로 내려와요'],
    parentRole: ['철분제 복용을 의사와 상의해 시작해요', '칼슘과 단백질을 매 끼니에 넣어요', '오래 서 있는 일을 줄이고 틈틈이 앉아요'],
    icon: 'fetus',
  },
  {
    week: 16,
    lengthCm: 11.6,
    weightG: 100,
    size: '아보카도',
    tag: '아보카도만 해요',
    line: '내이가 완성돼 엄마 몸 밖의 소리도 들리기 시작해요.',
    story:
      '내이가 완성되어 자궁 밖에서 나는 소리도 들려요. 머리를 도리도리 흔들고 팔과 다리를 따로따로 움직이는 등 움직임이 부쩍 활발해져요.',
    points: ['바깥 소리가 들리기 시작해요', '팔다리를 따로따로 움직여요'],
    parentRole: ['2차 기형아 검사(쿼드)를 받아요', '치료할 치아가 있으면 이 무렵에 끝내요', '허리·골반 스트레칭을 하루 몇 분씩 해요'],
    icon: 'fetus',
  },
  {
    week: 17,
    lengthCm: 13,
    weightG: 140,
    size: '서양배',
    tag: '서양배만 해요',
    line: '찡그리기, 울상 같은 표정이 생겼어요.',
    story:
      '눈동자를 굴리고 이마를 찡그리거나 울상 같은 표정을 지어요. 아직 눈꺼풀은 감겨 있지만 망막은 빛에 반응하고, 눈썹과 속눈썹도 자라나요.',
    points: ['찡그리기·울상 같은 표정이 생겨요', '망막이 빛에 반응해요'],
    parentRole: ['정밀 초음파 예약을 잡아요', '물을 자주 마셔 변비를 막아요', '왼쪽으로 누워 자는 자세를 익혀요'],
    icon: 'fetus',
  },
  {
    week: 18,
    lengthCm: 14.2,
    weightG: 190,
    size: '고구마',
    tag: '고구마만 해요',
    line: '촉감과 맛, 소리를 느끼는 감각이 또렷해졌어요.',
    story:
      '신경이 촘촘해지며 촉감과 맛, 소리를 느끼는 감각이 또렷해져요. 팔을 굽혔다 펴고 발길질을 하는데, 이 무렵부터 엄마가 태동을 느끼기 시작하기도 해요.',
    points: ['감각이 또렷해져요', '태동을 처음 느끼는 때예요'],
    parentRole: ['태동이 느껴지면 시각을 적어 봐요', '정밀 초음파로 장기를 확인해요', '하루 한 번은 조용히 배에 말을 걸어요'],
    icon: 'fetus',
  },
  {
    week: 19,
    lengthCm: 15.3,
    weightG: 240,
    size: '망고',
    tag: '망고만 해요',
    line: '심장이 힘차져 청진기로 심장 소리가 들려요.',
    story:
      '머리둘레가 약 4.5cm로 자라 몸의 3분의 1쯤이 돼요. 심장이 힘차져 청진기로 심음을 들을 수 있고, 피부는 태지로 덮여 물속에서도 촉촉하게 지내요.',
    points: ['청진기로 심장 소리가 들려요', '태지가 피부를 감싸요'],
    parentRole: ['철분제와 함께 비타민C를 챙겨요', '다리가 붓거나 쥐가 나면 저녁에 올려 둬요', '검사 결과와 다음 검진일을 수첩에 적어요'],
    icon: 'fetus',
  },
  {
    week: 20,
    lengthCm: 25.6,
    weightG: 300,
    size: '바나나',
    tag: '바나나만 해요',
    line: '이제 머리부터 발끝까지 길이로 재요. 태동이 또렷해요.',
    story:
      '이 주부터는 머리부터 발끝까지의 길이로 크기를 재요. 양수가 늘어 아기가 자유롭게 돌아다니고, 엄마는 태동을 또렷하게 느껴요. 정밀 초음파로 장기를 확인하는 시기예요.',
    points: ['길이 기준이 머리~발끝으로 바뀌어요', '태동이 또렷해져요'],
    parentRole: ['정밀 초음파 결과를 정리해 둬요', '임신성 당뇨 검사 날짜를 확인해요', '출산·산후조리 정보를 하나씩 모아요'],
    icon: 'fetus',
  },
  {
    week: 21,
    lengthCm: 26.7,
    weightG: 360,
    size: '당근',
    tag: '당근만 해요',
    line: '귀 속에 균형을 잡는 기관이 생겼어요.',
    story:
      '귀 속에 균형을 잡는 기관이 생기고 머리카락과 눈썹이 짙어져요. 혀에는 어른보다 많은 미각 봉우리가 돋아나 맛을 느끼기 시작해요.',
    points: ['균형 감각 기관이 생겨요', '미각이 발달해요'],
    parentRole: ['빈혈이 의심되면 검사를 받아요', '태동 횟수를 세는 습관을 들여요', '무거운 물건은 나눠서 들어요'],
    icon: 'fetus',
  },
  {
    week: 22,
    lengthCm: 27.8,
    weightG: 430,
    size: '애호박',
    tag: '애호박만 해요',
    line: '배를 만지면 그쪽으로 움직여요.',
    story:
      '손으로 배를 만지면 그쪽으로 움직이는 반응을 보여요. 뇌세포가 더 촘촘해지고, 아직은 머리가 위에 있는 자세가 많아요. 29주쯤부터 머리를 아래로 돌리기 시작해요.',
    points: ['배를 만지면 그쪽으로 움직여요', '머리를 아래로 돌리는 건 29주 이후예요'],
    parentRole: ['임신성 당뇨 검사(50g)를 받아요', '체중 증가 속도를 한 달 단위로 봐요', '아빠도 배를 쓰다듬으며 태담에 참여해요'],
    icon: 'fetus',
  },
  {
    week: 23,
    lengthCm: 28.9,
    weightG: 500,
    size: '자몽',
    tag: '자몽만 해요',
    line: '드디어 눈을 뜨기 시작했어요.',
    story:
      '눈꺼풀이 움직여 눈을 떠요. 청력이 크게 자라 엄마 목소리와 심장 소리에 반응하고, 뼈와 관절이 단단해져 엑스레이에도 모습이 보여요.',
    points: ['눈을 뜨기 시작해요', '골격과 관절이 단단해져요'],
    parentRole: ['3D·4D 초음파는 원하면 예약해요', '산후조리원·조리도우미를 알아봐요', '잠잘 때 옆으로 누워 허리 부담을 덜어요'],
    icon: 'fetus',
  },
  {
    week: 24,
    lengthCm: 30,
    weightG: 600,
    size: '옥수수',
    tag: '옥수수만 해요',
    line: '숨 쉬는 연습을 시작했어요.',
    story:
      '양수에 둥실 떠서 엉덩이를 위로 치켜든 자세를 자주 취해요. 폐포가 생겨 숨 쉬는 연습을 시작하고, 이 무렵부터는 몸이 많이 자라 생존 가능성도 눈에 띄게 높아져요.',
    points: ['숨 쉬는 연습을 시작해요', '폐포가 생겨나요'],
    parentRole: ['당뇨 수치가 높으면 재검을 받아요', '출산가방 목록을 만들어 하나씩 담아요', '숨이 차면 바로 앉아 쉬어요'],
    icon: 'fetus-big',
  },
  {
    week: 25,
    lengthCm: 34.6,
    weightG: 660,
    size: '콜리플라워',
    tag: '콜리플라워만 해요',
    line: '낮과 밤을 아주 조금씩 느끼기 시작했어요.',
    story:
      '감겨 있던 눈꺼풀이 위아래로 갈라져요. 엄마가 보내는 멜라토닌의 양에 따라 뇌가 명암을 느끼기 시작해, 아주 조금씩 낮과 밤의 리듬이 생겨요.',
    points: ['눈꺼풀이 위아래로 나뉘어요', '밝고 어두움을 느껴요'],
    parentRole: ['산전검사 결과를 다시 확인해요', '다리 쥐·부종이 심하면 진료 때 말해요', '우유·멸치 같은 칼슘 급원을 넣어요'],
    icon: 'fetus-big',
  },
  {
    week: 26,
    lengthCm: 35.6,
    weightG: 760,
    size: '상추 한 포기',
    tag: '상추 한 포기만 해요',
    line: '눈을 뜨고 양수 속을 둘러봐요.',
    story:
      '눈을 뜨고 주변을 살펴요. 폐포가 더 자라고 머리카락이 늘어나며, 몸 전체를 조절하는 뇌의 부분이 부쩍 발달해요.',
    points: ['눈을 뜨고 주변을 살펴요', '폐포가 더 자라요'],
    parentRole: ['출산교실·모유수유 교실에 등록해요', '배우자와 분만 계획을 함께 상의해요', '출산할 병원과 응급 연락처를 정해요'],
    icon: 'fetus-big',
  },
  {
    week: 27,
    lengthCm: 36.6,
    weightG: 875,
    size: '브로콜리',
    tag: '브로콜리만 해요',
    line: '익숙한 목소리에 반응할 만큼 청각이 자랐어요.',
    story:
      '엄마·아빠 목소리에 반응할 만큼 청각이 자랐어요. 폐포가 부쩍 늘어 호흡을 준비하고, 뇌는 잠과 깨어 있음을 나누기 시작해요. 얼굴엔 아직 잔주름이 있어요.',
    points: ['익숙한 목소리에 반응해요', '뇌가 잠과 깸을 나눠요'],
    parentRole: ['산후조리원 예약을 서두르세요', '조산 신호(규칙적인 배 뭉침·양수)를 익혀요', '3분기 검진에서 태동과 성장을 확인해요'],
    icon: 'fetus-big',
  },
  {
    week: 28,
    lengthCm: 37.6,
    weightG: 1005,
    size: '가지',
    tag: '가지만 해요',
    line: '좋아하는 소리와 싫어하는 소리가 생겼어요.',
    story:
      '청각이 거의 완성되어 편안한 음악과 엄마 목소리는 좋아하고, 시끄러운 소리는 싫어해요. 몸에 지방이 붙기 시작해 얼굴의 주름이 조금씩 펴져요.',
    points: ['좋아하는 소리와 싫은 소리가 생겨요', '피하지방이 붙기 시작해요'],
    parentRole: ['태동을 하루 세 번 세어 봐요', '빈혈 검사를 받고 철분을 이어가요', '무리한 일정을 줄이고 낮잠을 챙겨요'],
    icon: 'fetus-big',
  },
  {
    week: 29,
    lengthCm: 38.6,
    weightG: 1153,
    size: '단호박',
    tag: '단호박만 해요',
    line: '몸이 통통해지고, 눈으로 초점을 맞추는 연습을 해요.',
    story:
      '피하지방이 붙어 몸이 동그스름해져요. 눈꺼풀이 완전히 형성되고 초점을 맞추는 연습을 시작하며, 엄마의 기분 변화도 느낀다고 알려져 있어요.',
    points: ['몸이 통통해져요', '눈으로 초점 맞추기를 연습해요'],
    parentRole: ['태동이 줄면 바로 병원에 연락해요', '잠은 왼쪽으로 누워 자요', '산모수첩에 태동·검진 기록을 남겨요'],
    icon: 'fetus-big',
  },
  {
    week: 30,
    lengthCm: 39.9,
    weightG: 1319,
    size: '양상추',
    tag: '양상추만 해요',
    line: '출산을 준비하며 머리를 아래로 돌리기 시작해요.',
    story:
      '출산을 준비하며 머리를 골반 쪽으로 향하기 시작해요. 아직 자세를 바꿀 시간이 많으니 지금 위치가 최종은 아니에요. 배내털이 줄고 머리카락이 길어져요.',
    points: ['머리를 아래로 향하기 시작해요', '배내털이 줄고 머리카락이 자라요'],
    parentRole: ['출산 준비물을 실제로 사서 챙겨요', '혈압과 부종 변화를 매일 살펴요', '병원 응급실 번호를 휴대폰에 저장해요'],
    icon: 'fetus-big',
  },
  {
    week: 31,
    lengthCm: 41.1,
    weightG: 1502,
    size: '양배추',
    tag: '양배추만 해요',
    line: '뼈대가 거의 완성되고, 엄마 목소리를 기억하는 힘이 자라요.',
    story:
      '골격이 거의 완성되고, 뇌세포가 신경과 연결되어 활동하기 시작해요. 엄마 목소리를 기억하는 힘도 이 무렵에 자라요. 양수는 가장 많아졌지만 아기가 커져서 움직임은 조금 둔해져요.',
    points: ['뼈대가 거의 완성됐어요', '목소리를 기억하는 힘이 자라요'],
    parentRole: ['태동 체크를 하루 세 번 해요', '신생아 옷과 속싸개를 미리 빨아 둬요', '출산 때 함께 있을 사람과 교대를 정해요'],
    icon: 'fetus-big',
  },
  {
    week: 32,
    lengthCm: 42.4,
    weightG: 1702,
    size: '작은 호박',
    tag: '작은 호박만 해요',
    line: '배 위로도 움직임이 보일 만큼 힘이 세졌어요.',
    story:
      '팔과 다리 힘이 좋아져 배 표면에서도 움직임이 보여요. 홍채가 빛에 따라 오므라들었다 펴지고, 피부는 붉은 기운이 조금씩 옅어져요.',
    points: ['배 위로 태동이 보여요', '눈동자가 빛에 반응해요'],
    parentRole: ['출산가방을 완성해 현관에 둬요', '신생아 검사·예방접종을 미리 알아봐요', '장거리 이동과 무거운 일을 피해요'],
    icon: 'due',
  },
  {
    week: 33,
    lengthCm: 43.7,
    weightG: 1918,
    size: '파인애플',
    tag: '파인애플만 해요',
    line: '얼굴의 잔주름이 펴지고 통통해져요.',
    story:
      '피하지방이 늘어 얼굴의 잔주름이 펴지고 피부가 포동포동해져요. 손톱이 손가락 끝에 닿을 만큼 자라고, 장기도 거의 다 만들어졌어요.',
    points: ['얼굴 주름이 펴지고 통통해져요', '손톱이 손가락 끝에 닿아요'],
    parentRole: ['병원까지 걸리는 시간과 길을 확인해요', '출생신고·지원금 서류를 미리 봐 둬요', '막달 검사 일정을 달력에 적어요'],
    icon: 'due',
  },
  {
    week: 34,
    lengthCm: 45,
    weightG: 2146,
    size: '멜론',
    tag: '멜론만 해요',
    line: '머리를 아래로 한 분만 자세가 잡혀 가요.',
    story:
      '대부분 머리를 아래로 한 채 분만 자세를 잡아요. 공간이 좁아져 움직임은 둔해지지만, 그래도 하루에 몇 번은 꿈틀거려요. 폐와 신경이 마지막 손질을 하는 때예요.',
    points: ['분만 자세가 정해져 가요', '폐와 신경이 마무리 단계예요'],
    parentRole: ['36주 검진에서 분만 방식을 상의해요', '집안 대청소와 이사는 미뤄요', '조리도우미와 가족 도움 계획을 확정해요'],
    icon: 'due',
  },
  {
    week: 35,
    lengthCm: 46.2,
    weightG: 2383,
    size: '허니듀 멜론',
    tag: '허니듀 멜론만 해요',
    line: '신생아와 비슷한 체형이 되어 가요.',
    story:
      '신생아와 비슷한 체형이 되어가요. 피부를 덮은 태지가 두꺼워지고 발톱도 자라요. 이제는 하루하루가 몸무게를 채우는 시간이에요.',
    points: ['태지가 두꺼워져요', '발톱이 자라요'],
    parentRole: ['배 뭉침과 진통을 구분해 익혀요', '검진 간격이 짧아지니 일정을 비워 둬요', '산후 역할 분담을 가족과 말해 둬요'],
    icon: 'due',
  },
  {
    week: 36,
    lengthCm: 47.4,
    weightG: 2622,
    size: '로메인 상추',
    tag: '로메인 상추만 해요',
    line: '엄마의 면역력이 태반을 통해 전달돼요.',
    story:
      '머리가 골반 안으로 내려오며 움직임이 더뎌져요. 태반을 통해 엄마의 면역력이 아기에게 전달되고, 폐가 숨 쉴 준비를 거의 마쳤어요.',
    points: ['엄마의 면역력이 전달돼요', '폐가 거의 준비됐어요'],
    parentRole: ['병원이 정한 막달 검사를 받아요', '진통 간격 재는 법을 연습해요', '출산가방을 한 번 더 점검해요'],
    icon: 'due',
  },
  {
    week: 37,
    lengthCm: 48.6,
    weightG: 2859,
    size: '근대 한 단',
    tag: '근대 한 단만 해요',
    line: '만삭 자세로 웅크려 지내요.',
    story:
      '모든 장기가 완성되고 감염에 대한 저항력도 생겨요. 자궁을 꽉 채운 아기는 등을 굽히고 팔·다리를 앞으로 모은 만삭 자세로 지내요.',
    points: ['모든 장기가 완성됐어요', '만삭 자세로 웅크려 지내요'],
    parentRole: ['만삭이니 언제든 출발할 준비를 해요', '양수가 터지면 누워 병원에 연락해요', '태동이 줄면 참지 말고 병원에 가요'],
    icon: 'due',
  },
  {
    week: 38,
    lengthCm: 49.8,
    weightG: 3083,
    size: '대파 한 단',
    tag: '대파 한 단만 해요',
    line: '스스로 체온을 조절할 수 있을 만큼 자랐어요.',
    story:
      '지방층이 충분히 갖추어져 스스로 체온을 조절할 수 있어요. 손톱은 얼굴을 긁을 만큼 길고, 40분 주기로 자고 깨는 리듬이 생겨요.',
    points: ['스스로 체온을 조절할 수 있어요', '자고 깨는 리듬이 생겨요'],
    parentRole: ['매주 검진 결과를 수첩에 적어요', '출산 후 수유·수면 계획을 그려 둬요', '가족에게 연락할 순서를 정해 둬요'],
    icon: 'due',
  },
  {
    week: 39,
    lengthCm: 50.7,
    weightG: 3288,
    size: '작은 수박',
    tag: '작은 수박만 해요',
    line: '지금 태어나도 신생아로 잘 지낼 수 있어요.',
    story:
      '지금 태어나도 신생아로 잘 지낼 수 있는 시기예요. 피부에 윤기가 돌고 태지도 거의 사라졌어요. 소리·빛·촉감에 반응하는 감각이 모두 준비됐어요.',
    points: ['언제 태어나도 괜찮은 시기예요', '감각이 모두 준비됐어요'],
    parentRole: ['멀리 나가는 일을 줄이고 집에서 쉬어요', '출혈·심한 배 뭉침은 바로 병원에 알려요', '휴대폰을 항상 손 닿는 곳에 둬요'],
    icon: 'due',
  },
  {
    week: 40,
    lengthCm: 51.2,
    weightG: 3462,
    size: '수박 한 통',
    tag: '수박 한 통만 해요',
    line: '예정일이에요. 세상에 나올 준비를 마쳤어요.',
    story:
      '예정일이에요. 머리부터 발끝까지 약 51cm, 3.4kg 정도로 자랐어요. 엄마의 심장 소리와 목소리를 가장 잘 아는 채로, 세상에 나올 준비를 마쳤어요.',
    points: ['예정일 무렵의 평균 크기예요', '세상에 나올 준비를 마쳤어요'],
    parentRole: ['예정일이 지나도 태동을 계속 확인해요', '병원이 정한 다음 검진에 꼭 가요', '조급해하지 말고 몸을 편히 쉬게 해요'],
    icon: 'due',
  },
  {
    week: 41,
    lengthCm: 51.7,
    weightG: 3597,
    size: '큰 수박',
    tag: '큰 수박만 해요',
    line: '예정일을 넘겼지만, 아직 배 속이 편한가 봐요.',
    story:
      '예정일을 넘겼지만 아직은 엄마 배 속이 편한가 봐요. 이 시기부터는 태동과 건강 상태를 더 자주 확인해요. 담당 선생님과 다음 검진 일정을 꼭 확인해 주세요.',
    points: ['태동을 더 자주 살펴요', '다음 검진 일정을 확인해요'],
    parentRole: ['태동이 줄면 즉시 병원에 연락해요', 'NST·초음파로 아기 상태를 확인해요', '분만 유도 여부를 의사와 상의해요'],
    icon: 'due',
  },
  {
    week: 42,
    lengthCm: 51.5,
    weightG: 3685,
    size: '호박 한 통',
    tag: '호박 한 통만 해요',
    line: '이제 만날 시간이에요.',
    story:
      '42주까지 기다리는 경우는 많지 않아요. 몸무게는 조금 더 늘었지만 키는 거의 그대로예요. 언제든 만날 준비가 된 상태이니, 병원 안내에 따라 움직여 주세요.',
    points: ['키 성장은 거의 멈췄어요', '병원 안내에 따라 준비해요'],
    parentRole: ['병원 안내에 따라 분만 일정을 잡아요', '태동과 양수 상태를 계속 살펴요', '첫 수유를 어떻게 할지 미리 정해 둬요'],
    icon: 'due',
  },
];

/* ------------------------------------------------------------------ */
/* 출산 후 — 0개월 ~ 만 7세                                           */
/* ------------------------------------------------------------------ */

export const POSTNATAL: PostnatalStage[] = [
  {
    id: 'newborn',
    fromMonths: 0,
    toMonths: 1,
    name: '신생아기',
    period: '0~1개월',
    heightRange: '49~55cm',
    weightRange: '3.0~4.6kg',
    tag: '잠이 일이에요',
    line: '자고 먹고, 엄마 냄새를 익히는 첫 한 달이에요.',
    story:
      '태어난 첫 한 달은 자는 게 일이에요. 하루 16~18시간을 자고, 두세 시간마다 배고파서 깨어요. 목을 가누지 못하고 30cm 안쪽의 흐릿한 세상만 보이지만, 엄마 냄새와 목소리는 금세 알아봐요.',
    points: ['하루 16~18시간 잠을 자요', '엄마 냄새와 목소리를 알아봐요'],
    tip: '수유와 배변 횟수만 봐도 잘 크고 있는지 알 수 있어요.',
    parentRole: ['먹인 시간과 배변 횟수를 기록해요', '등을 대고 재우고 이불·쿠션을 치워요', '출생신고와 첫 검진·예방접종을 챙겨요'],
    icon: 'swaddle',
  },
  {
    id: 'm2-3',
    fromMonths: 2,
    toMonths: 3,
    name: '웃음이 시작되는 때',
    period: '2~3개월',
    heightRange: '57~62cm',
    weightRange: '5.0~6.6kg',
    tag: '웃음이 시작돼요',
    line: '눈이 엄마 얼굴을 따라가고, 처음으로 웃어 줘요.',
    story:
      '눈으로 엄마 얼굴을 따라가고, 소리 나는 쪽으로 고개를 돌려요. 사람이 다가오면 웃어 주는 사회적 미소가 생기고, 목을 조금씩 가누기 시작해요. 손을 입에 넣고 빠는 것도 이 무렵의 놀이예요.',
    points: ['엄마 얼굴을 눈으로 따라가요', '사람을 보면 미소로 답해요'],
    tip: '얼굴을 30cm쯤 가까이 두고 말을 걸면 눈이 잘 마주쳐요.',
    parentRole: ['2개월 예방접종을 맞혀요', '낮과 밤을 구분해 수면 습관을 잡아요', '엎드려 노는 시간을 짧게 자주 가져요'],
    icon: 'lie',
  },
  {
    id: 'm4-5',
    fromMonths: 4,
    toMonths: 5,
    name: '뒤집기를 시작하는 때',
    period: '4~5개월',
    heightRange: '62~67cm',
    weightRange: '6.4~7.6kg',
    tag: '뒤집기를 시작해요',
    line: '손을 뻗어 물건을 잡고, 옹알이로 말을 걸어요.',
    story:
      '목을 가누고 손을 뻗어 물건을 잡아요. 배에서 등으로 뒤집는 아기가 늘어나고, 옹알이가 시작돼요. 다가오는 사람과 낯선 사람을 조금씩 구분하기 시작하는 때이기도 해요.',
    points: ['손을 뻗어 물건을 잡아요', '옹알이로 말을 걸어요'],
    tip: '바닥에 엎드려 노는 시간을 자주 주면 목과 팔 힘이 붙어요.',
    parentRole: ['4개월 접종과 2차 검진을 챙겨요', '뒤집기를 대비해 잠자리 주변을 비워요', '이유식 시작 시기를 의사와 상의해요'],
    icon: 'tummy',
  },
  {
    id: 'm6-7',
    fromMonths: 6,
    toMonths: 7,
    name: '앉아서 세상을 보는 때',
    period: '6~7개월',
    heightRange: '65~70cm',
    weightRange: '7.2~8.4kg',
    tag: '혼자 앉아 보려고 해요',
    line: '이유식을 시작하고, 앉아서 세상을 둘러봐요.',
    story:
      '도움을 받아 앉고, 곧 혼자 앉아요. 이유식을 시작하는 시기로, 혀를 쓰는 법을 배우며 씹는 연습을 해요. 물건을 한 손에서 다른 손으로 옮기고, 이름을 부르면 반응해요.',
    points: ['혼자 앉으려고 해요', '이유식을 시작해요'],
    tip: '이유식은 한 번에 한 가지씩, 사흘 간격으로 늘려 가요.',
    parentRole: ['이유식은 쌀미음부터 시작해요', '6개월 접종과 철분 상담을 받아요', '앉을 때 뒤로 넘어지지 않게 받쳐 줘요'],
    icon: 'sit',
  },
  {
    id: 'm8-9',
    fromMonths: 8,
    toMonths: 9,
    name: '기어 다니는 때',
    period: '8~9개월',
    heightRange: '68~72cm',
    weightRange: '7.8~9.0kg',
    tag: '기어서 탐험해요',
    line: '기어 다니며 집 안 구석구석을 탐험해요.',
    story:
      '배를 대고 기거나 네발로 기어 다니며 집 안을 탐험해요. 엄지와 검지로 작은 것을 집기 시작하고, 까꿍 놀이를 좋아해요. 낯가림이 또렷해지고, 엄마가 사라지면 울기도 해요.',
    points: ['기어서 이동해요', '까꿍 놀이를 좋아해요'],
    tip: '바닥의 작은 물건과 콘센트를 먼저 치워 주세요.',
    parentRole: ['콘센트·계단·작은 물건을 먼저 치워요', '9~12개월 검진에서 발달을 확인해요', '낯가림은 억지로 달래지 말고 기다려요'],
    icon: 'crawl',
  },
  {
    id: 'm10-12',
    fromMonths: 10,
    toMonths: 12,
    name: '잡고 일어서는 때',
    period: '10~12개월',
    heightRange: '71~77cm',
    weightRange: '8.4~9.7kg',
    tag: '잡고 일어나요',
    line: '가구를 잡고 서고, 첫 낱말이 나와요.',
    story:
      '가구를 잡고 일어서고 옆으로 걸어 다녀요. 첫 낱말이 나오는 때로, ‘엄마’ ‘맘마’ 같은 말이 시작돼요. 손가락으로 가리켜 원하는 것을 알리고, ‘안 돼’라는 말을 알아듣기 시작해요.',
    points: ['잡고 서서 옆으로 걸어요', '첫 낱말이 나와요'],
    tip: '사물 이름을 또박또박 말해 주면 첫 낱말이 더 빨리 나와요.',
    parentRole: ['12~15개월 접종(MMR·수두)을 챙겨요', '그림책을 보며 사물 이름을 짚어 줘요', '잡고 걷는 공간의 모서리를 막아요'],
    icon: 'cruise',
  },
  {
    id: 'm13-18',
    fromMonths: 13,
    toMonths: 18,
    name: '첫 걸음마',
    period: '13~18개월',
    heightRange: '76~83cm',
    weightRange: '9.2~10.9kg',
    tag: '아장아장 걸어요',
    line: '혼자 몇 걸음 떼고, 낱말이 하루가 다르게 늘어요.',
    story:
      '혼자 몇 걸음 떼고, 18개월 무렵엔 제법 걸어 다녀요. 낱말이 하루가 다르게 늘고, 컵으로 물을 마시려 해요. 엄마가 하는 걸 따라 하면서 세상을 배워요.',
    points: ['혼자 걷기 시작해요', '낱말이 빠르게 늘어요'],
    tip: '넘어져도 스스로 일어나 볼 시간을 잠깐 주세요.',
    parentRole: ['카시트는 뒤보기로 오래 유지해요', '15~18개월 추가 접종을 확인해요', '숟가락을 스스로 쥐게 하고 기다려 줘요'],
    icon: 'walk',
  },
  {
    id: 'm19-24',
    fromMonths: 19,
    toMonths: 24,
    name: '말이 트이는 때',
    period: '19~24개월',
    heightRange: '82~88cm',
    weightRange: '10.4~12.3kg',
    tag: '말이 터져요',
    line: '두 낱말을 이어 말하고, 스스로 하겠다고 고집해요.',
    story:
      '두 낱말을 붙여 ‘엄마 물’처럼 말해요. 계단을 잡고 오르고 공을 발로 차요. 내 것이라는 고집이 세지고 스스로 하겠다고 우겨요. 그림책을 넘기며 이름을 묻는 걸 좋아해요.',
    points: ['두 낱말을 이어 말해요', '스스로 하겠다고 고집해요'],
    tip: '고집을 꺾기보다 두 가지 중에 고르게 해 보세요.',
    parentRole: ['아이가 한 말을 문장으로 되받아 줘요', '18~24개월 검진·구강검진을 받아요', '배변훈련은 아이 신호를 보고 시작해요'],
    icon: 'toddler',
  },
  {
    id: 'm25-36',
    fromMonths: 25,
    toMonths: 35,
    name: '질문이 시작되는 때',
    period: '25~35개월 (만 2세)',
    heightRange: '87~97cm',
    weightRange: '11.5~14.6kg',
    tag: '질문이 시작돼요',
    line: '문장으로 말하고, ‘왜?’를 달고 살아요.',
    story:
      '문장으로 말하고 ‘왜?’를 달고 살아요. 뛰고 계단을 오르내리며 몸이 가벼워지고, 숟가락으로 혼자 먹어요. 친구 옆에서 노는 걸 좋아하지만 아직 같이 놀기는 서툴러요.',
    points: ['‘왜요?’ 질문이 시작돼요', '혼자 먹고 혼자 옷을 입어요'],
    tip: '질문에는 짧아도 진짜 답을 해 주면 말이 더 자라요.',
    parentRole: ['하루 한 권 그림책 읽기를 이어 가요', '화면 노출 시간을 정해 줄여요', '24~35개월 추가 접종을 챙겨요'],
    icon: 'talker',
  },
  {
    id: 'y3',
    fromMonths: 36,
    toMonths: 47,
    name: '이야기를 만드는 때',
    period: '만 3세',
    heightRange: '96~104cm',
    weightRange: '14.0~17.0kg',
    tag: '이야기를 만들어요',
    line: '상상과 이야기가 폭발하고, 차례를 배워요.',
    story:
      '세 살은 상상과 이야기가 폭발하는 때예요. 문장이 길어지고 ‘어제’ ‘내일’을 말하며, 물감·블록 같은 놀이에 오래 빠져 있어요. 친구와 차례를 지키는 법을 배우기 시작해요.',
    points: ['긴 문장으로 이야기해요', '차례 지키기를 배워요'],
    tip: '아이가 만든 이야기를 받아 적어 읽어 주면 좋아해요.',
    parentRole: ['어린이집·유치원 일정을 미리 챙겨요', '친구와 차례 지키는 연습을 도와요', '만 4세 추가 접종 시기를 확인해요'],
    icon: 'preschool',
  },
  {
    id: 'y4',
    fromMonths: 48,
    toMonths: 59,
    name: '궁금증이 자라는 때',
    period: '만 4세',
    heightRange: '102~110cm',
    weightRange: '16.0~19.0kg',
    tag: '왜 그런지 궁금해요',
    line: '한 발로 서고, 질문이 시시콜콜 늘어요.',
    story:
      '낱말이 어른과 대화할 만큼 늘고 숫자 몇 개를 셀 수 있어요. 한 발로 잠깐 서고 가위로 종이를 오려요. 상상과 현실을 오가며, 사실이 아닌 이야기를 진짜처럼 하기도 해요.',
    points: ['한 발로 서고 가위를 써요', '시시콜콜 질문이 늘어요'],
    tip: '모르는 건 같이 찾아보면 호기심이 오래가요.',
    parentRole: ['놀이로 감정을 말하는 법을 알려 줘요', '4~6세 접종과 구강검진을 챙겨요', '글자보다 책 읽는 즐거움을 먼저 줘요'],
    icon: 'kid',
  },
  {
    id: 'y5',
    fromMonths: 60,
    toMonths: 71,
    name: '친구가 좋은 때',
    period: '만 5세',
    heightRange: '108~116cm',
    weightRange: '18.0~21.5kg',
    tag: '친구가 좋아요',
    line: '친구와 역할을 나눠 놀고, 글자에 관심이 생겨요.',
    story:
      '다섯 살은 규칙과 친구의 시기예요. 친구와 역할을 나눠 놀고, 이름과 나이를 말하며, 그림에 사람과 배경이 함께 그려져요. 글자와 숫자에 흥미가 붙기 시작해요.',
    points: ['친구와 역할을 나눠 놀아요', '글자·숫자에 관심이 생겨요'],
    tip: '글자를 가르치기보다 간판·책 표지를 같이 읽어 보세요.',
    parentRole: ['유치원 생활과 친구 이야기를 들어 줘요', '54~60개월 검진을 받아요', '이름·나이·숫자를 생활 속에서 함께 세요'],
    icon: 'kid',
  },
  {
    id: 'y6',
    fromMonths: 72,
    toMonths: 83,
    name: '학교가 보이는 때',
    period: '만 6세',
    heightRange: '115~122cm',
    weightRange: '20.0~24.5kg',
    tag: '초등학교가 보여요',
    line: '몸이 가늘어지고, 한글 소리를 구분해요.',
    story:
      '몸이 가늘어지고 팔다리가 길어져요. 열까지 세고, 한글 자음과 모음의 소리를 구분해요. 규칙이 있는 게임을 좋아하고, 지면 화도 내요. 스스로 준비물을 챙기는 연습을 시작할 때예요.',
    points: ['몸이 가늘고 길어져요', '한글 소리를 구분해요'],
    tip: '입학 전에는 글자보다 스스로 챙기는 습관을 먼저 봐 주세요.',
    parentRole: ['취학통지·예비소집 일정을 챙겨요', '66~71개월 검진과 시력·치과를 확인해요', '한글 자모음 소리를 놀이처럼 익혀요'],
    icon: 'big-kid',
  },
  {
    id: 'y7',
    fromMonths: 84,
    toMonths: 999,
    name: '배우는 재미가 붙는 때',
    period: '만 7세',
    heightRange: '121~128cm',
    weightRange: '23.0~27.0kg',
    tag: '배우는 재미가 붙어요',
    line: '이가 빠지고 새 이가 나요. 읽고 쓰는 힘이 붙어요.',
    story:
      '신체 비율이 어린이처럼 바뀌고, 이가 빠지고 새 이가 나요. 글을 읽고 쓰며 스스로 계획하고 미루는 법을 배워요. 친구 관계가 넓어지고, 자기만의 비밀도 생기는 때예요.',
    points: ['이가 빠지고 새 이가 나요', '읽고 쓰며 스스로 계획해요'],
    tip: '잘한 일을 구체적으로 말해 주면 스스로 하는 힘이 붙어요.',
    parentRole: ['입학 서류와 학교 일정을 정리해요', '읽고 쓰는 힘을 칭찬으로 키워요', '하루 10분 같이 책 읽는 시간을 만들어요'],
    icon: 'big-kid',
  },
];

/* ------------------------------------------------------------------ */
/* 계산                                                              */
/* ------------------------------------------------------------------ */

export interface GrowthSnapshot {
  kind: 'prenatal' | 'postnatal';
  /** 기간 — '임신 31주차' · '생후 30개월' */
  title: string;
  /** 짧은 별명 — '양배추만 해요' · '질문이 시작돼요' */
  tag: string;
  /** 크기 한 줄 — '약 41cm · 1.5kg' */
  metrics: string;
  /** 히어로·카드의 한 줄 이야기 */
  line: string;
  story: string;
  points: string[];
  /** 이 시기 부모가 챙길 일 — 상세 시트 '부모의 역할' 카드 */
  parentRole: string[];
  icon: StageIcon;
  /** 상세 시트의 표 — [{k:'키', v:'약 41cm'}, ...] */
  rows: { k: string; v: string }[];
  /** 다음 시기 미리보기 */
  next: { label: string; line: string } | null;
  /** 짧은 기준 안내 */
  note: string;
  /** 출처 이름 */
  source: string;
}

export function clampWeek(week: number): number {
  if (!Number.isFinite(week)) return 40;
  return Math.min(42, Math.max(4, Math.round(week)));
}

/** 예정일까지 남은 날로 임신 주차를 구한다 — 임신 40주 = 280일 기준 */
export function prenatalWeek(
  dueISO: string,
  todayISO: string
): { week: number; daysInto: number; daysLeft: number } {
  const daysLeft = diffDays(todayISO, dueISO);
  const daysSinceLMP = 280 - daysLeft;
  return {
    // 임신 40주 = 예정일. 주차는 40 - 남은 주(올림 없이) — 예정일 64일 전이면 31주차
    week: clampWeek(40 - Math.floor(daysLeft / 7)),
    daysInto: ((daysSinceLMP % 7) + 7) % 7,
    daysLeft,
  };
}

export function prenatalStageFor(week: number): PrenatalStage {
  const w = clampWeek(week);
  const exact = PRENATAL.find((s) => s.week === w);
  if (exact) return exact;
  return PRENATAL.reduce((best, s) =>
    Math.abs(s.week - w) < Math.abs(best.week - w) ? s : best
  );
}

export function postnatalStageFor(months: number): PostnatalStage {
  const m = Math.max(0, Math.floor(months));
  return (
    POSTNATAL.find((s) => m >= s.fromMonths && m <= s.toMonths) ?? POSTNATAL[POSTNATAL.length - 1]
  );
}

/** 1.5kg 처럼 kg 표기 — 1kg 미만은 g 으로 */
export function weightText(g: number): string {
  if (!g) return '1g 미만';
  if (g < 1000) return `${Math.round(g)}g`;
  return `${(g / 1000).toFixed(1)}kg`;
}

export function lengthText(cm: number): string {
  if (cm < 1) return '1cm 미만';
  return `${cm}cm`;
}

const PRENATAL_SOURCE = '질병관리청·보건복지부 아이사랑 태아성장 기준';
const POSTNATAL_SOURCE = '질병관리청 2017 소아청소년 성장도표';

/**
 * 지금 아이의 시기 스냅샷.
 * - 생일 전(예정일 기준)이면 임신 주차, 생일이 지났으면 월령·연령.
 * - 미숙아는 24개월 전까지 교정연령으로 시기를 고른다(성장·발달 기준).
 */
export function growthSnapshot(child: Child, todayISO: string): GrowthSnapshot {
  const dueISO = child.dueDate || child.birthDate;

  if (child.birthDate > todayISO) {
    const { week, daysLeft } = prenatalWeek(dueISO, todayISO);
    const stage = prenatalStageFor(week);
    const nextWeek = PRENATAL.find((s) => s.week === stage.week + 1);
    const dday = daysLeft >= 0 ? `예정일까지 ${daysLeft}일` : `예정일에서 ${-daysLeft}일 지났어요`;
    return {
      kind: 'prenatal',
      title: `임신 ${stage.week}주차`,
      tag: stage.tag,
      metrics: `약 ${lengthText(stage.lengthCm)} · ${weightText(stage.weightG)}`,
      line: stage.line,
      story: stage.story,
      points: stage.points,
      parentRole: stage.parentRole,
      icon: stage.icon,
      rows: [
        { k: '키', v: `약 ${lengthText(stage.lengthCm)}` },
        { k: '몸무게', v: weightText(stage.weightG) },
        { k: '비교', v: stage.size },
        { k: '남은 날', v: dday },
      ],
      next: nextWeek
        ? { label: `임신 ${nextWeek.week}주차`, line: nextWeek.line }
        : { label: '출산', line: '이제 만나요.' },
      note: '주수별 평균값이에요. 아기마다 다르고, 초음파로 잰 우리 아기 수치가 가장 정확해요.',
      source: PRENATAL_SOURCE,
    };
  }

  const { months, days } = ageInMonthsDays(child.birthDate, todayISO);
  const corrected = isPreterm(child) && months < 24 ? correctedBirthDate(child) : null;
  const basisMonths = corrected ? ageInMonths(corrected, todayISO) : months;
  const stage = postnatalStageFor(basisMonths);
  const idx = POSTNATAL.indexOf(stage);
  const next = POSTNATAL[idx + 1];
  // 세 살부터는 부모가 쓰는 '만 나이'로 — 생후 80개월보다 만 6세 8개월이 잘 읽힌다
  const ageLabel =
    months === 0
      ? `생후 ${diffDays(child.birthDate, todayISO)}일`
      : months >= 36
        ? `만 ${Math.floor(months / 12)}세${months % 12 ? ` ${months % 12}개월` : ''}`
        : `생후 ${months}개월`;
  const correctedNote = corrected ? ` · 교정 ${ageInMonths(corrected, todayISO)}개월 기준` : '';

  return {
    kind: 'postnatal',
    title: ageLabel,
    tag: stage.tag,
    metrics: `약 ${stage.heightRange} · ${stage.weightRange}`,
    line: stage.line,
    story: stage.story,
    points: stage.points,
    parentRole: stage.parentRole,
    icon: stage.icon,
    rows: [
      { k: '키', v: `약 ${stage.heightRange}` },
      { k: '몸무게', v: `약 ${stage.weightRange}` },
      { k: '시기', v: stage.period },
      { k: '나이', v: months === 12 ? '만 1세' : `${months}개월${days ? ` ${days}일` : ''}${correctedNote}` },
    ],
    next: next ? { label: next.period, line: next.line } : null,
    note: '또래 가운데 아이 기준이에요. 키와 몸무게도, 말과 걸음도 아이마다 속도가 달라요.',
    source: POSTNATAL_SOURCE,
  };
}
