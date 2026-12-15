/* =========================================================
   闪光宝贝 — audio.js
   Tiny WebAudio synth: no asset files, all sounds generated.
   ========================================================= */
const SFX = (() => {
  let ctx = null;
  let master = null;
  let enabled = true;
  let unlocked = false;

  function ensure() {
    if (!enabled) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try {
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = 0.2;
        master.connect(ctx.destination);
      } catch (e) { return null; }
    }
    if (ctx.state === 'suspended') { ctx.resume().catch(() => {}); }
    return ctx;
  }

  function unlock() {
    if (unlocked) return;
    const c = ensure();
    if (!c) return;
    unlocked = true;
    // silent tick to satisfy autoplay policies
    try {
      const o = c.createOscillator();
      const g = c.createGain();
      g.gain.value = 0.0001;
      o.connect(g).connect(master);
      o.start();
      o.stop(c.currentTime + 0.02);
    } catch (e) {}
  }

  function tone(opt) {
    const c = ensure(); if (!c) return;
    const { freq = 440, to = null, type = 'sine', dur = 0.15, delay = 0, vol = 0.6, attack = 0.006 } = opt;
    const t0 = c.currentTime + delay;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), t0);
    if (to) osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(master);
    osc.start(t0); osc.stop(t0 + dur + 0.06);
  }

  function noise(opt) {
    const c = ensure(); if (!c) return;
    const { dur = 0.2, delay = 0, vol = 0.4, freq = 2400, q = 0.8 } = opt;
    const t0 = c.currentTime + delay;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const flt = c.createBiquadFilter();
    flt.type = 'bandpass'; flt.frequency.value = freq; flt.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(flt); flt.connect(g); g.connect(master);
    src.start(t0);
  }

  const CHORDS = {
    N:   { notes: [523.25],                               type: 'sine',     dur: 0.35 },
    R:   { notes: [523.25, 659.25],                        type: 'triangle', dur: 0.42 },
    SR:  { notes: [523.25, 659.25, 783.99, 1046.5],        type: 'triangle', dur: 0.58 },
    SSR: { notes: [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98, 2093], type: 'sine', dur: 0.9 },
    UR:  { notes: [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98, 2093], type: 'sine', dur: 0.9 },
  };

  const API = {
    unlock,
    setEnabled(v) { enabled = !!v; if (v) ensure(); },
    isEnabled() { return enabled; },
    click() { tone({ freq: 620, to: 880, type: 'triangle', dur: 0.07, vol: 0.4 }); },
    tab() { tone({ freq: 480, to: 680, type: 'sine', dur: 0.08, vol: 0.3 }); },
    flip() { noise({ dur: 0.12, vol: 0.24, freq: 3200, q: 0.6 }); },
    error() { tone({ freq: 220, to: 150, type: 'sawtooth', dur: 0.16, vol: 0.25 }); },
    claim() {
      [659.25, 880, 1318.5].forEach((f, i) => tone({ freq: f, type: 'triangle', dur: 0.18, delay: i * 0.065, vol: 0.42 }));
    },
    starup() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone({ freq: f, type: 'triangle', dur: 0.3, delay: i * 0.06, vol: 0.42 }));
      noise({ dur: 0.5, delay: 0.05, vol: 0.12, freq: 5200, q: 0.4 });
    },
    shake() {
      [0, 0.12, 0.24, 0.35, 0.46, 0.56, 0.65, 0.73].forEach((d, i) => {
        tone({ freq: 240 + i * 38, to: 290 + i * 45, type: 'triangle', dur: 0.09, delay: d, vol: 0.18 + i * 0.025 });
      });
      noise({ dur: 0.85, vol: 0.14, freq: 1400, q: 0.6 });
    },
    strike() {
      noise({ dur: 0.16, vol: 0.36, freq: 1600, q: 0.5 });
      tone({ freq: 210, to: 72, type: 'triangle', dur: 0.16, vol: 0.48 });
      tone({ freq: 880, to: 420, type: 'sine', dur: 0.12, vol: 0.2 });
    },
    heal() {
      [523.25, 659.25, 987.77].forEach((f, i) => tone({ freq: f, type: 'sine', dur: 0.24, delay: i * 0.05, vol: 0.3 }));
    },
    skill() {
      [440, 659.25, 880, 1318.5].forEach((f, i) => tone({ freq: f, type: 'triangle', dur: 0.22, delay: i * 0.045, vol: 0.36 }));
      noise({ dur: 0.25, vol: 0.18, freq: 3800, q: 0.5 });
    },
    open() { noise({ dur: 0.22, vol: 0.2, freq: 1200, q: 0.5 }); tone({ freq: 300, to: 700, type: 'sine', dur: 0.2, vol: 0.3 }); },
    charge(rarity) {
      const base = { N: 220, R: 260, SR: 310, SSR: 380, UR: 400 }[rarity] || 260;
      tone({ freq: base, to: base * 3.2, type: 'sawtooth', dur: 1.0, vol: 0.16 });
      tone({ freq: base * 1.5, to: base * 4.5, type: 'sine', dur: 1.0, vol: 0.18 });
      noise({ dur: 1.0, vol: 0.1, freq: 800, q: 0.4 });
    },
    burst() {
      noise({ dur: 0.45, vol: 0.5, freq: 900, q: 0.3 });
      tone({ freq: 120, to: 50, type: 'sine', dur: 0.45, vol: 0.55 });
    },
    reveal(rarity) {
      const ch = CHORDS[rarity] || CHORDS.R;
      ch.notes.forEach((f, i) => {
        const gap = rarity === 'SSR' ? 0.05 : 0.032;
        tone({ freq: f, type: ch.type, dur: ch.dur, delay: i * gap, vol: 0.4 });
      });
      if (rarity === 'SSR' || rarity === 'SR') {
        tone({ freq: 130.81, type: 'sine', dur: 0.95, vol: 0.26 });
        noise({ dur: 1.0, vol: 0.12, freq: 6000, q: 0.4 });
      }
      if (rarity === 'SSR') {
        [1046.5, 1318.5, 1567.98, 2093].forEach((f, i) =>
          tone({ freq: f, type: 'sine', dur: 0.75, delay: 0.4 + i * 0.065, vol: 0.26 }));
      }
    },
  };
  return API;
})();
