/**
 * Liquid ink renderer — WebGL metaballs.
 *
 * Adapted for DataLeak Radar from the "Molten Ink Template" by Kedhareswer Naidu
 * (https://21st.dev/@kedhareswer/templates/molten-ink-template), used under the MIT License:
 *
 *   Copyright (c) 2026 Kedhareswer Naidu
 *   Permission is hereby granted, free of charge, to any person obtaining a copy of this software
 *   and associated documentation files (the "Software"), to deal in the Software without
 *   restriction, including without limitation the rights to use, copy, modify, merge, publish,
 *   distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the
 *   Software is furnished to do so, subject to the following conditions: The above copyright
 *   notice and this permission notice shall be included in all copies or substantial portions of
 *   the Software. THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND.
 *
 * Changes from the original: ported from TypeScript to JavaScript, split into a reusable layer
 * API, contexts cached per canvas, and all layers driven by one shared animation ticker.
 *
 * One fragment shader, two modes:
 *   mode 0 "ink"    — flat ink; where it crosses the text mask it turns to iridescent chrome.
 *   mode 1 "reveal" — the blob uncovers a painted texture, with a dark rim inside its edge.
 */

export const MAX_BLOBS = 64;

const VERT = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';

const INK_FRAG = [
  'precision highp float;',
  'uniform vec2 uRes;uniform float uDpr;uniform vec3 uPts[64];uniform int uCount;uniform float uTime;',
  'uniform vec3 uInk;uniform int uMode;uniform sampler2D uTex;uniform float uHasTex;',
  'float field(vec2 q){float f=0.;for(int i=0;i<64;i++){if(i>=uCount)break;vec3 b=uPts[i];vec2 d=q-b.xy;float k=clamp(1.-dot(d,d)/(4.*b.z*b.z+.001),0.,1.);f+=2.37*k*k*k;}return f;}',
  'void main(){',
  ' vec2 q=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uDpr;',
  ' float f=field(q);',
  ' float w=fwidth(f)*1.2+0.02;',
  ' float a=smoothstep(1.-w,1.+w,f);',
  ' vec2 uv=gl_FragCoord.xy/uRes;',
  ' vec4 tex=uHasTex>0.5?texture2D(uTex,uv):vec4(0.);',
  ' vec3 col;',
  ' if(uMode==1){',
  '  float fs=field(q+vec2(26.,-30.));',
  '  float rim=1.-smoothstep(1.,1.6,fs);',
  '  col=mix(tex.rgb,vec3(0.05),rim*0.92);',
  ' }else{',
  '  vec3 irid=0.55+0.45*cos(6.2832*(f*0.22+q.x*0.0016-q.y*0.001+uTime*0.12+vec3(0.,0.33,0.67)));',
  '  float edge=1.-smoothstep(1.,2.4,f);',
  '  vec3 chrome=mix(vec3(.97,.97,.95),irid,.18+.82*edge);',
  '  col=mix(uInk,chrome,tex.r);',
  ' }',
  ' gl_FragColor=vec4(col*a,a);',
  '}',
].join('\n');

/** Cap the backing-store resolution: metaballs are soft, so >1.5x buys nothing but GPU time. */
export const LIQUID_DPR =
  typeof window === 'undefined' ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);

// React StrictMode mounts effects twice; reuse the program instead of compiling it again.
const contextCache = new WeakMap();

function compile(canvas) {
  const off = () => {
    canvas.style.display = 'none';
    return null;
  };
  if (typeof window === 'undefined' || typeof window.WebGLRenderingContext === 'undefined') {
    return off();
  }
  let gl = null;
  try {
    gl = canvas.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false });
  } catch {
    gl = null;
  }
  if (!gl || gl.isContextLost()) return off();
  gl.getExtension('OES_standard_derivatives');

  const shader = (type, src) => {
    const s = gl.createShader(type);
    if (!s) return null;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
  };
  const vs = shader(gl.VERTEX_SHADER, VERT);
  const fs = shader(
    gl.FRAGMENT_SHADER,
    '#extension GL_OES_standard_derivatives : enable\n' + INK_FRAG,
  );
  if (!vs || !fs) return off();
  const prog = gl.createProgram();
  if (!prog) return off();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return off();
  gl.useProgram(prog);

  // One oversized triangle covers the viewport.
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  const cache = {};
  const u = (n) => (n in cache ? cache[n] : (cache[n] = gl.getUniformLocation(prog, n)));
  return { gl, u, tex: null };
}

/**
 * Creates (or reuses) a liquid layer on a canvas. Returns null when WebGL is unavailable;
 * the canvas hides itself and the static design underneath remains complete.
 * @param {HTMLCanvasElement} canvas
 */
export function createLiquidLayer(canvas) {
  if (!canvas) return null;
  let ctx = contextCache.get(canvas);
  if (!ctx) {
    ctx = compile(canvas);
    if (!ctx) return null;
    contextCache.set(canvas, ctx);
    canvas.addEventListener('webglcontextlost', () => {
      canvas.style.display = 'none';
      contextCache.delete(canvas);
    });
  }
  const g = ctx;
  const pts = new Float32Array(MAX_BLOBS * 3);
  let box = { w: 1, h: 1 };

  return {
    /** Match the canvas backing store to an element's box. */
    resize(element) {
      const r = element.getBoundingClientRect();
      const w = Math.max(1, Math.round(r.width));
      const h = Math.max(1, Math.round(r.height));
      const bw = Math.round(w * LIQUID_DPR);
      const bh = Math.round(h * LIQUID_DPR);
      if (canvas.width !== bw || canvas.height !== bh) {
        canvas.width = bw;
        canvas.height = bh;
      }
      box = { w, h };
      return box;
    },
    get box() {
      return box;
    },
    /** Upload a 2D canvas (text mask or tile painting) as the layer texture. */
    setTexture(source) {
      const { gl } = g;
      if (!g.tex) g.tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, g.tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    },
    /**
     * @param {{x:number,y:number,r:number}[]} blobs  CSS-pixel coordinates within the box
     * @param {{ mode?: 0|1, ink?: number[], time?: number }} [opts]
     */
    draw(blobs, { mode = 0, ink = [0.05, 0.05, 0.05], time = 0 } = {}) {
      const { gl } = g;
      gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      const n = Math.min(MAX_BLOBS, blobs.length);
      pts.fill(0);
      for (let i = 0; i < n; i++) {
        pts[i * 3] = blobs[i].x;
        pts[i * 3 + 1] = blobs[i].y;
        pts[i * 3 + 2] = blobs[i].r;
      }
      gl.uniform2f(g.u('uRes'), gl.canvas.width, gl.canvas.height);
      gl.uniform1f(g.u('uDpr'), LIQUID_DPR);
      gl.uniform3fv(g.u('uPts'), pts);
      gl.uniform1i(g.u('uCount'), n);
      gl.uniform1f(g.u('uTime'), time);
      gl.uniform3f(g.u('uInk'), ink[0], ink[1], ink[2]);
      gl.uniform1i(g.u('uMode'), mode);
      gl.uniform1f(g.u('uHasTex'), g.tex ? 1 : 0);
      if (g.tex) {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, g.tex);
        gl.uniform1i(g.u('uTex'), 0);
      }
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    clear() {
      const { gl } = g;
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
    },
    dispose() {
      if (g.tex) {
        g.gl.deleteTexture(g.tex);
        g.tex = null;
      }
    },
  };
}

/** Paint an element's text, in white, into a mask canvas at its on-screen position. */
export function paintTextMask(ctx, el, origin) {
  const cs = getComputedStyle(el);
  const r = el.getBoundingClientRect();
  ctx.save();
  ctx.scale(LIQUID_DPR, LIQUID_DPR);
  ctx.fillStyle = '#fff';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  const ls = parseFloat(cs.letterSpacing);
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${Number.isNaN(ls) ? 0 : ls}px`;
  const m = ctx.measureText('Hg');
  const ascent = m.fontBoundingBoxAscent || parseFloat(cs.fontSize) * 0.8;
  const descent = m.fontBoundingBoxDescent || parseFloat(cs.fontSize) * 0.2;
  const pad = (r.height - (ascent + descent)) / 2;
  const raw = el.textContent || '';
  const txt =
    cs.textTransform === 'uppercase'
      ? raw.toUpperCase()
      : cs.textTransform === 'lowercase'
        ? raw.toLowerCase()
        : raw;
  ctx.fillText(txt, r.left - origin.left, r.top - origin.top + pad + ascent);
  ctx.restore();
}

/** Trail radius multiplier after `age` seconds: ink holds, then retracts with a tapered tip. */
export function inkLife(age, hold) {
  if (age < hold) return 1;
  const k = (age - hold) / 0.3;
  return k >= 1 ? 0 : 1 - k * k;
}

export const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const easeOut3 = (x) => 1 - Math.pow(1 - x, 3);
export const easeInOut3 = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

export function hexToInk(hex) {
  const v = hex.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(v.slice(i, i + 2), 16) / 255);
}
