/* Transparent canvas overlay for the observatory summon sequence. */
const MeteorFlight = (() => {
  const clamp = v => Math.max(0, Math.min(1, v));
  const smooth = v => v * v * (3 - 2 * v);
  const ease = (v, a, b) => smooth(clamp((v - a) / (b - a)));
  const hash = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const TAU = Math.PI * 2;
  const gold = '255,194,95', jade = '74,231,200', ice = '213,255,244';
  const rgba = (c, a) => 'rgba(' + c + ',' + clamp(a) + ')';

  function play(canvas, targets, onLand, options = {}) {
    const ctx = canvas.getContext('2d');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const power = options.rarity === 'SSR' ? 1.35 : options.rarity === 'SR' ? 1.12 : 0.85;
    const duration = 4200;
    let w = 0, h = 0, unit = 0, cx = 0, cy = 0, points = [];
    let frame = 0, elapsed = 0, previous = null, ended = false;
    const landed = new Set();
    let resolveFinished;
    const finished = new Promise(resolve => { resolveFinished = resolve; });

    function measure() {
      w = Math.max(1, window.innerWidth);
      h = Math.max(1, window.innerHeight);
      unit = Math.min(w, h);
      cx = w * 0.5;
      cy = h * 0.45;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      points = targets.map(target => {
        const r = target.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      });
    }

    function cleanup(success) {
      if (ended) return;
      ended = true;
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', measure);
      document.removeEventListener('visibilitychange', visibility);
      canvas.style.opacity = '';
      if (ctx) ctx.clearRect(0, 0, w, h);
      resolveFinished(success);
    }
    function visibility() {
      previous = null;
      cancelAnimationFrame(frame);
      frame = 0;
      if (!document.hidden && !ended) frame = requestAnimationFrame(tick);
    }
    function land(i) {
      if (landed.has(i) || ended) return;
      landed.add(i);
      if (onLand) onLand(i);
    }
    function glow(x, y, radius, color, alpha) {
      if (radius <= 0 || alpha <= 0) return;
      const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
      g.addColorStop(0, rgba(color, alpha));
      g.addColorStop(0.23, rgba(color, alpha * 0.48));
      g.addColorStop(1, rgba(color, 0));
      ctx.fillStyle = g;
      ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    }
    function star(x, y, size, color, alpha) {
      ctx.fillStyle = rgba(color, alpha);
      ctx.beginPath();
      ctx.moveTo(x, y - size);
      ctx.quadraticCurveTo(x + size * 0.10, y - size * 0.10, x + size * 0.72, y);
      ctx.quadraticCurveTo(x + size * 0.10, y + size * 0.10, x, y + size);
      ctx.quadraticCurveTo(x - size * 0.10, y + size * 0.10, x - size * 0.72, y);
      ctx.quadraticCurveTo(x - size * 0.10, y - size * 0.10, x, y - size);
      ctx.fill();
    }

    // Project the engraved circles into a shallow perspective plane.
    function dial(radius, squash, angle, color, alpha, divisions) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, squash);
      ctx.rotate(angle);
      ctx.strokeStyle = rgba(color, alpha);
      ctx.lineWidth = 1;
      for (const r of [radius, radius * 0.94]) {
        ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke();
      }
      for (let i = 0; i < divisions; i++) {
        const a = i * TAU / divisions;
        const major = i % 4 === 0;
        const inner = radius * (major ? 0.82 : 0.89);
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
        ctx.lineTo(Math.cos(a) * radius, Math.sin(a) * radius);
        ctx.stroke();
        if (major) star(Math.cos(a) * radius, Math.sin(a) * radius, 3, color, alpha);
      }
      ctx.restore();
    }

    function orbit(radius, squash, angle, span, color, alpha) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, squash);
      ctx.lineCap = 'round';
      const steps = 32;
      for (let j = 0; j < steps; j++) {
        const p = j / steps;
        ctx.strokeStyle = rgba(color, alpha * p * p);
        ctx.lineWidth = 1 + p * 2;
        ctx.beginPath();
        ctx.arc(0, 0, radius, angle + span * p, angle + span * (j + 1) / steps);
        ctx.stroke();
      }
      const a = angle + span;
      star(Math.cos(a) * radius, Math.sin(a) * radius, 5, ice, alpha);
      ctx.restore();
    }

    function particles(t, charge, burst) {
      for (let i = 0; i < 110; i++) {
        const a = hash(i * 3 + 1) * TAU;
        const depth = hash(i * 3 + 2);
        const start = unit * (0.20 + depth * 0.52);
        const p = (t * 0.55 + hash(i * 3 + 3)) % 1;
        const r = start * (1 - p * charge * 0.82);
        const x = cx + Math.cos(a + t * 0.6) * r;
        const y = cy + Math.sin(a + t * 0.6) * r * 0.72;
        const alpha = Math.sin(p * Math.PI) * (0.25 + depth * 0.6) * (1 - burst * 0.65);
        const color = i % 3 ? jade : gold;
        if (charge > 0.15 && i % 2 === 0) {
          ctx.strokeStyle = rgba(color, alpha * charge);
          ctx.lineWidth = 1 + depth;
          ctx.beginPath(); ctx.moveTo(x, y);
          ctx.lineTo(x + (x - cx) * 0.07 * charge, y + (y - cy) * 0.07 * charge);
          ctx.stroke();
        } else if (i % 7 === 0) {
          star(x, y, 2 + depth * 3, color, alpha);
        } else {
          ctx.fillStyle = rgba(color, alpha);
          ctx.beginPath(); ctx.arc(x, y, 0.6 + depth * 1.2, 0, TAU); ctx.fill();
        }
      }
    }

    function ribbons(t, charge, burst) {
      const strength = charge * (1 - ease(t, 0.61, 0.84));
      if (strength <= 0) return;
      for (let i = 0; i < 3; i++) {
        const color = i === 1 ? jade : gold;
        const angle = t * (i % 2 ? -8 : 7) + i * TAU / 3;
        const radius = unit * (0.22 + i * 0.045 + burst * 0.035);
        const squash = 0.42 + i * 0.075;
        const points = [];
        for (let j = 0; j <= 36; j++) {
          const p = j / 36;
          const a = angle + p * (1.65 + charge * 0.85);
          const r = radius * (0.82 + p * 0.18);
          points.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r * squash]);
        }
        const first = points[0], last = points[points.length - 1];
        const trail = ctx.createLinearGradient(first[0], first[1], last[0], last[1]);
        trail.addColorStop(0, rgba(color, 0));
        trail.addColorStop(0.55, rgba(color, strength * 0.32));
        trail.addColorStop(0.92, rgba(color, strength * 0.9));
        trail.addColorStop(1, rgba(ice, strength));
        ctx.beginPath();
        ctx.moveTo(first[0], first[1]);
        points.slice(1).forEach(p => ctx.lineTo(p[0], p[1]));
        ctx.strokeStyle = trail;
        ctx.lineCap = 'round';
        for (const [width, alpha] of [[12, 0.14], [5, 0.45], [1.7, 1]]) {
          ctx.lineWidth = width * Math.max(0.65, unit / 900);
          ctx.globalAlpha = alpha;
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
        glow(last[0], last[1], unit * 0.025, color, strength * 0.75);
        star(last[0], last[1], unit * 0.008, ice, strength);
      }
    }

    function shockwaves(t) {
      for (let i = 0; i < 2; i++) {
        const p = clamp((t - 0.49 - i * 0.065) / 0.28);
        if (p <= 0 || p >= 1) continue;
        const radius = unit * (0.06 + smooth(p) * 0.64);
        const alpha = (1 - p) * (1 - p);
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(1, 0.52 + i * 0.08);
        ctx.lineWidth = 2 + (1 - p) * 3;
        ctx.strokeStyle = rgba(i ? jade : gold, alpha * 0.9);
        ctx.beginPath(); ctx.arc(0, 0, radius, 0, TAU); ctx.stroke();
        ctx.lineWidth = 1;
        ctx.strokeStyle = rgba(ice, alpha * 0.62);
        ctx.setLineDash([unit * 0.012, unit * 0.009]);
        ctx.lineDashOffset = -t * unit * 0.12;
        ctx.beginPath(); ctx.arc(0, 0, radius * 1.035, 0, TAU); ctx.stroke();
        ctx.restore();
      }
    }

    function lensFlare(burst) {
      if (burst <= 0) return;
      const reach = unit * (0.14 + 0.35 * burst);
      const g = ctx.createLinearGradient(cx - reach, cy, cx + reach, cy);
      g.addColorStop(0, rgba(jade, 0));
      g.addColorStop(0.34, rgba(jade, burst * 0.42));
      g.addColorStop(0.5, rgba(ice, burst));
      g.addColorStop(0.66, rgba(gold, burst * 0.42));
      g.addColorStop(1, rgba(gold, 0));
      ctx.fillStyle = g;
      ctx.fillRect(cx - reach, cy - 1.2, reach * 2, 2.4);
      ctx.globalAlpha = 0.28;
      ctx.fillRect(cx - reach, cy - 5, reach * 2, 10);
      ctx.globalAlpha = 1;
    }

    function column(burst, t) {
      if (burst <= 0) return;
      const radius = unit * (0.018 + burst * 0.035);
      const beam = ctx.createLinearGradient(cx - radius * 3, 0, cx + radius * 3, 0);
      beam.addColorStop(0, rgba(jade, 0));
      beam.addColorStop(0.32, rgba(jade, burst * 0.35));
      beam.addColorStop(0.48, rgba(gold, burst * 0.8));
      beam.addColorStop(0.5, rgba(ice, burst * 0.95));
      beam.addColorStop(0.52, rgba(gold, burst * 0.8));
      beam.addColorStop(0.68, rgba(jade, burst * 0.35));
      beam.addColorStop(1, rgba(jade, 0));
      ctx.fillStyle = beam;
      ctx.fillRect(cx - radius * 3, 0, radius * 6, h);
      for (let i = 0; i < 24; i++) {
        const x = cx + (hash(i + 201) - 0.5) * radius * 4;
        const p = (hash(i + 241) + t * 1.5) % 1;
        const y = h * (1 - p);
        ctx.strokeStyle = rgba(i % 2 ? gold : jade, burst * Math.sin(p * Math.PI) * 0.7);
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + h * 0.06); ctx.stroke();
      }
    }

    const arrival = i => 0.76 + i * 0.19 / Math.max(1, targets.length - 1);
    function flight(i, t) {
      const end = points[i];
      if (t >= arrival(i)) return end;
      const p = ease(t, 0.59, arrival(i));
      const bend = Math.sin(p * Math.PI);
      return {
        x: cx + (end.x - cx) * p + bend * unit * 0.10 * (i % 2 ? 1 : -1),
        y: cy + (end.y - cy) * p - bend * unit * 0.14
      };
    }
    function comet(i, t, alpha = 1) {
      const head = flight(i, t);
      const tail = flight(i, Math.max(0.59, t - 0.07));
      const color = i % 3 ? jade : gold;
      if (Math.abs(head.x - tail.x) + Math.abs(head.y - tail.y) > 0.1) {
        const g = ctx.createLinearGradient(tail.x, tail.y, head.x, head.y);
        g.addColorStop(0, rgba(color, 0));
        g.addColorStop(0.7, rgba(color, 0.65));
        g.addColorStop(1, rgba(ice, 1));
        ctx.strokeStyle = g;
        ctx.lineCap = 'round';
        for (const [line, opacity] of [[15, 0.20], [6, 0.8], [2, 1]]) {
          ctx.globalAlpha = opacity * alpha;
          ctx.lineWidth = line;
          ctx.beginPath(); ctx.moveTo(tail.x, tail.y); ctx.lineTo(head.x, head.y); ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
      glow(head.x, head.y, 24 * power, color, 0.8 * alpha);
      star(head.x, head.y, 9 * power, ice, alpha);
    }
    function impact(i, t) {
      const p = clamp((t - arrival(i)) / 0.045);
      if (p >= 1) return;
      const pt = points[i];
      const a = 1 - p;
      glow(pt.x, pt.y, unit * (0.025 + p * 0.07), gold, a * 0.8);
      ctx.strokeStyle = rgba(jade, a * 0.85);
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, unit * (0.015 + p * 0.065), 0, TAU); ctx.stroke();
    }
    function draw(t) {
      const charge = ease(t, 0, 0.48);
      const burst = ease(t, 0.46, 0.59) * (1 - ease(t, 0.69, 0.88));
      const rings = ease(t, 0, 0.16) * (1 - ease(t, 0.62, 0.88));
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      particles(t, charge, burst);
      if (rings > 0) {
        const r = unit * (0.20 + 0.055 * charge);
        dial(r * 1.36, 0.43, t * 0.38, gold, rings * 0.47, 64);
        dial(r, 0.48, -t * 0.72, jade, rings * 0.75, 48);
        dial(r * 0.69, 0.58, t * 1.3, gold, rings * 0.68, 32);
        orbit(r * 1.15, 0.46, t * 7, 1.8, gold, rings);
        orbit(r * 0.84, 0.52, -t * 8, 2.2, jade, rings);
      }
      ribbons(t, charge, burst);
      shockwaves(t);
      const core = (0.28 + charge * 0.72) * (1 - ease(t, 0.62, 0.85));
      glow(cx, cy, unit * (0.10 + charge * 0.09) * power, jade, core * 0.55);
      glow(cx, cy, unit * (0.035 + charge * 0.065) * power, gold, core);
      star(cx, cy, unit * (0.012 + charge * 0.035 + burst * 0.02) * power, ice, core);
      column(burst * Math.min(1, power), t);
      lensFlare(burst * Math.min(1, power));
      ctx.restore();
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      targets.forEach((_, i) => {
        if (t >= arrival(i)) {
          const firstFrame = !landed.has(i);
          land(i);
          if (!ended) {
            // A slow frame can cross the entire impact window. Always draw
            // the head at the card center on the frame that reveals it.
            const impactTime = firstFrame ? arrival(i) : t;
            const linger = clamp((impactTime - arrival(i)) / 0.035);
            if (linger < 1) comet(i, impactTime, 1 - linger);
            impact(i, impactTime);
          }
        } else if (t >= 0.59) comet(i, t);
      });
      ctx.restore();
    }
    function tick(now) {
      if (ended) return;
      if (document.hidden) { previous = null; frame = 0; return; }
      if (reduced || !ctx || !targets.length) {
        targets.forEach((_, i) => land(i));
        cleanup(!ended);
        return;
      }
      if (previous !== null) elapsed += Math.max(0, now - previous);
      previous = now;
      const t = clamp(elapsed / duration);
      ctx.clearRect(0, 0, w, h);
      draw(t);
      if (ended) return;
      canvas.style.opacity = String(1 - ease(t, 0.985, 1));
      if (t >= 1) frame = requestAnimationFrame(() => cleanup(true));
      else frame = requestAnimationFrame(tick);
    }
    measure();
    window.addEventListener('resize', measure);
    document.addEventListener('visibilitychange', visibility);
    frame = requestAnimationFrame(tick);
    return { finished, cancel() { cleanup(false); } };
  }
  return { play };
})();
