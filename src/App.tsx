import { useEffect } from 'react';
import { BrowserRouter, Navigate, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { CalendarDays, House, Info, ListChecks } from 'lucide-react';
import { AppProvider, useApp } from './lib/store';
import { ToastProvider } from './lib/toast';
import { PAGE_LABEL, track } from './lib/analytics';
import Onboarding from './pages/Onboarding';
import Home from './pages/Home';
import Timeline from './pages/Timeline';
import CalendarPage from './pages/CalendarPage';
import Settings from './pages/Settings';
import About from './pages/About';

function BottomNav() {
  const items = [
    { to: '/home', label: '홈', icon: House },
    { to: '/timeline', label: '타임라인', icon: ListChecks },
    { to: '/calendar', label: '캘린더', icon: CalendarDays },
    { to: '/about', label: '정보', icon: Info },
  ];
  return (
    <nav className="bottom-nav" aria-label="주요 메뉴">
      {items.map(({ to, label, icon: Icon }) => (
        <NavLink key={to} to={to} className="nav-item">
          {({ isActive }) => (
            <>
              <span className={`nav-ico ${isActive ? 'is-on' : ''}`} aria-hidden>
                <Icon size={21} strokeWidth={isActive ? 2.5 : 2.1} />
              </span>
              <span className="nav-label">{label}</span>
            </>
          )}
        </NavLink>
      ))}
    </nav>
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
