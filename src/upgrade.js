// London: Ghost Signal, graphics and gameplay layer.
// The compiled game calls these hooks (see tools/patch_bundle.py):
//   tier() -> world(ctx) -> ready(refs) -> frame(dt, t, started) + render(fx)
import { createSurfaces } from './surfaces.js';
import { createModels } from './models.js';
import { createPipeline } from './post.js';
import { createPlay } from './play.js';

const QUALITY = {
  ultra: { reflTaps: 2, mirrorEvery: 1, msaa: 4, mirror: .6, mirrorFar: 420, bloomLevels: 6, shadow: 2048, minScale: .7 },
  high: { reflTaps: 2, mirrorEvery: 1, msaa: 4, mirror: .5, mirrorFar: 400, bloomLevels: 6, shadow: 2048, minScale: .6 },
  medium: { reflTaps: 1, mirrorEvery: 2, msaa: 2, mirror: .33, mirrorFar: 330, bloomLevels: 5, shadow: 1024, minScale: .6 },
  low: { reflTaps: 1, mirrorEvery: 1, msaa: 0, mirror: 0, mirrorFar: 0, bloomLevels: 4, shadow: 0, minScale: .6 }
};
const params = new URLSearchParams(location.search), KEY = 'ghost-signal-quality';
const stored = (() => { try { return localStorage.getItem(KEY); } catch { return null; } })();
const forced = params.get('q') || (stored && stored !== 'auto' ? stored : null);

function gpuName() {
  try { const g = document.createElement('canvas').getContext('webgl2', { powerPreference: 'high-performance' }), e = g.getExtension('WEBGL_debug_renderer_info'); const n = e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : ''; g.getExtension('WEBGL_lose_context')?.loseContext(); return n; } catch { return ''; }
}
let T, C, U, Q, S, M, P, play, tier, movers = [], actors = [];

const hooks = window.__gsx = {
  driving: false, jumpY: 0,
  tier() { // null lets the game pick its phone tier
    if (forced && QUALITY[forced]) return forced;
    if (matchMedia('(pointer:coarse)').matches || Math.min(innerWidth, innerHeight) < 700 && 'ontouchstart' in window) return 'low';
    const g = gpuName(); if (/swiftshader|llvmpipe|basic render/i.test(g)) return 'low';
    return /intel|uhd|iris|radeon\(tm\) (graphics|\d{3}m)|vega \d/i.test(g) && !/arc|rtx|gtx/i.test(g) ? 'medium' : 'high';
  },
  world(ctx) { C = ctx; C.hooks = hooks; T = C.THREE; tier = C.tier; Q = { ...QUALITY[tier] }; buildWorld(); },
  ready(r) { finish(r); },
  frame(dt, t, started) { if (!P) return; U.uT.value = t; frame(dt, t, started); },
  render(fx) { if (!P) return false; P.final.pulse.value = play.scanPulse; P.render(fx); return true; }
};

function buildWorld() {
  const { scene, W, merge, moon, assets } = C;
  U = { uT: { value: 0 }, uScan: { value: new T.Vector4(0, 0, 0, -1) }, uRefl: { value: null }, uReflM: { value: new T.Matrix4() }, uReflOn: { value: 0 }, uWet: { value: 1 }, uSplash: { value: new T.Vector4(0, 0, 9, 0) } };
  S = createSurfaces(T, U, Q); M = createModels(T, merge, U);
  const isInst = o => { let r = false; o.traverse(m => { if (m.isInstancedMesh) r = true; }); return r; };

  // -- ground: the tiled street kit is replaced with one road and two pavements
  const kit = scene.children.filter(o => o.isGroup && isInst(o)); scene.remove(kit[0], kit[1]); // [2] = bollards
  const road = new T.Mesh(new T.PlaneGeometry(6.3, 184).rotateX(-Math.PI / 2).translate(0, 0, 12), S.wetGround(0));
  const slabs = []; for (const s of [-1, 1]) slabs.push(new T.BoxGeometry(3.3, .3, 184).translate(s * 4.75, -.01, 12));
  slabs.push(new T.BoxGeometry(62, .3, 14).translate(0, 0, -87));
  const paving = new T.Mesh(merge(slabs, false), S.wetGround(1)); road.receiveShadow = paving.receiveShadow = true; scene.add(road, paving);
  const quay = W.statics.find(o => o.isMesh && o.geometry.parameters?.width === 60 && o.geometry.parameters?.depth === 14); if (quay) { scene.remove(quay); W.statics.splice(W.statics.indexOf(quay), 1); }
  const water = scene.children.find(o => o.isMesh && o.geometry.parameters?.width === 900 && o.geometry.parameters?.height === 520); water.material = S.river();
  scene.children.filter(o => o.geometry?.parameters?.width === 800).forEach(o => { o.position.z = 400 - 94; }); // this dark ground sheet used to cover the river
  if (C.fx[0]) { scene.remove(C.fx[0].group); C.fx[0].group.clear(); } // flat black puddles, now part of the road shader
  scene.children.filter(o => o.isInstancedMesh && o.material.isShaderMaterial).forEach(o => scene.remove(o));

  // painted light pools: lamp light is computed on the ground now
  scene.children.filter(o => o.isMesh && o.geometry.parameters?.width === 11 && o.geometry.parameters?.height === 11).forEach(o => scene.remove(o));

  // -- street fronts
  const isBlock = o => o.isMesh && o.material.emissiveMap && o.geometry.attributes.position.count % 24 === 0 && o.geometry.attributes.position.count > 200;
  const mat = S.facade(); const bits = [];
  scene.children.filter(isBlock).forEach((o, i) => {
    S.tagFacade(o.geometry); o.material = mat; if (i) return;
    const p = o.geometry.attributes.position; // cornices, parapets and chimneys on the near rows
    for (let b = 0; b < p.count; b += 24) { const bb = new T.Box3(); for (let k = b; k < b + 24; k++) bb.expandByPoint(new T.Vector3().fromBufferAttribute(p, k));
      const c = bb.getCenter(new T.Vector3()), z = bb.getSize(new T.Vector3()), s = Math.sign(c.x), fx = s < 0 ? bb.max.x : bb.min.x;
      const add = (w, h, d, x, y, zz) => bits.push(new T.BoxGeometry(w, h, d).translate(x, y, zz));
      add(.7, .32, z.z + .02, fx - s * .12, bb.max.y - .75, c.z); add(.42, .16, z.z, fx - s * .1, bb.max.y - 1.05, c.z); add(.3, .7, z.z, fx + s * .12, bb.max.y + .3, c.z);
      add(.36, .22, z.z - .1, fx - s * .1, 3.62, c.z);
      const piers = Math.max(1, Math.floor(z.z / 5)); for (let k = 0; k <= piers; k++) add(.2, 3.5, .34, fx - s * .06, 1.85, bb.min.z + .2 + (z.z - .4) * k / piers);
      for (const e of [-.32, .3]) { add(1, 2, 1.7, c.x, bb.max.y + 1, c.z + z.z * e); for (let k = -1; k < 2; k++) add(.26, .5, .26, c.x, bb.max.y + 2.2, c.z + z.z * e + k * .5); } }
  });
  if (bits.length) { const m = new T.Mesh(merge(bits, false), new T.MeshLambertMaterial({ color: 0x6d665a })); m.material.emissive.set(0x2a1a0c); m.material.emissiveIntensity = .35; scene.add(m); }

  // -- bridge, buses, vehicle lights, street furniture
  scene.remove(W.bridge); W.bridge = M.towerBridge(); scene.add(W.bridge);
  [[0, '12', 'TOWER BRIDGE'], [3, '205', 'LIVERPOOL STREET']].forEach(([i, n, d]) => { const t = W.traffic[i]; t.remove(t.userData.v); const b = M.routemaster(n, d); t.add(b); t.userData.v = b; });
  W.traffic.forEach((t, i) => { const bus = i === 0 || i === 3; t.userData.half = bus ? 4.35 : 2.35; M.vehicleLights(t, bus ? 4.35 : 2.35, bus ? .92 : .75, bus ? .84 : .72); });
  { const b = M.phoneBox(), o = W.booth; b.position.copy(o.position); b.position.y = .14; scene.remove(o); W.statics.splice(W.statics.indexOf(o), 1); scene.add(b); W.booth = b; }
  { // operations room: the lab screenshots sat behind their own frames, so nobody could see them
    const room = W.statics.find(o => o.isGroup && Math.abs(o.position.x + 13) < .01 && Math.abs(o.position.z - 8.6) < .01);
    if (room) { room.children.forEach(o => { const g = o.geometry?.parameters; if (g?.width === 2.8 && g.height === 1.7) { o.position.x = -5.96; o.material.color.setScalar(.72); } });
      room.traverse(o => { if (o.isPointLight) { const red = o.color.r > .9; o.intensity = red ? 5 : 60; if (!red) o.color.set(0xa9d8ff); } });
      const soc = M.socRoom(); soc.position.copy(room.position); scene.add(soc); movers.push(t => { soc.visible = Math.abs(C.camera.position.z - 8.6) < 45; if (Math.abs(C.camera.position.z - 8.6) < 16) soc.userData.tick(t); }); } }
  // cabs: black paint, dark glass, warm lamps instead of flat colours
  [1, 2].forEach(i => W.traffic[i].userData.v.traverse(o => { if (!o.isMesh) return; const n = o.material.name, m = o.material;
    if (n.startsWith('07_')) o.material = M.std(0x070b0e, { roughness: .06, metalness: .2, envMapIntensity: 1.8, emissive: 0x2a1c0e, emissiveIntensity: .35 });
    else if (n.startsWith('13_')) o.material = M.std(0x0b0c10, { roughness: .16, metalness: .35, envMapIntensity: 1.5 });
    else if (n.startsWith('19_') || n.startsWith('09_')) o.material = M.std(0x0d0d0e, { roughness: .55, envMapIntensity: .8 });
    else if (m.emissive) { o.material = m.clone(); o.material.emissiveIntensity = 1.1; } }));
  W.drone.traverse(o => { if (o.isPointLight) o.intensity = 5; }); // it used to paint whole walls red
  const cones = M.lampCones(W.lamps); scene.add(cones);
  for (const [x, z] of [[-3.55, 28.1], [3.55, 22.7]]) { const b = M.belisha(x, z); scene.add(b); movers.push(b.userData.tick); }
  scene.add(M.roundel(4.35, 34.5, Math.PI), M.roundel(-4.35, -62, 0));

  // -- the analyst: a hem that closes the bottom edge of the jacket
  let spine, jacket; C.player.root.updateMatrixWorld(true);
  C.player.root.traverse(o => { if (o.isBone && o.name === 'spine_01') spine = o; if (o.isMesh && String(o.material.onBeforeCompile).includes('sherpa')) jacket = o.material; });
  if (spine && jacket) {
    const p = new T.Vector3().setFromMatrixPosition(spine.matrixWorld); jacket.side = T.DoubleSide;
    const hem = new T.Mesh(new T.LatheGeometry([[.176, -.13], [.186, -.125], [.188, -.05], [.183, .05], [.172, .13]].map(q => new T.Vector2(...q)), 28).scale(1, 1, .82), jacket);
    hem.position.copy(p); hem.position.y += .02; hem.position.z += .005; C.scene.add(hem); hem.updateMatrixWorld(); spine.attach(hem);
  }

  // -- trainers instead of the model's bare foot shape
  for (const side of ['l', 'r']) { let foot; C.player.root.traverse(o => { if (o.isBone && o.name === 'foot_' + side) foot = o; }); if (!foot) continue;
    const p = new T.Vector3().setFromMatrixPosition(foot.matrixWorld), g = new T.Group(), up = new T.CapsuleGeometry(.052, .165, 6, 14).rotateX(Math.PI / 2).scale(1, .95, 1), so = new T.CapsuleGeometry(.056, .175, 3, 14).rotateX(Math.PI / 2).scale(1, .36, 1);
    const a = new T.Mesh(up, M.std(0xcfc8b8, { roughness: .6 })), s = new T.Mesh(so, M.std(0xe9e6dc, { roughness: .8 })), k = new T.Mesh(new T.SphereGeometry(.058, 12, 8).scale(.98, 1.05, .9), M.std(0x1f5a3a, { roughness: .6 })), t = new T.Mesh(new T.BoxGeometry(.112, .035, .07), M.std(0x1f5a3a, { roughness: .6 }));
    a.position.set(0, .058, 0); s.position.set(0, .02, 0); k.position.set(0, .07, -.075); t.position.set(0, .07, .01); g.add(a, s, k, t); g.position.set(p.x, 0, p.z + .065); C.scene.add(g); g.updateMatrixWorld(true); foot.attach(g); }

  // -- people: longer coats so they read as commuters, not mannequins
  C.peds.peds.forEach((p, i) => { const c = new T.Mesh(M.coatGeo, M.std([0x1c222c, 0x3a2b20, 0x23302a, 0x4a4036, 0x1a1a1f][i % 5], { roughness: .9, side: T.DoubleSide })); c.position.y = .42; p.root.add(c); });

  // -- shadows: only things near the ground cast, so contact shadows stay crisp
  if (C.quality.shadows) {
    C.renderer.shadowMap.enabled = true; moon.castShadow = true; moon.shadow.mapSize.set(Q.shadow, Q.shadow);
    const c = moon.shadow.camera; c.left = -15; c.right = 15; c.top = 15; c.bottom = -15; c.near = 5; c.far = 50; c.updateProjectionMatrix(); moon.shadow.bias = -.0006; moon.shadow.normalBias = .03; moon.shadow.radius = 3; moon.intensity = 1.1;
    scene.traverse(o => { if (o.isMesh) o.castShadow = false; });
    const cast = o => o && o.traverse(m => { if (m.isMesh && !m.material.transparent) { m.castShadow = true; } });
    [C.player.root, C.npcs.ghost.obj, C.npcs.robot.obj, C.npcs.dog.obj, W.booth, ...W.traffic, ...C.peds.peds.map(p => p.root)].forEach(cast);
    W.statics.forEach(o => { const b = new T.Box3().setFromObject(o); if (b.max.y < 6 && b.max.x - b.min.x < 4) cast(o); });
  }
  play = createPlay(T, C, U, M);
  hooks.parts = { road, paving, water, cones };
}

function finish(r) {
  const { scene, renderer, camera } = C;
  // rain: slants in a storm and catches the light of the nearest lamp
  const rm = r.rain.material; Object.assign(rm.uniforms, { uSlant: { value: 0 }, uGain: { value: 1 } });
  rm.vertexShader = 'uniform float uSlant; varying float vG;\n' + rm.vertexShader.replace('p.y += aEnd*0.75; p.x += aEnd*0.06;', `float sl=.06+uSlant*.05; p.y+=aEnd*.62; p.x+=aEnd*sl;
      float li=clamp(floor((58.-p.z)/11.+.5),0.,13.); vec3 lp=vec3(mod(li,2.)<.5?-4.65:4.65,5.1,58.-11.*li); vec3 ld=p-lp; vG=ld.y<.2?1.8/(1.+dot(ld.xz,ld.xz)*.35):0.;`);
  rm.fragmentShader = 'uniform float uGain; varying float vG;\n' + rm.fragmentShader.replace(/gl_FragColor = .*;/, 'gl_FragColor=vec4((vec3(.30,.40,.56)*.42+vec3(1.,.66,.34)*vG)*uGain,.34*vA);');
  rm.needsUpdate = true;

  // cab headlight for the player: a single real light, always present so nothing recompiles
  const lamp = new T.SpotLight(0xffe2b0, 0, 34, .5, .7, 1.3); lamp.position.set(0, 1, 2.2); lamp.target.position.set(0, .2, 14); play.cab.root.add(lamp, lamp.target); hooks.cabLamp = lamp;

  P = createPipeline(T, renderer, scene, camera, U, Q);
  const skip = [hooks.parts.road, hooks.parts.paving, hooks.parts.water, r.rain];
  scene.children.forEach(o => { const g = o.geometry?.parameters; if (o.isMesh && g && (g.width === 800 || (g.width === 900 && g.depth === 4) || (g.width === 90 && g.height === 340) || (g.width === 11 && g.height === 11)) || o.isPoints || o.userData.blob) skip.push(o); });
  P.setSkip(skip); hooks.skipList = skip;
  // detailed models are only drawn when they can be seen, and only nearby ones are mirrored
  const n = C.npcs, W = C.W; actors = [[n.ghost.obj, 1], [n.robot.obj, 1], [n.dog.obj, 1], ...C.peds.peds.map(p => [p.root, 1.2]), ...W.traffic.map(t => [t, t.userData.half + 9])].map(([o, r]) => ({ o, r, far: r > 5 ? 150 : 62, d: 0, on: true }));
  P.onMirror(on => actors.forEach(a => { if (on) { a.was = a.o.visible; if (a.d > (a.r > 5 ? 75 : 20)) a.o.visible = false; } else a.o.visible = a.was; }));
  if (tier === 'medium' || tier === 'low') { const mist = scene.children.filter(o => o.geometry?.parameters?.height === 340); mist[1] && scene.remove(mist[1]); }
  // the game compiles shaders right after this: do it for the HDR target we really draw to
  renderer.setRenderTarget(P.target);
  // soften the old glow sprites, bloom does that job now
  scene.traverse(o => { if (o.isSprite && o.material.blending === T.AdditiveBlending && o.material.map && o.material.map !== M.dot) {
    const s = o.scale.x, lampGlow = Math.abs(s - 3.4) < .01, trail = Math.abs(s - .55) < .01, card = Math.abs(s - 1.6) < .01; if (!lampGlow && !trail && !card) return;
    o.material.map = M.dot; o.material.color.set(lampGlow ? 0xff9a3c : 0xffa21f).multiplyScalar(lampGlow ? .9 : trail ? .5 : .45); if (lampGlow) o.scale.setScalar(2.2); if (trail) o.scale.setScalar(.34); } });
  play.ready(r); settings();
  adapt.base = renderer.getPixelRatio(); fitResolution(); addEventListener('resize', () => setTimeout(fitResolution, 60));
}

// -- settings: quality and weather --------------------------------------------
function settings() {
  const row = (label, id, opts, val, on) => { const d = document.createElement('div'); d.className = 'row'; d.innerHTML = `<label for="${id}">${label}</label><select id="${id}">${opts.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select>`; const s = d.querySelector('select'); s.value = val; s.addEventListener('change', () => on(s.value)); return d; };
  const box = document.getElementById('settings');
  box.prepend(row('Graphics', 'gs-quality', [['auto', `Automatic (${tier})`], ['low', 'Low'], ['medium', 'Medium'], ['high', 'High'], ['ultra', 'Ultra']], forced || 'auto', v => { try { localStorage.setItem(KEY, v); } catch { /* storage blocked */ } const u = new URL(location.href); u.searchParams.delete('q'); location.href = u; }),
    row('Weather', 'gs-weather', [['rain', 'Rain'], ['storm', 'Storm'], ['clear', 'Clear night']], play.state.weather, v => play.setWeather(v)));
}

// -- automatic resolution: holds the frame rate without visible jumps -----------
// medium and low draw a fixed number of pixels, so a big monitor is not slower than a small one
function fitResolution() {
  const mp = { medium: .72, low: .6 }[tier]; adapt.max = mp ? Math.min(adapt.base, Math.max(.55, Math.sqrt(mp * 1e6 / (innerWidth * innerHeight)))) : adapt.base;
  C.renderer.setPixelRatio(adapt.max * adapt.k);
}
const adapt = { base: 1, max: 1, k: 1, acc: 0, n: 0, last: 0, good: 0, from: null, hold: 0 };
function autoScale(now) {
  const d = now - adapt.last; adapt.last = now;
  if (forced || document.hidden || d > 120 || d <= 0) { adapt.acc = adapt.n = 0; return; } // a stalled tab says nothing about the GPU
  adapt.acc += d; if (++adapt.n < 45) return;
  const ms = adapt.acc / adapt.n; adapt.acc = adapt.n = 0; let k = adapt.k;
  if (adapt.hold > 0) { adapt.hold--; return; }
  if (ms > 21) {
    const floor = Math.min(1, Math.max(Q.minScale, .6 / adapt.max)); adapt.good = 0;
    if (!adapt.from) adapt.from = { ms, k, mirror: Q.mirror };
    if (k > floor) k = Math.max(floor, k * (ms > 30 ? .8 : .9));
    else if (ms > adapt.from.ms * .88) { k = adapt.from.k; Q.mirror = adapt.from.mirror; adapt.from = null; adapt.hold = 40; } // fewer pixels did not help, so the GPU is not the limit: give the quality back
    else if (ms > 28 && Q.mirror > .25) Q.mirror = .25; else if (ms > 36 && Q.mirror) Q.mirror = 0;
  } else adapt.from = null;
  if (ms < 17.4 && k < 1) { if (++adapt.good > 7) { k = Math.min(1, k * 1.08); adapt.good = 0; } }
  if (k !== adapt.k) { adapt.k = k; C.renderer.setPixelRatio(adapt.max * k); }
}

function frame(dt, t, started) {
  autoScale(performance.now()); play.frame(dt, t, started); movers.forEach(f => f(t));
  const cam = C.camera, e = cam.matrixWorld.elements;
  for (const a of actors) { const q = a.o.position, dx = q.x - cam.position.x, dz = q.z - cam.position.z; a.d = Math.hypot(dx, dz); a.o.visible = a.d < a.far && (a.d < a.r + 5 || -(dx * e[8] + dz * e[10]) > -a.r); }
  // never look out from inside a passing bus or cab
  for (const a of actors) if (a.r > 5 && a.o.visible && !(hooks.driving && a.o === play.cab.root)) { const s = Math.sin(a.o.rotation.y), c = Math.cos(a.o.rotation.y), dx = cam.position.x - a.o.position.x, dz = cam.position.z - a.o.position.z; if (Math.abs(dx * c - dz * s) < 2.05 && Math.abs(dx * s + dz * c) < a.r - 8.4 && cam.position.y < 5) a.o.visible = false; }
  const p = window.__g.st.pos; C.moon.position.set(p.x - 5, 26, p.z + 7); C.moon.target.position.set(p.x, 0, p.z); C.moon.target.updateMatrixWorld();
  hooks.cabLamp.intensity = hooks.driving ? 90 : 0;
}
hooks.debug = () => ({ T, C, U, Q, P, play, adapt, autoScale });
