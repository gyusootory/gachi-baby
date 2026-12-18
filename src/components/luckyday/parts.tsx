import { Taegil as T, type El, type Pillar } from '../../lib/lucky-day';

export const EL_CLASS: Record<El, string> = { 木: 'wood', 火: 'fire', 土: 'earth', 金: 'metal', 水: 'water' };

/** 오행 글자 + 한글 이름 */
export function ElTag({ e }: { e: El }) {
  return (
    <span className={`ld-el el-${EL_CLASS[e]}`}>
      {e}
      <small>{T.EL_KO[e]}</small>
    </span>
  );
}
export function ElTags({ els }: { els: El[] }) {
  return (
    <>
      {els.map((e, i) => (
        <span key={e}>
          {i > 0 && ' '}
          <ElTag e={e} />
        </span>
      ))}
    </>
  );
}

/** 사주 네 기둥(시·일·월·연) — pillars는 엔진 순서(연·월·일·시) */
export function Pillars({ pillars, byLabel }: { pillars: Pillar[]; byLabel?: boolean }) {
  const L = ['시주', '일주', '월주', '연주'];
  const pick = (l: string, k: number) => (byLabel ? pillars.find((x) => x.label === l) : pillars[3 - k]);
  return (
    <div className="ld-pillars">
      {L.map((l, k) => {
        const p = pick(l, k);
        if (!p)
          return (
            <div key={l} className="ld-pl ghost">
              <small>{l}</small>
              <span className="gz">
                ?<br />?
              </span>
            </div>
          );
        return (
          <div key={l} className={`ld-pl${l === '일주' ? ' me' : ''}`}>
            <small>{l}</small>
            <span className="gz">
              <span className={`el-${EL_CLASS[p.sEl]}`}>{p.stem}</span>
              <br />
              <span className={`el-${EL_CLASS[p.bEl]}`}>{p.branch}</span>
            </span>
          </div>
        );
      })}
    </div>
  );
}

/** 오행 분포 막대(여덟 글자 중 몇 개) */
export function Bars({ raw }: { raw: Record<El, number> }) {
  return (
    <div className="ld-bars">
      {T.ELS.map((e) => (
        <div key={e} className="ld-bar">
          <b className={`el-${EL_CLASS[e]}`}>{e}</b>
          <span className="tr">
            <i className={`bg-${EL_CLASS[e]}`} style={{ width: `${(raw[e] / 8) * 100}%` }} />
          </span>
          <span className="num">{raw[e]}</span>
        </div>
      ))}
    </div>
  );
}

/** 점수 근거 목록 */
export function PartsList({ parts }: { parts: { name: string; pt: number; max: number; why: string }[] }) {
  return (
    <ul className="ld-parts">
      {parts.map((p) => (
        <li key={p.name}>
          <span className="pn">{p.name}</span>
          <span className="pv">
            {p.pt}/{p.max}
          </span>
          <span className="pt">
            <i style={{ width: `${Math.round((p.pt / p.max) * 100)}%` }} />
          </span>
          <span className="pw">{p.why}</span>
        </li>
      ))}
    </ul>
  );
}

export function SaveBtn({ on, onClick }: { on: boolean; onClick: () => void }) {
  return (
    <button type="button" className="ld-act" aria-pressed={on} onClick={onClick}>
      {on ? '♥ 저장됨' : '♡ 저장'}
    </button>
  );
}

export function Pts({ kind, items }: { kind: 'good' | 'care' | 'tip'; items: string[] }) {
  return (
    <ul className={`ld-pts ${kind}`}>
      {items.map((t, i) => (
        <li key={i}>{t}</li>
      ))}
    </ul>
  );
}
