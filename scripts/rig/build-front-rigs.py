#!/usr/bin/env python3
"""Build FRONT and BACK rig sets from full-body front artwork.

Front set: cut from gemini-pack/<slug>/full-body.png with two-sided joints
(shoulder/elbow/wrist and hip/knee/ankle per side).
Back set: synthesized until real back artwork lands (pose-library batch):
the front image is mirrored, the face area is repainted with hair/hat
colour sampled from the head top, and chest details (tie, badge, pockets)
are inpainted away with per-row torso colour. Back rigs ship with
qa.enabled=false and are only force-drawn in QA previews.

Output: public/rigs/<slug>/front|back/rig.json + part WebP, same rig.json
v2 shape as the side sets plus "view": "front"|"back".

Usage: python3 scripts/rig/build-front-rigs.py [--only gate-keeper,...]
"""
from __future__ import annotations

import argparse
import importlib.util
import json
import os
import sys

import numpy as np
from PIL import Image

_spec = importlib.util.spec_from_file_location(
    "build_rigs", os.path.join(os.path.dirname(__file__), "build-rigs.py")
)
br = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(br)

# Front joint overrides (source 1024x1200). R = character's right side
# (viewer-left in front view), L = character's left (viewer-right).
FRONT_OVERRIDES = {
    "gate-keeper": {
        "neck": (505, 540),
        "shoulderR": (385, 575), "elbowR": (330, 790), "wristR": (335, 880),
        "shoulderL": (625, 575), "elbowL": (665, 700), "wristL": (690, 625),
        "hipR": (455, 825), "kneeR": (450, 985), "ankleR": (445, 1130),
        "hipL": (560, 825), "kneeL": (565, 985), "ankleL": (570, 1130),
        "propR": {"capsule": (245, 888, 625, 928, 34)},
        "propL": {"ellipse": (725, 600, 82, 62)},
        "armR": 52, "foreR": 46, "thighR": 58, "shinR": 48,
    },
    "telesales": {
        "neck": (512, 545),
        "shoulderR": (385, 585), "elbowR": (345, 770), "wristR": (340, 905),
        "shoulderL": (640, 585), "elbowL": (685, 770), "wristL": (695, 905),
        "hipR": (460, 860), "kneeR": (455, 1010), "ankleR": (450, 1145),
        "hipL": (565, 860), "kneeL": (570, 1010), "ankleL": (575, 1145),
        "propR": {"capsule": (295, 905, 435, 950, 40)},
        "armR": 54, "foreR": 48, "thighR": 62, "shinR": 54,
    },
    "code-wizard": {
        "neck": (510, 545),
        "shoulderR": (360, 560), "elbowR": (300, 800), "wristR": (300, 885),
        "shoulderL": (660, 560), "elbowL": (690, 760), "wristL": (700, 800),
        "hipR": (455, 880), "kneeR": (450, 1020), "ankleR": (445, 1140),
        "hipL": (575, 880), "kneeL": (580, 1020), "ankleL": (585, 1140),
        "propL": {"polygon": [(500, 760), (830, 610), (855, 760), (560, 815)]},
        "armR": 58, "foreR": 56, "thighR": 60, "shinR": 52,
        "legSwing": 0.6, "castArm": "far",
    },
    "tax-officer": {
        "neck": (512, 520),
        "shoulderR": (395, 555), "elbowR": (360, 760), "wristR": (360, 845),
        "shoulderL": (630, 555), "elbowL": (665, 760), "wristL": (665, 845),
        "hipR": (465, 850), "kneeR": (460, 1000), "ankleR": (455, 1135),
        "hipL": (560, 850), "kneeL": (565, 1000), "ankleL": (570, 1135),
        "propR": {"polygon": [(315, 825), (425, 825), (425, 1035), (315, 1035)]},
        "armR": 54, "foreR": 50, "thighR": 60, "shinR": 50,
    },
}

BONES = [
    ("root", None), ("pelvis", "root"), ("torso", "pelvis"),
    ("neck", "torso"), ("head", "neck"),
    ("shoulderR", "torso"), ("elbowR", "shoulderR"), ("wristR", "elbowR"),
    ("shoulderL", "torso"), ("elbowL", "shoulderL"), ("wristL", "elbowL"),
    ("hipR", "pelvis"), ("kneeR", "hipR"), ("ankleR", "kneeR"),
    ("hipL", "pelvis"), ("kneeL", "hipL"), ("ankleL", "kneeL"),
]
PART_BONE = {
    "head": "head", "torso": "torso", "pelvis": "pelvis",
    "upperArmR": "shoulderR", "forearmR": "elbowR",
    "upperArmL": "shoulderL", "forearmL": "elbowL",
    "thighR": "hipR", "shinR": "kneeR",
    "thighL": "hipL", "shinL": "kneeL",
}
PART_Z = {
    "thighL": 48, "shinL": 49, "thighR": 50, "shinR": 51,
    "pelvis": 30, "torso": 31, "head": 40,
    "upperArmR": 60, "forearmR": 61, "upperArmL": 62, "forearmL": 63,
}
PIVOT_JOINT = {
    "head": "neck", "torso": "neck", "pelvis": "hipR",
    "upperArmR": "shoulderR", "forearmR": "elbowR",
    "upperArmL": "shoulderL", "forearmL": "elbowL",
    "thighR": "hipR", "shinR": "kneeR", "thighL": "hipL", "shinL": "kneeL",
}


def mirror_joints(j: dict, w: int) -> dict:
    out = {}
    for k, v in j.items():
        if isinstance(v, tuple) and len(v) == 2:
            out[k] = (w - v[0], v[1])
        elif isinstance(v, dict):
            spec = dict(v)
            if "capsule" in spec:
                x1, y1, x2, y2, r = spec["capsule"]
                spec["capsule"] = (w - x1, y1, w - x2, y2, r)
            if "ellipse" in spec:
                cx, cy, rx, ry = spec["ellipse"]
                spec["ellipse"] = (w - cx, cy, rx, ry)
            if "polygon" in spec:
                spec["polygon"] = [(w - x, y) for x, y in spec["polygon"]]
            out[k] = spec
        else:
            out[k] = v
    return out


def _blur_mask(m: np.ndarray, iters: int = 6) -> np.ndarray:
    """Cheap feather: repeated 3x3 box blur of a boolean mask -> 0..1."""
    a = m.astype(np.float32)
    for _ in range(iters):
        p = np.pad(a, 1, mode="edge")
        a = (p[:-2, :-2] + p[:-2, 1:-1] + p[:-2, 2:] + p[1:-1, :-2] + p[1:-1, 1:-1]
             + p[1:-1, 2:] + p[2:, :-2] + p[2:, 1:-1] + p[2:, 2:]) / 9.0
    return a


def synth_back_image(rgba: np.ndarray, j: dict) -> np.ndarray:
    """Mirror the front image and repaint face + chest details away."""
    out = np.fliplr(rgba).copy()
    mask = br.alpha_mask(out)
    neck = j["neck"]
    hip_y = j["hipR"][1]
    ys, xs = np.where(mask)
    top = ys.min()
    yy = np.arange(out.shape[0])[:, None]
    # Face -> back of head: hair colour sampled from dark head pixels
    # (hair/beard band), feathered ellipse so no hard oval edge shows.
    face_cy = (top + neck[1]) / 2 + 26
    face = br.ellipse_mask(out.shape[:2], neck[0], face_cy, 126, (neck[1] - top) * 0.4)
    face &= mask
    head_band = mask & (yy > top + (neck[1] - top) * 0.18) & (yy < neck[1] - 10)
    lum = out[..., :3].mean(axis=2)
    xx0 = np.arange(out.shape[1])[None, :]
    hair_px = head_band & (lum > 25) & (lum < 100) & (np.abs(xx0 - neck[0]) < 70)
    if hair_px.sum() > 40:
        hair = np.median(out[..., :3][hair_px], axis=0)
    else:
        head_rows = mask & (yy < top + (neck[1] - top) * 0.22)
        hair = np.median(out[..., :3][head_rows], axis=0) if head_rows.any() else np.array([70, 60, 55])
    filled = br.inpaint(out, face)
    filled[..., :3][face] = hair * 0.92
    a = _blur_mask(face, 5)[..., None]
    out[..., :3] = out[..., :3] * (1 - a) + filled[..., :3] * a
    # Chest details (tie/badge/pockets/print): inpaint with feathered edge.
    xx = np.arange(out.shape[1])[None, :]
    chest = mask & (yy > neck[1] + 6) & (yy < hip_y - 40) & (np.abs(xx - neck[0]) < 135)
    filled = br.inpaint(out, chest)
    a = _blur_mask(chest, 7)[..., None]
    out[..., :3] = out[..., :3] * (1 - a) + filled[..., :3] * a
    return out


def build_front_parts(rgba: np.ndarray, j: dict) -> dict:
    mask = br.alpha_mask(rgba)
    shape = mask.shape
    yy = np.arange(shape[0])[:, None]
    neck = j["neck"]
    hip_y = j["hipR"][1]
    arm_r = float(j.get("armR", 54))
    fore_r = float(j.get("foreR", 48))
    thigh_r = float(j.get("thighR", 60))
    shin_r = float(j.get("shinR", 50))

    def arm(side: str):
        sh, el, wr = j[f"shoulder{side}"], j[f"elbow{side}"], j[f"wrist{side}"]
        upper = mask & br.capsule_mask(shape, sh, el, arm_r)
        fore = mask & br.capsule_mask(shape, el, wr, fore_r)
        fore |= mask & br.capsule_mask(shape, wr, (wr[0], wr[1] + 30), fore_r * 0.72)
        fore |= mask & br.prop_mask(shape, j.get(f"prop{side}"))
        fore &= ~br.dilate(upper, 2) | br.capsule_mask(shape, el, el, fore_r)
        return upper, fore

    def leg(side: str):
        hip, knee, ankle = j[f"hip{side}"], j[f"knee{side}"], j[f"ankle{side}"]
        thigh = mask & br.capsule_mask(shape, hip, knee, thigh_r)
        shin = mask & br.capsule_mask(shape, knee, ankle, shin_r)
        shoe_half = float(j.get("shoeHalf", 46))
        shoe = mask & br.capsule_mask(
            shape, (ankle[0] - shoe_half, ankle[1] + 6), (ankle[0] + shoe_half, ankle[1] + 6), 34
        )
        shin |= shoe
        thigh &= ~(br.dilate(shin, 2) & ~br.capsule_mask(shape, knee, knee, thigh_r * 0.9))
        return thigh, shin

    upper_r, fore_r_mask = arm("R")
    upper_l, fore_l_mask = arm("L")
    thigh_r_mask, shin_r_mask = leg("R")
    thigh_l_mask, shin_l_mask = leg("L")
    arms = upper_r | fore_r_mask | upper_l | fore_l_mask
    legs = thigh_r_mask | shin_r_mask | thigh_l_mask | shin_l_mask

    head = mask & (yy <= neck[1] + 16)
    head |= mask & br.capsule_mask(shape, (neck[0], neck[1] - 30), (neck[0], neck[1] + 30), 30)
    if j.get("tpose"):
        # T-pose arms/laptop cross the head band rows: keep only the
        # head columns so no arm strips ride the head bone. Head width
        # comes from the contiguous run around the neck on a row just
        # above the neck (laptop screens pollute wider row ranges).
        xx = np.arange(shape[1])[None, :]
        probe_y = max(0, int(neck[1] - 40))
        row = mask[probe_y]
        cx = int(min(max(neck[0], 0), shape[1] - 1))
        x0 = cx
        while x0 > 0 and row[x0 - 1]:
            x0 -= 1
        x1 = cx
        while x1 < shape[1] - 1 and row[x1 + 1]:
            x1 += 1
        half = (x1 - x0) / 2 + 34
        head &= (xx >= neck[0] - half) & (xx <= neck[0] + half)

    torso_band = (yy >= neck[1] - 8) & (yy <= hip_y + 34)
    torso_raw = mask & torso_band
    torso_sil = br.closing(torso_raw & ~arms, 6) & torso_band
    torso_sil |= torso_raw & ~arms
    if j.get("tpose"):
        # Cut arm-band slivers outside the torso columns: sleeve edges
        # wider than the arm capsules would otherwise streak sideways
        # when the arms hang down.
        xx = np.arange(shape[1])[None, :]
        arm_y = j["wristR"][1]
        sh_min = min(j["shoulderR"][0], j["shoulderL"][0])
        sh_max = max(j["shoulderR"][0], j["shoulderL"][0])
        sliver = (np.abs(yy - arm_y) < arm_r * 1.6) & ((xx < sh_min - 20) | (xx > sh_max + 20))
        torso_sil &= ~sliver
    torso_img = br.inpaint(rgba, torso_sil & arms)
    torso = torso_sil

    pelvis_band = (yy >= hip_y - 30) & (yy <= hip_y + 40)
    pelvis_raw = mask & pelvis_band
    pelvis_sil = br.closing(pelvis_raw & ~legs, 5) & pelvis_band
    pelvis_sil |= pelvis_raw & ~legs
    pelvis_img = br.inpaint(rgba, pelvis_sil & legs)
    pelvis = pelvis_sil

    # Overlap cleanup: arms/legs win over torso/pelvis duplicates.
    thigh_r_mask &= ~fore_r_mask & ~fore_l_mask
    thigh_l_mask &= ~fore_r_mask & ~fore_l_mask
    shin_r_mask &= ~fore_r_mask & ~fore_l_mask
    shin_l_mask &= ~fore_r_mask & ~fore_l_mask
    fore_r_mask &= ~thigh_r_mask & ~thigh_l_mask & ~shin_r_mask & ~shin_l_mask
    fore_l_mask &= ~thigh_r_mask & ~thigh_l_mask & ~shin_r_mask & ~shin_l_mask
    fore_r_mask |= mask & br.prop_mask(shape, j.get("propR"))
    fore_l_mask |= mask & br.prop_mask(shape, j.get("propL"))

    covered = head | torso | pelvis | arms | legs
    leftover = mask & ~covered
    ankle_y = j["ankleR"][1]
    if j.get("tpose"):
        # T-pose: sleeve/arm leftovers in the horizontal arm band belong
        # to the arm parts, not the torso (else they streak when the
        # arms hang down).
        xx = np.arange(shape[1])[None, :]
        arm_y = j["wristR"][1]
        center_x = (j["shoulderR"][0] + j["shoulderL"][0]) / 2
        band = np.abs(yy - arm_y) < arm_r * 1.8
        left_side = xx < center_x
        # Side by which shoulder the pixel is on (labels may be swapped).
        r_is_left = j["shoulderR"][0] < center_x
        def assign(side_mask, upper, fore, elbow):
            near_elbow = (np.abs(xx - elbow[0]) + np.abs(yy - elbow[1])) < arm_r * 2.2
            return (upper | (side_mask & ~near_elbow), fore | (side_mask & near_elbow))
        band_left = leftover & band & left_side
        band_right = leftover & band & ~left_side
        if r_is_left:
            upper_r, fore_r_mask = assign(band_left, upper_r, fore_r_mask, j["elbowR"])
            upper_l, fore_l_mask = assign(band_right, upper_l, fore_l_mask, j["elbowL"])
        else:
            upper_r, fore_r_mask = assign(band_right, upper_r, fore_r_mask, j["elbowR"])
            upper_l, fore_l_mask = assign(band_left, upper_l, fore_l_mask, j["elbowL"])
        leftover = leftover & ~band
        # Tall-prop leftovers (laptop screen above the arm band) belong
        # to the prop forearm, not the torso.
        for side in ("R", "L"):
            spec = j.get(f"prop{side}") or {}
            pts = spec.get("polygon")
            if not pts:
                continue
            xs_p = [p[0] for p in pts]
            ys_p = [p[1] for p in pts]
            rect = (xx >= min(xs_p)) & (xx <= max(xs_p)) & (yy >= min(ys_p) - 30) & (yy <= max(ys_p) + 30)
            grab = leftover & rect
            if side == "R":
                fore_r_mask |= grab
            else:
                fore_l_mask |= grab
            leftover = leftover & ~rect
    torso |= leftover & (yy <= hip_y + 6)
    pelvis |= leftover & (yy > hip_y + 6) & (yy <= ankle_y - 24)
    shin_r_mask |= leftover & (yy > ankle_y - 24) & (np.arange(shape[1])[None, :] < neck[0])
    shin_l_mask |= leftover & (yy > ankle_y - 24) & (np.arange(shape[1])[None, :] >= neck[0])

    return {
        "head": (head, rgba), "torso": (torso, torso_img), "pelvis": (pelvis, pelvis_img),
        "upperArmR": (upper_r, rgba), "forearmR": (fore_r_mask, rgba),
        "upperArmL": (upper_l, rgba), "forearmL": (fore_l_mask, rgba),
        "thighR": (thigh_r_mask, rgba), "shinR": (shin_r_mask, rgba),
        "thighL": (thigh_l_mask, rgba), "shinL": (shin_l_mask, rgba),
    }


def build_set(slug: str, view: str, out_root: str, qa_dir: str | None, scale: float) -> None:
    src = os.path.join("..", "gemini-pack", slug, "full-body.png")
    rgba = br.load_rgba(src)
    h, w = rgba.shape[:2]
    j = dict(FRONT_OVERRIDES[slug])
    if view == "back":
        j = mirror_joints(j, w)
        rgba = synth_back_image(rgba, j)
    parts = build_front_parts(rgba, j)
    mask = br.alpha_mask(rgba)
    ys, xs = np.where(mask)
    feet_y = float(ys.max())
    root = ((j["hipR"][0] + j["hipL"][0]) / 2, feet_y)
    pelvis_pos = ((j["hipR"][0] + j["hipL"][0]) / 2, j["hipR"][1])
    joint_pos = dict(j)
    joint_pos["root"] = root
    joint_pos["pelvis"] = pelvis_pos
    joint_pos["torso"] = (j["neck"][0], j["neck"][1] + 40)
    joint_pos["head"] = (j["neck"][0], j["neck"][1] - 60)

    out_dir = os.path.join(out_root, slug, view)
    os.makedirs(out_dir, exist_ok=True)
    rig_parts = []
    covered = np.zeros(mask.shape, dtype=bool)
    for name, (pmask, img) in parts.items():
        covered |= pmask
        if not pmask.any():
            continue
        fname = f"{name}.webp"
        box = br.save_part(img, pmask, os.path.join(out_dir, fname), scale)
        if box is None:
            continue
        box_rig = [round(v, 2) for v in box]
        pivot = joint_pos[PIVOT_JOINT[name]]
        entry = {
            "name": name, "bone": PART_BONE[name], "image": fname,
            "box": box_rig,
            "pivot": [round(pivot[0] * scale, 2), round(pivot[1] * scale, 2)],
            "z": PART_Z[name],
        }
        if name == "torso":
            cols, rows = 4, 6
            bx, by, bw, bh = box_rig
            sh_y = j["neck"][1] * scale
            hip_rig_y = j["hipR"][1] * scale
            verts, weights = [], []
            for r in range(rows + 1):
                for c in range(cols + 1):
                    vx = bx + bw * c / cols
                    vy = by + bh * r / rows
                    wgt = 1.0
                    if hip_rig_y > sh_y:
                        wgt = max(0.0, min(1.0, (hip_rig_y - vy) / (hip_rig_y - sh_y)))
                    verts += [round(vx, 2), round(vy, 2)]
                    weights.append(round(wgt, 3))
            entry["mesh"] = {"cols": cols, "rows": rows, "verts": verts,
                             "weights": weights, "blendBone": "pelvis"}
        rig_parts.append(entry)
    coverage = float((covered & mask).sum()) / max(1, int(mask.sum()))
    bones = []
    for name, parent in BONES:
        p = joint_pos[name]
        bones.append({
            "name": name, "parent": parent,
            "x": round(p[0] * scale, 2), "y": round(p[1] * scale, 2),
        })
    rig = {
        "version": 2, "slug": slug, "facing": view, "view": view,
        "forwardSign": 1 if view == "front" else -1,
        "canvas": [round(w * scale), round(h * scale)],
        "root": [round(root[0] * scale, 2), round(root[1] * scale, 2)],
        "characterHeight": round((feet_y - float(ys.min())) * scale, 2),
        "legSwing": float(j.get("legSwing", 1.0)),
        "castArm": j.get("castArm", "near"),
        "bones": bones, "parts": rig_parts,
        "sockets": {"handR": "wristR", "handL": "wristL", "headTop": "head", "chest": "torso"},
        "qa": {"coverage": round(coverage, 4), "enabled": view == "front"},
    }
    with open(os.path.join(out_dir, "rig.json"), "w", encoding="utf-8") as f:
        json.dump(rig, f, indent=1)
    print(f"OK {slug} {view} coverage={coverage:.3f}")
    if qa_dir:
        os.makedirs(qa_dir, exist_ok=True)
        overlay = Image.fromarray(rgba.astype(np.uint8)).convert("RGBA")
        from PIL import ImageDraw
        d = ImageDraw.Draw(overlay)
        for name, p in joint_pos.items():
            if isinstance(p, tuple):
                d.ellipse([p[0] - 7, p[1] - 7, p[0] + 7, p[1] + 7], outline=(255, 60, 60, 255), width=3)
                d.text((p[0] + 9, p[1] - 6), name, fill=(255, 220, 80, 255))
        overlay.save(os.path.join(qa_dir, f"{slug}-{view}-joints.png"))


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", default="")
    ap.add_argument("--out", default="public/rigs")
    ap.add_argument("--qa", default="../research-animation/rig-qa")
    ap.add_argument("--scale", type=float, default=0.5)
    args = ap.parse_args()
    slugs = [s.strip() for s in args.only.split(",") if s.strip()] or list(FRONT_OVERRIDES)
    for slug in slugs:
        for view in ("front", "back"):
            build_set(slug, view, args.out, args.qa, args.scale)


if __name__ == "__main__":
    main()
