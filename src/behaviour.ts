// Behaviour rules: how units decide things on their own. One set per player, grouped by unit category.
import { UnitDef } from './data';

export type Cat = 'workers' | 'infantry' | 'ranged' | 'bearers' | 'siege' | 'ships' | 'air';
export interface RuleDef { key: string; label: string; opts: [string, string][]; def: string; help: string }
export interface CatDef { key: Cat; name: string; who: string; rules: RuleDef[] }

const chase: RuleDef = { key: 'chase', label: 'Chasing enemies', def: 'normal', help: 'How far idle units go after enemies they spot.',
  opts: [['hold', 'Never: only hit what is in range'], ['short', 'Short: a few steps, then come back'], ['normal', 'Normal: anything they can see'], ['far', 'Far: hunt beyond sight']] };
const lowhp: RuleDef = { key: 'lowhp', label: 'Badly hurt (under 25%)', def: 'fight', help: 'What a unit does when it is nearly dead and not under a direct order.',
  opts: [['fight', 'Keep fighting'], ['retreat', 'Fall back to the nearest base building']] };
const unsafe: RuleDef = { key: 'unsafe', label: 'Standing in harmful ground', def: 'seek', help: 'Lamplighters are hurt by darkness, the Gloam by light. What idle units do about it.',
  opts: [['seek', 'Walk to the nearest safe ground'], ['stay', 'Stay put']] };

export const CATS: CatDef[] = [
  { key: 'workers', name: 'Workers', who: 'Wicklings, Grubs', rules: [
    { key: 'attacked', label: 'When attacked', def: 'keep', help: 'What workers do when something hits them.',
      opts: [['keep', 'Keep working'], ['flee', 'Run to the nearest drop-off, then go back to work'], ['fight', 'Fight back, then go back to work']] },
    { key: 'idle', label: 'When a job ends', def: 'gather', help: 'After finishing a building or when newly trained without a rally point.',
      opts: [['gather', 'Gather from the nearest forest'], ['wait', 'Wait for orders']] },
    { key: 'repair', label: 'Damaged buildings nearby', def: 'near', help: 'Idle or gathering workers repair your buildings within 8 tiles (costs a trickle of timber).',
      opts: [['near', 'Repair them'], ['off', 'Ignore them']] },
    unsafe,
  ] },
  { key: 'infantry', name: 'Infantry', who: 'Melee soldiers and heavies', rules: [chase, lowhp, unsafe] },
  { key: 'ranged', name: 'Ranged', who: 'Archers, spitters and heroes', rules: [chase, lowhp, unsafe] },
  { key: 'bearers', name: 'Bearers & formations', who: 'Porters, Lightbearers, Carriers, Shroudbearers, and any formation (Lantern Skiffs and Eelriders lead ships)', rules: [
    { key: 'fmode', label: 'New formations start in', def: 'hold', help: 'Hold the Light: followers only fight from inside the light. Engage: followers chase a little way out. Change it per formation with [M].',
      opts: [['hold', 'Hold the Light'], ['engage', 'Engage']] },
    { key: 'leaderDies', label: 'When the bearer dies', def: 'retreat', help: 'What a formation does when it loses its bearer.',
      opts: [['retreat', 'Run to the nearest light'], ['join', 'Join another bearer nearby'], ['hold', 'Hold position']] },
    { key: 'autoShield', label: 'Shield dome', def: 'danger', help: 'Lightbearers and Shroudbearers can raise their dome on their own.',
      opts: [['danger', 'Raise it automatically when outnumbered'], ['off', 'Only when I press D']] },
    lowhp,
  ] },
  { key: 'siege', name: 'Siege', who: 'Mortars, catapults, colossi', rules: [chase, lowhp, unsafe] },
  { key: 'ships', name: 'Ships', who: 'All sea units', rules: [chase, lowhp] },
  { key: 'air', name: 'Air', who: 'All fliers', rules: [chase, lowhp] },
];

export function catOf(u: UnitDef): Cat {
  if (u.worker) return 'workers';
  if (u.domain === 'sea') return 'ships';
  if (u.bearer) return 'bearers';
  if (u.domain === 'air') return 'air';
  if (u.attack?.type === 'siege') return 'siege';
  if (u.attack && u.attack.range >= 2) return 'ranged';
  return 'infantry';
}
export type Rules = Record<Cat, Record<string, string>>;
export function defaultRules(): Rules {
  const r = {} as Rules;
  for (const c of CATS) { r[c.key] = {}; for (const d of c.rules) r[c.key][d.key] = d.def; }
  return r;
}
