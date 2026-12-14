"""Self-contained three.js preview: real petal geometry, approximate LED glow, Lotus-style patterns."""
from __future__ import annotations
import base64, json, math
import numpy as np
import trimesh
from scipy.spatial import cKDTree

from .config import Config
from .geometry import petal_world, bud_world, to_mesh_arrays, d_shape
from manifold3d import Manifold


def b64(a, dtype):
    return base64.b64encode(np.ascontiguousarray(a, dtype=dtype).tobytes()).decode()


def falloff(d, lam):
    return 1.0 / (1.0 + (d / lam) ** 2) * np.exp(-d / (3.2 * lam))


def light_weights(V, N, owner, leds, lam, k=4, own_translucency=0.28):
    """Per-vertex top-k LED contributions. owner = LED index under this vertex's petal (-1 = none)."""
    tree = cKDTree(leds)
    kk = min(k + 3, len(leds))
    d, idx = tree.query(V, kk)
    Lv = leds[idx] - V[:, None, :]
    facing = np.clip(np.einsum("nj,nkj->nk", N, Lv) / (d + 1e-6), 0, 1)
    w = falloff(d, lam) * facing
    own = idx == owner[:, None]
    w = np.where(own, np.maximum(w * 0.15, own_translucency * falloff(d, lam * 1.4)), w)
    order = np.argsort(-w, axis=1)[:, :k]
    ws = np.take_along_axis(w, order, 1).astype(np.float32)
    ids = np.take_along_axis(idx, order, 1).astype(np.float32)
    ids[ws <= 0] = -1
    return ids, ws


def mesh_block(m: Manifold):
    v, f = to_mesh_arrays(m)
    t = trimesh.Trimesh(v, f, process=False)
    return v, f, np.asarray(t.vertex_normals)


def write(cfg: Config, petals, solver, chain, report, path):
    leds = np.array([[p.led_xy[0], p.led_xy[1], cfg.led_z] for p in petals])
    lam = cfg.pitch * 0.55
    # petals + bud in one buffer
    Vs, Fs, Ns, Os, Pid = [], [], [], [], []
    off = 0
    parts = [(p.idx, petal_world(p, cfg, cfg.preview_res * 0.8, engrave=False)) for p in petals]
    if solver.bud is not None:
        parts.append((-1, bud_world(solver.bud, cfg, cfg.preview_res * 0.8)))
    for owner, m in parts:
        v, f, n = mesh_block(m)
        Vs.append(v); Fs.append(f + off); Ns.append(n)
        Os.append(np.full(len(v), owner)); Pid.append(np.full(len(v), owner, np.float32))
        off += len(v)
    V, F, N, O = np.concatenate(Vs), np.concatenate(Fs), np.concatenate(Ns), np.concatenate(Os)
    ids, ws = light_weights(V, N, O, leds, lam)

    # pins (visible stems) as plain geometry
    pv, pf, pn = [], [], []
    off = 0
    pin_list = [(p.pin_xy, p.pin_d, p.pin_len - cfg.pocket_depth, p.yaw) for p in petals]
    if solver.bud is not None:
        b = solver.bud
        pin_list.append(((0.0, 0.0), b.pin_d, b.pin_len - cfg.pocket_depth, 0.0))
    for (x, y), d, L, yaw in pin_list:
        m = Manifold.extrude(d_shape(d / 2, cfg.pin_flat, yaw, 16), max(L - cfg.socket_depth, 0.5)).translate([x, y, 0])
        v, f, n = mesh_block(m)
        pv.append(v); pf.append(f + off); pn.append(n); off += len(v)
    PV, PF, PN = np.concatenate(pv), np.concatenate(pf), np.concatenate(pn)
    pids, pws = light_weights(PV, PN, np.full(len(PV), -1), leds, lam)

    # plate: a fine grid on the front face so the halo has somewhere to land
    W, H = cfg.plate_w, cfg.plate_h
    step = 2.5
    nx, ny = int(W / step) + 1, int(H / step) + 1
    xs, ys = np.linspace(-W / 2, W / 2, nx), np.linspace(-H / 2, H / 2, ny)
    gx, gy = np.meshgrid(xs, ys)
    GV = np.stack([gx.ravel(), gy.ravel(), np.zeros(gx.size)], 1)
    keep = np.ones(len(GV), bool)
    if cfg.plate_shape == "circle":
        keep = np.hypot(GV[:, 0], GV[:, 1]) <= W / 2 + step
    q = np.arange(nx * ny).reshape(ny, nx)
    a, b_, c, d = q[:-1, :-1].ravel(), q[:-1, 1:].ravel(), q[1:, 1:].ravel(), q[1:, :-1].ravel()
    GF = np.concatenate([np.stack([a, b_, c], 1), np.stack([a, c, d], 1)])
    GF = GF[keep[GF].all(1)]
    GN = np.tile([0, 0, 1.0], (len(GV), 1))
    gids, gws = light_weights(GV, GN, np.full(len(GV), -1), leds, lam * 0.9)
    gws *= 1.25

    pix = []
    for p in petals:
        x, y = p.led_xy
        pix.append({"x": round(x, 2), "y": round(y, 2), "a": round(math.degrees(math.atan2(y, x)) % 360, 2),
                    "r": round(math.hypot(x, y), 2), "ring": p.ring, "n": p.n, "chain": p.chain, "id": p.label})
    data = {
        "cfg": {"w": W, "h": H, "t": cfg.plate_t, "shape": cfg.plate_shape, "name": cfg.name, "pitch": cfg.pitch,
                "rings": max(p.ring for p in petals) + 1, "ledz": cfg.led_z, "cone": cfg.view_cone_deg},
        "pix": pix,
        "report": {k: report[k] for k in ("petals", "max_led_visibility", "chain_max_hop_mm", "power_5v_full_white_A",
                                           "petal_length_range_mm", "petal_tilt_range_deg", "plate_tiles", "print_plates_petals")
                   if k in report},
        "petal": {"v": b64(V, np.float32), "n": b64(N, np.float32), "f": b64(F, np.uint32),
                  "id": b64(ids, np.float32), "w": b64(ws, np.float32), "pid": b64(np.concatenate(Pid), np.float32)},
        "pins": {"v": b64(PV, np.float32), "n": b64(PN, np.float32), "f": b64(PF, np.uint32), "id": b64(pids, np.float32), "w": b64(pws, np.float32)},
        "plate": {"v": b64(GV, np.float32), "f": b64(GF, np.uint32), "id": b64(gids, np.float32), "w": b64(gws, np.float32)},
    }
    blob = json.dumps(data, separators=(",", ":"))
    open(path, "w").write(TEMPLATE.replace("/*__DATA__*/null", blob))      # self-contained, works offline
    import os
    web = os.path.join(os.path.dirname(path), "preview_web")                  # page + data.json for hosting
    os.makedirs(web, exist_ok=True)
    open(os.path.join(web, "index.html"), "w").write(TEMPLATE)
    open(os.path.join(web, "data.json"), "w").write(blob)


TEMPLATE = r"""<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Petal LED wall preview</title>
<meta name="claude:search" content="Interactive 3D preview of a parametric 3D-printed petal wall sculpture with a hidden addressable LED under every petal. Orbit the model, pick light patterns, change filament and plate colours, and dim the room to see the glow. Looks like a succulent or dahlia rosette on a square backplate.">
<style>
:root{--bg:#141414;--panel:rgba(24,24,24,.86);--ink:#eee;--mute:#9a9a9a;--acc:#f0b35a}
*{box-sizing:border-box}html,body{margin:0;height:100%;background:var(--bg);color:var(--ink);font:13px/1.4 ui-sans-serif,system-ui,-apple-system,Segoe UI,Helvetica,Arial,sans-serif;overflow:hidden}
#c{position:fixed;inset:0;width:100%;height:100%;display:block}
#ui{position:fixed;top:12px;left:12px;width:300px;max-width:calc(100vw - 24px);background:var(--panel);border:1px solid #2c2c2c;border-radius:10px;padding:12px 14px;backdrop-filter:blur(6px)}
#ui h1{font-size:14px;margin:0 0 2px;font-weight:650;letter-spacing:.01em}#ui .sub{color:var(--mute);font-size:12px;margin-bottom:10px}
label{display:flex;justify-content:space-between;align-items:center;gap:8px;margin:7px 0;color:#ccc}
select,input[type=range]{width:140px;accent-color:var(--acc)}select{background:#222;color:#eee;border:1px solid #3a3a3a;border-radius:6px;padding:3px 4px}
.row{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}.row button{flex:1;background:#232323;color:#ddd;border:1px solid #3a3a3a;border-radius:6px;padding:5px 6px;cursor:pointer;font-size:12px}
.row button.on{border-color:var(--acc);color:var(--acc)}
#stats{margin-top:10px;border-top:1px solid #2e2e2e;padding-top:8px;color:var(--mute);font-size:12px;display:grid;grid-template-columns:auto auto;gap:2px 10px}
#stats b{color:#ddd;font-weight:600;text-align:right}
#hint{position:fixed;right:12px;bottom:10px;color:#777;font-size:11px}
#hide{position:fixed;top:12px;left:12px;display:none}
</style></head><body>
<canvas id="c"></canvas>
<div id="ui">
  <h1>Petal LED wall</h1><div class="sub" id="sub"></div>
  <label>Pattern <select id="pat"></select></label>
  <label>Speed <input id="spd" type="range" min="0" max="3" step="0.05" value="1"></label>
  <label>LED brightness <input id="bri" type="range" min="0" max="2.5" step="0.05" value="1.2"></label>
  <label>Room light <input id="amb" type="range" min="0" max="1.2" step="0.02" value="0.18"></label>
  <label>Petal filament <select id="fil"><option value="f2efe8">White PLA</option><option value="e9dcc4">Ivory</option><option value="b9c7ae">Sage</option><option value="d9b8c4">Blush</option><option value="3a3a3a">Charcoal</option></select></label>
  <label>Plate <select id="plt"><option value="ece8e1">White</option><option value="8a8f94">Aluminium</option><option value="2a2a2a">Black</option></select></label>
  <div class="row"><button id="bPet" class="on">Petals</button><button id="bLed">LED markers</button><button id="bFront">Front</button><button id="bSide">Angle</button></div>
  <div id="stats"></div>
</div>
<div id="hint">drag to orbit · scroll to zoom · right-drag to pan</div>
<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/controls/OrbitControls.js"></script>
<script>
const D0=/*__DATA__*/null;
(async()=>{const D=D0||await fetch('data.json').then(r=>r.json());
function dec(s,T){const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return new T(u.buffer)}
const cfg=D.cfg, PIX=D.pix, N=PIX.length;
document.getElementById('sub').textContent=`${(cfg.w/25.4).toFixed(1)}″ × ${(cfg.h/25.4).toFixed(1)}″ · ${N} petals · ${N} pixels`;
const R=D.report, st=document.getElementById('stats');
const rows=[["Petals",R.petals],["LED seen within ±"+cfg.cone+"°",(R.max_led_visibility*100).toFixed(1)+"% max"],["Petal length",R.petal_length_range_mm.join("–")+" mm"],["Petal tilt",R.petal_tilt_range_deg.join("–")+"°"],["Longest wire hop",R.chain_max_hop_mm+" mm"],["5 V full white",R.power_5v_full_white_A+" A"],["Plate tiles",R.plate_tiles],["Petal print plates",R.print_plates_petals]];
st.innerHTML=rows.map(r=>`<span>${r[0]}</span><b>${r[1]}</b>`).join("");

const canvas=document.getElementById('c');
const renderer=new THREE.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});
renderer.setPixelRatio(Math.min(2,devicePixelRatio));
const scene=new THREE.Scene(); scene.background=new THREE.Color(0x141414);
const cam=new THREE.PerspectiveCamera(35,1,8,6000);
const ctl=new THREE.OrbitControls(cam,canvas); ctl.enableDamping=true;
function view(front){const s=Math.max(cfg.w,cfg.h); if(front){cam.position.set(0,0,s*2.35);}else{cam.position.set(s*1.05,-s*1.55,s*1.55);} ctl.target.set(0,0,10); cam.up.set(0,0,1); if(front)cam.up.set(0,1,0); ctl.update();}
view(true);

// LED colour texture
const texData=new Uint8Array(N*4); const tex=new THREE.DataTexture(texData,N,1,THREE.RGBAFormat); tex.magFilter=tex.minFilter=THREE.NearestFilter; tex.needsUpdate=true;
const U={uLed:{value:tex},uN:{value:N},uGain:{value:1.2},uAmb:{value:0.18},uAlb:{value:new THREE.Color(0xf2efe8)}};
const vs=`attribute vec4 lid; attribute vec4 lw; uniform sampler2D uLed; uniform float uN; varying vec3 vN; varying vec3 vG; varying vec3 vP;
vec3 led(float i){ if(i<0.) return vec3(0.); return texture2D(uLed, vec2((i+.5)/uN,.5)).rgb; }
void main(){ vN=normalize(normalMatrix*normal); vG=led(lid.x)*lw.x+led(lid.y)*lw.y+led(lid.z)*lw.z+led(lid.w)*lw.w; vec4 wp=modelMatrix*vec4(position,1.); vP=wp.xyz; gl_Position=projectionMatrix*viewMatrix*wp; }`;
const fs=`uniform vec3 uAlb; uniform float uGain; uniform float uAmb; varying vec3 vN; varying vec3 vG; varying vec3 vP;
void main(){ vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n; vec3 L=normalize(vec3(.35,.55,.9)); float lam=max(dot(n,normalize((viewMatrix*vec4(L,0.)).xyz)),0.);
 float hemi=.55+.45*n.y; vec3 c=uAlb*uAmb*(.35*hemi+.9*lam) + uAlb*vG*uGain*1.6; c=1.-exp(-c*1.25); gl_FragColor=vec4(pow(c,vec3(1./2.2)),1.); }`;
function mat(color){const u=THREE.UniformsUtils.clone(U); u.uLed.value=tex; u.uAlb.value=new THREE.Color(color); return new THREE.ShaderMaterial({uniforms:u,vertexShader:vs,fragmentShader:fs,side:THREE.DoubleSide});}
function geo(b,withLight,flatNormal){const g=new THREE.BufferGeometry(); const v=dec(b.v,Float32Array); g.setAttribute('position',new THREE.BufferAttribute(v,3));
 if(b.n) g.setAttribute('normal',new THREE.BufferAttribute(dec(b.n,Float32Array),3)); else {const n=new Float32Array(v.length); for(let i=2;i<n.length;i+=3)n[i]=1; g.setAttribute('normal',new THREE.BufferAttribute(n,3));}
 g.setIndex(new THREE.BufferAttribute(dec(b.f,Uint32Array),1));
 const cnt=v.length/3; if(withLight){g.setAttribute('lid',new THREE.BufferAttribute(dec(b.id,Float32Array),4)); g.setAttribute('lw',new THREE.BufferAttribute(dec(b.w,Float32Array),4));}
 else {const id=new Float32Array(cnt*4).fill(-1); g.setAttribute('lid',new THREE.BufferAttribute(id,4)); g.setAttribute('lw',new THREE.BufferAttribute(new Float32Array(cnt*4),4));}
 return g;}
const petMat=mat(0xf2efe8), plateMat=mat(0xece8e1), pinMat=mat(0xf2efe8);
const petals=new THREE.Mesh(geo(D.petal,true),petMat); scene.add(petals);
const pins=new THREE.Mesh(geo(D.pins,true),pinMat); scene.add(pins);
const plate=new THREE.Mesh(geo(D.plate,true),plateMat); scene.add(plate);
// plate edge (thickness)
{const s=cfg.shape==='circle'?new THREE.CylinderGeometry(cfg.w/2,cfg.w/2,cfg.t,96,1,true):new THREE.BoxGeometry(cfg.w,cfg.h,cfg.t);
 if(cfg.shape==='circle'){s.rotateX(Math.PI/2);} s.translate(0,0,-cfg.t/2-0.8); const m=new THREE.Mesh(s,new THREE.MeshBasicMaterial({color:0x1d1d1d})); scene.add(m);}
// LED markers
const mk=new THREE.InstancedMesh(new THREE.SphereGeometry(2.2,12,8),new THREE.MeshBasicMaterial({color:0xffffff}),N); const tmp=new THREE.Object3D();
PIX.forEach((p,i)=>{tmp.position.set(p.x,p.y,cfg.ledz);tmp.updateMatrix();mk.setMatrixAt(i,tmp.matrix)}); mk.visible=false; scene.add(mk);

// ---------------- patterns (named after denverquane/lotus where they match)
function hsv(h,s,v){h=((h%1)+1)%1;const i=Math.floor(h*6),f=h*6-i,p=v*(1-s),q=v*(1-f*s),t=v*(1-(1-f)*s);return [[v,t,p],[q,v,p],[p,v,t],[p,q,v],[t,p,v],[v,p,q]][i%6];}
const maxR=Math.max(...PIX.map(p=>p.r)); const rnd=PIX.map(()=>Math.random());
const P={
 "Spiral rainbow":(p,t)=>hsv(p.a/360+p.r/maxR*0.35-t*0.08,0.85,1),
 "Ripple":(p,t)=>{const k=0.5+0.5*Math.sin(p.r/maxR*9-t*2.6);return hsv(0.07+0.05*k,0.8,0.15+0.85*k*k)},
 "Pinwheel":(p,t)=>{const k=0.5+0.5*Math.sin((p.a/360)*Math.PI*2*5+p.r/maxR*4-t*2);return hsv(0.58+0.25*(p.a/360),0.7,0.1+0.9*k)},
 "Parastichies 13/21":(p,t)=>{const a=(p.n%13)/13,b=(p.n%21)/21;const k=0.5+0.5*Math.sin(Math.PI*2*(a-t*0.25));const j=0.5+0.5*Math.sin(Math.PI*2*(b+t*0.18));return [0.95*k+0.1*j,0.35*k+0.25*j,0.15*k+0.9*j]},
 "Sunset":(p,t)=>{const u=p.r/maxR;return hsv(0.98+0.1*u+0.02*Math.sin(t*0.5+p.a/40),0.85,0.55+0.45*(0.5+0.5*Math.sin(t*0.7-u*3)))},
 "Rings":(p,t)=>{const k=(Math.sin((p.ring/cfg.rings)*Math.PI*2-t*2.2)+1)/2;return hsv(0.12+p.ring/cfg.rings*0.6,0.75,0.08+0.92*Math.pow(k,3))},
 "Breathe warm":(p,t)=>{const k=0.35+0.65*(0.5+0.5*Math.sin(t*1.1));return [1*k,0.62*k,0.3*k]},
 "Sparkle":(p,t)=>{const k=Math.pow(0.5+0.5*Math.sin(t*(1.5+rnd[p.chain%N]*3)+rnd[p.chain%N]*40),14);return [0.18+0.82*k,0.16+0.84*k,0.22+0.78*k]},
 "Clock":(p,t)=>{const s=(t*0.15)%1;let d=((p.a/360-(0.25-s))%1+1)%1;const k=Math.max(0,1-d*5);return hsv(0.55,0.4,0.05+0.95*k)},
 "Chain test":(p,t)=>{const i=Math.floor(t*6)%N;const d=(i-p.chain+N)%N;return d<3?[1,1,1].map(c=>c*(1-d/3)):[0.03,0.03,0.03]},
 "Solid white":()=>[1,1,1],
 "Off":()=>[0,0,0]};
const sel=document.getElementById('pat'); Object.keys(P).forEach(k=>{const o=document.createElement('option');o.textContent=k;sel.appendChild(o)});
let T=0,last=performance.now(),running=true;
function setLeds(t){const f=P[sel.value];for(let i=0;i<N;i++){const c=f(PIX[i],t);texData[i*4]=Math.min(255,c[0]*255);texData[i*4+1]=Math.min(255,c[1]*255);texData[i*4+2]=Math.min(255,c[2]*255);texData[i*4+3]=255;
 }tex.needsUpdate=true; const cols=mk.instanceColor||null; }
const $=id=>document.getElementById(id);
function uni(k,v){[petMat,plateMat,pinMat].forEach(m=>m.uniforms[k].value=v)}
$('bri').oninput=e=>uni('uGain',+e.target.value); $('amb').oninput=e=>uni('uAmb',+e.target.value);
$('fil').onchange=e=>{petMat.uniforms.uAlb.value.set('#'+e.target.value);pinMat.uniforms.uAlb.value.set('#'+e.target.value)};
$('plt').onchange=e=>plateMat.uniforms.uAlb.value.set('#'+e.target.value);
$('bPet').onclick=e=>{petals.visible=!petals.visible;pins.visible=petals.visible;e.target.classList.toggle('on')};
$('bLed').onclick=e=>{mk.visible=!mk.visible;e.target.classList.toggle('on')};
$('bFront').onclick=()=>view(true); $('bSide').onclick=()=>view(false);
function size(){const w=innerWidth,h=innerHeight;renderer.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix()}
addEventListener('resize',size); size();
uni('uGain',1.2); uni('uAmb',0.18);
function frame(now){if(!running)return; const dt=(now-last)/1000; last=now; T+=dt*(+$('spd').value); setLeds(T); ctl.update(); renderer.render(scene,cam); requestAnimationFrame(frame)}
requestAnimationFrame(frame);
// hooks for headless stills
window.__still=(pattern,t,front,amb,bri)=>{running=false; if(pattern)sel.value=pattern; if(amb!=null)uni('uAmb',amb); if(bri!=null)uni('uGain',bri); view(front); setLeds(t||0); ctl.update(); renderer.render(scene,cam); return canvas.toDataURL('image/jpeg',0.9)};
})();
</script></body></html>
"""
