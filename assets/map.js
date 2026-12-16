/* PlumiBot case study: the system map.
   Draws a wire from the server to every service, flies Plumi along them, and opens a card for each part.
   Without this script the page still shows the map, the example chat, every step and every card. */
(function () {
  'use strict';

  var map = document.getElementById('map');
  if (!map || !window.Promise) return;

  var NS = 'http://www.w3.org/2000/svg';
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var svg = map.querySelector('.map__wires');
  var hub = map.querySelector('[data-node="koyeb"]');
  var trav = map.querySelector('.traveller');
  var travUse = trav.querySelector('use');
  var log = map.querySelector('.chat__log');
  var msgs = [].slice.call(map.querySelectorAll('.msg'));
  var replay = document.querySelector('.replay');
  var tabs = [].slice.call(document.querySelectorAll('.map__tabs button'));
  var SPOKES = ['line', 'redis', 'supabase', 'openrouter', 'stripe', 'cron', 'telegram', 'website', 'mini', 'console'];

  var nodes = {};
  [].forEach.call(map.querySelectorAll('[data-node]'), function (n) { nodes[n.getAttribute('data-node')] = n; });

  var paths = {};
  SPOKES.forEach(function (id) {
    var p = document.createElementNS(NS, 'path');
    svg.appendChild(p);
    paths[id] = p;
  });

  var lists = {};
  [].forEach.call(document.querySelectorAll('.steps'), function (ol) { lists[ol.getAttribute('data-steps')] = ol; });

  /* ---------- wires ---------- */
  function box(el) {
    var m = map.getBoundingClientRect(), r = el.getBoundingClientRect();
    return {
      l: Math.round(r.left - m.left), t: Math.round(r.top - m.top),
      r: Math.round(r.right - m.left), b: Math.round(r.bottom - m.top),
      cx: Math.round((r.left + r.right) / 2 - m.left), cy: Math.round((r.top + r.bottom) / 2 - m.top)
    };
  }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  // Every wire starts at the server and ends at the service, with right-angle bends.
  function route(id) {
    var H = box(hub), N = box(nodes[id]), y, x, mid;
    var M = map.getBoundingClientRect();
    if (H.r - H.l > M.width * 0.6) {
      // phone: the server spans the map; services hang off a bus down the centre gutter
      if (N.b <= H.t + 2) return 'M' + H.cx + ' ' + H.t + 'V' + N.b;
      var gx = Math.round(M.width / 2);
      return 'M' + gx + ' ' + H.b + 'V' + N.cy + 'H' + (N.cx < gx ? N.r : N.l);
    }
    if (N.l >= H.r - 2) {
      y = clamp(N.cy, H.t + 16, H.b - 16); mid = Math.round((H.r + N.l) / 2);
      return 'M' + H.r + ' ' + y + 'H' + mid + 'V' + N.cy + 'H' + N.l;
    }
    if (N.r <= H.l + 2) {
      y = clamp(N.cy, H.t + 16, H.b - 16); mid = Math.round((N.r + H.l) / 2);
      return 'M' + H.l + ' ' + y + 'H' + mid + 'V' + N.cy + 'H' + N.r;
    }
    if (N.b <= H.t + 2) {
      x = clamp(N.cx, H.l + 16, H.r - 16); mid = Math.round((N.b + H.t) / 2);
      return 'M' + x + ' ' + H.t + 'V' + mid + 'H' + N.cx + 'V' + N.b;
    }
    x = clamp(N.cx, H.l + 16, H.r - 16); mid = Math.round((H.b + N.t) / 2);
    return 'M' + x + ' ' + H.b + 'V' + mid + 'H' + N.cx + 'V' + N.t;
  }
  function draw() { SPOKES.forEach(function (id) { paths[id].setAttribute('d', route(id)); }); }
  draw();
  if (window.ResizeObserver) new ResizeObserver(draw).observe(map);
  else window.addEventListener('resize', draw);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw);

  /* ---------- state ---------- */
  var token = 0;
  function Cancel() {}
  function alive(t) { if (t !== token) throw new Cancel(); }
  function wait(ms, t) {
    return new Promise(function (res, rej) {
      setTimeout(function () { t === token ? res() : rej(new Cancel()); }, ms);
    });
  }
  function on(id) { nodes[id].classList.add('is-on'); }
  function status(id, text) {
    var s = nodes[id].querySelector('.node__st');
    if (s) s.textContent = text;
    nodes[id].classList.toggle('has-st', !!text);
  }
  function hot(id) { paths[id].classList.add('is-hot'); }
  var nowN = document.querySelector('.now__n'), nowT = document.querySelector('.now__t');
  var FINAL = 'Real median: 1.6 s from message in to reply out. Slowed down here so you can follow it.';
  function setStep(flow, i) {
    var items = lists[flow].children;
    [].forEach.call(items, function (li, j) { li.classList.toggle('is-on', j === i); });
    if (i >= 0) { nowN.textContent = (i + 1) + '/' + items.length; nowT.textContent = items[i].textContent; }
  }
  function setNow(text) { nowN.textContent = ''; nowT.textContent = text; }

  /* the stopwatch: the real time each leg takes, from the production medians */
  var clock = document.querySelector('.clock'), clockV = document.querySelector('.clock__v'), clockAt = 0;
  function showClock(v) { clockAt = v; clockV.textContent = v.toFixed(2) + ' s'; }
  function clockTo(target, ms, t) {
    var from = clockAt, start = performance.now();
    return new Promise(function (res) {
      function tick(now) {
        if (t !== token) { res(); return; }
        var k = Math.min(1, (now - start) / ms);
        showClock(from + (target - from) * k);
        if (k < 1) requestAnimationFrame(tick); else { showClock(target); res(); }
      }
      requestAnimationFrame(tick);
    });
  }
  function chatHideAll() {
    msgs.forEach(function (m) { m.classList.add('is-hidden'); m.classList.remove('is-new'); });
    [].forEach.call(map.querySelectorAll('.bubble--bot > p'), function (b) { b.classList.remove('is-hidden', 'is-new'); });
  }
  function chatShowAll() { [].forEach.call(map.querySelectorAll('.chat__log .is-hidden'), function (m) { m.classList.remove('is-hidden'); }); }
  function phone() { return window.matchMedia('(max-width: 860px)').matches; }
  function chatShow(x, bot, t) {
    var shown = Promise.resolve();
    msgs.forEach(function (m) {
      if (m.getAttribute('data-x') === String(x) && m.classList.contains('msg--bot') === bot) {
        m.classList.remove('is-hidden');
        m.classList.remove('is-new'); void m.offsetWidth; m.classList.add('is-new');
        if (bot && t !== undefined && !reduce.matches) {
          // one block per language, stamped in one after another
          var blocks = [].slice.call(m.querySelectorAll('.bubble--bot > p'));
          blocks.forEach(function (b, i) { if (i) b.classList.add('is-hidden'); });
          shown = blocks.slice(1).reduce(function (p, b) {
            return p.then(function () { return wait(260, t); }).then(function () {
              b.classList.remove('is-hidden'); b.classList.add('is-new'); log.scrollTop = log.scrollHeight;
            });
          }, Promise.resolve());
        }
      }
    });
    log.scrollTop = log.scrollHeight;
    return shown;
  }
  function land() { trav.classList.remove('is-flying'); }

  function reset(flow) {
    SPOKES.forEach(function (id) { paths[id].classList.remove('is-hot'); });
    Object.keys(nodes).forEach(function (id) {
      nodes[id].classList.remove('is-on', 'is-dim');
      status(id, '');
      if (FLOWS[flow].nodes.indexOf(id) < 0) nodes[id].classList.add('is-dim');
    });
    Object.keys(lists).forEach(function (k) {
      lists[k].classList.toggle('is-active', k === flow);
      setStep(k, -1);
    });
    tabs.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-flow') === flow)); });
    land();
    replay.hidden = true;
    showClock(0);
    clock.classList.toggle('is-off', flow !== 'message');
    setNow('');
  }

  /* ---------- the traveller ---------- */
  function place(pt, right) {
    var TW = trav.offsetWidth, TH = trav.offsetHeight;
    var x = Math.round(pt.x - TW / 2), y = Math.round(pt.y - TH / 2);
    trav.style.transform = 'translate(' + x + 'px,' + y + 'px)';
    if (right !== null) trav.classList.toggle('is-right', right);
  }
  // outward: server -> service; otherwise service -> server
  function fly(id, outward, ms, t) {
    alive(t);
    var p = paths[id], L = p.getTotalLength(), frame = 0;
    hot(id);
    trav.classList.add('is-flying');
    return new Promise(function (res, rej) {
      var start = performance.now(), last = -1;
      function tick(now) {
        if (t !== token) { rej(new Cancel()); return; }
        var k = Math.min(1, (now - start) / ms);
        var q = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; // ease in and out
        var s = outward ? q : 1 - q;
        var pt = p.getPointAtLength(s * L);
        var ahead = p.getPointAtLength(clamp(s + (outward ? 0.03 : -0.03), 0, 1) * L);
        var dx = ahead.x - pt.x;
        place(pt, Math.abs(dx) > 0.5 ? dx > 0 : null);
        var f = Math.floor((now - start) / 110) % 2; // flap about nine times a second
        if (f !== last) { last = f; travUse.setAttribute('href', f ? '#s-fly2' : '#s-fly1'); }
        if (k < 1) requestAnimationFrame(tick); else res();
      }
      requestAnimationFrame(tick);
    });
  }

  /* ---------- the four flows ---------- */
  function runMessage(t, x) {
    var f = 'message';
    return Promise.resolve()
      .then(function () { setStep(f, 0); on('line'); chatShow(x, false); return wait(900, t); })
      .then(function () { setStep(f, 1); return Promise.all([fly('line', false, 700, t), clockTo(0.05, 700, t)]); })
      .then(function () { on('koyeb'); status('koyeb', 'signature ✓'); return wait(250, t); })
      .then(function () { setStep(f, 2); return fly('redis', true, 380, t); })
      .then(function () { on('redis'); status('redis', 'cache: miss'); return wait(200, t); })
      .then(function () { return fly('redis', false, 380, t); })
      .then(function () {
        return Promise.all([clockTo(0.13, 1060, t), fly('supabase', true, 380, t)
          .then(function () { on('supabase'); status('supabase', 'plan ✓ quota ✓ 78 ms'); return wait(300, t); })
          .then(function () { return fly('supabase', false, 380, t); })]);
      })
      .then(function () {
        setStep(f, 3);
        return Promise.all([clockTo(1.37, 1640, t), fly('openrouter', true, 420, t)
          .then(function () { on('openrouter'); status('openrouter', 'Flash-Lite · ~1.2 s'); return wait(800, t); })
          .then(function () { return fly('openrouter', false, 420, t); })]);
      })
      .then(function () { setStep(f, 4); status('koyeb', 'reply → LINE · ~0.2 s'); return Promise.all([fly('line', true, 700, t), clockTo(1.6, 700, t)]); })
      .then(function () { land(); return chatShow(x, true, t); })
      .then(function () { return wait(600, t); });
  }
  function runPayment(t) {
    var f = 'payment';
    return Promise.resolve()
      .then(function () { setStep(f, 0); on('website'); status('website', 'plan picked'); return wait(500, t); })
      .then(function () { return fly('website', false, 550, t); })
      .then(function () { on('koyeb'); status('koyeb', 'checkout opened'); return fly('stripe', true, 550, t); })
      .then(function () { land(); on('stripe'); status('stripe', 'paid ✓'); return wait(700, t); })
      .then(function () { setStep(f, 1); return fly('stripe', false, 550, t); })
      .then(function () { status('koyeb', 'signature ✓'); return wait(250, t); })
      .then(function () { setStep(f, 2); return fly('supabase', true, 450, t); })
      .then(function () { on('supabase'); status('supabase', 'plan saved'); return wait(400, t); })
      .then(function () { return fly('supabase', false, 450, t); })
      .then(function () { setStep(f, 3); return fly('telegram', true, 550, t); })
      .then(function () { land(); on('telegram'); status('telegram', 'sale alert'); status('stripe', 'checked hourly'); });
  }
  function runJobs(t) {
    var f = 'jobs';
    return Promise.resolve()
      .then(function () { setStep(f, 0); on('cron'); status('cron', 'daily digest'); return wait(500, t); })
      .then(function () { return fly('cron', false, 550, t); })
      .then(function () { on('koyeb'); status('koyeb', 'secret ✓'); setStep(f, 1); return fly('supabase', true, 420, t); })
      .then(function () { on('supabase'); status('supabase', 'day’s totals'); return wait(300, t); })
      .then(function () { return fly('supabase', false, 420, t); })
      .then(function () { return fly('openrouter', true, 420, t); })
      .then(function () { on('openrouter'); status('openrouter', 'quality score'); return wait(400, t); })
      .then(function () { return fly('openrouter', false, 420, t); })
      .then(function () { setStep(f, 2); return fly('telegram', true, 550, t); })
      .then(function () { land(); on('telegram'); status('telegram', 'digest ✓'); });
  }
  function runScreens(t) {
    var f = 'screens';
    return Promise.resolve()
      .then(function () { setStep(f, 0); on('website'); status('website', '14 languages'); return fly('website', false, 550, t); })
      .then(function () { on('koyeb'); setStep(f, 1); on('mini'); status('mini', 'signed in with LINE'); return fly('mini', false, 550, t); })
      .then(function () { setStep(f, 2); on('console'); status('console', 'passkey ✓'); return fly('console', false, 550, t); })
      .then(function () { return fly('supabase', true, 450, t); })
      .then(function () { land(); on('supabase'); status('supabase', 'one database'); });
  }

  var FLOWS = {
    message: { nodes: ['line', 'koyeb', 'redis', 'supabase', 'openrouter'] },
    payment: { nodes: ['website', 'koyeb', 'stripe', 'supabase', 'telegram'] },
    jobs: { nodes: ['cron', 'koyeb', 'supabase', 'openrouter', 'telegram'] },
    screens: { nodes: ['website', 'mini', 'console', 'koyeb', 'supabase'] }
  };

  // The finished picture of each flow, for reduced motion.
  var STILL = {
    message: function () {
      chatShowAll();
      ['line', 'redis', 'supabase', 'openrouter'].forEach(hot);
      FLOWS.message.nodes.forEach(on);
      status('koyeb', 'signature ✓'); status('redis', 'cache: miss');
      status('supabase', 'plan ✓ quota ✓ 78 ms'); status('openrouter', 'Flash-Lite · ~1.2 s');
    },
    payment: function () {
      ['website', 'stripe', 'supabase', 'telegram'].forEach(hot); FLOWS.payment.nodes.forEach(on);
      status('stripe', 'paid ✓ · checked hourly'); status('supabase', 'plan saved'); status('telegram', 'sale alert');
    },
    jobs: function () {
      ['cron', 'supabase', 'openrouter', 'telegram'].forEach(hot); FLOWS.jobs.nodes.forEach(on);
      status('cron', 'daily digest'); status('telegram', 'digest ✓');
    },
    screens: function () {
      ['website', 'mini', 'console', 'supabase'].forEach(hot); FLOWS.screens.nodes.forEach(on);
      status('supabase', 'one database');
    }
  };

  function swallow(e) { if (!(e instanceof Cancel)) throw e; }

  function play(flow) {
    var t = ++token;
    reset(flow);
    map.classList.remove('is-done');
    if (reduce.matches) { STILL[flow](); if (flow === 'message') { showClock(1.6); setNow(FINAL); } return; }
    var run;
    if (flow === 'message') {
      chatHideAll();
      run = runMessage(t, 0)
        .then(function () { setNow(FINAL); return wait(1800, t); })
        .then(function () {
          SPOKES.forEach(function (id) { paths[id].classList.remove('is-hot'); });
          // on a phone the chat is short: show the second exchange on its own
          if (phone()) chatHideAll();
          Object.keys(nodes).forEach(function (id) { status(id, ''); });
          showClock(0);
          return runMessage(t, 1);
        });
    } else {
      if (flow !== 'message') nodes.line.classList.add('is-dim');
      run = ({ payment: runPayment, jobs: runJobs, screens: runScreens })[flow](t);
    }
    run.then(function () { if (t === token) { map.classList.add('is-done'); setStep(flow, -1); setNow(flow === 'message' ? FINAL : 'Tap any part of the map to see what it is.'); replay.hidden = false; replay.setAttribute('data-flow', flow); } })
       .catch(swallow);
  }

  tabs.forEach(function (b) {
    b.addEventListener('click', function () { play(b.getAttribute('data-flow')); });
  });
  replay.addEventListener('click', function () { play(replay.getAttribute('data-flow') || 'message'); });

  // First run: when the map is on screen. Until then it shows the finished message flow's lists, chat hidden.
  reset('message');
  chatHideAll();
  var started = false;
  function start() { if (started) return; started = true; play('message'); }
  if (reduce.matches || !('IntersectionObserver' in window)) { start(); }
  else {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { io.disconnect(); start(); } });
    }, { threshold: 0.3 });
    io.observe(map);
  }

  /* ---------- cards ---------- */
  var pop = document.getElementById('pop');
  var popBody = pop.querySelector('.pop__body');
  var popH = document.getElementById('pop-h');
  var popClose = pop.querySelector('.pop__close');
  var host = pop.parentElement;
  var opener = null;

  [].forEach.call(document.querySelectorAll('[data-open]'), function (b) {
    b.setAttribute('aria-haspopup', 'dialog');
    b.setAttribute('aria-controls', 'pop');
  });

  function place2(anchor) {
    if (window.matchMedia('(max-width: 640px)').matches) { pop.style.left = ''; pop.style.top = ''; return; }
    var hr = host.getBoundingClientRect(), ar = anchor.getBoundingClientRect();
    var pw = pop.offsetWidth, ph = pop.offsetHeight;
    var left = ar.right - hr.left + 14, top = ar.top - hr.top;
    if (left + pw > hr.width - 8) left = ar.left - hr.left - pw - 14;
    if (left < 8) { left = clamp(ar.left - hr.left, 8, hr.width - pw - 8); top = ar.bottom - hr.top + 10; }
    top = clamp(top, 8, Math.max(8, hr.height - ph - 8));
    pop.style.left = Math.round(left) + 'px';
    pop.style.top = Math.round(top) + 'px';
  }

  function openCard(id, anchor, trigger) {
    var card = document.getElementById('card-' + id);
    if (!card) return;
    var h = card.querySelector('h4');
    var name = h.firstChild.textContent.trim(), sub = h.querySelector('small');
    popH.textContent = name + (sub ? ' · ' + sub.textContent : '');
    popBody.innerHTML = '';
    [].forEach.call(card.children, function (c) { if (c.tagName !== 'H4') popBody.appendChild(c.cloneNode(true)); });
    pop.hidden = false;
    pop.classList.remove('is-in'); void pop.offsetWidth; pop.classList.add('is-in');
    place2(anchor);
    opener = trigger;
    popH.focus({ preventScroll: true });
  }
  function closeCard(refocus) {
    if (pop.hidden) return;
    pop.hidden = true;
    if (refocus !== false && opener) opener.focus({ preventScroll: true });
    opener = null;
  }

  map.addEventListener('click', function (e) {
    var b = e.target.closest('[data-open]');
    if (!b) return;
    e.stopPropagation();
    var anchor = b.classList.contains('chat__open') ? b.closest('.node') : b;
    if (!pop.hidden && opener === b) { closeCard(); return; }
    openCard(b.getAttribute('data-open'), anchor, b);
  });
  popClose.addEventListener('click', function () { closeCard(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeCard(); });
  document.addEventListener('click', function (e) {
    if (!pop.hidden && !pop.contains(e.target) && !e.target.closest('[data-open]')) closeCard(false);
  });
  window.addEventListener('resize', function () { if (!pop.hidden && opener) place2(opener.classList.contains('chat__open') ? opener.closest('.node') : opener); });

  /* ---------- the monthly chart rises once ---------- */
  var bars = document.querySelector('.bars');
  if (bars && !reduce.matches && 'IntersectionObserver' in window) {
    bars.classList.add('is-waiting');
    var io2 = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (e.isIntersecting) { io2.disconnect(); bars.classList.remove('is-waiting'); bars.classList.add('is-up'); }
      });
    }, { threshold: 0.4 });
    io2.observe(bars);
  }
})();
