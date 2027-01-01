/* Runs one real Retro Bowl match for Road to Glory and hands the stat line back. */
(function (root) {
  'use strict';
  var POS = {QB: 1, RB: 2, TE: 3, WR: 4}, ROOM_UNIFORMS = 47;
  var job = null, hard = null, own = null;
  /* Road to Glory's own match options; your normal game settings are put back afterwards */
  function apply(m) {
    var p = {len: 0, diff: 2, sound: 1, weather: 1, drag: 1, dir: 1};
    var picked = {};
    try { var saved = JSON.parse(localStorage.getItem('jude_rtg_settings')); for (var k in saved) { if (typeof saved[k] !== 'number') continue; picked[k] = saved[k]; if (k in p) p[k] = saved[k]; } } catch (e) {}
    if (!own) own = {len: m.gmlop_matchlength, diff: m.gmlop_difficulty, autorun: m.gmlop_autorun, dir: get(m.gmlmap_options, 'exh_op_drivedir'), sound: get(m.gmlmap_options, 'op_soundfx'), weather: get(m.gmlmap_options, 'op_weather')};
    m.gmlop_matchlength = p.len; m.gmlop_difficulty = Math.max(p.diff, hard.level); m.gmlop_autorun = 1; root.RBC27DragRun = p.drag !== 0;
    /* an RB or WR never plays defense: the other team's drives are simulated */
    if (typeof RBDefense !== 'undefined') { if (own.def === undefined) own.def = RBDefense.enabled; RBDefense.enabled = job.pos === 'QB' || job.battle ? own.def : false; }
    set(m.gmlmap_options, 'exh_op_drivedir', p.dir);
    set(m.gmlmap_options, 'op_soundfx', p.sound); set(m.gmlmap_options, 'op_weather', p.weather);
    /* exhibition-style games read their own copies of weather and kickoffs */
    if (own.more === undefined) own.more = {};
    keep(m, 'exh_op_weather', p.weather ? 0 : 1);
    if (picked.replays !== undefined) keep(m, 'op_replays', picked.replays ? 2 : 0);
    /* a quarterback doesn't kick or return: kickoffs just happen */
    if (job.pos === 'QB') { keep(m, 'op_kickoffs', 0); keep(m, 'exh_op_kickoffs', 0); }
    if (picked.aim !== undefined) keep(m, 'op_invert_throw', picked.aim);
    if (picked.guides !== undefined) keep(m, 'op_gamepad_guides', picked.guides);
    if (picked.lines !== undefined) { keep(m, 'op_scanlines', picked.lines); scanlines(picked.lines); }
    job.mins = 2 + p.len;
    var st = root.JudeRTG.state(); if (st && st.pending) { st.pending.mins = job.mins; localStorage.setItem(root.JudeRTGKey ? root.JudeRTGKey() : 'jude_rtg', JSON.stringify(st)); }
  }
  /* change a game option for this match, remembering yours */
  function keep(m, key, v) { if (!(key in own.more)) own.more[key] = get(m.gmlmap_options, key); set(m.gmlmap_options, key, v); }
  function scanlines(on) { var o = root.GetWithArray(root.YYASSET_REF(0x64)); for (var k in o) if (o[k]) o[k].gmlon = on; }
  function restore() {
    if (!own) return;
    var m = master();
    if (own.def !== undefined) RBDefense.enabled = own.def;
    root.RBC27SkillSteer = null;
    m.gmlop_matchlength = own.len; m.gmlop_difficulty = own.diff; m.gmlop_autorun = own.autorun;
    set(m.gmlmap_options, 'exh_op_drivedir', own.dir);
    set(m.gmlmap_options, 'op_soundfx', own.sound); set(m.gmlmap_options, 'op_weather', own.weather);
    for (var key in own.more) if (own.more[key] !== undefined) set(m.gmlmap_options, key, own.more[key]);
    if (own.more && own.more.op_scanlines !== undefined) scanlines(own.more.op_scanlines);
    own = null;
    root.RBC27DragRun = !(root.RBC27Opt && !root.RBC27Opt.drag);
    stopTracking();
  }
  function bump(list, by, skip) {
    if (!by || !(list >= 0)) return;
    for (var i = 0; i < root.ds_list_size(list); i++) {
      var p = root.ds_list_find_value(list, i);
      if (p === skip) continue;
      ['skill', 'speed', 'strength', 'stamina'].forEach(function (k) { set(p, k, Math.max(1, Math.min(10, (Number(get(p, k)) || 1) + by))); });
    }
  }
  function master() { var a = root.GetWithArray(root.YYASSET_REF(0x62)); return a && a[0]; }
  function get(map, key) { return root.ds_map_find_value(map, key); }
  function set(map, key, v) { root.ds_map_set(map, key, v); }
  function uidByName(m, name) {
    for (var x = 0; x < root.ds_list_size(m.gmlteamlist); x++) { /* exact spelling first: Texas has both "Lee" and "LEE" */
      var e = root.ds_list_find_value(m.gmlteamlist, x), id = Number(get(e, 'uid'));
      if (id >= 32 && String(get(e, 'name')) === String(name)) return id;
    }
    for (var i = 0; i < root.ds_list_size(m.gmlteamlist); i++) {
      var t = root.ds_list_find_value(m.gmlteamlist, i), uid = Number(get(t, 'uid'));
      if (uid >= 32 && String(get(t, 'name')).toLowerCase() === String(name).toLowerCase()) return uid;
    }
    return null;
  }
  function myPlayer(list) {
    if (!job || !(list >= 0)) return null;
    for (var i = 0; i < root.ds_list_size(list); i++) {
      var p = root.ds_list_find_value(list, i);
      if (Number(get(p, 'position')) === POS[job.pos]) return p;
    }
    return null;
  }
  /* a plain cover while the game passes through its own exhibition screen */
  function cover(on, title, sub) {
    var c = document.getElementById('rtgload');
    if (on && !c) {
      c = document.createElement('div'); c.id = 'rtgload'; c.innerHTML = '<div style="text-align:center;line-height:1.8">' + (title || 'GAME DAY') + '<div style="font-size:14px;color:#fff">' + (sub || 'A NEW DRIVE GOAL EVERY TIME YOU GET THE BALL') + '</div></div>';
      c.style.cssText = 'position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;background:#17223f;color:#ffd23f;font:32px RTGP,monospace';
      document.body.appendChild(c);
    } else if (!on && c) c.remove();
  }
  function leave(wait) { root.setTimeout(function () { location.reload(); }, wait || 50); }
  root.JudeMatch = function (pending) {
    var app = document.getElementById('rtg');
    try {
      var m = master();
      job = pending;
      hard = root.RTG.hardness(root.JudeRTG.state());
      root.rb_college_exh_begin(m, m);
      var fx = root.global.gmlexh_fix, mine = uidByName(m, pending.mine), opp = uidByName(m, pending.opp);
      if (mine === null || opp === null || mine === opp) throw new Error('team not found: ' + pending.mine + ' / ' + pending.opp);
      set(fx, 'away_team', opp); set(fx, 'home_team', mine);
      /* the exhibition screen's Play button copies this over the match length */
      var ownExh = get(m.gmlmap_options, 'exh_op_matchlength');
      m.gmlplayerteamindex = 1;
      cover(true);
      app.style.display = 'none';
      var tries = 0, timer = root.setInterval(function () {
        if (++tries > 100) { root.clearInterval(timer); cover(false); app.style.display = 'flex'; root.JudeRTG.abandoned(); return; }
        if (Number(root.g_pBuiltIn.get_current_room()) % 0x1000000 !== ROOM_UNIFORMS) return;
        root.clearInterval(timer);
        var mm = master();
        mm.gmlplayerteamindex = 1;
        apply(mm);
        set(mm.gmlmap_options, 'exh_op_matchlength', mm.gmlop_matchlength);
        root.gml_Script_s_set_up_uniforms_exhibition(mm, mm);
        root.gml_Script_btn_click_Exhibition_Play(mm, mm);
        set(mm.gmlmap_options, 'exh_op_matchlength', ownExh);
        startTracking();
        /* lift the cover once the match is up and its field has been painted */
        var waits = 0, show = root.setInterval(function () {
          if (++waits < 60 && Number(root.g_pBuiltIn.get_current_room()) % 0x1000000 !== 17) return;
          root.clearInterval(show); root.setTimeout(function () { cover(false); }, 1500);
        }, 100);
      }, 100);
    } catch (e) {
      console.error('[RTG] could not start match', e);
      cover(false);
      app.style.display = 'flex'; root.JudeRTG.abandoned();
      app.insertAdjacentHTML('afterbegin', '<div class="flash">Could not start the match. Use Sim game.</div>');
    }
  };
  /* ---------- position battle drills: the game's own practice, your team only ---------- */
  var DRILL = [
    {name: 'ROUTE THROWS', mode: 3, reps: 8, each: 14, tip: 'DRAG BACK AND LET GO TO THROW TO YOUR RECEIVER. A NEW ROUTE EVERY TIME', unit: 'CATCHES'},
    {name: 'TARGET PRACTICE', mode: 4, reps: 8, each: 12.5, tip: 'DRAG BACK AND LET GO. HIT THE YELLOW DUMMY IN THE BOX', unit: 'HITS'},
    {name: 'SCRAMBLE LANE', mode: 2, reps: 3, per: 7.5, tip: 'DRAG FORWARD AND HOLD TO RUN. GET PAST THE DEFENDERS', unit: 'YARDS'}
  ];
  var dr = null, bar = null;
  function room() { return Number(root.g_pBuiltIn.get_current_room()) % 0x1000000; }
  function first(id) { var a = root.GetWithArray(id); return a && a[0]; }
  function all(id) { var a = root.GetWithArray(id) || [], out = []; for (var k in a) if (a.hasOwnProperty(k) && a[k]) out.push(a[k]); return out; }
  /* a drill counts catches, hits or yards; this turns the count into the 0-100 the battle is decided on */
  function scoreOf(d, got) { return Math.max(0, Math.min(100, Math.round(d.per ? got / d.reps * d.per : got * d.each))); }
  function score() { return scoreOf(dr.d, dr.live.got); }
  /* the count that wins the rep, so the screen never shows a bare score */
  function needFor(d, him) { var n = 0; while (n < 400 && scoreOf(d, n) <= him) n++; return n; }
  function shuffle(l) { for (var i = l.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), x = l[i]; l[i] = l[j]; l[j] = x; } return l; }
  function between(a, b) { return a + Math.random() * (b - a); }
  /* the stock practice gives your receiver the same route every time: deal a different one each rep */
  function newRoute(wr, qb) {
    if (!dr.routes || !dr.routes.length) dr.routes = shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]);
    var id = dr.routes.pop(), side = Math.random() < 0.5 ? -1 : 1;
    wr.y = qb.y + side * between(75, 140);
    var path = root.path_duplicate(root.YYASSET_REF(0x05000000 + id));
    if (Number(wr.gmlfacing) === -1) { root.path_mirror(path); root.path_shift(path, -root.path_get_x(path, 0), 0); }
    var start = root.path_get_y(path, 0), end = root.path_get_y(path, root.path_get_number(path) - 1) - start;
    /* turn the break back inside if it would run him out of bounds */
    if (wr.y + end < 150 || wr.y + end > 450) { root.path_flip(path); root.path_shift(path, 0, start - root.path_get_y(path, 0)); }
    if (root.path_exists(wr.gmlmy_route)) root.path_delete(wr.gmlmy_route);
    wr.gmlmy_route = path; wr.gmlmy_route_startx = wr.x; wr.gmlmy_route_starty = wr.y;
  }
  /* Coverage: your own teammates in the other jersey. Distances are downfield from your QB (20 = one yard). */
  function made(obj, make) {
    var before = all(root.YYASSET_REF(obj));
    make();
    return all(root.YYASSET_REF(obj)).filter(function (d) { return before.indexOf(d) < 0; })[0] || null;
  }
  function offense(pos) { return all(root.YYASSET_REF(0x6c)).filter(function (p) { return !pos || Number(p.gmlposition) === pos; }); }
  /* job: 'zone' guards its box, 'man' shadows your receiver, 'rush' comes after you */
  function defender(c, other, job, z, speed) {
    var p = made(0x6d, function () { root.instance_create_layer(0, 0, 'Players', root.YYASSET_REF(0x6d)); });
    if (!p) return;
    root.gml_Script_s_set_skills_and_skin(p, c);
    p.gmlposition = job === 'rush' ? 6 : 9;
    p.x = (z.x1 + z.x2) / 2; p.y = (z.y1 + z.y2) / 2;
    p.rbDrill = {job: job, z: z, speed: Math.min(1, speed)};
    return p;
  }
  function box(qb, way, from, to, top, bottom, lit) {
    var a = qb.x + from * way, b = qb.x + to * way;
    return {x1: Math.min(a, b), x2: Math.max(a, b), y1: top, y2: bottom, lit: !!lit};
  }
  function zones(c, other) {
    var d = dr.d, hardBy = Math.max(0, dr.level - 2) * 0.08, qb = offense(1)[0], way = Number(c.gmldrivedir) || 1;
    if (!qb) return;
    dr.paint = [];
    var cover = function (job, from, to, top, bottom, speed, hide) {
      var z = box(qb, way, from, to, top, bottom);
      if (!hide) dr.paint.push(z);
      return defender(c, other, job, z, speed);
    };
    if (d.mode === 3) {
      var sp = 0.72 + hardBy + dr.live.rep * 0.025, wr = offense(4)[0] || offense().filter(function (p) { return Number(p.gmlposition) !== 1 && Number(p.gmlposition) !== 5; })[0];
      if (wr) newRoute(wr, qb);
      var look = Math.floor(Math.random() * 3), slide = between(-40, 40);
      if (look === 0) { /* two high */
        cover('zone', 200, 320, 160 + slide, 300 + slide, sp); cover('zone', 200, 320, 300 + slide, 440 + slide, sp);
      } else if (look === 1) { /* three underneath */
        cover('zone', 80, 180, 150, 260, sp); cover('zone', 100, 200, 250 + slide, 360 + slide, sp); cover('zone', 80, 180, 340, 450, sp);
      } else { /* one robber */
        cover('zone', 130, 280, 220 + slide, 380 + slide, sp + 0.05);
      }
      /* the corner: tight on him, or playing off */
      if (wr) { var off = look === 2 ? 30 : between(60, 130), k = cover('man', 60, 80, wr.y - 20, wr.y + 20, sp + 0.1, true); if (k) { k.x = wr.x + off * way; k.y = wr.y + between(-25, 25); } }
      if (look !== 1) cover('rush', 110, 130, 330, 370, 1, true);
    } else if (d.mode === 4) {
      /* the bag is replaced by one in a lit zone, with coverage around it */
      all(root.YYASSET_REF(0x6e)).forEach(function (old) { root.instance_destroy(old); });
      var n = Math.floor(Math.random() * 3), depth = [[80, 160], [180, 260], [290, 370]][n];
      var top = 160 + Math.floor(Math.random() * 3) * 60, sp2 = 0.68 + hardBy + dr.live.got * 0.03;
      var lit = box(qb, way, depth[0], depth[1], top, top + 150, true);
      dr.paint.push(lit);
      var bag = made(0x6e, function () { root.gml_Script_s_create_dummy(c, other, (lit.x1 + lit.x2) / 2, top + 75, 1 + hardBy * 4, 0, 50); });
      if (bag) bag.gmledge_pause = 80;
      cover('zone', depth[0] - 25, depth[1] + 25, top - 10, top + 160, sp2);
      if (n) cover('zone', depth[0] - 70, depth[0] - 20, 180, 420, sp2 + 0.1);
    } else {
      var sp3 = 0.72 + hardBy + dr.live.rep * 0.07, shift = between(-70, 70), split = between(250, 350);
      cover('zone', 90, 190, 230 + shift, 370 + shift, sp3);
      cover('zone', 230, 330, 168, split, sp3 + 0.05); cover('zone', 230, 330, split, 432, sp3 + 0.05);
      cover('zone', 370, 480, 168, 600 - split, sp3 + 0.1); cover('zone', 370, 480, 600 - split, 432, sp3 + 0.1);
    }
  }
  /* QB drill defenders are as fast as your own players, and a little faster each rep */
  function keepUp(p) {
    var mine = offense().reduce(function (m, o) { return Math.max(m, Number(o.gmlmy_accel) || 0); }, 0);
    if (!mine) return;
    var edge = Math.max(0, dr.level - 2) * 0.04;
    p.gmlmy_accel = mine * (dr.d.mode === 2 ? 0.83 + edge + dr.live.rep * 0.04 : 0.93 + edge + dr.live.rep * 0.006);
  }
  /* where each coverage man heads, every frame */
  function steer(p) {
    var j = p.rbDrill, z = j.z, ball = first(root.global.gmlmaster_ball), c = first(root.YYASSET_REF(0x69));
    if (dr && !dr.d.key) keepUp(p);
    if (j.job === 'rush' || !ball || !c) return;
    var state = Number(ball.gmlstate), way = Number(c.gmldrivedir) || 1, force = j.speed;
    var tx = (z.x1 + z.x2) / 2, ty = (z.y1 + z.y2) / 2;
    var near = function (o, pad) { return o.x > z.x1 - pad && o.x < z.x2 + pad && o.y > z.y1 - pad && o.y < z.y2 + pad; };
    var wr = offense().filter(function (o) { return Number(o.gmlposition) !== 1 && Number(o.gmlposition) !== 5; })[0];
    var who = ball.gmlholder && ball.gmlholder !== -4 ? first(ball.gmlholder) : null;
    if (state === 0) { p.gmljforce = 0; return; }
    if (state === 3) {
      var land = first(root.YYASSET_REF(0x70)), spot = land && land.gmlbounce_x ? {x: land.gmlbounce_x, y: land.gmlbounce_y} : ball;
      if (j.job === 'man' && wr) { tx = wr.x; ty = wr.y; }
      else if (near(spot, 45)) { tx = spot.x; ty = spot.y; }
      force += 0.15;
    } else if (state === 5 && who && who.gmloffense) {
      if (!dr.d.key) { /* quarterback drills: everyone hunts the runner and heads where he is going, not where he is */
        var gap = Math.hypot(who.x - p.x, who.y - p.y), was = j.was || {x: who.x, y: who.y, vx: 0, vy: 0};
        j.was = {x: who.x, y: who.y, vx: was.vx * 0.8 + (who.x - was.x) * 0.2, vy: was.vy * 0.8 + (who.y - was.y) * 0.2};
        if (dr.d.mode === 2 || near(who, 130) || j.job === 'man' || gap < 170) {
          var lead = Math.min(20, gap / 4.5);
          tx = who.x + j.was.vx * lead; ty = who.y + j.was.vy * lead; force = 1; j.hunting = true;
        }
      } else if (near(who, 40) || j.job === 'man') { tx = who.x; ty = who.y; force += 0.1; }
    } else if (j.job === 'man' && wr) {
      tx = wr.x + 18 * way; ty = wr.y;
    } else if (wr) {
      tx = Math.max(z.x1, Math.min(z.x2, wr.x)); ty = Math.max(z.y1, Math.min(z.y2, wr.y));
    }
    var far = Math.hypot(tx - p.x, ty - p.y);
    if (far < 4) { p.gmljforce = 0; return; }
    p.gmljdir = root.point_direction(p.x, p.y, tx, ty);
    p.gmljforce = j.hunting && state === 5 ? 1 : Math.min(1, force, Math.max(0.3, far / 20));
  }
  if (typeof RBDefense !== 'undefined') {
    var steerBase = RBDefense.steer;
    RBDefense.steer = function (p) {
      if (dr && !dr.done && p.rbDrill) return steer(p);
      return steerBase.apply(this, arguments);
    };
  }
  /* drawn by the game itself, over the field and under the players (see rtgbuild.py) */
  root.RBC27DrillZones = function () {
    if (!dr || dr.done || room() !== 17) return;
    (dr.paint || []).filter(function (z) { return z.lit; }).forEach(function (z) {
      root.draw_set_colour(z.lit ? 65535 : 16777215);
      root.draw_set_alpha(z.lit ? 0.3 : 0.14); root.draw_rectangle(z.x1, z.y1, z.x2, z.y2, false);
      root.draw_set_alpha(z.lit ? 1 : 0.65); root.draw_rectangle(z.x1, z.y1, z.x2, z.y2, true); 
    });
    root.draw_set_alpha(1); root.draw_set_colour(16777215);
  };
  function saveState() { localStorage.setItem(root.JudeRTGKey ? root.JudeRTGKey() : 'jude_rtg', JSON.stringify(root.JudeRTG.state())); }
  /* adds the play that just ended to the drill total */
  function bank() {
    if (!dr.open) return;
    dr.open = false;
    if (dr.d.mode === 3 || dr.d.mode === 4) dr.live.got += dr.caught ? 1 : 0;
    if (dr.d.mode === 2) dr.live.got += Math.round(dr.yards);
    dr.live.rep++;
    saveState();
  }
  function drillBar() {
    if (!dr || dr.done) return;
    if (!bar) {
      bar = document.createElement('div'); bar.id = 'rtgdrill';
      bar.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:8px;text-align:center;z-index:99999;background:#16233f;color:#fff;border:3px solid #111;padding:5px 14px;font:14px/1.6 RTGP,monospace;white-space:nowrap';
      bar.innerHTML = '<div></div><div style="font-size:11px;color:#ffd23f"></div><div style="font-size:16px;min-height:22px"></div><button style="position:absolute;left:100%;margin-left:8px;bottom:0;font:12px RTGP,monospace;background:#e9e9e4;border:3px solid #111;padding:6px 10px;cursor:pointer">END DRILL</button>';
      bar.lastChild.onclick = function () { finish(); };
      document.body.appendChild(bar);
    }
    var d = dr.d, what = d.mode === 2 ? 'RUN' : d.mode === 4 ? 'BALL' : 'REP';
    var line = d.name + '  &middot;  ' + what + ' ' + Math.min(d.reps, dr.live.rep + 1) + '/' + d.reps + '  &middot;  ' + d.unit + ' ' + dr.live.got + '  &middot;  NEED ' + needFor(d, dr.him);
    if (bar.rbHtml !== line) bar.firstChild.innerHTML = bar.rbHtml = line;
    bar.children[1].textContent = d.tip;
    var say = dr.note && Date.now() - dr.noteAt < 2200 ? dr.note.replace(/^@?match_/i, '') : '';
    bar.children[2].textContent = say;
    bar.children[2].style.color = /miss|fail|no catch|incomplete|intercept/i.test(say) ? '#ff7a6a' : '#6ee06e';
  }
  function watch() {
    if (!dr || dr.done) return;
    if (room() !== 17) { if (dr.entered) finish(); return; }
    var c = first(root.YYASSET_REF(0x69)), ball = first(root.global.gmlmaster_ball);
    if (!c || !ball) return;
    dr.entered = true;
    var who = ball.gmlholder && ball.gmlholder !== -4 ? first(ball.gmlholder) : null;
    if (who && !who.gmloffense) { /* picked off: the rep is over */
      ball.gmlholder = -4; ball.gmlstate = 17; who = null; dr.caught = false;
    }
    if (who && Number(who.gmlposition) !== 1) dr.caught = true;
    if (who && dr.d.mode === 2) {
      var yds = (Number(who.x) - Number(c.gmlx_scrim)) * (Number(c.gmldrivedir) || 1) / 20;
      if (yds > dr.yards) dr.yards = Math.min(25, yds);
    }
    if (dr.d.mode === 4) {
      var pts = Number(c.gmlpractice_score_qb_mode) || 0;
      if (pts > dr.pts) { dr.caught = true; dr.pts = pts; }
      c.gmlseconds = 99; /* you get eight balls, not a clock */
    }
    drillBar();
  }
  function finish() {
    if (!dr || dr.done) return;
    bank();
    dr.done = true;
    root.clearInterval(dr.timer);
    if (bar) bar.remove();
    var you = score(), st = root.JudeRTG.state(), b = root.RTG.scoreRep(st, you), last = b && b.last;
    st.showBattle = true; saveState();
    var o = document.createElement('div'); o.id = 'rtgdone';
    o.style.cssText = 'position:fixed;inset:0;z-index:2147483647;display:flex;flex-direction:column;gap:22px;align-items:center;justify-content:center;background:rgba(14,22,44,.86);color:#fff;font:20px RTGP,monospace;text-align:center';
    o.innerHTML = '<div style="color:#ffd23f;font-size:30px">' + dr.d.name + ' DONE</div><div>YOU GOT ' + dr.live.got + ' ' + dr.d.unit + '  &middot;  YOU NEEDED ' + needFor(dr.d, last ? last.him : dr.him) + '</div>' +
      '<div style="font-size:26px;color:' + (last && last.won ? '#6ee06e' : '#ff7a6a') + '">' + (last && last.won ? 'YOU WON THE REP' : 'HE WON THE REP') + '</div>' +
      '<button style="font:18px RTGP,monospace;background:#ffd23f;border:4px solid #111;padding:12px 34px;cursor:pointer">CONTINUE</button>';
    o.lastChild.onclick = function () { location.reload(); };
    document.body.appendChild(o);
  }
  var hudName = root.rb_hud_draw_player;
  root.rb_hud_draw_player = function () { if (dr) return; return hudName.apply(this, arguments); };
  var banner = root.gml_Script_s_create_match_message;
  root.gml_Script_s_create_match_message = function () {
    if (!dr) return banner.apply(this, arguments);
    var before = all(root.YYASSET_REF(0x71)), out = banner.apply(this, arguments);
    all(root.YYASSET_REF(0x71)).forEach(function (m) {
      if (before.indexOf(m) >= 0) return;
      m.visible = false;
      dr.note = String(m.gmltext || ''); dr.noteAt = Date.now();
    });
    return out;
  };
  var setUp = root.gml_Script_s_set_up_practice;
  root.gml_Script_s_set_up_practice = function (inst, other) {
    if (!dr) return setUp.apply(this, arguments);
    if (dr.done) return;
    bank();
    var d = dr.d, c = inst;
    if (dr.live.rep >= d.reps) return finish();
    dr.open = true; dr.caught = false; dr.yards = 0;
    /* 0 keeps passing practice on passing; 1 lets the QB run himself; in target practice it moves the bag further out */
    c.gmlpractice_success = d.mode === 3 ? 0 : d.mode === 2 ? 1 : Math.min(8, dr.live.got);
    var message = root.gml_Script_s_create_message;
    root.gml_Script_s_create_message = function () {}; /* no tutorial popups */
    try { setUp.apply(this, arguments); } finally { root.gml_Script_s_create_message = message; }
    if (d.mode === 4) { c.gmlseconds = 99; dr.pts = Number(c.gmlpractice_score_qb_mode) || 0; }
    c.gmltap_msg = '';
    zones(c, other);
  };
  /* the stock practice hints ("throw the ball backwards") don't belong in a drill */
  var str = root.gml_Script_s_str;
  root.gml_Script_s_str = function (inst, other, key) { if (dr && /^training_/.test(key)) return '';
    /* the stock practice calls plenty of dead plays "success": say what really happened */
    if (dr && key === 'match_Hit') return 'Hit';
    if (dr && key === 'match_Miss') return 'Missed';
    if (dr && (key === 'match_Success' || key === 'match_Fail')) {
      if (dr.d.mode === 3) {
        /* the call can come before the next watch tick, so look at who has the ball right now */
        var ball = first(root.global.gmlmaster_ball), who = ball && ball.gmlholder && ball.gmlholder !== -4 ? first(ball.gmlholder) : null;
        if (who && !who.gmloffense) return 'Intercepted';
        if (who && Number(who.gmlposition) !== 1) dr.caught = true;
        return dr.caught ? 'Caught' : 'No catch';
      }
      if (dr.d.mode === 2) return Math.round(dr.yards) + ' yards';
    }
    return str.apply(this, arguments); };
  var endQb = root.gml_Script_s_end_qb_mode_practice;
  root.gml_Script_s_end_qb_mode_practice = function () { if (dr) return finish(); return endQb.apply(this, arguments); };
  /* a drill never writes to any dynasty */
  var saveGame = root.gml_Script_s_savegame;
  root.gml_Script_s_savegame = function () { if (dr) return; return saveGame.apply(this, arguments); };

  root.JudeDrill = function (school) {
    var app = document.getElementById('rtg');
    var fail = function (e) {
      console.error('[RTG] could not start the drill', e);
      dr = null; job = null; cover(false); app.style.display = 'flex';
      app.insertAdjacentHTML('afterbegin', '<div class="flash">Could not start the drill. Use Sim rep.</div>');
    };
    try {
      var st = root.JudeRTG.state(), b = st.battle, m = master();
      var d = DRILL[(b.w + b.l) % 3];
      if (!b.live || b.live.kind !== d.mode) b.live = {kind: d.mode, rep: 0, got: 0};
      job = {pos: st.pos, name: st.name, battle: true};
      hard = {level: root.RTG.hardness(st).level, opp: 0, mates: 0};
      var him = root.RTG.battleTarget(st);
      saveState();
      root.rb_college_exh_begin(m, m);
      var fx = root.global.gmlexh_fix, mine = uidByName(m, school);
      if (mine === null) throw new Error('team not found: ' + school);
      set(fx, 'away_team', mine); set(fx, 'home_team', mine);
      m.gmlplayerteamindex = 1;
      cover(true, d.name, d.tip + '<br><br><span style="font-size:22px;color:#ffd23f">GET ' + needFor(d, him) + ' ' + d.unit + ' TO WIN THE REP</span>');
      app.style.display = 'none';
      var tries = 0, wait = root.setInterval(function () {
        if (++tries > 100) { root.clearInterval(wait); return fail('timeout'); }
        if (room() !== ROOM_UNIFORMS) return;
        root.clearInterval(wait);
        try {
          var mm = master();
          mm.gmlplayerteamindex = 1;
          apply(mm);
          root.RBC27DragRun = true;
          root.gml_Script_s_set_up_uniforms_exhibition(mm, mm);
          mm.gmlgamepractice = d.mode; mm.gmlintro = 99;
          dr = {d: d, him: him, level: hard.level, live: b.live, open: false, done: false, caught: false, yards: 0, pts: 0};
          root.room_goto(root.YYASSET_REF(0x03000011));
          dr.timer = root.setInterval(watch, 50);
          root.setTimeout(function () { cover(false); }, 3500);
        } catch (e) { fail(e); }
      }, 100);
    } catch (e) { fail(e); }
  };

  /* your player takes the starting spot at your position */
  var rosters = root.rb_college_exh_rosters;
  root.rb_college_exh_rosters = function () {
    var r = rosters.apply(this, arguments);
    if (!job) return r;
    var p = myPlayer(root.global.gmlexh_roster_p1);
    bump(root.global.gmlexh_roster_p0, hard.opp, null);
    bump(root.global.gmlexh_roster_p1, -hard.mates, p);
    if (p !== null) {
      var names = job.name.trim().split(/\s+/);
      set(p, 'fname', names.length > 1 ? names[0] : ''); set(p, 'lname', names[names.length - 1]);
      var q = root.RTG.ensure(root.JudeRTG.state()).attr;
      var lvl = function (r) { return Math.max(1, Math.min(10, Math.round((r - 48) / 5))); };
      var skl = job.pos === 'QB' ? (q.sac + q.mac + q.dac) / 3 : job.pos === 'RB' ? (q.car + q.awr) / 2 : (q.cat + q.rte) / 2;
      set(p, 'skill', lvl(skl)); set(p, 'speed', lvl(q.spd)); set(p, 'strength', lvl(job.pos === 'QB' ? q.thp : q.btk)); set(p, 'stamina', lvl(q.sta));
      set(p, 'rb_rtg', 1);
      /* your face and number: sheets 0-2 are light (skin 2), 3 is mix (skin 1), 4-11 are dark (skin 0) */
      var st = root.JudeRTG.state(), L = st && st.look;
      if (L) {
        set(p, 'skin', L.sheet < 3 ? 2 : L.sheet === 3 ? 1 : 0);
        set(p, 'face_y', L.sheet < 3 ? L.sheet : L.sheet === 3 ? 0 : L.sheet - 4);
        set(p, 'face_x', L.k); set(p, 'face_set', 0); set(p, 'number', L.num);
      }
    }
    return r;
  };
  /* ---------- your ratings on the field ---------- */
  function isMine(p) { return !!(p && p.gmlpmap && p.gmlpmap !== -4 && Number(get(p.gmlpmap, 'rb_rtg')) === 1); }
  function tierOf(id) { return root.RTG.activeTier(root.JudeRTG.state(), id); }
  /* runs once for every copy of your QB the game spawns */
  function boost(p) {
    var q = root.JudeRTG.state().attr;
    p.rbcBoosted = true;
    p.gmlmy_throw_power *= 1 + 0.02 * tierOf('cannon');
    p.gmlmy_accel *= 1 + 0.015 * tierOf('downhill');
    p.gmljumps = (q.agi >= 80 ? 1 : 0) + Math.ceil(tierOf('magician') / 2);
    p.gmlstiff_arm = (q.btk >= 80 ? 1 : 0) + Math.ceil(tierOf('extender') / 2);
    p.gmlmy_route_alpha = tierOf('general') ? 1 : Math.max(0.35, Math.min(1, (q.awr - 40) / 45));
  }
  /* accuracy: the worse the rating for that distance, the more the ball drifts off your aim */
  var runError = root.RBC27RunThrowError;
  root.RBC27RunThrowError = function (ball) {
    var list = job && ball.gmlholder && ball.gmlholder !== -4 && root.GetWithArray(ball.gmlholder), qb = list && list[0];
    if (!isMine(qb)) return runError && runError(ball);
    var q = root.JudeRTG.state().attr, len = Number(ball.gmldragdist) || 0, moving = !!ball.rbRun;
    ball.rbRun = null;
    var deep = len >= 70, rating = deep ? q.dac : len >= 45 ? q.mac : q.sac;
    var spread = Math.max(0, 90 - rating) * 0.12 * (1 - 0.25 * tierOf(deep ? 'dot' : 'ontime'));
    if (moving) spread += (1 + Math.max(0, 90 - q.tor) * 0.15) * (1 - 0.25 * tierOf('deadeye'));
    ball.gmldirec += (Math.random() * 2 - 1) * spread;
    ball.gmlvelocity *= 1 + (Math.random() * 2 - 1) * spread / 150;
  };

  /* ---------- RB and WR: the computer plays quarterback, you are your man ---------- */
  var stick = null, snapAt = 0;
  function skill() { return !!(job && !job.battle && job.pos !== 'QB'); }
  function holderOf(ball) { return ball && ball.gmlholder && ball.gmlholder !== -4 ? first(ball.gmlholder) : null; }
  root.RBC27IsMine = function (p) { return skill() && isMine(p); };
  /* someone else has the ball: your finger does nothing to him */
  root.RBC27NotMine = function () {
    if (qbGame()) return !!receiver();
    if (!skill()) return false;
    var who = holderOf(first(root.global.gmlmaster_ball));
    return !!(who && who.gmloffense && !isMine(who));
  };
  /* ---------- QB: you throw (and run it yourself); your receivers and kickers are their own men ---------- */
  function qbGame() { return !!(job && !job.battle && job.pos === 'QB'); }
  var thrown = null; /* the passer, once the ball has left his hand this play */
  function receiver() {
    var ball = first(root.global.gmlmaster_ball), cont = first(root.YYASSET_REF(0x69));
    if (!ball || !cont || Number(cont.gmlpossession) !== Number(cont.gmlhuman_team) || Number(cont.gmlkicking)) return null;
    var state = Number(ball.gmlstate), who = holderOf(ball);
    if (state <= 2) { thrown = null; return null; }
    if (state === 3) { if (!thrown) thrown = {}; return null; }
    return thrown && who && who.gmloffense ? who : null;
  }
  /* after the catch he runs for the end zone and cuts away from whoever is closing in */
  function runFor(p) {
    var cont = first(root.YYASSET_REF(0x69)), dir = Number(cont.gmldrivedir) === -1 ? -1 : 1, dy = 0;
    all(root.YYASSET_REF(0x6d)).forEach(function (d) {
      var ahead = (d.x - p.x) * dir, off = p.y - d.y, gap = Math.hypot(ahead, off);
      if (ahead > -10 && gap < 110) dy += (off >= 0 ? 1 : -1) * (110 - gap) / 80;
    });
    if (p.y < 150) dy += (150 - p.y) / 40;
    if (p.y > 450) dy -= (p.y - 450) / 40;
    dy = Math.max(-1.2, Math.min(1.2, dy));
    if (root.path_exists(p.gmlmy_route)) root.path_delete(p.gmlmy_route);
    p.gmljdir = root.point_direction(0, 0, dir, dy);
    p.gmljforce = 1;
  }
  var tackling = root.gml_Script_s_check_tackling;
  root.gml_Script_s_check_tackling = function (inst, other) {
    if (qbGame() && inst.gmloffense && !inst.gmldead && !(inst.gmltackling && inst.gmltackling !== -4)) {
      var ball = first(root.global.gmlmaster_ball), who = receiver();
      if (who && who.id === inst.id && Number(ball.gmlstate) === 5) runFor(inst);
    }
    return tackling.apply(this, arguments);
  };
  /* field goals and extra points are kicked by your kicker, the way the game's QB career does it */
  var kick = root.gml_Script_s_set_up_fieldgoal;
  root.gml_Script_s_set_up_fieldgoal = function (inst, other, how) {
    if (!qbGame()) return kick.apply(this, arguments);
    var m = master(), was = m.gmlqb_mode;
    m.gmlqb_mode = 1;
    try { return kick.apply(this, arguments); } finally { m.gmlqb_mode = was; }
  };
  /* the computer quarterback's own code, borrowed for your side of the ball */
  function asCpu(fn) {
    var R = RBDefense, was = R.playing;
    R.playing = function () { return true; };
    try { return fn(); } finally { R.playing = was; }
  }
  function snap(ball, cont) {
    var pass = Math.random() < (job.pos === 'WR' ? 0.85 : 0.35), R = RBDefense, chance = R.clockPassChance;
    R.clockPassChance = function () { return pass ? 1 : 0; };
    try { asCpu(function () { R.startOffense(ball, cont); }); } finally { R.clockPassChance = chance; }
    R.qbRolloutPlanned = false;
    snapAt = Date.now();
  }
  /* before the throw, drag to run your own route */
  function steerMine(down, mx, my) {
    root.RBC27SkillSteer = null;
    if (!down) { stick = null; return; }
    if (!stick) { stick = {x: mx, y: my}; return; }
    var dx = mx - stick.x, dy = my - stick.y, len = Math.hypot(dx, dy);
    if (len < 18) return;
    if (len > 60) { stick.x = mx - dx * 60 / len; stick.y = my - dy * 60 / len; }
    root.RBC27SkillSteer = {x: dx, y: dy};
  }
  var updateBall = root.gml_Script_s_update_ball;
  root.gml_Script_s_update_ball = function (inst, other) {
    if (!skill()) { root.RBC27SkillSteer = null; return updateBall.apply(this, arguments); }
    var cont = first(root.YYASSET_REF(0x69)), state = Number(inst.gmlstate), qb = holderOf(inst);
    var mine = cont && Number(cont.gmlpossession) === Number(cont.gmlhuman_team);
    var scrimmage = mine && !Number(cont.gmlkicking) && state <= 2 && qb && qb.gmloffense && Number(qb.gmlposition) === 1;
    var down = root.mouse_check_button(1), mx = root.device_mouse_x_to_gui(0), my = root.device_mouse_y_to_gui(0);
    if (!scrimmage) {
      if (state === 3) steerMine(down, mx, my); else steerMine(false);
      return updateBall.apply(this, arguments);
    }
    if (state === 0) {
      steerMine(false);
      if (root.mouse_check_button_pressed(1) && my > 60 && root.gml_Script_s_is_touch_allowed(inst, other)) snap(inst, cont);
      return;
    }
    if (state === 2) {
      root.gml_Script_s_update_ball_offset(inst, other);
      steerMine(down && Date.now() - snapAt > 120, mx, my);
      var now = root.g_pBuiltIn.get_current_time();
      asCpu(function () { RBDefense.updatePassAI(inst, cont, now); });
    }
  };
  var SKILL_GOALS = {RB: ['carry', 'rush', 'firsts', 'rush'], WR: ['catch2', 'recyds', 'bigcatch', 'catch2']};

  /* ---------- drive goals: one clear job every time you get the ball ---------- */
  var GOALS = {
    td: {text: 'SCORE A TOUCHDOWN', need: 1, of: function (d) { return d.td ? 1 : 0; }},
    points: {text: 'PUT POINTS ON THE BOARD', need: 1, of: function (d) { return d.points ? 1 : 0; }},
    first2: {text: 'GET 2 FIRST DOWNS', need: 2, of: function (d) { return d.firsts; }},
    comp2: {text: 'COMPLETE 2 PASSES', need: 2, of: function (d) { return d.comp; }},
    yards: {text: 'THROW FOR 30 YARDS', need: 30, of: function (d) { return d.yds; }},
    carry: {text: 'BREAK ONE RUN OF 8+ YARDS', need: 1, of: function (d) { return d.burst >= 8 ? 1 : 0; }},
    rush: {text: 'RUN FOR 20 YARDS', need: 20, of: function (d) { return d.rush; }},
    firsts: {text: 'HELP GET 2 FIRST DOWNS', need: 2, of: function (d) { return d.firsts; }},
    catch2: {text: 'CATCH 2 PASSES', need: 2, of: function (d) { return d.rec; }},
    recyds: {text: '30 RECEIVING YARDS', need: 30, of: function (d) { return d.yds; }},
    bigcatch: {text: 'ONE CATCH OF 15+ YARDS', need: 1, of: function (d) { return d.long >= 15 ? 1 : 0; }},
    deep: {text: 'HIT ONE PASS OF 15+ YARDS', need: 1, of: function (d) { return d.long >= 15 ? 1 : 0; }},
    legs: {text: 'RUN FOR 8 YARDS', need: 8, of: function (d) { return d.rush; }},
    safe: {text: 'MOVE THE CHAINS, NO TURNOVER', need: 1, of: function (d) { return d.turnover ? 0 : d.firsts; }}
  };
  var BY_TYPE = {'POCKET PASSER': ['comp2', 'deep', 'first2', 'yards'], 'BACKFIELD CREATOR': ['deep', 'yards', 'legs', 'first2'],
    'DUAL THREAT': ['legs', 'first2', 'comp2', 'deep'], 'PURE RUNNER': ['legs', 'first2', 'legs', 'comp2']};
  var timer = null, hud = null;
  function pickGoal(c, side, t) {
    var us = Number(c.gmlteam_score[side]) || 0, them = Number(c.gmlteam_score[1 - side]) || 0, q = Number(c.gmlquarter), togo = 50 - Number(c.gmlscrimmage);
    if (togo <= 25) return 'td';
    if (q >= 4 && us < them) return 'points';
    if (q >= 4 && us > them) return 'safe';
    var pool = job && job.pos !== 'QB' ? SKILL_GOALS[job.pos] : BY_TYPE[root.RTG.archetype(root.JudeRTG.state())];
    return pool[(t.seed + t.list.length) % pool.length];
  }
  function show(title, body, color) {
    if (root.RBC27Opt && !root.RBC27Opt.goals) return hide();
    if (!hud) {
      hud = document.createElement('div'); hud.id = 'rtggoal';
      hud.style.cssText = 'position:fixed;right:8px;top:6px;text-align:center;z-index:99999;pointer-events:none;background:#16233f;color:#fff;border:3px solid #111;padding:5px 10px;font:14px/1.5 RTGP,monospace;white-space:nowrap';
      document.body.appendChild(hud);
    }
    var html = '<div style="font-size:11px;color:' + color + '">' + title + '</div>' + body;
    if (hud.rbHtml !== html) hud.innerHTML = hud.rbHtml = html;
    hud.style.display = 'block';
  }
  function hide() { if (hud) hud.style.display = 'none'; }
  function end(t) {
    var d = t.drive; if (!d) return;
    if (!d.settled) settle(t, d, false);
    t.drive = null;
  }
  function settle(t, d, done) {
    d.settled = true; t.list.push({text: GOALS[d.id].text, done: done});
    t.flash = Date.now() + 3500; t.done = done; t.label = GOALS[d.id].text;
  }
  function stats(pmap) {
    var n = function (k) { return Number(get(pmap, 'stat_' + k)) || 0; };
    return {rec: n('attempts'), comp: n('complete'), yds: n('yards'), rush: n('rush_yards'), lost: n('int') + n('fumbles'), td: n('touchdowns') + n('rush_touchdowns')};
  }
  function tick(t) {
    var cont = root.GetWithArray(root.YYASSET_REF(0x69)), c = cont && cont[0];
    if (!c || !c.gmlteam_score || Number(root.g_pBuiltIn.get_current_room()) % 0x1000000 !== 17) return hide();
    (root.GetWithArray(root.YYASSET_REF(0x6c)) || []).forEach(function (p) {
      if (!isMine(p)) return;
      t.pmap = p.gmlpmap;
      if (!p.rbcBoosted && Number(p.gmlmy_throw_power) > 0) boost(p);
    });
    var side = Number(c.gmlhuman_team) === 1 ? 1 : 0, mine = Number(c.gmlpossession) === side;
    var score = Number(c.gmlteam_score[side]) || 0, down = Number(c.gmldown), scrim = Number(c.gmlscrimmage);
    var half = Number(c.gmlquarter) > 2 ? 2 : 1;
    var d = t.drive;
    if (d && score > d.score) { d.points = score - d.score; if (d.points >= 6) d.td = true; }
    if (d && t.pmap) {
      var now = stats(t.pmap);
      /* the completion is counted at the catch but its yards only when the play ends, so go by the yards */
      if (now.yds > d.last.yds) d.long = Math.max(d.long, now.yds - d.last.yds);
      if (now.rush > d.last.rush) d.burst = Math.max(d.burst, now.rush - d.last.rush);
      d.rec = now.rec - d.base.rec; d.comp = now.comp - d.base.comp; d.yds = now.yds - d.base.yds; d.rush = now.rush - d.base.rush;
      d.turnover = now.lost > d.base.lost; if (now.td > d.base.td) d.td = d.points = true;
      d.last = now;
    }
    /* a new set of downs further up the field is a first down */
    if (d && mine && down >= 1 && down <= 4) {
      if (down === 1 && scrim >= d.from + 9.5) { d.firsts++; d.from = scrim; }
      else if (down === 1 && scrim < d.from) d.from = scrim;
    }
    if (d && !d.settled) {
      var g = GOALS[d.id];
      if (g.of(d) >= g.need) settle(t, d, true);
      else if (d.id === 'safe' && d.turnover) settle(t, d, false);
    }
    if (d && d.points) t.scored = true;
    if (d && (!mine || d.points || half !== d.half || down === 99)) end(t);
    if (!mine || down > 4) t.scored = false; /* no new goal while a touchdown is being celebrated */
    if (!t.drive && mine && t.pmap && Number(c.gmlstate) === 2 && down >= 1 && down <= 4 && !t.scored) {
      var base = stats(t.pmap);
      t.drive = {id: pickGoal(c, side, t), score: score, half: half, from: scrim, firsts: 0, comp: 0, rec: 0, yds: 0, rush: 0, burst: 0, long: 0, base: base, last: base};
    }
    d = t.drive;
    if (Date.now() < t.flash) return show(t.done ? 'DRIVE GOAL COMPLETE' : 'DRIVE GOAL MISSED', t.label, t.done ? '#6ee06e' : '#ff7a6a');
    if (!d || d.settled) return hide();
    var goal = GOALS[d.id], have = Math.max(0, Math.round(goal.of(d)));
    show('DRIVE GOAL', goal.text + (goal.need > 1 ? '  <span style="color:#ffd23e">' + have + '/' + goal.need + '</span>' : ''), '#ffd23e');
  }
  function startTracking() {
    stopTracking();
    job.track = {list: [], drive: null, pmap: null, flash: 0, seed: Math.floor(Math.random() * 4)};
    var t = job.track;
    timer = root.setInterval(function () { try { tick(t); } catch (e) { console.warn('[RTG] drive goals', e); } }, 100);
  }
  function stopTracking() { if (timer) root.clearInterval(timer); timer = null; if (hud) hud.remove(); hud = null; }

  var post = root.rb_college_exh_postmatch;
  root.rb_college_exh_postmatch = function (inst, other) {
    if (job) {
      try {
        var c = root.GetWithArray(root.YYASSET_REF(0x69))[0], side = Number(c.gmlhuman_team) === 1 ? 1 : 0;
        var list = c.gmlteam_roster[side], mine = null;
        for (var i = 0; i < root.ds_list_size(list); i++) { var p = root.ds_list_find_value(list, i); if (Number(get(p, 'rb_rtg')) === 1) mine = p; }
        if (mine === null) mine = myPlayer(list);
        var line = root.RBC27CareerSenior.statLine(job.pos, function (k) { return mine === null ? 0 : get(mine, k); });
        var goals = [];
        if (job.track) { try { tick(job.track); } catch (e) {} end(job.track); goals = job.track.list; }
        root.JudeRTG.result(line, Number(c.gmlteam_score[side]) || 0, Number(c.gmlteam_score[1 - side]) || 0, goals);
      } catch (e) { console.error('[RTG] could not read the result', e); root.JudeRTG.abandoned(); }
      job = null;
      restore();
      var out = post.apply(this, arguments);
      leave(4000); /* let the final score show */
      return out;
    }
    return post.apply(this, arguments);
  };
  var exit = root.rb_college_exh_exit;
  root.rb_college_exh_exit = function () {
    var out = exit.apply(this, arguments);
    if (job) { job = null; restore(); root.JudeRTG.abandoned(); leave(); }
    return out;
  };
})(window);
