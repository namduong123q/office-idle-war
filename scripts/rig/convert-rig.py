#!/usr/bin/env python3
"""Convert rig.json (Office Idle War neutral rig format) to Spine JSON and
DragonBones JSON, proving the pipeline is not locked to one vendor.

The neutral rig.json is the source of truth: bones + parts + mesh weights.
This converter emits:
  spine/<slug>-<facing>.json   Spine 4.x skeleton JSON (bones, slots,
                               skins with region attachments, walk/attack
                               timelines sampled from the same clip math)
  dragonbones/<slug>-<facing>_ske.json + _tex.json  (atlas layout only;
                               image packing is left to TexturePacker)

Coordinate notes: Spine uses y-up with the root at origin; DragonBones uses
y-down like our rig space. Mesh attachments are exported as weighted meshes
for the torso; other parts export as region attachments.

Usage:
  python3 scripts/rig/convert-rig.py --rigs public/rigs --out public/rigs-export
"""
from __future__ import annotations

import argparse
import json
import math
import os


def load_rig(path: str) -> dict:
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def spine_bones(rig: dict) -> list[dict]:
    """Spine bone setup: parent-relative x/y (y-up), length along the bone."""
    by_name = {b["name"]: b for b in rig["bones"]}
    out = []
    for b in rig["bones"]:
        parent = b.get("parent")
        if parent:
            p = by_name[parent]
            x = b["x"] - p["x"]
            y = -(b["y"] - p["y"])  # flip to y-up
            length = math.hypot(x, y)
        else:
            x = b["x"] - rig["root"][0]
            y = -(b["y"] - rig["root"][1])
            length = 0
        entry = {"name": b["name"], "x": round(x, 2), "y": round(y, 2), "length": round(length, 2)}
        if parent:
            entry["parent"] = parent
        if b.get("restRot"):
            # Bind-pose offset (T-pose arms hang down). Spine rotation is
            # CCW in y-up space, so the y-down restRot sign flips.
            entry["rotation"] = round(-math.degrees(b["restRot"]), 2)
        out.append(entry)
    return out


def spine_slots_and_skin(rig: dict) -> tuple[list[dict], dict]:
    slots = []
    skin: dict[str, dict] = {}
    for part in sorted(rig["parts"], key=lambda p: p["z"]):
        slot = part["name"]
        slots.append({"name": slot, "bone": part["bone"], "attachment": part["name"]})
        bx, by, bw, bh = part["box"]
        px, py = part["pivot"]
        # Attachment transform relative to its bone (y-up): centre of the
        # part box relative to the bone pivot.
        cx = bx + bw / 2 - px
        cy = -(by + bh / 2 - py)
        att: dict = {
            "type": "region",
            "x": round(cx, 2),
            "y": round(cy, 2),
            "width": round(bw, 2),
            "height": round(bh, 2),
            "path": part["image"].rsplit(".", 1)[0],
        }
        mesh = part.get("mesh")
        if mesh:
            # Weighted mesh: vertices in attachment space, two-bone weights
            # (own bone + blendBone) mirroring the runtime LBS.
            uvs: list[float] = []
            verts: list[float] = []
            tris: list[int] = []
            cols, rows = mesh["cols"], mesh["rows"]
            for r in range(rows + 1):
                for c in range(cols + 1):
                    uvs += [round(c / cols, 4), round(r / rows, 4)]
            bone_index = {b["name"]: i for i, b in enumerate(rig["bones"])}
            own = bone_index[part["bone"]]
            blend = bone_index[mesh["blendBone"]]
            for i in range((cols + 1) * (rows + 1)):
                vx = mesh["verts"][i * 2] - (bx + bw / 2)
                vy = -(mesh["verts"][i * 2 + 1] - (by + bh / 2))
                w = mesh["weights"][i]
                verts += [2, own, round(vx, 2), round(vy, 2), round(w, 3),
                          blend, round(vx, 2), round(vy, 2), round(1 - w, 3)]
            for r in range(rows):
                for c in range(cols):
                    i = r * (cols + 1) + c
                    tris += [i, i + 1, i + cols + 1, i + 1, i + cols + 2, i + cols + 1]
            att = {
                "type": "mesh",
                "uvs": uvs,
                "triangles": tris,
                "vertices": verts,
                "hull": (cols + rows) * 2,
                "path": part["image"].rsplit(".", 1)[0],
                "width": round(bw, 2),
                "height": round(bh, 2),
            }
        skin[slot] = {part["name"]: att}
    return slots, skin


# Clip keyframes mirrored from src/canvas/rig/animations.ts (degrees,
# positive = toward facing; Spine rotation is CCW y-up so signs flip for
# up-bones and stay for down-bones relative to our canvas convention).
WALK_KEYS = {
    "upperArmNear": [(0.0, 16), (0.5, -16), (1.0, 16)],
    "upperArmFar": [(0.0, -16), (0.5, 16), (1.0, -16)],
    "torso": [(0.0, 1.2), (0.5, 5.2), (1.0, 1.2)],
}
MELEE_KEYS = {
    "upperArmNear": [(0.0, 0), (0.34, -118), (0.55, 48), (0.72, 34), (1.0, 0)],
    "forearmNear": [(0.0, 0), (0.34, -38), (0.55, 20), (0.72, 10), (1.0, 0)],
    "torso": [(0.0, 0), (0.34, -13), (0.55, 17), (0.72, 12), (1.0, 0)],
}
DOWN = {"upperArmNear", "forearmNear", "handNear", "upperArmFar", "forearmFar",
        "handFar", "thighNear", "shinNear", "footNear", "thighFar", "shinFar", "footFar"}


def spine_anim(keys: dict, duration: float, fwd: int, valid_bones: set | None = None) -> dict:
    bones: dict[str, dict] = {}
    for bone, frames in keys.items():
        if valid_bones is not None and bone not in valid_bones:
            continue
        sign = fwd if bone in DOWN else -fwd  # canvas CW -> Spine CCW
        bones[bone] = {
            "rotate": [
                {"time": round(t * duration, 3), "value": round(sign * deg, 2)}
                for t, deg in frames
            ]
        }
    return {"bones": bones}


def to_spine(rig: dict) -> dict:
    slots, skin = spine_slots_and_skin(rig)
    fwd = rig["forwardSign"]
    return {
        "skeleton": {
            "hash": "",
            "spine": "4.2.00",
            "x": -rig["root"][0],
            "y": 0,
            "width": rig["canvas"][0],
            "height": rig["canvas"][1],
            "images": "./",
            "audio": "./",
        },
        "bones": spine_bones(rig),
        "slots": slots,
        "skins": [{"name": "default", "attachments": skin}],
        "animations": {
            "walk": spine_anim(WALK_KEYS, 0.66, fwd, {b["name"] for b in rig["bones"]}),
            "attackMelee": spine_anim(MELEE_KEYS, 0.34, fwd, {b["name"] for b in rig["bones"]}),
        },
    }


def to_dragonbones(rig: dict) -> tuple[dict, dict]:
    """DragonBones 5.6 skeleton + texture atlas descriptor (y-down)."""
    by_name = {b["name"]: b for b in rig["bones"]}
    bones = []
    for b in rig["bones"]:
        entry = {"name": b["name"]}
        if b.get("parent"):
            entry["parent"] = b["parent"]
        bones.append(entry)
    slots = []
    for part in sorted(rig["parts"], key=lambda p: p["z"]):
        slots.append({"name": part["name"], "parent": part["bone"], "displayIndex": 0})
    displays = []
    for part in sorted(rig["parts"], key=lambda p: p["z"]):
        bx, by, bw, bh = part["box"]
        px, py = part["pivot"]
        displays.append({
            "name": part["image"].rsplit(".", 1)[0],
            "type": "image",
            "transform": {"x": round(bx + bw / 2 - px, 2), "y": round(by + bh / 2 - py, 2)},
            "pivot": {"x": 0.5, "y": 0.5},
        })
    ske = {
        "frameRate": 30,
        "name": rig["slug"],
        "version": "5.6",
        "compatibleVersion": "5.5",
        "armature": [{
            "type": "Armature",
            "frameRate": 30,
            "name": rig["slug"],
            "aabb": {"x": 0, "y": 0, "width": rig["canvas"][0], "height": rig["canvas"][1]},
            "bone": bones,
            "slot": slots,
            "skin": [{"name": "", "slot": [
                {"name": s["name"], "display": [displays[i]]} for i, s in enumerate(slots)
            ]}],
            "animation": [{
                "name": "walk",
                "duration": 20,
                "playTimes": 0,
                "bone": [
                    {"name": bone, "translateFrame": [], "rotateFrame": [
                        {"duration": int(20 * (frames[i + 1][0] - frames[i][0])) if i + 1 < len(frames) else 0,
                         "rotate": round(rig["forwardSign"] * (deg if bone in DOWN else -deg), 2)}
                        for i, (_, deg) in enumerate(frames)
                    ]}
                    for bone, frames in WALK_KEYS.items()
                ],
            }],
            "defaultActions": [{"gotoAndPlay": "walk"}],
            "ik": [],
        }],
    }
    # Bone rest transforms (parent-relative) for DragonBones.
    for entry, b in zip(ske["armature"][0]["bone"], rig["bones"]):
        parent = b.get("parent")
        if parent:
            p = by_name[parent]
            entry["transform"] = {"x": round(b["x"] - p["x"], 2), "y": round(b["y"] - p["y"], 2)}
        else:
            entry["transform"] = {"x": round(b["x"] - rig["root"][0], 2), "y": round(b["y"] - rig["root"][1], 2)}
    # Texture atlas descriptor: simple shelf packing of part images.
    sub = []
    x = y = shelf_h = 0
    atlas_w = 1024
    for part in rig["parts"]:
        bw, bh = int(part["box"][2]), int(part["box"][3])
        if x + bw > atlas_w:
            x = 0
            y += shelf_h
            shelf_h = 0
        sub.append({"name": part["image"].rsplit(".", 1)[0], "x": x, "y": y, "width": bw, "height": bh})
        x += bw
        shelf_h = max(shelf_h, bh)
    tex = {"name": rig["slug"], "imagePath": f"{rig['slug']}_tex.png", "width": atlas_w,
           "height": y + shelf_h, "SubTexture": sub}
    return ske, tex


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--rigs", default="public/rigs")
    ap.add_argument("--out", default="public/rigs-export")
    args = ap.parse_args()
    os.makedirs(os.path.join(args.out, "spine"), exist_ok=True)
    os.makedirs(os.path.join(args.out, "dragonbones"), exist_ok=True)
    count = 0
    for slug in sorted(os.listdir(args.rigs)):
        for facing in ("left", "right", "front", "back",
                       "front-left", "front-right", "back-left", "back-right"):
            path = os.path.join(args.rigs, slug, facing, "rig.json")
            if not os.path.exists(path):
                continue
            rig = load_rig(path)
            spine = to_spine(rig)
            with open(os.path.join(args.out, "spine", f"{slug}-{facing}.json"), "w", encoding="utf-8") as f:
                json.dump(spine, f, indent=1)
            ske, tex = to_dragonbones(rig)
            with open(os.path.join(args.out, "dragonbones", f"{slug}-{facing}_ske.json"), "w", encoding="utf-8") as f:
                json.dump(ske, f, indent=1)
            with open(os.path.join(args.out, "dragonbones", f"{slug}-{facing}_tex.json"), "w", encoding="utf-8") as f:
                json.dump(tex, f, indent=1)
            count += 1
    print(f"converted {count} rigs -> {args.out}")


if __name__ == "__main__":
    main()
