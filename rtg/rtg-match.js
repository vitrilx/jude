/* Runs one real Retro Bowl match for Road to Glory and hands the stat line back. */
(function (root) {
  'use strict';
  var POS = {QB: 1, RB: 2, TE: 3, WR: 4, EDGE: 6, LB: 7, CB: 8, S: 9, K: 10}, ROOM_UNIFORMS = 47;
  function onD() { return !!(job && !job.battle && POS[job.pos] >= 6 && POS[job.pos] <= 9); }
  var job = null, hard = null, own = null;
  /* Road to Glory's own match options; your normal game settings are put back afterwards */
  function apply(m) {
    var p = {len: 0, diff: 2, sound: 1, weather: 1, drag: 1, dir: 1};
    var picked = {};
    try { var saved = JSON.parse(localStorage.getItem('jude_rtg_settings')); for (var k in saved) { if (typeof saved[k] !== 'number') continue; picked[k] = saved[k]; if (k in p) p[k] = saved[k]; } } catch (e) {}
    if (!own) own = {len: m.gmlop_matchlength, diff: m.gmlop_difficulty, autorun: m.gmlop_autorun, dir: get(m.gmlmap_options, 'exh_op_drivedir'), sound: get(m.gmlmap_options, 'op_soundfx'), weather: get(m.gmlmap_options, 'op_weather')};
    m.gmlop_matchlength = p.len; m.gmlop_difficulty = Math.max(p.diff, hard.level); m.gmlop_autorun = 1; root.RBC27DragRun = p.drag !== 0;
    /* an RB or WR never plays defense: the other team's drives are simulated */
    if (typeof RBDefense !== 'undefined') { if (own.def === undefined) own.def = RBDefense.enabled; RBDefense.enabled = onD() ? true : job.pos === 'QB' || job.battle ? own.def : false; }
    set(m.gmlmap_options, 'exh_op_drivedir', p.dir);
    set(m.gmlmap_options, 'op_soundfx', p.sound); set(m.gmlmap_options, 'op_weather', p.weather);
    /* exhibition-style games read their own copies of weather and kickoffs */
    if (own.more === undefined) own.more = {};
    keep(m, 'exh_op_weather', p.weather ? 0 : 1);
    if (picked.replays !== undefined) keep(m, 'op_replays', picked.replays ? 2 : 0);
    /* only a kicker kicks off: for everyone else it just happens */
    var ko = job.pos === 'K' ? 1 : 0; keep(m, 'op_kickoffs', ko); keep(m, 'exh_op_kickoffs', ko);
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
    if (on && !c) document.body.appendChild(root.JudeScreen('rtgload', title || 'GAME DAY', sub || 'A NEW DRIVE GOAL EVERY TIME YOU GET THE BALL'));
    else if (!on && c) c.remove();
  }
  function leave(wait) { root.setTimeout(function () { location.reload(); }, wait || 50); }
  /* ---------- NFL: the real team fields, logos and scorebug already in the game files ---------- */
  var NFL_ART = {BUF: 'Buffalo_Bills', MIA: 'Miami_Dolphins', NE: 'New_England_Patriots', NYJ: 'New_York_Jets', DEN: 'Denver_Broncos', KC: 'Kansas_City_Chiefs', LAC: 'Los_Angeles_Chargers', LV: 'Las_Vegas_Raiders',
    BAL: 'Baltimore_Ravens', CIN: 'Cincinnati_Bengals', CLE: 'Cleveland_Browns', PIT: 'Pittsburgh_Steelers', HOU: 'Houston_Texans', IND: 'Indianapolis_Colts', JAC: 'Jacksonville_Jaguars', JAX: 'Jacksonville_Jaguars', TEN: 'Tennessee_Titans',
    DAL: 'Dallas_Cowboys', NYG: 'New_York_Giants', PHI: 'Philadelphia_Eagles', WAS: 'Washington_Commanders', ARI: 'Arizona_Cardinals', LAR: 'Los_Angeles_Rams', SF: 'San_Francisco_49ers', SEA: 'Seattle_Seahawks',
    CHI: 'Chicago_Bears', DET: 'Detroit_Lions', GB: 'Green_Bay_Packers', MIN: 'Minnesota_Vikings', ATL: 'Atlanta_Falcons', CAR: 'Carolina_Panthers', NO: 'New_Orleans_Saints', TB: 'Tampa_Bay_Buccaneers'};
  function artStem(team) { return NFL_ART[String(team.tla).replace(/\./g, '')]; }
  root.JudeNflStem = artStem;
  var venue = null;
  function proSide(name, uid) {
    var t = (root.RTG_DATA.nfl || []).filter(function (x) { return x.n === name; })[0];
    if (!t || !artStem(t)) return null;
    return {uid: String(uid), name: artStem(t), conference: t.conf, team: t};
  }
  function proVenue(pending, mine, opp) {
    var st = root.JudeRTG.state();
    if (!st.pro) return null;
    var home = proSide(pending.mine, mine), away = proSide(pending.opp, opp), bowl = !!(st.pro.playoff && st.pro.playoff.round === 3);
    return home && away ? {home: home, away: away, neutral: bowl, midfield: bowl ? 'NFL' : ''} : null;
  }
  function side(uid) { return venue && job ? [venue.home, venue.away].filter(function (x) { return x.uid === String(uid); })[0] || null : null; }
  root.RBC27FranchiseMatch = {
    hashRows: [101, 130],
    field: function (away, home) { return venue && job && venue.away.uid === String(away) && venue.home.uid === String(home) ? venue : null; },
    teamInfo: function (uid) {
      var x = side(uid);
      return x && {name: x.team.n, code: x.team.tla.replace(/\./g, ''), primary: '#' + x.team.k[1], secondary: '#' + x.team.k[2], assetStem: x.name};
    },
    scorebug: function () { return 'nflespn'; },
    debugScorebug: function () { return ''; }
  };
  /* NFL stadiums sell out */
  var attendance = root.rb_crowd_attendance;
  if (attendance) root.rb_crowd_attendance = function () { return venue && job ? 8 : attendance.apply(this, arguments); };
  /* you call plays only when you are the quarterback (or outside Road to Glory) */
  root.JudePlayCall = function () { return !job || (!job.battle && job.pos === 'QB'); };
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
      venue = proVenue(pending, mine, opp);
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
  /* RB and WR reps. The computer quarterback throws; you tap to snap and drag your man. Every one uses passing practice (mode 3). */
  var KICKS = {name: 'FIELD GOALS', mode: 1, reps: 6, each: 16.7, tip: 'SET YOUR AIM AND POWER. PUT IT THROUGH THE UPRIGHTS', unit: 'MADE'};
  var SKILL_DRILL = {
    K: [KICKS, KICKS, KICKS],
    RB: [
      {key: 'hole', name: 'HIT THE HOLE', mode: 3, reps: 6, tip: 'TAP TO TAKE THE HANDOFF. DRAG THROUGH THE LIT GAP', unit: 'GAPS', each: 16},
      {key: 'check', name: 'CHECKDOWN', mode: 3, reps: 6, tip: 'TAP TO SNAP. DRAG TO GET OPEN, CATCH IT AND GET 3 YARDS', unit: 'GOOD REPS', each: 16},
      {key: 'gauntlet', name: 'THE GAUNTLET', mode: 3, reps: 3, tip: 'TAP TO TAKE THE HANDOFF. DRAG TO CUT THROUGH THE ZONES', unit: 'YARDS', per: 7.5}
    ],
    WR: [
      {key: 'one', name: 'ONE ON ONE', mode: 3, reps: 8, tip: 'TAP TO SNAP. DRAG TO RUN YOUR ROUTE AND SHAKE THE CORNER', unit: 'CAUGHT', each: 16},
      {key: 'soft', name: 'SOFT SPOT', mode: 3, reps: 6, tip: 'BE IN THE LIT ZONE WHEN YOU CATCH IT: SHORT 1, MID 2, DEEP 3', unit: 'POINTS', each: 10},
      {key: 'yac', name: 'AFTER THE CATCH', mode: 3, reps: 3, tip: 'TAP TO SNAP, CATCH THE SHORT ONE, THEN DRAG FOR YARDS', unit: 'YARDS', per: 7.5}
    ]
  };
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
    /* practice defenders have ordinary hands: a tipped ball more often than a pick */
    p.gmlskill = Math.max(1, Math.min(6, dr.level));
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
    if (d.mode === 1) return;
    if (d.key) return skillZones(c, other, qb, way, hardBy);
    var cover = function (job, from, to, top, bottom, speed, hide) {
      var z = box(qb, way, from, to, top, bottom);
      if (!hide) dr.paint.push(z);
      return defender(c, other, job, z, speed);
    };
    if (d.mode === 3) {
      var sp = 0.58 + hardBy + dr.live.rep * 0.02, wr = offense(4)[0] || offense().filter(function (p) { return Number(p.gmlposition) !== 1 && Number(p.gmlposition) !== 5; })[0];
      if (wr) newRoute(wr, qb);
      var look = Math.floor(Math.random() * 3), slide = between(-40, 40);
      if (look === 0) { /* two high */
        cover('zone', 200, 320, 160 + slide, 300 + slide, sp); cover('zone', 200, 320, 300 + slide, 440 + slide, sp);
      } else if (look === 1) { /* three underneath */
        cover('zone', 80, 180, 150, 240, sp); cover('zone', 100, 200, 260 + slide, 340 + slide, sp - 0.06); cover('zone', 80, 180, 360, 450, sp);
      } else { /* one robber */
        cover('zone', 130, 280, 220 + slide, 380 + slide, sp + 0.05);
      }
      /* the corner: tight on him, or playing off */
      if (wr) { var off = look === 2 ? 45 : between(70, 140), k = cover('man', 60, 80, wr.y - 20, wr.y + 20, sp + 0.02, true); if (k) { k.x = wr.x + off * way; k.y = wr.y + between(-25, 25); } }
      if (look === 0) cover('rush', 110, 130, 330, 370, 1, true);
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
  function skillZones(c, other, qb, way, hardBy) {
    var k = dr.d.key, rep = dr.live.rep;
    var run = offense().filter(function (p) { var n = Number(p.gmlposition); return n !== 1 && n !== 5; })[0];
    if (!run) return;
    dr.me = run.id;
    var back = k === 'hole' || k === 'check' || k === 'gauntlet';
    if (back) { /* your back lines up behind the quarterback */
      if (root.path_exists(run.gmlmy_route)) root.path_delete(run.gmlmy_route);
      run.gmlposition = 2; run.x = qb.x - 45 * way; run.y = qb.y + (k === 'check' ? 40 : 0);
    }
    var cover = function (job, from, to, top, bottom, speed, hide) {
      var z = box(qb, way, from, to, top, bottom);
      if (!hide) dr.paint.push(z);
      return defender(c, other, job, z, speed);
    };
    if (k === 'hole') {
      var gap = Math.floor(Math.random() * 3), tops = [180, 270, 360], sp = 0.5 + hardBy + rep * 0.05;
      var lit = box(qb, way, 70, 130, tops[gap], tops[gap] + 60, true); dr.paint.push(lit); dr.lit = lit;
      [0, 1, 2].forEach(function (i) { if (i !== gap) cover('zone', 70, 140, tops[i] - 10, tops[i] + 70, sp); });
      cover('zone', 180, 270, 210, 390, sp - 0.05);
    } else if (k === 'check') {
      var sp2 = 0.5 + hardBy + rep * 0.04;
      cover('zone', 60, 170, 180, 300, sp2);
      cover('zone', 60, 170, 300, 420, sp2);
      cover('zone', 200, 310, 210, 390, sp2 + 0.08);
    } else if (k === 'gauntlet') {
      var sp3 = 0.5 + hardBy + rep * 0.07;
      cover('zone', 80, 180, 180, 420, sp3);
      cover('zone', 220, 320, 168, 300, sp3 + 0.05); cover('zone', 220, 320, 300, 432, sp3 + 0.05);
      cover('zone', 360, 470, 168, 300, sp3 + 0.1); cover('zone', 360, 470, 300, 432, sp3 + 0.1);
    } else {
      var sp4 = 0.55 + hardBy + rep * 0.035;
      var man = cover('man', 60, 80, run.y - 20, run.y + 20, sp4 + 0.1, true);
      if (man) { man.x = run.x + 50 * way; man.y = run.y; }
      if (k === 'one') {
        cover('zone', 220, 340, 200, 400, sp4);
        if (rep >= 3) cover('zone', 90, 200, 220, 380, sp4);
      } else if (k === 'soft') {
        var n = Math.floor(Math.random() * 3), depth = [[80, 160], [180, 260], [290, 370]][n];
        var top = 160 + Math.floor(Math.random() * 3) * 60;
        var spot = box(qb, way, depth[0], depth[1], top, top + 150, true); dr.paint.push(spot); dr.lit = spot; dr.value = n + 1;
        cover('zone', depth[0] - 25, depth[1] + 25, top - 10, top + 160, sp4 - 0.05);
      } else {
        cover('zone', 180, 290, 180, 300, sp4); cover('zone', 180, 290, 300, 420, sp4);
        cover('zone', 340, 450, 210, 390, sp4 + 0.1);
      }
    }
    rate(run);
  }
  /* your ratings count in a drill too */
  function rate(p) {
    var q = root.RTG.ensure(root.JudeRTG.state()).attr;
    if (Number(p.gmlmy_accel) > 0) p.gmlmy_accel *= 1 + (q.spd - 65) * 0.004;
    p.gmljumps = (q.agi >= 80 ? 1 : 0) + Math.ceil(tierOf('magician') / 2);
    p.gmlstiff_arm = (q.btk >= 80 ? 1 : 0) + Math.ceil(tierOf('extender') / 2);
    p.gmlskill = Math.max(1, Math.min(10, Math.round(((q.cat || q.awr) - 48) / 5)));
  }
  /* the quarterback's throw to you: led to where you are heading, with the game's own ball physics */
  function throwToMe(ball, cont) {
    var qb = holderOf(ball), to = first(dr.me);
    if (!qb || !to) return;
    var arc = Math.hypot(to.x - qb.x, to.y - qb.y) > 250 ? 0.34 : 0.22;
    var lead = RBDefense.receiverLeadAim(qb, to, cont, arc, []);
    var tx = lead.x + (Math.random() * 2 - 1) * 8, ty = lead.y + (Math.random() * 2 - 1) * 8;
    var far = Math.hypot(tx - qb.x, ty - qb.y), speed = RBDefense.speedForDistance(far, arc);
    ball.gmldirec = Math.atan2(ty - qb.y, tx - qb.x) * 180 / Math.PI;
    ball.gmlvelocity = speed; ball.gmlzvel = Math.max(1.85, speed * arc); ball.gmlheight = 1;
    ball.gmlbouncecount = 0; ball.gmlroll = 4; ball.gmlbullet_throw = false; ball.gmldragdist = Math.min(100, far / 5);
    cont.gmlrunning_play = false; cont.gmlkicking = 0;
    root.gml_Script_s_throw_ball(ball, cont);
    if (!qb.gmldead) root.gml_Script_s_set_anim(qb, cont, 12);
  }
  root.RBC27SkillDrill = function () { return !!(dr && dr.d.key && !dr.done); };
  var HOLD = {check: 1200, one: 1500, soft: 1700, yac: 700};
  /* one frame of an RB or WR rep; true when this handled the ball */
  function drillBall(inst, other) {
    var cont = first(root.YYASSET_REF(0x69)), state = Number(inst.gmlstate), qb = holderOf(inst);
    var down = root.mouse_check_button(1), mx = root.device_mouse_x_to_gui(0), my = root.device_mouse_y_to_gui(0);
    var behind = cont && state <= 2 && qb && qb.gmloffense && Number(qb.gmlposition) === 1;
    if (!behind) { if (state === 3) steerMine(down, mx, my); else steerMine(false); return false; }
    if (state === 0) {
      steerMine(false);
      if (dr.open && root.mouse_check_button_pressed(1) && my > 60 && root.gml_Script_s_is_touch_allowed(inst, other)) {
        var me = first(dr.me);
        cont.gmlplay_start = root.g_pBuiltIn.get_current_time();
        if (dr.d.key === 'hole' || dr.d.key === 'gauntlet') { if (me) { cont.gmlrunning_play = true; root.gml_Script_s_receive_ball(me, cont); } }
        else inst.gmlstate = 2;
        snapAt = Date.now();
      }
      return true;
    }
    if (state === 2) {
      root.gml_Script_s_update_ball_offset(inst, other);
      steerMine(down && Date.now() - snapAt > 120, mx, my);
      if (Date.now() - snapAt >= HOLD[dr.d.key]) throwToMe(inst, cont);
      return true;
    }
    return false;
  }

  /* QB drill defenders are as fast as your own players, and a little faster each rep */
  function keepUp(p) {
    var mine = offense().reduce(function (m, o) { return Math.max(m, Number(o.gmlmy_accel) || 0); }, 0);
    if (!mine) return;
    var edge = Math.max(0, dr.level - 2) * 0.04;
    p.gmlmy_accel = mine * (dr.d.mode === 2 ? 0.83 + edge + dr.live.rep * 0.04 : 0.7 + edge + dr.live.rep * 0.006);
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
      /* the corner trails over the top: he contests the catch without undercutting every throw */
      if (j.job === 'man' && wr) { tx = wr.x + (dr.d.key ? 0 : 30) * way; ty = wr.y; if (!dr.d.key) force = j.speed - 0.1; }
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
    var key = dr.d.key;
    if (key === 'hole') dr.live.got += dr.through ? 1 : 0;
    else if (key === 'check') dr.live.got += dr.caught && dr.yards >= 3 ? 1 : 0;
    else if (key === 'soft') dr.live.got += dr.inLit ? dr.value : 0;
    else if (key === 'one') dr.live.got += dr.caught ? 1 : 0;
    else if (key) dr.live.got += Math.round(dr.yards);
    else if (dr.d.mode === 1 || dr.d.mode === 3 || dr.d.mode === 4) dr.live.got += dr.caught ? 1 : 0;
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
    var d = dr.d, what = d.mode === 1 ? 'KICK' : d.mode === 2 ? 'RUN' : d.mode === 4 ? 'BALL' : 'REP';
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
    if (who && Number(who.gmlposition) !== 1) {
      var lit = dr.lit, inside = lit && who.x > lit.x1 - 6 && who.x < lit.x2 + 6 && who.y > lit.y1 - 6 && who.y < lit.y2 + 6;
      if (!dr.caught && inside) dr.inLit = true; /* where you first had it */
      dr.caught = true;
      if (inside) dr.through = true;
      if (dr.d.key) {
        var gained = (Number(who.x) - Number(c.gmlx_scrim)) * (Number(c.gmldrivedir) || 1) / 20;
        if (gained > dr.yards) dr.yards = Math.min(25, gained);
      }
    }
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
    root.RBC27SkillSteer = null;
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
    dr.open = true; dr.caught = false; dr.yards = 0; dr.through = false; dr.inLit = false; dr.lit = null; dr.me = null;
    /* 0 keeps passing practice on passing; 1 lets the QB run himself; in target practice it moves the bag further out */
    c.gmlpractice_success = d.mode === 3 || d.mode === 1 ? 0 : d.mode === 2 ? 1 : Math.min(8, dr.live.got);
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
    if (dr && dr.d.mode === 1 && key === 'match_FG_Good') dr.caught = true;
    if (dr && key === 'match_Miss') return 'Missed';
    if (dr && (key === 'match_Success' || key === 'match_Fail')) {
      var k = dr.d.key;
      if (k === 'hole') return dr.through ? 'Through the gap' : 'Missed the gap';
      if (k === 'soft') return dr.inLit ? 'In the spot' : dr.caught ? 'Caught, wrong spot' : 'No catch';
      if (k === 'gauntlet' || k === 'yac') return Math.round(dr.yards) + ' yards';
      if (k === 'check') return dr.caught ? Math.round(dr.yards) + ' yards' : 'No catch';
      if (k === 'one') return dr.caught ? 'Caught' : 'No catch';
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
      var d = (SKILL_DRILL[st.pos === 'TE' ? 'WR' : st.pos] || DRILL)[(b.w + b.l) % 3], kind = d.key || d.mode;
      if (!b.live || b.live.kind !== kind) b.live = {kind: kind, rep: 0, got: 0};
      job = {pos: st.pos, name: st.name, battle: true};
      hard = {level: root.RTG.hardness(st).level, opp: 0, mates: 0};
      var him = root.RTG.battleTarget(st);
      saveState();
      root.rb_college_exh_begin(m, m);
      var fx = root.global.gmlexh_fix, mine = uidByName(m, school);
      if (mine === null) throw new Error('team not found: ' + school);
      set(fx, 'away_team', mine); set(fx, 'home_team', mine);
      m.gmlplayerteamindex = 1;
      cover(true, d.name, d.tip + '<br><br><span style="font-size:20px;color:#b3261e">GET ' + needFor(d, him) + ' ' + d.unit + ' TO WIN THE REP</span>');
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

  /* your name, ratings, face and number on one roster player */
  function dress(p) {
      var names = job.name.trim().split(/\s+/);
      set(p, 'fname', names.length > 1 ? names[0] : ''); set(p, 'lname', names[names.length - 1]);
      var q = root.RTG.ensure(root.JudeRTG.state()).attr;
      var lvl = function (r) { return Math.max(1, Math.min(10, Math.round((r - 48) / 5))); };
      var skl = job.pos === 'K' ? (q.kac + q.kpw) / 2 : job.pos === 'QB' ? (q.sac + q.mac + q.dac) / 3 : job.pos === 'RB' ? (q.car + q.awr) / 2 : onD() ? (q.tak + q.awr) / 2 : (q.cat + q.rte) / 2;
      set(p, 'skill', lvl(skl)); set(p, 'speed', lvl(q.spd)); set(p, 'strength', lvl(job.pos === 'K' ? q.kpw : job.pos === 'QB' ? q.thp : onD() ? (q.str || q.tak) : q.btk)); set(p, 'stamina', lvl(q.sta));
      set(p, 'rb_rtg', 1);
      /* your face and number: sheets 0-2 are light (skin 2), 3 is mix (skin 1), 4-11 are dark (skin 0) */
      var st = root.JudeRTG.state(), L = st && st.look;
      if (L) {
        set(p, 'skin', L.sheet < 3 ? 2 : L.sheet === 3 ? 1 : 0);
        set(p, 'face_y', L.sheet < 3 ? L.sheet : L.sheet === 3 ? 0 : L.sheet - 4);
        set(p, 'face_x', L.k); set(p, 'face_set', 0); set(p, 'number', L.num);
      }
    }

  /* NFL games are played by the real players, in depth-chart order, in the game's fifteen spots */
  var NFL_SPOT = {1: 'QB', 2: 'RB', 3: 'TE', 4: 'WR', 5: 'OL', 6: 'DL', 7: 'LB', 8: 'DB', 10: 'K'};
  function realNames(list, team, skip) {
    var all = (root.RTG_NFL_PLAYERS || {})[team];
    if (!all || !(list >= 0)) return;
    var pool = function (at) { return all.filter(function (x) { return x[2] === at; }); };
    var cb = pool('CB'), s = pool('S'), used = {};
    var backs = cb.slice(0, 2).concat(s.slice(0, 1), cb.slice(2), s.slice(1)); /* two corners and a safety */
    for (var i = 0; i < root.ds_list_size(list); i++) {
      var p = root.ds_list_find_value(list, i), at = NFL_SPOT[Number(get(p, 'position'))];
      if (p === skip || !at) continue;
      var n = used[at] || 0, x = (at === 'DB' ? backs : pool(at))[n];
      used[at] = n + 1;
      if (!x) continue;
      set(p, 'fname', x[0]); set(p, 'lname', x[1]);
      if (x[3]) set(p, 'number', x[3]);
      set(p, 'age', 22 + x[6]);
      if (x[5] >= 0) { set(p, 'skin', x[5]); set(p, 'face_set', 0); set(p, 'face_y', Math.floor(Math.random() * (x[5] === 2 ? 3 : x[5] === 1 ? 1 : 8))); }
    }
  }
  /* your player takes the starting spot at your position */
  var rosters = root.rb_college_exh_rosters;
  root.rb_college_exh_rosters = function () {
    var r = rosters.apply(this, arguments);
    if (!job) return r;
    var p = myPlayer(root.global.gmlexh_roster_p1);
    bump(root.global.gmlexh_roster_p0, hard.opp, null);
    bump(root.global.gmlexh_roster_p1, -hard.mates, p);
    if (venue) { realNames(root.global.gmlexh_roster_p0, venue.away.team.n, null); realNames(root.global.gmlexh_roster_p1, venue.home.team.n, p); }
    /* the roster has no safety of its own: he is dressed once the game puts one on the field */
    if (p !== null && job.pos !== 'S') dress(p);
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
  root.RBC27IsMine = function (p) { if (dr && dr.d.key) return !!p && p.id === dr.me; return skill() && isMine(p); };
  /* someone else has the ball: your finger does nothing to him */
  root.RBC27NotMine = function () {
    if (qbGame()) return !!receiver();
    if (!skill() && !(dr && dr.d.key)) return false;
    var who = holderOf(first(root.global.gmlmaster_ball));
    return !!(who && who.gmloffense && !root.RBC27IsMine(who));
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
    } else if (skill() && inst.gmloffense && !inst.gmldead && !isMine(inst) && !(inst.gmltackling && inst.gmltackling !== -4)) {
      /* your offense plays itself: whoever has the ball heads up field */
      var b = first(root.global.gmlmaster_ball), c = first(root.YYASSET_REF(0x69));
      if (b && c && Number(c.gmlpossession) === Number(c.gmlhuman_team) && Number(b.gmlstate) === 5 && holderOf(b) && holderOf(b).id === inst.id) runFor(inst);
    }
    return tackling.apply(this, arguments);
  };
  /* field goals and extra points are kicked by your kicker, the way the game's QB career does it */
  var kick = root.gml_Script_s_set_up_fieldgoal;
  root.gml_Script_s_set_up_fieldgoal = function (inst, other, how) {
    if (job && !job.battle && job.pos === 'K') {
      var out = kick.apply(this, arguments), c = first(root.YYASSET_REF(0x69));
      if (c && Number(c.gmlpossession) === Number(c.gmlhuman_team)) {
        job.kick = {xp: Number(how) === 2, yards: Math.max(17, Math.min(63, Math.round(110 - Number(c.gmlscrimmage))))};
      }
      return out;
    }
    if (!job || job.battle) return kick.apply(this, arguments);
    var m = master(), was = m.gmlqb_mode;
    m.gmlqb_mode = 1;
    try { return kick.apply(this, arguments); } finally { m.gmlqb_mode = was; }
  };
  /* the game only records kicks it simulates, so yours are counted here from its own call: 6 is good, anything else that ends the play is not */
  var actionResult = root.gml_Script_s_action_result;
  root.gml_Script_s_action_result = function (inst, other, how) {
    var k = job && job.kick;
    if (k) {
      var made = Number(how) === 6;
      var t = job.kicked || (job.kicked = {stat_attempts: 0, stat_complete: 0, stat_attempts_XP: 0, stat_complete_XP: 0, stat_longest: 0});
      if (k.xp) { t.stat_attempts_XP++; if (made) t.stat_complete_XP++; }
      else { t.stat_attempts++; if (made) { t.stat_complete++; t.stat_longest = Math.max(t.stat_longest, k.yards); } }
      job.kick = null;
    }
    return actionResult.apply(this, arguments);
  };
  /* the game only plays defense live outside exhibitions, and RTG games are borrowed exhibitions */
  var opponent = RBDefense.opponent;
  RBDefense.opponent = function (cont) {
    if (!onD()) return opponent.apply(this, arguments);
    if (!this.enabled || !cont) return false;
    var p = Number(cont.gmlpossession), h = Number(cont.gmlhuman_team);
    return Number.isFinite(p) && Number.isFinite(h) && p !== h;
  };
  var startDefense = RBDefense.prepare;
  RBDefense.prepare = function (cont) {
    var out = startDefense.apply(this, arguments);
    if (!onD() || !this.waitingForSelection) return out;
    var list = all(root.YYASSET_REF(0x6d)).filter(function (p) { return !p.gmldead; });
    if (job.pos === 'S' && this.safety && this.safety.gmlpmap && this.safety.gmlpmap !== -4 && !list.filter(isMine)[0]) dress(this.safety.gmlpmap);
    var me = list.filter(isMine)[0] || list.filter(function (p) { return p.gmlpmap && p.gmlpmap !== -4 && Number(get(p.gmlpmap, 'position')) === POS[job.pos]; })[0];
    /* some formations leave your spot without your man on it: you take over another defender for that snap */
    if (!me) {
      var ranked = list.filter(function (p) { return p.gmlpmap && p.gmlpmap !== -4; });
      me = ranked.filter(function (p) { return Number(get(p.gmlpmap, 'position')) === POS.CB; }).pop() || ranked.pop();
    }
    /* whoever you control wears your name, or his tackles would not count for you */
    if (me && !isMine(me)) dress(me.gmlpmap);
    if (me) this.players = [me];
    return out;
  };
  /* the computer quarterback's own code, borrowed for your side of the ball */
  function asCpu(fn) {
    var R = RBDefense, was = R.playing;
    R.playing = function () { return true; };
    try { return fn(); } finally { R.playing = was; }
  }
  function snap(ball, cont) {
    var pass = Math.random() < (job.pos === 'WR' ? 0.85 : job.pos === 'TE' ? 0.75 : onD() || job.pos === 'K' ? 0.55 : 0.35), R = RBDefense, chance = R.clockPassChance;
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
    if (dr && dr.d.key && !dr.done) return drillBall(inst, other) ? undefined : updateBall.apply(this, arguments);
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
  var SKILL_GOALS = {RB: ['carry', 'rush', 'firsts', 'rush'], WR: ['catch2', 'recyds', 'bigcatch', 'catch2'], TE: ['catch2', 'recyds', 'bigcatch', 'catch2']};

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
      var final = '';
      try {
        var c = root.GetWithArray(root.YYASSET_REF(0x69))[0], side = Number(c.gmlhuman_team) === 1 ? 1 : 0;
        var list = c.gmlteam_roster[side], mine = null, all_mine = [];
        for (var i = 0; i < root.ds_list_size(list); i++) { var p = root.ds_list_find_value(list, i); if (Number(get(p, 'rb_rtg')) === 1) { mine = p; all_mine.push(p); } }
        if (mine === null && job.pos !== 'S') mine = myPlayer(list);
        var line = root.RBC27CareerSenior.statLine(job.pos === 'EDGE' ? 'DL' : job.pos === 'CB' ? 'DB' : job.pos, function (k) {
          if (job.pos === 'K') return (job.kicked || {})[k] || 0;
          if (mine === null) return 0;
          /* a defender who covered your spot for a snap adds to your line */
          if (all_mine.length > 1 && k.indexOf('stat_') === 0) return all_mine.reduce(function (t, p) { return t + (Number(get(p, k)) || 0); }, 0);
          return get(mine, k);
        });
        var goals = [];
        if (job.track) { try { tick(job.track); } catch (e) {} end(job.track); goals = job.track.list; }
        var us = Number(c.gmlteam_score[side]) || 0, them = Number(c.gmlteam_score[1 - side]) || 0;
        final = [[job.mine, us], [job.opp, them]].map(function (r) { return '<div class="jl-row"><span>' + r[0] + '</span><span>' + r[1] + '</span></div>'; }).join('');
        root.JudeRTG.result(line, us, them, goals);
      } catch (e) { console.error('[RTG] could not read the result', e); root.JudeRTG.abandoned(); }
      job = null;
      restore();
      var out = post.apply(this, arguments);
      /* the game lands on its own exhibition screen here: show the score over it until we are back */
      cover(false); cover(true, 'FINAL', final);
      leave(3000);
      return out;
    }
    return post.apply(this, arguments);
  };
  var exit = root.rb_college_exh_exit;
  root.rb_college_exh_exit = function () {
    var out = exit.apply(this, arguments);
    if (job) { job = null; restore(); root.JudeRTG.abandoned(); cover(true, 'ROAD TO GLORY', 'LOADING'); leave(); }
    return out;
  };
})(window);
