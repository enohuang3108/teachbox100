"""blender -b --factory-startup -P scripts/home-art/plinth.py

All dimensions are in decimetres, in Blender XYZ (+Z up, front is -Y).
Each animated part is built in its own rest frame. The only conversion to
Three.js coordinates is at the glTF boundary. No modifiers or external assets.
"""
import json
import struct
from math import atan2, cos, degrees, pi, radians, sin
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
GLB = ROOT / "public/3d_model/home-plinth.glb"
PREVIEW = ROOT / "scripts/home-art/preview"
FOV = 26.0
WIDTH, HEIGHT = 1440, 900
TRAIN_SCALE = 1.74
CASTLE_SCALE = 1.6
DIE_SCALE = 1.66
GAUGE = 1.6 * TRAIN_SCALE
RAIL_TOP = 0.5
HALF_WHEELBASE = 1.08 * TRAIN_SCALE
PORTAL_MOUTH = np.array((-24.85, 11.0, 0.0))
PORTAL_YAW = radians(-17)
PORTAL_START = 4.85
PORTAL_DEPTH = 8.35
PORTAL_RADIUS = 2.55
PORTAL_SPRING = 4.75
TOP_EDGE = 32 - 1.2  # the right edge of the flat surface, before the fillet

PAPER = "f2ece1"
RED = "e2583a"
NAVY = "3b4560"
PALETTE = {
    "plinth_top": PAPER, "plinth_side": "e4dac8",
    "rail": NAVY, "sleeper": "b98255",
    "castle_wall": "f4e7cf", "castle_roof": RED, "castle_flag": "f2b632",
    "train_body": RED, "train_trim": NAVY, "train_window": NAVY, "wheel": NAVY,
    "die_body": "f7f2e8", "die_pip": NAVY, "inlay": "e4dac8",
}


def check(condition, message):
    if not condition:
        raise RuntimeError(message)


def rgba(code):
    def linear(s):
        c = int(s, 16) / 255
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return tuple(linear(code[i:i+2]) for i in (0, 2, 4)) + (1.0,)


def yaw(a):
    return np.array(((cos(a), -sin(a), 0), (sin(a), cos(a), 0), (0, 0, 1)))


class Part:
    """Indexed faces with analytic bevel normals, independent of triangulation."""

    def __init__(self, name, origin=(0, 0, 0), angle=0):
        self.name, self.origin, self.angle = name, np.array(origin, float), angle
        self.xyz, self.normals, self.faces, self.roles = [], [], [], []

    def scale(self, factor):
        # Bake dimensions into the local mesh. Keep animation pivots at scale 1.
        self.xyz = (np.asarray(self.xyz) * factor).tolist()

    def vertex(self, xyz, normal=(0, 0, 0)):
        self.xyz.append(tuple(xyz))
        self.normals.append(tuple(normal))
        return len(self.xyz) - 1

    def face(self, ids, role):
        self.faces.append(tuple(ids))
        self.roles.append(role)

    def bridge(self, low, high, role):
        for i in range(len(low)):
            # At the poles of a round box the quarter circles become one point.
            self.face(dict.fromkeys((low[i-1], low[i], high[i], high[i-1])), role)

    def place(self, start, center, rotation):
        for data, offset in ((self.xyz, center), (self.normals, 0)):
            data[start:] = (np.array(data[start:]) @ rotation.T + offset).tolist()

    def box(self, role, center, size, edge=None, steps=2, *, corner=None,
            arc_steps=None, lid=None, rotation=None):
        """Rounded rectangle with independent plan radius and rolled rim."""
        start = len(self.xyz)
        x, y, z = np.array(size) * 0.5
        b = edge if edge is not None else min(size) * 0.035
        r = corner if corner is not None else b
        n = arc_steps or steps
        check(0 < b <= r < min(x, y) and b < z, f"Invalid fillet on {self.name}")
        prev = None
        for sign in (-1, 1):
            for j in range(steps + 1):
                k = steps - j if sign < 0 else j
                a = sign * k * pi / (2 * steps)
                radius = r - b + b * cos(a)
                h = sign * (z - b) + b * sin(a)
                ring = []
                for q, (sx, sy) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))):
                    cx, cy = sx * (x-r), sy * (y-r)
                    if radius < 1e-8:
                        ring.extend([self.vertex((cx, cy, h), (0, 0, sign))] * (n+1))
                        continue
                    for i in range(n+1):
                        t = (q + i/n) * pi/2
                        u, v = cos(t), sin(t)
                        ring.append(self.vertex((cx + radius*u, cy + radius*v, h),
                                                (cos(a)*u, cos(a)*v, sin(a))))
                if prev is None:
                    self.face(reversed(tuple(dict.fromkeys(ring))), role)
                else:
                    self.bridge(prev, ring, lid if lid and sign > 0 and j > 0 else role)
                prev = ring
        self.face(dict.fromkeys(prev), lid or role)
        self.place(start, center, np.eye(3) if rotation is None else rotation)

    def lathe(self, role, center, profile, count, rotation=None):
        """Profile rows are (radius, height, outward normal elevation in degrees)."""
        start = len(self.xyz)
        prev = None
        for r, h, angle in profile:
            a = radians(angle)
            ring = []
            for i in range(count):
                t = 2*pi*i/count
                ring.append(self.vertex((r*cos(t), r*sin(t), h),
                                        (cos(a)*cos(t), cos(a)*sin(t), sin(a))))
            if prev is None:
                self.face(reversed(ring), role)
            else:
                self.bridge(prev, ring, role)
            prev = ring
        self.face(prev, role)
        if rotation is not None:
            self.place(start, center, rotation)
        else:
            self.xyz[start:] = (np.array(self.xyz[start:]) + center).tolist()

    def drum(self, role, center, r, height, bevel, count=20, rotation=None):
        h = height/2
        check(0 < bevel < min(r, h), "Invalid cylinder radius")
        self.lathe(role, center, [(r-bevel, -h, -90), (r, -h+bevel, 0),
                                  (r, h-bevel, 0), (r-bevel, h, 90)], count, rotation)


def bezier(points, segments):
    a, b, c, d = np.asarray(points, float)
    t = np.linspace(0, 1, segments + 1)[:, None]
    return (1-t)**3*a + 3*t*(1-t)**2*b + 3*t*t*(1-t)*c + t**3*d


def tangents(points):
    delta = np.gradient(points, axis=0)
    return delta / np.linalg.norm(delta, axis=1)[:, None]


def surface():
    slab = Part("Plinth")
    slab.box("plinth_side", (0, 0, -8), (64, 44, 16), 1.2, 8,
             corner=7, arc_steps=20, lid="plinth_top")
    # Replace the lid cap with a rim and an inset centre. A shallow routed
    # channel joins their boundaries, with no decal or coplanar backing face.
    groove = Part("Inlay")
    outer = slab.faces.pop()
    slab.roles.pop()
    rim = np.asarray([slab.xyz[i] for i in outer])
    centers = np.sign(rim) * (25, 15, 0)
    along = (rim - centers) / 5.8

    def inset(part, offset, depth, tilt=0):
        return [part.vertex(c + (7-offset)*u - (0, 0, depth),
                            u*sin(tilt) + (0, 0, cos(tilt)))
                for c, u in zip(centers, along)]

    slab.bridge(outer, inset(slab, 1.5, 0), "plinth_top")
    slab.face(inset(slab, 1.7, 0), "plinth_top")
    prev = inset(groove, 1.5, 0)
    for offset, drop, tilt in [(1.55, 0.035, -0.55), (1.6, 0.05, 0),
                               (1.65, 0.035, 0.55), (1.7, 0, 0)]:
        ring = inset(groove, offset, drop, tilt)
        groove.bridge(prev, ring, "inlay")
        prev = ring
    tunnel(slab)
    return slab, groove


def tunnel(slab):
    """A hollow vaulted portal with rolled lips and a recessed end wall."""
    start = len(slab.xyz)
    r, h, depth = PORTAL_RADIUS, PORTAL_SPRING, PORTAL_DEPTH
    outside, edge = r + 0.92, 0.17
    # Trace the lining outward to the mouth, then back over the roof.
    profile = [(r, depth-0.18, -1, 0), (r, edge, -1, 0)]
    for t in np.linspace(0, pi/2, 5)[1:]:
        profile.append((r+edge-edge*cos(t), edge-edge*sin(t), -cos(t), -sin(t)))
    for t in np.linspace(0, pi/2, 5):
        profile.append((outside-edge+edge*sin(t), edge-edge*cos(t), sin(t), -cos(t)))
    for t in np.linspace(0, pi/2, 5):
        profile.append((outside-edge+edge*cos(t), depth-edge+edge*sin(t), cos(t), sin(t)))

    role = "plinth_side"
    rings = []
    for radius, y, radial, ny in profile:
        ring = [slab.vertex((radius, y, 0), (radial, ny, 0))]
        for a in np.linspace(0, pi, 33):
            ring.append(slab.vertex((radius*cos(a), y, h+radius*sin(a)),
                                    (radial*cos(a), ny, radial*sin(a))))
        ring.append(slab.vertex((-radius, y, 0), (-radial, ny, 0)))
        if rings:
            prev = rings[-1]
            for i in range(len(ring)-1):
                slab.face((prev[i], ring[i], ring[i+1], prev[i+1]), role)
        rings.append(ring)
    slab.face(rings[0], "rail")  # deep shadow at the blind end
    slab.face(reversed(rings[-1]), role)
    # Close the underside as a single U-shaped polygon.
    slab.face([row[0] for row in reversed(rings)] + [row[-1] for row in rings], role)
    slab.place(start, PORTAL_MOUTH, yaw(PORTAL_YAW))
    check(np.all(np.abs(slab.xyz[start:])[:, :2] <= (30.3, 20.3)), "Portal over the rim")


def railway():
    # A straight section inside the vault lets the page hide/show a full car
    # without piercing the back wall. Ease out of it tangent to the first turn.
    direction = yaw(PORTAL_YAW)[:2, 1]
    mouth = PORTAL_MOUTH[:2]
    inside = np.linspace(mouth + PORTAL_START*direction, mouth, 65)
    entry = bezier([mouth, mouth - 2.3*direction, (-26.6, 7.5), (-26.6, 5)], 512)
    turn = bezier([(-26.6, 5), (-26.6, -5.2), (-20.6, -12.2), (-12, -12.2)], 1024)
    bend = np.vstack((inside, entry[1:], turn[1:]))
    sweep = bezier([(-12, -12.2), (0, -12.2), (3, 1.4), (12, 5)], 1024)
    exit_bend = bezier([(12, 5), (19.5, 8), (24, 8), (28, 8)], 512)
    dense = np.vstack((bend, sweep[1:], exit_bend[1:], (TOP_EDGE, 8)))
    distance = np.r_[0, np.cumsum(np.linalg.norm(np.diff(dense, axis=0), axis=1))]

    def point(s):
        return np.array([np.interp(s, distance, a) for a in dense.T])

    length = distance[-1]
    xy = point(np.linspace(0, length, int(length / 0.38) + 1)).T
    directions = tangents(xy)
    path = Part("TrackPath")
    for x, y in xy:
        path.vertex((x, y, RAIL_TOP))

    track = Part("Track")
    # Stop the sleepers on the flat, including their four rotated corners.
    ties = np.arange(length-0.62, 0.4, -1.48)[::-1]
    for s in ties:
        dx, dy = point(s + 0.1) - point(s - 0.1)
        rotation = yaw(atan2(dy, dx))
        size = (0.71, GAUGE + 1.02, 0.25)
        extent = np.abs(rotation[:2, :2]) @ (np.array(size[:2])/2)
        if np.all(np.abs(point(s)) + extent <= (30.8, 20.8)):
            track.box("sleeper", (*point(s), 0.125), size, 0.03, 1, rotation=rotation)
    # Sweep one continuous chamfered section along each offset curve.
    for offset in (-GAUGE/2, GAUGE/2):
        prev = None
        for p, (dx, dy) in zip(xy, directions):
            ring = []
            for q, (su, sv) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))):
                for k in (q, q+1):
                    u, v = cos(k*pi/2), sin(k*pi/2)
                    lateral = offset + 0.142*su + 0.018*u
                    pos = p + lateral*np.array((-dy, dx))
                    ring.append(track.vertex((*pos, 0.375 + 0.107*sv + 0.018*v),
                                             (-dy*u, dx*u, v)))
            if prev is None:
                track.face(reversed(ring), "rail")
            else:
                track.bridge(prev, ring, "rail")
            prev = ring
        track.face(prev, "rail")

    check(np.all(np.abs(track.xyz)[:, :2] <= (TOP_EDGE + 1e-6, 20.8)),
          "Rails or sleepers extend beyond the flat top")
    cars = []
    for i in range(3):
        s = distance[len(bend)-1] + 1.95 - 4.38*TRAIN_SCALE*i
        # The axle chord keeps both pairs of wheels on the rails in the bend.
        rear, front = point(s-HALF_WHEELBASE), point(s+HALF_WHEELBASE)
        dx, dy = front - rear
        car = Part(f"Train{i}", (*((front+rear)/2), RAIL_TOP), atan2(dy, dx))
        train_car(car, i == 0)
        car.scale(TRAIN_SCALE)
        # Test the real roof and wheel vertices against the vaulted cross section.
        x, y, z = np.asarray(car.xyz).T
        radial = np.hypot(y, np.maximum(z + RAIL_TOP - PORTAL_SPRING, 0))
        check(radial.max() < PORTAL_RADIUS-0.1 and
              abs(x).max() < min(PORTAL_START, PORTAL_DEPTH-0.18-PORTAL_START),
              f"{car.name} does not fit in the portal")
        cars.append(car)
    return [track, path, *cars]


def train_car(car, engine):
    red, trim, glass = "train_body", "train_trim", "train_window"
    car.box(trim, (0, 0, 0.6), (3.52, 1.22, 0.34), 0.055)
    car.box(red, (0, 0, 0.904), (3.68, 1.24, 0.4), 0.085, 3)
    for x in (-1.08, 1.08):
        for side in (-1, 1):
            axle = np.array(((1, 0, 0), (0, 0, side), (0, -side, 0)))
            car.drum("wheel", (x, side*0.8, 0.51), 0.51, 0.35, 0.055, 24, axle)
            car.drum(red, (x, side*0.99, 0.51), 0.224, 0.08, 0.024, 20, axle)

    if engine:
        along = np.array(((0, 0, 1), (1, 0, 0), (0, 1, 0)))
        car.drum(red, (0.64, 0, 1.61), 0.675, 2.08, 0.095, 28, along)
        car.drum(trim, (1.69, 0, 1.61), 0.52, 0.12, 0.035, 24, along)
        car.drum(red, (1.763, 0, 1.61), 0.29, 0.06, 0.02, 20, along)
        car.drum(trim, (1.07, 0, 2.44), 0.225, 0.59, 0.035)
        car.drum(trim, (1.07, 0, 2.77), 0.32, 0.19, 0.044)
        cx, length, roof = -1.02, 1.52, 2.79
    else:
        cx, length, roof = 0, 3.42, 2.48
    car.box(red, (cx, 0, (1.05+roof)/2), (length, 1.88, roof-1.05),
            0.11, 3, corner=0.18, arc_steps=4)
    # A thick, rolled overhang and individual softly rounded window panes.
    car.box(red, (cx, 0, roof+0.1), (length+0.14, 2.02, 0.48),
            0.21, 4, corner=0.29, arc_steps=5)
    for side in (-1, 1):
        face_out = np.array(((1, 0, 0), (0, 0, side), (0, -side, 0)))
        for x in ([cx] if engine else [-1.02, 0, 1.02]):
            car.box(glass, (x, side*0.945, roof-0.56),
                    (0.98 if engine else 0.78, 0.69, 0.07),
                    0.022, 2, corner=0.089, arc_steps=3, rotation=face_out)


def arch(part, role, center, width, spring, depth, angle=0):
    """A small round-headed relief. The first ring sits inside the wall."""
    start = len(part.xyz)
    r, bevel = width/2, min(0.043, depth/3)
    prev = None
    for y, inset in ((depth, 0), (bevel, 0), (0, bevel)):
        ring = [part.vertex((-r+inset, y, inset)), part.vertex((r-inset, y, inset))]
        for t in np.linspace(0, pi, 17):
            ring.append(part.vertex(((r-inset)*cos(t), y, spring+(r-inset)*sin(t))))
        if prev is None:
            part.face(reversed(ring), role)
        else:
            part.bridge(prev, ring, role)
        prev = ring
    part.face(prev, role)
    part.place(start, center, yaw(angle))


def keep_shell():
    """A single stepped solid. Adjacent cells share vertices and have no internal faces."""
    xy = (-2.925, -1.925, -1.295, -0.305, 0.305, 1.295, 1.925, 2.925)
    levels = (0, 6.78, 7.22, 7.96)
    solid = set()
    for i in range(7):
        for j in range(7):
            rim = i in (0, 6) or j in (0, 6)
            # The front corners are occupied by the two round towers.
            merlon = rim and i % 2 == j % 2 == 0 and (j != 0 or i in (2, 4))
            for k in range(1 + rim + merlon):
                solid.add((i, j, k))

    block = Part("Castle")
    indices = {}
    for cell in sorted(solid):
        for axis in range(3):
            for side in (-1, 1):
                neighbor = list(cell)
                neighbor[axis] += side
                if tuple(neighbor) in solid:
                    continue
                face = []
                for a, b in ((0, 0), (1, 0), (1, 1), (0, 1)):
                    corner = list(cell)
                    corner[axis] += int(side > 0)
                    corner[(axis+1) % 3] += a
                    corner[(axis+2) % 3] += b
                    i, j, k = corner
                    key = (i, j, k)
                    if key not in indices:
                        indices[key] = block.vertex((xy[i], xy[j], levels[k]))
                    face.append(indices[key])
                block.face(face if side > 0 else reversed(face), "castle_wall")
    return block


def bevel_keep(block):
    """Dissolve the construction grid, then roll all exposed stone edges together."""
    import bmesh
    bm = bmesh.new()
    try:
        vertices = [bm.verts.new(p) for p in block.xyz]
        for face in block.faces:
            bm.faces.new([vertices[i] for i in face])
        bm.normal_update()
        bmesh.ops.dissolve_limit(bm, angle_limit=0.001, verts=list(bm.verts),
                                 edges=list(bm.edges))
        bm.normal_update()
        check(all(e.is_manifold for e in bm.edges), "Open keep before bevel")
        result = bmesh.ops.bevel(bm, geom=list(bm.edges), affect="EDGES",
                                  offset=0.105, segments=3, profile=0.5)
        check(result["faces"] and all(e.is_manifold for e in bm.edges),
              "Failed to bevel the solid keep")
        bm.verts.index_update()
        finished = Part("Castle")
        for v in bm.verts:
            finished.vertex(tuple(v.co))
        for face in bm.faces:
            finished.face([v.index for v in face.verts], "castle_wall")
        return finished
    finally:
        bm.free()


def castle():
    wall, roof = "castle_wall", "castle_roof"
    angle = radians(-19)
    keep = bevel_keep(keep_shell())
    keep.origin = np.array((-6.55, 5.7, 0))
    keep.angle = angle
    keep.box(wall, (0, 0, 0.32), (6.14, 6.14, 0.64), 0.075)

    # Layered reveal: a broad stone arch, a shadowed opening and two turrets.
    arch(keep, wall, (0, -3.24, 0), 2.84, 2.05, 0.44)
    arch(keep, "train_trim", (0, -3.265, 0.01), 2.16, 1.98, 0.1)
    arch(keep, "train_window", (0, -2.954, 5.57), 0.52, 0.7, 0.09)
    # Enamel escutcheon, with a rolled edge and a gently pointed base.
    badge = [(0, -0.73), (0.42, -0.44), (0.59, -0.2), (0.62, 0.03),
             (0.62, 0.57), (0.54, 0.65), (-0.54, 0.65), (-0.62, 0.57),
             (-0.62, 0.03), (-0.59, -0.2), (-0.42, -0.44)]
    prev = None
    for y, scale in [(-2.9, 1), (-3.055, 1), (-3.1, 0.93)]:
        ring = [keep.vertex((x*scale, y, 4.55 + z*scale)) for x, z in badge]
        if prev is None:
            keep.face(reversed(ring), roof)
        else:
            keep.bridge(prev, ring, roof)
        prev = ring
    keep.face(prev, roof)
    for side in (-1, 1):
        x, y = side * 3.04, -3.15
        keep.drum(wall, (x, y, 3.24), 1.37, 6.48, 0.075, 32)
        keep.drum(wall, (x, y, 0.37), 1.52, 0.74, 0.078, 32)
        keep.drum(wall, (x, y, 6.22), 1.53, 0.55, 0.065, 32)
        for a in (0, side*pi/2):
            opening = yaw(a) @ (0, -1.39, 3.96) + (x, y, 0)
            arch(keep, "train_window", opening, 0.51, 0.88, 0.15, a)
        keep.lathe(roof, (x, y, 6.42),
                   [(1.62, 0, -90), (1.71, 0.07, 0), (1.71, 0.17, 0),
                    (1.67, 0.26, 26), (0.105, 3.35, 26), (0.045, 3.4, 90)], 24)

    pole = yaw(angle) @ (0, -1.35, 0)
    keep.drum("train_trim", pole + (0, 0, 9.08), 0.099, 4.74, 0.035, 16)
    keep.scale(CASTLE_SCALE)
    # A folded swallowtail with the local origin at its upper hoist corner.
    flag = Part("Flag", keep.origin + CASTLE_SCALE*(pole + (0, 0, 11.34)), angle)
    prev = None
    for x, y, z, notch in [(0, 0, 0, 0), (0.85, -0.19, -0.055, 0),
                           (1.6, 0.04, -0.17, 0), (2.96, 0.14, -0.12, 0.68)]:
        # The final section folds inward at mid-height to form two tips.
        ring = [flag.vertex((x-cut, y+d, z+h)) for d, h, cut in
                ((-0.045, -1.53, 0), (0.045, -1.53, 0), (0.045, -0.765, notch),
                 (0.045, 0, 0), (-0.045, 0, 0), (-0.045, -0.765, notch))]
        if prev is None:
            flag.face(reversed(ring[:3] + ring[-1:]), "castle_flag")
            flag.face(reversed(ring[2:]), "castle_flag")
        else:
            flag.bridge(prev, ring, "castle_flag")
        prev = ring
    flag.face(prev[:3] + prev[-1:], "castle_flag")
    flag.face(prev[2:], "castle_flag")
    flag.scale(CASTLE_SCALE)
    return keep, flag


def die():
    # Five on top, one facing the viewer. The lower two discs touch the table.
    cube = Part("Die", (2.05, -16.45, 2.13*DIE_SCALE), radians(1))
    cube.box("die_body", (0, 0, 0), (4.2, 4.2, 4.2), 0.8, 8)
    diagonal = [(-1, -1), (1, 1)]
    four = diagonal + [(-1, 1), (1, -1)]
    spots = {1: [(0, 0)], 2: diagonal, 3: diagonal + [(0, 0)], 4: four,
             5: four + [(0, 0)], 6: four + [(-1, 0), (1, 0)]}
    for value, direction in enumerate(((0, -1, 0), (0, 0, -1), (-1, 0, 0),
                                       (1, 0, 0), (0, 0, 1), (0, 1, 0)), 1):
        normal = np.array(direction)
        vertical = (0, 1, 0) if normal[2] else (0, 0, 1)
        basis = np.column_stack((np.cross(vertical, normal), vertical, normal))
        for u, v in spots[value]:
            center = basis @ (0.99*u, 0.99*v, 2.1)
            cube.drum("die_pip", center, 0.38 if value == 1 else 0.298,
                      0.06, 0.014, 24, basis)
    cube.scale(DIE_SCALE)
    return cube


def geometry():
    return [*surface(), *railway(), *castle(), die()]


def hero_view():
    # Aim above and to the left without lens shift (not portable in glTF).
    a, e = radians(11.5), radians(38)
    right = np.array((cos(a), -sin(a), 0))
    up = np.array((sin(a)*sin(e), cos(a)*sin(e), cos(e)))
    target = -29.55*right + 7.5*up
    return target + 136*np.cross(right, up), target


def y_up(xyz):
    x, y, z = xyz
    return [float(x), float(z), float(-y)]


def link(scene, name, data):
    import bpy
    obj = bpy.data.objects.new(name, data)
    scene.collection.objects.link(obj)
    return obj


def make_material(role, code):
    import bpy
    mat = bpy.data.materials.new(role)
    mat.diffuse_color = rgba(code)
    # Blender 5.x materials always have a node tree.
    tree = mat.node_tree
    tree.nodes.clear()
    bsdf = tree.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = rgba(code)
    output = tree.nodes.new("ShaderNodeOutputMaterial")
    tree.links.new(bsdf.outputs["BSDF"], output.inputs["Surface"])
    return mat


def make_mesh(scene, part, materials):
    import bpy
    mesh = bpy.data.meshes.new(part.name)
    edges = []
    if part.name == "TrackPath":
        edges = [(i, i+1) for i in range(len(part.xyz)-1)]
    mesh.from_pydata(part.xyz, edges, part.faces, shade_flat=False)
    check(not mesh.validate(verbose=True), f"Blender repaired invalid mesh {part.name}")
    if part.faces:
        roles = list(dict.fromkeys(part.roles))
        for role in roles:
            mesh.materials.append(materials[role])
        normals = []
        for face, role in zip(mesh.polygons, part.roles, strict=True):
            face.material_index = roles.index(role)
            flat = tuple(face.normal)
            flat_cap = (role == "rail" and len(face.vertices) > 4) or (
                part.name == "Plinth" and flat[2] < -0.9999 and len(face.vertices) > 4)
            for i in face.vertices:
                n = part.normals[i]
                normals.append(n if any(n) and not flat_cap else flat)
        mesh.normals_split_custom_set(normals)
    mesh.update()
    obj = link(scene, part.name, mesh)
    obj.location = tuple(part.origin)
    obj.rotation_euler.z = part.angle
    return obj


def aim(camera, eye, target):
    from mathutils import Vector
    camera.location = tuple(eye)
    camera.rotation_euler = Vector(target-eye).to_track_quat("-Z", "Y").to_euler()


def export(scene, parts):
    import bpy
    for obj in scene.objects:
        check(not obj.modifiers, f"Unapplied modifier on {obj.name}")
        obj.select_set(True)
    bpy.context.view_layer.update()
    result = bpy.ops.export_scene.gltf(
        filepath=str(GLB), export_format="GLB", check_existing=False,
        use_selection=True, export_cameras=True, export_lights=False,
        export_yup=True, export_animations=False, export_materials="EXPORT",
        export_texcoords=False, export_normals=True, use_mesh_edges=True,
    )
    check(result == {"FINISHED"}, f"GLB export failed: {result}")
    return inspect_glb(parts)


def inspect_glb(parts):
    """Check the actual glTF primitives, including the loose-edge accessor."""
    data = GLB.read_bytes()
    magic, version, size, json_length, kind = struct.unpack_from("<4sIII4s", data)
    check((magic, version, size, kind) == (b"glTF", 2, len(data), b"JSON"), "Bad GLB")
    doc = json.loads(data[20:20+json_length])
    binary = 28 + json_length

    def accessor(index):
        a = doc["accessors"][index]
        v = doc["bufferViews"][a["bufferView"]]
        start = binary + v.get("byteOffset", 0) + a.get("byteOffset", 0)
        fmt = np.dtype({5121: "u1", 5123: "<u2", 5125: "<u4", 5126: "<f4"}[a["componentType"]])
        width = {"SCALAR": 1, "VEC3": 3}[a["type"]]
        return np.ndarray((a["count"], width), fmt, buffer=data, offset=start,
                          strides=(v.get("byteStride", width*fmt.itemsize), fmt.itemsize))

    nodes = {n["name"]: n for n in doc["nodes"]}
    check(len(nodes) == len(doc["nodes"]) and set(nodes) == {p.name for p in parts} | {"HeroCamera"},
          f"Unexpected GLB nodes: {list(nodes)}")
    check({m["name"] for m in doc["materials"]} == set(PALETTE), "GLB material mismatch")
    check(not doc.get("textures"), "Unexpected texture in GLB")
    triangles = 0
    for part in parts:
        node = nodes[part.name]
        check(np.allclose(node.get("translation", [0]*3), y_up(part.origin), atol=1e-5),
              f"Wrong pivot for {part.name}")
        primitives = doc["meshes"][node["mesh"]]["primitives"]
        if part.name == "TrackPath":
            line, = primitives
            check(line["mode"] == 1, "TrackPath must contain only LINES")
            points = accessor(line["attributes"]["POSITION"])
            check(len(points) >= 80 and np.allclose(points, list(map(y_up, part.xyz)), atol=1e-5),
                  "TrackPath position buffer is out of order or off the rails")
            expected = np.arange(len(points)-1)[:, None] + [0, 1]
            check(np.array_equal(accessor(line["indices"]).reshape(-1, 2), expected),
                  "TrackPath segments are not ordered")
            continue
        for prim in primitives:
            check(prim.get("mode", 4) == 4 and "material" in prim, f"Bad surface in {part.name}")
            triangles += doc["accessors"][prim["indices"]]["count"] // 3
    expected = sum(len(f)-2 for part in parts for f in part.faces)
    check(triangles == expected, f"Expected {expected} triangles, got {triangles}")
    check(triangles < 60000 and size < 1500000, f"Over budget: {triangles} tris, {size} bytes")
    hero = nodes["HeroCamera"]
    perspective = doc["cameras"][hero["camera"]]["perspective"]
    eye, target = hero_view()
    vfov = degrees(perspective["yfov"])
    check(abs(vfov-FOV) < 0.001 and np.allclose(hero["translation"], y_up(eye)),
          "Exported camera differs from preview")
    return {"triangles": triangles, "bytes": size, "nodes": list(nodes),
            "HeroCamera": {"position": hero["translation"], "target": y_up(target), "fov": vfov}}


def render_previews(scene, parts):
    import bpy
    from mathutils import Vector
    PREVIEW.mkdir(parents=True, exist_ok=True)
    sun = link(scene, "Key", bpy.data.lights.new("Key", "SUN"))
    sun.data.energy = 0.97
    sun.data.angle = radians(14)
    sun.data.use_shadow = True
    sun.data.use_shadow_jitter = True
    sun.rotation_euler = Vector((0.85, -0.33, -1.35)).to_track_quat("-Z", "Y").to_euler()
    scene.world.color = rgba("f6f4ef")[:3]
    background = scene.world.node_tree.nodes["Background"]
    background.inputs["Color"].default_value = rgba("f6f4ef")
    # Higher diffuse fill opens up the warm side faces. Reduce the key by
    # the corresponding amount to preserve detail in the ivory top.
    background.inputs["Strength"].default_value = 0.82
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.image_settings.color_depth = "8"
    scene.render.image_settings.compression = 95
    scene.render.dither_intensity = 0
    scene.view_settings.view_transform = "Standard"
    scene.eevee.taa_render_samples = 64
    paths = []

    def render(name):
        path = PREVIEW / (name + ".png")
        scene.render.filepath = str(path)
        result = bpy.ops.render.render(write_still=True)
        check(result == {"FINISHED"} and path.stat().st_size > 0, f"Failed to render {path}")
        paths.append(str(path.relative_to(ROOT)))

    render("hero")
    orbit = link(scene, "Review", bpy.data.cameras.new("Review"))
    orbit.data.type = "ORTHO"
    orbit.data.clip_end = 500
    hero = scene.camera
    scene.camera = orbit
    vertices = np.vstack([np.array(p.xyz) @ yaw(p.angle).T + p.origin for p in parts])
    for label, azimuth, elevation in (("front", 0, 52), ("left", 90, 23), ("top", 0, 90)):
        a, e = radians(azimuth), radians(elevation)
        right = np.array((cos(a), -sin(a), 0))
        up = np.array((sin(a)*sin(e), cos(a)*sin(e), cos(e)))
        back = np.cross(right, up)
        axes = np.column_stack((right, up, back))
        bounds = vertices @ axes
        center = axes @ ((bounds.min(axis=0) + bounds.max(axis=0)) / 2)
        w, h, _ = np.ptp(bounds, axis=0)
        orbit.data.ortho_scale = 1.12 * max(w, h * WIDTH/HEIGHT)
        orbit.location = tuple(center + 125*back)
        orbit.rotation_euler = (pi/2-e, 0, -a)
        render("orbit-" + label)
    scene.camera = hero
    return paths


def main():
    import bpy
    scene = bpy.context.scene
    for obj in list(scene.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x, scene.render.resolution_y = WIDTH, HEIGHT
    scene.render.resolution_percentage = 100
    scene.render.pixel_aspect_x = scene.render.pixel_aspect_y = 1
    materials = {role: make_material(role, code) for role, code in PALETTE.items()}
    parts = geometry()
    for part in parts:
        make_mesh(scene, part, materials)
    hero = link(scene, "HeroCamera", bpy.data.cameras.new("HeroCamera"))
    hero.data.sensor_fit = "VERTICAL"
    hero.data.angle = radians(FOV)
    hero.data.clip_start, hero.data.clip_end = 1, 500
    aim(hero, *hero_view())
    scene.camera = hero
    report = export(scene, parts)
    print("Verified GLB:", json.dumps(report), flush=True)
    report["previews"] = render_previews(scene, parts)
    print("HOME PLINTH", json.dumps(report, indent=2), flush=True)


if __name__ == "__main__":
    main()
