/* headless fakes: DOM + WebGL2 with argument validation, enough to run the real game code */

const num = v => typeof v === 'number' && Number.isFinite(v);
function needArr(v, n, name) {
  if (!v || typeof v.length !== 'number' || v.length < n) throw new Error(`${name}: bad value (${v && v.constructor && v.constructor.name} len ${v && v.length})`);
  for (let i = 0; i < n; i++) if (!num(v[i])) throw new Error(`${name}: non-finite at ${i}`);
}
function needNum(v, name) { if (!num(v)) throw new Error(`${name}: expected number, got ${v}`); return v; }

export function makeGL() {
  let idc = 1;
  const mk = kind => ({ __kind: kind, id: idc++ });
  const gl = { __stats: { draws: 0, uniforms: 0, textures: 0, buffers: 0, programs: 0, errors: [] } };
  const shaders = new Map(), programs = new Map(), texData = new Map(), bufSizes = new Map();
  // constants
  const consts = ['DEPTH_TEST', 'LEQUAL', 'CULL_FACE', 'BACK', 'CCW', 'COLOR_BUFFER_BIT', 'DEPTH_BUFFER_BIT', 'TRIANGLES',
    'UNSIGNED_INT', 'TRIANGLE_STRIP', 'ARRAY_BUFFER', 'ELEMENT_ARRAY_BUFFER', 'STATIC_DRAW', 'DYNAMIC_DRAW', 'FLOAT',
    'VERTEX_SHADER', 'FRAGMENT_SHADER', 'COMPILE_STATUS', 'LINK_STATUS', 'ACTIVE_UNIFORMS', 'ACTIVE_ATTRIBUTES',
    'TEXTURE_2D', 'TEXTURE_MIN_FILTER', 'TEXTURE_MAG_FILTER', 'TEXTURE_WRAP_S', 'TEXTURE_WRAP_T', 'LINEAR',
    'CLAMP_TO_EDGE', 'DEPTH_COMPONENT24', 'DEPTH_COMPONENT', 'UNSIGNED_INT_24_8', 'FRAMEBUFFER', 'DEPTH_ATTACHMENT',
    'COLOR_ATTACHMENT0', 'RENDERBUFFER', 'RGBA', 'RGBA16F', 'RGBA8', 'HALF_FLOAT', 'UNSIGNED_BYTE', 'TEXTURE0',
    'TEXTURE1', 'ONE', 'ONE_MINUS_SRC_ALPHA', 'BLEND', 'SRC_ALPHA', 'COLOR', 'DEPTH_BUFFER_BIT', 'FRAMEBUFFER_COMPLETE',
    'COMPARE_REF_TO_TEXTURE', 'TEXTURE_COMPARE_MODE', 'TEXTURE_COMPARE_FUNC'];
  let c = 1;
  for (const k of consts) gl[k] = c++;
  gl.TEXTURE0 = 1000; gl.TEXTURE1 = 1001;

  const parseUniforms = prog => {
    const names = new Set();
    for (const s of programs.get(prog).shaders) {
      const src = shaders.get(s);
      for (const m of src.matchAll(/uniform\s+(?:highp|mediump|lowp\s+)?\w+\s+(\w+)/g)) names.add(m[1]);
    }
    return [...names];
  };
  gl.createShader = () => mk('shader');
  gl.shaderSource = (s, src) => shaders.set(s, src);
  gl.compileShader = () => { };
  gl.getShaderParameter = () => true;
  gl.getShaderInfoLog = () => '';
  gl.createProgram = () => { const p = mk('program'); programs.set(p, { shaders: [] }); gl.__stats.programs++; return p; };
  gl.attachShader = (p, s) => programs.get(p).shaders.push(s);
  gl.linkProgram = () => { };
  gl.getProgramParameter = (p, k) => {
    if (k === gl.ACTIVE_UNIFORMS) return parseUniforms(p).length;
    if (k === gl.ACTIVE_ATTRIBUTES) return 3;
    return true;
  };
  gl.getActiveUniform = (p, i) => ({ name: parseUniforms(p)[i] || ('x' + i), size: 1, type: gl.FLOAT });
  gl.getActiveAttrib = () => ({ name: 'aP', size: 1, type: gl.FLOAT });
  gl.getProgramInfoLog = () => '';
  gl.getUniformLocation = (p, name) => ({ __loc: name, prog: p });
  gl.useProgram = p => { if (!programs.has(p)) throw new Error('useProgram: unknown program'); };
  const chkLoc = (loc, name) => { if (loc != null && !loc.__loc) throw new Error(name + ': bad uniform location'); };
  const uni = name => (loc, a, b) => {
    chkLoc(loc, name); gl.__stats.uniforms++;
    if (name.startsWith('uniformMatrix4fv')) needArr(b, 16, name);
    else if (name.startsWith('uniformMatrix3fv')) needArr(b, 8, name);
    else if (name.startsWith('uniform4fv')) needArr(a, 4, name);
    else if (name.startsWith('uniform3fv')) needArr(a, 3, name);
    else if (name.startsWith('uniform1i')) needNum(a, name);
  };
  gl.uniformMatrix4fv = (loc, t, v) => { chkLoc(loc, 'matrix4'); gl.__stats.uniforms++; needArr(v, 16, 'uniformMatrix4fv'); };
  gl.uniformMatrix3fv = (loc, t, v) => { chkLoc(loc, 'matrix3'); gl.__stats.uniforms++; needArr(v, 9, 'uniformMatrix3fv'); };
  gl.uniform4fv = (loc, v) => { chkLoc(loc, 'v4'); gl.__stats.uniforms++; needArr(v, 4, 'uniform4fv'); };
  gl.uniform3fv = (loc, v) => { chkLoc(loc, 'v3'); gl.__stats.uniforms++; needArr(v, 3, 'uniform3fv'); };
  gl.uniform4f = (loc, a, b, c2, d) => { chkLoc(loc, 'f4'); gl.__stats.uniforms++; [a, b, c2, d].forEach(x => needNum(x, 'uniform4f')); };
  gl.uniform3f = (loc, a, b, c2) => { chkLoc(loc, 'f3'); [a, b, c2].forEach(x => needNum(x, 'uniform3f')); };
  gl.uniform2f = (loc, a, b) => { chkLoc(loc, 'f2'); [a, b].forEach(x => needNum(x, 'uniform2f')); };
  gl.uniform1f = (loc, a) => { chkLoc(loc, 'f1'); needNum(a, 'uniform1f'); };
  gl.uniform1i = (loc, a) => { chkLoc(loc, 'i1'); needNum(a, 'uniform1i'); };
  gl.createBuffer = () => { gl.__stats.buffers++; return mk('buffer'); };
  gl.bufferData = (t, d, u) => {
    if (d && typeof d.length !== 'number') throw new Error('bufferData: not array-like');
    if (d && typeof d === 'object' && d.length && typeof d[0] !== 'number') throw new Error('bufferData: non numeric data');
    gl.__stats.buffers++;
  };
  gl.bindBuffer = () => { };
  gl.createVertexArray = () => mk('vao');
  gl.bindVertexArray = () => { };
  gl.enableVertexAttribArray = i => needNum(i, 'enableVertexAttribArray');
  gl.vertexAttribPointer = (i, s, t, n, stride, off) => { needNum(i, 'attr'); needNum(s, 'attr size'); needNum(stride, 'attr stride'); needNum(off, 'attr offset'); };
  gl.vertexAttribDivisor = (i, d) => { needNum(i, 'divisor idx'); needNum(d, 'divisor'); };
  gl.createTexture = () => { gl.__stats.textures++; return mk('tex'); };
  gl.bindTexture = () => { };
  gl.texImage2D = (...a) => { if (a.some(x => x === undefined)) throw new Error('texImage2D: undefined arg'); };
  gl.texParameteri = (...a) => { };
  gl.createFramebuffer = () => mk('fbo');
  gl.bindFramebuffer = () => { };
  gl.checkFramebufferStatus = () => gl.FRAMEBUFFER_COMPLETE;
  gl.framebufferTexture2D = (...a) => { if (a.some(x => x === undefined)) throw new Error('framebufferTexture2D: undefined arg'); };
  gl.framebufferRenderbuffer = (...a) => { if (a.some(x => x === undefined)) throw new Error('framebufferRenderbuffer: undefined arg'); };
  gl.createRenderbuffer = () => mk('rbo');
  gl.bindRenderbuffer = () => { };
  gl.renderbufferStorage = (...a) => { if (a.some(x => x === undefined)) throw new Error('renderbufferStorage: undefined arg'); };
  gl.getExtension = () => ({});
  gl.viewport = (x, y, w, h) => { if (!(w > 0 && h > 0)) throw new Error('viewport: bad size ' + w + 'x' + h); };
  gl.clearColor = () => { };
  gl.clear = () => { };
  gl.clearDepth = () => { };
  gl.enable = () => { };
  gl.disable = () => { };
  gl.depthFunc = () => { };
  gl.depthMask = () => { };
  gl.colorMask = () => { };
  gl.cullFace = () => { };
  gl.frontFace = () => { };
  gl.blendFunc = () => { };
  gl.activeTexture = u => needNum(u, 'activeTexture');
  gl.drawElements = (m, cnt, t, o) => {
    needNum(cnt, 'drawElements count'); needNum(o, 'drawElements offset');
    if (cnt <= 0) throw new Error('drawElements: zero count');
    gl.__stats.draws++;
  };
  gl.drawArrays = (m, f, cnt) => { needNum(cnt, 'drawArrays count'); gl.__stats.draws++; };
  gl.drawArraysInstanced = (m, f, cnt, inst) => { needNum(cnt, 'count'); needNum(inst, 'instances'); gl.__stats.draws++; };
  gl.deleteTexture = () => { };
  gl.deleteFramebuffer = () => { };
  gl.deleteRenderbuffer = () => { };
  gl.getParameter = () => 'fake';
  return gl;
}

export function makeEnv() {
  const gl = makeGL();
  const listeners = {};
  const mkEl = (tag, id) => {
    const el = {
      id, tagName: tag, style: {}, dataset: {}, innerHTML: '', textContent: '', width: 1280, height: 720,
      clientWidth: 1280, clientHeight: 720, children: [], firstElementChild: null,
      classList: { _s: new Set(), add(c) { this._s.add(c); }, remove(c) { this._s.delete(c); }, contains(c) { return this._s.has(c); }, toggle(c) { this._s.has(c) ? this._s.delete(c) : this._s.add(c); } },
      addEventListener() { }, removeEventListener() { }, appendChild(c) { this.children.push(c); }, insertAdjacentHTML() { },
      querySelectorAll() { return []; }, querySelector() { return null; }, closest() { return null; },
      getBoundingClientRect() { return { left: 0, top: 0, width: 118, height: 118 }; },
      setPointerCapture() { }, requestPointerLock() { }, getContext(kind) { return kind === 'webgl2' ? gl : null; }
    };
    Object.defineProperty(el, 'innerHTML', {
      get() { return this._html || ''; },
      set(v) { this._html = v; this.firstElementChild = v ? mkEl('div', 'panel') : null; }
    });
    return el;
  };
  const els = {};
  const document = {
    getElementById(id) { return els[id] || (els[id] = mkEl('div', id)); },
    createElement(tag) { return mkEl(tag); },
    addEventListener(t, f) { (listeners[t] = listeners[t] || []).push(f); },
    exitPointerLock() { }, pointerLockElement: null, hidden: false,
    body: mkEl('body', 'body'), documentElement: mkEl('html', 'html'),
    querySelectorAll() { return []; }
  };
  const timers = [];
  const window = {
    devicePixelRatio: 2, innerWidth: 1280, innerHeight: 720,
    addEventListener(t, f) { (listeners[t] = listeners[t] || []).push(f); },
    AudioContext: function FakeAudioContext() {
      // smallest thing that satisfies the Web Audio calls the game makes
      const param = () => ({ value: 0, setValueAtTime() { }, linearRampToValueAtTime() { }, exponentialRampToValueAtTime() { } });
      const node = () => ({ connect() { }, disconnect() { }, gain: param(), frequency: param(), Q: param(), pan: param(), type: '', buffer: null, start() { }, stop() { }, loop: false });
      return {
        sampleRate: 48000, currentTime: 0, state: 'running', destination: node(),
        createGain: node, createBiquadFilter: node, createOscillator: node, createBufferSource: node,
        createStereoPanner: node, createDynamicsCompressor: node,
        createBuffer: (ch, len) => ({ getChannelData: () => new Float32Array(len) }),
        resume() { }
      };
    },
    localStorage: { getItem: () => null, setItem: () => { } },
    requestAnimationFrame(f) { timers.push(f); return timers.length; },
    performance: { now: () => Date.now() },
    document,
    navigator: { maxTouchPoints: 0 },
    location: { search: '' }
  };
  return { gl, els, document, window, listeners, timers };
}
