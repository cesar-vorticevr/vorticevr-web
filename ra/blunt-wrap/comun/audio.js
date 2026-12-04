// Sonido sintetizado (Web Audio, sin archivos): efectos y una música ambiental que va al compás del loop.
// Todo pasa por `master`, que suena y además alimenta `dest` (para que los videos grabados lleven el audio).
// Si se pone una pista (p. ej. de Suno) en cfg.musica, se usa esa en lugar de la sintetizada.
export class Sonido {
  constructor() {
    const AC = window.AudioContext || window.webkitAudioContext;
    this.ac = new AC();
    this.master = this.ac.createGain(); this.master.gain.value = .9;
    this.comp = this.ac.createDynamicsCompressor(); this.comp.threshold.value = -14; this.comp.ratio.value = 4;
    this.master.connect(this.comp); this.comp.connect(this.ac.destination);
    try { this.dest = this.ac.createMediaStreamDestination(); this.comp.connect(this.dest); } catch { this.dest = null; }
    // reverb con respuesta generada
    this.rev = this.ac.createConvolver(); this.rev.buffer = this.impulse(3.2, 2.6);
    this.revGain = this.ac.createGain(); this.revGain.gain.value = .55; this.rev.connect(this.revGain); this.revGain.connect(this.master);
    this.noiseBuf = this.noise(2);
    this.musica = this.ac.createGain(); this.musica.gain.value = .32; this.musica.connect(this.master); this.musica.connect(this.rev);
    this.fx = this.ac.createGain(); this.fx.gain.value = .8; this.fx.connect(this.master); this.fx.connect(this.rev);
    this.muted = false;
  }
  resume() { return this.ac.resume?.(); }
  setMuted(m) { this.muted = m; this.master.gain.setTargetAtTime(m ? 0 : .9, this.ac.currentTime, .05); }
  impulse(sec, decay) {
    const n = this.ac.sampleRate * sec, b = this.ac.createBuffer(2, n, this.ac.sampleRate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, decay); }
    return b;
  }
  noise(sec) {
    const n = this.ac.sampleRate * sec, b = this.ac.createBuffer(1, n, this.ac.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; return b;
  }
  env(g, t, a, peak, d, end = .0001) { g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(end, t + a + d); }
  osc(type, f, t, dur, peak, out = this.fx, a = .01) {
    const o = this.ac.createOscillator(), g = this.ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t);
    this.env(g, t, a, peak, dur); o.connect(g); g.connect(out); o.start(t); o.stop(t + a + dur + .05); return o;
  }
  // ---- efectos ----
  whoosh(dur = 1.2, up = true, vol = .5) {   // ráfaga de aire filtrada que sube o baja
    const t = this.ac.currentTime, s = this.ac.createBufferSource(), f = this.ac.createBiquadFilter(), g = this.ac.createGain();
    s.buffer = this.noiseBuf; s.loop = true; f.type = "bandpass"; f.Q.value = 1.4;
    f.frequency.setValueAtTime(up ? 250 : 3500, t); f.frequency.exponentialRampToValueAtTime(up ? 4000 : 220, t + dur);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + dur * .6); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.fx); s.start(t); s.stop(t + dur + .1);
  }
  boom(vol = 1) {   // golpe grave con cola
    const t = this.ac.currentTime, o = this.ac.createOscillator(), g = this.ac.createGain();
    o.type = "sine"; o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(32, t + .9);
    this.env(g, t, .005, 1.1 * vol, 1.4); o.connect(g); g.connect(this.master); o.start(t); o.stop(t + 1.6);
    const s = this.ac.createBufferSource(), f = this.ac.createBiquadFilter(), gn = this.ac.createGain();
    s.buffer = this.noiseBuf; f.type = "lowpass"; f.frequency.setValueAtTime(3000, t); f.frequency.exponentialRampToValueAtTime(120, t + 1);
    this.env(gn, t, .005, .55 * vol, 1.1); s.connect(f); f.connect(gn); gn.connect(this.fx); s.start(t); s.stop(t + 1.3);
  }
  chime(notes = [76, 83, 88, 91], gap = .07, vol = .22) {   // campanitas mágicas (notas MIDI)
    const t = this.ac.currentTime;
    notes.forEach((n, i) => { const f = 440 * Math.pow(2, (n - 69) / 12); this.osc("sine", f, t + i * gap, 1.6, vol); this.osc("triangle", f * 2, t + i * gap, .6, vol * .35); });
  }
  sparkle(n = 8, vol = .08) {   // lluvia de destellos agudos
    const t = this.ac.currentTime;
    for (let i = 0; i < n; i++) this.osc("sine", 2000 + Math.random() * 3500, t + Math.random() * .5, .25, vol);
  }
  riser(dur = 5, vol = .25) {   // tono que sube y se llena (mientras se rellena el cono)
    const t = this.ac.currentTime, g = this.ac.createGain(), f = this.ac.createBiquadFilter();
    f.type = "lowpass"; f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(5000, t + dur); f.Q.value = 6;
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + dur * .9); g.gain.exponentialRampToValueAtTime(.0001, t + dur + .3);
    for (const d of [-8, 0, 7]) { const o = this.ac.createOscillator(); o.type = "sawtooth"; o.detune.value = d; o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(440, t + dur); o.connect(f); o.start(t); o.stop(t + dur + .4); }
    f.connect(g); g.connect(this.fx);
    const s = this.ac.createBufferSource(), nf = this.ac.createBiquadFilter(), ng = this.ac.createGain();
    s.buffer = this.noiseBuf; s.loop = true; nf.type = "highpass"; nf.frequency.value = 3000;
    ng.gain.setValueAtTime(.0001, t); ng.gain.exponentialRampToValueAtTime(vol * .5, t + dur); ng.gain.exponentialRampToValueAtTime(.0001, t + dur + .3);
    s.connect(nf); nf.connect(ng); ng.connect(this.fx); s.start(t); s.stop(t + dur + .4);
  }
  pop(vol = .2) { const t = this.ac.currentTime, o = this.osc("sine", 500, t, .15, vol); o.frequency.exponentialRampToValueAtTime(1400, t + .08); }
  shutter() { this.whoosh(.18, false, .3); this.pop(.15); }

  // ---- música al compás del loop: 4 acordes por vuelta, arpegio y un pulso ----
  musicaInicio(loop, acordes) {
    this.loop = loop; this.acordes = acordes; this.nextBar = -1; this.lastT = -1;
  }
  // llamar en cada cuadro con t (segundos dentro del loop)
  musicaTick(t) {
    if (!this.acordes || this.muted) { this.lastT = t; return; }
    const bar = this.loop / this.acordes.length, i = Math.floor(t / bar);
    const wrapped = t < this.lastT;
    if (wrapped || i !== this.curBar) { this.curBar = i; this.tocaAcorde(this.acordes[i], bar); }
    this.lastT = t;
  }
  tocaAcorde(notas, dur) {
    const t = this.ac.currentTime + .02;
    for (const n of notas) {   // pad: dos sierras desafinadas por nota, con filtro que respira
      const f = 440 * Math.pow(2, (n - 69) / 12), g = this.ac.createGain(), lp = this.ac.createBiquadFilter();
      lp.type = "lowpass"; lp.frequency.setValueAtTime(500, t); lp.frequency.linearRampToValueAtTime(1600, t + dur * .5); lp.frequency.linearRampToValueAtTime(600, t + dur);
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.09, t + .8); g.gain.setValueAtTime(.09, t + dur - .4); g.gain.exponentialRampToValueAtTime(.0001, t + dur + .6);
      for (const d of [-9, 9]) { const o = this.ac.createOscillator(); o.type = "sawtooth"; o.frequency.value = f; o.detune.value = d; o.connect(lp); o.start(t); o.stop(t + dur + .7); }
      lp.connect(g); g.connect(this.musica);
    }
    const bajo = 440 * Math.pow(2, (notas[0] - 12 - 69) / 12);   // bajo suave
    this.osc("sine", bajo, t, dur, .22, this.musica, .3);
    const steps = Math.round(dur / .25), arp = [...notas, notas[1] + 12, notas[2] + 12];   // arpegio en corcheas
    for (let k = 0; k < steps; k++) {
      const n = arp[(k * 3 + (k >> 2)) % arp.length] + 12, f = 440 * Math.pow(2, (n - 69) / 12);
      this.osc("triangle", f, t + k * .25, .32, k % 4 === 0 ? .07 : .045, this.musica, .005);
    }
  }
}
