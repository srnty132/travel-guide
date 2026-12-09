(function () {
  var G = window.GUIDE || {};

  // D-day from the viewer's own date
  var dd = document.getElementById('dday');
  if (dd && G.start) {
    var t = new Date(G.start[0], G.start[1], G.start[2]);
    var n = new Date();
    var d = Math.round((t - new Date(n.getFullYear(), n.getMonth(), n.getDate())) / 864e5);
    dd.textContent = d > 0 ? 'D-' + d : (d === 0 ? '오늘 출발' : (d > -4 ? '여행 중' : '다녀왔어요'));
  }

  // packing checklist, kept on this device
  var key = 'guide-pack-' + (G.slug || 'x');
  var saved = {};
  try { saved = JSON.parse(localStorage.getItem(key) || '{}') || {}; } catch (err) { saved = {}; }
  document.querySelectorAll('.pack input').forEach(function (c) {
    c.checked = !!saved[c.id];
    c.addEventListener('change', function () {
      saved[c.id] = c.checked;
      try { localStorage.setItem(key, JSON.stringify(saved)); } catch (err) {}
    });
  });

  // highlight the tab of the section on screen
  var links = Array.prototype.slice.call(document.querySelectorAll('.tabs-in a[href^="#"]'));
  if ('IntersectionObserver' in window && links.length) {
    var byId = {};
    links.forEach(function (a) { byId[a.getAttribute('href').slice(1)] = a; });
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        links.forEach(function (a) { a.classList.remove('on'); });
        var a = byId[en.target.id];
        if (a) {
          a.classList.add('on');
          a.scrollIntoView({ block: 'nearest', inline: 'center' });
        }
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    Object.keys(byId).forEach(function (id) { var s = document.getElementById(id); if (s) spy.observe(s); });
  }

  // map
  var box = document.getElementById('mapbox');
  if (!box || !window.L || !G.points || !G.points.length) {
    if (box) box.textContent = '지도를 불러오지 못했어요. 각 장소의 "구글 지도에서 열기"를 눌러 주세요.';
    return;
  }
  var map = L.map(box, { scrollWheelZoom: false, tap: true });
  L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
    maxZoom: 19, subdomains: 'abcd',
    attribution: '&copy; OpenStreetMap contributors &copy; CARTO'
  }).addTo(map);
  var markers = G.points.map(function (p) {
    var icon = L.divIcon({ className: '', iconSize: [30, 30], iconAnchor: [15, 15],
      html: '<div class="pinn" style="background:' + G.colors[p.d - 1] + '">' + p.k + '</div>' });
    var m = L.marker([p.lat, p.lon], { icon: icon, title: p.name });
    var pop = document.createElement('div');
    var b = document.createElement('b');
    b.textContent = p.d + '일차 ' + p.k + '. ' + p.name;
    var s = document.createElement('div');
    s.textContent = p.time;
    pop.appendChild(b); pop.appendChild(s);
    m.bindPopup(pop);
    m.day = p.d;
    return m;
  });
  var layer = L.layerGroup(markers).addTo(map);
  var lines = {};
  [1, 2, 3, 4].forEach(function (d) {
    var pts = G.points.filter(function (p) { return p.d === d; }).map(function (p) { return [p.lat, p.lon]; });
    if (pts.length > 1) lines[d] = L.polyline(pts, { color: G.colors[d - 1], weight: 3, opacity: .7, dashArray: '6 6' });
  });
  function show(day) {
    layer.clearLayers();
    Object.keys(lines).forEach(function (d) { map.removeLayer(lines[d]); });
    var vis = markers.filter(function (m) { return !day || m.day === day; });
    vis.forEach(function (m) { layer.addLayer(m); });
    Object.keys(lines).forEach(function (d) { if (!day || +d === day) lines[d].addTo(map); });
    map.fitBounds(L.featureGroup(vis).getBounds().pad(0.15), { maxZoom: 15 });
  }
  show(0);
  document.querySelectorAll('.chip').forEach(function (c) {
    c.addEventListener('click', function () {
      document.querySelectorAll('.chip').forEach(function (x) { x.classList.remove('on'); });
      c.classList.add('on');
      show(+c.getAttribute('data-day'));
    });
  });
})();
