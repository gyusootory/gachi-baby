import { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { BookOpen, CalendarDays, House, Info, ListChecks, PenLine, Sparkles } from 'lucide-react';
import { AppProvider, useApp } from './lib/store';
import { ToastProvider } from './lib/toast';
import { PAGE_LABEL, track } from './lib/analytics';
import Onboarding from './pages/Onboarding';
import Home from './pages/Home';
import Timeline from './pages/Timeline';
import CalendarPage from './pages/CalendarPage';
import Settings from './pages/Settings';
import About from './pages/About';

// 길일찾기·아기 작명·육아 가이드 — 들어갈 때만 내려받는다(홈 첫 화면 용량에 섞이지 않게)
const LuckyDay = lazy(() => import('./pages/LuckyDay'));
const Naming = lazy(() => import('./pages/Naming'));
const Guide = lazy(() => import('./pages/Guide'));

/** 홈 탭 아래에 묶이는 화면 — 홈 오른쪽 위 톱니로 들어가는 설정 */
const HOME_GROUP = ['/home', '/settings'];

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
  { to: '/timeline', label: '타임라인', icon: ListChecks },
  { to: '/calendar', label: '캘린더', icon: CalendarDays },
  { to: '/lucky-day', label: '길일', icon: Sparkles },
  { to: '/naming', label: '작명', icon: PenLine },
  { to: '/guide', label: '가이드', icon: BookOpen },
  { to: '/about', label: '정보', icon: Info },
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
 * 길일찾기·작명은 가족 공유 링크(/lucky-day?r=…)·투표 링크로 아이 프로필이 없는 휴대폰에서도 열린다.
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
  }, [location.pathname]);
  return (
    <div className="shell">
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
        <Route
          path="/about"
          element={
            <RequireChild>
              <About />
            </RequireChild>
          }
        />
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
        <Route
          path="/guide"
          element={
            <RequireChild>
              <Suspense fallback={<ModuleFallback />}>
                <Guide key={activeChildId ?? 'none'} />
              </Suspense>
            </RequireChild>
          }
        />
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
