"""Backplate: keyed pin pockets, LED holes, wire channels, IDs, screw holes; print tiles and CNC DXF."""
from __future__ import annotations
import math
import numpy as np
from manifold3d import Manifold, CrossSection, OpType

from .config import Config
from .geometry import Petal, Bud, pin_section, d_shape, text_section, DEG


# --------------------------------------------------------------------------- wire chain
def route_chain(cfg: Config, petals: list[Petal]):
    """Order LEDs into one short data chain (nearest neighbour + 2-opt), start nearest the controller."""
    pts = np.array([p.led_xy for p in petals])
    start_xy = controller_xy(cfg)
    n = len(pts)
    start = int(np.argmin(np.hypot(*(pts - start_xy).T)))
    order, left = [start], set(range(n)) - {start}
    while left:
        last = pts[order[-1]]
        j = min(left, key=lambda k: (pts[k][0] - last[0]) ** 2 + (pts[k][1] - last[1]) ** 2)
        order.append(j)
        left.remove(j)
    d = lambda a, b: math.hypot(*(pts[a] - pts[b]))
    improved = True
    while improved:
        improved = False
        for i in range(1, n - 2):
            for k in range(i + 1, n - 1):
                a, b, c, e = order[i - 1], order[i], order[k], order[k + 1]
                if d(a, c) + d(b, e) < d(a, b) + d(c, e) - 1e-6:
                    order[i:k + 1] = order[i:k + 1][::-1]
                    improved = True
    per = math.ceil(n / cfg.n_strips)
    for pos, i in enumerate(order):
        petals[i].chain = pos
        petals[i].strip = pos // per
    hops = [d(order[i], order[i + 1]) for i in range(n - 1)]
    return order, hops


def controller_xy(cfg: Config):
    if cfg.plate_shape == "rect":
        return np.array([cfg.plate_w / 2 - 22, -cfg.plate_h / 2 + 18])
    return np.array([0.0, -cfg.plate_h / 2 + 18])


def screw_holes(cfg: Config):
    if cfg.plate_shape == "rect":
        x, y = cfg.plate_w / 2 - 12, cfg.plate_h / 2 - 12
        return [(-x, y), (x, y), (-x, -y)]
    r = cfg.plate_w / 2 - 10
    return [(r * math.cos(a), r * math.sin(a)) for a in (math.pi / 2 + 0.3, math.pi / 2 - 0.3, -math.pi / 2 + 0.6)]


def dowel_holes(cfg: Config):
    """Through-holes used to register the flip when machining both faces on the CNC."""
    if cfg.plate_shape == "rect":
        return [(-cfg.plate_w / 2 + 8, -cfg.plate_h / 2 + 8), (cfg.plate_w / 2 - 8, cfg.plate_h / 2 - 8)]
    r = cfg.plate_w / 2 - 6
    return [(-r * 0.707, -r * 0.707), (r * 0.707, r * 0.707)]


# --------------------------------------------------------------------------- 2D features (shared by solid + DXF)
def features_2d(cfg: Config, petals: list[Petal], bud: Bud | None, chain):
    """Every machined feature as (name, CrossSection, z_from, z_to, face)."""
    T = cfg.plate_t
    F = []
    for p in petals:
        F.append(("pin_pocket", pin_section(p, cfg, cfg.clearance), -cfg.pocket_depth, 0.1, "front"))
    if bud:
        F.append(("pin_pocket", d_shape(bud.pin_d / 2 + cfg.clearance, cfg.pin_flat, bud.yaw), -cfg.pocket_depth, 0.1, "front"))
    for p in petals:
        c = list(p.led_xy)
        if cfg.led_type == "bullet12":
            F.append(("led_thru", CrossSection.circle(6.1, 48).translate(c), -T - 0.1, 0.1, "front"))
            F.append(("led_cbore", CrossSection.circle(8.0, 48).translate(c), -T - 0.1, -1.5, "back"))
        else:
            F.append(("led_window", CrossSection.circle(3.0, 32).translate(c), -T - 0.1, 0.1, "front"))
            F.append(("led_pcb", CrossSection.circle(5.3, 48).translate(c), -T - 0.1, -1.2, "back"))
    # wire channels on the back, following the chain
    pts = [petals[i].led_xy for i in chain]
    ctrl = tuple(controller_xy(cfg))
    path = [ctrl] + pts
    for a, b in zip(path[:-1], path[1:]):
        seg = CrossSection.batch_hull([CrossSection.circle(cfg.channel_w / 2, 16).translate(list(a)),
                                       CrossSection.circle(cfg.channel_w / 2, 16).translate(list(b))])
        F.append(("channel", seg, -T - 0.1, -T + cfg.channel_d, "back"))
    if cfg.plate_shape == "rect":   # controller pocket on the back (fits an ESP32-C3 SuperMini / QT Py)
        cx, cy = ctrl
        F.append(("controller", CrossSection.square([26, 21], True).translate([cx, cy]), -T - 0.1, -T + 4.0, "back"))
    for x, y in screw_holes(cfg):
        F.append(("screw", CrossSection.circle(2.3, 24).translate([x, y]), -T - 0.1, 0.1, "front"))
        F.append(("screw_csk", CrossSection.circle(4.4, 24).translate([x, y]), -2.2, 0.1, "front"))
    for x, y in dowel_holes(cfg):
        F.append(("dowel", CrossSection.circle(3.05, 24).translate([x, y]), -T - 0.1, 0.1, "front"))
    # IDs: front next to each pocket (hidden once assembled), back next to each LED
    for p in petals:
        ux, uy = math.cos(p.yaw), math.sin(p.yaw)
        nx, ny = -uy, ux
        off = p.pin_d / 2 + 3.6
        tf = text_section(p.label, 3.4).rotate(p.yaw / DEG - 90).translate([p.pin_xy[0] - ux * off, p.pin_xy[1] - uy * off])
        F.append(("engrave_front", tf, -0.45, 0.1, "front"))
        tb = text_section(p.label, 4.0).mirror([1, 0])
        lx, ly = p.led_xy
        bo = cfg.led_body_r + 4.0
        tb = tb.translate([lx + nx * bo, ly + ny * bo])
        F.append(("engrave_back", tb, -T - 0.1, -T + 0.6, "back"))
    return F


def plate_outline(cfg: Config) -> CrossSection:
    if cfg.plate_shape == "circle":
        return CrossSection.circle(cfg.plate_w / 2, 180)
    return CrossSection.square([cfg.plate_w, cfg.plate_h], True)


def build_plate(cfg: Config, F) -> Manifold:
    T = cfg.plate_t
    plate = Manifold.extrude(plate_outline(cfg), T).translate([0, 0, -T])
    cuts = [Manifold.extrude(cs, z1 - z0).translate([0, 0, z0]) for (_, cs, z0, z1, _) in F]
    return plate - Manifold.batch_boolean(cuts, OpType.Add)


# --------------------------------------------------------------------------- print tiles
def bowtie(w=22.0, h=11.0, neck=6.0) -> CrossSection:
    return CrossSection([[(-w / 2, -h / 2), (0, -neck / 2), (w / 2, -h / 2), (w / 2, h / 2), (0, neck / 2), (-w / 2, h / 2)]])


def split_tiles(cfg: Config, plate: Manifold, F):
    """Cut the plate into bed-sized tiles along seams that dodge the holes; add bowtie key pockets."""
    W, H, T = cfg.plate_w, cfg.plate_h, cfg.plate_t
    nx, ny = math.ceil(W / cfg.print_bed), math.ceil(H / cfg.print_bed)
    holes = [(cs.bounds(), name) for (name, cs, *_rest) in F if name in ("pin_pocket", "led_thru", "led_cbore", "led_pcb", "screw_csk", "dowel", "controller")]

    def clearance(axis, v):
        best = 1e9
        for (x0, y0, x1, y1), _ in holes:
            lo, hi = (x0, x1) if axis == 0 else (y0, y1)
            if lo <= v <= hi:
                return -1
            best = min(best, abs(v - lo), abs(v - hi))
        return best

    def seams(n, size, axis):
        out = []
        for k in range(1, n):
            nom = -size / 2 + size * k / n
            cand = np.arange(nom - 30, nom + 30.01, 0.5)
            out.append(float(max(cand, key=lambda v: (clearance(axis, v), -abs(v - nom)))))
        return out

    sx, sy = seams(nx, W, 0), seams(ny, H, 1)
    # bowtie pockets across seams, on the back face: at least two per tile-to-tile joint
    blockers = [cs.bounds() for (name, cs, *_r) in F
                if name in ("pin_pocket", "led_thru", "led_cbore", "led_pcb", "channel", "controller", "screw_csk", "dowel")]
    keys = []
    bt = bowtie()

    SIZES = [(22.0, 11.0, 6.0), (14.0, 7.5, 4.5)]

    def free(x, y, ang, sz=SIZES[0]):
        a_, b_ = sz[0] / 2 + 1.5, sz[1] / 2 + 1.5
        hx, hy = (a_, b_) if ang == 0 else (b_, a_)
        return all(not (bx0 - hx < x < bx1 + hx and by0 - hy < y < by1 + hy) for bx0, by0, bx1, by1 in blockers)

    def joint_keys(axis, s, lo, hi):
        """Spots along seam `s` between lo..hi (the joint between two tiles)."""
        ang = 0 if axis == 0 else 90      # bowtie's long axis spans across the seam
        for sz in SIZES:
            cand = [t for t in np.linspace(lo + 10, hi - 10, 120)
                    if free(*((s, t) if axis == 0 else (t, s)), ang, sz)]
            chosen = []
            for t in sorted(cand, key=lambda t: min(abs(t - lo), abs(t - hi))):   # prefer near the ends
                if all(abs(t - c) > (hi - lo) / 3 for c in chosen):
                    chosen.append(t)
                if len(chosen) == 2:
                    break
            if chosen:
                return [((s, t) if axis == 0 else (t, s), ang, sz) for t in chosen]
        return []

    ybounds = [-H / 2] + sy + [H / 2]
    xbounds = [-W / 2] + sx + [W / 2]
    for s in sx:
        for lo, hi in zip(ybounds[:-1], ybounds[1:]):
            keys += joint_keys(0, s, lo, hi)
    for s in sy:
        for lo, hi in zip(xbounds[:-1], xbounds[1:]):
            keys += joint_keys(1, s, lo, hi)
    pockets = [bowtie(*sz).rotate(ang).translate([x, y]) for (x, y), ang, sz in keys]
    if pockets:
        plate = plate - Manifold.batch_boolean([Manifold.extrude(cs, 3.2).translate([0, 0, -T - 0.1]) for cs in pockets], OpType.Add)
    xs = [-W / 2 - 1] + sx + [W / 2 + 1]
    ys = [-H / 2 - 1] + sy + [H / 2 + 1]
    tiles = []
    for i in range(len(xs) - 1):
        for j in range(len(ys) - 1):
            t = (plate.trim_by_plane([1, 0, 0], xs[i]).trim_by_plane([-1, 0, 0], -xs[i + 1])
                 .trim_by_plane([0, 1, 0], ys[j]).trim_by_plane([0, -1, 0], -ys[j + 1]))
            if not t.is_empty():
                tiles.append(((i, j), t))
    from collections import Counter
    kc = Counter(sz for _, _, sz in keys)
    key_parts = [(f"bowtie_{int(sz[0])}mm_x{n}", Manifold.extrude(bowtie(sz[0] - 0.3, sz[1] - 0.3, sz[2] - 0.3), 3.0)) for sz, n in kc.items()]
    return tiles, key_parts, len(keys), (sx, sy)


# --------------------------------------------------------------------------- CNC DXF
def write_dxf(cfg: Config, F, path_front: str, path_back: str):
    import ezdxf
    T = cfg.plate_t
    for path, face in ((path_front, "front"), (path_back, "back")):
        doc = ezdxf.new("R2010", setup=True)
        doc.units = ezdxf.units.MM
        msp = doc.modelspace()
        mir = -1 if face == "back" else 1   # back is viewed after flipping about the vertical axis

        def add(cs: CrossSection, layer: str):
            if layer not in doc.layers:
                doc.layers.add(layer)
            for poly in cs.to_polygons():
                pts = [(mir * float(x), float(y)) for x, y in poly]
                msp.add_lwpolyline(pts, close=True, dxfattribs={"layer": layer})

        add(plate_outline(cfg), "CUT_OUTLINE_THRU")
        for name, cs, z0, z1, f in F:
            if f == "front":
                depth = "THRU" if z0 <= -T else round(-z0, 2)
            else:
                depth = "THRU" if z1 >= 0 else round(z1 + T, 2)
            if f != face and depth != "THRU":
                continue
            nm = name.upper().replace("_FRONT", "").replace("_BACK", "")
            add(cs, f"{nm}_{f.upper()}_DEPTH_{depth}")
        doc.saveas(path)
