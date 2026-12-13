// סיפור בגלילה: סרטון התהליך מתנגן לפי הגלילה, פריים אחרי פריים על canvas (כמו בעמודי המוצרים של אפל),
// ובסוף מתחלף בתמונה של קעקוע אמיתי של סהר. הסצנה רק מתקדמת, ומשתחררת כשהגולש עובר אותה.
// בלי אנימציות רואים את התמונה של סהר ואת הכיתובים כרשימה רגילה.
(function () {
  'use strict';

  var reel = document.querySelector('.reel');
  var gsap = window.gsap;
  var ST = window.ScrollTrigger;
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
    document.documentElement.classList.contains('a11y-calm');
  if (!reel || !gsap || !ST || calm) return;
  gsap.registerPlugin(ST);

  var COUNT = 132;
  var VIDEO_END = 0.8;      // החלק של הגלילה שבו מתנגן הסרטון; אחריו התמונה של סהר
  var phone = window.matchMedia('(max-width: 760px)').matches;
  var dir = 'assets/reel/' + (phone ? 'tall' : 'wide') + '/';

  var canvas = reel.querySelector('.reel__canvas');
  var ctx = canvas.getContext('2d');
  var caps = Array.prototype.slice.call(reel.querySelectorAll('.reel__cap'));
  var finalFig = reel.querySelector('.reel__final');
  var shade = reel.querySelector('.reel__shade');
  var bar = reel.querySelector('.reel__progress b');

  // הפריימים נטענים בסדר שמאפשר לגלול כבר בהתחלה: קודם כל שמיני, אחר כך כל רביעי, וכן הלאה
  var frames = new Array(COUNT);
  var loaded = new Array(COUNT);
  var started = false;
  var current = -1;
  var order = [];
  [8, 4, 2, 1].forEach(function (step) {
    for (var i = 0; i < COUNT; i += step) if (order.indexOf(i) === -1) order.push(i);
  });
  var loadAll = function () {
    if (started) return;
    started = true;
    var next = 0;
    var pump = function () {
      if (next >= order.length) return;
      var i = order[next++];
      var img = new Image();
      img.decoding = 'async';
      img.onload = function () {
        loaded[i] = true;
        if (current === -1 || Math.abs(i - want) < Math.abs(current - want)) draw(want);
        pump();
      };
      img.onerror = pump;
      img.src = dir + String(i + 1).padStart(3, '0') + '.webp';
      frames[i] = img;
    };
    for (var k = 0; k < 4; k++) pump(); // ארבע הורדות במקביל
  };
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entries, obs) {
      if (entries[0].isIntersecting) { loadAll(); obs.disconnect(); }
    }, { rootMargin: '2000px 0px' }).observe(reel);
  } else {
    loadAll();
  }

  // ציור הפריים, ממלא את המסך כמו object-fit: cover
  var want = 0;
  var size = function () {
    var r = canvas.getBoundingClientRect();
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(r.width * dpr);
    canvas.height = Math.round(r.height * dpr);
    current = -1;
    draw(want);
  };
  var nearestLoaded = function (i) {
    for (var d = 0; d < COUNT; d++) {
      if (loaded[i - d]) return i - d;
      if (loaded[i + d]) return i + d;
    }
    return -1;
  };
  var draw = function (i) {
    want = i;
    var f = nearestLoaded(i);
    if (f === -1 || f === current) return;
    current = f;
    var img = frames[f];
    var cw = canvas.width, ch = canvas.height;
    var s = Math.max(cw / img.naturalWidth, ch / img.naturalHeight);
    var w = img.naturalWidth * s, h = img.naturalHeight * s;
    ctx.drawImage(img, (cw - w) / 2, (ch - h) / 2, w, h);
  };
  window.addEventListener('resize', size);
  size();

  // ציר הזמן: הסרטון, הכיתובים, ובסוף התמונה של סהר
  var st = { frame: 0 };
  var tl = gsap.timeline({ paused: true, defaults: { ease: 'none' }, onUpdate: function () { draw(Math.round(st.frame)); } });
  tl.to(st, { frame: COUNT - 1, duration: VIDEO_END }, 0)
    .to(bar, { scaleX: 1, duration: 1 }, 0);
  // מתי מופיע כל כיתוב: לפי תחילת הסצנה בסרטון (סקיצה, סטנסיל, מחט, הקעקוע מתמלא), ובסוף התמונה של סהר
  var capAt = [0, 3 / 11, 5 / 11, 8 / 11].map(function (t) { return t * VIDEO_END; }).concat([0.86]);
  caps.forEach(function (cap, i) {
    var at = capAt[i];
    tl.fromTo(cap, { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.03, ease: 'power2.out' }, at);
    if (i < caps.length - 1) tl.to(cap, { opacity: 0, y: -20, duration: 0.025 }, capAt[i + 1] - 0.03);
  });
  tl.to(shade, { opacity: 0.85, duration: 0.06 }, VIDEO_END)
    .fromTo(finalFig, { opacity: 0, scale: 1.08 }, { opacity: 1, scale: 1, duration: 0.1, ease: 'power2.out' }, VIDEO_END + 0.01)
    .to({}, { duration: 0.04 }, 0.96); // רגע לנשום בסוף

  // "גללו להמשך": מוצג בתחילת הסצנה, נעלם כשמתחילים לגלול, וחוזר אם הגולש נעצר באמצע לשלוש שניות
  var hint = reel.querySelector('.reel__hint');
  var idle;
  var showHint = function (on) { if (hint) hint.classList.toggle('is-on', on); };
  var nudge = function () {
    clearTimeout(idle);
    if (done >= 0.97) { showHint(false); return; }
    idle = setTimeout(function () { showHint(true); }, 3000);
  };

  // רק מתקדם: גלילה למעלה לא מחזירה אחורה. כשהסצנה נגמרת והגולש עבר אותה, היא משתחררת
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
    trigger: '.reel__stage', start: 'top top', end: phone ? '+=450%' : '+=550%', pin: true,
    onEnter: function () { if (done < 0.03) showHint(true); nudge(); },
    onLeaveBack: function () { showHint(false); clearTimeout(idle); },
    onUpdate: function (self) {
      if (self.progress > 0.03) showHint(false);
      nudge();
      if (self.progress <= done) return;
      done = self.progress;
      loadAll();
      gsap.to(tl, {
        progress: done, duration: 0.5, ease: 'power2.out', overwrite: true,
        onComplete: function () { if (done >= 1) release(); }
      });
    },
    onLeave: function () {
      done = 1;
      showHint(false);
      clearTimeout(idle);
      gsap.to(tl, { progress: 1, duration: 0.3, overwrite: true, onComplete: release });
    }
  });
})();
