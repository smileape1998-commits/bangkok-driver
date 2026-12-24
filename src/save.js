/* เก็บความคืบหน้าในเครื่องผู้เล่นเท่านั้น ไม่ส่งข้อมูลออก บันทึกเมื่อจบแต่ละวัน */
import { CFG } from './config.js';
const KEY = 'bangkok-driver', q = new URLSearchParams(location.search);
export const testing = ['day', 'event', 'fast', 'clip', 'hour'].some(k => q.has(k));   // โหมดทดสอบ ไม่ทับเซฟจริง
const fresh = () => ({ v: 1, day: 1, money: CFG.startMoney, rating: CFG.rating.start, fatigue: 0, tank: 100, cond: 100, meal: 90, gear: [], seen: {}, seed: Math.floor(Math.random() * 99999) + 1, days: [], ending: null, how: false, mute: false, useToll: false, view: 'near', finds: [], hints: [], look: {} });
let raw = {}; try { raw = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { /* โหมดส่วนตัว: เล่นได้แต่ไม่จำ */ }
export const save = { ...fresh(), ...(raw.v === 1 ? raw : {}) };
export const keep = () => { if (testing) return; try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* เหมือนข้างบน */ } };
export const restart = () => { const { how, mute, useToll, view, finds, hints, look } = save; Object.assign(save, fresh(), { how, mute, useToll, view, finds, hints, look }); keep(); };
