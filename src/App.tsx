import { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { CalendarDays, House, PenLine, Sparkles } from 'lucide-react';
import { AppProvider, useApp } from './lib/store';
import { ToastProvider } from './lib/toast';
import { PAGE_LABEL, track } from './lib/analytics';
import Onboarding from './pages/Onboarding';
import Home from './pages/Home';
import Timeline from './pages/Timeline';
import CalendarPage from './pages/CalendarPage';
import Settings from './pages/Settings';
import EventShared from './pages/EventShared';
import { applyRouteMeta } from './lib/meta';
import { AppNoticeBanner } from './components/AppNoticeBanner';

// 길일찾기·아기 작명 — 들어갈 때만 내려받는다(홈 첫 화면 용량에 섞이지 않게)
const LuckyDay = lazy(() => import('./pages/LuckyDay'));
const Naming = lazy(() => import('./pages/Naming'));

/** 홈 탭 아래에 묶이는 화면 — 톱니(설정)·예정/놓침/완료·'전체보기'(타임라인)로 들어간다 */
const HOME_GROUP = ['/home', '/settings', '/timeline'];

function ModuleFallback() {
  return (
    <div className="page" style={{ paddingTop: 40 }} role="status" aria-live="polite">
      <div className="skeleton" />
      <div className="skeleton mt-3" style={{ height: 140 }} />
      <p className="tiny mt-3" style={{ textAlign: 'center', color: 'var(--text-weak)' }}>
        불러오는 중이에요
      </p>
    </div>
  );
}

export const NAV_ITEMS = [
  { to: '/home', label: '홈', icon: House },
  { to: '/naming', label: '작명', icon: PenLine },
  { to: '/lucky-day', label: '길일찾기', icon: Sparkles },
  { to: '/calendar', label: '캘린더', icon: CalendarDays },
];

function BottomNav() {
  const { pathname } = useLocation();
  return (
    <nav className="bottom-nav" aria-label="주요 메뉴">
      {NAV_ITEMS.map(({ to, label, icon: Icon }) => {
        // 설정은 '홈' 탭이 켜진 상태로 보인다
        const isActive = pathname === to || (to === '/home' && HOME_GROUP.includes(pathname));
        return (
          <Link key={to} to={to} className="nav-item" aria-current={isActive ? 'page' : undefined}>
            <span className={`nav-ico ${isActive ? 'is-on' : ''}`} aria-hidden>
              <Icon size={21} strokeWidth={isActive ? 2.5 : 2.1} />
            </span>
            <span className="nav-label">{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

/**
 * 길일찾기·작명은 가족 공유 링크(/lucky-day?r=…)·작명 공유 링크로 아이 프로필이 없는 휴대폰에서도 열린다.
 * 저장소를 읽을 때까지만 기다리고, 프로필이 없으면 위에 '시작하기' 안내만 붙인다.
 */
function PublicModule({ children }: { children: React.ReactNode }) {
  const { child, ready } = useApp();
  if (!ready) return <ModuleFallback />;
  return (
    <>
      {!child && (
        <div className="public-start" role="note">
          <span>아이 정보를 넣으면 0~7세 지원금·접종·행정 일정도 챙겨 드려요</span>
          <Link to="/" className="btn btn-secondary btn-sm">
            가치육아 시작하기
          </Link>
        </div>
      )}
      {children}
    </>
  );
}

function RequireChild({ children }: { children: React.ReactNode }) {
  const { child, ready } = useApp();
  if (!ready) {
    return (
      <div className="page" style={{ paddingTop: 40 }}>
        <div className="skeleton" />
        <div className="skeleton mt-3" style={{ height: 64 }} />
        <div className="skeleton mt-3" style={{ height: 140 }} />
      </div>
    );
  }
  if (!child) return <Navigate to="/" replace />;
  return <>{children}</>;
}

function Root() {
  const { child, ready } = useApp();
  if (!ready) {
    return (
      <div className="page" style={{ paddingTop: 60 }}>
        <div className="skeleton" />
      </div>
    );
  }
  if (child) return <Navigate to="/home" replace />;
  return <Onboarding />;
}

function Layout() {
  const location = useLocation();
  const { child, activeChildId } = useApp();
  const hideNav = location.pathname === '/';
  // 화면별 이용 통계 — 알려진 화면 주소만 기록한다
  useEffect(() => {
    if (PAGE_LABEL[location.pathname]) track('page', { page: location.pathname });
    applyRouteMeta(location.pathname);
  }, [location.pathname]);
  return (
    <div className="shell">
      {!hideNav && <AppNoticeBanner pathname={location.pathname} />}
      <Routes>
        <Route path="/" element={<Root />} />
        <Route
          path="/home"
          element={
            <RequireChild>
              <Home key={activeChildId ?? 'none'} />
            </RequireChild>
          }
        />
        <Route
          path="/timeline"
          element={
            <RequireChild>
              <Timeline key={activeChildId ?? 'none'} />
            </RequireChild>
          }
        />
        <Route
          path="/calendar"
          element={
            <RequireChild>
              <CalendarPage key={activeChildId ?? 'none'} />
            </RequireChild>
          }
        />
        <Route
          path="/settings"
          element={
            <RequireChild>
              <Settings />
            </RequireChild>
          }
        />
        {/* 예전 '정보' 화면은 설정 > 기기 정보로 합쳤다 */}
        <Route path="/about" element={<Navigate to="/settings?tab=device" replace />} />
        <Route
          path="/lucky-day"
          element={
            <PublicModule>
              <Suspense fallback={<ModuleFallback />}>
                <LuckyDay key={activeChildId ?? 'none'} />
              </Suspense>
            </PublicModule>
          }
        />
        <Route
          path="/naming"
          element={
            <PublicModule>
              <Suspense fallback={<ModuleFallback />}>
                <Naming key={activeChildId ?? 'none'} />
              </Suspense>
            </PublicModule>
          }
        />
        {/* v10.7.10 일정 공유 링크 — 아이가 있으면 홈에서 그 일정 상세가 열리고, 없으면 설명만 보여 준다 */}
        <Route path="/event/:id" element={<EventShared />} />
        <Route path="*" element={<Navigate to={child ? '/home' : '/'} replace />} />
      </Routes>
      {!hideNav && child && <BottomNav />}
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppProvider>
        <ToastProvider>
          <Layout />
        </ToastProvider>
      </AppProvider>
    </BrowserRouter>
  );
}
