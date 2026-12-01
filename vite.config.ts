import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    outDir: 'dist',
    sourcemap: false,
    rollupOptions: {
      // 앱(index.html)과 관리자 화면(admin.html)을 따로 만든다 — 관리자 코드는 앱 번들에 섞이지 않는다
      input: { main: 'index.html', admin: 'admin.html' },
    },
  },
});
