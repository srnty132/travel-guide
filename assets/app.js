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
  var DAY_COLORS = { 1: '#e4572e', 2: '#1f8ac0', 3: '#2f9e5a', 4: '#7a5cc7' };
  var store = {
    get: function (k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { window.localStorage.setItem(k, v); } catch (e) { /* private mode */ } }
  };

  // D-day and "today" pill
  if (G && G.start) {
    var start = new Date(G.start[0], G.start[1], G.start[2]);
    var now = new Date();
    var today0 = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    var diff = Math.round((start - today0) / 86400000);
    var dd = document.getElementById('dday');
    if (dd) {
      if (diff > 0) dd.textContent = 'D-' + diff;
      else if (diff > -G.days) dd.textContent = (1 - diff) + '일차 여행 중';
      else dd.textContent = '다녀왔어요';
    }
    var pill = document.getElementById('today');
    if (pill && diff <= 0 && diff > -G.days) {
      var n = 1 - diff;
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

  // Money calculator: local currency <-> won, both ways
  var cl = document.getElementById('calc-l');
  var ck = document.getElementById('calc-k');
  if (G && cl && ck) {
    var num = function (s) { var v = parseFloat(String(s).replace(/[^0-9.]/g, '')); return isFinite(v) ? v : null; };
    var fmt = function (v, dec) { return v.toLocaleString('ko-KR', { maximumFractionDigits: dec }); };
    cl.addEventListener('input', function () {
      var v = num(cl.value);
      ck.value = v === null ? '' : fmt(Math.round(v * G.rate), 0);
    });
    ck.addEventListener('input', function () {
      var v = num(ck.value);
      cl.value = v === null ? '' : fmt(v / G.rate, G.cur === 'JPY' ? 0 : 1);
    });
  }

  // Jumps inside the page do not pile up in the history, so one tap of Back leaves the guide
  document.addEventListener('click', function (ev) {
    var a = ev.target.closest ? ev.target.closest('a[href^="#"]') : null;
    if (!a || ev.defaultPrevented || ev.metaKey || ev.ctrlKey || ev.shiftKey) return;
    var id = a.getAttribute('href').slice(1);
    var el = id ? document.getElementById(id) : null;
    if (!el) return;
    ev.preventDefault();
    el.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    try { history.replaceState(null, '', '#' + id); } catch (e) { /* file:// or sandbox */ }
  });

  // Which section is on screen: highlight the top tabs and the bottom bar
  var links = Array.prototype.slice.call(document.querySelectorAll('.tabs a[href^="#"], .bnav a[href^="#"]'));
  var ids = [];
  links.forEach(function (a) { var id = a.getAttribute('href').slice(1); if (ids.indexOf(id) < 0) ids.push(id); });
  var secs = ids.map(function (id) { return document.getElementById(id); }).filter(Boolean);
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
  var box = document.getElementById('mapbox');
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
      var icon = L.divIcon({ className: '', html: '<span class="pinn d' + p.d + '">' + p.k + '</span>', iconSize: [28, 28], iconAnchor: [14, 14], popupAnchor: [0, -14] });
      var pop = document.createElement('div');
      var b = document.createElement('b');
      b.textContent = p.name;
      var s = document.createElement('span');
      s.textContent = p.d + '일차 ' + p.k + '번째, ' + p.time;
      pop.appendChild(b);
      pop.appendChild(s);
      L.marker([p.lat, p.lon], { icon: icon, title: p.name, alt: p.name }).bindPopup(pop).addTo(g);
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
})();
