/* ตัวเลขปรับสมดุลทั้งหมดอยู่ที่นี่ หน่วยระยะในเกม 1 หน่วยราว 1 เมตรแบบย่อส่วน */
export const CFG = {
  shiftSec: 600, clock: [14, 22],            // หนึ่งกะยาวกี่วินาที และเวลาในเกมตั้งแต่กี่โมงถึงกี่โมง
  startMoney: 300, rent: 4200, rentEvery: 7,
  speed: { main: 19, soi: 14, fly: 29 },     // ความเร็วสูงสุดตามชนิดถนน
  kmh: 3,                                    // ตัวคูณแปลงเป็น กม./ชม. บนจอ
  km: 0.01,                                  // ตัวคูณแปลงระยะเป็นกิโลเมตรบนจอ
  accel: 9, coast: 3.5, brakeSoft: 9, brakeHard: 26, brakeRamp: 0.7,
  offerSec: 10, offerGap: [3, 6],
  pay: { person: [34, 0.17], food: [30, 0.15] },   // [เริ่มต้น, ต่อระยะ]
  commission: 0.2, fuel: 0.014, toll: 25,    // ส่วนแบ่งแอป, ค่าน้ำมันต่อระยะ, ค่าผ่านทางต่อครั้ง
  pace: 8.5, slack: 14,                      // เวลาที่ให้ = ระยะ / pace + slack
  shopWait: [2, 5],                          // วินาทีรอร้านทำอาหาร
  stopRadius: 6, stopSpeed: 2.5, loadSec: 1,
  rating: { start: 4.5, pull: 0.14, hardBrake: 0.5, crash: 0.8, late: 1.5 },
  fatigue: { perSec: 0.27, restSpot: 11, restAny: 2.5, warn: 55, bad: 85 },
  cars: 26, carsMax: 40, carSpeed: 11
};
