// @ts-nocheck
// Ink & Ember art (2026-12-20): hand-inked versions of some Watch and Taken drawings, same concept space as watch.js
// (200x200, feet at 100,180). Generated from /mnt/project-files/concept-art/ink-ember/ (newart.mjs, modular.mjs).
const K = '#15100c';
const DEFS = `
<filter id="ink" x="-15%" y="-15%" width="130%" height="130%"><feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="2" seed="4" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="3.2" xChannelSelector="R" yChannelSelector="G"/></filter>
<filter id="scrib" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence type="turbulence" baseFrequency="0.09" numOctaves="2" seed="9" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="4.2" xChannelSelector="R" yChannelSelector="G"/></filter>
<filter id="soft"><feGaussianBlur stdDeviation="1.2"/></filter>
<pattern id="hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(38)"><line x1="0" y1="0" x2="0" y2="5" stroke="${K}" stroke-width="1.3"/></pattern>
<pattern id="hatch2" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(-50)"><line x1="0" y1="0" x2="0" y2="5" stroke="${K}" stroke-width="1.1"/></pattern>
<pattern id="dhatch" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(30)"><line x1="0" y1="0" x2="0" y2="9" stroke="#000" stroke-width="2.2" opacity=".55"/></pattern>
<pattern id="dhatch2" width="11" height="11" patternUnits="userSpaceOnUse" patternTransform="rotate(-40)"><line x1="0" y1="0" x2="0" y2="11" stroke="#000" stroke-width="2" opacity=".5"/></pattern>
<radialGradient id="amb"><stop offset="0" stop-color="#ffc66a" stop-opacity=".75"/><stop offset=".35" stop-color="#f2a541" stop-opacity=".25"/><stop offset="1" stop-color="#f2a541" stop-opacity="0"/></radialGradient>
<radialGradient id="pale"><stop offset="0" stop-color="#f4f7ff" stop-opacity=".9"/><stop offset="1" stop-color="#f4f7ff" stop-opacity="0"/></radialGradient>
<filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="3" seed="2"/><feColorMatrix values="0 0 0 0 0.08  0 0 0 0 0.06  0 0 0 0 0.04  0 0 0 0.9 -0.35"/></filter>`;
const flame = (x,y,s=1) => `<path d="M${x} ${y-14*s} C${x+7*s} ${y-5*s} ${x+6*s} ${y+4*s} ${x} ${y+5*s} C${x-6*s} ${y+4*s} ${x-7*s} ${y-5*s} ${x} ${y-14*s}Z" fill="#f2a541" stroke="${K}" stroke-width="${1.6*s}"/><path d="M${x} ${y-6*s} C${x+3*s} ${y-1*s} ${x+2.5*s} ${y+3*s} ${x} ${y+3.5*s} C${x-2.5*s} ${y+3*s} ${x-3*s} ${y-1*s} ${x} ${y-6*s}Z" fill="#fff1c4"/>`;
const cage = (x,y,s=1) => `<path d="M${x} ${y-4*s} v4" stroke="${K}" stroke-width="${2*s}"/><path d="M${x-8*s} ${y+3*s} L${x-5*s} ${y-1*s} H${x+5*s} L${x+8*s} ${y+3*s}Z" fill="${K}"/><rect x="${x-7*s}" y="${y+3*s}" width="${14*s}" height="${17*s}" fill="#f2a541" stroke="${K}" stroke-width="${2*s}"/>${flame(x,y+15*s,.55*s)}<path d="M${x-2.5*s} ${y+3*s} v17 M${x+2.5*s} ${y+3*s} v${17*s}" stroke="${K}" stroke-width="${1.4*s}"/><path d="M${x-9*s} ${y+20*s} H${x+9*s} L${x+6*s} ${y+24*s} H${x-6*s}Z" fill="${K}"/>`;
const halo = (x,y,r,id='amb') => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#${id})"/>`;
const shadow = (rx=38) => `<ellipse cx="102" cy="184" rx="${rx}" ry="7" fill="url(#hatch)" opacity=".85"/>`;

const ART = {
lampguard: () => `${halo(86,152,34)}${shadow()}<g filter="url(#ink)">
<path d="M137 192 L147 14" stroke="${K}" stroke-width="4.5" stroke-linecap="round"/>
<path d="M147 18 Q167 22 163 50 Q153 38 142 43 Z" fill="#8a877b" stroke="${K}" stroke-width="2.6" stroke-linejoin="round"/><path d="M149 22 Q160 28 159 42" stroke="${K}" stroke-width="1" fill="none"/><path d="M146 18 L150 -4 L142 16Z" fill="${K}"/>
<path d="M93 184 L95 150 M109 184 L106 150" stroke="${K}" stroke-width="5" stroke-linecap="round"/>
<path d="M85 187 Q89 178 97 181 L98 187Z M104 187 L104 181 Q113 178 117 187Z" fill="${K}"/>
<path d="M80 156 Q82 118 88 96 Q100 90 112 96 Q120 120 124 158 L117 152 L111 161 L104 152 L97 162 L90 152 L84 160 Z" fill="#a08a2c" stroke="${K}" stroke-width="3" stroke-linejoin="round"/>
<path d="M105 97 Q118 106 123 157 L111 161 L104 152 Z" fill="url(#hatch)" opacity=".8"/>
<path d="M100 101 v48" stroke="${K}" stroke-width="1.6" stroke-dasharray="3 4"/>
<path d="M84 128 Q102 133 121 126" stroke="${K}" stroke-width="4.5" fill="none"/><rect x="98" y="126" width="8" height="7" fill="#9a8b5e" stroke="${K}" stroke-width="1.6"/>
<path d="M110 99 Q128 102 141 99 L142 108 Q126 114 111 110Z" fill="#a08a2c" stroke="${K}" stroke-width="2.6" stroke-linejoin="round"/><circle cx="143" cy="104" r="4.5" fill="#d8cba8" stroke="${K}" stroke-width="2"/>
<path d="M88 99 Q78 118 81 134 L88 134 Q88 118 95 106Z" fill="#a08a2c" stroke="${K}" stroke-width="2.6" stroke-linejoin="round"/><circle cx="85" cy="136" r="3.8" fill="#d8cba8" stroke="${K}" stroke-width="1.8"/>
${cage(85,142,.8)}
<path d="M86 96 Q100 107 114 96 L112 89 Q100 96 88 89Z" fill="#5c4e1a" stroke="${K}" stroke-width="2.5"/>
<path d="M92 66 Q90 88 100 93 Q110 88 108 66 Z" fill="#d8cba8" stroke="${K}" stroke-width="2.5"/>
<path d="M92 66 L108 66 L108 71 Q100 75 92 71Z" fill="url(#hatch)"/>
<circle cx="96" cy="75" r="2.6" fill="${K}"/><circle cx="104.5" cy="74.5" r="1.7" fill="${K}"/>
<path d="M96.5 85 q3.5 1.6 7 -0.6" stroke="${K}" stroke-width="1.4" fill="none"/><path d="M95 81 l1 0 M98 88 l1 0 M103 88 l1 0" stroke="${K}" stroke-width="1.2"/>
<path d="M66 69 Q100 55 136 62 Q130 71 100 71 Q80 73 66 69Z" fill="#2f3340" stroke="${K}" stroke-width="3" stroke-linejoin="round"/>
<path d="M85 65 Q83 46 97 41 Q112 38 116 50 Q117 57 115 63 Z" fill="#2f3340" stroke="${K}" stroke-width="3" stroke-linejoin="round"/><path d="M104 41 Q110 46 112 60" stroke="${K}" stroke-width="1.2" fill="none"/>
<path d="M85 58 Q100 53 115 57" stroke="#b0402a" stroke-width="4.5"/><path d="M85 58 Q100 53 115 57" stroke="${K}" stroke-width="1" fill="none" transform="translate(0 2.6)"/>
</g>`,

lightbearer: () => `${halo(150,40,78)}${shadow(42)}<g filter="url(#ink)">
<path d="M90 185 L95 160 L90 146 M111 185 L109 161 L114 147" stroke="${K}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
<path d="M83 188 Q87 180 95 183 L96 188Z M105 188 L105 183 Q114 180 118 188Z" fill="${K}"/>
<path d="M79 106 Q70 30 112 8 Q134 -4 151 9" stroke="${K}" stroke-width="5.5" fill="none" stroke-linecap="round"/><path d="M95 30 l-6 -3 M104 18 l-4 -6" stroke="${K}" stroke-width="2.5"/>
<path d="M68 110 L86 103 L90 142 L72 147Z" fill="#4a3a28" stroke="${K}" stroke-width="2.8" stroke-linejoin="round"/><path d="M68 110 L77 107 L81 145 L72 147Z" fill="url(#hatch)"/><path d="M70 124 L88 119" stroke="#b0402a" stroke-width="3"/>
<path d="M76 151 Q69 112 96 100 Q125 95 129 130 Q131 151 121 157 L113 150 L105 159 L95 150 L85 158Z" fill="#7a5230" stroke="${K}" stroke-width="3" stroke-linejoin="round"/>
<path d="M108 100 Q127 102 129 130 Q131 151 121 157 L113 150Z" fill="url(#hatch)" opacity=".8"/>
<path d="M85 109 Q101 96 121 108 L123 128 Q103 120 83 128Z" fill="#8a939a" stroke="${K}" stroke-width="2.6" stroke-linejoin="round"/>
${[[90,110],[101,105],[113,107],[89,123],[117,124]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="1.7" fill="${K}"/>`).join('')}
<path d="M103 112 Q90 98 84 82" stroke="${K}" stroke-width="8" stroke-linecap="round" fill="none"/><path d="M103 112 Q90 98 84 82" stroke="#7a5230" stroke-width="3.5" stroke-linecap="round" fill="none"/><circle cx="83" cy="80" r="4.2" fill="#d8cba8" stroke="${K}" stroke-width="1.8"/>
<path d="M113 104 Q130 91 143 107 Q146 125 133 131 Q120 129 116 118Z" fill="#4a3a28" stroke="${K}" stroke-width="2.8" stroke-linejoin="round"/>
<ellipse cx="134" cy="118" rx="6.5" ry="8.5" fill="#d8cba8" stroke="${K}" stroke-width="2"/>
<circle cx="131" cy="115" r="3.6" fill="#f2a541" stroke="${K}" stroke-width="2.2"/><circle cx="139" cy="115" r="3.2" fill="#f2a541" stroke="${K}" stroke-width="2.2"/><path d="M134.6 115 h1" stroke="${K}" stroke-width="2"/>
<path d="M132 125 q3 1 5 -0.5" stroke="${K}" stroke-width="1.3" fill="none"/>
<path d="M151 9 v9" stroke="${K}" stroke-width="2.6"/>
<path d="M137 22 L142 16 H160 L165 22Z" fill="${K}"/><rect x="139" y="22" width="24" height="32" fill="#f2a541" stroke="${K}" stroke-width="2.8"/>${flame(151,46,.85)}
<path d="M145 22 v32 M151 22 v6 M157 22 v32" stroke="${K}" stroke-width="2"/><path d="M136 54 H166 L161 60 H141Z" fill="${K}"/>
</g>`,

wick: () => `${halo(100,112,48)}${halo(100,52,26)}${shadow(40)}<g filter="url(#ink)">
<path d="M70 185 Q78 130 86 98 Q100 86 114 98 Q122 130 132 185 L124 179 L118 187 L110 179 L102 188 L94 179 L86 187 L78 179Z" fill="#2c2521" stroke="${K}" stroke-width="3" stroke-linejoin="round"/>
<path d="M106 98 Q120 130 132 185 L124 179 L118 187 L110 179Z" fill="url(#hatch)" opacity=".9"/>
<path d="M74 182 L78 179 L86 187 L94 179 L102 188 L110 179 L118 187 L124 179 L129 182" stroke="#e0622a" stroke-width="1.6" fill="none" stroke-dasharray="4 3"/>
${[[80,176],[97,183],[115,181],[126,174],[90,170]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="1.4" fill="#ff9a3a"/>`).join('')}
<path d="M94 100 L97 172 L105 172 L108 100Z" fill="#b2302a" stroke="${K}" stroke-width="2.4"/><path d="M101 100 L105 172 L101 172Z" fill="url(#hatch)"/>
<path d="M88 104 Q72 122 88 131 L101 125Z" fill="#2c2521" stroke="${K}" stroke-width="2.6" stroke-linejoin="round"/><path d="M114 104 Q130 122 114 131 L101 125Z" fill="#2c2521" stroke="${K}" stroke-width="2.6" stroke-linejoin="round"/>
<ellipse cx="94" cy="125" rx="6" ry="4.5" fill="#e8dfca" stroke="${K}" stroke-width="1.8"/><ellipse cx="108" cy="125" rx="6" ry="4.5" fill="#e8dfca" stroke="${K}" stroke-width="1.8"/>
${flame(101,119,1.05)}
<path d="M80 102 Q78 56 100 49 Q122 56 120 102 Q100 93 80 102Z" fill="#2c2521" stroke="${K}" stroke-width="3" stroke-linejoin="round"/>
<path d="M88 64 Q100 59 112 64 L111 93 Q100 98 89 93Z" fill="#e8dfca" stroke="${K}" stroke-width="2.4"/>
<path d="M92 76 q3.5 2.6 7 0 M102 76 q3.5 2.6 7 0" stroke="${K}" stroke-width="1.8" fill="none"/>
<path d="M95.5 79 q-1 5 0.4 10" stroke="${K}" stroke-width="1.1" fill="none"/><path d="M98 88 q2.5 1 5 0" stroke="${K}" stroke-width="1.3" fill="none"/>
<path d="M84 58 Q100 50 116 58" stroke="#6b5a3e" stroke-width="5" fill="none"/><path d="M84 58 Q100 50 116 58" stroke="${K}" stroke-width="1.2" fill="none"/>
${[[88,56,9],[100,52,14],[112,56,9]].map(([x,y,h])=>`<rect x="${x-2.8}" y="${y-h}" width="5.6" height="${h}" fill="#e8dfca" stroke="${K}" stroke-width="1.6"/><path d="M${x+2.8} ${y-h+2} q2 4 0 7" stroke="#e8dfca" stroke-width="2" fill="none"/>${flame(x,y-h-1,.42)}`).join('')}
</g>`,

shade: () => `${halo(100,30,22,'pale')}<ellipse cx="102" cy="185" rx="34" ry="6" fill="url(#hatch)" opacity=".7"/><g filter="url(#scrib)">
<path d="M93 185 L97 142 L90 106 M110 185 L105 142 L109 106" stroke="#0b0908" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
<path d="M86 110 Q82 72 97 54 Q111 47 118 63 Q125 92 114 112 Q100 118 86 110Z" fill="#0b0908" stroke="${K}" stroke-width="2"/>
<path d="M91 64 Q67 100 63 152 M116 67 Q142 110 147 162" stroke="#0b0908" stroke-width="4.5" stroke-linecap="round" fill="none"/>
${[-30,-12,6,22].map(a=>`<path d="M63 152 l${(Math.sin(a*Math.PI/180)*15).toFixed(1)} ${(Math.cos(a*Math.PI/180)*15).toFixed(1)}" stroke="#0b0908" stroke-width="1.8" stroke-linecap="round"/>`).join('')}
${[-26,-8,10].map(a=>`<path d="M147 162 l${(Math.sin(a*Math.PI/180)*12).toFixed(1)} ${(Math.cos(a*Math.PI/180)*12).toFixed(1)}" stroke="#0b0908" stroke-width="1.8" stroke-linecap="round"/>`).join('')}
<path d="M150 170 v4" stroke="#57534c" stroke-width="1.5"/><rect x="143" y="174" width="13" height="15" fill="#050404" stroke="#5a564f" stroke-width="1.8"/><path d="M147.5 174 v15 M151.5 174 v15" stroke="#5a564f" stroke-width="1.2"/>
<ellipse cx="101" cy="34" rx="15" ry="23" transform="rotate(-16 101 34)" fill="#0b0908"/>
<path d="M82 39 Q99 64 122 30 Q102 53 82 39Z" fill="#f1eee6" stroke="${K}" stroke-width="1.3"/>
${[89,93,97,101,105,109,113].map((x,i)=>`<path d="M${x} ${43+Math.sin(i/6*Math.PI)*6 - i*0.9} v${4+Math.sin(i/6*Math.PI)*3}" stroke="${K}" stroke-width="1.1"/>`).join('')}
${[[84,80,-9,4],[118,78,8,-3],[82,96,-7,2],[121,98,7,3],[88,60,-6,-5],[113,52,6,-6],[96,14,-2,-7],[108,15,3,-7]].map(([x,y,dx,dy])=>`<path d="M${x} ${y} l${dx} ${dy}" stroke="#0b0908" stroke-width="1.6" stroke-linecap="round"/>`).join('')}
</g><circle cx="94" cy="29" r="2" fill="#f4f7ff"/><circle cx="106.5" cy="25.5" r="1.6" fill="#f4f7ff"/>`,
};

const BEACON = () => `${halo(152,34,140)}<ellipse cx="150" cy="262" rx="134" ry="18" fill="url(#hatch)" opacity=".85"/>
<g filter="url(#ink)">
<path d="M40 263 L45 162 L108 156 L111 263Z" fill="#6e4b30" stroke="${K}" stroke-width="3" stroke-linejoin="round"/>
<path d="M78 158 L108 156 L111 263 L80 263Z" fill="url(#hatch)" opacity=".55"/>
${[54,64,74,86,96].map(x=>`<path d="M${x} 162 L${x+1} 262" stroke="${K}" stroke-width="1.1" opacity=".65"/>`).join('')}
<path d="M24 166 L77 92 L124 154 L112 158 L77 110 L36 169Z" fill="#2f3a52" stroke="${K}" stroke-width="3" stroke-linejoin="round"/>
<path d="M36 169 L77 110 L112 158 L45 162Z" fill="#2f3a52" stroke="${K}" stroke-width="2.6"/><path d="M36 169 L77 110 L112 158 L45 162Z" fill="url(#hatch2)" opacity=".7"/>
<path d="M60 135 l8 -2 M70 124 l9 -2 M84 132 l8 0 M52 150 l10 -1 M90 146 l9 0" stroke="${K}" stroke-width="1.4"/>
<path d="M54 186 L76 184 L77 210 L55 213Z" fill="#f2a541" stroke="${K}" stroke-width="2.8"/><path d="M65.5 185 L66 212 M54.5 199 L76.5 197" stroke="${K}" stroke-width="2"/>
<path d="M84 222 L101 221 L102 242 L85 244Z" fill="#c7782c" stroke="${K}" stroke-width="2.6"/><path d="M93 221.5 L93.5 243" stroke="${K}" stroke-width="2"/>
<rect x="52" y="226" width="22" height="9" transform="rotate(-7 63 230)" fill="#8a6a42" stroke="${K}" stroke-width="1.8"/>
<path d="M188 263 L191 152 L259 158 L262 263Z" fill="#6e4b30" stroke="${K}" stroke-width="3" stroke-linejoin="round"/>
<path d="M226 155 L259 158 L262 263 L228 263Z" fill="url(#hatch)" opacity=".7"/>
${[202,213,224,238,249].map(x=>`<path d="M${x} 156 L${x} 262" stroke="${K}" stroke-width="1.1" opacity=".65"/>`).join('')}
<path d="M178 156 L229 84 L280 162 L266 163 L229 104 L190 160Z" fill="#2f3a52" stroke="${K}" stroke-width="3" stroke-linejoin="round"/>
<path d="M190 160 L229 104 L266 163Z" fill="#2f3a52" stroke="${K}" stroke-width="2.6"/><path d="M190 160 L229 104 L266 163Z" fill="url(#hatch2)" opacity=".7"/>
<path d="M229 84 L233 70 L238 74" stroke="${K}" stroke-width="2.4" fill="none"/>
<path d="M205 182 L226 180 L227 204 L206 206Z" fill="#f2a541" stroke="${K}" stroke-width="2.8"/><path d="M216 181 L216.5 205 M205.5 193 L226.5 192" stroke="${K}" stroke-width="2"/>
<path d="M232 214 L250 216 L249 238 L231 236Z" fill="#2a1d12" stroke="${K}" stroke-width="2.6"/><path d="M232 214 L250 216 L249 238 L231 236Z" fill="url(#hatch)"/>
<path d="M240 196 l14 -6 M243 202 l13 -5" stroke="${K}" stroke-width="2.2"/>
<path d="M117 263 L123 70 L177 66 L185 263Z" fill="#5e4630" stroke="${K}" stroke-width="3.2" stroke-linejoin="round"/>
<path d="M152 68 L177 66 L185 263 L156 263Z" fill="url(#hatch)" opacity=".7"/>
${[100,130,160,190,222].map(y=>`<path d="M${121+ (y-70)*0.03} ${y} L${178+(y-70)*0.04} ${y-2}" stroke="${K}" stroke-width="1.3" opacity=".7"/>`).join('')}
<path d="M138 120 Q150 106 162 119 L162 146 L138 147Z" fill="#f2a541" stroke="${K}" stroke-width="2.8"/><path d="M150 112 V147 M138 132 H162" stroke="${K}" stroke-width="2"/>
<path d="M135 263 L137 214 Q151 194 167 212 L168 263Z" fill="#1b130c" stroke="${K}" stroke-width="3"/><path d="M151 207 L152 263" stroke="#f2a541" stroke-width="2.2"/><circle cx="160" cy="240" r="2" fill="#a58a4a"/>
<path d="M118 70 L182 64 L184 22 L120 28Z" fill="#f2a541" stroke="${K}" stroke-width="3"/>
${flame(151,54,1.6)}
<path d="M135 27 L134 69 M151 25.5 V67 M167 24 L168 66" stroke="${K}" stroke-width="3.2"/>
<path d="M112 72 L188 64" stroke="${K}" stroke-width="5"/><path d="M114 30 L190 22" stroke="${K}" stroke-width="5"/>
<path d="M108 32 L194 22 L158 -42 Z" fill="#2f3a52" stroke="${K}" stroke-width="3" stroke-linejoin="round"/><path d="M152 -30 L194 22 L130 29Z" fill="url(#hatch2)" opacity=".6"/>
<path d="M158 -42 Q168 -54 179 -50" stroke="${K}" stroke-width="3" fill="none" stroke-linecap="round"/>
<path d="M173 -55 q4 -7 10 -4 l5 -3 l-2 5 q3 3 -1 6 l-10 1 z" fill="${K}"/><circle cx="182" cy="-57" r="0.9" fill="#f2a541"/>
<path d="M120 263 L119 228 M180 263 L182 230" stroke="${K}" stroke-width="3.5"/>${cage(119,226,.75)}${cage(182,228,.75)}
${[[22,264,18],[30,262,22],[272,262,20],[282,264,16]].map(([x,y,h])=>`<path d="M${x} ${y} L${x+1} ${y-h} L${x+3} ${y-h-4} L${x+4} ${y}" fill="#6e4b30" stroke="${K}" stroke-width="2"/>`).join('')}
<path d="M14 264 Q10 210 2 190 M8 222 Q-6 208 -10 196 M6 206 Q18 192 20 180" stroke="${K}" stroke-width="3.5" fill="none" stroke-linecap="round"/>
</g>`;

const MOD = (() => {
const WALL='#6e4b30', TOWER='#5e4630', ROOF='#2f3a52', AMB='#f2a541', STONE='#7b7d78';
const win=(pts,lit=true)=>{const [a,b,c,d]=pts; return `<path d="M${a} L${b} L${c} L${d}Z" fill="${lit?AMB:'#2a1d12'}" stroke="${K}" stroke-width="2.6"/>`;};
const stones=(x1,x2,y,rows=2)=>{let s='';for(let r=0;r<rows;r++){const yy=y-r*9;for(let x=x1+(r%2)*7;x<x2-4;x+=14)s+=`<rect x="${x}" y="${yy-9}" width="13" height="9" rx="2" fill="${STONE}" stroke="${K}" stroke-width="1.5"/>`;}return s;};
const P = {
 shadow:()=>`<ellipse cx="150" cy="264" rx="150" ry="20" fill="url(#hatch)" opacity=".85"/>`,
 leftWing:(L)=>`<path d="M40 263 L45 162 L108 156 L111 263Z" fill="${WALL}" stroke="${K}" stroke-width="3" stroke-linejoin="round"/><path d="M78 158 L108 156 L111 263 L80 263Z" fill="url(#hatch)" opacity=".55"/>
 ${[54,64,74,86,96].map(x=>`<path d="M${x} 162 L${x+1} 262" stroke="${K}" stroke-width="1.1" opacity=".65"/>`).join('')}
 <path d="M24 166 L77 92 L124 154 L112 158 L77 110 L36 169Z" fill="${ROOF}" stroke="${K}" stroke-width="3" stroke-linejoin="round"/><path d="M36 169 L77 110 L112 158 L45 162Z" fill="${ROOF}" stroke="${K}" stroke-width="2.6"/><path d="M36 169 L77 110 L112 158 L45 162Z" fill="url(#hatch2)" opacity=".7"/>
 ${win(['54 186','76 184','77 210','55 213'])}<path d="M65.5 185 L66 212 M54.5 199 L76.5 197" stroke="${K}" stroke-width="2"/>
 ${win(['84 222','101 221','102 242','85 244'])}
 ${L>=2?stones(42,110,263,L>=3?6:3):''}${L>=2?`<path d="M48 140 L49 116 L60 115 L60 128Z" fill="${STONE}" stroke="${K}" stroke-width="2.4"/><path d="M54 112 q-8 -10 2 -18 q8 -8 0 -18 M58 100 q6 -6 2 -12" stroke="#cfc6b4" stroke-width="2" fill="none" opacity=".6"/>`:''}${L>=3?`<path d="M58 170 L72 169 L72 214 L65 206 L58 214Z" fill="#b0402a" stroke="${K}" stroke-width="2.2"/><circle cx="65" cy="184" r="3.5" fill="${AMB}" stroke="${K}" stroke-width="1.2"/>`:''}${L>=3?`<path d="M62 128 L72 126 L73 140 L63 141Z" fill="${AMB}" stroke="${K}" stroke-width="2"/><path d="M58 132 L67 118 L77 130" fill="${ROOF}" stroke="${K}" stroke-width="2"/>`:''}`,
 rightWing:(L)=>`<path d="M188 263 L191 152 L259 158 L262 263Z" fill="${WALL}" stroke="${K}" stroke-width="3" stroke-linejoin="round"/><path d="M226 155 L259 158 L262 263 L228 263Z" fill="url(#hatch)" opacity=".7"/>
 ${[202,213,224,238,249].map(x=>`<path d="M${x} 156 L${x} 262" stroke="${K}" stroke-width="1.1" opacity=".65"/>`).join('')}
 <path d="M178 156 L229 84 L280 162 L266 163 L229 104 L190 160Z" fill="${ROOF}" stroke="${K}" stroke-width="3" stroke-linejoin="round"/><path d="M190 160 L229 104 L266 163Z" fill="${ROOF}" stroke="${K}" stroke-width="2.6"/><path d="M190 160 L229 104 L266 163Z" fill="url(#hatch2)" opacity=".7"/>
 ${win(['205 182','226 180','227 204','206 206'])}<path d="M216 181 L216.5 205 M205.5 193 L226.5 192" stroke="${K}" stroke-width="2"/>${win(['232 214','250 216','249 238','231 236'],L>=2)}
 ${L>=2?stones(190,262,263,L>=3?6:3):''}${L>=3?`<path d="M236 166 L250 167 L250 210 L243 202 L236 210Z" fill="#b0402a" stroke="${K}" stroke-width="2.2"/><circle cx="243" cy="180" r="3.5" fill="${AMB}" stroke="${K}" stroke-width="1.2"/>`:''}${L>=3?`<path d="M222 126 L232 127 L232 141 L222 140Z" fill="${AMB}" stroke="${K}" stroke-width="2"/><path d="M218 130 L227 116 L237 131" fill="${ROOF}" stroke="${K}" stroke-width="2"/>`:''}`,
 barracksWing:()=>`<path d="M186 263 L189 140 L290 148 L294 263Z" fill="${WALL}" stroke="${K}" stroke-width="3" stroke-linejoin="round"/><path d="M244 144 L290 148 L294 263 L246 263Z" fill="url(#hatch)" opacity=".7"/>
 ${[200,212,224,236,256,268,280].map(x=>`<path d="M${x} 146 L${x} 262" stroke="${K}" stroke-width="1.1" opacity=".65"/>`).join('')}
 <path d="M176 146 L242 62 L306 152 L292 153 L242 82 L188 150Z" fill="${ROOF}" stroke="${K}" stroke-width="3" stroke-linejoin="round"/><path d="M188 150 L242 82 L292 153Z" fill="${ROOF}" stroke="${K}" stroke-width="2.6"/><path d="M188 150 L242 82 L292 153Z" fill="url(#hatch2)" opacity=".7"/>
 ${win(['200 176','220 175','221 198','201 199'])}${win(['258 178','278 180','277 202','257 200'])}
 <path d="M226 263 L227 222 Q242 206 258 222 L258 263Z" fill="#1b130c" stroke="${K}" stroke-width="2.8"/><path d="M242 216 V263" stroke="${AMB}" stroke-width="2"/>
 <path d="M242 62 V20" stroke="${K}" stroke-width="3"/><path d="M242 22 Q262 16 272 26 Q260 32 266 44 Q252 38 242 44Z" fill="#b0402a" stroke="${K}" stroke-width="2.4"/><circle cx="255" cy="32" r="4" fill="${AMB}" stroke="${K}" stroke-width="1.4"/>
 <path d="M312 264 V226 M300 236 H324" stroke="${K}" stroke-width="3.5"/><circle cx="312" cy="220" r="7" fill="#c9a86a" stroke="${K}" stroke-width="2.4"/><path d="M304 240 Q312 252 320 240" fill="#c9a86a" stroke="${K}" stroke-width="2"/>`,
 tower:(L)=>`<path d="M117 263 L123 70 L177 66 L185 263Z" fill="${TOWER}" stroke="${K}" stroke-width="3.2" stroke-linejoin="round"/><path d="M152 68 L177 66 L185 263 L156 263Z" fill="url(#hatch)" opacity=".7"/>
 ${[100,130,160,190,222].map(y=>`<path d="M${121+(y-70)*0.03} ${y} L${178+(y-70)*0.04} ${y-2}" stroke="${K}" stroke-width="1.3" opacity=".7"/>`).join('')}
 ${L>=2?`${stones(118,185,263,L>=3?10:5)}<path d="M120 172 L182 168 M121 110 L179 106" stroke="#3a3a3a" stroke-width="4"/>${[126,146,166].map(x=>`<circle cx="${x}" cy="${170-(x-120)*0.06}" r="1.6" fill="#b8b2a2"/>`).join('')}`:''}
 ${L>=3?`<path d="M117 263 L104 263 L116 150 Z M185 263 L198 263 L183 150Z" fill="${STONE}" stroke="${K}" stroke-width="2.6"/><path d="M106 240 L118 238 M108 210 L117 208 M196 240 L184 238 M194 210 L184 208" stroke="${K}" stroke-width="1.4"/>`:''}
 <path d="M138 120 Q150 106 162 119 L162 146 L138 147Z" fill="${AMB}" stroke="${K}" stroke-width="2.8"/><path d="M150 112 V147 M138 132 H162" stroke="${K}" stroke-width="2"/>
 <path d="M135 263 L137 214 Q151 194 167 212 L168 263Z" fill="#1b130c" stroke="${K}" stroke-width="3"/><path d="M151 207 L152 263" stroke="${AMB}" stroke-width="2.2"/>
 <path d="M118 70 L182 64 L184 22 L120 28Z" fill="${AMB}" stroke="${K}" stroke-width="3"/>${flame(151,54,1.6+(L-1)*0.25)}
 <path d="M135 27 L134 69 M151 25.5 V67 M167 24 L168 66" stroke="${K}" stroke-width="3.2"/><path d="M112 72 L188 64" stroke="${K}" stroke-width="5"/><path d="M114 30 L190 22" stroke="${K}" stroke-width="5"/>${L>=3?`<path d="M112 50 L96 52 M188 44 L204 42" stroke="${K}" stroke-width="3"/>${cage(96,54,.7)}${cage(204,44,.7)}`:''}`,
 spire:(L)=>`<path d="M108 32 L194 22 L158 -42 Z" fill="${ROOF}" stroke="${K}" stroke-width="3" stroke-linejoin="round"/><path d="M152 -30 L194 22 L130 29Z" fill="url(#hatch2)" opacity=".6"/>
 <path d="M158 -42 Q168 -54 179 -50" stroke="${K}" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M173 -55 q4 -7 10 -4 l5 -3 l-2 5 q3 3 -1 6 l-10 1 z" fill="${K}"/>
 ${L>=3?`<path d="M140 -10 V-34 M140 -32 L126 -28 L140 -22" stroke="${K}" stroke-width="2.4" fill="#b0402a"/>`:''}`,
 ballistae:()=>`<path d="M106 32 L196 22 L196 8 L106 18Z" fill="${WALL}" stroke="${K}" stroke-width="3"/>${[106,124,142,160,178].map((x,i)=>`<rect x="${x}" y="${4-i*1.1}" width="11" height="${12}" fill="${WALL}" stroke="${K}" stroke-width="2.4"/>`).join('')}
 <path d="M120 2 L190 -10" stroke="${K}" stroke-width="5" stroke-linecap="round"/><path d="M178 -32 Q196 -10 182 12" stroke="${K}" stroke-width="4" fill="none"/><path d="M178 -32 L150 -6 L182 12" stroke="${K}" stroke-width="1.4" fill="none"/>
 <path d="M152 -5 L206 -14" stroke="${K}" stroke-width="2.4"/><path d="M206 -14 l-8 -4 l2 5 l-2 4z" fill="#8a877b" stroke="${K}" stroke-width="1.4"/><path d="M140 2 L136 14 M168 -3 L172 10" stroke="${K}" stroke-width="3"/>
 <path d="M112 -6 q4 -7 10 -4 l5 -3 l-2 5 q3 3 -1 6 l-10 1 z" fill="${K}"/>`,
 bell:()=>`<path d="M122 92 L84 96 M120 108 L92 98" stroke="${K}" stroke-width="4"/><path d="M88 96 v6" stroke="${K}" stroke-width="2"/>
 <path d="M78 124 Q78 104 89 102 Q100 104 100 124 Z" fill="#c08a2e" stroke="${K}" stroke-width="2.6"/><path d="M82 112 Q89 108 96 112" stroke="${K}" stroke-width="1.2" fill="none"/><circle cx="89" cy="126" r="2.6" fill="${K}"/>
 <path d="M89 128 Q92 150 86 168" stroke="#c9b48a" stroke-width="1.6" fill="none"/><path d="M70 110 q-6 -4 -4 -10 M106 108 q6 -4 5 -10" stroke="${K}" stroke-width="1.3" fill="none" opacity=".7"/>`,
 oilstore:()=>`<path d="M-12 263 L-10 208 L46 196 L46 263Z" fill="${WALL}" stroke="${K}" stroke-width="3"/><path d="M-20 212 L48 188 L48 198 L-18 222Z" fill="${ROOF}" stroke="${K}" stroke-width="2.6"/>
 ${[[-4,263],[16,263],[6,236]].map(([x,y])=>`<path d="M${x-9} ${y} L${x-10} ${y-24} Q${x} ${y-28} ${x+10} ${y-24} L${x+9} ${y} Q${x} ${y+3} ${x-9} ${y}Z" fill="#7a5230" stroke="${K}" stroke-width="2.2"/><path d="M${x-10} ${y-17} Q${x} ${y-14} ${x+10} ${y-17} M${x-9.5} ${y-6} Q${x} ${y-3} ${x+9.5} ${y-6}" stroke="#3a3a3a" stroke-width="2.2" fill="none"/><ellipse cx="${x}" cy="${y-25}" rx="9" ry="2.4" fill="#4a3a28" stroke="${K}" stroke-width="1.4"/>`).join('')}
 <path d="M24 248 q2 6 0 10" stroke="#2fb38a" stroke-width="2.4" fill="none"/><ellipse cx="24" cy="262" rx="5" ry="1.6" fill="#2fb38a" opacity=".8"/>`,
 doorLanterns:()=>`<path d="M120 263 L119 228 M180 263 L182 230" stroke="${K}" stroke-width="3.5"/>${cage(119,226,.75)}${cage(182,228,.75)}`,
 walls:()=>{let s='';const stake=(x,h)=>`<path d="M${x-5} 292 L${x-5} ${292-h} L${x} ${292-h-9} L${x+5} ${292-h} L${x+5} 292Z" fill="#8a6a42" stroke="${K}" stroke-width="2"/>`;
  for(let x=-28;x<122;x+=11)s+=stake(x,24+((x*7)%9)); for(let x=184;x<330;x+=11)s+=stake(x,24+((x*5)%9));
  return s+`<path d="M-34 280 L124 278 M180 279 L336 281" stroke="${K}" stroke-width="3"/><path d="M128 296 V244 M176 296 V244" stroke="${K}" stroke-width="5"/>${cage(128,240,.8)}${cage(176,240,.8)}`;},
 tree:()=>`<path d="M14 264 Q10 210 2 190 M8 222 Q-6 208 -10 196 M6 206 Q18 192 20 180" stroke="${K}" stroke-width="3.5" fill="none" stroke-linecap="round"/>`,
};
function hall(L=1, add=[]) {
  const A=new Set(add);
  return `<circle cx="152" cy="40" r="${130+L*14}" fill="url(#amb)"/>${P.shadow()}<g filter="url(#ink)">
  ${A.has('oilstore')?P.oilstore():P.tree()}${P.leftWing(L)}${A.has('barracks')?P.barracksWing():P.rightWing(L)}${P.tower(L)}${A.has('ballistae')?P.ballistae():P.spire(L)}${A.has('bell')?P.bell():''}${A.has('walls')?P.walls():P.doorLanterns()}</g>`;
}
function sockets() {
  const box=(x,y,w,h,label)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="#f2a541" fill-opacity=".14" stroke="#f2a541" stroke-width="2.4" stroke-dasharray="8 6"/><text x="${x+w/2}" y="${y+h/2+6}" text-anchor="middle" font-family="Inter, sans-serif" font-size="17" font-weight="600" fill="#ffe2a8" stroke="#15100c" stroke-width="4" paint-order="stroke">${label}</text>`;
  return `<g opacity=".55">${hall(1,[])}</g>${box(100,-50,100,80,'Tower top')}${box(60,92,60,80,'Tower side')}${box(-30,186,76,84,'Back yard')}${box(186,84,110,180,'Wing')}${box(-36,266,372,34,'Front yard')}`;
}
return { hall };
})();
// the Beacon Hall drawing is 300 wide with its ground at y=262; fit it to the 200 concept box
const beacon = (c, k, l = 1, mods = '') => `<g transform="translate(100 182) scale(0.6) translate(-150 -262)">${MOD.hall(l, mods ? mods.split(',') : [])}</g>`;
export const INK_L = { lampguard: ART.lampguard, lightbearer: ART.lightbearer, wick: ART.wick, beacon };
export const INK_G = { shade: ART.shade };
export const INK_DEFS = DEFS;
