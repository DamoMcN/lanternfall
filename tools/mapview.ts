import { generateMap, N } from '../src/map';
const m = generateMap(+(process.argv[2]||7));
const ch = ['.', ',', '~', '#', ':', '%', '-'];
let out = '';
for (let y = 0; y < N; y += 2) { let row=''; for (let x = 0; x < N; x += 1) { const i=y*N+x; let c = ch[m.terrain[i]]; if (m.trees[i]>0) c='T'; for(const o of m.objs) if (Math.round(o.x)===x&&Math.abs(Math.round(o.y)-y)<=1) c=o.kind[0].toUpperCase(); for(const s of m.starts) if(Math.abs(s.x-x)<1&&Math.abs(s.y-y)<=1) c='@'; row+=c;} out+=row+'\n'; }
console.log(out);
