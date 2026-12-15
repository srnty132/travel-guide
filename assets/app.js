/* Guidebook page behaviour. No inline code anywhere: this file and data.js are the only scripts (strict CSP). */
(function () {
  'use strict';
  // Refuse to run inside someone else's frame (clickjacking).
  if (window.top !== window.self) {
    document.documentElement.hidden = true;
    try { window.top.location = window.self.location.href; } catch (e) { /* cross-origin: stay hidden */ }
    return;
  }
  var G = window.GUIDE;
  var ROOT = (function () {
    var s = document.currentScript && document.currentScript.src;
    try { return new URL('../', s || location.href).href; } catch (e) { return null; }
  })();
  var DAY_COLORS = { 1: '#e4572e', 2: '#1f8ac0', 3: '#2f9e5a', 4: '#7a5cc7' };
  var MOTION = !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var STANDALONE = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
  var store = {
    get: function (k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { window.localStorage.setItem(k, v); } catch (e) { /* private mode */ } }
  };
  var $ = function (id) { return document.getElementById(id); };
  var el = function (tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = text;
    return n;
  };
  var SVGNS = 'http://www.w3.org/2000/svg';
  var ICONS = {
    sun: 'M12 16.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
    partly: 'M8 3v1.5M3.2 5.2l1 1M1.5 10H3M12.8 5.2l-1 1M5 12.2A3.6 3.6 0 0 1 11.3 8M9 20h9a3.5 3.5 0 0 0 .4-7A5 5 0 0 0 9 12a4 4 0 0 0 0 8z',
    cloud: 'M7 19h10a4 4 0 0 0 .5-8A6 6 0 0 0 6 10a4.5 4.5 0 0 0 1 9z',
    rain: 'M7 15h10a4 4 0 0 0 .5-8A6 6 0 0 0 6 6a4.5 4.5 0 0 0 1 9zM8 22l1.5-3M12 22l1.5-3M16 22l1.5-3',
    fog: 'M4 9h16M3 13h18M5 17h14M8 5h8',
    snow: 'M7 15h10a4 4 0 0 0 .5-8A6 6 0 0 0 6 6a4.5 4.5 0 0 0 1 9zM8 19h.01M12 21h.01M16 19h.01',
    storm: 'M7 15h10a4 4 0 0 0 .5-8A6 6 0 0 0 6 6a4.5 4.5 0 0 0 1 9zM13 15l-3 4h4l-3 4',
    close: 'M6 6l12 12M18 6L6 18', prev: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', check: 'M4 12l5 5L20 6'
  };
  var icon = function (name, cls) {
    var s = document.createElementNS(SVGNS, 'svg');
    s.setAttribute('class', cls || 'ic');
    s.setAttribute('viewBox', '0 0 24 24');
    s.setAttribute('aria-hidden', 'true');
    var p = document.createElementNS(SVGNS, 'path');
    p.setAttribute('d', ICONS[name] || ICONS.cloud);
    s.appendChild(p);
    return s;
  };
  var pad2 = function (n) { return (n < 10 ? '0' : '') + n; };
  var stamp = function (t) { var d = new Date(t); return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()); };
  var won = function (v) { return Math.round(v).toLocaleString('ko-KR') + '원'; };
  var man = function (v) { var m = Math.round(v / 1000) / 10; return (m % 1 ? m.toFixed(1) : String(m)) + '만 원'; };

  // D-day and "today" pill
  var DIFF = null;
  if (G && G.start) {
    var start = new Date(G.start[0], G.start[1], G.start[2]);
    var now = new Date();
    var today0 = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    DIFF = Math.round((start - today0) / 86400000);
    var dd = $('dday');
    if (dd) {
      if (DIFF > 0) dd.textContent = 'D-' + DIFF;
      else if (DIFF > -G.days) dd.textContent = (1 - DIFF) + '일차 여행 중';
      else dd.textContent = '다녀왔어요';
    }
    var pill = $('today');
    if (pill && DIFF <= 0 && DIFF > -G.days) {
      var n = 1 - DIFF;
      pill.textContent = '오늘은 ' + n + '일차, 일정 보기';
      pill.setAttribute('href', '#d' + n);
      pill.hidden = false;
    }
  }

  // Packing checklist, remembered on this phone only
  if (G) {
    var key = 'guide-pack-' + G.slug;
    var saved = {};
    try { saved = JSON.parse(store.get(key) || '{}') || {}; } catch (e) { saved = {}; }
    document.querySelectorAll('.pack input[type=checkbox]').forEach(function (box) {
      if (saved[box.id] === true) box.checked = true;
      box.addEventListener('change', function () {
        saved[box.id] = box.checked;
        store.set(key, JSON.stringify(saved));
      });
    });
  }

  // Money calculator: local currency <-> won, both ways. RATE becomes today's rate when it arrives.
  var RATE = G ? G.rate : 0;
  var cl = $('calc-l');
  var ck = $('calc-k');
  var num = function (s) { var v = parseFloat(String(s).replace(/[^0-9.]/g, '')); return isFinite(v) ? v : null; };
  var fmt = function (v, dec) { return v.toLocaleString('ko-KR', { maximumFractionDigits: dec }); };
  var calcFromLocal = function () { var v = num(cl.value); ck.value = v === null ? '' : fmt(Math.round(v * RATE), 0); };
  if (G && cl && ck) {
    cl.addEventListener('input', calcFromLocal);
    ck.addEventListener('input', function () {
      var v = num(ck.value);
      cl.value = v === null ? '' : fmt(v / RATE, G.cur === 'JPY' ? 0 : 1);
    });
  }

  // Jumps inside the page do not pile up in the history, so one tap of Back leaves the guide
  document.addEventListener('click', function (ev) {
    var a = ev.target.closest ? ev.target.closest('a[href^="#"]') : null;
    if (!a || ev.defaultPrevented || ev.metaKey || ev.ctrlKey || ev.shiftKey) return;
    var id = a.getAttribute('href').slice(1);
    var t = id ? $(id) : null;
    if (!t) return;
    ev.preventDefault();
    t.scrollIntoView({ behavior: MOTION ? 'smooth' : 'auto', block: 'start' });
    try { history.replaceState(null, '', '#' + id); } catch (e) { /* file:// or sandbox */ }
  });

  // Which section is on screen: highlight the top tabs and the bottom bar
  var links = Array.prototype.slice.call(document.querySelectorAll('.tabs a[href^="#"], .bnav a[href^="#"]'));
  var ids = [];
  links.forEach(function (a) { var id = a.getAttribute('href').slice(1); if (ids.indexOf(id) < 0) ids.push(id); });
  var secs = ids.map(function (id) { return $(id); }).filter(Boolean);
  if ('IntersectionObserver' in window && secs.length) {
    var visible = {};
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { visible[en.target.id] = en.isIntersecting; });
      var cur = null;
      secs.forEach(function (s) { if (visible[s.id] && !cur) cur = s.id; });
      if (!cur) return;
      links.forEach(function (a) { a.classList.toggle('on', a.getAttribute('href') === '#' + cur); });
    }, { rootMargin: '-35% 0px -60% 0px' });
    secs.forEach(function (s) { io.observe(s); });
  }

  // Map: OpenStreetMap tiles, numbered pins per day, dashed route per day, day filter
  var box = $('mapbox');
  if (G && box && window.L && G.points && G.points.length) {
    var L = window.L;
    var map = L.map(box, { scrollWheelZoom: false, tap: true });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>'
    }).addTo(map);
    var layers = {};
    var all = [];
    G.points.forEach(function (p) {
      var g = layers[p.d] || (layers[p.d] = L.featureGroup());
      var mk = L.divIcon({ className: '', html: '<span class="pinn d' + p.d + '">' + p.k + '</span>', iconSize: [28, 28], iconAnchor: [14, 14], popupAnchor: [0, -14] });
      var pop = el('div');
      pop.appendChild(el('b', '', p.name));
      pop.appendChild(el('span', '', p.d + '일차 ' + p.k + '번째, ' + p.time));
      L.marker([p.lat, p.lon], { icon: mk, title: p.name, alt: p.name }).bindPopup(pop).addTo(g);
      all.push([p.lat, p.lon]);
    });
    Object.keys(layers).forEach(function (d) {
      var pts = G.points.filter(function (p) { return String(p.d) === d; }).map(function (p) { return [p.lat, p.lon]; });
      if (pts.length > 1) L.polyline(pts, { color: DAY_COLORS[d] || '#333', weight: 3, opacity: 0.75, dashArray: '6 6', interactive: false }).addTo(layers[d]);
      layers[d].addTo(map);
    });
    var fitAll = function () { map.fitBounds(L.latLngBounds(all), { padding: [28, 28] }); };
    fitAll();
    document.querySelectorAll('.mchips .chip').forEach(function (chip) {
      chip.addEventListener('click', function () {
        var d = chip.getAttribute('data-day');
        document.querySelectorAll('.mchips .chip').forEach(function (c) { c.classList.toggle('on', c === chip); c.setAttribute('aria-pressed', c === chip ? 'true' : 'false'); });
        Object.keys(layers).forEach(function (k) {
          if (d === '0' || d === k) layers[k].addTo(map); else map.removeLayer(layers[k]);
        });
        if (d === '0') fitAll(); else map.fitBounds(layers[d].getBounds(), { padding: [28, 28], maxZoom: 15 });
      });
    });
    // the map box may be sized after load on phones
    window.addEventListener('load', function () { map.invalidateSize(); });
  }

  // Photos that fail to load: hide the broken picture, keep the layout
  document.querySelectorAll('img').forEach(function (img) {
    img.addEventListener('error', function () { img.classList.add('broken'); img.removeAttribute('srcset'); img.alt = ''; }, { once: true });
  });

  /* ---------- motion: numbers count up, blocks rise in, photos drift, reading bar ---------- */
  if (MOTION) {
    document.documentElement.classList.add('motion');
    // cover numbers count up from zero
    document.querySelectorAll('.facts dd').forEach(function (d, i) {
      var txt = d.textContent;
      var m = txt.match(/(\d+(?:\.\d+)?)/);
      if (!m) return;
      var target = parseFloat(m[1]);
      var dec = (m[1].split('.')[1] || '').length;
      var t0 = null;
      var dur = 1100 + i * 120;
      var step = function (ts) {
        if (t0 === null) t0 = ts;
        var k = Math.min(1, (ts - t0) / dur);
        var v = target * (1 - Math.pow(1 - k, 3));
        d.textContent = txt.replace(m[1], v.toFixed(dec));
        if (k < 1) requestAnimationFrame(step); else d.textContent = txt;
      };
      requestAnimationFrame(step);
    });
    // blocks rise into place as they scroll into view
    if ('IntersectionObserver' in window) {
      var rv = document.querySelectorAll('main .kicker, main h2, main .lead, .days-strip, .tbl, .day-sum, .tl > li, .money, .spots, .eat-grid > li, .mchips, .mapbox, .card, .picks .pick, .compare');
      var rio = new IntersectionObserver(function (entries) {
        var k = 0;
        entries.forEach(function (en) {
          if (!en.isIntersecting) return;
          en.target.style.transitionDelay = Math.min(k++, 6) * 70 + 'ms';
          en.target.classList.add('in');
          rio.unobserve(en.target);
        });
      }, { rootMargin: '0px 0px -8% 0px', threshold: 0.01 });
      rv.forEach(function (n) { if (!n.closest('.lb')) { n.classList.add('rv'); rio.observe(n); } });
    }
  }
  var bar = $('prog');
  var cover = document.querySelector('.cover-img');
  var openers = Array.prototype.slice.call(document.querySelectorAll('.op-img'));
  var ticking = false;
  var onScroll = function () {
    ticking = false;
    var y = window.scrollY || window.pageYOffset;
    var vh = window.innerHeight;
    if (bar) {
      var max = document.documentElement.scrollHeight - vh;
      bar.style.transform = 'scaleX(' + (max > 0 ? Math.min(1, y / max) : 0) + ')';
    }
    if (!MOTION) return;
    if (cover && y < vh * 1.2) cover.style.translate = '0 ' + Math.round(y * 0.28) + 'px';
    openers.forEach(function (im) {
      var r = im.parentNode.getBoundingClientRect();
      if (r.bottom < -50 || r.top > vh + 50) return;
      var off = (r.top + r.height / 2 - vh / 2) * -0.05;
      im.style.translate = '0 ' + Math.round(off) + 'px';
    });
  };
  window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  onScroll();

  /* ---------- photo viewer: tap a photo to see it big, swipe for the next ---------- */
  var lb = null, lbImg, lbCap, lbNum, lbList = [], lbAt = 0, lbBack = null;
  var gallery = function () {
    return Array.prototype.filter.call(document.querySelectorAll('main img'), function (im) {
      return !im.closest('a') && !im.closest('.leaflet-container') && !im.classList.contains('broken');
    });
  };
  var bigSrc = function (im) {
    var ss = im.getAttribute('srcset');
    if (ss) { var parts = ss.split(','); return parts[parts.length - 1].trim().split(' ')[0]; }
    return im.currentSrc || im.src;
  };
  var lbShow = function (i) {
    lbAt = (i + lbList.length) % lbList.length;
    var im = lbList[lbAt];
    var big = bigSrc(im);
    lbImg.src = im.currentSrc || im.src;
    lbImg.alt = im.alt;
    var pre = new Image();
    pre.onload = function () { if (lbList[lbAt] === im) lbImg.src = big; };
    pre.src = big;
    lbCap.textContent = im.alt;
    lbNum.textContent = (lbAt + 1) + ' / ' + lbList.length;
  };
  var lbClose = function () {
    if (!lb || lb.hidden) return;
    lb.classList.remove('on');
    document.documentElement.classList.remove('lb-open');
    setTimeout(function () { lb.hidden = true; lbImg.removeAttribute('src'); }, MOTION ? 220 : 0);
    if (lbBack && lbBack.focus) lbBack.focus();
  };
  var lbBuild = function () {
    lb = el('div', 'lb');
    lb.hidden = true;
    lb.setAttribute('role', 'dialog');
    lb.setAttribute('aria-modal', 'true');
    lb.setAttribute('aria-label', '사진 크게 보기');
    var fig = el('figure');
    lbImg = el('img');
    lbImg.decoding = 'async';
    var cap = el('figcaption');
    lbCap = el('b');
    lbNum = el('span', 'lb-n');
    cap.appendChild(lbCap);
    cap.appendChild(lbNum);
    fig.appendChild(lbImg);
    fig.appendChild(cap);
    var bx = el('button', 'lb-x'); bx.type = 'button'; bx.setAttribute('aria-label', '닫기'); bx.appendChild(icon('close'));
    var bp = el('button', 'lb-prev'); bp.type = 'button'; bp.setAttribute('aria-label', '이전 사진'); bp.appendChild(icon('prev'));
    var bn = el('button', 'lb-next'); bn.type = 'button'; bn.setAttribute('aria-label', '다음 사진'); bn.appendChild(icon('next'));
    lb.appendChild(fig); lb.appendChild(bx); lb.appendChild(bp); lb.appendChild(bn);
    document.body.appendChild(lb);
    bx.addEventListener('click', lbClose);
    bp.addEventListener('click', function () { lbShow(lbAt - 1); });
    bn.addEventListener('click', function () { lbShow(lbAt + 1); });
    lb.addEventListener('click', function (ev) { if (ev.target === lb || ev.target === fig) lbClose(); });
    var sx = 0, sy = 0, multi = false;
    lb.addEventListener('touchstart', function (ev) { multi = ev.touches.length > 1; sx = ev.touches[0].clientX; sy = ev.touches[0].clientY; }, { passive: true });
    lb.addEventListener('touchend', function (ev) {
      if (multi) return;
      var t = ev.changedTouches[0];
      var dx = t.clientX - sx, dy = t.clientY - sy;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) lbShow(lbAt + (dx < 0 ? 1 : -1));
      else if (dy > 90 && Math.abs(dy) > Math.abs(dx)) lbClose();
    }, { passive: true });
    document.addEventListener('keydown', function (ev) {
      if (lb.hidden) return;
      if (ev.key === 'Escape') lbClose();
      else if (ev.key === 'ArrowRight') lbShow(lbAt + 1);
      else if (ev.key === 'ArrowLeft') lbShow(lbAt - 1);
      else if (ev.key === 'Tab') { ev.preventDefault(); (document.activeElement === bx ? bn : bx).focus(); }
    });
  };
  document.addEventListener('click', function (ev) {
    var t = ev.target;
    if (!t.closest || t.closest('a, button, input, label, .leaflet-container, .lb')) return;
    var im = t.closest('img');
    if (!im) { var op = t.closest('.opener'); if (op) im = op.querySelector('.op-img'); }
    if (!im) return;
    var list = gallery();
    var i = list.indexOf(im);
    if (i < 0) return;
    if (!lb) lbBuild();
    lbList = list;
    lbBack = document.activeElement;
    lb.hidden = false;
    document.documentElement.classList.add('lb-open');
    lbShow(i);
    requestAnimationFrame(function () { lb.classList.add('on'); lb.querySelector('.lb-x').focus(); });
  });

  /* ---------- live weather (Open-Meteo) ---------- */
  var WX = [[0, '맑음', 'sun'], [2, '구름 조금', 'partly'], [3, '흐림', 'cloud'], [48, '안개', 'fog'], [57, '이슬비', 'rain'], [67, '비', 'rain'],
    [77, '눈', 'snow'], [82, '소나기', 'rain'], [86, '눈', 'snow'], [99, '뇌우', 'storm']];
  var wxOf = function (c) { for (var i = 0; i < WX.length; i++) if (c <= WX[i][0]) return WX[i]; return [0, '', 'cloud']; };
  var DOW = ['일', '월', '화', '수', '목', '금', '토'];
  var drawWx = function (d, t, old) {
    var c = d.current, y = d.daily;
    if (!c || !y) return;
    var w = wxOf(c.weather_code);
    var tnow = Math.round(c.temperature_2m);
    var pillEl = $('live-wx');
    if (pillEl) {
      pillEl.textContent = '';
      pillEl.appendChild(icon(w[2]));
      pillEl.appendChild(el('span', '', '지금 ' + G.wx.city + ' ' + tnow + '° ' + w[1]));
      pillEl.hidden = false;
    }
    var card = $('wx-live');
    if (!card) return;
    card.textContent = '';
    var top = el('div', 'wx-now');
    top.appendChild(icon(w[2], 'ic wx-ic'));
    var big = el('b', '', tnow + '°');
    top.appendChild(big);
    var txt = el('p');
    txt.appendChild(el('span', 'wx-h', '지금 ' + G.wx.city + ', ' + w[1]));
    txt.appendChild(el('span', '', '체감 ' + Math.round(c.apparent_temperature) + '° · 오늘 ' + Math.round(y.temperature_2m_min[0]) + '~' + Math.round(y.temperature_2m_max[0]) + '°'
      + (y.precipitation_probability_max[0] != null ? ' · 비 ' + y.precipitation_probability_max[0] + '%' : '')));
    top.appendChild(txt);
    card.appendChild(top);
    // forecast for the trip days, once they are within the forecast range (16 days)
    var trip = [];
    for (var k = 0; k < G.days; k++) {
      var dt = new Date(G.start[0], G.start[1], G.start[2] + k);
      var iso = dt.getFullYear() + '-' + pad2(dt.getMonth() + 1) + '-' + pad2(dt.getDate());
      var j = y.time.indexOf(iso);
      if (j >= 0) trip.push([k + 1, dt, j]);
    }
    if (trip.length) {
      card.appendChild(el('p', 'wx-h2', '여행 날 예보'));
      var ul = el('ul', 'wx-days');
      trip.forEach(function (p) {
        var wd = wxOf(y.weather_code[p[2]]);
        var li = el('li', 'd' + p[0]);
        li.appendChild(el('span', 'wx-d', (p[1].getMonth() + 1) + '/' + p[1].getDate() + ' ' + DOW[p[1].getDay()]));
        li.appendChild(icon(wd[2]));
        li.appendChild(el('b', '', Math.round(y.temperature_2m_min[p[2]]) + '~' + Math.round(y.temperature_2m_max[p[2]]) + '°'));
        li.appendChild(el('span', 'wx-r', wd[1] + (y.precipitation_probability_max[p[2]] != null ? ' ' + y.precipitation_probability_max[p[2]] + '%' : '')));
        ul.appendChild(li);
      });
      card.appendChild(ul);
    } else if (DIFF !== null && DIFF > 0) {
      card.appendChild(el('p', 'note', '여행 16일 전부터 여행 날 예보가 여기에 떠요.'));
    }
    card.appendChild(el('p', 'note', (old ? '인터넷이 안 돼서 마지막으로 본 날씨예요 (' : '날씨: Open-Meteo, ') + stamp(t) + (old ? ')' : ' 확인')));
    card.hidden = false;
  };
  if (G && G.wx && window.fetch) {
    var wk = 'guide-wx-' + G.slug;
    var cached = null;
    try { cached = JSON.parse(store.get(wk) || 'null'); } catch (e) { cached = null; }
    if (cached && cached.d) drawWx(cached.d, cached.t, true);
    var q = 'https://api.open-meteo.com/v1/forecast?latitude=' + G.wx.lat + '&longitude=' + G.wx.lon
      + '&current=temperature_2m,apparent_temperature,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max'
      + '&timezone=' + encodeURIComponent(G.wx.tz) + '&forecast_days=16';
    fetch(q, { credentials: 'omit', referrerPolicy: 'no-referrer' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (d) {
      var t = Date.now();
      store.set(wk, JSON.stringify({ t: t, d: d }));
      drawWx(d, t, false);
    }).catch(function () { /* offline: the saved one (if any) stays */ });
  }

  /* ---------- today's exchange rate ---------- */
  var drawFx = function (live, date, old) {
    var box2 = $('fx-live');
    if (!box2 || !live) return;
    RATE = live;
    var jpy = G.cur === 'JPY';
    var show = function (r) { return jpy ? '100엔 = ' + fmt(r * 100, 1) + '원' : '1 HKD = ' + fmt(r, 2) + '원'; };
    var pct = (live - G.rate) / G.rate * 100;
    box2.textContent = '';
    var head = el('p', 'fx-h');
    head.appendChild(el('span', 'fx-t', '오늘 환율'));
    head.appendChild(el('b', '', show(live)));
    var tag = Math.abs(pct) < 0.5 ? ['same', '계획과 거의 같아요'] : (pct > 0 ? ['up', '계획보다 ' + pct.toFixed(1) + '% 올랐어요'] : ['down', '계획보다 ' + Math.abs(pct).toFixed(1) + '% 내렸어요']);
    head.appendChild(el('span', 'fx-tag ' + tag[0], tag[1]));
    box2.appendChild(head);
    if (G.local_total) {
      var localTxt = jpy ? fmt(G.local_total, 0) + '엔' : 'HKD ' + fmt(G.local_total, 1);
      box2.appendChild(el('p', 'fx-b', '현지에서 쓸 돈 ' + localTxt + ' → 오늘 환율로 약 ' + man(G.local_total * live) + ' (계획 ' + man(G.local_total * G.rate) + ')'));
    }
    box2.appendChild(el('p', 'note', (old ? '인터넷이 안 돼서 마지막으로 본 환율이에요. ' : '') + date + ' 기준, 매일 바뀌는 참고 시세예요. 계산기도 이 환율로 계산해요.'));
    box2.hidden = false;
    var cn = $('calc-note');
    if (cn) cn.textContent = '환율 계산기: 오늘 환율(' + date + ') 기준. 계획은 ' + show(G.rate) + '로 짰어요.';
    if (cl) cl.setAttribute('placeholder', jpy ? '1000' : '100');
    if (ck) ck.setAttribute('placeholder', fmt(Math.round((jpy ? 1000 : 100) * live), 0));
    if (cl && cl.value) calcFromLocal();
  };
  if (G && G.cur && window.fetch && $('fx-live')) {
    var code = G.cur.toLowerCase();
    var fk = 'guide-fx-' + code;
    var fc = null;
    try { fc = JSON.parse(store.get(fk) || 'null'); } catch (e) { fc = null; }
    if (fc && fc.r) drawFx(fc.r, fc.date, true);
    var path = '/v1/currencies/' + code + '.min.json';
    var get = function (u) { return fetch(u, { credentials: 'omit', referrerPolicy: 'no-referrer' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); };
    get('https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest' + path)
      .catch(function () { return get('https://latest.currency-api.pages.dev' + path); })
      .then(function (d) {
        var r = d && d[code] && d[code].krw;
        if (!r || !isFinite(r)) return;
        var date = String(d.date || '').replace(/^\d{4}-0?(\d+)-0?(\d+)$/, '$1/$2');
        store.set(fk, JSON.stringify({ r: r, date: date }));
        drawFx(r, date, false);
      }).catch(function () { /* offline: plan rate or the saved one */ });
  }

  /* ---------- home-screen app and offline copy ---------- */
  var CAN_SAVE = 'serviceWorker' in navigator && 'caches' in window && ROOT && window.isSecureContext;
  if (CAN_SAVE) {
    navigator.serviceWorker.register(ROOT + 'sw.js', { scope: ROOT, updateViaCache: 'none' }).catch(function () { /* stays online-only */ });
  }
  var hint = $('app-hint');
  if (hint && !STANDALONE && store.get('guide-hint-x') !== '1') {
    hint.hidden = false;
    var hx = $('app-hint-x');
    if (hx) hx.addEventListener('click', function () { hint.hidden = true; store.set('guide-hint-x', '1'); });
  }
  var steps = $('app-steps');
  var sbtn = $('save-btn');
  var sstate = $('save-state');
  var slabel = $('save-label');
  if (steps && STANDALONE) {
    steps.hidden = true;
    var ok = el('p', 'app-ok');
    ok.appendChild(icon('check'));
    ok.appendChild(el('span', '', '홈 화면 앱으로 열려 있어요. 아래 버튼만 누르면 끝이에요.'));
    steps.parentNode.insertBefore(ok, steps);
  }
  if (sbtn && G && G.offline) {
    var sk = 'guide-saved-' + G.slug;
    var when = store.get(sk);
    if (!CAN_SAVE) {
      sstate.textContent = '지금 브라우저(카톡 안 화면 등)에서는 저장이 안 돼요. 사파리로 열어 주세요.';
    } else {
      sbtn.disabled = false;
      if (when) { slabel.textContent = '다시 저장하기'; sstate.textContent = when + '에 저장했어요. 인터넷 없이도 열려요.'; sstate.className = 'save-state ok'; }
      sbtn.addEventListener('click', function () {
        sbtn.disabled = true;
        sstate.className = 'save-state';
        var abs = function (u) { return new URL(u, location.href).href.split('#')[0]; };
        var urls = G.offline.photos.map(abs);
        var origin = location.origin;
        // fonts, styles and scripts this page has used, so text looks the same offline
        (performance.getEntriesByType ? performance.getEntriesByType('resource') : []).forEach(function (r) {
          if (r.name.indexOf(origin) === 0 && r.name.indexOf(ROOT) === 0) urls.push(r.name.split('#')[0]);
        });
        urls.push(abs(location.pathname));
        urls = urls.filter(function (u, i) { return urls.indexOf(u) === i; });
        var total = urls.length, done = 0, bad = 0, nphoto = G.offline.photos.length;
        if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
        caches.open('tg-media-v1').then(function (c) {
          var next = 0;
          var one = function () {
            if (next >= total) return Promise.resolve();
            var u = urls[next++];
            return c.match(u).then(function (hit) {
              if (hit) return null;
              return fetch(u, { cache: 'no-cache' }).then(function (r) { if (r.ok) return c.put(u, r); bad++; });
            }).catch(function () { bad++; }).then(function () {
              done++;
              sstate.textContent = '저장 중 ' + Math.min(done, total) + ' / ' + total + ' (사진 ' + nphoto + '장 포함)';
              return one();
            });
          };
          return Promise.all([one(), one(), one(), one()]);
        }).then(function () {
          sbtn.disabled = false;
          if (bad) {
            sstate.textContent = bad + '개를 못 받았어요. 와이파이에서 다시 눌러 주세요.';
            return;
          }
          var d = new Date();
          var w2 = (d.getMonth() + 1) + '/' + d.getDate();
          store.set(sk, w2);
          slabel.textContent = '다시 저장하기';
          sstate.textContent = '저장 끝! 비행기 모드에서도 열려요. (' + w2 + ')';
          sstate.className = 'save-state ok';
        }).catch(function () {
          sbtn.disabled = false;
          sstate.textContent = '저장 공간이 부족하거나 저장이 막혀 있어요.';
        });
      });
    }
  }
})();
