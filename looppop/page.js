// Bàn chơi tự chạy trên trang giới thiệu: kéo đường → khép vòng → nổ cả màu → rơi xuống → lặp lại.
// Hành tinh (img/p0..p4.webp) xuất từ chính bộ vẽ của game. Bàn luôn được xếp sao cho lượt sau có nước đi.
// Kiểu (data-demo): blast = trọn một lượt khép vòng · line = nối và thu thập · loop = dừng ở lúc khép vòng · boom = chỉ lúc nổ.
(function () {
  "use strict";
  var COLORS = ["#ff2d55", "#ffb000", "#00d97e", "#1e8cff", "#9442ff"];
  var STEP = 150, FALL = 520, POP = 460;
  var still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var rnd = function (n) { return Math.floor(Math.random() * n); };
  var ease = function (k) { k = Math.min(1, Math.max(0, k)); return 1 - Math.pow(1 - k, 3); };

  var sprites = COLORS.map(function (_, i) { var im = new Image(); im.src = "img/p" + i + ".webp"; return im; });

  function Demo(canvas) {
    this.cv = canvas; this.g = canvas.getContext("2d");
    this.kind = canvas.dataset.demo; this.n = +canvas.dataset.size;
    this.seen = false; this.parts = []; this.reset();
  }

  Demo.prototype = {
    reset: function () {
      this.cells = [];
      for (var i = 0; i < this.n * this.n; i++) this.cells.push(null);
      this.refill(); this.cells.forEach(function (c) { c.from = 0; });
      this.go(still ? "hold" : this.kind === "boom" ? "hold" : "wait");
    },
    go: function (phase) { this.phase = phase; this.t = 0; },

    // ---- xếp bàn ----
    /** Một đường ứng viên: viền hình chữ nhật (vòng) hoặc đường gấp khúc 4 ô. */
    candidate: function () {
      var n = this.n, p = [], r, c, i;
      if (this.kind === "line") {
        r = rnd(n); c = rnd(n); p.push(r * n + c);
        for (i = 0; i < 12 && p.length < 4; i++) {
          var d = [[0, 1], [1, 0], [0, -1], [-1, 0]][rnd(4)], a = r + d[0], b = c + d[1];
          if (a < 0 || b < 0 || a >= n || b >= n || p.indexOf(a * n + b) >= 0) continue;
          r = a; c = b; p.push(r * n + c);
        }
        return p.length === 4 ? p : null;
      }
      var big = n > 4 && Math.random() < .4, w = big ? 4 : 3, h = 3;
      r = rnd(n - h + 1); c = rnd(n - w + 1);
      for (i = 0; i < w; i++) p.push(r * n + c + i);
      for (i = 1; i < h; i++) p.push((r + i) * n + c + w - 1);
      for (i = w - 2; i >= 0; i--) p.push((r + h - 1) * n + c + i);
      for (i = h - 2; i > 0; i--) p.push((r + i) * n + c);
      var s = rnd(p.length); p = p.slice(s).concat(p.slice(0, s));
      return Math.random() < .5 ? p : p.reverse();
    },
    /** Lấp các ô trống (null), chọn màu sao cho có sẵn một nước đi; ưu tiên nước đi dùng nhiều chấm còn lại trên bàn. */
    refill: function () {
      var cells = this.cells, best = null, score = -1, color = 0, self = this;
      for (var k = 0; k < 900; k++) {
        var p = this.candidate(); if (!p) continue;
        var old = p.filter(function (i) { return cells[i]; });
        var col = old.length ? cells[old[0]].c : rnd(5);
        if (old.some(function (i) { return cells[i].c !== col; })) continue;
        var sc = old.length + Math.random();
        if (sc > score) { score = sc; best = p; color = col; }
      }
      if (!best) { cells.fill(null); return this.refill(); }
      cells.forEach(function (c, i) {
        if (!c) cells[i] = { c: best.indexOf(i) >= 0 ? color : rnd(5), from: 0 };
      });
      this.path = best; this.color = color; this.loop = self.kind !== "line";
    },
    /** Ô nằm trong vòng (vòng là hình chữ nhật). */
    inside: function (i) {
      var n = this.n, rs = this.path.map(function (p) { return Math.floor(p / n); }), cs = this.path.map(function (p) { return p % n; });
      var r = Math.floor(i / n), c = i % n;
      return r > Math.min.apply(0, rs) && r < Math.max.apply(0, rs) && c > Math.min.apply(0, cs) && c < Math.max.apply(0, cs);
    },
    hit: function (i) { return this.loop ? this.cells[i].c === this.color || this.inside(i) : this.path.indexOf(i) >= 0; },

    blast: function () {
      var n = this.n, o = this.path[0], self = this;
      this.cells.forEach(function (c, i) {
        c.pop = self.hit(i) ? Math.hypot(Math.floor(i / n) - Math.floor(o / n), i % n - o % n) * 45 : -1;
        c.burst = false;
      });
      this.go("pop");
    },
    drop: function () {
      var n = this.n, next = [], i, r, c;
      for (i = 0; i < n * n; i++) next.push(null);
      for (c = 0; c < n; c++) {
        var to = n - 1;
        for (r = n - 1; r >= 0; r--) {
          var d = this.cells[r * n + c];
          if (d.pop >= 0) continue;
          d.from = to - r; next[to * n + c] = d; to--;
        }
        for (r = to; r >= 0; r--) next[r * n + c] = null;
        this["new" + c] = to + 1;
      }
      this.cells = next; this.refill();
      for (c = 0; c < n; c++) for (r = 0; r < this["new" + c]; r++) this.cells[r * n + c].from = this["new" + c];
      this.go("fall");
    },

    // ---- nhịp ----
    update: function (dt) {
      this.t += dt;
      var t = this.t, drag = (this.path.length - (this.loop ? 0 : 1)) * STEP;
      this.parts = this.parts.filter(function (p) { p.t += dt; return p.t < p.life; });
      if (this.phase === "wait" && t > 650) this.go("drag");
      else if (this.phase === "drag" && t > drag) { if (this.loop) this.go("hold"); else if (t > drag + 180) this.blast(); }
      else if (this.phase === "hold" && t > (this.kind === "loop" ? 1900 : 620)) { if (this.kind === "loop") this.go("fade"); else this.blast(); }
      else if (this.phase === "pop") {
        var self = this, s = this.size();
        this.cells.forEach(function (c, i) { if (c.pop >= 0 && !c.burst && t >= c.pop) { c.burst = true; self.burst(i, c.c, s); } });
        if (t > POP + 180) this.drop();
      }
      else if (this.phase === "fall" && t > FALL + (this.kind === "boom" ? 500 : 0)) this.go(this.kind === "boom" ? "hold" : "wait");
      else if (this.phase === "fade" && t > 400) { this.reset(); this.born = 0; }
      if (this.born !== undefined) this.born += dt;
    },
    /** Cạnh một ô; chừa lề 0,12 ô mỗi bên để quầng sáng của ô sát mép không bị cắt. */
    size: function () { return this.w / (this.n + .24); },
    burst: function (i, c, s) {
      var x = (i % this.n + .62) * s, y = (Math.floor(i / this.n) + .62) * s;
      this.parts.push({ ring: true, x: x, y: y, c: c, t: 0, life: 420 });
      for (var k = 0; k < 8; k++) {
        var a = Math.random() * 6.283, v = s * (.5 + Math.random() * .9);
        this.parts.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: s * (.03 + Math.random() * .05), c: c, t: 0, life: 380 + Math.random() * 260 });
      }
    },

    // ---- vẽ ----
    resize: function () {
      var w = this.cv.clientWidth, d = Math.min(3, devicePixelRatio || 1);
      if (!w || (w === this.w && d === this.d)) return;
      this.w = w; this.d = d; this.cv.width = this.cv.height = Math.round(w * d);
    },
    draw: function () {
      this.resize(); if (!this.w) return;
      var g = this.g, n = this.n, s = this.size(), t = this.t, ph = this.phase, path = this.path, self = this;
      var at = function (i) { return [(i % n + .62) * s, (Math.floor(i / n) + .62) * s]; };
      g.setTransform(this.d, 0, 0, this.d, 0, 0); g.clearRect(0, 0, this.w, this.w);
      g.globalAlpha = ph === "fade" ? 1 - t / 400 : this.born < 350 ? this.born / 350 : 1;
      var base = g.globalAlpha;

      // đường nối tới đầu ngón tay
      var pos = ph === "drag" ? t / STEP : ph === "hold" || ph === "fade" ? path.length : ph === "pop" ? path.length : -1;
      var last = this.loop ? path.length : path.length - 1, tip = null, on = [];
      if (pos >= 0) {
        pos = Math.min(pos, last);
        var whole = Math.floor(pos), pts = [];
        for (var k = 0; k <= whole; k++) { on.push(path[k % path.length]); pts.push(at(path[k % path.length])); }
        if (pos > whole) {
          var a = pts[whole], b = at(path[(whole + 1) % path.length]), f = pos - whole;
          pts.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
        }
        tip = pts[pts.length - 1];
        var fade = ph === "pop" ? Math.max(0, 1 - t / 160) : 1;
        g.lineCap = g.lineJoin = "round"; g.beginPath();
        pts.forEach(function (p, i) { if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); });
        [[.2, COLORS[this.color], .32], [.095, COLORS[this.color], 1], [.035, "#fff", .75]].forEach(function (l) {
          g.lineWidth = s * l[0]; g.strokeStyle = l[1]; g.globalAlpha = base * l[2] * fade; g.stroke();
        });
        g.globalAlpha = base;
      }
      var closed = this.loop && (ph === "hold" || ph === "fade");

      // chấm
      this.cells.forEach(function (c, i) {
        if (!c) return;
        var p = at(i), y = p[1], k = 1, glow = on.indexOf(i) >= 0 && ph !== "pop" ? .9 : 0;
        if (ph === "fall") { var e = Math.min(1, t / FALL); y -= c.from * s * (1 - e * e * (2.2 - 1.2 * e)); }
        if (closed && c.c === self.color) { glow = .75 + .25 * Math.sin(t / 110); k = 1.1 + .05 * Math.sin(t / 110); }
        else if (glow) k = 1.1;
        if (ph === "pop" && c.pop >= 0) {
          if (t >= c.pop) { var q = (t - c.pop) / 150; if (q >= 1) return; k = 1.1 + .35 * q; g.globalAlpha = base * (1 - q); }
          else k = 1.1;
        }
        if (glow) {
          var gr = g.createRadialGradient(p[0], y, s * .15, p[0], y, s * .55), al = g.globalAlpha;
          gr.addColorStop(0, COLORS[c.c]); gr.addColorStop(1, COLORS[c.c] + "00");
          g.globalAlpha = al * glow * .6; g.fillStyle = gr; g.beginPath(); g.arc(p[0], y, s * .55, 0, 7); g.fill(); g.globalAlpha = al;
        }
        var im = sprites[c.c], z = s * .27 * 4.6 * k / 2;   // ảnh rộng 4,6 lần bán kính hành tinh
        if (im.complete && im.naturalWidth) g.drawImage(im, p[0] - z, y - z, z * 2, z * 2);
        g.globalAlpha = base;
      });

      // nổ: bọt và vòng cùng màu, chỉ quanh ô vừa nổ
      this.parts.forEach(function (p) {
        var k = p.t / p.life; g.globalAlpha = 1 - k;
        g.beginPath();
        if (p.ring) { g.lineWidth = s * .045 * (1 - k); g.strokeStyle = COLORS[p.c]; g.arc(p.x, p.y, s * (.25 + .34 * ease(k)), 0, 7); g.stroke(); }
        else { g.fillStyle = COLORS[p.c]; g.arc(p.x + p.vx * ease(k), p.y + p.vy * ease(k), p.r * (1 - k * .5), 0, 7); g.fill(); }
      });
      g.globalAlpha = base;

      // đầu ngón tay; lúc khép vòng thì thành vòng trắng như trong game
      if (tip && ph !== "pop") {
        var pulse = closed ? 1 + .25 * Math.max(0, 1 - t / 260) : 1;
        g.beginPath(); g.arc(tip[0], tip[1], s * .42 * pulse, 0, 7);
        g.fillStyle = "rgba(255,255,255,.14)"; g.fill(); g.lineWidth = Math.max(1.5, s * .035); g.strokeStyle = "rgba(255,255,255,.9)"; g.stroke();
      }
      if (ph === "pop" && this.loop && t < 140) { g.fillStyle = "rgba(255,255,255," + .16 * (1 - t / 140) + ")"; g.fillRect(0, 0, this.w, this.w); }
      g.globalAlpha = 1;
    }
  };

  var demos = [].map.call(document.querySelectorAll("canvas[data-demo]"), function (c) { return new Demo(c); });
  var drawAll = function () { demos.forEach(function (d) { d.draw(); }); };
  if (still) {   // người dùng chọn giảm chuyển động: một hình tĩnh lúc vòng vừa khép
    sprites.forEach(function (s) { s.onload = drawAll; }); addEventListener("resize", drawAll); drawAll();
  } else {
    var eye = new IntersectionObserver(function (es) { es.forEach(function (e) { demos.forEach(function (d) { if (d.cv === e.target) d.seen = e.isIntersecting; }); }); });
    demos.forEach(function (d) { eye.observe(d.cv); });
    var prev = 0;
    requestAnimationFrame(function frame(now) {
      var dt = Math.min(40, now - prev); prev = now;
      demos.forEach(function (d) { if (d.seen) { d.resize(); if (d.w) { d.update(dt); d.draw(); } } });
      requestAnimationFrame(frame);
    });
  }

  // Thanh tải game ở đáy (điện thoại): chỉ hiện khi không thấy huy hiệu cửa hàng nào trên màn hình.
  var visible = new Set(), bar = document.getElementById("bar");
  var watch = new IntersectionObserver(function (es) {
    es.forEach(function (e) { visible[e.isIntersecting ? "add" : "delete"](e.target); });
    bar.classList.toggle("on", visible.size === 0);
  });
  document.querySelectorAll("[data-badges]").forEach(function (b) { watch.observe(b); });
})();
