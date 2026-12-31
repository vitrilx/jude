/* Jude's RBC 27 high school mode. Pick it on the start screen, or open ?hs=TX.
 * The game's own dynasty runs on a state's high schools. Field and scorebug
 * marks are each school's initials in its colors, not the schools' real logos. */
(function () {
  'use strict';
  var q = new URLSearchParams(location.search), st = (q.get('hs') || '').toUpperCase();
  if (!/^[A-Z]{2}$/.test(st)) st = '';
  var teams = {}, H = 'html5game/v2/hs/';
  var SWAP = { 'Teams_CO.txt': 1, 'Conferences_CO.txt': 1, 'Competitions_CO.txt': 1, 'uniforms_default_CO.txt': 1 };
  var SHARED = { 'year1_rosters.csv': 1, 'Rivalries_CO.txt': 1, 'LanguageUS.txt': 1, 'LanguageUS_CO.txt': 1 };
  function route(url) {
    var u = String(url), m = u.match(/([^\/?]+)(\?.*)?$/);
    if (!st || !m || u.indexOf('/hs/') >= 0) return url;
    if (SWAP[m[1]]) return H + st + '/' + m[1];
    if (SHARED[m[1]]) return H + m[1];
    return url;
  }
  if (st) {
    window.RB_SAVE_DB = 'JudeHS_' + st; /* keeps high school saves apart from college */
    var open = XMLHttpRequest.prototype.open;
    XMLHttpRequest.prototype.open = function (method, url) { arguments[1] = route(url); return open.apply(this, arguments); };
    var f = window.fetch;
    window.fetch = function (input, init) { return f.call(window, typeof input === 'string' ? route(input) : input, init); };
  }

  /* ---------- school letters ---------- */
  function lum(c) { var n = parseInt(c.slice(1), 16); return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000; }
  function initials(t) {
    var w = t.school.split(/[^A-Za-z]+/).filter(Boolean);
    return (w.length > 1 ? w[0][0] + w[1][0] : (w[0] || 'H')[0]).toUpperCase();
  }
  var cache = {};
  /* solid pixel letters with one outline: full width outside, half width inside the holes of A, B and so on so they stay open */
  function pixelLetters(text, fill, rim) {
    var probe = document.createElement('canvas').getContext('2d'); probe.font = '16px RTGP, monospace';
    var w = Math.ceil(probe.measureText(text).width) + 6, h = 22, c = document.createElement('canvas'); c.width = w; c.height = h;
    var g = c.getContext('2d'); g.font = probe.font; g.textBaseline = 'top'; g.fillStyle = '#000'; g.fillText(text, 3, 3);
    var a = g.getImageData(0, 0, w, h).data, x0 = w, x1 = 0, y0 = h, y1 = 0, on = [];
    for (var i = 0; i < w * h; i++) if (a[i * 4 + 3] > 120) { var x = i % w, y = Math.floor(i / w); on.push([x, y]); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    var W = (x1 - x0 + 1) * 2 + 4, H = (y1 - y0 + 1) * 2 + 4, cell = [], stack = [0], k;
    for (k = 0; k < W * H; k++) cell[k] = 0;
    on.forEach(function (p) { for (var i = 0; i < 4; i++) cell[((p[1] - y0) * 2 + 2 + (i >> 1)) * W + (p[0] - x0) * 2 + 2 + (i & 1)] = 1; });
    while (stack.length) { /* flood the outside (2), starting from the padded corner */
      k = stack.pop(); if (cell[k]) continue; cell[k] = 2;
      if (k % W > 0) stack.push(k - 1); if (k % W < W - 1) stack.push(k + 1); if (k >= W) stack.push(k - W); if (k < W * (H - 1)) stack.push(k + W);
    }
    var out = document.createElement('canvas'); out.width = W; out.height = H;
    var o = out.getContext('2d');
    for (var yy = 0; yy < H; yy++) for (var xx = 0; xx < W; xx++) {
      var v = cell[yy * W + xx], edge = false, r = v === 2 ? 2 : 1; /* v 0 = enclosed hole */
      if (v !== 1) for (var dy = -r; dy <= r; dy++) for (var dx = -r; dx <= r; dx++) if (xx + dx >= 0 && xx + dx < W && yy + dy >= 0 && yy + dy < H && cell[(yy + dy) * W + xx + dx] === 1) edge = true;
      if (v === 1 || edge) { o.fillStyle = v === 1 ? fill : rim; o.fillRect(xx, yy, 1, 1); }
    }
    return out;
  }
  /* plain letters, no crest, scaled by whole pixels */
  function letterArt(t, color, rim) {
    var ready = document.fonts.check('16px RTGP'), key = t.school + color + rim;
    if (cache[key]) return cache[key];
    var c = document.createElement('canvas'); c.width = c.height = 128;
    var art = pixelLetters(initials(t), color, rim), k = Math.max(1, Math.floor(124 / Math.max(art.width, art.height))), g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.drawImage(art, Math.round((128 - art.width * k) / 2), Math.round((128 - art.height * k) / 2), art.width * k, art.height * k);
    if (ready) cache[key] = c;
    return c;
  }
  /* scorebug sits on the team colour, so the letters contrast with it */
  function badge(t) { var light = lum(t.primary) > 170; return letterArt(t, light ? '#14121C' : '#FFFFFF', light ? '#FFFFFF' : '#14121C'); }
  /* midfield sits on grass: school colour, or white if that would vanish into the green */
  function fieldBadge(t) { var n = parseInt(t.primary.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255; var c = g > r && g > b ? '#FFFFFF' : t.primary; return letterArt(t, c, lum(c) < 110 ? '#FFFFFF' : '#14121C'); }
  function lettering(name, w, h, color, outline) {
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    var g = c.getContext('2d'), text = String(name).toUpperCase(), size = h - 6;
    do { g.font = 'bold ' + size + 'px Impact, "Arial Black", sans-serif'; size--; } while (size > 8 && g.measureText(text).width > w - 8);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 4; g.strokeStyle = outline; g.strokeText(text, w / 2, h / 2);
    g.fillStyle = color; g.fillText(text, w / 2, h / 2);
    return c;
  }

  if (st) {
    window.RBC27HighSchools = { active: function () { return true; }, fieldTeam: function (uid) { return teams[String(uid)] || null; } };
    window.RBC27HighSchoolFields = {
      ready: function () { return Promise.resolve(); },
      signature: function (t) { return [t.name, t.primary, t.secondary].join('|'); },
      replacement: function () { return Promise.resolve(null); },
      palette: function (t) { return { primary: t.primary, secondary: t.secondary, endzoneOutline: '#14121C' }; },
      scorebugLogo: badge,
      endzoneLettering: lettering,
      /* paint both end zones and the midfield emblem on every weather row of the field */
      decorate: function (ctx, t, o) {
        var text = lum(t.primary) > 150 ? '#14121C' : '#FFFFFF';
        (o.rows || [o.firstRow]).forEach(function (row) {
          var dy = row - o.firstRow;
          [[o.left, t.name, -1], [o.right, t.mascot || t.name, 1]].forEach(function (z) {
            var r = z[0];
            ctx.fillStyle = t.primary; ctx.fillRect(r.x, r.y + dy, r.w, r.h);
            ctx.strokeStyle = t.secondary; ctx.lineWidth = 4; ctx.strokeRect(r.x + 4, r.y + dy + 4, r.w - 8, r.h - 8);
            ctx.save(); ctx.translate(r.x + r.w / 2, r.y + dy + r.h / 2); ctx.rotate(z[2] * Math.PI / 2);
            var art = lettering(z[1], r.h - 14, 46, text, t.secondary); ctx.drawImage(art, -art.width / 2, -art.height / 2); ctx.restore();
          });
          var cx = (o.left.x + o.left.w + o.right.x) / 2, cy = o.left.y + dy + o.left.h / 2;
          ctx.drawImage(fieldBadge(t), cx - 48, cy - 48, 96, 96);
        });
      }
    };
  }

  /* ---------- start screen ---------- */
  function chooser(states) {
    var d = document.createElement('div');
    d.id = 'jude-start';
    var css = document.createElement('style');
    css.textContent = "@font-face{font-family:RBT;src:url(html5game/RasterForge.ttf)}@font-face{font-family:RBB;src:url(html5game/ByteBounce.ttf)}" +
      "#jude-start{position:fixed;inset:0;z-index:99999;background:#06316e;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px}" +
      "#jude-start h1{font:400 34px RBT;margin:0 0 14px}#jude-start button,#jude-start select{font:24px RBB;color:#fff;background:#06316e;border:3px solid #fff;border-radius:7px;box-shadow:-3px 3px 0 #8c95a6;padding:12px 22px;min-width:300px;cursor:pointer}" +
      "#jude-start .row{display:flex;gap:12px}#jude-start .row select{min-width:0}#jude-start .row button{min-width:196px}";
    d.appendChild(css);
    d.insertAdjacentHTML('beforeend', '<h1>JUDE\'S RBC 27</h1><button data-go="rtg">ROAD TO GLORY</button><button data-go="college">COLLEGE</button><div class="row"><select aria-label="State">' +
      states.map(function (s) { return '<option' + (s === 'TX' ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select><button data-go="hs">HIGH SCHOOL</button></div>');
    d.addEventListener('click', function (e) {
      var go = e.target.getAttribute && e.target.getAttribute('data-go');
      if (go === 'rtg') { var save; try { save = JSON.parse(localStorage.getItem('jude_rtg')); } catch (x) {}
        location.search = save && save.phase !== 'hs' ? '?college&rtg' : '?hs=' + (save ? save.state : d.querySelector('select').value) + '&rtg'; }
      if (go === 'college') location.search = '?college';
      if (go === 'hs') location.search = '?hs=' + d.querySelector('select').value;
    });
    d.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    document.body.appendChild(d);
  }
  window.JudeStart = function (boot) {
    if (st) return fetch(H + st + '/teams.json').then(function (r) { if (!r.ok) throw 0; return r.json(); })
      .then(function (t) { teams = t; boot(); }).catch(function () { location.search = ''; });
    if (q.has('college')) return boot();
    fetch(H + 'states.json').then(function (r) { return r.json(); }).then(chooser).catch(boot);
  };
})();
