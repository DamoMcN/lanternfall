// Generated audio: synth sound effects, generative ambient music and a speech announcer
export class Sound {
  ctx: AudioContext | null = null; master!: GainNode; sfx!: GainNode; music!: GainNode; delay!: DelayNode;
  muted = false; musicOn = true; voiceOn = true; last: Record<string, number> = {}; noiseBuf!: AudioBuffer;
  mood = 'calm'; battle = 0; nextNote = 0; chordIdx = 0; nextChord = 0; drones: OscillatorNode[] = []; droneFilter!: BiquadFilterNode;
  faction = 'L'; timer: any = null;
  init() {
    if (this.ctx) return;
    const AC = (window as any).AudioContext || (window as any).webkitAudioContext; if (!AC) return;
    this.ctx = new AC();
    const c = this.ctx!;
    this.master = c.createGain(); this.master.gain.value = 0.7; this.master.connect(c.destination);
    const comp = c.createDynamicsCompressor(); comp.connect(this.master);
    this.sfx = c.createGain(); this.sfx.gain.value = 0.55; this.sfx.connect(comp);
    this.music = c.createGain(); this.music.gain.value = 0.32; this.music.connect(comp);
    this.delay = c.createDelay(1); this.delay.delayTime.value = 0.42; const fb = c.createGain(); fb.gain.value = 0.38; const dl = c.createBiquadFilter(); dl.type = 'lowpass'; dl.frequency.value = 2200;
    this.delay.connect(dl); dl.connect(fb); fb.connect(this.delay); dl.connect(this.music);
    this.noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = this.noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.startMusic();
  }
  setMuted(m: boolean) { this.muted = m; if (this.master) this.master.gain.value = m ? 0 : 0.7; }
  tone(freq: number, dur: number, type: OscillatorType = 'sine', vol = 0.3, slide = 0, when = 0, dest?: AudioNode, attack = 0.005) {
    const c = this.ctx!; const t = c.currentTime + when;
    const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || this.sfx); o.start(t); o.stop(t + dur + 0.05);
  }
  noise(dur: number, freq: number, vol = 0.3, type: BiquadFilterType = 'lowpass', when = 0, q = 1, slide = 0) {
    const c = this.ctx!; const t = c.currentTime + when;
    const s = c.createBufferSource(); s.buffer = this.noiseBuf; const f = c.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (slide) f.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.sfx); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }
  play(name: string, vol = 1) {
    if (!this.ctx || this.muted) return;
    const now = performance.now(); const gap = name.startsWith('ui') ? 30 : 70;
    if (this.last[name] && now - this.last[name] < gap) return; this.last[name] = now;
    const v = Math.max(0.05, Math.min(1, vol));
    switch (name) {
      case 'ui': this.tone(880, 0.06, 'square', 0.06 * v); break;
      case 'ui_select': this.tone(660, 0.05, 'triangle', 0.12 * v); this.tone(990, 0.06, 'triangle', 0.08 * v, 0, 0.04); break;
      case 'ui_move': this.tone(520, 0.06, 'sine', 0.12 * v, 1.3); break;
      case 'ui_attack': this.tone(300, 0.1, 'sawtooth', 0.08 * v, 0.6); break;
      case 'error': this.tone(180, 0.15, 'square', 0.08, 0.8); this.tone(150, 0.2, 'square', 0.08, 0.8, 0.1); break;
      case 'place': this.noise(0.15, 600, 0.3 * v); this.tone(140, 0.15, 'sine', 0.3 * v, 0.5); break;
      case 'hammer': this.noise(0.05, 2500, 0.12 * v, 'bandpass', 0, 4); this.tone(900 + Math.random() * 200, 0.04, 'square', 0.03 * v); break;
      case 'chop': this.noise(0.06, 1200, 0.1 * v, 'bandpass', 0, 3); break;
      case 'slurp': this.tone(300, 0.12, 'sine', 0.06 * v, 2); break;
      case 'built': this.tone(523, 0.15, 'triangle', 0.15); this.tone(659, 0.15, 'triangle', 0.15, 0, 0.1); this.tone(784, 0.3, 'triangle', 0.15, 0, 0.2); break;
      case 'trained': this.tone(440, 0.1, 'triangle', 0.12); this.tone(660, 0.18, 'triangle', 0.12, 0, 0.08); break;
      case 'hit': this.noise(0.08, 3000, 0.18 * v, 'bandpass', 0, 2); this.tone(200 + Math.random() * 300, 0.05, 'square', 0.04 * v, 0.5); break;
      case 'smash': this.noise(0.25, 400, 0.35 * v); break;
      case 'shot_arrow': case 'shot_bolt': this.noise(0.08, 4000, 0.07 * v, 'highpass'); this.tone(900, 0.05, 'triangle', 0.03 * v, 0.5); break;
      case 'shot_spit': this.tone(200, 0.12, 'sine', 0.1 * v, 2.5); this.noise(0.06, 1500, 0.05 * v, 'bandpass', 0, 3); break;
      case 'shot_shell': case 'shot_skull': this.noise(0.4, 300, 0.4 * v); this.tone(80, 0.3, 'sine', 0.35 * v, 0.5); break;
      case 'shot_flask': this.noise(0.25, 1200, 0.1 * v, 'bandpass', 0, 1); this.tone(300, 0.25, 'triangle', 0.05 * v, 1.8); break;
      case 'shot_bomb': this.tone(800, 0.6, 'sine', 0.05 * v, 0.3); break;
      case 'shot_flame': this.noise(0.3, 900, 0.15 * v, 'bandpass', 0, 1); break;
      case 'shot_firebolt': this.tone(400, 0.2, 'sawtooth', 0.06 * v, 2); this.noise(0.2, 2000, 0.08 * v, 'bandpass'); break;
      case 'shot_voidbolt': this.tone(150, 0.3, 'sawtooth', 0.07 * v, 0.4); break;
      case 'die': this.tone(300, 0.25, 'sawtooth', 0.06 * v, 0.4); break;
      case 'boom': this.noise(0.8, 500, 0.5 * v, 'lowpass', 0, 1, 0.2); this.tone(70, 0.6, 'sine', 0.4 * v, 0.5); break;
      case 'fall': this.tone(600, 0.8, 'sine', 0.08 * v, 0.2); this.noise(0.6, 400, 0.4 * v, 'lowpass', 0.6); break;
      case 'collapse': this.noise(1.6, 300, 0.6 * v, 'lowpass', 0, 1, 0.3); this.tone(50, 1.2, 'sine', 0.4 * v, 0.6); break;
      case 'thunder': this.noise(0.15, 6000, 0.5, 'highpass'); this.noise(2.5, 200, 0.7, 'lowpass', 0.1, 1, 0.4); break;
      case 'flare': this.tone(300, 1.2, 'sawtooth', 0.12, 6); this.noise(1.0, 3000, 0.25, 'bandpass', 0, 0.7); this.tone(1200, 1.5, 'sine', 0.1, 1.5, 0.2); break;
      case 'swallow': this.tone(400, 1.6, 'sawtooth', 0.15, 0.1); this.noise(1.5, 300, 0.3, 'lowpass', 0, 2, 0.3); break;
      case 'firebreak': this.noise(0.7, 5000, 0.18 * v, 'highpass', 0, 1, 0.1); [1047, 1319, 1568].forEach((f, i) => this.tone(f, 0.35, 'sine', 0.07 * v, 0.9, i * 0.06)); break;
      case 'lance': this.noise(0.5, 1500, 0.4, 'bandpass', 0, 0.5); this.tone(110, 0.6, 'sawtooth', 0.2, 0.7); break;
      case 'vortexboom': this.noise(2, 150, 0.8); this.tone(40, 2, 'sine', 0.6, 0.5); break;
      case 'rankup': this.tone(784, 0.1, 'square', 0.06); this.tone(1047, 0.1, 'square', 0.06, 0, 0.08); this.tone(1319, 0.2, 'square', 0.06, 0, 0.16); break;
      case 'creak': this.noise(1.6, 300, 0.25, 'bandpass', 0, 2, 0.2); this.tone(70, 1.6, 'sawtooth', 0.1, 0.4); this.tone(64, 1.6, 'sawtooth', 0.08, 0.5, 0.2); break;
      case 'alarm': this.tone(440, 0.25, 'square', 0.1); this.tone(330, 0.3, 'square', 0.1, 0, 0.25); break;
      case 'horn': this.tone(110, 1.4, 'sawtooth', 0.15, 1, 0, undefined, 0.2); this.tone(165, 1.4, 'sawtooth', 0.1, 1, 0, undefined, 0.2); break;
      case 'relic': [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.3, 'triangle', 0.12, 1, i * 0.08)); break;
      case 'roar': this.noise(2.5, 250, 0.7, 'lowpass', 0, 3, 0.4); this.tone(55, 2.5, 'sawtooth', 0.3, 0.6); this.tone(82, 2.5, 'sawtooth', 0.2, 0.5); break;
      case 'win': [392, 523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.6, 'triangle', 0.15, 1, i * 0.15)); break;
      case 'lose': [392, 349, 311, 262].forEach((f, i) => this.tone(f, 0.8, 'sawtooth', 0.08, 1, i * 0.3)); break;
    }
  }
  // generative music ------------------------------------------------------
  startMusic() {
    const c = this.ctx!;
    this.droneFilter = c.createBiquadFilter(); this.droneFilter.type = 'lowpass'; this.droneFilter.frequency.value = 400; this.droneFilter.Q.value = 3;
    const dg = c.createGain(); dg.gain.value = 0.12; this.droneFilter.connect(dg); dg.connect(this.music);
    for (const det of [-7, 0, 7, 1200]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 55; o.detune.value = det; o.connect(this.droneFilter); o.start(); this.drones.push(o); }
    const lfo = c.createOscillator(); lfo.frequency.value = 0.07; const lg = c.createGain(); lg.gain.value = 220; lfo.connect(lg); lg.connect(this.droneFilter.frequency); lfo.start();
    this.nextNote = c.currentTime + 1; this.nextChord = c.currentTime;
    this.timer = setInterval(() => this.schedule(), 120);
  }
  schedule() {
    const c = this.ctx!; if (!c || !this.musicOn) return;
    const L = this.faction === 'L';
    // chord roots (A minor-ish / D dorian for Lamplighters; Phrygian for Gloam)
    const progs = this.mood === 'eclipse' ? [0, 1, 0, -2] : L ? [0, -4, -2, -5] : [0, 1, -2, 1];
    while (this.nextChord < c.currentTime + 0.3) {
      const root = 55 * Math.pow(2, progs[this.chordIdx++ % progs.length] / 12) * (this.mood === 'eclipse' ? 0.94 : 1);
      for (let k = 0; k < this.drones.length; k++) this.drones[k].frequency.setTargetAtTime(root * (k === 3 ? 1.5 : 1), this.nextChord, 1.5);
      this.nextChord += 8;
    }
    const scale = this.mood === 'eclipse' ? [0, 1, 3, 6, 7, 8, 11] : L ? [0, 2, 3, 5, 7, 9, 10] : [0, 1, 3, 5, 7, 8, 10];
    const spacing = this.battle > 0.5 ? 0.25 : 0.6;
    while (this.nextNote < c.currentTime + 0.4) {
      const t = this.nextNote - c.currentTime;
      if (Math.random() < (this.battle > 0.5 ? 0.55 : 0.35)) {
        const root = 220 * Math.pow(2, (progs[(this.chordIdx - 1) % progs.length]) / 12);
        const n = scale[Math.floor(Math.random() * scale.length)] + (Math.random() < 0.3 ? 12 : 0);
        const f = root * Math.pow(2, n / 12);
        this.pluck(f, Math.max(0, t), this.mood === 'aurora' ? 'sine' : L ? 'triangle' : 'sine');
      }
      if (this.battle > 0.5 && Math.round(this.nextNote / spacing) % 4 === 0) this.drum(Math.max(0, t));
      this.nextNote += spacing;
    }
    this.battle = Math.max(0, this.battle - 0.01);
  }
  pluck(f: number, when: number, type: OscillatorType) {
    const c = this.ctx!; const t = c.currentTime + when; const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.09, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.8);
    o.connect(g); g.connect(this.music); g.connect(this.delay); o.start(t); o.stop(t + 2);
  }
  drum(when: number) {
    const c = this.ctx!; const t = c.currentTime + when; const o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.3);
    g.gain.setValueAtTime(0.4, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4); o.connect(g); g.connect(this.music); o.start(t); o.stop(t + 0.45);
  }
  speak(text: string, faction = this.faction) {
    if (this.muted || !this.voiceOn || !(window as any).speechSynthesis) return;
    try {
      const u = new SpeechSynthesisUtterance(text); u.rate = 0.95; u.pitch = faction === 'L' ? 0.9 : 0.4; u.volume = 0.9;
      speechSynthesis.cancel(); speechSynthesis.speak(u);
    } catch { /* no speech */ }
  }
}
