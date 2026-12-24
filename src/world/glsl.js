/* shader ทั้งเกม สีทำงานใน sRGB ตรงๆ เพื่อให้เบา
   aK: 0 ด้าน, 1 ผนังมีหน้าต่าง, 2 เรืองตอนกลางคืน, 3 ผิวถนน (เปียกได้), 4 สว่างตลอด, 5 สีตัวรถตามคัน, 6 ไฟเบรก, 7 สว่างตามสีคัน, 8 สีเงา, 9 สีเงาตามคัน, 10 กระจก, 11 โครเมียม */
export const cityV = `
attribute vec3 aC; attribute float aK; attribute vec2 aU;
#ifdef MAN
attribute vec3 aB; uniform vec4 uMan[36];   // กระดูกคนขี่ (rider.js)
#endif
varying vec3 vC, vW, vN; varying float vK, vZ; varying vec2 vU;
void main() {
  vec4 p = vec4(position, 1.); vec3 n = normal; vC = aC;
  #ifdef MAN
    int i = int(aB.x + .5) * 3, j = int(aB.y + .5) * 3; vec4 a = mix(uMan[i], uMan[j], aB.z), b = mix(uMan[i + 1], uMan[j + 1], aB.z), c = mix(uMan[i + 2], uMan[j + 2], aB.z); p = vec4(dot(a, p), dot(b, p), dot(c, p), 1.); n = vec3(dot(a.xyz, n), dot(b.xyz, n), dot(c.xyz, n));
  #endif
  #ifdef USE_INSTANCING
    p = instanceMatrix * p; n = mat3(instanceMatrix) * n;
  #endif
  #ifdef USE_INSTANCING_COLOR
    if (aK > 4.5 && aK < 5.5 || aK > 6.5 && aK < 7.5 || aK > 8.5 && aK < 9.5) vC *= instanceColor.rgb;
  #endif
  p = modelMatrix * p; vN = mat3(modelMatrix) * n; vW = p.xyz; vK = aK; vU = aU;
  p = viewMatrix * p; vZ = -p.z; gl_Position = projectionMatrix * p;
}`;
/* คน (folk.js): กระดูกและสีของแต่ละคนอยู่ในภาพข้อมูลคนละแถว ข้อละ 3 จุด ต่อด้วยสี 6 ช่อง aT = ช่องสี (0 = สีของตัวเอง) */
export const folkV = `
attribute vec3 aC; attribute float aK, aT; attribute vec4 aJ, aW; uniform highp sampler2D uBody;
#include <batching_pars_vertex>
varying vec3 vC, vW, vN; varying float vK, vZ; varying vec2 vU;
void main() {
  int row = int(getIndirectIndex(gl_DrawID) + .5) / FOLK_SLOTS; vec4 a = vec4(0.), b = a, c = a;
  for (int i = 0; i < 4; i++) { float w = aW[i]; if (w > 0.) { int j = int(aJ[i] + .5) * 3; a += w * texelFetch(uBody, ivec2(j, row), 0); b += w * texelFetch(uBody, ivec2(j + 1, row), 0); c += w * texelFetch(uBody, ivec2(j + 2, row), 0); } }
  vec4 p = vec4(position, 1.); p = vec4(dot(a, p), dot(b, p), dot(c, p), 1.); vN = vec3(dot(a.xyz, normal), dot(b.xyz, normal), dot(c.xyz, normal)); vW = p.xyz; vK = aK; vU = vec2(0.);
  vC = aC * 1.25; if (aT > .5) vC *= texelFetch(uBody, ivec2(FOLK_TINT + int(aT + .5), row), 0).rgb; p = viewMatrix * p; vZ = -p.z; gl_Position = projectionMatrix * p;
}`;
export const cityF = `
precision highp float;
uniform vec3 uSun, uSky, uGnd, uFog, uZen; uniform vec3 uDir; uniform float uNight, uWet, uT, uNear, uFar, uShade; precision highp sampler2DShadow; uniform sampler2DShadow uShadow; uniform sampler2D uNoise; uniform mat4 uSunM;
varying vec3 vC, vW, vN; varying float vK, vZ; varying vec2 vU;
#ifdef CUT
uniform vec4 uCut; uniform float uCutZ;
#endif
float h21(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float n21(vec2 p) { return texture2D(uNoise, p / 256.).r; }
/* สิ่งที่สะท้อนบนผิวเงา: ฟ้า แถวตึก ไฟเมืองตอนกลางคืน และพื้น */
vec3 env(vec3 r) {
  float y = r.y, b = .16 + .09 * sin(r.x * 7. + vW.x * .09) + .07 * sin(r.z * 11. + vW.z * .11); vec3 s = mix(uFog, uZen, smoothstep(0., .7, y)); s = mix(uFog * .5 + uGnd * .16, s, smoothstep(b - .03, b + .03, y));
  s += uNight * vec3(1., .74, .42) * smoothstep(.75, 1., sin(r.x * 23. + vW.x * .3) * sin(r.z * 19. + vW.z * .3)) * smoothstep(.0, .1, y) * (1. - smoothstep(.25, .6, y)) * 1.3; return mix(uGnd * .34, s, smoothstep(-.08, .05, y));
}
/* เงาของเมืองจากดวงอาทิตย์ */
float shade(vec3 n) {
  if (uShade < .02) return 1.; vec3 p = (uSunM * vec4(vW + n * .34, 1.)).xyz; if (max(abs(p.x - .5), abs(p.y - .5)) > .495) return 1.; float s = texture(uShadow, p);
  return mix(1., s, uShade * (1. - smoothstep(.4, .49, max(abs(p.x - .5), abs(p.y - .5)))));
}
void main() {
  #ifdef CUT
    if (vZ < uCutZ && vW.y > CUT) { float d = length((gl_FragCoord.xy - uCut.xy) / uCut.z); float g = fract(dot(floor(gl_FragCoord.xy), vec2(.7548, .5698))); if (d < .75 + g * .35 || vZ < 1.6 + g * 2.) discard; }   // ของที่จ่อหน้ากล้องจางหายไปเลย
  #endif
  vec3 n = normalize(vN), c = vC; float k = floor(vK + .5), up = n.y * .5 + .5;
  float sh = shade(n); vec3 light = mix(uGnd, uSky, up) * mix(.8, 1., sh) + uSun * 1.12 * max(0., dot(n, uDir)) * sh, R = vec3(0.); float fr = 0., near = 1. - smoothstep(50., 80., vZ);
  if (k > 5.5 || k == 1. && near > 0. || k == 3. && uWet > .01) { vec3 V = normalize(cameraPosition - vW); R = reflect(-V, n); fr = pow(1. - max(0., dot(n, V)), 4.); }   // คิดเงาสะท้อนเฉพาะผิวที่ใช้
  if (k == 1.) {
    vec2 g = vU / vec2(2.6, 3.), f = fract(g), id = floor(g); float w = step(.2, f.x) * step(f.x, .82) * step(.28, f.y) * step(f.y, .8), r = h21(id + floor(vC.rg * 255. + .5));
    w *= 1. - smoothstep(70., 150., vZ) * .5; vec3 glass = mix(vec3(.36, .47, .6), uFog, .35) * (.8 + .4 * r);
    vec3 lit = mix(vec3(1., .78, .42), vec3(.72, .86, 1.), step(.72, fract(r * 7.))) * (.75 + .35 * r);
    float rim = step(.16, f.x) * step(f.x, .86) * step(.24, f.y) * step(f.y, .84) - w, sill = step(.93, f.y); c *= 1. - .16 * sill; c = mix(c, c * .55 + .3, rim * .55);   // ขอบชั้นและวงกบ
    c = mix(c * light, mix(glass * (light * .7 + .2) * (.88 + .18 * step(f.x + f.y * .5, .75)), lit, step(.52, r) * uNight), w);
    if (near > 0.) { c += w * near * env(R) * (.1 + .5 * fr) * (1. - uNight * .6); float dirt = n21(vec2(vU.x * .9, vU.y * .22)) * n21(vU * 3.1); c *= 1. - (1. - w) * near * (.09 * smoothstep(.25, .8, dirt) + .03 * h21(floor(vU * 9.)) * (1. - smoothstep(14., 40., vZ))); }   // คราบน้ำฝนกับผิวปูน
    c *= mix(.72, 1., smoothstep(0., 3.4, vW.y));
  } else if (k == 2.) c = mix(c * light, c * 1.12, .35 + .65 * uNight);
  else if (k == 3.) { if (vZ < 70.) { float nr = 1. - smoothstep(10., 34., vZ), gr = texture2D(uNoise, vW.xz * .02).g - .5; gr = mix(gr, (texture2D(uNoise, vW.xz * .066).b - .5) * 1.7, nr * .7) + (n21(vW.xz * .55) - .5) * 1.1; if (nr > 0.) { float ck = abs(n21(vW.xz * .33) + n21(vW.xz * 1.3) * .35 - .68); c *= 1. - .22 * smoothstep(.45, .65, n21(vW.xz * .09)) * nr * (1. - smoothstep(0., .012, ck)); } float pa = sin(vW.x * .07 + 2. * sin(vW.z * .05)) * sin(vW.z * .09); c *= 1. + (gr * .1 + pa * .07) * (1. - smoothstep(20., 70., vZ)); } c *= light * (1. - uWet * .28); if (uWet > .01) { float s = sin(vW.x * .31 + 1.7 * sin(vW.z * .13)) * sin(vW.z * .27 + 1.3 * sin(vW.x * .17)); c += uWet * smoothstep(.35, .95, s) * (.05 + .09 * uNight) * mix(uSky * 1.4, vec3(1., .72, .5), uNight); vec3 rr = R; rr.xz += (n21(vW.xz * 2.4 + uT * .4) - .5) * .12; c = mix(c, env(normalize(rr)), uWet * clamp(fr * 1.1 + .05, 0., .72)); } }
  else if (k == 4. || k == 7.) c = c; else if (k == 6.) c = c * (.55 + .6 * uNight) + env(R) * fr * .5;
  else if (k == 8. || k == 9.) { float sp = pow(max(0., dot(R, uDir)), 90.) * sh; c = c * light * .94 + env(R) * (.07 + .75 * fr) + uSun * sp * 2.6; }
  else if (k == 10.) { c = c * light * .5 + env(R) * (.3 + .7 * fr) + uSun * pow(max(0., dot(R, uDir)), 160.) * sh * 3.; }
  else if (k == 11.) { c *= env(R) * 1.25 + .1 + uSun * pow(max(0., dot(R, uDir)), 40.) * sh * 1.6; }
  else c *= light;
  #ifdef FOLK
    /* คน: ผิวอมแดดนุ่มๆ (12) ผมเป็นวงเงา (13) และขอบตัวรับแสงฟ้า ให้เด่นจากฉาก */
    if (k == 0. || k > 11.5) { vec3 V = normalize(cameraPosition - vW); float d = dot(n, uDir), lit = smoothstep(-.45, 1., d) * mix(.35, 1., sh); light = mix(uGnd, uSky, up) * mix(.86, 1., sh) + uSun * 1.12 * lit; if (k == 12.) light *= mix(vec3(1.1, .94, .9), vec3(1.), smoothstep(-.2, .5, d * sh)); c = vC * light;
      float rim = pow(1. - max(0., dot(n, V)), 3.); c += rim * (.35 + .65 * up) * (uSky * .3 + uFog * .12) * (k == 13. ? .5 : 1.); if (k == 13.) { vec3 s = normalize(cross(n, cross(vec3(0., 1., 0.), n)) + n * .22), h = normalize(uDir + V); float t = dot(s, h); c += (uSun + uSky * .35) * pow(max(0., 1. - t * t), 26.) * .2 * smoothstep(-.3, .4, d) * mix(.4, 1., sh); } }
  #endif
  gl_FragColor = vec4(mix(c, uFog, smoothstep(uNear, uFar, vZ)), 1.);
}`;
/* แผ่นเรืองแสงบนพื้น: แสงไฟถนน ไฟหน้า เงาใต้รถ จุดหมาย */
export const glowV = `
attribute vec3 aC; attribute vec2 aU; varying vec3 vC; varying vec2 vU; varying float vZ;
void main() { vec4 p = vec4(position, 1.); vC = aC; vU = aU;
  #ifdef USE_INSTANCING
    p = instanceMatrix * p;
  #endif
  p = viewMatrix * modelMatrix * p; vZ = -p.z; gl_Position = projectionMatrix * p; }`;
export const glowF = `
precision mediump float; uniform float uAmt; varying vec3 vC; varying vec2 vU; varying float vZ;
void main() { float a = 1. - smoothstep(0., 1., length(vU)); gl_FragColor = vec4(vC, a * a * uAmt * (1. - smoothstep(90., 150., vZ))); }`;
/* เสาแสงและวงที่จุดหมาย */
export const beamF = `
precision mediump float; uniform float uT; uniform vec3 uCol; uniform float uAmt; varying vec2 vU; varying vec3 vC; varying float vZ;
void main() { float a = vU.y < 0. ? step(.72, -vU.y) * (.6 + .4 * sin(uT * 4.)) : pow(1. - vU.y, 2.) * .55; gl_FragColor = vec4(uCol, a * uAmt); }`;
export const rainV = `
attribute vec4 aR; uniform float uT; uniform vec3 uAt; varying float vA;
void main() { float h = 30., y = mod(aR.y - uT * (34. + aR.w * 10.), h); vec3 p = vec3(mod(aR.x - uAt.x, 60.) - 30. + uAt.x, y + position.y * 1.5, mod(aR.z - uAt.z, 60.) - 30. + uAt.z); p.x += position.y * .12; vA = .5 - position.y * .3; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`;
export const rainF = `precision mediump float; varying float vA; uniform float uAmt; void main() { gl_FragColor = vec4(.82, .9, 1., vA * .7 * uAmt); }`;
export const signV = `attribute vec2 aU; varying vec2 vU; varying float vZ; varying vec3 vW; void main() { vU = aU; vW = position; vec4 p = viewMatrix * vec4(position, 1.); vZ = -p.z; gl_Position = projectionMatrix * p; }`;
export const signF = `
precision highp float; uniform sampler2D uMap; uniform float uNight, uNear, uFar, uCutZ; uniform vec3 uFog, uSky; uniform vec4 uCut; varying vec2 vU; varying float vZ; varying vec3 vW;
void main() { if (vZ < uCutZ && (vZ < 3. || length((gl_FragCoord.xy - uCut.xy) / uCut.z) < .95)) discard; vec3 c = texture2D(uMap, vU).rgb; c *= mix(uSky + .35, vec3(1.12), uNight); gl_FragColor = vec4(mix(c, uFog, smoothstep(uNear, uFar, vZ)), 1.); }`;
/* ท้องฟ้า: ไล่สี เมฆ แสงอาทิตย์ ดาว และเงาตึกไกลๆ ที่ขอบฟ้า วาดหลังเมืองจึงเสียแรงเฉพาะส่วนที่เห็นฟ้า */
export const skyV = `uniform mat4 uInv; varying vec3 vD; void main() { vec4 p = uInv * vec4(position.xy, 1., 1.); vD = p.xyz / p.w - cameraPosition; gl_Position = vec4(position.xy, 1., 1.); }`;
export const skyF = `
precision highp float; uniform vec3 uFog, uZen, uDir, uSun; uniform float uNight, uWet, uT; varying vec3 vD;
float h2(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + 1.), f.x), f.y); }
void main() {
  vec3 d = normalize(vD); float y = max(0., d.y); vec3 c = mix(uFog, uZen, smoothstep(0., .6, y) * (1. - uWet * .6));
  float s = max(0., dot(d, uDir)); c += uSun * (pow(s, 260.) * 2.2 + pow(s, 12.) * .35) * (1. - uNight) * (1. - uWet);
  vec2 q = d.xz / (y + .22) * 1.5 + uT * .006; float cl = vn(q) * .6 + vn(q * 2.7) * .3 + vn(q * 6.1) * .1; cl = smoothstep(.55 - uWet * .33, .8, cl) * smoothstep(.02, .2, y);
  c = mix(c, mix(vec3(1., .99, .97), uFog * 1.12, .25 + .7 * uNight + .2 * uWet), cl * (.75 - .45 * uNight));
  c += step(.9975, h2(floor(d.xz / (y + .4) * 130.))) * uNight * smoothstep(.15, .5, y) * (1. - cl) * .8;
  float a = atan(d.z, d.x) * 26., id = floor(a), r = h2(vec2(id, 3.)), top = .018 + .1 * r * r * r + .03 * vn(vec2(a * .11, 1.));
  if (d.y < top && fract(a) < .55 + .45 * h2(vec2(id, 9.))) { c = mix(uFog, uZen, .22 + .12 * r); c += step(.72, h2(vec2(floor(a * 7.), floor(d.y * 210.)))) * uNight * vec3(.35, .28, .16); }
  gl_FragColor = vec4(c, 1.);
}`;
/* น้ำขังในซอย: สะท้อนฟ้า มีริ้วคลื่น ขอบจางเข้าถนน */
export const floodF = `precision highp float; uniform float uT, uAmt; uniform vec3 uFog, uZen; varying vec2 vU; varying vec3 vC; varying float vZ; void main() { float r = sin(vU.y * 60. + uT * 2.2 + 2.6 * sin(vU.x * 3.1 + uT * .5) + 1.7 * sin(vU.y * 13. - uT * .7)), e = smoothstep(1., .72, abs(vU.y) + r * .03) * smoothstep(1., .9, abs(vU.x)); vec3 c = mix(mix(uFog, uZen, .5) * .82, vec3(.34, .31, .25), .3) * (.96 + .07 * r) + smoothstep(.86, 1., r) * smoothstep(.2, .9, sin(vU.x * 7. + vU.y * 21. - uT)) * .14; gl_FragColor = vec4(c, e * uAmt * (1. - smoothstep(120., 200., vZ))); }`;
/* แสงไซเรนบนพื้น สลับแดงน้ำเงิน */
export const siren = `precision mediump float; uniform float uT; varying vec2 vU; void main() { float a = 1. - smoothstep(0., 1., length(vU)); gl_FragColor = vec4(mix(vec3(1., .16, .16), vec3(.2, .36, 1.), step(.5, fract(uT * 2.5))), a * a * .8); }`;
