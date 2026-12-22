import { useState } from 'react';
import { Save, Settings, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { ChildProfile } from '../types';
import { formOf, payloadOf } from '../lib/childForm';
import { useApp } from '../lib/store';
import { useSheetLock } from '../lib/useSheetLock';
import { useTrackOpen } from '../lib/useTrackOpen';
import { useLiveChildSave } from '../lib/useLiveChildSave';
import { useToast } from '../lib/toast';
import ChildFormFields from './ChildFormFields';

/**
 * 홈 히어로의 동그란 아기 아이콘을 누르면 열리는 아이 정보 수정 시트.
 * 지금 보고 있는 아이(activeChild)의 이름·예정일·성별·지역·출생 순위를 여기서 바로 고친다.
 * 주차별·월령별 특성은 그 아래 시기 카드에서 그대로 볼 수 있어, 아이콘은 이 설정으로 쓴다.
 */
export default function ChildEditSheet({
  child,
  onClose,
}: {
  child: ChildProfile;
  onClose: () => void;
}) {
  const { updateChild } = useApp();
  const toast = useToast();
  const [form, setForm] = useState(() => formOf(child));
  useSheetLock(onClose);
  useLiveChildSave(child.id, form);
  useTrackOpen('child_edit_open');

  const name = form.nickname.trim() || '우리 아이';

  const save = () => {
    if (!form.birthDate) {
      toast('생년월일을 입력해 주세요');
      return;
    }
    updateChild(child.id, payloadOf(form));
    toast('아이 정보를 저장했어요');
    onClose();
  };

  return (
    <div
      className="overlay"
      onClick={(e) => e.target === e.currentTarget && onClose()}
      role="dialog"
      aria-modal="true"
      aria-label="아이 정보 수정"
    >
      <div className="sheet child-edit-sheet">
        <div className="sheet-handle" />
        <div className="sheet-head">
          <div>
            <p className="eyebrow">아이 정보 수정</p>
            <h2>{name} 정보</h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="닫기">
            <X size={20} />
          </button>
        </div>

        <div className="child-edit-fields">
          <ChildFormFields form={form} setForm={setForm} />
        </div>

        <div className="sticky-actions">
          <button type="button" className="btn btn-primary" onClick={save}>
            <Save size={18} /> 저장
          </button>
        </div>

        <Link to="/settings" className="btn btn-ghost btn-sm child-edit-more">
          <Settings size={15} /> 아이 추가·삭제는 설정에서
        </Link>

        <p className="tiny mt-3 text-center" style={{ color: 'var(--text-weak)' }}>
          바꾼 내용은 바로 저장되고 일정도 새 날짜로 바뀌어요. 이 기기 브라우저에만 저장돼요.
        </p>
      </div>
    </div>
  );
}
