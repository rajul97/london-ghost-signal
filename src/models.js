// Procedural London: Tower Bridge, the double-decker, street furniture, light beams.

export function createModels(T, merge, U) {
  const V = (x, y, z) => new T.Vector3(x, y, z);
  const std = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: .6, metalness: 0, ...o });
  const glow = (color, k = 1) => new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(k), fog: true });
  const box = (w, h, d, x = 0, y = 0, z = 0) => new T.BoxGeometry(w, h, d).translate(x, y, z);
  const cyl = (a, b, h, n, x = 0, y = 0, z = 0) => new T.CylinderGeometry(a, b, h, n).translate(x, y, z);
  const mesh = (geos, mat, cast = false) => {
    const g = geos.length > 1 ? merge(geos.map(q => { q = q.index ? q.toNonIndexed() : q; q.deleteAttribute('uv'); return q; }), false) : geos[0];
    const m = new T.Mesh(g, mat); m.castShadow = cast; return m;
  };
  const dot = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, '#fff'); g.addColorStop(.25, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c);
  })();
  const flare = (color, size, k = 1, opacity = 1) => {
    const s = new T.Sprite(new T.SpriteMaterial({ map: dot, color: new T.Color(color).multiplyScalar(k), blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity, fog: false }));
    s.scale.setScalar(size); return s;
  };

  // --- Tower Bridge -------------------------------------------------------
  function towerBridge() {
    const G = new T.Group();
    // stone lit from below by floodlights; masonry and tall gothic windows in the shader
    const stone = std(0x9a8b74, { roughness: .9 });
    stone.onBeforeCompile = s => {
      s.vertexShader = 'varying vec3 vL,vN2;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vL=position; vN2=normal;');
      s.fragmentShader = `varying vec3 vL,vN2; float hh(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}\n` + s.fragmentShader
        .replace('#include <color_fragment>', `
          float u=abs(vN2.x)>.6?vL.z:vL.x-sign(vL.x)*48.; float v=vL.y;
          vec2 b=vec2(u/1.7+mod(floor(v/.85),2.)*.5,v/.85); vec2 bf=abs(fract(b)-.5);
          float px=fwidth(v)+fwidth(u); float j=smoothstep(.44,.5,max(bf.x,bf.y))*(1.-smoothstep(.3,1.2,px));
          diffuseColor.rgb*=(.78+.4*hh(floor(b)))*(1.-.4*j);`)
        .replace('#include <opaque_fragment>', `
          float side=step(abs(vN2.y),.5);
          float up=exp(-max(v-9.,0.)*.030)*.75+exp(-abs(v-52.)*.09)*.65+.10;
          outgoingLight+=diffuseColor.rgb*vec3(1.35,.92,.55)*up*side*1.5;
          float inT=step(abs(u),6.4)*step(17.,v)*step(v,47.)*side*step(.9,max(abs(vN2.x),abs(vN2.z)));
          if(inT>0.){ float fl=floor((v-17.)/7.5), fv=mod(v-17.,7.5)-3.4; float cx=abs(mod(u+6.4,4.27)-2.13);
            float arch=max(cx-.95,fv-2.2+max(cx-.1,0.)*1.1); arch=max(arch,-fv-2.4); float w=1.-smoothstep(0.,px*.6+.02,arch);
            float fr=(1.-smoothstep(0.,px*.6+.02,arch-.35))-w; outgoingLight*=1.+fr*.5; float mul=step(.10,cx);
            float on=step(.35,hh(vec2(fl,floor((u+6.4)/4.27)+sign(vL.x)*3.)));
            outgoingLight=mix(outgoingLight,mix(vec3(.01,.015,.03),vec3(1.5,.88,.38),on)*mul,w); }
          #include <opaque_fragment>`);
    };
    const slate = std(0x27333d, { roughness: .5, metalness: .3, emissive: 0x16283c, emissiveIntensity: .5 });
    const steel = std(0x5f93bd, { roughness: .4, metalness: .35, emissive: 0x1d62a8, emissiveIntensity: .55 });
    const gold = std(0xc9a24a, { roughness: .35, metalness: .7, emissive: 0x7a4b10, emissiveIntensity: .8 });
    const S = [], R = [], B = [], A = [], L = [];
    for (const x of [-48, 48]) {
      // cutwater pier, base, shaft, string courses
      S.push(box(22, 9, 30, x, 1.5, 0), cyl(11, 11, 9, 3, 0, 0, 0).rotateY(Math.PI / 2).translate(x, 1.5, 15), box(19, 2.2, 24, x, 7.2, 0));
      S.push(box(13.4, 46, 15, x, 31, 0));
      for (const y of [16, 24.4, 31.9, 39.4, 47]) S.push(box(14.4, .7, 16, x, y, 0));
      S.push(box(14.8, 1.5, 16.4, x, 54, 0));
      // battlement
      for (let k = -3; k <= 3; k++) for (const z of [-8, 8]) S.push(box(1.1, 1.5, .5, x + k * 2, 55.4, z));
      // steep main roof with dormers and a cresting
      R.push(new T.CylinderGeometry(3.2, 9.0, 15, 4).rotateY(Math.PI / 4).translate(x, 62, 0));
      R.push(cyl(.05, 1.2, 7, 6, x, 73, 0)); A.push(cyl(.22, .22, 5, 6, x, 78, 0), new T.SphereGeometry(.55, 8, 6).translate(x, 76.6, 0));
      for (const z of [-7.4, 7.4]) {
        S.push(box(4.6, 7, 1.6, x, 57, z)); R.push(new T.ConeGeometry(3.5, 5, 4).rotateY(Math.PI / 4).scale(1, 1, .4).translate(x, 63, z));
        L.push(box(1.7, 3.6, .2, x, 57.2, z + Math.sign(z) * .85));
      }
      // corner turrets
      for (const dx of [-7, 7]) for (const z of [-8, 8]) {
        S.push(cyl(1.85, 2.05, 52, 8, x + dx, 33, z), cyl(2.35, 1.9, 1.6, 8, x + dx, 59.4, z), cyl(1.7, 1.7, 4, 8, x + dx, 62, z));
        R.push(cyl(.06, 2.15, 10.5, 8, x + dx, 69, z)); A.push(cyl(.1, .1, 3, 5, x + dx, 75.4, z), new T.SphereGeometry(.32, 6, 5).translate(x + dx, 74.4, z));
      }
      // road arch, cut as a dark warm-lit opening on both faces
      L.push(box(7.2, 7.4, .3, x, 13.6, 7.7), box(7.2, 7.4, .3, x, 13.6, -7.7));
    }
    // side towers at the shore ends
    for (const x of [-132, 132]) { S.push(box(11, 30, 14, x, 12, 0), box(12.4, 1.2, 15.4, x, 27.4, 0)); R.push(new T.CylinderGeometry(2.4, 7.4, 8, 4).rotateY(Math.PI / 4).translate(x, 32, 0));
      for (const dx of [-5, 5]) for (const z of [-6.5, 6.5]) R.push(cyl(.05, 1.3, 6, 8, x + dx, 31.4, z)); }
    // roadway with a gentle rise at the bascules, and its latticed parapet
    for (let i = -32; i < 32; i++) { const x = i * 5 + 2.5, y = 8.6 + 1.4 * Math.cos(Math.min(1, Math.abs(x) / 48) * Math.PI / 2);
      B.push(box(5.1, 1.7, 14, x, y, 0)); for (const z of [-7, 7]) { B.push(box(5.1, .22, .22, x, y + 2.1, z), box(.2, 1.5, .2, x, y + 1.4, z), box(.16, 1.9, .1, x + 1.2, y + 1.4, z)); } }
    // arch ribs below the bascule leaves
    for (const z of [-6, 6]) for (const sgn of [-1, 1]) B.push(new T.TubeGeometry(new T.QuadraticBezierCurve3(V(sgn * 37, 1.5, z), V(sgn * 24, 8, z), V(0, 9.2, z)), 18, .45, 5));
    // twin high walkways with lattice
    for (const z of [-5, 5]) {
      B.push(box(84, .8, 3, 0, 46, z), box(84, .7, 3, 0, 50.6, z));
      for (let k = -13; k < 13; k++) for (const s of [-1, 1]) B.push(box(5.2, .22, .22).rotateZ(s * .92).translate(k * 3.2 + 1.6, 48.3, z + Math.sign(z) * 1.4));
      L.push(box(84, .25, .2, 0, 45.4, z + Math.sign(z) * 1.6));
    }
    // suspension chains with stiffening truss and hangers
    for (const sgn of [-1, 1]) for (const z of [-6.8, 6.8]) {
      const top = new T.QuadraticBezierCurve3(V(sgn * 55, 45, z), V(sgn * 98, 6, z), V(sgn * 127, 25, z));
      const bot = new T.QuadraticBezierCurve3(V(sgn * 55, 43, z), V(sgn * 96, -1, z), V(sgn * 127, 23.5, z));
      B.push(new T.TubeGeometry(top, 30, .55, 5), new T.TubeGeometry(bot, 30, .45, 5));
      for (let k = 1; k < 20; k++) { const a = top.getPoint(k / 20), b = bot.getPoint(k / 20), len = b.y - 9.5;
        B.push(box(.25, a.y - b.y, .25, a.x, (a.y + b.y) / 2, z)); if (len > .5) B.push(box(.18, len, .18, b.x, 9.5 + len / 2, z)); }
      B.push(new T.TubeGeometry(new T.QuadraticBezierCurve3(V(sgn * 137, 25, z), V(sgn * 150, 14, z), V(sgn * 162, 9, z)), 10, .5, 5));
      const strip = new T.Mesh(new T.TubeGeometry(top, 30, .16, 4), glow(0x4fa8ff, 2.6)); strip.position.y = .75; G.add(strip);
    }
    G.add(mesh(S, stone), mesh(R, slate), mesh(B, steel), mesh(A, gold), mesh(L, glow(0xffa648, 1.35)));
    // deck lights
    const lamps = []; for (let x = -150; x <= 150; x += 10) lamps.push(V(x, 12.6 + 1.2 * Math.max(0, 1 - Math.abs(x) / 48), 7));
    const pts = new T.Points(new T.BufferGeometry().setFromPoints(lamps), new T.PointsMaterial({ map: dot, color: new T.Color(0xffc27a).multiplyScalar(2.2), size: 5, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false }));
    G.add(pts);
    for (const x of [-48, 48]) { const f = flare(0xff9a45, 62, .5, .5); f.position.set(x, 16, 10); G.add(f); }
    G.position.set(0, -2.6, -178); G.userData.gsBridge = true;
    return G;
  }

  // --- AEC Routemaster ----------------------------------------------------
  const blind = (lines, w, h, font, bg = '#050505', fg = '#ffe9a8') => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
    x.fillStyle = bg; x.fillRect(0, 0, w, h); x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = font;
    lines.forEach((l, i) => x.fillText(l, w / 2, h * (i + .54) / lines.length, w - 16));
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
  };
  function routemaster(route, dest) {
    const G = new T.Group(), L = 8.4, W = 2.4, H = 4.3; // faces +z
    const shape = (w, h, r) => { const s = new T.Shape(), a = w / 2; s.moveTo(-a, 0); s.lineTo(a, 0); s.lineTo(a, h - r); s.quadraticCurveTo(a, h, a - r, h); s.lineTo(-a + r, h); s.quadraticCurveTo(-a, h, -a, h - r); s.closePath(); return s; };
    const red = std(0xa80f12, { roughness: .22, metalness: .15, envMapIntensity: 1.5 });
    const body = new T.ExtrudeGeometry(shape(W, H - .45, .38), { depth: L - .36, bevelEnabled: true, bevelSize: .16, bevelThickness: .18, bevelSegments: 4, curveSegments: 6 }).translate(0, .5, -L / 2 + .18);
    G.add(mesh([body], red, true));
    const dark = std(0x0b0c0e, { roughness: .4 }), cream = std(0xd8c9a0, { roughness: .4 }), chrome = std(0xc8ccd2, { roughness: .18, metalness: .9, envMapIntensity: 1.6 });
    const X = W / 2 + .17, F = L / 2 + .02, lit = [], cr = [], dk = [], ch = [];
    for (const s of [-1, 1]) {
      for (let k = 0; k < 6; k++) { const z = -L / 2 + 1.05 + k * 1.24;
        lit.push(box(.02, .74, 1.06, s * X, 3.62, z)); if (!(k === 5)) lit.push(box(.02, .86, 1.06, s * X, 1.98, z)); }
      cr.push(box(.03, .1, L - .3, s * X, 2.78, 0));
      dk.push(box(.03, .16, L - .2, s * X, .6, 0));
      for (const z of [-2.5, 2.75]) { dk.push(new T.CylinderGeometry(.5, .5, .32, 20).rotateZ(Math.PI / 2).translate(s * 1.12, .5, z)); ch.push(new T.CylinderGeometry(.2, .2, .34, 12).rotateZ(Math.PI / 2).translate(s * 1.13, .5, z)); }
    }
    // front: upper windows, cab screen, radiator, lamps
    for (const s of [-1, 1]) { lit.push(box(1.02, .74, .02, s * .56, 3.62, F + .17)); dk.push(box(.98, .8, .02, s * .56, 2.05, F + .17)); lit.push(box(1.02, .7, .02, s * .56, 3.6, -F - .17)); }
    dk.push(box(.95, .98, .06, 0, 1.12, F + .17)); ch.push(box(1.05, .09, .1, 0, 1.64, F + .18), box(.07, 1.05, .1, -.5, 1.12, F + .18), box(.07, 1.05, .1, .5, 1.12, F + .18), box(2.3, .12, .12, 0, .55, F + .16));
    for (let k = -3; k <= 3; k++) ch.push(box(.025, .92, .03, k * .125, 1.12, F + .21));
    const glass = new T.MeshStandardMaterial({ color: 0x0a0a0a, roughness: .08, metalness: 0, emissive: 0xffc98a, emissiveIntensity: .9 });
    glass.onBeforeCompile = s => { // seated passengers and ceiling lamps behind the windows
      s.vertexShader = 'varying vec3 vL;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vL=position;');
      s.fragmentShader = 'varying vec3 vL;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float dk2=step(2.8,vL.y); float y=vL.y-mix(1.55,3.25,dk2); float c=floor(vL.z*1.25+dk2*3.); float h=fract(sin(c*91.7)*437.5);
        vec2 q=vec2(fract(vL.z*1.25+dk2*3.)-.5,y); float man=step(length((q-vec2(0.,.40))*vec2(.8,1.)),.13)+step(length((q-vec2(0.,.05))*vec2(.55,1.)),.24);
        totalEmissiveRadiance*=(.45+.75*smoothstep(.2,.8,y))*(1.-.85*step(.45,h)*min(man,1.));`);
    };
    G.add(mesh(lit, glass), mesh(cr, cream), mesh(dk, dark), mesh(ch, chrome));
    const tex = blind([dest, `${route}   via BANK`], 512, 160, '700 62px Rajdhani, sans-serif');
    for (const [z, r] of [[F + .185, 0], [-F - .185, Math.PI]]) { const b = new T.Mesh(new T.PlaneGeometry(1.5, .46), new T.MeshBasicMaterial({ map: tex })); b.position.set(0, 2.92, z); b.rotation.y = r; G.add(b); }
    const ad = blind(['HIRE RAJUL · SOC ANALYST'], 1024, 128, '700 84px Rajdhani, sans-serif', '#0b2a45', '#ffffff');
    for (const s of [-1, 1]) { const a = new T.Mesh(new T.PlaneGeometry(5.4, .42), new T.MeshStandardMaterial({ map: ad, roughness: .5, emissive: 0xffffff, emissiveMap: ad, emissiveIntensity: .25 })); a.position.set(s * (X + .02), 3.02, -.2); a.rotation.y = s * Math.PI / 2; G.add(a); }
    return G;
  }

  // --- vehicle lights -----------------------------------------------------
  const beamMat = new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: { uCol: { value: new T.Color(1, .9, .7) }, uK: { value: 1 }, uWet: U.uWet },
    vertexShader: `varying float vA; varying vec3 vN,vP; void main(){ vA=uv.y; vec4 w=modelViewMatrix*vec4(position,1.); vP=w.xyz; vN=normalize(normalMatrix*normal); gl_Position=projectionMatrix*w; }`,
    fragmentShader: `varying float vA; varying vec3 vN,vP; uniform vec3 uCol; uniform float uK,uWet; void main(){ float f=abs(dot(normalize(vN),normalize(-vP))); float near=smoothstep(.5,3.,length(vP)); gl_FragColor=vec4(uCol*uK*pow(f,2.2)*vA*vA*near*(.045+.085*uWet),1.); }`
  });
  const beamGeo = new T.ConeGeometry(1.7, 9, 20, 1, true).translate(0, -4.5, 0).rotateX(-Math.PI / 2); // opens towards +z
  function vehicleLights(root, half, y, dx) {
    const g = new T.Group();
    for (const s of [-1, 1]) {
      const h = flare(0xffe8c0, 1.0, 2.6); h.position.set(s * dx, y, half + .12); g.add(h);
      const b = new T.Mesh(beamGeo, beamMat); b.position.set(s * dx, y, half); b.rotation.x = .07; g.add(b);
      const t = flare(0xff1a12, .5, 2.4); t.position.set(s * dx, y + .1, -half - .1); g.add(t);
    }
    const pool = new T.Mesh(new T.PlaneGeometry(4.4, 9), new T.MeshBasicMaterial({ map: dot, color: new T.Color(0xffdfae).multiplyScalar(.55), transparent: true, blending: T.AdditiveBlending, depthWrite: false }));
    pool.rotation.x = -Math.PI / 2; pool.position.set(0, .05, half + 5); g.add(pool);
    const rear = new T.Mesh(new T.PlaneGeometry(3, 3.6), new T.MeshBasicMaterial({ map: dot, color: new T.Color(0xff1c10).multiplyScalar(.16), transparent: true, blending: T.AdditiveBlending, depthWrite: false }));
    rear.rotation.x = -Math.PI / 2; rear.position.set(0, .05, -half - 1.3); g.add(rear);
    root.add(g); return g;
  }

  // --- lamp cones ---------------------------------------------------------
  function lampCones(lamps) {
    const geo = new T.ConeGeometry(2.7, 5, 28, 1, true).translate(0, -2.5, 0);
    const mat = new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: { uT: U.uT, uWet: U.uWet },
      vertexShader: `varying float vA; varying vec3 vN,vP,vW; void main(){ vA=uv.y; vec4 w=instanceMatrix*vec4(position,1.); vW=w.xyz; vec4 q=modelViewMatrix*w; vP=q.xyz; vN=normalize(normalMatrix*normal); gl_Position=projectionMatrix*q; }`,
      fragmentShader: `varying float vA; varying vec3 vN,vP,vW; uniform float uT,uWet; float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
        void main(){ float f=abs(dot(normalize(vN),normalize(-vP))); float d=length(vP);
          float mist=.55+.6*n(vec2(vW.x+vW.z+uT*.25,vW.y*1.2-uT*.4));
          gl_FragColor=vec4(vec3(1.,.62,.28)*pow(f,2.)*vA*vA*mist*smoothstep(1.,5.,d)*exp(-d*.018)*(.07+.17*uWet),1.); }`
    });
    const m = new T.InstancedMesh(geo, mat, lamps.length), q = new T.Matrix4();
    lamps.forEach((l, i) => m.setMatrixAt(i, q.makeTranslation(l.x, l.y, l.z))); m.frustumCulled = false; m.renderOrder = 6; return m;
  }

  // --- small street things ------------------------------------------------
  function belisha(x, z) {
    const g = new T.Group(), w = [], b = []; for (let k = 0; k < 6; k++) (k % 2 ? b : w).push(cyl(.055, .055, .45, 10, 0, .22 + k * .45, 0));
    g.add(mesh(w, std(0xdddddd), true), mesh(b, std(0x111111), true)); const m = new T.MeshBasicMaterial({ color: 0xff8a1a });
    const o = new T.Mesh(new T.SphereGeometry(.19, 16, 12), m); o.position.y = 2.86; g.add(o); const f = flare(0xff8a1a, 2.4, 1.2); f.position.y = 2.86; g.add(f);
    g.position.set(x, .14, z); g.userData.tick = t => { const on = Math.sin(t * 3.6) > 0 ? 1 : .08; m.color.setRGB(3 * on, 1.25 * on, .15 * on); f.material.opacity = on; }; return g;
  }
  function roundel(x, z, ry) {
    const g = new T.Group(), y = 3.5; g.add(mesh([cyl(.06, .07, 3.0, 10, 0, 1.5, 0)], std(0x1a2433, { metalness: .5, roughness: .4 }), true));
    const r = new T.Mesh(new T.TorusGeometry(.62, .13, 12, 40).scale(1, 1, .5), glow(0xe01818, 1.5)); r.position.y = y; g.add(r);
    const back = new T.Mesh(new T.CylinderGeometry(.55, .55, .04, 32).rotateX(Math.PI / 2), glow(0xffffff, .55)); back.position.y = y; g.add(back);
    const tx = blind(['UNDERGROUND'], 512, 96, '700 68px Rajdhani, sans-serif', '#10239e', '#ffffff');
    const b = new T.Mesh(new T.BoxGeometry(1.75, .34, .16), new T.MeshBasicMaterial({ map: tx })); b.position.y = y; g.add(b);
    const f = flare(0xff3030, 3.4, .45); f.position.y = y; g.add(f); g.position.set(x, .14, z); g.rotation.y = ry; return g;
  }
  function phoneBox() { // K6 kiosk: 8 x 3 panes a side, crown panels, shallow dome
    const G = new T.Group(), R = [], w = .98, h = 2.05, y0 = .16; const side = (geo, a) => geo.rotateY(a);
    R.push(box(1.08, .16, 1.08, 0, .08, 0), box(1.06, .10, 1.06, 0, y0 + h + .05, 0), box(1.0, .24, 1.0, 0, y0 + h + .21, 0), box(1.1, .05, 1.1, 0, y0 + h + .355, 0));
    for (const x of [-1, 1]) for (const z of [-1, 1]) R.push(box(.11, h, .11, x * (w / 2 - .055), y0 + h / 2, z * (w / 2 - .055)));
    R.push(new T.SphereGeometry(.84, 24, 8, 0, Math.PI * 2, 0, .68).translate(0, y0 + h + .38 - .84 * Math.cos(.68), 0));
    const panes = [], signs = []; const tx = blind(['TELEPHONE'], 512, 112, '600 78px Georgia, serif', '#efe6cf', '#17130f');
    const inside = (() => { const c = document.createElement('canvas'); c.width = 128; c.height = 256; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#fff0cc'); g.addColorStop(.35, '#e9b56a'); g.addColorStop(1, '#6b4018'); x.fillStyle = g; x.fillRect(0, 0, 128, 256);
      x.fillStyle = '#1c1712'; x.fillRect(42, 92, 44, 62); x.fillStyle = '#5b4a35'; x.fillRect(50, 100, 28, 14); x.fillStyle = '#1c1712'; x.fillRect(32, 96, 8, 40); x.fillRect(38, 154, 3, 34); x.fillStyle = '#efe2c0'; x.fillRect(46, 40, 36, 40); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; })();
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2, d = w / 2 - .05, iw = w - .22, gy = y0 + .34, gh = h - .40;
      R.push(side(box(iw, .34, .05, 0, y0 + .17, d), a), side(box(iw, .07, .06, 0, y0 + h - .03, d), a));
      for (let i = 1; i < 8; i++) R.push(side(box(iw, .024, .035, 0, gy + gh * i / 8, d + .01), a));
      for (const x of [-.24, .24]) R.push(side(box(.026, gh, .035, x, gy + gh / 2, d + .01), a));
      const p = new T.PlaneGeometry(iw, gh).translate(0, gy + gh / 2, d - .01); panes.push(side(p, a)); signs.push(side(new T.PlaneGeometry(.74, .155).translate(0, y0 + h + .215, .503), a)); }
    G.add(mesh(R, std(0xa30a0e, { roughness: .24, envMapIntensity: 1.4 }), true));
    G.add(new T.Mesh(merge(panes, false), new T.MeshBasicMaterial({ map: inside, color: new T.Color(1.05, .95, .8) })), new T.Mesh(merge(signs, false), new T.MeshBasicMaterial({ map: tx, color: new T.Color(1.15, 1.1, 1) })));
    return G;
  }
  function socRoom() { // fit-out for the operations room; origin is the room group's origin
    const G = new T.Group(), dark = std(0x0d141d, { roughness: .8 }), trim = [];
    G.add(mesh([box(14, .16, 9.6, .4, 7.0, 0), box(.4, 7, 3, -6.3, 3.5, -6.2), box(.4, 7, 3, -6.3, 3.5, 6.2)], dark)); for (const x of [-4.4, -1.4, 1.6, 4.6]) trim.push(box(.16, .05, 8, x, 6.9, 0));
    G.add(mesh(trim, glow(0xbfe4ff, 1.5))); const led = []; for (const z of [-4.68, 4.68]) led.push(box(.05, 5.6, .05, -6, 3.3, z)); led.push(box(.05, .05, 9.3, -6, .2, 0), box(.05, .05, 9.3, -6, 6.4, 0));
    G.add(mesh(led, glow(0x2ea8ff, 1.7))); const joints = []; for (let i = -3; i <= 3; i++) joints.push(box(13.6, .004, .02, .4, .123, i * 1.2)); for (let i = -5; i <= 5; i++) joints.push(box(.02, .004, 9.4, .4 + i * 1.2, .123, 0)); G.add(mesh(joints, std(0x1c2a3a)));
    // live alert strip under the video wall, and two monitors on each desk
    const cv = document.createElement('canvas'); cv.width = 2048; cv.height = 150; const x = cv.getContext('2d'), tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 4;
    const strip = new T.Mesh(new T.PlaneGeometry(9, .66), new T.MeshBasicMaterial({ map: tx })); strip.position.set(-5.97, 2.55, 0); strip.rotation.y = Math.PI / 2; G.add(strip);
    const mc = document.createElement('canvas'); mc.width = 512; mc.height = 288; const m = mc.getContext('2d'), mt = new T.CanvasTexture(mc); mt.colorSpace = T.SRGBColorSpace; mt.anisotropy = 4; const mm = new T.MeshBasicMaterial({ map: mt }), cases = [];
    for (const z of [-2.6, 2.6]) for (const k of [-1, 1]) { const p = new T.Mesh(new T.PlaneGeometry(.86, .48), mm); p.position.set(-3.0, 1.52, z + k * .46); p.rotation.y = Math.PI / 2 + k * .22; G.add(p); const b = new T.BoxGeometry(.9, .52, .03).translate(0, 0, -.02).rotateY(p.rotation.y).translate(p.position.x, p.position.y, p.position.z); cases.push(b, cyl(.02, .02, .28, 8, -3.04, 1.16, z + k * .46), box(.2, .02, .26, -3.04, 1.03, z + k * .46)); }
    G.add(mesh(cases, std(0x0a0c10, { roughness: .4 }), true));
    const LOG = [['LOW', 'sshd: authentication failed'], ['MED', 'multiple failed logins, same source'], ['LOW', 'port scan dropped at firewall'], ['HIGH', 'brute force pattern matched'], ['LOW', 'file integrity checksum changed'], ['MED', 'new service installed'], ['LOW', 'DNS query to rare domain'], ['HIGH', 'impossible travel sign-in']], COL = { LOW: '#5fd0ff', MED: '#ffc25c', HIGH: '#ff6a5f' };
    const bars = Array.from({ length: 34 }, () => Math.random()); let last = -1;
    G.userData.tick = t => { const n = Math.floor(t * 5); if (n === last) return; last = n;
      x.fillStyle = '#050b13'; x.fillRect(0, 0, 2048, 150); x.font = '600 50px "JetBrains Mono", monospace'; x.textBaseline = 'middle'; const wide = LOG.map(l => x.measureText(l[1]).width + 250), all = wide.reduce((a, b) => a + b); let px = -(t * 90 % all); for (let r = 0; r < 2; r++) for (const [i, [s, m2]] of LOG.entries()) { if (px < 2048 && px > -wide[i]) { x.fillStyle = COL[s]; x.fillRect(px, 46, 14, 58); x.fillText(s, px + 30, 76); x.fillStyle = '#d5e6f5'; x.fillText(m2, px + 170, 76); } px += wide[i]; } tx.needsUpdate = true;
      bars.shift(); bars.push(Math.max(.08, Math.min(1, .45 + Math.sin(t * .9) * .25 + (Math.random() - .5) * .5))); m.fillStyle = '#07101b'; m.fillRect(0, 0, 512, 288); m.fillStyle = '#5fd0ff'; m.font = '600 24px "JetBrains Mono", monospace'; m.fillText('events / min', 18, 32);
      bars.forEach((b, i) => { m.fillStyle = b > .85 ? '#ff6a5f' : '#2b8fd0'; m.fillRect(18 + i * 14, 180 - b * 130, 10, b * 130); }); for (let i = 0; i < 4; i++) { const [s, q] = LOG[(n / 6 + i | 0) % LOG.length]; m.fillStyle = COL[s]; m.fillRect(18, 200 + i * 21, 8, 14); m.fillStyle = '#9fb8cc'; m.font = '500 16px "JetBrains Mono", monospace'; m.fillText(q, 36, 213 + i * 21); } mt.needsUpdate = true; };
    G.userData.tick(0); return G;
  }
  function rogueBox() { // the device you find with a scan
    const g = new T.Group(); g.add(mesh([box(.42, .26, .3, 0, .13, 0), cyl(.012, .012, .5, 5, -.15, .5, -.1), cyl(.012, .012, .5, 5, .15, .5, -.1)], std(0x15181d, { roughness: .35, metalness: .5 }), true));
    const led = new T.MeshBasicMaterial({ color: 0xff2a20 }); const l = new T.Mesh(new T.BoxGeometry(.05, .04, .02), led); l.position.set(.12, .16, .16); g.add(l);
    const f = flare(0xff2a20, .7, 1.4); f.position.set(.12, .16, .2); g.add(f); g.userData = { led, f }; return g;
  }
  const coatGeo = new T.LatheGeometry([[.30, 0], [.285, .25], [.235, .55], [.225, .72], [.25, .95], [.235, 1.08], [.10, 1.16]].map(p => new T.Vector2(...p)), 14).scale(1, 1, .74);

  return { towerBridge, routemaster, vehicleLights, lampCones, belisha, roundel, phoneBox, socRoom, rogueBox, coatGeo, flare, dot, mesh, box, cyl, std, glow };
}
