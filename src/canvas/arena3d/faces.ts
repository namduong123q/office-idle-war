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

export type FaceKind =
  | 'guard' | 'inspector' | 'plain' | 'glasses'
  | 'angry' | 'grandma' | 'cheer' | 'nerd' | 'sly' | 'witch'
  // Đợt 2 canonical faces (Chu 4/12 hard rule).
  | 'calm' | 'glam' | 'grin' | 'stern' | 'shadow' | 'coder'
  // Đợt 2 generic staff faces (heroes without canonical 2D art).
  | 'smile' | 'smart';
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
  x.beginPath();
  x.moveTo(cx - 40, 208);
  x.quadraticCurveTo(cx, 176, cx + 40, 208);
  x.quadraticCurveTo(cx, 232, cx - 40, 208);
  x.fillStyle = '#ffffff';
  x.fill();
  x.lineWidth = 11;
  x.strokeStyle = INKC;
  x.stroke();
  x.fillStyle = INKC;
  x.beginPath();
  x.arc(cx, 205, 11, 0, Math.PI * 2);
  x.fill();
  x.fillStyle = '#ffffff';
  x.beginPath();
  x.arc(cx + 4, 201, 3.5, 0, Math.PI * 2);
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
  x.moveTo(205, 382);
  x.quadraticCurveTo(256, 356, 307, 382);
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
        x.strokeRect(198, 356, 116, 44);
        x.beginPath();
        for (let i = 1; i < 4; i++) {
          x.moveTo(198 + i * 29, 356);
          x.lineTo(198 + i * 29, 400);
        }
        x.moveTo(198, 378);
        x.lineTo(314, 378);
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
        x.ellipse(256, 380, 42, 30, 0, 0, Math.PI * 2);
        x.fill();
        x.fillStyle = '#fff4d6';
        x.fillRect(222, 356, 68, 14);
      });
    case 'stunned':
      return F((x) => {
        brows(x, 152, 4);
        spiral(x, 178, 205);
        spiral(x, 338, 205);
        nose(x, 82);
        x.lineWidth = 13;
        x.beginPath();
        x.moveTo(200, 380);
        for (let i = 0; i < 4; i++) x.quadraticCurveTo(214 + i * 28, 366 + (i % 2) * 26, 228 + i * 28, 380);
        x.stroke();
      });
    case 'fallen':
      return F((x) => {
        brows(x, 158, 8);
        xEye(x, 178, 205);
        xEye(x, 338, 205);
        nose(x, 82);
        x.beginPath();
        x.ellipse(256, 376, 30, 22, 0, 0, Math.PI * 2);
        x.fill();
        x.fillStyle = '#e26d7a';
        x.beginPath();
        x.ellipse(256, 398, 18, 12, 0, 0, Math.PI);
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
        x.moveTo(196, 358);
        x.quadraticCurveTo(256, 416, 316, 358);
        x.closePath();
        x.fillStyle = '#fff4d6';
        x.fill();
        x.stroke();
        x.beginPath();
        x.moveTo(212, 376);
        x.lineTo(300, 376);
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
      x.ellipse(256, 378, 38, 26, 0, 0, Math.PI * 2);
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
      x.ellipse(256, 376, 28, 20, 0, 0, Math.PI * 2);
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
      x.moveTo(196, 358);
      x.quadraticCurveTo(256, 416, 316, 358);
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
      x.strokeRect(206, 360, 100, 36);
      x.moveTo(206, 378);
      x.lineTo(306, 378);
    } else {
      x.moveTo(212, 378);
      x.lineTo(300, 378);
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
      x.moveTo(212, 378);
      x.quadraticCurveTo(256, 394, 300, 378);
      x.stroke();
    });
  }
  return guardFace(expr);
}

// ---- Canonical faces for the đợt-1 skins (Chu 4/12 hard rule) ----
// Each kind keeps its identity marks (glasses, blush, freckles,
// long nose, smirk) under every expression.

function blush(x: CanvasRenderingContext2D, cy = 300): void {
  x.fillStyle = 'rgba(242,140,140,.55)';
  for (const cx of [150, 362]) {
    x.beginPath();
    x.ellipse(cx, cy, 34, 20, 0, 0, Math.PI * 2);
    x.fill();
  }
  x.fillStyle = INKC;
}
function openSmile(x: CanvasRenderingContext2D, w = 62, cy = 360): void {
  x.beginPath();
  x.moveTo(256 - w, cy);
  x.quadraticCurveTo(256, cy + w * 0.95, 256 + w, cy);
  x.quadraticCurveTo(256, cy + w * 0.28, 256 - w, cy);
  x.closePath();
  x.fillStyle = '#7c2430';
  x.fill();
  x.strokeStyle = INKC;
  x.lineWidth = 12;
  x.stroke();
  x.fillStyle = '#fff8e6';
  x.fillRect(256 - w * 0.72, cy + 2, w * 1.44, 14);
  x.fillStyle = '#e26d7a';
  x.beginPath();
  x.ellipse(256, cy + w * 0.52, w * 0.42, w * 0.2, 0, 0, Math.PI);
  x.fill();
  x.fillStyle = INKC;
}
function gritTeeth(x: CanvasRenderingContext2D, w = 56, cy = 358): void {
  x.lineWidth = 12;
  x.fillStyle = '#fff8e6';
  x.fillRect(256 - w, cy, w * 2, 40);
  x.strokeRect(256 - w, cy, w * 2, 40);
  x.beginPath();
  for (let i = 1; i < 4; i++) {
    x.moveTo(256 - w + i * (w / 2), cy);
    x.lineTo(256 - w + i * (w / 2), cy + 40);
  }
  x.moveTo(256 - w, cy + 20);
  x.lineTo(256 + w, cy + 20);
  x.stroke();
}
function squeezedEyes(x: CanvasRenderingContext2D): void {
  x.lineWidth = 16;
  x.beginPath();
  x.moveTo(138, 188);
  x.lineTo(204, 208);
  x.lineTo(138, 228);
  x.stroke();
  x.beginPath();
  x.moveTo(374, 188);
  x.lineTo(308, 208);
  x.lineTo(374, 228);
  x.stroke();
}
function happyArcs(x: CanvasRenderingContext2D, cy = 210): void {
  x.lineWidth = 16;
  x.beginPath();
  x.moveTo(136, cy);
  x.quadraticCurveTo(178, cy - 30, 220, cy);
  x.stroke();
  x.beginPath();
  x.moveTo(292, cy);
  x.quadraticCurveTo(334, cy - 30, 376, cy);
  x.stroke();
}
function wavyMouth(x: CanvasRenderingContext2D, cy = 380): void {
  x.lineWidth = 13;
  x.beginPath();
  x.moveTo(200, cy);
  for (let i = 0; i < 4; i++) x.quadraticCurveTo(214 + i * 28, cy - 14 + (i % 2) * 26, 228 + i * 28, cy);
  x.stroke();
}
function fallenMouth(x: CanvasRenderingContext2D): void {
  x.beginPath();
  x.ellipse(256, 376, 30, 22, 0, 0, Math.PI * 2);
  x.fillStyle = INKC;
  x.fill();
  x.fillStyle = '#e26d7a';
  x.beginPath();
  x.ellipse(256, 398, 18, 12, 0, 0, Math.PI);
  x.fill();
  x.fillStyle = INKC;
}
function painMouth(x: CanvasRenderingContext2D): void {
  x.beginPath();
  x.ellipse(256, 380, 40, 28, 0, 0, Math.PI * 2);
  x.fillStyle = INKC;
  x.fill();
  x.fillStyle = '#fff4d6';
  x.fillRect(224, 358, 64, 13);
  x.fillStyle = INKC;
}

// iron-gate (Cổng Thép): glaring eyes under heavy angled brows,
// wide downturned frown, nose wrinkles — the door guard's scowl.
function angryFace(expr: Expression): THREE.CanvasTexture {
  const F = (fn: (x: CanvasRenderingContext2D) => void) => faceCanvas(fn);
  const scowlBrows = (x: CanvasRenderingContext2D, steep = 0) => {
    x.lineWidth = 24;
    x.beginPath();
    x.moveTo(124, 200 - steep);
    x.lineTo(226, 228 + steep);
    x.stroke();
    x.beginPath();
    x.moveTo(388, 200 - steep);
    x.lineTo(286, 228 + steep);
    x.stroke();
    // Glare creases between the brows.
    x.lineWidth = 10;
    x.beginPath();
    x.moveTo(244, 216);
    x.lineTo(248, 240);
    x.stroke();
    x.beginPath();
    x.moveTo(268, 216);
    x.lineTo(264, 240);
    x.stroke();
  };
  const glareEyes = (x: CanvasRenderingContext2D) => {
    for (const cx of [178, 338]) {
      x.fillStyle = '#fff8e6';
      x.beginPath();
      x.moveTo(cx - 44, 228);
      x.quadraticCurveTo(cx, 194, cx + 44, 228);
      x.quadraticCurveTo(cx, 258, cx - 44, 228);
      x.fill();
      x.fillStyle = INKC;
      x.lineWidth = 14;
      x.beginPath();
      x.moveTo(cx - 44, 228);
      x.quadraticCurveTo(cx, 196, cx + 44, 228);
      x.stroke();
      x.beginPath();
      x.arc(cx, 232, 11, 0, Math.PI * 2);
      x.fill();
      x.lineWidth = 8;
      x.beginPath();
      x.moveTo(cx - 34, 238);
      x.quadraticCurveTo(cx, 250, cx + 34, 238);
      x.stroke();
    }
  };
  const wideNose = (x: CanvasRenderingContext2D) => {
    x.lineWidth = 14;
    x.beginPath();
    x.moveTo(256, 254);
    x.lineTo(252, 302);
    x.quadraticCurveTo(256, 318, 270, 314);
    x.stroke();
    x.lineWidth = 9;
    x.beginPath();
    x.moveTo(226, 300);
    x.quadraticCurveTo(216, 318, 228, 330);
    x.stroke();
    x.beginPath();
    x.moveTo(286, 300);
    x.quadraticCurveTo(296, 318, 284, 330);
    x.stroke();
  };
  const frown = (x: CanvasRenderingContext2D) => {
    x.lineWidth = 18;
    x.beginPath();
    x.moveTo(164, 356);
    x.quadraticCurveTo(256, 320, 348, 356);
    x.stroke();
    x.lineWidth = 9;
    x.beginPath();
    x.moveTo(222, 386);
    x.quadraticCurveTo(256, 376, 290, 386);
    x.stroke();
  };
  switch (expr) {
    case 'blink':
      return F((x) => { scowlBrows(x); x.lineWidth = 15; x.beginPath(); x.moveTo(136, 208); x.lineTo(220, 208); x.stroke(); x.beginPath(); x.moveTo(296, 208); x.lineTo(380, 208); x.stroke(); wideNose(x); frown(x); });
    case 'determined':
      return F((x) => { scowlBrows(x, 8); glareEyes(x); wideNose(x); gritTeeth(x, 58, 356); });
    case 'pain':
      return F((x) => { scowlBrows(x, -6); squeezedEyes(x); wideNose(x); painMouth(x); });
    case 'stunned':
      return F((x) => { brows(x, 150, 4); spiral(x, 178, 205); spiral(x, 338, 205); wideNose(x); wavyMouth(x); });
    case 'fallen':
      return F((x) => { brows(x, 156, 8); xEye(x, 178, 205); xEye(x, 338, 205); wideNose(x); fallenMouth(x); });
    case 'win':
      return F((x) => { brows(x, 148, -4); happyArcs(x); wideNose(x); gritTeeth(x, 52, 356); });
    default:
      return F((x) => { scowlBrows(x); glareEyes(x); wideNose(x); frown(x); });
  }
}

// warm-heart (Ấm Lòng): closed happy eyes, round pink nose, rosy
// cheeks, big open smile — the kind receptionist grandma.
function grandmaFace(expr: Expression): THREE.CanvasTexture {
  const F = (fn: (x: CanvasRenderingContext2D) => void) => faceCanvas((x) => { blush(x, 302); fn(x); });
  const softBrows = (x: CanvasRenderingContext2D) => {
    x.lineWidth = 11;
    x.beginPath();
    x.moveTo(142, 158);
    x.quadraticCurveTo(178, 144, 214, 158);
    x.stroke();
    x.beginPath();
    x.moveTo(298, 158);
    x.quadraticCurveTo(334, 144, 370, 158);
    x.stroke();
  };
  const roundNose = (x: CanvasRenderingContext2D) => {
    x.fillStyle = '#f0a08e';
    x.beginPath();
    x.ellipse(256, 292, 17, 14, 0, 0, Math.PI * 2);
    x.fill();
    x.strokeStyle = INKC;
    x.lineWidth = 8;
    x.stroke();
    x.fillStyle = INKC;
  };
  switch (expr) {
    case 'determined':
      return F((x) => { softBrows(x); eyeOpen(x, 178); eyeOpen(x, 338); roundNose(x); openSmile(x, 56); });
    case 'pain':
      return F((x) => { softBrows(x); squeezedEyes(x); roundNose(x); painMouth(x); });
    case 'stunned':
      return F((x) => { softBrows(x); spiral(x, 178, 205); spiral(x, 338, 205); roundNose(x); wavyMouth(x); });
    case 'fallen':
      return F((x) => { softBrows(x); xEye(x, 178, 205); xEye(x, 338, 205); roundNose(x); fallenMouth(x); });
    case 'win':
      return F((x) => { softBrows(x); happyArcs(x); roundNose(x); openSmile(x, 70, 356); });
    default: // normal + blink: canonical closed-eye smile
      return F((x) => { softBrows(x); happyArcs(x); roundNose(x); openSmile(x, 62); });
  }
}

// team-spirit (Lửa Đội): big lashed eyes, freckles, wide grin.
function cheerFace(expr: Expression): THREE.CanvasTexture {
  const freckles = (x: CanvasRenderingContext2D) => {
    x.fillStyle = '#b4703e';
    const pts: [number, number][] = [[150, 268], [168, 280], [186, 270], [204, 282], [308, 282], [326, 270], [344, 280], [362, 268], [240, 286], [272, 286]];
    for (const [px, py] of pts) {
      x.beginPath();
      x.arc(px, py, 4.5, 0, Math.PI * 2);
      x.fill();
    }
    x.fillStyle = INKC;
  };
  const F = (fn: (x: CanvasRenderingContext2D) => void) => faceCanvas((x) => { blush(x, 300); freckles(x); fn(x); });
  const softBrows = (x: CanvasRenderingContext2D, tilt = 0) => {
    x.lineWidth = 12;
    x.beginPath();
    x.moveTo(140, 156 + tilt);
    x.quadraticCurveTo(178, 142, 216, 156 - tilt);
    x.stroke();
    x.beginPath();
    x.moveTo(296, 156 - tilt);
    x.quadraticCurveTo(334, 142, 372, 156 + tilt);
    x.stroke();
  };
  const bigEyes = (x: CanvasRenderingContext2D) => {
    for (const cx of [178, 338]) {
      x.fillStyle = '#fff8e6';
      x.beginPath();
      x.ellipse(cx, 208, 40, 34, 0, 0, Math.PI * 2);
      x.fill();
      x.strokeStyle = INKC;
      x.lineWidth = 11;
      x.stroke();
      x.fillStyle = '#4a2c14';
      x.beginPath();
      x.arc(cx, 212, 20, 0, Math.PI * 2);
      x.fill();
      x.fillStyle = '#fff8e6';
      x.beginPath();
      x.arc(cx - 6, 204, 5, 0, Math.PI * 2);
      x.fill();
      x.fillStyle = INKC;
      // Lashes on the outer corners.
      const dir = cx < 256 ? -1 : 1;
      x.lineWidth = 9;
      for (let i = 0; i < 3; i++) {
        x.beginPath();
        x.moveTo(cx + dir * (30 + i * 4), 188 - i * 3);
        x.lineTo(cx + dir * (44 + i * 5), 178 - i * 5);
        x.stroke();
      }
    }
  };
  const smallNose = (x: CanvasRenderingContext2D) => {
    x.lineWidth = 11;
    x.beginPath();
    x.moveTo(258, 240);
    x.quadraticCurveTo(248, 282, 264, 292);
    x.stroke();
  };
  switch (expr) {
    case 'blink':
      return F((x) => { softBrows(x); happyArcs(x); smallNose(x); openSmile(x, 58); });
    case 'determined':
      return F((x) => { softBrows(x, 8); bigEyes(x); smallNose(x); gritTeeth(x, 54, 358); });
    case 'pain':
      return F((x) => { softBrows(x, -4); squeezedEyes(x); smallNose(x); painMouth(x); });
    case 'stunned':
      return F((x) => { softBrows(x); spiral(x, 178, 208); spiral(x, 338, 208); smallNose(x); wavyMouth(x); });
    case 'fallen':
      return F((x) => { softBrows(x); xEye(x, 178, 208); xEye(x, 338, 208); smallNose(x); fallenMouth(x); });
    case 'win':
      return F((x) => { softBrows(x); happyArcs(x); smallNose(x); openSmile(x, 68, 356); });
    default:
      return F((x) => { softBrows(x); bigEyes(x); smallNose(x); openSmile(x, 62); });
  }
}

// stamp-master (Thần Dấu): huge round glasses with tiny pupils,
// toothy grin, sweat drop — the stamp-obsessed clerk.
function nerdFace(expr: Expression): THREE.CanvasTexture {
  const roundGlasses = (x: CanvasRenderingContext2D, dy = 0, rot = 0) => {
    x.save();
    x.translate(256, 212 + dy);
    x.rotate(rot);
    x.translate(-256, -212);
    for (const cx of [176, 336]) {
      x.fillStyle = '#fff8e6';
      x.beginPath();
      x.arc(cx, 212, 64, 0, Math.PI * 2);
      x.fill();
      x.strokeStyle = INKC;
      x.lineWidth = 16;
      x.stroke();
    }
    x.beginPath();
    x.moveTo(240, 204);
    x.lineTo(272, 204);
    x.stroke();
    x.restore();
  };
  const pupils = (x: CanvasRenderingContext2D, r = 8, dy = 6) => {
    for (const cx of [176, 336]) {
      x.beginPath();
      x.arc(cx, 212 + dy, r, 0, Math.PI * 2);
      x.fill();
    }
  };
  const sweat = (x: CanvasRenderingContext2D) => {
    x.fillStyle = '#7dd3fc';
    x.strokeStyle = INKC;
    x.lineWidth = 6;
    x.beginPath();
    x.moveTo(256, 96);
    x.quadraticCurveTo(272, 122, 256, 134);
    x.quadraticCurveTo(240, 122, 256, 96);
    x.fill();
    x.stroke();
    x.fillStyle = INKC;
  };
  const toothyGrin = (x: CanvasRenderingContext2D, w = 66) => {
    const cy = 352;
    x.beginPath();
    x.moveTo(256 - w, cy);
    x.quadraticCurveTo(256, cy + w * 0.9, 256 + w, cy);
    x.quadraticCurveTo(256, cy + w * 0.3, 256 - w, cy);
    x.closePath();
    x.fillStyle = '#fff8e6';
    x.fill();
    x.strokeStyle = INKC;
    x.lineWidth = 12;
    x.stroke();
    x.beginPath();
    x.moveTo(256 - w * 0.4, cy + 12);
    x.lineTo(256 - w * 0.4, cy + 32);
    x.moveTo(256 + w * 0.15, cy + 16);
    x.lineTo(256 + w * 0.15, cy + 36);
    x.moveTo(256 - w * 0.75, cy + 16);
    x.quadraticCurveTo(256, cy + 28, 256 + w * 0.75, cy + 16);
    x.stroke();
    x.fillStyle = INKC;
  };
  const smallNose = (x: CanvasRenderingContext2D) => {
    x.lineWidth = 12;
    x.beginPath();
    x.moveTo(256, 272);
    x.quadraticCurveTo(246, 302, 262, 310);
    x.stroke();
  };
  const F = (fn: (x: CanvasRenderingContext2D) => void) => faceCanvas((x) => { sweat(x); fn(x); });
  switch (expr) {
    case 'blink':
      return F((x) => { roundGlasses(x); x.lineWidth = 12; x.beginPath(); x.moveTo(150, 212); x.lineTo(202, 212); x.stroke(); x.beginPath(); x.moveTo(310, 212); x.lineTo(362, 212); x.stroke(); smallNose(x); toothyGrin(x); });
    case 'determined':
      return F((x) => { roundGlasses(x); pupils(x, 7, 2); smallNose(x); toothyGrin(x, 74); });
    case 'pain':
      return F((x) => { roundGlasses(x, 8, 0.1); squeezedEyes(x); smallNose(x); painMouth(x); });
    case 'stunned':
      return F((x) => { roundGlasses(x, 4, -0.06); spiral(x, 176, 212); spiral(x, 336, 212); smallNose(x); wavyMouth(x); });
    case 'fallen':
      return F((x) => { roundGlasses(x, 12, -0.16); xEye(x, 176, 212); xEye(x, 336, 212); smallNose(x); fallenMouth(x); });
    case 'win':
      return F((x) => { roundGlasses(x); happyArcs(x, 216); smallNose(x); toothyGrin(x, 78); });
    default:
      return F((x) => { roundGlasses(x); pupils(x); smallNose(x); toothyGrin(x); });
  }
}

// deal-closer (Thánh Chốt Đơn): half-lidded side-glance eyes, one
// raised brow, asymmetric smirk — the golden-gloved salesman.
function slyFace(expr: Expression): THREE.CanvasTexture {
  const F = (fn: (x: CanvasRenderingContext2D) => void) => faceCanvas(fn);
  const slyBrows = (x: CanvasRenderingContext2D, angry = 0) => {
    x.lineWidth = 15;
    x.beginPath();
    x.moveTo(138, 150 + angry);
    x.lineTo(218, 138 + angry * 2);
    x.stroke();
    x.beginPath();
    x.moveTo(296, 152 - angry);
    x.lineTo(376, 146 + angry);
    x.stroke();
  };
  const sideEyes = (x: CanvasRenderingContext2D, glance = 12) => {
    for (const cx of [178, 338]) {
      x.fillStyle = '#fff8e6';
      x.beginPath();
      x.moveTo(cx - 42, 208);
      x.quadraticCurveTo(cx, 186, cx + 42, 208);
      x.quadraticCurveTo(cx, 230, cx - 42, 208);
      x.fill();
      x.fillStyle = INKC;
      x.lineWidth = 14;
      x.beginPath();
      x.moveTo(cx - 42, 206);
      x.quadraticCurveTo(cx, 184, cx + 42, 206);
      x.stroke();
      x.beginPath();
      x.arc(cx + glance, 210, 10, 0, Math.PI * 2);
      x.fill();
    }
  };
  const straightNose = (x: CanvasRenderingContext2D) => {
    x.lineWidth = 13;
    x.beginPath();
    x.moveTo(258, 232);
    x.lineTo(250, 302);
    x.quadraticCurveTo(252, 318, 270, 314);
    x.stroke();
  };
  const smirk = (x: CanvasRenderingContext2D) => {
    x.lineWidth = 14;
    x.beginPath();
    x.moveTo(196, 372);
    x.quadraticCurveTo(268, 390, 322, 358);
    x.stroke();
    x.lineWidth = 9;
    x.beginPath();
    x.moveTo(322, 358);
    x.quadraticCurveTo(332, 352, 330, 340);
    x.stroke();
    x.beginPath();
    x.moveTo(306, 316);
    x.quadraticCurveTo(322, 340, 318, 356);
    x.stroke();
  };
  switch (expr) {
    case 'blink':
      return F((x) => { slyBrows(x); x.lineWidth = 14; x.beginPath(); x.moveTo(138, 208); x.lineTo(218, 208); x.stroke(); x.beginPath(); x.moveTo(298, 208); x.lineTo(378, 208); x.stroke(); straightNose(x); smirk(x); });
    case 'determined':
      return F((x) => { slyBrows(x, 10); sideEyes(x, 0); straightNose(x); gritTeeth(x, 52, 358); });
    case 'pain':
      return F((x) => { slyBrows(x, -4); squeezedEyes(x); straightNose(x); painMouth(x); });
    case 'stunned':
      return F((x) => { brows(x, 150, 4); spiral(x, 178, 205); spiral(x, 338, 205); straightNose(x); wavyMouth(x); });
    case 'fallen':
      return F((x) => { brows(x, 156, 8); xEye(x, 178, 205); xEye(x, 338, 205); straightNose(x); fallenMouth(x); });
    case 'win':
      return F((x) => { slyBrows(x); happyArcs(x); straightNose(x); openSmile(x, 58, 358); });
    default:
      return F((x) => { slyBrows(x); sideEyes(x); straightNose(x); smirk(x); });
  }
}

// ledger-witch (Bà Chúa Sổ Sách): half-moon glasses worn low,
// down-glancing eyes, sly smile; the long nose is 3D geometry
// (noseCone prop), the texture only hints the nostril.
function witchFace(expr: Expression): THREE.CanvasTexture {
  const halfGlasses = (x: CanvasRenderingContext2D, dy = 0, rot = 0) => {
    x.save();
    x.translate(256, 240 + dy);
    x.rotate(rot);
    x.translate(-256, -240);
    x.lineWidth = 11;
    for (const cx of [182, 330]) {
      x.beginPath();
      x.moveTo(cx - 52, 240);
      x.lineTo(cx + 52, 240);
      x.stroke();
      x.beginPath();
      x.arc(cx, 240, 52, 0, Math.PI);
      x.stroke();
    }
    x.beginPath();
    x.moveTo(234, 238);
    x.lineTo(278, 238);
    x.stroke();
    x.restore();
  };
  const downEyes = (x: CanvasRenderingContext2D) => {
    for (const cx of [182, 330]) {
      x.fillStyle = '#fff8e6';
      x.beginPath();
      x.moveTo(cx - 38, 218);
      x.quadraticCurveTo(cx, 198, cx + 38, 218);
      x.quadraticCurveTo(cx, 238, cx - 38, 218);
      x.fill();
      x.fillStyle = INKC;
      x.lineWidth = 12;
      x.beginPath();
      x.moveTo(cx - 38, 216);
      x.quadraticCurveTo(cx, 196, cx + 38, 216);
      x.stroke();
      x.beginPath();
      x.arc(cx + 8, 226, 9, 0, Math.PI * 2);
      x.fill();
    }
  };
  const archBrows = (x: CanvasRenderingContext2D, angry = 0) => {
    x.lineWidth = 12;
    x.beginPath();
    x.moveTo(140, 168 + angry);
    x.quadraticCurveTo(182, 148, 224, 162 + angry * 2);
    x.stroke();
    x.beginPath();
    x.moveTo(290, 160 + angry * 2);
    x.quadraticCurveTo(330, 146, 372, 166 + angry);
    x.stroke();
  };
  const nostril = (x: CanvasRenderingContext2D) => {
    x.lineWidth = 9;
    x.beginPath();
    x.moveTo(244, 330);
    x.quadraticCurveTo(256, 340, 270, 332);
    x.stroke();
  };
  const slySmile = (x: CanvasRenderingContext2D) => {
    x.lineWidth = 12;
    x.beginPath();
    x.moveTo(204, 370);
    x.quadraticCurveTo(262, 388, 314, 364);
    x.stroke();
    x.fillStyle = 'rgba(190,110,140,.6)';
    x.beginPath();
    x.ellipse(262, 378, 34, 9, 0.06, 0, Math.PI);
    x.fill();
    x.fillStyle = INKC;
  };
  const F = (fn: (x: CanvasRenderingContext2D) => void) => faceCanvas(fn);
  switch (expr) {
    case 'blink':
      return F((x) => { archBrows(x); x.lineWidth = 12; x.beginPath(); x.moveTo(146, 218); x.lineTo(218, 218); x.stroke(); x.beginPath(); x.moveTo(294, 218); x.lineTo(366, 218); x.stroke(); halfGlasses(x); nostril(x); slySmile(x); });
    case 'determined':
      return F((x) => { archBrows(x, 10); downEyes(x); halfGlasses(x); nostril(x); gritTeeth(x, 46, 360); });
    case 'pain':
      return F((x) => { archBrows(x, -4); squeezedEyes(x); halfGlasses(x, 10, 0.1); nostril(x); painMouth(x); });
    case 'stunned':
      return F((x) => { archBrows(x); spiral(x, 182, 214); spiral(x, 330, 214); halfGlasses(x, 6, -0.08); nostril(x); wavyMouth(x); });
    case 'fallen':
      return F((x) => { archBrows(x); xEye(x, 182, 214); xEye(x, 330, 214); halfGlasses(x, 14, -0.18); nostril(x); fallenMouth(x); });
    case 'win':
      return F((x) => { archBrows(x); happyArcs(x, 214); halfGlasses(x); nostril(x); openSmile(x, 52, 360); });
    default:
      return F((x) => { archBrows(x); downEyes(x); halfGlasses(x); nostril(x); slySmile(x); });
  }
}

// ---- Canonical faces for the đợt-2 skins (Chu 4/12 hard rule) ----
// Identity marks stay under every expression: strategist's calm
// rect-glasses, viral queen's glam eyeshadow + lashes, telesales'
// toothy grin + stubble, chief guard's heavy scowl, shadow
// executive's drawn shades + half-shadow, code wizard's huge round
// glasses + beard stubble.

function stubble(x: CanvasRenderingContext2D, seed0: number, n = 40, y0 = 396, y1 = 452): void {
  x.fillStyle = 'rgba(23,16,26,.75)';
  let seed = seed0;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < n; i++) {
    const px = 176 + rnd() * 160;
    const py = y0 + rnd() * (y1 - y0);
    x.beginPath();
    x.arc(px, py, 2.4, 0, Math.PI * 2);
    x.fill();
  }
  x.fillStyle = INKC;
}
function blinkLines(x: CanvasRenderingContext2D): void {
  x.lineWidth = 15;
  x.beginPath();
  x.moveTo(136, 205);
  x.quadraticCurveTo(178, 222, 220, 205);
  x.stroke();
  x.beginPath();
  x.moveTo(296, 205);
  x.quadraticCurveTo(338, 222, 380, 205);
  x.stroke();
}
function lashes(x: CanvasRenderingContext2D, cx: number): void {
  x.lineWidth = 9;
  for (const [dx, dy] of [[-38, -14], [-24, -22], [24, -22], [38, -14]] as const) {
    x.beginPath();
    x.moveTo(cx + dx, 196 + dy * 0.3);
    x.lineTo(cx + dx * 1.18, 182 + dy * 0.3);
    x.stroke();
  }
}

// strategist (Quân Sư): rectangular black glasses, calm half-lidded
// eyes glancing aside, straight long nose, thin knowing smile.
function calmFace(expr: Expression): THREE.CanvasTexture {
  const F = (fn: (x: CanvasRenderingContext2D) => void) => faceCanvas(fn);
  const calmBrows = (x: CanvasRenderingContext2D) => {
    x.lineWidth = 15;
    x.beginPath();
    x.moveTo(138, 152);
    x.lineTo(216, 146);
    x.stroke();
    x.beginPath();
    x.moveTo(300, 146);
    x.lineTo(378, 152);
    x.stroke();
  };
  const calmEyes = (x: CanvasRenderingContext2D) => {
    for (const cx of [178, 338]) {
      x.fillStyle = '#fff8e6';
      x.beginPath();
      x.moveTo(cx - 40, 208);
      x.quadraticCurveTo(cx, 190, cx + 40, 208);
      x.quadraticCurveTo(cx, 224, cx - 40, 208);
      x.fill();
      x.fillStyle = INKC;
      x.lineWidth = 12;
      x.beginPath();
      x.moveTo(cx - 40, 208);
      x.quadraticCurveTo(cx, 192, cx + 40, 208);
      x.stroke();
      x.beginPath();
      x.arc(cx + 5, 210, 9, 0, Math.PI * 2);
      x.fill();
    }
  };
  const thinSmile = (x: CanvasRenderingContext2D) => {
    x.lineWidth = 12;
    x.beginPath();
    x.moveTo(212, 372);
    x.quadraticCurveTo(256, 388, 302, 370);
    x.stroke();
    x.lineWidth = 7;
    x.beginPath();
    x.moveTo(228, 398);
    x.quadraticCurveTo(256, 406, 284, 398);
    x.stroke();
  };
  const noseL = (x: CanvasRenderingContext2D) => {
    x.lineWidth = 12;
    x.beginPath();
    x.moveTo(256, 234);
    x.lineTo(251, 302);
    x.quadraticCurveTo(257, 314, 270, 309);
    x.stroke();
  };
  switch (expr) {
    case 'blink':
      return F((x) => { calmBrows(x); blinkLines(x); glasses(x); noseL(x); thinSmile(x); });
    case 'determined':
      return F((x) => { x.lineWidth = 16; x.beginPath(); x.moveTo(136, 146); x.lineTo(220, 168); x.stroke(); x.beginPath(); x.moveTo(380, 146); x.lineTo(296, 168); x.stroke(); calmEyes(x); glasses(x); noseL(x); gritTeeth(x, 48, 362); });
    case 'pain':
      return F((x) => { squeezedEyes(x); glasses(x, 8, 0.1); noseL(x); painMouth(x); });
    case 'stunned':
      return F((x) => { calmBrows(x); spiral(x, 178, 205); spiral(x, 338, 205); glasses(x, 12, -0.14); noseL(x); wavyMouth(x); });
    case 'fallen':
      return F((x) => { xEye(x, 178, 205); xEye(x, 338, 205); glasses(x, 18, 0.2); noseL(x); fallenMouth(x); });
    case 'win':
      return F((x) => { calmBrows(x); happyArcs(x, 210); glasses(x); noseL(x); openSmile(x, 52, 362); });
    default:
      return F((x) => { calmBrows(x); calmEyes(x); glasses(x); noseL(x); thinSmile(x); });
  }
}

// viral-queen (Nữ Hoàng Viral): purple eyeshadow, long lashes,
// big brown eyes, pink lips, confident open smile.
function glamFace(expr: Expression): THREE.CanvasTexture {
  const F = (fn: (x: CanvasRenderingContext2D) => void) => faceCanvas(fn);
  const archBrows = (x: CanvasRenderingContext2D) => {
    x.lineWidth = 13;
    x.beginPath();
    x.moveTo(132, 166);
    x.quadraticCurveTo(178, 140, 222, 162);
    x.stroke();
    x.beginPath();
    x.moveTo(294, 162);
    x.quadraticCurveTo(338, 140, 384, 166);
    x.stroke();
  };
  const glamEyes = (x: CanvasRenderingContext2D) => {
    for (const cx of [178, 338]) {
      x.fillStyle = 'rgba(168,85,247,.5)';
      x.beginPath();
      x.ellipse(cx, 186, 44, 22, 0, Math.PI, Math.PI * 2);
      x.fill();
      x.fillStyle = '#fff8e6';
      x.beginPath();
      x.moveTo(cx - 42, 210);
      x.quadraticCurveTo(cx, 180, cx + 42, 210);
      x.quadraticCurveTo(cx, 234, cx - 42, 210);
      x.fill();
      x.fillStyle = '#5b3418';
      x.beginPath();
      x.arc(cx, 208, 15, 0, Math.PI * 2);
      x.fill();
      x.fillStyle = INKC;
      x.beginPath();
      x.arc(cx, 208, 8, 0, Math.PI * 2);
      x.fill();
      x.fillStyle = '#fff';
      x.beginPath();
      x.arc(cx + 5, 202, 4, 0, Math.PI * 2);
      x.fill();
      x.fillStyle = INKC;
      x.lineWidth = 13;
      x.beginPath();
      x.moveTo(cx - 42, 210);
      x.quadraticCurveTo(cx, 182, cx + 42, 210);
      x.stroke();
      lashes(x, cx);
    }
  };
  const smallNose = (x: CanvasRenderingContext2D) => {
    x.lineWidth = 11;
    x.beginPath();
    x.moveTo(256, 246);
    x.lineTo(253, 292);
    x.quadraticCurveTo(259, 302, 269, 297);
    x.stroke();
  };
  const pinkSmile = (x: CanvasRenderingContext2D) => {
    x.beginPath();
    x.moveTo(198, 358);
    x.quadraticCurveTo(256, 420, 314, 358);
    x.quadraticCurveTo(256, 384, 198, 358);
    x.closePath();
    x.fillStyle = '#c73e7d';
    x.fill();
    x.strokeStyle = INKC;
    x.lineWidth = 11;
    x.stroke();
    x.fillStyle = '#fff8e6';
    x.fillRect(216, 362, 80, 15);
    x.fillStyle = INKC;
  };
  switch (expr) {
    case 'blink':
      return F((x) => { archBrows(x); blinkLines(x); lashes(x, 178); lashes(x, 338); smallNose(x); pinkSmile(x); blush(x); });
    case 'determined':
      return F((x) => { x.lineWidth = 15; x.beginPath(); x.moveTo(134, 150); x.lineTo(220, 170); x.stroke(); x.beginPath(); x.moveTo(382, 150); x.lineTo(296, 170); x.stroke(); glamEyes(x); smallNose(x); gritTeeth(x, 50, 362); });
    case 'pain':
      return F((x) => { squeezedEyes(x); smallNose(x); painMouth(x); });
    case 'stunned':
      return F((x) => { archBrows(x); spiral(x, 178, 205); spiral(x, 338, 205); smallNose(x); wavyMouth(x); });
    case 'fallen':
      return F((x) => { xEye(x, 178, 205); xEye(x, 338, 205); smallNose(x); fallenMouth(x); });
    case 'win':
      return F((x) => { archBrows(x); happyArcs(x, 210); lashes(x, 178); lashes(x, 338); smallNose(x); pinkSmile(x); blush(x); });
    default:
      return F((x) => { archBrows(x); glamEyes(x); smallNose(x); pinkSmile(x); blush(x); });
  }
}

// telesales (Nhân Viên Gọi Điện): thick brows, huge round eyes,
// wide toothy grin, jaw stubble.
function grinFace(expr: Expression): THREE.CanvasTexture {
  const F = (fn: (x: CanvasRenderingContext2D) => void) => faceCanvas((x) => { fn(x); stubble(x, 31, 34, 424, 458); });
  const thickBrows = (x: CanvasRenderingContext2D) => {
    x.lineWidth = 22;
    x.beginPath();
    x.moveTo(134, 158);
    x.lineTo(218, 150);
    x.stroke();
    x.beginPath();
    x.moveTo(298, 150);
    x.lineTo(382, 158);
    x.stroke();
  };
  const roundEyes = (x: CanvasRenderingContext2D) => {
    for (const cx of [178, 338]) {
      x.fillStyle = '#fff8e6';
      x.beginPath();
      x.ellipse(cx, 208, 38, 34, 0, 0, Math.PI * 2);
      x.fill();
      x.strokeStyle = INKC;
      x.lineWidth = 12;
      x.stroke();
      x.fillStyle = INKC;
      x.beginPath();
      x.arc(cx, 210, 13, 0, Math.PI * 2);
      x.fill();
      x.fillStyle = '#fff';
      x.beginPath();
      x.arc(cx + 5, 204, 4.5, 0, Math.PI * 2);
      x.fill();
      x.fillStyle = INKC;
    }
  };
  const grin = (x: CanvasRenderingContext2D) => {
    x.beginPath();
    x.moveTo(188, 336);
    x.quadraticCurveTo(256, 428, 324, 336);
    x.quadraticCurveTo(256, 374, 188, 336);
    x.closePath();
    x.fillStyle = '#fff8e6';
    x.fill();
    x.strokeStyle = INKC;
    x.lineWidth = 12;
    x.stroke();
    x.beginPath();
    x.moveTo(200, 364);
    x.quadraticCurveTo(256, 386, 312, 364);
    x.stroke();
    x.lineWidth = 8;
    x.beginPath();
    x.moveTo(256, 352);
    x.lineTo(256, 382);
    x.stroke();
  };
  switch (expr) {
    case 'blink':
      return F((x) => { thickBrows(x); blinkLines(x); nose(x, 80); grin(x); });
    case 'determined':
      return F((x) => { x.lineWidth = 20; x.beginPath(); x.moveTo(134, 146); x.lineTo(220, 168); x.stroke(); x.beginPath(); x.moveTo(382, 146); x.lineTo(296, 168); x.stroke(); roundEyes(x); nose(x, 80); gritTeeth(x, 56, 358); });
    case 'pain':
      return F((x) => { squeezedEyes(x); nose(x, 78); painMouth(x); });
    case 'stunned':
      return F((x) => { thickBrows(x); spiral(x, 178, 205); spiral(x, 338, 205); nose(x, 80); wavyMouth(x); });
    case 'fallen':
      return F((x) => { xEye(x, 178, 205); xEye(x, 338, 205); nose(x, 80); fallenMouth(x); });
    case 'win':
      return F((x) => { thickBrows(x); happyArcs(x, 210); nose(x, 80); grin(x); });
    default:
      return F((x) => { thickBrows(x); roundEyes(x); nose(x, 80); grin(x); });
  }
}

// chief-guard (Trưởng Vệ Sĩ): bald heavy scowl — thick slanted
// brows, narrow glare, wide nose, flat downturned mouth, jowls.
function sternFace(expr: Expression): THREE.CanvasTexture {
  const F = (fn: (x: CanvasRenderingContext2D) => void) => faceCanvas(fn);
  const heavyBrows = (x: CanvasRenderingContext2D, steep = 0) => {
    x.lineWidth = 26;
    x.beginPath();
    x.moveTo(120, 186 - steep);
    x.lineTo(228, 220 + steep);
    x.stroke();
    x.beginPath();
    x.moveTo(392, 186 - steep);
    x.lineTo(284, 220 + steep);
    x.stroke();
    x.lineWidth = 10;
    x.beginPath();
    x.moveTo(242, 210);
    x.lineTo(246, 238);
    x.stroke();
    x.beginPath();
    x.moveTo(270, 210);
    x.lineTo(266, 238);
    x.stroke();
    // Forehead crease.
    x.lineWidth = 8;
    x.beginPath();
    x.moveTo(196, 128);
    x.quadraticCurveTo(256, 118, 316, 128);
    x.stroke();
  };
  const narrowEyes = (x: CanvasRenderingContext2D) => {
    for (const cx of [178, 338]) {
      x.fillStyle = '#fff8e6';
      x.beginPath();
      x.moveTo(cx - 42, 232);
      x.quadraticCurveTo(cx, 212, cx + 42, 232);
      x.quadraticCurveTo(cx, 246, cx - 42, 232);
      x.fill();
      x.fillStyle = INKC;
      x.lineWidth = 13;
      x.beginPath();
      x.moveTo(cx - 42, 232);
      x.quadraticCurveTo(cx, 214, cx + 42, 232);
      x.stroke();
      x.beginPath();
      x.arc(cx, 234, 9, 0, Math.PI * 2);
      x.fill();
    }
  };
  const wideNose = (x: CanvasRenderingContext2D) => {
    x.lineWidth = 15;
    x.beginPath();
    x.moveTo(256, 250);
    x.lineTo(250, 306);
    x.quadraticCurveTo(256, 322, 274, 316);
    x.stroke();
    x.lineWidth = 9;
    x.beginPath();
    x.moveTo(222, 302);
    x.quadraticCurveTo(212, 320, 226, 332);
    x.stroke();
    x.beginPath();
    x.moveTo(290, 302);
    x.quadraticCurveTo(300, 320, 286, 332);
    x.stroke();
  };
  const flatFrown = (x: CanvasRenderingContext2D) => {
    x.lineWidth = 17;
    x.beginPath();
    x.moveTo(190, 366);
    x.quadraticCurveTo(256, 348, 322, 366);
    x.stroke();
    // Jowl lines.
    x.lineWidth = 9;
    x.beginPath();
    x.moveTo(196, 336);
    x.quadraticCurveTo(184, 376, 198, 404);
    x.stroke();
    x.beginPath();
    x.moveTo(316, 336);
    x.quadraticCurveTo(328, 376, 314, 404);
    x.stroke();
  };
  switch (expr) {
    case 'blink':
      return F((x) => { heavyBrows(x); x.lineWidth = 15; x.beginPath(); x.moveTo(136, 220); x.lineTo(220, 220); x.stroke(); x.beginPath(); x.moveTo(296, 220); x.lineTo(380, 220); x.stroke(); wideNose(x); flatFrown(x); });
    case 'determined':
      return F((x) => { heavyBrows(x, 8); narrowEyes(x); wideNose(x); gritTeeth(x, 58, 358); });
    case 'pain':
      return F((x) => { squeezedEyes(x); wideNose(x); painMouth(x); });
    case 'stunned':
      return F((x) => { heavyBrows(x); spiral(x, 178, 220); spiral(x, 338, 220); wideNose(x); wavyMouth(x); });
    case 'fallen':
      return F((x) => { xEye(x, 178, 220); xEye(x, 338, 220); wideNose(x); fallenMouth(x); });
    case 'win':
      return F((x) => { heavyBrows(x); narrowEyes(x); wideNose(x); x.lineWidth = 14; x.beginPath(); x.moveTo(206, 364); x.quadraticCurveTo(256, 386, 306, 364); x.stroke(); });
    default:
      return F((x) => { heavyBrows(x); narrowEyes(x); wideNose(x); flatFrown(x); });
  }
}

// shadow-executive (Tay Phải Bóng Tối): dark shades drawn on the
// face (slip/tilt by expression), sinister smirk, half-shadow wash
// on the face's left side — the canonical split-light identity.
function shadowFace(expr: Expression): THREE.CanvasTexture {
  const F = (fn: (x: CanvasRenderingContext2D) => void) => faceCanvas((x) => {
    x.fillStyle = 'rgba(23,16,26,.38)';
    x.fillRect(0, 0, 252, 512);
    x.fillStyle = INKC;
    fn(x);
  });
  const shades = (x: CanvasRenderingContext2D, dy = 0, rot = 0) => {
    x.save();
    x.translate(256, 208 + dy);
    x.rotate(rot);
    x.translate(-256, -208);
    x.fillStyle = '#14141c';
    x.strokeStyle = INKC;
    x.lineWidth = 12;
    for (const cx of [174, 338]) {
      x.beginPath();
      x.roundRect(cx - 64, 162, 128, 84, 22);
      x.fill();
      x.stroke();
      x.fillStyle = 'rgba(255,255,255,.35)';
      x.beginPath();
      x.moveTo(cx - 34, 238);
      x.lineTo(cx + 8, 176);
      x.lineTo(cx + 28, 176);
      x.lineTo(cx - 14, 238);
      x.closePath();
      x.fill();
      x.fillStyle = '#14141c';
    }
    x.beginPath();
    x.moveTo(232, 196);
    x.lineTo(280, 196);
    x.stroke();
    x.restore();
  };
  const smirk = (x: CanvasRenderingContext2D) => {
    x.lineWidth = 12;
    x.beginPath();
    x.moveTo(206, 368);
    x.quadraticCurveTo(262, 392, 312, 356);
    x.stroke();
    x.lineWidth = 8;
    x.beginPath();
    x.moveTo(312, 356);
    x.quadraticCurveTo(322, 350, 326, 342);
    x.stroke();
  };
  const sharpNose = (x: CanvasRenderingContext2D) => {
    x.lineWidth = 12;
    x.beginPath();
    x.moveTo(256, 248);
    x.lineTo(252, 316);
    x.quadraticCurveTo(258, 328, 270, 320);
    x.stroke();
  };
  switch (expr) {
    case 'blink':
      return F((x) => { shades(x); sharpNose(x); smirk(x); });
    case 'determined':
      return F((x) => { shades(x); sharpNose(x); gritTeeth(x, 46, 360); });
    case 'pain':
      return F((x) => { squeezedEyes(x); shades(x, -34, 0.16); sharpNose(x); painMouth(x); });
    case 'stunned':
      return F((x) => { spiral(x, 178, 208); spiral(x, 338, 208); shades(x, -40, -0.22); sharpNose(x); wavyMouth(x); });
    case 'fallen':
      return F((x) => { xEye(x, 178, 208); xEye(x, 338, 208); shades(x, 26, 0.3); sharpNose(x); fallenMouth(x); });
    case 'win':
      return F((x) => { shades(x); sharpNose(x); openSmile(x, 48, 360); });
    default:
      return F((x) => { shades(x); sharpNose(x); smirk(x); });
  }
}

// code-wizard (Phù Thủy Code): huge round glasses, wide eyes,
// beard stubble, gentle smile.
function coderFace(expr: Expression): THREE.CanvasTexture {
  const F = (fn: (x: CanvasRenderingContext2D) => void) => faceCanvas((x) => { fn(x); stubble(x, 47, 52, 372, 456); });
  const roundGlasses = (x: CanvasRenderingContext2D, dy = 0, rot = 0) => {
    x.save();
    x.translate(256, 208 + dy);
    x.rotate(rot);
    x.translate(-256, -208);
    x.lineWidth = 14;
    x.beginPath();
    x.arc(176, 208, 54, 0, Math.PI * 2);
    x.stroke();
    x.beginPath();
    x.arc(336, 208, 54, 0, Math.PI * 2);
    x.stroke();
    x.beginPath();
    x.moveTo(230, 200);
    x.lineTo(282, 200);
    x.stroke();
    x.restore();
  };
  const wideEyes = (x: CanvasRenderingContext2D) => {
    for (const cx of [176, 336]) {
      x.fillStyle = '#fff8e6';
      x.beginPath();
      x.arc(cx, 208, 34, 0, Math.PI * 2);
      x.fill();
      x.fillStyle = INKC;
      x.beginPath();
      x.arc(cx, 210, 12, 0, Math.PI * 2);
      x.fill();
      x.fillStyle = '#fff';
      x.beginPath();
      x.arc(cx + 4, 204, 4, 0, Math.PI * 2);
      x.fill();
      x.fillStyle = INKC;
    }
  };
  const softBrows = (x: CanvasRenderingContext2D) => {
    x.lineWidth = 13;
    x.beginPath();
    x.moveTo(140, 150);
    x.quadraticCurveTo(178, 136, 216, 148);
    x.stroke();
    x.beginPath();
    x.moveTo(296, 148);
    x.quadraticCurveTo(334, 136, 372, 150);
    x.stroke();
  };
  switch (expr) {
    case 'blink':
      return F((x) => { softBrows(x); blinkLines(x); roundGlasses(x); nose(x, 76); openSmile(x, 46, 362); });
    case 'determined':
      return F((x) => { x.lineWidth = 15; x.beginPath(); x.moveTo(138, 146); x.lineTo(218, 166); x.stroke(); x.beginPath(); x.moveTo(374, 146); x.lineTo(294, 166); x.stroke(); wideEyes(x); roundGlasses(x); nose(x, 76); gritTeeth(x, 46, 362); });
    case 'pain':
      return F((x) => { squeezedEyes(x); roundGlasses(x, 8, 0.12); nose(x, 74); painMouth(x); });
    case 'stunned':
      return F((x) => { softBrows(x); spiral(x, 176, 208); spiral(x, 336, 208); roundGlasses(x, 10, -0.1); nose(x, 74); wavyMouth(x); });
    case 'fallen':
      return F((x) => { xEye(x, 176, 208); xEye(x, 336, 208); roundGlasses(x, 16, 0.18); nose(x, 74); fallenMouth(x); });
    case 'win':
      return F((x) => { softBrows(x); happyArcs(x, 212); roundGlasses(x); nose(x, 76); openSmile(x, 52, 360); });
    default:
      return F((x) => { softBrows(x); wideEyes(x); roundGlasses(x); nose(x, 76); openSmile(x, 46, 362); });
  }
}

// Generic female staffer face (đợt-2 heroes without canonical art):
// soft lashes, gentle smile, light blush.
function smileFace(expr: Expression): THREE.CanvasTexture {
  const F = (fn: (x: CanvasRenderingContext2D) => void) => faceCanvas(fn);
  const softBrows = (x: CanvasRenderingContext2D) => {
    x.lineWidth = 12;
    x.beginPath();
    x.moveTo(136, 162);
    x.quadraticCurveTo(178, 144, 220, 160);
    x.stroke();
    x.beginPath();
    x.moveTo(292, 160);
    x.quadraticCurveTo(334, 144, 376, 162);
    x.stroke();
  };
  const softEyes = (x: CanvasRenderingContext2D) => {
    for (const cx of [178, 338]) {
      x.fillStyle = '#fff8e6';
      x.beginPath();
      x.moveTo(cx - 40, 210);
      x.quadraticCurveTo(cx, 184, cx + 40, 210);
      x.quadraticCurveTo(cx, 232, cx - 40, 210);
      x.fill();
      x.fillStyle = INKC;
      x.beginPath();
      x.arc(cx, 209, 12, 0, Math.PI * 2);
      x.fill();
      x.fillStyle = '#fff';
      x.beginPath();
      x.arc(cx + 4, 203, 4, 0, Math.PI * 2);
      x.fill();
      x.fillStyle = INKC;
      x.lineWidth = 12;
      x.beginPath();
      x.moveTo(cx - 40, 210);
      x.quadraticCurveTo(cx, 186, cx + 40, 210);
      x.stroke();
      lashes(x, cx);
    }
  };
  const smallNose = (x: CanvasRenderingContext2D) => {
    x.lineWidth = 11;
    x.beginPath();
    x.moveTo(256, 242);
    x.lineTo(252, 300);
    x.quadraticCurveTo(258, 312, 270, 306);
    x.stroke();
  };
  switch (expr) {
    case 'blink':
      return F((x) => { softBrows(x); blinkLines(x); smallNose(x); openSmile(x, 46, 362); blush(x, 306); });
    case 'determined':
      return F((x) => { x.lineWidth = 14; x.beginPath(); x.moveTo(136, 152); x.lineTo(218, 172); x.stroke(); x.beginPath(); x.moveTo(376, 152); x.lineTo(294, 172); x.stroke(); softEyes(x); smallNose(x); gritTeeth(x, 46, 362); });
    case 'pain':
      return F((x) => { squeezedEyes(x); smallNose(x); painMouth(x); });
    case 'stunned':
      return F((x) => { softBrows(x); spiral(x, 178, 208); spiral(x, 338, 208); smallNose(x); wavyMouth(x); });
    case 'fallen':
      return F((x) => { xEye(x, 178, 208); xEye(x, 338, 208); smallNose(x); fallenMouth(x); });
    case 'win':
      return F((x) => { softBrows(x); happyArcs(x, 212); smallNose(x); openSmile(x, 52, 360); blush(x, 306); });
    default:
      return F((x) => { softBrows(x); softEyes(x); smallNose(x); openSmile(x, 46, 362); blush(x, 306); });
  }
}

// Generic glasses staffer face (đợt-2): neat round-rect glasses,
// open eyes, soft smile — friendlier than the inspector's stern.
function smartFace(expr: Expression): THREE.CanvasTexture {
  const F = (fn: (x: CanvasRenderingContext2D) => void) => faceCanvas(fn);
  const neatGlasses = (x: CanvasRenderingContext2D, dy = 0, rot = 0) => {
    x.save();
    x.translate(256, 206 + dy);
    x.rotate(rot);
    x.translate(-256, -206);
    x.lineWidth = 13;
    x.beginPath();
    x.roundRect(126, 172, 104, 68, 16);
    x.stroke();
    x.beginPath();
    x.roundRect(282, 172, 104, 68, 16);
    x.stroke();
    x.beginPath();
    x.moveTo(230, 198);
    x.lineTo(282, 198);
    x.stroke();
    x.restore();
  };
  switch (expr) {
    case 'blink':
      return F((x) => { brows(x, 150, -4); blinkLines(x); neatGlasses(x); nose(x, 82); openSmile(x, 44, 362); });
    case 'determined':
      return F((x) => { x.lineWidth = 15; x.beginPath(); x.moveTo(138, 148); x.lineTo(218, 168); x.stroke(); x.beginPath(); x.moveTo(374, 148); x.lineTo(294, 168); x.stroke(); eyeOpen(x, 178); eyeOpen(x, 338); neatGlasses(x); nose(x, 82); gritTeeth(x, 46, 362); });
    case 'pain':
      return F((x) => { squeezedEyes(x); neatGlasses(x, 8, 0.12); nose(x, 78); painMouth(x); });
    case 'stunned':
      return F((x) => { brows(x, 152, 4); spiral(x, 178, 206); spiral(x, 338, 206); neatGlasses(x, 10, -0.12); nose(x, 78); wavyMouth(x); });
    case 'fallen':
      return F((x) => { xEye(x, 178, 206); xEye(x, 338, 206); neatGlasses(x, 16, 0.2); nose(x, 78); fallenMouth(x); });
    case 'win':
      return F((x) => { brows(x, 150, -4); happyArcs(x, 212); neatGlasses(x); nose(x, 82); openSmile(x, 50, 360); });
    default:
      return F((x) => { brows(x, 150, -4); eyeOpen(x, 178); eyeOpen(x, 338); neatGlasses(x); nose(x, 82); openSmile(x, 44, 362); });
  }
}

const cache = new Map<string, THREE.CanvasTexture>();

export function faceTexture(kind: FaceKind, expr: Expression): THREE.CanvasTexture {
  const key = `${kind}:${expr}`;
  let tex = cache.get(key);
  if (!tex) {
    tex =
      kind === 'inspector' || kind === 'glasses' ? inspectorFace(expr)
      : kind === 'plain' ? plainFace(expr)
      : kind === 'angry' ? angryFace(expr)
      : kind === 'grandma' ? grandmaFace(expr)
      : kind === 'cheer' ? cheerFace(expr)
      : kind === 'nerd' ? nerdFace(expr)
      : kind === 'sly' ? slyFace(expr)
      : kind === 'witch' ? witchFace(expr)
      : kind === 'calm' ? calmFace(expr)
      : kind === 'glam' ? glamFace(expr)
      : kind === 'grin' ? grinFace(expr)
      : kind === 'stern' ? sternFace(expr)
      : kind === 'shadow' ? shadowFace(expr)
      : kind === 'coder' ? coderFace(expr)
      : kind === 'smile' ? smileFace(expr)
      : kind === 'smart' ? smartFace(expr)
      : guardFace(expr);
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
