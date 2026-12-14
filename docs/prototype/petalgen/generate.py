"""Run the whole pipeline: layout -> solve -> plate -> print files -> LED maps -> preview.

    python -m petalgen.generate --width 12in --height 12in --out out/sample_12in
    python -m petalgen.generate --config my.json
"""
from __future__ import annotations
import argparse, json, math, os, time
from collections import defaultdict
import numpy as np
import trimesh
from manifold3d import Manifold

from .config import Config, to_mm
from .geometry import (layout, petal_world, petal_print, pin_solid, bud_world, bud_pin, petal_outline,
                       to_mesh_arrays, d_shape, DEG)
from .solver import Solver
from .backplate import (route_chain, features_2d, build_plate, split_tiles, write_dxf, controller_xy,
                        screw_holes, dowel_holes)
from . import preview


def tm(m: Manifold) -> trimesh.Trimesh:
    v, f = to_mesh_arrays(m)
    return trimesh.Trimesh(v, f, process=False)


def save_stl(m: Manifold, path):
    tm(m).export(path)


def pack(items, bed, gap=4.0):
    """Shelf-pack (name, mesh) by XY bbox onto bed x bed plates. Returns list of plates [(name, mesh, dx, dy)]."""
    items = sorted(items, key=lambda it: -(it[1].bounds[1][1] - it[1].bounds[0][1]))
    plates, cur, x, y, row_h = [], [], 0.0, 0.0, 0.0
    for name, mesh in items:
        (x0, y0, _), (x1, y1, _) = mesh.bounds
        w, h = x1 - x0, y1 - y0
        if x + w > bed:
            x, y, row_h = 0.0, y + row_h + gap, 0.0
        if y + h > bed:
            plates.append(cur)
            cur, x, y, row_h = [], 0.0, 0.0, 0.0
        cur.append((name, mesh, x - x0, y - y0))
        x += w + gap
        row_h = max(row_h, h)
    if cur:
        plates.append(cur)
    return plates


def export_3mf(plate, path):
    sc = trimesh.Scene()
    for name, mesh, dx, dy in plate:
        m = mesh.copy()
        m.apply_translation([dx, dy, -m.bounds[0][2]])
        sc.add_geometry(m, node_name=name, geom_name=name)
    sc.export(path)


def wled_ledmap(cfg: Config, petals, cell=None):
    cell = cell or cfg.pitch / 2.2
    W = int(math.ceil(cfg.plate_w / cell))
    H = int(math.ceil(cfg.plate_h / cell))
    grid = -np.ones((H, W), int)
    for p in sorted(petals, key=lambda p: p.chain):
        x, y = p.led_xy
        cx = int((x + cfg.plate_w / 2) / cell)
        cy = int((cfg.plate_h / 2 - y) / cell)       # row 0 = top
        best = None
        for r in range(0, 6):
            for dy in range(-r, r + 1):
                for dx in range(-r, r + 1):
                    gx, gy = cx + dx, cy + dy
                    if 0 <= gx < W and 0 <= gy < H and grid[gy, gx] < 0:
                        d = dx * dx + dy * dy
                        if best is None or d < best[0]:
                            best = (d, gx, gy)
            if best:
                break
        grid[best[2], best[1]] = p.chain
    return {"n": f"{cfg.name}", "width": W, "height": H, "map": grid.flatten().tolist()}


def assembly_svg(cfg: Config, petals, bud, chain, path):
    W, H = cfg.plate_w, cfg.plate_h
    def X(x): return x + W / 2
    def Y(y): return H / 2 - y
    out = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}mm" height="{H}mm" viewBox="0 0 {W} {H}" font-family="Helvetica,Arial,sans-serif">',
           '<rect width="100%" height="100%" fill="white"/>']
    if cfg.plate_shape == "circle":
        out.append(f'<circle cx="{W/2}" cy="{H/2}" r="{W/2}" fill="none" stroke="black" stroke-width="0.3"/>')
    else:
        out.append(f'<rect x="0" y="0" width="{W}" height="{H}" fill="none" stroke="black" stroke-width="0.3"/>')
    # petal footprints
    for p in petals:
        M = p.matrix(cfg)
        ol = petal_outline(p, cfg, 32)
        pts = (M @ np.c_[ol, np.zeros(len(ol)), np.ones(len(ol))].T).T
        d = " ".join(f"{X(a):.2f},{Y(b):.2f}" for a, b in pts[:, :2])
        out.append(f'<polygon points="{d}" fill="hsl({(p.band*70+30)%360},55%,92%)" stroke="#999" stroke-width="0.15"/>')
    # chain
    path_pts = [tuple(controller_xy(cfg))] + [petals[i].led_xy for i in chain]
    d = " ".join(f"{X(a):.2f},{Y(b):.2f}" for a, b in path_pts)
    out.append(f'<polyline points="{d}" fill="none" stroke="#e33" stroke-width="0.35" stroke-dasharray="1.5,1"/>')
    cx, cy = controller_xy(cfg)
    out.append(f'<rect x="{X(cx)-13}" y="{Y(cy)-10.5}" width="26" height="21" fill="none" stroke="#e33" stroke-width="0.3"/>'
               f'<text x="{X(cx)}" y="{Y(cy)+1.5}" font-size="3.5" text-anchor="middle" fill="#e33">ESP32 (back)</text>')
    for p in petals:
        lx, ly = p.led_xy
        out.append(f'<circle cx="{X(lx):.2f}" cy="{Y(ly):.2f}" r="{cfg.led_hole}" fill="none" stroke="#e33" stroke-width="0.25"/>'
                   f'<text x="{X(lx):.2f}" y="{Y(ly)+1.2:.2f}" font-size="2.6" text-anchor="middle" fill="#e33">{p.chain}</text>')
        px, py = p.pin_xy
        r = p.pin_d / 2
        ux, uy = math.cos(p.yaw), math.sin(p.yaw)
        out.append(f'<circle cx="{X(px):.2f}" cy="{Y(py):.2f}" r="{r:.2f}" fill="black"/>'
                   f'<line x1="{X(px):.2f}" y1="{Y(py):.2f}" x2="{X(px+ux*r*1.8):.2f}" y2="{Y(py+uy*r*1.8):.2f}" stroke="black" stroke-width="0.4"/>'
                   f'<text x="{X(px-ux*(r+4)):.2f}" y="{Y(py-uy*(r+4))+1.4:.2f}" font-size="3.6" font-weight="bold" text-anchor="middle">{p.label}</text>')
    if bud:
        out.append(f'<circle cx="{W/2}" cy="{H/2}" r="{bud.radius:.2f}" fill="none" stroke="#a70" stroke-width="0.3" stroke-dasharray="1,1"/>'
                   f'<text x="{W/2}" y="{H/2+1.5}" font-size="3.6" text-anchor="middle" fill="#a70">BUD</text>')
    for x, y in screw_holes(cfg):
        out.append(f'<circle cx="{X(x)}" cy="{Y(y)}" r="2.3" fill="none" stroke="blue" stroke-width="0.3"/>')
    out.append(f'<text x="3" y="{H-3}" font-size="3.2" fill="#555">{cfg.name} · front view 1:1 · black = pin pocket (tick = flat/orientation, number = petal) · red = LED (number = chain position) · print at 100%</text>')
    out.append("</svg>")
    open(path, "w").write("\n".join(out))


def generate(cfg: Config, out: str, log=print):
    t0 = time.time()
    os.makedirs(out, exist_ok=True)
    for sub in ("petals", "plate", "pins", "led", "cnc"):
        os.makedirs(os.path.join(out, sub), exist_ok=True)
    open(os.path.join(out, "config.json"), "w").write(cfg.to_json())

    petals = layout(cfg)
    log(f"layout: {len(petals)} petals on {cfg.plate_w:.1f} x {cfg.plate_h:.1f} mm")
    solver = Solver(cfg, petals, log=log)
    rep = solver.run()
    bud = solver.bud
    chain, hops = route_chain(cfg, petals)
    rep["chain_max_hop_mm"] = round(max(hops), 1)
    rep["chain_total_mm"] = round(sum(hops), 1)

    # ---------------- backplate
    F = features_2d(cfg, petals, bud, chain)
    plate = build_plate(cfg, F)
    save_stl(plate, os.path.join(out, "plate", "backplate_full.stl"))
    tiles, key, n_keys, seams = split_tiles(cfg, plate, F)
    if len(tiles) > 1:
        for (i, j), t in tiles:
            save_stl(t.translate([0, 0, cfg.plate_t]), os.path.join(out, "plate", f"backplate_tile_{i}{j}.stl"))
        for kname, kpart in key:
            save_stl(kpart, os.path.join(out, "plate", f"{kname}.stl"))
    write_dxf(cfg, F, os.path.join(out, "cnc", "backplate_front.dxf"), os.path.join(out, "cnc", "backplate_back_mirrored.dxf"))
    log(f"plate: {len(tiles)} tile(s), {n_keys} bowtie keys")

    # ---------------- petals
    items, bad = [], []
    for p in petals:
        w = petal_world(p, cfg, cfg.mesh_res, engrave=True)
        loc = petal_print(p, cfg, w)
        if loc.status().name != "NoError" or loc.volume() <= 0:
            bad.append(p.label)
        mesh = tm(loc)
        mesh.export(os.path.join(out, "petals", f"P{int(p.label):03d}.stl"))
        items.append((f"P{int(p.label):03d}", mesh))
    if bud:
        bw = bud_world(bud, cfg, cfg.mesh_res).translate([0, 0, -bud.height])
        bmesh = tm(bw)
        bmesh.export(os.path.join(out, "petals", "BUD.stl"))
        items.append(("BUD", bmesh))
    plates = pack(items, cfg.print_bed)
    for k, pl in enumerate(plates):
        export_3mf(pl, os.path.join(out, "petals", f"petal_plate_{k+1:02d}.3mf"))
    log(f"petals: {len(items)} parts on {len(plates)} print plate(s)")

    # ---------------- pins (grouped: any pin in a group fits any petal in that group)
    groups = defaultdict(list)
    for p in petals:
        groups[(p.pin_d, round(p.pin_len, 1))].append(p.label)
    if bud:
        groups[(bud.pin_d, round(bud.pin_len, 1))].append("BUD")
    pin_items = []
    pin_table = []
    for (d, L), labels in sorted(groups.items()):
        proto = Manifold.extrude(d_shape(d / 2, cfg.pin_flat, 0), L)
        name = f"pin_d{d}_L{L}"
        save_stl(proto, os.path.join(out, "pins", f"{name}_x{len(labels)}.stl"))
        pin_table.append({"pin": name, "diameter": d, "length": L, "count": len(labels), "petals": labels})
        for k in range(len(labels)):
            pin_items.append((f"{name}_{k}", tm(proto)))
    for k, pl in enumerate(pack(pin_items, cfg.print_bed, gap=3)):
        export_3mf(pl, os.path.join(out, "pins", f"pins_plate_{k+1:02d}.3mf"))

    # ---------------- LED maps
    lotus = []
    for p in sorted(petals, key=lambda p: p.chain):
        x, y = p.led_xy
        per = math.ceil(len(petals) / cfg.n_strips)
        lotus.append({"id": p.label, "strip": p.strip, "index": p.chain - p.strip * per, "chain": p.chain,
                      "angle": round(math.degrees(math.atan2(y, x)) % 360, 2), "radius": round(math.hypot(x, y), 2),
                      "ring": p.ring, "x": round(x, 2), "y": round(y, 2), "vogel_n": p.n})
    json.dump({"name": cfg.name, "units": "mm", "origin": "plate centre, +y up, viewed from front",
               "count": len(lotus), "strips": cfg.n_strips, "rings": max(p.ring for p in petals) + 1, "pixels": lotus},
              open(os.path.join(out, "led", "layout.json"), "w"), indent=1)
    json.dump(wled_ledmap(cfg, petals), open(os.path.join(out, "led", "ledmap.json"), "w"))
    json.dump([[q["x"], q["y"]] for q in lotus], open(os.path.join(out, "led", "pixelblaze_map.json"), "w"))
    assembly_svg(cfg, petals, bud, chain, os.path.join(out, "assembly_map_1to1.svg"))

    # ---------------- report
    n = len(petals)
    rep.update({
        "size_mm": [round(cfg.plate_w, 1), round(cfg.plate_h, 1)],
        "petal_print_errors": bad,
        "pins": pin_table,
        "print_plates_petals": len(plates),
        "plate_tiles": len(tiles),
        "bowtie_keys": n_keys,
        "led_type": cfg.led_type,
        "power_5v_full_white_A": round(n * 0.06, 2),
        "bud": None if not bud else {"radius": round(bud.radius, 1), "height": bud.height, "pin_len": bud.pin_len},
        "petal_length_range_mm": [round(min(p.L for p in petals), 1), round(max(p.L for p in petals), 1)],
        "petal_tilt_range_deg": [round(min(p.tilt for p in petals), 1), round(max(p.tilt for p in petals), 1)],
        "seconds": round(time.time() - t0, 1),
    })
    rep["actions"] = solver.actions
    json.dump(rep, open(os.path.join(out, "report.json"), "w"), indent=1)

    # ---------------- preview
    preview.write(cfg, petals, solver, chain, rep, os.path.join(out, "preview.html"))
    log(f"done in {time.time()-t0:.1f}s -> {out}")
    return petals, solver, rep


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--config")
    ap.add_argument("--width")
    ap.add_argument("--height")
    ap.add_argument("--pitch", type=float)
    ap.add_argument("--plate-shape", choices=["rect", "circle"])
    ap.add_argument("--bloom-shape", choices=["circle", "fill"])
    ap.add_argument("--led-type", choices=["bullet12", "pcb10"])
    ap.add_argument("--name")
    ap.add_argument("--out", default=None)
    a = ap.parse_args()
    cfg = Config.from_json(a.config) if a.config else Config()
    for k in ("width", "height"):
        if getattr(a, k):
            setattr(cfg, k, to_mm(getattr(a, k)))
    if a.pitch: cfg.pitch = a.pitch
    if a.plate_shape: cfg.plate_shape = a.plate_shape
    if a.bloom_shape: cfg.bloom_shape = a.bloom_shape
    if a.led_type: cfg.led_type = a.led_type
    if a.name: cfg.name = a.name
    generate(cfg, a.out or os.path.join("out", cfg.name))


if __name__ == "__main__":
    main()
