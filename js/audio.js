/* =========================================================
   闪光宝贝 — audio.js
   WebAudio synth: SFX + Dual-mode Adaptive BGM (Lobby / Battle)
   Zero external audio downloads for instant mobile load.
   ========================================================= */
const SFX = (() => {
  let ctx = null;
  let master = null;
  let bgmGain = null;
  let enabled = true;
  let bgmEnabled = true;
  let unlocked = false;
  let bgmMode = 'lobby'; // 'lobby' | 'battle'
  let bgmTimer = null;
  let bgmStep = 0;

  function ensureContext() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try {
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = enabled ? 0.24 : 0;
        master.connect(ctx.destination);

        bgmGain = ctx.createGain();
        bgmGain.gain.value = (bgmEnabled && !document.hidden) ? 0.14 : 0;
        bgmGain.connect(ctx.destination);
      } catch (e) { return null; }
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function ensure() {
    if (!enabled) return null;
    return ensureContext();
  }

  function unlock() {
    const c = ensureContext();
    if (!c) return;
    if (!unlocked) {
      unlocked = true;
      try {
        const o = c.createOscillator();
        const g = c.createGain();
        g.gain.value = 0.0001;
        o.connect(g).connect(c.destination);
        o.start();
        o.stop(c.currentTime + 0.02);
      } catch (e) {}
    }
    if (bgmEnabled && !bgmTimer) startBgmLoop();
  }

  /* ---------------- low-level synth ---------------- */
  function tone(opt) {
    const c = ensure(); if (!c) return;
    const { freq = 440, to = null, type = 'sine', dur = 0.15, delay = 0, vol = 0.5, attack = 0.006, dest = master } = opt;
    const t0 = c.currentTime + delay;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), t0);
    if (to) osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(dest || master);
    osc.start(t0); osc.stop(t0 + dur + 0.06);
  }

  function bgmTone(freq, dur, vol, type = 'sine', cutoff = 1600) {
    if (!bgmEnabled || !ctx || !bgmGain || document.hidden) return;
    const t0 = ctx.currentTime + 0.02;
    const osc = ctx.createOscillator();
    const flt = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(cutoff, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.028);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(flt); flt.connect(g); g.connect(bgmGain);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function noise(opt) {
    const c = ensure(); if (!c) return;
    const { dur = 0.2, delay = 0, vol = 0.4, freq = 2400, q = 0.8, dest = master } = opt;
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
    src.connect(flt); flt.connect(g); g.connect(dest || master);
    src.start(t0);
  }

  /* ---------------- Adaptive BGM Sequencer ---------------- */
  // Lobby: dreamy 76 BPM starlight music-box arpeggio (Fmaj7 -> G6 -> Em7 -> Am9)
  const LOBBY_CHORDS = [
    { bass: 174.61, arp: [349.23, 440.00, 523.25, 659.25, 523.25, 440.00, 659.25, 783.99] },
    { bass: 196.00, arp: [392.00, 493.88, 587.33, 659.25, 587.33, 493.88, 659.25, 783.99] },
    { bass: 164.81, arp: [329.63, 392.00, 493.88, 587.33, 493.88, 392.00, 587.33, 659.25] },
    { bass: 220.00, arp: [440.00, 523.25, 659.25, 783.99, 987.77, 783.99, 659.25, 523.25] },
  ];

  // Battle: energetic 118 BPM RPG pulse (Am -> F -> G -> Em)
  const BATTLE_CHORDS = [
    { bass: 110.00, lead: [440.00, 523.25, 659.25, 523.25, 440.00, 659.25, 880.00, 659.25] },
    { bass: 87.31,  lead: [349.23, 440.00, 523.25, 440.00, 349.23, 523.25, 698.46, 523.25] },
    { bass: 98.00,  lead: [392.00, 493.88, 587.33, 493.88, 392.00, 587.33, 783.99, 587.33] },
    { bass: 82.41,  lead: [329.63, 392.00, 493.88, 659.25, 493.88, 392.00, 587.33, 493.88] },
  ];

  function tickBgm() {
    if (!bgmEnabled || !ctx || !unlocked || document.hidden) return;
    if (ctx.state === 'suspended') return;

    if (bgmMode === 'lobby') {
      const bar = Math.floor(bgmStep / 8) % LOBBY_CHORDS.length;
      const idx = bgmStep % 8;
      const ch = LOBBY_CHORDS[bar];
      if (idx === 0) {
        bgmTone(ch.bass, 1.9, 0.22, 'triangle', 600);
        bgmTone(ch.bass * 2, 1.7, 0.10, 'sine', 900);
      }
      if (idx === 4) {
        bgmTone(ch.bass * 1.5, 1.1, 0.11, 'sine', 850);
      }
      const note = ch.arp[idx];
      bgmTone(note, 0.62, 0.16, 'sine', 2400);
      if (idx === 2 || idx === 6) {
        bgmTone(note * 2, 0.36, 0.05, 'sine', 2800);
      }
    } else {
      const bar = Math.floor(bgmStep / 8) % BATTLE_CHORDS.length;
      const idx = bgmStep % 8;
      const ch = BATTLE_CHORDS[bar];
      // Driving bass pulse on 8ths
      bgmTone(ch.bass * (idx % 2 === 0 ? 1 : 2), 0.22, idx % 2 === 0 ? 0.26 : 0.14, 'sawtooth', 520);
      // Melodic RPG lead
      const leadNote = ch.lead[idx];
      bgmTone(leadNote, 0.24, 0.15, 'triangle', 2200);
      // Soft percussion pulse
      if (idx === 0 || idx === 4) {
        bgmTone(92, 0.14, 0.24, 'sine', 260);
      }
      if (idx === 2 || idx === 6) {
        noise({ dur: 0.06, vol: 0.07, freq: 4200, q: 1.2, dest: bgmGain });
      }
    }
    bgmStep++;
  }

  function startBgmLoop() {
    stopBgmLoop();
    if (!bgmEnabled) return;
    const interval = bgmMode === 'battle' ? 255 : 395;
    tickBgm();
    bgmTimer = setInterval(tickBgm, interval);
  }

  function stopBgmLoop() {
    if (bgmTimer) {
      clearInterval(bgmTimer);
      bgmTimer = null;
    }
  }

  function setBgmMode(mode) {
    const next = mode === 'battle' ? 'battle' : 'lobby';
    if (bgmMode === next && bgmTimer) return;
    bgmMode = next;
    bgmStep = 0;
    if (bgmEnabled && unlocked) startBgmLoop();
  }

  function setBgmEnabled(v) {
    bgmEnabled = !!v;
    if (bgmGain && ctx) {
      bgmGain.gain.setTargetAtTime((bgmEnabled && !document.hidden) ? 0.14 : 0, ctx.currentTime, 0.08);
    }
    if (bgmEnabled) {
      if (unlocked) startBgmLoop();
    } else {
      stopBgmLoop();
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (!ctx || !bgmGain) return;
    if (document.hidden) {
      bgmGain.gain.setTargetAtTime(0, ctx.currentTime, 0.04);
    } else if (bgmEnabled) {
      ctx.resume().catch(() => {});
      bgmGain.gain.setTargetAtTime(0.14, ctx.currentTime, 0.12);
    }
  });

  const CHORDS = {
    R:   { notes: [523.25, 659.25],                        type: 'triangle', dur: 0.30 },
    SR:  { notes: [523.25, 659.25, 783.99, 1046.5],        type: 'triangle', dur: 0.56 },
    SSR: { notes: [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98, 2093], type: 'sine', dur: 0.88 },
  };

  const API = {
    unlock,
    setEnabled(v) {
      enabled = !!v;
      if (master && ctx) master.gain.setTargetAtTime(enabled ? 0.24 : 0, ctx.currentTime, 0.04);
      if (enabled) ensure();
    },
    isEnabled() { return enabled; },
    setBgmEnabled,
    isBgmEnabled() { return bgmEnabled; },
    setBgmMode,
    stopBgm: stopBgmLoop,

    click() { tone({ freq: 620, to: 880, type: 'triangle', dur: 0.065, vol: 0.35 }); },
    tab()   { tone({ freq: 480, to: 680, type: 'sine', dur: 0.075, vol: 0.28 }); },
    swipe() { noise({ dur: 0.09, vol: 0.16, freq: 2200, q: 0.7 }); tone({ freq: 420, to: 590, type: 'sine', dur: 0.08, vol: 0.18 }); },
    cardDeal() {
      noise({ dur: 0.06, vol: 0.16, freq: 2800, q: 0.8 });
      tone({ freq: 520, to: 760, type: 'sine', dur: 0.06, vol: 0.22 });
    },
    jellyLand() {
      tone({ freq: 340, to: 520, type: 'sine', dur: 0.09, vol: 0.18 });
    },
    flip() {
      noise({ dur: 0.10, vol: 0.18, freq: 2900, q: 0.6 });
      tone({ freq: 540, to: 660, type: 'sine', dur: 0.11, vol: 0.16 });
    },
    collectionReveal(type) {
      if (type === 'pet') {
        [523.25, 698.46, 587.33].forEach((freq, i) =>
          tone({ freq, to: freq * 1.09, type: 'sine', dur: 0.24, delay: i * 0.085, vol: 0.24 }));
        return;
      }
      [293.66, 440, 523.25, 659.25, 880].forEach((freq, i) =>
        tone({ freq, type: 'triangle', dur: 0.46, delay: i * 0.068, vol: 0.16 }));
      noise({ dur: 0.36, delay: 0.1, vol: 0.1, freq: 4100, q: 1.1 });
    },
    srBurst() {
      noise({ dur: 0.28, vol: 0.26, freq: 4200, q: 0.45 });
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
        tone({ freq: f, type: 'triangle', dur: 0.42, delay: i * 0.04, vol: 0.34 }));
    },
    ssrBurst() {
      noise({ dur: 0.55, vol: 0.44, freq: 1100, q: 0.32 });
      noise({ dur: 0.9, delay: 0.06, vol: 0.18, freq: 5800, q: 0.4 });
      tone({ freq: 130.81, to: 65.4, type: 'sine', dur: 0.52, vol: 0.52 });
      [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98, 2093].forEach((f, i) =>
        tone({ freq: f, type: 'sine', dur: 0.82, delay: i * 0.048, vol: 0.36 }));
    },
    error() { tone({ freq: 220, to: 150, type: 'sawtooth', dur: 0.15, vol: 0.22 }); },
    claim() {
      [659.25, 880, 1318.5].forEach((f, i) => tone({ freq: f, type: 'triangle', dur: 0.18, delay: i * 0.06, vol: 0.36 }));
    },
    starup() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone({ freq: f, type: 'triangle', dur: 0.28, delay: i * 0.055, vol: 0.38 }));
      noise({ dur: 0.45, delay: 0.05, vol: 0.11, freq: 5200, q: 0.4 });
    },
    awaken() {
      [523.25, 659.25, 987.77, 1318.5, 1567.98].forEach((f, i) =>
        tone({ freq: f, type: 'sine', dur: 0.42, delay: i * 0.065, vol: 0.36 }));
      noise({ dur: 0.6, delay: 0.05, vol: 0.15, freq: 6200, q: 0.4 });
    },
    shake() {
      [0, 0.12, 0.24].forEach((d, i) => {
        tone({ freq: 260 + i * 48, to: 320 + i * 52, type: 'triangle', dur: 0.09, delay: d, vol: 0.18 + i * 0.03 });
      });
    },
    strike() {
      noise({ dur: 0.15, vol: 0.32, freq: 1600, q: 0.5 });
      tone({ freq: 210, to: 72, type: 'triangle', dur: 0.15, vol: 0.42 });
      tone({ freq: 880, to: 420, type: 'sine', dur: 0.11, vol: 0.18 });
    },
    heal() {
      [523.25, 659.25, 987.77].forEach((f, i) => tone({ freq: f, type: 'sine', dur: 0.24, delay: i * 0.05, vol: 0.28 }));
    },
    shield() {
      [440, 587.33, 880].forEach((f, i) => tone({ freq: f, type: 'sine', dur: 0.22, delay: i * 0.04, vol: 0.26 }));
      noise({ dur: 0.14, vol: 0.12, freq: 4800, q: 1.0 });
    },
    skill() {
      [440, 659.25, 880, 1318.5].forEach((f, i) => tone({ freq: f, type: 'triangle', dur: 0.22, delay: i * 0.045, vol: 0.34 }));
      noise({ dur: 0.22, vol: 0.16, freq: 3800, q: 0.5 });
    },
    victory() {
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) =>
        tone({ freq: f, type: 'triangle', dur: 0.34, delay: i * 0.08, vol: 0.38 }));
    },
    defeat() {
      [392.00, 349.23, 311.13, 261.63].forEach((f, i) =>
        tone({ freq: f, type: 'sine', dur: 0.32, delay: i * 0.11, vol: 0.30 }));
    },
    open() { noise({ dur: 0.18, vol: 0.18, freq: 1200, q: 0.5 }); tone({ freq: 320, to: 680, type: 'sine', dur: 0.18, vol: 0.26 }); },
    burst() {
      noise({ dur: 0.36, vol: 0.42, freq: 900, q: 0.3 });
      tone({ freq: 120, to: 50, type: 'sine', dur: 0.36, vol: 0.45 });
    },
    reveal(rarity) {
      const ch = CHORDS[rarity] || CHORDS.R;
      ch.notes.forEach((f, i) => {
        const gap = rarity === 'SSR' ? 0.05 : 0.032;
        tone({ freq: f, type: ch.type, dur: ch.dur, delay: i * gap, vol: rarity === 'R' ? 0.24 : 0.38 });
      });
    },
  };
  return API;
})();
