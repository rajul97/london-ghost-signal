"""Adds the hooks that src/upgrade.js needs to the compiled game bundle.

The original (pre-Vite) source is not in this repository, so the few places where
the game has to call the upgrade layer are patched in the built file. Run once on
an unpatched bundle:  python tools/patch_bundle.py assets/index-XXXX.js
Every edit must match exactly once, otherwise nothing is written.
"""
import sys

path = sys.argv[1]
s = open(path, encoding="utf8", newline="").read()
if "__gsx" in s:
    sys.exit("already patched")

EDITS = [
    # quality tiers: shadows on, higher resolution; the upgrade layer owns bloom
    ("ultra:{lights:6,pool:6,shadows:!0,bloom:!0,pr:1.5,rain:3e3,peds:5,aa:!0}",
     "ultra:{lights:0,pool:7,shadows:!0,bloom:!1,pr:2,rain:5e3,peds:9,aa:!1}"),
    ("high:{lights:0,pool:4,shadows:!1,bloom:!1,pr:1.25,rain:2e3,peds:4,aa:!0}",
     "high:{lights:0,pool:6,shadows:!0,bloom:!1,pr:1.5,rain:3500,peds:7,aa:!1}"),
    ("medium:{lights:0,pool:3,shadows:!1,bloom:!1,pr:1,rain:1400,peds:3,aa:!1}",
     "medium:{lights:0,pool:4,shadows:!0,bloom:!1,pr:1.1,rain:2200,peds:5,aa:!1}"),
    ("Lv=Pv.get(`q`)||(", "Lv=Pv.get(`q`)||window.__gsx?.tier()||("),
    # world hook: before static meshes are merged and lights are pooled
    ("let y=Dv(n,zv.pool,",
     "window.__gsx?.world({THREE:qf,merge:ag,cloneSkinned:cg,scene:n,camera:r,renderer:t,W:p,assets:u,"
     "player:h,npcs:g,peds:v,fx:_,quality:zv,tier:Lv,audio:Bv,toast:sv,modal:lv,moon:a});let y=Dv(n,zv.pool,"),
    # ready hook: everything exists, before shaders are compiled
    ("try{h.root.updateMatrixWorld(!0),r.position.set(0,3,60)",
     "window.__gsx?.ready({g:window.__g,rain:k,open:_e,progress:M,isBusy:je,keys:De,teleport:B});"
     "try{h.root.updateMatrixWorld(!0),r.position.set(0,3,60)"),
    # per-frame hook and render override
    ("function at(){ae&&se?", "function at(){if(window.__gsx?.render(se))return;ae&&se?"),
    ("Gv&&e<26&&st()}at()}", "Gv&&e<26&&!window.__gsx&&st()}window.__gsx?.frame(e,Xe,Gv),at()}"),
    # walking input is off while driving the cab
    ("Gv&&!lv.open&&!(Te>0)&&$(`simple`)", "Gv&&!lv.open&&!window.__gsx?.driving&&!(Te>0)&&$(`simple`)"),
    # jump height
    ("h.root.position.set(j.pos.x,.14*(Math.abs(j.pos.x)>3.1&&j.pos.z>-78),j.pos.z)",
     "h.root.position.set(j.pos.x,.14*(Math.abs(j.pos.x)>3.1||j.pos.z<-78)+(window.__gsx?.jumpY||0),j.pos.z)"),
    # sleeves were painted as sherpa collar: keep the collar at the neck
    ("float collar = smoothstep(uNeckY-0.07, uNeckY-0.03, vRest.y);",
     "float collar = smoothstep(uNeckY-0.07, uNeckY-0.03, vRest.y) * (1.0-smoothstep(0.12,0.15,abs(vRest.x)));"),
    # jacket fit, trainers, and coats with sleeves for the passers-by
    ('spine_01:.045,spine_02:.05,spine_03:.05',
     'spine_01:.078,spine_02:.062,spine_03:.05'),
    ('new dl({color:1314829,roughness:.45,metalness:.1})',
     'new dl({color:13221564,roughness:.55,metalness:0})'),
    ('if (y > 0.83) c = uSkin;',
     'if ((y > 0.845 && abs(vRest.x) < 0.16) || abs(vRest.x) > 0.70) c = uSkin;'),
    ('if (y > 0.03) c = vec3(0.07,0.075,0.09);',
     'if (y > 0.065) c = vec3(0.045,0.05,0.065);'),
]
for old, new in EDITS:
    n = s.count(old)
    if n != 1:
        sys.exit(f"expected 1 match, found {n}: {old[:70]}")
    s = s.replace(old, new)
open(path, "w", encoding="utf8", newline="").write(s)
print("patched", len(EDITS), "places")
