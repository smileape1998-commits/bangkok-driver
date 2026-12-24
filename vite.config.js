import { gzipSync } from 'node:zlib';
import { defineConfig, loadEnv } from 'vite';
/* โหลดเร็วบนมือถือ: บีบอัดโมเดล .glb เป็น .gz คู่กัน (อ่านใน src/world/kit3d.js) และให้โหลดโค้ดเกมไปพร้อมกับโมเดล */
const quick = { name: 'quick-load', generateBundle(_, out) { for (const [f, a] of Object.entries(out)) if (f.endsWith('.glb')) this.emitFile({ type: 'asset', fileName: f + '.gz', source: gzipSync(a.source, { level: 9 }) }); },
  transformIndexHtml: { order: 'post', handler: (html, { bundle }) => Object.values(bundle || {}).filter(c => c.facadeModuleId?.endsWith('/src/main.js')).map(c => ({ tag: 'link', attrs: { rel: 'modulepreload', crossorigin: true, href: '/' + c.fileName }, injectTo: 'head' })) } };
/* ที่อยู่เว็บสำหรับ Google กับรูปตอนแชร์: Netlify ใส่ URL ให้เอง หรือกำหนด SITE_URL */
export default defineConfig(({ mode }) => { const e = { ...loadEnv(mode, '.', ''), ...process.env }, url = (e.SITE_URL || e.URL || 'http://localhost:4173').replace(/\/$/, ''); return { build: { target: 'es2020', chunkSizeWarningLimit: 900 }, plugins: [quick, { name: 'site-url', transformIndexHtml: h => h.replaceAll('%SITE_URL%', url) }] }; });
