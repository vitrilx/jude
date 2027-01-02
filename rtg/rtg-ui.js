(function () {
  'use strict';
  var R = window.RTG, D = window.RTG_DATA, C = R.prepare(D.colleges), KEY = window.JudeRTGKey ? window.JudeRTGKey() : 'jude_rtg';
  var HSQ = new URLSearchParams(location.search).get('hs');
  var S = null, tab = 'home', last = null, asked = false, page = 0;
  var form = {name: '', pos: 'QB', state: HSQ || 'TX', hs: '', stars: 3};
  var app = document.getElementById('app');
  try { var j = localStorage.getItem(KEY); if (j) S = JSON.parse(j); } catch (e) {}
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]; }); }
  function hash(t) { var h = 0; for (var i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) >>> 0; return h; }
  function opponents(state, mine) { var l = (D.hs[state] || []).filter(function (n) { return n !== mine; }), o = []; while (o.length < 5 && l.length) o.push(l.splice(Math.floor(Math.random() * l.length), 1)[0]); return o; }
  function mySchool() { if (S.pro) return D.nfl[S.pro.team].n; return S.phase === 'hs' || S.school == null || S.phase === 'signing' ? S.hs : C[S.school].n; }

  /* ---------- drawing kit ---------- */
  var INK = '#1b2430', NAVY = '#16233f', OR = '#d85a17', GOLD = '#ffd23e', GREEN = '#2f9e44', RED = '#d63a2a', PAPER = '#e9e9e4', GOOD = '#1c6b2e', BAD = '#a82a1c', DIM = '#667';
  function pos(x, y, w, h) { return 'left:' + x + 'px;top:' + y + 'px;width:' + w + 'px;height:' + h + 'px;'; }
  function d(x, y, w, h, inner, st) { return '<div style="' + pos(x, y, w, h) + (st || '') + '">' + (inner == null ? '' : inner) + '</div>'; }
  function T(x, y, w, t, fs, col, al) { fs = fs || 15; return d(x, y, w, fs + 6, t, 'font-size:' + fs + 'px;color:' + (col || INK) + ';text-align:' + (al || 'left') + ';line-height:' + (fs + 4) + 'px;overflow:hidden'); }
  function edge(c, n, drop) { return 'box-shadow:0 -' + n + 'px 0 ' + c + ',0 ' + n + 'px 0 ' + c + ',-' + n + 'px 0 0 ' + c + ',' + n + 'px 0 0 ' + c + (drop ? ',0 ' + drop + 'px 0 rgba(0,0,0,.35)' : '') + ';'; }
  function frame(x, y, w, h, bg, inner, n, drop, extra) { n = n || 3; return d(x + n, y + n, w - 2 * n, h - 2 * n, inner, 'background:' + bg + ';' + edge('#111', n, drop) + (extra || '')); }
  function panel(x, y, w, h, title, col) { return frame(x, y, w, h, PAPER, '', 4, 10) + frame(x, y, w, 34, col || NAVY, title, 4, 0, 'color:#fff;text-align:center;line-height:26px;font-size:15px;'); }
  function B(label, act, v, x, y, w, h, bg, col, fs, off) {
    return '<button data-a="' + act + '" data-v="' + esc(v == null ? '' : v) + '"' + (off ? ' disabled' : '') + ' style="' + pos(x + 3, y + 3, w - 6, h - 6) + 'background:' + (bg || PAPER) + ';color:' + (col || INK) + ';font-size:' + (fs || 16) + 'px;' + edge('#111', 3, 8) + '">' + label + '</button>';
  }
  function hit(act, v, x, y, w, h, bg, inner) { return '<button data-a="' + act + '" data-v="' + esc(v == null ? '' : v) + '" style="' + pos(x + 3, y + 3, w - 6, h - 6) + 'background:' + bg + ';color:' + INK + ';' + edge('#111', 3, 0) + '">' + (inner || '') + '</button>'; }
  function GO(label, act, v, off) { return B(label, act, v, 640, 478, 300, 52, GREEN, '#fff', 20, off); }
  function BACK(act, v) { return B('BACK', act, v, 20, 478, 150, 52); }
  function bar(x, y, w, v, col) {
    var n = Math.floor((w - 4) / 10), on = Math.round(n * Math.max(0, Math.min(100, v)) / 100), cells = '';
    for (var i = 0; i < n; i++) cells += d(2 + i * 10, 2, 8, 14, '', 'background:' + (i < on ? col || GREEN : '#b9b9b2'));
    return d(x, y, n * 10 + 2, 18, cells, 'background:#111');
  }
  function stars(n, red, k) { var h = ''; n = Math.round(n); for (var i = 0; i < 5; i++) if (i < n) h += '<img class="s" alt="" src="rtg/rtg-star' + (red ? 'r' : '') + '.png" style="width:' + 9 * (k || 2) + 'px;height:' + 9 * (k || 2) + 'px">'; return h; }
  function turf(x, y, w, h) { return frame(x, y, w, h, 'repeating-linear-gradient(0deg,#3f8a3a 0 28px,#468f40 28px 56px)', '', 3); }
  function shade(cx, y, w) { var s = 'background:rgba(0,0,0,.3)'; return d(cx - w / 2 + 8, y, w - 16, 4, '', s) + d(cx - w / 2, y + 4, w, 8, '', s) + d(cx - w / 2 + 8, y + 12, w - 16, 4, '', s); }
  function field() { var h = d(0, 0, 960, 540, '', 'background:repeating-linear-gradient(90deg,#3f8a3a 0 80px,#468f40 80px 160px)'); for (var x = 80; x < 960; x += 160) h += d(x, 0, 4, 540, '', 'background:rgba(255,255,255,.35)'); return h; }
  function night() { var h = d(0, 0, 960, 540, '', 'background:#0f1830'); for (var i = 0; i < 26; i++) h += d((i * 173) % 950, (i * 97) % 520, 6, 6, '', 'background:' + [GOLD, '#fff', '#5cc8ff'][i % 3]); return h; }
  function top(title, sub, right, badge) {
    return d(0, 0, 960, 64, '', 'background:' + NAVY + ';border-bottom:4px solid #111') + (badge || mark(mySchool(), 16, 6, 50)) + T(80, 12, 540, title, 20, '#fff') + T(80, 40, 540, sub || '', 12, GOLD) + T(620, 22, 320, right || '', 16, '#fff', 'right');
  }
  function short(n, k) { n = String(n); k = k || 14; return esc(n.length > k ? n.slice(0, k - 1) + '.' : n).toUpperCase(); }

  /* ---------- schools: logos for colleges, block letters for high schools ---------- */
  var hsTeams = window.RTG_HSTEAMS || {};
  function college(name) { return D.colleges.filter(function (c) { return c.n === name; })[0]; }
  var N = D.nfl;
  function inPro() { return !!(S && S.pro); }
  /* in the league a name like "Miami" means the pro team, never the college */
  function proTeam(name) { return inPro() ? N.filter(function (t) { return t.n === name; })[0] : null; }
  function teamName() { return inPro() ? N[S.pro.team].n : C[S.school].n; }
  function initials(n) { var w = String(n).split(/[^A-Za-z]+/).filter(Boolean); return (w.length > 1 ? w[0][0] + w[1][0] : (w[0] || 'H')[0]).toUpperCase(); }
  function tint(name) { var p = proTeam(name); if (p) return '#' + p.k[1]; var c = college(name); if (c && c.k) return '#' + c.k[1]; var t = hsTeams[name]; return t ? t.primary : '#16439c'; }
  /* the real club logo from the game files; letters stand in for the moment it takes to unpack */
  var logos = {}, redraw = null;
  function clubLogo(team) {
    var stem = window.JudeNflStem && window.JudeNflStem(team);
    if (!stem) return null;
    if (logos[stem]) return logos[stem].url;
    var slot = logos[stem] = {url: null}, tries = 0;
    (function load() {
      var art = window.RBC27FranchiseArt;
      if (!art) { if (++tries < 100) setTimeout(load, 200); return; }
      art.logo(stem).then(function (img) {
        var cv = document.createElement('canvas'); cv.width = img.naturalWidth || img.width; cv.height = img.naturalHeight || img.height;
        cv.getContext('2d').drawImage(img, 0, 0); slot.url = cv.toDataURL();
        clearTimeout(redraw); redraw = setTimeout(render, 60);
      }).catch(function (e) { console.warn('[RTG] logo', stem, e); });
    })();
    return null;
  }
  function logoImg(url, x, y, s) { return '<img alt="" src="' + url + '" style="' + pos(x, y, s, s) + 'image-rendering:pixelated;pointer-events:none">'; }
  function mark(name, x, y, s) {
    var pro = proTeam(name), c = pro ? null : college(name);
    if (c && c.logo) return '<img alt="" src="html5game/logos/' + encodeURIComponent(c.logo) + '" style="' + pos(x, y, s, s) + '">';
    var logo = pro && clubLogo(pro);
    if (logo) return logoImg(logo, x, y, s);
    var t = pro ? pro.tla.replace(/\./g, '') : initials(name), col = y === 6 ? '#ffffff' : light(tint(name)) ? '#1d2233' : tint(name), key = 'L' + t + col; /* y 6 = the navy header */
    var art = painted[key] || (painted[key] = (function () { var cv = pixelLetters(t, col, dim(col) ? '#9a9a92' : '#14121c'); return {url: cv.toDataURL(), w: cv.width, h: cv.height}; })());
    var k = pro ? Math.max(0.5, Math.floor(2 * Math.min((s + 8) / art.w, s / art.h)) / 2) : Math.max(1, Math.floor(2 * Math.min(s * 1.45 / art.w, s / art.h)) / 2);
    return '<img alt="" src="' + art.url + '" style="' + pos(x + Math.round((s - art.w * k) / 2), y + Math.round((s - art.h * k) / 2), art.w * k, art.h * k) + 'image-rendering:pixelated">';
  }
  function dim(hex) { var c = rgb(hex); return c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11 < 18; }
  function light(hex) { var c = rgb(hex); return c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11 > 190; }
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

  /* ---------- the game's faces and QB, recolored ---------- */
  var ART = {}, painted = {};
  var SHEETS = ['light_001', 'light_002', 'light_003', 'mix_001', 'dark_001', 'dark_002', 'dark_003', 'dark_004', 'dark_005', 'dark_006', 'dark_007', 'dark_008'];
  var TONES = [[0, 1, 2], [3], [4, 5, 6, 7], [8, 9, 10, 11]];
  var SKIN = [[201, 140, 99], [170, 115, 80], [135, 88, 62], [110, 72, 52]];
  var BUILDS = ['_thin', '', '_bulky'];
  function tone(sheet) { return sheet < 3 ? 0 : sheet === 3 ? 1 : sheet < 8 ? 2 : 3; }
  function rgb(h) { var n = parseInt(String(h).slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function dk(c, f) { return [c[0] * f | 0, c[1] * f | 0, c[2] * f | 0]; }
  function paint(key, img, sx, sy, sw, sh, map) {
    if (painted[key]) return painted[key];
    var c = document.createElement('canvas'); c.width = sw; c.height = sh;
    var g = c.getContext('2d'); g.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
    var im = g.getImageData(0, 0, sw, sh), p = im.data;
    for (var i = 0; i < p.length; i += 4) {
      if (p[i + 3] <= 40) { p[i + 3] = 0; continue; }
      var to = map(p[i], p[i + 1], p[i + 2]); if (to) { p[i] = to[0]; p[i + 1] = to[1]; p[i + 2] = to[2]; }
      p[i + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    return (painted[key] = c.toDataURL());
  }
  /* crop: just the head, for rows in a list */
  function faceURL(f, school, head) {
    var team = rgb(tint(school)), white = [244, 244, 244];
    return paint('f' + f.sheet + '.' + f.k + tint(school) + (head ? 'h' : ''), ART.faces, f.k * 32 + (head ? 5 : 0), f.sheet * 36, head ? 22 : 32, head ? 22 : 36, /* headshot: whole head, chin and the top of the jersey */ function (r, g, b) {
      if (r < 40 && b < 40 && g > 200) return team;
      if (r < 40 && b < 40 && g > 90) return dk(team, 0.65);
      if ((r === 255 && g === 0 && b === 255) || (r > 200 && g < 30 && b < 150)) return white;
    });
  }
  function bodyURL(look, school, jersey) {
    var c = rgb(jersey || tint(school)), skin = SKIN[tone(look.sheet)];
    var M = {'255,0,0': c, '128,0,0': dk(c, 0.65), '128,128,255': c, '0,0,255': skin, '255,0,255': [244, 244, 244], '128,0,128': [186, 186, 194], '0,0,128': c, '0,255,0': c, '0,128,0': dk(c, 0.65), '255,255,0': [30, 30, 34]};
    var img = ART['body' + BUILDS[look.build]];
    return paint('b' + look.build + tone(look.sheet) + (jersey || tint(school)), img, 0, 0, img.width, img.height, function (r, g, b) { return M[r + ',' + g + ',' + b]; });
  }
  function face(f, school, x, y, s) { return '<img alt="" src="' + faceURL(f, school) + '" style="' + pos(x, y, 32 * s, 36 * s) + '">'; }
  function body(look, school, x, y, s) { var i = ART['body' + BUILDS[look.build]]; return '<img alt="" src="' + bodyURL(look, school) + '" style="' + pos(x, y, i.width * s, i.height * s) + '">'; }
  function head(f, school, x, y, s) { s = s || 40; return frame(x, y, s, s, '#a9c7e8', '', 2) + '<img alt="" src="' + faceURL(f, school, true) + '" style="' + pos(x + 2, y + 2, s - 4, s - 4) + '">'; }
  function defaultLook() { return {sheet: 2, k: 0, build: 1, num: 7}; }
  function myLook() { if (S) return S.look || (S.look = defaultLook()); return form.look || (form.look = defaultLook()); }
  function teamFace(name) { var h = hash(name); return {sheet: (h >>> 0) % 12, k: (h >>> 4) % 8}; }

  /* ---------- season numbers ---------- */
  function level() { return S.pro ? (S.pro.playoff ? 'P' : 'N') + S.pro.n : S.phase === 'hs' || S.phase === 'signing' ? 'HS' : 'C' + S.year; }
  function games(lv) { return S.log.filter(function (g) { return g.lv === lv; }); }
  function wl(lv) { var l = games(lv), w = l.filter(function (g) { return g.win; }).length; return w + '-' + (l.length - w); }
  function totals(filter) {
    var t = {games: 0, comp: 0, att: 0, yds: 0, td: 0, int: 0, carries: 0, rushYds: 0, rushTd: 0, rec: 0}, st = S.stats || {};
    Object.keys(st).forEach(function (k) { if (filter(k)) Object.keys(t).forEach(function (n) { t[n] += st[k][n] || 0; }); });
    return t;
  }
  function role() { return S ? S.pos : form.pos; }
  var SUM = ['comp', 'att', 'yds', 'td', 'int', 'carries', 'rushYds', 'rushTd', 'rec', 'tackles', 'sacks', 'returnTd', 'fg', 'fga', 'xp', 'xpa'];
  var ALLPOS = ['QB', 'RB', 'WR', 'TE', 'K', 'EDGE', 'LB', 'CB', 'S'];
  function onK() { return role() === 'K'; }
  function onD() { var r = role(); return r === 'EDGE' || r === 'LB' || r === 'CB' || r === 'S'; }
  function catcher() { var r = role(); return r === 'WR' || r === 'TE'; }
  /* the name the stat rules use */
  function statPos(p) { return p === 'EDGE' ? 'DL' : p === 'CB' ? 'DB' : p; }
  /* the numbers that matter at your position; short = four boxes */
  function statCols(t, short) {
    if (role() === 'RB') return short ? [['CARRIES', t.carries || 0], ['RUSH', t.rushYds || 0], ['REC', t.rec || 0], ['TD', (t.td || 0) + (t.rushTd || 0)]] : [['CARRY', t.carries || 0], ['RUSH', t.rushYds || 0], ['REC', t.rec || 0], ['RECYD', t.yds || 0], ['TD', (t.td || 0) + (t.rushTd || 0)]];
    if (onK()) return [['FG', t.fg || 0], ['TRIES', t.fga || 0], ['XP', t.xp || 0], ['POINTS', (t.fg || 0) * 3 + (t.xp || 0)]];
    if (onD()) return [['TACKLES', t.tackles || 0], ['SACKS', t.sacks || 0], ['INT', t.int || 0], ['TD', t.returnTd || 0]];
    if (catcher()) return [['CATCH', t.rec || 0], ['YARDS', t.yds || 0], ['AVG', t.rec ? (t.yds / t.rec).toFixed(1) : 0], ['TD', t.td || 0]];
    return [['COMP', (t.comp || 0) + '/' + (t.att || 0)], ['YARDS', t.yds || 0], ['TD', t.td || 0], ['INT', t.int || 0]];
  }
  function careerTop(c) { if (onK()) return [['GAMES', c.games], ['FG', c.fg || 0], ['POINTS', (c.fg || 0) * 3 + (c.xp || 0)]]; if (onD()) return [['GAMES', c.games], ['TACKLES', c.tackles || 0], ['SACKS', c.sacks || 0]]; return role() === 'QB' ? [['GAMES', c.games], ['YARDS', c.yds], ['TD', c.td]] : role() === 'RB' ? [['GAMES', c.games], ['RUSH', c.rushYds], ['TD', c.td + c.rushTd]] : [['GAMES', c.games], ['YARDS', c.yds], ['TD', c.td]]; }
  function careerLow(c) { if (onK()) return [['TRIES', c.fga || 0], ['XP', c.xp || 0]]; if (onD()) return [['INT', c.int || 0], ['TD', c.returnTd || 0]]; return role() === 'QB' ? [['COMP', c.comp], ['ATT', c.att], ['INT', c.int]] : role() === 'RB' ? [['CARRY', c.carries], ['REC', c.rec], ['RECYD', c.yds]] : [['CATCH', c.rec], ['AVG', c.rec ? (c.yds / c.rec).toFixed(1) : 0], ['LONG TD', c.td]].slice(0, 2); }
  function statrow(x, y, w, vals) {
    var cw = Math.floor(w / vals.length);
    return vals.map(function (v, i) { return T(x + i * cw, y, cw, v[0], 10, DIM, 'center') + T(x + i * cw, y + 16, cw, v[1], String(v[1]).length * 17 < cw ? 18 : 12, INK, 'center'); }).join('');
  }
  function line(x, y, w) { return d(x, y, w, 3, '', 'background:#c9c9c2'); }
  function depthList() {
    var yrs = ['FR', 'SO', 'JR', 'SR'];
    var list = R.ladder(S).map(function (r) { return {n: r.name, o: r.ovr, y: yrs[Math.min(3, r.yr - 1)]}; });
    list.splice(Math.min(list.length, R.depth(S).rank - 1), 0, {n: S.name, o: S.ovr, y: yrs[Math.min(3, S.year - 1)], me: 1});
    return list;
  }
  function schedule() {
    if (!S.sched || S.sched.key !== S.year + ':' + S.school) {
      var pool = C.filter(function (c) { return c.id !== S.school && Math.abs(c.p - S.prest) <= 1; }), l = [];
      while (l.length < 12 && pool.length) l.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0].id);
      S.sched = {key: S.year + ':' + S.school, l: l};
    }
    return S.sched.l;
  }
  function nextOpp() { var l = schedule(), c = C[l[(S.week - 1) % l.length]]; S.next = {n: c.n, p: c.p}; return c.n; }
  function news(x, y, w, n) { return (S.news.length ? S.news.slice(0, n) : ['NOTHING YET.']).map(function (t, i) { return T(x, y + i * 22, w, short(t, Math.floor(w / 12)), 11, i ? DIM : INK); }).join(''); }

  var COACHES = ['DAWSON', 'PRUITT', 'MARSH', 'OKAFOR', 'LANDRY', 'BOONE', 'SALAZAR', 'WHITLOCK', 'HARDIN', 'MCCRAY', 'VOSS', 'BELLAMY'];
  function coachName() { return COACHES[(hash(teamName()) >>> 0) % COACHES.length]; }
  function coachFace() { var h = hash('coach ' + teamName()) >>> 0; return {sheet: h % 12, k: (h >>> 5) % 8}; }
  function toughness() { var l = S ? R.hardness(S).level : 0; return l === 4 ? '  &middot;  EXTREME' : l === 3 ? '  &middot;  HARD' : ''; }
  function score(g) { return g.pts ? ' ' + g.pts[0] + '-' + g.pts[1] : ''; }
  function headline(p) {
    var l = p.line, who = esc(S.name.trim().split(/\s+/).pop()).toUpperCase();
    if (!l) return p.win ? 'THE TEAM WINS WITHOUT YOU' : 'A LONG NIGHT ON THE SIDELINE';
    if (onK()) return l.fg ? who + ' HITS ' + l.fg + ' OF ' + (l.fga || l.fg) : p.win ? who + ' WATCHES A WIN' : 'QUIET NIGHT FOR ' + who;
    if (onD()) {
      if (l.int) return who + ' PICKS IT OFF';
      if (l.sacks >= 2) return who + ' GETS ' + l.sacks + ' SACKS';
      if (l.tackles >= 6) return who + ' IS EVERYWHERE: ' + l.tackles + ' TACKLES';
      return p.win ? who + ' HOLDS THE LINE' : 'LONG NIGHT FOR ' + who;
    }
    if (role() !== 'QB') {
      var all = (l.td || 0) + (l.rushTd || 0);
      if (all >= 3) return who + ' SCORES ' + all + ' TIMES';
      if (role() === 'RB' && l.rushYds >= 100) return who + ' RUNS FOR ' + l.rushYds;
      if (catcher() && l.yds >= 100) return who + ' HAULS IN ' + l.yds;
      if (all) return who + ' FINDS THE END ZONE';
      return p.win ? who + ' DOES HIS PART' : 'QUIET NIGHT FOR ' + who;
    }
    if (l.int >= 3) return who + ' THROWS ' + l.int + ' PICKS';
    if (l.td >= 4) return who + ' GOES OFF: ' + l.td + ' TOUCHDOWNS';
    if (l.yds >= 250) return who + ' AIRS IT OUT FOR ' + l.yds;
    if (p.win && !l.int) return 'CLEAN GAME FROM ' + who;
    if (p.win) return who + ' FINDS A WAY';
    return l.td >= 2 ? who + ' FIGHTS IN A LOSS' : 'QUIET NIGHT FOR ' + who;
  }
  function award(year) {
    var t = totals(function (k) { return k === 'C' + year; });
    if (t.games < 8) return '';
    if (onK()) { var fg = t.fg || 0, pct = fg / (t.fga || 1); return fg >= 18 && pct >= 0.85 ? 'ALL-AMERICAN' : fg >= 10 && pct >= 0.75 ? 'ALL-CONFERENCE' : ''; }
    if (onD()) { var k = t.tackles || 0, big = (t.sacks || 0) + (t.int || 0); return k >= 70 && big >= 12 ? 'ALL-AMERICAN' : k >= 45 && big >= 7 ? 'ALL-CONFERENCE' : ''; }
    if (role() !== 'QB') { var y = t.yds + t.rushYds, s = t.td + t.rushTd; return y >= 1600 && s >= 14 ? 'ALL-AMERICAN' : y >= 1100 && s >= 9 ? 'ALL-CONFERENCE' : ''; }
    if (t.yds >= 3000 && t.td >= 30) return 'ALL-AMERICAN';
    if (t.yds >= 2200 && t.td >= 18) return 'ALL-CONFERENCE';
    if (year === 1 && t.yds >= 1500) return 'FRESHMAN ALL-AMERICAN';
    return '';
  }

  /* ---------- settings: kept apart from the career, applied only to Road to Glory matches ---------- */
  var CHOICES = [
    ['len', 'QUARTERS', [[-1, '1 MIN'], [0, '2 MIN'], [1, '3 MIN'], [3, '5 MIN']]],
    ['diff', 'DIFFICULTY', [[1, 'EASY'], [2, 'MEDIUM'], [3, 'HARD'], [4, 'EXTREME']]],
    ['sound', 'SOUND', [[0, 'OFF'], [1, 'EFFECTS'], [2, '+ MUSIC']]],
    ['weather', 'WEATHER', [[1, 'ON'], [0, 'OFF']]],
    ['replays', 'REPLAYS', [[1, 'ON'], [0, 'OFF']]],
    ['aim', 'AIMING', [[0, 'NORMAL'], [1, 'INVERTED']]],
    ['drag', 'DRAG TO RUN', [[1, 'ON'], [0, 'OFF']]],
    ['dir', 'DRIVE DIRECTION', [[-1, 'LEFT'], [1, 'RIGHT'], [0, 'BOTH']]],
    ['zoom', 'CAM ZOOM', [[2, 'NORMAL'], [1, 'CLOSE'], [0, 'CLOSEST'], [3, 'WIDE']]],
    ['guides', 'GAMEPAD GUIDES', [[1, 'ON'], [0, 'OFF']]],
    ['lines', 'SCANLINES', [[1, 'ON'], [0, 'OFF']]]
  ];
  /* until you pick one here, these show what the game's own Options say */
  var GAME = {replays: 'op_replays', aim: 'op_invert_throw', guides: 'op_gamepad_guides', lines: 'op_scanlines'};
  function gameOption(key, fallback) {
    try {
      var v = window.ds_map_find_value(window.GetWithArray(window.YYASSET_REF(0x62))[0].gmlmap_options, GAME[key]);
      if (v === undefined) return fallback;
      return key === 'aim' ? (Number(v) === 1 ? 1 : 0) : Number(v) ? 1 : 0;
    } catch (e) { return fallback; }
  }
  function prefs() {
    var p = {len: 0, diff: 2, sound: 1, weather: 1, drag: 1, dir: 1}, saved = null;
    var start = {replays: 1, aim: 0, guides: 1, lines: 0};
    for (var key in start) p[key] = gameOption(key, start[key]);
    try { saved = JSON.parse(localStorage.getItem('jude_rtg_settings')); } catch (e) {}
    CHOICES.forEach(function (c) { if (saved && c[2].some(function (o) { return o[0] === saved[c[0]]; })) p[c[0]] = saved[c[0]]; });
    return p;
  }
  function setPref(key, value) {
    if (key === 'zoom') { try { localStorage.setItem('rbc27_zoom', value); } catch (e) {} if (window.rbSetZoom) window.rbSetZoom(value); return; }
    var p = {}; try { p = JSON.parse(localStorage.getItem('jude_rtg_settings')) || {}; } catch (e) {}
    p[key] = value; try { localStorage.setItem('jude_rtg_settings', JSON.stringify(p)); } catch (e) {} }
  function settings() {
    var p = prefs(), floor = S ? R.hardness(S).level : R.hardness({startStars: form.stars, phase: 'hs'}).level;
    var h = field() + top('SETTINGS', 'ROAD TO GLORY MATCHES', '', mark(S ? mySchool() : form.hs, 16, 6, 50)) + panel(20, 84, 920, 378, 'MATCH OPTIONS');
    CHOICES.forEach(function (c, i) {
      var x = i < 6 ? 40 : 488, y = 120 + (i % 6) * 56, w = Math.floor(432 / c[2].length);
      h += T(x, y, 270, c[1], 12);
      c[2].forEach(function (o, k) {
        var locked = c[0] === 'diff' && floor && o[0] < floor, on = c[0] === 'diff' && floor ? o[0] === Math.max(floor, p.diff) : p[c[0]] === o[0];
        h += B(o[1], 'opt', c[0] + ':' + o[0], x + k * w, y + 15, w - 8, 32, on ? GOLD : PAPER, INK, 12, locked);
      });
      if (c[0] === 'diff' && floor) h += T(x + 150, y + 2, 282, 'YOUR STARS SET A MINIMUM', 9, BAD);
    });
    return h + BACK('tab', S ? 'player' : 'home');
  }

  /* ---------- screens ---------- */
  function options(list, cur) { return list.map(function (x) { return '<option' + (x === cur ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join(''); }
  function creation() {
    var list = D.hs[form.state] || [];
    if (list.indexOf(form.hs) < 0) form.hs = list[0];
    var t = R.STARS[form.stars], L = myLook();
    var h = field() + top('ROAD TO GLORY', 'NEW ' + POSNAME[form.pos], 'SENIOR YEAR', mark(form.hs, 16, 6, 50));
    h += panel(20, 84, 452, 378, 'YOUR ' + form.pos) + turf(36, 128, 420, 190) + face(L, form.hs, 80, 136, 4) + shade(336, 270, 70) + body(L, form.hs, 297, 214, 4) + B('CUSTOMIZE LOOK', 'tab', 'custom', 148, 286, 196, 40, GOLD, INK, 12);
    ALLPOS.forEach(function (p, i) { h += B(p, 'pos', p, 232 + (i % 5) * 44, 134 + Math.floor(i / 5) * 38, 42, 34, form.pos === p ? GOLD : PAPER, INK, p.length > 2 ? 9 : 12); });
    h += T(40, 340, 80, 'NAME', 13) + '<input data-f="name" maxlength="16" placeholder="YOUR NAME" value="' + esc(form.name) + '" style="' + pos(130, 332, 324, 34) + '">';
    h += T(40, 382, 80, 'STATE', 13) + '<select data-f="state" style="' + pos(130, 374, 324, 34) + '">' + options(Object.keys(D.hs).sort(), form.state) + '</select>';
    h += T(40, 424, 80, 'SCHOOL', 13) + '<select data-f="hs" style="' + pos(130, 416, 324, 34) + '">' + options(list, form.hs) + '</select>';
    h += panel(488, 84, 452, 378, 'HOW GOOD ARE YOU?', OR);
    ['UNDERDOG', 'OVERLOOKED', 'SOLID RECRUIT', 'BLUE CHIP', 'ELITE'].forEach(function (n, i) {
      var y = 130 + i * 54, on = form.stars === i + 1;
      h += B('', 'stars', i + 1, 504, y, 420, 46, on ? GOLD : PAPER) + T(524, y + 14, 230, n) + T(700, y + 13, 210, stars(i + 1), 16, INK, 'right');
    });
    h += T(488, 410, 452, t.ovr + ' OVERALL', 20, INK, 'center') + T(488, 438, 452, short(t.blurb, 62), 9, DIM, 'center');
    return h + BACK('menu') + B('SETTINGS', 'tab', 'settings', 182, 478, 170, 52, PAPER, INK, 14) + GO('START SEASON', 'start');
  }
  function custom() {
    var L = myLook(), school = S ? mySchool() : form.hs, h = field() + top('CUSTOMIZE', (S ? S.name : form.name || 'YOUR ' + form.pos).toUpperCase(), '#' + L.num, mark(school, 16, 6, 50)), t = tone(L.sheet);
    h += panel(20, 84, 300, 378, 'PREVIEW', OR) + turf(36, 128, 268, 250) + face(L, school, 74, 140, 6) + turf(36, 386, 130, 64) + head(L, school, 77, 394, 48) + turf(174, 386, 130, 64) + shade(239, 432, 56) + body(L, school, 214, 389, 3);
    h += panel(336, 84, 604, 378, 'FACE');
    ['SKIN 1', 'SKIN 2', 'SKIN 3', 'SKIN 4'].forEach(function (n, i) { h += B(n, 'skin', i, 352 + i * 146, 126, 136, 40, i === t ? GOLD : PAPER, INK, 13); });
    var cells = []; TONES[t].forEach(function (s) { for (var k = 0; k < 8; k++) cells.push({sheet: s, k: k}); });
    var pages = Math.ceil(cells.length / 8), pg = Math.min(page, pages - 1);
    cells.slice(pg * 8, pg * 8 + 8).forEach(function (f, i) {
      var x = 352 + (i % 4) * 136, y = 174 + Math.floor(i / 4) * 100, on = f.sheet === L.sheet && f.k === L.k;
      h += hit('face', f.sheet + '.' + f.k, x, y, 126, 92, on ? GOLD : '#a9c7e8') + '<img alt="" src="' + faceURL(f, school, true) + '" style="' + pos(x + 19, y + 3, 88, 88) + 'pointer-events:none">';
    });
    h += B('&lt;', 'page', -1, 896, 174, 36, 92, PAPER, INK, 16, pg === 0) + B('&gt;', 'page', 1, 896, 274, 36, 92, PAPER, INK, 16, pg >= pages - 1);
    h += T(352, 380, 200, 'JERSEY NUMBER', 11, DIM) + B('-', 'num', -1, 352, 402, 46, 46) + frame(404, 402, 70, 46, '#fff', String(L.num), 3, 0, 'text-align:center;font-size:20px;line-height:40px;') + B('+', 'num', 1, 480, 402, 46, 46);
    h += T(560, 380, 200, 'BUILD', 11, DIM);
    ['THIN', 'NORMAL', 'BIG'].forEach(function (n, i) { h += B(n, 'build', i, 560 + i * 126, 402, 116, 46, L.build === i ? GOLD : PAPER, INK, 14); });
    return h + B('RANDOM', 'random', '', 186, 478, 190, 52) + GO('SAVE LOOK', 'tab', 'home');
  }
  function hsHome() {
    var opp = S.opps[S.week] || 'TBD';
    var h = field() + top(S.hs.toUpperCase(), 'SENIOR YEAR  &middot;  WEEK ' + (S.week + 1) + ' OF 5  &middot;  ' + wl('HS'), stars(S.stars));
    h += panel(20, 84, 452, 244, 'GAME DAY' + toughness(), OR) + mark(S.hs, 70, 138, 90) + mark(opp, 332, 138, 90) + T(196, 166, 100, 'VS', 30, INK, 'center') + T(36, 244, 200, short(S.hs, 15), 13, INK, 'center') + T(256, 244, 200, short(opp, 15), 13, INK, 'center') + line(36, 272, 420);
    for (var i = 0; i < 5; i++) { var g = games('HS')[i], x = 40 + i * 84; h += T(x, 282, 76, 'WK ' + (i + 1), 10, i === S.week ? BAD : DIM, 'center') + T(x, 300, 76, g ? (g.win ? 'W' : 'L') + score(g) : i === S.week ? 'NEXT' : '-', g && g.pts ? 10 : 14, g ? (g.win ? GOOD : BAD) : INK, 'center'); }
    h += panel(488, 84, 452, 244, 'RECRUITING  &middot;  ' + S.offers.length + ' OFFERS');
    var ids = S.offers.concat(S.targets.filter(function (i) { return S.offers.indexOf(i) < 0; })).slice(0, 4);
    if (!ids.length) h += T(488, 200, 452, 'NO SCHOOLS YET. TAP RECRUITING.', 13, DIM, 'center');
    ids.forEach(function (id, i) {
      var c = C[id], y = 130 + i * 48, has = S.offers.indexOf(id) >= 0;
      h += mark(c.n, 506, y, 38) + T(554, y + 4, 180, short(c.n, 14), 14) + T(554, y + 24, 180, stars(c.p, false, 1), 9) + bar(740, y + 10, 100, has ? 100 : 100 * S.tape / R.assessed(S, c), has ? GOLD : GREEN) + T(846, y + 12, 80, has ? 'OFFER' : '', 12, GOOD, 'right');
    });
    var tt = totals(function (k) { return k === 'HS'; });
    h += panel(20, 344, 452, 118, 'SENIOR SEASON') + statrow(32, 390, 428, statCols(tt).concat([['TAPE', S.tape]])) + T(20, 436, 452, 'YOUR STAT LINE IS YOUR TAPE', 10, DIM, 'center');
    h += panel(488, 344, 452, 118, 'NEWS', OR) + news(504, 390, 424, 3);
    return h + BACK('menu') + B('RECRUITING', 'tab', 'recruit', 182, 478, 170, 52, PAPER, INK, 14) + B(S.pos === 'QB' ? 'MY QB' : 'PLAYER', 'tab', 'player', 362, 478, 110, 52, PAPER, INK, 14) + B('SIM', 'sim', opp, 500, 478, 110, 52) + GO('PLAY WEEK ' + (S.week + 1), 'play', opp);
  }
  function pager(n, per) { var pages = Math.max(1, Math.ceil(n / per)); page = Math.min(page, pages - 1); return B('&lt;', 'page', -1, 756, 478, 56, 52, PAPER, INK, 16, page === 0) + T(814, 496, 68, (page + 1) + '/' + pages, 13, '#fff', 'center') + B('&gt;', 'page', 1, 884, 478, 56, 52, PAPER, INK, 16, page >= pages - 1); }
  function recruiting() {
    var q = (S.filter || '').toLowerCase();
    var list = C.filter(function (c) { return !q || c.n.toLowerCase().indexOf(q) >= 0; }).sort(function (a, b) { return (S.targets.indexOf(b.id) >= 0) - (S.targets.indexOf(a.id) >= 0) || (b.st === S.state) - (a.st === S.state) || b.p - a.p; });
    var pg = pager(list.length, 5);
    var h = field() + top('RECRUITING', 'TARGETS ' + S.targets.length + '/8  &middot;  TAPE ' + S.tape, S.offers.length + ' OFFERS') + panel(20, 84, 920, 378, 'SCHOOLS');
    list.slice(page * 5, page * 5 + 5).forEach(function (c, i) {
      var y = 130 + i * 65, need = R.assessed(S, c), has = S.offers.indexOf(c.id) >= 0, on = S.targets.indexOf(c.id) >= 0;
      h += mark(c.n, 36, y + 2, 46) + T(94, y + 6, 300, short(c.n, 18), 16) + T(94, y + 30, 300, stars(c.p, false, 1), 9) + bar(400, y + 14, 240, has ? 100 : 100 * S.tape / need, has ? GOLD : GREEN) + T(400, y + 36, 240, has ? 'SCHOLARSHIP OFFERED' : 'TAPE ' + S.tape + ' OF ' + need + (R.winsNeeded(S, c) ? '  &middot;  ' + R.winsNeeded(S, c) + ' WINS' : ''), 9, DIM);
      h += B(on ? 'TARGETED' : 'TARGET', 'target', c.id, 760, y + 2, 160, 46, on ? GOLD : PAPER, INK, 14, !on && S.targets.length >= 8);
      if (has) h += T(650, y + 16, 100, 'OFFER', 14, GOOD, 'center');
      if (i < 4) h += line(32, y + 56, 896);
    });
    return h + BACK('tab', 'home') + '<input data-f="filter" placeholder="SEARCH + ENTER" value="' + esc(S.filter || '') + '" style="' + pos(186, 484, 320, 40) + '">' + pg;
  }
  function signing() {
    var pg = S.offers.length > 3 ? pager(S.offers.length, 3) : ''; if (!pg) page = 0;
    var h = field() + top('SIGNING DAY', 'PICK ONE. NO TAKING IT BACK.', S.ovr + ' OVR');
    S.offers.slice(page * 3, page * 3 + 3).forEach(function (id, i) {
      var c = C[id], x = 20 + i * 313 + (3 - Math.min(3, S.offers.length - page * 3)) * 156, need = Math.round(60 + c.p * 5.6), role = S.ovr >= need ? 'READY' : S.ovr >= need - 6 ? 'CLOSE' : 'BACKUP';
      h += panel(x, 84, 294, 378, short(c.n, 17), tint(c.n)) + mark(c.n, x + 72, 134, 150) + T(x, 296, 294, stars(c.p, false, 3), 26, INK, 'center') + T(x, 336, 294, 'THEIR STARTER  ' + need + ' OVR', 11, DIM, 'center') + T(x, 364, 294, role, 20, INK, 'center') + (id === S.walkOn ? T(x, 390, 294, 'WALK-ON SPOT', 10, BAD, 'center') : '') + B('SIGN HERE', 'sign', id, x + 22, 408, 250, 44, GOLD);
    });
    return h + BACK('menu') + pg;
  }
  function gauges(x, y, step) {
    return [['COACH TRUST', S.trust, Math.round(S.trust)], ['HEALTH', S.health, Math.round(S.health)], ['FITNESS', S.fit, Math.round(S.fit)], ['LEADERSHIP', S.leader, Math.round(S.leader)], ['BRAND', S.brand, Math.round(S.brand)]].concat(inPro() ? [] : [['GPA', S.gpa * 25, S.gpa.toFixed(1)]]).map(function (r, i) {
      var yy = y + i * step, low = r[0] === 'GPA' ? r[1] < 55 : r[1] < 30;
      return T(x, yy + 3, 130, r[0], 11) + bar(x + 132, yy, 232, r[1], low ? RED : GREEN) + T(x + 370, yy + 3, 48, r[2], 12, INK, 'right');
    }).join('');
  }
  function eventScreen(ev, opp) {
    var fill = function (t) { return esc(t.replace(/\$school/g, C[S.school].n).replace(/\$opp/g, opp).replace(/\$coach/g, coachName()).replace(/\$name|\$last/g, S.name).replace(/\$gpa/g, S.gpa.toFixed(1)).replace(/\$brand/g, 'a local sponsor').replace(/\$pay/g, '$500').replace(/\$gf/g, 'Jordan')).toUpperCase(); };
    var NAMES = {coach: 'COACH TRUST', team: 'TEAM', clout: 'BRAND', fans: 'FANS', energy: 'HEALTH', gpa: 'GPA', money: 'CASH', xp: 'XP'};
    var h = field() + top(esc(ev.title).toUpperCase(), 'WEEK ' + S.week, 'COACH TRUST ' + Math.round(S.trust) + '%');
    h += panel(20, 84, 280, 378, 'COACH ' + coachName()) + turf(36, 128, 248, 316) + face(coachFace(), C[S.school].n, 64, 200, 6);
    var words = fill(ev.text).split(' '), lines = [''];
    words.forEach(function (w) { if ((lines[lines.length - 1] + ' ' + w).length > 38) lines.push(w); else lines[lines.length - 1] += (lines[lines.length - 1] ? ' ' : '') + w; });
    h += panel(316, 84, 624, 244, 'WHAT HAPPENED', OR) + lines.slice(0, 8).map(function (l, i) { return T(340, 134 + i * 23, 590, l, 14); }).join('');
    ['a', 'b'].forEach(function (k, i) {
      var y = 344 + i * 60, fx = ev[k].fx || {};
      var tags = Object.keys(fx).filter(function (n) { return NAMES[n] && fx[n]; }).map(function (n) { return '<span style="color:' + (fx[n] > 0 ? GOOD : BAD) + '">' + NAMES[n] + (fx[n] > 0 ? ' +' : ' -') + '</span>'; }).join('  ');
      h += B('', 'choose', k, 316, y, 624, 52, i ? PAPER : GOLD) + T(336, y + 8, 590, fill(ev[k].label), 14) + T(336, y + 30, 590, tags, 10);
    });
    return h;
  }
  function collegeHome() {
    var opp = nextOpp(), ev = S.event && window.RTG_EVENTS.filter(function (e) { return e.id === S.event; })[0];
    if (ev) return eventScreen(ev, opp);
    var dp = R.depth(S), mine = C[S.school].n, can = dp.role === 'STARTER' && !S.hurtWeeks && S.gpa >= 2, why = S.hurtWeeks ? 'INJURED' : S.gpa < 2 ? 'INELIGIBLE' : dp.role;
    var h = field() + top(mine.toUpperCase(), 'YEAR ' + S.year + '  &middot;  WEEK ' + S.week + '  &middot;  ' + wl('C' + S.year), 'NIL $' + S.money.toLocaleString('en-US'));
    h += panel(20, 84, 452, 244, 'GAME DAY' + toughness(), OR) + mark(mine, 56, 130, 100) + mark(opp, 336, 130, 100) + T(196, 160, 100, 'VS', 30, INK, 'center') + T(20, 238, 226, short(mine, 15), 12, INK, 'center') + T(246, 238, 226, short(opp, 15), 12, INK, 'center') + line(36, 262, 420) + T(36, 272, 200, 'OPPONENT', 11, DIM) + T(236, 270, 220, stars(S.next.p, true), 16, INK, 'right') + T(36, 298, 420, can ? 'YOU ARE STARTING' : 'YOU ARE NOT PLAYING: ' + why, 12, can ? GOOD : BAD);
    var all = depthList(), at = all.findIndex(function (r) { return r.me; }), from = at >= 3 ? at - 2 : 0;
    var b = S.battle, hint = b ? b.w + '-' + b.l : S.verdict ? why : dp.rank > 1 && !S.lock && S.ovr < R.battleNeed(S) ? why + '  &middot;  BATTLE AT ' + R.battleNeed(S) + ' OVR' : why;
    h += panel(488, 84, 452, 244, S.pos + ' ROOM  &middot;  ' + hint, b ? RED : null);
    all.slice(from, from + 4).forEach(function (r, k) {
      var y = 128 + k * 49;
      if (r.me) h += frame(500, y - 1, 428, 49, GOLD, '', 2);
      h += T(512, y + 13, 30, from + k + 1, 14) + head(r.me ? myLook() : teamFace(r.n), mine, 540, y, 48) + T(596, y + 13, 200, short(r.n, 16), 14) + T(800, y + 15, 40, r.y, 11, DIM) + T(860, y + 13, 56, r.o, 15, INK, 'right');
    });
    h += panel(20, 344, 452, 118, 'NEWS') + news(36, 390, 424, 3);
    h += panel(488, 344, 452, 118, 'COACH TRUST  ' + Math.round(S.trust) + '%', OR) + bar(508, 392, 412, S.trust, S.trust < 30 ? RED : S.trust < 60 ? '#d99a00' : GREEN) + T(488, 424, 452, 'HEALTH ' + Math.round(S.health) + '  &middot;  GPA ' + S.gpa.toFixed(1) + '  &middot;  ' + S.ovr + ' OVR', 11, DIM, 'center');
    h += B('BACK', 'menu', '', 20, 478, 100, 52, PAPER, INK, 13);
    [['AGENDA', 'agenda'], ['PRACTICE', 'practice'], [S.pos === 'QB' ? 'MY QB' : 'PLAYER', 'player'], ['SEASON', 'schedule']].forEach(function (b, i) { h += B(b[0], 'tab', b[1], 124 + i * (can ? 100 : 128), 478, can ? 98 : 124, 52, PAPER, INK, 11); });
    if (b && !b.done && !S.hurtWeeks) can = false;
    else if (b || S.verdict) h += B(b ? 'BATTLE' : 'RESULT', 'tab', 'battle', 832, 84, 108, 34, GOLD, INK, 12);
    if (can) h += B('SIM', 'sim', opp, 528, 478, 108, 52);
    if (b && !b.done && !S.hurtWeeks) return h + GO('POSITION BATTLE', 'tab', 'battle');
    return h + GO(can ? 'PLAY GAME' : 'WATCH GAME', can ? 'play' : 'sim', opp);
  }
  function battleScreen() {
    var b = S.battle, v = !b && S.verdict, mine = teamName();
    if (!b && !v) { tab = 'home'; return inPro() ? proHome() : collegeHome(); }
    var name = b ? b.name : v.name, last = b ? b.last : v.last, w = b ? b.w : v.w, l = b ? b.l : v.l, def = b ? b.defending : v.defending;
    var rival = S.rivals.filter(function (r) { return r.name === name; })[0] || {ovr: S.ovr};
    var h = field() + top('POSITION BATTLE', mine.toUpperCase() + '  &middot;  WEEK ' + S.week, def ? 'DEFEND YOUR SPOT' : b ? 'WIN THE #' + (b.spot - 1 || 1) + ' SPOT' : 'RESULT');
    [[20, 'YOU', myLook(), S.name, S.ovr, w, GREEN], [590, def ? 'CHALLENGER' : 'AHEAD OF YOU', teamFace(name), name, rival.ovr, l, RED]].forEach(function (p) {
      h += panel(p[0], 84, 350, 290, p[1], p[6]) + head(p[2], mine, p[0] + 111, 130, 128) + T(p[0], 270, 350, short(p[3], 18), 17, INK, 'center') + T(p[0], 298, 350, p[4] + ' OVR', 13, DIM, 'center');
      for (var i = 0; i < 3; i++) h += frame(p[0] + 95 + i * 56, 328, 48, 32, i < p[5] ? GOLD : '#b9b9b2', i < p[5] ? 'WIN' : '', 2, 0, 'text-align:center;line-height:26px;font-size:11px;');
    });
    h += T(380, 190, 200, 'VS', 40, '#fff', 'center') + T(380, 250, 200, 'WIN 2 OF 3', 14, GOLD, 'center');
    var msg = v ? (v.won ? (def ? 'YOU HELD YOUR SPOT' : v.spot === 1 ? 'YOU ARE THE NEW STARTER' : 'YOU MOVED UP TO #' + v.spot) : 'YOU ARE #' + v.spot + ' ON THE DEPTH CHART') : b.done ? 'NEXT REP IS NEXT WEEK' : 'THIS WEEK: ' + drillNow().name + '. ' + 'BEAT ' + R.battleTarget(S) + '.';
    h += panel(20, 388, 920, 74, last ? (last.won ? 'YOU WON THE REP' : 'HE WON THE REP') + ':  ' + last.you + ' &middot; ' + last.him : 'THREE DRILLS, ONE A WEEK', last ? (last.won ? GREEN : RED) : NAVY);
    h += T(20, 432, 920, msg, 13, v ? (v.won ? GOOD : BAD) : INK, 'center');
    if (v) return h + GO('CONTINUE', 'closeBattle', '');
    if (b.done || S.hurtWeeks) return h + BACK('tab', 'home');
    return h + BACK('tab', 'home') + B('PRACTICE', 'tab', 'practice', 186, 478, 180, 52, PAPER, INK, 14, S.practiced) + B('SIM REP', 'simRep', '', 450, 478, 170, 52) + GO('START DRILL', 'drillGo', '');
  }
  /* one drill a week, played in the real game (rtg-match.js runs it) */
  var DRILLS = [{name: 'ROUTE THROWS'}, {name: 'TARGET PRACTICE'}, {name: 'SCRAMBLE LANE'}];
  var SKILL_DRILLS = {RB: [{name: 'HIT THE HOLE'}, {name: 'CHECKDOWN'}, {name: 'THE GAUNTLET'}], WR: [{name: 'ONE ON ONE'}, {name: 'SOFT SPOT'}, {name: 'AFTER THE CATCH'}]};
  function drillNow() { var b = S.battle; if (onK()) return {name: 'FIELD GOALS'}; if (onD()) return {name: 'FILM GRADE'}; return (SKILL_DRILLS[S.pos === 'TE' ? 'WR' : S.pos] || DRILLS)[(b.w + b.l) % 3]; }

  function agenda() {
    var used = Object.keys(S.plan).reduce(function (t, k) { return t + S.plan[k]; }, 0);
    var h = field() + top('WEEKLY AGENDA', teamName().toUpperCase() + '  &middot;  ' + (inPro() ? R.proName(S) : 'WEEK ' + S.week), 'HOURS LEFT ' + (R.ENERGY - used) / 10) + panel(20, 84, 612, 378, 'HOW WILL YOU SPEND YOUR WEEK?');
    [inPro() ? ['acad', 'FILM ROOM', 'COACH TRUST'] : ['acad', 'CLASS', 'KEEP GPA OVER 2.0'], ['lead', 'TEAM TIME', 'LEADERSHIP AND COACH TRUST'], ['health', 'REST', 'FEWER INJURIES'], ['fit', 'WEIGHT ROOM', 'FASTER SKILL POINTS'], ['brand', inPro() ? 'SPONSORS' : 'NIL WORK', 'CASH AND FOLLOWERS']].forEach(function (r, i) {
      var y = 130 + i * 65, v = S.plan[r[0]] / 10;
      h += T(40, y + 6, 230, r[1], 16) + T(40, y + 30, 270, r[2], 9, DIM) + B('-', 'plan', r[0] + ':-10', 318, y + 6, 46, 42) + B('+', 'plan', r[0] + ':10', 572, y + 6, 46, 42, GOLD);
      for (var k = 0; k < 6; k++) h += frame(378 + k * 31, y + 16, 24, 24, k < v ? GREEN : '#b9b9b2', '', 2);
      if (i < 4) h += line(36, y + 58, 580);
    });
    h += panel(648, 84, 292, 378, 'WHERE YOU STAND', OR);
    [['COACH TRUST', Math.round(S.trust)], ['HEALTH', Math.round(S.health)], ['FITNESS', Math.round(S.fit)], ['LEADERSHIP', Math.round(S.leader)], ['BRAND', Math.round(S.brand)]].concat(inPro() ? [] : [['GPA', S.gpa.toFixed(1)]]).forEach(function (r, i) { var y = 140 + i * 50; h += T(668, y + 4, 170, r[0], 13) + T(840, y, 80, r[1], 18, INK, 'right'); });
    return h + BACK('tab', 'home') + GO('DONE', 'tab', 'home');
  }
  function practice() {
    var h = field() + top('PRACTICE', S.practiced && last ? short(last.text, 60) : 'ONE SESSION A WEEK', S.practiced ? 'DONE THIS WEEK' : '1 SESSION LEFT') + panel(20, 84, 920, 378, 'HOW HARD DO YOU GO?', OR);
    [['safe', 'SAFE', 'BETTER ODDS', 'SMALL GAIN', 'NO HEALTH COST', GOOD], ['normal', 'HARD', 'EVEN ODDS', 'NORMAL GAIN', 'NO HEALTH COST', '#8a5a00'], ['risky', 'MAX', 'LONG ODDS', 'BIG GAIN OR BIG LOSS', 'COSTS HEALTH', BAD]].forEach(function (r, i) {
      var x = 44 + i * 298;
      h += B('', 'practice', r[0], x, 138, 276, 300, i === 1 ? GOLD : PAPER, INK, 16, S.practiced) + T(x, 180, 276, r[1], 40, INK, 'center') + T(x, 262, 276, r[2], 14, INK, 'center') + T(x, 300, 276, r[3], 12, INK, 'center') + T(x, 372, 276, r[4], 11, r[5], 'center');
    });
    return h + BACK('tab', 'home');
  }
  function scheduleScreen() {
    var l = schedule(), played = games('C' + S.year);
    var h = field() + top('SEASON', C[S.school].n.toUpperCase() + '  &middot;  YEAR ' + S.year, wl('C' + S.year)) + panel(20, 84, 920, 378, '12 GAMES');
    l.forEach(function (id, i) {
      var x = i < 6 ? 36 : 494, y = 130 + (i % 6) * 54, g = played[i], c = C[id];
      if (i === S.week - 1) h += frame(x - 4, y - 2, 434, 48, GOLD, '', 2);
      h += T(x + 4, y + 14, 34, i + 1, 13) + mark(c.n, x + 40, y + 3, 38) + T(x + 88, y + 14, 220, short(c.n, 15), 13) + T(x + 290, y + 14, 130, g ? (g.win ? 'WIN' : 'LOSS') + score(g) : i === S.week - 1 ? 'NEXT' : '', 13, g ? (g.win ? GOOD : BAD) : INK, 'right');
    });
    return h + BACK('tab', 'home');
  }
  function player() {
    R.ensure(S);
    var L = myLook(), school = mySchool(), yr = S.pro ? 'SEASON ' + S.pro.n + '  &middot;  AGE ' + S.pro.age : S.phase === 'hs' ? 'SENIOR, HIGH SCHOOL' : 'YEAR ' + S.year;
    var h = field() + top(S.name.toUpperCase(), S.pos + '  &middot;  ' + yr, S.points + ' SKILL POINTS');
    h += panel(20, 84, 270, 378, '#' + L.num + '  &middot;  ' + S.ovr + ' OVR', OR) + turf(36, 128, 238, 208) + face(L, school, 42, 140, 5) + shade(238, 262, 56) + body(L, school, 212, 210, 3) + B('CUSTOMIZE', 'tab', 'custom', 52, 344, 206, 40, GOLD, INK, 14) + T(20, 398, 270, short(school, 20), 13, INK, 'center') + T(20, 424, 270, stars(S.stars), 16, INK, 'center');
    h += panel(306, 84, 330, 378, 'DEVELOPMENT') + T(306, 126, 330, S.ovr, 72, INK, 'center') + T(306, 208, 330, 'OVERALL', 12, DIM, 'center') + T(306, 232, 330, R.archetype(S), 18, OR, 'center') + T(322, 264, 300, 'NEXT SKILL POINT', 11, DIM) + bar(322, 284, 298, S.xp / R.XPN * 100, GOLD) + T(306, 312, 330, 'SKILL POINTS: ' + S.points, 16, INK, 'center') + B('SKILLS', 'tab', 'skills', 356, 344, 230, 48, GREEN, '#fff', 16) + B('ABILITIES', 'tab', 'abilities', 356, 400, 230, 48, GOLD, INK, 16);
    var c = totals(S.pro ? function (k) { return /^[NP]/.test(k); } : function () { return true; });
    h += panel(652, 84, 288, 184, S.pro ? 'PRO CAREER' : 'CAREER') + statrow(660, 132, 272, careerTop(c)) + line(668, 188, 256) + statrow(660, 204, 272, careerLow(c));
    if (S.pro) h += panel(652, 284, 288, 178, 'CONTRACT', OR) + T(652, 334, 288, money(S.pro.salary) + ' A YEAR', 20, INK, 'center') + T(652, 372, 288, S.pro.years + ' YEAR' + (S.pro.years === 1 ? '' : 'S') + ' LEFT', 13, DIM, 'center') + T(652, 400, 288, 'CAREER EARNINGS $' + (S.money / 1e6).toFixed(1) + 'M', 11, DIM, 'center') + T(652, 426, 288, 'SUPER BOWL RINGS: ' + S.pro.rings, 12, INK, 'center');
    else { var st = S.phase === 'hs' ? 0 : R.stock(S), rd = R.round(st);
    h += panel(652, 284, 288, 178, 'DRAFT STOCK', OR) + T(652, 334, 288, S.phase === 'hs' ? 'TOO EARLY' : rd ? 'ROUND ' + rd : 'UNDRAFTED', 22, INK, 'center') + bar(668, 376, 256, st, GREEN) + T(652, 412, 288, st + ' OF 100', 11, DIM, 'center'); }
    return h + BACK('tab', 'home') + B('SETTINGS', 'tab', 'settings', 416, 478, 220, 52, PAPER, INK, 14) + (S.phase === 'college' || S.pro ? B('CAREER BOOK', 'tab', 'book', 186, 478, 220, 52, PAPER, INK, 14) : '') + B(asked ? 'TAP AGAIN TO ERASE' : 'ERASE CAREER', 'ask', '', 660, 478, 280, 52, PAPER, BAD, 14);
  }
  function skills() {
    R.ensure(S);
    var h = field() + top('SKILLS', R.archetype(S) + '  &middot;  ' + S.ovr + ' OVR', S.points + ' SKILL POINTS') + panel(20, 84, 920, 378, 'ATTRIBUTES  &middot;  EACH UPGRADE IS +3');
    R.attrs(S).forEach(function (a, i) {
      var x = i < 5 ? 36 : 494, y = 128 + (i % 5) * 65, k = a[0], v = S.attr[k], why = R.blocked(S, k), c = R.attrCost(v);
      h += T(x, y + 2, 250, a[1], 14) + T(x + 250, y, 50, v, 18, INK, 'right') + bar(x, y + 24, 302, (v - 40) / 59 * 100, v >= 85 ? GOLD : GREEN) + T(x, y + 46, 310, a[2].toUpperCase(), 9, DIM);
      h += B(why || '+3  (' + c + ')', 'up', k, x + 312, y + 4, 122, 44, GREEN, '#fff', 13, !!why || S.points < c);
    });
    return h + BACK('tab', 'player') + (R.abilities(S).length ? B('ABILITIES', 'tab', 'abilities', 640, 478, 300, 52, GOLD, INK, 18) : '');
  }
  function abilities() {
    R.ensure(S);
    var h = field() + top('ABILITIES', R.archetype(S) + '  &middot;  ' + S.ovr + ' OVR', S.points + ' SKILL POINTS');
    var names = {}; R.attrs(S).forEach(function (a) { names[a[0]] = a[1]; });
    var metal = ['#b9b9b2', '#c9854a', '#dfe6ee', GOLD, '#8fe3ff'];
    R.abilities(S).forEach(function (ab, i) {
      var x = i % 2 ? 484 : 20, y = 80 + Math.floor(i / 2) * 97, t = R.tier(S, ab[0]), next = R.TIERS[t], have = S.attr[ab[2]];
      h += frame(x, y, 456, 91, PAPER, '', 3, 4) + frame(x + 8, y + 10, 96, 34, metal[t], t ? R.TIERS[t - 1][0] : 'LOCKED', 2, 0, 'text-align:center;line-height:28px;font-size:11px;');
      h += T(x + 114, y + 10, 200, ab[1], 15) + T(x + 114, y + 34, 215, ab[3].toUpperCase(), 9, DIM);
      if (ab[0] === 'general') h += T(x + 114, y + 50, 215, 'NEEDS 2.8 GPA IN COLLEGE', 9, t && !R.activeTier(S, ab[0]) ? BAD : DIM);
      h += T(x + 10, y + 66, 320, next ? next[0] + ' NEEDS ' + next[1] + ' ' + names[ab[2]] + ' (' + have + ')' : 'FULLY UPGRADED', 9, next && have < next[1] ? BAD : GOOD);
      if (next) h += B(have < next[1] ? 'LOCKED' : 'BUY (' + next[2] + ')', 'abil', ab[0], x + 336, y + 22, 110, 46, GOLD, INK, 13, have < next[1] || S.points < next[2]);
    });
    return h + BACK('tab', 'player') + B('SKILLS', 'tab', 'skills', 640, 478, 300, 52, GREEN, '#fff', 18);
  }
  function goalScreen() {
    var p = S.post, list = p.goals || [], done = list.filter(function (g) { return g.done; }).length;
    var h = field() + top('DRIVE GOALS', p.label, done + ' OF ' + list.length, mark(p.mine, 16, 6, 50)) + panel(20, 84, 920, 378, 'EVERY DRIVE HAD ONE JOB');
    if (!list.length) h += T(20, 260, 920, 'YOU HAD NO DRIVES THIS GAME.', 16, DIM, 'center');
    list.slice(-7).forEach(function (g, i) {
      var y = 130 + i * 46;
      h += T(40, y + 10, 100, 'DRIVE ' + (list.length - Math.min(7, list.length) + i + 1), 11, DIM) + T(160, y + 8, 520, g.text, 15) + frame(760, y, 164, 36, g.done ? GREEN : RED, g.done ? 'COMPLETE' : 'MISSED', 2, 0, 'color:#fff;text-align:center;line-height:30px;font-size:13px;');
    });
    return h + T(180, 496, 440, 'EACH ONE: SKILL XP + ' + (p.hs ? 'TAPE SCORE' : 'COACH TRUST'), 11, '#fff', 'center') + BACK('tab', 'home') + GO('CONTINUE', 'cont');
  }
  function book() {
    if (S.pro) return proBook();
    var h = field() + top('CAREER BOOK', S.name.toUpperCase() + '  &middot;  ' + S.pos, S.career.seasons.length + ' SEASONS') + panel(20, 84, 920, 378, 'SEASON BY SEASON');
    var cols = [[44, 'YEAR'], [130, 'SCHOOL'], [430, 'W-L'], [540, onK() ? 'FG' : onD() ? 'TACKLE' : role() === 'RB' ? 'RUSH' : 'YARDS'], [660, 'TD'], [750, onK() ? 'XP' : role() === 'QB' || onD() ? 'INT' : 'REC'], [830, 'OVR']];
    cols.forEach(function (c) { h += T(c[0], 130, 90, c[1], 10, DIM); });
    var rows = S.career.seasons.slice(-4).map(function (s) { var t = totals(function (k) { return k === 'C' + s.year; }); return [s.year, short(C[s.school].n, 18), s.rec[0] + '-' + s.rec[1], onK() ? t.fg || 0 : onD() ? t.tackles || 0 : role() === 'RB' ? t.rushYds : t.yds, onK() ? (t.fg || 0) * 3 + (t.xp || 0) : onD() ? t.returnTd || 0 : t.td + (t.rushTd || 0), role() === 'QB' ? t.int : t.rec, s.ovr]; });
    if (!rows.length) h += T(20, 260, 920, 'YOUR FIRST SEASON IS STILL GOING', 16, DIM, 'center');
    rows.forEach(function (r, i) { var y = 166 + i * 56; h += line(36, y - 8, 888); r.forEach(function (v, k) { h += T(cols[k][0], y + 8, 290, v, 15); }); var a = award(r[0]); if (a) h += T(cols[1][0], y + 30, 300, a, 9, GOOD); });
    return h + BACK('tab', 'player');
  }
  function postGame() {
    var p = S.post, mine = p.mine, l = p.line;
    var h = field() + top('FINAL', p.label, p.wl, mark(mine, 16, 6, 50)) + panel(20, 84, 920, 110, p.win ? 'YOU WON' : 'YOU LOST', p.win ? GREEN : RED);
    h += mark(mine, 60, 124, 62) + T(140, 144, 220, short(mine, 14), 15) + mark(p.opp, 838, 124, 62) + T(600, 144, 220, short(p.opp, 14), 15, DIM, 'right');
    h += p.score ? T(360, 132, 100, p.score[0], 44, INK, 'center') + T(430, 146, 100, '-', 26, DIM, 'center') + T(500, 132, 100, p.score[1], 44, DIM, 'center') : T(360, 146, 240, p.win ? 'WIN' : 'LOSS', 26, INK, 'center');
    h += panel(20, 210, 330, 252, l ? 'YOUR GAME' : 'YOU DID NOT PLAY') + head(myLook(), mine, 42, 256, 92) + T(150, 266, 190, short(S.name, 14), 14) + T(150, 294, 190, S.pos, 11, DIM);
    if (l) h += statrow(32, 372, 306, statCols(l, true));
    h += line(36, 420, 298) + T(20, 436, 330, short(headline(p), 30), 10, INK, 'center');
    h += panel(366, 210, 190, 252, 'GRADE', OR) + T(366, 270, 190, p.grade, 72, p.grade === '-' ? DIM : /^[AB]/.test(p.grade) ? GOOD : /^C/.test(p.grade) ? INK : BAD, 'center');
    var gl = p.goals || [];
    if (gl.length) h += B('GOALS ' + gl.filter(function (g) { return g.done; }).length + '/' + gl.length, 'tab', 'goals', 382, 398, 158, 48, GOLD, INK, 14);
    h += panel(572, 210, 368, 252, 'WHAT CHANGED');
    p.changes.forEach(function (c, i) { var y = 256 + i * 50; h += T(590, y, 220, c[0], 12) + T(800, y, 120, (c[1] > 0 ? '+' : '') + c[1], 14, c[1] < 0 ? BAD : GOOD, 'right') + bar(590, y + 20, 332, c[2], c[1] < 0 ? '#d99a00' : GREEN); });
    return h + GO('CONTINUE', 'cont');
  }
  function legacy() { return player(); }
  function offseason() {
    var dp = R.depth(S), st = R.stock(S), rd = R.round(st);
    if (!S.portal) { S.portal = R.portal(S, C); save(); }
    if (tab !== 'portal') tab = 'home';
    if (tab === 'portal') {
      var h = field() + top('TRANSFER PORTAL', 'OFFSEASON', S.ovr + ' OVR') + panel(20, 84, 920, 378, 'WHO IS CALLING');
      if (!S.portal.length) h += T(20, 260, 920, 'NOBODY IS CALLING.', 18, DIM, 'center');
      S.portal.slice(0, 5).forEach(function (id, i) { var c = C[id], y = 130 + i * 65, need = Math.round(60 + c.p * 5.6); h += mark(c.n, 40, y + 2, 48) + T(104, y + 6, 300, short(c.n, 18), 17) + T(104, y + 32, 300, stars(c.p, false, 1), 9) + T(430, y + 18, 260, S.ovr >= need ? 'READY' : S.ovr >= need - 6 ? 'CLOSE' : 'BACKUP', 15) + B('TRANSFER', 'next', id, 740, y + 4, 180, 48, GOLD, INK, 14); });
      return h + BACK('tab', 'home');
    }
    var say = dp.role === 'STARTER' ? ['"YOU ARE MY GUY.', 'KEEP EARNING IT."'] : dp.role === 'ROTATION' ? ['"YOU ARE CLOSE.', 'CLOSE DOES NOT START."'] : ['"I WILL BE HONEST. YOU MAY', 'NOT SEE THE FIELD HERE."'];
    var o = field() + top('COACH MEETING', 'END OF YEAR ' + S.year, wl('C' + S.year)) + panel(20, 84, 280, 378, 'COACH ' + coachName()) + turf(36, 128, 248, 316) + face(coachFace(), C[S.school].n, 64, 200, 6);
    o += panel(316, 84, 624, 190, 'HE CLOSES THE DOOR', OR) + T(340, 150, 590, say[0], 18) + T(340, 182, 590, say[1], 18) + panel(316, 290, 624, 172, 'DRAFT PROJECTION') + T(316, 346, 624, rd ? 'ROUND ' + rd : 'UNDRAFTED', 30, INK, 'center') + bar(428, 400, 400, st, GREEN) + T(316, 432, 624, award(S.year) ? 'SEASON HONOR: ' + award(S.year) : 'NO SEASON HONORS THIS YEAR', 11, award(S.year) ? GOOD : DIM, 'center');
    o += BACK('menu');
    if (S.year < 4) o += B('PORTAL', 'tab', 'portal', 182, 478, 150, 52) + GO('STAY AND FIGHT', 'next', '');
    if (S.year >= 3) o += B('GO PRO', 'declare', '', S.year < 4 ? 342 : 640, 478, S.year < 4 ? 150 : 300, 52, GOLD);
    return o;
  }
  function done() {
    var mine = C[S.school].n, c = totals(function (k) { return k[0] === 'C'; }), dd = R.draftDay(S, N); save();
    var picked = dd.team != null, h = night() + top('DRAFT NIGHT', 'AFTER YEAR ' + S.year, picked ? 'PICK ' + dd.pick : 'UNDRAFTED') + panel(20, 84, 330, 378, picked ? 'YOUR NAME IS CALLED' : 'THE PHONE RINGS', OR) + turf(36, 128, 298, 318) + face(myLook(), mine, 57, 146, 8);
    if (picked) {
      var t = N[dd.team];
      h += panel(366, 84, 574, 190, 'ROUND ' + S.drafted + '  &middot;  PICK ' + dd.pick) + proMark(dd.team, 396, 140, 96) + T(510, 148, 420, t.n.toUpperCase(), 28) + T(510, 196, 420, t.div + '  &middot;  ' + money(PAY[S.drafted]) + ' A YEAR', 13, DIM) + T(510, 224, 420, short(S.name, 20) + ', ' + POSNAME[S.pos], 12, DIM);
    } else {
      h += panel(366, 84, 574, 190, 'UNDRAFTED  &middot;  PICK A CAMP');
      dd.invites.forEach(function (id, i) { var x = 384 + i * 184; h += B('', 'camp', id, x, 130, 172, 128, PAPER) + proMark(id, x + 50, 142, 72) + T(x, 228, 172, short(N[id].n, 14), 12, INK, 'center'); });
    }
    h += panel(366, 290, 574, 172, 'COLLEGE CAREER') + statrow(378, 340, 550, careerTop(c).concat(careerLow(c))) + T(366, 420, 574, 'NIL EARNED $' + S.money.toLocaleString('en-US'), 13, INK, 'center');
    return h + BACK('menu') + (picked ? GO('REPORT TO CAMP', 'camp', dd.team) : '');
  }

  /* ---------- the league ---------- */
  var PAY = [0.9, 9.5, 3.4, 1.8, 1.4, 1.2, 1.1, 1.0];
  var POSNAME = {QB: 'QUARTERBACK', RB: 'RUNNING BACK', WR: 'WIDE RECEIVER', TE: 'TIGHT END', EDGE: 'EDGE RUSHER', LB: 'LINEBACKER', CB: 'CORNERBACK', S: 'SAFETY', K: 'KICKER'};
  function money(m) { return '$' + (+m).toFixed(1) + 'M'; }
  /* block letters for a pro team, even before you have signed with anyone */
  function proMark(id, x, y, s) {
    var logo = clubLogo(N[id]);
    if (logo) return logoImg(logo, x, y, s);
    var t = N[id], col = light('#' + t.k[1]) ? '#1d2233' : '#' + t.k[1], text = t.tla.replace(/\./g, ''), key = 'P' + text + col;
    var art = painted[key] || (painted[key] = (function () { var cv = pixelLetters(text, col, dim(col) ? '#9a9a92' : '#14121c'); return {url: cv.toDataURL(), w: cv.width, h: cv.height}; })());
    var k = Math.max(0.5, Math.floor(2 * Math.min((s + 8) / art.w, s / art.h)) / 2);
    return '<img alt="" src="' + art.url + '" style="' + pos(x + Math.round((s - art.w * k) / 2), y + Math.round((s - art.h * k) / 2), art.w * k, art.h * k) + 'image-rendering:pixelated;pointer-events:none">';
  }
  function place(n) { return n + (n % 10 === 1 && n !== 11 ? 'ST' : n % 10 === 2 && n !== 12 ? 'ND' : n % 10 === 3 && n !== 13 ? 'RD' : 'TH'); }
  function proHome() {
    var p = S.pro, oi = R.proOpp(S), mine = N[p.team].n, opp = N[oi].n, post = p.playoff;
    var dp = R.depth(S), can = dp.role === 'STARTER' && !S.hurtWeeks, why = S.hurtWeeks ? 'INJURED' : dp.role;
    var h = field() + top(mine.toUpperCase(), 'SEASON ' + p.n + '  &middot;  ' + R.proName(S) + '  &middot;  ' + S.record[0] + '-' + S.record[1], money(p.salary) + '  &middot;  AGE ' + p.age);
    h += panel(20, 84, 452, 244, post ? R.proName(S) : 'GAME DAY' + toughness(), OR) + mark(mine, 56, 130, 100) + mark(opp, 336, 130, 100) + T(196, 160, 100, 'VS', 30, INK, 'center') + T(20, 238, 226, short(mine, 15), 12, INK, 'center') + T(246, 238, 226, short(opp, 15), 12, INK, 'center') + line(36, 262, 420) + T(36, 272, 200, 'OPPONENT', 11, DIM) + T(236, 270, 220, stars(N[oi].p, true), 16, INK, 'right') + T(36, 298, 420, can ? 'YOU ARE STARTING' : 'YOU ARE NOT PLAYING: ' + why, 12, can ? GOOD : BAD);
    var all = depthList(), at = all.findIndex(function (r) { return r.me; }), from = at >= 3 ? at - 2 : 0;
    var b = S.battle, hint = b ? b.w + '-' + b.l : dp.rank > 1 && !S.lock && S.ovr < R.battleNeed(S) ? why + '  &middot;  BATTLE AT ' + R.battleNeed(S) + ' OVR' : why;
    h += panel(488, 84, 452, 244, S.pos + ' ROOM  &middot;  ' + hint, b ? RED : null);
    all.slice(from, from + 4).forEach(function (r, k) {
      var y = 128 + k * 49;
      if (r.me) h += frame(500, y - 1, 428, 49, GOLD, '', 2);
      h += T(512, y + 13, 30, from + k + 1, 14) + head(r.me ? myLook() : teamFace(r.n), mine, 540, y, 48) + T(596, y + 13, 200, short(r.n, 16), 14) + T(860, y + 13, 56, r.o, 15, INK, 'right');
    });
    h += panel(20, 344, 452, 118, 'NEWS') + news(36, 390, 424, 3);
    h += panel(488, 344, 452, 118, 'COACH TRUST  ' + Math.round(S.trust) + '%', OR) + bar(508, 392, 412, S.trust, S.trust < 30 ? RED : S.trust < 60 ? '#d99a00' : GREEN) + T(488, 424, 452, 'HEALTH ' + Math.round(S.health) + '  &middot;  ' + S.ovr + ' OVR  &middot;  ' + S.points + ' SKILL POINTS', 11, DIM, 'center');
    h += B('BACK', 'menu', '', 20, 478, 100, 52, PAPER, INK, 13);
    if (b && !b.done && !S.hurtWeeks) can = false;
    var tabs = [['AGENDA', 'agenda'], ['PRACTICE', 'practice'], ['PLAYER', 'player'], ['SEASON', 'schedule'], ['LEAGUE', 'league']];
    tabs.forEach(function (t, i) { h += B(t[0], 'tab', t[1], 124 + i * (can ? 80 : 102), 478, can ? 78 : 100, 52, PAPER, INK, 9); });
    if (b || S.verdict) h += B(b ? 'BATTLE' : 'RESULT', 'tab', 'battle', 832, 84, 108, 34, GOLD, INK, 12);
    if (can) h += B('SIM', 'sim', opp, 528, 478, 108, 52);
    if (b && !b.done && !S.hurtWeeks) return h + GO('POSITION BATTLE', 'tab', 'battle');
    return h + GO(can ? 'PLAY GAME' : 'WATCH GAME', can ? 'play' : 'sim', opp);
  }
  function proSchedule() {
    var p = S.pro, played = S.log.filter(function (g) { return g.lv === 'N' + p.n; });
    var h = field() + top('SEASON', N[p.team].n.toUpperCase() + '  &middot;  SEASON ' + p.n, S.record[0] + '-' + S.record[1]) + panel(20, 84, 920, 378, R.GAMES + ' GAMES');
    p.sched.forEach(function (id, i) {
      var x = i < 9 ? 36 : 494, y = 124 + (i % 9) * 37, g = played[i], now = !p.playoff && i === S.week - 1;
      if (now) h += frame(x - 4, y - 1, 434, 36, GOLD, '', 2);
      h += T(x + 4, y + 8, 34, i + 1, 12) + proMark(id, x + 40, y + 2, 30) + T(x + 92, y + 8, 220, short(N[id].n, 15), 12) + T(x + 290, y + 8, 130, g ? (g.win ? 'WIN' : 'LOSS') + score(g) : now ? 'NEXT' : '', 12, g ? (g.win ? GOOD : BAD) : INK, 'right');
    });
    return h + BACK('tab', 'home');
  }
  function league() {
    var p = S.pro, me = N[p.team], h = field() + top('LEAGUE', 'SEASON ' + p.n, me.conf);
    var rec = function (i) { var r = i === p.team ? S.record : p.table[i]; return r[0] + '-' + r[1]; };
    var conf = R.standings(S, N, me.conf), div = conf.filter(function (i) { return N[i].div === me.div; });
    h += panel(20, 84, 452, 378, me.div.toUpperCase());
    div.forEach(function (id, k) {
      var y = 132 + k * 62;
      if (id === p.team) h += frame(32, y - 4, 428, 56, GOLD, '', 2);
      h += T(44, y + 12, 30, k + 1, 14) + proMark(id, 80, y + 2, 44) + T(144, y + 14, 210, short(N[id].n, 15), 14) + T(360, y + 14, 90, rec(id), 14, INK, 'right');
    });
    h += panel(488, 84, 452, 378, me.conf + ' PLAYOFF PICTURE', OR);
    conf.slice(0, 7).forEach(function (id, k) {
      var y = 128 + k * 40;
      if (id === p.team) h += frame(500, y - 2, 428, 36, GOLD, '', 2);
      h += T(512, y + 7, 30, k + 1, 13) + proMark(id, 548, y + 1, 32) + T(600, y + 8, 220, short(N[id].n, 15), 13) + T(828, y + 8, 90, rec(id), 13, INK, 'right');
    });
    var mine = conf.indexOf(p.team) + 1;
    h += T(488, 428, 452, 'YOU ARE ' + place(mine) + (mine <= 7 ? ': IN' : ': OUT'), 13, mine <= 7 ? GOOD : BAD, 'center');
    return h + BACK('tab', 'home') + B('TEAM ROSTERS', 'tab', 'rosters', 720, 478, 220, 52, GOLD, INK, 14);
  }
  var club = null;
  function rosters() {
    if (club === null) club = S.pro.team;
    var list = (window.RTG_NFL_PLAYERS || {})[N[club].n] || [], order = ['QB', 'RB', 'WR', 'TE', 'OL', 'DL', 'LB', 'CB', 'S', 'K', 'P', 'LS'];
    list = list.slice().sort(function (a, b) { return order.indexOf(a[2]) - order.indexOf(b[2]); }); /* keeps depth order inside a position */
    var pg = pager(list.length, 18);
    var h = field() + top(N[club].n.toUpperCase(), 'TEAM ROSTER  &middot;  ' + list.length + ' PLAYERS', N[club].div.toUpperCase(), proMark(club, 22, 10, 50)) + panel(20, 84, 920, 378, 'IR = INJURED RESERVE  &middot;  PS = PRACTICE SQUAD');
    list.slice(page * 18, page * 18 + 18).forEach(function (r, i) {
      var x = i < 9 ? 36 : 494, y = 126 + (i % 9) * 36;
      h += T(x, y + 8, 40, r[2], 12, DIM) + T(x + 44, y + 8, 40, r[3] || '-', 12) + T(x + 92, y + 6, 270, short(r[0] + ' ' + r[1], 20), 14) + T(x + 370, y + 8, 40, ['', 'IR', 'PS'][r[4]], 11, BAD, 'right') + line(x, y + 32, 420);
    });
    return h + BACK('tab', 'league') + B('PREV TEAM', 'club', -1, 190, 478, 170, 52, PAPER, INK, 13) + B('NEXT TEAM', 'club', 1, 370, 478, 170, 52, PAPER, INK, 13) + pg;
  }
  function proOffseason() {
    var p = R.offseason(S, N); save();
    var last = p.seasons[p.seasons.length - 1], free = p.years <= 0 || p.released;
    var h = field() + top('OFFSEASON', 'AFTER SEASON ' + p.n + '  &middot;  AGE ' + p.age, S.ovr + ' OVR');
    h += panel(20, 84, 400, 378, 'SEASON ' + p.n, last.how === 'SUPER BOWL CHAMPIONS' ? GREEN : NAVY) + proMark(last.team, 160, 132, 110) + T(20, 252, 400, last.rec[0] + '-' + last.rec[1], 34, INK, 'center') + T(20, 300, 400, short(last.how, 30), 13, INK, 'center');
    var got = p.honors.filter(function (x) { return x.n === p.n; }).map(function (x) { return x.name; });
    h += T(20, 340, 400, got.length ? got.join('  &middot;  ') : 'NO HONORS THIS YEAR', got.length > 2 ? 10 : 12, got.length ? GOOD : DIM, 'center') + T(20, 376, 400, 'YOU PLAYED ' + last.games + ' GAME' + (last.games === 1 ? '' : 'S'), 12, DIM, 'center') + T(20, 404, 400, 'RINGS: ' + p.rings, 16, INK, 'center');
    h += panel(436, 84, 504, 378, p.mustRetire ? 'THE END OF THE ROAD' : free ? (p.released ? 'RELEASED  &middot;  FREE AGENCY' : 'FREE AGENCY') : 'UNDER CONTRACT', OR);
    if (p.mustRetire) h += T(436, 220, 504, 'NO TEAM IS CALLING.', 20, INK, 'center') + T(436, 260, 504, 'IT IS TIME.', 20, INK, 'center');
    else if (free) p.offers.forEach(function (o, i) {
      var y = 132 + i * 102;
      h += proMark(o.team, 456, y + 6, 70) + T(548, y + 12, 220, short(N[o.team].n, 15), 16) + T(548, y + 40, 220, money(o.salary) + '  &middot;  ' + o.years + ' YR', 12, DIM) + T(548, y + 62, 220, o.team === p.team ? 'STAY HOME' : '', 10, GOOD) + B('SIGN', 'proNext', i, 790, y + 14, 130, 52, GOLD, INK, 15);
    });
    else h += proMark(p.team, 628, 140, 120) + T(436, 280, 504, N[p.team].n.toUpperCase(), 22, INK, 'center') + T(436, 320, 504, money(p.salary) + ' A YEAR  &middot;  ' + p.years + ' LEFT', 13, DIM, 'center') + T(436, 356, 504, 'COACH TRUST ' + Math.round(S.trust) + '%', 13, INK, 'center');
    h += BACK('menu') + B('MY PLAYER', 'tab', 'player', 182, 478, 170, 52, PAPER, INK, 14) + B(asked === 'retire' ? 'TAP AGAIN' : 'RETIRE', 'retire', '', 370, 478, 170, 52, PAPER, BAD, 14);
    if (!p.mustRetire && !free) h += GO('NEXT SEASON', 'proNext', -1);
    return h;
  }
  function retired() {
    var p = S.pro, c = totals(function (k) { return k[0] === 'N' || k[0] === 'P'; }), hof = R.legacyScore(S), w = 0, l = 0;
    p.seasons.forEach(function (x) { w += x.rec[0]; l += x.rec[1]; });
    var h = night() + top('CAREER OVER', S.name.toUpperCase() + '  &middot;  ' + POSNAME[S.pos], hof >= 70 ? 'HALL OF FAME' : '');
    h += panel(20, 84, 330, 378, hof >= 70 ? 'FIRST BALLOT' : hof >= 45 ? 'A GREAT ONE' : hof >= 20 ? 'A SOLID PRO' : 'YOU MADE IT', OR) + turf(36, 128, 298, 292) + face(myLook(), N[p.team].n, 57, 146, 8);
    h += panel(366, 84, 574, 190, 'PRO CAREER') + statrow(378, 136, 550, careerTop(c).concat(careerLow(c))) + T(366, 200, 574, p.seasons.length + ' SEASONS  &middot;  ' + w + '-' + l + '  &middot;  EARNED $' + (S.money / 1e6).toFixed(1) + 'M', 13, DIM, 'center') + T(366, 232, 574, 'SUPER BOWL RINGS: ' + p.rings, 18, INK, 'center');
    var count = {}; p.honors.forEach(function (x) { count[x.name] = (count[x.name] || 0) + 1; });
    var names = Object.keys(count);
    h += panel(366, 290, 574, 172, 'HONORS');
    if (!names.length) h += T(366, 370, 574, 'NONE. BUT YOU PLAYED ON SUNDAYS.', 13, DIM, 'center');
    names.slice(0, 5).forEach(function (n, i) { h += T(396, 336 + i * 24, 400, n, 14) + T(820, 336 + i * 24, 90, 'x' + count[n], 14, INK, 'right'); });
    h += T(20, 436, 330, 'LEGACY ' + hof + ' OF 100', 12, INK, 'center');
    return h + BACK('menu') + B('CAREER BOOK', 'tab', 'book', 182, 478, 220, 52, PAPER, INK, 14) + GO('NEW CAREER', 'reset');
  }
  function proBook() {
    var p = S.pro, h = field() + top('CAREER BOOK', S.name.toUpperCase() + '  &middot;  ' + S.pos, p.seasons.length + ' PRO SEASONS') + panel(20, 84, 920, 378, 'SEASON BY SEASON');
    var cols = [[44, 'YEAR'], [120, 'TEAM'], [420, 'W-L'], [520, onK() ? 'FG' : onD() ? 'TACKLE' : role() === 'RB' ? 'RUSH' : 'YARDS'], [640, 'TD'], [730, onK() ? 'XP' : role() === 'QB' || onD() ? 'INT' : 'REC'], [820, 'OVR']];
    cols.forEach(function (c) { h += T(c[0], 130, 90, c[1], 10, DIM); });
    var pages = Math.max(1, Math.ceil(p.seasons.length / 5)); page = Math.min(page, pages - 1);
    var list = p.seasons.slice(page * 5, page * 5 + 5);
    if (!list.length) h += T(20, 260, 920, 'YOUR FIRST SEASON IS STILL GOING', 16, DIM, 'center');
    list.forEach(function (x, i) {
      var t = totals(function (k) { return k === 'N' + x.n; }), y = 166 + i * 56;
      var row = [x.n, short(N[x.team].n, 18), x.rec[0] + '-' + x.rec[1], onK() ? t.fg || 0 : onD() ? t.tackles || 0 : role() === 'RB' ? t.rushYds : t.yds, onK() ? (t.fg || 0) * 3 + (t.xp || 0) : onD() ? t.returnTd || 0 : t.td + (t.rushTd || 0), role() === 'QB' ? t.int : t.rec, x.ovr];
      h += line(36, y - 8, 888); row.forEach(function (v, k) { h += T(cols[k][0], y + 8, 290, v, 15); });
      var a = p.honors.filter(function (q) { return q.n === x.n; }).map(function (q) { return q.name; });
      h += T(120, y + 30, 780, (x.how === 'SUPER BOWL CHAMPIONS' ? ['CHAMPIONS'] : []).concat(a).join('  &middot;  '), 9, GOOD);
    });
    return h + BACK('tab', S.phase === 'retired' ? 'home' : 'player') + (pages > 1 ? pager(p.seasons.length, 5) : '');
  }
  function render() {
    if (S && S.last && !last) { last = S.last; delete S.last; save(); }
    var html;
    if (S && S.showBattle) { tab = 'battle'; delete S.showBattle; save(); }
    if (tab === 'settings') html = settings();
    else if (!S) html = tab === 'custom' ? custom() : creation();
    else if (S.post) html = tab === 'goals' ? goalScreen() : postGame();
    else if (tab === 'skills') html = skills();
    else if (tab === 'abilities') html = abilities();
    else if (tab === 'custom') html = custom();
    else if (tab === 'player') html = player();
    else if (tab === 'book') html = book();
    else if (S.phase === 'hs') html = tab === 'recruit' ? recruiting() : hsHome();
    else if (S.phase === 'signing') html = signing();
    else if (S.phase === 'college') { R.dilemma(S, window.RTG_EVENTS); html = tab === 'agenda' ? agenda() : tab === 'practice' ? practice() : tab === 'battle' ? battleScreen() : tab === 'schedule' ? scheduleScreen() : tab === 'legacy' ? legacy() : collegeHome(); save(); }
    else if (S.phase === 'offseason') html = offseason();
    else if (S.phase === 'nfl') html = (R.nameRivals(S, N), 0) || tab === 'rosters' ? rosters() : tab === 'agenda' ? agenda() : tab === 'practice' ? practice() : tab === 'battle' ? battleScreen() : tab === 'schedule' ? proSchedule() : tab === 'league' ? league() : proHome();
    else if (S.phase === 'nfloff') html = proOffseason();
    else if (S.phase === 'retired') html = retired();
    else html = done();
    app.innerHTML = html;
    fit();
  }
  function fit() { var k = Math.min(window.innerWidth / 960, window.innerHeight / 540); app.style.transform = 'scale(' + k + ')'; }
  window.addEventListener('resize', fit);
  function click() { if (!prefs().sound) return; try { var a = new Audio('html5game/snd_click.ogg'); a.volume = 0.5; a.play().catch(function () {}); } catch (e) {} }

  /* turn a stat line into the film score the rules use */
  function record(opp, line, win, watched, goals) {
    R.ensure(S);
    if (!goals) { goals = []; if (!watched) { var sim = window.RBC27CareerSenior.performance(line); ({QB: ['SCORE A TOUCHDOWN', 'GET 2 FIRST DOWNS', 'HIT ONE PASS OF 15+ YARDS', 'COMPLETE 2 PASSES'], K: [], TE: [], EDGE: [], LB: [], CB: [], S: [], RB: ['SCORE A TOUCHDOWN', 'HELP GET 2 FIRST DOWNS', 'BREAK ONE RUN OF 8+ YARDS', 'RUN FOR 20 YARDS'], WR: ['SCORE A TOUCHDOWN', 'CATCH 2 PASSES', 'ONE CATCH OF 15+ YARDS', '30 RECEIVING YARDS']})[S.pos].forEach(function (t) { goals.push({text: t, done: Math.random() < (sim - 3) / 12}); }); } }
    var mins = (!watched && S.pending && S.pending.mins) || 2, rated = line;
    if (mins !== 2) { rated = {}; Object.keys(line).forEach(function (k) { rated[k] = typeof line[k] === 'number' ? line[k] * 2 / mins : line[k]; }); }
    var grade = window.RBC27CareerSenior.performance(rated);
    var score = watched ? 0 : Math.round((grade - 6) * 55 + (win ? 40 : 0));
    var pro = S.phase === 'nfl';
    var mine = mySchool(), lv = level(), label = pro ? 'SEASON ' + S.pro.n + '  &middot;  ' + R.proName(S) : S.phase === 'hs' ? 'SENIOR YEAR  &middot;  WEEK ' + (S.week + 1) : 'YEAR ' + S.year + '  &middot;  WEEK ' + S.week;
    var wk = pro && S.pro.playoff ? R.proName(S) : 'WK ' + (S.phase === 'hs' ? S.week + 1 : S.week);
    var before = {tape: S.tape, trust: S.trust, health: S.health, stars: S.stars, offers: S.offers.length, ovr: S.ovr, pts: S.points || 0, xp: S.xp || 0};
    if (pro) R.proStartWeek(S, N);
    else if (S.phase === 'college') R.startWeek(S, opp, S.next ? S.next.p : S.prest);
    var out = (pro || S.phase === 'college') && S.game.out;
    var rating = pro ? S.game.rating : 0;
    var g = {opp: opp, out: out || (watched ? 'Sideline' : ''), moments: [1, 2, 3, 4], i: 4, results: [], win: win,
      score: out || watched ? 0 : score, made: grade >= 9 ? 3 : 0,
      big: watched ? 0 : (line.td || 0) + (line.rushTd || 0), bad: (line.int || 0) + (line.fumbles || 0)};
    if (S.phase === 'college') g.rating = Math.round(57 + (S.next ? S.next.p : S.prest) * 5.6);
    if (pro) g.rating = rating;
    if (!g.out && !watched) R.goalRewards(S, goals);
    S.game = g;
    if (pro) R.proFinishWeek(S, N); else if (S.phase === 'hs') R.hsFinish(S, C); else R.finishWeek(S);
    var played = !g.out;
    if (played) { var st = (S.stats = S.stats || {}), t = st[lv] || (st[lv] = {games: 0}); t.games++; SUM.forEach(function (k) { t[k] = (t[k] || 0) + (line[k] || 0); }); }
    var ch = [], add = function (n, a, b, pct) { var v = Math.round(b - a); if (v) ch.push([n, v, pct]); };
    if (lv === 'HS') { add('TAPE SCORE', before.tape, S.tape, S.tape / 25); add('STAR RATING', before.stars, S.stars, S.stars * 20); add('SCHOLARSHIP OFFERS', before.offers, S.offers.length, S.offers.length * 12); add('SKILL XP', before.pts * R.XPN + before.xp, (S.points || 0) * R.XPN + S.xp, S.xp / R.XPN * 100); }
    else { add('COACH TRUST', before.trust, S.trust, S.trust); add('HEALTH', before.health, S.health, S.health); add('SKILL XP', before.pts * R.XPN + before.xp, (S.points || 0) * R.XPN + S.xp, S.xp / R.XPN * 100); }
    S.post = {goals: played ? goals : [], hs: lv === 'HS', mine: mine, opp: opp, win: win, label: label, wl: pro ? S.record[0] + '-' + S.record[1] : wl(lv), score: null, line: played ? SUM.reduce(function (o, k) { o[k] = line[k] || 0; return o; }, {}) : null,
      grade: !played ? '-' : grade >= 12 ? 'A+' : grade >= 10 ? 'A' : grade >= 8.5 ? 'B' : grade >= 6.5 ? 'C' : grade >= 4.5 ? 'D' : 'F', changes: ch.slice(0, 4)};
    S.news.unshift(wk + ': ' + headline(S.post)); S.news.length = Math.min(S.news.length, 12);
    last = {win: win, text: (win ? 'WIN' : 'LOSS') + ' vs ' + opp + (g.out ? ' · you did not play' : ' · ' + window.RBC27CareerSenior.lineText(line))};
    S.last = last; tab = 'home';
  }
  /* a battle rep never touches your season record or stats */
  function repDone(line, mins, goals) {
    var rated = {}; Object.keys(line).forEach(function (k) { rated[k] = typeof line[k] === 'number' ? line[k] * 2 / mins : line[k]; });
    R.battleRep(S, window.RBC27CareerSenior.performance(rated), goals); tab = 'battle';
  }
  window.JudeRTG = {
    state: function () { return S; },
    result: function (line, us, them, goals) { if (S.pending.battle) { var done = (goals || []).filter(function (g) { return g.done; }).length; R.goalRewards(S, goals || []); repDone(line, S.pending.mins || 1, done); S.showBattle = true; delete S.pending; save(); return; } record(S.pending.opp, line, us > them, false, goals || []); S.last.text += ' · ' + us + '-' + them; if (S.post) S.post.score = [us, them]; if (S.log.length) S.log[S.log.length - 1].pts = [us, them]; delete S.pending; save(); },
    abandoned: function () { delete S.pending; save(); }
  };

  var ACT = {
    menu: function () { location.search = ''; return 'wait'; },
    stars: function (v) { form.stars = +v; },
    pos: function (v) { form.pos = v; },
    cont: function () { delete S.post; tab = 'home'; },
    camp: function (v) { R.turnPro(S, N, +v); tab = 'home'; last = null; page = 0; save(); route(); },
    proNext: function (v) { R.proNext(S, N, +v); tab = 'home'; last = null; page = 0; },
    retire: function () { if (asked !== 'retire') { asked = 'retire'; return; } asked = false; R.retire(S); tab = 'home'; },
    up: function (v) { R.upgrade(S, v); },
    closeBattle: function () { delete S.verdict; tab = 'home'; },
    drillGo: function () { if (!S.battle || S.battle.done || S.hurtWeeks) return; if (onD()) { R.battleRep(S, 8 + (S.ovr - S.battle.ovr) / 4 + Math.random() * 4 - 2, Math.random() < 0.4 ? 1 : 0); tab = 'battle'; save(); return; } save(); window.JudeDrill(teamName()); return 'wait'; },
    simRep: function () {
      if (S.battle) R.battleRep(S, 8 + (S.ovr - S.battle.ovr) / 4 + Math.random() * 4 - 2, Math.random() < 0.4 ? 1 : 0);
    },
    abil: function (v) { R.buyAbility(S, v); },
    opt: function (v) { var p = v.split(':'); setPref(p[0], +p[1]); },
    skin: function (v) { var L = myLook(); L.sheet = TONES[+v][0]; L.k = 0; page = 0; },
    face: function (v) { var L = myLook(), p = v.split('.'); L.sheet = +p[0]; L.k = +p[1]; },
    num: function (v) { var L = myLook(); L.num = (L.num + +v + 99 - 1) % 99 + 1; },
    build: function (v) { myLook().build = +v; },
    random: function () { var L = myLook(); L.sheet = Math.floor(Math.random() * 12); L.k = Math.floor(Math.random() * 8); L.num = 1 + Math.floor(Math.random() * 19); L.build = Math.floor(Math.random() * 3); page = 0; },
    start: function () { S = R.create({name: form.name.trim() || 'Rookie', pos: form.pos, hs: form.hs, state: form.state, stars: form.stars, seed: Date.now(), opponents: opponents(form.state, form.hs)}); S.look = form.look || defaultLook(); tab = 'home'; last = null; save(); route(); },
    tab: function (v) { tab = v; page = 0; club = null; if (v !== 'practice') last = null; },
    page: function (v) { page += +v; },
    club: function (v) { club = (club + +v + N.length) % N.length; page = 0; },
    target: function (v) { R.toggleTarget(S, +v); },
    play: function (v) { S.pending = {mine: mySchool(), opp: v, pos: S.pos, name: S.name, ovr: S.ovr}; save(); window.JudeMatch(S.pending); return 'wait'; },
    sim: function (v) {
      var d = S.phase === 'college' || S.phase === 'nfl' ? R.depth(S) : null, watched = !!d && d.role !== 'STARTER';
      var odds = 0.5;
      if (S.phase === 'nfl') odds = Math.max(0.15, Math.min(0.85, 0.5 + (N[S.pro.team].p - N[R.proOpp(S)].p) * 0.25 + (watched ? 0 : (S.ovr - 86) * 0.01) - (S.pro.playoff ? 0.08 : 0)));
      var line = window.RBC27CareerSenior.simulateLine(statPos(S.pos), Math.max(1, Math.min(5, (S.ovr - 55) / 8)), Math.random);
      record(v, line, Math.random() < odds, watched);
    },
    sign: function (v) { R.enroll(S, C[+v]); tab = 'home'; last = null; save(); route(); },
    plan: function (v) { var p = v.split(':'); R.setPlan(S, p[0], +p[1]); },
    practice: function (v) { var ok = R.practice(S, v); last = {win: ok, text: ok ? 'Good practice. The staff noticed.' : 'Rough practice. Coach trust dropped.'}; },
    choose: function (v) { var ev = window.RTG_EVENTS.filter(function (e) { return e.id === S.event; })[0]; R.choose(S, ev[v].fx); last = {win: true, text: ev[v].result.replace(/\$coach/g, 'Dawson').replace(/\$[a-z]+/g, '')}; },
    next: function (v) { R.nextYear(S, C, v === '' ? null : +v); S.portal = null; tab = 'home'; last = null; },
    declare: function () { R.declare(S); tab = 'home'; },
    reset: function () { S = null; try { localStorage.removeItem(KEY); } catch (e) {} location.search = '?college&rtg'; return 'wait'; },
    ask: function () { if (asked) return ACT.reset(); asked = true; }
  };
  app.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b || b.disabled) return;
    var a = b.dataset.a; click();
    if (a !== 'ask' && a !== 'retire') asked = false;
    if (ACT[a](b.dataset.v) === 'wait') return;
    if (S) save();
    render();
  });
  app.addEventListener('change', function (e) {
    var f = e.target.dataset.f; if (!f) return;
    if (f === 'filter') { S.filter = e.target.value; page = 0; render(); return; }
    form[f] = e.target.value;
    if (f === 'state') location.search = '?hs=' + e.target.value + '&rtg'; else if (f === 'hs') render();
  });
  /* high school seasons run on that state's page, everything else on the college page */
  function route() {
    var q = new URLSearchParams(location.search), hsNow = q.get('hs');
    if (!S) { if (!hsNow || hsNow === 'NF') location.search = '?hs=TX&rtg'; return; }
    var want = S.phase === 'hs' ? S.state : S.pro ? 'NF' : null;
    if (want !== hsNow) location.search = want ? '?hs=' + want + '&rtg' : '?college&rtg';
  }
  route();
  function image(name) { return new Promise(function (ok, no) { var i = new Image(); i.onload = function () { ART[name] = i; ok(); }; i.onerror = no; i.src = 'rtg/rtg-' + name + '.png'; }); }
  Promise.all([document.fonts.load('16px RTGP'), image('faces'), image('body'), image('body_thin'), image('body_bulky'),
    HSQ ? fetch('html5game/v2/hs/' + HSQ + '/teams.json').then(function (r) { return r.json(); }).then(function (t) { Object.keys(t).forEach(function (k) { hsTeams[t[k].name] = t[k]; }); }) : null
  ]).then(render, function (e) { console.error('[RTG] art did not load', e); render(); });
})();
