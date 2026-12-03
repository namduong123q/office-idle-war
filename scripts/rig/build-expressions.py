#!/usr/bin/env python3
"""Build facial-expression head variants for rig sets.

For each rig set, the head part gains variant images (same box/pivot):
neutral, determined, happy, pain, stunned come from the pose-library
head drawings (rig-sources/<slug>/head-{front,side}-<expr>.png),
aligned onto the rig head by silhouette anchors (top + nose/centre)
with the original neck pixels kept below the cut line so swaps never
tear at the neck. Blink, yawn, exhausted and strained are synthesized
from the neutral/determined heads (closed-lid arcs, open yawn mouth,
half-lidded eyes + sweat, tension brows + sweat). Tax Officer pain
heads (missing from the library) are drawn: shut eyes + grimace.
Fallen reuses the stunned (spiral-eye) head.

Direction correctness: left sets use side heads as drawn (face left),
right sets use mirrored side heads, front/front-left/front-right use
front heads, back sets keep their own back-of-head (no face).

Usage: python3 scripts/rig/build-expressions.py [--only slug,...]
"""
from __future__ import annotations

import argparse
import json
import os

import numpy as np
from PIL import Image, ImageDraw

SETS_VIEW = {
    "left": "side", "right": "side-mirror",
    "front": "front", "front-left": "front", "front-right": "front",
}
SOURCE_EXPRS = ["neutral", "determined", "happy", "pain", "stunned"]
ENABLED = ["gate-keeper", "telesales", "code-wizard", "tax-officer"]

# Anchor overrides measured on QA grids: slug -> view -> normalized
# (cx%, cy%, rx%, ry%) of the head-part alpha bbox.
ANCHORS: dict = {
    "gate-keeper": {
        "side": {"eyes": [(27, 37, 7, 5.5)], "mouth": (21, 57, 5, 2.5)},
        "front": {"eyes": [(26, 36, 8, 5), (46, 36, 8, 5)], "mouth": (36, 57, 9, 2.5)},
    },
    "telesales": {
        "side": {"eyes": [(24, 50, 5.5, 7)], "mouth": (16, 68, 7, 3)},
        "front": {"eyes": [(32, 53, 9, 8), (62, 53, 9, 8)], "mouth": (47, 72, 13, 3)},
    },
    "code-wizard": {
        "side": {"eyes": [(15, 40, 4.5, 8)], "mouth": (13, 56, 5, 2.5)},
        "front": {"eyes": [(33, 45, 8, 7), (52, 45, 8, 7)], "mouth": (42, 59, 10, 2.5)},
    },
    "tax-officer": {
        "side": {"eyes": [(66, 43, 7, 6)], "mouth": (78, 68, 6, 2.5)},
        "front": {"eyes": [(30, 50, 11, 8), (70, 50, 11, 8)], "mouth": (50, 77, 14, 3)},
    },
}


def normalized_anchors(img: Image.Image, spec: dict, mirror: bool) -> dict:
    a = np.asarray(img)
    m = mask_of(a.astype(np.float32))
    ys, xs = np.where(m)
    left, top, right, bot = float(xs.min()), float(ys.min()), float(xs.max()), float(ys.max())
    W, H = right - left, bot - top
    def conv(t):
        cx, cy, rx, ry = t
        if mirror:
            cx = 100 - cx
        return (left + W * cx / 100, top + H * cy / 100, W * rx / 100, H * ry / 100)
    return {"eyes": [conv(e) for e in spec["eyes"]], "mouth": conv(spec["mouth"]),
            "bbox": (left, top, right, bot)}


def mask_of(rgba: np.ndarray) -> np.ndarray:
    return rgba[..., 3] > 24


def head_crop(rgba: np.ndarray):
    """Crop a bust image to head+neck: returns (crop_rgba, neck_cut_row)."""
    m = mask_of(rgba)
    ys, xs = np.where(m)
    top, bot = ys.min(), ys.max()
    width = m.sum(axis=1)
    # Neck = narrowest row in the lower 45% before shoulders flare.
    lo = int(top + (bot - top) * 0.55)
    neck = lo + int(np.argmin(width[lo:bot]))
    x0, x1 = xs.min(), xs.max()
    crop = rgba[top:neck + 10, x0:x1 + 1].copy()
    return crop, neck - top


def nose_anchor(mask: np.ndarray, facing: int) -> float:
    """x of the nose tip (extreme mask point in the face band)."""
    h = mask.shape[0]
    band = mask[int(h * 0.3):int(h * 0.58)]
    ys, xs = np.where(band)
    if len(xs) == 0:
        return mask.shape[1] / 2
    return float(xs.min() if facing < 0 else xs.max())


def align_variant(rig_head_img: Image.Image, box, pivot, src_rgba: np.ndarray, facing: int) -> Image.Image:
    """Composite a source head onto the rig head canvas (box-sized)."""
    bw, bh = int(round(box[2])), int(round(box[3]))
    base = rig_head_img.convert("RGBA").resize((bw, bh), Image.LANCZOS)
    base_np = np.asarray(base).astype(np.float32)
    bm = mask_of(base_np)
    bys, bxs = np.where(bm)
    rig_top = float(bys.min())
    rig_cut = pivot[1] - box[1] + 6  # neck cut in canvas px
    crop, _ = head_crop(src_rgba)
    cm = mask_of(crop)
    target_h = max(8.0, rig_cut - rig_top)
    scale = target_h / crop.shape[0]
    nw, nh = max(1, round(crop.shape[1] * scale)), max(1, round(crop.shape[0] * scale))
    scaled = np.asarray(Image.fromarray(crop.astype(np.uint8)).resize((nw, nh), Image.LANCZOS)).astype(np.float32)
    sm = mask_of(scaled)
    if facing == 0:  # front: centre align
        rig_cx = float(bxs.mean())
        src_cx = float(np.where(sm)[1].mean())
        dx = rig_cx - src_cx
    else:
        dx = nose_anchor(bm, facing) - nose_anchor(sm, facing)
    dy = rig_top
    out = base_np.copy()
    # Clear above the neck cut (2px feather), keep original neck below.
    yy = np.arange(bh)[:, None]
    clear = yy < rig_cut - 2
    out[..., 3] = np.where(clear, 0, out[..., 3])
    feather = (yy >= rig_cut - 2) & (yy < rig_cut)
    out[..., 3] = np.where(feather, out[..., 3] * 0.5, out[..., 3])
    # Paste scaled variant.
    ox, oy = int(round(dx)), int(round(dy))
    x0, x1 = max(0, ox), min(bw, ox + nw)
    y0, y1 = max(0, oy), min(bh, oy + nh)
    if x1 > x0 and y1 > y0:
        sub = scaled[y0 - oy:y1 - oy, x0 - ox:x1 - ox]
        a = (sub[..., 3:4] / 255.0)
        out[y0:y1, x0:x1, :3] = sub[..., :3] * a + out[y0:y1, x0:x1, :3] * (1 - a)
        out[y0:y1, x0:x1, 3] = np.maximum(out[y0:y1, x0:x1, 3], sub[..., 3])
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8), "RGBA")


def detect_anchors(img: Image.Image, view: str) -> dict:
    """Find eye/mouth boxes from dark clusters inside the head silhouette."""
    a = np.asarray(img).astype(np.float32)
    m = mask_of(a)
    ys, xs = np.where(m)
    top, bot = float(ys.min()), float(ys.max())
    left, right = float(xs.min()), float(xs.max())
    H, W = bot - top, right - left
    lum = a[..., :3].mean(axis=2)
    dark = m & (lum < 75)
    def clusters(y0f, y1f, min_w=4):
        band = dark[int(top + H * y0f):int(top + H * y1f)]
        colsum = band.sum(axis=0)
        out = []
        in_c = False
        start = 0
        for x, v in enumerate(colsum):
            if v >= 2 and not in_c:
                in_c, start = True, x
            elif v < 2 and in_c:
                in_c = False
                if x - start >= min_w:
                    seg = band[:, start:x]
                    sy, sx = np.where(seg)
                    out.append((start + float(sx.mean()), top + H * y0f + float(sy.mean()),
                                max(3.0, (x - start) / 2), max(2.5, (sy.max() - sy.min()) / 2)))
        return out
    eyes = clusters(0.26, 0.52)
    # Keep the two strongest eye clusters (front) or one (side: nearest nose side).
    eyes = sorted(eyes, key=lambda e: -e[2] * e[3])
    if view == "front":
        eyes = sorted(eyes[:2], key=lambda e: e[0])
    else:
        eyes = eyes[:1]
    mouths = clusters(0.6, 0.82)
    mouth = max(mouths, key=lambda e: e[2] * e[3]) if mouths else (left + W / 2, top + H * 0.72, W * 0.09, H * 0.03)
    return {"eyes": eyes, "mouth": mouth, "bbox": (left, top, right, bot)}


def skin_color(img: Image.Image, box) -> tuple:
    a = np.asarray(img).astype(np.float32)
    cx, cy, rx, ry = box
    x0, x1 = int(max(0, cx - rx * 1.7)), int(min(a.shape[1], cx + rx * 1.7))
    y0, y1 = int(max(0, cy - ry * 1.7)), int(min(a.shape[0], cy + ry * 1.7))
    patch = a[y0:y1, x0:x1]
    lum = patch[..., :3].mean(axis=2)
    sel = (patch[..., 3] > 200) & (lum > 110)
    if sel.sum() < 8:
        return (240, 210, 180)
    return tuple(int(v) for v in np.median(patch[..., :3][sel], axis=0))


INK = (28, 22, 20)

def draw_closed_eye(d: ImageDraw.ImageDraw, img: Image.Image, eye, mode: str) -> None:
    cx, cy, rx, ry = eye
    skin = skin_color(img, eye)
    if mode == "blink":
        d.ellipse([cx - rx * 0.98, cy - ry * 1.05, cx + rx * 0.98, cy + ry * 1.05], fill=skin + (255,))
        d.arc([cx - rx * 0.85, cy - ry * 0.5, cx + rx * 0.85, cy + ry * 0.95], start=15, end=165, fill=INK + (255,), width=max(2, int(rx * 0.16)))
    elif mode == "half":
        d.ellipse([cx - rx * 0.98, cy - ry * 0.1, cx + rx * 0.98, cy + ry * 1.1], fill=skin + (255,))
        d.line([cx - rx * 0.85, cy + ry * 0.05, cx + rx * 0.85, cy + ry * 0.05], fill=INK + (255,), width=max(2, int(rx * 0.14)))
    elif mode == "shut":
        d.ellipse([cx - rx * 0.9, cy - ry * 1.0, cx + rx * 0.9, cy + ry * 1.0], fill=skin + (255,))
        w = max(2, int(rx * 0.18))
        d.line([cx - rx * 0.75, cy - ry * 0.45, cx + rx * 0.15, cy + ry * 0.2], fill=INK + (255,), width=w)
        d.line([cx + rx * 0.75, cy - ry * 0.45, cx - rx * 0.15, cy + ry * 0.2], fill=INK + (255,), width=w)


def draw_sweat(d: ImageDraw.ImageDraw, x: float, y: float, s: float) -> None:
    d.ellipse([x - s * 0.45, y, x + s * 0.45, y + s * 1.15], fill=(125, 211, 252, 255), outline=(40, 90, 130, 255), width=max(1, int(s * 0.12)))
    d.polygon([(x - s * 0.3, y + s * 0.25), (x + s * 0.3, y + s * 0.25), (x, y - s * 0.55)], fill=(125, 211, 252, 255))
    d.ellipse([x - s * 0.18, y + s * 0.3, x + s * 0.05, y + s * 0.62], fill=(235, 250, 255, 255))


def synth_variant(base: Image.Image, anchors: dict, kind: str, view: str) -> Image.Image:
    img = base.copy()
    d = ImageDraw.Draw(img)
    eyes = anchors["eyes"]
    mouth = anchors["mouth"]
    left, top, right, bot = anchors["bbox"]
    H = bot - top
    if kind == "blink":
        for e in eyes:
            draw_closed_eye(d, base, e, "blink")
    elif kind == "yawn":
        for e in eyes:
            draw_closed_eye(d, base, e, "blink")
        cx, cy, rx, ry = mouth
        skin = skin_color(base, mouth)
        d.ellipse([cx - rx * 1.3, cy - ry * 1.6, cx + rx * 1.3, cy + ry * 1.6], fill=skin + (255,))
        ow, oh = rx * 0.85, max(ry * 1.5, H * 0.045)
        d.ellipse([cx - ow, cy - oh * 0.4, cx + ow, cy + oh], fill=(96, 38, 34, 255), outline=INK + (255,), width=max(2, int(rx * 0.14)))
        d.ellipse([cx - ow * 0.55, cy + oh * 0.35, cx + ow * 0.55, cy + oh * 0.92], fill=(168, 92, 84, 255))
    elif kind == "exhausted":
        for e in eyes:
            draw_closed_eye(d, base, e, "half")
        cx, cy, rx, ry = mouth
        skin = skin_color(base, mouth)
        d.ellipse([cx - rx * 1.05, cy - ry * 1.1, cx + rx * 1.05, cy + ry * 1.1], fill=skin + (255,))
        d.arc([cx - rx * 0.8, cy - ry * 0.9, cx + rx * 0.8, cy + ry * 0.9], start=200, end=340, fill=INK + (255,), width=max(2, int(rx * 0.15)))
        sx = right - (right - left) * 0.16
        draw_sweat(d, sx, top + H * 0.3, H * 0.05)
    elif kind == "strained":
        for e in eyes:
            cx, cy, rx, ry = e
            d.line([cx - rx * 0.9, cy - ry * 2.1, cx + rx * 0.5, cy - ry * 1.5], fill=INK + (255,), width=max(2, int(rx * 0.2)))
        sx = right - (right - left) * 0.14
        draw_sweat(d, sx, top + H * 0.28, H * 0.055)
        draw_sweat(d, left + (right - left) * 0.1, top + H * 0.34, H * 0.04)
    elif kind == "pain-drawn":
        for e in eyes:
            draw_closed_eye(d, base, e, "shut")
        cx, cy, rx, ry = mouth
        skin = skin_color(base, mouth)
        d.ellipse([cx - rx * 1.3, cy - ry * 1.7, cx + rx * 1.3, cy + ry * 1.7], fill=skin + (255,))
        gw, gh = rx * 1.05, max(ry * 1.35, H * 0.04)
        d.rounded_rectangle([cx - gw, cy - gh * 0.55, cx + gw, cy + gh * 0.55], radius=gh * 0.4,
                            fill=(245, 245, 240, 255), outline=INK + (255,), width=max(2, int(rx * 0.15)))
        for i in range(-2, 3):
            x = cx + i * gw * 0.36
            d.line([x, cy - gh * 0.5, x, cy + gh * 0.5], fill=(120, 110, 100, 255), width=max(1, int(rx * 0.07)))
        d.line([cx - gw, cy, cx + gw, cy], fill=(120, 110, 100, 255), width=max(1, int(rx * 0.07)))
    # Clip all synthesis to the original head silhouette.
    base_np = np.asarray(base).astype(np.float32)
    out_np = np.asarray(img).astype(np.float32)
    a = (base_np[..., 3:4] > 24).astype(np.float32)
    out_np[..., :3] = out_np[..., :3] * a + base_np[..., :3] * (1 - a)
    out_np[..., 3] = base_np[..., 3]
    return Image.fromarray(np.clip(out_np, 0, 255).astype(np.uint8), "RGBA")


def build_slug(slug: str, rigs_root: str, qa_dir: str) -> None:
    src_dir = os.path.join("..", "rig-sources", slug)
    for set_name, view in SETS_VIEW.items():
        set_dir = os.path.join(rigs_root, slug, set_name)
        rig_path = os.path.join(set_dir, "rig.json")
        if not os.path.exists(rig_path):
            continue
        rig = json.load(open(rig_path, encoding="utf-8"))
        head_part = next((p for p in rig["parts"] if p["name"] == "head"), None)
        if head_part is None:
            continue
        head_img = Image.open(os.path.join(set_dir, head_part["image"])).convert("RGBA")
        facing = -1 if view == "side" else 1 if view == "side-mirror" else 0
        variants: dict = {}
        aligned: dict = {}
        for expr in SOURCE_EXPRS:
            src_file = os.path.join(src_dir, f"head-{'side' if view.startswith('side') else 'front'}-{expr}.png")
            if not os.path.exists(src_file):
                continue
            src = np.asarray(Image.open(src_file).convert("RGBA")).astype(np.float32)
            if view == "side-mirror":
                src = np.fliplr(src).copy()
            aligned[expr] = align_variant(head_img, head_part["box"], head_part["pivot"], src, facing)
        if "neutral" not in aligned:
            print(f"SKIP {slug} {set_name}: no neutral head")
            continue
        spec = ANCHORS.get(slug, {}).get("front" if view == "front" else "side")
        if spec:
            anchors = normalized_anchors(aligned["neutral"], spec, mirror=(view == "side-mirror"))
        else:
            anchors = detect_anchors(aligned["neutral"], "front" if view == "front" else "side")
        if "pain" not in aligned:
            aligned["pain"] = synth_variant(aligned["neutral"], anchors, "pain-drawn", view)
            print(f"  drew pain head {slug} {set_name}")
        aligned["blink"] = synth_variant(aligned["neutral"], anchors, "blink", view)
        aligned["yawn"] = synth_variant(aligned["neutral"], anchors, "yawn", view)
        aligned["exhausted"] = synth_variant(aligned["neutral"], anchors, "exhausted", view)
        aligned["strained"] = synth_variant(aligned.get("determined", aligned["neutral"]), anchors, "strained", view)
        aligned["fallen"] = aligned.get("stunned", aligned["pain"])
        for expr, img in aligned.items():
            fname = f"head-{expr}.webp"
            img.save(os.path.join(set_dir, fname), "WEBP", quality=90)
            variants[expr] = fname
        head_part["variants"] = variants
        with open(rig_path, "w", encoding="utf-8") as f:
            json.dump(rig, f, indent=1)
        print(f"OK {slug} {set_name}: {len(variants)} expressions")
        # QA contact row for this set.
        os.makedirs(qa_dir, exist_ok=True)
        order = ["neutral", "determined", "strained", "pain", "stunned", "exhausted", "happy", "blink", "yawn", "fallen"]
        cell = 150
        sheet = Image.new("RGBA", (cell * len(order), cell + 18), (30, 24, 44, 255))
        d = ImageDraw.Draw(sheet)
        for i, expr in enumerate(order):
            img = aligned.get(expr)
            if img is None:
                continue
            thumb = img.copy()
            thumb.thumbnail((cell - 6, cell - 6), Image.LANCZOS)
            sheet.alpha_composite(thumb, (i * cell + 3, 3))
            d.text((i * cell + 6, cell + 2), expr, fill=(255, 230, 150, 255))
        sheet.save(os.path.join(qa_dir, f"{slug}-{set_name}-expressions.png"))


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", default="")
    ap.add_argument("--rigs", default="public/rigs")
    ap.add_argument("--qa", default="../research-animation/rig-qa/expressions")
    args = ap.parse_args()
    slugs = [s.strip() for s in args.only.split(",") if s.strip()] or ENABLED
    for slug in slugs:
        build_slug(slug, args.rigs, args.qa)


if __name__ == "__main__":
    main()
