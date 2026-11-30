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

/** 출산 전(자궁 속) 아이콘 — 조금 더 크게 그려 작은 아바타에서도 형태가 남는다 */
const PRENATAL_ICONS = new Set(['seed', 'embryo', 'fetus', 'fetus-big', 'due']);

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
      <g transform={`translate(50 51) scale(${PRENATAL_ICONS.has(stage) ? 1.18 : 1.08}) translate(-50 -51)`}>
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
          <Head cx={37} cy={45} r={12.5} eyes="closed" mouth="small" />
          <Cloth x={27} y={53} width={47} height={30} rx={15} />
          <path d="M32 60 L58 80" stroke={CLOTH_EDGE} strokeWidth="1.8" strokeLinecap="round" />
          <path d="M64 58 L42 80" stroke={CLOTH_EDGE} strokeWidth="1.8" strokeLinecap="round" />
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
          <Limb d="M42 58 C52 47 68 46 75 55" w={18} />
          <Limb d="M45 63 q-1 9 -1 16" w={8} />
          <Limb d="M54 62 q0 9 1 16" w={8} />
          <Limb d="M68 61 q3 8 3 15" w={8} />
          <Limb d="M62 60 q-3 8 -4 14" w={8} />
          <Head cx={31} cy={39} r={13} mouth="open" />
        </>
      )}

      {stage === 'cruise' && (
        <>
          <path d="M62 43 H90" stroke={CLOTH_EDGE} strokeWidth="4" strokeLinecap="round" />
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
          <Limb d="M47 60 q-5 10 -6 21" w={8.5} />
          <Limb d="M53 60 q6 9 9 20" w={8.5} />
          <Cloth x={41} y={36} width={18} height={25} rx={8} />
          <Limb d="M43 42 q-6 5 -8 11" w={6.8} />
          <Limb d="M57 42 q6 4 8 9" w={6.8} />
          <Head cx={50} cy={25} r={12} mouth="smile" />
        </>
      )}

      {stage === 'talker' && (
        <>
          <Limb d="M47 57 q-2 11 -3 26" w={8.6} />
          <Limb d="M53 57 q3 11 4 25" w={8.6} />
          <Cloth x={41.5} y={33} width={17} height={25} rx={7} />
          <Limb d="M44 39 q-6 5 -8 11" w={6.5} />
          <Limb d="M56 39 q6 -4 8 -9" w={6.5} />
          <circle cx="71" cy="24" r="1.9" fill={INK} opacity="0.5" />
          <circle cx="76" cy="20" r="1.5" fill={INK} opacity="0.35" />
          <Head cx={50} cy={23} r={11.5} mouth="open" />
        </>
      )}

      {stage === 'preschool' && (
        <>
          <Limb d="M47 54 q-1 14 -1 30" w={8.4} />
          <Limb d="M53 54 q1 14 1 29" w={8.4} />
          <Cloth x={42} y={31} width={16.5} height={24} rx={7} />
          <Limb d="M44 37 q-7 4 -9 10" w={6.4} />
          <Limb d="M56 37 q7 4 9 10" w={6.4} />
          <Head cx={50} cy={21} r={11} mouth="smile" />
        </>
      )}

      {stage === 'kid' && (
        <>
          <Limb d="M47 50 q-2 18 -3 36" w={8.2} />
          <Limb d="M53 50 q3 18 4 35" w={8.2} />
          <rect x="36" y="30" width="9" height="17" rx="4.5" fill={CLOTH} stroke={CLOTH_EDGE} strokeWidth="1" />
          <Cloth x={43.5} y={29} width={15} height={23} rx={6.5} />
          <Limb d="M45 34 q-7 5 -9 12" w={6.2} />
          <Limb d="M55 34 q7 4 9 10" w={6.2} />
          <Head cx={50.5} cy={19} r={10.5} mouth="smile" />
        </>
      )}

      {stage === 'big-kid' && (
        <>
          <Limb d="M47 47 q-3 20 -4 40" w={8} />
          <Limb d="M53 47 q4 20 5 39" w={8} />
          <Cloth x={43.5} y={27} width={14} height={21} rx={6} />
          <Limb d="M46 31 q-6 6 -8 13" w={6} />
          <Limb d="M54 33 q5 4 6 8" w={6} />
          <g transform="rotate(8 68 46)">
            <rect x="60" y="40" width="17" height="12" rx="2" fill={CLOTH} stroke={CLOTH_EDGE} strokeWidth="1.2" />
            <path d="M68.5 41 V51" stroke={CLOTH_EDGE} strokeWidth="1.2" />
          </g>
          <Head cx={50} cy={18} r={10} mouth="smile" />
        </>
      )}
      </g>
    </svg>
  );
}
