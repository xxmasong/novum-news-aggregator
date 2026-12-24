// Public status page: reads /api/news/status and says plainly what it found.
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var TITLES = {
    ok: ['All feeds are being read', 'ok'],
    degraded: ['Some feeds are failing', 'warn'],
    down: ['No feed could be read', 'bad'],
    stale: ['The news hasn’t been refreshed lately', 'warn'],
    unknown: ['No ingest has run yet', 'warn']
  };
  var ago = function (iso) {
    if (!iso) return 'never';
    var min = Math.round((Date.now() - Date.parse(iso)) / 60000);
    if (min < 2) return 'just now';
    if (min < 120) return min + ' minutes ago';
    if (min < 2880) return Math.round(min / 60) + ' hours ago';
    return new Date(iso).toLocaleString();
  };
  var text = function (el, value) { el.textContent = value; };
  fetch('/api/news/status', { headers: { Accept: 'application/json' } })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (s) {
      var t = TITLES[s.state] || TITLES.unknown;
      text($('title'), t[0]);
      $('dot').className = 'status-dot ' + t[1];
      text($('lede'), 'Feeds last read ' + ago(s.lastIngestAt) + '. Articles are kept for three days.');
      text($('ok'), s.feeds.ok + ' / ' + s.feeds.total);
      text($('failing'), String(s.feeds.failing));
      text($('articles'), String(s.last24h.articles));
      text($('stories'), String(s.last24h.stories));
      $('grid').hidden = false;
      var list = $('fail');
      (s.feeds.list || []).filter(function (f) { return f.state === 'failing'; }).forEach(function (f) {
        var li = document.createElement('li');
        li.textContent = f.outlet + ' (' + f.category + '): ' + (f.error || 'failing') + '. Last worked ' + ago(f.lastSuccessAt) + '.';
        list.appendChild(li);
      });
    })
    .catch(function () {
      text($('title'), 'Status isn’t available');
      $('dot').className = 'status-dot bad';
      text($('lede'), 'The status check didn’t answer. The server may be down, or you may be offline.');
    });
})();
