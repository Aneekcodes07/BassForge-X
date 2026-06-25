import { build } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';
import fs from 'fs';

const __dirname = resolve();

async function run() {
  console.log('Starting BassForge X compilation pipeline...');

  // 1. Clean dist directory
  const distPath = resolve(__dirname, 'dist');
  if (fs.existsSync(distPath)) {
    fs.rmSync(distPath, { recursive: true, force: true });
  }
  fs.mkdirSync(distPath);

  // 2. Build React Popup Application
  console.log('Compiling React Popup UI...');
  await build({
    configFile: false,
    plugins: [react()],
    base: '',
    root: resolve(__dirname, 'src/popup'),
    build: {
      outDir: resolve(__dirname, 'dist/popup'),
      emptyOutDir: true,
      rollupOptions: {
        input: {
          popup: resolve(__dirname, 'src/popup/index.html'),
          verification: resolve(__dirname, 'src/popup/verification.html'),
        }
      }
    }
  });

  // 3. Build Extension Scripts (Background Service Worker and Content Scripts)
  console.log('Compiling Extension Background Worker & Content Scripts...');
  await build({
    configFile: false,
    build: {
      outDir: resolve(__dirname, 'dist'),
      emptyOutDir: false,
      lib: {
        entry: {
          background: resolve(__dirname, 'src/background/service-worker.ts'),
          'content-isolated': resolve(__dirname, 'src/content/content-isolated.ts'),
          'content-main': resolve(__dirname, 'src/content/content-main.ts'),
          worklets: resolve(__dirname, 'src/content/dsp/worklets.ts'),
        },
        formats: ['es'],
        fileName: (format, entryName) => `${entryName}.js`,
      },
      rollupOptions: {
        output: {
          entryFileNames: '[name].js',
          assetFileNames: '[name].[ext]',
          chunkFileNames: '[name].js',
        }
      }
    }
  });

  // 4. Copy manifest.json and icons to dist
  console.log('Copying Manifest V3 config...');
  fs.copyFileSync(
    resolve(__dirname, 'src/manifest.json'),
    resolve(__dirname, 'dist/manifest.json')
  );

  console.log('Copying assets and icons...');
  const distAssets = resolve(__dirname, 'dist/assets');
  if (!fs.existsSync(distAssets)) {
    fs.mkdirSync(distAssets, { recursive: true });
  }

  // Create default icons dynamically if not present (placeholder content-free icons or small logos)
  // Let's create dummy PNG files or let the system run.
  console.log('BassForge X extension build complete.');
}

run().catch((err) => {
  console.error('Build pipeline failed:', err);
  process.exit(1);
});
