import { useEffect } from 'react';
import type { ChildForm } from './childForm';
import { payloadOf, sameChildInfo } from './childForm';
import { useApp } from './store';

/**
 * v10.7.9 — 아이 정보 수정 중 값을 바꾸면 바로 저장한다.
 * 출생예정일·생년월일을 고르는 순간 홈·타임라인·캘린더 일정이 새 날짜로 다시 계산된다.
 * (예전에는 '저장'을 눌러야만 바뀌어서, 누르지 않고 나가면 그대로였다)
 * 날짜가 아직 다 안 골라졌으면(년·월만) 기다린다.
 */
export function useLiveChildSave(childId: string | null, form: ChildForm): void {
  const { children, updateChild } = useApp();
  const saved = childId ? children.find((c) => c.id === childId) : undefined;
  useEffect(() => {
    if (!saved || !/^\d{4}-\d{2}-\d{2}$/.test(form.birthDate)) return;
    const next = payloadOf(form);
    if (!sameChildInfo(saved, next)) updateChild(saved.id, next);
    // saved는 저장 직후 새 값이 되므로 form이 바뀔 때만 다시 본다
  }, [form, childId]);
}
