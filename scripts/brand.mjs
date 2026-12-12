import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const render = (source, output, size) => execFileSync('rsvg-convert', ['-w', String(size), '-h', String(size), '-o', join(root, output), join(root, source)]);
render('docs/brand/logo.svg', 'desktop-tauri/ui/logo.png', 256);
execFileSync(join(root, 'desktop-tauri/node_modules/.bin/tauri'), ['icon', join(root, 'docs/brand/logo.svg'), '-o', join(root, 'desktop-tauri/src-tauri/icons')], { stdio: 'inherit' });
for (const size of [16, 48, 128]) render('docs/brand/clip.svg', `extensions/clip/icons/icon${size}.png`, size);
