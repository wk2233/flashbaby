/* The summon cutscene follows the guide, then the meteors, into the result gallery. */
const MeteorFlight = (() => {
  const images = {};
  for (const name of ['sky', 'guide', 'closeup']) {
    const image = new Image();
    image.src = 'assets/summon/' + name + '.webp';
    images[name] = image;
  }

  const clamp = value => Math.max(0, Math.min(1, value));
  const smooth = value => value * value * (3 - 2 * value);
  const ease = (value, start, end) => smooth(clamp((value - start) / (end - start)));
  const hash = value => {
    const n = Math.sin(value * 127.1 + 311.7) * 43758.5453;
    return n - Math.floor(n);
  };
  const ready = image => image && image.complete && image.naturalWidth > 0;

  function play(canvas, targets, onLand) {
    const ctx = canvas.getContext('2d');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const duration = 5000;
    let width = 0, height = 0, points = [], frame = 0, elapsed = 0;
    let previous = null, ended = false;
    const landed = new Set();
    let resolveFinished;
    const finished = new Promise(resolve => { resolveFinished = resolve; });

    function measure() {
      width = window.innerWidth;
      height = window.innerHeight;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      if (ctx) ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      points = targets.map(target => {
        const rect = target.getBoundingClientRect();
        return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
      });
    }

    function cleanup(success) {
      if (ended) return;
      ended = true;
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', measure);
      document.removeEventListener('visibilitychange', visibility);
      canvas.style.opacity = '';
      if (ctx) ctx.clearRect(0, 0, width, height);
      resolveFinished(success);
    }

    function visibility() { previous = null; }

    // Draw a full-bleed image with a movable focal point and a little overscan.
    function cover(image, zoom, focusX, focusY, panX = 0, panY = 0) {
      if (!ready(image)) return false;
      const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight) * zoom;
      const w = image.naturalWidth * scale;
      const h = image.naturalHeight * scale;
      const x = Math.max(width - w, Math.min(0, width * 0.5 - w * focusX + panX));
      const y = Math.max(height - h, Math.min(0, height * 0.5 - h * focusY + panY));
      ctx.drawImage(image, x, y, w, h);
      return true;
    }

    function sky(t) {
      const travel = ease(t, 0.34, 0.72);
      const zoom = 1.07 + (1 - ease(t, 0.08, 0.36)) * 0.15 + Math.sin(travel * Math.PI) * 0.27;
      ctx.fillStyle = '#123ba0';
      ctx.fillRect(0, 0, width, height);
      cover(images.sky, zoom, 0.5, 0.5, width * (0.12 - travel * 0.24), height * (travel - 0.5) * 0.075);
    }

    function guide(t) {
      const opacity = ease(t, 0.15, 0.21) * (1 - ease(t, 0.43, 0.54));
      if (!ready(images.guide) || opacity <= 0) return;
      const pull = ease(t, 0.17, 0.40);
      const wide = width < height ? width * 2.15 : Math.min(width * 1.1, height * 1.65);
      const w = wide * (1.25 - 0.25 * pull);
      const h = w * images.guide.naturalHeight / images.guide.naturalWidth;
      const x = width * (0.72 + 0.025 * Math.sin(t * 9)) - w * 0.56;
      const y = height * (0.52 + 0.018 * Math.sin(t * 11)) - h * 0.44;
      ctx.save();
      ctx.globalAlpha = opacity;
      ctx.translate(x + w / 2, y + h / 2);
      ctx.rotate(Math.sin(t * 8) * 0.018);
      ctx.drawImage(images.guide, -w / 2, -h / 2, w, h);
      ctx.restore();
    }

    function closeup(t) {
      const opacity = 1 - ease(t, 0.15, 0.21);
      if (!ready(images.closeup) || opacity <= 0) return;
      ctx.save();
      ctx.globalAlpha = opacity;
      cover(images.closeup, 1.015 + 0.08 * ease(t, 0, 0.22), 0.60, 0.42,
        width * 0.025 * ease(t, 0, 0.2), 0);
      ctx.restore();
    }

    function shotLight(t) {
      const pulse = Math.sin(clamp((t - 0.13) / 0.10) * Math.PI) * 0.32;
      if (pulse <= 0) return;
      const light = ctx.createRadialGradient(width * 0.62, height * 0.35, 0,
        width * 0.62, height * 0.35, Math.max(width, height) * 0.8);
      light.addColorStop(0, 'rgba(240,252,255,' + pulse + ')');
      light.addColorStop(1, 'rgba(204,232,255,0)');
      ctx.fillStyle = light;
      ctx.fillRect(0, 0, width, height);
    }

    function spark(x, y, size, alpha) {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#effbff';
      ctx.beginPath();
      ctx.moveTo(x, y - size);
      ctx.quadraticCurveTo(x + size * 0.08, y - size * 0.08, x + size * 0.68, y);
      ctx.quadraticCurveTo(x + size * 0.08, y + size * 0.08, x, y + size);
      ctx.quadraticCurveTo(x - size * 0.08, y + size * 0.08, x - size * 0.68, y);
      ctx.quadraticCurveTo(x - size * 0.08, y - size * 0.08, x, y - size);
      ctx.fill();
      ctx.restore();
    }

    function dust(t) {
      const travel = ease(t, 0.34, 0.75);
      const speed = Math.sin(travel * Math.PI);
      ctx.save();
      for (let i = 0; i < 75; i++) {
        const depth = 0.25 + hash(i + 11) * 0.75;
        const x = ((hash(i * 3 + 1) * width - travel * width * 2.6 * depth) % width + width) % width;
        const y = ((hash(i * 3 + 2) * height + travel * height * 0.36 * depth) % height + height) % height;
        const alpha = (0.22 + depth * 0.52) * (0.74 + 0.26 * Math.sin(t * 19 + i));
        if (speed > 0.12) {
          ctx.strokeStyle = 'rgba(199,231,255,' + alpha * speed + ')';
          ctx.lineWidth = 0.6 + depth;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x - (3 + speed * 34) * depth, y + (2 + speed * 12) * depth);
          ctx.stroke();
        } else if (i % 5 === 0) {
          spark(x, y, 2 + depth * 3, alpha);
        } else {
          ctx.fillStyle = 'rgba(218,240,255,' + alpha + ')';
          ctx.beginPath();
          ctx.arc(x, y, depth * 1.3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // The leader stays near the camera while the formation moves through the sky.
    function formation(index, t) {
      const p = clamp((t - 0.34) / 0.36);
      const s = smooth(p);
      const size = Math.min(width, height) * 0.063;
      const rank = Math.floor((index + 1) / 2);
      const wing = index % 2 ? -1 : 1;
      return {
        x: width * (0.39 + 0.21 * s) - rank * size * 0.88,
        y: height * (0.57 - 0.14 * s) + rank * size * (0.30 + wing * 0.68)
          + Math.sin(p * 5 + index) * size * 0.08
      };
    }

    const arrival = index => 0.85 + index * (0.10 / Math.max(1, targets.length - 1));
    function route(index, t) {
      if (t <= 0.70) return formation(index, t);
      const start = formation(index, 0.70);
      const end = points[index];
      const p = ease(t, 0.70, arrival(index));
      const bend = Math.sin(p * Math.PI) * Math.min(width, height) * 0.14;
      return {
        x: start.x + (end.x - start.x) * p + bend * (index % 2 ? 1 : -1),
        y: start.y + (end.y - start.y) * p - bend
      };
    }

    function meteor(index, t) {
      const head = route(index, t);
      const tail = route(index, Math.max(0.34, t - 0.065));
      const length = Math.min(width, height) * (index ? 0.12 : 0.20);
      const fade = 1 - ease(t, 0.70, 0.80);
      const tx = tail.x - length * fade;
      const ty = tail.y + length * 0.42 * fade;
      if (Math.abs(head.x - tx) + Math.abs(head.y - ty) < 0.1) return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const trail = ctx.createLinearGradient(tx, ty, head.x, head.y);
      trail.addColorStop(0, 'rgba(91,139,255,0)');
      trail.addColorStop(0.54, 'rgba(74,160,255,.36)');
      trail.addColorStop(0.86, 'rgba(145,221,255,.82)');
      trail.addColorStop(1, '#fff');
      ctx.strokeStyle = trail;
      ctx.lineCap = 'round';
      for (const line of [index ? 13 : 21, index ? 5 : 8, 2]) {
        ctx.globalAlpha = line > 10 ? 0.25 : 0.92;
        ctx.lineWidth = line;
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.quadraticCurveTo((tx + head.x) / 2, (ty + head.y) / 2 + 5, head.x, head.y);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      const radius = index ? 11 : 18;
      const glow = ctx.createRadialGradient(head.x, head.y, 0, head.x, head.y, radius);
      glow.addColorStop(0, '#fff');
      glow.addColorStop(0.2, 'rgba(200,246,255,.95)');
      glow.addColorStop(1, 'rgba(80,157,255,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(head.x - radius, head.y - radius, radius * 2, radius * 2);
      spark(head.x, head.y, index ? 8 : 13, 1);
      ctx.restore();
    }

    function tick(now) {
      if (ended) return;
      if (document.hidden) { previous = null; frame = requestAnimationFrame(tick); return; }
      if (previous !== null) elapsed += Math.max(0, now - previous);
      previous = now;
      const t = clamp(elapsed / duration);
      if (reduced || !ctx || targets.length === 0) {
        targets.forEach((_, index) => { if (onLand) onLand(index); });
        cleanup(true);
        return;
      }

      ctx.clearRect(0, 0, width, height);
      sky(t);
      guide(t);
      closeup(t);
      shotLight(t);
      dust(t);
      const appear = ease(t, 0.33, 0.43);
      if (appear > 0) {
        ctx.save();
        ctx.globalAlpha = appear;
        targets.forEach((_, index) => {
          if (t >= arrival(index)) {
            if (!landed.has(index)) {
              landed.add(index);
              if (onLand) onLand(index);
            }
          } else {
            meteor(index, t);
          }
        });
        ctx.restore();
      }
      if (ended) return;
      canvas.style.opacity = String(1 - ease(t, 0.80, 0.975));
      if (t >= 1) cleanup(true);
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
