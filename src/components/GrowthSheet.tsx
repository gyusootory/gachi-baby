import { Heart, Info, X } from 'lucide-react';
import type { GrowthSnapshot } from '../data/growthStages';
import { useSheetLock } from '../lib/useSheetLock';
import { useTrackOpen } from '../lib/useTrackOpen';

/**
 * 시기별 성장 스토리텔링 상세 — 홈 히어로의 시기 카드(`임신 30주 6일 / 생후 12개월 …`)를 누르면 열린다.
 * (동그란 아기 아이콘은 v9.1부터 아이 정보 수정 시트를 연다.)
 * 지금 시기의 3D 클레이 캐릭터 + 평균 크기(키·몸무게) + 이번 시기 이야기 + 핵심 포인트
 * + 이 시기 부모의 역할 + 다음 시기 미리보기.
 */
export default function GrowthSheet({
  snapshot,
  artSrc,
  nickname,
  onClose,
}: {
  snapshot: GrowthSnapshot;
  /** 지금 시기 캐릭터 이미지 경로 (public/characters) */
  artSrc: string;
  nickname: string;
  onClose: () => void;
}) {
  useSheetLock(onClose);
  useTrackOpen('growth_open');
  const waiting = snapshot.kind === 'prenatal';

  return (
    <div
      className="overlay"
      onClick={(e) => e.target === e.currentTarget && onClose()}
      role="dialog"
      aria-modal="true"
      aria-label={`${snapshot.title} 시기 이야기`}
    >
      <div className="sheet growth-sheet">
        <div className="sheet-handle" />
        <div className="sheet-head">
          <div>
            <p className="eyebrow">{waiting ? '출생을 기다리는 중' : `${nickname}의 지금`}</p>
            <h2>{snapshot.title}</h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="닫기">
            <X size={20} />
          </button>
        </div>

        <div className="growth-hero">
          <span className="growth-art" aria-hidden="true">
            <img src={artSrc} alt="" width={104} height={104} decoding="async" />
          </span>
          <div className="growth-hero-main">
            <p className="growth-tag">{snapshot.tag}</p>
            <p className="growth-metrics num">{snapshot.metrics}</p>
          </div>
        </div>

        <dl className="growth-stats">
          {snapshot.rows.map((r) => (
            <div className="growth-stat" key={r.k}>
              <dt>{r.k}</dt>
              <dd className="num">{r.v}</dd>
            </div>
          ))}
        </dl>

        <section className="growth-story">
          <h3>이번 시기 이야기</h3>
          <p>{snapshot.story}</p>
          <div className="growth-points">
            {snapshot.points.map((p) => (
              <span className="growth-point" key={p}>
                <i aria-hidden="true" />
                {p}
              </span>
            ))}
          </div>
        </section>

        <section className="growth-role" aria-label="이 시기 부모의 역할">
          <div className="growth-role-head">
            <span className="growth-role-icon" aria-hidden="true">
              <Heart size={13} strokeWidth={2.6} />
            </span>
            <h3>이 시기 부모의 역할</h3>
          </div>
          <ul className="growth-role-list">
            {snapshot.parentRole.map((role) => (
              <li key={role}>
                <i aria-hidden="true" />
                <span>{role}</span>
              </li>
            ))}
          </ul>
        </section>

        {snapshot.next && (
          <div className="growth-next">
            <span className="growth-next-label">다음 시기</span>
            <b>{snapshot.next.label}</b>
            <p>{snapshot.next.line}</p>
          </div>
        )}

        <p className="growth-note">
          <Info size={13} strokeWidth={2.4} />
          <span>
            {snapshot.note} 기준 · {snapshot.source}
          </span>
        </p>
      </div>
    </div>
  );
}
