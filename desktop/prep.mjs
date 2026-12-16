// copy the latest single-file build into the app
import { mkdirSync, copyFileSync, existsSync } from 'fs';
const src = new URL('../dist/index.html', import.meta.url);
if (!existsSync(src)) { console.error('Run `node build.mjs` in the repo root first.'); process.exit(1); }
mkdirSync(new URL('./game/', import.meta.url), { recursive: true });
copyFileSync(src, new URL('./game/index.html', import.meta.url));
console.log('copied dist/index.html into desktop/game/');
