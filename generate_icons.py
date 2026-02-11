"""Generate PNG icons for the Full Page Screenshot extension."""

import struct
import zlib
import os


def create_png(width, height, pixels):
    def make_chunk(chunk_type, data):
        chunk = chunk_type + data
        crc = struct.pack(">I", zlib.crc32(chunk) & 0xFFFFFFFF)
        return struct.pack(">I", len(data)) + chunk + crc

    signature = b"\x89PNG\r\n\x1a\n"
    ihdr_data = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    ihdr = make_chunk(b"IHDR", ihdr_data)

    raw_data = b""
    for y in range(height):
        raw_data += b"\x00"
        for x in range(width):
            idx = (y * width + x) * 4
            raw_data += bytes(pixels[idx : idx + 4])

    compressed = zlib.compress(raw_data)
    idat = make_chunk(b"IDAT", compressed)
    iend = make_chunk(b"IEND", b"")

    return signature + ihdr + idat + iend


def draw_icon(size):
    pixels = [0] * (size * size * 4)
    s = size / 128.0

    def set_pixel(x, y, r, g, b, a=255):
        if 0 <= x < size and 0 <= y < size:
            idx = (y * size + x) * 4
            pixels[idx], pixels[idx+1], pixels[idx+2], pixels[idx+3] = r, g, b, a

    def fill_rect(x1, y1, x2, y2, r, g, b, a=255):
        for y in range(max(0, y1), min(size, y2)):
            for x in range(max(0, x1), min(size, x2)):
                set_pixel(x, y, r, g, b, a)

    def fill_circle(cx, cy, radius, r, g, b, a=255):
        for y in range(size):
            for x in range(size):
                if (x - cx)**2 + (y - cy)**2 <= radius**2:
                    set_pixel(x, y, r, g, b, a)

    # Background rounded rect - indigo #6366f1
    cr = int(24 * s)
    fill_rect(cr, 0, size - cr, size, 99, 102, 241)
    fill_rect(0, cr, size, size - cr, 99, 102, 241)
    fill_circle(cr, cr, cr, 99, 102, 241)
    fill_circle(size - cr - 1, cr, cr, 99, 102, 241)
    fill_circle(cr, size - cr - 1, cr, 99, 102, 241)
    fill_circle(size - cr - 1, size - cr - 1, cr, 99, 102, 241)

    # Camera body (white rectangle)
    cam_l = int(24 * s)
    cam_r = int(104 * s)
    cam_t = int(42 * s)
    cam_b = int(100 * s)
    cam_cr = int(8 * s)
    fill_rect(cam_l + cam_cr, cam_t, cam_r - cam_cr, cam_b, 255, 255, 255)
    fill_rect(cam_l, cam_t + cam_cr, cam_r, cam_b - cam_cr, 255, 255, 255)
    fill_circle(cam_l + cam_cr, cam_t + cam_cr, cam_cr, 255, 255, 255)
    fill_circle(cam_r - cam_cr - 1, cam_t + cam_cr, cam_cr, 255, 255, 255)
    fill_circle(cam_l + cam_cr, cam_b - cam_cr - 1, cam_cr, 255, 255, 255)
    fill_circle(cam_r - cam_cr - 1, cam_b - cam_cr - 1, cam_cr, 255, 255, 255)

    # Camera bump (trapezoid top)
    bump_l = int(44 * s)
    bump_r = int(84 * s)
    bump_t = int(28 * s)
    bump_b = int(42 * s)
    fill_rect(bump_l, bump_t, bump_r, bump_b, 255, 255, 255)

    # Lens circle (indigo)
    lens_cx = int(64 * s)
    lens_cy = int(70 * s)
    lens_r = int(18 * s)
    fill_circle(lens_cx, lens_cy, lens_r, 99, 102, 241)

    # Lens inner highlight
    inner_r = int(12 * s)
    fill_circle(lens_cx, lens_cy, inner_r, 165, 180, 252)

    # Lens center dot
    dot_r = int(5 * s)
    fill_circle(lens_cx, lens_cy, dot_r, 255, 255, 255)

    return pixels


if __name__ == "__main__":
    icon_dir = os.path.join(os.path.dirname(__file__), "icons")
    os.makedirs(icon_dir, exist_ok=True)

    for sz in [16, 48, 128]:
        pixels = draw_icon(sz)
        png = create_png(sz, sz, pixels)
        path = os.path.join(icon_dir, f"icon{sz}.png")
        with open(path, "wb") as f:
            f.write(png)
        print(f"Created {path} ({sz}x{sz})")
