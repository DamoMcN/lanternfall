// @ts-nocheck
// Watch units, Ink & Ember style, take 3 (improved + new). Concept space 200x200, feet at (100,180).
export const K='#15100c';
export const C={coat:'#a08a2c',coat2:'#7a6a22',leather:'#7a5230',dark:'#4a3a28',iron:'#8a939a',iron2:'#5e646c',red:'#b0402a',bone:'#d8cba8',wood:'#6e4b30',wood2:'#8a6a42',hat:'#2f3340',hat2:'#232733',amb:'#f2a541',brass:'#c9a24a',cloth:'#e0d4b4',void:'#0c0907'};
const S=(w=3)=>`stroke="${K}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
const hp=(d,o=.7)=>`<path d="${d}" fill="url(#hatch)" opacity="${o}"/>`;
const halo=(x,y,r)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="url(#amb)"/>`;
const flame=(x,y,s=1)=>`<path d="M${x} ${y-14*s} C${x+7*s} ${y-5*s} ${x+6*s} ${y+4*s} ${x} ${y+5*s} C${x-6*s} ${y+4*s} ${x-7*s} ${y-5*s} ${x} ${y-14*s}Z" fill="#f2a541" stroke="${K}" stroke-width="${1.6*s}"/><path d="M${x} ${y-6*s} C${x+3*s} ${y-1*s} ${x+2.5*s} ${y+3*s} ${x} ${y+3.5*s} C${x-2.5*s} ${y+3*s} ${x-3*s} ${y-1*s} ${x} ${y-6*s}Z" fill="#fff1c4"/>`;
// small hand lantern hanging with ring top at (x,y)
export const lantern=(x,y,s=1)=>`<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 -6 v6" ${S(2)}/><path d="M-6 3 L-4 -1 H4 L6 3Z" fill="${K}"/><rect x="-5.5" y="3" width="11" height="14" fill="#f2a541" ${S(1.8)}/><path d="M-1.8 3 v14 M1.8 3 v14" stroke="${K}" stroke-width="1.1"/><path d="M0 14 C3 11 2 8 0 6 C-2 8 -3 11 0 14Z" fill="#fff1c4"/><path d="M-7 17 H7 L5 20.5 H-5Z" fill="${K}"/></g>`;
const limb=(p,col=C.coat,w=9)=>{const d='M'+p.map(q=>q.join(' ')).join(' L');const h=p[p.length-1];return `<path d="${d}" fill="none" stroke="${K}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${col}" stroke-width="${w-4.2}" stroke-linecap="round" stroke-linejoin="round"/><path d="M${p[0][0]} ${p[0][1]} L${p[1][0]} ${p[1][1]}" stroke="url(#hatch)" stroke-width="${w-4.2}" opacity=".35" fill="none"/><circle cx="${h[0]}" cy="${h[1]}" r="4.2" fill="${C.leather}" ${S(1.8)}/>`};
export const pole=(x1,y1,x2,y2,w=5,col=C.wood2)=>`<path d="M${x1} ${y1} L${x2} ${y2}" stroke="${K}" stroke-width="${w}" stroke-linecap="round"/><path d="M${x1} ${y1} L${x2} ${y2}" stroke="${col}" stroke-width="${w-2.6}" stroke-linecap="round"/>`;
const bands=(pts)=>pts.map(([x,y,a])=>`<path d="M${x-3} ${y} L${x+3} ${y}" stroke="${K}" stroke-width="2" transform="rotate(${a} ${x} ${y})"/>`).join('');

// ---- the figure: legs, long coat, void face, hat. Parts are built from fixed anchor points so everything connects.
// opts: coat, coat2, hat ('slouch'|'wide'|'hood'|'kettle'|'tall'), band, scarf, belt, hem, cape, coatLen, stride, bulk
export function man(o={}){
  const {coat=C.coat,hat='slouch',band=C.red,scarf=C.red,cape=null,bulk=1,coatLen=0,stride=0,bandolier=false,patches=true,hoodCol=C.dark}=o;
  const w=14*bulk, hem=158+coatLen;
  let s='';
  // legs and boots (boots tuck under the hem)
  s+=`<path d="M${95-stride} ${hem-6} L${92-stride} 176 M${109+stride} ${hem-6} L${112+stride} 176" fill="none" stroke="${K}" stroke-width="8" stroke-linecap="round"/><path d="M${95-stride} ${hem-6} L${92-stride} 176 M${109+stride} ${hem-6} L${112+stride} 176" fill="none" stroke="${C.dark}" stroke-width="4"/>`;
  s+=`<path d="M${84-stride} 182 Q${86-stride} 171 ${95-stride} 174 L${97-stride} 182Z M${107+stride} 182 L${108+stride} 174 Q${117+stride} 171 ${121+stride} 182Z" fill="${K}"/><path d="M${86-stride} 176 q4 -2 8 0 M${110+stride} 176 q4 -2 8 0" stroke="${C.leather}" stroke-width="1.6" fill="none"/>`;
  if(cape) s+=`<path d="M${100-w-6} 96 Q${100-w-16} ${hem} ${100-w-8} ${hem+4} L${100} ${hem-8} L${100} 96Z" fill="${cape}" ${S(3)}/>`+hp(`M${100-w-10} ${hem-30} L${100-w-8} ${hem+4} L100 ${hem-8} L100 ${hem-30}Z`,.55);
  // coat: shoulders at y~94, flared to hem, ragged hem
  const L=100-w, R=100+w, fl=11*bulk;
  s+=`<path d="M${L+2} 96 Q${L-1} 76 ${L+6} 70 L${R-6} 70 Q${R+1} 78 ${R-2} 96 Q${R+fl} 128 ${R+fl+4} ${hem} L${R+fl-3} ${hem+3} L${R-4} ${hem-3} L${100+3} ${hem+3} L${100-6} ${hem-3} L${L-fl+3} ${hem+3} L${L-fl-4} ${hem} Q${L-fl} 128 ${L+2} 96Z" fill="${coat}" ${S(3)}/>`;
  s+=hp(`M${R-8} 76 Q${R+1} 80 ${R-2} 96 Q${R+fl} 128 ${R+fl+4} ${hem} L${R+fl-3} ${hem+3} L${R-4} ${hem-3} L${100+3} ${hem+3} Q${100+6} 120 ${R-8} 76Z`,.7);
  // seam, buttons, belt+buckle, collar
  s+=`<path d="M100 88 V${hem-2}" stroke="${K}" stroke-width="1.5" stroke-dasharray="3 4" fill="none"/>`+[100,112,124,136].map(y=>`<circle cx="104" cy="${y}" r="1.4" fill="${C.brass}" ${S(.8)}/>`).join('');
  s+=`<path d="M${L-1} 119 Q100 125 ${R+3} 118" fill="none" stroke="${K}" stroke-width="6"/><path d="M${L-1} 119 Q100 125 ${R+3} 118" fill="none" stroke="${C.leather}" stroke-width="3"/><rect x="95" y="118" width="9" height="8" rx="1.5" fill="${C.brass}" ${S(1.6)}/>`;
  if(bandolier) s+=`<path d="M${L+2} 86 L${R-1} 124" stroke="${K}" stroke-width="7"/><path d="M${L+2} 86 L${R-1} 124" stroke="${C.leather}" stroke-width="4"/>`+[0,1,2,3,4].map(i=>`<rect x="${L+9+i*6.6}" y="${93+i*7.4}" width="4" height="7" fill="${C.brass}" ${S(1)} transform="rotate(-20 ${L+9+i*6.6} ${93+i*7.4})"/>`).join('');
  if(patches) s+=`<path d="M${L-4} 142 l8 -2 l1 8 l-8 1Z" fill="${C.coat2}" ${S(1.4)}/><path d="M${L-4} 144 l8 -2 M${L-3} 147 l8 -2" stroke="${K}" stroke-width=".8" stroke-dasharray="1.5 1.5"/>`;
  // scarf
  s+=`<path d="M${L+3} 90 Q100 98 ${R-3} 90 L${R-1} 80 Q100 86 ${L+1} 80Z" fill="${scarf}" ${S(2.4)}/><path d="M${R-3} 88 q4 12 -1 22 l-6 -2 q3 -8 0 -18Z" fill="${scarf}" ${S(2)}/>`;
  // head
  const hx=102,hy=70;
  if(hat==='hood'){
    s+=`<path d="M${L+1} 92 Q${L-4} 60 100 42 Q${R+4} 60 ${R-1} 92 Q100 84 ${L+1} 92Z" fill="${hoodCol}" ${S(3)}/>`+hp(`M100 42 Q${R+4} 60 ${R-1} 92 Q108 86 100 84Z`,.6)+`<ellipse cx="${hx}" cy="68" rx="9" ry="12" fill="${C.void}"/><path d="M${L+4} 90 Q${L+8} 66 100 46" stroke="${K}" stroke-width="1" fill="none" opacity=".6"/><circle cx="98.5" cy="68" r="2.8" fill="#f2a541" opacity=".35"/><circle cx="106" cy="67.4" r="2.8" fill="#f2a541" opacity=".35"/><circle cx="98.5" cy="68" r="1.6" fill="#ffb347"/><circle cx="106" cy="67.4" r="1.6" fill="#ffb347"/>`;
  } else {
    s+=`<ellipse cx="${hx}" cy="${hy+4}" rx="8.6" ry="11" fill="${C.void}" ${S(2)}/>`+`<circle cx="98.5" cy="74" r="2.8" fill="#f2a541" opacity=".35"/><circle cx="106" cy="73.4" r="2.8" fill="#f2a541" opacity=".35"/><circle cx="98.5" cy="74" r="1.6" fill="#ffb347"/><circle cx="106" cy="73.4" r="1.6" fill="#ffb347"/>`;
    if(hat==='slouch'||hat==='wide') {
      const bw=hat==='wide'?44:36;
      s+=`<path d="M${hx-bw} ${hy-5} Q${hx} ${hy-17} ${hx+bw} ${hy-8} Q${hx+bw-6} ${hy+1} ${hx} ${hy} Q${hx-bw+8} ${hy+1} ${hx-bw} ${hy-5}Z" fill="${C.hat}" ${S(3)}/>`+hp(`M${hx+4} ${hy-9} Q${hx+bw-8} ${hy-9} ${hx+bw} ${hy-8} Q${hx+bw-6} ${hy+1} ${hx} ${hy}Z`,.55);
      s+=`<path d="M${hx-16} ${hy-9} Q${hx-19} ${hy-34} ${hx-4} ${hy-40} Q${hx+12} ${hy-43} ${hx+16} ${hy-30} Q${hx+17} ${hy-18} ${hx+15} ${hy-10}Z" fill="${C.hat}" ${S(3)}/><path d="M${hx-16} ${hy-17} Q${hx} ${hy-22} ${hx+16} ${hy-18}" stroke="${band}" stroke-width="5.5" fill="none"/><path d="M${hx-16} ${hy-17} Q${hx} ${hy-22} ${hx+16} ${hy-18}" stroke="${K}" stroke-width=".9" fill="none"/><rect x="${hx-2.5}" y="${hy-24}" width="6.5" height="7" rx="1" fill="${C.brass}" ${S(1.2)}/>`+hp(`M${hx+4} ${hy-40} Q${hx+17} ${hy-43} ${hx+16} ${hy-30} L${hx+15} ${hy-10} L${hx+4} ${hy-10}Z`,.5);
    }
    if(hat==='tall'){ // captain's tall buckled hat with feather
      s+=`<path d="M${hx-40} ${hy-4} Q${hx} ${hy-16} ${hx+40} ${hy-6} Q${hx+34} ${hy+3} ${hx} ${hy+1} Q${hx-34} ${hy+2} ${hx-40} ${hy-4}Z" fill="${C.hat2}" ${S(3)}/><path d="M${hx-14} ${hy-9} L${hx-12} ${hy-46} Q${hx} ${hy-50} ${hx+12} ${hy-46} L${hx+15} ${hy-9}Z" fill="${C.hat2}" ${S(3)}/>`+hp(`M${hx+3} ${hy-48} L${hx+12} ${hy-46} L${hx+15} ${hy-9} L${hx+3} ${hy-9}Z`,.5)+`<path d="M${hx-14} ${hy-19} H${hx+15}" stroke="${band}" stroke-width="6"/><rect x="${hx-3}" y="${hy-23}" width="8" height="8" rx="1" fill="${C.brass}" ${S(1.4)}/><path d="M${hx+12} ${hy-40} Q${hx+34} ${hy-60} ${hx+30} ${hy-32} Q${hx+22} ${hy-44} ${hx+12} ${hy-38}Z" fill="${C.bone}" ${S(1.8)}/>`;
    }
    if(hat==='kettle'){
      s+=`<path d="M${hx-30} ${hy-4} Q${hx} ${hy-14} ${hx+30} ${hy-4} Q${hx} ${hy+2} ${hx-30} ${hy-4}Z" fill="${C.iron2}" ${S(3)}/><path d="M${hx-14} ${hy-6} Q${hx-14} ${hy-32} ${hx} ${hy-34} Q${hx+14} ${hy-32} ${hx+14} ${hy-6}Z" fill="${C.iron}" ${S(3)}/>`+hp(`M${hx+3} ${hy-33} Q${hx+14} ${hy-32} ${hx+14} ${hy-6} H${hx+3}Z`,.6)+`<path d="M${hx-14} ${hy-14} H${hx+14}" stroke="${K}" stroke-width="1.4"/>`;
    }
  }
  return s;
}
const tip=(x,y,a=0,len=14,w=6)=>`<g transform="translate(${x} ${y}) rotate(${a})"><path d="M0 0 L${w/2} ${-len*.3} L0 ${-len} L${-w/2} ${-len*.3}Z" fill="${C.iron}" ${S(1.8)}/><path d="M0 -1 V${-len+3}" stroke="${K}" stroke-width=".8"/></g>`;
const sh=()=>`<ellipse cx="104" cy="182" rx="40" ry="7" fill="url(#hatch)" opacity=".85"/>`;
const wrap=b=>`<g filter="url(#ink)">${b}</g>`;
const BS=[88,98],FS=[114,98];  // back / front shoulder anchors

const U={};
// ---------- MELEE ----------
U.spear=()=>wrap(`${halo(94,142,34)}${sh()}`
 +pole(138,186,138,22,5)+tip(138,24,0,22,8)+`<path d="M133 36 L143 36 L141 42 L135 42Z" fill="${C.red}" ${S(1.6)}/>`
 +limb([BS,[80,118],[96,132]])+man({hat:'slouch'})
 +limb([FS,[130,110],[138,118]])
 +`<path d="M90 124 q-8 12 -4 20" stroke="${K}" stroke-width="2.6" fill="none"/>`+lantern(86,142,.95));
U.hatchet=()=>wrap(`${halo(78,132,30)}${sh()}`+limb([BS,[80,118],[74,132]])
 +man({hat:'wide',stride:1})
 +`<g><path d="M62 112 L98 150" stroke="${K}" stroke-width="0"/></g>`
 +limb([FS,[132,96],[140,72]])
 +`<path d="M140 72 L128 112" stroke="${K}" stroke-width="5.4" stroke-linecap="round"/><path d="M140 72 L128 112" stroke="${C.wood2}" stroke-width="2.8" stroke-linecap="round"/>`
 +`<path d="M138 66 Q156 58 160 72 Q152 74 148 84 L137 80Z" fill="${C.iron}" ${S(2.6)}/>`+hp('M148 62 Q158 64 160 72 Q152 74 148 84Z',.6)+`<path d="M141 69 l12 -3" stroke="${K}" stroke-width="1" opacity=".6"/>`
 // buckler on the left forearm
 +`<circle cx="76" cy="130" r="17" fill="${C.wood2}" ${S(3)}/><circle cx="76" cy="130" r="17" fill="url(#hatch)" opacity=".35"/><circle cx="76" cy="130" r="14" fill="none" stroke="${C.iron2}" stroke-width="2.6"/><circle cx="76" cy="130" r="5.5" fill="${C.iron}" ${S(2)}/><path d="M76 116 V144 M62 130 H90" stroke="${K}" stroke-width="1.2" opacity=".6"/>`);
U.warden=()=>wrap(`${halo(80,128,40)}${sh()}`
 +man({hat:'kettle',bulk:1.1,coat:'#6b6a62',scarf:C.red})
 +limb([FS,[128,98],[136,88]])
 +pole(134,100,150,50,5)+tip(150,50,14,20,8)
 // tower shield
 +`<path d="M62 84 Q60 78 70 76 L96 76 Q104 78 102 84 L100 150 Q98 172 82 178 Q66 172 62 150Z" fill="${C.wood}" ${S(3.2)}/>`+hp('M84 76 H100 Q104 78 102 84 L100 150 Q98 172 82 178Z',.5)
 +`<path d="M62 104 H101 M62 138 H100" stroke="${C.iron2}" stroke-width="5"/><path d="M62 104 H101 M62 138 H100" stroke="${K}" stroke-width="1" /><path d="M66 82 V160 M98 82 V150" stroke="${K}" stroke-width="1.1" opacity=".5"/>`
 +`<rect x="76" y="112" width="12" height="18" rx="5" fill="${C.amb}" ${S(2.4)}/><path d="M82 113 V129" stroke="${K}" stroke-width="1.3"/>`
 +`<circle cx="82" cy="150" r="5" fill="${C.iron}" ${S(1.8)}/>`
 +limb([[88,98],[92,116],[86,126]],C.coat2));
U.chain=()=>wrap(`${halo(96,128,30)}${sh()}`+limb([BS,[82,116],[92,126]])+man({hat:'wide',bulk:1.15,coat:'#4a3a28',coatLen:2,scarf:C.iron2,band:C.iron2})
 // chain reel on the belt: coil of links, then a taut-ish chain out to the barbed head
 +`<circle cx="84" cy="130" r="9" fill="none" stroke="${K}" stroke-width="6"/><circle cx="84" cy="130" r="9" fill="none" stroke="${C.iron}" stroke-width="2.6" stroke-dasharray="4 2.5"/><circle cx="84" cy="130" r="4" fill="${C.iron2}" ${S(1.6)}/>`
 +`<path d="M92 128 Q110 150 134 128 Q160 104 186 78" fill="none" stroke="${K}" stroke-width="4.6"/><path d="M92 128 Q110 150 134 128 Q160 104 186 78" fill="none" stroke="${C.iron}" stroke-width="2" stroke-dasharray="4 3"/>`
 // harpoon: long haft in the front hand, barbed head, chain ring just under the head
 +limb([FS,[132,100],[146,92]])
 +`<path d="M118 118 L178 60" stroke="${K}" stroke-width="5.6" stroke-linecap="round"/><path d="M118 118 L178 60" stroke="${C.wood2}" stroke-width="3" stroke-linecap="round"/>`
 +`<g transform="translate(180 58) rotate(46)"><path d="M0 0 L-5 -6 L0 -26 L5 -6Z" fill="${C.iron}" ${S(2)}/><path d="M-5 -6 Q-12 -8 -11 -1 L-3 -5Z M5 -6 Q12 -8 11 -1 L3 -5Z" fill="${C.iron}" ${S(1.8)}/><path d="M0 -4 V-22" stroke="${K}" stroke-width=".9"/></g>`
 +`<circle cx="172" cy="66" r="3.6" fill="none" stroke="${K}" stroke-width="2.6"/><path d="M118 118 l-8 8" stroke="${K}" stroke-width="3"/>`
 +limb([[100,100],[112,112],[121,118]],C.coat2,0.01)+lantern(74,142,.9));
U.captain=()=>wrap(`${halo(100,70,70)}${sh()}`
 +pole(150,186,150,6,5.5)
 // banner: crossbar + hanging cloth with pierced-eye mark
 +`<path d="M126 12 H170" stroke="${K}" stroke-width="5" stroke-linecap="round"/><path d="M126 12 H170" stroke="${C.brass}" stroke-width="2.4"/><path d="M130 14 H168 L168 62 L160 56 L152 64 L144 56 L136 62 L130 56Z" fill="${C.red}" ${S(2.8)}/>`+hp('M152 14 H168 L168 62 L160 56 L152 64Z',.5)
 +`<path d="M134 36 Q149 24 164 36 Q149 48 134 36Z" fill="${C.bone}" ${S(1.8)}/><circle cx="149" cy="36" r="4.4" fill="${K}"/><path d="M149 22 V50" stroke="${K}" stroke-width="2"/><path d="M149 22 V50" stroke="${C.amb}" stroke-width=".9"/><circle cx="150" cy="6" r="3.4" fill="${C.brass}" ${S(1.4)}/>`
 +limb([BS,[80,118],[92,132]])+man({hat:'tall',bulk:1.1,coat:'#5b4a2a',coatLen:6,cape:C.red,scarf:C.bone,band:C.red,bandolier:true,patches:false})
 // sword at the hip + front hand on banner pole
 +`<path d="M78 128 L64 172" stroke="${K}" stroke-width="5"/><path d="M78 128 L64 172" stroke="${C.iron}" stroke-width="2.4"/><path d="M72 132 L84 138" stroke="${K}" stroke-width="4"/>`
 +limb([FS,[134,108],[150,112]])+lantern(122,130,.9));
// ---------- RANGED ----------
const bow=(cx,cy,h=70,draw=0)=>`<path d="M${cx} ${cy-h/2} Q${cx+30-draw} ${cy} ${cx} ${cy+h/2}" fill="none" stroke="${K}" stroke-width="7" stroke-linecap="round"/><path d="M${cx} ${cy-h/2} Q${cx+30-draw} ${cy} ${cx} ${cy+h/2}" fill="none" stroke="${C.wood2}" stroke-width="3" stroke-linecap="round"/><path d="M${cx} ${cy-h/2} L${cx-draw} ${cy} L${cx} ${cy+h/2}" fill="none" stroke="${C.cloth}" stroke-width="1.1"/>`;
const quiver=()=>`<path d="M80 80 L92 124 L82 128 L70 86Z" fill="${C.leather}" ${S(2.6)}/>`+hp('M86 100 L92 124 L82 128Z',.5)+[0,1,2,3].map(i=>`<path d="M${72+i*3} ${84-i*0.5} l-2 -14 l3 3 l3 -3" stroke="${K}" stroke-width="1.5" fill="${C.bone}"/>`).join('')+`<path d="M72 96 L88 108" stroke="${C.brass}" stroke-width="2"/>`;
U.bowman=()=>wrap(`${halo(120,100,40)}${sh()}`+quiver()
 +limb([BS,[96,110],[124,100]])+man({hat:'wide',stride:1,coat:'#5f6e34',scarf:C.bone,band:C.dark})
 +bow(130,96,100,8)+`<path d="M104 100 L150 100" stroke="${K}" stroke-width="2.4"/>`+`<path d="M146 100 l8 0" stroke="${C.iron}" stroke-width="3"/>`+`<path d="M104 100 l-6 -3 M104 100 l-6 3" stroke="${C.bone}" stroke-width="2"/>`
 +limb([FS,[130,94],[128,99]]));
U.firearrow=()=>wrap(`${halo(142,100,46)}${halo(94,126,22)}${sh()}`+quiver()
 +limb([BS,[96,110],[120,100]])+man({hat:'slouch',stride:1,coat:'#8a4a2a',scarf:C.amb,band:C.amb})
 // oil pot with a coal ember hanging at the belt
 +`<path d="M84 124 Q80 132 86 140 H98 Q104 132 100 124Z" fill="${C.iron2}" ${S(2.4)}/><path d="M86 124 H98" stroke="${K}" stroke-width="2.4"/>`+flame(92,121,.5)
 +bow(126,96,100,10)+`<path d="M104 102 L148 98" stroke="${K}" stroke-width="2.6"/><path d="M104 102 l-6 -3 M104 102 l-6 3" stroke="${C.bone}" stroke-width="2"/>`
 +`<path d="M144 98 l10 -1" stroke="${K}" stroke-width="3.4"/><rect x="146" y="92" width="9" height="12" rx="3" fill="${C.cloth}" ${S(1.4)}/>`+flame(158,95,.95)
 +limb([FS,[128,94],[126,98]]));
U.rifleman=()=>wrap(`${halo(92,128,24)}${sh()}`
 +limb([BS,[94,114],[116,106]])+man({hat:'wide',bandolier:true,stride:1,coat:'#6a5428',scarf:C.bone,band:C.dark})
 +`<path d="M80 128 Q74 140 84 148 Q88 140 90 130Z" fill="${C.bone}" ${S(2)}/><path d="M78 134 l8 -2" stroke="${C.brass}" stroke-width="2"/>`
 // long rifle held at the shoulder, muzzle out to the right
 +`<path d="M104 108 L172 90" stroke="${K}" stroke-width="7.5" stroke-linecap="round"/><path d="M104 108 L172 90" stroke="${C.iron2}" stroke-width="4" stroke-linecap="round"/><path d="M168 91 l9 -2" stroke="${K}" stroke-width="3.4" stroke-linecap="round"/>`
 +`<path d="M98 112 L134 100" stroke="${K}" stroke-width="12" stroke-linecap="round"/><path d="M98 112 L134 100" stroke="${C.wood}" stroke-width="8" stroke-linecap="round"/><path d="M98 112 L134 100" stroke="url(#hatch)" stroke-width="8" opacity=".35"/>`
 +`<path d="M96 108 q-4 6 -2 12 l8 -4Z" fill="${C.wood}" ${S(2.2)}/>`
 +[[142,98],[154,94],[165,91]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="3.4" fill="${C.brass}" ${S(1.4)}/>`).join('')
 +`<path d="M118 102 q2 -10 9 -9 l-1 7Z" fill="${C.iron}" ${S(1.6)}/><rect x="120" y="102" width="9" height="5" rx="1" fill="${C.brass}" ${S(1.2)}/>`
 +limb([FS,[130,108],[146,97]])+limb([[100,100],[104,112],[117,105]],C.coat2,0.01));
// ---------- improved current units ----------
U.lampguard=()=>U.spear();   // improved Lampguard = spear + belt lantern
U.glassbow=()=>wrap(`${halo(122,98,44)}${sh()}`+quiver()
 +limb([BS,[96,110],[124,100]])+man({hat:'wide',stride:1,band:C.red})
 // glass lens ring on the bow and brass sight
 +bow(130,96,100,8)+`<circle cx="136" cy="98" r="9" fill="#cfe6e0" opacity=".55" ${S(2.4)}/><circle cx="136" cy="98" r="9" fill="none" stroke="${C.brass}" stroke-width="2"/><path d="M130 94 q4 -3 8 -2" stroke="#fff" stroke-width="1.4" fill="none"/>`
 +`<path d="M104 100 L152 98" stroke="${K}" stroke-width="2.4"/><path d="M104 100 l-6 -3 M104 100 l-6 3" stroke="${C.bone}" stroke-width="2"/>`+limb([FS,[130,94],[128,99]]));
U.pitchthrower=()=>wrap(`${halo(134,92,34)}${sh()}`
 // big oil barrel on the back, hose to a flask in hand
 +`<path d="M62 84 Q58 106 64 130 H88 Q94 106 90 84Z" fill="${C.wood2}" ${S(3)}/>`+hp('M78 84 Q94 106 88 130 H78Z',.5)+`<path d="M60 96 H92 M62 118 H90" stroke="${C.iron2}" stroke-width="3.6"/><path d="M60 96 H92 M62 118 H90" stroke="${K}" stroke-width=".8"/><rect x="70" y="80" width="12" height="6" fill="${C.iron}" ${S(1.6)}/>`
 +`<path d="M78 84 Q90 70 100 86" fill="none" stroke="${K}" stroke-width="4"/><path d="M78 84 Q90 70 100 86" fill="none" stroke="${C.leather}" stroke-width="1.8"/>`
 +limb([BS,[96,112],[110,120]])+man({hat:'slouch',scarf:'#6e4b30',coat:'#6e5a2a'})
 +limb([FS,[130,98],[142,86]])+`<path d="M142 86 L146 66" stroke="${K}" stroke-width="3"/><path d="M137 66 Q136 56 146 54 Q156 56 154 66 Z" fill="#6aa89a" ${S(2.4)}/><path d="M142 54 v-6 h8 v6" fill="${C.iron}" ${S(1.8)}/>`+flame(147,44,.7));
U.lightbearer=()=>wrap(`${halo(130,52,50)}${sh()}`
 +`<path d="M140 184 L140 30 Q140 12 118 14" fill="none" stroke="${K}" stroke-width="6" stroke-linecap="round"/><path d="M140 184 L140 30 Q140 12 118 14" fill="none" stroke="${C.wood2}" stroke-width="3.2" stroke-linecap="round"/><path d="M118 14 q-2 4 0 8" stroke="${K}" stroke-width="2"/>`
 +lantern(118,24,1.9)
 +limb([BS,[86,114],[100,124]],C.dark)+man({hat:'hood',coat:'#4a3a28',hoodCol:'#3a2c1e',scarf:C.red,patches:true})
 +limb([FS,[130,100],[139,92]],C.dark)
 +`<path d="M70 124 Q60 140 72 148 Q86 150 88 134Z" fill="${C.cloth}" ${S(2.4)}/><path d="M72 130 q6 4 12 0" stroke="${K}" stroke-width="1" fill="none"/>`);
U.wickling=()=>wrap(`${halo(132,70,24)}${sh()}`
 +`<path d="M138 184 L134 40" stroke="${K}" stroke-width="5" stroke-linecap="round"/><path d="M138 184 L134 40" stroke="${C.wood2}" stroke-width="2.4" stroke-linecap="round"/><path d="M130 42 q-4 -10 4 -18 q8 8 4 18Z" fill="#f2a541" ${S(1.6)}/>`
 +`<path d="M62 100 Q56 124 66 140 H92 Q98 124 90 100Z" fill="${C.cloth}" ${S(2.8)}/>`+hp('M80 100 Q98 124 92 140 H80Z',.5)+`<path d="M66 108 q12 5 24 0" stroke="${K}" stroke-width="1.4" fill="none"/>`
 +limb([BS,[96,116],[108,128]],C.leather)+man({hat:'hood',coat:C.leather,hoodCol:C.dark,bulk:.9,coatLen:-8,patches:false,scarf:C.dark})
 +limb([FS,[128,108],[136,98]],C.leather));
export const W3 = U;
export const CAPTAIN = U.captain;
