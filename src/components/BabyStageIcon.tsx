import type { StageIcon } from '../data/growthStages';

/**
 * 가치육아 v8 — 시기별 미니멀 아기 아이콘.
 * v5 아기 얼굴(같은 피부색·눈·볼·정수리 컬)에서 출발해, 시기에 따라 자세와 소품만 바꾼다.
 * 출산 전: 씨앗 → 웅크린 태아 → 만삭(자궁 고리) / 출산 후: 누움 → 엎드림 → 앉음 →
 * 기어감 → 잡고 서기 → 걷기 → 뛰놀이 → 이야기 → 어린이. 몸통이 길어지고 머리가 작아져
 * 같은 그림으로도 자라는 느낌이 나게 했다. 색은 앱 팔레트(토스풍) 안에서만 쓴다.
 */
const SKIN = '#FFE8D5';
const SKIN_EDGE = '#EFC9AC';
const HAIR = '#6C4E38';
const INK = '#382E27';
const CHEEK = '#FFA89E';
const CLOTH = '#C6DBF6';
const CLOTH_EDGE = '#93BCEB';
const WOMB = '#E3EFFD';

/** 시기별 확대 비율 — 주차·개월이 늘수록 그림도 조금씩 커져 '자라는' 느낌을 준다 */
const SCALE: Record<string, number> = {
  seed: 1.02,
  embryo: 1.1,
  fetus: 1.02,
  'fetus-big': 1.16,
  due: 1.2,
  swaddle: 1.06,
  lie: 1.08,
  tummy: 1.08,
  sit: 1.08,
  crawl: 1.08,
  cruise: 1.08,
  walk: 1.1,
  toddler: 1.1,
  talker: 1.1,
  preschool: 1.1,
  kid: 1.1,
  'big-kid': 1.1,
};

type Eye = 'open' | 'closed';
type Mouth = 'smile' | 'small' | 'open';

function Head({
  cx,
  cy,
  r,
  eyes = 'open',
  mouth = 'smile',
  curl = true,
}: {
  cx: number;
  cy: number;
  r: number;
  eyes?: Eye;
  mouth?: Mouth;
  curl?: boolean;
}) {
  const eyeY = cy + r * 0.04;
  const mouthY = cy + r * 0.42;
  return (
    <g>
      <circle cx={cx - r * 0.97} cy={cy + r * 0.08} r={r * 0.15} fill={SKIN} />
      <circle cx={cx + r * 0.97} cy={cy + r * 0.08} r={r * 0.15} fill={SKIN} />
      <circle cx={cx} cy={cy} r={r} fill={SKIN} />
      <ellipse cx={cx - r * 0.58} cy={cy + r * 0.32} rx={r * 0.17} ry={r * 0.1} fill={CHEEK} opacity="0.45" />
      <ellipse cx={cx + r * 0.58} cy={cy + r * 0.32} rx={r * 0.17} ry={r * 0.1} fill={CHEEK} opacity="0.45" />
      {curl && (
        <path
          d={`M${cx - r * 0.02} ${cy - r * 0.98} Q${cx - r * 0.1} ${cy - r * 1.34} ${cx + r * 0.42} ${cy - r * 1.3}`}
          stroke={HAIR}
          strokeWidth={Math.max(1.4, r * 0.14)}
          strokeLinecap="round"
          fill="none"
        />
      )}
      {eyes === 'open' ? (
        <>
          <circle cx={cx - r * 0.34} cy={eyeY} r={Math.max(1.15, r * 0.11)} fill={INK} />
          <circle cx={cx + r * 0.34} cy={eyeY} r={Math.max(1.15, r * 0.11)} fill={INK} />
        </>
      ) : (
        <>
          <path
            d={`M${cx - r * 0.46} ${eyeY} q${r * 0.12} ${r * 0.16} ${r * 0.24} 0`}
            stroke={INK}
            strokeWidth={Math.max(1.1, r * 0.08)}
            strokeLinecap="round"
            fill="none"
          />
          <path
            d={`M${cx + r * 0.22} ${eyeY} q${r * 0.12} ${r * 0.16} ${r * 0.24} 0`}
            stroke={INK}
            strokeWidth={Math.max(1.1, r * 0.08)}
            strokeLinecap="round"
            fill="none"
          />
        </>
      )}
      {mouth === 'smile' && (
        <path
          d={`M${cx - r * 0.17} ${mouthY} q${r * 0.17} ${r * 0.2} ${r * 0.34} 0`}
          stroke={INK}
          strokeWidth={Math.max(1.05, r * 0.075)}
          strokeLinecap="round"
          fill="none"
        />
      )}
      {mouth === 'small' && (
        <circle cx={cx} cy={mouthY + r * 0.04} r={Math.max(1, r * 0.085)} fill={INK} />
      )}
      {mouth === 'open' && (
        <ellipse cx={cx} cy={mouthY + r * 0.06} rx={r * 0.13} ry={r * 0.11} fill={INK} />
      )}
    </g>
  );
}

/** 팔다리 — 피부색 굵은 선 + 둥근 끝, 바깥에 옅은 테두리 */
function Limb({ d, w = 8 }: { d: string; w?: number }) {
  return (
    <g>
      <path
        d={d}
        stroke={SKIN_EDGE}
        strokeWidth={w + 2}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <path d={d} stroke={SKIN} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </g>
  );
}

function Cloth({ x, y, width, height, rx }: { x: number; y: number; width: number; height: number; rx: number }) {
  return (
    <rect x={x} y={y} width={width} height={height} rx={rx} fill={CLOTH} stroke={CLOTH_EDGE} strokeWidth="1.4" />
  );
}

export default function BabyStageIcon({
  stage,
  size = 40,
  className,
}: {
  stage: StageIcon;
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      className={className}
      aria-hidden="true"
      focusable="false"
      data-stage={stage}
    >
      <g transform={`translate(50 51) scale(${SCALE[stage] ?? 1.08}) translate(-50 -51)`}>
      {stage === 'seed' && (
        <>
          <circle
            cx="50"
            cy="52"
            r="30"
            stroke={WOMB}
            strokeWidth="3"
            strokeDasharray="3 8"
            strokeLinecap="round"
          />
          <g transform="rotate(-16 50 52)">
            <ellipse cx="50" cy="52" rx="11.5" ry="15" fill={SKIN} stroke={SKIN_EDGE} strokeWidth="1.2" />
            <ellipse cx="46.2" cy="46.5" rx="3.4" ry="4.8" fill="#FFFFFF" opacity="0.55" />
          </g>
          <Limb d="M53 66 Q55 74 61 76" w={3} />
        </>
      )}

      {stage === 'embryo' && (
        <>
          <Limb d="M45 46 C34 53 35 67 49 69 C59 70 64 63 61 56" w={13} />
          <Limb d="M46 51 q7 3 9 9" w={6.5} />
          <Head cx={45} cy={35} r={10.5} mouth="small" curl={false} />
        </>
      )}

      {stage === 'fetus' && (
        <>
          <Limb d="M42 44 C31 52 31 69 45 72 C57 74 66 66 63 55" w={15} />
          <Limb d="M46 51 q7 4 6 10" w={7} />
          <Head cx={45} cy={33} r={13} mouth="small" />
        </>
      )}

      {stage === 'fetus-big' && (
        <>
          <Limb d="M43 45 C30 53 31 72 47 75 C61 77 70 67 66 55" w={17.5} />
          <Limb d="M48 54 q8 4 7 11" w={7.5} />
          <Head cx={46} cy={32} r={14.5} />
        </>
      )}

      {stage === 'due' && (
        <>
          <circle cx="50" cy="50" r="38" stroke={WOMB} strokeWidth="3.4" />
          <Limb d="M45 46 C34 54 34 71 48 74 C60 76 68 68 65 57" w={16} />
          <Limb d="M50 53 q7 4 5 10" w={7} />
          <Head cx={47} cy={33} r={13.5} />
        </>
      )}

      {stage === 'swaddle' && (
        <>
          <Head cx={37} cy={42} r={12.5} eyes="closed" mouth="small" />
          <Cloth x={27} y={52} width={47} height={31} rx={15.5} />
          <path d="M33 61 Q50 69 68 61" stroke={CLOTH_EDGE} strokeWidth="1.8" strokeLinecap="round" fill="none" />
          <path d="M33 71 Q50 79 68 71" stroke={CLOTH_EDGE} strokeWidth="1.8" strokeLinecap="round" fill="none" />
        </>
      )}

      {stage === 'lie' && (
        <>
          <Limb d="M74 64 q10 -2 12 -1" w={8} />
          <Limb d="M74 71 q10 2 12 3" w={8} />
          <Cloth x={37} y={57} width={39} height={21} rx={10} />
          <Limb d="M44 58 q-4 -12 -1 -15" w={7} />
          <Limb d="M53 58 q-2 -14 1 -17" w={7} />
          <circle cx="43" cy="42" r="3.1" fill={SKIN} />
          <circle cx="54" cy="40" r="3.1" fill={SKIN} />
          <Head cx={29} cy={48} r={13} mouth="open" />
        </>
      )}

      {stage === 'tummy' && (
        <>
          <Limb d="M42 66 C48 53 68 49 78 59" w={17} />
          <Limb d="M76 62 q8 4 9 10" w={7.5} />
          <Limb d="M44 66 q0 9 1 12" w={7.5} />
          <Limb d="M53 65 q1 9 2 12" w={7.5} />
          <Head cx={35} cy={47} r={13.5} mouth="smile" />
        </>
      )}

      {stage === 'sit' && (
        <>
          <Limb d="M46 68 C42 77 34 77 32 83" w={9} />
          <Limb d="M54 68 C58 77 66 77 68 83" w={9} />
          <Cloth x={37} y={43} width={26} height={27} rx={10} />
          <Limb d="M39 48 q-6 6 -4 13" w={7} />
          <Limb d="M61 48 q6 6 4 13" w={7} />
          <Head cx={50} cy={31} r={13.5} mouth="open" />
        </>
      )}

      {stage === 'crawl' && (
        <>
          <Limb d="M45 62 q-1 9 -1 16" w={8} />
          <Limb d="M54 61 q0 9 1 16" w={8} />
          <Limb d="M70 60 q2 8 2 15" w={8} />
          <Limb d="M63 59 q-2 8 -3 14" w={8} />
          <Cloth x={42} y={50} width={34} height={19} rx={9.5} />
          <Head cx={31} cy={39} r={13} mouth="open" />
        </>
      )}

      {stage === 'cruise' && (
        <>
          <rect x="64" y="44" width="26" height="7" rx="3.5" fill={CLOTH} stroke={CLOTH_EDGE} strokeWidth="1.4" />
          <Limb d="M42 70 q0 9 0 15" w={8.5} />
          <Limb d="M53 70 q0 9 0 15" w={8.5} />
          <Cloth x={36} y={45} width={23} height={27} rx={9} />
          <Limb d="M57 51 q9 -3 14 -6" w={7} />
          <Limb d="M38 51 q-5 6 -4 12" w={7} />
          <Head cx={46} cy={32} r={13} mouth="open" />
        </>
      )}

      {stage === 'walk' && (
        <>
          <Limb d="M46 64 q-4 9 -5 17" w={8.5} />
          <Limb d="M54 64 q5 8 7 17" w={8.5} />
          <Cloth x={40} y={40} width={20} height={25} rx={8} />
          <Limb d="M42 46 q-7 -4 -10 -9" w={7} />
          <Limb d="M58 46 q7 -4 10 -9" w={7} />
          <Head cx={50} cy={28} r={12.5} mouth="open" />
        </>
      )}

      {stage === 'toddler' && (
        <>
          <Limb d="M47 60 q-6 9 -10 19" w={9} />
          <Limb d="M53 60 q5 8 12 16" w={9} />
          <Cloth x={41} y={36} width={18} height={25} rx={8} />
          <Limb d="M43 42 q-7 3 -9 9" w={6.8} />
          <Limb d="M57 42 q7 5 9 10" w={6.8} />
          <Head cx={50} cy={25} r={12} mouth="smile" />
        </>
      )}

      {stage === 'talker' && (
        <>
          <Limb d="M46 60 q-2 12 -3 26" w={9} />
          <Limb d="M54 60 q3 12 4 26" w={9} />
          <Cloth x={41} y={35} width={18} height={25} rx={7} />
          <Limb d="M43 42 q-5 5 -8 10" w={7} />
          <Limb d="M57 42 q5 4 8 8" w={7} />
          <Head cx={50} cy={24} r={11} mouth="open" />
        </>
      )}

      {stage === 'preschool' && (
        <>
          <Limb d="M46.5 59 q-2 16 -3 29" w={8.6} />
          <Limb d="M53.5 59 q2 16 3 29" w={8.6} />
          <Cloth x={42} y={33} width={16.5} height={26} rx={7} />
          <Limb d="M43.5 39 q-5 5 -8 9" w={6.8} />
          <Limb d="M57 41 q7 -4 13 -9" w={6.8} />
          <circle cx="71.5" cy="31" r="3" fill={SKIN} />
          <Head cx={50} cy={23} r={10.5} mouth="smile" />
        </>
      )}

      {stage === 'kid' && (
        <>
          <Limb d="M46.5 56 q-2 17 -3 33" w={8.4} />
          <Limb d="M53.5 56 q2 17 3 33" w={8.4} />
          <rect x="34" y="31" width="9" height="16" rx="4" fill={CLOTH} stroke={CLOTH_EDGE} strokeWidth="1.4" />
          <Cloth x={43} y={31} width={15} height={25} rx={6.5} />
          <Limb d="M44 36 q-5 5 -8 10" w={6.6} />
          <Limb d="M56 36 q5 4 8 8" w={6.6} />
          <Head cx={50} cy={21} r={10} mouth="smile" />
        </>
      )}

      {stage === 'big-kid' && (
        <>
          <Limb d="M47 53 q-2 19 -3 35" w={8.2} />
          <Limb d="M53 53 q2 19 3 35" w={8.2} />
          <Cloth x={43.5} y={29} width={14} height={24} rx={6} />
          <Limb d="M45 34 q-5 5 -7 10" w={6.4} />
          <Limb d="M55 35 q5 5 7 11" w={6.4} />
          <circle cx="63" cy="48" r="3.1" fill={SKIN} />
          <g transform="rotate(8 69 54)">
            <rect x="61" y="49" width="17" height="11" rx="2" fill={CLOTH} stroke={CLOTH_EDGE} strokeWidth="1.4" />
            <path d="M69.5 50 V59" stroke={CLOTH_EDGE} strokeWidth="1.2" />
          </g>
          <Head cx={50} cy={19} r={9.5} mouth="smile" />
        </>
      )}
      </g>
    </svg>
  );
}
