// The front-page globe: a painted sphere in raw WebGL with no library, in the style of the old flat map.
// All map data is baked by tools/build_globe_map.py: real land cover and heights in the colours of an old school atlas,
// hand-shaded relief (sharper tiles load as you zoom), inked coasts, rivers, borders and place names.
// createGlobe() resolves to null when WebGL or the base map is missing, and the page then uses the flat map.

const D0 = 3.2;            // camera distance at zoom 1, in globe radii
const REF_PPR = 420;       // pixels per radian of the whole-world view on a laptop
const MIN_ZOOM = 1;
const MAX_ZOOM = 12;
const FILL = 0.47;         // globe radius as a share of the shorter side of the view
const START_LAT = 24;      // every load opens on this view, over the Atlantic
const START_LON = -24;
const DRIFT_DEG = 16;      // on first show it drifts this far and settles, so the view is the same however long it's watched
const DRIFT_S = 12;
const DRAG_PX = 6;         // a press that moves less than this is a click
const DEG = Math.PI / 180;

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const wrapLon = (l) => ((l + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;

// ---------- paint ----------

// Two channels of soft noise that tile, used only as the fine tooth of the paper. Made here, so it costs no download.
function makeNoise(size) {
  let seed = 11;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const out = new Uint8Array(size * size * 4);
  const fields = [new Float32Array(size * size), new Float32Array(size * size)];
  for (const field of fields) {
    let weight = 0.5;
    for (const period of [4, 8, 16, 32, 64]) {
      const lattice = new Float32Array(period * period);
      for (let i = 0; i < lattice.length; i++) lattice[i] = rand();
      for (let y = 0; y < size; y++) {
        const fy = (y / size) * period;
        const y0 = Math.floor(fy);
        const ty = fy - y0;
        const sy = ty * ty * (3 - 2 * ty);
        for (let x = 0; x < size; x++) {
          const fx = (x / size) * period;
          const x0 = Math.floor(fx);
          const tx = fx - x0;
          const sx = tx * tx * (3 - 2 * tx);
          const at = (i, j) => lattice[(j % period) * period + (i % period)];
          const top = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * sx;
          const low = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * sx;
          field[y * size + x] += (top + (low - top) * sy) * weight;
        }
      }
      weight *= 0.5;
    }
  }
  for (let i = 0; i < size * size; i++) {
    out[i * 4] = clamp(fields[0][i] / 0.97, 0, 1) * 255;
    out[i * 4 + 1] = clamp(fields[1][i] / 0.97, 0, 1) * 255;
    out[i * 4 + 3] = 255;
  }
  return out;
}

const SKY_VS = `
attribute vec2 aXY;
void main() { gl_Position = vec4(aXY, 0.0, 1.0); }`;

// Colours and the order of layers follow the flat map: sea wash, fine lines, coast halo, land wash, dusky strokes, warm light.
const SKY_FS = `
#extension GL_OES_standard_derivatives : enable
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform mat3 uRot; uniform float uD; uniform float uF; uniform vec2 uCentre; uniform float uPx; uniform float uFine;
uniform sampler2D uLand; uniform sampler2D uNoise; uniform sampler2D uRelief; uniform sampler2D uTint;
uniform sampler2D uDetail; uniform sampler2D uTileMask;
uniform vec4 uWin; uniform float uDetailAmt; uniform float uRelC; uniform float uInk;
const float PI = 3.14159265;
float grain(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float gridLine(float a, float g, float fw, float scale) {
  float d = abs(fract(a / g + 0.5) - 0.5) * g * scale;
  return 1.0 - smoothstep(0.0, fw, d);
}
void main() {
  vec2 p = gl_FragCoord.xy / uPx - uCentre;
  float r = length(p);
  float Rs = uF / sqrt(uD * uD - 1.0);
  vec3 d = normalize(vec3(p, -uF));
  float b = uD * d.z;
  float disc = b * b - (uD * uD - 1.0);
  float n = grain(gl_FragCoord.xy);
  // Thin air round the globe: blue, warming toward the low sun at the lower right.
  float outer = max(r - Rs, 0.0);
  float warm = 0.5 + 0.5 * dot(p / max(r, 1.0), vec2(0.62, -0.78));
  float glow = exp(-outer / (Rs * 0.085));
  vec3 air = mix(vec3(0.30, 0.56, 0.98), vec3(1.0, 0.71, 0.36), warm * warm * 0.8);
  float airA = glow * (0.34 + 0.2 * warm) + (n - 0.5) * 0.012 * glow;
  vec4 col = vec4(air * airA, airA);
  if (disc > 0.0) {
    float t = -b - sqrt(disc);
    vec3 v = vec3(0.0, 0.0, uD) + d * t;
    vec3 w = vec3(dot(uRot[0], v), dot(uRot[1], v), dot(uRot[2], v));
    float lit = clamp(dot(v, vec3(-0.42, 0.52, 0.74)), -1.0, 1.0);
    float face = (v.z * uD - 1.0) / sqrt(uD * uD - 2.0 * uD * v.z + 1.0);
    float lat = asin(clamp(w.y, -1.0, 1.0));
    float lon = atan(w.x, w.z);

    // Two longitudes that break at different places; use whichever is smooth here, so no seam shows at the date line.
    float u1 = lon / (2.0 * PI);
    float u2 = fract(u1);
    float u = fwidth(u1) <= fwidth(u2) + 1e-6 ? u1 : u2;
    float vv = 0.5 - lat / PI;

    vec2 mapUv = vec2(u + 0.5, vv); // the map's left edge is 180 degrees west
    vec4 n4 = texture2D(uNoise, vec2(u * 211.0, vv * 337.0));
    vec4 n5 = texture2D(uNoise, vec2(u * 907.0, vv * 1511.0));

    // Distance to the coast in degrees, land positive, with the slightest wobble of a hand.
    float coast = (texture2D(uLand, mapUv).r * 255.0 - 128.0) / 127.5 * 3.0;
    coast += (n4.g - 0.5) * 0.05 + (n5.g - 0.5) * 0.012 * uFine;
    float fw = max(fwidth(coast), 1e-4);
    float land = smoothstep(-fw * 0.75, fw * 0.75, coast);

    // Sea.
    vec3 sea = mix(vec3(0.008, 0.125, 0.40), vec3(0.03, 0.27, 0.68), smoothstep(-0.25, 0.98, lit));
    sea += vec3(0.16, 0.30, 0.52) * pow(max(lit, 0.0), 6.0) * 0.40;
    float fade = smoothstep(0.03, 0.28, face);
    float fl = fwidth(lat) * 1.3;
    float cl = cos(lat);
    float g = max(gridLine(lat, 15.0 * PI / 180.0, fl, 1.0),
                  gridLine(lon, 15.0 * PI / 180.0, fl, cl) * smoothstep(0.17, 0.34, cl)) * 0.13;
    if (uFine > 0.0) {
      g = max(g, max(gridLine(lat, 5.0 * PI / 180.0, fl, 1.0),
                     gridLine(lon, 5.0 * PI / 180.0, fl, cl) * smoothstep(0.17, 0.34, cl)) * 0.07 * uFine);
    }
    sea = mix(sea, vec3(0.81, 0.88, 1.0), g * fade);
    // The old map's blue halo along the shore, and the fine water lines of a printed chart.
    float off = max(-coast, 0.0);
    float halo = exp(-off / 0.55);
    sea = mix(sea, vec3(0.353, 0.608, 0.941), halo * 0.34);
    float ringGap = 0.42;
    float ringPx = ringGap / fw;
    float ring = (1.0 - smoothstep(0.0, fw * 1.1, abs(fract(off / ringGap) - 0.5) * ringGap));
    float ringFade = smoothstep(4.0, 9.0, ringPx) * (1.0 - smoothstep(0.0, ringGap * 3.0, off)) * step(0.0001, off);
    sea = mix(sea, vec3(0.81, 0.88, 1.0), ring * ringFade * 0.20);

    // Land: real land cover and heights in atlas colours, under hand-shaded relief. Sharper relief tiles take over when zoomed in.
    float rel = texture2D(uRelief, mapUv).r;
    if (uDetailAmt > 0.0) {
      float dx = fract((lon - uWin.x) / (2.0 * PI)) * 2.0 * PI / uWin.z;
      float dy = (uWin.y - lat) / uWin.w;
      if (dx < 1.0 && dy >= 0.0 && dy < 1.0) {
        float m = texture2D(uTileMask, vec2(dx, dy)).r * uDetailAmt;
        if (m > 0.0) rel = mix(rel, texture2D(uDetail, vec2(dx, dy)).r, m);
      }
    }
    vec3 paint = texture2D(uTint, mapUv).rgb * pow(max(rel / 0.804, 0.05), uRelC);
    paint = mix(paint * vec3(1.03, 1.0, 0.93), paint, smoothstep(0.72, 0.9, min(paint.r, min(paint.g, paint.b)))); // old varnish, but snow stays white
    paint *= 0.985 + (n4.r - 0.5) * 0.05 + (n5.r - 0.5) * 0.07 * uFine; // the tooth of the paper
    paint = mix(paint, paint * vec3(0.88, 0.84, 0.78), 1.0 - smoothstep(0.0, 0.32, coast)); // pigment pools at the edge
    paint *= 0.74 + 0.30 * clamp(lit * 0.5 + 0.5, 0.0, 1.0);

    vec3 c = mix(sea, paint, land);
    // Inked coastline.
    float ink = 1.0 - smoothstep(fw * 0.7, fw * 1.5, abs(coast));
    c = mix(c, vec3(0.17, 0.11, 0.13), ink * uInk * smoothstep(0.02, 0.2, face));

    float rim = pow(clamp(1.0 - v.z, 0.0, 1.0), 2.4);
    c += vec3(0.33, 0.55, 0.95) * rim * 0.24;
    c += (n - 0.5) * 0.020;                       // paper tooth, and it hides banding
    float edge = clamp(Rs - r, 0.0, 1.0);
    // The old map's faint amber outline.
    c = mix(c, vec3(1.0, 0.71, 0.28), (1.0 - smoothstep(0.0, 2.2, Rs - r)) * 0.20);
    col = mix(col, vec4(c, 1.0), edge);
  }
  gl_FragColor = col;
}`;

// Rivers and borders: each segment is a thin quad, widened on screen, so lines stay crisp at any zoom.
const LINE_VS = `
attribute vec3 aA; attribute vec3 aB; attribute vec2 aSE; attribute float aLen;
uniform mat3 uRot; uniform float uD; uniform float uF; uniform vec2 uView; uniform vec2 uCentre; uniform float uWidth; uniform float uDashK;
varying float vAcross; varying float vFace; varying float vWidth; varying float vDash;
void main() {
  vWidth = uWidth;
  vDash = aLen * uDashK;
  vec3 a = uRot * aA;
  vec3 b = uRot * aB;
  vec3 v = aSE.y > 0.5 ? b : a;
  vFace = (v.z * uD - 1.0) / sqrt(uD * uD - 2.0 * uD * v.z + 1.0);
  if (min(a.z, b.z) * uD < 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vAcross = 0.0; return; }
  vec2 pa = uF * a.xy / (uD - a.z);
  vec2 pb = uF * b.xy / (uD - b.z);
  vec2 d = pb - pa;
  float len = length(d);
  vec2 n = len > 1e-4 ? vec2(-d.y, d.x) / len : vec2(0.0, 1.0);
  float half_ = uWidth * 0.5 + 0.8;
  vec2 p = (aSE.y > 0.5 ? pb : pa) + n * aSE.x * half_ + uCentre;
  vAcross = aSE.x * half_;
  gl_Position = vec4(p / uView * 2.0 - 1.0, 0.0, 1.0);
}`;

const LINE_FS = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec4 uColor; uniform float uDashOn;
varying float vAcross; varying float vFace; varying float vWidth; varying float vDash;
void main() {
  float a = 1.0 - smoothstep(vWidth * 0.5 - 0.5, vWidth * 0.5 + 0.5, abs(vAcross));
  a *= 1.0 - uDashOn * smoothstep(0.27, 0.35, abs(fract(vDash) - 0.5)); // a dash, then a gap
  a *= uColor.a * smoothstep(0.02, 0.2, vFace);
  gl_FragColor = vec4(uColor.rgb * a, a);
}`;

const LEN_UNIT = 0.0002; // radians per step of the distance along a line
const DASH_PX = 10;     // a dash and its gap, roughly; it snaps to whole doublings so dashes hold still while zooming

function decodeLines(bytes) {
  const view = new DataView(bytes);
  let pos = 0;
  const groups = [];
  let total = 0;
  const start = [];
  for (let g = 0; g < 3; g++) {
    const lines = view.getUint32(pos, true);
    pos += 4;
    let segs = 0;
    start.push(pos);
    for (let i = 0; i < lines; i++) {
      const n = view.getUint16(pos, true);
      pos += 2 + n * 4;
      segs += n - 1;
    }
    groups.push({ lines, segs });
    total += segs;
  }
  // 6 corners a segment, 20 bytes a corner: A, B, side, end, distance along the line.
  const out = new ArrayBuffer(total * 6 * 20);
  const s16 = new Int16Array(out);
  const u16 = new Uint16Array(out);
  const s8 = new Int8Array(out);
  const corners = [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]];
  const vec = (lonI, latI) => {
    const lon = (lonI / 32767) * Math.PI;
    const lat = (latI / 32767) * (Math.PI / 2);
    const c = Math.cos(lat);
    return [c * Math.sin(lon) * 32767, Math.sin(lat) * 32767, c * Math.cos(lon) * 32767];
  };
  let at = 0;
  for (let g = 0; g < 3; g++) {
    pos = start[g];
    for (let i = 0; i < groups[g].lines; i++) {
      const n = view.getUint16(pos, true);
      pos += 2;
      let prev = vec(view.getInt16(pos, true), view.getInt16(pos + 2, true));
      pos += 4;
      let along = 0;
      for (let k = 1; k < n; k++) {
        const cur = vec(view.getInt16(pos, true), view.getInt16(pos + 2, true));
        pos += 4;
        const next = along + Math.hypot(cur[0] - prev[0], cur[1] - prev[1], cur[2] - prev[2]) / 32767 / LEN_UNIT;
        for (const [side, end] of corners) {
          const w = at * 10;
          s16[w] = prev[0]; s16[w + 1] = prev[1]; s16[w + 2] = prev[2];
          s16[w + 4] = cur[0]; s16[w + 5] = cur[1]; s16[w + 6] = cur[2];
          s8[at * 20 + 16] = side; s8[at * 20 + 17] = end;
          u16[w + 9] = (end ? next : along) % 65536;
          at++;
        }
        along = next;
        prev = cur;
      }
    }
  }
  return { data: out, borders: groups[0].segs * 6, rivers: groups[1].segs * 6, dashed: groups[2].segs * 6 };
}

function program(gl, vs, fs) {
  const make = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s) || 'shader');
    return s;
  };
  const p = gl.createProgram();
  gl.attachShader(p, make(gl.VERTEX_SHADER, vs));
  gl.attachShader(p, make(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p) || 'link');
  const u = {};
  const count = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < count; i++) {
    const name = gl.getActiveUniform(p, i).name;
    u[name] = gl.getUniformLocation(p, name);
  }
  return { p, u };
}

// ---------- the globe ----------

// Where a click lands on the globe in its starting position, before the globe has loaded. x, y are within a wrap of w by h.
// Null off the edge. Uses the same camera as the globe at zoom 1, so it matches the plain sphere shown while loading.
export function startGlobePoint(x, y, w, h) {
  const F = Math.min(w, h) * FILL * Math.sqrt(D0 * D0 - 1);
  const dx = x - w / 2, dy = h / 2 - y;
  const len = Math.hypot(dx, dy, F);
  const ux = dx / len, uy = dy / len, uz = -F / len;
  const b = D0 * uz;
  const disc = b * b - (D0 * D0 - 1);
  if (disc < 0) return null;
  const t = -b - Math.sqrt(disc);
  const vx = ux * t, vy = uy * t, vz = D0 + uz * t;
  const cl = Math.cos(START_LON * DEG), sl = Math.sin(START_LON * DEG), cp = Math.cos(START_LAT * DEG), sp = Math.sin(START_LAT * DEG);
  const wx = cl * vx - sp * sl * vy + cp * sl * vz;
  const wy = cp * vy + sp * vz;
  const wz = -sl * vx - sp * cl * vy + cp * cl * vz;
  return { lat: Math.asin(clamp(wy, -1, 1)) / DEG, lon: Math.atan2(wx, wz) / DEG };
}

export async function createGlobe({ wrap, cities, startLat = START_LAT, startLon = START_LON, onPickCity, onPickPoint, onLost, dataPath = './data/' }) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const canvas = document.createElement('canvas');
  canvas.className = 'globe-canvas';
  const attrs = { alpha: true, antialias: false, premultipliedAlpha: true, depth: false, stencil: false, powerPreference: 'default', failIfMajorPerformanceCaveat: true };
  const gl = canvas.getContext('webgl', attrs);
  if (!gl) return null;

  // Smooth edges and the seam fix both need this; it is nearly universal, and without it the flat map is the better page.
  if (!gl.getExtension('OES_standard_derivatives')) return null;
  let skyProg, lineProg;
  try {
    skyProg = program(gl, SKY_VS, SKY_FS);
    lineProg = program(gl, LINE_VS, LINE_FS);
  } catch {
    return null;
  }

  // Units: 0 land, 1 noise, 2 relief, 3 tint, 4 relief tiles, 5 which tiles are loaded.
  function texture(unit, repeat) {
    const tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    return tex;
  }
  const empty = (unit, filter) => {
    const tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, 1, 1, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, new Uint8Array([0]));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return tex;
  };
  const loadImage = async (name) => {
    const img = new Image();
    img.src = `${dataPath}${name}`;
    await img.decode();
    return img;
  };
  const upload = (unit, img, format) => {
    texture(unit, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, format, format, gl.UNSIGNED_BYTE, img);
    gl.generateMipmap(gl.TEXTURE_2D);
  };

  // ---- sharper relief: a 3 x 3 window of 45 degree tiles round the middle of the view ----
  const TILE_PX = 1350;
  const detail = { tex: null, mask: null, win: null, have: new Set(), cache: new Map(), loading: new Set(), queue: [], tiles: new Set(), ok: gl.getParameter(gl.MAX_TEXTURE_SIZE) >= 3 * TILE_PX };
  function setMask(i, j, value) {
    gl.activeTexture(gl.TEXTURE5);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, i, j, 1, 1, gl.LUMINANCE, gl.UNSIGNED_BYTE, new Uint8Array([value]));
  }
  function updateDetail() {
    if (!detail.ok || !detail.tiles.size) return;
    if (!detail.tex) {
      detail.tex = gl.createTexture();
      gl.activeTexture(gl.TEXTURE4);
      gl.bindTexture(gl.TEXTURE_2D, detail.tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, 3 * TILE_PX, 3 * TILE_PX, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      detail.mask = gl.createTexture();
      gl.activeTexture(gl.TEXTURE5);
      gl.bindTexture(gl.TEXTURE_2D, detail.mask);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, 3, 3, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, new Uint8Array(9));
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    }
    const tx = clamp(Math.floor(((wrapLon(cam.lon) / DEG + 180) % 360) / 45), 0, 7);
    const ty = clamp(Math.floor((90 - cam.lat / DEG) / 45), 0, 3);
    const wx = (tx + 7) % 8;
    const wy = clamp(ty - 1, 0, 1);
    if (!detail.win || detail.win.x !== wx || detail.win.y !== wy) {
      detail.win = { x: wx, y: wy };
      detail.have.clear();
      detail.queue.length = 0;
      gl.activeTexture(gl.TEXTURE5);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 3, 3, gl.LUMINANCE, gl.UNSIGNED_BYTE, new Uint8Array(9));
    }
    // Nearest tiles first.
    const order = [[1, 1], [0, 1], [2, 1], [1, 0], [1, 2], [0, 0], [2, 0], [0, 2], [2, 2]];
    let uploaded = false;
    for (const [i, j] of order) {
      const x = (wx + i) % 8;
      const y = wy + j;
      const key = `${x}_${y}`;
      if (!detail.tiles.has(key) || detail.have.has(key)) continue;
      const img = detail.cache.get(key);
      if (img) {
        if (uploaded) { dirty = true; continue; } // one upload a frame keeps it smooth
        gl.activeTexture(gl.TEXTURE4);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, i * TILE_PX, j * TILE_PX, gl.LUMINANCE, gl.UNSIGNED_BYTE, img);
        setMask(i, j, 255);
        detail.have.add(key);
        uploaded = true;
        dirty = true;
      } else if (!detail.loading.has(key)) {
        detail.loading.add(key);
        loadImage(`globe-tiles/r_${key}.webp`).then((loaded) => {
          detail.cache.set(key, loaded);
          if (detail.cache.size > 18) detail.cache.delete(detail.cache.keys().next().value);
          dirty = true;
          wake();
        }).catch(() => {}).finally(() => detail.loading.delete(key));
      }
    }
  }

  // ---- camera ----
  const cam = { lat: startLat * DEG, lon: startLon * DEG, zoom: 1, targetZoom: 1 };
  let w = 0, h = 0, R = 1, F = 1, D = D0, dpr = 1;
  let cx = 0, cy = 0, safeTop = 0, safeBottom = 0, scrim = -1; // the globe sits in the wrap; the canvas fills the whole first screen
  let topLimit = 0, bottomLimit = 0; // where names and marks may go
  let wordBoxes = [];                // the page's own words over the canvas, which names and marks keep off
  let maxDpr = Math.min(window.devicePixelRatio || 1, 2);
  const rot = new Float32Array(9);
  const ppr = () => F / (D - 1);       // pixels per radian at the middle of the globe
  function updateCamera() {
    D = 1 + (D0 - 1) / cam.zoom;
    F = R * Math.sqrt(D0 * D0 - 1);
    const cl = Math.cos(cam.lon), sl = Math.sin(cam.lon), cp = Math.cos(cam.lat), sp = Math.sin(cam.lat);
    // rows: [cl, 0, -sl], [-sp sl, cp, -sp cl], [cp sl, sp, cp cl]. GL wants columns.
    rot[0] = cl; rot[1] = -sp * sl; rot[2] = cp * sl;
    rot[3] = 0; rot[4] = cp; rot[5] = sp;
    rot[6] = -sl; rot[7] = -sp * cl; rot[8] = cp * cl;
  }
  function project(latRad, lonRad) {
    const c = Math.cos(latRad);
    const x = c * Math.sin(lonRad), y = Math.sin(latRad), z = c * Math.cos(lonRad);
    const vx = rot[0] * x + rot[3] * y + rot[6] * z;
    const vy = rot[1] * x + rot[4] * y + rot[7] * z;
    const vz = rot[2] * x + rot[5] * y + rot[8] * z;
    const ww = D - vz;
    return {
      x: cx + (F * vx) / ww,
      y: cy - (F * vy) / ww,
      face: (vz * D - 1) / Math.sqrt(D * D - 2 * D * vz + 1),
    };
  }
  // Canvas pixels to a point on the sphere, as view-space z plus lat/lon. Null off the edge.
  function unproject(px, py) {
    const dx = px - cx, dy = cy - py;
    const len = Math.hypot(dx, dy, F);
    const ux = dx / len, uy = dy / len, uz = -F / len;
    const b = D * uz;
    const disc = b * b - (D * D - 1);
    if (disc < 0) return null;
    const t = -b - Math.sqrt(disc);
    const vx = ux * t, vy = uy * t, vz = D + uz * t;
    const x = rot[0] * vx + rot[1] * vy + rot[2] * vz;
    const y = rot[3] * vx + rot[4] * vy + rot[5] * vz;
    const z = rot[6] * vx + rot[7] * vy + rot[8] * vz;
    return { lat: Math.asin(clamp(y, -1, 1)), lon: Math.atan2(x, z), vz };
  }

  // ---- marks in the page, so they stay real buttons ----
  const host = wrap.closest('.first-screen') || wrap;
  const stage = document.createElement('div');
  stage.className = 'globe-stage';
  const marks = document.createElement('div');
  marks.className = 'globe-marks';
  stage.append(canvas, marks);
  const cityMarks = cities.map((city) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'gc-city';
    b.setAttribute('aria-label', `${city.name}, ${city.country}`);
    const dot = document.createElement('span');
    dot.className = 'gc-dot';
    const name = document.createElement('span');
    name.className = 'gc-name';
    name.textContent = city.name;
    b.append(dot, name);
    // Mouse and touch are handled on release on the wrap; this one is for the keyboard.
    b.addEventListener('click', (e) => { if (e.detail === 0) onPickCity(city); });
    marks.append(b);
    return { city, el: b, lat: city.lat * DEG, lon: city.lon * DEG, x: 0, y: 0, face: -1, shown: false, left: false, nameW: city.name.length * 6.9 + 16 };
  });
  // Place names. pointer-events are off for all of them, so they never catch a click.
  const labelLayer = document.createElement('div');
  labelLayer.className = 'globe-labels';
  marks.prepend(labelLayer);
  // kind: 0 country, 1 ocean, 2 sea, 3 range, 4 desert or plateau, 5 lake, 6 river.
  // charW: rough width of one letter in px. A name shows when it is no wider than the feature's width times fit.
  const KIND = [
    { cls: 'gl-country', charW: 8.6, h: 15, fit: 1.25 },
    { cls: 'gl-ocean', charW: 10.8, h: 22, fit: 3 },
    { cls: 'gl-sea', charW: 6.5, h: 17, fit: 1 },
    { cls: 'gl-range', charW: 6.4, h: 16, fit: 0.9 },
    { cls: 'gl-desert', charW: 6.6, h: 16, fit: 0.8 },
    { cls: 'gl-lake', charW: 5.9, h: 14, fit: 3 },
    { cls: 'gl-river', charW: 5.6, h: 14, fit: 2 },
  ];
  const PRIORITY = [0, 1, 4, 2, 3, 5, 6]; // by kind: countries first, then oceans, ranges, deserts, seas, lakes, rivers
  let mapLabels = [];
  function setLabels(list) {
    mapLabels = list.map(([kind, name, lat, lon, size, zmin]) => ({
      kind, name, lat: lat * DEG, lon: lon * DEG, size, zmin, w: name.length * KIND[kind].charW + 6, h: KIND[kind].h, el: null, shown: false, x: 0, y: 0,
    }));
  }
  // A small copy of the coast map, so a water name can tell when it would sit on land.
  let landBytes = null;
  const LAND_W = 1024, LAND_H = 512;
  function keepLandBytes(img) {
    try {
      const c = document.createElement('canvas');
      c.width = LAND_W; c.height = LAND_H;
      const g2 = c.getContext('2d', { willReadFrequently: true });
      g2.drawImage(img, 0, 0, LAND_W, LAND_H);
      const rgba = g2.getImageData(0, 0, LAND_W, LAND_H).data;
      landBytes = new Uint8Array(LAND_W * LAND_H);
      for (let i = 0; i < landBytes.length; i++) landBytes[i] = rgba[i * 4];
    } catch { landBytes = null; }
  }
  function allWater(l) {
    if (!landBytes) return true;
    for (let k = -2; k <= 2; k++) {
      const hit = unproject(l.x + (k / 2) * (l.w / 2), l.y);
      if (!hit) return false;
      const x = Math.floor(((wrapLon(hit.lon) + Math.PI) / (2 * Math.PI)) * LAND_W) % LAND_W;
      const y = clamp(Math.floor((0.5 - hit.lat / Math.PI) * LAND_H), 0, LAND_H - 1);
      if (landBytes[y * LAND_W + x] > 122) return false;
    }
    return true;
  }
  function chooseMapLabels(boxes) {
    const scale = ppr() / REF_PPR;
    const small = w < 620;
    const level = Math.max(cam.zoom, scale); // the whole-world view always starts at level 1; each name also has to fit
    const limit = small ? (level < 1.3 ? 5 : level < 2.4 ? 11 : 16) : (level < 1.2 ? 15 : level < 2 ? 24 : 32);
    const pr = ppr();
    const list = [];
    for (const l of mapLabels) {
      if (l.zmin > level + 1e-6) continue;
      if (l.kind === 1 && level > 4.5) continue;
      if (l.size * pr * KIND[l.kind].fit < l.w) continue;
      const p = project(l.lat, l.lon);
      l.x = p.x; l.y = p.y;
      if (p.face < 0.44 || p.y < topLimit + l.h || p.y > bottomLimit - l.h || p.x < l.w / 2 + 2 || p.x > w - l.w / 2 - 2) continue;
      if ((l.kind === 1 || l.kind === 2) && !allWater(l)) continue; // pale water names can't be read on land
      list.push(l);
    }
    list.sort((a, b) => (b.shown - a.shown) || (PRIORITY[a.kind] - PRIORITY[b.kind]) || (b.size - a.size));
    const next = new Set();
    for (const l of list) {
      if (next.size >= limit) break;
      const bx = { x: l.x - l.w / 2 - 3, y: l.y - l.h / 2 - 2, w: l.w + 6, h: l.h + 4 };
      if (boxes.some((o) => o.x < bx.x + bx.w && bx.x < o.x + o.w && o.y < bx.y + bx.h && bx.y < o.y + o.h)) continue;
      boxes.push(bx);
      next.add(l);
    }
    for (const l of mapLabels) {
      const on = next.has(l);
      if (on === l.shown) continue;
      l.shown = on;
      if (on && !l.el) {
        l.el = document.createElement('span');
        l.el.className = `gl ${KIND[l.kind].cls}`;
        l.el.textContent = l.name;
        labelLayer.append(l.el);
        l.el.style.transform = `translate3d(${l.x.toFixed(1)}px,${l.y.toFixed(1)}px,0) translate(-50%,-50%)`;
        void l.el.offsetWidth; // so the first fade runs
      }
      if (l.el) l.el.classList.toggle('on', on);
    }
  }
  function placeLabels() {
    for (const l of mapLabels) {
      if (!l.shown) continue;
      const p = project(l.lat, l.lon);
      l.el.style.transform = `translate3d(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px,0) translate(-50%,-50%)`;
    }
  }

  const pinEl = document.createElement('div');
  pinEl.className = 'gc-pin';
  pinEl.hidden = true;
  pinEl.innerHTML = '<span class="gc-pin-ring"></span><span class="gc-pin-dot"></span>';
  marks.append(pinEl);
  let pin = null;

  const zoomBox = document.createElement('div');
  zoomBox.className = 'globe-zoom';
  const zoomBtn = (text, label, factor) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = text;
    b.setAttribute('aria-label', label);
    b.addEventListener('click', () => { touched(); zoomBy(factor, null); });
    return b;
  };
  zoomBox.append(zoomBtn('+', 'Zoom in', 1.7), zoomBtn('−', 'Zoom out', 1 / 1.7));

  function placeMarks(now) {
    const reach = 0.14;
    for (const m of cityMarks) {
      const p = project(m.lat, m.lon);
      m.x = p.x; m.y = p.y; m.face = p.face;
      const on = p.face > reach && p.x > 0 && p.x < w && p.y > topLimit + 6 && p.y < bottomLimit - 6
        && !wordBoxes.some((o) => p.x > o.x && p.x < o.x + o.w && p.y > o.y && p.y < o.y + o.h);
      if (on !== m.on) {
        m.on = on;
        m.el.style.visibility = on ? 'visible' : 'hidden';
        m.el.classList.toggle('off', !on);
      }
      if (on) m.el.style.transform = `translate3d(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px,0)`;
    }
    if (pin) {
      const p = project(pin.lat, pin.lon);
      const on = p.face > 0.05 && p.y > topLimit && p.y < bottomLimit;
      pinEl.hidden = !on;
      if (on) pinEl.style.transform = `translate3d(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px,0)`;
    }
    placeLabels();
    if (now - lastLabels > 140) { lastLabels = now; chooseLabels(); }
  }

  // Which names to show: names already up keep their place, then the ones nearest the middle, while they fit.
  let lastLabels = 0;
  function chooseLabels() {
    const small = w < 620;
    const limit = cam.zoom >= 5 ? 99 : small ? (cam.zoom < 1.5 ? 2 : cam.zoom < 3 ? 5 : 8) : (cam.zoom < 1.5 ? 7 : 12);
    const order = cityMarks.filter((m) => m.on && m.face > 0.34).sort((a, b) => (b.shown - a.shown) || (b.face - a.face));
    const boxes = [...wordBoxes];
    let shown = 0;
    const next = new Set();
    for (const m of order) {
      if (shown >= limit) break;
      const hits = (bx) => boxes.some((o) => o.x < bx.x + bx.w && bx.x < o.x + o.w && o.y < bx.y + bx.h && bx.y < o.y + o.h);
      const box = (left) => ({ x: left ? m.x - m.nameW - 8 : m.x + 8, y: m.y - 11, w: m.nameW, h: 22 });
      const fits = (bx) => bx.x >= 2 && bx.x + bx.w <= w - 2 && !hits(bx);
      let side = null;
      if (fits(box(m.left))) side = m.left;
      else if (fits(box(!m.left))) side = !m.left;
      if (side === null) continue;
      m.left = side;
      boxes.push(box(side));
      next.add(m);
      shown++;
    }
    for (const m of cityMarks) {
      const was = m.shown;
      m.shown = next.has(m);
      if (was !== m.shown) m.el.classList.toggle('named', m.shown);
      m.el.classList.toggle('left', m.left);
      // Keep map names off every city dot, named or not.
      if (m.on) boxes.push({ x: m.x - 8, y: m.y - 8, w: 16, h: 16 });
    }
    chooseMapLabels(boxes);
  }

  // ---- drawing ----
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  empty(4, gl.NEAREST);
  empty(5, gl.NEAREST);
  texture(1, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, makeNoise(256));
  gl.generateMipmap(gl.TEXTURE_2D);
  const skyBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, skyBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.disable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND);
  gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0, 0, 0, 0);
  const aXY = gl.getAttribLocation(skyProg.p, 'aXY');

  function resize() {
    const hostRect = host.getBoundingClientRect();
    const r = wrap.getBoundingClientRect();
    w = Math.max(1, Math.round(hostRect.width));
    h = Math.max(1, Math.round(hostRect.height));
    stage.style.left = `${hostRect.left - r.left}px`;
    stage.style.top = `${hostRect.top - r.top}px`;
    stage.style.width = `${w}px`;
    stage.style.height = `${h}px`;
    safeTop = r.top - hostRect.top;
    safeBottom = safeTop + r.height;
    cx = r.left - hostRect.left + r.width / 2;
    cy = safeTop + r.height / 2;
    measureWords(hostRect);
    dpr = Math.min(maxDpr, window.devicePixelRatio || 1);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    gl.viewport(0, 0, canvas.width, canvas.height);
    R = Math.min(r.width, r.height) * FILL;
    updateCamera();
    dirty = true;
    wake();
  }

  // On a wide screen the words sit in the corners, so the globe can show everywhere else, and each block of words
  // gets its own small soft veil. On a narrow one the words fill the full width above and below the globe.
  const veils = [];
  function textBox(selector) {
    let box = null;
    for (const el of host.querySelectorAll(selector)) {
      const range = document.createRange();
      range.selectNodeContents(el);
      const r = el.matches('form, summary') ? el.getBoundingClientRect() : range.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      box = box ? { l: Math.min(box.l, r.left), t: Math.min(box.t, r.top), r: Math.max(box.r, r.right), b: Math.max(box.b, r.bottom) }
        : { l: r.left, t: r.top, r: r.right, b: r.bottom };
    }
    return box;
  }
  function measureWords(hostRect) {
    const wide = w >= 900;
    topLimit = wide ? 4 : safeTop;
    bottomLimit = wide ? h - 50 : safeBottom;
    const groups = wide ? ['.masthead h1', '.map-hint', '.city-list summary'] : ['.masthead', '.map-foot'];
    wordBoxes = [];
    groups.forEach((selector, i) => {
      const b = textBox(selector);
      if (!veils[i]) {
        veils[i] = document.createElement('div');
        veils[i].className = 'globe-veil';
        stage.append(veils[i]);
      }
      veils[i].hidden = !b;
      if (!b) return;
      const pad = 16;
      const box = { x: b.l - hostRect.left - pad, y: b.t - hostRect.top - pad, w: b.r - b.l + 2 * pad, h: b.b - b.t + 2 * pad };
      Object.assign(veils[i].style, { left: `${box.x}px`, top: `${box.y}px`, width: `${box.w}px`, height: `${box.h}px` });
      if (wide) wordBoxes.push(box);
    });
    for (const v of veils.slice(groups.length)) v.hidden = true;
  }

  // Once the globe grows past the wrap it runs behind the words: fade in the veils so they stay readable.
  function updateScrim() {
    const reach = F / Math.sqrt(D * D - 1) - (safeBottom - safeTop) / 2;
    const a = Math.round(smooth(-12, 44, reach) * 100) / 100;
    if (a !== scrim) {
      scrim = a;
      stage.style.setProperty('--scrim', a);
    }
  }

  function draw() {
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(skyProg.p);
    gl.uniformMatrix3fv(skyProg.u.uRot, false, rot);
    gl.uniform1f(skyProg.u.uD, D);
    gl.uniform1f(skyProg.u.uF, F);
    gl.uniform2f(skyProg.u.uCentre, cx, h - cy);
    gl.uniform1f(skyProg.u.uPx, canvas.width / w);
    gl.uniform1f(skyProg.u.uFine, smooth(2.6, 4.5, cam.zoom));
    gl.uniform1i(skyProg.u.uLand, 0);
    gl.uniform1i(skyProg.u.uNoise, 1);
    gl.uniform1i(skyProg.u.uRelief, 2);
    gl.uniform1i(skyProg.u.uTint, 3);
    gl.uniform1i(skyProg.u.uDetail, 4);
    gl.uniform1i(skyProg.u.uTileMask, 5);
    const scale = ppr() / REF_PPR;      // 1 at the whole-world view on a laptop; phones start lower
    gl.uniform1f(skyProg.u.uRelC, 1.55 - 0.3 * smooth(1, 5, scale));
    gl.uniform1f(skyProg.u.uInk, 0.40 + 0.24 * smooth(1, 2.6, scale));
    const texelsWanted = ppr() * DEG * (canvas.width / w);
    const amt = smooth(19, 30, texelsWanted);
    if (amt > 0) updateDetail();
    gl.uniform1f(skyProg.u.uDetailAmt, detail.win ? amt : 0);
    if (detail.win) gl.uniform4f(skyProg.u.uWin, -Math.PI + (detail.win.x * Math.PI) / 4, Math.PI / 2 - (detail.win.y * Math.PI) / 4, (3 * Math.PI) / 4, (3 * Math.PI) / 4);
    gl.bindBuffer(gl.ARRAY_BUFFER, skyBuf);
    gl.enableVertexAttribArray(aXY);
    gl.vertexAttribPointer(aXY, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disableVertexAttribArray(aXY);
    drawLines(scale);
  }

  const aA = gl.getAttribLocation(lineProg.p, 'aA');
  const aB = gl.getAttribLocation(lineProg.p, 'aB');
  const aSE = gl.getAttribLocation(lineProg.p, 'aSE');
  const aLen = gl.getAttribLocation(lineProg.p, 'aLen');
  const lineSets = [null, null];
  async function loadLines(level) {
    const res = await fetch(`${dataPath}globe-lines-${level}.bin`);
    if (!res.ok) throw new Error(String(res.status));
    const decoded = decodeLines(await res.arrayBuffer());
    if (dead || gl.isContextLost()) return;
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, decoded.data, gl.STATIC_DRAW);
    lineSets[level] = { buf, borders: decoded.borders, rivers: decoded.rivers, dashed: decoded.dashed };
    dirty = true;
    wake();
  }
  let fineLinesAsked = false;
  function drawLines(scale) {
    if (scale > 1.45 && !fineLinesAsked) {
      fineLinesAsked = true;
      loadLines(1).catch(() => {});
    }
    const set = (scale > 1.6 && lineSets[1]) || lineSets[0];
    if (!set) return;
    gl.useProgram(lineProg.p);
    gl.uniformMatrix3fv(lineProg.u.uRot, false, rot);
    gl.uniform1f(lineProg.u.uD, D);
    gl.uniform1f(lineProg.u.uF, F);
    gl.uniform2f(lineProg.u.uView, w, h);
    gl.uniform2f(lineProg.u.uCentre, cx, h - cy);
    gl.bindBuffer(gl.ARRAY_BUFFER, set.buf);
    gl.enableVertexAttribArray(aA);
    gl.enableVertexAttribArray(aB);
    gl.enableVertexAttribArray(aSE);
    gl.enableVertexAttribArray(aLen);
    gl.vertexAttribPointer(aLen, 1, gl.UNSIGNED_SHORT, false, 20, 18);
    gl.uniform1f(lineProg.u.uDashK, 2 ** Math.round(Math.log2(ppr() / DASH_PX)) * LEN_UNIT);
    gl.uniform1f(lineProg.u.uDashOn, 0);
    gl.vertexAttribPointer(aA, 3, gl.SHORT, true, 20, 0);
    gl.vertexAttribPointer(aB, 3, gl.SHORT, true, 20, 8);
    gl.vertexAttribPointer(aSE, 2, gl.BYTE, false, 20, 16);
    const grow = Math.log2(Math.max(scale, 1));
    const paintLine = (width, r, g_, b, a, first, count) => {
      if (a <= 0.004) return;
      gl.uniform1f(lineProg.u.uWidth, width);
      gl.uniform4f(lineProg.u.uColor, r, g_, b, a);
      gl.drawArrays(gl.TRIANGLES, first, count);
    };
    // Rivers first, then the borders over them: a faint rose ribbon and a thin ink line, as on an old atlas.
    paintLine(0.85 + grow * 0.22, 0.13, 0.33, 0.68, smooth(0.8, 1.9, scale) * 0.88, set.borders, set.rivers);
    const border = 0.34 + 0.66 * smooth(1.0, 2.2, scale);
    paintLine(3.2 + grow * 0.9, 0.66, 0.20, 0.34, border * 0.17, 0, set.borders);
    paintLine(0.8 + grow * 0.14, 0.24, 0.09, 0.17, border * 0.78, 0, set.borders);
    // Disputed lines, lines of control and the like: dashed, and no ribbon.
    gl.uniform1f(lineProg.u.uDashOn, 1);
    paintLine(1.15 + grow * 0.2, 0.24, 0.09, 0.17, Math.min(1, border * 1.05), set.borders + set.rivers, set.dashed);
    gl.disableVertexAttribArray(aLen);
    gl.disableVertexAttribArray(aA);
    gl.disableVertexAttribArray(aB);
    gl.disableVertexAttribArray(aSE);
  }

  // ---- motion ----
  let dirty = true;
  let raf = 0;
  let dead = false;
  let covered = false;
  let inView = true;
  let hasTouched = false;
  let driftT = 0;
  let velLon = 0, velLat = 0;
  let fly = null;
  let anchor = null;
  let lastT = 0;
  const pointers = new Map();
  let drag = null;
  let pinch = null;

  function touched() { hasTouched = true; }
  const canRun = () => !dead && !covered && inView && !document.hidden;
  function wake() {
    if (!raf && canRun()) raf = requestAnimationFrame(frame);
  }
  const busy = () => (!hasTouched && !reduced.matches && driftT < DRIFT_S)
    || fly || Math.abs(cam.zoom - cam.targetZoom) > 1e-4 || Math.abs(velLon) > 1e-6 || Math.abs(velLat) > 1e-6;

  function setZoom(z, at) {
    const before = at ? unproject(at.x, at.y) : null;
    cam.zoom = clamp(z, MIN_ZOOM, MAX_ZOOM);
    updateCamera();
    if (before) {
      const after = unproject(at.x, at.y);
      if (after) {
        cam.lon = wrapLon(cam.lon + wrapLon(before.lon - after.lon));
        cam.lat = clamp(cam.lat + (before.lat - after.lat), -82 * DEG, 82 * DEG);
        updateCamera();
      }
    }
    dirty = true;
  }
  function zoomBy(factor, at) {
    cam.targetZoom = clamp(cam.targetZoom * factor, MIN_ZOOM, MAX_ZOOM);
    anchor = at;
    velLon = velLat = 0;
    fly = null;
    if (reduced.matches) setZoom(cam.targetZoom, at);
    wake();
  }

  // Quality governor: if frames keep running long, ease the pixel ratio down.
  let slowFrames = 0;
  const frameStats = { frames: 0, ema: 16.7 };

  function frame(t) {
    raf = 0;
    if (!canRun()) return;
    const dt = Math.min(64, lastT ? t - lastT : 16.7);
    const gap = lastT ? t - lastT : 16.7;
    lastT = t;
    if (!hasTouched && !reduced.matches && driftT < DRIFT_S) {
      driftT = Math.min(DRIFT_S, driftT + dt / 1000);
      const left = 1 - driftT / DRIFT_S;
      cam.lon = wrapLon((startLon - DRIFT_DEG * (1 - left * left)) * DEG);
      updateCamera();
      dirty = true;
    }
    if (fly) {
      const k = clamp((t - fly.t0) / fly.ms, 0, 1);
      const e = k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2;
      cam.lon = wrapLon(fly.lon0 + fly.dLon * e);
      cam.lat = fly.lat0 + (fly.lat1 - fly.lat0) * e;
      updateCamera();
      dirty = true;
      if (k >= 1) fly = null;
    }
    if (Math.abs(velLon) > 1e-6 || Math.abs(velLat) > 1e-6) {
      if (!drag) {
        cam.lon = wrapLon(cam.lon + velLon * dt);
        cam.lat = clamp(cam.lat + velLat * dt, -82 * DEG, 82 * DEG);
        const decay = Math.pow(0.0035, dt / 1000);
        velLon *= decay;
        velLat *= decay;
        if (Math.abs(velLon) + Math.abs(velLat) < 2e-6) velLon = velLat = 0;
        updateCamera();
        dirty = true;
      }
    }
    if (Math.abs(cam.zoom - cam.targetZoom) > 1e-4) {
      const k = 1 - Math.exp(-dt / 75);
      let z = Math.exp(Math.log(cam.zoom) + (Math.log(cam.targetZoom) - Math.log(cam.zoom)) * k);
      if (Math.abs(z - cam.targetZoom) < 2e-3) z = cam.targetZoom;
      setZoom(z, anchor);
    }
    if (dirty) {
      dirty = false;
      draw();
      updateScrim();
      placeMarks(t);
      frameStats.frames++;
      if (gap < 150) {
        frameStats.ema += (gap - frameStats.ema) * 0.08;
        if (frameStats.ema > 30 && dpr > 1) {
          slowFrames++;
          if (slowFrames > 45) {
            slowFrames = 0;
            maxDpr = Math.max(1, dpr * 0.8);
            frameStats.ema = 16.7;
            resize();
          }
        } else if (slowFrames) slowFrames--;
      }
    }
    if (busy() || drag || pinch) raf = requestAnimationFrame(frame);
    else { lastT = 0; setTimeout(() => { if (!raf && !dead) { chooseLabels(); } }, 160); }
  }

  // ---- input ----
  const at = (e) => {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  function pickAt(p, touch) {
    const reachPx = touch ? 20 : 13;
    let near = null;
    let best = reachPx;
    for (const m of cityMarks) {
      if (!m.on) continue;
      const d = Math.hypot(m.x - p.x, m.y - p.y);
      if (d < best) { best = d; near = m; }
    }
    if (near) { onPickCity(near.city); return; }
    const hit = unproject(p.x, p.y);
    if (hit) onPickPoint(hit.lat / DEG, hit.lon / DEG);
  }
  function pinchInfo() {
    const [a, b] = [...pointers.values()];
    const r = canvas.getBoundingClientRect();
    return { dist: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2 - r.left, y: (a.y + b.y) / 2 - r.top };
  }
  function onDown(e) {
    if (e.target.closest('.globe-zoom')) return;
    if (e.button !== undefined && e.button > 0) return;
    touched();
    fly = null;
    velLon = velLat = 0;
    cam.targetZoom = cam.zoom;
    try { wrap.setPointerCapture(e.pointerId); } catch { /* the pointer is already gone */ }
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) {
      drag = { x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, moved: false, t: e.timeStamp, touch: e.pointerType === 'touch', samples: [] };
      wrap.classList.add('grabbing');
    } else if (pointers.size === 2) {
      if (drag) drag.moved = true;
      pinch = { ...pinchInfo(), zoom: cam.zoom };
    }
    wake();
  }
  function onMove(e) {
    if (!pointers.has(e.pointerId)) {
      if (e.pointerType === 'mouse' && !drag) wrap.classList.toggle('over-globe', !!unproject(at(e).x, at(e).y));
      return;
    }
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && pointers.size >= 2) {
      const now = pinchInfo();
      const dx = now.x - pinch.x, dy = now.y - pinch.y;
      const scale = now.dist / Math.max(pinch.dist, 1);
      cam.targetZoom = clamp(cam.zoom * scale, MIN_ZOOM, MAX_ZOOM);
      setZoom(cam.targetZoom, now);
      rotateBy(dx, dy);
      pinch.dist = now.dist; pinch.x = now.x; pinch.y = now.y;
      wake();
      return;
    }
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < DRAG_PX) return;
    drag.moved = true;
    drag.x = e.clientX;
    drag.y = e.clientY;
    rotateBy(dx, dy);
    drag.samples.push({ t: e.timeStamp, lon: cam.lon, lat: cam.lat });
    if (drag.samples.length > 6) drag.samples.shift();
    wake();
  }
  function rotateBy(dx, dy) {
    const pr = ppr();
    cam.lon = wrapLon(cam.lon - dx / (pr * Math.max(0.3, Math.cos(cam.lat))));
    cam.lat = clamp(cam.lat + dy / pr, -82 * DEG, 82 * DEG);
    updateCamera();
    dirty = true;
  }
  function onUp(e) {
    if (!pointers.has(e.pointerId)) return;
    pointers.delete(e.pointerId);
    if (pinch) {
      if (pointers.size < 2) pinch = null;
      if (pointers.size === 1) {
        const [only] = pointers.values();
        drag = { x0: only.x, y0: only.y, x: only.x, y: only.y, moved: true, t: e.timeStamp, touch: true, samples: [] };
      } else if (pointers.size === 0) { drag = null; wrap.classList.remove('grabbing'); }
      wake();
      return;
    }
    if (!drag) return;
    const d = drag;
    drag = null;
    wrap.classList.remove('grabbing');
    if (e.type === 'pointercancel') { wake(); return; }
    if (!d.moved) {
      pickAt(at(e), d.touch);
    } else if (!reduced.matches && d.samples.length >= 2) {
      // Keep the turn going, at the speed of the last 80 ms of the drag.
      const last = d.samples[d.samples.length - 1];
      const first = d.samples.find((s) => last.t - s.t < 80) || d.samples[0];
      const ms = last.t - first.t;
      if (ms > 4 && e.timeStamp - last.t < 60) {
        velLon = clamp(wrapLon(last.lon - first.lon) / ms, -0.006, 0.006);
        velLat = clamp((last.lat - first.lat) / ms, -0.006, 0.006);
      }
    }
    wake();
  }
  function onWheel(e) {
    e.preventDefault();
    touched();
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1;
    const delta = clamp(e.deltaY * unit, -240, 240);
    const factor = Math.exp(-delta * (e.ctrlKey ? 0.012 : 0.0026));
    zoomBy(factor, at(e));
  }
  function onKey(e) {
    if (e.target.closest('button, a, input')) return;
    const step = 0.16 / Math.sqrt(cam.zoom);
    let used = true;
    if (e.key === 'ArrowLeft') rotateBy(step * ppr(), 0);
    else if (e.key === 'ArrowRight') rotateBy(-step * ppr(), 0);
    else if (e.key === 'ArrowUp') rotateBy(0, step * ppr());
    else if (e.key === 'ArrowDown') rotateBy(0, -step * ppr());
    else if (e.key === '+' || e.key === '=') zoomBy(1.7, null);
    else if (e.key === '-' || e.key === '_') zoomBy(1 / 1.7, null);
    else used = false;
    if (used) { e.preventDefault(); touched(); wake(); }
  }

  function flyTo(latDeg, lonDeg) {
    touched();
    const lat1 = clamp(latDeg * DEG, -82 * DEG, 82 * DEG);
    const lon1 = lonDeg * DEG;
    velLon = velLat = 0;
    cam.targetZoom = cam.zoom;
    if (reduced.matches || !canRun()) {
      fly = null;
      cam.lat = lat1;
      cam.lon = wrapLon(lon1);
      updateCamera();
      dirty = true;
      wake();
      return;
    }
    const dLon = wrapLon(lon1 - cam.lon);
    const far = Math.hypot(dLon, lat1 - cam.lat);
    fly = { t0: performance.now(), ms: clamp(500 + far * 500, 500, 1400), lon0: cam.lon, dLon, lat0: cam.lat, lat1 };
    wake();
  }

  function onVisibility() { lastT = 0; if (canRun()) { dirty = true; wake(); } }

  // ---- start ----
  try {
    const [land, relief, tint] = await Promise.all(['globe-land.webp', 'globe-relief.webp', 'globe-tint.webp'].map(loadImage));
    if (gl.isContextLost()) return null;
    upload(0, land, gl.LUMINANCE);
    keepLandBytes(land);
    upload(2, relief, gl.LUMINANCE);
    upload(3, tint, gl.RGB);
  } catch {
    return null;
  }
  // These arrive when they arrive; the globe is fine without them.
  loadLines(0).catch(() => {});
  fetch(`${dataPath}globe-labels.json`).then((r) => r.json()).then((data) => {
    if (dead) return;
    detail.tiles = new Set(data.tiles.map(([x, y]) => `${x}_${y}`));
    setLabels(data.labels);
    lastLabels = 0;
    dirty = true;
    wake();
  }).catch(() => {});

  wrap.classList.add('has-globe');
  wrap.prepend(stage);
  wrap.append(zoomBox);
  wrap.tabIndex = 0;
  wrap.setAttribute('role', 'group');
  wrap.setAttribute('aria-label', 'Globe. Drag or use the arrow keys to turn it, plus and minus to zoom. Click to pick a place, or choose a marked city.');
  wrap.addEventListener('pointerdown', onDown);
  wrap.addEventListener('pointermove', onMove);
  wrap.addEventListener('pointerup', onUp);
  wrap.addEventListener('pointercancel', onUp);
  wrap.addEventListener('wheel', onWheel, { passive: false });
  wrap.addEventListener('keydown', onKey);
  document.addEventListener('visibilitychange', onVisibility);
  const ro = new ResizeObserver(() => resize());
  ro.observe(wrap);
  ro.observe(host);
  const io = new IntersectionObserver((es) => {
    inView = es[0].isIntersecting;
    lastT = 0;
    if (inView) { dirty = true; wake(); }
  }, { threshold: 0.01 });
  io.observe(wrap);
  const onMotion = () => { if (reduced.matches) { velLon = velLat = 0; fly = null; } dirty = true; wake(); };
  reduced.addEventListener('change', onMotion);
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    destroy();
    onLost?.();
  });

  function destroy() {
    dead = true;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    ro.disconnect();
    io.disconnect();
    wrap.removeEventListener('pointerdown', onDown);
    wrap.removeEventListener('pointermove', onMove);
    wrap.removeEventListener('pointerup', onUp);
    wrap.removeEventListener('pointercancel', onUp);
    wrap.removeEventListener('wheel', onWheel);
    wrap.removeEventListener('keydown', onKey);
    document.removeEventListener('visibilitychange', onVisibility);
    reduced.removeEventListener('change', onMotion);
    stage.remove();
    zoomBox.remove();
    wrap.classList.remove('has-globe', 'grabbing', 'over-globe');
    wrap.removeAttribute('tabindex');
    wrap.removeAttribute('role');
    wrap.removeAttribute('aria-label');
  }

  resize();
  document.fonts?.ready.then(() => { if (!dead) resize(); });
  return {
    flyTo,
    destroy,
    setPin(place) {
      pin = place ? { lat: place.lat * DEG, lon: place.lon * DEG } : null;
      if (!pin) pinEl.hidden = true;
      dirty = true;
      if (place) flyTo(place.lat, place.lon);
      else wake();
    },
    setCovered(v) {
      if (covered === v) return;
      covered = v;
      lastT = 0;
      if (v && fly) { // nobody can see the turn now, so finish it
        cam.lon = wrapLon(fly.lon0 + fly.dLon);
        cam.lat = fly.lat1;
        fly = null;
        updateCamera();
      }
      if (v && raf) { cancelAnimationFrame(raf); raf = 0; }
      if (!v) { dirty = true; wake(); }
    },
    stats: () => ({
      zoom: cam.zoom, lat: cam.lat / DEG, lon: cam.lon / DEG,
      dpr, canvas: [canvas.width, canvas.height], radiusPx: R, framesDrawn: frameStats.frames, running: !!raf, covered, hasTouched,
    }),
    get zoom() { return cam.zoom; },
  };
}
