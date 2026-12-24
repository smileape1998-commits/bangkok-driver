/* โหลดโมเดลจาก Blender ที่ต้องใช้ให้ครบก่อน แล้วค่อยเริ่มเกม ตัวถังแบบอื่นตามมาทีหลัง (loadRest ใน main.js) */
import { loadAll } from './world/kit3d.js';
import { save } from './save.js';
const bar = document.querySelector('#load0 b');   // แถบขอบทางยาวขึ้นตามไบต์ที่ได้รับ
let far = 0; loadAll(save.look?.body, k => { far = Math.max(far, k); if (bar) bar.style.width = 26 + 234 * far + 'px'; }).then(() => import('./main.js')).then(() => document.getElementById('load0')?.remove()).catch(e => { console.error(e); window.loadFail?.(); });
