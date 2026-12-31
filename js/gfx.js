import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
const Grade = {
  uniforms: { tDiffuse: { value: null }, uBlur: { value: 0 }, uN: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uBlur,uN; varying vec2 vUv;
  void main(){ vec2 c=vec2(.5,.46), d=vUv-c; float r=length(d*vec2(1.25,1.)); float m=smoothstep(.2,.78,r); vec3 col;
    float ab=uN*.007*m; col=vec3(texture2D(tDiffuse,vUv+d*ab).r,texture2D(tDiffuse,vUv).g,texture2D(tDiffuse,vUv-d*ab).b);
    if(uBlur>.01){ vec3 s=col; float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453); for(int i=0;i<9;i++){ s+=min(texture2D(tDiffuse,vUv-d*uBlur*m*(float(i)+j)*.017).rgb,vec3(4.)); } col=mix(col,s/10.,min(1.,m*1.6)); }
    float l=dot(col,vec3(.3,.59,.11)); col=mix(vec3(l),col,1.16); col*=mix(vec3(.93,1.,1.1),vec3(1.06,1.,.95),smoothstep(.05,.7,l)); col+=vec3(.002,.004,.009); col+=vec3(.0,.03,.11)*uN*m;
    col*=1.-smoothstep(.42,.98,r)*.5; gl_FragColor=vec4(max(col,0.),1.); }`,
};
// Um único pixel inválido (NaN/infinito) vira um bloco preto enorme quando o brilho o espalha. Aqui ele morre antes do bloom.
const Limpa = { uniforms: { tDiffuse: { value: null } }, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 vUv; float f(float x){ return x>0. ? min(x,40.) : 0.; } void main(){ vec3 c=texture2D(tDiffuse,vUv).rgb; gl_FragColor=vec4(f(c.r),f(c.g),f(c.b),1.); }' };
export class Gfx {
  constructor(renderer, scene, camera, { quality = 'media' } = {}) { this.r = renderer; this.scene = scene; this.camera = camera; this.sp = this.ni = 0; const s = renderer.getSize(new THREE.Vector2()); this.w = s.x; this.h = s.y; this.setQuality(quality); }
  setQuality(q) { this.q = q; this._free(); if (q !== 'baixa') this._build(); }
  _free() { if (!this.c) return; for (const p of this.c.passes) p.dispose?.(); this.c.dispose(); this.c = null; }
  _build() {
    const pr = this.r.getPixelRatio(), hi = this.q === 'alta', rt = new THREE.WebGLRenderTarget(Math.max(1, this.w * pr), Math.max(1, this.h * pr), { type: THREE.HalfFloatType, samples: hi ? 4 : 2 }); const c = this.c = new EffectComposer(this.r, rt); c.setPixelRatio(pr);
    this.rp = new RenderPass(this.scene, this.camera); c.addPass(this.rp); c.addPass(new ShaderPass(Limpa)); const b = this.bloom = new UnrealBloomPass(new THREE.Vector2(this.w / 2, this.h / 2), .42, .55, .92), ss = b.setSize.bind(b); b.setSize = (w, h) => ss(Math.max(16, w / (hi ? 1 : 2)), Math.max(16, h / (hi ? 1 : 2))); // o passe já começa em meia resolução
    c.addPass(b); this.g = new ShaderPass(Grade); c.addPass(this.g); c.addPass(new OutputPass()); c.setSize(this.w, this.h);
  }
  setScene(scene, camera) { this.scene = scene; this.camera = camera; if (this.rp) { this.rp.scene = scene; this.rp.camera = camera; } }
  render(dt = .016, { speed = 0, nitro = 0 } = {}) {
    const f = 1 - Math.exp(-dt * 6); this.sp += (speed - this.sp) * f; this.ni += (nitro - this.ni) * f; if (!this.c) return this.r.render(this.scene, this.camera);
    this.g.uniforms.uBlur.value = Math.max(0, this.sp - .3) * .85 + this.ni * .35; this.g.uniforms.uN.value = this.ni; this.c.render(dt);
  }
  resize(w, h) { this.w = w; this.h = h; if (this.c) { this.c.setPixelRatio(this.r.getPixelRatio()); this.c.setSize(w, h); } }
  dispose() { this._free(); }
}
