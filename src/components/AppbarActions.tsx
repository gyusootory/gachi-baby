import { Link, useLocation } from 'react-router-dom';
import { Settings, SquareArrowUp } from 'lucide-react';
import { shareApp, shareToastMessage } from '../lib/share';
import { useToast } from '../lib/toast';
import { track } from '../lib/analytics';

/**
 * v10.7.1 — 모든 탭(홈·작명·길일찾기·캘린더) 오른쪽 위 버튼을 하나로 통일한다.
 * 공유하기(보고 있는 탭 첫 화면 링크만) · 설정. 탭마다 다른 버튼·다른 공유 내용을 두지 않는다.
 */
export function AppbarActions() {
  const toast = useToast();
  const { pathname } = useLocation();
  const share = async () => {
    // v10.7.10 — 보고 있는 탭의 첫 화면 링크를 보낸다(홈이면 /home, 작명이면 /naming …)
    const result = await shareApp({ pathname });
    track('share_app', { result, page: pathname });
    const msg = shareToastMessage(result);
    if (msg) toast(msg);
  };
  return (
    <div className="appbar-actions">
      <button type="button" className="icon-btn" aria-label="앱 공유하기" title="앱 공유하기" onClick={share}>
        <SquareArrowUp size={19} strokeWidth={2.2} />
      </button>
      <Link to="/settings" className="icon-btn" aria-label="설정" title="설정">
        <Settings size={20} />
      </Link>
    </div>
  );
}
