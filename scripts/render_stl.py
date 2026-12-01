"""Flat-shaded z-buffer STL renderer (numpy + PIL only).

usage: python render_stl.py in.stl out.png [azimuth_deg] [elevation_deg] [up_axis]

Orthographic 3/4 view, lambert shading from a key light (+ weak fill),
shadow-mapped cast shadows from the key light, transparent background,
rendered at 2x and box-downsampled with premultiplied alpha.
"""
import struct
import sys

import numpy as np
from PIL import Image

W, H, SS = 1600, 1200, 2
MATERIAL = np.array([0xC9, 0xC2, 0xB4], dtype=np.float64)
# key light direction in camera axes (right, up, towards camera) and its gain
KEY = (-0.50, 0.75, 0.10)
KEY_GAIN = 0.80


def load_stl(path):
    """Return an (n, 3, 3) float64 array of triangle vertices. Binary or ASCII."""
    data = open(path, "rb").read()
    is_binary = False
    if len(data) >= 84:
        n = struct.unpack("<I", data[80:84])[0]
        if 84 + 50 * n == len(data):
            is_binary = True
    if is_binary:
        rec = np.dtype([("n", "<f4", 3), ("v", "<f4", (3, 3)), ("a", "<u2")])
        arr = np.frombuffer(data, dtype=rec, count=n, offset=84)
        return arr["v"].astype(np.float64)
    verts = []
    for line in data.decode("ascii", "replace").splitlines():
        p = line.split()
        if len(p) == 4 and p[0].lower() == "vertex":
            verts.append([float(p[1]), float(p[2]), float(p[3])])
    v = np.array(verts, dtype=np.float64)
    return v[: len(v) // 3 * 3].reshape(-1, 3, 3)


def normalize(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)


def rasterize(sx, sy, sz, w, h):
    """Z-buffer rasterization. Larger sz = closer. Returns (zbuf, face_index)."""
    zbuf = np.full((h, w), -np.inf)
    fid = np.full((h, w), -1, dtype=np.int64)
    for i in range(len(sx)):
        x0, x1, x2 = sx[i]
        y0, y1, y2 = sy[i]
        minx = max(int(np.floor(min(x0, x1, x2))), 0)
        maxx = min(int(np.ceil(max(x0, x1, x2))), w - 1)
        miny = max(int(np.floor(min(y0, y1, y2))), 0)
        maxy = min(int(np.ceil(max(y0, y1, y2))), h - 1)
        if maxx < minx or maxy < miny:
            continue
        den = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2)
        if abs(den) < 1e-12:
            continue
        xs = np.arange(minx, maxx + 1) + 0.5
        ys = np.arange(miny, maxy + 1) + 0.5
        X, Y = np.meshgrid(xs, ys)
        l0 = ((y1 - y2) * (X - x2) + (x2 - x1) * (Y - y2)) / den
        l1 = ((y2 - y0) * (X - x2) + (x0 - x2) * (Y - y2)) / den
        l2 = 1 - l0 - l1
        eps = -1e-9
        inside = (l0 >= eps) & (l1 >= eps) & (l2 >= eps)
        if not inside.any():
            continue
        z = l0 * sz[i, 0] + l1 * sz[i, 1] + l2 * sz[i, 2]
        zb = zbuf[miny : maxy + 1, minx : maxx + 1]
        upd = inside & (z > zb)
        if not upd.any():
            continue
        zb[upd] = z[upd]
        fid[miny : maxy + 1, minx : maxx + 1][upd] = i
    return zbuf, fid


def basis(forward_to_viewer, up_hint):
    """Orthonormal (right, up, towards-viewer) frame."""
    f = normalize(np.asarray(forward_to_viewer, dtype=np.float64))
    r = np.cross(up_hint, f)
    if np.linalg.norm(r) < 1e-6:
        r = np.cross(np.array([1.0, 0, 0]), f)
    r = normalize(r)
    u = np.cross(f, r)
    return r, u, f


def render(tris, az=35.0, el=30.0, up="z", margin=0.07):
    w, h = W * SS, H * SS
    up_vec = np.array({"x": [1, 0, 0], "y": [0, 1, 0], "z": [0, 0, 1]}[up], dtype=np.float64)
    a = np.array([1.0, 0, 0]) if up != "x" else np.array([0, 1.0, 0])
    e1 = normalize(np.cross(up_vec, np.cross(a, up_vec)))
    e2 = np.cross(up_vec, e1)
    azr, elr = np.radians(az), np.radians(el)
    to_cam = np.cos(elr) * (np.cos(azr) * e1 + np.sin(azr) * e2) + np.sin(elr) * up_vec
    right, cam_up, to_cam = basis(to_cam, up_vec)

    # --- camera pass (orthographic) ---
    P = np.stack([tris @ right, tris @ cam_up, tris @ to_cam], axis=-1)
    mn = P.reshape(-1, 3).min(axis=0)
    mx = P.reshape(-1, 3).max(axis=0)
    size = mx - mn
    scale = min(w * (1 - 2 * margin) / size[0], h * (1 - 2 * margin) / size[1])
    cx, cy = (mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2
    sx = (P[..., 0] - cx) * scale + w / 2
    sy = h / 2 - (P[..., 1] - cy) * scale
    zbuf, fid = rasterize(sx, sy, P[..., 2], w, h)
    hit = fid >= 0

    # --- shading ---
    nrm = normalize(np.cross(tris[:, 1] - tris[:, 0], tris[:, 2] - tris[:, 0]))
    flip = (nrm @ to_cam) < 0
    nrm[flip] *= -1  # two-sided: always shade the side facing the camera

    # key light: from behind-left of the subject, fairly low, so raised detail
    # throws a readable shadow towards the viewer; fill light from the camera-right
    key = normalize(KEY[0] * right + KEY[1] * cam_up + KEY[2] * to_cam)
    fill = normalize(0.70 * right + 0.00 * cam_up + 0.70 * to_cam)
    ndk = np.clip(nrm @ key, 0, 1)
    ndf = np.clip(nrm @ fill, 0, 1)
    ambient = 0.36 + 0.04 * np.clip(nrm @ up_vec, 0, 1)

    # --- shadow pass from the key light ---
    lr, lu, lf = basis(key, up_vec)
    L = np.stack([tris @ lr, tris @ lu, tris @ lf], axis=-1)
    lmn = L.reshape(-1, 3).min(axis=0)
    lmx = L.reshape(-1, 3).max(axis=0)
    lsize = lmx - lmn
    sm = 4096
    lscale = (sm - 8) / max(lsize[0], lsize[1])
    lsx = (L[..., 0] - lmn[0]) * lscale + 4
    lsy = (L[..., 1] - lmn[1]) * lscale + 4
    lz, _ = rasterize(lsx, lsy, L[..., 2], sm, sm)

    yy, xx = np.nonzero(hit)
    wx = (xx + 0.5 - w / 2) / scale + cx
    wy = (h / 2 - (yy + 0.5)) / scale + cy
    wz = zbuf[yy, xx]
    world = wx[:, None] * right + wy[:, None] * cam_up + wz[:, None] * to_cam
    f = fid[yy, xx]
    world = world + nrm[f] * (0.02 * max(size))  * 0.05  # small normal offset
    px = (world @ lr - lmn[0]) * lscale + 4
    py = (world @ lu - lmn[1]) * lscale + 4
    pz = world @ lf
    bias = 0.0012 * max(lsize)
    lit = np.zeros(len(px))
    offs = [(-1.2, -1.2), (0, -1.2), (1.2, -1.2), (-1.2, 0), (0, 0), (1.2, 0), (-1.2, 1.2), (0, 1.2), (1.2, 1.2)]
    for ox, oy in offs:
        ix = np.clip((px + ox).astype(int), 0, sm - 1)
        iy = np.clip((py + oy).astype(int), 0, sm - 1)
        lit += (pz >= lz[iy, ix] - bias)
    lit /= len(offs)

    inten = ambient[f] + KEY_GAIN * ndk[f] * (0.10 + 0.90 * lit) + 0.16 * ndf[f]
    inten = np.clip(inten, 0, 1.06)

    col = np.zeros((h, w, 3))
    col[yy, xx] = MATERIAL[None, :] * inten[:, None]

    # thin dark contour where depth jumps (helps raised detail read)
    zf = np.where(hit, zbuf, zbuf[hit].min() - 0.02 * max(size))
    d = np.zeros((h, w))
    for dy, dx in ((0, 1), (1, 0), (0, -1), (-1, 0)):
        d = np.maximum(d, np.roll(zf, (dy, dx), axis=(0, 1)) - zf)
    edge = np.clip(d / (0.012 * max(size)), 0, 1) * hit
    col *= (1 - 0.22 * edge)[..., None]

    rgba = np.zeros((h, w, 4))
    rgba[..., :3] = np.clip(col, 0, 255)
    rgba[..., 3] = hit * 255.0
    al = rgba[..., 3:4] / 255.0
    pm = (rgba[..., :3] * al).reshape(H, SS, W, SS, 3).mean(axis=(1, 3))
    al = al.reshape(H, SS, W, SS, 1).mean(axis=(1, 3))
    rgb = np.where(al > 0, pm / np.maximum(al, 1e-9), 0)
    out = np.concatenate([rgb, al * 255.0], axis=-1)
    return Image.fromarray(np.clip(out + 0.5, 0, 255).astype(np.uint8), "RGBA")


if __name__ == "__main__":
    src, dst = sys.argv[1], sys.argv[2]
    az = float(sys.argv[3]) if len(sys.argv) > 3 else 35.0
    el = float(sys.argv[4]) if len(sys.argv) > 4 else 30.0
    up = sys.argv[5] if len(sys.argv) > 5 else "z"
    tris = load_stl(src)
    pts = tris.reshape(-1, 3)
    mn, mx = pts.min(axis=0), pts.max(axis=0)
    print("triangles:", len(tris))
    print("bbox min:", mn.round(3), "max:", mx.round(3), "size:", (mx - mn).round(3))
    render(tris, az, el, up).save(dst)
    print("wrote", dst)
