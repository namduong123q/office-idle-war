#!/usr/bin/env node
// Codebase audit: module map, orphan files, import cycles, layering rules.
// Usage:
//   node scripts/audit-codebase.mjs           -> regenerate docs/CODE-MAP.md
//   node scripts/audit-codebase.mjs --check   -> fail (exit 1) on cycles,
//                                                unresolved imports, or
//                                                layering violations
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const srcDir = path.join(root, 'src');
const checkMode = process.argv.includes('--check');

function walk(d) {
  const out = [];
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) out.push(...walk(p));
    else if (/\.(ts|tsx)$/.test(e.name)) out.push(p);
  }
  return out;
}

const files = walk(srcDir).map((f) => path.resolve(f));
const fileSet = new Set(files);
const rel = (p) => path.relative(root, p);

function resolveImp(from, spec) {
  if (!spec.startsWith('.')) return null;
  const base = path.resolve(path.dirname(from), spec);
  for (const cand of [base + '.ts', base + '.tsx', base + '/index.ts', base + '/index.tsx', base]) {
    if (fileSet.has(cand)) return cand;
    // Exact-path assets (e.g. ./skins.json) resolve if the file exists.
    if (cand === base && fs.existsSync(cand) && fs.statSync(cand).isFile()) return cand;
  }
  return 'UNRESOLVED:' + spec;
}

const imports = new Map();
const importedBy = new Map();
for (const f of files) {
  const txt = fs.readFileSync(f, 'utf8');
  const deps = [];
  for (const m of txt.matchAll(/from\s+['"]([^'"]+)['"]|import\s*\(\s*['"]([^'"]+)['"]\s*\)/g)) {
    const r = resolveImp(f, m[1] || m[2]);
    if (r) {
      deps.push(r);
      if (!r.startsWith('UNRESOLVED')) {
        if (!importedBy.has(r)) importedBy.set(r, []);
        importedBy.get(r).push(f);
      }
    }
  }
  imports.set(f, deps);
}

const lines = (f) => fs.readFileSync(f, 'utf8').split('\n').length;

// Orphans: never imported (entry points and dev previews excluded).
const orphans = files.filter((f) => !importedBy.has(f) && !/main\.tsx|preview/.test(rel(f)));

// Unresolved imports.
const unresolved = [];
for (const [f, deps] of imports) for (const d of deps) if (d.startsWith('UNRESOLVED')) unresolved.push(`${rel(f)} -> ${d.slice(11)}`);

// Cycles.
const state = new Map(); const stack = []; const cycles = [];
function dfs(f) {
  state.set(f, 1); stack.push(f);
  for (const d of imports.get(f) || []) {
    if (d.startsWith('UNRESOLVED')) continue;
    if (state.get(d) === 1) cycles.push([...stack.slice(stack.indexOf(d)), d]);
    else if (!state.get(d)) dfs(d);
  }
  stack.pop(); state.set(f, 2);
}
for (const f of files) if (!state.get(f)) dfs(f);

// Layering: data/utils must not import components/canvas; canvas must not import components.
const violations = [];
for (const [f, deps] of imports) {
  const r = rel(f);
  for (const d of deps) {
    if (d.startsWith('UNRESOLVED')) continue;
    const dr = rel(d);
    if (r.startsWith('src/data/') && (dr.startsWith('src/components/') || dr.startsWith('src/canvas/'))) violations.push(`DATA->UI ${r} -> ${dr}`);
    if (r.startsWith('src/utils/') && dr.startsWith('src/components/')) violations.push(`UTIL->UI ${r} -> ${dr}`);
    if (r.startsWith('src/canvas/') && dr.startsWith('src/components/')) violations.push(`CANVAS->UI ${r} -> ${dr}`);
  }
}

const byLayer = (prefix) => files.filter((f) => rel(f).startsWith(prefix)).sort();
const table = (list) => list.map((f) => `| \`${rel(f)}\` | ${lines(f)} | ${(importedBy.get(f) || []).length} | ${(imports.get(f) || []).filter((d) => !d.startsWith('UNRESOLVED')).length} |`).join('\n');
const biggest = [...files].sort((a, b) => lines(b) - lines(a)).slice(0, 15);

const md = `# CODE-MAP — bản đồ module (tự sinh, đừng sửa tay)

Sinh bằng \`npm run audit\`. Kiến trúc và quy ước: [../ARCHITECTURE.md](../ARCHITECTURE.md).

## Sức khỏe kiến trúc

- File nguồn: ${files.length}
- File mồ côi (không ai import, trừ entry/preview): ${orphans.length ? orphans.map((f) => '`' + rel(f) + '`').join(', ') : 'không có'}
- Import không giải quyết được: ${unresolved.length ? unresolved.join('; ') : 'không có'}
- Vòng lặp import: ${cycles.length ? cycles.map((c) => c.map(rel).join(' -> ')).join('; ') : 'không có'}
- Vi phạm phân lớp: ${violations.length ? violations.join('; ') : 'không có'}

## File lớn nhất (ứng viên tách file)

| File | Dòng |
|---|---|
${biggest.map((f) => `| \`${rel(f)}\` | ${lines(f)} |`).join('\n')}

## Module được import nhiều nhất

| Module | Số file import |
|---|---|
${[...importedBy.entries()].sort((a, b) => b[1].length - a[1].length).slice(0, 15).map(([f, n]) => `| \`${rel(f)}\` | ${n.length} |`).join('\n')}

## Lớp dữ liệu (src/data)

| File | Dòng | Được import | Import |
|---|---|---|---|
${table(byLayer('src/data/'))}

## Lớp logic (src/utils)

| File | Dòng | Được import | Import |
|---|---|---|---|
${table(byLayer('src/utils/'))}

## Lớp vẽ (src/canvas)

| File | Dòng | Được import | Import |
|---|---|---|---|
${table(byLayer('src/canvas/'))}

## Lớp giao diện (src/components + App)

| File | Dòng | Được import | Import |
|---|---|---|---|
${table([...byLayer('src/components/'), ...byLayer('src/App.tsx')])}

## Kiểu dữ liệu (src/types)

| File | Dòng | Được import | Import |
|---|---|---|---|
${table(byLayer('src/types/'))}
`;

if (checkMode) {
  const problems = [
    ...unresolved.map((u) => 'unresolved: ' + u),
    ...cycles.map((c) => 'cycle: ' + c.map(rel).join(' -> ')),
    ...violations.map((v) => 'layering: ' + v),
  ];
  if (problems.length) {
    console.error('AUDIT CHECK FAILED:\n' + problems.join('\n'));
    process.exit(1);
  }
  console.log(`AUDIT CHECK PASSED (${files.length} files, ${orphans.length} orphans noted)`);
} else {
  fs.writeFileSync(path.join(root, 'docs/CODE-MAP.md'), md);
  console.log(`docs/CODE-MAP.md regenerated (${files.length} files, orphans: ${orphans.length}, cycles: ${cycles.length}, violations: ${violations.length})`);
}
