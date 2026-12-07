import { SATIN_FRAME, SATIN_UNITS, type SatinParams } from './satinParams';

// WebGL renderer for the satin fold (the desktop renderer, fitted to the phone). Every layer of
// the Figma still (base, glow, back sheet, satin band, edge highlight, fade mask) is evaluated
// per pixel, with the Figma layer blurs done analytically (Gaussian CDF across each edge), so it
// stays cheap on a phone.
//
// Units: the page's content px (Figma px at 360). The canvas spans the page's layout width, and
// the 390 phone units are stretched across it (x × width/390), so at 360 it is Figma's frame
// and on a wider layout (Grow with width below 100%) the fold widens with the page.

const LIFT = -86; // phone units the Figma still is lifted by
const EDGE_LIFT = -114; // the Figma edge highlight sits a further 114 units above the band

const VERT = `attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }`;

const FRAG = `
precision highp float;
uniform vec2 uRes;        // canvas size in canvas px
uniform float uPx;        // content px per canvas px
uniform float uSX;        // content px per phone unit, across
uniform float uT;
uniform float uPos, uTilt, uAmp, uFreq, uThick, uBreath, uSoft;
uniform float uBackOp, uBandOp, uEdgeOp, uGlowOp, uFade;
uniform vec3 uBase, uGlow, uBack, uB1, uB2, uB3, uB4, uB5, uEdge;
uniform vec2 uBox;        // satin band bounding box (top, bottom) in content px, for its gradient

const float OY = ${LIFT.toFixed(1)};
const float EDGE = ${EDGE_LIFT.toFixed(1)};
const float H = ${SATIN_FRAME.height.toFixed(1)};

float wave(float x, float base, float amp, float f, float sp, float ph) {
  return base + amp * sin(x * f + uT * sp + ph) + amp * 0.35 * sin(x * f * 2.1 - uT * sp * 1.3 + ph * 1.7);
}
float topP(float x) { return wave(x, uPos + 24.0 * sin(uT * 0.07), uAmp, uFreq, 0.16, 0.0) - (x - 195.0) * uTilt; }
float thickP(float x) { return uThick + uBreath * sin(x * 0.008 + uT * 0.11); }
float lowP(float x) { return wave(x, uPos + 80.0, uAmp * 0.85, uFreq * 0.86, 0.12, 2.2) - (x - 195.0) * uTilt * 0.76; }

float tanh_(float x) { x = clamp(x, -9.0, 9.0); float e = exp(2.0 * x); return (e - 1.0) / (e + 1.0); }
// Gaussian CDF
float Phi(float z) { return 0.5 * (1.0 + tanh_(0.7978845608 * (z + 0.044715 * z * z * z))); }

vec4 over(vec4 dst, vec3 c, float a) { return vec4(c * a + dst.rgb * (1.0 - a), a + dst.a * (1.0 - a)); }

vec3 bandColor(float g) {
  g = clamp(g, 0.0, 1.0);
  if (g < 0.35) return mix(uB1, uB2, g / 0.35);
  if (g < 0.60) return mix(uB2, uB3, (g - 0.35) / 0.25);
  if (g < 0.85) return mix(uB3, uB4, (g - 0.60) / 0.25);
  return mix(uB4, uB5, (g - 0.85) / 0.15);
}

void main() {
  vec2 frag = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) * uPx;
  float X = frag.x;
  float Y = frag.y;
  float x = X / uSX;              // phone units
  float dx = 1.0 / uSX;

  // Base sheet: phone rect 0..560, lifted 90 units (Figma: y -90 .. 470)
  vec4 col = (Y <= 470.0) ? vec4(uBase, 1.0) : vec4(0.0);

  // Glow ellipse (phone cx 90, cy 60, rx 280, ry 170), blurred
  vec2 c = vec2(90.0 * uSX, 60.0 + OY);
  vec2 r = vec2(280.0 * uSX, 170.0);
  vec2 d = vec2(X, Y) - c;
  float f = dot(d / r, d / r) - 1.0;
  float gl = 2.0 * length(d / (r * r)) + 1e-6;
  col = over(col, uGlow, uGlowOp * Phi(-(f / gl) / uSoft));

  // Back sheet: lower curve, 70 units deep
  float lt = lowP(x) + OY;
  float ls = (lowP(x + dx) - lowP(x - dx)) * 0.5;
  float ln = inversesqrt(1.0 + ls * ls) / uSoft;
  float backA = Phi((Y - lt) * ln) - Phi((Y - lt - 70.0) * ln);
  col = over(col, uBack, uBackOp * backA);

  // Satin band
  float tp = topP(x) + OY;
  float bt = tp + thickP(x);
  float ts = (topP(x + dx) - topP(x - dx)) * 0.5;
  float tn = inversesqrt(1.0 + ts * ts) / uSoft;
  float bandA = Phi((Y - tp) * tn) - Phi((Y - bt) * tn);
  col = over(col, bandColor((Y - uBox.x) / (uBox.y - uBox.x)), uBandOp * bandA);

  // Edge highlight: 2.4 px line (white; champagne in dark), blur 9.6 → sigma 4.8
  float e = tp + EDGE;
  float en = inversesqrt(1.0 + ts * ts) / 4.8;
  float edgeA = Phi((Y - e + 1.2) * en) - Phi((Y - e - 1.2) * en);
  col = over(col, uEdge, uEdgeOp * edgeA);

  // Fade mask: solid to uFade of the frame, then linear to 0 at the bottom
  float m = clamp((H - Y) / (H * (1.0 - uFade)), 0.0, 1.0);
  gl_FragColor = col * m;
}`;

const hex = (h: string): [number, number, number] => {
  const n = parseInt(h.replace('#', ''), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

// Band bounding box at time t (the SVG gradient uses objectBoundingBox), content px
export function bandBox(t: number, p: SatinParams): [number, number] {
  const wave = (x: number, base: number, amp: number, f: number, sp: number, ph: number) =>
    base + amp * Math.sin(x * f + t * sp + ph) + amp * 0.35 * Math.sin(x * f * 2.1 - t * sp * 1.3 + ph * 1.7);
  let lo = Infinity, hi = -Infinity;
  for (let x = -10; x <= 400; x += 6) {
    const top = wave(x, p.position + 24 * Math.sin(t * 0.07), p.amplitude, p.frequency, 0.16, 0) - (x - 195) * p.tilt;
    const bot = top + p.thickness + p.breathing * Math.sin(x * 0.008 + t * 0.11);
    lo = Math.min(lo, top);
    hi = Math.max(hi, bot);
  }
  return [lo + LIFT, hi + LIFT];
}

export type SatinRenderer = {
  draw: (t: number) => void;
  update: (p: SatinParams) => void;
  /** width = the satin's width in content px, k = screen px per content px */
  resize: (width: number, k: number) => void;
  destroy: () => void;
};

export function createSatinRenderer(canvas: HTMLCanvasElement, initial: SatinParams): SatinRenderer | null {
  const gl = canvas.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false, preserveDrawingBuffer: false });
  if (!gl) return null;
  const sh = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('satin shader: ' + (gl.getShaderInfoLog(s) || (gl.isContextLost() ? 'context lost' : 'no log')));
    return s;
  };
  const prog = gl.createProgram()!;
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const u = (n: string) => gl.getUniformLocation(prog, n);

  let p = initial;
  const update = (next: SatinParams) => {
    p = next;
    gl.uniform1f(u('uPos'), p.position);
    gl.uniform1f(u('uTilt'), p.tilt);
    gl.uniform1f(u('uAmp'), p.amplitude);
    gl.uniform1f(u('uFreq'), p.frequency);
    gl.uniform1f(u('uThick'), p.thickness);
    gl.uniform1f(u('uBreath'), p.breathing);
    gl.uniform1f(u('uSoft'), p.softness);
    gl.uniform1f(u('uBackOp'), p.backOpacity);
    gl.uniform1f(u('uBandOp'), p.bandOpacity);
    gl.uniform1f(u('uEdgeOp'), p.edgeOpacity);
    gl.uniform1f(u('uGlowOp'), p.glowOpacity);
    gl.uniform1f(u('uFade'), p.fade);
    for (const k of ['base', 'glow', 'back', 'band1', 'band2', 'band3', 'band4', 'band5', 'edge'] as const) {
      const name = k.startsWith('band') ? 'uB' + k.slice(4) : 'u' + k[0].toUpperCase() + k.slice(1);
      gl.uniform3fv(u(name), hex(p[k]));
    }
  };
  const resize = (width: number, k: number) => {
    // One canvas px per screen css px: everything here is soft (sigma ≥ 4.8 px), so the
    // phone's extra device pixels would only cost frames
    const w = Math.max(1, Math.round(width * k));
    const h = Math.max(1, Math.round(SATIN_FRAME.height * k));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    gl.viewport(0, 0, w, h);
    gl.uniform2f(u('uRes'), w, h);
    gl.uniform1f(u('uPx'), width / w);
    gl.uniform1f(u('uSX'), width / SATIN_UNITS);
  };
  const draw = (t: number) => {
    gl.uniform1f(u('uT'), t);
    const [a, b] = bandBox(t, p);
    gl.uniform2f(u('uBox'), a, b);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  update(p);
  resize(SATIN_FRAME.width, 1);
  return {
    draw,
    update,
    resize,
    destroy: () => {
      gl.deleteProgram(prog);
      gl.deleteBuffer(buf);
      // No loseContext(): React StrictMode remounts on the same canvas and would get a dead context
    },
  };
}
