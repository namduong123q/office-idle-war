#!/usr/bin/env python3
"""Build skeletal rigs (parts + rig.json) from transparent character sprites.

Pipeline (Office Idle War):
  source sprite (office-facing-left / arena-turned-180)
    -> joint estimation (silhouette profile + per-character overrides)
    -> part masks (capsules around bones, overlap at joints, inpainted
       underlay on torso/pelvis so rotation never reveals holes)
    -> synthesized far limbs (darkened copies) so side-profile characters
       can step leg-by-leg even when the source merges both legs
    -> public/rigs/<slug>/<facing>/rig.json + part WebP files
    -> QA overlays + coverage report

Only Pillow + numpy are required. OpenCV is used opportunistically for
inpainting when available.

Usage:
  python3 scripts/rig/build-rigs.py [--source-root ../gemini-pack]
      [--out public/rigs] [--qa ../research-animation/rig-qa]
      [--only gate-keeper,telesales] [--scale 0.5]
"""
from __future__ import annotations

import argparse
import json
import math
import os
import sys

import numpy as np
from PIL import Image, ImageDraw

try:
    import cv2  # optional
except Exception:
    cv2 = None

SLUGS = [
    "gate-keeper", "iron-gate", "warm-heart", "team-spirit", "truong-ve-si",
    "telesales", "stamp-master", "deal-closer", "code-wizard", "strategist",
    "ledger-witch", "viral-queen", "shadow-executive",
    "tax-officer", "sprinter", "senior-inspector", "stamp-officer",
    "drone-operator", "undercover-auditor", "audit-robot", "shredder-golem",
    "chief-inspector", "office-cat",
]

# Characters enabled in-game after visual QA (others ship as draft rigs and
# keep the sprite fallback until their QA gate passes).
ENABLED = ["gate-keeper", "telesales", "code-wizard", "tax-officer"]

# Per-character joint overrides in SOURCE coordinates (1024x1200), office
# facing. Arena (turned) overrides are derived by mirroring x.
# joints: neck, shoulder, elbow, wrist, hip, knee, ankle
# far:    shoulder, elbow, wrist (the arm behind the torso / holding a prop)
# prop:   extra capsule (x1,y1,x2,y2,r) or polygon for the held prop,
#         attached to the near forearm; farProp attaches to the far forearm.
OVERRIDES = {
    "gate-keeper": {
        "neck": (575, 512), "shoulder": (600, 548), "elbow": (618, 798),
        "wrist": (608, 878), "hip": (568, 818), "knee": (576, 982),
        "ankle": (578, 1132),
        "far": {"shoulder": (562, 558), "elbow": (478, 662), "wrist": (436, 642)},
        "prop": {"capsule": (644, 862, 386, 945, 34)},
        "farProp": {"ellipse": (378, 628, 78, 58)},
        "armR": 52, "foreR": 46, "thighR": 58, "shinR": 48,
    },
    "telesales": {
        "neck": (540, 498), "shoulder": (562, 540), "elbow": (568, 758),
        "wrist": (566, 958), "hip": (542, 878), "knee": (548, 1032),
        "ankle": (550, 1152),
        "far": {"shoulder": (582, 552), "elbow": (652, 698), "wrist": (652, 722)},
        "farProp": {"capsule": (652, 596, 652, 786, 40)},
        "armR": 54, "foreR": 48, "thighR": 62, "shinR": 54,
    },
    "code-wizard": {
        "neck": (540, 498), "shoulder": (592, 522), "elbow": (472, 762),
        "wrist": (352, 762), "hip": (562, 902), "knee": (562, 1058),
        "ankle": (562, 1142),
        "prop": {"polygon": [(262, 592), (498, 572), (512, 742), (282, 768)]},
        "armR": 58, "foreR": 56, "thighR": 60, "shinR": 52,
        "legSwing": 0.55,
        "castArm": "far",  # laptop arm stays low; the far hand casts
    },
    "tax-officer": {
        "neck": (562, 478), "shoulder": (592, 502), "elbow": (472, 722),
        "wrist": (392, 702), "hip": (562, 832), "knee": (562, 992),
        "ankle": (562, 1122),
        "far": {"shoulder": (602, 512), "elbow": (682, 718), "wrist": (692, 758)},
        "prop": {"polygon": [(332, 556), (472, 518), (542, 758), (402, 802)]},
        "farProp": {"capsule": (692, 652, 702, 792, 20)},
        "armR": 54, "foreR": 50, "thighR": 60, "shinR": 50,
    },
}

CAT_OVERRIDES = {
    "neck": (430, 640), "shoulder": (470, 700), "elbow": (470, 820),
    "wrist": (470, 930), "hip": (620, 700), "knee": (620, 830),
    "ankle": (620, 940),
}


# ---------------------------------------------------------------- utilities

def load_rgba(path: str) -> np.ndarray:
    im = Image.open(path).convert("RGBA")
    return np.asarray(im).astype(np.float32)


def alpha_mask(rgba: np.ndarray) -> np.ndarray:
    return rgba[..., 3] > 24


def dilate(mask: np.ndarray, iters: int) -> np.ndarray:
    m = mask.copy()
    for _ in range(iters):
        p = np.pad(m, 1)
        m = (
            p[1:-1, 1:-1] | p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:]
            | p[:-2, :-2] | p[:-2, 2:] | p[2:, :-2] | p[2:, 2:]
        )
    return m


def erode(mask: np.ndarray, iters: int) -> np.ndarray:
    m = mask.copy()
    for _ in range(iters):
        p = np.pad(m, 1)
        m = (
            p[1:-1, 1:-1] & p[:-2, 1:-1] & p[2:, 1:-1] & p[1:-1, :-2] & p[1:-1, 2:]
            & p[:-2, :-2] & p[:-2, 2:] & p[2:, :-2] & p[2:, 2:]
        )
    return m


def closing(mask: np.ndarray, iters: int) -> np.ndarray:
    return erode(dilate(mask, iters), iters)


def capsule_mask(shape, p1, p2, r) -> np.ndarray:
    h, w = shape
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    x1, y1 = p1
    x2, y2 = p2
    dx, dy = x2 - x1, y2 - y1
    length2 = dx * dx + dy * dy or 1.0
    t = np.clip(((xx - x1) * dx + (yy - y1) * dy) / length2, 0, 1)
    px = x1 + t * dx
    py = y1 + t * dy
    return (xx - px) ** 2 + (yy - py) ** 2 <= r * r


def ellipse_mask(shape, cx, cy, rx, ry) -> np.ndarray:
    h, w = shape
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    return ((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2 <= 1.0


def polygon_mask(shape, points) -> np.ndarray:
    h, w = shape
    im = Image.new("L", (w, h), 0)
    ImageDraw.Draw(im).polygon(points, fill=255)
    return np.asarray(im) > 0


def inpaint(rgba: np.ndarray, hole: np.ndarray) -> np.ndarray:
    """Fill hole pixels with per-row torso colour, then soften.

    Plain diffusion smears the dark outline into the hole (a visible dark
    streak appears when the arm swings away). Seeding each row with the
    median bright colour of that row's known pixels gives a clean cloth
    underlay instead.
    """
    out = rgba.copy()
    if not hole.any():
        return out
    acc = out[..., :3].copy()
    opaque = (rgba[..., 3] > 24) & ~hole
    lum = acc.mean(axis=2)
    h = rgba.shape[0]
    for y in range(h):
        row_hole = hole[y]
        if not row_hole.any():
            continue
        row_known = opaque[y] & (lum[y] > 55)
        if row_known.sum() >= 4:
            acc[y, row_hole] = np.median(acc[y, row_known], axis=0)
        elif opaque[y].any():
            acc[y, row_hole] = np.median(acc[y, opaque[y]], axis=0)
    work = acc.copy()
    for _ in range(10):
        p = np.pad(work, ((1, 1), (1, 1), (0, 0)), mode="edge")
        avg = (p[:-2, 1:-1] + p[2:, 1:-1] + p[1:-1, :-2] + p[1:-1, 2:]) * 0.25
        work[hole] = avg[hole]
    out[..., :3] = work
    return out


def row_profile(mask: np.ndarray):
    h, w = mask.shape
    widths = mask.sum(axis=1).astype(np.float32)
    centers = np.full(h, w / 2, dtype=np.float32)
    for y in range(h):
        xs = np.flatnonzero(mask[y])
        if len(xs):
            centers[y] = float(np.median(xs))
    return widths, centers


def smooth(a: np.ndarray, k: int = 15) -> np.ndarray:
    if k <= 1:
        return a
    pad = np.pad(a, k // 2, mode="edge")
    return np.convolve(pad, np.ones(k) / k, mode="valid")[: len(a)]


# ------------------------------------------------------------ joint finding

def estimate_joints(mask: np.ndarray, facing: str) -> dict:
    ys, xs = np.nonzero(mask)
    y0, y1 = int(ys.min()), int(ys.max())
    hc = max(1, y1 - y0)
    widths, centers = row_profile(mask)
    ws = smooth(widths, 21)
    head_max_y = y0 + int(np.argmax(ws[y0 : y0 + int(hc * 0.30)]))
    neck_band = slice(head_max_y, y0 + int(hc * 0.44))
    neck_y = head_max_y + int(np.argmin(ws[neck_band]))
    neck = (float(centers[neck_y]), float(neck_y))
    shoulder_y = neck_y + hc * 0.025
    shoulder = (float(centers[int(shoulder_y)]), float(shoulder_y))
    hip_y = y0 + hc * 0.60
    hip = (float(centers[int(hip_y)]), float(hip_y))
    knee_y = y0 + hc * 0.79
    knee = (float(centers[int(knee_y)]), float(knee_y))
    ankle_y = y1 - hc * 0.025
    ankle = (float(centers[int(ankle_y)]), float(ankle_y))
    fwd = -1.0 if facing == "left" else 1.0
    elbow = (shoulder[0] + fwd * hc * 0.015, shoulder[1] + hc * 0.165)
    wrist = (elbow[0] + fwd * hc * 0.01, elbow[1] + hc * 0.15)
    return {
        "neck": neck, "shoulder": shoulder, "elbow": elbow, "wrist": wrist,
        "hip": hip, "knee": knee, "ankle": ankle,
        "bbox": (int(xs.min()), y0, int(xs.max()), y1),
    }


def mirror_point(p, w):
    return (w - p[0], p[1])


def resolve_joints(slug: str, mask: np.ndarray, facing: str) -> dict:
    j = estimate_joints(mask, facing)
    ov = OVERRIDES.get(slug)
    if slug == "office-cat":
        ov = CAT_OVERRIDES
    if ov:
        w = mask.shape[1]
        for key in ("neck", "shoulder", "elbow", "wrist", "hip", "knee", "ankle"):
            if key in ov:
                p = ov[key]
                j[key] = mirror_point(p, w) if facing == "right" else (float(p[0]), float(p[1]))
        if "far" in ov:
            j["far"] = {
                k: (mirror_point(v, w) if facing == "right" else (float(v[0]), float(v[1])))
                for k, v in ov["far"].items()
            }
        for key in ("prop", "farProp"):
            if key in ov:
                spec = dict(ov[key])
                if facing == "right":
                    if "capsule" in spec:
                        x1, y1, x2, y2, r = spec["capsule"]
                        spec["capsule"] = (w - x1, y1, w - x2, y2, r)
                    if "ellipse" in spec:
                        cx, cy, rx, ry = spec["ellipse"]
                        spec["ellipse"] = (w - cx, cy, rx, ry)
                    if "polygon" in spec:
                        spec["polygon"] = [(w - x, y) for x, y in spec["polygon"]]
                j[key] = spec
        for key in ("armR", "foreR", "thighR", "shinR", "legSwing", "castArm"):
            if key in ov:
                j[key] = ov[key]
    return j


def prop_mask(shape, spec) -> np.ndarray:
    if not spec:
        return np.zeros(shape, dtype=bool)
    if "capsule" in spec:
        x1, y1, x2, y2, r = spec["capsule"]
        return capsule_mask(shape, (x1, y1), (x2, y2), r)
    if "ellipse" in spec:
        cx, cy, rx, ry = spec["ellipse"]
        return ellipse_mask(shape, cx, cy, rx, ry)
    if "polygon" in spec:
        return polygon_mask(shape, spec["polygon"])
    return np.zeros(shape, dtype=bool)


# --------------------------------------------------------------- part masks

def build_parts(rgba: np.ndarray, j: dict, facing: str) -> dict:
    mask = alpha_mask(rgba)
    shape = mask.shape
    fwd = -1.0 if facing == "left" else 1.0
    neck, shoulder, elbow, wrist = j["neck"], j["shoulder"], j["elbow"], j["wrist"]
    hip, knee, ankle = j["hip"], j["knee"], j["ankle"]
    arm_r = float(j.get("armR", 54))
    fore_r = float(j.get("foreR", 48))
    thigh_r = float(j.get("thighR", 60))
    shin_r = float(j.get("shinR", 50))

    upper_arm = mask & capsule_mask(shape, shoulder, elbow, arm_r)
    fore_arm = mask & capsule_mask(shape, elbow, wrist, fore_r)
    fore_arm |= mask & capsule_mask(
        shape, wrist, (wrist[0] + fwd * 34, wrist[1] + 10), fore_r * 0.72
    )
    # The fat forearm capsule can swallow trouser pixels where the hand rests
    # on the thigh; clip everything below the wrist (props re-added after).
    yy_all = np.arange(shape[0])[:, None]
    fore_arm &= yy_all <= wrist[1] + 52
    fore_arm |= mask & prop_mask(shape, j.get("prop"))
    fore_arm &= ~dilate(upper_arm, 2) | capsule_mask(shape, elbow, elbow, fore_r)

    thigh = mask & capsule_mask(shape, hip, knee, thigh_r)
    shin = mask & capsule_mask(shape, knee, ankle, shin_r)
    # shoe: everything opaque near/below the ankle
    shoe = mask & capsule_mask(
        shape, (ankle[0] + fwd * 46, ankle[1] + 6), (ankle[0] - fwd * 30, ankle[1] + 6), 34
    )
    shin |= shoe
    thigh &= ~(dilate(shin, 2) & ~capsule_mask(shape, knee, knee, thigh_r * 0.9))

    # head: above the neck line, with a short neck overlap column
    yy = np.arange(shape[0])[:, None]
    head = mask & (yy <= neck[1] + 16)
    head |= mask & capsule_mask(shape, (neck[0], neck[1] - 30), (neck[0], neck[1] + 30), 30)

    # torso with inpainted underlay where the arms used to be
    torso_band = (yy >= neck[1] - 8) & (yy <= hip[1] + 34)
    torso_raw = mask & torso_band
    arm_all = upper_arm | fore_arm
    torso_sil = closing(torso_raw & ~arm_all, 6) & torso_band
    torso_sil |= torso_raw & ~arm_all
    torso_hole = torso_sil & arm_all
    torso_img = inpaint(rgba, torso_hole)
    torso = torso_sil

    # pelvis band covering the hip joints, underlay inpainted too
    pelvis_band = (yy >= hip[1] - 30) & (yy <= hip[1] + 40)
    pelvis_raw = mask & pelvis_band
    pelvis_sil = closing(pelvis_raw & ~thigh, 5) & pelvis_band
    pelvis_sil |= pelvis_raw & ~thigh
    pelvis_img = inpaint(rgba, pelvis_sil & thigh)
    pelvis = pelvis_sil

    # far limbs: synthesized darkened copies, offset toward the back
    back = -fwd
    far = j.get("far")
    if far:
        f_sh, f_el, f_wr = far["shoulder"], far["elbow"], far["wrist"]
        far_upper = mask & capsule_mask(shape, f_sh, f_el, arm_r * 0.92)
        far_fore = mask & capsule_mask(shape, f_el, f_wr, fore_r * 0.92)
        far_fore |= mask & prop_mask(shape, j.get("farProp"))
        far_joints = {"shoulder": f_sh, "elbow": f_el, "wrist": f_wr}
    else:
        shift = int(round(back * 16))
        far_upper = np.roll(upper_arm, shift, axis=1)
        far_fore = np.roll(fore_arm, shift, axis=1)
        far_joints = {
            "shoulder": (shoulder[0] + shift, shoulder[1]),
            "elbow": (elbow[0] + shift, elbow[1]),
            "wrist": (wrist[0] + shift, wrist[1]),
        }
    leg_shift = int(round(back * 18))
    far_thigh = np.roll(thigh, leg_shift, axis=1)
    far_shin = np.roll(shin, leg_shift, axis=1)
    far_leg_joints = {
        "hip": (hip[0] + leg_shift, hip[1]),
        "knee": (knee[0] + leg_shift, knee[1]),
        "ankle": (ankle[0] + leg_shift, ankle[1]),
    }

    # --- overlap cleanup -------------------------------------------------
    # Capsule masks overlap: a baton crossing the thigh, a hand resting on
    # trousers, a phone capsule grazing the pants. Without priority
    # subtraction those pixels exist in two parts and the hidden copy is
    # revealed when the top part moves (a second baton left at the hip).
    # Priority: forearm/hand + prop > thigh/shin > far limbs.
    hand_zone = capsule_mask(shape, wrist, wrist, fore_r * 0.62) | capsule_mask(
        shape, wrist, (wrist[0] + fwd * 30, wrist[1] + 8), fore_r * 0.55
    )
    hand_zone &= yy_all <= wrist[1] + 30
    # A hand resting on trousers shares its zone with pants pixels; keep
    # only pixels coloured like skin (sampled at the wrist) or sleeve
    # (sampled mid-forearm), plus dark outline pixels.
    def _sample(pt):
        px = int(max(0, min(shape[1] - 1, pt[0])))
        py = int(max(0, min(shape[0] - 1, pt[1])))
        return rgba[py, px, :3]
    skin_c = _sample((wrist[0] + fwd * 16, wrist[1] + 2))
    sleeve_c = _sample(((shoulder[0] + elbow[0]) / 2, (shoulder[1] + elbow[1]) / 2))
    pants_c = _sample((hip[0], (hip[1] + knee[1]) / 2))
    rgb = rgba[..., :3]
    lum = rgb.mean(axis=2)
    d_skin = np.sqrt(((rgb - skin_c) ** 2).sum(axis=2))
    d_sleeve = np.sqrt(((rgb - sleeve_c) ** 2).sum(axis=2))
    d_pants = np.sqrt(((rgb - pants_c) ** 2).sum(axis=2))
    yy_g, xx_g = np.mgrid[0:shape[0], 0:shape[1]]
    d_wrist = np.sqrt((xx_g - wrist[0]) ** 2 + (yy_g - wrist[1]) ** 2)
    hand_keep = hand_zone & ((d_skin < 62) | (d_sleeve < 62) | (lum < 62) | (d_wrist < 16))
    hand_keep &= ~((d_pants < 52) & (d_wrist >= 12))
    # Pants-coloured pixels below the hip inside the forearm capsules are
    # trousers the hand rests against, never forearm (the hand-extension
    # capsule reaches past the thigh capsule and would carry a pants chunk).
    fore_arm &= ~((d_pants < 52) & (yy_all > hip[1] - 10) & (d_wrist >= 14))
    prop_m = mask & prop_mask(shape, j.get("prop"))
    thigh &= ~fore_arm & ~upper_arm & ~hand_keep
    shin &= ~fore_arm & ~upper_arm & ~hand_keep
    fore_arm = (fore_arm & ~thigh & ~shin) | (mask & hand_keep) | prop_m
    upper_arm &= ~thigh & ~shin
    far_upper &= ~upper_arm & ~fore_arm & ~thigh & ~shin
    far_hand_zone = capsule_mask(shape, far_joints["wrist"], far_joints["wrist"], fore_r * 0.8)
    far_skin_c = _sample(far_joints["wrist"])
    d_far_skin = np.sqrt(((rgb - far_skin_c) ** 2).sum(axis=2))
    far_hand_keep = far_hand_zone & ((d_far_skin < 62) | (lum < 62))
    d_far_wrist = np.sqrt((xx_g - far_joints["wrist"][0]) ** 2 + (yy_g - far_joints["wrist"][1]) ** 2)
    far_fore &= ~((d_pants < 52) & (yy_all > hip[1] - 10) & (d_far_wrist >= 14))
    far_prop_m = mask & prop_mask(shape, j.get("farProp"))
    far_fore = (far_fore & ~upper_arm & ~fore_arm & ~thigh & ~shin) | (mask & far_hand_keep) | far_prop_m

    # leftover alpha -> nearest owner by height band (accessories etc.).
    # Long coats / skirts below the hip belong to the pelvis (they sway with
    # the body, not with the knee); only shoe-area leftovers join the shin.
    covered = head | torso | pelvis | upper_arm | fore_arm | thigh | shin
    leftover = mask & ~covered
    # Prop pixels just outside the prop capsule still belong to the forearm.
    near_fore = leftover & dilate(fore_arm, 22)
    fore_arm |= near_fore
    leftover &= ~near_fore
    near_far_fore = leftover & dilate(far_fore, 18)
    far_fore |= near_far_fore
    leftover &= ~near_far_fore
    torso |= leftover & (yy <= hip[1] + 6)
    pelvis |= leftover & (yy > hip[1] + 6) & (yy <= ankle[1] - 24)
    shin |= leftover & (yy > ankle[1] - 24)

    parts = {
        "head": (head, rgba, neck),
        "torso": (torso, torso_img, shoulder),
        "pelvis": (pelvis, pelvis_img, hip),
        "upperArmNear": (upper_arm, rgba, shoulder),
        "forearmNear": (fore_arm, rgba, elbow),
        "thighNear": (thigh, rgba, hip),
        "shinNear": (shin, rgba, knee),
        "upperArmFar": (far_upper, rgba, far_joints["shoulder"]),
        "forearmFar": (far_fore, rgba, far_joints["elbow"]),
        "thighFar": (far_thigh, rgba, far_leg_joints["hip"]),
        "shinFar": (far_shin, rgba, far_leg_joints["knee"]),
    }
    joints = {
        "neck": neck, "shoulder": shoulder, "elbow": elbow, "wrist": wrist,
        "hip": hip, "knee": knee, "ankle": ankle,
        "farShoulder": far_joints["shoulder"], "farElbow": far_joints["elbow"],
        "farWrist": far_joints["wrist"],
        "farHip": far_leg_joints["hip"], "farKnee": far_leg_joints["knee"],
        "farAnkle": far_leg_joints["ankle"],
    }
    coverage = float((covered & mask).sum()) / max(1, int(mask.sum()))
    return parts, joints, coverage


def save_part(rgba: np.ndarray, mask: np.ndarray, path: str, scale: float, darken=1.0):
    ys, xs = np.nonzero(mask)
    if len(xs) == 0:
        return None
    pad = 10
    x0, x1 = max(0, xs.min() - pad), min(rgba.shape[1], xs.max() + pad + 1)
    y0, y1 = max(0, ys.min() - pad), min(rgba.shape[0], ys.max() + pad + 1)
    crop = rgba[y0:y1, x0:x1].copy()
    m = mask[y0:y1, x0:x1]
    crop[..., 3] = np.where(m, crop[..., 3], 0)
    if darken != 1.0:
        crop[..., :3] *= darken
    im = Image.fromarray(np.clip(crop, 0, 255).astype(np.uint8), "RGBA")
    if scale != 1.0:
        im = im.resize(
            (max(1, round(im.width * scale)), max(1, round(im.height * scale))),
            Image.LANCZOS,
        )
    im.save(path, "WEBP", quality=84, method=4)
    return (x0 * scale, y0 * scale, im.width, im.height)


# -------------------------------------------------------------------- rig

BONE_TREE = [
    # name, parent, joint key (rest position in rig space)
    ("root", None, "root"),
    ("pelvis", "root", "hip"),
    ("torso", "pelvis", "shoulder"),
    ("neck", "torso", "neck"),
    ("head", "neck", "neck"),
    ("upperArmNear", "torso", "shoulder"),
    ("forearmNear", "upperArmNear", "elbow"),
    ("handNear", "forearmNear", "wrist"),
    ("upperArmFar", "torso", "farShoulder"),
    ("forearmFar", "upperArmFar", "farElbow"),
    ("handFar", "forearmFar", "farWrist"),
    ("thighNear", "pelvis", "hip"),
    ("shinNear", "thighNear", "knee"),
    ("footNear", "shinNear", "ankle"),
    ("thighFar", "pelvis", "farHip"),
    ("shinFar", "thighFar", "farKnee"),
    ("footFar", "shinFar", "farAnkle"),
]

PART_BONE = {
    "head": "head", "torso": "torso", "pelvis": "pelvis",
    "upperArmNear": "upperArmNear", "forearmNear": "forearmNear",
    "thighNear": "thighNear", "shinNear": "shinNear",
    "upperArmFar": "upperArmFar", "forearmFar": "forearmFar",
    "thighFar": "thighFar", "shinFar": "shinFar",
}

PART_Z = {
    "upperArmFar": 10, "forearmFar": 11, "thighFar": 20, "shinFar": 21,
    "pelvis": 30, "torso": 31, "head": 40,
    "thighNear": 50, "shinNear": 51, "upperArmNear": 60, "forearmNear": 61,
}


def build_rig(slug, facing, src_path, out_dir, qa_dir, scale):
    rgba = load_rgba(src_path)
    mask = alpha_mask(rgba)
    j = resolve_joints(slug, mask, facing)
    parts, joints, coverage = build_parts(rgba, j, facing)
    ys, xs = np.nonzero(mask)
    feet_y = float(ys.max())
    root = ((float(xs.min()) + float(xs.max())) / 2.0, feet_y)
    joints["root"] = root

    os.makedirs(out_dir, exist_ok=True)
    rig_parts = []
    for name, (pmask, pimg, pivot) in parts.items():
        darken = 0.72 if name.endswith("Far") else 1.0
        fname = f"{name}.webp"
        box = save_part(pimg, pmask, os.path.join(out_dir, fname), scale, darken)
        if box is None:
            continue
        rig_parts.append({
            "name": name,
            "bone": PART_BONE[name],
            "image": fname,
            "box": [round(v, 2) for v in box],
            "pivot": [round(pivot[0] * scale, 2), round(pivot[1] * scale, 2)],
            "z": PART_Z[name],
        })
        if name == "torso":
            # Linear-blend mesh: vertices near the shoulders follow the torso
            # bone, vertices near the hips follow the pelvis, so leaning and
            # breathing bend the cloth instead of shearing a rigid card.
            cols, rows = 4, 6
            bx, by, bw, bh = box
            sh_y = joints["shoulder"][1] * scale
            hip_y = joints["hip"][1] * scale
            verts, weights = [], []
            for r in range(rows + 1):
                for c in range(cols + 1):
                    vx = bx + bw * c / cols
                    vy = by + bh * r / rows
                    w = 1.0
                    if hip_y > sh_y:
                        w = max(0.0, min(1.0, (hip_y - vy) / (hip_y - sh_y)))
                    verts += [round(vx, 2), round(vy, 2)]
                    weights.append(round(w, 3))
            rig_parts[-1]["mesh"] = {
                "cols": cols, "rows": rows, "verts": verts,
                "weights": weights, "blendBone": "pelvis",
            }

    bones = []
    for name, parent, key in BONE_TREE:
        p = joints[key]
        bones.append({
            "name": name, "parent": parent,
            "x": round(p[0] * scale, 2), "y": round(p[1] * scale, 2),
        })

    rig = {
        "version": 2,
        "slug": slug,
        "facing": facing,
        "forwardSign": -1 if facing == "left" else 1,
        "canvas": [round(rgba.shape[1] * scale), round(rgba.shape[0] * scale)],
        "root": [round(root[0] * scale, 2), round(root[1] * scale, 2)],
        "characterHeight": round((feet_y - float(ys.min())) * scale, 2),
        "legSwing": float(j.get("legSwing", 1.0)),
        "castArm": j.get("castArm", "near"),
        "bones": bones,
        "parts": rig_parts,
        "sockets": {
            "handNear": "handNear", "handFar": "handFar",
            "headTop": "head", "chest": "torso",
        },
        "qa": {"coverage": round(coverage, 4), "enabled": slug in ENABLED},
    }
    with open(os.path.join(out_dir, "rig.json"), "w", encoding="utf-8") as f:
        json.dump(rig, f, indent=1)

    # QA overlay: joints + part tint composite
    if qa_dir:
        os.makedirs(qa_dir, exist_ok=True)
        base = Image.fromarray(np.clip(rgba, 0, 255).astype(np.uint8), "RGBA")
        bg = Image.new("RGBA", base.size, (24, 16, 40, 255))
        bg.alpha_composite(base)
        d = ImageDraw.Draw(bg)
        colors = {
            "neck": "#FFD23F", "shoulder": "#FF6B6B", "elbow": "#FF9F43",
            "wrist": "#F368E0", "hip": "#48DBFB", "knee": "#1DD1A1",
            "ankle": "#54A0FF", "farShoulder": "#C8D6E5", "farElbow": "#8395A7",
            "farWrist": "#576574", "farHip": "#48DBFB", "farKnee": "#1DD1A1",
            "farAnkle": "#54A0FF",
        }
        chain = ["neck", "shoulder", "elbow", "wrist"]
        leg = ["hip", "knee", "ankle"]
        for a, b in list(zip(chain, chain[1:])) + list(zip(leg, leg[1:])):
            d.line([joints[a], joints[b]], fill="#FFFFFF", width=4)
        d.line([joints["hip"], joints["shoulder"]], fill="#FFFFFF", width=4)
        d.line([joints["shoulder"], joints["neck"]], fill="#FFFFFF", width=4)
        for k, c in colors.items():
            x, y = joints[k]
            d.ellipse([x - 11, y - 11, x + 11, y + 11], fill=c, outline="#000000", width=3)
            d.text((x + 14, y - 8), k, fill="#FFFFFF")
        bg.convert("RGB").save(os.path.join(qa_dir, f"{slug}-{facing}-joints.jpg"), quality=88)

        # rest-pose reconstruction check
        recon = Image.new("RGBA", base.size, (0, 0, 0, 0))
        for name in sorted(parts, key=lambda n: PART_Z[n]):
            pmask, pimg, _ = parts[name]
            layer = pimg.copy()
            layer[..., 3] = np.where(pmask, layer[..., 3], 0)
            if name.endswith("Far"):
                layer[..., :3] *= 0.72
            recon.alpha_composite(
                Image.fromarray(np.clip(layer, 0, 255).astype(np.uint8), "RGBA")
            )
        bg2 = Image.new("RGBA", base.size, (24, 16, 40, 255))
        bg2.alpha_composite(recon)
        bg2.convert("RGB").save(os.path.join(qa_dir, f"{slug}-{facing}-recon.jpg"), quality=88)
    return coverage


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--source-root", default="../gemini-pack")
    ap.add_argument("--out", default="public/rigs")
    ap.add_argument("--qa", default="../research-animation/rig-qa")
    ap.add_argument("--only", default="")
    ap.add_argument("--scale", type=float, default=0.5)
    args = ap.parse_args()

    only = [s.strip() for s in args.only.split(",") if s.strip()]
    slugs = only or SLUGS
    report = {}
    for slug in slugs:
        for facing, pose in (("left", "office-facing-left"), ("right", "arena-turned-180")):
            src = os.path.join(args.source_root, slug, f"{pose}.png")
            if not os.path.exists(src):
                src = os.path.join(args.source_root, slug, f"{pose}.webp")
            if not os.path.exists(src):
                print(f"SKIP {slug} {facing}: no source")
                continue
            out_dir = os.path.join(args.out, slug, facing)
            cov = build_rig(slug, facing, src, out_dir, args.qa, args.scale)
            report[f"{slug}/{facing}"] = round(cov, 4)
            print(f"OK {slug} {facing} coverage={cov:.3f}")
    with open(os.path.join(args.out, "build-report.json"), "w", encoding="utf-8") as f:
        json.dump(report, f, indent=1)


if __name__ == "__main__":
    main()
