import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

function scanPublicSprites(rootDir: string): Record<string, string[]> {
  const spritesDir = path.resolve(rootDir, 'public/sprites');
  const out: Record<string, string[]> = {};
  if (!fs.existsSync(spritesDir)) return out;
  const entries = fs.readdirSync(spritesDir, {withFileTypes: true}).sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const subDir = path.join(spritesDir, entry.name);
    const poses = fs
      .readdirSync(subDir)
      .filter((f) => f.endsWith('.webp'))
      .map((f) => f.slice(0, -5))
      .sort((a, b) => a.localeCompare(b));
    if (poses.length > 0) {
      out[entry.name] = poses;
    }
  }
  return out;
}

function syncSpriteIndex(rootDir: string): void {
  const target = path.resolve(rootDir, 'src/canvas/spriteIndex.generated.ts');
  const data = scanPublicSprites(rootDir);
  const lines = Object.entries(data).map(
    ([slug, poses]) => `  ${JSON.stringify(slug)}: ${JSON.stringify(poses)},`
  );
  const content = [
    '// Auto-generated from public/sprites/*/*.webp by Vite config on startup/build.',
    '// Do not edit manually; drop .webp packs into public/sprites/<slug>/ and rebuild/restart.',
    'export const AVAILABLE_SPRITE_POSES: Readonly<Record<string, readonly string[]>> = {',
    ...lines,
    '};',
    '',
  ].join('\n');
  const prev = fs.existsSync(target) ? fs.readFileSync(target, 'utf8') : '';
  if (prev !== content) {
    fs.mkdirSync(path.dirname(target), {recursive: true});
    fs.writeFileSync(target, content, 'utf8');
  }
}

export default defineConfig(() => {
  return {
    plugins: [
      {
        name: 'sync-sprite-index',
        configureServer(): void {
          syncSpriteIndex(__dirname);
        },
        buildStart(): void {
          syncSpriteIndex(__dirname);
        },
      },
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    build: {
      // Vendor chunks (09/12/2026, giảm build): three chỉ tải khi mở Arena
      // (Arena3D lazy trong ArenaScreen), pixi/react tách riêng để cache
      // không vỡ khi sửa game code. Không đổi thứ tự/thời điểm load của
      // pixi + react (vẫn preload cùng entry như trước).
      rollupOptions: {
        output: {
          manualChunks(id: string): string | undefined {
            if (!id.includes('node_modules')) return undefined;
            if (/node_modules\/(three)\//.test(id)) return 'vendor-three';
            if (/node_modules\/(pixi\.js|@pixi)\//.test(id)) return 'vendor-pixi';
            if (/node_modules\/(react|react-dom|scheduler)\//.test(id)) return 'vendor-react';
            return undefined;
          },
        },
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
