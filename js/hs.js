/* Jude's RBC 27 high school mode. Pick it on the start screen, or open ?hs=TX.
 * The game's own dynasty runs on a state's high schools. Field and scorebug
 * marks are each school's initials in its colors, not the schools' real logos. */
(function () {
  'use strict';
  var q = new URLSearchParams(location.search), st = (q.get('hs') || '').toUpperCase();
  if (!/^[A-Z]{2}$/.test(st)) st = '';
  var teams = {}, H = 'html5game/v2/hs/';

  /* ---------- save slots ---------- */
  var SLOTS = 3, LS = 'JudesRBC27.0.';
  var DYNASTY_FILE = /^(rb_save_\d+\.json|uniforms_custom_\d+\.txt)$/i;
  function num(v) { v = Math.floor(+v); return v >= 1 && v <= SLOTS ? v : 1; }
  function dbName(state, n) { return (state ? 'JudeHS_' + state : 'RBC27_DynastySaves') + (n > 1 ? '_s' + n : ''); }
  function tag(state, n) { return state ? 'hs_' + state + (n > 1 ? '_s' + n : '') + '.' : n > 1 ? 's' + n + '.' : ''; }
  var slot = q.has('rtg') ? 1 : num(q.get('slot'));
  window.RB_SAVE_DB = dbName(st, slot);
  window.RBC27SlotTag = function (name) { return DYNASTY_FILE.test(name) ? tag(st, slot) : ''; };
  function rtgKey(n) { return 'jude_rtg' + (n > 1 ? '_' + n : ''); }
  function rtgSlot() { try { return num(localStorage.getItem('jude_rtg_slot')); } catch (e) { return 1; } }
  window.JudeRTGKey = function () { return rtgKey(rtgSlot()); };

  function openDB(name) {
    return new Promise(function (ok, no) {
      var r = indexedDB.open(name, 1);
      r.onupgradeneeded = function () { if (!r.result.objectStoreNames.contains('game_files')) r.result.createObjectStore('game_files'); };
      r.onsuccess = function () { ok(r.result); }; r.onerror = function () { no(r.error); };
    });
  }
  function unpack(v) {
    if (typeof v === 'string') return Promise.resolve(v);
    return new Response(new Blob([v.bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
  }
  function readDB(name) {
    return openDB(name).then(function (db) {
      return new Promise(function (ok, no) {
        var t = db.transaction('game_files'), s = t.objectStore('game_files'), k = s.getAllKeys(), v = s.getAll();
        t.oncomplete = function () { db.close(); ok(k.result.map(function (key, i) { return [key, v.result[i]]; })); };
        t.onerror = function () { db.close(); no(t.error); };
      });
    });
  }
  function writeDB(name, files) {
    return openDB(name).then(function (db) {
      return new Promise(function (ok, no) {
        var t = db.transaction('game_files', 'readwrite'), s = t.objectStore('game_files');
        s.clear(); Object.keys(files).forEach(function (k) { s.put(files[k], k); });
        t.oncomplete = function () { db.close(); ok(); }; t.onerror = function () { db.close(); no(t.error); };
      });
    });
  }
  /* the small files that belong to one dynasty slot, by plain name */
  function sideFiles(state, n) {
    var pre = LS + tag(state, n), out = {};
    for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k.indexOf(pre) === 0 && DYNASTY_FILE.test(k.slice(pre.length))) out[k.slice(pre.length)] = localStorage.getItem(k); }
    return out;
  }
  function dropSideFiles(state, n) { Object.keys(sideFiles(state, n)).forEach(function (f) { localStorage.removeItem(LS + tag(state, n) + f); }); }
  /* high school saves made before slots kept these files unmarked: copy them over once */
  function adopt(state) {
    var done = 'jude_adopted_' + state;
    if (localStorage.getItem(done)) return Promise.resolve();
    return readDB(dbName(state, 1)).then(function (files) {
      if (files.length) { var old = sideFiles('', 1); Object.keys(old).forEach(function (f) { if (localStorage.getItem(LS + tag(state, 1) + f) === null) localStorage.setItem(LS + tag(state, 1) + f, old[f]); }); }
      localStorage.setItem(done, '1');
    }).catch(function () {});
  }

  /* kind: 'rtg', 'college' or 'hs' */
  function clean(v) {
    if (typeof v === 'string') return v.replace(/[<>"]/g, '');
    if (v && typeof v === 'object') Object.keys(v).forEach(function (k) { v[k] = clean(v[k]); });
    return v;
  }
  function rtgLoad(n) { try { return JSON.parse(localStorage.getItem(rtgKey(n))); } catch (e) { return null; } }
  function describe(kind, state, n) {
    if (kind === 'rtg') {
      var s = rtgLoad(n);
      if (!s) return Promise.resolve(null);
      var where = s.phase === 'hs' ? 'HS WEEK ' + ((s.week || 0) + 1) : s.phase === 'college' ? 'YEAR ' + s.year + ' WEEK ' + s.week : String(s.phase).toUpperCase();
      return Promise.resolve(String(s.name).toUpperCase().slice(0, 14) + ' · ' + s.stars + '★ · ' + where);
    }
    return readDB(dbName(state, n)).then(function (files) {
      var main = files.filter(function (f) { return f[0] === 'savedata.ini'; })[0];
      if (!main) return null;
      return unpack(main[1]).then(function (text) {
        var year = /^\s*year\s*=\s*"?(\d+)/m.exec(text), week = /^\s*week\s*=\s*"?(\d+)/m.exec(text);
        return 'DYNASTY' + (year ? ' · YEAR ' + year[1] : '') + (week ? ' · WEEK ' + week[1] : '');
      });
    }).catch(function () { return 'SAVE (CANNOT READ)'; });
  }
  function remove(kind, state, n) {
    if (kind === 'rtg') { localStorage.removeItem(rtgKey(n)); return Promise.resolve(); }
    return writeDB(dbName(state, n), {}).then(function () { dropSideFiles(state, n); });
  }
  function exportSlot(kind, state, n) {
    var data = { game: 'judes-rbc27', kind: kind, state: state };
    var done = function () {
      var a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
      a.download = 'jude-' + kind + (state ? '-' + state : '') + '-slot' + n + '.json';
      document.body.appendChild(a); a.click(); a.remove();
    };
    if (kind === 'rtg') { data.rtg = rtgLoad(n); done(); return Promise.resolve(); }
    return readDB(dbName(state, n)).then(function (files) {
      return Promise.all(files.map(function (f) { return unpack(f[1]).then(function (t) { return [f[0], t]; }); }));
    }).then(function (files) {
      data.files = {}; files.forEach(function (f) { data.files[f[0]] = f[1]; });
      data.side = sideFiles(state, n); done();
    });
  }
  function importSlot(kind, state, n, text) {
    var d = JSON.parse(text);
    if (!d || d.game !== 'judes-rbc27' || d.kind !== kind) throw new Error('That file is not a ' + (kind === 'rtg' ? 'Road to Glory' : kind === 'hs' ? 'high school' : 'college') + ' save.');
    if (kind === 'hs' && d.state !== state) throw new Error('That save is for ' + d.state + '. Pick that state first.');
    if (kind === 'rtg') {
      if (!d.rtg || !d.rtg.phase) throw new Error('That save file is empty.');
      localStorage.setItem(rtgKey(n), JSON.stringify(clean(d.rtg))); return Promise.resolve();
    }
    var files = {};
    Object.keys(d.files || {}).forEach(function (k) { if (/^(backup_)?savedata\.ini$/.test(k) && typeof d.files[k] === 'string') files[k] = d.files[k]; });
    if (!files['savedata.ini']) throw new Error('That save file is empty.');
    return writeDB(dbName(state, n), files).then(function () {
      dropSideFiles(state, n);
      Object.keys(d.side || {}).forEach(function (f) { if (DYNASTY_FILE.test(f)) localStorage.setItem(LS + tag(state, n) + f, String(d.side[f])); });
    });
  }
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
    var open = XMLHttpRequest.prototype.open;
    XMLHttpRequest.prototype.open = function (method, url) { arguments[1] = route(url); return open.apply(this, arguments); };
    var f = window.fetch;
    window.fetch = function (input, init) { return f.call(window, typeof input === 'string' ? route(input) : input, init); };
  }

  /* ---------- school letters ---------- */
  function lum(c) { var n = parseInt(c.slice(1), 16); return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000; }
  function initials(t) {
    if (t.letters) return t.letters;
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
      states.map(function (s) { return '<option' + (s === 'TX' ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select><button data-go="hs">HIGH SCHOOL</button></div><button data-discord="1" style="background:#5865f2">JOIN THE DISCORD</button>');
    var home = [].slice.call(d.children).filter(function (e) { return e.tagName !== 'STYLE'; });
    var panel = document.createElement('div'); panel.className = 'slots'; panel.style.display = 'none'; d.appendChild(panel);
    css.textContent += "#jude-start .slots{display:flex;flex-direction:column;gap:14px;align-items:stretch;max-width:96vw}#jude-start .slot{display:flex;gap:8px;align-items:center;flex-wrap:wrap;justify-content:center}" +
      "#jude-start .slot span{font:20px RBB;width:330px}#jude-start .slot button{min-width:0;font-size:18px;padding:9px 12px}#jude-start button:disabled{opacity:.35}";
    var cur = null;
    function go(n) {
      if (cur.kind === 'college') location.search = '?college&slot=' + n;
      else if (cur.kind === 'hs') location.search = '?hs=' + cur.state + '&slot=' + n;
      else {
        localStorage.setItem('jude_rtg_slot', n);
        var save = rtgLoad(n);
        location.search = save && save.phase !== 'hs' ? '?college&rtg' : '?hs=' + (save ? save.state : cur.pick) + '&rtg';
      }
    }
    function draw() {
      var title = cur.kind === 'rtg' ? 'ROAD TO GLORY' : cur.kind === 'college' ? 'COLLEGE' : cur.state + ' HIGH SCHOOL';
      home.forEach(function (e) { e.style.display = 'none'; }); panel.style.display = '';
      panel.innerHTML = '<h1>' + title + '</h1>';
      var jobs = [];
      for (var n = 1; n <= SLOTS; n++) jobs.push(describe(cur.kind, cur.state, n));
      var mine = cur;
      Promise.all(jobs).then(function (list) {
        if (mine !== cur) return;
        list.forEach(function (text, i) {
          var n = i + 1, row = document.createElement('div'); row.className = 'slot';
          var label = document.createElement('span'); label.textContent = 'SLOT ' + n + '  -  ' + (text || 'EMPTY'); row.appendChild(label);
          [[text ? 'PLAY' : 'NEW', 'play', false], ['SAVE FILE', 'export', !text], ['LOAD FILE', 'import', false], ['DELETE', 'delete', !text]].forEach(function (b) {
            var el = document.createElement('button'); el.textContent = b[0]; el.setAttribute('data-slot', n); el.setAttribute('data-do', b[1]); el.disabled = b[2];
            if (text) el.setAttribute('data-used', '1'); row.appendChild(el);
          });
          panel.appendChild(row);
        });
        var back = document.createElement('button'); back.textContent = 'BACK'; back.setAttribute('data-do', 'back'); back.style.alignSelf = 'center'; panel.appendChild(back);
      });
    }
    function fail(e) { alert(e && e.message ? e.message : 'That did not work.'); }
    d.addEventListener('click', function (e) {
      var t = e.target, at = function (a) { return t.getAttribute && t.getAttribute(a); };
      if (at('data-discord')) { window.open('https://discord.gg/xSzr73nRC', '_blank', 'noopener'); return; }
      var pick = at('data-go');
      if (pick) {
        var sel = d.querySelector('select').value;
        cur = { kind: pick, state: pick === 'hs' ? sel : '', pick: sel };
        (pick === 'hs' ? adopt(sel) : Promise.resolve()).then(draw);
        return;
      }
      var act = at('data-do'), n = +at('data-slot');
      if (!act) return;
      if (act === 'back') { cur = null; panel.style.display = 'none'; home.forEach(function (el) { el.style.display = ''; }); }
      else if (act === 'play') go(n);
      else if (act === 'export') exportSlot(cur.kind, cur.state, n).catch(fail);
      else if (act === 'delete') { if (confirm('Delete slot ' + n + '? This cannot be undone.')) remove(cur.kind, cur.state, n).then(draw, fail); }
      else if (act === 'import') {
        if (at('data-used') && !confirm('Loading a file will replace slot ' + n + '. Continue?')) return;
        var input = document.createElement('input'); input.type = 'file'; input.accept = '.json,application/json'; input.id = 'jude-file'; input.style.display = 'none';
        var old = document.getElementById('jude-file'); if (old) old.remove(); d.appendChild(input);
        input.onchange = function () {
          if (!input.files[0]) return;
          input.files[0].text().then(function (text) { return importSlot(cur.kind, cur.state, n, text); }).then(draw, fail);
        };
        input.click();
      }
    });
    d.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    document.body.appendChild(d);
  }
  /* the matchup screen centres each team's name in its own half: shrink a name that would run off */
  function fitNames() {
    var plain = window.draw_text;
    window.draw_text = function (x, y, text) {
      if (typeof text === 'string' && text.length > 11 && room_get_name(g_pBuiltIn.get_current_room()) === 'rm_pre_match') {
        var max = display_get_gui_width() * 0.45, w = string_width(text);
        if (w > max) return draw_text_transformed(x, y, text, max / w, max / w, 0);
      }
      return plain.apply(this, arguments);
    };
  }
  window.JudeStart = function (start) {
    var boot = function () { fitNames(); start(); };
    if (st) return fetch(H + st + '/teams.json').then(function (r) { if (!r.ok) throw 0; return r.json(); })
      .then(function (t) { teams = t; boot(); }).catch(function () { location.search = ''; });
    if (q.has('college')) return boot();
    fetch(H + 'states.json').then(function (r) { return r.json(); }).then(chooser).catch(boot);
  };
})();
