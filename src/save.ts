// Lanternfall — save and load. A save is the whole running match (game, dark, watchers, AIs) as a JSON object graph,
// gzipped and kept in IndexedDB (browser and the Windows app alike). The map is rebuilt from its seed, then every field is put back over it.
import { Game } from './game';
import { Dark } from './dark';
import { Watchers } from './watcher';
import { AI } from './ai';
import { UNITS, BLDGS } from './data';

export const SAVE_VERSION = 1;
export const SLOTS = ['slot1', 'slot2', 'slot3'];
export const AUTOSAVE = 'auto';
export const AUTOSAVE_SECS = 300; // game seconds between autosaves

/** What the menu needs to rebuild the match and the view around it. */
export interface SaveMeta {
  seed: number; layout: string; size: string; mapN: number; ais: number; teams: boolean; difficulty: string; mut: any;
  cam: { x: number; y: number; zoom: number; rot: number }; speed: number; tipIdx: number; groups: Record<string, number[]>; outl?: any;
}
export interface SaveInfo { slot: string; saved: number; time: number; version: string; meta: SaveMeta; bytes: number }

// ------------------------------------------------------------------ object graph <-> JSON
const TYPED: Record<string, any> = { Float32Array, Float64Array, Uint8Array, Int8Array, Uint16Array, Int16Array, Uint32Array, Int32Array };
const SKIP_GAME = new Set(['surf', 'cliffMask', 'dark', 'watchers', 'rng', 'regionCache', 'onEvent']);
const b64 = (a: ArrayBufferView) => { const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000) as any); return btoa(s); };
const unb64 = (s: string) => { const bin = atob(s), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u.buffer; };

/** Own data fields of an object (no functions, no back-reference to the game). */
function fields(o: any, skip?: Set<string>) {
  const out: any = {};
  for (const k of Object.keys(o)) { if (k === 'g' || (skip && skip.has(k)) || typeof o[k] === 'function') continue; out[k] = o[k]; }
  return out;
}

export function encode(root: any): string {
  const seen = new Map<object, number>(); let n = 0;
  const enc = (v: any): any => {
    if (v === null || v === undefined) return v === undefined ? { $u: 1 } : null;
    const t = typeof v;
    if (t === 'number') return Number.isFinite(v) ? v : { $n: String(v) };
    if (t === 'string' || t === 'boolean') return v;
    if (t !== 'object') return undefined; // functions, symbols
    if (v instanceof Game || v instanceof Dark || v instanceof Watchers || v instanceof AI) return null;
    const ref = seen.get(v); if (ref !== undefined) return { $r: ref };
    const id = n++; seen.set(v, id);
    if (ArrayBuffer.isView(v)) return { $i: id, $t: v.constructor.name, d: b64(v) };
    if (v instanceof Map) return { $i: id, $m: [...v].map(([k, x]) => [enc(k), enc(x)]) };
    if (v instanceof Set) return { $i: id, $s: [...v].map(enc) };
    if (Array.isArray(v)) return { $i: id, $a: v.map(enc) };
    const o: any = { $i: id, $o: {} };
    const unit = (v.kind === 'unit' || v.kind === 'bldg') && typeof v.key === 'string';
    for (const k of Object.keys(v)) {
      if (typeof v[k] === 'function') continue;
      if (unit && (k === 'u' || k === 'b')) continue; // shared data definitions: looked up again from the key on load
      o.$o[k] = enc(v[k]);
    }
    return o;
  };
  return JSON.stringify(enc(root));
}

export function decode(text: string): any {
  const objs: any[] = [];
  const dec = (v: any): any => {
    if (v === null || typeof v !== 'object') return v;
    if ('$u' in v) return undefined;
    if ('$n' in v) return Number(v.$n);
    if ('$r' in v) return objs[v.$r];
    if ('$t' in v) { const a = new TYPED[v.$t](unb64(v.d)); objs[v.$i] = a; return a; }
    if ('$m' in v) { const m = new Map(); objs[v.$i] = m; for (const [k, x] of v.$m) m.set(dec(k), dec(x)); return m; }
    if ('$s' in v) { const s = new Set(); objs[v.$i] = s; for (const x of v.$s) s.add(dec(x)); return s; }
    if ('$a' in v) { const a: any[] = []; objs[v.$i] = a; for (const x of v.$a) a.push(dec(x)); return a; }
    const o: any = {}; objs[v.$i] = o;
    for (const k of Object.keys(v.$o)) o[k] = dec(v.$o[k]);
    if (o.key !== undefined) { if (o.kind === 'unit') o.u = UNITS[o.key]; else if (o.kind === 'bldg') o.b = BLDGS[o.key]; }
    return o;
  };
  return dec(JSON.parse(text));
}

/** Everything that changes during a match, as one serialisable object. */
export function capture(g: Game, ais: AI[]) {
  return { v: SAVE_VERSION, game: fields(g, SKIP_GAME), dark: fields(g.dark), watchers: fields(g.watchers), rng: fields(g.rng), ais: ais.map(a => fields(a)) };
}

/** Put a captured state over a freshly built game (same seed and options) and its AIs (same order). */
export function apply(g: Game, ais: AI[], s: any) {
  for (const k of Object.keys(s.game)) {
    const cur = (g as any)[k], val = s.game[k];
    if (ArrayBuffer.isView(cur) && ArrayBuffer.isView(val) && cur.constructor === val.constructor && (cur as any).length === (val as any).length) (cur as any).set(val);
    else (g as any)[k] = val;
  }
  Object.assign(g.dark, s.dark); Object.assign(g.watchers, s.watchers); Object.assign(g.rng, s.rng);
  g.regionCache = {};
  s.ais.forEach((a: any, i: number) => { if (ais[i]) Object.assign(ais[i], a); });
}

// ------------------------------------------------------------------ gzip
async function pipe(data: BlobPart, ts: any): Promise<ArrayBuffer> { return new Response(new Blob([data]).stream().pipeThrough(ts)).arrayBuffer(); }
const hasGzip = typeof CompressionStream !== 'undefined';
async function pack(text: string): Promise<ArrayBuffer> { return hasGzip ? pipe(text, new (CompressionStream as any)('gzip')) : new TextEncoder().encode(text).buffer as ArrayBuffer; }
async function unpack(buf: ArrayBuffer): Promise<string> {
  const u = new Uint8Array(buf);
  if (u[0] === 0x1f && u[1] === 0x8b) return new TextDecoder().decode(await pipe(buf, new (DecompressionStream as any)('gzip')));
  return new TextDecoder().decode(buf);
}

// ------------------------------------------------------------------ IndexedDB
const DB = 'lanternfall', STORE = 'saves';
function db(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: 'slot' });
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
}
const tx = async <T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> => {
  const d = await db();
  return new Promise((res, rej) => { const r = f(d.transaction(STORE, mode).objectStore(STORE)); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
};

export async function writeSave(slot: string, g: Game, ais: AI[], meta: SaveMeta, version: string) {
  const data = await pack(encode(capture(g, ais)));
  await tx('readwrite', s => s.put({ slot, saved: Date.now(), time: g.time, version, meta, data }));
}
export async function listSaves(): Promise<Record<string, SaveInfo>> {
  const all: any[] = await tx('readonly', s => s.getAll());
  const out: Record<string, SaveInfo> = {};
  for (const r of all) out[r.slot] = { slot: r.slot, saved: r.saved, time: r.time, version: r.version, meta: r.meta, bytes: r.data.byteLength };
  return out;
}
export async function readSave(slot: string): Promise<{ info: SaveInfo; state: any } | null> {
  const r: any = await tx('readonly', s => s.get(slot)); if (!r) return null;
  return { info: { slot: r.slot, saved: r.saved, time: r.time, version: r.version, meta: r.meta, bytes: r.data.byteLength }, state: decode(await unpack(r.data)) };
}
export async function deleteSave(slot: string) { await tx('readwrite', s => s.delete(slot)); }
