/* เก็บความคืบหน้าในเครื่องผู้เล่นเท่านั้น ไม่ส่งข้อมูลออก บันทึกเมื่อจบแต่ละวัน */
import { CFG } from './config.js';
import * as Story from './game/story.js';
const KEY = 'bangkok-driver', q = new URLSearchParams(location.search);
export const testing = ['day', 'event', 'fast', 'clip', 'hour', 'story'].some(k => q.has(k));   // โหมดทดสอบ ไม่ทับเซฟจริง
const fresh = () => ({ v: 1, day: 1, money: CFG.startMoney, rating: CFG.rating.start, fatigue: 0, tank: 100, cond: 100, meal: 90, gear: [], seen: {}, seed: Math.floor(Math.random() * 99999) + 1, days: [], ending: null, how: false, mute: false, useToll: false, view: 'near', finds: [], hints: [], look: {}, story: Story.fresh() });
let raw = {}; try { raw = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { /* โหมดส่วนตัว: เล่นได้แต่ไม่จำ */ }
export const save = { ...fresh(), ...(raw.v === 1 ? raw : {}) }; save.story = Story.copy(save.story);
export const keep = () => { if (testing) return; try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* เหมือนข้างบน */ } };
/* keepStory: ห้องหลุดแล้วเริ่มสัปดาห์ใหม่ เรื่องที่ค้างไว้เล่นต่อได้เลย ไม่ต้องรอให้ถึงวัน */
export const restart = keepStory => { const { how, mute, useToll, view, finds, hints, look, story } = save; Object.assign(save, fresh(), { how, mute, useToll, view, finds, hints, look }, keepStory ? { story: { ...story, late: true } } : {}); keep(); };
