// Sonido sintetizado (Web Audio, sin archivos), estilo urbano: un beat trap / lo-fi en medio tiempo que va al
// compás del loop (bombo, clap, hi-hats con redobles, 808 limpio, piano eléctrico oscuro)
// y efectos graves: encendedor, humo, golpes de 808, scratch y subidas en reversa. Nada de campanitas agudas.
// Todo pasa por `master`, que suena y además alimenta `dest` (para que los videos grabados lleven el audio).
const hz = n => 440 * Math.pow(2, (n - 69) / 12);

export class Sonido {
  constructor() {
    const AC = window.AudioContext || window.webkitAudioContext;
    this.ac = new AC();
    this.master = this.ac.createGain(); this.master.gain.value = .9;
    this.comp = this.ac.createDynamicsCompressor(); this.comp.threshold.value = -12; this.comp.ratio.value = 5; this.comp.attack.value = .004; this.comp.release.value = .18;
    this.master.connect(this.comp); this.comp.connect(this.ac.destination);
    try { this.dest = this.ac.createMediaStreamDestination(); this.comp.connect(this.dest); } catch { this.dest = null; }
    this.rev = this.ac.createConvolver(); this.rev.buffer = this.impulse(2.2, 3);
    this.revGain = this.ac.createGain(); this.revGain.gain.value = .35; this.rev.connect(this.revGain); this.revGain.connect(this.master);
    this.noiseBuf = this.noise(2);
    // música: todo pasa por un filtro (se cierra en la intro y el final, como un beat que "entra")
    this.musica = this.ac.createGain(); this.musica.gain.value = .55;
    this.mfilt = this.ac.createBiquadFilter(); this.mfilt.type = "lowpass"; this.mfilt.frequency.value = 900; this.mfilt.Q.value = .8;
    this.musica.connect(this.mfilt); this.mfilt.connect(this.master);
    this.keysBus = this.ac.createGain(); this.keysBus.gain.value = 1; this.keysBus.connect(this.musica); this.keysBus.connect(this.rev);
    this.fx = this.ac.createGain(); this.fx.gain.value = .85; this.fx.connect(this.master); this.fx.connect(this.rev);
    this.sat = this.ac.createWaveShaper(); this.sat.curve = this.curva(1.4); this.sat.oversample = "2x";   // satura el 808 para que se oiga en bocinas de celular
    this.satOut = this.ac.createGain(); this.satOut.gain.value = .85; this.sat.connect(this.satOut); this.satOut.connect(this.musica);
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
  curva(k) { const n = 1024, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; c[i] = Math.tanh(k * x) / Math.tanh(k); } return c; }
  env(g, t, a, peak, d, end = .0001) { g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(end, t + a + d); }
  osc(type, f, t, dur, peak, out = this.fx, a = .01) {
    const o = this.ac.createOscillator(), g = this.ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t);
    this.env(g, t, a, peak, dur); o.connect(g); g.connect(out); o.start(t); o.stop(t + a + dur + .05); return o;
  }
  ruido(t, dur, { tipo = "bandpass", f = 1000, f2 = null, q = 1, vol = .3, a = .005, out = this.fx } = {}) {
    const s = this.ac.createBufferSource(), fl = this.ac.createBiquadFilter(), g = this.ac.createGain();
    s.buffer = this.noiseBuf; s.loop = true; s.loopStart = Math.random(); fl.type = tipo; fl.Q.value = q;
    fl.frequency.setValueAtTime(f, t); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur);
    this.env(g, t, a, vol, dur); s.connect(fl); fl.connect(g); g.connect(out); s.start(t, Math.random()); s.stop(t + a + dur + .05);
    return { s, fl, g };
  }

  // ---- efectos (graves, con aire) ----
  encendedor(vol = .5) {   // clic de la piedra, chispa y la flama que prende
    const t = this.ac.currentTime;
    this.ruido(t, .012, { tipo: "highpass", f: 2500, vol: vol * .9, a: .001 });
    this.ruido(t + .02, .09, { tipo: "bandpass", f: 2200, q: 2, vol: vol * .35, a: .002 });
    this.ruido(t + .08, .9, { tipo: "lowpass", f: 300, f2: 1400, q: 2, vol: vol * .7, a: .18 });
  }
  humo(dur = 1.2, vol = .45, sube = false) {   // exhalación: aire grave que se abre o se cierra
    const t = this.ac.currentTime;
    this.ruido(t, dur, { tipo: "bandpass", f: sube ? 350 : 1300, f2: sube ? 1300 : 300, q: .7, vol, a: dur * .35 });
  }
  whoosh(dur = 1.2, up = true, vol = .5) { this.humo(dur, vol, up); }
  drop808(vol = 1, nota = 29) {   // golpe de 808 que cae, con bombo y cola
    const t = this.ac.currentTime + .005;
    this.bombo(t, vol * .9, this.fx);
    const o = this.ac.createOscillator(), g = this.ac.createGain(); o.type = "sine";
    o.frequency.setValueAtTime(hz(nota + 12), t); o.frequency.exponentialRampToValueAtTime(hz(nota), t + .25); o.frequency.exponentialRampToValueAtTime(hz(nota) * .8, t + 1.6);
    this.env(g, t, .005, vol * .9, 1.7); o.connect(g); g.connect(this.sat); o.start(t); o.stop(t + 1.8);
    this.ruido(t, 1.2, { tipo: "lowpass", f: 1800, f2: 90, vol: vol * .3 });
  }
  boom(vol = 1) { this.drop808(vol); }
  stab(notas = [48, 55, 58, 63], vol = .5) { this.teclado(notas, this.ac.currentTime + .01, 1.6, vol); }
  scratch(vol = .45) {   // rayón de vinil: ruido con el filtro que va y viene rápido
    const t = this.ac.currentTime, { fl, g } = this.ruido(t, .55, { tipo: "bandpass", f: 500, q: 4, vol, a: .01 });
    const pts = [500, 1900, 600, 2300, 450, 1600, 350];
    pts.forEach((f, i) => fl.frequency.linearRampToValueAtTime(f, t + .02 + i * .075));
    for (let i = 0; i < 6; i++) { g.gain.setValueAtTime(vol, t + i * .085); g.gain.setValueAtTime(vol * .15, t + i * .085 + .06); }
  }
  riser(dur = 5, vol = .25) {   // platillo en reversa y un grave que sube, se corta seco
    const t = this.ac.currentTime;
    const s = this.ac.createBufferSource(), f = this.ac.createBiquadFilter(), g = this.ac.createGain();
    s.buffer = this.noiseBuf; s.loop = true; f.type = "lowpass"; f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(4500, t + dur);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + dur); g.gain.setValueAtTime(.0001, t + dur + .02);
    s.connect(f); f.connect(g); g.connect(this.fx); s.start(t); s.stop(t + dur + .05);
    const o = this.ac.createOscillator(), lp = this.ac.createBiquadFilter(), og = this.ac.createGain(); o.type = "sawtooth";
    o.frequency.setValueAtTime(hz(29), t); o.frequency.exponentialRampToValueAtTime(hz(41), t + dur);
    lp.type = "lowpass"; lp.frequency.setValueAtTime(150, t); lp.frequency.exponentialRampToValueAtTime(900, t + dur);
    og.gain.setValueAtTime(.0001, t); og.gain.exponentialRampToValueAtTime(vol * .8, t + dur); og.gain.setValueAtTime(.0001, t + dur + .02);
    o.connect(lp); lp.connect(og); og.connect(this.fx); o.start(t); o.stop(t + dur + .05);
  }
  chime() {} sparkle() {}   // ya no se usan (eran agudos)
  pop(vol = .2) { const t = this.ac.currentTime, o = this.osc("sine", 180, t, .12, vol); o.frequency.exponentialRampToValueAtTime(420, t + .06); }
  shutter() { this.ruido(this.ac.currentTime, .05, { tipo: "bandpass", f: 1500, q: 1, vol: .35, a: .001 }); this.pop(.12); }

  // ---- batería e instrumentos (se programan con tiempo exacto) ----
  bombo(t, vol = .9, out = this.musica) {
    const o = this.ac.createOscillator(), g = this.ac.createGain(); o.type = "sine";
    o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(48, t + .12);
    this.env(g, t, .002, vol, .32); o.connect(g); g.connect(out); o.start(t); o.stop(t + .4);
    this.ruido(t, .015, { tipo: "highpass", f: 1500, vol: vol * .25, a: .001, out });
  }
  clap(t, vol = .5) {
    for (let i = 0; i < 3; i++) this.ruido(t + i * .011, .025, { tipo: "bandpass", f: 1300, q: 1.2, vol: vol * .7, a: .001, out: this.musica });
    const r = this.ruido(t + .03, .22, { tipo: "bandpass", f: 1150, q: 1, vol, a: .002, out: this.musica }); r.g.connect(this.rev);
    this.ruido(t, .09, { tipo: "lowpass", f: 400, vol: vol * .5, a: .002, out: this.musica });   // cuerpo de tarola
  }
  hat(t, vol = .09, abierto = false) {
    this.ruido(t, abierto ? .22 : .035, { tipo: "highpass", f: 7200, q: .5, vol, a: .001, out: this.musica });
  }
  b808(t, nota, dur, vol = .8, glide = null) {
    const o = this.ac.createOscillator(), g = this.ac.createGain(); o.type = "sine";
    o.frequency.setValueAtTime(hz(nota), t); if (glide != null) { o.frequency.setValueAtTime(hz(glide), t + dur * .55); o.frequency.exponentialRampToValueAtTime(hz(nota), t + dur * .8); }
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .006); g.gain.setTargetAtTime(vol * .55, t + .05, .25); g.gain.setTargetAtTime(.0001, t + dur, .06);
    o.connect(g); g.connect(this.sat); o.start(t); o.stop(t + dur + .4);
  }
  teclado(notas, t, dur, vol = .5) {   // piano eléctrico: seno con modulación FM suave, trémolo y filtro tibio
    const out = this.ac.createGain(), lp = this.ac.createBiquadFilter(), trem = this.ac.createOscillator(), tg = this.ac.createGain();
    lp.type = "lowpass"; lp.frequency.value = 1500; out.gain.value = 1;
    trem.frequency.value = 4.2; tg.gain.value = .18; trem.connect(tg); tg.connect(out.gain); trem.start(t); trem.stop(t + dur + .6);
    for (const n of notas) {
      const f = hz(n), c = this.ac.createOscillator(), m = this.ac.createOscillator(), mg = this.ac.createGain(), g = this.ac.createGain();
      c.type = "sine"; c.frequency.value = f; c.detune.value = (Math.random() - .5) * 10;
      m.type = "sine"; m.frequency.value = f * 2; mg.gain.setValueAtTime(f * 1.2, t); mg.gain.exponentialRampToValueAtTime(f * .08, t + .5);
      m.connect(mg); mg.connect(c.frequency);
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol * .14, t + .01); g.gain.exponentialRampToValueAtTime(vol * .05, t + .6); g.gain.exponentialRampToValueAtTime(.0001, t + dur + .5);
      c.connect(g); g.connect(lp); c.start(t); m.start(t); c.stop(t + dur + .55); m.stop(t + dur + .55);
    }
    lp.connect(out); out.connect(this.keysBus);
  }
  vinil() {   // crujido de vinil en loop
    if (this.crackle) return;
    const n = this.ac.sampleRate * 3, b = this.ac.createBuffer(1, n, this.ac.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) { d[i] = (Math.random() * 2 - 1) * .015; if (Math.random() < .0006) { const a = (Math.random() * .6 + .2) * (Math.random() < .5 ? -1 : 1); for (let k = 0; k < 30 && i + k < n; k++) d[i + k] += a * Math.exp(-k / 5); } }
    const s = this.ac.createBufferSource(), f = this.ac.createBiquadFilter(), g = this.ac.createGain();
    s.buffer = b; s.loop = true; f.type = "bandpass"; f.frequency.value = 2500; f.Q.value = .5; g.gain.value = .35;
    s.connect(f); f.connect(g); g.connect(this.master); s.start(); this.crackle = s;
  }

  // ---- el beat: 120 BPM en medio tiempo, 8 compases por vuelta de 16 s; un acorde cada 2 compases ----
  musicaInicio(loop, acordes) {
    this.loop = loop; this.acordes = acordes; this.paso = loop / 128; this.next = 0; this.lastT = -1;
    // sin crujido de vinil: César lo oía como ruido de fondo (vinil() sigue disponible)
  }
  musicaTick(t) {
    if (!this.acordes) return;
    if (t < this.lastT) this.next = this.next >= 128 ? this.next - 128 : 0;   // dio la vuelta o empezó de nuevo
    this.lastT = t;
    const now = this.ac.currentTime;
    while (this.next * this.paso < t + .15) {
      const st = this.next * this.paso, cuando = now + (st - t);
      if (st >= t - .03 && !this.muted) this.tocaPaso(this.next % 128, cuando);
      this.next++;
      if (this.next > 140) break;
    }
  }
  tocaPaso(s, t) {
    const bar = s >> 4, k = s & 15, P = this.paso;
    const acorde = this.acordes[Math.min(this.acordes.length - 1, Math.floor(s / (128 / this.acordes.length)))];
    const raiz = acorde[0] - 12;
    // filtro de la mezcla: intro cerrada, abre con el beat, se cierra al final
    if (s === 0) this.mfilt.frequency.setTargetAtTime(700, t, .05);
    if (s === 16) this.mfilt.frequency.setTargetAtTime(9000, t, .4);
    if (s === 112) this.mfilt.frequency.setTargetAtTime(1200, t, 1.2);
    // teclado: acorde al inicio de cada cambio y un toque a media vuelta
    if (s % 32 === 0) this.teclado(acorde, t, P * 14, .55);
    if (s % 32 === 20) this.teclado(acorde.slice(1), t, P * 10, .35);
    if (bar === 0) return;   // intro: solo teclado y vinil
    const pausa = s >= 76 && s < 80;   // silencio antes del drop (10 s)
    if (pausa) return;
    const lleno = bar >= 5 && bar <= 6;   // después del drop
    // bombo y 808
    const kicks = lleno ? [0, 3, 10, 11] : bar === 7 ? [0] : [0, 10];
    if (kicks.includes(k)) {
      this.bombo(t, .85);
      const dur = (k === 0 ? (lleno ? 3 : 10) : k === 3 ? 6 : k === 10 ? (lleno ? 1 : 6) : 5) * P;
      this.b808(t, raiz + (k === 11 ? 7 : 0), dur, .8, bar % 2 && k === 0 && !lleno ? raiz + 12 : null);
    }
    // clap en el tiempo 3 (medio tiempo); doble al final de algunos compases
    if (k === 8 || (lleno && k === 15 && bar === 6)) this.clap(t, .5);
    // hi-hats: corcheas, semicorcheas en el relleno, redobles al final de cada compás
    const redoble = (bar >= 2 && bar <= 4 && k >= 12) || (lleno && k >= 14);
    if (redoble) { const n = bar === 4 ? 4 : 3; for (let i = 0; i < n; i++) this.hat(t + i * P / n, .07 + i * .01); }
    else if (bar >= 2 || k % 2 === 0) this.hat(t, k % 4 === 0 ? .1 : .065);
    if (k === 14 && bar % 2 === 1 && !redoble) this.hat(t, .06, true);
  }
}
