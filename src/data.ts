// Lanternfall — unit and building definitions for both factions
export type Faction = 'L' | 'G';
export type Domain = 'ground' | 'sea' | 'air';
export type Armor = 'light' | 'heavy' | 'air' | 'naval' | 'building' | 'hero' | 'beast';
export type AtkType = 'blade' | 'pierce' | 'siege' | 'magic';

export interface Cost { t: number; o: number; m?: number } // timber, oil, metal
export interface AttackDef {
  type: AtkType; dmg: number; range: number; cd: number;
  targets: Domain[]; splash?: number; proj?: string; minRange?: number; ignite?: number; pull?: number;
}
export interface UnitDef {
  key: string; name: string; faction: Faction | 'N'; domain: Domain; armor: Armor;
  hp: number; speed: number; cost: Cost; supply: number; time: number; tier: number;
  attack?: AttackDef; sight: number; shape: string; worker?: boolean; hero?: boolean;
  light?: number; dark?: number; size: number; desc: string; ability?: string; bearer?: boolean; solo?: boolean; woods?: boolean; artAs?: string; medic?: boolean; upTo?: string; upLine?: 2 | 3; upCost?: Cost;
}
export interface BldgDef {
  key: string; name: string; faction: Faction; size: number; hp: number; cost: Cost; time: number;
  tier: number; light?: number; dark?: number; supply?: number; trains?: string[]; dropoff?: boolean;
  attack?: AttackDef; sight: number; role: string; shore?: boolean; desc: string; super?: string;
  /** Gathering buildings: the resource they work, units per second, and how far (tiles) they reach for it. They also take that resource as a drop-off. */
  gather?: 't' | 'o' | 'm'; rate?: number; reach?: number;
  /** Townsfolk this building keeps: uncontrolled people who work or loiter around it (cosmetic life, they can die). */
  folk?: number;
}

// damage multiplier table: attack type vs armor type
export const MULT: Record<AtkType, Record<Armor, number>> = {
  blade:  { light: 1.3, heavy: 0.6, air: 1, naval: 0.7, building: 0.35, hero: 0.9, beast: 1.1 },
  pierce: { light: 1.0, heavy: 0.5, air: 1.75, naval: 0.85, building: 0.2, hero: 0.8, beast: 1.0 },
  siege:  { light: 0.55, heavy: 1.6, air: 1, naval: 1.5, building: 2.2, hero: 0.8, beast: 1.2 },
  magic:  { light: 1.1, heavy: 1.1, air: 1.1, naval: 1.0, building: 0.6, hero: 1.0, beast: 1.4 },
};

const U = (d: Partial<UnitDef> & { key: string }): UnitDef => ({
  name: d.key, faction: 'L', domain: 'ground', armor: 'light', hp: 100, speed: 2, cost: { t: 0, o: 0 },
  supply: 1, time: 15, tier: 1, sight: 7, shape: 'infantry', size: 0.3, desc: '', ...d,
} as UnitDef);
const G = ['ground', 'sea'] as Domain[];
const ALL = ['ground', 'sea', 'air'] as Domain[];

export const UNITS: Record<string, UnitDef> = {};
/** Every unit has this many times its listed health, so fights last long enough to steer. */
export const UNIT_HP_MULT = 2;
function addU(d: UnitDef) { d.hp = Math.round(d.hp * UNIT_HP_MULT); UNITS[d.key] = d; }

// ---------------- LAMPLIGHTERS ----------------
addU(U({ key: 'wickling', name: 'Wickling', faction: 'L', hp: 50, speed: 2.3, cost: { t: 50, o: 0 }, time: 11, worker: true, shape: 'worker',
  attack: { type: 'blade', dmg: 4, range: 0.8, cd: 1.2, targets: G }, sight: 6, desc: 'Worker. Gathers timber and oil, builds lanterns and halls.' }));
addU(U({ key: 'lampguard', upTo: 'warden', upLine: 2, upCost: { t: 40, o: 20, m: 25 }, name: 'Lampguard', faction: 'L', hp: 120, speed: 2.1, cost: { t: 60, o: 20 }, time: 14, shape: 'infantry',
  attack: { type: 'blade', dmg: 11, range: 0.9, cd: 1.0, targets: G }, desc: 'Blade infantry. Strong vs light units.' }));
addU(U({ key: 'medic', name: 'Lamp Medic', faction: 'L', hp: 70, speed: 2.7, cost: { t: 40, o: 30 }, time: 12, shape: 'worker', medic: true, sight: 7,
  desc: 'Carries the wounded to the Infirmary. Does nothing else: no attack. Fetches downed soldiers by itself.' }));
addU(U({ key: 'glassbow', upTo: 'lensbow', upLine: 2, upCost: { t: 40, o: 30, m: 25 }, name: 'Glassbow', faction: 'L', hp: 70, speed: 2.1, cost: { t: 50, o: 40 }, time: 15, shape: 'archer',
  attack: { type: 'pierce', dmg: 9, range: 5.5, cd: 1.3, targets: ALL, proj: 'arrow' }, desc: 'Pierce ranged. Shreds air.' }));
addU(U({ key: 'pitchthrower', name: 'Pitchthrower', faction: 'L', hp: 80, speed: 2.0, cost: { t: 60, o: 70 }, time: 18, shape: 'archer', size: 0.3,
  attack: { type: 'siege', dmg: 16, range: 5.5, minRange: 1.5, cd: 3.2, targets: G, splash: 1.3, proj: 'flask', ignite: 0.9 }, desc: 'Hurls clay flasks of burning pitch. Splash damage to packs, melts buildings, sets forests alight (B: burn a chosen spot). Fire does not care whose trees they are. Ground targets only.' }));
addU(U({ key: 'bowman', name: 'Longbowman', faction: 'L', hp: 65, speed: 2.1, cost: { t: 55, o: 20 }, time: 15, shape: 'archer',
  attack: { type: 'pierce', dmg: 8, range: 6.8, cd: 1.5, targets: ALL, proj: 'arrow' }, desc: 'Long range pierce archer. Hits ground and air from far back. Fragile.' }));
addU(U({ key: 'firearrow', name: 'Fire-arrow Man', faction: 'L', hp: 70, speed: 2.1, cost: { t: 55, o: 45 }, time: 17, shape: 'archer',
  attack: { type: 'pierce', dmg: 7, range: 6, cd: 1.5, targets: G, proj: 'arrow', ignite: 0.3 }, desc: 'Archer with oil-soaked arrows. Sometimes sets the target ground and forests alight. Ground targets only.' }));
addU(U({ key: 'rifleman', name: 'Flintlock Rifleman', faction: 'L', hp: 75, speed: 2.0, cost: { t: 70, o: 40 }, time: 20, shape: 'archer',
  attack: { type: 'pierce', dmg: 24, range: 6.5, cd: 3.4, targets: ALL, proj: 'bolt' }, desc: 'Slow, heavy-hitting long rifle. One hard shot every few seconds. Ground and air.' }));
addU(U({ key: 'watchman', name: 'Watchman', faction: 'L', hp: 100, speed: 2.3, cost: { t: 60, o: 25 }, time: 14, shape: 'infantry',
  attack: { type: 'blade', dmg: 10, range: 0.9, cd: 0.9, targets: G }, desc: 'Hatchet and buckler. Quick, hard-hitting blade infantry, but frailer and a little dearer than a Lampguard.' }));
addU(U({ key: 'trapper', name: 'Trapper', faction: 'L', hp: 100, speed: 2.1, cost: { t: 70, o: 40 }, time: 18, shape: 'infantry',
  attack: { type: 'pierce', dmg: 9, range: 5.5, cd: 4.0, targets: G, proj: 'harpoon', pull: 3.5 }, desc: 'Chain harpoon. Hooks an enemy and drags them towards the Trapper, so dark things get pulled into the light. Ground targets only.' }));
addU(U({ key: 'brazier', name: 'Brazier Knight', faction: 'L', armor: 'heavy', hp: 300, speed: 2.5, cost: { t: 100, o: 80 }, time: 22, tier: 2, shape: 'knight', supply: 2, size: 0.4,
  attack: { type: 'blade', dmg: 22, range: 1, cd: 1.4, targets: G }, light: 3, desc: 'Heavy cavalry carrying a burning brazier. Lights the way.' }));
addU(U({ key: 'sunmortar', name: 'Sunmortar', faction: 'L', armor: 'heavy', hp: 150, speed: 1.4, cost: { t: 150, o: 120 }, time: 26, tier: 2, shape: 'siege', supply: 2, size: 0.45,
  attack: { type: 'siege', dmg: 55, range: 8.5, minRange: 2, cd: 4, targets: G, splash: 1.3, proj: 'shell', ignite: 0.5 }, desc: 'Siege. Crushes heavy armour, buildings and ships. Sets forests ablaze.' }));
addU(U({ key: 'colossus', name: 'Brass Colossus', faction: 'L', armor: 'heavy', hp: 1400, speed: 1.2, cost: { t: 400, o: 400 }, time: 50, tier: 3, shape: 'colossus', supply: 6, size: 0.8,
  attack: { type: 'siege', dmg: 65, range: 3.5, cd: 2.0, targets: G, splash: 1.6, proj: 'flame', ignite: 0.8 }, light: 6, sight: 9, desc: 'Late-game walking furnace. Flamethrower, huge light.' }));
addU(U({ key: 'skiff', name: 'Lantern Skiff', faction: 'L', domain: 'sea', armor: 'naval', hp: 220, speed: 3.2, cost: { t: 80, o: 40 }, time: 16, shape: 'boat', size: 0.5, bearer: true,
  attack: { type: 'pierce', dmg: 7, range: 5.5, cd: 1.1, targets: ALL, proj: 'arrow' }, light: 5, desc: 'The fleet\'s light-bearer: a tough little boat with a great lantern. Ships right-clicked onto it follow inside its light. Light attack on ships, shores and air.' }));
addU(U({ key: 'ironclad', name: 'Ironclad Barge', faction: 'L', domain: 'sea', armor: 'naval', hp: 520, speed: 2.0, cost: { t: 180, o: 160 }, time: 30, tier: 2, shape: 'bigship', supply: 3, size: 0.75,
  attack: { type: 'siege', dmg: 45, range: 8, cd: 3, targets: G, splash: 1.1, proj: 'shell', ignite: 0.3 }, desc: 'Siege ship. Bombards coasts and fleets.' }));
addU(U({ key: 'kitelight', name: 'Kitelight', faction: 'L', domain: 'air', armor: 'air', hp: 70, speed: 4.2, cost: { t: 40, o: 50 }, time: 14, shape: 'kite', size: 0.35,
  light: 10, sight: 11, desc: 'Flying lantern. No weapon. Its strong light draws the Taken away from your folk.' }));
addU(U({ key: 'flarewing', name: 'Flarewing', faction: 'L', domain: 'air', armor: 'air', hp: 170, speed: 3.8, cost: { t: 100, o: 100 }, time: 22, tier: 2, shape: 'flyer', supply: 2, size: 0.45,
  attack: { type: 'pierce', dmg: 15, range: 4, cd: 1.0, targets: ALL, proj: 'bolt' }, desc: 'Gyro-fighter. Air superiority.' }));
addU(U({ key: 'dawnbringer', name: 'Dawnbringer', faction: 'L', domain: 'air', armor: 'air', hp: 1000, speed: 1.6, cost: { t: 350, o: 450 }, time: 55, tier: 3, shape: 'airship', supply: 6, size: 0.9,
  attack: { type: 'siege', dmg: 50, range: 2.5, cd: 2.3, targets: G, splash: 1.8, proj: 'bomb', ignite: 0.6 }, light: 8, sight: 10, desc: 'Sun-zeppelin bomber. A moving dawn.' }));
addU(U({ key: 'wick', name: 'Watch Captain', faction: 'L', armor: 'hero', hp: 950, speed: 2.6, cost: { t: 200, o: 200 }, time: 30, shape: 'hero', supply: 0, size: 0.4, hero: true, bearer: true,
  attack: { type: 'magic', dmg: 20, range: 4.5, cd: 1.1, targets: ALL, proj: 'firebolt' }, light: 6, sight: 10, ability: 'flare', desc: 'Hero. [F] Solar Flare: blinding nova that burns the swarm, the Taken and other dark things, and lights the area. Other light factions are only lit up. Leads formations: right-click them with units selected and they follow inside their light.' }));

addU(U({ key: 'porter', upTo: 'wickrunner', upLine: 2, upCost: { t: 30, o: 30, m: 20 }, name: 'Lantern Porter', faction: 'L', hp: 85, speed: 2.2, cost: { t: 40, o: 35 }, time: 13, shape: 'porter', bearer: true,
  attack: { type: 'blade', dmg: 3, range: 0.8, cd: 1.4, targets: G }, light: 4.5, sight: 8, desc: 'Carries a big lantern. Barely fights. Leads a formation: right-click it with units selected and they follow inside its light.' }));
// ---- barracks upgrade lines (level 2 and 3 forms): a person is upgraded INTO these, keeping name and rank. Not trainable.
addU(U({ key: 'warden', name: 'Warden', faction: 'L', armor: 'heavy', hp: 200, speed: 2.1, cost: { t: 100, o: 50, m: 25 }, time: 14, tier: 1, shape: 'infantry', supply: 1, upTo: 'witchbreaker', upLine: 3, upCost: { t: 70, o: 50, m: 60 },
  attack: { type: 'blade', dmg: 15, range: 0.9, cd: 1.0, targets: G }, desc: 'Armoured Lampguard with a tower shield and a longer blade. Level 2 line.' }));
addU(U({ key: 'witchbreaker', name: 'Witchbreaker', faction: 'L', armor: 'heavy', hp: 320, speed: 2.1, cost: { t: 170, o: 100, m: 85 }, time: 16, tier: 2, shape: 'infantry', supply: 1, size: 0.4,
  attack: { type: 'blade', dmg: 21, range: 1.0, cd: 1.0, targets: G }, light: 3, desc: 'A hardened witch hunter in scavenged plate with a breaking-hammer and his own lantern. Level 3 line.' }));
addU(U({ key: 'lensbow', name: 'Lensbow', faction: 'L', hp: 95, speed: 2.1, cost: { t: 90, o: 70, m: 25 }, time: 15, tier: 1, shape: 'archer', upTo: 'arbalester', upLine: 3, upCost: { t: 60, o: 50, m: 55 },
  attack: { type: 'pierce', dmg: 13, range: 6.5, cd: 1.3, targets: ALL, proj: 'arrow' }, desc: 'Archer with a focusing lens on the bow: longer reach, harder hits. Level 2 line.' }));
addU(U({ key: 'arbalester', name: 'Arbalester', faction: 'L', armor: 'heavy', hp: 150, speed: 2.1, cost: { t: 150, o: 120, m: 80 }, time: 16, tier: 2, shape: 'archer',
  attack: { type: 'pierce', dmg: 19, range: 7.0, cd: 1.4, targets: ALL, proj: 'bolt' }, desc: 'Crossbow marksman in light plate. Level 3 line.' }));
addU(U({ key: 'wickrunner', name: 'Wickrunner', faction: 'L', hp: 120, speed: 2.7, cost: { t: 70, o: 65, m: 20 }, time: 13, tier: 1, shape: 'porter', bearer: true, upTo: 'hearthporter', upLine: 3, upCost: { t: 60, o: 60, m: 50 },
  attack: { type: 'blade', dmg: 5, range: 0.8, cd: 1.4, targets: G }, light: 5.5, sight: 9, desc: 'A quicker, sturdier porter with a brighter lantern. Level 2 line. Leads a formation.' }));
addU(U({ key: 'hearthporter', name: 'Hearth Porter', faction: 'L', hp: 190, speed: 2.7, cost: { t: 130, o: 125, m: 70 }, time: 14, tier: 2, shape: 'porter', bearer: true,
  attack: { type: 'blade', dmg: 7, range: 0.8, cd: 1.4, targets: G }, light: 7, sight: 10, desc: 'A porter carrying a hearth-lantern on a frame. Level 3 line. Leads a formation.' }));
addU(U({ key: 'lighthold', name: 'Lighthold', faction: 'L', armor: 'heavy', hp: 700, speed: 2.0, cost: { t: 200, o: 160, m: 45 }, time: 24, tier: 2, shape: 'bearer', supply: 2, size: 0.4, bearer: true, ability: 'shield', upTo: 'lampfather', upLine: 3, upCost: { t: 100, o: 90, m: 90 },
  attack: { type: 'blade', dmg: 8, range: 0.9, cd: 1.5, targets: G }, light: 7.5, sight: 10, desc: 'A standard-bearer in plate with a hold-fast banner lamp. Level 2 line. [D] Aegis.' }));
addU(U({ key: 'lampfather', name: 'Lampfather', faction: 'L', armor: 'heavy', hp: 900, speed: 2.0, cost: { t: 300, o: 250, m: 135 }, time: 26, tier: 3, shape: 'bearer', supply: 2, size: 0.4, bearer: true, ability: 'shield',
  attack: { type: 'blade', dmg: 11, range: 0.9, cd: 1.5, targets: G }, light: 9, sight: 11, desc: 'The oldest bearer of a lamp-line, a walking lighthouse. Level 3 line. [D] Aegis.' }));
addU(U({ key: 'scout', name: 'Lantern Scout', faction: 'L', hp: 70, speed: 3.6, cost: { t: 45, o: 35 }, time: 12, shape: 'infantry', solo: true, woods: true,
  attack: { type: 'blade', dmg: 5, range: 0.8, cd: 1.2, targets: G }, light: 7, sight: 11, desc: 'Fast hooded runner with a lantern on a long pole: lights up a wide circle wherever it goes. Light fighter. Slips through forests at half speed. Works alone, so it cannot lead or join a formation.' }));
addU(U({ key: 'lightbearer', upTo: 'lighthold', upLine: 2, upCost: { t: 80, o: 60, m: 45 }, name: 'Lightbearer', faction: 'L', armor: 'heavy', hp: 560, speed: 2.0, cost: { t: 120, o: 100 }, time: 24, tier: 2, shape: 'bearer', supply: 2, size: 0.4, bearer: true,
  attack: { type: 'blade', dmg: 6, range: 0.9, cd: 1.5, targets: G }, light: 6.5, sight: 9, ability: 'shield', desc: 'Tough standard-bearer with a great lamp. Weak attack. [D] Aegis: a dome that blocks most damage for everyone near it. Leads formations.' }));

// ---------------- GLOAM ----------------
addU(U({ key: 'grub', name: 'Grub', faction: 'G', hp: 55, speed: 2.3, cost: { t: 50, o: 0 }, time: 11, worker: true, shape: 'worker',
  attack: { type: 'blade', dmg: 4, range: 0.8, cd: 1.2, targets: G }, sight: 6, desc: 'Worker. Gnaws rot from trees, sips ichor from seeps.' }));
addU(U({ key: 'shade', name: 'Shade', faction: 'G', hp: 95, speed: 2.9, cost: { t: 55, o: 15 }, time: 12, shape: 'infantry',
  attack: { type: 'blade', dmg: 12, range: 0.9, cd: 1.0, targets: G }, desc: 'Fast blade swarmer. Strong vs light units.' }));
addU(U({ key: 'spitter', name: 'Spitter', faction: 'G', hp: 65, speed: 2.2, cost: { t: 50, o: 40 }, time: 15, shape: 'archer',
  attack: { type: 'pierce', dmg: 9, range: 5.5, cd: 1.3, targets: ALL, proj: 'spit' }, desc: 'Pierce ranged. Shreds air.' }));
addU(U({ key: 'brute', name: 'Husk Brute', faction: 'G', armor: 'heavy', hp: 340, speed: 1.9, cost: { t: 100, o: 80 }, time: 22, tier: 2, shape: 'knight', supply: 2, size: 0.45,
  attack: { type: 'blade', dmg: 24, range: 1, cd: 1.5, targets: G }, dark: 3, desc: 'Heavy bruiser that sheds darkness.' }));
addU(U({ key: 'catapult', name: 'Bone Catapult', faction: 'G', armor: 'heavy', hp: 150, speed: 1.4, cost: { t: 150, o: 120 }, time: 26, tier: 2, shape: 'siege', supply: 2, size: 0.45,
  attack: { type: 'siege', dmg: 55, range: 8.5, minRange: 2, cd: 4, targets: G, splash: 1.3, proj: 'skull' }, desc: 'Siege. Flings skulls at heavies, buildings and ships.' }));
addU(U({ key: 'mawlord', name: 'Mawlord', faction: 'G', armor: 'heavy', hp: 1500, speed: 1.2, cost: { t: 400, o: 400 }, time: 50, tier: 3, shape: 'colossus', supply: 6, size: 0.85,
  attack: { type: 'siege', dmg: 60, range: 2.2, cd: 1.8, targets: G, splash: 1.5 }, dark: 7, sight: 9, desc: 'Late-game horror. Devours light around it.' }));
addU(U({ key: 'eelrider', name: 'Eelrider', faction: 'G', domain: 'sea', armor: 'naval', hp: 210, speed: 3.5, cost: { t: 80, o: 40 }, time: 16, shape: 'boat', size: 0.5, bearer: true,
  attack: { type: 'pierce', dmg: 7, range: 5.5, cd: 1.1, targets: ALL, proj: 'spit' }, dark: 5, desc: 'The deep\'s darkness-bearer: a serpent trailing a cloud of night. Sea beasts right-clicked onto it follow inside its darkness. Light attack.' }));
addU(U({ key: 'hulk', name: 'Drowned Hulk', faction: 'G', domain: 'sea', armor: 'naval', hp: 540, speed: 1.9, cost: { t: 180, o: 160 }, time: 30, tier: 2, shape: 'bigship', supply: 3, size: 0.75,
  attack: { type: 'siege', dmg: 45, range: 8, cd: 3, targets: G, splash: 1.1, proj: 'skull' }, dark: 3, desc: 'Rotting siege wreck that still sails.' }));
addU(U({ key: 'moth', name: 'Murkmoth', faction: 'G', domain: 'air', armor: 'air', hp: 70, speed: 4.4, cost: { t: 40, o: 50 }, time: 14, shape: 'kite', size: 0.35,
  dark: 6, sight: 11, desc: 'Flying scout. Smothers light beneath its wings.' }));
addU(U({ key: 'wraith', name: 'Wraithwing', faction: 'G', domain: 'air', armor: 'air', hp: 165, speed: 3.9, cost: { t: 100, o: 100 }, time: 22, tier: 2, shape: 'flyer', supply: 2, size: 0.45,
  attack: { type: 'pierce', dmg: 15, range: 4, cd: 1.0, targets: ALL, proj: 'bolt' }, desc: 'Shrieking flyer. Air superiority.' }));
addU(U({ key: 'umbral', name: 'Umbral Ray', faction: 'G', domain: 'air', armor: 'air', hp: 1000, speed: 1.7, cost: { t: 350, o: 450 }, time: 55, tier: 3, shape: 'airship', supply: 6, size: 0.9,
  attack: { type: 'siege', dmg: 50, range: 2.5, cd: 2.3, targets: G, splash: 1.8, proj: 'bomb' }, dark: 8, sight: 10, desc: 'Vast sky-ray. Drops void-eggs and swallows the light.' }));
addU(U({ key: 'murk', name: 'Mother Murk', faction: 'G', armor: 'hero', hp: 1000, speed: 2.6, cost: { t: 200, o: 200 }, time: 30, shape: 'hero', supply: 0, size: 0.45, hero: true,
  attack: { type: 'magic', dmg: 19, range: 4.5, cd: 1.1, targets: ALL, proj: 'voidbolt' }, dark: 6, sight: 10, ability: 'swallow', desc: 'Hero. [F] Swallow the Light: a well of night that drains Lamplighters and births Shades.' }));

addU(U({ key: 'gloomcarrier', name: 'Gloom Carrier', faction: 'G', hp: 90, speed: 2.3, cost: { t: 40, o: 35 }, time: 13, shape: 'porter', bearer: true,
  attack: { type: 'blade', dmg: 3, range: 0.8, cd: 1.4, targets: G }, dark: 4.5, sight: 8, desc: 'Hauls a sac of living night. Barely fights. Leads a formation: right-click it with units selected and they follow inside its darkness.' }));
addU(U({ key: 'shroudbearer', name: 'Shroudbearer', faction: 'G', armor: 'heavy', hp: 580, speed: 2.0, cost: { t: 120, o: 100 }, time: 24, tier: 2, shape: 'bearer', supply: 2, size: 0.4, bearer: true,
  attack: { type: 'blade', dmg: 6, range: 0.9, cd: 1.5, targets: G }, dark: 6.5, sight: 9, ability: 'shield', desc: 'Hulking horror wrapped in a shroud of night. Weak attack. [D] Carapace: a dome that blocks most damage for everyone near it. Leads formations.' }));

// ---------------- NEUTRAL ----------------
addU(U({ key: 'hollow', name: 'Mauler', faction: 'N', armor: 'beast', hp: 260, speed: 2.2, shape: 'beast', size: 0.5, sight: 6,
  attack: { type: 'blade', dmg: 16, range: 1.0, cd: 1.3, targets: G }, desc: 'Four-legged ink with an oversized jaw. Lies as a puddle until something wakes it, then rises and lunges. Guards relic caches.' }));
addU(U({ key: 'leviathan', name: 'The Leviathan', faction: 'N', domain: 'sea', armor: 'beast', hp: 6000, speed: 1.8, shape: 'leviathan', size: 1.6, sight: 10,
  attack: { type: 'siege', dmg: 70, range: 4.5, cd: 2.4, targets: ALL, splash: 1.6 }, desc: 'Ancient sea-god. Wakes at 15:00.' }));

// ---------------- DARK THREATS (test build) ----------------
// The swarm (placeholder look: the Drowned Choir angler) and the Taken as a small AI faction. Owner 2, never playable.
addU(U({ key: 'angler', name: 'Crawler', faction: 'N', armor: 'beast', hp: 11, speed: 2.9, shape: 'archer', size: 0.2, sight: 6,
  attack: { type: 'blade', dmg: 4, range: 0.8, cd: 0.9, targets: G }, desc: 'A mass of crooked limbs. Waits as a crack in the ground, then hauls itself forward on long arms. The swarm: floods out under the Blood Moon.' }));
addU(U({ key: 'watcher', name: 'The Watcher', faction: 'N', armor: 'beast', hp: 140, speed: 2.4, shape: 'watcher', size: 0.3, sight: 12, supply: 0,
  desc: 'Very tall, very thin, and darker than the dead trees it stands among. It watches a settlement from the edge of the light and relays what it sees. It cannot be killed: it always gets away.' } as any));
// ---- Dark roster, rest of take two. Defined and drawn, but NOTHING spawns them yet (owner 2, never playable). Spawn by hand to test.
addU(U({ key: 'maulerb', name: 'Mauler (Dredge)', faction: 'N', armor: 'beast', hp: 220, speed: 2.6, shape: 'beast', size: 0.45, sight: 6, attack: { type: 'blade', dmg: 18, range: 1.0, cd: 1.3, targets: G }, desc: 'A low shell with a drawer of teeth. Mauler variant B.' }));
addU(U({ key: 'maulerc', name: 'Mauler (Hinge)', faction: 'N', armor: 'beast', hp: 220, speed: 2.6, shape: 'beast', size: 0.45, sight: 6, attack: { type: 'blade', dmg: 18, range: 1.0, cd: 1.3, targets: G }, desc: 'A hinged jaw on long legs. Mauler variant C.' }));
addU(U({ key: 'crawlerc', name: 'Crawler (Hoop)', faction: 'N', armor: 'beast', hp: 30, speed: 3.2, shape: 'beast', size: 0.3, sight: 6, attack: { type: 'blade', dmg: 5, range: 0.8, cd: 0.9, targets: G }, desc: 'A ring of arms that rolls and stretches thin to pass a gap. Crawler variant C.' }));
addU(U({ key: 'smotherer', name: 'The Smotherer', faction: 'N', armor: 'beast', hp: 90, speed: 2.0, shape: 'beast', size: 0.4, sight: 9, supply: 0, attack: { type: 'blade', dmg: 6, range: 1.4, cd: 1.2, targets: ALL }, desc: 'A small floating dark with tentacles held forward, ready to strike. Drinks lantern light.' } as any));
addU(U({ key: 'colossus', name: 'The Colossus', faction: 'N', armor: 'heavy', hp: 6000, speed: 1.2, shape: 'beast', size: 1.4, sight: 10, supply: 0, attack: { type: 'siege', dmg: 90, range: 3.5, cd: 3, targets: ALL, splash: 2 }, desc: 'Enormous and slow. Gathering (roots and jaws), Village (a hill that stands up) or Arch (a walking arch): set Ent.cvar 0-2.' } as any));
addU(U({ key: 'imitator', name: 'The Imitator', faction: 'N', armor: 'beast', hp: 140, speed: 2.4, shape: 'infantry', size: 0.34, sight: 8, supply: 0, attack: { type: 'blade', dmg: 12, range: 1.0, cd: 1.3, targets: G }, desc: 'The dark wearing a copy of one of your own, pure black with white eyes. Set Ent.copy to the unit key it copies. It can be spotted and fought inside your town.' } as any));
addU(U({ key: 'tkgrinner', name: 'Grinner', faction: 'N', armor: 'beast', hp: 160, speed: 1.9, shape: 'infantry', size: 0.32, sight: 7, artAs: 'shade',
  attack: { type: 'blade', dmg: 18, range: 1.0, cd: 1.2, targets: G }, desc: 'The Taken. Too tall, too thin, grin too wide.' } as any));
addU(U({ key: 'tkhusk', name: 'Husk', faction: 'N', armor: 'heavy', hp: 230, speed: 1.6, shape: 'knight', size: 0.4, sight: 7, artAs: 'brute',
  attack: { type: 'blade', dmg: 24, range: 1.0, cd: 1.6, targets: G }, desc: 'The Taken. Carries a dead Watch lantern that leaks darkness.' } as any));
addU(U({ key: 'tktall', name: 'The Tall One', faction: 'N', armor: 'beast', hp: 1200, speed: 1.5, shape: 'colossus', size: 0.7, sight: 9, artAs: 'mawlord',
  attack: { type: 'blade', dmg: 60, range: 1.6, cd: 2.0, targets: G, splash: 1.0 }, desc: 'The Taken. Lives in the deepest pit. Killing it seals the pit for good.' } as any));

export const BLDGS: Record<string, BldgDef> = {};
function addB(d: BldgDef) { d.hp = Math.round(d.hp * 1.4); BLDGS[d.key] = d; }
const B = (d: Partial<BldgDef> & { key: string }): BldgDef => ({ name: d.key, faction: 'L', size: 2, hp: 800, cost: { t: 100, o: 0 }, time: 30, tier: 1, sight: 7, role: 'misc', desc: '', ...d } as BldgDef);

addB(B({ key: 'beacon', name: 'Beacon Hall', faction: 'L', size: 5, hp: 3000, cost: { t: 450, o: 100 }, time: 90, light: 11, supply: 10, dropoff: true, role: 'hq', sight: 11,
  trains: ['wickling', 'scout', 'wick', 'tier2', 'tier3'], attack: { type: 'pierce', dmg: 14, range: 6.5, cd: 1.5, targets: ALL, proj: 'arrow' }, desc: 'Headquarters. Trains Wicklings, Lantern Scouts and your hero. Advance tiers here. Its built-in Common Room restores a little sanity to people nearby.' }));
addB(B({ key: 'lamppost', name: 'Lamp Post', faction: 'L', size: 1, hp: 260, cost: { t: 30, o: 15 }, time: 1.5, light: 6.5, role: 'light', sight: 6, desc: 'Spreads light. Build only in light, so chain them outward.' }));
addB(B({ key: 'cottage', name: 'Cottage', faction: 'L', size: 2, hp: 600, cost: { t: 100, o: 0 }, time: 20, supply: 5, light: 2.5, role: 'supply', desc: '+5 supply.' }));
addB(B({ key: 'cistern', folk: 1, name: 'Storehouse', faction: 'L', size: 2, hp: 700, cost: { t: 100, o: 0 }, time: 22, dropoff: true, light: 3, role: 'storage', desc: 'Raises the most timber, oil and metal you can hold by 1000 each (everyone starts with room for 1000). Workers can also drop resources here.' }));
addB(B({ key: 'barracks', name: 'Ember Barracks', faction: 'L', size: 3, hp: 1400, cost: { t: 160, o: 0 }, time: 40, light: 3, role: 'prod', trains: ['lampguard', 'watchman', 'trapper', 'porter', 'lightbearer'], desc: 'Trains infantry and bearers. Archers and Pitchthrowers now come from the Hunters\' Lodge, knights from the Stables.' }));
addB(B({ key: 'lodge', name: 'Hunters\' Lodge', faction: 'L', size: 3, hp: 1100, cost: { t: 140, o: 30 }, time: 34, light: 3, role: 'range', trains: ['glassbow', 'bowman', 'firearrow', 'rifleman', 'pitchthrower'], desc: 'Shooting range of the witch hunters. Trains Glassbow archers (and their upgrades) and Pitchthrowers, who burn forests, towns and packs of enemies. Archers no longer come from the Barracks.' }));
addB(B({ key: 'stables', name: 'Stables', faction: 'L', size: 3, hp: 1300, cost: { t: 180, o: 40 }, time: 40, tier: 2, light: 3, role: 'stable', trains: ['brazier'], desc: 'Trains Brazier Knights, the heavy cavalry that carry a burning brazier.' }));
addB(B({ key: 'infirmary', folk: 3, name: 'Infirmary', faction: 'L', size: 3, hp: 1000, cost: { t: 140, o: 40 }, time: 35, light: 3.5, role: 'infirmary', trains: ['medic'], desc: 'Soldiers who go down are carried here by Medics and healed. Without an Infirmary the fallen die where they drop.' }));
addB(B({ key: 'farm', folk: 2, name: 'Lantern Farm', faction: 'L', size: 2, hp: 500, cost: { t: 80, o: 0 }, time: 18, light: 2.5, role: 'farm', desc: 'Grows food (+0.45 per second). People eat 0.03 each per second; a hungry base loses sanity fast.' }));
addB(B({ key: 'lumbercamp', folk: 2, name: 'Lumber Camp', faction: 'L', size: 2, hp: 600, cost: { t: 120, o: 0 }, time: 24, light: 3, role: 'gather', gather: 't', rate: 0.9, reach: 7, dropoff: true, desc: 'Its 2 lumberjacks (they walk in from the HQ) fell the trees within 7 tiles, up to +0.9 timber per second (less with fewer crew), and workers can drop timber here. Build it beside a wood. Felled trees slowly grow back.' }));
addB(B({ key: 'rendery', folk: 2, name: 'Oil Rendery', faction: 'L', size: 3, hp: 800, cost: { t: 140, o: 0 }, time: 28, light: 3.5, role: 'gather', gather: 'o', rate: 0.7, reach: 6, dropoff: true, desc: 'Tar and fat boiled in black vats by 2 workers: up to +0.7 oil per second (less with fewer crew) from seeps within 6 tiles, and workers can drop oil here. It only works beside an oil seep, and the seep runs dry.' }));
addB(B({ key: 'mine', folk: 2, name: 'Mine', faction: 'L', size: 3, hp: 1000, cost: { t: 160, o: 20 }, time: 30, light: 3.5, role: 'gather', gather: 'm', rate: 0.5, reach: 6, dropoff: true, desc: '2 miners dig ore within 6 tiles, up to +0.5 metal per second (less with fewer crew), and workers can drop metal here. It only works beside an ore vein, and the vein runs dry.' }));
addB(B({ key: 'tavern', folk: 3, name: 'Hearth Tavern', faction: 'L', size: 3, hp: 900, cost: { t: 150, o: 20 }, time: 30, light: 4, role: 'comfort', desc: 'Warmth and company: restores sanity (+1.5/s) to people within 9 tiles. Comfort only helps people nearby.' }));
addB(B({ key: 'chapel', folk: 2, name: 'Lamp Chapel', faction: 'L', size: 2, hp: 700, cost: { t: 110, o: 40 }, time: 26, light: 3.5, role: 'comfort2', desc: 'A quiet shrine of lamps: restores sanity (+1.0/s) within 7 tiles and steadies nerves.' }));
addB(B({ key: 'hearthhall', folk: 3, name: 'Hearth Hall', faction: 'L', size: 3, hp: 1100, cost: { t: 260, o: 80 }, time: 40, tier: 2, light: 5, role: 'comfort3', desc: 'A great communal hall: restores sanity (+2.2/s) within 12 tiles. Tier 2.' }));
addB(B({ key: 'dockyard', name: 'Dockyard', faction: 'L', size: 3, hp: 1300, cost: { t: 150, o: 0 }, time: 40, light: 3, role: 'dock', shore: true, dropoff: true, trains: ['skiff', 'ironclad'], desc: 'Shipyard. Must touch water.' }));
addB(B({ key: 'aerie', name: 'Kite Aerie', faction: 'L', size: 3, hp: 1200, cost: { t: 180, o: 60 }, time: 45, light: 3, role: 'air', trains: ['kitelight', 'flarewing', 'dawnbringer'], desc: 'Launches kites, gyros and zeppelins.' }));
addB(B({ key: 'foundry', name: 'Brass Foundry', faction: 'L', size: 4, hp: 1500, cost: { t: 220, o: 120 }, time: 50, tier: 2, light: 4, role: 'siege', trains: ['sunmortar', 'colossus'], desc: 'Builds siege engines and Colossi.' }));
addB(B({ key: 'watchtower', name: 'Watchtower', faction: 'L', size: 1, hp: 800, cost: { t: 100, o: 60 }, time: 30, light: 7, role: 'tower', sight: 9,
  attack: { type: 'pierce', dmg: 15, range: 7, cd: 1.2, targets: ALL, proj: 'arrow' }, desc: 'Defensive tower with a great lamp.' }));
addB(B({ key: 'sunforge', name: 'Sunforge Lance', faction: 'L', size: 4, hp: 2500, cost: { t: 600, o: 700 }, time: 90, tier: 3, light: 6, role: 'super', super: 'lance', desc: 'SUPERWEAPON. Calls down a pillar of sunfire every 3 minutes.' }));

addB(B({ key: 'heart', name: 'Heart of Murk', faction: 'G', size: 5, hp: 3000, cost: { t: 450, o: 100 }, time: 90, dark: 11, supply: 10, dropoff: true, role: 'hq', sight: 11,
  trains: ['grub', 'murk', 'tier2', 'tier3'], attack: { type: 'pierce', dmg: 14, range: 6.5, cd: 1.5, targets: ALL, proj: 'spit' }, desc: 'Headquarters. Spawns Grubs and your hero. Advance tiers here.' }));
addB(B({ key: 'gloomspire', name: 'Gloomspire', faction: 'G', size: 1, hp: 260, cost: { t: 30, o: 15 }, time: 9, dark: 6.5, role: 'light', sight: 6, desc: 'Spreads the dark. Build only in your darkness, so chain them outward.' }));
addB(B({ key: 'broodpod', name: 'Brood Pod', faction: 'G', size: 2, hp: 600, cost: { t: 100, o: 0 }, time: 20, supply: 10, dark: 2.5, role: 'supply', desc: '+10 supply.' }));
addB(B({ key: 'rotcache', name: 'Rot Cache', faction: 'G', size: 2, hp: 700, cost: { t: 100, o: 0 }, time: 22, dropoff: true, dark: 3, role: 'dropoff', desc: 'Resource drop-off.' }));
addB(B({ key: 'den', name: 'Shade Den', faction: 'G', size: 3, hp: 1400, cost: { t: 160, o: 0 }, time: 40, dark: 3, role: 'prod', trains: ['shade', 'spitter', 'gloomcarrier', 'brute', 'shroudbearer'], desc: 'Births infantry and brutes.' }));
addB(B({ key: 'grotto', name: 'Sunken Grotto', faction: 'G', size: 3, hp: 1300, cost: { t: 150, o: 0 }, time: 40, dark: 3, role: 'dock', shore: true, dropoff: true, trains: ['eelrider', 'hulk'], desc: 'Sea lair. Must touch water.' }));
addB(B({ key: 'roost', name: 'Moth Roost', faction: 'G', size: 3, hp: 1200, cost: { t: 180, o: 60 }, time: 45, dark: 3, role: 'air', trains: ['moth', 'wraith', 'umbral'], desc: 'Hatches flying horrors.' }));
addB(B({ key: 'ossuary', name: 'Ossuary', faction: 'G', size: 4, hp: 1500, cost: { t: 220, o: 120 }, time: 50, tier: 2, dark: 4, role: 'siege', trains: ['catapult', 'mawlord'], desc: 'Grows siege beasts and Mawlords.' }));
addB(B({ key: 'lurker', name: 'Lurker Spine', faction: 'G', size: 1, hp: 800, cost: { t: 100, o: 60 }, time: 30, dark: 7, role: 'tower', sight: 9,
  attack: { type: 'pierce', dmg: 15, range: 7, cd: 1.2, targets: ALL, proj: 'spit' }, desc: 'Defensive spine that fires barbs.' }));
addB(B({ key: 'maw', name: 'Abyssal Maw', faction: 'G', size: 4, hp: 2500, cost: { t: 600, o: 700 }, time: 90, tier: 3, dark: 6, role: 'super', super: 'vortex', desc: 'SUPERWEAPON. Opens a devouring void every 3 minutes.' }));

export const TIER_COST: Record<string, Cost & { time: number }> = { tier2: { t: 300, o: 200, time: 50 }, tier3: { t: 500, o: 450, time: 70 } };
export const RES_NAMES: Record<Faction, [string, string]> = { L: ['Timber', 'Oil'], G: ['Rot', 'Ichor'] };
export const TIER_NAMES: Record<Faction, string[]> = { L: ['', 'Smoulder', 'Kindled', 'Radiant'], G: ['', 'Dusk', 'Midnight', 'Abyss'] };
export const BUILD_LIST: Record<Faction, string[]> = {
  L: ['lamppost', 'cottage', 'barracks', 'cistern', 'dockyard', 'aerie', 'watchtower', 'foundry', 'beacon', 'sunforge', 'infirmary', 'stables', 'farm', 'lumbercamp', 'rendery', 'mine', 'tavern', 'chapel', 'hearthhall', 'lodge'],
  G: ['gloomspire', 'broodpod', 'den', 'rotcache', 'grotto', 'roost', 'lurker', 'ossuary', 'heart', 'maw'],
};
export const SUPER_CHARGE = 180;
export const ABILITY_CD = 50;

export const PAL = {
  L: { main: '#e8a33c', dark: '#7a4a1a', light: '#ffd27a', accent: '#c0392b', glow: 'rgba(255,180,80,', team: '#ffb347' },
  G: { main: '#3a3533', dark: '#1b1817', light: '#e9eef5', accent: '#f4f7ff', glow: 'rgba(233,238,245,', team: '#c8ccd4' },
  N: { main: '#7a8a7a', dark: '#303a30', light: '#b8c8b0', accent: '#d0d060', glow: 'rgba(200,220,180,', team: '#b0b0a0' },
};

// ---------------- BUILDING UPGRADES & RESEARCH ----------------
export interface UpgDef { key: string; name: string; cost: Cost; time: number; tier: number; desc: string; req?: string; slot?: 'top' | 'side' }
// one or two specific upgrades per building; effects are read in game.ts via hasUpg()
export const BLDG_UPGS: Record<string, UpgDef[]> = {
  // HQ modules: ONE top module and TWO side modules (a side module can sit on either side). Effects marked "pending" are art-only until Damon confirms them (2026-12-22); costs are placeholders.
  beacon: [
    { key: 'ballistae', name: 'Defensive Tower', cost: { t: 150, o: 100 }, time: 35, tier: 1, slot: 'top', desc: 'Top module: a stone battlement. The hall fires twice as fast.' },
    { key: 'extended', name: 'Extended Tower', cost: { t: 200, o: 120 }, time: 40, tier: 2, slot: 'top', desc: 'Top module: a taller tower. The hall sees 5 tiles further, and you notice enemy lanterns glowing in the dark from twice as far away (32 tiles from the hall, instead of 16 from any of your people or buildings).' },
    { key: 'annex', name: 'Comfort Module', cost: { t: 120, o: 60 }, time: 30, tier: 2, slot: 'side', desc: 'Side module: a cosy communal corner. More sanity restored, over a wider area.' },
    { key: 'housing', name: 'Housing Module', cost: { t: 100, o: 0 }, time: 25, tier: 1, slot: 'side', desc: 'Side module: a bunkhouse. +5 supply, the same as a cottage.' },
    { key: 'food', name: 'Food Module', cost: { t: 70, o: 20 }, time: 25, tier: 1, slot: 'side', desc: 'Side module: a granary and cookpot. A small steady food income (about half a farm) that adds to your farms.' },
    { key: 'storage', name: 'Storage Module', cost: { t: 100, o: 40 }, time: 30, tier: 1, slot: 'side', desc: 'Side module: a warehouse. Raises the most timber, oil and metal you can hold by 500 each (everyone starts with room for 1000).' },
    { key: 'ward', name: 'Infirmary Module', cost: { t: 140, o: 40 }, time: 30, tier: 2, slot: 'side', desc: 'Side module: a plaster ward with a green lantern. Wounded people within 10 tiles of the hall heal twice as fast, and anyone below 60 sanity there recovers it faster.' },
    { key: 'armoury', name: 'Armoury Module', cost: { t: 150, o: 80, m: 20 }, time: 35, tier: 2, slot: 'side', desc: 'Side module: a stone armoury with a spear rack and anvil. Your Ember Barracks train units 15% faster.' },
  ],
  lamppost: [{ key: 'greatlamp', name: 'Great Lamp', cost: { t: 40, o: 40 }, time: 15, tier: 1, desc: 'A bigger lamp: +40% light radius, +50% health.' }],
  cottage: [{ key: 'hearth', name: 'Hearthfire', cost: { t: 60, o: 20 }, time: 18, tier: 1, desc: '+3 supply.' }],
  barracks: [{ key: 'line2', name: 'Veteran Lines', cost: { t: 150, o: 100, m: 40 }, time: 40, tier: 1, desc: 'Unlocks the level 2 forms: Warden, Lensbow, Wickrunner, Lighthold. Upgrade units from the command card (costs metal).' }, { key: 'line3', name: 'Master Lines', cost: { t: 250, o: 200, m: 100 }, time: 55, tier: 2, req: 'line2', desc: 'Unlocks the level 3 forms: Witchbreaker, Arbalester, Hearth Porter, Lampfather.' }, { key: 'drill', name: 'Drill Yard', cost: { t: 150, o: 100 }, time: 40, tier: 1, desc: 'Units trained here start with one veteran star.' }],
  dockyard: [{ key: 'drydock', name: 'Dry Dock', cost: { t: 120, o: 60 }, time: 30, tier: 1, desc: 'Repairs your ships within 6 tiles.' }],
  aerie: [{ key: 'winches', name: 'Kite Winches', cost: { t: 120, o: 100 }, time: 30, tier: 1, desc: 'Aircraft launched here fly 20% faster.' }],
  foundry: [{ key: 'bellows', name: 'Great Bellows', cost: { t: 150, o: 150 }, time: 40, tier: 2, desc: 'Builds 35% faster.' }],
  watchtower: [{ key: 'lens', name: 'Burning Lens', cost: { t: 80, o: 80 }, time: 25, tier: 1, desc: '+40% damage.' }, { key: 'scope', name: 'Spyglass', cost: { t: 60, o: 40 }, time: 20, tier: 1, desc: '+2 range and +3 sight.' }],
  sunforge: [{ key: 'capacitor', name: 'Sun Capacitor', cost: { t: 300, o: 300 }, time: 60, tier: 3, desc: 'Charges 30% faster.' }],
  heart: [{ key: 'ballistae', name: 'Gnashing Maws', cost: { t: 150, o: 100 }, time: 35, tier: 1, desc: 'The heart spits twice as fast.' }],
  gloomspire: [{ key: 'greatlamp', name: 'Deep Shadow', cost: { t: 40, o: 40 }, time: 15, tier: 1, desc: 'Deeper dark: +40% darkness radius, +50% health.' }],
  broodpod: [{ key: 'hearth', name: 'Swollen Pod', cost: { t: 60, o: 20 }, time: 18, tier: 1, desc: '+6 supply.' }],
  rotcache: [{ key: 'refinery', name: 'Fermenter', cost: { t: 100, o: 50 }, time: 30, tier: 1, desc: 'Ichor delivered here is worth 20% more.' }],
  den: [{ key: 'drill', name: 'Blood Pit', cost: { t: 150, o: 100 }, time: 40, tier: 1, desc: 'Creatures spawned here start with one veteran star.' }],
  grotto: [{ key: 'drydock', name: 'Tide Pool', cost: { t: 120, o: 60 }, time: 30, tier: 1, desc: 'Heals your sea beasts within 6 tiles.' }],
  roost: [{ key: 'winches', name: 'Thermals', cost: { t: 120, o: 100 }, time: 30, tier: 1, desc: 'Fliers hatched here fly 20% faster.' }],
  ossuary: [{ key: 'bellows', name: 'Marrow Vats', cost: { t: 150, o: 150 }, time: 40, tier: 2, desc: 'Grows 35% faster.' }],
  lurker: [{ key: 'lens', name: 'Venom Barbs', cost: { t: 80, o: 80 }, time: 25, tier: 1, desc: '+40% damage.' }, { key: 'scope', name: 'Long Spine', cost: { t: 60, o: 40 }, time: 20, tier: 1, desc: '+2 range and +3 sight.' }],
  maw: [{ key: 'capacitor', name: 'Endless Hunger', cost: { t: 300, o: 300 }, time: 60, tier: 3, desc: 'Charges 30% faster.' }],
};
// levels I-III for every building: level n costs this share of the building's cost
export const LEVEL_COST_MULT = [0, 0, 0.5, 0.9];
export const LEVEL_TIME = [0, 0, 25, 40];
export const LEVEL_TIER = [0, 0, 1, 2]; // level 3 needs tier 2
export function levelCost(key: string, lvl: number): Cost {
  const c = BLDGS[key].cost; const m = LEVEL_COST_MULT[lvl] || 1;
  return { t: Math.round((c.t * m + 40) / 5) * 5, o: Math.round((c.o * m + 30 * lvl) / 5) * 5 };
}
// army-wide research, done at the infantry building
export interface ResDef { key: 'atk' | 'arm' | 'spd'; max: number; names: Record<Faction, string[]>; desc: string }
export const RESEARCH: ResDef[] = [
  { key: 'atk', max: 3, names: { L: ['Tempered Blades', 'Glass Arrowheads', 'Sunsteel'], G: ['Sharpened Claws', 'Acid Glands', 'Voidfangs'] }, desc: '+10% damage for all your units.' },
  { key: 'arm', max: 3, names: { L: ['Padded Coats', 'Brass Plate', 'Lantern Mail'], G: ['Thick Hide', 'Bone Plates', 'Shadow Skin'] }, desc: 'All your units take 8% less damage.' },
  { key: 'spd', max: 1, names: { L: ['Hobnail Boots'], G: ['Long Legs'] }, desc: 'Ground units move 10% faster.' },
];
export function researchCost(lvl: number): Cost & { time: number } { return { t: 100 * lvl + 50, o: 100 * lvl, time: 30 + 15 * lvl }; }
export function researchTier(lvl: number) { return lvl; } // research level n needs tier n
