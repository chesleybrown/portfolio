// The no-ads card: fake mobile-game ads pile onto a quiet harbour, then
// each one is blown apart into pixel debris that splashes into the sea and
// sinks. Drawn on a canvas over the harbour picture, using the game's own
// explosion, smoke and splash sprites. Runs only while on screen, and not
// at all when the visitor asks for reduced motion (the harbour stays calm).
(function () {
	var stage = document.querySelector('.ads-stage');
	if (!stage) return;
	var canvas = stage.querySelector('.ads-canvas');
	var still = window.matchMedia('(prefers-reduced-motion: reduce)');
	if (!canvas || !canvas.getContext || still.matches) return;
	var ctx = canvas.getContext('2d');

	function sprite(src) { var i = new Image(); i.src = src; return i; }
	var boomImg = sprite('/scuttle/glyphs/explosion.png'); // 12 frames, 96 px
	var smokeImg = sprite('/scuttle/glyphs/smoke.png');    // 8 frames, 12 px
	var splashImg = sprite('/scuttle/glyphs/splash.png');  // 6 frames, 12 px

	var LOOP = 11;
	var ADS = [
		{ x: 0.04, y: 0.12, w: 0.25, rot: -5, bg: ['#8f3cff', '#5b12d6'], fg: '#fff', lines: [['FREE GEMS!', 1.15]], btn: ['CLAIM NOW', '#19b34a'] },
		{ x: 0.70, y: 0.12, w: 0.26, rot: 4, bg: ['#ffe45c', '#ffb703'], fg: '#3a2500', lines: [['YOU WON A YACHT!!', 1], ['Tap to claim your prize', 0.72]] },
		{ x: 0.30, y: 0.18, w: 0.40, rot: 0, bg: ['#ffffff', '#e8ecff'], fg: '#222', lines: [['Watch an ad to keep playing', 1.05]], btn: ['0:30', '#e2264d'], close: true },
		{ x: 0.21, y: 0.36, w: 0.22, rot: 6, bg: ['#ffb347', '#ff5e00'], fg: '#fff', lines: [['SPIN THE WHEEL!', 1], ['1 free spin left', 0.72]] },
		{ x: 0.05, y: 0.50, w: 0.19, rot: 3, bg: ['#fff6d8', '#ffd66b'], fg: '#222', lines: [['BEST VALUE', 0.72], ['500 coins', 1]], btn: ['$49.99', '#19b34a'] },
		{ x: 0.72, y: 0.45, w: 0.23, rot: -3, bg: ['#ffffff', '#f1f1f1'], fg: '#222', lines: [['Enjoying it?', 1], ['★★★★★', 1, '#ffb400'], ['Rate us to keep playing', 0.66]] },
		{ x: 0.37, y: 0.55, w: 0.25, rot: -2, bg: ['#ff5a5a', '#c9182f'], fg: '#fff', lines: [['SPECIAL OFFER', 0.72], ['Ends in 23:59:58', 1]] },
		{ x: 0.03, y: -1, w: 0.94, rot: 0, bg: ['#ffffff', '#ffffff'], fg: '#222', banner: true }
	];
	// The order they blow up in: a chain that jumps around the pile.
	var BLAST_ORDER = [2, 0, 6, 1, 4, 3, 5, 7];

	var W = 0, H = 0, dpr = 1, P = 3, waterY = 0, fs = 12, k = 2;
	var ads = [], frags = [], sparks = [], smokes = [], splashes = [], booms = [], bubbles = [];
	var t = 0, last = 0, running = false, raf = 0, visible = false;

	function rnd(a, b) { return a + Math.random() * (b - a); }

	function roundRect(c, x, y, w, h, r) {
		c.beginPath();
		c.moveTo(x + r, y);
		c.arcTo(x + w, y, x + w, y + h, r);
		c.arcTo(x + w, y + h, x, y + h, r);
		c.arcTo(x, y + h, x, y, r);
		c.arcTo(x, y, x + w, y, r);
		c.closePath();
	}

	function font(size) { return '800 ' + size + 'px "Arial Black", "Helvetica Neue", Arial, sans-serif'; }

	// Draws one ad onto its own canvas, so it can be blitted while intact and
	// sampled for debris colours when it blows.
	function buildAd(d) {
		var w = Math.round(d.w * W), pad = Math.round(fs * 0.7), h;
		if (d.banner) h = Math.round(fs * 2.6);
		else {
			h = pad * 2;
			d.lines.forEach(function (l) { h += fs * l[1] * 1.3; });
			if (d.btn) h += fs * 1.9;
			h = Math.round(h);
		}
		var c = document.createElement('canvas');
		c.width = Math.ceil(w * dpr); c.height = Math.ceil(h * dpr);
		var g = c.getContext('2d');
		g.scale(dpr, dpr);
		var r = d.banner ? fs * 0.4 : fs * 0.9;
		var grad = g.createLinearGradient(0, 0, 0, h);
		grad.addColorStop(0, d.bg[0]); grad.addColorStop(1, d.bg[1]);
		roundRect(g, 0, 0, w, h, r); g.fillStyle = grad; g.fill();
		g.textAlign = 'center'; g.textBaseline = 'middle';
		if (d.banner) {
			g.fillStyle = '#f2a900'; roundRect(g, fs * 0.7, h / 2 - fs * 0.6, fs * 1.6, fs * 1.2, fs * 0.25); g.fill();
			g.fillStyle = '#fff'; g.font = font(fs * 0.7); g.fillText('Ad', fs * 1.5, h / 2 + 1);
			g.fillStyle = '#222'; g.font = font(fs); g.fillText('Top 10 boat games you must try', w / 2, h / 2 + 1);
			var bw = fs * 6.2;
			g.fillStyle = '#0d7a30'; roundRect(g, w - bw - fs * 0.6, h / 2 - fs * 0.8 + 2, bw, fs * 1.6, fs * 0.8); g.fill();
			g.fillStyle = '#19b34a'; roundRect(g, w - bw - fs * 0.6, h / 2 - fs * 0.8, bw, fs * 1.6, fs * 0.8); g.fill();
			g.fillStyle = '#fff'; g.fillText('INSTALL', w - bw / 2 - fs * 0.6, h / 2 + 1);
		} else {
			var y = pad;
			d.lines.forEach(function (l) {
				var lh = fs * l[1] * 1.3;
				g.font = font(fs * l[1]);
				g.fillStyle = l[2] || d.fg;
				g.globalAlpha = l[1] < 0.8 ? 0.8 : 1;
				g.fillText(l[0], w / 2, y + lh / 2, w - pad * 2);
				g.globalAlpha = 1;
				y += lh;
			});
			if (d.btn) {
				g.font = font(fs);
				var tw = Math.min(w - pad * 2, g.measureText(d.btn[0]).width + fs * 2);
				var bx = (w - tw) / 2, by = y + fs * 0.25, bh = fs * 1.45;
				g.fillStyle = 'rgba(0,0,0,0.25)'; roundRect(g, bx, by + 2, tw, bh, bh / 2); g.fill();
				g.fillStyle = d.btn[1]; roundRect(g, bx, by, tw, bh, bh / 2); g.fill();
				g.fillStyle = '#fff'; g.fillText(d.btn[0], w / 2, by + bh / 2 + 1);
			}
			if (d.close) {
				g.fillStyle = 'rgba(0,0,0,0.3)'; g.font = font(fs * 0.6);
				g.fillText('✕', w - fs * 0.8, fs * 0.8);
			}
		}
		var px = g.getImageData(0, 0, c.width, c.height).data;
		var x = Math.round(d.x * W);
		var top = d.banner ? Math.round(waterY - h - fs * 0.6) : Math.round(d.y * H);
		return { d: d, c: c, w: w, h: h, x: x, y: top, px: px, cw: c.width, ch: c.height };
	}

	function sample(a, lx, ly) {
		var sx = Math.min(a.cw - 1, Math.max(0, Math.round(lx * dpr)));
		var sy = Math.min(a.ch - 1, Math.max(0, Math.round(ly * dpr)));
		var i = (sy * a.cw + sx) * 4;
		return [a.px[i], a.px[i + 1], a.px[i + 2], a.px[i + 3]];
	}

	function layout() {
		var r = stage.getBoundingClientRect();
		W = Math.max(1, Math.round(r.width)); H = Math.max(1, Math.round(r.height));
		dpr = Math.min(window.devicePixelRatio || 1, 2);
		canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
		P = Math.max(2, Math.round(W / 210));
		k = Math.max(1, Math.floor(H / 200));
		fs = Math.max(8, Math.min(15, W * 0.021));
		var s = Math.max(W / 960, H / 400);
		waterY = H - (400 - 312) * s;
		ads = ADS.map(buildAd);
		ads.forEach(function (a, i) {
			a.popAt = 0.2 + i * 0.3;
			a.blowAt = 4.0 + BLAST_ORDER.indexOf(i) * 0.42;
			a.gone = false;
		});
		reset();
	}

	function reset() {
		t = 0; frags = []; sparks = []; smokes = []; splashes = []; booms = []; bubbles = [];
		ads.forEach(function (a) { a.gone = false; });
	}

	function blow(a) {
		a.gone = true;
		var rad = a.d.rot * Math.PI / 180, cos = Math.cos(rad), sin = Math.sin(rad);
		var cx = a.x + a.w / 2, cy = a.y + a.h / 2;
		var bx = cx + rnd(-0.2, 0.2) * a.w, by = cy + rnd(-0.1, 0.3) * a.h;
		var cell = P * 2, maxD = Math.hypot(a.w, a.h) / 2;
		for (var ly = 0; ly < a.h; ly += cell) {
			for (var lx = 0; lx < a.w; lx += cell) {
				var c = sample(a, lx + cell / 2, ly + cell / 2);
				if (c[3] < 140) continue;
				// Where this cell sits on screen after the ad's tilt.
				var ox = lx + cell / 2 - a.w / 2, oy = ly + cell / 2 - a.h / 2;
				var x = cx + ox * cos - oy * sin, y = cy + ox * sin + oy * cos;
				var dx = x - bx, dy = y - by, dist = Math.hypot(dx, dy) || 1;
				var power = rnd(180, 520) * (1.15 - 0.6 * Math.min(1, dist / maxD));
				var burnt = Math.random() < 0.35;
				if (burnt) { var m = rnd(0.45, 0.8); c = [c[0] * (1 - m) + 30 * m, c[1] * (1 - m) + 16 * m, c[2] * (1 - m) + 8 * m]; }
				frags.push({
					x: x, y: y,
					vx: dx / dist * power + rnd(-60, 60),
					vy: dy / dist * power - rnd(120, 300),
					s: Math.random() < 0.2 ? cell * 1.5 : cell,
					r: c[0] | 0, g: c[1] | 0, b: c[2] | 0,
					wet: false, life: 0
				});
			}
		}
		var mult = Math.min(a.d.banner || a.d.close ? 2 : 1.5, Math.floor(H / 48 / k) / 2), half = 48 * k * mult;
		// Keep the whole fireball inside the card: never cut off at an edge.
		bx = Math.max(half, Math.min(W - half, bx)); by = Math.max(half, Math.min(H - half, by));
		booms.push({ x: bx, y: by, t: 0, mult: mult });
		for (var i = 0; i < 26; i++) {
			var ang = rnd(0, Math.PI * 2), sp = rnd(160, 520);
			sparks.push({ x: bx, y: by, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 140, life: rnd(0.35, 0.8), age: 0, hot: Math.random() < 0.5 });
		}
		for (var j = 0; j < 4; j++) {
			smokes.push({ x: bx + rnd(-a.w / 4, a.w / 4), y: by + rnd(-6, 6), vx: rnd(-14, 14), vy: rnd(-34, -18), age: -rnd(0.15, 0.45), life: 1.8 });
		}
	}

	function splash(x) {
		if (splashes.length < 14) splashes.push({ x: x, t: 0 });
		for (var i = 0; i < 2; i++) {
			sparks.push({ x: x + rnd(-P, P), y: waterY - 1, vx: rnd(-70, 70), vy: -rnd(110, 260), life: 0.9, age: 0, drop: true });
		}
	}

	function step(dt) {
		t += dt;
		if (t >= LOOP) reset();
		ads.forEach(function (a) { if (!a.gone && t >= a.blowAt) blow(a); });
		var splashBudget = 2;
		for (var i = frags.length - 1; i >= 0; i--) {
			var f = frags[i];
			f.life += dt;
			if (!f.wet) {
				f.vy += 900 * dt;
				f.x += f.vx * dt; f.y += f.vy * dt;
				if (f.y >= waterY && f.vy > 0) {
					f.wet = true; f.y = waterY;
					if (f.s > P * 2 && splashBudget > 0 && Math.random() < 0.3) { splashBudget--; splash(f.x); }
					f.vx *= 0.25; f.vy = Math.min(f.vy * 0.15, 60);
				}
			} else {
				// Sinking: heavy drag toward a slow fall, a little drift.
				f.vy += (rnd(28, 60) - f.vy) * Math.min(1, dt * 3);
				f.vx *= 1 - Math.min(1, dt * 2);
				f.x += f.vx * dt + Math.sin((f.life + f.x) * 3) * 6 * dt; f.y += f.vy * dt;
				if (Math.random() < dt * 0.25 && bubbles.length < 80) bubbles.push({ x: f.x, y: f.y });
			}
			if (f.y > H + 10 || f.x < -40 || f.x > W + 40 || f.life > 7) frags.splice(i, 1);
		}
		for (i = sparks.length - 1; i >= 0; i--) {
			var s = sparks[i];
			s.age += dt;
			s.vy += (s.drop ? 900 : 500) * dt;
			s.x += s.vx * dt; s.y += s.vy * dt;
			if (s.age > s.life || (s.drop && s.vy > 0 && s.y > waterY) || (!s.drop && s.y > waterY)) sparks.splice(i, 1);
		}
		for (i = bubbles.length - 1; i >= 0; i--) {
			bubbles[i].y -= 40 * dt;
			bubbles[i].x += Math.sin(bubbles[i].y / 6) * 10 * dt;
			if (bubbles[i].y < waterY + 2) bubbles.splice(i, 1);
		}
		for (i = smokes.length - 1; i >= 0; i--) {
			var m = smokes[i]; m.age += dt;
			if (m.age > 0) { m.x += m.vx * dt; m.y += m.vy * dt; }
			if (m.age > m.life) smokes.splice(i, 1);
		}
		for (i = booms.length - 1; i >= 0; i--) { booms[i].t += dt; if (booms[i].t > 0.62) booms.splice(i, 1); }
		for (i = splashes.length - 1; i >= 0; i--) { splashes[i].t += dt; if (splashes[i].t > 0.36) splashes.splice(i, 1); }
	}

	var WATER = [34, 100, 139];

	function draw() {
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		ctx.clearRect(0, 0, W, H);
		ctx.imageSmoothingEnabled = false;

		// Debris under the surface first, tinted by the sea and fading with depth.
		frags.forEach(function (f) {
			if (!f.wet) return;
			var depth = Math.min(1, (f.y - waterY) / Math.max(20, H - waterY));
			var m = 0.35 + depth * 0.5;
			ctx.globalAlpha = Math.max(0, 1 - depth * 0.9);
			ctx.fillStyle = 'rgb(' + ((f.r * (1 - m) + WATER[0] * m) | 0) + ',' + ((f.g * (1 - m) + WATER[1] * m) | 0) + ',' + ((f.b * (1 - m) + WATER[2] * m) | 0) + ')';
			ctx.fillRect(Math.round(f.x / P) * P, Math.round(f.y / P) * P, f.s, f.s);
		});
		ctx.globalAlpha = 0.8;
		ctx.fillStyle = '#bfe4f5';
		bubbles.forEach(function (b) { ctx.fillRect(Math.round(b.x / P) * P, Math.round(b.y / P) * P, P, P); });
		ctx.globalAlpha = 1;

		// The ads still standing.
		ads.forEach(function (a) {
			if (a.gone || t < a.popAt) return;
			var p = Math.min(1, (t - a.popAt) / 0.25);
			var sc = p < 0.7 ? 0.5 + p / 0.7 * 0.58 : 1.08 - (p - 0.7) / 0.3 * 0.08;
			var shake = t > a.blowAt - 0.25 ? rnd(-2, 2) : 0;
			ctx.save();
			ctx.translate(a.x + a.w / 2 + shake, a.y + a.h / 2);
			ctx.rotate(a.d.rot * Math.PI / 180);
			ctx.scale(sc, sc);
			ctx.globalAlpha = Math.min(1, p * 2);
			ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 5;
			ctx.imageSmoothingEnabled = true;
			ctx.drawImage(a.c, -a.w / 2, -a.h / 2, a.w, a.h);
			ctx.restore();
		});
		ctx.imageSmoothingEnabled = false;

		// Smoke from the game's smoke strip.
		smokes.forEach(function (m) {
			if (m.age < 0 || !smokeImg.complete) return;
			var f = Math.min(7, Math.floor(m.age / m.life * 8)), sz = 12 * k * 2;
			ctx.globalAlpha = 0.85 * (1 - m.age / m.life);
			ctx.drawImage(smokeImg, f * 12, 0, 12, 12, Math.round(m.x - sz / 2), Math.round(m.y - sz / 2), sz, sz);
		});
		ctx.globalAlpha = 1;

		// Debris in the air.
		frags.forEach(function (f) {
			if (f.wet) return;
			ctx.fillStyle = 'rgb(' + f.r + ',' + f.g + ',' + f.b + ')';
			ctx.fillRect(Math.round(f.x / P) * P, Math.round(f.y / P) * P, f.s, f.s);
		});

		// The game's large explosion strip, whole frames only.
		booms.forEach(function (b) {
			if (!boomImg.complete) return;
			var f = Math.min(11, Math.floor(b.t / 0.62 * 12)), sz = 96 * k * b.mult;
			ctx.drawImage(boomImg, f * 96, 0, 96, 96, Math.round(b.x - sz / 2), Math.round(b.y - sz / 2), sz, sz);
		});

		// Sparks, embers and spray.
		sparks.forEach(function (s) {
			var a = 1 - s.age / s.life;
			ctx.globalAlpha = s.drop ? 0.9 : Math.max(0, a);
			ctx.fillStyle = s.drop ? '#d8f1ff' : (s.hot ? '#fff3a0' : '#ff8a2a');
			ctx.fillRect(Math.round(s.x / P) * P, Math.round(s.y / P) * P, P, P);
		});
		ctx.globalAlpha = 1;

		// Splash crowns from the game's splash strip, sat on the waterline.
		splashes.forEach(function (s) {
			if (!splashImg.complete) return;
			var f = Math.min(5, Math.floor(s.t / 0.36 * 6)), sz = 12 * k * 1.5;
			ctx.drawImage(splashImg, f * 12, 0, 12, 12, Math.round(s.x - sz / 2), Math.round(waterY - sz + P), sz, sz);
		});
	}

	function frame(now) {
		if (!running) return;
		var dt = Math.min(0.05, (now - last) / 1000 || 0);
		last = now;
		step(dt);
		draw();
		raf = requestAnimationFrame(frame);
	}

	function start() {
		if (running || !visible) return;
		running = true;
		last = performance.now();
		raf = requestAnimationFrame(frame);
	}

	function stop() { running = false; cancelAnimationFrame(raf); }

	layout();
	window.addEventListener('resize', function () { layout(); if (!running) draw(); });
	if ('IntersectionObserver' in window) {
		new IntersectionObserver(function (entries) {
			visible = entries[0].isIntersecting;
			if (visible) start(); else stop();
		}, { threshold: 0.3 }).observe(stage);
	} else { visible = true; start(); }
	still.addEventListener && still.addEventListener('change', function () { if (still.matches) { stop(); ctx.clearRect(0, 0, canvas.width, canvas.height); } });
})();
