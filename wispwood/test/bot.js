// In-page playthrough bot for The Heartwood.
window.__wispBot = function () {
  return new Promise(function (resolve) {
    var L = window.WW.level;
    var ri = 0, launchHold = 0, lastDeaths = 0, climbI = 0, airDJ = false;
    var prevJump = false, prevDash = false, prevAtk = false;
    var shots = {};
    var t0 = performance.now();

    function tile(x, y) {
      var tx = Math.floor(x), ty = Math.floor(y);
      if (tx < 0 || tx >= L.W || ty < 0) return 1;
      if (ty >= L.H) return 0;
      return L.grid[ty * L.W + tx];
    }
    function solidBelow(x, feet) {
      var t = tile(x, feet + 0.08);
      return t === 1 || t === 2;
    }
    function gapInfo(st) {
      if (!st.gr) return 0;
      var feet = st.y + 0.4;
      for (var d = 0.4; d <= 2.2; d += 0.2) if (!solidBelow(st.x + d, feet)) return d;
      return 0;
    }
    function edge(flag, prev) { return flag && !prev; }

    function tick() {
      var st = window.WW.state();
      if (st.deaths !== lastDeaths) {
        lastDeaths = st.deaths; ri = 0; launchHold = 0; climbI = 0; airDJ = false;
        while (ri < L.route.length - 1 && L.route[ri].x < st.cp.x + 0.4) ri++;
      }
      var wp = L.route[Math.min(ri, L.route.length - 1)];
      if (wp && !wp.climb && !wp.launch && !wp.glide && !wp.secret && st.x >= wp.x - 0.35) ri = Math.min(ri + 1, L.route.length - 1);
      if (wp && wp.climb && !wp.escape && st.y <= wp.y + 0.4 && st.x > wp.x - 4) ri = Math.min(ri + 1, L.route.length - 1);
      if (wp && wp.escape && st.x > 326 && st.y < 28.2) ri = Math.min(ri + 1, L.route.length - 1);
      if (wp && wp.glide && st.x >= 296 && st.gr) ri = Math.min(ri + 1, L.route.length - 1);

      var wantJump = false, wantDash = false, wantAtk = false, holdJump = false;
      var inp = { x: 0, y: 0, jump: false, dash: false, atk: false, launch: false, ax: 1, ay: 0 };
      if (st.cine) wantJump = true;
      else if (!st.dead && wp) {
        inp.x = st.x < wp.x - 0.12 ? 1 : 0.15;
        var gap = gapInfo(st);
        if (gap && !wp.climb && !wp.launch) {
          wantJump = true; holdJump = true; inp.x = 1;
          if (st.ab.dash && gap > 0.7) wantDash = true;
        }
        if (wp.djump && !st.gr && st.vy > -1) wantJump = true;
        if (wp.dash && st.ab.dash && st.x > wp.x - 1.4 && st.x < wp.x + 0.5) { wantDash = true; holdJump = true; inp.x = 1; }
        if (st.vy < -1) holdJump = true;

        if (wp.climb && !wp.escape) {
          var plan = [{ x: 85.4, y: 32.5 }, { x: 88.2, y: 29.5 }, { x: 85.4, y: 26.5 }, { x: 88.2, y: 23.5 }, { x: 86.0, y: 20.5 }];
          if (st.gr && climbI < plan.length && st.y < plan[climbI].y + 0.4 && Math.abs(st.x - plan[climbI].x) < 1.8) { climbI++; airDJ = false; }
          var g = plan[Math.min(climbI, plan.length - 1)];
          inp.x = st.x < 84.1 ? 1 : (st.x < g.x - 0.1 ? 1 : st.x > g.x + 0.1 ? -1 : 0);
          if (climbI < plan.length && st.gr) { wantJump = true; airDJ = false; }
          if (climbI < plan.length && !st.gr && !airDJ && st.vy > 1) { wantJump = true; airDJ = true; }
          if (st.vy < -1) holdJump = true;
          if (st.gr && st.y < 21.1) inp.x = 1;
        }
        if (wp.secret) {
          inp.x = st.x < 94.1 ? 1 : -1;
          if (st.secrets && st.secrets.life && st.x > 93) ri = Math.min(ri + 1, L.route.length - 1);
        }
        if (wp.launch && st.ab.flare) {
          var near = (st.ents || []).find(function (e) { return e.t === 'lantern' && Math.hypot(e.x - st.x, e.y - st.y) < 2.6; });
          if (st.aim || near) {
            inp.x = 0;
            inp.launch = launchHold < 8;
            inp.ax = wp.launch.ax; inp.ay = wp.launch.ay;
            launchHold = inp.launch ? launchHold + 1 : 0;
          } else {
            inp.x = 1;
            if (st.gr || st.vy > 0) wantJump = true;
          }
          if (!st.aim && st.x > wp.x + 3.0) ri = Math.min(ri + 1, L.route.length - 1);
        }
        if (wp.glide && st.ab.glide) {
          inp.x = 1;
          if (!st.gr) holdJump = true;
          if (st.gr && st.x < 257) wantJump = true;
        }
        if (wp.escape) {
          inp.x = 1;
          if (st.x < 326 && st.y > 27.6 && st.gr) wantJump = true;
          if (st.x < 326 && st.y > 27.6 && !st.gr && st.vy > 1.2) wantJump = true;
          if (st.vy < -1) holdJump = true;
        }
        if (wp.fight) {
          var foe = (st.ents || []).find(function (e) { return (e.t === 'puff' || e.t === 'mite') && !e.dead && Math.hypot(e.x - st.x, e.y - st.y) < 1.5; });
          if (foe) wantAtk = true;
        }
      }

      // Pulse presses so the game sees a fresh edge, then hold jump when needed.
      inp.jump = holdJump || (wantJump && !prevJump);
      if (wantJump && prevJump && !holdJump) inp.jump = false;
      inp.dash = wantDash && !prevDash;
      inp.atk = wantAtk && !prevAtk;
      prevJump = !!inp.jump; prevDash = !!inp.dash; prevAtk = !!inp.atk;
      window.WW.setBot(inp);

      if (st.section === 2 && st.x > 58) shots.grove = true;
      if (st.section === 3 && st.x > 130) shots.cavern = true;
      if (st.section === 4 && st.x > 190) shots.shrine = true;
      if (st.aim) shots.aim = true;
      if (st.glide) shots.glide = true;
      if (st.escape && st.escape.on && st.x > 308) shots.escape = true;
      if (st.section >= 7) shots.heart = true;
      window.__wispShots = shots;
      window.__wispLive = st;

      if (st.won || performance.now() - t0 > 180000) {
        window.WW.clearBot();
        resolve({ won: !!st.won, time: st.time, deaths: st.deaths, x: st.x, y: st.y, shots: shots, wall: (performance.now() - t0) / 1000 });
        return;
      }
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  });
};
