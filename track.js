// Visit counting with GoatCounter. No cookies, no names.
// To use it on a page, add this before </body>:
//   <script src="/track.js" defer></script>
//
// What it records, per page:
//   the visit itself (GoatCounter adds referrer, country, browser, screen size)
//   "<page> stayed 05s"       how long the page was on screen: 1, 5, 10, 20, 30, 60, 120 and 300 seconds
//   "<page> scrolled 050%"    how far down a long page was read: 10, 25, 40, 50, 60, 75, 90, 100
//   "<page> saw 02 Shoutouts" which parts of the page came on screen, numbered in page order
//   "<page> click linkedin"   links that leave the site (email, phone, booking, LinkedIn...), and anything
//                             marked data-track="name" in the page
(function () {
  var query = new URLSearchParams(location.search);
  // Opening any page with ?notrack stops counting this browser for good; ?track undoes it.
  // "skipgc" is GoatCounter's own opt-out setting, so count.js respects it too.
  try {
    if (query.has('notrack')) localStorage.setItem('skipgc', 't');
    if (query.has('track')) localStorage.removeItem('skipgc');
    if (localStorage.getItem('skipgc') === 't') return;
  } catch (e) {
    if (query.has('notrack')) return;
  }

  var path = location.pathname.replace(/index\.html$/, '').replace(/\.html$/, '').replace(/(.)\/$/, '$1');
  var name = path === '/' ? 'home' : path.slice(1);
  var ready = false;
  var waiting = []; // events from before count.js arrived

  function send(what, title) {
    if (!ready) return waiting.push([what, title]);
    window.goatcounter.count({ event: true, path: name + ' ' + what, title: title, referrer: '' });
  }

  // 1. Time on screen
  var marks = [1, 5, 10, 20, 30, 60, 120, 300]; // seconds the page has been visible
  var visibleMs = 0;
  var visibleSince = null;
  var timer = null;

  function total() {
    return visibleMs + (visibleSince === null ? 0 : performance.now() - visibleSince);
  }

  // Record every mark that has been reached, then wait for the next one.
  function check() {
    clearTimeout(timer);
    while (marks.length && total() >= marks[0] * 1000) {
      var s = marks.shift();
      send('stayed ' + (s < 10 ? '0' : '') + s + 's', 'Stayed ' + s + (s === 1 ? ' second' : ' seconds'));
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

  // 2. How far down the page, and which parts of it came on screen.
  // Percentages only on pages long enough for them to mean something. Parts are every <section id>, every <h2>
  // and anything marked data-seen="name"; they are numbered in page order, so the list reads as a drop-off:
  // "sales saw 01 What working with me looks like", "sales saw 02 Inbound leads", ...
  var depths = [10, 25, 40, 50, 60, 75, 90, 100];
  var seen = {};
  var queued = false;
  function label(el) {
    if (el.dataset.seen) return el.dataset.seen;
    var text = el.tagName === 'H2' ? el.textContent : el.getAttribute('aria-label') || el.id.replace(/-/g, ' ');
    text = text.replace(/\s+/g, ' ').trim().slice(0, 48);
    return text.charAt(0).toUpperCase() + text.slice(1);
  }
  function scrolled() {
    queued = false;
    var height = document.documentElement.scrollHeight;
    if (height >= innerHeight * 1.5) {
      var reached = ((scrollY + innerHeight) / height) * 100 + 1;
      while (depths.length && reached >= depths[0]) {
        var d = depths.shift();
        send('scrolled ' + (d < 100 ? '0' : '') + d + '%', 'Scrolled ' + d + '%');
      }
    }
    var parts = document.querySelectorAll('main section[id], main h2, [data-seen]');
    for (var i = 0, n = 0; i < parts.length; i++) {
      var el = parts[i];
      // A section's own first heading says the same thing as the section: count the section only
      if (el.tagName === 'H2' && el.closest('section[id]') && el.closest('section[id]').querySelector('h2') === el) continue;
      n++;
      var text = label(el);
      if (!text || seen[text]) continue;
      var box = el.getBoundingClientRect();
      if (box.height && box.top < innerHeight * 0.7 && box.bottom > 0) {
        seen[text] = true;
        send('saw ' + (n < 10 ? '0' : '') + n + ' ' + text, 'Saw: ' + text);
      }
    }
  }
  addEventListener('scroll', function () {
    if (!queued) { queued = true; setTimeout(scrolled, 150); }
  }, { passive: true });
  setTimeout(scrolled, 2000); // what is on screen on arrival, once the page has drawn

  // 3. Clicks: anything marked data-track, and links that leave the site.
  var NAMES = { 'cal.com': 'book a call', 'app.cal.com': 'book a call', 'open.spotify.com': 'spotify' };
  document.addEventListener('click', function (e) {
    if (!e.target.closest) return;
    var marked = e.target.closest('[data-track]');
    var link = e.target.closest('a[href]');
    var what = '';
    if (marked) what = marked.dataset.track;
    else if (!link) return;
    else if (link.protocol === 'mailto:') what = 'email';
    else if (link.protocol === 'tel:') what = 'phone';
    else if (/^https?:$/.test(link.protocol) && link.hostname !== location.hostname) {
      what = NAMES[link.hostname] || link.hostname.replace(/^www\./, '').replace(/\.com$/, '');
    }
    if (what) send('click ' + what, 'Clicked ' + what);
  }, true);

  window.goatcounter = { path: path };
  var script = document.createElement('script');
  script.async = true;
  script.src = 'https://gc.zgo.at/count.js';
  script.dataset.goatcounter = 'https://radha.goatcounter.com/count';
  script.onload = function () {
    ready = true;
    waiting.splice(0).forEach(function (w) { send(w[0], w[1]); });
  };
  document.head.appendChild(script);
})();
