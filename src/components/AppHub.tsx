import { Link } from 'react-router-dom';
import { BookOpen, CalendarCheck2, PenLine, Sparkles } from 'lucide-react';

/**
 * 가치 패밀리 앱 허브 — 홈 히어로 아래 4열 앱 아이콘 런처.
 * 가치육아(지금 화면)가 메인이고, 나머지는 같은 톤앤매너로 묶인 형제 앱이다.
 * 기존 기능 아이콘·3D 캐릭터는 그대로 두고 이 런처만 새로 얹는다.
 * 모든 타일은 앱 안 화면(내부 주소)으로 이동한다.
 */
type HubApp = {
  key: 'baby' | 'taekil' | 'naming' | 'guide';
  name: string;
  icon: typeof CalendarCheck2;
  to: string;
};

export const HUB_APPS: HubApp[] = [
  { key: 'baby', name: '일정·지원금', icon: CalendarCheck2, to: '/timeline' },
  { key: 'taekil', name: '길일찾기', icon: Sparkles, to: '/lucky-day' },
  { key: 'naming', name: '아기 작명', icon: PenLine, to: '/naming' },
  { key: 'guide', name: '육아 가이드', icon: BookOpen, to: '/guide' },
];

export default function AppHub() {
  return (
    <nav className="app-hub" aria-label="가치 패밀리 앱">
      <p className="app-hub-title">가치 패밀리</p>
      <div className="app-hub-grid">
        {HUB_APPS.map(({ key, name, icon: Icon, to }) => (
          <Link key={key} className="app-icon" data-app={key} to={to} aria-label={name}>
            <span className="app-icon-tile" aria-hidden>
              <Icon size={23} strokeWidth={2.1} />
            </span>
            <span className="app-icon-name">{name}</span>
          </Link>
        ))}
      </div>
    </nav>
  );
}
