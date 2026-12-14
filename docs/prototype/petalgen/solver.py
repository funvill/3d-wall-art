"""Make petals clear each other and keep every LED out of sight within the viewing cone."""
from __future__ import annotations
import math
import numpy as np
from manifold3d import Manifold, OpType

from .config import Config
from .geometry import (Petal, Bud, petal_world, bud_world, set_stand, place_hardware,
                       to_mesh_arrays, DEG)


def cone_dirs(n: int, half_angle_deg: float) -> np.ndarray:
    """Evenly spread unit vectors inside a cone around +Z (Fibonacci spiral on the cap)."""
    ca = math.cos(half_angle_deg * DEG)
    i = np.arange(n) + 0.5
    z = 1 - (1 - ca) * i / n
    rr = np.sqrt(1 - z * z)
    a = i * math.pi * (3 - math.sqrt(5))
    return np.stack([rr * np.cos(a), rr * np.sin(a), z], 1)


class Solver:
    def __init__(self, cfg: Config, petals: list[Petal], log=print):
        self.cfg, self.petals, self.log = cfg, petals, log
        self.cache: dict[int, Manifold] = {}
        self.bud: Bud | None = None
        self.bud_m: Manifold | None = None
        self.dirs = cone_dirs(cfg.view_rays, cfg.view_cone_deg)
        self.led_angle = {p.idx: 0.0 for p in petals}   # LED placement rotation about the pin
        self.led_push = {p.idx: 0.0 for p in petals}    # extra slide of the LED along the petal axis
        self.report = {}
        self.actions = []
        self.attempts = {}
        self.stand_floor = {p.idx: cfg.led_z + 2.0 for p in petals}   # raised by clash fixes
        self.w_cap = {p.idx: cfg.pitch * cfg.width_out * 1.4 for p in petals}  # lowered by clash fixes
        self.l_cap = {p.idx: cfg.pitch * cfg.length_out * 1.15 for p in petals}

    # ---------------------------------------------------------------- meshes
    def mesh(self, p: Petal) -> Manifold:
        if p.idx not in self.cache:
            self.cache[p.idx] = petal_world(p, self.cfg, self.cfg.preview_res, engrave=False)
        return self.cache[p.idx]

    def dirty(self, p: Petal):
        self.cache.pop(p.idx, None)

    def scene(self) -> Manifold:
        parts = [self.mesh(p) for p in self.petals]
        if self.bud_m is not None:
            parts.append(self.bud_m)
        return Manifold.batch_boolean(parts, OpType.Add)

    # ---------------------------------------------------------------- hardware positions
    def place_led(self, p: Petal):
        place_hardware(p, self.cfg)
        push = self.led_push[p.idx]
        if push:
            p.led_xy = (p.led_xy[0] + push * math.cos(p.yaw), p.led_xy[1] + push * math.sin(p.yaw))
        a = self.led_angle[p.idx]
        if a:
            px, py = p.pin_xy
            vx, vy = p.led_xy[0] - px, p.led_xy[1] - py
            c, s = math.cos(a), math.sin(a)
            p.led_xy = (px + c * vx - s * vy, py + s * vx + c * vy)

    def features(self):
        """(x, y, r, owner, kind) for every hole in the plate."""
        cfg = self.cfg
        f = []
        for p in self.petals:
            f.append((*p.pin_xy, p.pin_d / 2 + cfg.clearance, p.idx, "pin"))
            f.append((*p.led_xy, cfg.led_body_r, p.idx, "led"))
        if self.bud:
            f.append((0.0, 0.0, self.bud.pin_d / 2 + cfg.clearance, -1, "pin"))
        return f

    def hole_conflicts(self, wall=1.5):
        f = self.features()
        bad = []
        for i in range(len(f)):
            for j in range(i + 1, len(f)):
                d = math.hypot(f[i][0] - f[j][0], f[i][1] - f[j][1])
                if d < f[i][2] + f[j][2] + wall:
                    bad.append((f[i], f[j], d))
        # LED holes must also stay on the plate
        hw, hh = self.cfg.plate_w / 2 - 3, self.cfg.plate_h / 2 - 3
        for x, y, r, o, k in f:
            if abs(x) + r > hw or abs(y) + r > hh:
                bad.append(((x, y, r, o, k), None, 0))
        return bad

    def led_clashes(self, p: Petal) -> bool:
        for f1, f2, _ in self.hole_conflicts():
            for f in (f1, f2):
                if f and f[3] == p.idx and f[4] == "led":
                    return True
        return False

    # ---------------------------------------------------------------- collisions
    def neighbours(self):
        ps = self.petals
        for i in range(len(ps)):
            for j in range(i + 1, len(ps)):
                a, b = ps[i], ps[j]
                ax, ay = a.root_xy
                bx, by = b.root_xy
                if math.hypot(ax - bx, ay - by) < (a.L + b.L) * 0.75:
                    yield a, b

    def collisions(self):
        out = []
        g = self.cfg.petal_gap
        for a, b in self.neighbours():
            gap = self.mesh(a).min_gap(self.mesh(b), g + 1.0)
            if gap < g:
                out.append((a, b, gap))
        if self.bud_m is not None:
            for p in self.petals:
                if p.r < self.bud.radius + p.L:
                    gap = self.bud_m.min_gap(self.mesh(p), g + 1.0)
                    if gap < g:
                        out.append((None, p, gap))
        return out

    def fix_collision(self, a: Petal | None, b: Petal):
        cfg = self.cfg
        if a is None:                     # bud vs petal -> lift the bud
            self.bud.height += cfg.pin_step
            self.rebuild_bud()
            return "bud up"
        inner, outer = (a, b) if a.r <= b.r else (b, a)
        if abs(a.r - b.r) < cfg.pitch * 0.3:   # side-by-side: slim both, and remember the limit
            for p in (a, b):
                p.W *= 0.95
                self.w_cap[p.idx] = min(self.w_cap[p.idx], p.W)
                self.dirty(p)
            return "slim"
        if inner.stand < cfg.stand_in + 10:     # stacked: lift the inner petal one pin step
            set_stand(inner, cfg, inner.stand + cfg.pin_step + 1e-3)
            self.stand_floor[inner.idx] = max(self.stand_floor[inner.idx], inner.stand - 1e-3)
            self.place_led(inner)
            self.dirty(inner)
            return "lift"
        inner.L *= 0.95
        self.l_cap[inner.idx] = min(self.l_cap[inner.idx], inner.L)
        self.dirty(inner)
        return "shorten"

    # ---------------------------------------------------------------- visibility
    def led_origin(self, p: Petal):
        return np.array([p.led_xy[0], p.led_xy[1], self.cfg.led_z])

    def visibility(self, scene: Manifold, p: Petal):
        o = self.led_origin(p)
        free = []
        for d in self.dirs:
            hits = scene.ray_cast(o.tolist(), (o + d * 400).tolist())
            if not hits:
                free.append(d)
        return len(free) / len(self.dirs), np.array(free)

    def all_visibility(self):
        sc = self.scene()
        return {p.idx: self.visibility(sc, p) for p in self.petals}

    def cover(self, p: Petal, free: np.ndarray):
        """Extend or widen the petal best placed to shade LED p; grow the bud at the centre."""
        cfg = self.cfg
        lx, ly = p.led_xy
        if cfg.led_mode == "under":
            r = self.cover_own(p, free)
            if r:
                return r
        best, best_s = None, 1e9
        for q in self.petals:
            if q.idx == p.idx:
                continue
            qx, qy = q.root_xy
            dx, dy = math.cos(q.yaw), math.sin(q.yaw)
            vx, vy = lx - qx, ly - qy
            along = vx * dx + vy * dy
            perp = abs(vx * dy - vy * dx)
            if along <= 0 or along > q.L * 1.7 or perp > q.W * 0.8:
                continue
            s = perp + max(0, along - q.L * math.cos(q.tilt * DEG)) * 0.5
            if s < best_s:
                best, best_s = q, s
        rl = math.hypot(lx, ly)
        if self.bud and rl < self.bud_cap - cfg.led_hole and (best is None or rl < self.bud.radius):
            if self.bud.radius < self.bud_cap:
                self.bud.radius = min(self.bud_cap, self.bud.radius + 1.5)
                self.rebuild_bud()
                return "bud wider"
        if best is None:
            return None
        cap = cfg.pitch * cfg.length_out * 1.4
        reach = math.hypot(lx - best.root_xy[0], ly - best.root_xy[1])
        if best.L < max(reach / math.cos(best.tilt * DEG) + 6, best.L) and best.L < cap:
            best.L = min(cap, max(best.L * 1.06, reach / math.cos(best.tilt * DEG) + 6))
            self.dirty(best)
            return f"extend P{best.label}"
        if best.W < cfg.pitch * cfg.width_out * 1.35:
            best.W *= 1.06
            self.dirty(best)
            return f"widen P{best.label}"
        return None

    def cover_own(self, p: Petal, free: np.ndarray):
        """LED under its own petal: widen/lengthen/flatten toward the leak, lower as last resort."""
        cfg = self.cfg
        if len(free) == 0:
            return None
        d = free[:, :2].mean(0)
        c, s = math.cos(-p.yaw), math.sin(-p.yaw)
        ax, ay = c * d[0] - s * d[1], s * d[0] + c * d[1]
        stuck = self.attempts.get(p.idx, 0) > 6
        self.attempts[p.idx] = self.attempts.get(p.idx, 0) + 1
        if stuck and p.tilt > cfg.tilt_out:
            p.tilt = max(cfg.tilt_out, p.tilt - 2.0)
            set_stand(p, cfg, p.stand)
            self.place_led(p)
            self.dirty(p)
            return f"flatten P{p.label} (stuck)"
        if abs(ay) > abs(ax) * 0.8 and p.W * 1.04 <= self.w_cap[p.idx]:
            p.W *= 1.04
            self.dirty(p)
            return f"widen P{p.label}"
        if ax > 0 and p.tilt > cfg.tilt_out + 3:
            p.tilt -= 2.0
            set_stand(p, cfg, p.stand)
            self.place_led(p)
            self.dirty(p)
            return f"flatten P{p.label}"
        if ax > 0 and p.L * 1.04 <= self.l_cap[p.idx]:
            p.L *= 1.04
            self.dirty(p)
            return f"extend P{p.label}"
        if p.stand - cfg.pin_step >= self.stand_floor[p.idx]:
            set_stand(p, cfg, p.stand - cfg.pin_step)
            self.place_led(p)
            self.dirty(p)
            return f"lower P{p.label}"
        if ax < 0 and p.tilt > 6:
            p.tilt -= 2.0
            set_stand(p, cfg, p.stand)
            self.place_led(p)
            self.dirty(p)
            return f"flatten P{p.label}"
        # slide the LED further under the petal, toward its middle
        if self.led_push[p.idx] < p.L * 0.25:
            self.led_push[p.idx] += 2.0
            self.place_led(p)
            if self.led_clashes(p):
                self.led_push[p.idx] -= 2.0
                self.place_led(p)
                return None
            return f"push LED P{p.label}"
        return None

    def try_led_angles(self, p: Petal, scene_wo: Manifold):
        """Rotate the LED around its pin to the best-shaded spot that doesn't clash."""
        best = (self.visibility(scene_wo, p)[0], self.led_angle[p.idx])
        for a in ((-10, 10, -20, 20) if self.cfg.led_mode == 'under' else (-25, 25, -45, 45, -65, 65)):
            self.led_angle[p.idx] = a * DEG
            self.place_led(p)
            if self.led_clashes(p):
                continue
            v = self.visibility(scene_wo, p)[0]
            if v < best[0] - 1e-6:
                best = (v, a * DEG)
        self.led_angle[p.idx] = best[1]
        self.place_led(p)
        return best[0]

    # ---------------------------------------------------------------- bud
    def make_bud(self):
        cfg = self.cfg
        if not cfg.bud:
            return
        if cfg.led_mode == "under":
            rad = self.petals[0].r * 1.1
        else:
            inner_led = min(math.hypot(*p.led_xy) for p in self.petals)
            rad = max(self.petals[0].r * 0.75, inner_led + cfg.led_hole + 4)
        self.bud_cap = max(rad, self.petals[0].r * 1.35)
        self.bud = Bud(radius=rad, height=0, dome_h=rad * 0.5, pin_d=max(cfg.pin_d))
        self.bud.height = self.bud_floor()
        self.rebuild_bud()

    def bud_floor(self):
        top = 0.0
        for p in self.petals:
            v, _ = to_mesh_arrays(self.mesh(p))
            inside = np.hypot(v[:, 0], v[:, 1]) < self.bud.radius + 1
            if inside.any():
                top = max(top, v[inside, 2].max())
        return math.ceil((top + self.cfg.petal_gap + 0.5) / self.cfg.pin_step) * self.cfg.pin_step

    def rebuild_bud(self):
        b = self.bud
        b.dome_h = b.radius * 0.5
        b.height = max(b.height, self.bud_floor())
        b.pin_len = self.cfg.pocket_depth + b.height + 1.2 + self.cfg.socket_depth
        self.bud_m = bud_world(b, self.cfg, self.cfg.preview_res)

    # ---------------------------------------------------------------- main loop
    def run(self):
        cfg, log = self.cfg, self.log
        for p in self.petals:
            self.place_led(p)
        self.make_bud()
        history = []
        for it in range(cfg.solver_iters):
            # 1. clearances
            col = self.collisions()
            for a, b, g in col:
                self.fix_collision(a, b)
            if self.bud:
                self.rebuild_bud()
            # 2. LEDs
            vis = self.all_visibility()
            bad = [(self.petals[i], v, free) for i, (v, free) in vis.items() if v > cfg.hide_tolerance]
            holes = self.hole_conflicts()
            log(f"iter {it}: {len(col)} petal clashes, {len(bad)} LEDs visible, {len(holes)} hole clashes")
            history.append((len(col), len(bad), len(holes)))
            if not col and not bad and not holes:
                break
            sc = self.scene() if bad else None
            for p, v, free in bad:
                if it < 2:
                    self.try_led_angles(p, sc)
                    act = "rotate LED"
                else:
                    act = self.cover(p, free)
                self.actions.append((it, p.label, round(v, 3), act))
            for f1, f2, d in holes:
                for f in (f1, f2):
                    if f and f[4] == "led" and f[3] >= 0:
                        q = self.petals[f[3]]
                        self.led_angle[q.idx] += 15 * DEG
                        self.place_led(q)
                        break
        # final report
        col = self.collisions()
        vis = self.all_visibility()
        holes = self.hole_conflicts()
        self.report = {
            "petals": len(self.petals),
            "petal_clashes": [(a.label if a else "bud", b.label, round(g, 2)) for a, b, g in col],
            "leds_visible": {self.petals[i].label: round(v, 3) for i, (v, _) in vis.items() if v > cfg.hide_tolerance},
            "max_led_visibility": round(max(v for v, _ in vis.values()), 3),
            "mean_led_visibility": round(float(np.mean([v for v, _ in vis.values()])), 4),
            "hole_clashes": len(holes),
            "history": history,
            "view_cone_deg": cfg.view_cone_deg,
        }
        return self.report
