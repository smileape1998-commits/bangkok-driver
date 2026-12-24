/* shader ทั้งเกม สีทำงานใน sRGB ตรงๆ เพื่อให้เบา
   aK: 0 ด้าน, 1 ผนังมีหน้าต่าง, 2 เรืองตอนกลางคืน, 3 ผิวถนน (เปียกได้), 4 สว่างตลอด, 5 สีตัวรถตามคัน, 6 ไฟเบรก, 7 สว่างตามสีคัน */
export const cityV = `
attribute vec3 aC; attribute float aK; attribute vec2 aU;
varying vec3 vC, vW, vN; varying float vK, vZ; varying vec2 vU;
void main() {
  vec4 p = vec4(position, 1.); vec3 n = normal; vC = aC;
  #ifdef USE_INSTANCING
    p = instanceMatrix * p; n = mat3(instanceMatrix) * n;
  #endif
  #ifdef USE_INSTANCING_COLOR
    if (aK > 4.5 && aK < 5.5 || aK > 6.5) vC *= instanceColor.rgb;
  #endif
  p = modelMatrix * p; vN = mat3(modelMatrix) * n; vW = p.xyz; vK = aK; vU = aU;
  p = viewMatrix * p; vZ = -p.z; gl_Position = projectionMatrix * p;
}`;
export const cityF = `
precision highp float;
uniform vec3 uSun, uSky, uGnd, uFog; uniform vec3 uDir; uniform float uNight, uWet, uT, uNear, uFar;
varying vec3 vC, vW, vN; varying float vK, vZ; varying vec2 vU;
#ifdef CUT
uniform vec4 uCut; uniform float uCutZ;
#endif
float h21(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
void main() {
  #ifdef CUT
    if (vZ < uCutZ && vW.y > 1.2) { float d = length((gl_FragCoord.xy - uCut.xy) / uCut.z); float g = fract(dot(floor(gl_FragCoord.xy), vec2(.7548, .5698))); if (d < .75 + g * .35) discard; }
  #endif
  vec3 n = normalize(vN), c = vC; float k = floor(vK + .5), up = n.y * .5 + .5;
  vec3 light = mix(uGnd, uSky, up) + uSun * max(0., dot(n, uDir));
  if (k == 1.) {
    vec2 g = vU / vec2(2.6, 3.), f = fract(g), id = floor(g); float w = step(.2, f.x) * step(f.x, .82) * step(.28, f.y) * step(f.y, .8), r = h21(id + floor(vC.rg * 91.));
    w *= 1. - smoothstep(70., 150., vZ) * .5; vec3 glass = mix(vec3(.36, .47, .6), uFog, .35) * (.8 + .4 * r);
    vec3 lit = mix(vec3(1., .78, .42), vec3(.72, .86, 1.), step(.72, fract(r * 7.))) * (.75 + .35 * r);
    c = mix(c * light, mix(glass * (light * .7 + .2), lit, step(.52, r) * uNight), w);
  } else if (k == 2.) c = mix(c * light, c * 1.12, .35 + .65 * uNight);
  else if (k == 3.) { c *= light * (1. - uWet * .28); float s = sin(vW.x * .31 + 1.7 * sin(vW.z * .13)) * sin(vW.z * .27 + 1.3 * sin(vW.x * .17)); c += uWet * smoothstep(.35, .95, s) * (.05 + .09 * uNight) * mix(uSky * 1.4, vec3(1., .72, .5), uNight); }
  else if (k == 4. || k == 7.) c = c; else if (k == 6.) c *= .55 + .6 * uNight;
  else c *= light;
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
export const rainF = `precision mediump float; varying float vA; void main() { gl_FragColor = vec4(.82, .9, 1., vA * .7); }`;
export const signV = `attribute vec2 aU; varying vec2 vU; varying float vZ; varying vec3 vW; void main() { vU = aU; vW = position; vec4 p = viewMatrix * vec4(position, 1.); vZ = -p.z; gl_Position = projectionMatrix * p; }`;
export const signF = `
precision highp float; uniform sampler2D uMap; uniform float uNight, uNear, uFar, uCutZ; uniform vec3 uFog, uSky; uniform vec4 uCut; varying vec2 vU; varying float vZ; varying vec3 vW;
void main() { if (vZ < uCutZ && length((gl_FragCoord.xy - uCut.xy) / uCut.z) < .95) discard; vec3 c = texture2D(uMap, vU).rgb; c *= mix(uSky + .35, vec3(1.12), uNight); gl_FragColor = vec4(mix(c, uFog, smoothstep(uNear, uFar, vZ)), 1.); }`;
