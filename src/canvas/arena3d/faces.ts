// Hand-drawn Dungeon-ink face textures for the 3D Arena characters.
// Ported from research-animation/3d-characters/prototype (Chu-approved
// prototype): thick clean black ink, weary heavy-lidded eyes, long
// nose, downturned mouth — drawn on canvas, wrapped on an elliptical
// cylinder hugging the mannequin head (see character3d.ts).
// Expressions swap instantly by battle state: normal / blink /
// determined (attacking) / pain (hit) / stunned (spiral eyes) /
// fallen (X eyes) / win (grin).

import * as THREE from 'three';

const INKC = '#17101a';

export type FaceKind = 'guard' | 'inspector' | 'plain' | 'glasses';
export type Expression = 'normal' | 'blink' | 'determined' | 'pain' | 'stunned' | 'fallen' | 'win';

function faceCanvas(draw: (x: CanvasRenderingContext2D) => void, big = true): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const x = c.getContext('2d')!;
  x.clearRect(0, 0, 512, 512);
  if (big) {
    x.translate(256, 322);
    x.scale(1.45, 1.28);
    x.translate(-256, -322);
  }
  x.strokeStyle = INKC;
  x.fillStyle = INKC;
  x.lineCap = 'round';
  x.lineJoin = 'round';
  draw(x);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function nose(x: CanvasRenderingContext2D, len = 95): void {
  x.lineWidth = 17;
  x.beginPath();
  x.moveTo(258, 225);
  x.lineTo(250, 225 + len);
  x.quadraticCurveTo(248, 235 + len, 268, 232 + len);
  x.stroke();
}
function eyeTired(x: CanvasRenderingContext2D, cx: number): void {
  // White of the eye first (canonical half-lidded weary eyes).
  x.fillStyle = '#fff8e6';
  x.beginPath();
  x.moveTo(cx - 42, 205);
  x.quadraticCurveTo(cx, 186, cx + 42, 205);
  x.quadraticCurveTo(cx, 234, cx - 42, 205);
  x.fill();
  x.fillStyle = INKC;
  x.lineWidth = 13;
  x.beginPath();
  x.moveTo(cx - 42, 205);
  x.quadraticCurveTo(cx, 188, cx + 42, 205);
  x.stroke();
  x.beginPath();
  x.moveTo(cx - 42, 205);
  x.quadraticCurveTo(cx, 222, cx + 42, 205);
  x.stroke();
  x.beginPath();
  x.arc(cx, 214, 9, 0, Math.PI * 2);
  x.fill();
  // Double eye bags (canonical weary guard).
  x.lineWidth = 8;
  x.beginPath();
  x.moveTo(cx - 32, 240);
  x.quadraticCurveTo(cx, 254, cx + 32, 240);
  x.stroke();
  x.beginPath();
  x.moveTo(cx - 26, 254);
  x.quadraticCurveTo(cx, 264, cx + 26, 254);
  x.stroke();
}
function eyeOpen(x: CanvasRenderingContext2D, cx: number): void {
  x.lineWidth = 17;
  x.beginPath();
  x.moveTo(cx - 40, 208);
  x.quadraticCurveTo(cx, 176, cx + 40, 208);
  x.quadraticCurveTo(cx, 232, cx - 40, 208);
  x.stroke();
  x.beginPath();
  x.arc(cx, 205, 14, 0, Math.PI * 2);
  x.fill();
}
function spiral(x: CanvasRenderingContext2D, cx: number, cy: number): void {
  x.lineWidth = 14;
  x.beginPath();
  for (let a = 0; a < Math.PI * 5.2; a += 0.25) {
    const r = 4 + a * 4.6;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (a === 0) x.moveTo(px, py);
    else x.lineTo(px, py);
  }
  x.stroke();
}
function xEye(x: CanvasRenderingContext2D, cx: number, cy: number): void {
  x.lineWidth = 20;
  x.beginPath();
  x.moveTo(cx - 26, cy - 24);
  x.lineTo(cx + 26, cy + 24);
  x.moveTo(cx + 26, cy - 24);
  x.lineTo(cx - 26, cy + 24);
  x.stroke();
}
function glasses(x: CanvasRenderingContext2D, dy = 0, rot = 0): void {
  x.save();
  x.translate(256, 205 + dy);
  x.rotate(rot);
  x.translate(-256, -205);
  x.lineWidth = 17;
  x.strokeRect(118, 168, 118, 72);
  x.strokeRect(278, 168, 118, 72);
  x.beginPath();
  x.moveTo(234, 196);
  x.lineTo(282, 196);
  x.stroke();
  x.restore();
}
function mouthDown(x: CanvasRenderingContext2D): void {
  x.lineWidth = 15;
  x.beginPath();
  x.moveTo(205, 408);
  x.quadraticCurveTo(256, 382, 307, 408);
  x.stroke();
}
function brows(x: CanvasRenderingContext2D, y = 160, tilt = 0): void {
  x.lineWidth = 14;
  x.beginPath();
  x.moveTo(140, y);
  x.lineTo(215, y - 10 + tilt);
  x.stroke();
  x.beginPath();
  x.moveTo(300, y - 10 + tilt);
  x.lineTo(375, y);
  x.stroke();
}


// Canonical identity details (Chu 4/12 hard rule): drawn under every
// expression so the 3D face matches the character's 2D canonical art.
function guardIdentity(x: CanvasRenderingContext2D): void {
  // Forehead wrinkles (elderly guard).
  x.lineWidth = 7;
  x.beginPath();
  x.moveTo(180, 118);
  x.quadraticCurveTo(256, 104, 332, 118);
  x.stroke();
  x.beginPath();
  x.moveTo(196, 96);
  x.quadraticCurveTo(256, 84, 316, 96);
  x.stroke();
  // Nasolabial lines.
  x.lineWidth = 8;
  x.beginPath();
  x.moveTo(222, 330);
  x.quadraticCurveTo(208, 366, 214, 392);
  x.stroke();
  x.beginPath();
  x.moveTo(292, 330);
  x.quadraticCurveTo(306, 366, 300, 392);
  x.stroke();
  // Stubble dots (deterministic scatter around jaw/chin).
  x.fillStyle = INKC;
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 26; i++) {
    const px = 188 + rnd() * 140;
    const py = 412 + rnd() * 44;
    x.beginPath();
    x.arc(px, py, 2.2, 0, Math.PI * 2);
    x.fill();
  }
  // White side hair tufts at the texture edges (head sides).
  x.fillStyle = '#e8e2d4';
  x.strokeStyle = INKC;
  x.lineWidth = 6;
  for (const sx of [26, 486]) {
    x.beginPath();
    x.ellipse(sx, 240, 26, 58, 0, 0, Math.PI * 2);
    x.fill();
    x.stroke();
  }
  x.fillStyle = INKC;
  x.strokeStyle = INKC;
}
function inspectorIdentity(x: CanvasRenderingContext2D): void {
  // Deep nasolabial lines + under-eye bags inside the glasses.
  x.lineWidth = 8;
  x.beginPath();
  x.moveTo(220, 326);
  x.quadraticCurveTo(204, 362, 212, 390);
  x.stroke();
  x.beginPath();
  x.moveTo(294, 326);
  x.quadraticCurveTo(310, 362, 302, 390);
  x.stroke();
  x.beginPath();
  x.moveTo(146, 232);
  x.quadraticCurveTo(178, 244, 210, 232);
  x.stroke();
  x.beginPath();
  x.moveTo(306, 232);
  x.quadraticCurveTo(338, 244, 370, 232);
  x.stroke();
  // Messy dark-grey hair tufts sticking out at the sides.
  x.fillStyle = '#4a4a4a';
  x.strokeStyle = INKC;
  x.lineWidth = 6;
  for (const [sx, dir] of [[30, 1], [482, -1]] as const) {
    x.beginPath();
    x.moveTo(sx, 190);
    x.lineTo(sx + dir * 34, 220);
    x.lineTo(sx, 238);
    x.lineTo(sx + dir * 30, 262);
    x.lineTo(sx, 292);
    x.closePath();
    x.fill();
    x.stroke();
  }
  x.fillStyle = INKC;
  x.strokeStyle = INKC;
}

function guardFace(expr: Expression): THREE.CanvasTexture {
  const F = (fn: (x: CanvasRenderingContext2D) => void) => faceCanvas((x) => { guardIdentity(x); fn(x); });
  switch (expr) {
    case 'blink':
      return F((x) => {
        brows(x);
        x.lineWidth = 15;
        x.beginPath();
        x.moveTo(136, 205);
        x.quadraticCurveTo(178, 222, 220, 205);
        x.stroke();
        x.beginPath();
        x.moveTo(296, 205);
        x.quadraticCurveTo(338, 222, 380, 205);
        x.stroke();
        nose(x);
        mouthDown(x);
      });
    case 'determined':
      return F((x) => {
        x.lineWidth = 17;
        x.beginPath();
        x.moveTo(135, 140);
        x.lineTo(222, 172);
        x.stroke();
        x.beginPath();
        x.moveTo(380, 140);
        x.lineTo(293, 172);
        x.stroke();
        eyeOpen(x, 178);
        eyeOpen(x, 338);
        nose(x, 88);
        x.lineWidth = 12;
        x.strokeRect(198, 378, 116, 44);
        x.beginPath();
        for (let i = 1; i < 4; i++) {
          x.moveTo(198 + i * 29, 378);
          x.lineTo(198 + i * 29, 422);
        }
        x.moveTo(198, 400);
        x.lineTo(314, 400);
        x.stroke();
      });
    case 'pain':
      return F((x) => {
        x.lineWidth = 15;
        x.beginPath();
        x.moveTo(140, 150);
        x.lineTo(218, 138);
        x.stroke();
        x.beginPath();
        x.moveTo(375, 150);
        x.lineTo(297, 138);
        x.stroke();
        x.lineWidth = 17;
        x.beginPath();
        x.moveTo(140, 188);
        x.lineTo(205, 208);
        x.lineTo(140, 228);
        x.stroke();
        x.beginPath();
        x.moveTo(375, 188);
        x.lineTo(310, 208);
        x.lineTo(375, 228);
        x.stroke();
        nose(x, 80);
        x.beginPath();
        x.ellipse(256, 402, 42, 30, 0, 0, Math.PI * 2);
        x.fill();
        x.fillStyle = '#fff4d6';
        x.fillRect(222, 378, 68, 14);
      });
    case 'stunned':
      return F((x) => {
        brows(x, 152, 4);
        spiral(x, 178, 205);
        spiral(x, 338, 205);
        nose(x, 82);
        x.lineWidth = 13;
        x.beginPath();
        x.moveTo(200, 402);
        for (let i = 0; i < 4; i++) x.quadraticCurveTo(214 + i * 28, 388 + (i % 2) * 26, 228 + i * 28, 402);
        x.stroke();
      });
    case 'fallen':
      return F((x) => {
        brows(x, 158, 8);
        xEye(x, 178, 205);
        xEye(x, 338, 205);
        nose(x, 82);
        x.beginPath();
        x.ellipse(256, 398, 30, 22, 0, 0, Math.PI * 2);
        x.fill();
        x.fillStyle = '#e26d7a';
        x.beginPath();
        x.ellipse(256, 420, 18, 12, 0, 0, Math.PI);
        x.fill();
      });
    case 'win':
      return F((x) => {
        brows(x, 150, -4);
        x.lineWidth = 16;
        x.beginPath();
        x.moveTo(138, 212);
        x.quadraticCurveTo(178, 182, 218, 212);
        x.stroke();
        x.beginPath();
        x.moveTo(298, 212);
        x.quadraticCurveTo(338, 182, 378, 212);
        x.stroke();
        nose(x, 88);
        x.lineWidth = 13;
        x.beginPath();
        x.moveTo(196, 380);
        x.quadraticCurveTo(256, 438, 316, 380);
        x.closePath();
        x.fillStyle = '#fff4d6';
        x.fill();
        x.stroke();
        x.beginPath();
        x.moveTo(212, 398);
        x.lineTo(300, 398);
        x.stroke();
      });
    default:
      return F((x) => {
        brows(x);
        eyeTired(x, 178);
        eyeTired(x, 338);
        nose(x);
        mouthDown(x);
      });
  }
}

function inspectorFace(expr: Expression): THREE.CanvasTexture {
  const F = (fn: (x: CanvasRenderingContext2D) => void) => faceCanvas((x) => { inspectorIdentity(x); fn(x); });
  if (expr === 'pain' || expr === 'stunned') {
    return F((x) => {
      x.lineWidth = 16;
      x.beginPath();
      x.moveTo(140, 186);
      x.lineTo(204, 206);
      x.lineTo(140, 226);
      x.stroke();
      x.beginPath();
      x.moveTo(374, 186);
      x.lineTo(310, 206);
      x.lineTo(374, 226);
      x.stroke();
      glasses(x, 10, 0.12);
      nose(x, 78);
      x.beginPath();
      x.ellipse(256, 400, 38, 26, 0, 0, Math.PI * 2);
      x.fill();
    });
  }
  if (expr === 'fallen') {
    return F((x) => {
      xEye(x, 178, 205);
      xEye(x, 338, 205);
      glasses(x, 16, -0.18);
      nose(x, 80);
      x.beginPath();
      x.ellipse(256, 398, 28, 20, 0, 0, Math.PI * 2);
      x.fill();
    });
  }
  if (expr === 'win') {
    return F((x) => {
      brows(x, 150, -4);
      x.lineWidth = 16;
      x.beginPath();
      x.moveTo(138, 212);
      x.quadraticCurveTo(178, 182, 218, 212);
      x.stroke();
      x.beginPath();
      x.moveTo(298, 212);
      x.quadraticCurveTo(338, 182, 378, 212);
      x.stroke();
      glasses(x);
      nose(x, 88);
      x.lineWidth = 13;
      x.beginPath();
      x.moveTo(196, 380);
      x.quadraticCurveTo(256, 438, 316, 380);
      x.closePath();
      x.fillStyle = '#fff4d6';
      x.fill();
      x.stroke();
    });
  }
  // normal / blink / determined: stern inspector
  return F((x) => {
    x.lineWidth = 16;
    x.beginPath();
    x.moveTo(132, 142);
    x.lineTo(222, 164);
    x.stroke();
    x.beginPath();
    x.moveTo(382, 142);
    x.lineTo(292, 164);
    x.stroke();
    if (expr === 'blink') {
      x.lineWidth = 14;
      x.beginPath();
      x.moveTo(140, 206);
      x.lineTo(216, 206);
      x.stroke();
      x.beginPath();
      x.moveTo(300, 206);
      x.lineTo(376, 206);
      x.stroke();
    } else {
      for (const cx of [178, 338]) {
        x.fillStyle = '#fff8e6';
        x.beginPath();
        x.moveTo(cx - 40, 206);
        x.quadraticCurveTo(cx, 186, cx + 40, 206);
        x.quadraticCurveTo(cx, 226, cx - 40, 206);
        x.fill();
        x.fillStyle = INKC;
        x.lineWidth = 13;
        x.beginPath();
        x.moveTo(cx - 40, 206);
        x.quadraticCurveTo(cx, 188, cx + 40, 206);
        x.stroke();
        x.beginPath();
        x.arc(cx, 208, 11, 0, Math.PI * 2);
        x.fill();
      }
    }
    glasses(x);
    nose(x, 88);
    x.lineWidth = 14;
    x.beginPath();
    if (expr === 'determined') {
      x.strokeRect(206, 382, 100, 36);
      x.moveTo(206, 400);
      x.lineTo(306, 400);
    } else {
      x.moveTo(212, 400);
      x.lineTo(300, 400);
    }
    x.stroke();
  });
}

function plainFace(expr: Expression): THREE.CanvasTexture {
  // Younger staffer: open eyes, softer brows; pain/stun/fall/win shared.
  if (expr === 'normal' || expr === 'blink') {
    return faceCanvas((x) => {
      brows(x, 148, -6);
      if (expr === 'blink') {
        x.lineWidth = 15;
        x.beginPath();
        x.moveTo(136, 205);
        x.quadraticCurveTo(178, 222, 220, 205);
        x.stroke();
        x.beginPath();
        x.moveTo(296, 205);
        x.quadraticCurveTo(338, 222, 380, 205);
        x.stroke();
      } else {
        eyeOpen(x, 178);
        eyeOpen(x, 338);
      }
      nose(x, 86);
      x.lineWidth = 14;
      x.beginPath();
      x.moveTo(212, 400);
      x.quadraticCurveTo(256, 416, 300, 400);
      x.stroke();
    });
  }
  return guardFace(expr);
}

const cache = new Map<string, THREE.CanvasTexture>();

export function faceTexture(kind: FaceKind, expr: Expression): THREE.CanvasTexture {
  const key = `${kind}:${expr}`;
  let tex = cache.get(key);
  if (!tex) {
    tex = kind === 'inspector' || kind === 'glasses' ? inspectorFace(expr) : kind === 'plain' ? plainFace(expr) : guardFace(expr);
    cache.set(key, tex);
  }
  return tex;
}

export function starTexture(): THREE.CanvasTexture {
  const key = 'star';
  let tex = cache.get(key);
  if (!tex) {
    tex = faceCanvas((x) => {
      x.fillStyle = '#e8b03e';
      x.strokeStyle = INKC;
      x.lineWidth = 16;
      x.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const r = i % 2 ? 60 : 140;
        const px = 256 + Math.cos(a) * r;
        const py = 256 + Math.sin(a) * r;
        if (i === 0) x.moveTo(px, py);
        else x.lineTo(px, py);
      }
      x.closePath();
      x.fill();
      x.stroke();
    }, false);
    cache.set(key, tex);
  }
  return tex;
}
