// Decimate the UAL mannequin (public/models/UAL1.glb) into
// public/models/UAL1-low.glb for the Arena 3D perf budget:
// - M_Main primitive simplified to ~50% triangles,
// - M_Joints primitive (ball joints, hidden under clothing volume)
//   simplified to ~30%,
// - both merged into ONE primitive (runtime recolors by vertex
//   color, so one material is enough) -> one SkinnedMesh per body.
// Simplification is skinning-aware: JOINTS/WEIGHTS/NORMAL ride along
// as weighted attributes so collapses avoid crossing joint regions.
// Animations, skins and node structure are preserved byte-for-byte
// (accessor order unchanged; only mesh accessors are replaced).
import { readFileSync, writeFileSync } from 'node:fs';
import { MeshoptSimplifier } from 'meshoptimizer';

const IN = new URL('../public/models/UAL1.glb', import.meta.url).pathname;
const OUT = new URL('../public/models/UAL1-low.glb', import.meta.url).pathname;

const buf = readFileSync(IN);
const jsonLen = buf.readUInt32LE(12);
const gltf = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8'));
const binOff = 20 + jsonLen + 8;
const binLen = buf.readUInt32LE(20 + jsonLen);
const bin = buf.subarray(binOff, binOff + binLen);

const COMP = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const NCOMP = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

function readAccessor(idx) {
  const a = gltf.accessors[idx];
  const bv = gltf.bufferViews[a.bufferView];
  const Arr = COMP[a.componentType];
  const n = NCOMP[a.type];
  const start = (bv.byteOffset || 0) + (a.byteOffset || 0);
  const packed = Arr.BYTES_PER_ELEMENT * n;
  if (bv.byteStride && bv.byteStride !== packed) throw new Error('interleaved accessor unsupported');
  return new Arr(bin.buffer, bin.byteOffset + start, a.count * n).slice();
}

await MeshoptSimplifier.ready;

async function simplifyPrim(prim, ratio) {
  const pos = readAccessor(prim.attributes.POSITION);
  const nor = readAccessor(prim.attributes.NORMAL);
  const joints = readAccessor(prim.attributes.JOINTS_0);
  const weights = readAccessor(prim.attributes.WEIGHTS_0);
  const idx = Uint32Array.from(readAccessor(prim.indices));
  const vcount = pos.length / 3;
  // Attributes: NORMAL(3) + JOINTS(4) + WEIGHTS(4), stride 11.
  const attrs = new Float32Array(vcount * 11);
  for (let i = 0; i < vcount; i++) {
    attrs.set([nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]], i * 11);
    for (let k = 0; k < 4; k++) attrs[i * 11 + 3 + k] = joints[i * 4 + k];
    for (let k = 0; k < 4; k++) attrs[i * 11 + 7 + k] = weights[i * 4 + k];
  }
  const attrWeights = [0.4, 0.4, 0.4, 3, 3, 3, 3, 1.5, 1.5, 1.5, 1.5];
  const target = Math.floor((idx.length * ratio) / 3) * 3;
  const [newIdx, error] = MeshoptSimplifier.simplifyWithAttributes(
    idx, pos, 3, attrs, 11, attrWeights, null, target, 0.004, []
  );
  console.log(`prim: ${idx.length / 3} -> ${newIdx.length / 3} tris (err ${error.toFixed(5)})`);
  // Compact vertices.
  const used = new Map();
  const remap = new Uint32Array(newIdx.length);
  const keep = [];
  for (let i = 0; i < newIdx.length; i++) {
    const v = newIdx[i];
    if (!used.has(v)) {
      used.set(v, keep.length);
      keep.push(v);
    }
    remap[i] = used.get(v);
  }
  const pick = (arr, n, Arr) => {
    const out = new Arr(keep.length * n);
    keep.forEach((v, i) => out.set(arr.subarray(v * n, v * n + n), i * n));
    return out;
  };
  return {
    pos: pick(pos, 3, Float32Array),
    nor: pick(nor, 3, Float32Array),
    joints: pick(joints, 4, joints.constructor),
    weights: pick(weights, 4, Float32Array),
    uv0: pick(readAccessor(prim.attributes.TEXCOORD_0), 2, Float32Array),
    idx: remap,
  };
}

const mesh = gltf.meshes[0];
const parts = [];
parts.push(await simplifyPrim(mesh.primitives[0], 0.5)); // M_Main
parts.push(await simplifyPrim(mesh.primitives[1], 0.3)); // M_Joints

// Merge parts into one primitive.
function concat(parts, key) {
  const total = parts.reduce((s, p) => s + p[key].length, 0);
  const out = new parts[0][key].constructor(total);
  let o = 0;
  for (const p of parts) { out.set(p[key], o); o += p[key].length; }
  return out;
}
const mergedIdx = (() => {
  const total = parts.reduce((s, p) => s + p.idx.length, 0);
  const out = new Uint32Array(total);
  let o = 0, base = 0;
  for (const p of parts) {
    for (let i = 0; i < p.idx.length; i++) out[o++] = p.idx[i] + base;
    base += p.pos.length / 3;
  }
  return out;
})();
const merged = {
  pos: concat(parts, 'pos'), nor: concat(parts, 'nor'), joints: concat(parts, 'joints'),
  weights: concat(parts, 'weights'), uv0: concat(parts, 'uv0'), idx: mergedIdx,
};
console.log(`merged: ${merged.pos.length / 3} verts, ${merged.idx.length / 3} tris`);

// Rebuild: keep accessor order; replace the 10 mesh accessors' data,
// drop TEXCOORD_1 (unused by the runtime), point the mesh at a
// single merged primitive.
const meshAcc = new Set();
for (const p of mesh.primitives) {
  meshAcc.add(p.indices);
  for (const k in p.attributes) meshAcc.add(p.attributes[k]);
}
const accData = gltf.accessors.map((a, i) => {
  if (!meshAcc.has(i)) return readAccessor(i);
  return null; // replaced below
});
const p0 = mesh.primitives[0];
const setAcc = (idx, arr, type, compType) => {
  accData[idx] = arr;
  const a = gltf.accessors[idx];
  a.type = type;
  a.componentType = compType;
  a.count = arr.length / NCOMP[type];
  delete a.min; delete a.max;
  if (type === 'VEC3' && compType === 5126 && arr === merged.pos) {
    a.min = [Infinity, Infinity, Infinity]; a.max = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < arr.length; i += 3) for (let k = 0; k < 3; k++) {
      a.min[k] = Math.min(a.min[k], arr[i + k]); a.max[k] = Math.max(a.max[k], arr[i + k]);
    }
  }
};
setAcc(p0.attributes.POSITION, merged.pos, 'VEC3', 5126);
setAcc(p0.attributes.NORMAL, merged.nor, 'VEC3', 5126);
setAcc(p0.attributes.TEXCOORD_0, merged.uv0, 'VEC2', 5126);
setAcc(p0.attributes.JOINTS_0, merged.joints, 'VEC4', merged.joints instanceof Uint16Array ? 5123 : 5121);
setAcc(p0.attributes.WEIGHTS_0, merged.weights, 'VEC4', 5126);
setAcc(p0.indices, merged.idx, 'SCALAR', 5125);
gltf.meshes[0].primitives = [{
  attributes: { POSITION: p0.attributes.POSITION, NORMAL: p0.attributes.NORMAL, TEXCOORD_0: p0.attributes.TEXCOORD_0, JOINTS_0: p0.attributes.JOINTS_0, WEIGHTS_0: p0.attributes.WEIGHTS_0 },
  indices: p0.indices, material: 0,
}];

// Write new buffer: every accessor gets a fresh bufferView.
const chunks = [];
const views = [];
let offset = 0;
const align = () => { const pad = (4 - (offset % 4)) % 4; if (pad) { chunks.push(Buffer.alloc(pad)); offset += pad; } };
gltf.accessors.forEach((a, i) => {
  const arr = accData[i];
  if (!arr) { a.bufferView = 0; a.byteOffset = 0; a.count = 0; return; }
  align();
  const b = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength);
  views.push({ buffer: 0, byteOffset: offset, byteLength: b.length });
  a.bufferView = views.length - 1;
  a.byteOffset = 0;
  chunks.push(b);
  offset += b.length;
});
gltf.bufferViews = views;
gltf.buffers = [{ byteLength: offset }];
const binOut = Buffer.concat(chunks);

const jsonStr = JSON.stringify(gltf);
const jsonPad = (4 - (jsonStr.length % 4)) % 4;
const jsonBuf = Buffer.from(jsonStr + ' '.repeat(jsonPad), 'utf8');
const total = 12 + 8 + jsonBuf.length + 8 + binOut.length;
const out = Buffer.alloc(total);
out.write('glTF', 0, 'ascii');
out.writeUInt32LE(2, 4);
out.writeUInt32LE(total, 8);
out.writeUInt32LE(jsonBuf.length, 12);
out.write('JSON', 16, 'ascii');
jsonBuf.copy(out, 20);
out.writeUInt32LE(binOut.length, 20 + jsonBuf.length);
out.write('BIN\0', 24 + jsonBuf.length, 'ascii');
binOut.copy(out, 28 + jsonBuf.length);
writeFileSync(OUT, out);
console.log('wrote', OUT, out.length, 'bytes');
