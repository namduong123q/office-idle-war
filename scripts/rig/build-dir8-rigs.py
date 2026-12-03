#!/usr/bin/env python3
"""Build 8-direction rig sets from dir8 T-pose artwork.

Sets built: front-left, front-right, back-left, back-right, back
(the cardinal front/left/right sets already exist and are QA-approved).
Joints come from YOLO11m-pose on a white composite (best detector in
the segmentation trials), with a silhouette-geometry fallback and
per-character overrides. Arms are cut in T-pose and hang down at rest
via bone restRot, so the shared front/back animation clips apply
unchanged. Props held in the T-pose hand (baton, phone, laptop,
clipboard) ride the forearm capsule; the gate keeper's coffee cup is
composited onto his free forearm from prop-coffee.png.

Run with the segmentation venv python (has ultralytics):
  research-animation/segmentation-trials/.venv/bin/python \
    scripts/rig/build-dir8-rigs.py [--only gate-keeper,...]
"""
from __future__ import annotations

import argparse
import importlib.util
import json
import math
import os

import numpy as np
from PIL import Image

_spec = importlib.util.spec_from_file_location(
    "build_rigs", os.path.join(os.path.dirname(__file__), "build-rigs.py")
)
br = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(br)
_spec2 = importlib.util.spec_from_file_location(
    "build_front", os.path.join(os.path.dirname(__file__), "build-front-rigs.py")
)
bf = importlib.util.module_from_spec(_spec2)
_spec2.loader.exec_module(bf)

SETS = {
    "front-left": "front", "front-right": "front",
    "back-left": "back", "back-right": "back", "back": "back",
}
ENABLED = {"gate-keeper", "telesales", "code-wizard", "tax-officer"}

# Per-slug joint overrides in source px, keyed by set then joint name.
OVERRIDES: dict = {}

# Props composited onto a forearm (not baked into the T-pose art).
PROP_COMPOSITE = {
    "gate-keeper": {"side": "L", "file": "prop-coffee.png", "grip": (0.42, 0.62), "heightFrac": 0.085},
}

COCO = {"shoulderL": 5, "shoulderR": 6, "elbowL": 7, "elbowR": 8,
        "wristL": 9, "wristR": 10, "hipL": 11, "hipR": 12,
        "kneeL": 13, "kneeR": 14, "ankleL": 15, "ankleR": 16}


def defringe(rgba: np.ndarray) -> np.ndarray:
    """Remove white halo: erode alpha 1px and fade near-white edge pixels."""
    out = rgba.copy()
    mask = br.alpha_mask(out)
    eroded = br.erode(mask, 1)
    edge = mask & ~eroded
    lum = out[..., :3].mean(axis=2)
    sat = out[..., :3].max(axis=2) - out[..., :3].min(axis=2)
    fringe = edge & (lum > 235) & (sat < 28)
    out[..., 3] = np.where(fringe, (out[..., 3] * 0.25).astype(out.dtype), out[..., 3])
    out[..., 3] = np.where(edge & ~fringe, (out[..., 3] * 0.85).astype(out.dtype), out[..., 3])
    return out


def yolo_joints(rgba: np.ndarray, model) -> dict | None:
    white = np.full(rgba.shape, 255, dtype=np.uint8)
    a = rgba[..., 3:4] / 255.0
    comp = (rgba[..., :3] * a + white[..., :3] * (1 - a)).astype(np.uint8)
    res = model.predict(comp, verbose=False)
    if not res or res[0].keypoints is None or len(res[0].keypoints.xy) == 0:
        return None
    kp = res[0].keypoints.xy[0].cpu().numpy()
    conf = res[0].keypoints.conf[0].cpu().numpy()
    if float(conf.mean()) < 0.35:
        return None
    j = {}
    for name, idx in COCO.items():
        j[name] = (float(kp[idx][0]), float(kp[idx][1]))
    j["neck"] = ((j["shoulderL"][0] + j["shoulderR"][0]) / 2,
                 (j["shoulderL"][1] + j["shoulderR"][1]) / 2 - 6)
    return j


def geometry_joints(rgba: np.ndarray) -> dict:
    mask = br.alpha_mask(rgba)
    ys, xs = np.where(mask)
    top, bot = float(ys.min()), float(ys.max())
    H = bot - top
    width = mask.sum(axis=1)
    band = slice(int(top + H * 0.22), int(top + H * 0.48))
    arm_rows = np.where(width[band] > width[band].max() * 0.82)[0] + band.start
    arm_y = float(np.median(arm_rows))
    row = mask[int(arm_y)]
    xs_row = np.where(row)[0]
    cx = (xs.min() + xs.max()) / 2
    # Torso span: contiguous run around cx at a chest row below the arm line.
    chest_y = int(arm_y + H * 0.07)
    crow = mask[chest_y]
    cxs = np.where(crow)[0]
    # central run
    runs = []
    start = cxs[0]
    prev = cxs[0]
    for x in cxs[1:]:
        if x > prev + 3:
            runs.append((start, prev))
            start = x
        prev = x
    runs.append((start, prev))
    torso = max(runs, key=lambda r: r[1] - r[0])
    sh_r = (float(torso[0] + 6), arm_y)
    sh_l = (float(torso[1] - 6), arm_y)
    wr_r = (float(xs_row.min() + H * 0.045), arm_y)
    wr_l = (float(xs_row.max() - H * 0.045), arm_y)
    el_r = (sh_r[0] + (wr_r[0] - sh_r[0]) * 0.52, arm_y)
    el_l = (sh_l[0] + (wr_l[0] - sh_l[0]) * 0.52, arm_y)
    # Neck: narrowest row between head and arm line.
    head_w = width[int(top):int(arm_y)]
    neck_y = float(np.argmin(head_w[int(H * 0.12):]) + top + H * 0.12)
    neck = (float(cx), neck_y)
    hip_y = top + H * 0.58
    # Leg columns at knee row.
    knee_y = top + H * 0.78
    krow = mask[int(knee_y)]
    kxs = np.where(krow)[0]
    mid = (kxs.min() + kxs.max()) / 2
    leg_r_x = float(kxs[kxs < mid].mean()) if (kxs < mid).any() else mid - 30
    leg_l_x = float(kxs[kxs >= mid].mean()) if (kxs >= mid).any() else mid + 30
    ankle_y = bot - H * 0.03
    return {
        "neck": neck, "shoulderR": sh_r, "elbowR": el_r, "wristR": wr_r,
        "shoulderL": sh_l, "elbowL": el_l, "wristL": wr_l,
        "hipR": (leg_r_x, hip_y), "kneeR": (leg_r_x, knee_y), "ankleR": (leg_r_x, ankle_y),
        "hipL": (leg_l_x, hip_y), "kneeL": (leg_l_x, knee_y), "ankleL": (leg_l_x, ankle_y),
    }


def rest_rot(bind_from, bind_to, target_dir) -> float:
    b = math.atan2(bind_to[1] - bind_from[1], bind_to[0] - bind_from[0])
    t = math.atan2(target_dir[1], target_dir[0])
    d = t - b
    while d > math.pi:
        d -= 2 * math.pi
    while d < -math.pi:
        d += 2 * math.pi
    return round(d, 4)


def build_set(slug: str, set_name: str, view: str, out_root: str, qa_dir: str, model) -> None:
    src = os.path.join("..", "rig-sources", slug, "dir8", f"tpose-{set_name}.png")
    rgba = defringe(br.load_rgba(src))
    h, w = rgba.shape[:2]
    scale = 600.0 / h
    j = yolo_joints(rgba, model) if model is not None else None
    source = "yolo"
    if j is None:
        j = geometry_joints(rgba)
        source = "geometry"
    j.update(OVERRIDES.get(slug, {}).get(set_name, {}))
    mask = br.alpha_mask(rgba)
    # Normalize side labels so the prop arm matches front-set semantics
    # (wizard casts with the free hand: laptop arm must be L; baton /
    # phone / clipboard arms are R). YOLO/geometry label by image side,
    # which flips on 3/4 and back views.
    desired_prop_arm = {"code-wizard": "L"}.get(slug, "R")
    band_y = int(j["wristR"][1])
    band = mask[max(0, band_y - 40):band_y + 90]
    bx = np.where(band.any(axis=0))[0]
    ext_r = abs(j["wristR"][0] - (bx.min() if j["wristR"][0] < j["wristL"][0] else bx.max()))
    ext_l = abs(j["wristL"][0] - (bx.max() if j["wristR"][0] < j["wristL"][0] else bx.min()))
    prop_side = "R" if ext_r >= ext_l else "L"
    if prop_side != desired_prop_arm:
        for a, b in [("shoulderR", "shoulderL"), ("elbowR", "elbowL"), ("wristR", "wristL"),
                     ("hipR", "hipL"), ("kneeR", "kneeL"), ("ankleR", "ankleL")]:
            j[a], j[b] = j[b], j[a]
    # Arm radii from arm thickness at mid-forearm.
    def arm_radius(el, wr):
        mx = int((el[0] + wr[0]) / 2)
        col = mask[:, max(0, min(w - 1, mx))]
        ys = np.where(col)[0]
        near = ys[np.abs(ys - el[1]) < 90]
        return float(max(16, (near.max() - near.min()) / 2 + 7)) if len(near) else 34.0
    j["armR"] = arm_radius(j["shoulderR"], j["elbowR"])
    j["foreR"] = arm_radius(j["elbowR"], j["wristR"])
    j["thighR"] = 58.0
    j["shinR"] = 48.0
    # Prop capsules: extend forearm along the arm axis to the silhouette edge.
    ys, xs = np.where(mask)
    arm_y = j["wristR"][1]
    band = mask[int(arm_y - 30):int(arm_y + 30)]
    bx = np.where(band.any(axis=0))[0]
    center_x = (j["shoulderR"][0] + j["shoulderL"][0]) / 2
    def prop_spec(wrist, is_prop_side):
        edge_x = float(xs.min()) - 4 if wrist[0] < center_x else float(xs.max()) + 4
        if is_prop_side:
            # Full rectangle beyond the wrist captures tall props
            # (laptop screen, clipboard, baton) that a capsule misses.
            return {"polygon": [(wrist[0], arm_y - 260), (edge_x, arm_y - 260),
                                (edge_x, arm_y + 85), (wrist[0], arm_y + 85)]}
        return {"capsule": (wrist[0], arm_y, edge_x, arm_y, j["foreR"] * 1.05)}
    j["propR"] = prop_spec(j["wristR"], desired_prop_arm == "R")
    j["propL"] = prop_spec(j["wristL"], desired_prop_arm == "L")
    if slug == "telesales":
        j["propR"] = {"ellipse": (j["wristR"][0] - 8, arm_y + 70, 60, 105)}
    if slug == "code-wizard":
        j["castArm"] = "far"
        j["legSwing"] = 0.6
    j["tpose"] = True
    j["shoeHalf"] = 34.0

    parts = bf.build_front_parts(rgba, j)
    # Composite held props not baked into the T-pose (coffee cup).
    comp = PROP_COMPOSITE.get(slug)
    rest_rots = {}
    # Shoulder restRot: hang arms down with slight outward angle (outward
    # = away from the torso along the bind direction, label-independent).
    def hang_target(sh, el):
        return (0.14 if el[0] >= sh[0] else -0.14, 1)
    rest_rots["shoulderR"] = rest_rot(j["shoulderR"], j["elbowR"], hang_target(j["shoulderR"], j["elbowR"]))
    rest_rots["shoulderL"] = rest_rot(j["shoulderL"], j["elbowL"], hang_target(j["shoulderL"], j["elbowL"]))
    rest_rots["elbowR"] = round(rest_rots["shoulderR"] * 0.06, 4)
    rest_rots["elbowL"] = round(rest_rots["shoulderL"] * 0.06, 4)
    rest_rots["hipR"] = rest_rot(j["hipR"], j["kneeR"], (-0.03, 1))
    rest_rots["hipL"] = rest_rot(j["hipL"], j["kneeL"], (0.03, 1))

    feet_y = float(ys.max())
    root = ((j["hipR"][0] + j["hipL"][0]) / 2, feet_y)
    joint_pos = dict(j)
    joint_pos["root"] = root
    joint_pos["pelvis"] = ((j["hipR"][0] + j["hipL"][0]) / 2, j["hipR"][1])
    joint_pos["torso"] = (j["neck"][0], j["neck"][1] + 40)
    joint_pos["head"] = (j["neck"][0], j["neck"][1] - 60)

    out_dir = os.path.join(out_root, slug, set_name)
    os.makedirs(out_dir, exist_ok=True)
    rig_parts = []
    covered = np.zeros(mask.shape, dtype=bool)
    char_h = feet_y - float(ys.min())
    for name, (pmask, img) in parts.items():
        covered |= pmask
        if not pmask.any():
            continue
        if comp and name == f"forearm{comp['side']}":
            img, prop_mask = composite_prop(img, pmask, slug, comp, j[f"wrist{comp['side']}"],
                                            rest_rots[f"shoulder{comp['side']}"], char_h)
            pmask = pmask | prop_mask
        fname = f"{name}.webp"
        box = br.save_part(img, pmask, os.path.join(out_dir, fname), scale)
        if box is None:
            continue
        box_rig = [round(v, 2) for v in box]
        pivot = joint_pos[bf.PIVOT_JOINT[name]]
        entry = {
            "name": name, "bone": bf.PART_BONE[name], "image": fname,
            "box": box_rig,
            "pivot": [round(pivot[0] * scale, 2), round(pivot[1] * scale, 2)],
            "z": bf.PART_Z[name],
        }
        if name == "torso":
            cols, rows = 4, 6
            bx0, by0, bw, bh = box_rig
            sh_y = j["neck"][1] * scale
            hip_rig_y = j["hipR"][1] * scale
            verts, weights = [], []
            for r in range(rows + 1):
                for c in range(cols + 1):
                    vx = bx0 + bw * c / cols
                    vy = by0 + bh * r / rows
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
    for name, parent in bf.BONES:
        p = joint_pos[name]
        bone = {"name": name, "parent": parent,
                "x": round(p[0] * scale, 2), "y": round(p[1] * scale, 2)}
        if name in rest_rots and abs(rest_rots[name]) > 0.01:
            bone["restRot"] = rest_rots[name]
        bones.append(bone)
    rig = {
        "version": 2, "slug": slug, "facing": set_name, "view": view,
        "forwardSign": 1 if view == "front" else -1,
        "canvas": [round(w * scale), round(h * scale)],
        "root": [round(root[0] * scale, 2), round(root[1] * scale, 2)],
        "characterHeight": round(char_h * scale, 2),
        "legSwing": float(j.get("legSwing", 1.0)),
        "castArm": j.get("castArm", "near"),
        "bones": bones, "parts": rig_parts,
        "sockets": {"handR": "wristR", "handL": "wristL", "headTop": "head", "chest": "torso"},
        "qa": {"coverage": round(coverage, 4), "enabled": slug in ENABLED, "joints": source},
    }
    with open(os.path.join(out_dir, "rig.json"), "w", encoding="utf-8") as f:
        json.dump(rig, f, indent=1)
    print(f"OK {slug} {set_name} joints={source} coverage={coverage:.3f}")
    if qa_dir:
        os.makedirs(qa_dir, exist_ok=True)
        overlay = Image.fromarray(rgba.astype(np.uint8)).convert("RGBA")
        from PIL import ImageDraw
        d = ImageDraw.Draw(overlay)
        for name, p in joint_pos.items():
            if isinstance(p, tuple):
                d.ellipse([p[0] - 7, p[1] - 7, p[0] + 7, p[1] + 7], outline=(255, 60, 60, 255), width=3)
                d.text((p[0] + 9, p[1] - 6), name, fill=(255, 220, 80, 255))
        overlay.save(os.path.join(qa_dir, f"{slug}-{set_name}-joints.png"))


def composite_prop(img: np.ndarray, pmask: np.ndarray, slug: str, comp: dict,
                   wrist, shoulder_rest_rot: float, char_h: float):
    """Paste a held prop (coffee cup) onto the forearm image at the wrist,
    counter-rotated so it sits upright once restRot hangs the arm down.
    Returns (image, prop-only mask)."""
    prop_path = os.path.join("..", "rig-sources", slug, comp["file"])
    prop = Image.open(prop_path).convert("RGBA")
    target_h = char_h * comp["heightFrac"]
    ratio = target_h / prop.height
    prop = prop.resize((max(1, round(prop.width * ratio)), max(1, round(target_h))), Image.LANCZOS)
    # In the part image the arm is horizontal; rotate the prop by
    # -restRot so after the bone's rest rotation it is upright.
    prop = prop.rotate(math.degrees(shoulder_rest_rot), resample=Image.BICUBIC, expand=True)
    base = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8), "RGBA")
    gx, gy = comp["grip"]
    px = int(wrist[0] - prop.width * gx)
    py = int(wrist[1] - prop.height * gy)
    layer = Image.new("RGBA", base.size, (0, 0, 0, 0))
    layer.alpha_composite(prop, (px, py))
    base.alpha_composite(prop, (px, py))
    prop_mask = np.asarray(layer)[..., 3] > 24
    return np.asarray(base).astype(np.float32), prop_mask


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", default="")
    ap.add_argument("--out", default="public/rigs")
    ap.add_argument("--qa", default="../research-animation/rig-qa")
    args = ap.parse_args()
    slugs = [s.strip() for s in args.only.split(",") if s.strip()] or sorted(ENABLED)
    model = None
    try:
        from ultralytics import YOLO
        model = YOLO("../research-animation/segmentation-trials/models/yolo11m-pose.pt")
    except Exception as e:  # noqa: BLE001
        print("YOLO unavailable, geometry fallback:", e)
    for slug in slugs:
        for set_name, view in SETS.items():
            build_set(slug, set_name, view, args.out, args.qa, model)


if __name__ == "__main__":
    main()
