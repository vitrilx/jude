/* Runs one real Retro Bowl match for Road to Glory and hands the stat line back. */
(function (root) {
  'use strict';
  var POS = {QB: 1, RB: 2, TE: 3, WR: 4}, ROOM_UNIFORMS = 47;
  var job = null, hard = null, ownLevel = null;
  function restore() { if (ownLevel !== null) { master().gmlop_difficulty = ownLevel; ownLevel = null; } }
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
      m.gmlplayerteamindex = 1;
      app.style.display = 'none';
      var tries = 0, timer = root.setInterval(function () {
        if (++tries > 100) { root.clearInterval(timer); app.style.display = 'flex'; root.JudeRTG.abandoned(); return; }
        if (Number(root.g_pBuiltIn.get_current_room()) % 0x1000000 !== ROOM_UNIFORMS) return;
        root.clearInterval(timer);
        var mm = master();
        mm.gmlplayerteamindex = 1;
        if (hard.level) {
          var cur = Number(mm.gmlop_difficulty);
          if (!(cur >= hard.level && cur <= 4)) { ownLevel = mm.gmlop_difficulty; mm.gmlop_difficulty = hard.level; }
        }
        root.gml_Script_s_set_up_uniforms_exhibition(mm, mm);
        root.gml_Script_btn_click_Exhibition_Play(mm, mm);
      }, 100);
    } catch (e) {
      console.error('[RTG] could not start match', e);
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
      var lvl = Math.max(1, Math.min(10, Math.round((job.ovr - 48) / 5)));
      ['skill', 'speed', 'strength', 'stamina'].forEach(function (k) { set(p, k, lvl); });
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
  var post = root.rb_college_exh_postmatch;
  root.rb_college_exh_postmatch = function (inst, other) {
    if (job) {
      try {
        var c = root.GetWithArray(root.YYASSET_REF(0x69))[0], side = Number(c.gmlhuman_team) === 1 ? 1 : 0;
        var list = c.gmlteam_roster[side], mine = null;
        for (var i = 0; i < root.ds_list_size(list); i++) { var p = root.ds_list_find_value(list, i); if (Number(get(p, 'rb_rtg')) === 1) mine = p; }
        if (mine === null) mine = myPlayer(list);
        var line = root.RBC27CareerSenior.statLine(job.pos, function (k) { return mine === null ? 0 : get(mine, k); });
        root.JudeRTG.result(line, Number(c.gmlteam_score[side]) || 0, Number(c.gmlteam_score[1 - side]) || 0);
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
