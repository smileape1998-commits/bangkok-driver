import { defineConfig, loadEnv } from 'vite';
/* ที่อยู่เว็บสำหรับ Google กับรูปตอนแชร์: Netlify ใส่ URL ให้เอง หรือกำหนด SITE_URL */
export default defineConfig(({ mode }) => { const e = { ...loadEnv(mode, '.', ''), ...process.env }, url = (e.SITE_URL || e.URL || 'http://localhost:4173').replace(/\/$/, ''); return { build: { target: 'es2020', chunkSizeWarningLimit: 900 }, plugins: [{ name: 'site-url', transformIndexHtml: h => h.replaceAll('%SITE_URL%', url) }] }; });
