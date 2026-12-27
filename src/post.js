// HDR frame: multisampled scene -> soft bloom -> filmic grade, plus the mirrored
// pass that feeds the wet road and the river.

export function createPipeline(T, renderer, scene, camera, U, Q) {
  const RT = (w, h, o = {}) => new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter, ...o });
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2)); quad.frustumCulled = false;
  const qs = new T.Scene(); qs.add(quad); const qc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const vs = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
  const pass = (fs, uniforms) => new T.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false, toneMapped: false });
  const draw = (mat, target) => { quad.material = mat; renderer.setRenderTarget(target); renderer.render(qs, qc); };

  const main = RT(4, 4, { depthBuffer: true, samples: Q.msaa });
  const mirror = RT(4, 4, { depthBuffer: true, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter });
  const N = Q.bloomLevels, down = [], up = [];
  for (let i = 0; i < N; i++) { down.push(RT(2, 2)); up.push(RT(2, 2)); }

  const dn = pass(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float first;
    vec3 s(vec2 o){ vec3 c=min(texture2D(t,vUv+o*px).rgb,vec3(24.)); if(first>.5){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(.55,1.5,l)/(1.+l*.12); } return c; }
    void main(){ vec3 c=s(vec2(0.))*.25; c+=(s(vec2(-1.,-1.))+s(vec2(1.,-1.))+s(vec2(-1.,1.))+s(vec2(1.,1.)))*.125;
      c+=(s(vec2(-2.,0.))+s(vec2(2.,0.))+s(vec2(0.,-2.))+s(vec2(0.,2.)))*.0625; gl_FragColor=vec4(c,1.); }`,
    { t: { value: null }, px: { value: new T.Vector2() }, first: { value: 0 } });
  const upm = pass(`varying vec2 vUv; uniform sampler2D t,b; uniform vec2 px; uniform float r;
    void main(){ vec3 c=texture2D(t,vUv).rgb*4.; vec2 p=px;
      c+=2.*(texture2D(t,vUv+vec2(p.x,0.)).rgb+texture2D(t,vUv-vec2(p.x,0.)).rgb+texture2D(t,vUv+vec2(0.,p.y)).rgb+texture2D(t,vUv-vec2(0.,p.y)).rgb);
      c+=texture2D(t,vUv+p).rgb+texture2D(t,vUv-p).rgb+texture2D(t,vUv+vec2(p.x,-p.y)).rgb+texture2D(t,vUv+vec2(-p.x,p.y)).rgb;
      gl_FragColor=vec4(texture2D(b,vUv).rgb+c/16.*r,1.); }`,
    { t: { value: null }, b: { value: null }, px: { value: new T.Vector2() }, r: { value: .85 } });
  const fin = pass(`varying vec2 vUv; uniform sampler2D t,b; uniform float uT,exposure,bloom,fx,pulse,sharp; uniform vec2 res;
    vec3 aces(vec3 c){ // Stephen Hill fit
      mat3 a=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777), o=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);
      c=a*c; c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081); return clamp(o*c,0.,1.); }
    float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
    void main(){ vec2 d=vUv-.5; float r2=dot(d,d); vec3 c;
      vec2 ca=d*r2*(.006+pulse*.05)*fx;
      c=vec3(texture2D(t,vUv+ca).r,texture2D(t,vUv).g,texture2D(t,vUv-ca).b);
      if(sharp>0.){ // restores edge contrast when the frame is drawn below screen resolution
        vec2 q=1./res; vec3 e=texture2D(t,vUv+vec2(q.x,0.)).rgb,w=texture2D(t,vUv-vec2(q.x,0.)).rgb,n=texture2D(t,vUv+vec2(0.,q.y)).rgb,s=texture2D(t,vUv-vec2(0.,q.y)).rgb;
        vec3 lo=min(c,min(min(e,w),min(n,s))),hi=max(c,max(max(e,w),max(n,s))); c=clamp(c+(c*4.-e-w-n-s)*sharp,lo,hi); }
      c+=texture2D(b,vUv).rgb*bloom; c*=exposure;
      c=aces(c);
      float l=dot(c,vec3(.2126,.7152,.0722));
      c=mix(c,c*vec3(.90,.99,1.12),(1.-smoothstep(0.,.45,l))*.55*fx); c=mix(c,c*vec3(1.05,1.0,.94),smoothstep(.35,.9,l)*fx);
      c=mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,1.08);
      c*=1.-smoothstep(.18,.62,r2)*.55*fx; c+=vec3(.05,.35,.5)*pulse*r2;
      c=mix(c*12.92,1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,c));
      c+=(h(gl_FragCoord.xy+fract(uT)*61.)-.5)*(.004+.022*fx*(1.-l));
      gl_FragColor=vec4(c,1.); }`,
    { t: { value: null }, b: { value: null }, uT: U.uT, exposure: { value: 1.12 }, bloom: { value: .5 }, fx: { value: 1 }, pulse: { value: 0 }, sharp: { value: 0 }, res: { value: new T.Vector2() } });

  // --- mirrored camera about y = 0 ----------------------------------------
  const mc = new T.PerspectiveCamera(), hidden = [], bias = new T.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1);
  const pos = new T.Vector3(), dir = new T.Vector3(), tgt = new T.Vector3();
  let skip = [];
  let onMirror = () => {};
  function renderMirror() {
    camera.updateMatrixWorld(); pos.setFromMatrixPosition(camera.matrixWorld); camera.getWorldDirection(dir);
    tgt.copy(pos).add(dir); tgt.y = -tgt.y; mc.position.set(pos.x, -pos.y, pos.z); mc.up.set(0, -1, 0); mc.lookAt(tgt);
    mc.near = camera.near; mc.far = Q.mirrorFar; mc.fov = camera.fov; mc.aspect = camera.aspect; mc.updateProjectionMatrix(); mc.updateMatrixWorld();
    U.uReflM.value.copy(bias).multiply(mc.projectionMatrix).multiply(mc.matrixWorldInverse);
    hidden.length = 0; for (const o of skip) if (o.visible) { o.visible = false; hidden.push(o); }
    onMirror(true);
    const sa = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(mirror); renderer.clear(); renderer.render(scene, mc);
    renderer.shadowMap.autoUpdate = sa; for (const o of hidden) o.visible = true;
    onMirror(false);
  }

  let W = 0, H = 0, ms = 0, tick = 0;
  function resize() {
    const s = renderer.getDrawingBufferSize(new T.Vector2()); if (s.x === W && s.y === H && ms === Q.mirror) return; W = s.x; H = s.y; ms = Q.mirror;
    main.setSize(W, H); fin.uniforms.sharp.value = Math.min(.35, Math.max(0, 1.05 - renderer.getPixelRatio() / Math.min(2, devicePixelRatio)) * .7); fin.uniforms.res.value.set(W, H);
    if (Q.mirror) mirror.setSize(Math.max(64, W * Q.mirror | 0), Math.max(64, H * Q.mirror | 0));
    let w = W, h = H; for (let i = 0; i < N; i++) { w = Math.max(2, w >> 1); h = Math.max(2, h >> 1); down[i].setSize(w, h); up[i].setSize(w, h); }
  }
  U.uRefl.value = mirror.texture;

  function render(fxOn) {
    resize(); U.uReflOn.value = Q.mirror ? 1 : 0;
    // every reflection texel keeps the matrix it was drawn with, so skipping frames does not make it swim
    if (Q.mirror && tick++ % Q.mirrorEvery === 0) renderMirror();
    renderer.setRenderTarget(main); renderer.clear(); renderer.render(scene, camera);
    let src = main.texture, w = W, h = H;
    for (let i = 0; i < N; i++) { dn.uniforms.t.value = src; dn.uniforms.px.value.set(1 / w, 1 / h); dn.uniforms.first.value = i ? 0 : 1; draw(dn, down[i]); src = down[i].texture; w = down[i].width; h = down[i].height; }
    let last = down[N - 1];
    for (let i = N - 2; i >= 0; i--) { upm.uniforms.t.value = last.texture; upm.uniforms.b.value = down[i].texture; upm.uniforms.px.value.set(1 / last.width, 1 / last.height); draw(upm, up[i]); last = up[i]; }
    fin.uniforms.t.value = main.texture; fin.uniforms.b.value = last.texture; fin.uniforms.fx.value = fxOn ? 1 : 0; fin.uniforms.bloom.value = fxOn ? .42 : .12;
    draw(fin, null);
  }
  return { render, target: main, final: fin.uniforms, setSkip: l => { skip = l; }, onMirror: f => { onMirror = f; } };
}
