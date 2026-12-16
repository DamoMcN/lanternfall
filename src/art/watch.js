// @ts-nocheck
// The Last Watch: concept-art drawings (SVG strings, 200x200 concept space, feet at y=180) used as in-game sprites.
const dot = (x,y,r,c,o=1) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" opacity="${o}"/>`;
const halo = (x,y,r,k) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#h${k})"/>`;
const shadow = `<ellipse cx="100" cy="182" rx="46" ry="9" fill="#000" opacity=".55"/>`;
const bshadow = `<ellipse cx="100" cy="178" rx="88" ry="14" fill="#000" opacity=".55"/>`;
// flickering flame with halo
const fl = (x,y,s,c,k,h=30) => `${halo(x,y-4*s,h*s,k)}<path d="M${x} ${y-16*s} C${x+8*s} ${y-6*s} ${x+7*s} ${y+4*s} ${x} ${y+6*s} C${x-7*s} ${y+4*s} ${x-8*s} ${y-6*s} ${x} ${y-16*s}Z" fill="${c.gl}"/><path d="M${x} ${y-7*s} C${x+3*s} ${y-2*s} ${x+3*s} ${y+3*s} ${x} ${y+4*s} C${x-3*s} ${y+3*s} ${x-3*s} ${y-2*s} ${x} ${y-7*s}Z" fill="#fff4d0"/>`;
// iron cage lantern hanging from (x,y)
const lan = (x,y,s,c,k,h=34) => `${halo(x,y+14*s,h*s,k)}<path d="M${x} ${y} v${4*s}" stroke="${c.mt}" stroke-width="${2*s}"/><path d="M${x-7*s} ${y+4*s} h${14*s} l${-2*s} ${4*s} h${-10*s}z" fill="${c.mt}"/><rect x="${x-7*s}" y="${y+8*s}" width="${14*s}" height="${18*s}" rx="${2*s}" fill="#3a2008"/>${fl(x,y+21*s,.55*s,c,k,0)}<path d="M${x-7*s} ${y+8*s} v${18*s} M${x} ${y+8*s} v${18*s} M${x+7*s} ${y+8*s} v${18*s} M${x-8*s} ${y+26*s} h${16*s}" stroke="${c.mt}" stroke-width="${1.6*s}"/>`;
const candle = (x,y,h,c,k) => `<rect x="${x-2.5}" y="${y-h}" width="5" height="${h}" fill="${c.bo}"/><path d="M${x-2.5} ${y-h+3} q-2 5 0 9" stroke="${c.bo}" stroke-width="2" fill="none"/>${fl(x,y-h-1,.45,c,k,22)}`;
const mask = (x,y,s,c) => `<ellipse cx="${x}" cy="${y}" rx="${8*s}" ry="${10*s}" fill="${c.bo}"/><ellipse cx="${x-3*s}" cy="${y-2*s}" rx="${1.8*s}" ry="${2.4*s}" fill="#000"/><ellipse cx="${x+3*s}" cy="${y-2*s}" rx="${1.8*s}" ry="${2.4*s}" fill="#000"/><path d="M${x-2*s} ${y+5*s} h${4*s}" stroke="#0006" stroke-width="${s}"/>`;
const lenses = (x,y,s,c,k) => `<ellipse cx="${x}" cy="${y}" rx="${10*s}" ry="${11*s}" fill="${c.b2}"/>${halo(x,y,18*s,k)}${dot(x-4*s,y-2*s,3.2*s,c.gl)}${dot(x+4*s,y-2*s,3.2*s,c.gl)}<rect x="${x-3*s}" y="${y+4*s}" width="${6*s}" height="${6*s}" rx="${1.5*s}" fill="${c.mt}"/><path d="M${x} ${y+10*s} q${-12*s} ${6*s} ${-10*s} ${18*s}" stroke="${c.b}" stroke-width="${3*s}" fill="none"/>`;
const glint = (x,y,c) => `${dot(x-3,y,1.4,c.gl,.9)}${dot(x+3,y,1.4,c.gl,.9)}`;

// ---------- A: The Last Watch
const A = {
 wickling:(c,k)=>`${shadow}<ellipse cx="78" cy="150" rx="13" ry="17" fill="${c.b2}"/><path d="M82 178 L88 116 Q98 104 108 116 L116 178 Z" fill="${c.b}"/>
  <path d="M84 116 Q84 84 98 82 Q112 84 110 116 Q98 108 84 116Z" fill="${c.b2}"/><ellipse cx="97" cy="104" rx="7" ry="8" fill="#000"/>${glint(97,103,c)}
  <path d="M104 128 L114 140" stroke="${c.b2}" stroke-width="5" stroke-linecap="round"/><path d="M110 150 L150 46" stroke="${c.mt}" stroke-width="3"/>${fl(151,42,.6,c,k)}`,
 lampguard:(c,k)=>`${shadow}<path d="M90 178 v-20 M110 178 v-20" stroke="${c.b}" stroke-width="7"/><path d="M74 172 L80 96 Q100 86 120 96 L126 172 Q100 164 74 172Z" fill="${c.b}"/>
  <path d="M100 92 L100 168" stroke="${c.b2}" stroke-width="2"/><rect x="88" y="78" width="24" height="18" fill="#000"/><rect x="89" y="54" width="22" height="18" rx="3" fill="${c.b2}"/><ellipse cx="100" cy="72" rx="26" ry="5" fill="${c.b2}"/>${glint(100,84,c)}
  <path d="M136 180 L136 26" stroke="${c.mt}" stroke-width="4"/><path d="M136 30 q20 6 18 28 l-18 -8z" fill="${c.bo}"/><path d="M136 30 l0 -14" stroke="${c.bo}" stroke-width="3"/>
  <path d="M120 110 L134 120" stroke="${c.b}" stroke-width="7" stroke-linecap="round"/>${lan(82,130,.75,c,k)}`,
 glassbow:(c,k)=>`${shadow}<path d="M90 178 l4 -24 M112 178 l-4 -24" stroke="${c.b}" stroke-width="7"/><path d="M80 160 L84 100 Q100 92 116 100 L120 160Z" fill="${c.b}"/>
  <path d="M76 66 L100 56 L124 66 L112 72 L88 72Z" fill="${c.b2}"/><rect x="90" y="72" width="20" height="18" fill="#000"/>${glint(100,80,c)}<rect x="62" y="98" width="12" height="40" rx="3" fill="${c.ac}"/>
  <path d="M70 110 L152 110" stroke="${c.mt}" stroke-width="5"/><path d="M146 88 q12 22 0 44" stroke="${c.b2}" stroke-width="4" fill="none"/><path d="M146 88 L118 110 L146 132" stroke="${c.bo}" stroke-width="1" fill="none"/>
  ${halo(156,110,22,k)}<circle cx="156" cy="110" r="5" fill="${c.gl}"/><circle cx="155" cy="108" r="2" fill="#fff"/>`,
 brazier:(c,k)=>`${shadow}<g stroke="${c.b}" stroke-width="5" stroke-linecap="round"><path d="M64 138 l-6 42 M80 140 l2 40 M116 140 l-2 40 M130 136 l8 44"/></g>
  <ellipse cx="96" cy="130" rx="44" ry="17" fill="${c.b}"/>${[80,92,104,116].map(x=>`<path d="M${x} 118 q3 12 0 24" stroke="${c.b2}" stroke-width="2" fill="none"/>`).join('')}
  <path d="M132 124 L152 86 L170 92 L164 102 L150 104 L140 132Z" fill="${c.b}"/>${dot(158,92,1.8,c.gl)}<path d="M62 120 L120 120 L114 150 L68 150Z" fill="${c.ac}" opacity=".85"/>
  <path d="M86 118 L90 80 L106 80 L108 118Z" fill="${c.b2}"/><rect x="88" y="62" width="20" height="20" rx="4" fill="${c.mt}"/><path d="M91 72 h14" stroke="${c.gl}" stroke-width="2"/>
  <path d="M84 112 L66 32" stroke="${c.mt}" stroke-width="4"/><path d="M50 32 h32 l-7 12 h-18z" fill="${c.mt}"/>${fl(66,26,1.25,c,k,40)}`,
 scout:(c,k)=>`${shadow}<path d="M78 150 Q74 70 88 40 Q96 30 120 26 Q138 24 146 30" stroke="${c.mt}" stroke-width="3.5" fill="none"/>${lan(146,30,1.05,c,k,60)}
  <path d="M96 150 l-14 28 M108 150 l14 26" stroke="${c.b}" stroke-width="7" stroke-linecap="round"/>
  <path d="M88 98 Q80 130 50 158 Q76 156 92 150 L116 152 Q120 124 112 98Z" fill="${c.b}"/><g stroke="${c.b2}" stroke-width="2" fill="none" opacity=".8"><path d="M88 112 Q72 136 46 150"/><path d="M92 124 Q78 144 56 160"/><path d="M30 128 h18 M24 140 h20 M34 152 h12"/></g>
  <path d="M80 104 L114 124 M80 120 L112 104" stroke="${c.mt}" stroke-width="2.5"/>
  <path d="M88 126 h28" stroke="${c.mt}" stroke-width="4"/>${dot(96,126,1.4,c.bo)}${dot(104,126,1.4,c.bo)}<path d="M90 130 L60 166" stroke="${c.mt}" stroke-width="3"/><path d="M84 136 l10 -6" stroke="${c.bo}" stroke-width="4"/>
  <path d="M78 110 Q72 84 84 68 Q92 52 70 46 Q96 44 110 58 Q124 70 122 92 Q120 106 110 110Z" fill="${c.b2}"/><path d="M84 68 Q92 52 70 46" stroke="${c.b}" stroke-width="1.5" fill="none" opacity=".6"/>
  <ellipse cx="111" cy="86" rx="8" ry="10" fill="#000"/>${halo(108,86,9,k)}${dot(106,88,2.4,'#ff9a3a')}
  <path d="M104 106 Q118 104 122 92" stroke="${c.b}" stroke-width="7" stroke-linecap="round" fill="none"/>
  <path d="M112 82 L142 76 L143 86 L113 90Z" fill="#a8823e"/><path d="M122 80 v8 M132 78 v8" stroke="${c.mt}" stroke-width="2"/><rect x="140" y="74" width="5" height="14" rx="1.5" fill="${c.mt}"/>${dot(145,81,1.6,c.gl,.8)}`,
 porter:(c,k)=>`${shadow}<path d="M92 178 l8 -30 M118 178 l-6 -32" stroke="${c.b}" stroke-width="7"/><path d="M82 150 Q76 112 96 98 L120 104 Q128 130 120 152Z" fill="${c.b}"/>
  <path d="M110 108 L114 30 M150 112 L150 30 M110 30 h40 M112 70 h38" stroke="${c.b2}" stroke-width="4"/>${lan(132,34,1.5,c,k,48)}
  <path d="M86 98 Q86 76 100 74 Q112 76 108 98Z" fill="${c.b2}"/><ellipse cx="96" cy="90" rx="6" ry="7" fill="#000"/>${glint(95,89,c)}<path d="M80 120 L62 178" stroke="${c.mt}" stroke-width="3"/>`,
 lightbearer:(c,k)=>`${shadow}<path d="M88 178 v-22 M114 178 v-22" stroke="${c.mt}" stroke-width="9"/><path d="M72 162 L76 92 Q100 80 124 92 L128 162Z" fill="${c.b2}"/>
  <path d="M76 92 L124 92 L120 104 L80 104Z" fill="${c.mt}"/><path d="M86 52 Q86 40 100 38 Q114 40 114 52 L114 84 L86 84Z" fill="${c.mt}"/><path d="M90 64 h20" stroke="${c.gl}" stroke-width="3"/>${halo(100,64,14,k)}
  <path d="M50 100 h44 v50 q-22 22 -44 0z" fill="${c.mt}"/><path d="M54 104 h36 v44 q-18 18 -36 0z" fill="${c.ac}"/>${fl(72,130,.8,c,k,14)}
  <path d="M146 180 L146 26" stroke="${c.mt}" stroke-width="5"/><path d="M146 26 h-14" stroke="${c.mt}" stroke-width="4"/>${lan(134,26,1.4,c,k,56)}`,
 wick:(c,k)=>`${shadow}<path d="M66 180 Q86 124 90 92 L110 92 Q114 124 134 180Z" fill="${c.b}"/><path d="M88 96 Q72 120 74 150 L86 140 Q90 116 100 104 Q110 116 114 140 L126 150 Q128 120 112 96Z" fill="${c.ac}"/>
  <path d="M90 80 Q90 58 100 56 Q110 58 110 80 L104 94 L96 94Z" fill="${c.b2}"/><ellipse cx="100" cy="76" rx="7" ry="9" fill="#000"/>${glint(100,75,c)}<path d="M84 72 Q100 40 116 72 Q118 100 124 120 M84 72 Q82 100 76 120" stroke="${c.b2}" stroke-width="2" fill="none" opacity=".8"/>
  <path d="M108 100 L138 56" stroke="${c.b}" stroke-width="7" stroke-linecap="round"/>${lan(142,40,1.1,c,k,70)}`,
 beacon:(c,k)=>`${bshadow}<path d="M18 174 L18 118 L48 90 L78 118 L78 174Z" fill="${c.b}"/><path d="M122 174 L122 118 L152 90 L182 118 L182 174Z" fill="${c.b}"/>
  <rect x="78" y="56" width="44" height="120" fill="${c.b2}"/><path d="M74 58 L100 6 L126 58Z" fill="${c.b}"/><rect x="84" y="58" width="32" height="24" fill="#2a1406"/>${fl(100,76,1.1,c,k,60)}
  <path d="M84 58 v24 M95 58 v24 M105 58 v24 M116 58 v24" stroke="${c.b}" stroke-width="2"/>${[[30,130],[56,130],[134,130],[160,130],[30,152],[160,152]].map(([x,y])=>`<rect x="${x}" y="${y}" width="10" height="12" fill="${c.gl}" opacity=".75"/><path d="M${x} ${y+6} h10" stroke="${c.b}" stroke-width="2"/>`).join('')}
  <path d="M88 176 v-28 q12 -12 24 0 v28z" fill="#1a0c04"/><path d="M90 176 v-26 q10 -10 20 0 v26" fill="${c.gl}" opacity=".35"/>`,
 lamppost:(c,k,l=1)=>`<ellipse cx="100" cy="180" rx="${22+l*8}" ry="6" fill="#000" opacity=".55"/>${l>2?`<path d="M74 180 L80 158 L120 158 L126 180Z" fill="${c.b2}"/>`:''}
  <path d="M100 ${l>2?160:180} L100 ${70-l*12} L${100+30+l*4} ${70-l*12}" stroke="${c.b2}" stroke-width="${5+l}" fill="none"/><path d="M100 ${96-l*12} L${118+l*4} ${70-l*12}" stroke="${c.b2}" stroke-width="3"/>
  ${lan(130+l*4,70-l*12,1+l*.15,c,k,40+l*14)}${l>1?`<path d="M100 ${96-l*8} L70 ${96-l*8}" stroke="${c.b2}" stroke-width="4"/>${lan(70,96-l*8,.9,c,k,34)}`:''}${l>2?`<rect x="92" y="34" width="16" height="22" fill="${c.mt}"/><path d="M96 38 h8 M96 44 h8" stroke="${c.ac}" stroke-width="2"/>`:''}`,
 barracks:(c,k)=>`${bshadow}<rect x="24" y="76" width="44" height="100" fill="${c.b2}"/><rect x="132" y="76" width="44" height="100" fill="${c.b2}"/>
  ${[24,36,48,60,132,144,156,168].map(x=>`<rect x="${x}" y="68" width="8" height="10" fill="${c.b2}"/>`).join('')}<rect x="68" y="100" width="64" height="76" fill="${c.b}"/>
  <path d="M78 176 v-46 q22 -22 44 0 v46z" fill="#1a0c04"/>${[0,1,2,3].map(i=>`<path d="M${84+i*10} 176 v-50" stroke="${c.b2}" stroke-width="3"/>`).join('')}<path d="M80 140 h40" stroke="${c.mt}" stroke-width="3"/>
  <path d="M84 100 L100 82 L116 100" fill="none" stroke="${c.b2}" stroke-width="4"/><path d="M100 84 v6" stroke="${c.mt}" stroke-width="2"/><path d="M93 90 h14 l-2 10 h-10z" fill="${c.mt}"/>
  <rect x="40" y="100" width="12" height="16" fill="#000"/><rect x="148" y="100" width="12" height="16" fill="#000"/>${fl(74,120,.8,c,k)}${fl(126,120,.8,c,k)}`,
};

const water = () => ''; const refl = () => '';
const water0 = (c,k,y=166) => `<rect x="0" y="${y}" width="200" height="${200-y}" fill="#0a0f12"/>${[0,1,2,3].map(i=>`<path d="M${20+i*44} ${y+8+i%2*10} q10 -4 20 0" stroke="#2a3a40" stroke-width="2" fill="none"/>`).join('')}`;
const refl0 = (x,y,c) => `<path d="M${x-3} ${y} h6 M${x-5} ${y+6} h10 M${x-2} ${y+12} h4" stroke="${c.gl}" stroke-width="2" opacity=".5"/>`;
const hatman = (x,y,s,c) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-10 0 L-8 -30 Q0 -34 8 -30 L10 0Z" fill="${c.b}"/><rect x="-6" y="-42" width="12" height="10" fill="#000"/><rect x="-6" y="-52" width="12" height="9" rx="2" fill="${c.b2}"/><ellipse cx="0" cy="-43" rx="13" ry="3" fill="${c.b2}"/>${dot(-2,-37,1,c.gl,.9)}${dot(2,-37,1,c.gl,.9)}</g>`;
Object.assign(A, {
 sunmortar:(c,k)=>`${shadow}<path d="M44 150 L130 150 L120 132 L54 132Z" fill="${c.b2}"/>${[64,112].map(x=>`<circle cx="${x}" cy="160" r="18" fill="none" stroke="${c.b2}" stroke-width="5"/>${[0,1,2,3].map(i=>`<path d="M${x} 160 l${18*Math.cos(i*Math.PI/4)} ${18*Math.sin(i*Math.PI/4)} M${x} 160 l${-18*Math.cos(i*Math.PI/4)} ${-18*Math.sin(i*Math.PI/4)}" stroke="${c.b2}" stroke-width="2"/>`).join('')}<circle cx="${x}" cy="160" r="4" fill="${c.mt}"/>`).join('')}
  <path d="M70 136 L96 74 L126 86 L104 142Z" fill="${c.mt}"/><path d="M96 74 L126 86" stroke="${c.b}" stroke-width="10" stroke-linecap="round"/><path d="M84 118 l30 12 M90 104 l30 12" stroke="${c.b}" stroke-width="3"/>${halo(111,78,30,k)}<ellipse cx="111" cy="80" rx="14" ry="5" fill="${c.gl}" transform="rotate(22 111 80)"/>
  ${hatman(152,178,1.1,c)}${lan(36,104,.7,c,k)}<path d="M36 104 v-14 h10" stroke="${c.mt}" stroke-width="2" fill="none"/>`,
 colossus:(c,k)=>`<ellipse cx="100" cy="186" rx="70" ry="10" fill="#000" opacity=".55"/><path d="M72 186 L76 146 L92 146 L94 186Z M108 186 L110 146 L126 146 L130 186Z" fill="${c.mt}"/>
  <path d="M44 150 Q38 90 64 70 L136 70 Q162 90 156 150Z" fill="${c.mt}"/><path d="M50 150 Q46 96 68 78 L132 78 Q154 96 150 150Z" fill="${c.b2}"/>
  <rect x="74" y="98" width="52" height="40" rx="6" fill="#2a1406"/>${halo(100,118,46,k)}<rect x="78" y="102" width="44" height="32" rx="4" fill="${c.gl}" opacity=".85"/>${[86,96,106,116].map(x=>`<path d="M${x} 100 v36" stroke="${c.mt}" stroke-width="3"/>`).join('')}
  <rect x="80" y="44" width="40" height="28" fill="${c.mt}"/><rect x="84" y="56" width="32" height="8" fill="#000"/>${dot(92,60,2.4,c.gl)}${dot(108,60,2.4,c.gl)}<ellipse cx="100" cy="44" rx="40" ry="7" fill="${c.b}"/><rect x="86" y="18" width="28" height="26" rx="3" fill="${c.b}"/><path d="M100 18 q-6 -10 4 -16" stroke="#ffffff18" stroke-width="7" fill="none"/>
  <path d="M44 96 L22 130 L28 150" stroke="${c.mt}" stroke-width="14" stroke-linecap="round" fill="none"/><path d="M156 96 L176 120 L182 112" stroke="${c.mt}" stroke-width="14" stroke-linecap="round" fill="none"/>
  <path d="M184 108 L200 92 L200 124Z" fill="${c.gl}" opacity=".9"/>${halo(194,108,30,k)}${fl(184,112,.9,c,k,0)}${[60,140].map(x=>dot(x,84,2,c.b)).join('')}`,
 skiff:(c,k)=>`${water(c,k)}<path d="M36 156 Q100 182 168 152 L160 170 Q100 186 44 170Z" fill="${c.b2}"/><path d="M40 160 Q100 178 164 156" stroke="${c.b}" stroke-width="2" fill="none"/>
  ${hatman(84,160,.95,c)}<path d="M76 140 L50 184" stroke="${c.mt}" stroke-width="3"/><path d="M132 162 L132 40" stroke="${c.mt}" stroke-width="4"/><path d="M132 40 h-16" stroke="${c.mt}" stroke-width="3"/>${lan(116,40,1.5,c,k,64)}${refl(116,176,c)}${refl(80,182,c)}`,
 ironclad:(c,k)=>`${water(c,k,160)}<path d="M14 140 L186 140 L172 172 L28 172Z" fill="${c.mt}"/>${[34,58,82,106,130,154].map(x=>dot(x,156,2,c.b)).join('')}<path d="M14 140 h172" stroke="${c.b}" stroke-width="3"/>
  <rect x="40" y="110" width="50" height="30" fill="${c.b2}"/><rect x="50" y="118" width="10" height="8" fill="${c.gl}" opacity=".7"/><rect x="66" y="118" width="10" height="8" fill="${c.gl}" opacity=".7"/><rect x="62" y="72" width="12" height="38" fill="${c.b}"/><path d="M68 72 q-8 -14 4 -26 q8 -10 -2 -24" stroke="#ffffff16" stroke-width="10" fill="none"/>
  <path d="M120 140 L134 100 L156 108 L146 140Z" fill="${c.b}"/>${halo(146,102,24,k)}<ellipse cx="145" cy="103" rx="10" ry="4" fill="${c.gl}" transform="rotate(20 145 103)"/>
  <path d="M100 140 V40" stroke="${c.b2}" stroke-width="4"/><path d="M100 50 h14" stroke="${c.b2}" stroke-width="3"/>${lan(114,50,1,c,k,44)}${refl(110,176,c)}${refl(60,184,c)}`,
 kitelight:(c,k)=>`<path d="M150 200 Q120 150 104 108" stroke="${c.bo}" stroke-width="1" opacity=".5" fill="none"/>
  <path d="M100 20 L140 60 L100 100 L60 60Z" fill="${c.b2}"/><path d="M100 20 L100 100 M60 60 L140 60" stroke="${c.mt}" stroke-width="2"/><path d="M100 20 L140 60 L100 60Z" fill="${c.ac}" opacity=".75"/><path d="M68 60 L100 28 L132 60" stroke="${c.b}" stroke-width="1" fill="none"/>
  <path d="M100 100 q-10 20 4 34 q12 16 -2 30" stroke="${c.b2}" stroke-width="2" fill="none"/>${[0,1,2].map(i=>`<path d="M${98+i%2*6} ${118+i*16} l-6 4 l6 4" fill="${c.ac}"/>`).join('')}
  <path d="M92 96 L86 116 M108 96 L114 116" stroke="${c.mt}" stroke-width="1.5"/>${hatman(100,142,.7,c)}${lan(80,118,.8,c,k,40)}`,
 flarewing:(c,k)=>`${shadow}<path d="M30 52 Q100 40 170 52" stroke="${c.b2}" stroke-width="5" fill="none"/><path d="M100 46 L100 72" stroke="${c.mt}" stroke-width="4"/><rect x="92" y="40" width="16" height="10" rx="3" fill="${c.mt}"/>
  <path d="M60 120 Q60 76 100 74 Q140 76 140 120 Q120 134 100 134 Q80 134 60 120Z" fill="${c.b2}"/><path d="M68 116 Q100 128 132 116" stroke="${c.mt}" stroke-width="3" fill="none"/>
  <path d="M140 108 L182 96 L180 112Z" fill="${c.b}"/><path d="M176 86 L186 104 L176 122" stroke="${c.mt}" stroke-width="3" fill="none"/>${hatman(96,104,.8,c)}
  <path d="M60 110 L30 116" stroke="${c.mt}" stroke-width="4"/>${halo(28,116,26,k)}<circle cx="28" cy="116" r="6" fill="${c.gl}"/><path d="M28 116 L0 104 L0 128Z" fill="${c.gl}" opacity=".15"/><path d="M80 134 l-6 16 M120 134 l6 16 M68 150 h16 M116 150 h16" stroke="${c.mt}" stroke-width="3"/>`,
 dawnbringer:(c,k)=>`<path d="M60 200 L80 140 L120 140 L140 200Z" fill="${c.gl}" opacity=".12"/>
  <ellipse cx="100" cy="66" rx="92" ry="42" fill="${c.b2}"/>${[-60,-30,0,30,60].map(x=>`<path d="M${100+x} ${26+Math.abs(x)*.12} Q${100+x*1.15} 66 ${100+x} ${106-Math.abs(x)*.12}" stroke="${c.b}" stroke-width="3" fill="none"/>`).join('')}
  <rect x="44" y="50" width="22" height="16" fill="${c.ac}" opacity=".7"/><rect x="128" y="70" width="18" height="14" fill="${c.b}" opacity=".9"/><path d="M8 66 L-4 52 L-4 80Z" fill="${c.b}"/>
  <path d="M70 104 L76 120 M130 104 L124 120" stroke="${c.mt}" stroke-width="2"/><path d="M66 120 L134 120 L126 140 L74 140Z" fill="${c.b}"/>${[80,96,112].map(x=>`<rect x="${x}" y="124" width="8" height="8" fill="${c.gl}" opacity=".8"/>`).join('')}
  ${halo(100,150,70,k)}<path d="M88 140 L112 140 L106 152 L94 152Z" fill="${c.mt}"/>${fl(100,162,1,c,k,0)}${[30,170].map(x=>`<path d="M${x} 96 v14" stroke="${c.mt}" stroke-width="2"/>${lan(x,110,.6,c,k,24)}`).join('')}`,
 cottage:(c,k)=>`${bshadow}<path d="M40 176 L40 112 L160 112 L160 176Z" fill="${c.b}"/><path d="M28 116 L100 50 L172 116Z" fill="${c.b2}"/><path d="M28 116 L100 50 L172 116" stroke="${c.b}" stroke-width="3" fill="none"/>
  <rect x="128" y="56" width="16" height="40" fill="${c.b2}"/><path d="M136 56 q-6 -12 4 -22 q8 -10 0 -22" stroke="#ffffff14" stroke-width="8" fill="none"/>
  <rect x="56" y="126" width="26" height="24" fill="#120a04"/><path d="M58 128 h22 v20 h-22z" fill="${c.gl}" opacity=".2"/><path d="M60 128 v20 M68 128 v20 M76 128 v20" stroke="${c.gl}" stroke-width="1.5" opacity=".9"/><path d="M50 126 h8 v24 h-8z M80 126 h8 v24 h-8z" fill="${c.b2}"/>
  <path d="M106 176 v-36 h26 v36z" fill="#120a04"/><path d="M118 140 v36" stroke="${c.b2}" stroke-width="2"/><path d="M142 130 h10" stroke="${c.mt}" stroke-width="2"/>${lan(152,130,.7,c,k,34)}`,
 cistern:(c,k)=>`${bshadow}<ellipse cx="88" cy="168" rx="56" ry="12" fill="${c.b2}"/><rect x="32" y="84" width="112" height="84" fill="${c.b2}"/><ellipse cx="88" cy="84" rx="56" ry="12" fill="${c.b}"/>
  ${[100,130,158].map(y=>`<path d="M32 ${y} Q88 ${y+14} 144 ${y}" stroke="${c.mt}" stroke-width="5" fill="none"/>`).join('')}${[48,64,80,96,112,128].map(x=>`<path d="M${x} ${90+Math.abs(x-88)*.06} v76" stroke="${c.b}" stroke-width="1.5"/>`).join('')}
  <path d="M144 120 h20 v40" stroke="${c.mt}" stroke-width="5" fill="none"/><path d="M164 112 v-10 l14 -8" stroke="${c.mt}" stroke-width="4" fill="none"/><ellipse cx="164" cy="166" rx="10" ry="4" fill="#1a0e04"/>
  ${[[150,172],[176,176]].map(([x,y])=>`<ellipse cx="${x}" cy="${y-10}" rx="8" ry="11" fill="${c.b}"/><path d="M${x-8} ${y-14} h16 M${x-8} ${y-6} h16" stroke="${c.mt}" stroke-width="2"/>`).join('')}<path d="M70 72 v-30 h30" stroke="${c.b2}" stroke-width="4" fill="none"/>${lan(100,42,.9,c,k,40)}`,
 dockyard:(c,k)=>`${water(c,k,140)}${bshadow.replace('cy="178"','cy="146"')}<rect x="10" y="132" width="130" height="10" fill="${c.b2}"/>${[20,50,80,110].map(x=>`<path d="M${x} 142 v40" stroke="${c.b}" stroke-width="5"/>`).join('')}
  <path d="M16 132 L16 82 L60 54 L104 82 L104 132Z" fill="${c.b}"/><path d="M40 132 v-34 q20 -16 40 0 v34z" fill="#120a04"/><path d="M44 132 v-30 q16 -12 32 0 v30" fill="${c.gl}" opacity=".25"/>
  <path d="M150 182 L150 30 L190 30" stroke="${c.b2}" stroke-width="6" fill="none"/><path d="M150 60 L176 30" stroke="${c.b2}" stroke-width="3"/><path d="M186 30 v50" stroke="${c.bo}" stroke-width="1"/><path d="M180 80 h12 l-2 6 h-8z" fill="${c.mt}"/>
  <path d="M120 132 v-20 h10" stroke="${c.mt}" stroke-width="2" fill="none"/>${lan(130,112,.7,c,k,30)}${lan(150,40,.8,c,k,36)}${refl(130,150,c)}${refl(60,162,c)}`,
 aerie:(c,k)=>`${bshadow}<path d="M50 178 L80 60 L120 60 L150 178 M60 140 L140 140 M70 100 L130 100 M56 160 L132 104 M144 160 L68 104 M74 100 L120 64 M126 100 L80 64" stroke="${c.b2}" stroke-width="4" fill="none"/>
  <rect x="72" y="52" width="56" height="10" fill="${c.b}"/><circle cx="92" cy="170" r="12" fill="none" stroke="${c.mt}" stroke-width="4"/><path d="M92 170 l12 -12" stroke="${c.mt}" stroke-width="3"/><path d="M60 178 h80" stroke="${c.b}" stroke-width="6"/>
  <path d="M120 54 Q150 30 162 20" stroke="${c.bo}" stroke-width="1" opacity=".6" fill="none"/><path d="M162 4 L182 24 L162 44 L142 24Z" fill="${c.b2}"/><path d="M162 4 L182 24 L162 24Z" fill="${c.ac}" opacity=".75"/>
  ${lan(80,62,.7,c,k,30)}${lan(120,62,.7,c,k,30)}${hatman(100,52,.6,c)}`,
 foundry:(c,k)=>`${bshadow}<path d="M12 176 L12 96 L64 70 L116 96 L116 176Z" fill="${c.b2}"/><path d="M116 176 L116 110 L188 110 L188 176Z" fill="${c.b}"/>
  <rect x="140" y="30" width="26" height="80" fill="${c.b2}"/><path d="M136 30 h34" stroke="${c.mt}" stroke-width="4"/>${halo(153,26,28,k)}<path d="M153 24 q-10 -14 4 -22" stroke="${c.gl}" stroke-width="3" fill="none" opacity=".7"/><path d="M150 10 q-8 -10 6 -10" stroke="#ffffff14" stroke-width="10" fill="none"/>
  <path d="M34 176 v-44 q30 -24 60 0 v44z" fill="#120a04"/>${halo(64,160,54,k)}<path d="M40 176 v-40 q24 -18 48 0 v40z" fill="${c.gl}" opacity=".7"/>${[50,60,70,80].map(x=>`<path d="M${x} 176 v-44" stroke="${c.b}" stroke-width="3"/>`).join('')}
  <path d="M126 150 l18 -10 l18 10 l-18 10z" fill="${c.ac}"/><path d="M162 150 h18" stroke="${c.mt}" stroke-width="4"/>${[130,166].map(x=>`<rect x="${x}" y="122" width="10" height="12" fill="${c.gl}" opacity=".6"/>`).join('')}`,
 watchtower:(c,k,l=1)=>`<ellipse cx="100" cy="182" rx="${26+l*4}" ry="6" fill="#000" opacity=".55"/><path d="M${84-l*3} 180 L${90-l} ${70-l*12} L${110+l} ${70-l*12} L${116+l*3} 180Z" fill="${l>1?c.b2:c.b}"/>
  ${l>1?[150,120,96].map(y=>`<path d="M${86-l*2} ${y} h${28+l*4}" stroke="${c.b}" stroke-width="2"/>`).join(''):`<path d="M88 176 L110 120 M112 176 L90 120 M92 120 L108 80" stroke="${c.b2}" stroke-width="2"/>`}
  <rect x="${82-l*2}" y="${50-l*12}" width="${36+l*4}" height="22" fill="#2a1406"/>${fl(100,66-l*12,.9+l*.15,c,k,50+l*12)}<path d="M${82-l*2} ${50-l*12} v22 M${118+l*2} ${50-l*12} v22 M100 ${50-l*12} v22" stroke="${c.b}" stroke-width="2"/>
  <path d="M${76-l*2} ${50-l*12} L100 ${26-l*14} L${124+l*2} ${50-l*12}Z" fill="${c.b}"/><path d="M${78-l*2} ${72-l*12} h${44+l*4}" stroke="${c.mt}" stroke-width="4"/>
  ${l>1?`<rect x="94" y="${120-l*4}" width="12" height="16" fill="#000"/>`:''}${l>2?`${[80,120].map(x=>`<rect x="${x-4}" y="${30-l*12}" width="8" height="10" fill="${c.b}"/>`).join('')}<path d="M100 ${26-l*14} v-12" stroke="${c.mt}" stroke-width="2"/><path d="M100 ${14-l*14} l14 4 l-14 4z" fill="${c.ac}"/><path d="M${110+l} 100 h14" stroke="${c.mt}" stroke-width="2"/>${lan(124+l,100,.6,c,k,26)}`:''}`,
 sunforge:(c,k)=>`<path d="M84 0 L116 0 L108 70 L92 70Z" fill="${c.gl}" opacity=".18"/>${bshadow}<path d="M20 176 L40 120 L160 120 L180 176Z" fill="${c.b2}"/>
  <path d="M46 120 L76 40 M154 120 L124 40 M60 84 L140 84" stroke="${c.mt}" stroke-width="6"/><path d="M76 40 L124 40" stroke="${c.mt}" stroke-width="8"/>
  ${halo(100,70,70,k)}<ellipse cx="100" cy="70" rx="30" ry="12" fill="${c.gl}" opacity=".9"/><ellipse cx="100" cy="70" rx="30" ry="12" fill="none" stroke="${c.mt}" stroke-width="5"/><ellipse cx="94" cy="67" rx="10" ry="3" fill="#fff" opacity=".7"/>
  <path d="M60 176 v-30 h80 v30z" fill="#120a04"/>${[70,90,110,130].map(x=>`<rect x="${x-4}" y="152" width="8" height="18" fill="${c.gl}" opacity=".6"/>`).join('')}${[30,170].map(x=>`<path d="M${x} 140 v-30" stroke="${c.mt}" stroke-width="3"/>${lan(x,110,.7,c,k,30)}`).join('')}`,
});

// heavy-armour units: riveted iron plate (Watch)
const rivets = (pts,c) => pts.map(([x,y])=>`<circle cx="${x}" cy="${y}" r="1.6" fill="#a89a80"/>`).join('');
{ const f = A.brazier; A.brazier = (c,k) => f(c,k) + `<path d="M58 118 Q96 104 132 116 L128 140 Q96 150 62 142Z" fill="#4e4a44" stroke="#2a2622" stroke-width="2"/><path d="M62 128 Q96 120 130 128" stroke="#2a2622" stroke-width="1.5" fill="none"/>${rivets([[68,124],[84,120],[100,118],[116,120],[124,124]],c)}<path d="M146 92 L160 88 L164 98 L150 102Z" fill="#4e4a44"/>`; }
{ const f = A.lightbearer; A.lightbearer = (c,k) => f(c,k) + `${rivets([[80,110],[92,108],[108,108],[120,110],[80,140],[120,140]],c)}<path d="M76 122 h48" stroke="#2a2622" stroke-width="2"/>`; }
{ const f = A.lampguard; A.lampguard = f; }

export const WATCH = A;
export const WATCH_PAL = {bg:'#070605',g1:'#0d0b09',g2:'#17120d',b:'#1e1813',b2:'#3a2e22',gl:'#ffb347',ac:'#8c2f1e',bo:'#d9c7a8',mt:'#6b5a3e'};
export const WATCH_DEFS = `<radialGradient id="hA"><stop offset="0" stop-color="#ffb347" stop-opacity=".75"/><stop offset=".35" stop-color="#ffb347" stop-opacity=".22"/><stop offset="1" stop-color="#ffb347" stop-opacity="0"/></radialGradient>`;
