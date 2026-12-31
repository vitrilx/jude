/* Runs one real Retro Bowl match for Road to Glory and hands the stat line back. */
(function (root) {
  'use strict';
  var POS = {QB: 1, RB: 2, TE: 3, WR: 4}, ROOM_UNIFORMS = 47;
  var job = null, hard = null, own = null;
  /* Road to Glory's own match options; your normal game settings are put back afterwards */
  function apply(m) {
    var p = {len: 0, diff: 2, sound: 1, weather: 1, drag: 1, dir: 1};
    try { var saved = JSON.parse(localStorage.getItem('jude_rtg_settings')); for (var k in saved) if (k in p && typeof saved[k] === 'number') p[k] = saved[k]; } catch (e) {}
    if (!own) own = {len: m.gmlop_matchlength, diff: m.gmlop_difficulty, autorun: m.gmlop_autorun, dir: get(m.gmlmap_options, 'exh_op_drivedir'), sound: get(m.gmlmap_options, 'op_soundfx'), weather: get(m.gmlmap_options, 'op_weather')};
    if (job.battle) p.len = -1; /* camp scrimmages are short */
    m.gmlop_matchlength = p.len; m.gmlop_difficulty = Math.max(p.diff, hard.level); m.gmlop_autorun = 1; root.RBC27DragRun = p.drag !== 0;
    set(m.gmlmap_options, 'exh_op_drivedir', p.dir);
    set(m.gmlmap_options, 'op_soundfx', p.sound); set(m.gmlmap_options, 'op_weather', p.weather);
    job.mins = 2 + p.len;
    var st = root.JudeRTG.state(); if (st && st.pending) { st.pending.mins = job.mins; localStorage.setItem('jude_rtg', JSON.stringify(st)); }
  }
  function restore() {
    if (!own) return;
    var m = master();
    m.gmlop_matchlength = own.len; m.gmlop_difficulty = own.diff; m.gmlop_autorun = own.autorun;
    set(m.gmlmap_options, 'exh_op_drivedir', own.dir);
    set(m.gmlmap_options, 'op_soundfx', own.sound); set(m.gmlmap_options, 'op_weather', own.weather);
    own = null;
    root.RBC27DragRun = true;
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
  function cover(on) {
    var c = document.getElementById('rtgload');
    if (on && !c) {
      c = document.createElement('div'); c.id = 'rtgload'; c.innerHTML = '<div style="text-align:center;line-height:1.8">GAME DAY<div style="font-size:14px;color:#fff">A NEW DRIVE GOAL EVERY TIME YOU GET THE BALL</div></div>';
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
      set(p, 'skill', lvl((q.sac + q.mac + q.dac) / 3)); set(p, 'speed', lvl(q.spd)); set(p, 'strength', lvl(q.thp)); set(p, 'stamina', lvl(q.sta));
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

  /* ---------- drive goals: one clear job every time you get the ball ---------- */
  var GOALS = {
    td: {text: 'SCORE A TOUCHDOWN', need: 1, of: function (d) { return d.td ? 1 : 0; }},
    points: {text: 'PUT POINTS ON THE BOARD', need: 1, of: function (d) { return d.points ? 1 : 0; }},
    first2: {text: 'GET 2 FIRST DOWNS', need: 2, of: function (d) { return d.firsts; }},
    comp2: {text: 'COMPLETE 2 PASSES', need: 2, of: function (d) { return d.comp; }},
    yards: {text: 'THROW FOR 30 YARDS', need: 30, of: function (d) { return d.yds; }},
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
    var pool = BY_TYPE[root.RTG.archetype(root.JudeRTG.state())];
    return pool[(t.seed + t.list.length) % pool.length];
  }
  function show(title, body, color) {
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
    return {comp: n('complete'), yds: n('yards'), rush: n('rush_yards'), lost: n('int') + n('fumbles'), td: n('touchdowns') + n('rush_touchdowns')};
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
      if (now.comp > d.last.comp) d.long = Math.max(d.long, now.yds - d.last.yds);
      d.comp = now.comp - d.base.comp; d.yds = now.yds - d.base.yds; d.rush = now.rush - d.base.rush;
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
      t.drive = {id: pickGoal(c, side, t), score: score, half: half, from: scrim, firsts: 0, comp: 0, yds: 0, rush: 0, long: 0, base: base, last: base};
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
