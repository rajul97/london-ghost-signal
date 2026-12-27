// New things to do: Signal Scan, rogue access points, a drivable cab, jumping, weather.

const $ = id => document.getElementById(id);
const SAVE = 'ghost-signal-plus-v1';

export function createPlay(T, ctx, U, models) {
  const { W, scene, toast, audio, modal, npcs } = ctx;
  const touch = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window;
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  let R = null; // filled by ready(): { g, rain, open, progress, isBusy, keys }
  const st = { scanT: -1, cool: 0, caught: new Set(), jump: 0, vy: 0, air: false, weather: 'rain', wet: 1, wetTo: 1, splash: 9, stepD: 0 };
  try { (JSON.parse(localStorage.getItem(SAVE) || '{}').caught || []).forEach(i => st.caught.add(i)); } catch { /* storage blocked */ }
  const save = () => { try { localStorage.setItem(SAVE, JSON.stringify({ caught: [...st.caught] })); } catch { /* storage blocked */ } };

  // --- rogue access points --------------------------------------------------
  const APS = [
    { p: [-5.75, 45.5], ssid: 'Cafe_Free_WiFi', real: 'NightShift_Guest', fact: 'An evil twin copies a trusted network name. Check who runs the network before you join it.' },
    { p: [5.8, 9.5], ssid: 'SOC-Lab-5G', real: 'SOC-Lab', fact: 'WPA3 and 802.1X make it much harder for a fake access point to pass as the real one.' },
    { p: [-5.8, -52], ssid: 'BT-Openzone-x', real: 'BT-Openzone', fact: 'Wireless intrusion detection flags known SSIDs coming from unknown hardware addresses.' },
    { p: [13, -88.5], ssid: 'TowerBridge-WiFi', real: 'none', fact: 'If you must use public Wi-Fi, use a VPN and turn off auto-join.' }
  ];
  const aps = APS.map((a, i) => {
    const o = models.rogueBox(); o.position.set(a.p[0], a.p[1] < -78 ? .15 : .14, a.p[1]); scene.add(o);
    return { ...a, i, o, seen: 0 };
  });

  // through-wall markers shown while a scan is active
  const label = (text, color) => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 128; const x = c.getContext('2d');
    x.font = '600 52px Rajdhani, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    const w = Math.min(490, x.measureText(text).width + 56); x.fillStyle = 'rgba(5,12,20,.86)'; x.beginPath(); x.roundRect(256 - w / 2, 26, w, 76, 12); x.fill();
    x.strokeStyle = color; x.lineWidth = 3; x.stroke(); x.fillStyle = color; x.fillText(text, 256, 66, 470);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
    const s = new T.Sprite(new T.SpriteMaterial({ map: t, depthTest: false, depthWrite: false, transparent: true, opacity: 0, fog: false })); s.renderOrder = 50; s.visible = false; scene.add(s); return s;
  };
  const marks = [];

  function scan() {
    if (!R || R.isBusy() || st.cool > 0) return;
    const p = R.g.st.pos; U.uScan.value.set(p.x, 0, p.z, 0); st.scanT = 0; st.cool = 6;
    audio.blip(180, .5, 'sine', .08); setTimeout(() => audio.blip(720, .35, 'sine', .05), 120); setTimeout(() => audio.blip(1440, .3, 'sine', .03), 260);
    let n = 0; for (const a of aps) if (!st.caught.has(a.i) && Math.hypot(a.p[0] - p.x, a.p[1] - p.z) < 60) n++;
    if (n) toast('SIGNAL SCAN', `${n} rogue access point${n > 1 ? 's' : ''} in range. Follow the red markers.`, 'alert', '', 4200);
    else if (st.caught.size === aps.length) toast('SIGNAL SCAN', 'The airspace is clean.', 'good', '', 2600);
    else toast('SIGNAL SCAN', 'No rogue signals near here. Try further along the street.', '', '', 3200);
  }

  // --- frequency lock mini-game ----------------------------------------------
  function hack(a) {
    const goal = { f: 2 + Math.random() * 5, p: .25 + Math.random() * .6 }, me = { f: 4.5, p: .55 };
    if (Math.abs(goal.f - me.f) < 1) goal.f = 7.4;
    modal.showHTML('airspace', `
      <h2>Rogue access point</h2><div class="sub">${a.ssid}, pretending to be ${a.real === 'none' ? 'a public network' : a.real}</div>
      <p class="gs-help">Match your blue wave to the red one, then hold it to knock the fake network offline.</p>
      <canvas id="gs-wave" width="1200" height="300" role="img" aria-label="Your wave and the rogue signal"></canvas>
      <div class="gs-lock"><i id="gs-lock"></i></div>
      <label class="gs-row"><span>Frequency</span><input id="gs-f" type="range" min="1.5" max="8" step="0.05" value="${me.f}"></label>
      <label class="gs-row"><span>Strength</span><input id="gs-p" type="range" min="0.15" max="1" step="0.01" value="${me.p}"></label>`,
      touch ? '<span>Drag the sliders until the waves line up.</span>' : '<span>Arrow keys fine-tune the selected slider. Esc closes.</span>');
    const c = $('gs-wave'), x = c.getContext('2d'); let hold = 0, last = performance.now(); $('gs-f').focus();
    for (const [id, k] of [['gs-f', 'f'], ['gs-p', 'p']]) { const el = $(id); el.addEventListener('input', () => { me[k] = +el.value; audio.blip(200 + me.f * 90, .04, 'sine', .02); }); el.addEventListener('keydown', e => { if (e.key !== 'Escape') e.stopPropagation(); }); }
    const tick = now => {
      if (!modal.open || !document.body.contains(c)) return;
      const dt = Math.min(.05, (now - last) / 1000); last = now; const w = c.width, h = c.height;
      const err = Math.abs(me.f - goal.f) / 1.2 + Math.abs(me.p - goal.p) / .35, near = Math.max(0, 1 - err);
      hold = err < .3 ? hold + dt : Math.max(0, hold - dt * 1.5);
      x.clearRect(0, 0, w, h); x.strokeStyle = '#15293b'; x.lineWidth = 1; x.beginPath(); for (let i = 1; i < 12; i++) { x.moveTo(i * w / 12, 0); x.lineTo(i * w / 12, h); } x.moveTo(0, h / 2); x.lineTo(w, h / 2); x.stroke();
      const wave = (f, p, col, lw, jit) => { x.strokeStyle = col; x.lineWidth = lw; x.shadowColor = col; x.shadowBlur = 14; x.beginPath(); for (let i = 0; i <= w; i += 6) { const u = i / w; const y = h / 2 + Math.sin(u * f * 6.283 + now * .003) * p * h * .42 + (Math.random() - .5) * jit; i ? x.lineTo(i, y) : x.moveTo(i, y); } x.stroke(); x.shadowBlur = 0; };
      wave(goal.f, goal.p, '#ff5a4f', 4, 7); wave(me.f, me.p, near > .7 ? '#7dffb0' : '#5fd0ff', 5, (1 - near) * 5);
      $('gs-lock').style.width = Math.min(100, hold / 1.1 * 100) + '%';
      if (hold > 1.1) return caught(a);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
  function caught(a) {
    st.caught.add(a.i); save(); audio.pick(); hud();
    modal.showHTML('airspace', `<h2>${a.ssid} is offline</h2><div class="sub">Rogue access point ${st.caught.size} of ${aps.length} contained</div><div class="sec"><p>${a.fact}</p></div>`, '<span>Press <b>Esc</b> to go back to the street</span>');
    if (st.caught.size === aps.length) setTimeout(() => { toast('AIRSPACE SECURED', 'All four fake networks are down. The storm is clearing.', 'good', 'You can change the weather in settings.', 9000); setWeather('clear'); }, 900);
  }

  // --- weather -----------------------------------------------------------------
  function setWeather(w) {
    st.weather = w; st.wetTo = w === 'clear' ? .45 : 1;
    if (R) { R.rain.visible = w !== 'clear'; R.rain.material.uniforms.uSlant.value = w === 'storm' ? 5.5 : 0; R.rain.material.uniforms.uGain.value = w === 'storm' ? 1.7 : 1; }
    const chk = $('chk-rain'); if (chk) chk.checked = w !== 'clear';
    audio.setRain(w !== 'clear' && $('chk-rainsfx').checked); const sel = $('gs-weather'); if (sel) sel.value = w;
  }

  // --- the cab -----------------------------------------------------------------
  const cab = { root: W.traffic[2], v: 0, on: false, steer: 0, parked: false, home: W.traffic[2].position.x, dir: W.traffic[2].userData.dir, h: 0 };
  const cabPos = new T.Vector3(); W.traffic.forEach(t => { t.userData.cruise = t.userData.speed; });
  function enterCab() {
    cab.on = true; ctx.hooks.driving = true; cab.v = 0; cab.h = cab.root.rotation.y; cab.root.userData.speed = 0; R.g.player.root.visible = false; cab.savedDist = R.g.cam.dist; R.g.cam.dist = 8; R.g.cam.pitch = .2; cab.free = 0;
    audio.blip(90, .5, 'sawtooth', .05); toast('BLACK CAB', touch ? 'Joystick to drive. Tap OUT to leave.' : 'W and S to drive, A and D to steer, Space for the handbrake, H for the horn, E to get out.', 'good', '', 6000); document.body.classList.add('gs-driving');
  }
  function exitCab() {
    const p = cab.root.position, s = Math.cos(cab.h), c = -Math.sin(cab.h);
    cab.on = false; ctx.hooks.driving = false; cab.parked = true; const px = p.x + s * 1.9; R.g.st.pos.set(Math.max(-5, Math.min(5, p.z < -78 ? px : px)), 0, p.z + c * 1.9); R.g.st.heading = cab.h; R.g.st.speed = 0; R.g.player.root.visible = true; R.g.cam.dist = cab.savedDist; document.body.classList.remove('gs-driving');
  }
  function horn() { audio.blip(392, .45, 'sawtooth', .05); audio.blip(494, .45, 'sawtooth', .05); }
  const joy = { x: 0, y: 0 };
  function drive(dt) {
    const k = R.keys, busy = modal.open; let gas = 0, turn = 0;
    if (!busy) { gas = (k.w || k.arrowup ? 1 : 0) - (k.s || k.arrowdown ? 1 : 0) - joy.y; turn = (k.a || k.arrowleft ? 1 : 0) - (k.d || k.arrowright ? 1 : 0) - joy.x; }
    const brake = k[' ']; const p = cab.root.position;
    cab.v += gas * (Math.sign(gas) === Math.sign(cab.v) || !cab.v ? 7 : 15) * dt; cab.v -= cab.v * (brake ? 3.2 : .55) * dt; cab.v = Math.max(-5, Math.min(15, cab.v)); if (!gas && Math.abs(cab.v) < .08) cab.v = 0;
    cab.steer += (turn - cab.steer) * Math.min(1, dt * 6); cab.h += cab.steer * dt * 1.5 * Math.max(-1, Math.min(1, cab.v / 5)) / (1 + Math.abs(cab.v) * .05);
    const nx = p.x + Math.sin(cab.h) * cab.v * dt, nz = p.z + Math.cos(cab.h) * cab.v * dt, onQuay = nz < -80.5;
    const lim = onQuay ? 24 : 2.15; let hit = false;
    if (Math.abs(nx) <= lim || Math.abs(nx) < Math.abs(p.x)) p.x = nx; else { hit = true; if (!onQuay) cab.h += Math.atan2(Math.sin((Math.cos(cab.h) > 0 ? 0 : Math.PI) - cab.h), Math.cos((Math.cos(cab.h) > 0 ? 0 : Math.PI) - cab.h)) * Math.min(1, dt * 5); }
    let block = nz > 61 || nz < -89.5; for (const t of W.traffic) if (t !== cab.root) { const half = t.userData.half; if (Math.abs(t.position.x - p.x) < 1.95 && Math.abs(t.position.z - nz) < half + 2.4 && Math.abs(t.position.z - nz) < Math.abs(t.position.z - p.z)) block = true; }
    if (nz < -80 && Math.hypot(nx - 3.6, nz + 86) < 2.6) block = true;
    if (block) { if (Math.abs(cab.v) > 2) { audio.noiseBurst(.18, 240, .8, .3); if (!calm) st.shake = Math.min(.35, Math.abs(cab.v) * .03); } cab.v *= -.25; } else p.z = nz;
    if (hit) cab.v *= 1 - Math.min(1, dt * 2.2);
    cab.root.rotation.y = cab.h; p.y = onQuay ? .15 : .02; const v = cab.root.userData.v; v.rotation.z = cab.steer * cab.v * .0045; v.rotation.x = -gas * .012;
    const s = R.g.st; s.pos.set(p.x, 0, p.z); s.heading = cab.h; s.speed = 0; const behind = cab.h + Math.PI;
    // chase camera eases in behind the cab once you stop dragging the view
    if (Math.abs(cab.v) > 1) { let d = behind - R.g.cam.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); R.g.cam.yaw += d * Math.min(1, dt * (cab.v < 0 ? 0 : 2.4)); }
    audio.engine(.35 + Math.abs(cab.v) / 14);
    if (Math.abs(cab.v) > 5 && Math.random() < dt * 26) spray(p.x - Math.sin(cab.h) * 1.8 + (Math.random() - .5) * 1.6, p.z - Math.cos(cab.h) * 1.8, 3, 1.4);
  }
  function traffic(dt) { // vehicles brake for you, for the cab and for each other
    const s = R.g.st;
    for (const t of W.traffic) {
      const u = t.userData; if (t === cab.root && cab.on) continue;
      let want = u.cruise; const chk = (x, z, pad) => { const a = (z - t.position.z) * u.dir; if (Math.abs(x - t.position.x) < 1.75 && a > 0) want = Math.min(want, Math.max(0, (a - u.half - pad) * .9)); };
      if (!cab.on) chk(s.pos.x, s.pos.z, 1.3);
      for (const o of W.traffic) if (o !== t) chk(o.position.x, o.position.z, o.userData.half + 1.6);
      if (t === cab.root && cab.parked) { want = 0; if (Math.hypot(s.pos.x - t.position.x, s.pos.z - t.position.z) > 14) { // drives off once you walk away
        cab.parked = false; if (t.position.z < -78) t.position.set(cab.home, .02, -75); } }
      if (t === cab.root && !cab.parked) { t.position.x += (cab.home - t.position.x) * Math.min(1, dt); const r = u.dir > 0 ? 0 : Math.PI; t.rotation.y += Math.atan2(Math.sin(r - t.rotation.y), Math.cos(r - t.rotation.y)) * Math.min(1, dt * 2); t.position.y = .02; }
      u.speed += (want - u.speed) * Math.min(1, dt * (want < u.speed ? 5 : 1.2));
      if (want < .3 && u.speed < .4 && u.cruise > 0 && !(t === cab.root && cab.parked)) { u.wait = (u.wait || 0) + dt; if (u.wait > 5 && !cab.on && Math.hypot(s.pos.x - t.position.x, s.pos.z - t.position.z) < u.half + 4) { u.wait = -8; horn(); } } else u.wait = Math.min(0, u.wait || 0);
    }
  }

  // --- water spray ----------------------------------------------------------
  const PN = 160, pp = new Float32Array(PN * 3), pv = new Float32Array(PN * 3), pl = new Float32Array(PN); let pi = 0;
  const pg = new T.BufferGeometry(); pg.setAttribute('position', new T.BufferAttribute(pp, 3)); pg.setAttribute('life', new T.BufferAttribute(pl, 1));
  const pm = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: 'attribute float life; varying float vL; void main(){ vL=life; vec4 m=modelViewMatrix*vec4(position,1.); gl_PointSize=clamp(38./-m.z,1.,7.)*step(.001,life); gl_Position=projectionMatrix*m; }',
    fragmentShader: 'varying float vL; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(vec3(.65,.78,1.)*smoothstep(.5,.1,d)*vL*.55,1.); }' });
  const pts = new T.Points(pg, pm); pts.frustumCulled = false; scene.add(pts);
  function spray(x, z, n, k = 1) { if (st.wet < .3) return; for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, r = Math.random() * 1.1 * k; pp.set([x, .06 + (Math.abs(x) > 3.1 ? .14 : 0), z], pi * 3); pv.set([Math.cos(a) * r, 1 + Math.random() * 1.5 * k, Math.sin(a) * r], pi * 3); pl[pi] = 1; pi = (pi + 1) % PN; } }

  // --- HUD ------------------------------------------------------------------
  const chip = document.createElement('div'); chip.id = 'gs-chip';
  chip.innerHTML = `<button id="gs-scan" class="btn small">${touch ? '' : '<span class="kbd">F</span>'}Signal scan<i id="gs-cool"></i></button><span id="gs-aps"></span>`;
  $('hud').appendChild(chip); $('gs-scan').addEventListener('click', e => { scan(); e.currentTarget.blur(); });
  const hud = () => { $('gs-aps').textContent = `Rogue signals ${st.caught.size}/${aps.length}`; $('gs-aps').classList.toggle('done', st.caught.size === aps.length); }; hud();
  if (touch) { for (const [id, t, f] of [['t-jump', 'JUMP', () => jump()], ['t-out', 'OUT', () => exitCab()]]) { const b = document.createElement('button'); b.id = id; b.className = 'tbtn'; b.textContent = t; b.addEventListener('pointerdown', e => { e.preventDefault(); f(); }); $('touch').appendChild(b); }
    const j = $('joy'), mv = e => { const r = j.getBoundingClientRect(); joy.x = Math.max(-1, Math.min(1, (e.clientX - r.left - r.width / 2) / (r.width / 2))); joy.y = Math.max(-1, Math.min(1, (e.clientY - r.top - r.height / 2) / (r.height / 2))); }, z = () => { joy.x = joy.y = 0; };
    let on = false; j.addEventListener('pointerdown', e => { on = true; mv(e); }); j.addEventListener('pointermove', e => on && mv(e)); for (const n of ['pointerup', 'pointercancel']) j.addEventListener(n, () => { on = false; z(); }); }

  function jump() { if (R && !st.air && !cab.on && !R.isBusy()) { st.air = true; st.vy = 4.6; audio.step(false); } }
  addEventListener('keydown', e => {
    if (!R || e.repeat || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) || modal.open || R.isBusy()) return;
    const k = e.key.toLowerCase();
    if (cab.on && k === 'e') { e.stopImmediatePropagation(); if (Math.abs(cab.v) < 4) exitCab(); else toast('BLACK CAB', 'Slow down before you get out.', '', '', 1800); }
    else if (cab.on && k === 'h') horn();
    else if (k === 'f') scan();
    else if (k === ' ') jump();
  }, true);

  function ready(r) {
    R = r; const objs = r.g.objs;
    for (const a of aps) objs.push({ id: 'ap' + a.i, kind: 'npc', pos: a.o.position, get label() { return st.caught.has(a.i) ? 'Contained access point' : 'Investigate the unknown device'; }, get r() { return st.caught.has(a.i) ? 0 : 1.9; }, act: () => hack(a) });
    objs.push({ id: 'cab', kind: 'npc', pos: cabPos, label: 'Drive the black cab', get r() { return cab.on ? 0 : 3.1; }, act: enterCab });
    for (const a of aps) marks.push({ s: label('Rogue signal', '#ff6a5f'), p: () => a.o.position, y: 1.5, ok: () => !st.caught.has(a.i) });
    W.keycards.forEach(k => marks.push({ s: label('Keycard', '#ffc25c'), p: () => k.position, y: .9, ok: () => !k.userData.taken }));
    marks.push({ s: label('Black cab', '#ffffff'), p: () => cab.root.position, y: 3.2, ok: () => !cab.on });
    $('btn-reset').addEventListener('click', () => { try { localStorage.removeItem(SAVE); } catch { /* storage blocked */ } }, true);
    $('chk-rain').addEventListener('change', e => setWeather(e.target.checked ? 'rain' : 'clear'));
    setWeather(st.caught.size === aps.length ? 'clear' : 'rain');
  }

  const v3 = new T.Vector3();
  function frame(dt, t, started) {
    if (!R) return; const s = R.g.st, cam = R.g.camera; st.cool = Math.max(0, st.cool - dt); $('gs-cool').style.transform = `scaleX(${st.cool / 6})`;
    // a tour or fast travel moved the player: leave the cab where it is
    if (cab.on && Math.hypot(s.pos.x - cab.root.position.x, s.pos.z - cab.root.position.z) > 3) { const q = s.pos.clone(); exitCab(); s.pos.copy(q); }
    if (cab.on) drive(dt); if (started) traffic(dt); cabPos.set(cab.root.position.x, 0, cab.root.position.z);
    if (st.air) { st.jump += st.vy * dt; st.vy -= 12.5 * dt; if (st.jump <= 0) { st.jump = 0; st.air = false; st.splash = 0; U.uSplash.value.set(s.pos.x, s.pos.z, 0, 1); spray(s.pos.x, s.pos.z, 22, 1.5); audio.step(true); } }
    ctx.hooks.jumpY = st.jump;
    st.splash += dt; U.uSplash.value.z = st.splash; U.uSplash.value.w = Math.max(0, 1 - st.splash / .9) * .8;
    if (!cab.on && !st.air) { st.stepD += s.speed * dt; if (st.stepD > (s.speed > 5 ? 1.5 : 1.1)) { st.stepD = 0; spray(s.pos.x, s.pos.z, s.speed > 5 ? 9 : 4, s.speed > 5 ? 1 : .6); } }
    for (let i = 0; i < PN; i++) if (pl[i] > 0) { pl[i] = Math.max(0, pl[i] - dt * 2.2); pv[i * 3 + 1] -= 9 * dt; for (let k = 0; k < 3; k++) pp[i * 3 + k] += pv[i * 3 + k] * dt; if (pp[i * 3 + 1] < .02) pl[i] = 0; }
    pg.attributes.position.needsUpdate = pg.attributes.life.needsUpdate = true;
    if (st.scanT >= 0) { st.scanT += dt; U.uScan.value.w = st.scanT * 26; if (st.scanT > 3) { st.scanT = -1; U.uScan.value.w = -1; } }
    const show = st.cool > 0 ? Math.min(1, st.cool) : 0;
    for (const m of marks) { const p = m.p(), d = v3.set(p.x, m.y, p.z).distanceTo(cam.position), on = show > 0 && m.ok() && d < 75 && (6 - st.cool) * 26 > d - 6; m.s.visible = on; if (on) { m.s.position.copy(v3); const k = Math.max(1.1, d * .13); m.s.scale.set(k * 2, k * .5, 1); m.s.material.opacity = show; } }
    for (const a of aps) { const c = st.caught.has(a.i), b = c ? 1 : (Math.sin(t * 9 + a.i) > .2 ? 1 : .1); a.o.userData.led.color.setRGB(c ? .1 : 3 * b, c ? 2 : .2 * b, c ? .6 : .15 * b); a.o.userData.f.material.color.setRGB(c ? .1 : 1.4 * b, c ? .9 : .1, c ? .4 : .08); }
    st.wet += (st.wetTo - st.wet) * Math.min(1, dt * .5); U.uWet.value = st.wet;
    // wider view at speed, and a short knock when the cab hits something
    const sp = cab.on ? Math.abs(cab.v) / 15 : Math.max(0, s.speed - 4.2) / 5; const fov = 58 + (calm ? 0 : sp * 9); if (Math.abs(cam.fov - fov) > .02) { cam.fov += (fov - cam.fov) * Math.min(1, dt * 4); cam.updateProjectionMatrix(); }
    if (st.shake > 0) { st.shake -= dt * .9; cam.position.x += (Math.random() - .5) * st.shake * .3; cam.position.y += (Math.random() - .5) * st.shake * .3; }
  }
  return { ready, frame, setWeather, scan, state: st, cab, aps, hack, enterCab, exitCab, get scanPulse() { return st.scanT >= 0 ? Math.max(0, 1 - st.scanT * 1.6) : 0; } };
}
