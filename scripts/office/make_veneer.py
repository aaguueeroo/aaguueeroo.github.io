"""Makes the office door's walnut veneer: one crown-cut leaf and a tile of pores.

The door is book-matched: the page lays the same leaf four times, every other one mirrored,
as consecutive slices of one log are. So only one leaf is drawn.

    <python with numpy> scripts/office/make_veneer.py [--preview]

Blender's own Python has numpy: /Applications/Blender.app/Contents/Resources/*/python/bin/python3*
Needs cwebp. Writes into src/assets/images/office/.

How the figure comes about: a trunk is a stack of growth rings, cones that get narrower going up.
A crown-cut leaf is a flat slice taken a little off the centre of the log, so it cuts those cones
in nested arches pointing up (the "cathedrals"), with straight grain at its sides. Each ring is
light where it started growing in spring and darker in late summer, ending in a sharp edge.
Pores and fibres always run along the trunk, so they are straight even inside the arches.
"""
import os
import struct
import subprocess
import sys
import zlib

import numpy as np

OUT = os.path.join(os.path.dirname(__file__), "..", "..", "src", "assets", "images", "office")

LEAF_WIDTH = 0.25  # metres; four leaves make the 1 m door
LEAF_HEIGHT = 2.25  # the part of the door that can ever be seen: 0.45 m to its top, 2.70 m up
PX_PER_M = 2000
SUPERSAMPLE = 2

TILE = 480  # pixels of the pore tile, which covers 12 cm of wood
TILE_PX_PER_M = 4000


def hash01(ix, iy, seed):
    """A repeatable random number in [0, 1) for each lattice point."""
    n = (ix.astype(np.uint64) * np.uint64(73856093)) ^ (iy.astype(np.uint64) * np.uint64(19349663))
    n ^= np.uint64(seed * 83492791 & 0xFFFFFFFF)
    n &= np.uint64(0xFFFFFFFF)
    n = (n ^ (n >> np.uint64(13))) * np.uint64(1274126177) & np.uint64(0xFFFFFFFF)
    n = (n ^ (n >> np.uint64(16))) * np.uint64(2246822519) & np.uint64(0xFFFFFFFF)
    n ^= n >> np.uint64(15)
    return (n & np.uint64(0xFFFFFF)).astype(np.float64) / float(0x1000000)


def noise(x, y, seed, wrap=None):
    """Smooth value noise in [-1, 1]. With wrap=(nx, ny) it repeats every nx by ny lattice cells."""
    xi, yi = np.floor(x), np.floor(y)
    xf, yf = x - xi, y - yi
    xi, yi = xi.astype(np.int64), yi.astype(np.int64)

    def corner(dx, dy):
        cx, cy = xi + dx, yi + dy
        if wrap:
            cx, cy = cx % wrap[0], cy % wrap[1]
        return hash01(cx & 0xFFFFFFF, cy & 0xFFFFFFF, seed)

    fx = xf * xf * xf * (xf * (xf * 6 - 15) + 10)
    fy = yf * yf * yf * (yf * (yf * 6 - 15) + 10)
    top = corner(0, 0) * (1 - fx) + corner(1, 0) * fx
    bottom = corner(0, 1) * (1 - fx) + corner(1, 1) * fx
    return (top * (1 - fy) + bottom * fy) * 2 - 1


def fbm(x, y, seed, octaves=4, wrap=None):
    total, amplitude, norm = 0.0, 1.0, 0.0
    for octave in range(octaves):
        scale = 2**octave
        w = (wrap[0] * scale, wrap[1] * scale) if wrap else None
        total = total + amplitude * noise(x * scale, y * scale, seed + octave * 101, w)
        norm += amplitude
        amplitude *= 0.5
    return total / norm


def smoothstep(edge0, edge1, x):
    t = np.clip((x - edge0) / (edge1 - edge0), 0, 1)
    return t * t * (3 - 2 * t)


def srgb_to_linear(c):
    c = np.asarray(c, dtype=np.float64) / 255
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def linear_to_srgb(c):
    c = np.clip(c, 0, 1)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)


# Finished American black walnut, in sRGB.
EARLYWOOD = srgb_to_linear([106, 67, 43])
LATEWOOD = srgb_to_linear([50, 30, 20])
GOLDEN = srgb_to_linear([146, 98, 58])  # lighter, warmer streaks
SMOKY = srgb_to_linear([58, 40, 34])  # darker, cooler streaks


def leaf_rows(v, u):
    """Colour (linear RGB) of the leaf at heights v (metres from the bottom) and widths u."""
    U, V = np.meshgrid(u, v)

    # The heart of the log wanders a little across the leaf as the trunk sways.
    pith = 0.112 + 0.02 * np.sin(2 * np.pi * V / 2.3 + 0.9) + 0.012 * fbm(V * 1.1, 0.5, 7, 3)
    depth = 0.3  # how far from the heart of a large log this slice was cut
    taper = 0.036  # how quickly the rings narrow going up, as seen in the slice

    # Rings are never perfectly round: slow swells and small ripples.
    wave = 0.009 * fbm(U * 5, V * 1.1, 11, 4) + 0.0005 * fbm(U * 22, V * 5, 23, 3)
    radius = np.sqrt((U - pith) ** 2 + depth**2) + taper * V + wave

    # Ring index, with runs of good years and bad years of growth.
    ring = radius / 0.0046 + 3.2 * fbm(radius * 28, 0.3, 31, 3)
    within = ring - np.floor(ring)
    boldness = 0.3 + 0.7 * hash01(np.floor(ring).astype(np.int64) & 0xFFFFFF, np.zeros_like(ring, np.int64), 5) ** 1.5
    # Each ring starts with large pores, lightens, then darkens into its late summer wood.
    late = (smoothstep(0.7, 0.99, within) ** 2.4 + 0.16 * (1 - smoothstep(0.0, 0.2, within))) * boldness
    late *= 0.78 + 0.32 * (0.5 + 0.5 * fbm(U * 340, V * 5, 39, 3))  # dense wood is streaked by fibres
    years = fbm(radius * 70, 0.7, 37, 3)  # groups of rings a shade darker or lighter

    # Long streaks of colour along the trunk.
    tone = fbm(U * 9, V * 0.5, 41, 4)
    smoky = smoothstep(0.15, 0.6, -fbm(U * 6 + 3, V * 0.3, 43, 3)) * 0.5
    golden = smoothstep(0.1, 0.65, tone) * 0.45
    fibre = fbm(U * 520, V * 9, 47, 2) * (0.5 + 0.5 * fbm(U * 30, V * 2, 49, 2))  # fibre bundles

    colour = EARLYWOOD * (1 - late[..., None]) + LATEWOOD * late[..., None]
    colour = colour * (1 - golden[..., None]) + GOLDEN * (1 - late[..., None] * 0.6) * golden[..., None]
    colour = colour * (1 - smoky[..., None]) + SMOKY * (1 - late[..., None] * 0.5) * smoky[..., None]
    colour *= (1 + 0.1 * tone + 0.09 * years + 0.035 * fibre)[..., None]

    # Pores are densest in the earlywood: tiny dark dashes along the grain.
    pores = noise(U * 2400, V * 160, 53) + noise(U * 2400 + 0.5, V * 90, 59) * 0.6
    pore = smoothstep(0.55, 1.05, pores) * (1 - late * 0.7)
    colour *= (1 - 0.16 * pore)[..., None]
    return colour


def make_leaf():
    nx = round(LEAF_WIDTH * PX_PER_M) * SUPERSAMPLE
    ny = round(LEAF_HEIGHT * PX_PER_M) * SUPERSAMPLE
    u = (np.arange(nx) + 0.5) / (PX_PER_M * SUPERSAMPLE)
    rows = []
    step = 400
    for start in range(0, ny, step):
        row = np.arange(start, min(ny, start + step))
        v = LEAF_HEIGHT - (row + 0.5) / (PX_PER_M * SUPERSAMPLE)  # image rows run from the top
        rows.append(leaf_rows(v, u))
    image = np.concatenate(rows)
    image = image.reshape(ny // SUPERSAMPLE, SUPERSAMPLE, nx // SUPERSAMPLE, SUPERSAMPLE, 3).mean(axis=(1, 3))
    return to_bytes(linear_to_srgb(image))


def make_pore_tile():
    """A square of pores and fibres to multiply over the leaf, sharper than the leaf can be."""
    rng = np.random.default_rng(1234)
    y, x = np.mgrid[0:TILE, 0:TILE].astype(np.float64)
    shade = np.ones((TILE, TILE))
    # Fibre bundles: straight lines along the grain, repeating seamlessly.
    shade *= 1 + 0.035 * fbm(x / 3, y / 240, 61, 3, wrap=(TILE // 3, TILE // 240))

    count = 3400
    px = rng.uniform(0, TILE, count)
    py = rng.uniform(0, TILE, count)
    length = rng.lognormal(np.log(0.0032 * TILE_PX_PER_M), 0.45, count)  # about 3 mm
    darkness = rng.uniform(0.18, 0.5, count)
    for cx, cy, ln, dark in zip(px, py, length, darkness):
        ys = np.arange(int(cy - ln / 2), int(cy + ln / 2) + 1)
        along = np.clip(1 - np.abs((ys - cy) / (ln / 2)) ** 2, 0, 1)
        left = int(np.floor(cx))
        frac = cx - left
        for column, weight in ((left, 1 - frac), (left + 1, frac)):
            shade[ys % TILE, column % TILE] *= 1 - dark * weight * along
    return to_bytes(np.clip(shade, 0, 1) ** (1 / 2.2), grey=True)


def to_bytes(image, grey=False):
    dither = np.random.default_rng(7).uniform(-0.5, 0.5, image.shape)
    return np.clip(np.round(image * 255 + dither), 0, 255).astype(np.uint8)


def write_png(path, pixels):
    height, width = pixels.shape[:2]
    colour_type = 0 if pixels.ndim == 2 else 2
    raw = b"".join(b"\x00" + pixels[row].tobytes() for row in range(height))

    def chunk(kind, data):
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data) & 0xFFFFFFFF)

    header = struct.pack(">IIBBBBB", width, height, 8, colour_type, 0, 0, 0)
    with open(path, "wb") as file:
        file.write(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", header) + chunk(b"IDAT", zlib.compress(raw, 6)) + chunk(b"IEND", b""))


def webp(pixels, name, quality):
    png = os.path.join(OUT, f"{name}.png")
    write_png(png, pixels)
    subprocess.run(["cwebp", "-quiet", "-q", str(quality), "-m", "6", "-sharp_yuv", png, "-o", os.path.join(OUT, f"{name}.webp")], check=True)
    os.remove(png)


def preview(leaf, tile, path):
    """The four leaves side by side, with the pores laid over them, to judge the door as a whole."""
    door = np.concatenate([leaf, leaf[:, ::-1], leaf, leaf[:, ::-1]], axis=1).astype(np.float64)
    scale = TILE_PX_PER_M / PX_PER_M
    ys = (np.arange(door.shape[0]) * scale).astype(int) % TILE
    xs = (np.arange(door.shape[1]) * scale).astype(int) % TILE
    door *= (tile[np.ix_(ys, xs)].astype(np.float64) / 255)[..., None]
    write_png(path, door.astype(np.uint8))


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    leaf = make_leaf()
    tile = make_pore_tile()
    if "--preview" in sys.argv:
        preview(leaf, tile, sys.argv[sys.argv.index("--preview") + 1])
    else:
        webp(leaf, "veneer-leaf", 82)
        webp(tile, "veneer-pores", 72)
