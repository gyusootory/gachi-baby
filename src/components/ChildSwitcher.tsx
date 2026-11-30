import { Link } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { useApp } from '../lib/store';
import { MAX_CHILDREN, childLabel } from '../lib/children';

/**
 * 상단 아이 전환 칩 — 홈·타임라인·캘린더에서 지금 보고 있는 아이를 한눈에 보여 주고
 * 한 번 눌러 첫째·둘째·셋째로 바꾼다. 아이가 한 명이어도 '아이 추가'로 바로 들어갈 수 있다.
 */
export default function ChildSwitcher({ flush = false }: { flush?: boolean }) {
  const { children: kids, activeChildId, selectChild } = useApp();
  if (!kids.length) return null;

  return (
    <div
      className={`kid-switch${kids.length > 1 ? ' is-multi' : ''}${flush ? ' is-flush' : ''}`}
      role="tablist"
      aria-label="아이 선택"
    >
      {kids.map((kid, i) => {
        const on = kid.id === activeChildId;
        return (
          <button
            key={kid.id}
            type="button"
            role="tab"
            aria-selected={on}
            className={`kid-chip${on ? ' is-on' : ''}`}
            onClick={() => {
              if (!on) selectChild(kid.id);
            }}
          >
            <span className="kid-order">{childLabel(i)}</span>
            <span className="kid-name">{kid.nickname.trim() || '우리 아이'}</span>
          </button>
        );
      })}
      {kids.length < MAX_CHILDREN && (
        <Link to="/settings?add=1" className="kid-chip kid-add" aria-label="아이 추가하기">
          <Plus size={14} strokeWidth={2.8} />
          <span className="kid-name">아이 추가</span>
        </Link>
      )}
    </div>
  );
}
