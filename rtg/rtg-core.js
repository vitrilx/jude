/* RTG core: rules only, no screen. UI and sim both drive this. State is plain JSON. */
(function (root) {
  'use strict';
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  function rnd(s) { s.seed = (Math.imul(s.seed, 1664525) + 1013904223) >>> 0; return s.seed / 4294967296; }
  function int(s, a, b) { return a + Math.floor(rnd(s) * (b - a + 1)); }
  function pickOne(s, l) { return l[Math.floor(rnd(s) * l.length)]; }

  /* How hard each star rating is. ovr = start, cap = potential ceiling range,
   * xp = growth speed. Low stars start lower, top out lower and need more work. */
  var STARS = {
    1: {ovr: 52, cap: [66, 83], xp: 0.75, tape: 0,    label: 'Unknown', blurb: 'Extreme games, weak help. Nobody is watching.'},
    2: {ovr: 57, cap: [71, 86], xp: 0.85, tape: 100,  label: 'Under the radar', blurb: 'Extreme games, thin help, slow recruiting.'},
    3: {ovr: 63, cap: [77, 90], xp: 0.95, tape: 250,  label: 'Solid recruit', blurb: 'Hard games. Big schools want stars and wins.'},
    4: {ovr: 70, cap: [84, 95], xp: 1.00, tape: 600,  label: 'Blue chip', blurb: 'Hard games. Elite schools still want proof.'},
    5: {ovr: 77, cap: [90, 99], xp: 1.10, tape: 1000, label: 'Phenom', blurb: 'Hard games. Stay elite or lose it.'}
  };
  /* Low recruits have it harder. stars = what you started as, plus one per college year after the first.
   * level: game difficulty (3 Hard, 4 Extreme, 0 = your own setting). opp/mates: rating points added to them / taken from your help.
   * tape: share of good film that counts. pick: extra tape lost per turnover. */
  var HARD = {
    1: {level: 4, opp: 3, mates: 3, tape: 0.45, pick: 60},
    2: {level: 4, opp: 2, mates: 2, tape: 0.60, pick: 45},
    3: {level: 3, opp: 1, mates: 1, tape: 0.75, pick: 30},
    4: {level: 3, opp: 0, mates: 0, tape: 0.90, pick: 20},
    5: {level: 3, opp: 0, mates: 0, tape: 1, pick: 15}
  };
  function hardness(s) { return HARD[clamp((s.startStars || 3) + (s.phase === 'hs' ? 0 : (s.year || 1) - 1), 1, 5)]; }
  /* HS wins and star rating a program wants before it offers. 1-2 star starts need one more win. */
  function winsNeeded(s, c) { var w = c.p >= 4 ? 4 : c.p >= 3 ? 3 : c.p >= 2.5 ? 2 : 0; return w && (s.startStars || 3) <= 2 ? Math.min(5, w + 1) : w; }
  function starsNeeded(c) { return c.p >= 5 ? 5 : c.p >= 4 ? 4 : c.p >= 3 ? 3 : 0; }
  /* schools you can never get, going by the stars you started with: a 1 star never gets a 3-5 star school */
  function inReach(s, c) { var st = s.startStars || 3; return !(st === 1 && c.p >= 3) && starsNeeded(c) <= st + 2; }
  var POS = {
    QB: {n: 1, moments: ['Hit the out route on 3rd and 6', 'Throw the deep post', 'Escape the blitz and make a play', 'Lead the two-minute drill', 'Fit it into the red zone window', 'Read the disguised coverage']},
    RB: {n: 1, moments: ['Find the cutback lane', 'Convert 3rd and short', 'Break a tackle in space', 'Pick up the blitzing backer', 'Catch the checkdown and go', 'Punch it in from the 3']},
    WR: {n: 3, moments: ['Beat press off the line', 'Win the contested catch', 'Run the comeback on 3rd down', 'Stack the corner deep', 'Toe-tap on the sideline', 'Turn a slant into yards after catch']},
    TE: {n: 1, moments: ['Seal the edge on outside zone', 'Catch the seam over the middle', 'Win the jump ball in the red zone', 'Chip and release', 'Drag a safety past the sticks', 'Pancake the linebacker']},
    EDGE: {n: 2, moments: ['Beat the tackle around the corner', 'Set the edge against the run', 'Collapse the pocket on 3rd down', 'Chase down the screen', 'Strip the quarterback', 'Read the option keeper']},
    LB: {n: 3, moments: ['Fill the A gap', 'Cover the back out of the backfield', 'Blitz and get home', 'Wrap up in open field', 'Drop into the passing lane', 'Stuff 4th and 1']},
    CB: {n: 2, moments: ['Stay in phase on the go route', 'Jump the out', 'Tackle the bubble screen', 'Win at the catch point', 'Press and reroute', 'Pick off the underthrow']},
    S: {n: 2, moments: ['Range over to the post', 'Come down and hit the run', 'Disguise, then rotate', 'Cover the tight end', 'Break on the dig', 'Save a touchdown in the open field']}
  };
  var APPROACH = {
    safe: {label: 'Play it safe', odds: 0.10, gain: 0.7, big: 0.04, mistake: 0.03},
    normal: {label: 'Run the call', odds: 0, gain: 1, big: 0.13, mistake: 0.10},
    risky: {label: 'Go for it', odds: -0.17, gain: 1.6, big: 0.36, mistake: 0.27}
  };
  /* Tape needed for an offer, by program prestige (1-5). */
  var NEED = [[1, 300], [1.5, 520], [2, 780], [2.5, 1100], [3, 1450], [3.5, 1850], [4, 2350], [4.5, 2850], [5, 3300]];
  function need(p) { for (var i = NEED.length - 1; i >= 0; i--) if (p >= NEED[i][0]) return NEED[i][1]; return NEED[0][1]; }

  var BLUE = {5: 'Alabama|Georgia|Ohio State|Texas|Oregon|Michigan|Notre Dame',
    4.5: 'Clemson|LSU|Penn State|Oklahoma|Tennessee|Texas A&M|Miami|USC|Florida|Florida State|Ole Miss|Auburn',
    4: 'South Carolina|Missouri|Kentucky|Washington|Utah|Wisconsin|Iowa|Michigan St|Nebraska|UCLA|Louisville|SMU|North Carolina|Indiana|Illinois|TCU|Texas Tech|BYU',
    3.5: 'Arkansas|Mississippi State|Vanderbilt|Minnesota|Northwestern|Purdue|Rutgers|Maryland|Arizona|Arizona State|Baylor|Cincinnati|Colorado|Houston|Iowa State|Kansas|Kansas State|Oklahoma State|UCF|West Virginia|Boston College|California|Duke|Georgia Tech|NC State|Pitt|Stanford|Syracuse|Virginia|Virginia Tech|Wake Forest|Boise State'};
  function prestige(name, level, conf) {
    if (level === 'D2') return 1 + (name.length % 2) * 0.5;
    if (level === 'FCS') return /^(Montana|Montana State|South Dakota State|South Dakota|Villanova|Idaho)$/.test(name) ? 2.5 : 1.5 + (name.length % 2) * 0.5;
    for (var k in BLUE) if (BLUE[k].split('|').indexOf(name) >= 0) return +k;
    return (/American|Mountain|Sun Belt|Pac-12/.test(conf) ? 2 : 1) + (name.length % 2) * 0.5;
  }

  /* colleges: [{n,l,c,st}] -> add ids and prestige */
  function prepare(colleges) { return colleges.map(function (c, i) { return {id: i, n: c.n, l: c.l, st: c.st, p: prestige(c.n, c.l, c.c)}; }); }

  function create(o) {
    var t = STARS[o.stars], s = {seed: (o.seed || Date.now()) >>> 0, name: o.name, pos: o.pos, hs: o.hs, state: o.state, stars: o.stars, startStars: o.stars,
      phase: 'hs', week: 0, ovr: t.ovr, xp: 0, points: 0, tape: t.tape, targets: [], offers: [], school: null, news: [], log: []};
    s.cap = int(s, t.cap[0], t.cap[1]); s.dev = 0.55 + rnd(s) * 0.9; /* hidden: busts and late bloomers */
    s.opps = o.opponents.slice(0, 5);
    return ensure(s);
  }
  function news(s, t) { s.news.unshift(t); s.news.length = Math.min(s.news.length, 12); }

  /* ----- QB ratings, archetypes, abilities (CFB 27 style) ----- */
  var XPN = 35; /* XP for one skill point */
  /* key, name, what it does on the field, weight in OVR, starting offset from OVR */
  var ATTRS = [
    ['thp', 'THROW POWER', 'longer, faster passes', 0.14, 2],
    ['sac', 'SHORT ACCURACY', 'short throws go where you aim', 0.13, 3],
    ['mac', 'MEDIUM ACCURACY', 'medium throws go where you aim', 0.13, 0],
    ['dac', 'DEEP ACCURACY', 'deep balls go where you aim', 0.11, -4],
    ['tor', 'THROW ON RUN', 'stay accurate while moving', 0.09, -2],
    ['spd', 'SPEED', 'run faster', 0.10, 0],
    ['agi', 'AGILITY', 'hurdle and cut away from tacklers', 0.07, 0],
    ['btk', 'BREAK TACKLE', 'stiff arm your way through', 0.05, -3],
    ['sta', 'STAMINA', 'tire out slower', 0.06, 2],
    ['awr', 'AWARENESS', 'clearer routes, more audibles', 0.12, -3]
  ];
  /* rating needed and point cost for each tier */
  var TIERS = [['BRONZE', 70, 1], ['SILVER', 78, 2], ['GOLD', 85, 3], ['PLATINUM', 92, 4]];
  var ABILITIES = [
    ['dot', 'DOT!', 'dac', 'tighter deep balls'],
    ['ontime', 'ON TIME', 'sac', 'tighter short throws'],
    ['deadeye', 'MOBILE DEADEYE', 'tor', 'tighter on the run'],
    ['cannon', 'CANNON', 'thp', 'extra arm strength'],
    ['downhill', 'DOWNHILL', 'spd', 'extra burst as a runner'],
    ['magician', 'MAGICIAN', 'agi', 'extra hurdle'],
    ['extender', 'EXTENDER', 'btk', 'extra stiff arm'],
    ['general', 'FIELD GENERAL', 'awr', 'bright route lines']
  ];
  function ensure(s) {
    if (!s.attr) {
      s.attr = {};
      ATTRS.forEach(function (a) { s.attr[a[0]] = clamp(s.ovr + a[4], 40, 99); });
      s.abil = {}; s.points = (s.points || 0) + 6; s.xp = Math.min(s.xp || 0, XPN - 1);
      s.off = s.ovr - rawOvr(s);
    }
    return s;
  }
  function rawOvr(s) { return ATTRS.reduce(function (t, a) { return t + s.attr[a[0]] * a[3]; }, 0); }
  function attrCost(v) { return v >= 90 ? 4 : v >= 80 ? 3 : v >= 70 ? 2 : 1; }
  /* why an attribute cannot go up, or '' */
  function blocked(s, k) { return s.attr[k] >= 99 ? 'MAX' : s.ovr >= s.cap || s.attr[k] >= s.cap + 6 ? 'CEILING' : ''; }
  function upgrade(s, k) {
    var c = attrCost(s.attr[k]);
    if (blocked(s, k) || s.points < c) return false;
    s.points -= c; s.attr[k] = Math.min(99, s.attr[k] + 3);
    s.ovr = clamp(Math.round(rawOvr(s) + s.off), 40, s.cap);
    return true;
  }
  function archetype(s) {
    var a = s.attr, pass = (a.thp + a.sac + a.mac + a.dac) / 4, run = (a.spd + a.agi + a.btk) / 3, d = run - pass;
    return d >= 9 ? 'PURE RUNNER' : d >= 2.5 ? 'DUAL THREAT' : d > -6 && a.tor >= pass - 1 ? 'BACKFIELD CREATOR' : 'POCKET PASSER';
  }
  function tier(s, id) { return (s.abil && s.abil[id]) || 0; }
  function buyAbility(s, id) {
    var ab = ABILITIES.filter(function (x) { return x[0] === id; })[0], t = TIERS[tier(s, id)];
    if (!ab || !t || s.attr[ab[2]] < t[1] || s.points < t[2]) return false;
    s.points -= t[2]; s.abil[id] = tier(s, id) + 1; return true;
  }
  /* Field General is a mental ability: in college it switches off under a 2.8 GPA */
  function activeTier(s, id) { return id === 'general' && s.phase !== 'hs' && s.phase !== 'signing' && s.gpa < 2.8 ? 0 : tier(s, id); }
  /* drive goals pay out here, played or simulated */
  function goalRewards(s, goals) {
    var done = goals.filter(function (g) { return g.done; }).length, miss = goals.length - done;
    addXp(s, done * 20);
    if (s.phase !== 'hs') s.trust = clamp(s.trust + done * 3 - miss, 0, 100);
    else s.tape = Math.max(0, s.tape + Math.round(done * 60 * hardness(s).tape));
  }

  /* ----- gameday (both levels): 4 moments ----- */
  function newGame(s, opp, oppRating, count) {
    var m = POS[s.pos].moments.slice(), list = [];
    while (list.length < count) list.push(m.splice(Math.floor(rnd(s) * m.length), 1)[0]);
    return {opp: opp, rating: oppRating, moments: list, i: 0, score: 0, made: 0, big: 0, bad: 0, results: []};
  }
  function odds(s, g, how) {
    var tired = s.phase === 'college' && s.health < 40 ? (40 - s.health) / 200 : 0;
    return clamp(0.47 + (s.ovr - g.rating) * 0.018 + APPROACH[how].odds - tired, 0.08, 0.88);
  }
  /* outcome: optional {success, big, mistake} from your own gameplay. */
  function moment(s, how, outcome) {
    var g = s.game, a = APPROACH[how], o = outcome;
    if (!o) { var ok = rnd(s) < odds(s, g, how); o = {success: ok, big: ok && rnd(s) < a.big, mistake: !ok && rnd(s) < a.mistake * 1.6}; }
    var pts = o.success ? Math.round((o.big ? 190 : 95) * a.gain) : o.mistake ? -110 : -25;
    g.score += pts; if (o.success) g.made++; if (o.big) g.big++; if (o.mistake) g.bad++;
    g.results.push({text: g.moments[g.i], how: how, pts: pts, success: !!o.success, big: !!o.big, mistake: !!o.mistake});
    g.i++;
    return g.results[g.results.length - 1];
  }
  function won(s, g, teamEdge) { if (g.win !== undefined) return g.win; return rnd(s) < clamp(0.5 + teamEdge + g.score / 2200, 0.08, 0.92); }

  /* ----- high school ----- */
  function hsGame(s) { s.game = newGame(s, s.opps[s.week], int(s, 55, 68) + s.week * 2, 4); return s.game; }
  function toggleTarget(s, id) {
    var i = s.targets.indexOf(id);
    if (i >= 0) s.targets.splice(i, 1); else if (s.targets.length < 8) s.targets.push(id);
  }
  function hsFinish(s, colleges) {
    var g = s.game, win = won(s, g, 0), gain = Math.max(-150, g.score) * (win ? 1.1 : 1);
    var h = hardness(s);
    if (gain > 0) gain *= h.tape;
    s.tape = Math.max(0, Math.round(s.tape + gain * 0.8 - g.bad * h.pick));
    s.log.push({lv: 'HS', opp: g.opp, win: win, score: g.score});
    var wins = s.log.filter(function (l) { return l.lv === 'HS' && l.win; }).length;
    addXp(s, 20 + Math.max(0, g.score) / 12);
    var stars = s.tape >= 2900 ? 5 : s.tape >= 2150 ? 4 : s.tape >= 1350 ? 3 : s.tape >= 650 ? 2 : 1;
    stars = clamp(stars, s.startStars - 1, s.startStars + 2);
    if (s.week < 4) stars = Math.max(stars, s.stars); /* no drop until the season is done */
    if (stars !== s.stars) news(s, stars > s.stars ? 'You climbed to ' + stars + ' stars.' : 'Your rating slipped to ' + stars + ' stars.');
    s.stars = stars; s.week++; s.game = null;
    /* targets evaluate you; a few others find your tape on their own */
    var watching = s.targets.map(function (id) { return colleges[id]; });
    for (var i = 0; i < 3; i++) { var c = pickOne(s, colleges); if (c.p <= s.stars + 0.5 && c.p >= s.stars - 1.5) watching.push(c); }
    watching.forEach(function (c) {
      if (s.offers.indexOf(c.id) < 0 && inReach(s, c) && s.tape >= assessed(s, c) && wins >= winsNeeded(s, c) && s.stars >= starsNeeded(c)) { s.offers.push(c.id); news(s, c.n + ' offered you a scholarship.'); }
    });
    if (s.week >= 5) {
      s.phase = 'signing';
      if (!s.offers.length) {
        var w = colleges.filter(function (c) { return c.p <= 1.5 && c.st === s.state; });
        if (!w.length) w = colleges.filter(function (c) { return c.p <= 1.5; });
        if (!w.length) w = colleges;
        s.walkOn = pickOne(s, w).id; s.offers.push(s.walkOn); news(s, 'No scholarships. ' + colleges[s.walkOn].n + ' offers a walk-on spot.');
      }
    }
    return {win: win};
  }
  /* what this school needs from you: home-state schools are a bit easier */
  function assessed(s, c) { return Math.round(need(c.p) * (c.st === s.state ? 0.95 : 1) * (inReach(s, c) ? 1 : 1.6)); }

  /* ----- college ----- */
  function rivals(s, p) {
    var list = [], n = POS[s.pos].n + 3;
    for (var i = 0; i < n; i++) {
      var star = i < POS[s.pos].n;
      list.push({name: pickOne(s, ['J.', 'D.', 'M.', 'T.', 'C.', 'A.', 'K.', 'R.']) + ' ' + pickOne(s, ['Carter', 'Brooks', 'Nguyen', 'Alvarez', 'Hayes', 'Okafor', 'Bishop', 'Ramsey', 'Tate', 'Vaughn', 'Mercer', 'Solis']),
        ovr: Math.round(57 + p * 5.6 + int(s, -3, 3) + (star ? 5 : -4 - i)), yr: int(s, star ? 2 : 1, 4)});
    }
    return list;
  }
  function enroll(s, c) {
    s.school = c.id; s.prest = c.p; s.phase = 'college'; s.year = s.year || 1; s.week = 1;
    s.trust = s.school === s.walkOn ? 8 : 18 + s.stars * 3;
    s.gpa = s.gpa || 3.0; s.leader = 40; s.health = 90; s.fit = 60; s.brand = s.brand || 5 + s.stars * 4; s.money = s.money || 0;
    s.rivals = rivals(s, c.p); s.record = [0, 0]; s.event = null; s.plan = {acad: 20, lead: 20, health: 20, fit: 30, brand: 10};
    s.season = {games: 0, score: 0, big: 0, bad: 0}; s.career = s.career || {games: 0, score: 0, big: 0, seasons: []};
    news(s, 'You enrolled at ' + c.n + '.');
    s.battle = null; s.lock = null; s.verdict = null; s.spot = ratingSpot(s); checkBattle(s, true);
  }
  function standing(s) { return s.ovr + (s.trust - 50) / 8; }
  /* the other players at your spot, best first. You sit at s.spot (1 = top) and only move by winning battles. */
  function ladder(s) { return s.rivals.slice().sort(function (a, b) { return b.ovr - a.ovr; }); }
  function ratingSpot(s) { var me = standing(s); return 1 + s.rivals.filter(function (r) { return r.ovr >= me; }).length; }
  function spotOf(s) { if (!s.spot) s.spot = s.lock && s.lock.starter ? 1 : ratingSpot(s); return clamp(s.spot, 1, s.rivals.length + 1); }
  function depth(s) {
    var rank = spotOf(s), n = POS[s.pos].n;
    return {rank: rank, starters: n, role: rank <= n ? 'STARTER' : rank === n + 1 ? 'ROTATION' : 'BENCH'};
  }

  /* ----- position battles: one spot at a time, three drills, one a week ----- */
  var REACH = 9; /* how close you must be to the player above you to force a battle */
  function above(s) { return ladder(s)[spotOf(s) - 2] || null; }
  /* OVR you still need before the coach lets you challenge the next spot */
  function battleNeed(s) { var r = above(s); return r ? Math.ceil(r.ovr - REACH - (s.trust - 50) / 8) : 0; }
  function checkBattle(s, camp) {
    if (s.battle || s.lock) return;
    var up = above(s), down = ladder(s)[spotOf(s) - 1], me = standing(s), r = null, defending = false;
    if (up && up.ovr - me <= REACH && (camp || s.trust >= 30)) r = up;
    else if (down && down.ovr >= me - 2.5) { r = down; defending = true; }
    if (!r) return;
    s.battle = {name: r.name, ovr: r.ovr, yr: r.yr, spot: spotOf(s), w: 0, l: 0, defending: defending, done: false, boost: 0, last: null};
    news(s, defending ? s.pos + ' battle: ' + r.name + ' wants your spot.' : s.pos + ' battle: you vs ' + r.name + ' for #' + (spotOf(s) - 1) + '.');
  }
  /* the score you have to beat this week; it is set once so it cannot be rerolled */
  function battleTarget(s) {
    var b = s.battle;
    if (!b.him) b.him = clamp(Math.round(62 + (b.ovr - s.ovr) * 2 + int(s, -8, 8) + (hardness(s).level === 4 ? 10 : hardness(s).level === 3 ? 5 : 0)), 40, 85);
    return b.him;
  }
  /* one finished rep, scored 0-100 */
  function scoreRep(s, score) {
    var b = s.battle; if (!b || b.done) return null;
    var him = battleTarget(s), you = clamp(Math.round(score + b.boost), 0, 100), won = you > him;
    if (won) b.w++; else b.l++;
    b.last = {you: you, him: him, won: won}; b.done = true; b.boost = 0; b.him = 0; b.live = null;
    if (b.w + b.l >= 3) endBattle(s, b.w >= 2); /* all three drills get played */
    return b;
  }
  /* a rep you did not play is graded from practice film */
  function battleRep(s, grade, goals) { return scoreRep(s, clamp(Math.round(grade * 6 + goals * 10 + (s.trust - 50) / 10), 5, 99)); }
  function endBattle(s, won) {
    var b = s.battle;
    if (!b.defending && won) s.spot = spotOf(s) - 1;
    if (b.defending && !won) s.spot = spotOf(s) + 1;
    s.lock = {weeks: b.defending ? (won ? 4 : 2) : won ? 2 : 3};
    s.trust = clamp(s.trust + (won ? 10 : -6), 0, 100);
    news(s, won ? (b.defending ? 'You held on to #' + s.spot + '.' : 'You moved up to #' + s.spot + '.') : b.name + (b.defending ? ' takes your spot.' : ' keeps the spot.'));
    s.verdict = {won: won, name: b.name, w: b.w, l: b.l, defending: b.defending, last: b.last, spot: s.spot};
    s.battle = null;
  }
  var ENERGY = 100;
  function setPlan(s, key, d) {
    var used = Object.keys(s.plan).reduce(function (t, k) { return t + s.plan[k]; }, 0);
    if (d > 0 && used + d > ENERGY) return;
    s.plan[key] = clamp(s.plan[key] + d, 0, 60);
  }
  function addXp(s, x) {
    s.xp += x * STARS[s.startStars].xp * (s.dev || 1);
    while (s.xp >= XPN) { s.xp -= XPN; s.points++; }
  }

  function practice(s, how) {
    var a = APPROACH[how], ok = rnd(s) < clamp(0.55 + (s.ovr - (60 + s.prest * 5)) * 0.012 + a.odds, 0.1, 0.9);
    s.trust = clamp(s.trust + (ok ? 3.5 * a.gain : -2.5 * a.gain), 0, 100);
    addXp(s, ok ? 16 * a.gain : 6);
    if (how === 'risky') s.health = clamp(s.health - 6, 0, 100);
    if (s.battle && !s.battle.done) s.battle.boost = ok ? Math.round(6 * a.gain) : -Math.round(4 * a.gain);
    s.practiced = true;
    return ok;
  }
  /* apply the weekly agenda, then build this week's game (or bench) */
  function startWeek(s, opp, oppPrest) {
    var p = s.plan;
    s.gpa = clamp(s.gpa + (p.acad - 20) * 0.006 - 0.02, 0, 4);
    s.leader = clamp(s.leader + p.lead * 0.25 - 5, 0, 100);
    s.health = clamp(s.health + p.health * 0.5 - 8, 0, 100);
    s.fit = clamp(s.fit + p.fit * 0.3 - 8, 0, 100);
    s.brand = clamp(s.brand + p.brand * 0.15 - 1.5, 0, 100);
    s.trust = clamp(s.trust + (s.leader - 50) / 40 + (s.fit - 55) / 40 - 0.8, 0, 100);
    s.money += Math.round(s.brand * s.brand * (s.prest / 2));
    addXp(s, 8 + s.fit / 8);
    s.hurtWeeks = s.hurtWeeks || 0;
    if (!s.hurtWeeks && rnd(s) < 0.012 + Math.max(0, 55 - s.health) / 260) { s.hurtWeeks = int(s, 1, 3); news(s, 'Injury: out ' + s.hurtWeeks + ' week(s).'); }
    var d = depth(s), why = s.gpa < 2 ? 'Academically ineligible' : s.hurtWeeks ? 'Injured' : d.role === 'BENCH' ? 'Buried on the depth chart' : '';
    if (why) { s.game = {opp: opp, out: why, moments: [], i: 0, score: 0, made: 0, big: 0, bad: 0, results: []}; return s.game; }
    s.game = newGame(s, opp, Math.round(57 + oppPrest * 5.6) + int(s, -3, 4), d.role === 'STARTER' ? 4 : 1);
    return s.game;
  }
  function finishWeek(s) {
    var g = s.game, played = !g.out, win = won(s, g, (s.prest - (g.rating ? (g.rating - 57) / 5.6 : s.prest)) * 0.12);
    s.record[win ? 0 : 1]++;
    if (played) {
      s.season.games++; s.season.score += g.score; s.season.big += g.big; s.season.bad += g.bad;
      var per = g.score / Math.max(1, g.moments.length);
      s.trust = clamp(s.trust + clamp(per / 14, -7, 6), 0, 100);
      s.brand = clamp(s.brand + g.big * 2 + (g.score > 350 ? 2 : 0), 0, 100);
      addXp(s, Math.max(0, g.score) / 9);
    }
    if (s.hurtWeeks) s.hurtWeeks--;
    s.log.push({lv: 'C' + s.year, opp: g.opp, win: win, score: g.score, out: g.out});
    s.game = null; s.practiced = false; s.event = null; s.week++;
    /* a rep you skipped is graded from practice film; an injury pauses the battle */
    if (s.battle && !s.battle.done && !s.hurtWeeks) battleRep(s, 8 + (s.ovr - s.battle.ovr) / 4, 0);
    if (s.battle) s.battle.done = false;
    if (s.lock && --s.lock.weeks <= 0) s.lock = null;
    if (s.week <= 12) checkBattle(s);
    if (s.week > 12) { s.phase = 'offseason'; seasonEnd(s); }
    return {win: win};
  }
  /* Draft stock 0-100: talent first, then film against how good the level is. */
  function stock(s) {
    var c = s.career, n = c.games + s.season.games * (s.phase === 'college' ? 1 : 0);
    var sc = c.score + (s.phase === 'college' ? s.season.score : 0);
    var film = n ? sc / n : 0;
    return clamp(Math.round((s.ovr - 79) * 3.4 + clamp(film, -100, 420) / 16 + Math.min(n, 30) * 0.3 + (s.prest - 3) * 3), 0, 100);
  }
  function round(st) { return st >= 86 ? 1 : st >= 79 ? 2 : st >= 72 ? 3 : st >= 65 ? 4 : st >= 59 ? 5 : st >= 53 ? 6 : st >= 47 ? 7 : 0; }
  function seasonEnd(s) {
    var c = s.career;
    c.games += s.season.games; c.score += s.season.score; c.big += s.season.big;
    c.seasons.push({year: s.year, school: s.school, games: s.season.games, score: s.season.score, rec: s.record.slice(), ovr: s.ovr});
    news(s, 'Season ' + s.year + ' over: ' + s.record[0] + '-' + s.record[1] + '.');
  }
  function nextYear(s, colleges, transferTo) {
    s.year++;
    if (transferTo != null) { var c = colleges[transferTo]; var keepYear = s.year; s.walkOn = null; enroll(s, c); s.year = keepYear; s.trust = 30; return; }
    s.phase = 'college'; s.week = 1; s.record = [0, 0]; s.season = {games: 0, score: 0, big: 0, bad: 0}; s.health = 90;
    /* seniors leave, the rest improve, a new blue-chip arrives */
    var fresh = rivals(s, s.prest), was = spotOf(s), gone = ladder(s).slice(0, was - 1).filter(function (r) { return r.yr >= 4; }).length;
    s.rivals = s.rivals.map(function (r, i) { return r.yr >= 4 ? fresh[i] : {name: r.name, yr: r.yr + 1, ovr: Math.min(96, r.ovr + int(s, 0, 3))}; });
    s.spot = Math.max(1, was - gone); s.battle = null; s.lock = null; s.verdict = null; checkBattle(s, true);
  }
  /* schools that would take you in the portal */
  function portal(s, colleges) {
    var value = stock(s) / 24 + (s.ovr - 60) / 14;
    var pool = colleges.filter(function (c) { return c.id !== s.school && inReach(s, c) && c.p <= value + 0.5 && c.p >= value - 1.5 && (c.p < 4 || s.ovr >= 51 + c.p * 5.6); });
    var out = [];
    while (pool.length && out.length < 6) out.push(pool.splice(Math.floor(rnd(s) * pool.length), 1)[0].id);
    return out;
  }
  function declare(s) { s.phase = 'done'; var r = round(clamp(stock(s) + int(s, -14, 14), 0, 100)); s.drafted = r; return r; }

  /* weekly dilemma from your events file; only ones with no story prerequisites */
  function dilemma(s, events) {
    if (s.event !== null || rnd(s) > 0.6) return;
    var ok = events.filter(function (e) {
      var w = e.when || {};
      if (Object.keys(w).some(function (k) { return ['week', 'year', 'once', 'chance'].indexOf(k) < 0; })) return false;
      if (w.week && (s.week < w.week[0] || s.week > w.week[1])) return false;
      if (w.year && (s.year < w.year[0] || s.year > w.year[1])) return false;
      return (s.seen || []).indexOf(e.id) < 0;
    });
    if (ok.length) { s.event = pickOne(s, ok).id; (s.seen = s.seen || []).push(s.event); }
  }
  function choose(s, fx) {
    s.event = false;
    fx = fx || {};
    s.trust = clamp(s.trust + (fx.coach || 0) * 0.6, 0, 100);
    s.leader = clamp(s.leader + (fx.team || 0), 0, 100);
    s.brand = clamp(s.brand + (fx.clout || 0) + (fx.fans || 0) * 0.5, 0, 100);
    s.health = clamp(s.health + (fx.energy || 0), 0, 100);
    s.gpa = clamp(s.gpa + (fx.gpa || 0), 0, 4);
    s.money = Math.max(0, s.money + (fx.money || 0));
    if (fx.xp) addXp(s, fx.xp * 0.5);
  }

  var api = {hardness: hardness, winsNeeded: winsNeeded, starsNeeded: starsNeeded, inReach: inReach, dilemma: dilemma, choose: choose, STARS: STARS, POS: POS, APPROACH: APPROACH, ENERGY: ENERGY, prepare: prepare, create: create, hsGame: hsGame, moment: moment, odds: odds, toggleTarget: toggleTarget,
    hsFinish: hsFinish, assessed: assessed, enroll: enroll, depth: depth, battleTarget: battleTarget, scoreRep: scoreRep, ladder: ladder, setPlan: setPlan, practice: practice, upgrade: upgrade, XPN: XPN, ATTRS: ATTRS, TIERS: TIERS, ABILITIES: ABILITIES, ensure: ensure, attrCost: attrCost, blocked: blocked, archetype: archetype, tier: tier, activeTier: activeTier, buyAbility: buyAbility, goalRewards: goalRewards, battleNeed: battleNeed, checkBattle: checkBattle, battleRep: battleRep,
    startWeek: startWeek, finishWeek: finishWeek, stock: stock, round: round, nextYear: nextYear, portal: portal, declare: declare, rnd: rnd};
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.RTG = api;
})(this);
