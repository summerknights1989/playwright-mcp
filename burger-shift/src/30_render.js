/* ===== renderer: WebGL2, procedural PBR materials, shadow map, bloom ===== */
const GLSL_COMMON = `
float h13(vec3 p){ p=fract(p*.1031); p+=dot(p,p.yzx+33.33); return fract((p.x+p.y)*p.z); }
float vn(vec3 x){
  vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
  float a=h13(i),b=h13(i+vec3(1,0,0)),c=h13(i+vec3(0,1,0)),d=h13(i+vec3(1,1,0));
  float e=h13(i+vec3(0,0,1)),g=h13(i+vec3(1,0,1)),h=h13(i+vec3(0,1,1)),k=h13(i+vec3(1,1,1));
  return mix(mix(mix(a,b,f.x),mix(c,d,f.x),f.y),mix(mix(e,g,f.x),mix(h,k,f.x),f.y),f.z);
}
float fbm(vec3 p){ float s=0.,a=.5; for(int i=0;i<3;i++){ s+=a*vn(p); p*=2.03; a*=.5; } return s*1.14; }
float cell(vec2 q){ return h13(vec3(floor(q),7.0)); }
`;

const VS_MAIN = `#version 300 es
in vec3 aP; in vec3 aN; in vec2 aU;
uniform mat4 uVP, uM; uniform mat3 uN;
out vec3 vW; out vec3 vNn; out vec2 vU;
void main(){ vec4 w=uM*vec4(aP,1.); vW=w.xyz; vNn=normalize(uN*aN); vU=aU; gl_Position=uVP*w; }`;

const FS_SHADOW = `#version 300 es
precision mediump float; void main(){}`;

const FS_MAIN = `#version 300 es
precision highp float;
precision highp int;
in vec3 vW; in vec3 vNn; in vec2 vU;
uniform vec3 uCam, uAlb, uEmi, uTint;
uniform vec4 uMP;   // rough, metal, texId, scale
uniform vec4 uMP2;  // bump, p0, p1, time
uniform mat4 uLightVP;
uniform highp sampler2D uShadow;   // plain depth texture + manual PCF (widest driver support)
uniform vec3 uLightDir, uLightCol, uAmbS, uAmbG;
uniform vec4 uL0, uL1, uL2;   // xyz pos, w radius
uniform vec4 uLC0, uLC1, uLC2; // rgb * intensity
out vec4 oCol;
${GLSL_COMMON}

vec3 skyTex(vec3 p){
  float g = clamp((p.y+2.0)/14.0, 0.0, 1.0);
  vec3 c = mix(vec3(.42,.26,.2), vec3(.05,.06,.13), pow(g,.7));
  c += vec3(.5,.22,.06)*pow(max(0.0,1.0-abs(p.y-1.1)/4.5),3.0);
  // distant buildings + lit windows
  float b = vn(vec3(floor(p.x*0.5),0.0,1.0));
  float hgt = 1.5+b*5.0;
  if(p.y < hgt){
    c = vec3(.03,.035,.05) + vec3(.05,.04,.04)*fbm(vec3(p.x*3.0,p.y*3.0,2.0));
    vec2 wq = floor(vec2(p.x*3.4, p.y*3.4));
    float lit = step(0.72, cell(wq));
    c += vec3(1.0,.66,.3)*lit*0.5*(1.0-smoothstep(hgt-0.6,hgt,p.y));
  }
  // bokeh street lights
  for(int i=0;i<5;i++){
    vec2 sp = vec2(-18.0+float(i)*9.0 + 3.0*sin(float(i)), 0.6+float(i%3)*1.1);
    float d = length((p.xy-sp)/vec2(2.2,2.2));
    c += vec3(1.0,.55,.2)*(1.0-smoothstep(0.0,1.0,d))*0.55;
  }
  return c*1.35;
}

vec3 pattern(int id, vec3 p, vec2 q, inout float h){
  if(id==1){ float n=fbm(p*1.35); h=n*0.35; return vec3(1.0)*(0.9+0.15*n)*vec3(1.0,.98,.95); }
  if(id==2){ // white subway tile
    vec2 g=abs(fract(q*vec2(3.2,6.4))-0.5);
    float grout=smoothstep(0.44,0.5,max(g.x,g.y));
    float idv=cell(floor(q*vec2(3.2,6.4)));
    h=grout*0.32+idv*0.04;
    vec3 c=mix(vec3(.94,.94,.9),vec3(.78,.79,.77),grout);
    return c*(0.97+0.05*idv)*(0.96+0.08*fbm(p*8.0));
  }
  if(id==3){ // quarry tile floor
    vec2 g=abs(fract(q*1.15)-0.5); float grout=smoothstep(0.44,0.5,max(g.x,g.y));
    float idv=cell(floor(q*1.15));
    float n=fbm(p*5.0);
    h=grout*0.24;
    vec3 c=mix(vec3(.42,.24,.14),vec3(.2,.14,.11),idv);
    c=mix(c,vec3(.28,.26,.24),grout);
    return c*(0.85+0.3*n);
  }
  if(id==4){ // wood grain
    float rings=sin((q.y*9.0+fbm(vec3(q.x*1.5,q.y*0.6,3.0))*7.0)*3.0);
    float n=fbm(vec3(q.x*2.0,q.y*22.0,1.0));
    h=n*0.5+rings*0.08;
    vec3 c=mix(vec3(.21,.11,.05),vec3(.42,.24,.12),smoothstep(-0.3,0.9,n+rings*.25));
    c*=0.85+0.3*fbm(vec3(q.x*9.0,q.y*40.0,2.0));
    return c;
  }
  if(id==5){ // brushed stainless
    float n=fbm(vec3(q.x*3.0,q.y*42.0,5.0));
    float smudge=fbm(vec3(q.x*1.4,q.y*1.4,1.0));
    h=n*0.06;
    return vec3(.86,.88,.9)*(0.9+0.16*n)*(0.93+0.14*smudge);
  }
  if(id==6){ // bun crust + sesame
    vec2 sc=q*11.0; vec2 fi=fract(sc)-0.5; float r=length(fi*vec2(1.0,1.5));
    float seed=(1.0-smoothstep(0.14,0.20,r))*step(0.55,cell(floor(sc)));
    float n=fbm(p*10.0);
    h=n*0.5+seed*1.2;
    vec3 c=mix(vec3(.5,.26,.1),vec3(.8,.5,.22),0.4+0.5*n);
    c=mix(c,vec3(.95,.86,.66),seed);
    return c*(0.92+0.2*n);
  }
  if(id==7){ // patty: char + grill ridges
    float ridge=0.5+0.5*sin(q.x*46.0);
    float n=fbm(p*26.0);
    h=(ridge*0.5+n*1.4)*0.5;
    vec3 c=mix(vec3(.19,.1,.06),vec3(.36,.19,.1),n);
    c=mix(c,vec3(.1,.07,.05),ridge*0.35);
    return c;
  }
  if(id==8){ float n=fbm(p*14.0); h=n*0.5; return vec3(1.0,.72,.18)*(0.9+0.2*n); }
  if(id==9){ // lettuce
    float n=fbm(p*30.0); h=n*1.4;
    return mix(vec3(.32,.6,.14),vec3(.56,.78,.24),n)*(0.92+0.2*n);
  }
  if(id==10){ float n=fbm(p*20.0); h=n*0.7; return mix(vec3(.62,.08,.05),vec3(.85,.2,.1),n); }
  if(id==11){ float n=fbm(p*7.0); h=n*0.15; return vec3(.93,.93,.9)*(0.96+0.06*n); }
  if(id==12){ // vinyl / fabric weave
    float w=sin(q.x*110.0)*sin(q.y*110.0);
    float n=fbm(p*18.0);
    h=w*0.09+n*0.25;
    return vec3(0.92+0.1*w)*(0.92+0.14*n);
  }
  if(id==13){ float n=fbm(p*24.0); h=n; return mix(vec3(.1,.24,.06),vec3(.34,.52,.16),n); }
  if(id==14){ float n=fbm(vec3(q.x*40.0,q.y*40.0,2.0)); h=n*0.3; return vec3(.93,.9,.84)*(0.93+0.12*n); }
  if(id==15){ float n=fbm(p*40.0); h=n*0.3; return vec3(.95,.85,.8)*(0.9+0.2*n); }
  if(id==16){ // fries: salted, oily
    float n=fbm(p*26.0);
    h=n;
    vec3 c=mix(vec3(.95,.7,.26),vec3(1.0,.86,.5),n);
    return c;
  }
  if(id==17){ float n=fbm(p*2.2); h=n*0.5; return vec3(.42,.41,.39)*(0.85+0.3*n); }
  return vec3(1.0);
}

vec3 envProbe(vec3 R, float rough){
  float up=R.y*0.5+0.5;
  vec3 c=mix(vec3(.02,.018,.016),vec3(.14,.115,.09),up);
  c+=vec3(1.0,.6,.28)*pow(max(0.0,dot(R,normalize(vec3(0.0,.85,.3)))),4.0)*0.35;
  c+=vec3(.3,.42,.7)*pow(max(0.0,dot(R,normalize(vec3(.1,.1,-1.0)))),3.0)*0.28;
  return mix(c, vec3((c.r+c.g+c.b)/3.0), rough*rough);
}
vec3 brdf(vec3 N, vec3 V, vec3 L, vec3 lc, vec3 alb, float rough, float metal, float sh){
  float ndl=max(dot(N,L),0.0);
  if(ndl<=0.0) return vec3(0.0);
  vec3 H=normalize(V+L);
  float a=max(rough*rough,0.003);
  float ndh=max(dot(N,H),0.0), ndv=max(dot(N,V),1e-3);
  float d=a*a/(3.14159*pow(ndh*ndh*(a*a-1.0)+1.0,2.0)+1e-6);
  float k=a*0.5;
  float g=(ndl/(ndl*(1.0-k)+k))*(ndv/(ndv*(1.0-k)+k));
  vec3 f0=mix(vec3(0.04),alb,metal);
  vec3 F=f0+(1.0-f0)*pow(1.0-max(dot(H,V),0.0),5.0);
  vec3 spec=d*g*F/(4.0*ndv*ndl+1e-4);
  vec3 diff=(1.0-F)*(1.0-metal)*alb*0.3183;
  return (diff+spec)*lc*ndl*sh;
}
vec3 pointLight(vec4 lp, vec4 lc, vec3 P, vec3 N, vec3 V, vec3 alb, float rough, float metal){
  vec3 d=lp.xyz-P; float dist2=dot(d,d); float rad=lp.w;
  vec3 ldir=d/max(sqrt(dist2),1e-4);
  float att=clamp(1.0-dist2/(rad*rad),0.0,1.0); att*=att;
  return brdf(N,V,ldir,lc.rgb*lc.a*att*2.2,alb,rough,metal,1.0);
}
float shadowAt(vec3 P, vec3 N){
  vec4 lp=uLightVP*vec4(P+N*0.035,1.0);
  vec3 pc=lp.xyz/lp.w*0.5+0.5;
  if(pc.x<0.002||pc.x>0.998||pc.y<0.002||pc.y>0.998||pc.z>1.0) return 1.0;
  float s=0.0, tex=1.0/2048.0;
  float nl=max(dot(N,uLightDir),0.0);
  float bias=0.0009+0.0042*(1.0-nl);
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){
    float d=texture(uShadow, pc.xy+vec2(float(x),float(y))*tex*1.35).r;
    s += (pc.z-bias <= d) ? 1.0 : 0.0;
  }
  return s/9.0;
}

void main(){
  vec3 N=normalize(vNn);
  vec3 V=normalize(uCam-vW);
  int id=int(uMP.z+0.5);
  float scale=uMP.w, rough=uMP.x, metal=uMP.y, bump=uMP2.x*max(uMP2.w,0.0);
  vec2 q = abs(N.y)>0.55 ? vW.xz : (abs(N.x)>0.55 ? vW.zy : vW.xy);
  if(id==18){ oCol=vec4(skyTex(vW),1.0); return; }
  float h=0.0;
  vec3 tex = pattern(id, vW*scale, q*scale, h);
  vec3 alb = uAlb * uTint * tex;
  // dynamic tints
  float p0=uMP2.y, p1=uMP2.z;
  if(id==7){
    // doneness: 0 raw .. 0.85 perfect .. 1.4 burnt
    vec3 raw=vec3(.62,.29,.27), cooked=vec3(.42,.22,.12), burnt=vec3(.08,.06,.05);
    float t=p0;
    vec3 meat = t<0.7 ? mix(raw,cooked,clamp(t/0.7,0.0,1.0)) : mix(cooked,burnt,clamp((t-0.7)/0.7,0.0,1.0));
    alb *= mix(vec3(1.0), meat/vec3(.3,.16,.09), 0.85);
  }
  if(id==16){ alb *= mix(vec3(.75,.62,.45), vec3(1.0), clamp(p0,0.0,1.0)); alb=mix(alb,vec3(.16,.12,.08),clamp(p0-1.0,0.0,1.0)); }
  // calm down the height output for bump
  // Bump from screen-space derivatives. The height gradient must be divided by the
  // pixel footprint in metres and scaled to a real world height, otherwise every
  // pattern edge (grout, seams, sesame) turns the normal on its side and draws a line.
  vec3 dpdx=dFdx(vW), dpdy=dFdy(vW);
  vec3 r1=cross(dpdy,N), r2=cross(N,dpdx);
  float det=dot(dpdx,r1);
  vec3 grad=(dFdx(h)*r1+dFdy(h)*r2)*(det<0.0?-1.0:1.0)/max(abs(det),1e-7);
  grad*=bump*0.0055;
  float glen=length(grad);
  if(glen>0.40) grad*=0.40/glen;
  N=normalize(N-grad);
  float sh=shadowAt(vW,N);
  vec3 col=brdf(N,V,uLightDir,uLightCol,alb,rough,metal,sh);
  col+=pointLight(uL0,uLC0,vW,N,V,alb,rough,metal);
  col+=pointLight(uL1,uLC1,vW,N,V,alb,rough,metal);
  col+=pointLight(uL2,uLC2,vW,N,V,alb,rough,metal);
  vec3 amb=mix(uAmbG,uAmbS,N.y*0.5+0.5);
  col+=alb*amb*(0.75+0.25*sh);
  vec3 R=reflect(-V,N);
  vec3 f0=mix(vec3(0.04),alb,metal);
  float ndv=max(dot(N,V),0.0);
  vec3 Fe=f0+(max(vec3(1.0-rough),f0)-f0)*pow(1.0-ndv,5.0);
  col+=envProbe(R,rough)*Fe*(1.0-rough*0.45)*mix(0.35,1.0,metal);
  col+=uEmi*3.0*p1;
  oCol=vec4(col,1.0);
}`;

const VS_PART = `#version 300 es
in vec3 aPos; in vec4 aCol; in float aSize; in float aRot;
uniform mat4 uVP; uniform vec3 uR, uU;
out vec2 vUv; out vec4 vCol;
void main(){
  float c=cos(aRot), s=sin(aRot);
  vec2 cor=vec2(float(gl_VertexID==1||gl_VertexID==2)*2.0-1.0, float(gl_VertexID>1)*2.0-1.0);
  cor=vec2(cor.x*c-cor.y*s, cor.x*s+cor.y*c);
  vUv=cor*0.5+0.5; vCol=aCol;
  gl_Position=uVP*vec4(aPos+(uR*cor.x+uU*cor.y)*aSize,1.0);
}`;
const FS_PART = `#version 300 es
precision mediump float;
in vec2 vUv; in vec4 vCol; uniform float uSoft;
out vec4 o;
void main(){
  float d=length(vUv-.5)*2.0;
  float a=1.0-smoothstep(0.05,1.0,d);
  a*=smoothstep(0.0,uSoft,d*0.5+0.5);
  o=vec4(vCol.rgb*vCol.a*a, vCol.a*a);
}`;

const VS_QUAD = `#version 300 es
in vec2 aP; out vec2 vUv; void main(){ vUv=aP*0.5+0.5; gl_Position=vec4(aP,0.,1.); }`;
const FS_QUAD = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uA, uB;
uniform int uMode;
uniform vec2 uRes;
uniform float uAmt, uExpo, uTime;
out vec4 o;
vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14),0.0,1.0); }
void main(){
  vec2 uv=vUv;
  if(uMode==0){ // bright pass downsample
    vec3 c=texture(uA,uv).rgb;
    c=max(c-0.85,0.0);
    o=vec4(c,1.0);
  } else if(uMode==1){ // blur
    vec2 px=uAmt/uRes;
    vec3 c=texture(uA,uv).rgb*0.227;
    c+=texture(uA,uv+vec2(1.3846,0.0)*px).rgb*0.3162;
    c+=texture(uA,uv-vec2(1.3846,0.0)*px).rgb*0.3162;
    c+=texture(uA,uv+vec2(3.2308,0.0)*px).rgb*0.0702;
    c+=texture(uA,uv-vec2(3.2308,0.0)*px).rgb*0.0702;
    o=vec4(c,1.0);
  } else if(uMode==2){ // vertical blur
    vec2 px=uAmt/uRes;
    vec3 c=texture(uA,uv).rgb*0.227;
    c+=texture(uA,uv+vec2(0.0,1.3846)*px).rgb*0.3162;
    c+=texture(uA,uv-vec2(0.0,1.3846)*px).rgb*0.3162;
    c+=texture(uA,uv+vec2(0.0,3.2308)*px).rgb*0.0702;
    c+=texture(uA,uv-vec2(0.0,3.2308)*px).rgb*0.0702;
    o=vec4(c,1.0);
  } else { // composite
    vec2 d=uv-0.5;
    float ca=dot(d,d)*0.0016*uAmt;
    vec3 c;
    c.r=texture(uA,uv+d*ca).r;
    c.g=texture(uA,uv).g;
    c.b=texture(uA,uv-d*ca).b;
    vec3 b=texture(uB,uv).rgb;
    c+=b*0.55;
    c*=uExpo;
    c=aces(c);
    float vig=1.0-smoothstep(0.35,1.05,length(d)*1.45);
    c*=mix(1.0,vig,0.55);
    c=pow(max(c,0.0),vec3(1.0/2.2));
    float g=fract(sin(dot(uv*uRes+uTime,vec2(12.9898,78.233)))*43758.5453);
    c+=(g-0.5)*0.012;
    o=vec4(c,1.0);
  }
}`;

function compile(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src); gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(s);
    console.error('shader error', log, src.split('\n').map((l, i) => (i + 1) + ': ' + l).join('\n'));
    throw new Error(log || 'shader');
  }
  return s;
}
function program(gl, vs, fs) {
  const p = gl.createProgram();
  gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, vs));
  gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {};
  const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const info = gl.getActiveUniform(p, i); u[info.name.replace('[0]', '')] = gl.getUniformLocation(p, info.name); }
  return { p, u };
}

function Renderer(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: true, powerPreference: 'high-performance', stencil: false });
  if (!gl) throw new Error('WebGL2 unavailable');
  this.gl = gl; this.canvas = canvas;
  this.hdr = !!gl.getExtension('EXT_color_buffer_float');
  const P = this.P = {
    main: program(gl, VS_MAIN, FS_MAIN),
    shadow: program(gl, VS_MAIN, FS_SHADOW),
    part: program(gl, VS_PART, FS_PART),
    quad: program(gl, VS_QUAD, FS_QUAD)
  };
  this.vaoQuad = gl.createVertexArray();
  gl.bindVertexArray(this.vaoQuad);
  const qb = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, qb);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);
  // shadow map
  this.shadowTex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, 2048, 2048, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  this.shadowFB = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFB);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shadowTex, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  // particle instance buffer
  this.partVao = gl.createVertexArray();
  gl.bindVertexArray(this.partVao);
  this.partVbo = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, this.partVbo);
  const stride = 9 * 4;
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, stride, 0); gl.vertexAttribDivisor(0, 1);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, stride, 12); gl.vertexAttribDivisor(1, 1);
  gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.FLOAT, false, stride, 28); gl.vertexAttribDivisor(2, 1);
  gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 1, gl.FLOAT, false, stride, 32); gl.vertexAttribDivisor(3, 1);
  gl.bindVertexArray(null);
  this.meshes = {};
  this.calls = [];
  this.camR = [1, 0, 0]; this.camU = [0, 1, 0];
  this.quality = 1;
  this.expo = 1;
  this.resize();
}

Renderer.prototype.resize = function () {
  const c = this.canvas, cap = this.quality >= 1 ? (this.capDpr || 1.75) : 1.0;
  const dpr = Math.min(cap, window.devicePixelRatio || 1);
  const w = Math.max(2, Math.floor(c.clientWidth * dpr)), h = Math.max(2, Math.floor(c.clientHeight * dpr));
  if (w === this.W && h === this.H) return;
  this.W = w; this.H = h; c.width = w; c.height = h;
  const gl = this.gl;
  if (this.sceneFB) {
    for (const f of [this.sceneFB, this.bloomA, this.bloomB]) gl.deleteFramebuffer(f);
    for (const t of [this.sceneTex, this.bloomTexA, this.bloomTexB]) gl.deleteTexture(t);
    if (this.sceneDepth) gl.deleteRenderbuffer(this.sceneDepth);
  }
  const mkTex = (w2, h2, internal) => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, internal, w2, h2, 0, gl.RGBA, this.hdr ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  };
  const internal = this.hdr ? gl.RGBA16F : gl.RGBA8;
  this.sceneTex = mkTex(w, h, internal);
  this.sceneFB = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, this.sceneFB);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.sceneTex, 0);
  this.sceneDepth = gl.createRenderbuffer();
  gl.bindRenderbuffer(gl.RENDERBUFFER, this.sceneDepth);
  gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.sceneDepth);
  const bw = Math.max(2, w >> 1), bh = Math.max(2, h >> 1);
  this.bloomTexA = mkTex(bw, bh, internal);
  this.bloomFB = this.bloomA = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomA);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.bloomTexA, 0);
  this.bloomTexB = mkTex(bw, bh, internal);
  this.bloomB = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomB);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.bloomTexB, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  this.bw = bw; this.bh = bh;
  // If the float target is not actually renderable on this driver, drop to 8-bit and rebuild once.
  if (this.hdr && typeof gl.checkFramebufferStatus === 'function') {
    let ok = true;
    for (const f of [this.sceneFB, this.bloomA, this.bloomB]) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) ok = false;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    if (!ok) { this.hdr = false; this.resize(); }
  }
};

Renderer.prototype.mesh = function (name, geo) {
  if (this.meshes[name]) return this.meshes[name];
  const gl = this.gl;
  const nv = geo.p.length / 3;
  const data = new Float32Array(nv * 8);
  for (let i = 0; i < nv; i++) {
    data[i * 8] = geo.p[i * 3]; data[i * 8 + 1] = geo.p[i * 3 + 1]; data[i * 8 + 2] = geo.p[i * 3 + 2];
    data[i * 8 + 3] = geo.n[i * 3]; data[i * 8 + 4] = geo.n[i * 3 + 1]; data[i * 8 + 5] = geo.n[i * 3 + 2];
    data[i * 8 + 6] = geo.u[i * 2]; data[i * 8 + 7] = geo.u[i * 2 + 1];
  }
  const idx = new Uint32Array(geo.i);
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 32, 0);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 32, 12);
  gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 32, 24);
  const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
  gl.bindVertexArray(null);
  const m = { vao, count: idx.length };
  this.meshes[name] = m;
  return m;
};

Renderer.prototype.uploadWorld = function (batches) {
  const gl = this.gl;
  let tri = 0;
  for (const k in batches) {
    const m = this.mesh('w' + k, batches[k]);
    m.mat = +k;
    this.batchList = this.batchList || [];
    this.batchList.push(m);
    tri += m.count / 3;
  }
  this.worldTris = tri;
};

/* draw call list for the frame: {m:mesh, mat, M, tint, p0, p1} */
Renderer.prototype.begin = function () { this.calls.length = 0; };
Renderer.prototype.draw = function (mesh, mat, M, tint, p0, p1) {
  this.calls.push({ m: mesh, mat, M, tint: tint || [1, 1, 1], p0: p0 || 0, p1: p1 == null ? 1 : p1 });
};

Renderer.prototype.render = function (cam, lightVP, particles, time) {
  const gl = this.gl, P = this.P;
  const vp = M4.mul(cam.proj, cam.view);
  gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
  gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); gl.frontFace(gl.CCW);
  /* shadow pass */
  gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFB);
  gl.viewport(0, 0, 2048, 2048);
  gl.colorMask(false, false, false, false);
  gl.clear(gl.DEPTH_BUFFER_BIT);
  gl.useProgram(P.shadow.p);
  gl.uniformMatrix4fv(P.shadow.u.uVP, false, lightVP);
  this.drawPass(P.shadow, lightVP, true);
  gl.colorMask(true, true, true, true);
  /* main pass */
  gl.bindFramebuffer(gl.FRAMEBUFFER, this.sceneFB);
  gl.viewport(0, 0, this.W, this.H);
  gl.clearColor(0.01, 0.01, 0.015, 1);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.useProgram(P.main.p);
  const u = P.main.u;
  gl.uniformMatrix4fv(u.uVP, false, vp);
  gl.uniform3fv(u.uCam, cam.pos);
  gl.uniformMatrix4fv(u.uLightVP, false, lightVP);
  gl.uniform3fv(u.uLightDir, cam.light.dir);
  gl.uniform3fv(u.uLightCol, cam.light.col);
  gl.uniform3fv(u.uAmbS, cam.amb[0]);
  gl.uniform3fv(u.uAmbG, cam.amb[1]);
  gl.uniform4fv(u.uL0, cam.lights[0].pos);
  gl.uniform4fv(u.uLC0, cam.lights[0].col);
  gl.uniform4fv(u.uL1, cam.lights[1].pos);
  gl.uniform4fv(u.uLC1, cam.lights[1].col);
  gl.uniform4fv(u.uL2, cam.lights[2].pos);
  gl.uniform4fv(u.uLC2, cam.lights[2].col);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
  gl.uniform1i(u.uShadow, 0);
  this.drawPass(P.main, vp, false);
  /* particles */
  if (particles && particles.length) this.drawParticles(particles, vp, cam);
  /* bloom + composite */
  const Q = P.quad, qu = Q.u;
  gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
  gl.bindVertexArray(this.vaoQuad);
  gl.useProgram(Q.p);
  gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomA);
  gl.viewport(0, 0, this.bw, this.bh);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.sceneTex);
  gl.uniform1i(qu.uA, 0); gl.uniform1i(qu.uMode, 0);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomB);
  gl.bindTexture(gl.TEXTURE_2D, this.bloomTexA);
  gl.uniform1i(qu.uMode, 1); gl.uniform2f(qu.uRes, this.bw, this.bh); gl.uniform1f(qu.uAmt, 1.0);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomA);
  gl.bindTexture(gl.TEXTURE_2D, this.bloomTexB);
  gl.uniform1i(qu.uMode, 2);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.viewport(0, 0, this.W, this.H);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.sceneTex);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.bloomTexA);
  gl.uniform1i(qu.uA, 0); gl.uniform1i(qu.uB, 1); gl.uniform1i(qu.uMode, 3);
  gl.uniform2f(qu.uRes, this.W, this.H); gl.uniform1f(qu.uExpo, this.expo || 1); gl.uniform1f(qu.uTime, time || 0); gl.uniform1f(qu.uAmt, 1.0);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindVertexArray(null);
};

Renderer.prototype.drawPass = function (prog, vp, isShadow) {
  const gl = this.gl, u = prog.u;
  const setUniforms = (mesh, mat, M, tint, p0, p1) => {
    const mt = MATS[mat] || MATS[0];
    gl.uniformMatrix4fv(u.uM, false, M);
    if (u.uN) gl.uniformMatrix3fv(u.uN, false, M4.normalMat(M));
    if (!u.uM) return;
    if (isShadow) return;
    gl.uniform3fv(u.uAlb, mt.c);
    gl.uniform3fv(u.uEmi, mt.em);
    gl.uniform3fv(u.uTint, tint);
    gl.uniform4f(u.uMP, mt.ro, mt.me, mt.tx, mt.sc);
    gl.uniform4f(u.uMP2, mt.bs, p0, p1, this.bumpMul == null ? 1 : this.bumpMul);
  };
  for (const m of (this.batchList || [])) {
    gl.bindVertexArray(m.vao);
    setUniforms(m, m.mat, M4.trs(0, 0, 0, 0, 0, 0), [1, 1, 1], 0, 1);
    gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_INT, 0);
  }
  for (const c of this.calls) {
    gl.bindVertexArray(c.m.vao);
    setUniforms(c.m, c.mat, c.M, c.tint, c.p0, c.p1);
    gl.drawElements(gl.TRIANGLES, c.m.count, gl.UNSIGNED_INT, 0);
  }
  gl.bindVertexArray(null);
};

Renderer.prototype.drawParticles = function (list, vp, cam) {
  const gl = this.gl, P = this.P.part, u = P.u;
  const n = Math.min(list.length, 900);
  let arr = this.partArr || (this.partArr = new Float32Array(900 * 9));
  for (let i = 0; i < n; i++) {
    const p = list[i], o = i * 9;
    arr[o] = p.x; arr[o + 1] = p.y; arr[o + 2] = p.z;
    arr[o + 3] = p.r; arr[o + 4] = p.g; arr[o + 5] = p.b; arr[o + 6] = p.a;
    arr[o + 7] = p.s; arr[o + 8] = p.rot || 0;
  }
  gl.bindVertexArray(this.partVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, this.partVbo);
  gl.bufferData(gl.ARRAY_BUFFER, arr.subarray(0, n * 9), gl.DYNAMIC_DRAW);
  gl.useProgram(P.p);
  gl.uniformMatrix4fv(u.uVP, false, vp);
  gl.uniform3fv(u.uR, cam.right);
  gl.uniform3fv(u.uU, cam.up);
  gl.uniform1f(u.uSoft, 0.35);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.depthMask(false);
  gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
  gl.depthMask(true);
  gl.disable(gl.BLEND);
  gl.bindVertexArray(null);
};
