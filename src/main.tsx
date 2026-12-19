import React from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import './styles/v3.css';
// 베이비트렌드(baby.ktrend.info) 톤 — 맨 마지막에 덮어쓴다. 이 줄을 지우면 이전 블루 톤으로 돌아간다.
import './styles/babytrend.css';
import App from './App';
import { initAnalytics } from './lib/analytics';
import { installErrorSignals } from './lib/errorSignals';

initAnalytics();
installErrorSignals();

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      /* 오프라인 캐시는 없어도 앱은 동작한다 */
    });
  });
}
