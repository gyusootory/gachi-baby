import React from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import './styles/v3.css';
import App from './App';
import { initAnalytics } from './lib/analytics';

initAnalytics();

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
