// Prévia ao vivo: desenha as cenas com os mesmos efeitos do render final (core/render.py).
(function () {
  const ASPECTS = { '16:9': [16, 9], '9:16': [9, 16], '1:1': [1, 1], '4:5': [4, 5] };
  const ease = p => p * p * (3 - 2 * p);
  const easeOut = p => 1 - Math.pow(1 - p, 3);

  function outSize(aspect, height) {
    const [a, b] = ASPECTS[aspect] || [16, 9];
    let w, h;
    if (a >= b) { h = height; w = Math.round(h * a / b); } else { w = height; h = Math.round(w * b / a); }
    return [w - w % 2, h - h % 2];
  }

  function wrap(ctx, text, maxW) {
    const words = text.trim().split(/\s+/); const lines = []; let cur = '';
    for (const w of words) {
      const t = cur ? cur + ' ' + w : w;
      if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t;
    }
    if (cur) lines.push(cur);
    return lines.slice(0, 4);
  }

  class SceneRenderer {
    constructor(img, W, H, effect, o) {
      this.img = img; this.W = W; this.H = H; this.effect = effect || 'none'; this.o = o || {};
      const margin = 0.06;
      this.margin = margin;
      this.maxW = W * (1 - 2 * margin); this.maxH = H * (1 - 2 * margin);
      if (this.o.captions && (this.o.caption_pos || 'bottom') === 'bottom') this.maxH -= H * 0.12;
      const pw = img.naturalWidth || img.width, ph = img.naturalHeight || img.height;
      this.pw = pw; this.ph = ph;
      const fit = Math.min(this.maxW / pw, this.maxH / ph);
      this.mode = 'fit';
      if (pw * fit < 0.5 * this.maxW && ph > pw * 1.6) {
        this.mode = 'vwin';
        const s = Math.min(this.maxW * 0.8, this.maxH * 0.9) / pw;
        this.bw = pw * s; this.bh = Math.min(this.maxH, ph * s);
      } else if (ph * fit < 0.5 * this.maxH && pw > ph * 2.2) {
        this.mode = 'hwin';
        const s = this.maxH / ph;
        this.bw = Math.min(this.maxW, pw * s); this.bh = ph * s;
      } else { this.bw = pw * fit; this.bh = ph * fit; }
      this.bw = Math.max(2, Math.round(this.bw)); this.bh = Math.max(2, Math.round(this.bh));
      this.ox = Math.floor((W - this.bw) / 2);
      this.oy = Math.round((this.maxH - this.bh) / 2 + H * margin);
      this.bg = this._background();
    }

    _background() {
      const { W, H, img, o } = this;
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const g = c.getContext('2d');
      g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
      if ((o.background || 'blur') === 'black') return c;
      const s = Math.max(W / this.pw, H / this.ph);
      const cw = W / s, ch = H / s;
      const q = document.createElement('canvas'); q.width = Math.max(2, W >> 2); q.height = Math.max(2, H >> 2);
      const qg = q.getContext('2d');
      qg.filter = `blur(${Math.max(1, (o.blur || 40) / 4)}px)`;
      qg.drawImage(img, (this.pw - cw) / 2, (this.ph - ch) / 2, cw, ch, -8, -8, q.width + 16, q.height + 16);
      qg.filter = 'none';
      qg.fillStyle = `rgba(0,0,0,${o.darken ?? 0.35})`; qg.fillRect(0, 0, q.width, q.height);
      g.imageSmoothingQuality = 'high';
      g.drawImage(q, 0, 0, W, H);
      return c;
    }

    _crop(p) {
      const { pw, ph, effect: e } = this;
      if (this.mode === 'vwin') {
        const chh = pw * this.bh / this.bw; let t = ease(p); if (e === 'pan_up') t = 1 - t;
        const y = (ph - chh) * t; return [0, y, pw, chh];
      }
      if (this.mode === 'hwin') {
        const cww = ph * this.bw / this.bh; let t = ease(p); if (e === 'pan_rl') t = 1 - t;
        const x = (pw - cww) * t; return [x, 0, cww, ph];
      }
      let z = 1, cx = 0.5, cy = 0.5;
      if (e === 'push_in') z = 1 + 0.18 * ease(p);
      else if (e === 'pull_back') z = 1.18 - 0.18 * ease(p);
      else if (e === 'fast_pullback') z = 1.4 - 0.4 * easeOut(Math.min(1, p * 1.6));
      else if (['pan_lr', 'pan_rl', 'pan_down', 'pan_up'].includes(e)) {
        z = 1.22; const t = ease(p); const lo = 0.5 / z, hi = 1 - 0.5 / z;
        const v = lo + (hi - lo) * (e === 'pan_lr' || e === 'pan_down' ? t : 1 - t);
        if (e === 'pan_lr' || e === 'pan_rl') cx = v; else cy = v;
      }
      z = Math.max(1, z);
      const cw = pw / z, ch = ph / z;
      const x0 = Math.max(0, Math.min(cx * pw - cw / 2, pw - cw));
      const y0 = Math.max(0, Math.min(cy * ph - ch / 2, ph - ch));
      return [x0, y0, cw, ch];
    }

    draw(ctx, t, dur) {
      const p = dur <= 0 ? 0 : Math.min(1, Math.max(0, t / dur));
      const { W, H } = this;
      ctx.drawImage(this.bg, 0, 0);
      const [sx, sy, sw, sh] = this._crop(p);
      const e = this.effect;
      ctx.imageSmoothingQuality = 'high';
      if (e.startsWith('reveal_')) {
        const r = easeOut(Math.min(1, p / 0.35));
        ctx.save(); ctx.beginPath();
        if (e === 'reveal_tb') ctx.rect(this.ox, this.oy, this.bw, Math.max(1, this.bh * r));
        else if (e === 'reveal_lr') ctx.rect(this.ox, this.oy, Math.max(1, this.bw * r), this.bh);
        else ctx.rect(this.ox + this.bw * (1 - r), this.oy, Math.max(1, this.bw * r), this.bh);
        ctx.clip();
        ctx.drawImage(this.img, sx, sy, sw, sh, this.ox, this.oy, this.bw, this.bh);
        ctx.restore();
      } else {
        ctx.drawImage(this.img, sx, sy, sw, sh, this.ox, this.oy, this.bw, this.bh);
      }
      const o = this.o;
      if (o.captions && (o.text || '').trim()) {
        const size = Math.max(18, Math.floor(Math.min(W, H) * 0.045));
        ctx.font = `700 ${size}px "Segoe UI", Arial, sans-serif`;
        ctx.textBaseline = 'top'; ctx.textAlign = 'center';
        const lines = wrap(ctx, o.text, W * 0.86);
        const lh = Math.floor(size * 1.25);
        let y = (o.caption_pos || 'bottom') === 'bottom' ? H - H * 0.05 - lh * lines.length : (H - lh * lines.length) / 2;
        ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(4, size / 6); ctx.strokeStyle = '#000'; ctx.fillStyle = '#fff';
        for (const ln of lines) { ctx.strokeText(ln, W / 2, y); ctx.fillText(ln, W / 2, y); y += lh; }
      }
      if ((o.watermark || '').trim()) {
        const size = Math.max(14, Math.floor(Math.min(W, H) * 0.028));
        ctx.font = `600 ${size}px "Segoe UI", Arial, sans-serif`;
        ctx.textAlign = 'right'; ctx.textBaseline = 'top';
        ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.fillStyle = 'rgba(255,255,255,.6)';
        ctx.strokeText(o.watermark, W - W * 0.02, H * 0.02); ctx.fillText(o.watermark, W - W * 0.02, H * 0.02);
      }
    }
  }

  const imgCache = new Map();
  function loadImg(url) {
    if (imgCache.has(url)) return imgCache.get(url);
    const pr = new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = url; });
    imgCache.set(url, pr);
    return pr;
  }

  window.RecapPreview = { outSize, SceneRenderer, loadImg };
})();
