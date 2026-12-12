import { achievementBadgeHtml, ensureAchievementBadgeStyle } from "/achievement-badges.js";

// Achievement Management panel for the admin dashboard. All rewards, awards
// and revocations are decided and recorded by the server; this file only calls
// the admin API.
(function () {
  var root = document.getElementById("achAdminRoot");
  if (!root) return;
  ensureAchievementBadgeStyle();

  var state = { defs: [], options: null, migration: null, filter: "" };

  function h(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function toast(msg) { if (typeof window.showToast === "function") window.showToast(msg); else alert(msg); }
  function api(path, method, body) {
    return fetch(path, { method: method || "GET", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error(j.error || "Request failed."); return j; }); });
  }
  function btn(label, handler, cls) { var b = h("button", cls || "cn-refund", label); b.type = "button"; b.style.cssText = "padding:7px 11px;border-radius:10px;font-size:.74rem"; b.addEventListener("click", handler); return b; }
  function field(label, input) { var w = h("label"); w.style.cssText = "display:block;margin-top:10px;font-size:.7rem;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--muted)"; w.appendChild(document.createTextNode(label)); input.style.marginTop = "4px"; input.style.textTransform = "none"; w.appendChild(input); return w; }
  function input(type, value) { var i = h("input", "cn-input"); i.type = type; if (value != null) i.value = value; return i; }
  function select(items, value) { var s = h("select", "cn-input"); items.forEach(function (it) { var o = h("option", "", it[1]); o.value = it[0]; if (it[0] === value) o.selected = true; s.appendChild(o); }); return s; }

  function load() {
    root.textContent = ""; root.appendChild(h("div", "cn-load", "Loading achievements..."));
    return api("/api/admin/achievements").then(function (d) { state.defs = d.definitions; state.options = d.options; state.migration = d.migration; render(); })
      .catch(function (e) { root.textContent = ""; var box = h("div", "cn-load", e.message); root.appendChild(box); root.appendChild(btn("Try again", load)); });
  }

  function render() {
    root.textContent = "";
    var top = h("div"); top.style.cssText = "display:flex;gap:8px;flex-wrap:wrap;align-items:center";
    var search = input("search"); search.placeholder = "Filter achievements"; search.value = state.filter; search.style.flex = "1 1 160px";
    search.addEventListener("input", function () { state.filter = search.value; renderList(); });
    top.appendChild(search); top.appendChild(btn("New achievement", function () { openForm(null); }));
    root.appendChild(top);
    root.appendChild(h("div", "cn-h", "Achievements"));
    var list = h("div"); list.id = "achList"; root.appendChild(list);
    renderList();
    root.appendChild(h("div", "cn-h", "Award or revoke"));
    root.appendChild(userTools());
    root.appendChild(h("div", "cn-h", "Historical migration"));
    root.appendChild(migrationPanel());
    root.appendChild(h("div", "cn-h", "Audit log"));
    var audit = h("div"); audit.id = "achAudit"; root.appendChild(audit);
    root.appendChild(btn("Load audit log", loadAudit));
  }

  function renderList() {
    var list = document.getElementById("achList"); if (!list) return; list.textContent = "";
    var q = state.filter.trim().toLowerCase();
    var rows = state.defs.filter(function (d) { return !q || (d.name + " " + d.id + " " + d.category).toLowerCase().indexOf(q) !== -1; });
    if (!rows.length) { list.appendChild(h("div", "cn-load", "No achievements match.")); return; }
    rows.forEach(function (d) {
      var row = h("div"); row.style.cssText = "display:flex;gap:10px;align-items:center;padding:10px;margin-bottom:8px;border:1px solid var(--border);border-radius:14px;flex-wrap:wrap" + (d.archived ? ";opacity:.55" : "");
      var art = h("span"); art.innerHTML = achievementBadgeHtml(d, { size: 44 }); row.appendChild(art.firstElementChild);
      var info = h("div"); info.style.cssText = "flex:1 1 170px;min-width:0";
      var name = h("div", "", d.name); name.style.cssText = "font-weight:700;font-size:.86rem"; info.appendChild(name);
      var meta = h("div", "", d.category + " \u00b7 " + d.rarity + " \u00b7 " + state.options.metrics[d.requirement.metric] + " \u2265 " + d.requirement.target + " \u00b7 " + d.xpReward + " XP \u00b7 " + d.coinReward + " coins");
      meta.style.cssText = "font-size:.7rem;color:var(--muted);line-height:1.4"; info.appendChild(meta);
      var stat = h("div", "", d.unlockedBy.toLocaleString() + " unlocked" + (d.archived ? " \u00b7 archived" : d.enabled ? "" : " \u00b7 disabled") + " \u00b7 id: " + d.id);
      stat.style.cssText = "font-size:.68rem;color:var(--muted)"; info.appendChild(stat); row.appendChild(info);
      var actions = h("div"); actions.style.cssText = "display:flex;gap:6px;flex-wrap:wrap";
      actions.appendChild(btn("Edit", function () { openForm(d); }));
      if (!d.archived) {
        actions.appendChild(btn(d.enabled ? "Disable" : "Enable", function () { save(d, { enabled: !d.enabled }); }, "cn-refund"));
        actions.appendChild(btn("\u2191", function () { move(d, -1); }));
        actions.appendChild(btn("\u2193", function () { move(d, 1); }));
        actions.appendChild(btn("Archive", function () { if (confirm("Archive " + d.name + "? Players keep badges they already earned, but nobody can unlock it again.")) api("/api/admin/achievements/" + d.id + "/archive", "POST").then(function () { toast("Archived"); load(); }).catch(function (e) { toast(e.message); }); }));
      }
      row.appendChild(actions); list.appendChild(row);
    });
  }

  function body(d, patch) {
    return Object.assign({ id: d.id, name: d.name, description: d.description, category: d.category, rarity: d.rarity, icon: d.icon, requirement: d.requirement, xpReward: d.xpReward, coinReward: d.coinReward, enabled: d.enabled, order: d.order }, patch || {});
  }
  function save(d, patch) { return api("/api/admin/achievements/" + d.id, "PUT", body(d, patch)).then(function () { toast("Saved"); return load(); }).catch(function (e) { toast(e.message); }); }
  function move(d, dir) {
    var sorted = state.defs.filter(function (x) { return !x.archived; });
    var i = sorted.indexOf(d), j = i + dir; if (j < 0 || j >= sorted.length) return;
    var other = sorted[j], a = d.order, b = other.order; if (a === b) b = a + dir * 5;
    Promise.all([api("/api/admin/achievements/" + d.id, "PUT", body(d, { order: b })), api("/api/admin/achievements/" + other.id, "PUT", body(other, { order: a }))]).then(load).catch(function (e) { toast(e.message); });
  }

  function overlay() {
    var ov = h("div", "cn-ov show"); var card = h("div", "cn-card"); card.style.maxWidth = "440px"; ov.appendChild(card);
    ov.addEventListener("click", function (e) { if (e.target === ov) ov.remove(); });
    document.body.appendChild(ov); return { ov: ov, card: card };
  }

  function openForm(d) {
    var o = overlay(), c = o.card, o2 = state.options, creating = !d;
    d = d || { id: "", name: "", description: "", category: "gaming", rarity: "bronze", icon: "star", requirement: { metric: "gamesWins", target: 1 }, xpReward: o2.defaultXP.bronze, coinReward: 0, enabled: true, order: (state.defs.length + 1) * 10 };
    c.appendChild(h("div", "cn-title", creating ? "New achievement" : "Edit achievement"));
    var f = {};
    f.id = input("text", d.id); f.id.disabled = !creating; f.id.placeholder = "lowercase_with_underscores"; f.id.maxLength = 48;
    f.name = input("text", d.name); f.name.maxLength = 60;
    f.description = input("text", d.description); f.description.maxLength = 160;
    f.category = select(Object.keys(o2.categories).map(function (k) { return [k, o2.categories[k]]; }), d.category);
    f.rarity = select(o2.rarities.map(function (r) { return [r, r.charAt(0).toUpperCase() + r.slice(1)]; }), d.rarity);
    f.icon = select(o2.icons.map(function (i) { return [i, i]; }), d.icon);
    f.metric = select(Object.keys(o2.metrics).map(function (k) { return [k, o2.metrics[k]]; }), d.requirement.metric);
    f.target = input("number", d.requirement.target); f.target.min = 1;
    f.xp = input("number", d.xpReward); f.xp.min = 0;
    f.coins = input("number", d.coinReward); f.coins.min = 0;
    f.order = input("number", d.order);
    f.enabled = input("checkbox"); f.enabled.checked = d.enabled !== false; f.enabled.style.width = "auto";
    var hint = h("div", "", ""); hint.style.cssText = "font-size:.68rem;color:var(--muted);margin-top:4px";
    function updateHint() { var r = o2.coinLimits[f.rarity.value]; hint.textContent = "Suggested for " + f.rarity.value + ": " + o2.defaultXP[f.rarity.value] + " XP, " + r[0] + "\u2013" + r[1] + " coins (not enforced)."; }
    f.rarity.addEventListener("change", updateHint); updateHint();
    [["ID", f.id], ["Name", f.name], ["Description", f.description], ["Category", f.category], ["Rarity", f.rarity], ["Built-in icon", f.icon], ["Requirement type", f.metric], ["Requirement target", f.target], ["XP reward", f.xp], ["Coin reward", f.coins]].forEach(function (p) { c.appendChild(field(p[0], p[1])); });
    c.appendChild(hint);
    [["Display order", f.order], ["Enabled", f.enabled]].forEach(function (p) { c.appendChild(field(p[0], p[1])); });
    var msg = h("div", "", ""); msg.style.cssText = "min-height:1em;margin-top:10px;font-size:.78rem;color:#ff6b81"; c.appendChild(msg);
    var row = h("div"); row.style.cssText = "display:flex;gap:8px;margin-top:12px";
    row.appendChild(btn("Cancel", function () { o.ov.remove(); }, "cn-cancel"));
    var saveBtn = btn(creating ? "Create" : "Save", function () {
      var payload = { id: f.id.value.trim(), name: f.name.value, description: f.description.value, category: f.category.value, rarity: f.rarity.value, icon: f.icon.value, requirement: { metric: f.metric.value, target: Number(f.target.value) }, xpReward: Number(f.xp.value), coinReward: Number(f.coins.value), enabled: f.enabled.checked, order: Number(f.order.value) };
      saveBtn.disabled = true; msg.textContent = "";
      api(creating ? "/api/admin/achievements" : "/api/admin/achievements/" + d.id, creating ? "POST" : "PUT", payload)
        .then(function () { toast("Saved"); o.ov.remove(); load(); }).catch(function (e) { msg.textContent = e.message; saveBtn.disabled = false; });
    }); saveBtn.style.flex = "1"; row.appendChild(saveBtn); c.appendChild(row);
    if (!creating) {
      c.appendChild(h("div", "cn-h", "Custom badge artwork"));
      var file = input("file"); file.accept = "image/png,image/jpeg,image/webp"; c.appendChild(file);
      c.appendChild(btn("Upload artwork", function () {
        if (!file.files[0]) return toast("Choose an image first.");
        var img = new Image(), url = URL.createObjectURL(file.files[0]);
        img.onload = function () {
          var cv = document.createElement("canvas"); cv.width = 256; cv.height = 256; var g = cv.getContext("2d"), s = Math.min(256 / img.width, 256 / img.height);
          g.drawImage(img, (256 - img.width * s) / 2, (256 - img.height * s) / 2, img.width * s, img.height * s); URL.revokeObjectURL(url);
          api("/api/admin/achievements/" + d.id + "/badge", "POST", { dataUrl: cv.toDataURL("image/png") }).then(function () { toast("Artwork updated"); o.ov.remove(); load(); }).catch(function (e) { toast(e.message); });
        };
        img.onerror = function () { toast("That image could not be read."); };
        img.src = url;
      }));
    }
  }

  function userTools() {
    var box = h("div");
    var q = input("search"); q.placeholder = "Search username"; q.maxLength = 40;
    var go = btn("Search", search); var row = h("div"); row.style.cssText = "display:flex;gap:8px"; q.style.flex = "1"; row.appendChild(q); row.appendChild(go); box.appendChild(row);
    var out = h("div"); out.style.marginTop = "10px"; box.appendChild(out);
    q.addEventListener("keydown", function (e) { if (e.key === "Enter") search(); });
    function search() {
      out.textContent = "Searching...";
      api("/api/admin/achievements/user?q=" + encodeURIComponent(q.value.trim())).then(function (r) {
        out.textContent = ""; if (!r.users.length) { out.textContent = "No matching users."; return; }
        r.users.forEach(function (u) { out.appendChild(userCard(u, search)); });
      }).catch(function (e) { out.textContent = e.message; });
    }
    return box;
  }

  function userCard(u, refresh) {
    var card = h("div"); card.style.cssText = "padding:10px;margin-bottom:8px;border:1px solid var(--border);border-radius:14px";
    var t = h("div", "", "@" + u.username + "  \u00b7  Level " + u.level + "  \u00b7  " + u.totalXP + " XP  \u00b7  " + u.achievements.length + " badges"); t.style.cssText = "font-weight:700;font-size:.82rem"; card.appendChild(t);
    u.achievements.forEach(function (a) {
      var r = h("div"); r.style.cssText = "display:flex;gap:8px;align-items:center;margin-top:6px;font-size:.74rem";
      var n = h("span", "", a.name + (a.src === "admin" ? " (admin)" : "")); n.style.flex = "1"; r.appendChild(n);
      r.appendChild(btn("Revoke", function () {
        var reason = prompt("Reason for revoking " + a.name + " (required, recorded in the audit log):"); if (!reason) return;
        api("/api/admin/achievements/revoke", "POST", { uid: u.uid, achievementId: a.id, reason: reason }).then(function () { toast("Revoked"); refresh(); }).catch(function (e) { toast(e.message); });
      })); card.appendChild(r);
    });
    var sel = select(state.defs.filter(function (d) { return !d.archived; }).map(function (d) { return [d.id, d.name + " (" + d.category + ")"]; }), "");
    var reason = input("text"); reason.placeholder = "Reason (required)"; reason.maxLength = 300;
    var wrap = h("div"); wrap.style.cssText = "display:grid;gap:6px;margin-top:10px"; wrap.appendChild(sel); wrap.appendChild(reason);
    wrap.appendChild(btn("Award achievement", function () {
      api("/api/admin/achievements/award", "POST", { uid: u.uid, achievementId: sel.value, reason: reason.value }).then(function () { toast("Awarded"); refresh(); }).catch(function (e) { toast(e.message); });
    })); card.appendChild(wrap); return card;
  }

  function migrationPanel() {
    var box = h("div"); var m = state.migration || {};
    var status = h("div", "", m.done ? "Finished. " + (m.processed || 0) + " accounts processed." : "Processed so far: " + (m.processed || 0) + ". Each batch reads a few accounts and awards what their existing records support. Safe to stop and resume."); status.style.cssText = "font-size:.76rem;color:var(--muted);line-height:1.5;margin-bottom:8px"; box.appendChild(status);
    var row = h("div"); row.style.cssText = "display:flex;gap:8px;flex-wrap:wrap"; var running = false;
    function batch() { return api("/api/admin/achievements/migrate", "POST", { limit: 25 }).then(function (r) { status.textContent = (r.done ? "Finished. " : "Running. ") + r.processed + " accounts processed."; return r; }); }
    row.appendChild(btn("Run one batch", function () { batch().catch(function (e) { toast(e.message); }); }));
    row.appendChild(btn("Run until finished", function () {
      if (running) return; running = true;
      (function loop() { batch().then(function (r) { if (!r.done && running) setTimeout(loop, 400); else running = false; }).catch(function (e) { running = false; toast(e.message); }); })();
    }));
    row.appendChild(btn("Stop", function () { running = false; status.textContent += " (stopped)"; }));
    row.appendChild(btn("Restart from beginning", function () { if (confirm("Restart the migration scan? Players who already have a record are skipped, so nobody is rewarded twice.")) api("/api/admin/achievements/migrate/reset", "POST").then(load); }));
    box.appendChild(row); return box;
  }

  function loadAudit() {
    var out = document.getElementById("achAudit"); out.textContent = "Loading...";
    api("/api/admin/achievements/audit").then(function (r) {
      out.textContent = ""; if (!r.entries.length) { out.textContent = "No admin actions recorded yet."; return; }
      r.entries.forEach(function (e) {
        var line = h("div", "", new Date(e.at).toLocaleString() + " \u00b7 " + e.action + " \u00b7 " + e.achievementId + (e.uid ? " \u00b7 user " + e.uid : "") + " \u00b7 by " + e.admin + (e.reason ? " \u00b7 " + e.reason : ""));
        line.style.cssText = "font-size:.7rem;color:var(--muted);padding:5px 0;border-bottom:1px solid var(--border);word-break:break-word"; out.appendChild(line);
      });
    }).catch(function (e) { out.textContent = e.message; });
  }

  var started = false;
  var card = document.getElementById("achAdminCard");
  function start() { if (!started) { started = true; load(); } }
  if ("IntersectionObserver" in window && card) { new IntersectionObserver(function (entries, obs) { if (entries.some(function (e) { return e.isIntersecting; })) { obs.disconnect(); start(); } }).observe(card); } else start();
})();
