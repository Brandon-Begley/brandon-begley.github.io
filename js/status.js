// Renders the homelab status snapshot published to a Gist by status-push.js.
(function () {
  "use strict";

  var GIST = "https://gist.githubusercontent.com/Brandon-Begley/578d2c0da0130201e645b5559ba7502c/raw/status.json";
  var params = new URLSearchParams(location.search);
  var SRC = params.get("src") || GIST;
  var STALE_MINUTES = 20;
  var REFRESH_MS = 60 * 1000;

  var $ = function (id) { return document.getElementById(id); };

  function pct(x) {
    if (x == null) return "n/a";
    // Floor, so 99.996% shows as 99.99% rather than rounding up to 100.00%.
    var v = Math.floor(x * 10000) / 100;
    return (v === 100 ? "100" : v.toFixed(2)) + "%";
  }

  function ago(iso) {
    var mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
    if (mins < 1) return "just now";
    if (mins < 60) return mins + " min ago";
    var h = Math.floor(mins / 60);
    if (h < 48) return h + " h ago";
    return Math.floor(h / 24) + " days ago";
  }

  function ms(m) {
    if (m.ping_ms == null || m.status !== "up") return "n/a";
    return m.ping_ms < 1 ? "<1 ms" : Math.round(m.ping_ms) + " ms";
  }

  function dayClass(r) {
    if (r == null) return "nodata";
    if (r >= 0.999) return "good";
    if (r >= 0.98) return "warn";
    return "bad";
  }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function renderBanner(snap) {
    var banner = $("banner");
    var age = (Date.now() - new Date(snap.generated).getTime()) / 60000;
    var down = snap.summary.total - snap.summary.up;
    var state, title;

    if (age > STALE_MINUTES) {
      state = "stale";
      title = "Snapshot is out of date";
    } else if (down === 0) {
      state = "ok";
      title = "All systems operational";
    } else {
      state = down >= 3 ? "bad" : "warn";
      title = down + " of " + snap.summary.total + " systems " + (down === 1 ? "is" : "are") + " down";
    }

    banner.dataset.state = state;
    $("banner-title").textContent = title;
    $("banner-sub").textContent = state === "stale"
      ? "Last update " + ago(snap.generated) + ". The lab or the publisher may be offline."
      : "Updated " + ago(snap.generated) + " · checks every minute, published every 5";
  }

  function renderMetrics(snap) {
    var flat = [];
    snap.groups.forEach(function (g) { flat = flat.concat(g.monitors); });
    var nodes = flat.filter(function (m) { return m.role === "Proxmox VE node"; });
    var d30 = flat.map(function (m) { return m.uptime.d30; }).filter(function (x) { return x != null; });
    var avg = d30.reduce(function (a, b) { return a + b; }, 0) / (d30.length || 1);
    var wan = flat.filter(function (m) { return m.name === "Internet uplink"; })[0];

    $("m-up").textContent = snap.summary.up + "/" + snap.summary.total;
    $("m-nodes").textContent = nodes.filter(function (m) { return m.status === "up"; }).length + "/" + nodes.length;
    $("m-30").textContent = d30.length ? pct(avg) : "n/a";
    $("m-wan").textContent = wan ? ms(wan) : "n/a";
  }

  function renderGroups(snap) {
    var root = $("groups");
    root.textContent = "";
    var first = new Date(snap.first_day + "T00:00:00Z");

    snap.groups.forEach(function (g) {
      var panel = el("div", "panel status-group");
      var head = el("div", "panel-title");
      var dots = el("span", "dots");
      dots.innerHTML = "<i></i><i></i><i></i>";
      head.appendChild(dots);
      head.appendChild(document.createTextNode(g.name.toLowerCase()));
      var up = g.monitors.filter(function (m) { return m.status === "up"; }).length;
      head.appendChild(el("span", "group-count", up + "/" + g.monitors.length + " up"));
      panel.appendChild(head);

      var cols = el("div", "srow srow-head");
      ["service", "last 90 days", "24 h", "30 d", "latency"].forEach(function (t) { cols.appendChild(el("span", null, t)); });
      panel.appendChild(cols);

      g.monitors.forEach(function (m) {
        var row = el("div", "srow");
        row.dataset.status = m.status;

        var name = el("div", "svc");
        name.appendChild(el("span", "state-dot"));
        var label = el("div");
        label.appendChild(el("strong", null, m.name));
        label.appendChild(el("small", null, m.role + " · " + m.status));
        name.appendChild(label);
        row.appendChild(name);

        var bars = el("div", "bars");
        bars.setAttribute("role", "img");
        bars.setAttribute("aria-label", m.name + ": " + pct(m.uptime.d90) + " uptime over the last 90 days");
        m.days.forEach(function (r, i) {
          var d = new Date(first.getTime() + i * 86400000);
          var b = el("i", dayClass(r));
          b.title = d.toISOString().slice(0, 10) + "  " + (r == null ? "no data" : pct(r));
          bars.appendChild(b);
        });
        row.appendChild(bars);

        row.appendChild(el("span", "num", pct(m.uptime.h24)));
        row.appendChild(el("span", "num", pct(m.uptime.d30)));
        row.appendChild(el("span", "num muted", ms(m)));
        panel.appendChild(row);
      });

      root.appendChild(panel);
    });

    var legend = el("p", "legend");
    legend.innerHTML =
      '<span><i class="good"></i>99.9% or better</span>' +
      '<span><i class="warn"></i>98 to 99.9%</span>' +
      '<span><i class="bad"></i>below 98%</span>' +
      '<span><i class="nodata"></i>not monitored yet</span>';
    root.appendChild(legend);
  }

  function fail() {
    var banner = $("banner");
    banner.dataset.state = "stale";
    $("banner-title").textContent = "Status unavailable";
    $("banner-sub").textContent = "Couldn't load the snapshot. Try again in a minute.";
  }

  function load() {
    var url = SRC + (SRC.indexOf("?") < 0 ? "?" : "&") + "t=" + Math.floor(Date.now() / 60000);
    fetch(url, { cache: "no-store" })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (snap) {
        renderBanner(snap);
        renderMetrics(snap);
        renderGroups(snap);
      })
      .catch(fail);
  }

  load();
  setInterval(load, REFRESH_MS);
})();
