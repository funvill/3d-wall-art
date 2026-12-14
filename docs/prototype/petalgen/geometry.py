"""Layout and per-piece geometry: golden-angle layout, unique petals, D-key pins, centre bud."""
from __future__ import annotations
from dataclasses import dataclass, field
import math
import numpy as np
from manifold3d import Manifold, CrossSection, Mesh
from matplotlib.textpath import TextPath
from matplotlib.font_manager import FontProperties

from .config import Config

DEG = math.pi / 180


# --------------------------------------------------------------------------- helpers
def rot_z(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[c, -s, 0, 0], [s, c, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1.0]])


def rot_y(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[c, 0, s, 0], [0, 1, 0, 0], [-s, 0, c, 0], [0, 0, 0, 1.0]])


def trans(x, y, z):
    m = np.eye(4)
    m[:3, 3] = (x, y, z)
    return m


def m34(M):
    return [list(map(float, M[0])), list(map(float, M[1])), list(map(float, M[2]))]


def d_shape(r: float, flat: float, yaw: float, segs: int = 40) -> CrossSection:
    """D-shaped section: circle radius r with a flat at `flat*r`, flat facing +yaw."""
    c = CrossSection.circle(r, segs)
    keep = CrossSection.square([r * (1 + flat) + 0.01, 2 * r + 2]).translate([-r - 0.01, -r - 1])
    return (c ^ keep).rotate(yaw / DEG)


_FONT = FontProperties(family="DejaVu Sans", weight="bold")


def text_section(s: str, size: float) -> CrossSection:
    tp = TextPath((0, 0), s, size=size, prop=_FONT)
    polys = [p for p in tp.to_polygons() if len(p) >= 3]
    cs = CrossSection.even_odd(polys)
    (x0, y0, x1, y1) = cs.bounds()
    return cs.translate([-(x0 + x1) / 2, -(y0 + y1) / 2])


def to_mesh_arrays(m: Manifold):
    mm = m.to_mesh()
    return np.asarray(mm.vert_properties)[:, :3].astype(np.float64), np.asarray(mm.tri_verts).astype(np.int64)


# --------------------------------------------------------------------------- data
@dataclass
class Petal:
    idx: int                 # 0-based, inner -> outer
    n: int                   # Vogel index
    r: float                 # root radius (mm)
    phi: float               # polar angle (rad)
    t: float                 # 0 centre .. 1 edge of bloom
    band: int                # pin-diameter band
    yaw: float = 0.0
    tilt: float = 0.0
    L: float = 0.0
    W: float = 0.0
    stand: float = 0.0       # root bottom height above plate
    led_xy: tuple = (0.0, 0.0)
    pin_xy: tuple = (0.0, 0.0)
    pin_len: float = 0.0
    pin_d: float = 5.0
    ring: int = 0            # visual ring for animation (Lotus-style)
    chain: int = -1          # position in LED data chain
    strip: int = 0
    notes: list = field(default_factory=list)

    @property
    def label(self):
        return f"{self.idx + 1}"

    @property
    def root_xy(self):
        return (self.r * math.cos(self.phi), self.r * math.sin(self.phi))

    def matrix(self, cfg: Config):
        x, y = self.root_xy
        return trans(x, y, self.stand) @ rot_z(self.yaw) @ rot_y(-self.tilt * DEG)

    def socket_world(self, cfg: Config):
        """World point where the pin enters the petal bottom."""
        M = self.matrix(cfg)
        return (M @ np.array([cfg.pin_offset, 0, 0, 1.0]))[:3]


def lerp(a, b, t):
    return a + (b - a) * t


# --------------------------------------------------------------------------- layout
def layout(cfg: Config, rng=None) -> list[Petal]:
    rng = rng or np.random.default_rng(1)
    c = cfg.pitch / math.sqrt(math.pi)          # Vogel scale: one root per pitch^2
    hw, hh = cfg.plate_w / 2 - cfg.edge_margin, cfg.plate_h / 2 - cfg.edge_margin
    reach_out = cfg.length_out * cfg.pitch * math.cos(cfg.tilt_out * DEG) + 2
    if cfg.plate_shape == "circle" or cfg.bloom_shape == "circle":
        r_max = min(hw, hh) - reach_out
    else:
        r_max = math.hypot(hw, hh) - reach_out
    r_ref = min(hw, hh) - reach_out             # radius at which t == 1
    pts = []
    n = cfg.centre_skip
    while True:
        r = c * math.sqrt(n)
        if r > r_max:
            break
        phi = (n * cfg.golden_angle * DEG) % (2 * math.pi)
        x, y = r * math.cos(phi), r * math.sin(phi)
        ok = True
        if cfg.bloom_shape == "fill" and cfg.plate_shape == "rect":
            # tip must stay inside the plate
            tip = (x + reach_out * math.cos(phi), y + reach_out * math.sin(phi))
            ok = abs(tip[0]) <= hw and abs(tip[1]) <= hh
        if ok:
            pts.append((n, r, phi))
        n += 1
    petals = []
    for i, (n, r, phi) in enumerate(pts):
        t = min(1.0, r / r_ref) if r_ref > 0 else 1.0
        band = min(len(cfg.pin_d) - 1, int(t * len(cfg.pin_d) - 1e-9))
        p = Petal(idx=i, n=n, r=r, phi=phi, t=t, band=band)
        if cfg.shape_span > 0:
            s = min(1.0, r / (cfg.shape_span * cfg.pitch)) ** 0.9
        else:
            s = t ** 0.9
        p.yaw = phi + cfg.swirl_deg * DEG * t + (rng.normal(0, cfg.seed_jitter) * DEG if cfg.seed_jitter else 0)
        p.tilt = lerp(cfg.tilt_in, cfg.tilt_out, s)
        p.L = cfg.pitch * lerp(cfg.length_in, cfg.length_out, s)
        p.W = cfg.pitch * lerp(cfg.width_in, cfg.width_out, s)
        p.pin_d = cfg.pin_d[band]
        stand = lerp(cfg.stand_in, cfg.stand_out, s ** 0.8)
        set_stand(p, cfg, stand)
        petals.append(p)
    # visual rings by radius (for Lotus-style radial patterns)
    n_rings = max(3, int(round((petals[-1].r - petals[0].r) / (cfg.pitch * 0.85))) + 1) if petals else 1
    rs = np.array([p.r for p in petals])
    edges = np.linspace(rs.min(), rs.max() + 1e-6, n_rings + 1)
    for p in petals:
        p.ring = int(np.searchsorted(edges, p.r, side="right") - 1)
    return petals


def set_stand(p: Petal, cfg: Config, stand: float):
    """Set root height so the visible pin length lands on a pin_step multiple."""
    rise = cfg.pin_offset * math.sin(p.tilt * DEG)
    vis = max(cfg.pin_step, round((stand + rise) / cfg.pin_step) * cfg.pin_step)
    p.stand = vis - rise
    p.pin_len = cfg.pocket_depth + vis + cfg.socket_depth
    place_hardware(p, cfg)


def place_hardware(p: Petal, cfg: Config):
    sw = p.socket_world(cfg)
    p.pin_xy = (float(sw[0]), float(sw[1]))
    off = max(cfg.pin_d) / 2 + cfg.clearance + cfg.led_body_r + cfg.led_gap
    d = (math.cos(p.yaw), math.sin(p.yaw))
    sgn = 1.0 if cfg.led_mode == "under" else -1.0
    p.led_xy = (p.pin_xy[0] + sgn * off * d[0], p.pin_xy[1] + sgn * off * d[1])


# --------------------------------------------------------------------------- petal solid
def petal_outline(p: Petal, cfg: Config, n=48) -> np.ndarray:
    """Outline in the petal's local XY plane (root at x=0, tip at x=L)."""
    u = (1 - np.cos(np.linspace(0, math.pi, n))) / 2          # denser at root and tip
    a = math.log(0.5) / math.log(cfg.widest_at)                 # peak of sin(pi*u^a) at widest_at
    g = np.sin(np.pi * np.clip(u, 0, 1) ** a) ** cfg.tip_round
    g = np.where(u > 0.999, 0, g)
    w = cfg.neck / 2 * (1 - u) ** 2 + (p.W / 2) * g
    w = np.maximum(w, 0.15)
    x = u * p.L
    top = np.stack([x, w], 1)
    bot = np.stack([x[::-1], -w[::-1]], 1)
    pts = np.concatenate([top, bot[1:-1]])
    return pts[::-1] if _signed_area(pts) < 0 else pts


def _signed_area(pts):
    x, y = pts[:, 0], pts[:, 1]
    return 0.5 * np.sum(x * np.roll(y, -1) - np.roll(x, -1) * y)


def petal_local(p: Petal, cfg: Config, res: float, engrave=True) -> Manifold:
    """Flat-bottomed, domed petal in its local frame. Prints flat on the bed, no supports."""
    outline = petal_outline(p, cfg)
    halfw = np.interp  # noqa
    xs, ws = outline[:, 0], np.abs(outline[:, 1])
    # half-width lookup along x
    order = np.argsort(xs)
    xk, wk = xs[order], ws[order]

    def thk(v):
        x, y = v[:, 0], v[:, 1]
        u = np.clip(x / p.L, 0, 1)
        w = np.maximum(np.interp(x, xk, wk), 0.2)
        dome = np.clip(1 - (y / w) ** 2, 0, 1) ** 0.6
        tl = cfg.t_tip + (cfg.t_root - cfg.t_tip) * (1 - u) ** 1.3
        return cfg.t_edge + (tl - cfg.t_edge) * dome

    base = Manifold.extrude(CrossSection(outline), 1.0).refine_to_length(res)

    def warp(v):
        v = v.copy()
        v[:, 2] = v[:, 2] * thk(v)
        return v

    m = base.warp_batch(warp)
    if engrave and p.L > 20:
        size = min(p.W * 0.38, 7.0)
        txt = text_section(p.label, size).mirror([0, 1])  # reads correctly from below
        txt = txt.rotate(-90).translate([p.L * 0.42, 0])
        m = m - Manifold.extrude(txt, 0.45).translate([0, 0, -0.05])
    return m


def pin_section(p: Petal, cfg: Config, clearance=0.0) -> CrossSection:
    return d_shape(p.pin_d / 2 + clearance, cfg.pin_flat, p.yaw).translate(list(p.pin_xy))


def petal_world(p: Petal, cfg: Config, res: float, engrave=True) -> Manifold:
    """Petal in wall coordinates with its pin socket cut (vertical D-hole)."""
    M = p.matrix(cfg)
    m = petal_local(p, cfg, res, engrave).transform(m34(M))
    sw = p.socket_world(cfg)
    sock = Manifold.extrude(pin_section(p, cfg, cfg.clearance), sw[2] + cfg.socket_depth + 0.2).translate([0, 0, -0.1])
    return m - sock


def petal_print(p: Petal, cfg: Config, world: Manifold) -> Manifold:
    """Back to the petal's local frame: flat bottom on z=0, ready to print."""
    Mi = np.linalg.inv(p.matrix(cfg))
    return world.transform(m34(Mi))


def pin_solid(p: Petal, cfg: Config) -> Manifold:
    """Straight vertical D-pin. Printed standing up."""
    cs = d_shape(p.pin_d / 2, cfg.pin_flat, 0.0)
    return Manifold.extrude(cs, p.pin_len)


# --------------------------------------------------------------------------- bud
@dataclass
class Bud:
    radius: float
    height: float            # bottom height above plate
    dome_h: float
    pin_d: float = 5.8
    yaw: float = 0.0
    pin_len: float = 0.0

    @property
    def pin_xy(self):
        return (0.0, 0.0)


def bud_world(b: Bud, cfg: Config, res: float) -> Manifold:
    """Faceted dome on a centre pin; caps the middle and hides the innermost LEDs."""
    segs = 13
    sph = Manifold.sphere(1.0, segs * 2)
    dome = sph.trim_by_plane([0, 0, 1], 0.0).scale([b.radius, b.radius, b.dome_h])
    dome = dome + Manifold.cylinder(1.2, b.radius, b.radius, segs * 2).translate([0, 0, -1.2])
    dome = dome.translate([0, 0, b.height + 1.2])
    cs = d_shape(b.pin_d / 2 + cfg.clearance, cfg.pin_flat, b.yaw)
    sock = Manifold.extrude(cs, b.height + cfg.socket_depth + 1.2).translate([0, 0, -0.1])
    return dome - sock


def bud_pin(b: Bud, cfg: Config) -> Manifold:
    return Manifold.extrude(d_shape(b.pin_d / 2, cfg.pin_flat, 0.0), b.pin_len)
