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

// Ink & Ember hand-drawn Watch roster (units + buildings). Concept space 200x200, feet/ground at (100,~180).
// Uses K, flame, cage, halo, shadow from newart.mjs (concatenated before this file).
const C = { coat:'#a08a2c', leather:'#7a5230', dark:'#4a3a28', iron:'#8a939a', iron2:'#5e646c', red:'#b0402a', bone:'#d8cba8', wood:'#6e4b30', wood2:'#8a6a42', roof:'#2f3a52', stone:'#64655f', hat:'#2f3340', amb:'#f2a541', oil:'#2fb38a', cloth:'#e0d4b4' };
const S = (w=3)=>`stroke="${K}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
const bsh = (rx=88)=>`<ellipse cx="100" cy="180" rx="${rx}" ry="13" fill="url(#hatch)" opacity=".85"/>`;
const hatchP = (d,o=.75)=>`<path d="${d}" fill="url(#hatch)" opacity="${o}"/>`;
const eyes = (x,y)=>`<circle cx="${x-4}" cy="${y}" r="2.4" fill="${K}"/><circle cx="${x+4.5}" cy="${y-.5}" r="1.6" fill="${K}"/>`;
// a Watch figure, feet at (x,y), scale s; hat: slouch | hood | helm | none; legs: true | false (seated)
function fig(x,y,s=1,{coat=C.coat,hat='slouch',legs=true,stride=0}={}) {
  let o=`<g transform="translate(${x} ${y}) scale(${s})">`;
  if (legs) o+=`<path d="M-7 0 L${-5-stride} -34 M7 0 L${5+stride} -34" ${S(4.5)} fill="none"/><path d="M-14 2 Q-10 -6 -3 -3 L-2 2Z M2 2 L2 -3 Q10 -6 14 2Z" fill="${K}"/>`;
  o+=`<path d="M-20 -28 Q-18 -66 -12 -88 Q0 -94 12 -88 Q20 -64 24 -26 L17 -32 L11 -23 L4 -32 L-3 -22 L-10 -32 L-16 -24Z" fill="${coat}" ${S(3)}/>`+hatchP('M5 -90 Q19 -80 23 -27 L11 -23 L4 -32Z');
  o+=`<path d="M0 -84 v52" stroke="${K}" stroke-width="1.5" stroke-dasharray="3 4"/><path d="M-16 -56 Q2 -51 21 -58" stroke="${K}" stroke-width="4" fill="none"/>`;
  if (hat==='hood') o+=`<path d="M-17 -88 Q-20 -132 0 -136 Q20 -132 17 -88 Q0 -96 -17 -88Z" fill="${C.dark}" ${S(2.8)}/><ellipse cx="0" cy="-108" rx="8" ry="10" fill="#1d1712"/><circle cx="-3" cy="-109" r="1.5" fill="${C.amb}"/><circle cx="3.5" cy="-109" r="1.5" fill="${C.amb}"/>`;
  else {
    o+=`<path d="M-14 -88 Q0 -77 14 -88 L12 -95 Q0 -88 -12 -95Z" fill="#5c4e1a" ${S(2.5)}/><path d="M-8 -118 Q-10 -96 0 -91 Q10 -96 8 -118Z" fill="${C.bone}" ${S(2.5)}/>`+eyes(0,-108)+`<path d="M-3.5 -99 q3.5 1.6 7 -0.6" stroke="${K}" stroke-width="1.4" fill="none"/>`;
    if (hat==='slouch') o+=`<path d="M-34 -115 Q0 -129 36 -122 Q30 -113 0 -113 Q-20 -111 -34 -115Z" fill="${C.hat}" ${S(3)}/><path d="M-15 -119 Q-17 -138 -3 -143 Q12 -146 16 -134 Q17 -127 15 -121Z" fill="${C.hat}" ${S(3)}/><path d="M-15 -126 Q0 -131 15 -127" stroke="${C.red}" stroke-width="4.5"/>`;
    if (hat==='helm') o+=`<path d="M-12 -96 L-13 -128 Q0 -136 13 -128 L12 -96Z" fill="${C.iron}" ${S(3)}/><path d="M-10 -112 H10" stroke="${C.amb}" stroke-width="3"/><path d="M-10 -112 H10" stroke="${K}" stroke-width="1" fill="none"/><path d="M0 -134 q-6 -10 2 -16" stroke="${C.red}" stroke-width="4" fill="none"/>${hatchP('M2 -133 L12 -128 L12 -96 L2 -96Z',.6)}`;
  }
  return o+'</g>';
}
const arm = (x1,y1,x2,y2,coat=C.coat,w=8)=>`<path d="M${x1} ${y1} L${x2} ${y2}" stroke="${K}" stroke-width="${w}" stroke-linecap="round"/><path d="M${x1} ${y1} L${x2} ${y2}" stroke="${coat}" stroke-width="${w-4}" stroke-linecap="round"/><circle cx="${x2}" cy="${y2}" r="3.8" fill="${C.bone}" ${S(1.8)}/>`;
const water = ()=>`<path d="M20 176 q12 -5 24 0 t24 0 t24 0 t24 0 t24 0 t24 0 t24 0" stroke="#7fb4c8" stroke-width="2.4" fill="none" opacity=".8"/><path d="M34 186 q10 -4 20 0 t20 0 t20 0 t20 0 t20 0 t20 0" stroke="#7fb4c8" stroke-width="1.8" fill="none" opacity=".55"/>`;
const wheel = (x,y,r)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${K}" stroke-width="5"/><circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${C.wood2}" stroke-width="2"/>${[0,1,2,3].map(i=>`<path d="M${x} ${y} l${(Math.cos(i*0.785*2)*r).toFixed(1)} ${(Math.sin(i*0.785*2)*r).toFixed(1)} M${x} ${y} l${(-Math.cos(i*0.785*2)*r).toFixed(1)} ${(-Math.sin(i*0.785*2)*r).toFixed(1)}" stroke="${K}" stroke-width="1.8"/>`).join('')}<circle cx="${x}" cy="${y}" r="3" fill="${K}"/>`;
const smoke = (x,y)=>`<path d="M${x} ${y} q-9 -10 1 -20 q9 -10 -1 -20 M${x+5} ${y-26} q7 -6 2 -14" stroke="#cfc6b4" stroke-width="2.4" fill="none" opacity=".6"/>`;
const crow = (x,y)=>`<path d="M${x} ${y} q4 -7 10 -4 l5 -3 l-2 5 q3 3 -1 6 l-10 1 z" fill="${K}"/>`;
const planks = (xs,y1,y2,o=.6)=>xs.map(x=>`<path d="M${x} ${y1} L${x+1} ${y2}" stroke="${K}" stroke-width="1.1" opacity="${o}"/>`).join('');
const win = (x,y,w,h,lit=true)=>`<path d="M${x} ${y+1} L${x+w} ${y} L${x+w+1} ${y+h} L${x+1} ${y+h+1}Z" fill="${lit?C.amb:'#2a1d12'}" ${S(2.4)}/>${lit?`<path d="M${x+w/2} ${y} V${y+h+1} M${x} ${y+h/2} H${x+w}" stroke="${K}" stroke-width="1.8"/>`:''}`;

const W2 = {
wickling: ()=>`${halo(150,46,32)}${shadow(30)}<g filter="url(#ink)">
 <path d="M58 168 Q52 140 70 134 Q86 136 84 166 Q72 174 58 168Z" fill="#c9a86a" ${S(2.6)}/><path d="M64 140 q6 4 12 0" stroke="${K}" stroke-width="1.8" fill="none"/>${hatchP('M74 136 Q86 138 84 166 Q78 170 72 170Z',.6)}
 ${fig(96,184,.78,{hat:'hood',coat:C.leather})}
 <path d="M112 132 L150 50" ${S(3.5)}/>${arm(102,118,113,131,C.leather,7)}<path d="M146 54 l8 0 l-1 -6 h-6z" fill="${K}"/>${flame(150,46,.8)}</g>`,
glassbow: ()=>`${halo(146,118,22)}${shadow(34)}<g filter="url(#ink)">
 <rect x="68" y="98" width="13" height="40" rx="3" transform="rotate(-12 74 118)" fill="${C.red}" ${S(2.4)}/><path d="M70 96 l-4 -10 M75 95 l-2 -11 M80 95 l1 -10" stroke="${K}" stroke-width="2"/>
 ${fig(98,184,1)}
 <path d="M84 118 H146" ${S(4)}/><path d="M144 96 Q158 118 144 140" fill="none" ${S(3.5)}/><path d="M144 96 L128 118 L144 140" stroke="${C.cloth}" stroke-width="1.2" fill="none"/>
 <path d="M128 118 H156" stroke="${C.iron}" stroke-width="2"/><path d="M156 118 l-6 -3 v6z" fill="${C.amb}" ${S(1.2)}/>
 ${arm(86,96,92,118)}${arm(112,96,128,118)}</g>`,
pitchthrower: ()=>`${halo(133,108,34)}${shadow(34)}<g filter="url(#ink)">
 <rect x="62" y="104" width="20" height="46" rx="5" transform="rotate(-8 72 126)" fill="${C.wood2}" ${S(2.6)}/><path d="M62 118 H82 M62 136 H82" transform="rotate(-8 72 126)" stroke="${K}" stroke-width="1.8" fill="none"/><path d="M70 106 v-10 h10" fill="none" ${S(2.4)}/>${hatchP('M74 106 L82 106 L82 150 L74 150Z',.5)}
 ${fig(98,184,1,{coat:C.leather})}
 <path d="M80 108 Q90 114 100 100" fill="none" stroke="${C.red}" stroke-width="3.4"/>
 ${arm(88,100,86,126,C.leather,7)}<ellipse cx="86" cy="134" rx="6" ry="7" fill="${C.wood2}" ${S(2)}/><rect x="84" y="125" width="4" height="5" fill="${C.wood2}" ${S(1.4)}/>
 ${arm(110,98,128,122,C.leather,8)}<ellipse cx="133" cy="124" rx="9" ry="10" fill="${C.wood2}" ${S(2.4)}/><rect x="130" y="110" width="6" height="8" fill="${C.wood2}" ${S(1.8)}/>${flame(133,106,.9)}</g>`,
brazier: ()=>`${halo(114,26,60)}${bsh(56)}<g filter="url(#ink)">
 <path d="M66 182 L70 148 M84 184 L84 150 M124 184 L126 150 M140 182 L138 148" ${S(4.5)} fill="none"/>
 <path d="M60 150 Q56 124 80 120 L132 118 Q150 120 150 146 Q120 158 60 150Z" fill="${C.wood}" ${S(3)}/>
 <path d="M132 122 Q146 96 158 86 L172 92 Q170 100 160 102 Q150 112 146 130Z" fill="${C.wood}" ${S(3)}/><circle cx="163" cy="92" r="1.8" fill="${K}"/><path d="M152 84 l4 -8 l4 7" fill="${C.wood}" ${S(2)}/>
 <path d="M62 126 Q100 118 146 124 L148 150 Q104 160 62 152Z" fill="${C.red}" ${S(2.6)}/>${hatchP('M106 120 L146 124 L148 150 Q120 156 106 156Z',.7)}
 ${[74,88,102,116,130].map(x=>`<path d="M${x} 124 v28" stroke="${K}" stroke-width="1.3"/>`).join('')}<path d="M62 152 l6 6 l6 -5 l6 6 l6 -6 l6 6 l6 -6 l6 6 l6 -5 l6 6 l6 -6 l6 6 l6 -6 l6 5" stroke="${K}" stroke-width="1.6" fill="none"/>
 ${fig(96,140,.72,{hat:'helm',coat:C.iron,legs:false})}
 <path d="M112 118 L114 30" ${S(4)}/>${arm(100,90,112,100,C.iron,7)}
 <path d="M102 30 L126 30 L120 42 L108 42Z" fill="${C.iron2}" ${S(2.6)}/>${flame(114,26,1.2)}</g>`,
scout: ()=>`${halo(156,58,40)}${shadow(34)}<g filter="url(#ink)">
 <path d="M92 92 Q72 92 60 84 Q70 104 92 102Z" fill="${C.red}" ${S(2.2)}/>
 <g transform="rotate(10 96 184)">${fig(96,184,.92,{hat:'hood',coat:C.coat,stride:6})}</g>
 <path d="M108 120 Q138 70 156 40" fill="none" ${S(3.5)}/>${arm(104,102,112,116,C.coat,7)}${cage(157,40,.9)}</g>`,
wick: ()=>`${halo(58,52,58)}${halo(100,110,34)}${shadow(44)}<g filter="url(#ink)">
 <path d="M70 186 L64 52" stroke="${K}" stroke-width="6" stroke-linecap="round"/><path d="M70 186 L64 52" stroke="${C.wood2}" stroke-width="2.4"/><path d="M64 54 Q60 40 50 44" fill="none" ${S(3)}/>
 ${fig(100,186,1.12,{coat:C.dark,hat:'none'})}
 <path d="M80 146 L68 180 L96 178 L100 158 L104 178 L132 180 L120 146Z" fill="${C.dark}" ${S(3)}/>${hatchP('M104 150 L120 146 L132 180 L104 178Z',.7)}
 <path d="M82 94 L124 146" stroke="${K}" stroke-width="8" stroke-linecap="round"/><path d="M82 94 L124 146" stroke="${C.red}" stroke-width="4.5" stroke-linecap="round"/>
 ${[[92,106],[100,116],[108,126]].map(([x,y])=>`<rect x="${x-2.5}" y="${y-7}" width="5" height="10" fill="${C.amb}" ${S(1.4)}/>`).join('')}<path d="M114 133 l3 -12 M119 139 l3 -12" stroke="${C.wood2}" stroke-width="3"/><path d="M114 133 l3 -12 M119 139 l3 -12" stroke="${K}" stroke-width="1" />
 <path d="M72 88 Q100 78 128 88 L136 118 L122 111 L112 120 L100 111 L88 120 L78 111 L64 118Z" fill="${C.coat}" ${S(3)}/>${hatchP('M104 82 L128 88 L136 118 L122 111 L112 120 L104 113Z',.6)}
 <path d="M86 86 L80 66 L95 80Z M114 86 L120 66 L105 80Z" fill="${C.coat}" ${S(2.4)}/>
 ${arm(114,100,140,120,C.dark,8)}
 <path d="M128 121 H170" ${S(4.5)}/><path d="M160 102 Q170 121 160 140" fill="none" stroke="${K}" stroke-width="5"/><path d="M160 102 Q170 121 160 140" fill="none" stroke="${C.wood2}" stroke-width="2"/><path d="M160 102 L146 121 L160 140" stroke="${C.cloth}" stroke-width="1.2" fill="none"/><path d="M170 121 l7 -1 l-6 -4z" fill="${C.iron}" ${S(1.2)}/>
 ${arm(86,100,68,122,C.dark,8)}
 <path d="M62 60 Q100 46 140 58 Q134 67 100 65 Q76 67 62 60Z" fill="#1f1a16" ${S(3)}/>
 <path d="M83 59 L87 18 Q100 12 113 18 L117 59Z" fill="#1f1a16" ${S(3)}/>${hatchP('M100 15 L113 18 L117 59 L100 60Z',.55)}
 <path d="M85 50 Q100 54 115 50 L115 43 Q100 47 85 43Z" fill="${C.red}" ${S(2)}/><rect x="95" y="43" width="10" height="10" fill="none" stroke="${C.iron}" stroke-width="2.6"/><rect x="95" y="43" width="10" height="10" fill="none" stroke="${K}" stroke-width="1"/>
 ${cage(50,44,1.25)}</g>`,
porter: ()=>`${halo(104,46,46)}${shadow(34)}<g filter="url(#ink)">
 <path d="M70 156 L74 98 M84 158 L82 100 M70 120 H84 M70 140 H84" ${S(3)} fill="none"/>
 <path d="M76 100 L76 26 L104 26" fill="none" ${S(4)}/><path d="M76 44 L94 26" ${S(2.5)}/>
 ${fig(98,184,.95,{hat:'hood',coat:C.leather})}
 <path d="M118 128 L136 168" stroke="${C.iron}" stroke-width="3.5"/><path d="M116 126 l6 -2" ${S(3)}/>${arm(108,100,118,126,C.leather,7)}
 ${cage(104,28,.95)}</g>`,
sunmortar: ()=>`${halo(104,64,30)}${bsh(62)}<g filter="url(#ink)">
 <path d="M46 160 L126 160 L120 140 L54 140Z" fill="${C.wood}" ${S(3)}/>${planks([62,78,94,110],140,160)}
 <path d="M70 146 L96 72 L124 84 L106 154Z" fill="${C.iron2}" ${S(3)}/>${hatchP('M108 80 L124 84 L106 154 L96 152Z',.7)}<path d="M80 120 L112 132 M88 100 L118 110" stroke="${K}" stroke-width="2.2"/>
 <ellipse cx="110" cy="78" rx="15" ry="7" transform="rotate(22 110 78)" fill="${C.amb}" ${S(3)}/>
 ${wheel(62,162,16)}${wheel(114,162,16)}
 ${fig(150,184,.7,{coat:C.coat})}${arm(142,118,130,128,C.coat,6)}</g>`,
colossus: ()=>`${halo(158,110,30)}${bsh(54)}<g filter="url(#ink)">
 <path d="M112 44 L114 16 L126 16 L126 46" fill="${C.iron2}" ${S(2.6)}/>${smoke(120,12)}
 <path d="M78 184 L80 150 L96 150 L96 184Z M110 184 L110 150 L126 150 L128 184Z" fill="${C.iron2}" ${S(3)}/><path d="M72 186 H100 M106 186 H134" ${S(5)}/>
 <path d="M58 152 Q50 92 74 64 Q102 50 130 64 Q154 92 146 152 Q102 166 58 152Z" fill="${C.iron}" ${S(3.2)}/>${hatchP('M108 58 Q154 88 146 152 Q126 160 110 160Z',.75)}
 ${[[70,80],[134,80],[64,130],[140,130],[100,60]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="2" fill="${K}"/>`).join('')}
 <path d="M80 96 H124 L122 136 H82Z" fill="#2a1d12" ${S(2.8)}/><path d="M84 100 H120 L118 132 H86Z" fill="${C.amb}" opacity=".9"/>${[90,98,106,114].map(x=>`<path d="M${x} 98 V134" stroke="${K}" stroke-width="2.6"/>`).join('')}
 <path d="M86 58 Q84 38 102 36 Q120 38 118 58Z" fill="${C.iron2}" ${S(3)}/><path d="M92 48 H112" stroke="${C.amb}" stroke-width="3.5"/><path d="M92 48 H112" stroke="${K}" stroke-width="1" fill="none"/>
 <path d="M70 38 Q102 26 136 34 Q128 42 102 42 Q82 44 70 38Z" fill="${C.hat}" ${S(3)}/>
 <path d="M62 80 Q36 112 44 150" stroke="${K}" stroke-width="16" stroke-linecap="round" fill="none"/><path d="M62 80 Q36 112 44 150" stroke="${C.iron}" stroke-width="11" stroke-linecap="round" fill="none"/>
 <path d="M142 80 Q166 98 158 120" stroke="${K}" stroke-width="16" stroke-linecap="round" fill="none"/><path d="M142 80 Q166 98 158 120" stroke="${C.iron}" stroke-width="11" stroke-linecap="round" fill="none"/>
 ${cage(158,116,.9)}</g>`,
dawnbringer: ()=>`<path d="M82 120 L120 120 L156 200 L46 200Z" fill="${C.amb}" opacity=".16"/>${halo(100,118,50)}<ellipse cx="100" cy="186" rx="40" ry="7" fill="url(#hatch)" opacity=".5"/><g filter="url(#ink)">
 <path d="M24 60 Q26 18 100 14 Q174 18 176 60 Q174 96 100 100 Q26 96 24 60Z" fill="${C.cloth}" ${S(3.2)}/>${hatchP('M100 14 Q174 18 176 60 Q174 96 100 100Z',.55)}
 <path d="M60 18 Q50 60 60 98 M100 14 V100 M140 18 Q150 60 140 98" stroke="${K}" stroke-width="1.8" fill="none"/><path d="M40 40 h12 M132 76 h14" stroke="${K}" stroke-width="1.4" stroke-dasharray="2 3"/>
 <rect x="112" y="30" width="18" height="14" fill="${C.red}" transform="rotate(-6 121 37)" ${S(2)}/>
 <path d="M14 50 L24 60 L14 70Z" fill="${C.wood}" ${S(2.4)}/><path d="M176 60 h10 M186 46 v28" ${S(3)}/>
 <path d="M66 96 L72 108 M134 96 L128 108" ${S(2.4)}/><path d="M64 108 H136 L128 124 H72Z" fill="${C.wood}" ${S(3)}/>${planks([80,92,104,116],108,124)}
 ${cage(70,110,.6)}${cage(130,110,.6)}<path d="M90 124 L110 124 L106 132 H94Z" fill="${C.amb}" ${S(2)}/></g>`,
skiff: ()=>`${halo(150,52,42)}${water()}<g filter="url(#ink)">
 <path d="M28 150 Q32 172 100 174 Q164 172 176 140 L150 152 Q100 158 52 156Z" fill="${C.wood}" ${S(3)}/>${planks([60,80,100,120,140],156,172,.5)}<path d="M40 158 Q100 166 162 150" stroke="${C.red}" stroke-width="3" fill="none"/>
 <path d="M168 144 Q172 80 150 44" fill="none" ${S(4)}/>${cage(150,44,.9)}
 ${fig(88,156,.7,{coat:C.coat,legs:false})}<path d="M70 120 L40 176" ${S(3.5)}/><path d="M36 172 l-6 10 l8 2z" fill="${C.wood2}" ${S(2)}/>${arm(84,92,66,120,C.coat,6)}</g>`,
ironclad: ()=>`${halo(150,40,30)}${water()}<g filter="url(#ink)">
 <path d="M18 132 L182 132 L168 168 Q100 176 30 168Z" fill="${C.iron2}" ${S(3.2)}/>${hatchP('M110 132 L182 132 L168 168 Q140 172 110 172Z',.7)}
 ${[34,52,70,88,106,124,142,160].map(x=>`<circle cx="${x}" cy="150" r="2" fill="${C.bone}"/>`).join('')}<path d="M24 142 H176" stroke="${K}" stroke-width="2"/>
 <path d="M56 132 L58 104 L112 102 L114 132Z" fill="${C.wood}" ${S(3)}/>${win(66,110,12,10)}${win(88,110,12,10)}
 <path d="M80 104 L82 64 L96 64 L98 104Z" fill="${C.iron}" ${S(2.8)}/><path d="M78 64 H100" ${S(4)}/>${smoke(89,58)}
 <path d="M126 132 V116 H146 V132" fill="${C.iron}" ${S(2.6)}/><path d="M140 120 L170 108" ${S(6)}/><path d="M140 120 L170 108" stroke="${C.iron}" stroke-width="2.5"/>
 <path d="M150 132 V40" ${S(3)}/>${cage(150,40,.75)}</g>`,
kitelight: ()=>`${halo(100,116,40)}<ellipse cx="100" cy="186" rx="22" ry="5" fill="url(#hatch)" opacity=".5"/><g filter="url(#ink)">
 <path d="M100 20 L140 62 L100 104 L60 62Z" fill="${C.cloth}" ${S(3)}/><path d="M100 20 L140 62 L100 62Z" fill="${C.red}" ${S(2)}/><path d="M60 62 L100 104 L100 62Z" fill="${C.red}" ${S(2)}/>
 <path d="M100 20 V104 M60 62 H140" stroke="${K}" stroke-width="2.4"/><path d="M78 40 l6 4 M118 82 l-5 4" stroke="${K}" stroke-width="1.2" stroke-dasharray="2 2"/>
 <path d="M100 104 Q84 124 96 140 Q110 154 92 170" stroke="${K}" stroke-width="1.6" fill="none"/>${[[90,124],[100,148],[94,166]].map(([x,y])=>`<path d="M${x-5} ${y-3} L${x+5} ${y+3} M${x-5} ${y+3} L${x+5} ${y-3}" stroke="${C.red}" stroke-width="3"/>`).join('')}
 <path d="M100 104 V112" stroke="${K}" stroke-width="2"/>${cage(100,112,.8)}<path d="M102 104 Q130 150 124 190" stroke="${C.cloth}" stroke-width="1" fill="none" opacity=".7"/></g>`,
flarewing: ()=>`${halo(44,108,22)}<ellipse cx="100" cy="186" rx="30" ry="6" fill="url(#hatch)" opacity=".5"/><g filter="url(#ink)">
 <path d="M100 22 V76" ${S(4)}/><path d="M30 24 Q100 12 172 26" ${S(5)} fill="none"/><path d="M30 24 Q100 12 172 26" stroke="${C.wood2}" stroke-width="2" fill="none"/>
 <path d="M70 108 Q72 78 100 74 Q128 78 132 104 L168 96 L176 84 L180 110 L132 116 Q120 130 100 130 Q78 130 70 108Z" fill="${C.coat}" ${S(3)}/>${hatchP('M110 76 Q130 80 132 104 L132 116 Q122 128 110 130Z',.6)}
 <path d="M84 130 L80 146 M116 130 L120 146 M72 146 H128" ${S(3)} fill="none"/>
 ${fig(100,104,.5,{hat:'slouch',legs:false})}<circle cx="96" cy="50" r="0" />
 <path d="M70 104 L50 108" ${S(5)}/><circle cx="44" cy="108" r="5" fill="${C.amb}" ${S(2)}/></g>`,

// ---------------- buildings
lamppost: (c,k,l=1)=>{ const h=[0,100,120,138][l];
 return `${halo(100,180-h+8,40+l*10)}<ellipse cx="100" cy="180" rx="${18+l*6}" ry="5" fill="url(#hatch)" opacity=".8"/><g filter="url(#ink)">
 ${l>=2?`<path d="M84 182 L86 166 H114 L116 182Z" fill="${C.stone}" ${S(2.6)}/>`:''}
 <path d="M98 182 L${l>=2?99:96} ${180-h} Q${l>=2?100:97} ${170-h} ${l>=2?116:112} ${172-h}" fill="none" ${S(l>=2?4.5:4)}/>${l===1?`<path d="M96 172 l-6 -8 M97 150 l5 -6" stroke="${K}" stroke-width="2"/>`:''}
 ${cage(l>=2?116:112,172-h+4,.8)}${l>=2?`<path d="M99 ${190-h} Q98 ${180-h} 84 ${182-h}" fill="none" ${S(4)}/>${cage(84,186-h,.7)}`:''}
 ${l>=3?`<path d="M86 ${170-h} L100 ${150-h} L114 ${170-h}Z" fill="${C.roof}" ${S(2.6)}/>${crow(98,150-h)}`:''}</g>`; },
watchtower: (c,k,l=1)=>{ const fy=[0,60,42,28][l], py=fy-24, pl=[0,62,56,48][l], pr=200-pl;
 const beam=(x1,y1,x2,y2,w=7)=>`<path d="M${x1} ${y1} L${x2} ${y2}" stroke="${K}" stroke-width="${w}" stroke-linecap="round"/><path d="M${x1} ${y1} L${x2} ${y2}" stroke="${C.wood}" stroke-width="${w-3.5}" stroke-linecap="round"/>`;
 const stakes=(x0,x1,y,n)=>{ let o=''; for(let i=0;i<n;i++){ const x=x0+(x1-x0)*i/(n-1), lean=(x<100?-1:1)*4; o+=`<path d="M${x-3} ${y+4} L${x-2+lean*.5} ${y-12} L${x+1+lean} ${y-20} L${x+3+lean*.5} ${y-12} L${x+3} ${y+4}Z" fill="${C.wood2}" ${S(1.8)}/>`; } return o+`<path d="M${x0-2} ${y-5} H${x1+2}" stroke="${K}" stroke-width="2"/>`; };
 const logs=(x0,x1,y,h)=>{ let o=''; for(let x=x0;x<x1;x+=8) o+=`<path d="M${x} ${y} V${y-h+6} L${x+4} ${y-h} L${x+8} ${y-h+6} V${y}Z" fill="${C.wood}" ${S(1.8)}/>`; return o+`<path d="M${x0} ${y-h*.45} H${x1}" stroke="${K}" stroke-width="2.4"/><path d="M${x0} ${y-h*.45} H${x1}" stroke="${C.wood2}" stroke-width="1"/>`; };
 const slit=(x,y,h=12)=>`<path d="M${x-1.8} ${y} V${y+h} H${x+1.8} V${y}Z" fill="#1b130c" ${S(1.4)}/>`;
 const xl=y=>64+(76-64)*(184-y)/(184-fy), xr=y=>200-xl(y);
 let o=`${halo(100,py-6,52+l*12)}<ellipse cx="100" cy="182" rx="${54+l*10}" ry="9" fill="url(#hatch)" opacity=".85"/><g filter="url(#ink)">`;
 // flank defences
 if (l===1) o+=stakes(28,60,184,5)+stakes(140,172,184,5);
 else o+=logs(l===3?14:22,62,186,l===3?40:32)+logs(138,l===3?186:178,186,l===3?40:32)+hatchP(`M138 186 V${186-(l===3?40:32)} H${l===3?186:178} V186Z`,.55);
 // body
 if (l===1) {
  o+=beam(70,184,82,fy,5)+beam(130,184,118,fy,5); // back legs
  const m=(184+fy)/2; o+=beam(xl(184)+4,178,xr(m)-2,m,4.5)+beam(xr(184)-4,178,xl(m)+2,m,4.5)+beam(xl(m)+2,m,xr(fy+4)-2,fy+4,4.5)+beam(xr(m)-2,m,xl(fy+4)+2,fy+4,4.5)+beam(xl(m),m,xr(m),m,4.5);
  o+=beam(64,184,76,fy,8)+beam(136,184,124,fy,8);
  o+=`<path d="M94 184 L95 ${fy} M106 184 L105 ${fy}" ${S(2.6)}/>`; for(let y=176;y>fy+4;y-=12) o+=`<path d="M94.5 ${y} H105.5" ${S(2.2)}/>`;
 } else {
  if (l===3) { const mid=112; o+=`<path d="M52 186 L60 ${mid} L140 ${mid} L148 186Z" fill="${C.stone}" ${S(3)}/>`;
   for(const y of [124,136,148,160,172]) o+=`<path d="M${56+(186-y)*0.05} ${y} H${144-(186-y)*0.05}" stroke="${K}" stroke-width="1.3"/>`;
   for(const [y,a] of [[124,70],[136,82],[148,66],[160,90],[172,74]]) o+=`<path d="M${a} ${y} v12 M${a+26} ${y} v12 M${a+52} ${y} v12" stroke="${K}" stroke-width="1.1"/>`;
   o+=hatchP(`M100 ${mid} L140 ${mid} L148 186 L100 186Z`,.65)+slit(72,132)+slit(128,132)+`<path d="M90 186 L91 160 Q100 150 109 160 L110 186Z" fill="#1b130c" ${S(2.6)}/>`+`<path d="M90 186 L91 160 Q100 150 109 160 L110 186" fill="none" stroke="${C.iron2}" stroke-width="1.6" stroke-dasharray="3 3"/>`;
   o+=`<path d="M62 ${mid} L76 ${fy} L124 ${fy} L138 ${mid}Z" fill="${C.wood}" ${S(3)}/>${planks([78,88,98,108,118],fy+4,mid-2)}${hatchP(`M100 ${fy} L124 ${fy} L138 ${mid} L100 ${mid}Z`,.7)}${slit(84,74)}${slit(116,74)}`;
  } else {
   o+=`<path d="M62 186 L76 ${fy} L124 ${fy} L138 186Z" fill="${C.wood}" ${S(3)}/>${planks([76,86,96,106,116,126],fy+4,184)}${hatchP(`M100 ${fy} L124 ${fy} L138 186 L100 186Z`,.7)}`;
   o+=`<path d="M64 ${(fy+186)/2} H136" stroke="${K}" stroke-width="3"/>`+slit(84,76)+slit(116,76)+slit(80,130)+slit(120,130)+`<path d="M91 186 L92 162 Q100 154 108 162 L109 186Z" fill="#1b130c" ${S(2.6)}/>`;
  }
 }
 // platform + brackets
 o+=beam(76,fy+16,pl+6,fy+2,5)+beam(124,fy+16,pr-6,fy+2,5);
 o+=`<rect x="${pl}" y="${py+8}" width="${pr-pl}" height="${fy-py-8}" fill="${C.amb}" ${S(2.4)}/>`;
 for(let x=pl;x<pr-4;x+=12) o+=`<path d="M${x} ${fy} V${py+2} L${x+4} ${py-2} L${x+8} ${py+2} V${fy}Z" fill="${C.wood}" ${S(2)}/>`;
 o+=hatchP(`M${pl+(pr-pl)*.62} ${py-2} H${pr} V${fy} H${pl+(pr-pl)*.62}Z`,.6)+`<path d="M${pl-4} ${fy} H${pr+4}" ${S(5)}/>`;
 if (l>=2) o+=`<path d="M${pl} ${fy+5} H${pr}" stroke="${K}" stroke-width="1.6" stroke-dasharray="2 6"/>`;
 // tops
 if (l===1) o+=`<path d="M${pl+4} ${fy} V${py-26}" ${S(3)}/>${cage(pl+4,py-30,.95)}<path d="M${pr-4} ${fy} V${py-22}" ${S(2.6)}/><path d="M${pr-4} ${py-22} l16 4 l-16 5z" fill="${C.red}" ${S(1.6)}/>`;
 else { const ap=py-(l===3?62:44), e=l===3?12:8;
  o+=`<path d="M${pl+6} ${py} V${py-12} M${pr-6} ${py} V${py-12}" ${S(3)}/>`;
  o+=`<path d="M${pl-e} ${py-10} L100 ${ap} L${pr+e} ${py-10} Q100 ${py-16} ${pl-e} ${py-10}Z" fill="${C.roof}" ${S(3)}/>${hatchP(`M100 ${ap} L${pr+e} ${py-10} Q118 ${py-15} 100 ${py-14}Z`,.6)}`;
  o+=`<path d="M${(pl+100)/2} ${(py+ap)/2} L${(pl-e+100)/2+6} ${py-12} M100 ${ap+8} V${py-14} M${(pr+100)/2} ${(py+ap)/2} L${(pr+e+100)/2-6} ${py-12}" stroke="${K}" stroke-width="1.1" opacity=".6"/>`;
  o+=cage(100,py-12,l===3?.95:.8);
  if (l===3) o+=`<path d="M100 ${ap} V${ap-14}" ${S(2.4)}/><path d="M100 ${ap-14} l20 5 l-20 7z" fill="${C.red}" ${S(1.8)}/>`
   +`<path d="M${pr-2} ${py+10} L${pr+32} ${py+6}" ${S(3)}/><path d="M${pr+18} ${py-6} Q${pr+26} ${py+8} ${pr+18} ${py+22}" fill="none" stroke="${K}" stroke-width="4.5"/><path d="M${pr+18} ${py-6} Q${pr+26} ${py+8} ${pr+18} ${py+22}" fill="none" stroke="${C.wood2}" stroke-width="2"/><path d="M${pr+18} ${py-6} L${pr+10} ${py+9} L${pr+18} ${py+22}" fill="none" stroke="${K}" stroke-width="1"/><path d="M${pr+32} ${py+6} l6 -1 l-5 -3z" fill="${C.iron}" ${S(1.2)}/>`;
 }
 return o+'</g>'; },
barracks: ()=>`${halo(70,104,30)}${bsh()}<g filter="url(#ink)">
 <path d="M20 180 L24 104 L176 98 L180 180Z" fill="${C.wood}" ${S(3)}/>${planks([36,50,64,78,122,136,150,164],104,178)}${hatchP('M120 100 L176 98 L180 180 L122 180Z',.7)}
 <path d="M8 108 L60 58 L150 52 L192 100 L176 102 L146 66 L64 72 L24 110Z" fill="${C.roof}" ${S(3)}/><path d="M24 110 L64 72 L146 66 L176 102Z" fill="${C.roof}" ${S(2.4)}/>${hatchP('M24 110 L64 72 L146 66 L176 102Z',.6)}
 <path d="M80 180 L82 132 Q100 112 118 130 L120 180Z" fill="#1b130c" ${S(3)}/>${[88,96,104,112].map(x=>`<path d="M${x} 126 V180" stroke="${C.wood2}" stroke-width="2.4"/>`).join('')}
 ${win(36,122,16,16)}${win(146,120,16,16)}
 <path d="M100 66 V30" ${S(3)}/><path d="M100 32 Q120 26 130 36 Q118 42 124 54 Q110 48 100 54Z" fill="${C.red}" ${S(2.4)}/><circle cx="113" cy="42" r="3.5" fill="${C.amb}" ${S(1.2)}/>
 <path d="M188 182 V146 M178 156 H198" ${S(3.2)}/><circle cx="188" cy="140" r="6" fill="#c9a86a" ${S(2.2)}/>
 <path d="M8 182 L16 140 M14 182 L22 136 M20 182 L26 140" stroke="${K}" stroke-width="2.2"/><path d="M14 140 l2 -8 l2 8 M20 136 l2 -8 l2 8" fill="${C.iron}" ${S(1.4)}/>
 ${cage(70,104,.6)}</g>`,
cottage: ()=>`${halo(150,128,22)}${bsh(78)}<g filter="url(#ink)">
 <path d="M126 70 L128 36 L142 36 L142 72" fill="${C.stone}" ${S(2.6)}/>${smoke(134,30)}
 <path d="M38 180 L42 112 L160 108 L164 180Z" fill="${C.wood}" ${S(3)}/>${planks([54,66,78,118,130,142],112,178)}${hatchP('M114 110 L160 108 L164 180 L116 180Z',.7)}
 <path d="M24 116 L98 52 L178 112 L162 114 L98 70 L40 120Z" fill="${C.roof}" ${S(3)}/><path d="M40 120 L98 70 L162 114Z" fill="${C.roof}" ${S(2.4)}/>${hatchP('M40 120 L98 70 L162 114Z',.6)}
 ${win(56,128,22,20)}<path d="M52 150 H82 L80 158 H54Z" fill="${C.wood2}" ${S(2)}/>${[58,64,70,76].map((x,i)=>`<circle cx="${x}" cy="148" r="3" fill="${['#e8413a','#f5d142','#b768d8','#ff8a3a'][i]}" ${S(1.2)}/>`).join('')}
 <path d="M106 180 L107 136 L130 135 L131 180Z" fill="#1b130c" ${S(2.8)}/><circle cx="125" cy="160" r="1.8" fill="#a58a4a"/>
 <path d="M150 140 L150 128 H156" fill="none" ${S(2.4)}/>${cage(150,124,.6)}</g>`,
cistern: ()=>`${halo(150,40,22)}${bsh(80)}<g filter="url(#ink)">
 <path d="M44 182 L48 132 M156 182 L152 132 M70 182 L72 134 M130 182 L128 134 M46 160 L154 160" ${S(4)} fill="none"/>
 <path d="M40 74 Q40 62 100 60 Q160 62 160 74 L156 132 Q100 142 44 132Z" fill="${C.wood2}" ${S(3)}/>${planks([56,70,84,98,112,126,140],70,136)}${hatchP('M110 61 Q160 62 160 74 L156 132 Q130 138 110 138Z',.7)}
 <ellipse cx="100" cy="70" rx="60" ry="10" fill="${C.wood}" ${S(2.6)}/><ellipse cx="100" cy="70" rx="48" ry="6" fill="${C.oil}" opacity=".85"/>
 <path d="M41 90 Q100 100 159 90 M43 118 Q100 128 157 118" stroke="${C.iron2}" stroke-width="5" fill="none"/>
 <path d="M168 182 L168 80 M182 182 L182 80" ${S(3)}/>${[96,112,128,144,160].map(y=>`<path d="M168 ${y} H182" stroke="${K}" stroke-width="2.4"/>`).join('')}
 <path d="M58 132 L58 152 Q58 158 64 158" stroke="${C.iron2}" stroke-width="5" fill="none"/><path d="M64 158 q2 6 0 10" stroke="${C.oil}" stroke-width="2.4" fill="none"/>
 <path d="M150 60 V40" ${S(2.6)}/>${cage(150,40,.6)}</g>`,
dockyard: ()=>`${halo(156,70,30)}${water()}<g filter="url(#ink)">
 ${[30,58,86,114,142].map(x=>`<path d="M${x} 184 V150" ${S(4)}/>`).join('')}<path d="M18 150 L178 146 L180 156 L18 160Z" fill="${C.wood2}" ${S(3)}/>${planks([40,62,84,106,128,150],148,158,.6)}
 <path d="M24 150 L28 96 L112 92 L114 148Z" fill="${C.wood}" ${S(3)}/>${planks([40,54,68,82,96],96,148)}
 <path d="M14 100 L66 56 L124 94 L112 96 L66 72 L28 104Z" fill="${C.roof}" ${S(3)}/><path d="M28 104 L66 72 L112 96Z" fill="${C.roof}" ${S(2.4)}/>${hatchP('M28 104 L66 72 L112 96Z',.6)}
 <path d="M44 148 L46 112 Q68 96 92 110 L94 148Z" fill="#1b130c" ${S(2.8)}/><path d="M52 140 Q70 150 88 138" stroke="${C.wood2}" stroke-width="3" fill="none"/>
 <path d="M150 148 L152 46 L190 50" fill="none" ${S(5)}/><path d="M152 76 L178 50" ${S(3)}/><path d="M184 50 V96" stroke="${C.cloth}" stroke-width="1.4"/><path d="M178 96 h12 l-2 6 h-8z" fill="${C.iron2}" ${S(1.6)}/>
 <path d="M152 60 L164 64" ${S(2)}/>${cage(164,64,.65)}</g>`,
aerie: ()=>`${halo(100,58,32)}${bsh(56)}<g filter="url(#ink)">
 <path d="M54 182 L76 64 L124 64 L146 182 M62 140 L138 140 M70 102 L130 102 M60 160 L132 106 M140 160 L68 106 M74 102 L122 68 M126 102 L78 68" ${S(4)} fill="none"/>
 <path d="M62 54 H138 L134 66 H66Z" fill="${C.wood2}" ${S(3)}/>${planks([76,90,104,118],56,64,.6)}
 <path d="M150 182 L150 70 M162 182 L162 70" ${S(2.6)}/>${[86,102,118,134,150,166].map(y=>`<path d="M150 ${y} H162" stroke="${K}" stroke-width="2"/>`).join('')}
 <path d="M120 56 Q150 30 164 18" stroke="${C.cloth}" stroke-width="1.2" fill="none" opacity=".8"/><path d="M164 0 L182 18 L164 36 L146 18Z" fill="${C.cloth}" ${S(2.6)}/><path d="M164 0 L182 18 L164 18Z M146 18 L164 36 L164 18Z" fill="${C.red}" ${S(1.6)}/>
 <path d="M70 54 V34 L90 38 L84 44 L90 50 L70 46" fill="${C.red}" ${S(2)}/>
 ${cage(84,66,.6)}${cage(118,66,.6)}</g>`,
foundry: ()=>`${halo(64,150,46)}${bsh()}<g filter="url(#ink)">
 <path d="M136 112 L138 24 L162 24 L164 112" fill="${C.stone}" ${S(3)}/>${[40,56,72,88].map(y=>`<path d="M139 ${y} H163" stroke="${K}" stroke-width="1.3"/>`).join('')}<path d="M134 24 H166" ${S(5)}/>${smoke(150,18)}${[[146,10],[156,4],[160,14]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="1.6" fill="${C.amb}"/>`).join('')}
 <path d="M12 180 L14 98 L64 70 L118 98 L120 180Z" fill="${C.stone}" ${S(3)}/>${[118,138,158].map(y=>`<path d="M15 ${y} H119" stroke="${K}" stroke-width="1.3"/>`).join('')}${hatchP('M64 70 L118 98 L120 180 L66 180Z',.6)}
 <path d="M4 104 L64 62 L128 102" fill="none" ${S(6)}/><path d="M4 104 L64 62 L128 102" fill="none" stroke="${C.roof}" stroke-width="2.5"/>
 <path d="M30 180 L32 136 Q64 108 96 134 L98 180Z" fill="#1b130c" ${S(3)}/><path d="M38 180 L40 140 Q64 120 88 138 L90 180Z" fill="${C.amb}" opacity=".85"/>${[48,58,68,78].map(x=>`<path d="M${x} 128 V180" stroke="${K}" stroke-width="3"/>`).join('')}
 <path d="M120 180 L120 116 L186 114 L188 180Z" fill="${C.wood}" ${S(3)}/>${win(132,128,14,14)}${win(162,128,14,14,false)}
 <path d="M140 170 h24 l-4 -10 h-16z M148 170 v8 h8 v-8" fill="${C.iron2}" ${S(2)}/></g>`,
sunforge: ()=>`<path d="M86 0 L114 0 L108 66 L92 66Z" fill="${C.amb}" opacity=".22"/>${halo(100,70,72)}${bsh()}<g filter="url(#ink)">
 <path d="M20 180 L38 124 L162 124 L180 180Z" fill="${C.stone}" ${S(3)}/>${[140,158].map(y=>`<path d="M${30-(y-140)*0.2} ${y} H${170+(y-140)*0.2}" stroke="${K}" stroke-width="1.3"/>`).join('')}${hatchP('M100 124 L162 124 L180 180 L100 180Z',.6)}
 <path d="M60 180 V150 H140 V180" fill="#1b130c" ${S(2.8)}/>${[72,90,108,126].map(x=>`<rect x="${x-4}" y="156" width="8" height="18" fill="${C.amb}" opacity=".75"/>`).join('')}
 <path d="M48 124 L76 40 M152 124 L124 40 M62 84 L138 84" ${S(6)} fill="none"/><path d="M48 124 L76 40 M152 124 L124 40 M62 84 L138 84" stroke="${C.iron2}" stroke-width="2.5" fill="none"/><path d="M72 40 H128" ${S(7)}/>
 <ellipse cx="100" cy="70" rx="32" ry="13" fill="${C.amb}" ${S(4)}/><ellipse cx="92" cy="66" rx="11" ry="3.5" fill="#fff6d8" opacity=".85"/>
 ${[30,170].map(x=>`<path d="M${x} 140 V112" ${S(3)}/>${cage(x,108,.6)}`).join('')}</g>`,
};

// ---- Watch unit tiers II/III (Ink & Ember, 2026-12-20) ----
const OV=(x,y,s,inner)=>`<g transform="translate(${x} ${y}) scale(${s})">${inner}</g>`;
const T_ = {
 cloak:`<path d="M-21 -86 Q-36 -40 -32 2 L-14 -4 L0 4 L16 -4 L32 2 Q36 -40 21 -86Z" fill="${C.red}" ${S(2.6)}/><path d="M6 -86 Q30 -40 32 2 L16 -4Z" fill="url(#hatch)" opacity=".6"/>`,
 brig:`<path d="M-15 -87 Q0 -92 17 -87 L20 -52 Q0 -46 -17 -52Z" fill="${C.leather}" ${S(2.4)}/>${[-9,0,9].map(x=>[-80,-70,-60].map(y=>`<circle cx="${x}" cy="${y}" r="1.5" fill="${C.iron}" stroke="${K}" stroke-width=".8"/>`).join('')).join('')}<path d="M6 -90 Q18 -80 20 -52 L8 -49Z" fill="url(#hatch)" opacity=".6"/>`,
 plate:`<path d="M-15 -88 Q0 -95 17 -88 L19 -58 Q0 -50 -16 -58Z" fill="${C.iron}" ${S(2.6)}/><path d="M1 -93 V-53" stroke="${K}" stroke-width="1.4"/><path d="M4 -92 Q18 -84 19 -58 L4 -53Z" fill="url(#hatch)" opacity=".6"/><path d="M-17 -57 Q0 -49 19 -57 L21 -46 Q0 -38 -19 -46Z" fill="${C.iron2}" ${S(2.2)}/>`,
 paul:`<path d="M-27 -80 Q-26 -92 -12 -91 L-8 -82 Q-18 -76 -27 -80Z M28 -80 Q27 -92 13 -91 L9 -82 Q19 -76 28 -80Z" fill="${C.iron}" ${S(2.4)}/><path d="M-25 -84 Q-18 -86 -11 -85 M26 -84 Q19 -86 12 -85" stroke="${K}" stroke-width="1.2" fill="none"/>`,
 tabard:`<path d="M-7 -58 L-8 -22 L8 -22 L7 -58Z" fill="${C.red}" ${S(2)}/><circle cx="0" cy="-42" r="3.6" fill="${C.amb}" ${S(1.2)}/>`,
 kettle:`<path d="M-25 -111 Q0 -120 25 -111 Q0 -103 -25 -111Z" fill="${C.iron}" ${S(2.6)}/><path d="M-12 -112 Q-13 -132 0 -134 Q13 -132 12 -112Z" fill="${C.iron}" ${S(2.6)}/><path d="M2 -133 Q13 -130 12 -112 L2 -113Z" fill="url(#hatch)" opacity=".6"/><path d="M-12 -116 Q0 -119 12 -116" stroke="${C.red}" stroke-width="3"/>`,
 great:`<path d="M-11 -89 L-12 -122 Q0 -131 12 -122 L11 -89Z" fill="${C.iron}" ${S(2.8)}/><path d="M2 -129 Q12 -124 11 -89 L2 -89Z" fill="url(#hatch)" opacity=".6"/><path d="M-9 -110 H9" stroke="${C.amb}" stroke-width="3"/><path d="M-9 -110 H9" stroke="${K}" stroke-width="1"/><path d="M0 -106 V-92" stroke="${K}" stroke-width="1.2"/>${[-5,5].map(x=>`<circle cx="${x}" cy="-99" r="1" fill="${K}"/>`).join('')}<path d="M0 -127 Q-6 -150 16 -158 Q8 -142 6 -127Z" fill="${C.red}" ${S(2)}/>`,
 sallet:`<path d="M-13 -98 Q-16 -124 0 -128 Q15 -125 17 -106 L26 -98Z" fill="${C.iron}" ${S(2.6)}/><path d="M-10 -110 H14" stroke="${C.amb}" stroke-width="2.6"/><path d="M-10 -110 H14" stroke="${K}" stroke-width="1"/><path d="M4 -126 Q16 -122 17 -106 L26 -98 L6 -98Z" fill="url(#hatch)" opacity=".55"/>`,
 beard:`<path d="M-8 -97 Q-6 -80 0 -76 Q6 -80 8 -97 Q0 -93 -8 -97Z" fill="#ece4d0" ${S(1.8)}/>`,
 capo:`<path d="M-34 -112 Q0 -125 36 -114 Q30 -106 0 -108 Q-21 -106 -34 -112Z" fill="#1f1a16" ${S(2.8)}/><path d="M-15 -113 L-12 -150 Q0 -155 12 -150 L15 -113Z" fill="#1f1a16" ${S(2.8)}/><path d="M1 -153 Q12 -150 15 -113 L1 -112Z" fill="url(#hatch)" opacity=".5"/><path d="M-14 -120 Q0 -117 14 -120 L13.5 -127 Q0 -124 -13.5 -127Z" fill="${C.red}" ${S(1.8)}/><rect x="-4.5" y="-127.5" width="9" height="8.5" fill="none" stroke="#c9d2d6" stroke-width="2.4"/><rect x="-4.5" y="-127.5" width="9" height="8.5" fill="none" stroke="${K}" stroke-width=".9"/>`,
 skirt:`<path d="M-18 -38 L-29 -2 L-4 -4 L0 -22 L4 -4 L29 -2 L20 -38Z" fill="#3b2f24" ${S(2.6)}/><path d="M4 -36 L20 -38 L29 -2 L4 -4Z" fill="url(#hatch)" opacity=".6"/>`,
 capelet:`<path d="M-25 -88 Q0 -97 25 -88 L32 -62 L20 -67 L10 -58 L0 -67 L-10 -58 L-20 -67 L-32 -62Z" fill="${C.coat}" ${S(2.6)}/><path d="M4 -93 Q22 -90 25 -88 L32 -62 L20 -67 L10 -58 L4 -62Z" fill="url(#hatch)" opacity=".55"/>`,
 mail:`<path d="M-25 -88 Q0 -97 25 -88 L30 -64 Q0 -56 -30 -64Z" fill="${C.iron2}" ${S(2.6)}/>${[-20,-12,-4,4,12,20].map(x=>[-84,-77,-70].map(y=>`<path d="M${x-2.5} ${y} q2.5 3 5 0" stroke="${K}" stroke-width=".9" fill="none"/>`).join('')).join('')}`,
 mask:`<path d="M-8 -103 Q0 -99 8 -103 L8 -92 Q0 -88 -8 -92Z" fill="#5a2a20" ${S(1.6)}/>`,
 stakes:`<path d="M-8 -86 L22 -50" stroke="${K}" stroke-width="6" stroke-linecap="round"/><path d="M-8 -86 L22 -50" stroke="${C.leather}" stroke-width="3" stroke-linecap="round"/>${[[0,-80],[8,-70],[15,-61]].map(([x,y])=>`<path d="M${x} ${y} l3 -11" stroke="${K}" stroke-width="3.6"/><path d="M${x} ${y} l3 -11" stroke="${C.wood2}" stroke-width="1.6"/>`).join('')}`,
};
const pole=(x1,y1,x2,y2,w=6)=>`<path d="M${x1} ${y1} L${x2} ${y2}" stroke="${K}" stroke-width="${w}" stroke-linecap="round"/><path d="M${x1} ${y1} L${x2} ${y2}" stroke="${C.wood2}" stroke-width="${w-3.6}"/>`;
const TIERS = {
 warden: ()=>`${halo(74,140,22)}${shadow(36)}<g filter="url(#ink)">
  ${pole(134,186,128,38)}<path d="M128 40 L124 20 L131 6 L136 22 L133 40Z" fill="#c9d2d6" ${S(2.4)}/><path d="M120 44 H138" ${S(3.5)}/>
  ${fig(98,184,1,{coat:'#4a3a2c'})}${OV(98,184,1,T_.skirt+T_.capelet+T_.stakes)}
  ${arm(112,96,130,118,'#4a3a2c')}${arm(86,98,76,126,'#4a3a2c')}
  <path d="M76 128 v6" ${S(2)}/>${cage(76,134,.6)}</g>`,
 lknight: ()=>`${halo(62,150,26)}${shadow(44)}<g filter="url(#ink)">
  ${[0,1,2].map(i=>`<path d="M${70+i*5} 92 l-6 -26" stroke="${K}" stroke-width="4"/><path d="M${70+i*5} 92 l-6 -26" stroke="${C.wood2}" stroke-width="1.8"/>`).join('')}
  ${fig(100,186,1.08,{hat:'none',coat:'#3b2f24'})}${OV(100,186,1.08,T_.skirt+T_.mail+T_.mask+T_.capo)}
  <path d="M118 122 L156 26" stroke="${K}" stroke-width="9" stroke-linecap="round"/><path d="M119 120 L155 28" stroke="#c9d2d6" stroke-width="4.5"/><path d="M122 118 L150 44" stroke="#eef3f4" stroke-width="1.2"/><path d="M110 118 L128 126" ${S(5)}/><path d="M118 122 L112 138" ${S(5)}/>
  ${arm(116,100,118,122,'#3b2f24',8)}${arm(84,100,74,126,'#3b2f24',8)}
  <path d="M74 126 Q66 136 64 146" fill="none" stroke="${C.iron2}" stroke-width="2.6" stroke-dasharray="3 2"/><path d="M74 126 Q66 136 64 146" fill="none" stroke="${K}" stroke-width=".8"/>${cage(64,146,.7)}</g>`,
 lensbow: ()=>`${halo(150,112,26)}${shadow(34)}<g filter="url(#ink)">
  <rect x="66" y="92" width="14" height="46" rx="3" transform="rotate(-14 73 115)" fill="${C.red}" ${S(2.4)}/>${[64,70,76].map((x,i)=>`<path d="M${x} ${92-i} l-4 -11" stroke="${K}" stroke-width="2"/><circle cx="${x-4}" cy="${81-i}" r="2" fill="${C.amb}" ${S(.8)}/>`).join('')}
  ${fig(98,184,1)}${OV(98,184,1,T_.brig)}
  <circle cx="90" cy="66" r="4.5" fill="#cfe6e8" stroke="#b08a3a" stroke-width="2.4"/><circle cx="90" cy="66" r="4.5" fill="none" stroke="${K}" stroke-width=".9"/><circle cx="101" cy="65" r="4.5" fill="#cfe6e8" stroke="#b08a3a" stroke-width="2.4"/><circle cx="101" cy="65" r="4.5" fill="none" stroke="${K}" stroke-width=".9"/>
  <path d="M84 116 H150" ${S(4)}/><path d="M146 66 Q170 116 146 166" fill="none" stroke="${K}" stroke-width="5"/><path d="M146 66 Q170 116 146 166" fill="none" stroke="${C.wood2}" stroke-width="2"/><path d="M146 66 L128 116 L146 166" stroke="${C.cloth}" stroke-width="1.2" fill="none"/>
  <path d="M128 116 H162" stroke="${C.iron}" stroke-width="2"/><path d="M162 116 l-7 -3.5 v7z" fill="${C.amb}" ${S(1.2)}/><circle cx="162" cy="116" r="6" fill="url(#amb)"/>
  ${arm(86,96,92,116)}${arm(112,96,128,116)}</g>`,
 arbalester: ()=>`${halo(160,112,22)}${shadow(40)}<g filter="url(#ink)">
  <path d="M54 82 H88 L90 164 H56Z" fill="${C.wood}" ${S(3)}/>${planks([64,72,80],84,162)}<path d="M54 82 H88 L90 164 H56Z" fill="none" stroke="${C.red}" stroke-width="3" transform="translate(0 0)" opacity=".0"/><circle cx="72" cy="112" r="8" fill="${C.amb}" ${S(2)}/><path d="M72 104 v16 M64 112 h16" stroke="${K}" stroke-width="1.6"/><path d="M54 132 H90" stroke="${C.red}" stroke-width="4"/>
  ${fig(100,186,1.04,{hat:'none'})}${OV(100,186,1.04,T_.plate+T_.sallet)}
  <path d="M90 122 H158" ${S(5.5)}/><path d="M90 122 H158" stroke="${C.wood2}" stroke-width="2"/><path d="M152 98 Q164 122 152 146" fill="none" stroke="${K}" stroke-width="6"/><path d="M152 98 Q164 122 152 146" fill="none" stroke="${C.iron}" stroke-width="2.4"/><path d="M152 98 L132 122 L152 146" stroke="${C.cloth}" stroke-width="1.3" fill="none"/>
  <rect x="112" y="108" width="26" height="8" fill="#b08a3a" ${S(2)}/><circle cx="139" cy="112" r="4.5" fill="#cfe6e8" ${S(1.8)}/><path d="M158 122 l8 -1 l-7 -4z" fill="${C.amb}" ${S(1.2)}/>
  <path d="M92 122 l-4 14 h8z" fill="${C.wood}" ${S(2)}/>
  ${arm(88,100,98,124,C.iron,8)}${arm(116,100,124,118,C.iron,8)}</g>`,
 wickrunner: ()=>`${halo(62,104,34)}${halo(142,104,34)}${shadow(40)}<g filter="url(#ink)">
  <path d="M86 92 Q60 98 44 118 Q66 110 84 104Z" fill="${C.red}" ${S(2.2)}/>
  <g transform="rotate(8 98 184)">${fig(98,184,.96,{hat:'hood',coat:C.leather,stride:7})}</g>
  <path d="M60 88 Q100 78 142 88" fill="none" stroke="${K}" stroke-width="6" stroke-linecap="round"/><path d="M60 88 Q100 78 142 88" fill="none" stroke="${C.wood2}" stroke-width="2.4"/>
  <path d="M62 88 v8 M140 88 v8" ${S(2)}/>${cage(62,96,.85)}${cage(140,96,.85)}
  ${arm(112,98,128,86,C.leather,7)}${arm(90,98,78,86,C.leather,7)}</g>`,
 hearth: ()=>`${halo(100,22,60)}${shadow(42)}<g filter="url(#ink)">
  ${pole(84,140,80,32,5.5)}${pole(118,140,122,32,5.5)}<path d="M80 60 H122 M82 100 H120" ${S(3)}/>
  <path d="M74 30 Q101 44 128 30 L122 46 Q101 56 80 46Z" fill="${C.iron2}" ${S(2.8)}/>${[86,96,106,116].map(x=>`<path d="M${x} 36 L${x+1} 50" stroke="${K}" stroke-width="1.6"/>`).join('')}
  ${flame(101,30,2.2)}${flame(88,32,1.1)}${flame(114,33,1.2)}
  ${fig(100,186,1.04,{hat:'hood',coat:C.leather})}${OV(100,186,1.04,`<path d="M-16 -88 Q0 -82 16 -88 L18 -78 Q0 -72 -18 -78Z" fill="${C.iron}" ${S(2.4)}/>`+T_.paul)}
  <path d="M130 130 l12 -30" stroke="${C.iron}" stroke-width="3.5"/><path d="M128 132 l6 -2" ${S(3)}/>
  ${arm(114,98,128,130,C.leather,8)}${arm(86,98,82,128,C.leather,8)}<path d="M82 128 v10" ${S(2)}/>${cage(82,138,.6)}</g>`,
 lighthold: ()=>`${halo(150,30,64)}${halo(78,136,24)}${shadow(42)}<g filter="url(#ink)">
  ${pole(130,188,124,28,6)}<path d="M124 30 Q132 12 150 16 V24" fill="none" stroke="${K}" stroke-width="5" stroke-linecap="round"/>${cage(150,22,1.2)}
  ${fig(100,186,1.06,{coat:'#4a3a2c'})}${OV(100,186,1.06,T_.skirt+T_.brig)}
  ${arm(116,98,128,118,C.leather,8)}
  <path d="M56 98 H98 L96 176 H58Z" fill="${C.wood}" ${S(3.2)}/>${planks([66,76,86],100,174)}<path d="M56 112 H98 M57 160 H97" stroke="${C.iron}" stroke-width="4"/><path d="M56 112 H98 M57 160 H97" stroke="${K}" stroke-width="1" />
  <rect x="68" y="124" width="18" height="24" fill="${C.amb}" ${S(2.4)}/>${flame(77,142,.8)}<path d="M74 124 v24 M80 124 v24" stroke="${K}" stroke-width="1.6"/>${hatchP('M80 98 H98 L96 176 H80Z',.55)}</g>`,
 lampfather: ()=>`${halo(100,6,70)}${shadow(46)}<g filter="url(#ink)">
  <path d="M80 96 Q72 40 100 30 Q128 40 120 96" fill="none" stroke="${K}" stroke-width="7"/><path d="M80 96 Q72 40 100 30 Q128 40 120 96" fill="none" stroke="${C.iron2}" stroke-width="3"/>
  <path d="M100 30 v-4" ${S(3)}/>${cage(100,-10,1.9)}<path d="M84 60 Q78 80 84 96 M116 60 Q122 80 116 96" fill="none" stroke="${C.iron2}" stroke-width="2.2" stroke-dasharray="3 2"/>
  ${fig(100,186,1.1,{hat:'none',coat:'#3b2f24'})}${OV(100,186,1.1,T_.skirt+T_.capelet+T_.beard+T_.capo)}
  ${pole(142,190,138,64,6)}<path d="M138 64 l-6 -8 M138 64 l6 -8 M138 64 v-12" ${S(3)}/>${arm(118,100,140,118,'#3b2f24',8)}
  ${arm(82,100,66,120,'#3b2f24',8)}<path d="M66 120 L44 112 L42 118 L58 124 L60 134 L66 132Z" fill="${C.wood}" ${S(2.4)}/><path d="M60 117 L42 112" stroke="${C.iron}" stroke-width="3.5"/><path d="M60 117 L42 112" stroke="${K}" stroke-width="1"/></g>`,
};


// ---- New Watch buildings (Ink & Ember, witch-hunter Gothic, 2026-12-20) ----
const roofA=(x1,x2,y,ap,ov=10)=>`<path d="M${x1-ov} ${y} L${(x1+x2)/2} ${ap} L${x2+ov} ${y}Z" fill="${C.roof}" ${S(3)}/>${hatchP(`M${(x1+x2)/2} ${ap} L${x2+ov} ${y} L${(x1+x2)/2} ${y}Z`,.6)}`;
const wall=(x1,x2,y1,y2,col=C.wood)=>`<path d="M${x1} ${y2} L${x1+2} ${y1} L${x2-1} ${y1-1} L${x2} ${y2}Z" fill="${col}" ${S(3)}/>`;
const door=(x,y,w,h)=>`<path d="M${x} ${y} L${x} ${y-h+w/2} Q${x+w/2} ${y-h-w*.2} ${x+w} ${y-h+w/2} L${x+w} ${y}Z" fill="#1b130c" ${S(2.6)}/>`;
const horse=(x,y,s=1)=>`<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 0 Q-4 -18 4 -30 L10 -34 Q16 -32 16 -26 L12 -22 Q8 -12 10 0Z" fill="#3a2a1e" ${S(2.4)}/><circle cx="8" cy="-28" r="1.6" fill="${C.bone}"/><path d="M4 -30 l-2 -6 l5 3z" fill="#3a2a1e" ${S(1.6)}/><path d="M2 -26 Q-4 -18 -2 -6" stroke="${K}" stroke-width="3" fill="none"/></g>`;
const hay=(x,y)=>`<path d="M${x} ${y} L${x+2} ${y-14} L${x+22} ${y-15} L${x+24} ${y}Z" fill="#d9b44a" ${S(2.4)}/><path d="M${x+4} ${y-7} H${x+21} M${x+8} ${y-14} l-1 14 M${x+16} ${y-15} l1 15" stroke="${K}" stroke-width="1.1"/>`;
const barrel=(x,y)=>`<path d="M${x} ${y} Q${x-3} ${y-9} ${x} ${y-18} H${x+14} Q${x+17} ${y-9} ${x+14} ${y}Z" fill="${C.wood2}" ${S(2.2)}/><path d="M${x-1} ${y-5} H${x+15} M${x-1} ${y-13} H${x+15}" stroke="${K}" stroke-width="1.8"/>`;
const signp=(x,y,inner)=>`<path d="M${x} ${y} h22" ${S(3)}/><path d="M${x+6} ${y} v4 M${x+18} ${y} v4" ${S(1.4)}/><rect x="${x+2}" y="${y+4}" width="20" height="16" fill="${C.bone}" ${S(2)}/>${inner}`;
const BLD2 = {
 stables: ()=>`${halo(150,96,26)}${bsh(90)}<g filter="url(#ink)">
  ${wall(18,182,108,180)}${planks([30,42,54,66,78,90,102,114,126,138,150,162,174],110,178)}${hatchP('M120 106 L181 107 L182 180 L122 180Z',.6)}
  <path d="M6 112 L40 74 L160 70 L194 108 L180 110 L156 82 L44 86 L18 114Z" fill="${C.roof}" ${S(3)}/><path d="M18 114 L44 86 L156 82 L180 110Z" fill="${C.roof}" ${S(2.4)}/>${hatchP('M18 114 L44 86 L156 82 L180 110Z',.55)}
  ${[0,1,2].map(i=>{const x=30+i*44;return `<path d="M${x} 180 L${x} 134 Q${x+16} 120 ${x+32} 134 L${x+32} 180Z" fill="#1b130c" ${S(2.6)}/><path d="M${x} 156 H${x+32}" stroke="${C.wood2}" stroke-width="4"/><path d="M${x} 156 H${x+32}" stroke="${K}" stroke-width="1"/>`+horse(x+10,156,.95);}).join('')}
  <path d="M146 136 a8 8 0 1 1 12 0" fill="none" stroke="${C.iron}" stroke-width="3.5"/><path d="M146 136 a8 8 0 1 1 12 0" fill="none" stroke="${K}" stroke-width="1"/>
  ${hay(150,182)}${hay(166,182)}
  <path d="M150 110 V60" ${S(3.5)}/><path d="M140 60 Q150 70 160 60 L156 52 H144Z" fill="${C.iron2}" ${S(2.4)}/>${flame(150,52,1.3)}
  ${crow(54,80)}</g>`,
 infirmary: ()=>`${halo(70,120,26)}${bsh(82)}<g filter="url(#ink)">
  ${wall(30,170,126,180,C.stone)}${[140,152,164].map(y=>`<path d="M32 ${y} H169" stroke="${K}" stroke-width="1.2"/>`).join('')}${[[46,140],[90,152],[130,140],[60,164],[110,164],[150,152]].map(([x,y])=>`<path d="M${x} ${y} v12" stroke="${K}" stroke-width="1.1"/>`).join('')}
  ${wall(34,166,84,126,C.cloth)}<path d="M36 86 L62 124 M62 86 L36 124 M100 85 V126 M138 86 L164 124 M164 86 L138 124" stroke="${C.wood}" stroke-width="4"/><path d="M34 105 H166" stroke="${C.wood}" stroke-width="4"/>
  ${hatchP('M120 84 L166 84 L170 180 L120 180Z',.55)}
  ${roofA(34,166,88,24,12)}<path d="M126 52 L128 26 L140 26 L141 60" fill="${C.stone}" ${S(2.4)}/>${smoke(134,22)}
  ${win(72,92,18,24)}${win(110,92,18,24)}${win(46,140,16,18)}${win(140,140,16,18)}
  ${door(88,180,24,34)}<path d="M84 144 H116" ${S(3)}/>
  ${signp(116,132,`<path d="M121 146 Q128 138 135 140" stroke="${C.red}" stroke-width="2.6" fill="none"/><path d="M123 141 l2 5 M127 139 l2 5 M131 138 l1.5 5" stroke="${K}" stroke-width="1.2"/>`)}
  <path d="M14 182 L28 130 M22 182 L36 132" ${S(3)}/><path d="M22 160 L30 162 M18 172 L26 174" stroke="${C.cloth}" stroke-width="5"/><path d="M22 160 L30 162 M18 172 L26 174" stroke="${K}" stroke-width="1"/>
  <path d="M174 182 V120 M186 182 V120 M172 128 H188" ${S(2.4)}/>${[132,140,148].map(y=>`<path d="M176 ${y} q4 6 8 0" stroke="#6fa33a" stroke-width="3" fill="none"/>`).join('')}
  <path d="M100 24 v-6" ${S(2)}/>${cage(100,6,.7)}</g>`,
 farm: ()=>`${halo(30,88,26)}${halo(170,88,26)}<ellipse cx="100" cy="176" rx="94" ry="16" fill="url(#hatch)" opacity=".5"/><g filter="url(#ink)">
  <path d="M10 176 L36 118 L164 118 L190 176Z" fill="#5a4026" ${S(3)}/>
  ${[0,1,2,3,4].map(i=>{const y=126+i*11, w=(y-118)*0.45; return `<path d="M${36-w} ${y} H${164+w}" stroke="#3b2a18" stroke-width="2.4"/>`+[...Array(9)].map((_,j)=>{const x=40-w+j*(128+2*w)/8; return `<path d="M${x} ${y} q-4 -8 0 -12 q4 4 0 12 M${x} ${y} q5 -6 8 -6" fill="#8cc63f" stroke="${K}" stroke-width="1.1"/>`;}).join('');}).join('')}
  ${[[60,170],[118,168],[150,140]].map(([x,y])=>`<ellipse cx="${x}" cy="${y}" rx="8" ry="6" fill="#e07a24" ${S(1.8)}/><path d="M${x} ${y-6} q2 -4 4 -4" stroke="${K}" stroke-width="1.6" fill="none"/>`).join('')}
  ${[[10,176],[36,118],[164,118],[190,176]].map(([x,y])=>`<path d="M${x} ${y} V${y-30}" ${S(3)}/>`).join('')}<path d="M10 152 L36 96 M164 96 L190 152" stroke="${C.wood2}" stroke-width="2.4"/><path d="M10 152 L36 96 M164 96 L190 152" stroke="${K}" stroke-width=".8"/>
  ${cage(30,62,.7)}${cage(170,62,.7)}
  <path d="M100 150 V96 M84 112 H116" ${S(3.6)}/><path d="M90 112 Q86 136 92 140 L108 140 Q114 136 110 112Z" fill="${C.coat}" ${S(2.2)}/><ellipse cx="100" cy="100" rx="8" ry="9" fill="#d9b44a" ${S(2)}/><circle cx="97" cy="99" r="1.6" fill="${K}"/><circle cx="103" cy="99" r="1.6" fill="${K}"/><path d="M95 104 q5 3 10 0" stroke="${K}" stroke-width="1.2" fill="none"/>
  <path d="M80 94 Q100 84 122 94 Q116 98 100 97 Q86 98 80 94Z" fill="${C.hat}" ${S(2.2)}/><path d="M92 94 Q92 82 100 80 Q108 82 108 94" fill="${C.hat}" ${S(2.2)}/>${crow(112,108)}
  <path d="M150 100 L152 82 L176 80 L178 100Z" fill="${C.wood}" ${S(2.4)}/><path d="M146 84 L164 70 L182 82Z" fill="${C.roof}" ${S(2.2)}/></g>`,
 tavern: ()=>`${halo(100,130,46)}${bsh(90)}<g filter="url(#ink)">
  <path d="M146 64 L148 20 L164 20 L164 70" fill="${C.stone}" ${S(2.6)}/>${smoke(156,14)}
  ${wall(16,184,118,180)}${planks([30,44,58,142,156,170],120,178)}
  ${wall(24,176,76,118,C.cloth)}<path d="M24 97 H176 M60 78 V118 M100 77 V118 M140 78 V118" stroke="${C.wood}" stroke-width="4"/>
  ${hatchP('M126 76 L176 76 L184 180 L128 180Z',.55)}
  <path d="M4 82 L60 34 L148 30 L196 78 L180 80 L144 46 L64 50 L22 86Z" fill="${C.roof}" ${S(3)}/><path d="M22 86 L64 50 L144 46 L180 80Z" fill="${C.roof}" ${S(2.4)}/>${hatchP('M22 86 L64 50 L144 46 L180 80Z',.55)}
  ${win(34,84,18,16)}${win(74,82,18,16)}${win(112,82,18,16)}${win(150,84,18,16)}${win(30,132,22,22)}${win(148,132,22,22)}
  <path d="M82 180 L82 136 L118 136 L118 180Z" fill="${C.amb}" ${S(3)}/><path d="M100 136 V180" stroke="${K}" stroke-width="2"/><path d="M84 180 L84 150 L98 146 L98 180Z" fill="${C.wood2}" ${S(2)}/>
  ${signp(118,120,`<path d="M126 128 h8 v9 h-8z" fill="${C.amb}" stroke="${K}" stroke-width="1.4"/><path d="M134 130 q3 2 0 5" stroke="${K}" stroke-width="1.4" fill="none"/>`)}
  ${barrel(56,182)}${barrel(64,166)}<path d="M128 180 H160 M132 180 v-8 M156 180 v-8 M128 172 H160" ${S(2.6)}/>
  ${[30,70,130,170].map(x=>`<path d="M${x} 76 v4" ${S(1.6)}/>${cage(x,80,.42)}`).join('')}</g>`,
 chapel: ()=>`${halo(100,40,30)}${halo(100,130,30)}${bsh(70)}<g filter="url(#ink)">
  ${wall(46,154,104,180,C.stone)}${[118,132,146,160].map(y=>`<path d="M48 ${y} H153" stroke="${K}" stroke-width="1.2"/>`).join('')}${hatchP('M116 100 L154 100 L154 180 L116 180Z',.6)}
  <path d="M36 108 L100 46 L164 108 L152 110 L100 62 L48 110Z" fill="${C.roof}" ${S(3)}/><path d="M48 110 L100 62 L152 110Z" fill="#3b2f24" ${S(2.4)}/>
  <path d="M84 62 L84 30 L100 16 L116 30 L116 62" fill="${C.stone}" ${S(2.6)}/><path d="M92 50 V36 Q100 28 108 36 V50Z" fill="#1b130c" ${S(2)}/><path d="M100 36 v6" ${S(1.6)}/><path d="M95 46 Q100 40 105 46 L104 50 H96Z" fill="#b08a3a" ${S(1.4)}/>
  <path d="M100 16 V4" ${S(2.4)}/>${cage(100,-14,.75)}
  <path d="M86 98 L86 80 Q100 66 114 80 L114 98Z" fill="${C.amb}" ${S(2.6)}/><path d="M100 70 V98 M86 86 H114" stroke="${K}" stroke-width="1.6"/>${flame(100,92,.6)}
  ${door(88,180,24,42)}<path d="M88 160 H112" stroke="${C.iron}" stroke-width="2"/>
  ${[[58,140],[134,140]].map(([x,y])=>`<path d="M${x} ${y+16} L${x} ${y} Q${x+5} ${y-7} ${x+10} ${y} L${x+10} ${y+16}Z" fill="#1b130c" ${S(2)}/>${flame(x+5,y+12,.35)}`).join('')}
  ${[[24,182],[36,186],[170,184]].map(([x,y])=>`<path d="M${x} ${y} V${y-16} M${x-5} ${y-11} H${x+5}" ${S(3)}/>`).join('')}
  ${[0,1,2,3,4].map(i=>`<rect x="${70+i*14}" y="186" width="4" height="8" fill="${C.bone}" ${S(1.2)}/>${flame(72+i*14,186,.3)}`).join('')}</g>`,
 hearthhall: ()=>`${halo(100,140,56)}${halo(100,20,26)}${bsh(96)}<g filter="url(#ink)">
  <path d="M84 70 L86 14 L114 14 L116 70" fill="${C.stone}" ${S(3)}/>${[26,38,50,62].map(y=>`<path d="M86 ${y} H115" stroke="${K}" stroke-width="1.2"/>`).join('')}${smoke(94,8)}${smoke(108,6)}<path d="M84 14 H116" ${S(4)}/>
  ${wall(8,192,112,182)}${planks([22,36,50,64,136,150,164,178],114,180)}${hatchP('M130 110 L191 111 L192 182 L132 182Z',.6)}
  <path d="M-4 116 L44 62 L156 60 L204 114 L188 116 L152 76 L48 78 L12 120Z" fill="${C.roof}" ${S(3)}/><path d="M12 120 L48 78 L152 76 L188 116Z" fill="${C.roof}" ${S(2.4)}/>${hatchP('M12 120 L48 78 L152 76 L188 116Z',.55)}
  <path d="M44 62 l-8 -14 l14 8 M156 60 l8 -14 l-14 8" fill="${C.wood2}" ${S(2.2)}/>
  <path d="M66 182 L66 136 Q100 104 134 136 L134 182Z" fill="${C.amb}" ${S(3.2)}/><path d="M72 182 L72 140 Q100 114 128 140 L128 182" fill="none" stroke="${C.wood}" stroke-width="4"/>
  <path d="M84 182 Q86 160 100 150 Q114 160 116 182Z" fill="#e8651e" ${S(2)}/>${flame(100,176,2)}${flame(88,180,.9)}${flame(112,180,1)}
  ${[[60,138,1],[140,138,0]].map(([x,y,f])=>`<path d="M${x} 182 V${y-10}" stroke="${K}" stroke-width="7"/><path d="M${x} 182 V${y-10}" stroke="${C.wood2}" stroke-width="3.4"/>`).join('')}
  ${win(20,132,20,20)}${win(160,132,20,20)}
  ${[30,170].map(x=>`<path d="M${x} 118 V96" ${S(2.4)}/><path d="M${x} 96 h14 v22 l-7 -5 l-7 5z" fill="${C.red}" ${S(2)}/><circle cx="${x+7}" cy="104" r="3" fill="${C.amb}" ${S(1)}/>`).join('')}
  ${[58,142].map(x=>`<path d="M${x} 84 v6" ${S(1.6)}/>${cage(x,90,.5)}`).join('')}</g>`,
 ore: ()=>`<ellipse cx="100" cy="178" rx="70" ry="12" fill="url(#hatch)" opacity=".7"/><g filter="url(#ink)">
  <path d="M34 180 L46 140 L70 120 L92 128 L112 104 L140 116 L160 146 L168 180Z" fill="${C.stone}" ${S(3)}/>${hatchP('M112 104 L140 116 L160 146 L168 180 L116 180Z',.6)}
  <path d="M60 150 L84 140 L96 152 M104 128 L120 140 L132 136 M120 160 L140 150 L150 164" stroke="#5f8fb0" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M60 150 L84 140 L96 152 M104 128 L120 140 L132 136 M120 160 L140 150 L150 164" stroke="${K}" stroke-width="1.2" fill="none"/>
  ${[[84,140],[120,140],[140,150],[70,146]].map(([x,y])=>`<path d="M${x} ${y-6} l1.5 4.5 l4.5 1.5 l-4.5 1.5 l-1.5 4.5 l-1.5 -4.5 l-4.5 -1.5 l4.5 -1.5z" fill="#eef3f4" ${S(.8)}/>`).join('')}
  <path d="M96 120 L118 92" stroke="${K}" stroke-width="5"/><path d="M96 120 L118 92" stroke="${C.wood2}" stroke-width="2"/><path d="M106 86 Q120 84 128 98" fill="none" stroke="${C.iron}" stroke-width="4"/><path d="M106 86 Q120 84 128 98" fill="none" stroke="${K}" stroke-width="1"/>
  <path d="M150 182 L154 162 L184 162 L188 182Z" fill="${C.wood}" ${S(2.4)}/>${[[158,182],[180,182]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="5" fill="${C.iron2}" ${S(1.8)}/>`).join('')}${[160,168,176].map(x=>`<path d="M${x} 162 l2 -6 l5 1 l1 5z" fill="#5f8fb0" ${S(1.2)}/>`).join('')}
  <path d="M40 182 L42 150 M58 182 L56 150 M36 150 H62" stroke="${K}" stroke-width="5"/><path d="M40 182 L42 150 M58 182 L56 150 M36 150 H62" stroke="${C.wood}" stroke-width="2.2"/></g>`,
 lumbercamp: ()=>`${halo(150,92,24)}${bsh(88)}<g filter="url(#ink)">
  <path d="M30 182 L34 122 L38 122 L36 182Z M150 182 L152 118 L156 118 L154 182Z" fill="${C.wood}" ${S(3)}/>
  <path d="M20 124 L92 78 L170 118 L158 122 L92 92 L34 128Z" fill="${C.roof}" ${S(3)}/><path d="M34 128 L92 92 L158 122Z" fill="${C.roof}" ${S(2.4)}/>${hatchP('M34 128 L92 92 L158 122Z',.6)}
  <path d="M44 182 L46 138 L146 134 L148 182Z" fill="#1b130c" opacity=".55"/>
  ${[0,1,2,3].map(r=>[0,1,2,3,4].slice(0,5-Math.floor(r/2)).map(i=>`<ellipse cx="${60+i*22+(r%2)*11}" cy="${172-r*14}" rx="11" ry="8" fill="${C.wood2}" ${S(2.4)}/><ellipse cx="${60+i*22+(r%2)*11}" cy="${172-r*14}" rx="5" ry="3.4" fill="none" stroke="${K}" stroke-width="1"/>`).join('')).join('')}
  <path d="M128 182 L132 152 L152 150 L156 182Z" fill="${C.wood}" ${S(2.4)}/><path d="M136 150 L170 118 M142 150 L176 124" stroke="${K}" stroke-width="3.4" stroke-linecap="round"/>
  <path d="M164 182 L166 160 L184 160 L186 182Z" fill="${C.wood2}" ${S(2.4)}/><path d="M168 160 L190 132" stroke="${K}" stroke-width="5" stroke-linecap="round"/><path d="M168 160 L190 132" stroke="${C.wood2}" stroke-width="2"/><path d="M184 128 Q198 126 196 142 L188 138Z" fill="${C.iron}" ${S(2)}/>
  <path d="M92 90 V66" ${S(2.6)}/>${cage(92,66,.6)}</g>`,
 rendery: ()=>`${halo(100,120,30)}${bsh(88)}<g filter="url(#ink)">
  <path d="M146 182 L148 78 L172 76 L174 182Z" fill="${C.stone}" ${S(3)}/>${hatchP('M160 77 L172 76 L174 182 L162 182Z',.7)}<path d="M142 80 H178 L174 70 H146Z" fill="${C.stone}" ${S(2.6)}/>
  <path d="M154 66 q-12 -12 2 -24 q12 -12 -2 -26 M164 60 q10 -10 2 -18" stroke="#2c2622" stroke-width="7" fill="none" opacity=".75" stroke-linecap="round"/>
  <path d="M26 182 L32 128 H128 L134 182Z" fill="${C.dark}" ${S(3)}/>${planks([46,62,78,94,110],130,180)}
  <path d="M22 128 Q22 100 80 98 Q138 100 138 128 Q80 142 22 128Z" fill="${C.iron2}" ${S(3.2)}/><ellipse cx="80" cy="110" rx="52" ry="11" fill="#17120e" ${S(2.6)}/>
  <path d="M40 108 Q60 104 80 108 Q100 112 118 108" stroke="#f2a541" stroke-width="2.6" fill="none" opacity=".8"/>${[52,84,108].map((x,i)=>`<circle cx="${x}" cy="${106+i%2}" r="3.5" fill="none" stroke="#f2a541" stroke-width="1.6"/>`).join('')}
  <path d="M30 128 L26 146 M58 134 L58 152 M96 134 L98 154 M126 128 L130 148" stroke="#17120e" stroke-width="5" stroke-linecap="round"/>
  <path d="M44 182 Q60 150 80 182Z" fill="#1b130c" ${S(2.4)}/><path d="M52 180 Q60 164 68 180Z" fill="#f2a541"/><path d="M56 180 Q60 170 64 180Z" fill="#ffd57a"/>
  <path d="M108 138 L112 182 H132 L128 138Z" fill="${C.wood2}" ${S(2.4)}/><path d="M110 150 H130 M111 164 H131" stroke="${K}" stroke-width="2"/>
  <path d="M18 182 q6 -8 14 0z" fill="#17120e" ${S(1.6)}/><path d="M92 76 V56" ${S(2.6)}/>${cage(92,56,.6)}</g>`,
 mine: ()=>`${halo(70,120,26)}${bsh(90)}<g filter="url(#ink)">
  <path d="M20 182 L30 118 L56 72 L96 52 L136 66 L176 112 L186 182Z" fill="${C.stone}" ${S(3.2)}/>${hatchP('M96 52 L136 66 L176 112 L186 182 L110 182Z',.65)}
  <path d="M40 124 L62 100 M120 78 L142 92 M150 130 L168 150 M72 70 L88 84" stroke="${K}" stroke-width="2" opacity=".6" fill="none"/>
  <path d="M52 182 L56 124 L116 122 L120 182Z" fill="${C.wood}" ${S(3.4)}/><path d="M64 182 L66 134 Q86 120 106 134 L108 182Z" fill="#0c0806" ${S(2.8)}/>
  <path d="M46 130 H126 L120 118 H52Z" fill="${C.wood2}" ${S(2.8)}/><path d="M60 130 L56 182 M112 130 L116 182" ${S(3.4)} fill="none"/>
  <path d="M64 176 H108 M70 182 L74 172 M98 182 L102 172" stroke="${K}" stroke-width="2.4"/>
  <path d="M118 182 L122 158 L158 156 L162 182Z" fill="${C.iron2}" ${S(2.6)}/>${[126,138,150].map((x,i)=>`<path d="M${x} 158 l4 -8 l6 6 l5 -6 l4 8z" fill="${['#8fb0c8','#c9c4b4','#8fb0c8'][i]}" ${S(1.6)}/>`).join('')}${[[128,184],[154,184]].map(([x,y])=>`<circle cx="${x}" cy="${y-2}" r="5" fill="${C.iron}" ${S(1.8)}/>`).join('')}
  <path d="M30 176 L12 160 M24 182 L10 170" stroke="${K}" stroke-width="5" stroke-linecap="round"/><path d="M8 156 Q22 148 28 160" fill="none" stroke="${C.iron}" stroke-width="5"/><path d="M8 156 Q22 148 28 160" fill="none" stroke="${K}" stroke-width="1"/>
  <path d="M86 118 V104" ${S(2.4)}/>${cage(86,104,.55)}${flame(86,100,.55)}</g>`,
};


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
// communal cottage levels I-III: hovel, two-family house, communal longhouse (concept-art/ink-ember/cmn.part.js)
// ---- Communal cottage (Ink & Ember, witch-hunter Watch): a longhouse where several families live under one roof ----
const cmSlate=(x1,x2,x3,x4,yT,yB,col=C.roof)=>{let o=`<path d="M${x1} ${yB} L${x2} ${yT} L${x3} ${yT} L${x4} ${yB}Z" fill="${col}" ${S(3)}/>`;for(let y=yT+7,r=0;y<yB;y+=7,r++){const t=(y-yT)/(yB-yT),l=x2+(x1-x2)*t,rr=x3+(x4-x3)*t;o+=`<path d="M${l+2} ${y} H${rr-2}" stroke="${K}" stroke-width="1.1" opacity=".75"/>`;for(let x=l+5+(r%2)*4;x<rr-3;x+=8)o+=`<path d="M${x} ${y} v7" stroke="${K}" stroke-width=".8" opacity=".6"/>`;}return o+hatchP(`M${(x2+x3)/2} ${yT} L${x3} ${yT} L${x4} ${yB} L${(x1+x4)/2} ${yB}Z`,.5);};
const cmArch=(x,y,w,h)=>`M${x} ${y} V${y-h+w*.7} Q${x+w*.04} ${y-h+w*.2} ${x+w/2} ${y-h} Q${x+w*.96} ${y-h+w*.2} ${x+w} ${y-h+w*.7} V${y}Z`;
const cmChim=(x,y,h)=>`<path d="M${x} ${y} L${x+1} ${y-h} H${x+15} L${x+16} ${y}Z" fill="${C.stone}" ${S(2.6)}/><path d="M${x+8} ${y-h} V${y}" stroke="${K}" stroke-width="0"/>${[1,2,3].map(i=>`<path d="M${x+1} ${y-h+i*h/4} H${x+15}" stroke="${K}" stroke-width="1"/>`).join('')}${hatchP(`M${x+8} ${y-h} H${x+15} L${x+16} ${y} H${x+8}Z`,.55)}<path d="M${x-2} ${y-h} H${x+18}" ${S(3)}/>${smoke(x+8,y-h-3)}`;
const cmDoor=(x,y,w,h,col)=>`<path d="${cmArch(x,y,w,h)}" fill="${col}" ${S(2.8)}/>${[1,2,3].map(i=>`<path d="M${x+w*i/4} ${y} V${y-h+w*.55}" stroke="${K}" stroke-width="1.1" opacity=".7"/>`).join('')}<path d="M${x} ${y-h*.55} H${x+w} M${x} ${y-h*.28} H${x+w}" stroke="${C.iron2}" stroke-width="2.2"/><circle cx="${x+w-4}" cy="${y-h*.4}" r="1.5" fill="${C.amb}"/><path d="M${x+w/2+w*.3} ${y-h+4} l-4 4" stroke="${K}" stroke-width="0"/>`;
const cmCharm=(x,y)=>`<path d="M${x-5} ${y} a5 5 0 1 1 10 0" fill="none" stroke="${C.iron}" stroke-width="2.6"/><path d="M${x-5} ${y} a5 5 0 1 1 10 0" fill="none" stroke="${K}" stroke-width=".8"/><path d="M${x-5} ${y} v2 M${x+5} ${y} v2" stroke="${K}" stroke-width="1.6"/>`;
const cmShut=(x,y,w,h,col)=>`<path d="M${x} ${y} V${y+h} H${x-w} V${y+1}Z M${x+w*0} ${y}" fill="${col}" ${S(2)}/>`;
const cmWin=(x,y,w,h,col)=>`${cmShut(x,y,5,h,col)}${cmShut(x+w+5,y,5,h,col).replace(/H[-\d.]+ V/,m=>m)}${win(x,y,w,h)}`;
const cmCloth=(x,y,w,h,col)=>`<path d="M${x} ${y} H${x+w} L${x+w} ${y+h} L${x+w*.5} ${y+h-4} L${x} ${y+h}Z" fill="${col}" ${S(1.8)}/><path d="M${x+w*.5} ${y} v${h-3}" stroke="${K}" stroke-width=".8" opacity=".5"/>`;
const cmBarrel=(x,y)=>`<path d="M${x} ${y} Q${x-3} ${y-9} ${x} ${y-18} H${x+14} Q${x+17} ${y-9} ${x+14} ${y}Z" fill="${C.wood2}" ${S(2.2)}/><path d="M${x-1} ${y-5} H${x+15} M${x-1} ${y-13} H${x+15}" stroke="${K}" stroke-width="1.8"/>`;
const cmHay=(x,y)=>`<path d="M${x} ${y} L${x+2} ${y-14} L${x+22} ${y-15} L${x+24} ${y}Z" fill="#d9b44a" ${S(2.4)}/><path d="M${x+4} ${y-7} H${x+21} M${x+8} ${y-14} l-1 14 M${x+16} ${y-15} l1 15" stroke="${K}" stroke-width="1.1"/>`;
const CMN={};
CMN.house3=()=>`${halo(100,128,62)}${halo(100,150,36)}${bsh(88)}<g transform="translate(100 184) scale(.86) translate(-100 -184)"><g filter="url(#ink)">
 ${cmSlate(-2,34,166,202,48,104)}<path d="M-2 105 H202" ${S(3.6)}/>
 ${cmChim(38,80,32)}${cmChim(66,72,26)}${cmChim(142,78,32)}
 <path d="M96 52 L98 34 L112 34 L114 52Z" fill="${C.wood}" ${S(2.4)}/><path d="M92 36 L105 22 L118 36Z" fill="${C.roof}" ${S(2.4)}/><path d="M100 42 q5 8 10 0 l-1 -4 h-8z" fill="#b08a3a" ${S(1.6)}/><path d="M105 22 V12" ${S(2)}/>${cage(105,6,.55)}
 <path d="M8 144 L10 104 H192 L194 144Z" fill="${C.cloth}" ${S(3)}/>
 ${[10,69,129,192].map(x=>`<path d="M${x} 104 V144" stroke="${C.wood}" stroke-width="5"/><path d="M${x} 104 V144" stroke="${K}" stroke-width="1"/>`).join('')}
 <path d="M10 104 L69 144 M69 104 L10 144 M129 104 L192 144 M192 104 L129 144" stroke="${C.wood}" stroke-width="3.2"/><path d="M69 124 H129" stroke="${C.wood}" stroke-width="3.2"/>
 ${hatchP('M100 104 H192 L194 144 H100Z',.35)}
 ${cmWin(24,108,14,16,C.red)}${cmWin(150,108,14,16,'#2f7a66')}
 <path d="M86 106 H114 V126 Q100 132 86 126Z" fill="${C.amb}" ${S(2.6)}/><path d="M100 106 V129 M86 117 H114" stroke="${K}" stroke-width="1.6"/>
 <path d="M4 144 H198" ${S(5)}/><path d="M6 128 H196" ${S(3.4)}/>${Array.from({length:17},(_,i)=>`<path d="M${12+i*11} 128 V144" stroke="${K}" stroke-width="2"/>`).join('')}<path d="M6 128 H196" stroke="${C.wood2}" stroke-width="1.4"/>
 ${cmCloth(46,129,13,22,C.red)}${cmCloth(138,129,14,24,'#2f7a66')}${cmCloth(18,129,11,18,'#c9a02a')}${cmCloth(166,129,12,20,'#c9a02a')}${cmCloth(76,129,10,16,C.cloth)}
 <path d="M12 184 L14 144 L190 144 L192 184Z" fill="${C.stone}" ${S(3)}/>${[154,164,174].map((y,r)=>`<path d="M13 ${y} H191" stroke="${K}" stroke-width="1.1"/>${Array.from({length:10},(_,i)=>`<path d="M${22+i*18+(r%2?9:0)} ${y} v-10" stroke="${K}" stroke-width=".9"/>`).join('')}`).join('')}
 ${hatchP('M102 144 H190 L192 184 H102Z',.55)}
 ${cmDoor(26,184,20,34,C.red)}${cmCharm(36,146)}${cmDoor(154,184,20,34,'#2f7a66')}${cmCharm(164,146)}
 <path d="${cmArch(84,184,32,44)}" fill="#3b1c0c" ${S(3.2)}/><path d="M86 184 Q100 160 114 184Z" fill="${C.amb}" opacity=".8"/>${flame(100,181,1.1)}<path d="M84 184 V160 Q84 146 100 140 Q116 146 116 160 V184" fill="none" stroke="${C.iron2}" stroke-width="2.6"/>${cmCharm(100,137)}
 ${win(54,158,12,14)}${win(136,158,12,14)}
 ${[[52,152],[148,152]].map(([x,y])=>`<path d="M${x} ${y-8} V${y}" ${S(1.6)}/>${cage(x+(x<100?4:-2),y,.42)}`).join('')}
 <path d="M200 140 L214 184 L206 184 L194 144Z" fill="${C.wood}" ${S(2.4)}/>${[150,160,170,180].map((y,i)=>`<path d="M${196+i*5} ${y} h10" stroke="${K}" stroke-width="2.6"/>`).join('')}<path d="M194 128 V144 M200 128 V144" ${S(2)}/>
 <path d="M60 188 L68 168 L76 188" fill="none" ${S(2.4)}/><path d="M60 178 Q68 192 78 178Z" fill="${C.iron2}" ${S(2.2)}/>${flame(68,187,.6)}
 <path d="M-2 184 L0 164 Q14 158 28 164 L30 184Z" fill="${C.stone}" ${S(2.6)}/>${[170,177].map(y=>`<path d="M0 ${y} H29" stroke="${K}" stroke-width="1"/>`).join('')}${hatchP('M14 160 L28 164 L30 184 L14 184Z',.55)}<ellipse cx="14" cy="164" rx="14" ry="4" fill="#1b130c" ${S(2.2)}/><path d="M2 164 V138 M26 164 V138" ${S(3)}/><path d="M0 140 L14 128 L28 140Z" fill="${C.roof}" ${S(2.2)}/><path d="M14 140 V154" stroke="${K}" stroke-width="1.2"/><path d="M10 154 H18 L17 161 H11Z" fill="${C.wood2}" ${S(1.6)}/>
 ${cmBarrel(176,190)}${cmHay(-12,186)}${crow(58,50)}${crow(176,100)}</g></g>`;

const cmSag=(x1,x2,y,n=12)=>{let o='';for(let i=0;i<n;i++){const x=x1+(x2-x1)*i/n;o+=`<path d="M${x} ${y} l${2+(i%3)} ${6+(i%4)*2}" stroke="${K}" stroke-width="1.2"/>`;}return o;};
const cmThatch=(pts,seed=0)=>`<path d="${pts}" fill="#8a7640" ${S(3)}/>`;
// level 1: a one-room hovel, cold and damp
CMN.house1=()=>`${halo(100,150,34)}${bsh(62)}<g filter="url(#ink)">
 <path d="M122 120 L124 78 L142 74 L144 124Z" fill="#7a6a58" ${S(2.6)}/><path d="M122 100 H143 M123 88 H142" stroke="${K}" stroke-width="1"/><path d="M118 78 H148" ${S(3)}/>${smoke(132,70)}
 <path d="M50 184 L54 136 L146 134 L150 184Z" fill="#6a5a44" ${S(3)}/>
 <path d="M58 150 L90 138 M56 168 L88 150 M112 142 L146 150 M116 168 L148 160" stroke="${K}" stroke-width="1.4" opacity=".8"/>
 <path d="M60 140 L80 140 L84 160 L62 164Z M118 152 L140 148 L142 172 L120 174Z" fill="#8a7860" ${S(1.6)}/>
 <path d="M54 136 L76 156 M92 136 L72 158 M70 136 V184" stroke="${C.wood}" stroke-width="3" opacity=".9"/>
 <path d="M146 134 L150 184 L142 184 L138 138Z" fill="url(#hatch)" opacity=".7"/>
 <path d="M30 140 Q52 106 100 88 Q150 104 172 142 L158 136 L150 146 L138 134 L126 148 L112 136 L98 148 L84 136 L70 146 L56 134 L44 144Z" fill="#8a7640" ${S(3)}/>
 ${[0,1,2,3,4,5].map(i=>`<path d="M${46+i*20} ${132-Math.abs(i-2.5)*4} L${52+i*20} ${112+Math.abs(i-2.5)*7}" stroke="${K}" stroke-width="1.2" opacity=".7"/>`).join('')}
 <path d="M88 108 Q100 100 112 110 Q108 122 96 120Z" fill="#2a2018" ${S(1.8)}/><path d="M64 128 Q76 118 90 126" stroke="#4f7a2c" stroke-width="5" fill="none" stroke-linecap="round" opacity=".85"/><path d="M118 120 Q132 112 146 126" stroke="#4f7a2c" stroke-width="4" fill="none" stroke-linecap="round" opacity=".7"/>
 ${hatchP('M100 88 Q150 104 172 142 L158 136 L150 146 L138 134 L126 148 L112 136 L100 140Z',.5)}
 <path d="M30 140 L26 150 M172 142 L176 154" ${S(2)}/>
 <path d="M88 184 L90 150 Q100 142 112 150 L114 184Z" fill="#1b130c" ${S(2.8)}/><path d="M94 154 V184 M100 150 V184 M107 152 V184" stroke="${C.wood}" stroke-width="2"/><path d="M86 166 H116" stroke="${C.iron2}" stroke-width="2.2"/>
 <path d="M64 150 H78 V162 H64Z" fill="#5a4a38" ${S(2.2)}/><path d="M64 150 L78 162 M78 150 L64 162" stroke="${C.wood2}" stroke-width="2.4"/><path d="M70 153 h4 v3 h-4z" fill="${C.amb}" opacity=".7"/>
 <path d="M122 150 V158" ${S(1.6)}/>${cage(122,158,.4)}
 <path d="M36 184 L40 168 M44 184 L46 172 M126 184 L128 170 M142 184 L142 172" ${S(3)}/><path d="M30 174 H46 M124 176 H148" stroke="${C.wood2}" stroke-width="2.4"/>
 <path d="M150 184 L154 166 H176 L178 184Z" fill="#6e4b30" ${S(2.2)}/>${[158,166,174].map(x=>`<path d="M${x} 166 V184" stroke="${K}" stroke-width="1.2"/>`).join('')}
 <ellipse cx="72" cy="188" rx="14" ry="3.4" fill="#6a8a96" opacity=".75" ${S(1)}/><path d="M26 186 L22 170 L32 168 L34 186Z" fill="${C.wood2}" ${S(2)}/>${crow(106,86)}</g>`;
// level 2: a two-family timber house, crowded but standing
CMN.house2=()=>`${halo(100,140,50)}${bsh(80)}<g filter="url(#ink)">
 <path d="M96 100 L98 58 L114 56 L116 104Z" fill="${C.stone}" ${S(2.6)}/>${[66,78,90].map(y=>`<path d="M97 ${y} H115" stroke="${K}" stroke-width="1"/>`).join('')}<path d="M92 58 H120" ${S(3)}/>${smoke(106,52)}${smoke(111,28)}
 <path d="M26 184 L30 118 L174 116 L178 184Z" fill="#a89470" ${S(3)}/><path d="M36 128 L60 124 M120 126 L168 124 M40 170 L66 166 M138 172 L170 168" stroke="${K}" stroke-width="1.2" opacity=".5"/>
 ${[30,78,128,174].map(x=>`<path d="M${x} 118 V184" stroke="${C.wood}" stroke-width="5"/>`).join('')}<path d="M30 118 L78 184 M78 118 L30 184 M128 118 L174 184 M174 118 L128 184" stroke="${C.wood}" stroke-width="2.8" opacity=".85"/><path d="M30 150 H174" stroke="${C.wood}" stroke-width="3.2"/>
 <path d="M40 124 L62 130 L58 142 L38 138Z M142 134 L166 128 L168 142 L146 146Z" fill="#7a6a58" opacity=".8"/>
 ${hatchP('M102 117 L174 116 L178 184 L102 184Z',.45)}
 <path d="M12 122 L100 58 L190 120 L174 120 L100 72 L28 124Z" fill="#8a7640" ${S(3)}/><path d="M28 124 L100 72 L174 120Z" fill="#8a7640" ${S(2.4)}/>
 ${[0,1,2,3].map(r=>`<path d="M${40+r*4} ${112-r*10} L${44+r*4} ${116-r*10} M${60+r*5} ${112-r*10} L${64+r*5} ${116-r*10} M${90+r*3} ${112-r*10} L${94+r*3} ${116-r*10} M${130-r*4} ${112-r*10} L${134-r*4} ${116-r*10}" stroke="${K}" stroke-width="1.2" opacity=".7"/>`).join('')}${hatchP('M100 72 L174 120 L100 120Z',.5)}
 <path d="M52 112 L74 92 L92 106 L72 114Z" fill="${C.roof}" ${S(2.2)}/><path d="M128 100 L150 112 L134 120 L118 108Z" fill="${C.roof}" ${S(2.2)}/><path d="M104 96 Q114 90 124 98" stroke="#4f7a2c" stroke-width="4" fill="none" stroke-linecap="round" opacity=".8"/>${[[60,104],[70,100],[138,108]].map(([x,y])=>`<path d="M${x} ${y} l3 7" stroke="${K}" stroke-width="1"/>`).join('')}
 <path d="M12 122 L8 132 M190 120 L194 130" ${S(2)}/>
 ${cmWin(44,126,13,14,'#5a4a38')}${cmWin(142,126,13,14,'#5a4a38')}
 ${cmDoor(60,184,19,34,'#6a4a30')}${cmCharm(69,148)}${cmDoor(122,184,19,34,'#4a6a60')}${cmCharm(131,148)}
 <path d="M60 184 H79 M122 184 H141" stroke="${K}" stroke-width="0"/>
 <path d="M84 184 V160 H100 V184Z" fill="${C.wood}" ${S(2.2)}/><path d="M84 160 L100 176 M100 160 L84 176" stroke="${K}" stroke-width="1" opacity=".6"/>
 ${win(104,160,12,12)}
 <path d="M54 144 V150" ${S(1.6)}/>${cage(54,150,.4)}<path d="M150 150 V156" ${S(1.6)}/>${cage(150,156,.4)}
 <path d="M176 184 L180 148 L206 140 L208 184Z" fill="${C.wood}" ${S(2.6)}/>${planks([186,194,202],150,184)}<path d="M172 150 L190 132 L212 144 L206 146 L190 138 L180 154Z" fill="${C.roof}" ${S(2.4)}/>${[0,1,2].map(i=>`<path d="M${184+i*7} 176 h6 M${186+i*7} 168 h6" stroke="${C.wood2}" stroke-width="4"/>`).join('')}
 <path d="M10 128 H40 M10 126 V150" stroke="${K}" stroke-width="0"/>
 <path d="M12 184 L14 160 H30 L32 184Z" fill="${C.wood2}" ${S(2.2)}/><path d="M13 168 H31 M13 176 H31" stroke="${K}" stroke-width="1.4"/><path d="M14 160 q8 -5 16 0" stroke="#7fb4c8" stroke-width="2" fill="none"/>
 <path d="M96 142 L130 138" stroke="${K}" stroke-width="1.6"/>${cmCloth(100,139,9,14,'#c9a02a')}${cmCloth(113,138,9,12,C.cloth)}
 ${cmHay(150,186)}${crow(24,114)}</g>`;
CMN.cottage=(c,k,l=1)=>l>=3?CMN.house3():l===2?CMN.house2():CMN.house1();


export const INK_L = { ...W2, cottage: CMN.cottage, lampguard: ART.lampguard, lightbearer: ART.lightbearer, beacon, warden: TIERS.warden, witchbreaker: TIERS.lknight, lensbow: TIERS.lensbow, arbalester: TIERS.arbalester, wickrunner: TIERS.wickrunner, hearthporter: TIERS.hearth, lighthold: TIERS.lighthold, lampfather: TIERS.lampfather, stables: BLD2.stables, infirmary: BLD2.infirmary, farm: BLD2.farm, tavern: BLD2.tavern, chapel: BLD2.chapel, hearthhall: BLD2.hearthhall, lumbercamp: BLD2.lumbercamp, rendery: BLD2.rendery, mine: BLD2.mine };
export const INK_G = { shade: ART.shade };
export const INK_DEFS = DEFS;

// ---- 2026-12-22: distinct Watch buildings (barracks, stables, infirmary, tavern, chapel, hearth hall, storehouse, dockyard, dye works aerie, foundry, sunforge) ----
const skHead=(x,y,s=1,f=1,{col='#3a2a1e',mask=false,bard=false}={})=>`<g transform="translate(${x} ${y}) scale(${s*f} ${s})"><path d="M-12 24 Q-10 -6 2 -24 L12 -30 Q22 -32 26 -22 L22 -14 Q18 -18 14 -10 Q10 6 12 24Z" fill="${col}" ${S(2.4)}/><path d="M6 -28 L4 -38 L11 -30Z" fill="${col}" ${S(1.6)}/><circle cx="19" cy="-22" r="2" fill="${mask?C.amb:'#eef3f4'}"/><circle cx="19" cy="-22" r=".8" fill="${K}"/><path d="M2 -24 Q-6 -14 -6 4 M-1 -22 Q-9 -8 -10 12" stroke="${K}" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M12 -30 Q24 -30 26 -22" fill="none" stroke="${C.red}" stroke-width="2.2"/><path d="M14 -12 Q18 -10 22 -14" stroke="${C.iron}" stroke-width="2" fill="none"/>${mask?`<path d="M9 -34 L26 -28 L26 -14 L16 -10 L9 -20Z" fill="${C.iron}" ${S(2)}/><path d="M17 -22 h6" stroke="${C.amb}" stroke-width="2"/><path d="M14 -34 L16 -42" stroke="${K}" stroke-width="2"/>`:''}${bard?`<path d="M-12 24 Q-10 0 0 -10 L8 -4 Q4 8 6 24Z" fill="${C.red}" ${S(2)}/>`:''}<path d="M-4 -2 Q4 4 10 -2" stroke="url(#hatch)" stroke-width="5" opacity=".6" fill="none"/></g>`;

// ---- distinct Watch buildings, cheap first pass (silhouette and material per building) ----
const D={log:'#8a6a42',logD:'#5a3e24',plaster:'#e6dcc2',green:'#4f8a4a',copper:'#b8704a',teal:'#3fa08a',brick:'#8a3e2a',soot:'#2a2622',brass:'#c9a24a',canvas:'#e8dfc4',turf:'#5f9a3a',ochre:'#d9b44a',slate:'#7b8794',rust:'#7a3a22',orange:'#d98a3a'};
const dTop=(x,y,r,col)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${col}" opacity=".28"/>`;
const DST={
 // Barracks: low palisade fort, wide and spiky
 barracks:()=>`${halo(100,130,50)}${bsh(94)}<g filter="url(#ink)">
  <path d="M64 130 L100 92 L136 130Z" fill="${C.roof}" ${S(3)}/><path d="M68 130 H132 V152 H68Z" fill="${D.log}" ${S(2.6)}/>
  ${Array.from({length:21},(_,i)=>{const x=8+i*9.2;return `<path d="M${x-4} 184 V${140+(i%3)*4} L${x} ${126+(i%4)*3} L${x+4} ${140+(i%3)*4} V184Z" fill="${D.log}" ${S(1.8)}/>`}).join('')}
  <path d="M8 156 H192" stroke="${K}" stroke-width="3"/><path d="M8 172 H192" stroke="${K}" stroke-width="3"/>${hatchP('M100 126 H192 V184 H100Z',.35)}
  <path d="M82 184 V150 Q100 128 118 150 V184Z" fill="#1b130c" ${S(3)}/><path d="M90 184 V148 M100 184 V138 M110 184 V148" stroke="${C.iron2}" stroke-width="2"/>
  ${[[78,96],[122,96]].map(([x,y])=>`<path d="M${x-8} 184 V${y} H${x+8} V184Z" fill="${D.logD}" ${S(2.6)}/><path d="M${x-10} ${y} L${x} ${y-14} L${x+10} ${y}Z" fill="${C.red}" ${S(2.2)}/><path d="M${x} ${y-14} V${y-26}" ${S(1.8)}/><path d="M${x} ${y-26} l10 3 l-10 4z" fill="${C.red}" ${S(1.2)}/>`).join('')}
  <path d="M182 184 V120" ${S(3.4)}/><path d="M174 134 H190" ${S(3)}/><circle cx="182" cy="112" r="8" fill="${C.cloth}" ${S(2.2)}/><path d="M178 112 h8" stroke="${K}" stroke-width="1.4"/>
  ${[0,1,2].map(i=>`<path d="M${24+i*8} 184 L${27+i*8} 112" stroke="${K}" stroke-width="3.4"/><path d="M${24+i*8} 184 L${27+i*8} 112" stroke="${C.wood2}" stroke-width="1.4"/><path d="M${27+i*8} 112 l-2 -8 l5 7z" fill="${C.iron}" ${S(1)}/>`).join('')}</g>`,
 // Stables: ochre gambrel barn with a hay loft and hoist
 stables:()=>`${halo(100,130,56)}${bsh(92)}<g filter="url(#ink)">
  <path d="M28 184 L30 104 H172 L174 184Z" fill="${D.ochre}" ${S(3)}/>${planks([44,58,72,86,114,128,142,156],106,182)}${hatchP('M102 104 H172 L174 184 H102Z',.4)}
  <path d="M14 108 L38 66 L100 44 L162 66 L186 108 L172 108 L156 78 L100 62 L44 78 L28 108Z" fill="${D.rust}" ${S(3)}/><path d="M28 108 L44 78 L100 62 L156 78 L172 108Z" fill="${D.rust}" ${S(2.4)}/>${[0,1,2].map(r=>`<path d="M${40+r*6} ${100-r*10} H${160-r*6}" stroke="${K}" stroke-width="1.2" opacity=".7"/>`).join('')}${hatchP('M100 62 L156 78 L172 108 L100 108Z',.5)}
  <path d="M86 86 L88 66 H114 L116 86Z" fill="#1b130c" ${S(2.4)}/><path d="M88 84 L100 68 L114 84" fill="${D.ochre}" ${S(1.6)}/>
  <path d="M100 62 L100 40 L140 38" ${S(4)} fill="none"/><path d="M140 38 V56" stroke="${K}" stroke-width="2"/><path d="M130 54 H150 L148 68 H132Z" fill="#e8c860" ${S(2)}/>
  ${[0,1,2].map(i=>{const x=40+i*40;return `<path d="M${x} 184 V134 Q${x+16} 118 ${x+32} 134 V184Z" fill="#3b1c0c" ${S(2.6)}/><path d="M${x} 160 H${x+32}" stroke="${D.logD}" stroke-width="4"/>`}).join('')}
  ${skHead?`${skHead(56,150,.7,1,{col:'#5a3a24'})}${skHead(96,150,.7,1,{col:'#8a8a82'})}${skHead(136,150,.7,1,{col:'#2a1d14'})}`:''}
  ${[0,1,2].map(i=>`<path d="M${150+i*14} 184 L${152+i*14} 170 H${164+i*14} L${166+i*14} 184Z" fill="#e8c860" ${S(1.8)}/>`).join('')}</g>`,
 // Infirmary: tall white hospice with a GREEN lantern
 infirmary:()=>`<defs><radialGradient id="ghalo"><stop offset="0" stop-color="#5fe08a" stop-opacity=".4"/><stop offset=".6" stop-color="#5fe08a" stop-opacity=".15"/><stop offset="1" stop-color="#5fe08a" stop-opacity="0"/></radialGradient></defs><circle cx="100" cy="76" r="62" fill="url(#ghalo)"/>${halo(100,150,36)}${bsh(80)}<g filter="url(#ink)">
  <path d="M62 184 L66 78 L134 76 L138 184Z" fill="${D.plaster}" ${S(3)}/><path d="M66 100 H134 M66 134 H134" stroke="${C.wood}" stroke-width="4"/><path d="M82 78 L84 184 M118 76 L120 184" stroke="${C.wood}" stroke-width="3"/>${hatchP('M102 77 L134 76 L138 184 L102 184Z',.35)}
  <path d="M66 84 L100 34 L134 82 V80 H66Z" fill="${D.plaster}"/><path d="M52 82 L100 18 L148 80 L134 80 L100 36 L66 82Z" fill="#3f6a5a" ${S(3)}/><path d="M66 82 L100 36 L134 80Z" fill="#3f6a5a" ${S(2.4)}/>${hatchP('M100 36 L134 80 L100 80Z',.5)}
  <path d="M100 18 V4" ${S(2.4)}/><path d="M92 4 H108 L104 -6 H96Z" fill="#9fe0b4" ${S(2)}/><path d="M100 -4 q-5 6 0 10 q5 -4 0 -10" fill="#7bf0a0" ${S(1.2)}/>
  <path d="M84 104 L86 128 H98 V104Z M104 104 V128 H116 L118 104Z" fill="#8be0a4" ${S(2.4)}/><path d="M91 104 V128 M111 104 V128" stroke="${K}" stroke-width="1.4"/>
  <path d="M90 184 V150 Q100 138 110 150 V184Z" fill="#1b130c" ${S(2.6)}/><path d="M100 118 v-10 M95 113 h10" stroke="#2e9a5a" stroke-width="4"/>
  <path d="M138 184 L152 140 L160 142 L148 184Z" fill="${C.wood2}" ${S(2)}/><path d="M144 160 H156" ${S(1.6)}/>
  ${[0,1].map(r=>`<path d="M16 ${170+r*8} H58" stroke="#6a4a2a" stroke-width="5"/>${Array.from({length:6},(_,i)=>`<path d="M${20+i*7} ${170+r*8} q-3 -8 0 -10 q3 3 0 10" fill="#5fb04a" ${S(1)}/>`).join('')}`).join('')}
  <path d="M70 84 V94 M130 84 V94" ${S(1.4)}/>${[72,80,128].map(x=>`<path d="M${x} 92 l-1.5 9 l3 0z" fill="#8bc05a" ${S(1)}/>`).join('')}</g>`,
 // Tavern: three storeys, each wider and leaning, sign on an arm
 tavern:()=>`${halo(100,120,56)}${bsh(80)}<g filter="url(#ink)">
  <path d="M60 184 L62 142 L140 140 L142 184Z" fill="${D.orange}" ${S(3)}/><path d="M52 142 L54 104 L152 100 L154 142Z" fill="#c97a30" ${S(3)}/><path d="M44 104 L48 66 L160 62 L164 104Z" fill="${D.orange}" ${S(3)}/>
  ${[[60,142],[52,104],[44,66]].map(([x,y])=>`<path d="M${x-4} ${y+2} H${x+112}" stroke="${C.wood}" stroke-width="5"/>`).join('')}${hatchP('M104 63 L160 62 L164 104 L154 100 L152 142 L142 184 L104 184Z',.3)}
  <path d="M50 68 L106 20 L160 62 V68 Z" fill="${D.orange}"/><path d="M38 68 L104 8 L170 62 L158 64 L106 22 L52 70Z" fill="${D.rust}" ${S(3)}/>${hatchP('M104 8 L170 62 L158 64 L106 22Z',.4)}
  <path d="M150 40 L152 6 L166 4 L166 44" fill="${C.stone}" ${S(2.4)}/>${smoke(158,2)}
  ${win(62,152,14,16)}${win(112,152,14,16)}${win(66,114,14,16)}${win(104,112,14,16)}${win(128,112,12,16)}${win(58,76,14,16)}${win(90,74,14,16)}${win(126,74,14,16)}
  <path d="M86 184 V160 Q100 146 114 160 V184Z" fill="${C.amb}" ${S(3)}/><path d="M100 150 V184" stroke="${K}" stroke-width="1.8"/>
  <path d="M164 118 H190" ${S(3.4)}/><path d="M184 118 v8" ${S(1.6)}/><path d="M174 126 H196 V146 H174Z" fill="${C.bone}" ${S(2.2)}/><path d="M180 132 h10 v9 h-10z" fill="${C.amb}" ${S(1.4)}/><path d="M190 134 q5 2 0 6" stroke="${K}" stroke-width="1.6" fill="none"/>
  ${barrel(30,186)}${barrel(44,190)}</g>`,
 // Chapel: narrow blue-grey nave and a needle spire
 chapel:()=>`${halo(70,40,30)}${bsh(60)}<g filter="url(#ink)">
  <path d="M84 184 L86 112 L152 110 L154 184Z" fill="${D.slate}" ${S(3)}/>${[124,136,148,160,172].map(y=>`<path d="M85 ${y} H153" stroke="${K}" stroke-width="1"/>`).join('')}${hatchP('M120 111 L152 110 L154 184 L120 184Z',.45)}
  <path d="M90 114 L119 82 L148 112Z" fill="${D.slate}"/><path d="M78 114 L119 68 L160 112 L148 112 L119 82 L90 114Z" fill="#2c3646" ${S(3)}/><path d="M119 68 L160 112 L148 112 L119 82Z" fill="url(#hatch)" opacity=".5"/>
  <path d="M44 184 L46 70 L82 68 L84 184Z" fill="${D.slate}" ${S(3)}/>${[84,98,112,126,140,154,168].map((y,r)=>`<path d="M45 ${y} H83" stroke="${K}" stroke-width="1"/>`).join('')}${hatchP('M64 69 L82 68 L84 184 L64 184Z',.5)}
  <path d="M40 70 L64 -44 L88 68Z" fill="#2c3646" ${S(3)}/><path d="M64 -44 L88 68 L64 68Z" fill="url(#hatch)" opacity=".5"/><path d="M64 -44 V-58 M58 -52 H70" ${S(2.4)}/>
  <path d="M56 100 V84 Q64 74 72 84 V100Z" fill="#1b130c" ${S(2.2)}/><path d="M58 94 Q64 86 70 94" fill="#b08a3a" ${S(1.2)}/>${[58,72].map(x=>`<path d="M${x} 150 V128 Q${x+6} 120 ${x+12} 128 V150Z" fill="${C.amb}" ${S(2.2)}/>`).join('')}
  ${[96,126].map(x=>`<path d="M${x} 168 V132 Q${x+8} 120 ${x+16} 132 V168Z" fill="${C.amb}" ${S(2.4)}/>`).join('')}<circle cx="119" cy="98" r="9" fill="${C.amb}" ${S(2.4)}/><path d="M119 89 V107 M110 98 H128" stroke="${K}" stroke-width="1.4"/>
  <path d="M50 184 V164 Q64 154 78 164 V184Z" fill="#1b130c" ${S(2.4)}/>
  ${[[28,186],[168,186],[182,184]].map(([x,y])=>`<path d="M${x} ${y} V${y-20} M${x-6} ${y-14} H${x+6}" ${S(3)}/>`).join('')}</g>`,
 // Hearth Hall: very wide low turf-roofed longhall with horned gables
 hearthhall:()=>`${halo(100,140,70)}${bsh(100)}<g filter="url(#ink)">
  <path d="M6 184 L10 132 H190 L194 184Z" fill="${D.logD}" ${S(3)}/>${Array.from({length:12},(_,i)=>`<path d="M${10+i*15.5} 134 L${10+i*15.5} 182" stroke="${K}" stroke-width="1.2" opacity=".7"/>`).join('')}${hatchP('M100 132 H190 L194 184 H100Z',.4)}
  <path d="M-4 140 Q20 100 100 90 Q180 100 204 140 L190 134 L100 106 L10 134Z" fill="${D.turf}" ${S(3)}/>${Array.from({length:14},(_,i)=>`<path d="M${22+i*12} ${112+Math.abs(7-i)*2.6} l-2 -7 M${26+i*12} ${112+Math.abs(7-i)*2.6} l2 -6" stroke="#2f6a2a" stroke-width="1.8"/>`).join('')}${[[60,112],[130,108]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="2.6" fill="#f0e060"/>`).join('')}
  <path d="M80 100 L82 56 H118 L120 98Z" fill="${C.stone}" ${S(3)}/>${[66,76,86].map(y=>`<path d="M81 ${y} H119" stroke="${K}" stroke-width="1"/>`).join('')}<path d="M76 56 H124" ${S(4)}/>${smoke(92,50)}${smoke(108,46)}
  ${[[10,1],[190,-1]].map(([x,f])=>`<path d="M${x} 132 Q${x+f*8} 104 ${x+f*2} 90 M${x} 132 Q${x-f*8} 110 ${x-f*14} 98" stroke="${K}" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M${x} 132 Q${x+f*8} 104 ${x+f*2} 90 M${x} 132 Q${x-f*8} 110 ${x-f*14} 98" stroke="${C.bone}" stroke-width="3" fill="none" stroke-linecap="round"/>`).join('')}
  <path d="M78 184 V150 Q100 126 122 150 V184Z" fill="${C.amb}" ${S(3.2)}/><path d="M86 184 Q90 160 100 154 Q110 160 114 184Z" fill="#e8651e" ${S(1.8)}/>${flame(100,178,1.6)}
  ${[[34,156,C.red],[54,156,'#2f7a66'],[146,156,'#c9a02a'],[166,156,C.red]].map(([x,y,c])=>`<circle cx="${x}" cy="${y}" r="10" fill="${c}" ${S(2.4)}/><circle cx="${x}" cy="${y}" r="3" fill="${C.iron}" ${S(1)}/>`).join('')}</g>`,
 // Cistern: copper stave tank on stilts
 cistern:()=>`${halo(100,100,40)}${bsh(60)}<g filter="url(#ink)">
  <path d="M64 184 L72 130 M136 184 L128 130 M84 184 L86 130 M116 184 L114 130" ${S(5)}/><path d="M64 184 L72 130 M136 184 L128 130 M84 184 L86 130 M116 184 L114 130" stroke="${D.logD}" stroke-width="2.4"/><path d="M68 160 L132 150 M70 150 L130 164" stroke="${K}" stroke-width="2.6"/>
  <path d="M56 128 Q56 54 100 54 Q144 54 144 128 Q144 140 100 142 Q56 140 56 128Z" fill="${D.copper}" ${S(3.2)}/>${[70,82,94,106,118,130].map(x=>`<path d="M${x} 58 Q${x+1} 100 ${x} 140" stroke="${K}" stroke-width="1" opacity=".55"/>`).join('')}
  <path d="M58 78 Q100 90 142 78 M56 104 Q100 118 144 104 M57 126 Q100 140 143 126" stroke="${K}" stroke-width="5"/><path d="M58 78 Q100 90 142 78 M56 104 Q100 118 144 104 M57 126 Q100 140 143 126" stroke="${C.iron}" stroke-width="2"/>${hatchP('M100 55 Q144 54 144 128 Q144 140 100 142Z',.5)}
  <path d="M58 56 Q100 22 142 56Z" fill="#4a2a18" ${S(3)}/><path d="M100 22 V10" ${S(2)}/>${cage(100,6,.55)}
  <path d="M144 94 H168 V120" stroke="${K}" stroke-width="6" fill="none"/><path d="M144 94 H168 V120" stroke="${D.copper}" stroke-width="3" fill="none"/><path d="M164 120 h8 v6 h-8z" fill="${K}"/><path d="M168 128 q-2 8 0 14" stroke="#2a2622" stroke-width="3" fill="none"/>
  <ellipse cx="170" cy="184" rx="22" ry="5" fill="#15100c" ${S(1.4)}/><ellipse cx="166" cy="183" rx="8" ry="1.6" fill="#6a5a8a" opacity=".7"/>
  <path d="M56 84 L50 186" stroke="${K}" stroke-width="3.4"/>${[96,112,128,144,160,176].map(y=>`<path d="M${56-(y-84)*.06} ${y} h7" stroke="${K}" stroke-width="2.4"/>`).join('')}</g>`,
 // Dockyard: a ship's ribs on the slip, with a crane, over water
 dockyard:()=>`${water()}${bsh(80)}<g filter="url(#ink)">
  <path d="M14 168 H186 V184 H14Z" fill="#6a8a96" opacity=".35"/><path d="M6 178 H70 L86 186 H6Z" fill="${D.logD}" ${S(2.6)}/>
  <path d="M30 170 Q96 190 176 150 L174 132 Q100 168 32 156Z" fill="${D.log}" ${S(3)}/>${[0,1,2,3,4,5,6].map(i=>`<path d="M${44+i*20} ${164-i*3} Q${46+i*20} ${128-i*4} ${56+i*20} ${112-i*3}" stroke="${K}" stroke-width="4.6" fill="none"/><path d="M${44+i*20} ${164-i*3} Q${46+i*20} ${128-i*4} ${56+i*20} ${112-i*3}" stroke="${D.log}" stroke-width="2" fill="none"/>`).join('')}
  <path d="M30 156 Q100 140 178 108" stroke="${K}" stroke-width="4" fill="none"/><path d="M178 108 l8 -14 l-6 20z" fill="${D.logD}" ${S(2)}/>
  <path d="M40 184 L50 164 M70 184 L74 164 M110 184 L108 168 M146 184 L140 164" stroke="${K}" stroke-width="5"/>
  <path d="M150 184 L162 60 L176 60 L186 184Z" fill="none" stroke="${K}" stroke-width="6"/><path d="M150 184 L162 60 L176 60 L186 184Z" fill="none" stroke="${D.log}" stroke-width="2.6"/><path d="M156 150 H182 M158 118 H178 M160 90 H176" stroke="${K}" stroke-width="3"/>
  <path d="M162 62 L100 40 L98 50" stroke="${K}" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M162 62 L100 40" stroke="${D.log}" stroke-width="2.6"/><path d="M100 44 V104" stroke="${K}" stroke-width="1.8"/><path d="M94 104 h12 l-3 8 h-6z" fill="${C.iron}" ${S(1.8)}/>
  <path d="M169 60 V44 l14 4 l-14 6z" fill="${C.red}" ${S(1.6)}/>${crow(80,122)}</g>`,
 // Aerie: a mast with a big diamond kite and a launch platform
 aerie:()=>`${halo(100,40,50)}${bsh(60)}<g filter="url(#ink)">
  <path d="M96 184 V-14" stroke="${K}" stroke-width="9"/><path d="M96 184 V-14" stroke="${D.log}" stroke-width="4"/><path d="M64 184 L96 40 M128 184 L96 40" stroke="${K}" stroke-width="5"/><path d="M64 184 L96 40 M128 184 L96 40" stroke="${D.logD}" stroke-width="2"/>
  <path d="M70 120 H122 L118 128 H74Z" fill="${D.log}" ${S(2.6)}/><path d="M72 120 V104 M120 120 V104 M72 106 H120" stroke="${K}" stroke-width="2.6"/>
  <path d="M96 -14 L150 -52 L196 -6 L150 60Z" fill="${C.red}" ${S(3)}/><path d="M96 -14 L196 -6 M150 -52 L150 60" stroke="${K}" stroke-width="2"/><path d="M150 -52 L196 -6 L150 -6Z" fill="${D.canvas}" ${S(1.6)}/>
  <path d="M150 60 Q130 90 100 112" stroke="${K}" stroke-width="1.8" fill="none"/><path d="M150 60 Q60 100 72 112" stroke="${K}" stroke-width="1.4" fill="none" opacity=".7"/>
  <path d="M150 62 q-8 12 4 18 q-10 8 -2 18 q-8 8 0 14" stroke="${C.red}" stroke-width="3" fill="none"/>
  <path d="M30 184 L32 150 H66 L70 184Z" fill="${D.canvas}" ${S(2.6)}/><path d="M24 152 L50 126 L76 152Z" fill="${C.red}" ${S(2.4)}/><path d="M44 184 V164 H56 V184Z" fill="#1b130c" ${S(2)}/>
  <path d="M130 184 L136 170 H168 L166 184Z" fill="${D.log}" ${S(2.4)}/><path d="M138 170 L160 140 L166 142 L164 170Z" fill="${D.canvas}" ${S(2)}/>
  <path d="M96 -14 V-28" ${S(2)}/>${cage(96,-34,.6)}</g>`,
 // Foundry: soot-black forge with a huge smokestack and a molten mouth
 foundry:()=>`${halo(100,150,50)}<ellipse cx="100" cy="184" rx="90" ry="9" fill="url(#hatch)" opacity=".85"/><g filter="url(#ink)">
  <path d="M118 140 L124 14 L152 14 L158 140Z" fill="${D.brick}" ${S(3.2)}/>${[30,50,70,90,110,130].map(y=>`<path d="M${122+(y-14)*.04} ${y} H${154+(y-14)*.04}" stroke="${K}" stroke-width="1.2"/>`).join('')}<path d="M120 20 H156" stroke="${K}" stroke-width="6"/><path d="M122 44 H154" stroke="${K}" stroke-width="3"/>${hatchP('M138 14 L152 14 L158 140 L138 140Z',.5)}
  <path d="M130 6 Q124 -14 138 -26 Q152 -40 140 -58 M144 4 Q154 -16 142 -34" stroke="#3a3430" stroke-width="12" fill="none" opacity=".55" stroke-linecap="round"/><circle cx="138" cy="14" r="8" fill="#ff7a22" opacity=".55"/>
  <path d="M30 184 L32 134 H172 L176 184Z" fill="${D.soot}" ${S(3)}/>${hatchP('M102 134 H172 L176 184 H102Z',.4)}<path d="M22 138 L100 106 L180 138 L168 138 L100 118 L34 138Z" fill="#3a3430" ${S(3)}/>
  <path d="M52 184 V150 Q76 124 100 150 V184Z" fill="#ff7a22" ${S(3.2)}/><path d="M60 184 V156 Q76 138 92 156 V184Z" fill="#ffd060"/><path d="M52 150 Q76 124 100 150" fill="none" stroke="${C.iron2}" stroke-width="4"/>
  <path d="M36 150 h6 M110 160 h14" stroke="${C.amb}" stroke-width="3"/>${[[40,120],[96,128],[108,116],[60,112]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="1.6" fill="#ffb347"/>`).join('')}
  />
  <path d="M8 184 Q14 160 30 156 Q44 170 48 184Z" fill="#3a3430" ${S(2.2)}/><path d="M158 184 l8 -10 l10 4 l6 6z" fill="#3a3430" ${S(2)}/></g>`,
 // Sunforge: a huge brass mirror dish aimed at the sky
 sunforge:()=>`${halo(100,40,70)}${bsh(60)}<g filter="url(#ink)">
  <path d="M60 184 L66 150 H134 L140 184Z" fill="${C.stone}" ${S(3)}/>${[160,170,178].map(y=>`<path d="M64 ${y} H136" stroke="${K}" stroke-width="1"/>`).join('')}<circle cx="100" cy="166" r="9" fill="${D.brass}" ${S(2.4)}/>${[0,1,2,3,4,5].map(i=>`<path d="M${100+Math.cos(i*1.05)*9} ${166+Math.sin(i*1.05)*9} l${Math.cos(i*1.05)*4} ${Math.sin(i*1.05)*4}" stroke="${K}" stroke-width="3"/>`).join('')}
  <path d="M92 150 L96 100 M108 150 L104 100" stroke="${K}" stroke-width="7"/><path d="M92 150 L96 100 M108 150 L104 100" stroke="${D.brass}" stroke-width="3"/>
  <ellipse cx="100" cy="64" rx="74" ry="46" transform="rotate(-18 100 64)" fill="${D.brass}" ${S(3.4)}/><ellipse cx="100" cy="64" rx="58" ry="34" transform="rotate(-18 100 64)" fill="#e8c860" ${S(2)}/><ellipse cx="100" cy="64" rx="38" ry="20" transform="rotate(-18 100 64)" fill="#fff1c4" ${S(1.6)}/><ellipse cx="100" cy="64" rx="16" ry="8" transform="rotate(-18 100 64)" fill="#ffffff"/>
  ${[0,1,2,3,4,5,6,7].map(i=>{const a=i*.785-.31;return `<path d="M${100+Math.cos(a)*38} ${64+Math.sin(a)*22} L${100+Math.cos(a)*68} ${64+Math.sin(a)*40}" stroke="${K}" stroke-width="1.3" opacity=".6" transform="rotate(-18 100 64)"/>`}).join('')}
  <path d="M100 64 L112 -40" stroke="#fff6c8" stroke-width="10" opacity=".55"/><path d="M100 64 L112 -40" stroke="#fff" stroke-width="3" opacity=".9"/><path d="M112 -40 l-6 -12 M112 -40 l10 -10 M112 -40 l-14 -2" stroke="#ffe08a" stroke-width="2.4"/>
  <path d="M40 184 L44 158 H62 L64 184Z M138 184 L140 158 H158 L162 184Z" fill="${C.stone}" ${S(2.4)}/>${cage(53,148,.5)}${cage(149,148,.5)}</g>`,
 // Hunters' Lodge: timber shooting range, open bays, pitch barrels, chimney, red sign
 lodge:()=>`${halo(104,150,52)}${bsh(94)}<g filter="url(#ink)">
  <path d="M140 100 V58 H156 V100Z" fill="${C.stone}" ${S(2.6)}/><path d="M137 58 H159" ${S(3.6)}/>
  <path d="M30 184 V116 H180 V184Z" fill="${D.logD}" ${S(3)}/>${hatchP('M105 116 H180 V184 H105Z',.4)}
  <path d="M30 122 H180 M30 140 H180 M30 158 H180" stroke="${K}" stroke-width="1.3" opacity=".55"/>
  <path d="M30 170 H180 V184 H30Z" fill="${C.stone}" ${S(2.4)}/>
  <path d="M14 122 L105 72 L196 122Z" fill="${C.roof}" ${S(3.4)}/><path d="M22 118 L105 76 L188 118" fill="none" stroke="${C.red}" stroke-width="3.4"/>${hatchP('M105 72 L196 122 L105 122Z',.55)}
  <path d="M105 74 V118" ${S(2.4)}/><path d="M96 98 h18 v14 h-18Z" fill="${C.amb}" ${S(2.2)}/><path d="M105 98 v14 M96 105 h18" stroke="${K}" stroke-width="1.5"/>
  ${[[44,'#1b130c'],[92,C.amb],[140,'#1b130c']].map(([x,f])=>`<path d="M${x} 184 V146 Q${x+13} 128 ${x+26} 146 V184Z" fill="${f}" ${S(2.8)}/>`).join('')}
  <path d="M40 140 H74 M88 140 H122 M136 140 H170" stroke="${K}" stroke-width="3"/>
  <path d="M30 128 H12" ${S(3.4)}/><path d="M14 126 v36 l11 -7 l11 7 v-36Z" fill="${C.red}" ${S(2.4)}/>
  <path d="M2 184 q-2 -14 0 -26 h14 q2 12 0 26Z" fill="${C.wood2}" ${S(2.2)}/><path d="M2 174 H16 M2 164 H16" stroke="${K}" stroke-width="1.6"/>
  <path d="M192 184 V138" ${S(3.6)}/><path d="M184 146 H200" ${S(3.2)}/><path d="M184 146 Q192 128 200 146Z" fill="${C.bone}" ${S(2.2)}/>
  ${crate(150,184,14)}</g>`
};

const kite=(x,y,s=1,col=C.red,rot=0)=>`<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})"><path d="M0 -26 L16 -6 L0 30 L-16 -6Z" fill="${col}" ${S(2.4)}/><path d="M0 -26 V30 M-16 -6 H16" stroke="${K}" stroke-width="1.4"/><path d="M0 -26 L16 -6 L0 -6Z" fill="${C.bone}" ${S(1)}/><path d="M0 30 q-6 10 2 16 q-6 8 0 14" stroke="${col}" stroke-width="2.6" fill="none"/></g>`;
const cloth=(x,y,w,h,c,s=2)=>`<path d="M${x} ${y} H${x+w} V${y+h} q${-w/4} 6 ${-w/2} 0 q${-w/4} -6 ${-w/2} 0Z" fill="${c}" ${S(s)}/><path d="M${x+w*.25} ${y} V${y+h} M${x+w*.5} ${y} V${y+h} M${x+w*.75} ${y} V${y+h}" stroke="${K}" stroke-width=".8" opacity=".5"/>`;
const vat=(x,c,r=12,h=30)=>`<path d="M${x-r} 184 V${184-h} H${x+r} V184Z" fill="${C.wood}" ${S(2.6)}/><path d="M${x-r-1} ${184-h+7} H${x+r+1} M${x-r-1} ${184-9} H${x+r+1}" stroke="${K}" stroke-width="2.6"/><ellipse cx="${x}" cy="${184-h}" rx="${r-1}" ry="4.4" fill="${c}" ${S(1.8)}/><path d="M${x-6} ${184-h-2} q-3 -10 2 -18 M${x+4} ${184-h-2} q4 -10 -1 -20" stroke="#fff" stroke-width="2" fill="none" opacity=".5"/>`;
const DYE={
 works:()=>`${halo(100,120,64)}${bsh(96)}<g filter="url(#ink)">
  <path d="M20 184 L24 90 H104 L108 184Z" fill="${C.stone}" ${S(3)}/>${[104,120,136,152,168].map(y=>`<path d="M22 ${y} H106" stroke="${K}" stroke-width="1"/>`).join('')}${hatchP('M64 90 H104 L108 184 H64Z',.4)}
  <path d="M84 94 V12 H102 V94Z" fill="${C.brick||'#8a3e2a'}" ${S(2.8)}/>${[24,38,52].map(y=>`<path d="M84 ${y} H102" stroke="${K}" stroke-width="1"/>`).join('')}<path d="M12 94 L64 52 L116 94Z" fill="${C.roof}" ${S(3)}/>${smoke(94,8)}
  ${win(34,104,12,16)}${win(34,138,12,16)}<path d="M64 184 V158 Q74 146 84 158 V184Z" fill="#1b130c" ${S(2.4)}/>
  <circle cx="14" cy="150" r="26" fill="none" stroke="${K}" stroke-width="7"/><circle cx="14" cy="150" r="26" fill="none" stroke="${C.wood2}" stroke-width="3"/>${[0,1,2,3,4,5].map(i=>`<path d="M14 150 l${Math.cos(i*1.05)*26} ${Math.sin(i*1.05)*26}" stroke="${K}" stroke-width="3.4"/>`).join('')}
  <path d="M112 108 V184 M192 108 V184" stroke="${K}" stroke-width="5"/><path d="M104 112 H196" stroke="${K}" stroke-width="3"/>
  ${[['#b0402a',116],['#e8dfc4',136],['#b0402a',156],['#e8dfc4',176]].map(([c,x])=>`${cloth(x+2,113,12,26,c)}`).join('')}
  ${vat(126,'#b0402a',10,24)}${vat(150,'#e8dfc4',10,24)}${vat(174,'#b0402a',10,24)}${kite(60,30,.55,'#b0402a',-8)}</g>`
};

const crate=(x,y,w=18)=>`<path d="M${x} ${y} h${w} v-${w} h-${w}Z" fill="${C.wood2}" ${S(2.2)}/><path d="M${x} ${y} L${x+w} ${y-w} M${x+w} ${y} L${x} ${y-w}" stroke="${K}" stroke-width="1.4"/>`;
const sack=(x,y)=>`<path d="M${x} ${y} q-3 -10 2 -16 q6 -4 12 0 q5 6 2 16Z" fill="#d8cba8" ${S(2)}/><path d="M${x+3} ${y-15} h8" stroke="${K}" stroke-width="2"/>`;
const STORE={
 cistern:()=>`${halo(100,130,64)}${bsh(94)}<g filter="url(#ink)">
  <path d="M30 184 L34 128 H166 L170 184Z" fill="${C.stone}" ${S(3)}/>${[140,152,164,176].map(y=>`<path d="M32 ${y} H168" stroke="${K}" stroke-width="1"/>`).join('')}${hatchP('M100 128 H166 L170 184 H100Z',.4)}
  <path d="M26 132 L30 76 H170 L174 132Z" fill="${C.wood}" ${S(3)}/>${planks([44,60,76,124,140,156],78,130)}${hatchP('M102 76 H170 L174 132 H102Z',.4)}
  <path d="M26 80 L100 32 L174 80Z" fill="#d8cba8" ${S(0)}/><path d="M14 84 L100 26 L186 84 L172 84 L100 44 L28 84Z" fill="${C.roof}" ${S(3)}/><path d="M28 84 L100 44 L172 84Z" fill="${C.wood}" ${S(2.4)}/>${hatchP('M100 44 L172 84 H100Z',.5)}
  <path d="M100 44 V26 H132" stroke="${K}" stroke-width="5" fill="none"/><path d="M132 26 V54" stroke="${K}" stroke-width="1.8"/>${crate(124,70,16)}
  <path d="M74 184 V138 H126 V184Z" fill="#1b130c" ${S(3)}/><path d="M100 138 V184" stroke="${K}" stroke-width="3"/><path d="M74 150 H126 M74 170 H126" stroke="${C.iron}" stroke-width="4"/><circle cx="96" cy="162" r="3" fill="${C.iron2}" ${S(1.2)}/>
  <path d="M88 108 H112 V120 H88Z" fill="${C.amb}" ${S(2.2)}/>
  ${crate(8,184,22)}${crate(30,184,18)}${crate(14,162,18)}${sack(176,184)}${sack(186,184)}${sack(181,168)}
  <path d="M150 184 q-3 -10 0 -20 h14 q3 10 0 20Z" fill="${C.wood2}" ${S(2.2)}/><path d="M150 176 H164 M150 168 H164" stroke="${K}" stroke-width="1.8"/></g>`
};

Object.assign(INK_L, { barracks: DST.barracks, stables: DST.stables, infirmary: DST.infirmary, tavern: DST.tavern, chapel: DST.chapel, hearthhall: DST.hearthhall, cistern: STORE.cistern, dockyard: DST.dockyard, aerie: DYE.works, foundry: DST.foundry, sunforge: DST.sunforge, lodge: DST.lodge });

// ---- 2026-12-22: lamp pole levels I-III from Damon's sketches ----
const LPM='#7d8890';
const lpPeg=(x,y,d)=>`<path d="M${x} ${y} h${d*12} v6 h${-d*12}Z" fill="${C.wood2}" ${S(2)}/><ellipse cx="${x+d*12}" cy="${y+3}" rx="2.4" ry="3" fill="${C.wood}" ${S(1.3)}/>`;
const LP3={
 one:()=>`${halo(112,80,40)}${bsh(24)}<g filter="url(#ink)">
  <path d="M92 184 Q90 120 98 78 Q106 44 112 22 L124 26 Q118 58 112 90 Q106 140 108 184Z" fill="${C.wood}" ${S(3)}/>${hatchP('M104 60 Q106 140 108 184 H98Z',.55)}
  <path d="M100 66 L82 56 L79 61 L98 74Z" fill="${C.wood}" ${S(2.4)}/><ellipse cx="80.5" cy="58.5" rx="2.6" ry="3.6" transform="rotate(-30 80.5 58.5)" fill="${C.wood2}" ${S(1.4)}/>
  <path d="M113 48 Q131 50 127 68" stroke="${K}" stroke-width="2.6" fill="none"/><circle cx="113" cy="48" r="2.4" fill="${K}"/>
  <path d="M116 68 H136 V74 H116Z" fill="${K}"/><path d="M116 74 L118 104 H134 L136 74Z" fill="${C.amb}" ${S(2.4)}/><path d="M117 74 L135 104 M135 74 L117 104" stroke="${K}" stroke-width="1.3"/><path d="M116 104 H136" stroke="${K}" stroke-width="3"/>${flame(126,99,.45)}
  ${[[142,76,156,72],[142,88,158,88],[142,100,156,104],[138,68,150,58]].map(([a,b,c,d])=>`<path d="M${a} ${b} L${c} ${d}" stroke="${C.amb}" stroke-width="1.8" opacity=".8"/>`).join('')}</g>`,
 two:()=>`${halo(102,90,44)}${bsh(26)}<g filter="url(#ink)">
  <path d="M90 184 L91 74 H114 L115 184Z" fill="${C.wood}" ${S(3.2)}/><path d="M103 74 H114 L115 184 H103Z" fill="url(#hatch)" opacity=".55"/><path d="M96 80 V180" stroke="${K}" stroke-width="1" opacity=".4"/>
  ${lpPeg(91,120,-1)}${lpPeg(114,150,1)}
  <path d="M84 76 L90 64 H115 L121 76Z" fill="${LPM}" ${S(2.4)}/>
  <path d="M92 66 L92 36 H113 L113 66Z" fill="${C.amb}" ${S(2.8)}/><path d="M92 66 L113 36 M113 66 L92 36 M102 66 V36" stroke="${K}" stroke-width="1.6"/><path d="M90 38 H115 M90 64 H115" stroke="${K}" stroke-width="3"/>${flame(102,62,.6)}
  <path d="M88 38 L102 18 L117 38Z" fill="${LPM}" ${S(2.6)}/><path d="M100 20 L102 10 L104 20Z" fill="${LPM}" ${S(2)}/></g>`,
 three:()=>`${halo(102,64,46)}${bsh(30)}<g filter="url(#ink)">
  <path d="M93 184 L94 40 H110 L111 184Z" fill="${C.wood}" ${S(3)}/><path d="M102 40 H110 L111 184 H102Z" fill="url(#hatch)" opacity=".55"/>
  ${lpPeg(94,70,-1)}${lpPeg(110,100,1)}${lpPeg(94,130,-1)}${lpPeg(111,162,1)}
  <g transform="translate(0 -52)"><path d="M84 94 L92 82 Q102 76 112 82 L120 94Z" fill="${LPM}" ${S(2.6)}/>
  <circle cx="102" cy="70" r="13" fill="${C.amb}" ${S(2.8)}/><path d="M93 60 L111 80 M111 60 L93 80 M89 70 H115 M102 57 V83" stroke="${K}" stroke-width="1.7"/>${flame(102,74,.55)}
  <path d="M74 58 Q102 40 130 58 Q102 66 74 58Z" fill="${LPM}" ${S(2.8)}/><path d="M95 50 L96 24 H108 L109 50Z" fill="${LPM}" ${S(2.4)}/><path d="M88 52 Q102 34 116 52Z" fill="${LPM}" ${S(2.4)}/>
  </g></g>`
};

INK_L.lamppost = (c, k, l = 1) => (l >= 3 ? LP3.three() : l === 2 ? LP3.two() : LP3.one());

// Drawn-scale balance (Damon's pins on your-base.png, 2026-12-22): per-building factors so the new art sits right next to its neighbours (feet stay on the ground line).
{
  const SC = { barracks: 1.15, lodge: 1.2, stables: 0.9, foundry: 0.78, sunforge: 0.65 };
  for (const k in SC) { const fn = INK_L[k]; INK_L[k] = (c, kk, l, m) => `<g transform="translate(100 182) scale(${SC[k]}) translate(-100 -182)">${fn(c, kk, l, m)}</g>`; }
}


// ---- HQ tower + modules (Ink & Ember, 2026-12-22; concept-art/ink-ember/hq-modules/mods.mjs) ----
// Tower levels: I all timber, II stone base + timber, III stone tower with balcony + turrets. One TOP module and up to two SIDE modules.
const HQART = (() => {
const TOWER='#5e4630';
const flame=(x,y,s=1)=>`<path d="M${x} ${y-14*s} C${x+7*s} ${y-5*s} ${x+6*s} ${y+4*s} ${x} ${y+5*s} C${x-6*s} ${y+4*s} ${x-7*s} ${y-5*s} ${x} ${y-14*s}Z" fill="${AMB}" stroke="${K}" stroke-width="${1.6*s}"/><path d="M${x} ${y-6*s} C${x+3*s} ${y-1*s} ${x+2.5*s} ${y+3*s} ${x} ${y+3.5*s} C${x-2.5*s} ${y+3*s} ${x-3*s} ${y-1*s} ${x} ${y-6*s}Z" fill="#fff1c4"/>`;
const cage=(x,y,s=1)=>`<path d="M${x} ${y-4*s} v4" stroke="${K}" stroke-width="${2*s}"/><path d="M${x-8*s} ${y+3*s} L${x-5*s} ${y-1*s} H${x+5*s} L${x+8*s} ${y+3*s}Z" fill="${K}"/><rect x="${x-7*s}" y="${y+3*s}" width="${14*s}" height="${17*s}" fill="${AMB}" stroke="${K}" stroke-width="${2*s}"/>${flame(x,y+15*s,.55*s)}<path d="M${x-2.5*s} ${y+3*s} v17 M${x+2.5*s} ${y+3*s} v17" stroke="${K}" stroke-width="${1.4*s}"/><path d="M${x-9*s} ${y+20*s} H${x+9*s} L${x+6*s} ${y+24*s} H${x-6*s}Z" fill="${K}"/>`;
const arch=(x,y,w,h)=>`M${x} ${y} V${y-h+w*.7} Q${x+w*.04} ${y-h+w*.2} ${x+w/2} ${y-h} Q${x+w*.96} ${y-h+w*.2} ${x+w} ${y-h+w*.7} V${y}Z`;
const xl=y=>117+(263-y)*7/193, xr=y=>185-(263-y)*7/193;
// the lone Beacon Hall tower. L = level 1-3; cap = draw its own small roof (off when a top module covers it)
const core0=(L=1,{cap=true}={})=>{
 const sy=[204,178,150][L-1];
 let o=`<path d="M${xl(sy)} ${sy} L124 70 L178 70 L${xr(sy)} ${sy}Z" fill="${TOWER}" stroke="${K}" stroke-width="3.2" stroke-linejoin="round"/>`;
 for(let x=130;x<176;x+=9) o+=`<path d="M${x} 72 L${x+(xl(sy)<120?-1:0)} ${sy-2}" stroke="${K}" stroke-width="1.1" opacity=".6"/>`;
 o+=`<path d="M152 70 L178 70 L${xr(sy)} ${sy} L154 ${sy}Z" fill="url(#hatch)" opacity=".7"/>`;
 o+=`<path d="M122 110 L180 106 M121 142 L181 139" stroke="${K}" stroke-width="2.6" opacity=".8"/>`+(L>=2?`<path d="M122 110 L180 106 M121 142 L181 139" stroke="${IRON}" stroke-width="1.2"/>`:'');
 // lower stone
 o+=`<path d="M117 263 L${xl(sy)} ${sy} L${xr(sy)} ${sy} L185 263Z" fill="${STONE}" stroke="${K}" stroke-width="3.2" stroke-linejoin="round"/>`;
 for(let y=sy+10,r=0;y<263;y+=10,r++){ o+=`<path d="M${xl(y)+1} ${y} H${xr(y)-1}" stroke="${K}" stroke-width="1.1"/>`; for(let x=124+(r%2)*8;x<xr(y)-3;x+=16) o+=`<path d="M${x} ${y} v-10" stroke="${K}" stroke-width=".9"/>`; }
 o+=`<path d="M150 ${sy} L${xr(sy)} ${sy} L185 263 L150 263Z" fill="url(#hatch)" opacity=".6"/>`;
 // jetty beam + corbels at the stone/timber join
 o+=`<path d="M${xl(sy)-5} ${sy+1} H${xr(sy)+5}" stroke="${K}" stroke-width="6"/><path d="M${xl(sy)-5} ${sy+1} H${xr(sy)+5}" stroke="${WOOD}" stroke-width="2.6"/>`;
 // door
 o+=`<path d="${arch(134,263,34,52)}" fill="#1b130c" stroke="${K}" stroke-width="3.2"/><path d="M151 214 V263" stroke="${AMB}" stroke-width="2.4"/><path d="M134 244 H168" stroke="${IRON}" stroke-width="2.6"/>`;
 o+=`<path d="M122 263 L121 234" stroke="${K}" stroke-width="3.4"/>${cage(121,232,.7)}<path d="M180 263 L181 234" stroke="${K}" stroke-width="3.4"/>${cage(181,234,.7)}`;
 // windows
 const wins=L===1?[[142,150],[142,112]]:L===2?[[134,150],[160,150],[146,112]]:[[132,130],[162,130],[147,98]];
 for(const [x,y] of wins) o+=`<path d="${arch(x,y+22,14,28)}" fill="${AMB}" stroke="${K}" stroke-width="2.4"/><path d="M${x+7} ${y-4} V${y+22}" stroke="${K}" stroke-width="1.4"/>`;
 if(L>=2) o+=`<path d="M117 263 L110 263 L118 214 L121 222Z M185 263 L192 263 L184 214 L181 222Z" fill="${STONE}" stroke="${K}" stroke-width="2.6"/>`;
 if(L>=3){ // battlement gallery + bartizans + banners
  o+=`<path d="M108 150 L192 146 L190 138 L110 142Z" fill="${STONE}" stroke="${K}" stroke-width="3"/>${[110,122,134,146,158,170,182].map((x,i)=>`<path d="M${x} ${142-i*.4} v-12 h8 v12" fill="${STONE}" stroke="${K}" stroke-width="2.2"/>`).join('')}`;
  o+=[[104,126],[196,122]].map(([x,y])=>`<path d="M${x-9} ${y+22} L${x-9} ${y} L${x} ${y-14} L${x+9} ${y} L${x+9} ${y+22}Z" fill="${STONE}" stroke="${K}" stroke-width="2.6"/><path d="M${x} ${y-14} V${y-30}" stroke="${K}" stroke-width="2"/><path d="M${x} ${y-30} l12 3 l-12 5z" fill="${RED}" stroke="${K}" stroke-width="1.4"/>`).join('');
  o+=`<path d="M138 160 H164 V196 L151 190 L138 196Z" fill="${RED}" stroke="${K}" stroke-width="2.4"/><circle cx="151" cy="174" r="5" fill="${AMB}" stroke="${K}" stroke-width="1.4"/>`;
 }
 // lantern room
 o+=`<path d="M112 72 L188 64" stroke="${K}" stroke-width="5"/><path d="M118 70 L182 64 L184 22 L120 28Z" fill="${AMB}" stroke="${K}" stroke-width="3"/>${flame(151,54,1.6+(L-1)*.25)}<path d="M135 27 L134 69 M151 25.5 V67 M167 24 L168 66" stroke="${K}" stroke-width="3.2"/><path d="M114 30 L190 22" stroke="${K}" stroke-width="5"/>`;
 if(cap) o+=`<path d="M112 26 L192 18 L152 -40Z" fill="${ROOF}" stroke="${K}" stroke-width="3" stroke-linejoin="round"/><path d="M152 -30 L192 18 L132 24Z" fill="url(#hatch2)" opacity=".6"/><path d="M152 -40 V-56" stroke="${K}" stroke-width="2.6"/><path d="M152 -56 l16 4 l-16 6z" fill="${RED}" stroke="${K}" stroke-width="1.6"/>`;
 return o;
};

const K='#15100c', STONE='#7b7d78', ROOF='#2f3a52', AMB='#f2a541', IRON='#8a939a', IRON2='#5e646c', RED='#b0402a', WOOD='#6e4b30', WOOD2='#8a6a42', BONE='#d8cba8', THATCH='#c9a85a', BRASS='#c9a24a';
const S=(w=3)=>`stroke="${K}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
const flame2=(x,y,s=1)=>`<path d="M${x} ${y-14*s} C${x+7*s} ${y-5*s} ${x+6*s} ${y+4*s} ${x} ${y+5*s} C${x-6*s} ${y+4*s} ${x-7*s} ${y-5*s} ${x} ${y-14*s}Z" fill="${AMB}" ${S(1.4)}/>`;
const hatch=(d,o=.5)=>`<path d="${d}" fill="url(#hatch)" opacity="${o}"/>`;
const win=(x,y,w=12,h=16)=>`<path d="M${x} ${y+h} V${y+4} Q${x+w/2} ${y-4} ${x+w} ${y+4} V${y+h}Z" fill="${AMB}" ${S(2)}/><path d="M${x+w/2} ${y} V${y+h}" stroke="${K}" stroke-width="1.2"/>`;
const smoke=(x,y)=>`<path d="M${x} ${y} q-8 -10 0 -20 q8 -10 0 -20" stroke="#3a3430" stroke-width="7" fill="none" opacity=".45" stroke-linecap="round"/>`;
const planks=(xs,y0,y1)=>xs.map(x=>`<path d="M${x} ${y0} V${y1}" stroke="${K}" stroke-width="1.1" opacity=".6"/>`).join('');
const crate=(x,y,w=16)=>`<path d="M${x} ${y} h${w} v-${w} h-${w}Z" fill="${WOOD2}" ${S(2)}/><path d="M${x} ${y} L${x+w} ${y-w} M${x+w} ${y} L${x} ${y-w}" stroke="${K}" stroke-width="1.2"/>`;
const barrel=(x,y)=>`<path d="M${x} ${y} Q${x-3} ${y-9} ${x} ${y-18} H${x+14} Q${x+17} ${y-9} ${x+14} ${y}Z" fill="${WOOD2}" ${S(2)}/><path d="M${x-1} ${y-5} H${x+15} M${x-1} ${y-13} H${x+15}" stroke="${K}" stroke-width="1.6"/>`;
// side modules: local x grows away from the tower wall (x=0), ground y=263; left side mirrors
const SIDE={
 housing:()=>`<path d="M0 263 V208 H66 V263Z" fill="${WOOD}" ${S(3)}/>${planks([14,28,42,56],210,262)}${hatch('M33 208 H66 V263 H33Z',.4)}
  <path d="M-4 204 L72 218 L72 226 L-4 212Z" fill="${ROOF}" ${S(3)}/><path d="M50 214 V186 H62 V216Z" fill="${STONE}" ${S(2.6)}/>${smoke(56,182)}
  ${win(10,222)}${win(40,222)}<path d="M24 263 V240 H36 V263Z" fill="#1b130c" ${S(2.2)}/><path d="M6 218 H62" stroke="${K}" stroke-width="1" opacity=".5"/>
  <path d="M60 240 H82 M70 240 v10" stroke="${K}" stroke-width="2"/><path d="M62 242 h18 v14 h-18z" fill="${BONE}" ${S(1.6)}/>`,
 comfort:()=>`<path d="M0 263 H90 V256 H0Z" fill="${WOOD2}" ${S(2.4)}/>
  <path d="M6 256 V206 M84 256 V206" stroke="${K}" stroke-width="6"/><path d="M6 256 V206 M84 256 V206" stroke="${WOOD2}" stroke-width="2.4"/>
  <path d="M-6 210 L45 176 L96 210Z" fill="${ROOF}" ${S(3)}/>${hatch('M45 176 L96 210 H45Z',.45)}
  <path d="M6 212 Q25 226 45 214 Q65 226 84 212" stroke="${K}" stroke-width="1.6" fill="none"/>${[14,30,45,60,76].map((x,i)=>`<circle cx="${x}" cy="${i%2?224:219}" r="3.2" fill="${AMB}" ${S(1.2)}/>`).join('')}
  <path d="M20 256 H70 V250 H20Z" fill="${RED}" ${S(2)}/>
  <path d="M30 252 L45 240 L60 252Z" fill="${IRON2}" ${S(2.2)}/>${flame2(45,238,.9)}
  <path d="M12 256 V244 H34 V256 M56 256 V244 H78 V256" fill="${WOOD}" ${S(2.2)}/><path d="M12 244 H34 M56 244 H78" stroke="${K}" stroke-width="3"/>
  <path d="M92 263 V236" stroke="${K}" stroke-width="3"/>${flame2(92,230,.55)}`,
 food:()=>`<path d="M8 263 V214 Q8 206 36 206 Q64 206 64 214 V263Z" fill="${WOOD2}" ${S(3)}/>${[14,22,30,38,46,54].map(x=>`<path d="M${x} 208 V262" stroke="${K}" stroke-width="1" opacity=".55"/>`).join('')}<path d="M8 226 H64 M8 246 H64" stroke="${K}" stroke-width="3"/>${hatch('M36 206 Q64 206 64 214 V263 H36Z',.45)}
  <path d="M2 210 L36 168 L70 210Z" fill="${THATCH}" ${S(3)}/>${[0,1,2,3,4].map(i=>`<path d="M${36} 168 L${8+i*14} 208" stroke="${K}" stroke-width="1" opacity=".5"/>`).join('')}
  <path d="M26 263 V240 H46 V263Z" fill="#1b130c" ${S(2.4)}/>
  <path d="M72 263 V230 M110 263 V230 M72 232 H110" stroke="${K}" stroke-width="3"/><path d="M72 232 H110" stroke="${WOOD}" stroke-width="1.2"/>${[78,88,98].map((x,i)=>`<path d="M${x} 232 V${244+i*3} q-4 4 0 10 q4 -4 0 -10" fill="${RED}" ${S(1.6)}/>`).join('')}
  <path d="M74 263 q4 -8 8 0 M98 263 q4 -8 8 0" stroke="#4f8a4a" stroke-width="2" fill="none"/>
  <path d="M80 263 L84 248 H100 L104 263Z" fill="${IRON2}" ${S(2.2)}/>${flame2(92,248,.6)}${smoke(92,236)}`,
 storage:()=>`<path d="M0 263 V210 H76 V263Z" fill="${WOOD}" ${S(3)}/>${planks([14,28,42,56,70],212,262)}${hatch('M38 210 H76 V263 H38Z',.4)}
  <path d="M-4 212 L38 184 L80 212Z" fill="${ROOF}" ${S(3)}/>
  <path d="M10 263 V222 H66 V263Z" fill="#1b130c" ${S(2.6)}/>${crate(14,263,18)}${crate(34,263,18)}${crate(24,245,18)}${barrel(54,263)}
  <path d="M38 184 V164 H84" stroke="${K}" stroke-width="5" fill="none"/><path d="M84 164 V196" stroke="${K}" stroke-width="1.8"/><path d="M78 196 H90 V210 H78Z" fill="#d8cba8" ${S(2)}/>
  <path d="M80 263 V250 H98 V263Z" fill="${WOOD2}" ${S(2.2)}/>${barrel(84,250)}`,
 ward:()=>`<path d="M0 263 V212 H68 V263Z" fill="#e6dcc2" ${S(3)}/><path d="M0 232 H68 M22 212 V263 M46 212 V263" stroke="${WOOD}" stroke-width="3"/>${hatch('M34 212 H68 V263 H34Z',.35)}
  <path d="M-4 214 L34 182 L72 214Z" fill="#3f6a5a" ${S(3)}/><path d="M34 182 V168" ${S(2)}/><path d="M28 168 H40 L38 158 H30Z" fill="#9fe0b4" ${S(1.8)}/>
  <path d="M8 218 H18 V228 H8Z M50 218 H60 V228 H50Z" fill="#8be0a4" ${S(1.8)}/><path d="M26 263 V240 Q35 230 44 240 V263Z" fill="#1b130c" ${S(2.2)}/><path d="M34 224 v-9 M29.5 219.5 h9" stroke="#2e9a5a" stroke-width="3.6"/>
  <path d="M74 263 L84 236 L90 238 L82 263Z" fill="${WOOD2}" ${S(1.8)}/>`,
 armoury:()=>`<path d="M0 263 V214 H72 V263Z" fill="${STONE}" ${S(3)}/>${[226,238,250].map(y=>`<path d="M0 ${y} H72" stroke="${K}" stroke-width="1" opacity=".6"/>`).join('')}${hatch('M36 214 H72 V263 H36Z',.4)}
  <path d="M-4 216 L36 190 L76 216Z" fill="#3a3430" ${S(3)}/>
  <path d="M10 263 V226 H62 V263Z" fill="#1b130c" ${S(2.4)}/>${[0,1,2,3].map(i=>`<path d="M${18+i*10} 262 L${20+i*10} 222" stroke="${IRON}" stroke-width="2"/><path d="M${20+i*10} 222 l-3 -7 l6 0z" fill="${IRON}" ${S(1)}/>`).join('')}
  <path d="M78 263 L82 248 H102 L106 263Z" fill="${IRON2}" ${S(2.2)}/><path d="M76 248 H108" ${S(3.4)}/><path d="M108 244 l10 3 l-10 3z" fill="${IRON2}" ${S(1.6)}/><path d="M60 214 V196 H72 V218Z" fill="${STONE}" ${S(2.4)}/>${smoke(66,192)}`
};
// top modules: sit on the lantern room (x 112..192, top y~26), replace the cap
const TOP={
 defensive:()=>`<path d="M104 30 L200 22 L204 -4 L100 2Z" fill="${STONE}" ${S(3)}/>${[104,118,132,146,160,174,188].map((x,i)=>`<path d="M${x} ${2-i*.4} v-14 h9 v14" fill="${STONE}" ${S(2.4)}/>`).join('')}${hatch('M150 26 L200 22 L204 -4 L150 0Z',.5)}
  <path d="M184 -12 V-64" ${S(3)}/><path d="M184 -64 l22 7 l-22 8z" fill="${RED}" ${S(2)}/>`,
 lenstower:()=>`<path d="M118 28 L186 22 L184 -8 L120 -2Z" fill="${AMB}" ${S(3)}/>${flame2(152,6,1.7)}<path d="M135 -2 L134 27 M152 -4 V25 M167 -6 L168 24" stroke="${K}" stroke-width="3.2"/>
  <path d="M114 -4 L190 -10" stroke="${K}" stroke-width="5"/>
  <path d="M112 -6 L192 -14 L152 -72Z" fill="${ROOF}" ${S(3)}/><path d="M152 -62 L192 -14 L132 -8Z" fill="url(#hatch2)" opacity=".6"/><path d="M152 -72 V-88" ${S(2.6)}/><path d="M152 -88 l16 4 l-16 6z" fill="${RED}" ${S(1.6)}/>`,
 extA:()=>`<path d="M116 28 L188 22 L186 -4 L118 2Z" fill="${AMB}" ${S(3)}/>
  <path d="M112 2 L192 -4 L196 -64 L108 -58Z" fill="none" ${S(3.4)}/>${[124,140,156,172,184].map(x=>`<path d="M${x} 0 V-60" stroke="${K}" stroke-width="3"/>`).join('')}
  <path d="M112 -58 L196 -64" ${S(4)}/><path d="M118 -56 Q152 -112 190 -62Z" fill="${IRON}" ${S(3)}/><path d="M122 -58 Q152 -100 186 -64Z" fill="#fff1c4" opacity=".7"/>
  ${flame2(150,-24,1.7)}<path d="M200 -30 L330 -80 L330 20Z" fill="#fff1c4" opacity=".3"/>`,
 extB:()=>`<path d="M116 28 L188 22 L186 -2 L118 4Z" fill="${AMB}" ${S(3)}/>
  <path d="M122 4 L186 -2 L184 -14 L124 -8Z" fill="${BRASS}" ${S(2.6)}/>
  ${[0,1,2,3,4].map(i=>`<path d="M${130+i*2} ${-12-i*13} H${174-i*2} V${-23-i*13} H${130+i*2}Z" fill="#fff1c4" ${S(2.4)}/><path d="M${126+i*2} ${-12-i*13} H${178-i*2}" stroke="${BRASS}" stroke-width="3.4"/>`).join('')}
  ${flame2(152,-40,1.4)}<path d="M146 -82 H158 V-92 H146Z" fill="${BRASS}" ${S(2.4)}/><path d="M152 -92 V-102" ${S(2)}/>
  <path d="M190 -46 L330 -100 L330 10Z" fill="#fff1c4" opacity=".3"/><path d="M114 -46 L-30 -100 L-30 10Z" fill="#fff1c4" opacity=".18"/>`,
 extC:()=>`<path d="M116 28 L188 22 L186 -4 L118 2Z" fill="${AMB}" ${S(3)}/>
  <path d="M122 -2 H182 V-40 H122Z" fill="${IRON2}" ${S(3)}/>${flame2(152,-14,1.6)}
  <path d="M182 -40 L220 -52 V4 L182 -4Z" fill="${IRON}" ${S(3)}/><path d="M188 -38 V-2 M196 -41 V-1 M204 -45 V0 M212 -48 V2" stroke="${K}" stroke-width="2"/>
  <path d="M122 -40 L84 -52 V4 L122 -4Z" fill="${IRON}" ${S(3)}/><path d="M116 -38 V-2 M108 -41 V-1 M100 -45 V0 M92 -48 V2" stroke="${K}" stroke-width="2"/>
  <path d="M116 -42 L152 -66 L188 -42Z" fill="${ROOF}" ${S(3)}/>
  <path d="M222 -24 L330 -70 L330 20Z" fill="#fff1c4" opacity=".3"/><path d="M82 -24 L-30 -70 L-30 20Z" fill="#fff1c4" opacity=".18"/>`,
 extD:()=>`<path d="M118 28 L186 22 L176 4 L128 6Z" fill="${WOOD}" ${S(3)}/>
  <path d="M132 6 L128 -60 H176 L172 4Z" fill="${STONE}" ${S(3)}/>${hatch('M152 -60 H176 L172 4 H152Z',.5)}${[-10,-24,-38,-52].map(y=>`<path d="M${131+(y+60)*0} ${y} H172" stroke="${K}" stroke-width="1" opacity=".6"/>`).join('')}
  <path d="M120 -60 L184 -66 L176 -78 L128 -72Z" fill="${IRON2}" ${S(3)}/><path d="M124 -72 L116 -92 M180 -76 L192 -96 M152 -76 L152 -100" stroke="${K}" stroke-width="3"/>
  <path d="M132 -78 C122 -110 146 -126 140 -150 C170 -126 178 -108 172 -78Z" fill="${AMB}" ${S(3)}/><path d="M144 -80 C140 -104 152 -112 152 -128 C164 -112 164 -98 160 -80Z" fill="#fff1c4"/>
  <path d="M176 -16 H206 V-4 H176Z" fill="${WOOD2}" ${S(2.4)}/><path d="M206 -10 L224 -2 L206 2Z" fill="${IRON2}" ${S(2)}/>
  <path d="M180 -100 L330 -150 L330 -50Z" fill="#fff1c4" opacity=".25"/>`,
 belfry:()=>`<path d="M118 28 L186 22 L182 -2 L122 2Z" fill="${WOOD}" ${S(3)}/>
  <path d="M124 2 L126 -62 M180 -2 L178 -62" stroke="${K}" stroke-width="7"/><path d="M124 2 L126 -62 M180 -2 L178 -62" stroke="${WOOD2}" stroke-width="3"/><path d="M126 -30 H178" stroke="${K}" stroke-width="4"/>
  <path d="M112 -60 L152 -102 L192 -60Z" fill="${ROOF}" ${S(3)}/>${hatch('M152 -102 L192 -60 H152Z',.5)}
  <path d="M132 -30 Q130 -58 152 -62 Q174 -58 172 -30 L180 -24 H124Z" fill="${BRASS}" ${S(3)}/><circle cx="152" cy="-20" r="4" fill="${IRON2}" ${S(1.6)}/>
  <path d="M152 -102 V-116" ${S(2)}/>`,
 kitemast:()=>`<path d="M118 28 L186 22 L176 4 L128 6Z" fill="${WOOD}" ${S(3)}/>
  <path d="M152 6 V-110" stroke="${K}" stroke-width="8"/><path d="M152 6 V-110" stroke="${WOOD2}" stroke-width="3.4"/><path d="M152 -40 L178 4 M152 -40 L126 4" stroke="${K}" stroke-width="3"/>
  <path d="M152 -110 L184 -138 L216 -108 L184 -66Z" fill="${RED}" ${S(3)}/><path d="M152 -110 L216 -108 M184 -138 V-66" stroke="${K}" stroke-width="1.6"/><path d="M184 -138 L216 -108 L184 -108Z" fill="${BONE}" ${S(1.4)}/>
  <path d="M184 -66 Q170 -30 160 -4" stroke="${K}" stroke-width="1.8" fill="none"/>
  <path d="M130 6 H112 V-12 H130Z" fill="${WOOD2}" ${S(2.2)}/>`
};
const stageSvg=(top,left,right,L=3)=>`<circle cx="152" cy="60" r="150" fill="url(#amb)"/><g filter="url(#ink)">${left?`<g transform="translate(117 0) scale(-1 1)">${SIDE[left]()}</g>`:''}${right?`<g transform="translate(185 0)">${SIDE[right]()}</g>`:''}${top==='lenstower'?`<clipPath id="cl-lo"><rect x="0" y="138" width="300" height="200"/></clipPath><clipPath id="cl-up"><rect x="0" y="-200" width="300" height="338"/></clipPath><g clip-path="url(#cl-lo)">${core(L,{cap:true})}</g><path d="M122 76 H180 V140 H122Z" fill="#5e4630" ${S(3)}/>${[131,140,149,158,167].map(x=>`<path d="M${x} 78 V138" stroke="${K}" stroke-width="1.1" opacity=".6"/>`).join('')}<path d="M152 76 H180 V140 H152Z" fill="url(#hatch)" opacity=".7"/><path d="M121 108 L181 106" stroke="${K}" stroke-width="2.6" opacity=".8"/><path d="${'M143 128 V112 Q143 100 150 98 Q157 100 157 112 V128Z'}" fill="${AMB}" ${S(2.4)}/><path d="M150 98 V128" stroke="${K}" stroke-width="1.4"/><g clip-path="url(#cl-up)" transform="translate(0 -60)">${core(L,{cap:true})}</g>`:`${core(L,{cap:!top})}${top?TOP[top]():''}`}</g>`;

const core=(L,o)=>{ if(L>=2) return core0(L-1,o); let t=core0(1,o); t=t.split('fill="#7b7d78"').join('fill="#7a5636"'); const pl=[119,127,135,143,151,159,167,175,183].map(x=>`<path d="M${x} 262 V206" stroke="#15100c" stroke-width="1.4" opacity=".55"/>`).join(''); return t.replace('<path d="M134 244', pl+'<path d="M134 244'); };

// map upgrade keys to art: top = ballistae (defensive tower) | extended; sides in the order bought (first goes right, second left)
const TOPK = { ballistae: 'defensive', extended: 'lenstower' };
const SIDEK = { annex: 'comfort', housing: 'housing', food: 'food', storage: 'storage', ward: 'ward', armoury: 'armoury' };
function art(L, mods) {
  const ks = (mods || '').split(',').filter(Boolean);
  const top = ks.map(k => TOPK[k]).find(Boolean) || null;
  const sides = ks.map(k => SIDEK[k]).filter(Boolean);
  return stageSvg(top, sides[1] || null, sides[0] || null, L);
}
return { art };
})();
INK_L.beacon = (c, k, l = 1, m = '') => `<g transform="translate(100 182) scale(0.48) translate(-151 -263)">${HQART.art(l, m)}</g>`;

// No hatch scribble on the ground under buildings (Damon 2026-12-22): strip the ground-shadow ellipses from every building drawing.
{
  const BK = ['beacon', 'lamppost', 'cottage', 'cistern', 'barracks', 'stables', 'infirmary', 'farm', 'tavern', 'chapel', 'hearthhall', 'dockyard', 'aerie', 'foundry', 'watchtower', 'sunforge', 'lumbercamp', 'rendery', 'mine', 'lodge'];
  for (const k of BK) { const fn = INK_L[k]; if (fn) INK_L[k] = (c, kk, l, m) => fn(c, kk, l, m).replace(/<ellipse[^>]*fill="url\(#hatch\)"[^>]*\/>/g, ''); }
}
