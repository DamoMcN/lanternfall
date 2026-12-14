import * as esbuild from 'esbuild';
import fs from 'fs';
const r = await esbuild.build({ entryPoints: ['src/main.ts'], bundle: true, minify: true, write: false, format: 'iife', target: 'es2020' });
const js = r.outputFiles[0].text;
const html = fs.readFileSync('index.html', 'utf8').replace('<script>/*BUNDLE*/</script>', () => '<script>' + js.replace(/<\/script/g, '<\\/script') + '</script>');
fs.mkdirSync('dist', { recursive: true });
fs.writeFileSync('dist/index.html', html);
console.log('built', (html.length / 1024).toFixed(1), 'KB');
