// "איך זה עובד" כסצנה בגלילה: הסקיצה מציירת את עצמה והופכת לסטנסיל, נייר הסטנסיל מתקלף מהעור,
// המצלמה מתקרבת למחט ועוקבת אחריה לאורך הקווים (עם אדמומיות ודיו עודף), ניגוב, התרחקות,
// ובסוף עוד כמה עבודות מהגלריה. בלי אנימציות, החלק נשאר רשימה רגילה ליד הקעקוע הגמור.
(function () {
  'use strict';

  var story = document.querySelector('.story');
  var gsap = window.gsap;
  var ST = window.ScrollTrigger;
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
    document.documentElement.classList.contains('a11y-calm');
  if (!story || !gsap || !ST || calm) return;
  gsap.registerPlugin(ST);

  var W = 500, H = 625;
  var q = function (sel) { return story.querySelector(sel); };
  var qa = function (sel) { return Array.prototype.slice.call(story.querySelectorAll(sel)); };

  var lines = qa('.story__lines path');
  var reveal = qa('.story__reveal path');
  var steps = qa('.story__step');
  var bars = qa('.story__progress b');
  var more = qa('.story__more');
  var cam = q('.story__cam');
  var hand = q('.story__hand');
  var sheetShape = q('.story__sheet-shape');
  var flap = q('.story__flap');
  var flapShadow = q('.story__flap-shadow');
  var wipeRect = q('.story__wipe-rect');
  var towel = q('.story__towel');
  var phone = window.matchMedia('(max-width: 760px)').matches;

  // כל קו מוסתר עד התור שלו (קו עם קצה מעוגל משאיר נקודה גם לפני שהתחיל)
  var hidePaths = function (paths) {
    return paths.map(function (p) {
      var L = p.getTotalLength();
      p.style.strokeDasharray = L;
      p.style.strokeDashoffset = L;
      p.style.visibility = 'hidden';
      return L;
    });
  };
  var lineLens = hidePaths(lines);
  var revLens = hidePaths(reveal);
  gsap.set('.story__reveal-all', { opacity: 0 });

  // הקווים נמשכים אחד אחרי השני, וכל קו מקבל זמן לפי האורך שלו
  var drawInOrder = function (tl, paths, lens, start, total) {
    var sum = lens.reduce(function (a, b) { return a + b; }, 0);
    var at = start;
    paths.forEach(function (p, i) {
      var d = total * lens[i] / sum;
      tl.set(p, { visibility: 'visible' }, at);
      tl.to(p, { strokeDashoffset: 0, duration: d, ease: 'none' }, at);
      at += d;
    });
  };

  // איפה המחט: על הקו שמתקעקע עכשיו
  var needle = function () {
    for (var i = 0; i < reveal.length; i++) {
      var off = parseFloat(reveal[i].style.strokeDashoffset) || 0;
      if (off > 0.5 && reveal[i].style.visibility === 'visible') return reveal[i].getPointAtLength(revLens[i] - off);
      if (off > 0.5) return reveal[i].getPointAtLength(0);
    }
    return reveal[reveal.length - 1].getPointAtLength(revLens[revLens.length - 1]);
  };

  // קיפול הנייר: קו קיפול אלכסוני שנע מהפינה התחתונה. מה שמעבר לקו מתהפך על הנייר כמו דף
  var clipHalf = function (poly, c, keepBelow) {
    var out = [];
    var inside = function (p) { return keepBelow ? p[0] + p[1] <= c : p[0] + p[1] >= c; };
    for (var i = 0; i < poly.length; i++) {
      var a = poly[i], b = poly[(i + 1) % poly.length];
      var ia = inside(a), ib = inside(b);
      if (ia) out.push(a);
      if (ia !== ib) {
        var t = (c - a[0] - a[1]) / ((b[0] - a[0]) + (b[1] - a[1]));
        out.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]);
      }
    }
    return out;
  };
  var pts = function (poly) { return poly.map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' '); };
  var rect = [[0, 0], [W, 0], [W, H], [0, H]];
  var setPeel = function (k) {
    var c = (W + H) - k * (W + H + 40);
    sheetShape.setAttribute('points', pts(clipHalf(rect, c, true)));
    var cut = clipHalf(rect, c, false);
    var mirrored = cut.map(function (p) { return [c - p[1], c - p[0]]; });
    flap.setAttribute('points', mirrored.length ? pts(mirrored) : '');
    flapShadow.setAttribute('points', mirrored.length ? pts(mirrored.map(function (p) { return [p[0] - 6, p[1] - 8]; })) : '');
  };

  // מצב שהגלילה מזיזה: קיפול, מצלמה, ניגוב
  var st = { peel: 0, zoom: 1, follow: 0, wipe: W };
  var apply = function () {
    setPeel(st.peel);
    var n = needle();
    var cx = W / 2, cy = H / 2;
    var fx = cx + (n.x - cx) * st.follow;
    var fy = cy + (n.y - cy) * st.follow;
    // המצלמה לא יוצאת מגבולות התמונה
    var hw = W / 2 / st.zoom, hh = H / 2 / st.zoom;
    fx = Math.min(W - hw, Math.max(hw, fx));
    fy = Math.min(H - hh, Math.max(hh, fy));
    cam.setAttribute('transform', 'translate(' + cx + ' ' + cy + ') scale(' + st.zoom + ') translate(' + (-fx) + ' ' + (-fy) + ')');
    hand.setAttribute('transform', 'translate(' + n.x + ' ' + n.y + ') rotate(32) scale(.62)');
    wipeRect.setAttribute('width', Math.max(0, st.wipe));
    towel.setAttribute('transform', 'translate(' + st.wipe + ' ' + (H * 0.5 + (st.wipe - W / 2) * 0.12) + ') rotate(-16)');
  };

  var tl = gsap.timeline({ paused: true, defaults: { ease: 'none' }, onUpdate: apply });
  var showStep = function (i, at) {
    if (!steps[i]) return;
    if (i > 0) tl.to(steps[i - 1], { opacity: 0, y: -24, duration: 0.025 }, at - 0.025);
    tl.fromTo(steps[i], { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.03 }, at);
    if (bars[i]) tl.to(bars[i], { scaleX: 1, duration: 0.12 }, at);
  };

  // 1. רעיון: הסקיצה מציירת את עצמה על הנייר, ואז ההצללה בעיפרון
  showStep(0, 0);
  drawInOrder(tl, lines, lineLens, 0.01, 0.11);
  tl.to('.story__pencil', { opacity: 1, duration: 0.05 }, 0.1);
  // 2. עיצוב: ההצללה נעלמת, הקווים הופכים לסגול, והנייר נהיה שקוף-למחצה כמו נייר העברה
  showStep(1, 0.16);
  tl.to('.story__pencil', { opacity: 0, duration: 0.04 }, 0.17)
    .to('.story__lines', { stroke: '#7a1fb4', strokeWidth: 2.1, duration: 0.04 }, 0.18)
    .to('.story__paper', { fill: '#eef0f3', opacity: 0.9, duration: 0.04 }, 0.19);
  // 3. הנייר מתקלף מהעור, ומשאיר עליו את הסטנסיל
  showStep(2, 0.24);
  tl.set('.story__transfer', { opacity: 0.9 }, 0.24)
    .to(st, { peel: 1, duration: 0.15, ease: 'power1.inOut' }, 0.25);
  // 4. מקעקעים: המצלמה מתקרבת למחט ועוקבת אחריה. העור מאדים והדיו מתמרח
  showStep(3, 0.41);
  tl.to(st, { zoom: phone ? 1.9 : 1.7, follow: 1, duration: 0.05, ease: 'power2.inOut' }, 0.41)
    .to(hand, { opacity: 1, duration: 0.02 }, 0.43)
    .to('.story__redness', { opacity: 1, duration: 0.29, ease: 'power1.in' }, 0.44)   // העור מאדים בהדרגה תוך כדי העבודה
    .to('.story__smudge', { opacity: 1, duration: 0.03 }, 0.44);
  drawInOrder(tl, reveal, revLens, 0.44, 0.29);
  tl.to(hand, { opacity: 0, duration: 0.02 }, 0.735)
    .to(st, { zoom: 1, follow: 0, duration: 0.06, ease: 'power2.inOut' }, 0.735)
    .to('.story__transfer', { opacity: 0.25, duration: 0.04 }, 0.75);
  // 5. ניגוב: נייר עובר על הקעקוע ומנקה את הדיו העודף, האדמומיות נרגעת
  tl.to(towel, { opacity: 1, duration: 0.015 }, 0.8)
    .to(st, { wipe: 0, duration: 0.07, ease: 'power1.inOut' }, 0.8)
    .to(towel, { opacity: 0, duration: 0.015 }, 0.865)
    .to('.story__redness', { opacity: 0.35, duration: 0.05 }, 0.82)
    .to('.story__transfer', { opacity: 0, duration: 0.03 }, 0.84);
  // 6. הקעקוע הגמור, ואחריו עוד כמה עבודות
  showStep(4, 0.88);
  tl.to('.story__reveal-all', { opacity: 1, duration: 0.03 }, 0.88)
    .to('.story__redness', { opacity: 0, duration: 0.04 }, 0.89);
  more.forEach(function (img, i) {
    var at = 0.92 + i * 0.016;
    tl.to(img, { opacity: 1, duration: 0.006 }, at).to(img, { opacity: 0, duration: 0.006 }, at + 0.012);
  });
  tl.to({}, { duration: 0.02 }, 0.98); // רגע לנשום בסוף, לפני שהחלק משתחרר
  apply();

  // הסצנה רק מתקדמת: גלילה למעלה לא מחזירה אותה אחורה. כשהיא נגמרת והגולש עבר אותה,
  // החלק מפסיק להינעץ, ומי שחוזר למעלה רואה את הקעקוע הגמור בלי לגלול שוב דרך הכול
  var done = 0;
  var released = false;
  var trigger;
  var release = function () {
    if (released || !trigger || window.scrollY < trigger.end) return;
    released = true;
    var removed = trigger.end - trigger.start;
    var y = window.scrollY;
    trigger.kill(true);
    window.scrollTo({ top: y - removed, behavior: 'instant' });
    ST.refresh();
  };
  trigger = ST.create({
    trigger: '.story__stage', start: 'top top', end: phone ? '+=520%' : '+=620%', pin: true,
    onUpdate: function (self) {
      if (self.progress <= done) return;
      done = self.progress;
      gsap.to(tl, {
        progress: done, duration: 0.7, ease: 'power2.out', overwrite: true,
        onComplete: function () { if (done >= 1) release(); }
      });
    },
    onLeave: function () {
      done = 1;
      gsap.to(tl, { progress: 1, duration: 0.3, overwrite: true, onComplete: release });
    }
  });
})();
