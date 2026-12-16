// Visit counting with GoatCounter. No cookies, no names.
// To use it on a page, add this before </body>:
//   <script src="/track.js" defer></script>
(function () {
  // Opening any page with ?notrack stops counting this browser for good.
  // "skipgc" is GoatCounter's own opt-out setting, so count.js respects it too.
  if (new URLSearchParams(location.search).has('notrack')) {
    try { localStorage.setItem('skipgc', 't'); } catch (e) {}
    return;
  }

  var marks = [1, 5, 10, 20, 30]; // seconds the page has been visible
  var path = location.pathname.replace(/index\.html$/, '').replace(/(.)\/$/, '$1');
  var name = path === '/' ? 'home' : path.slice(1);
  var visibleMs = 0;
  var visibleSince = null;
  var timer = null;
  var ready = false;

  function total() {
    return visibleMs + (visibleSince === null ? 0 : performance.now() - visibleSince);
  }

  // Record every mark that has been reached, then wait for the next one.
  function check() {
    clearTimeout(timer);
    if (!ready) return;
    while (marks.length && total() >= marks[0] * 1000) {
      var s = marks.shift();
      window.goatcounter.count({
        event: true,
        path: name + ' stayed ' + (s < 10 ? '0' : '') + s + 's',
        title: 'Stayed ' + s + (s === 1 ? ' second' : ' seconds'),
        referrer: ''
      });
    }
    if (marks.length && visibleSince !== null) {
      timer = setTimeout(check, marks[0] * 1000 - total() + 10);
    }
  }

  // Only count time while the page is actually on screen.
  function visibility() {
    if (document.visibilityState === 'visible') {
      if (visibleSince === null) visibleSince = performance.now();
    } else if (visibleSince !== null) {
      visibleMs += performance.now() - visibleSince;
      visibleSince = null;
    }
    check();
  }

  document.addEventListener('visibilitychange', visibility);
  visibility();

  window.goatcounter = { path: path };
  var script = document.createElement('script');
  script.async = true;
  script.src = 'https://gc.zgo.at/count.js';
  script.dataset.goatcounter = 'https://radha.goatcounter.com/count';
  script.onload = function () { ready = true; check(); };
  document.head.appendChild(script);
})();
