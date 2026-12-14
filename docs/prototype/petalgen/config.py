"""Parameters for the petal wall generator. Every length is in millimetres.

Pass sizes as numbers (mm) or strings with units: "12in", "305mm", "30.5cm".
"""
from __future__ import annotations
from dataclasses import dataclass, field, asdict
import json, re

INCH = 25.4


def to_mm(v) -> float:
    if isinstance(v, (int, float)):
        return float(v)
    m = re.fullmatch(r"\s*([0-9.]+)\s*(in|inch|\"|mm|cm)?\s*", str(v))
    if not m:
        raise ValueError(f"bad length {v!r}")
    n, u = float(m.group(1)), (m.group(2) or "mm")
    return n * {"in": INCH, "inch": INCH, '"': INCH, "mm": 1.0, "cm": 10.0}[u]


@dataclass
class Config:
    name: str = "sample_12in"
    # ---- overall size -------------------------------------------------
    width: float = 12 * INCH          # backplate width
    height: float = 12 * INCH         # backplate height
    plate_shape: str = "rect"         # rect | circle (circle uses min(width,height))
    bloom_shape: str = "circle"       # circle (round flower) | fill (petals out to plate edge)
    edge_margin: float = 4.0          # petal tips stay this far inside the plate edge
    # ---- layout --------------------------------------------------------
    pitch: float = 24.0               # average spacing between petal roots; sets petal count
    golden_angle: float = 137.50776   # degrees
    centre_skip: int = 2              # Vogel indices skipped at the centre (room for the bud)
    shape_span: float = 0.0           # petal shape blends centre->edge over this many pitches (size-invariant);
                                      # 0 = blend over the whole bloom radius
    swirl_deg: float = 10.0           # extra yaw, outer petals swirl this much
    seed_jitter: float = 0.0          # optional random yaw jitter (deg)
    # ---- petal shape (values blend centre -> edge) ---------------------
    length_in: float = 1.45           # petal length / pitch at the centre
    length_out: float = 1.85          # ... at the edge
    width_in: float = 1.15            # petal width / pitch
    width_out: float = 1.4
    tilt_in: float = 38.0             # degrees above the wall (centre petals stand up more)
    tilt_out: float = 19.0
    stand_in: float = 7.0            # root height above the plate at the centre (mm)
    stand_out: float = 2.0            # ... at the edge
    widest_at: float = 0.40           # 0..1 along the petal where it is widest
    tip_round: float = 0.9           # <1 = rounder tip, >1 = sharper tip
    neck: float = 7.0                 # width at the root
    t_root: float = 4.5               # thickness at the root (holds the pin socket)
    t_tip: float = 1.4
    t_edge: float = 0.9               # thickness at the side edges
    # ---- pin / registration -------------------------------------------
    pin_d: tuple = (4.6, 5.2, 5.8)    # pin diameter by ring band -> a petal only fits its band
    pin_flat: float = 0.62            # D-flat at this fraction of radius (keys rotation)
    pin_offset: float = 5.0           # socket centre, mm from the petal root along its axis
    socket_depth: float = 3.0         # how far the pin goes into the petal
    pocket_depth: float = 4.0         # how far the pin goes into the plate
    pin_step: float = 1.0             # standoffs rounded to this, so pins come in few lengths
    clearance: float = 0.15           # radial fit clearance for pins in pockets/sockets
    # ---- LEDs ----------------------------------------------------------
    led_type: str = "bullet12"        # bullet12 (WS2811 12 mm string) | pcb10 (10 mm round WS2812B)
    led_mode: str = "under"           # under: LED sits under its own petal (petal is the hood)
                                      # behind: LED sits inward of the root, shaded by inner neighbours
    led_gap: float = 2.5              # wall between LED hole and pin pocket
    led_z: float = 2.5                # height of the LED's emitting point above the plate face
    led_string_spacing: float = 100.0 # wire length between pixels on the string (bullet12)
    n_strips: int = 1                 # data lines (Lotus used 3)
    # ---- hiding the LED -----------------------------------------------
    view_cone_deg: float = 45.0       # LED must be hidden from any viewer within this angle of straight-on
    view_rays: int = 96
    hide_tolerance: float = 0.02      # max fraction of rays that may see the LED
    petal_gap: float = 0.8            # minimum clearance between neighbouring petals
    solver_iters: int = 30
    # ---- backplate -----------------------------------------------------
    plate_t: float = 6.0
    channel_w: float = 4.5            # wire channel on the back
    channel_d: float = 2.5
    print_bed: float = 250.0          # usable bed; plate is split into tiles larger than this
    keyhole: bool = True
    # ---- centre bud ----------------------------------------------------
    bud: bool = True
    # ---- output --------------------------------------------------------
    mesh_res: float = 1.2             # refine length for print meshes
    preview_res: float = 3.0          # refine length for preview / ray-casting meshes

    def __post_init__(self):
        self.width = to_mm(self.width)
        self.height = to_mm(self.height)
        self.pin_d = tuple(self.pin_d)

    @property
    def plate_w(self):
        return min(self.width, self.height) if self.plate_shape == "circle" else self.width

    @property
    def plate_h(self):
        return min(self.width, self.height) if self.plate_shape == "circle" else self.height

    @property
    def led_hole(self):  # visible front aperture radius
        return {"bullet12": 6.0, "pcb10": 3.0}[self.led_type]

    @property
    def led_body_r(self):  # footprint radius of LED hardware (for spacing checks)
        return {"bullet12": 8.0, "pcb10": 5.3}[self.led_type]

    def to_json(self):
        return json.dumps(asdict(self), indent=2)

    @classmethod
    def from_json(cls, path):
        with open(path) as f:
            return cls(**json.load(f))
