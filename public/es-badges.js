/* ES TEAMS TV - shared verification badge helper + liquid-glass info sheet.
 *
 * One place decides how a verified badge looks and what happens when it is tapped:
 *   - official accounts (@admin, @es0)  -> platinum/silver business badge
 *   - every other verified account      -> the existing blue badge, unchanged
 *
 * Everything here runs in the browser only. It reads the user object the page already
 * has (username / verified / isAdmin), so it makes NO Firestore reads, NO network
 * requests and NO writes. Tapping a badge just opens a local bottom sheet.
 *
 * Usage from any page script (works with plain scripts and ES modules):
 *   window.EsBadges.mark(EXISTING_BADGE_SVG_STRING, user)   // keeps the page's own size/class
 *   window.EsBadges.html(user, 16)                            // for new code: full badge markup, '' if none
 *   window.EsBadges.has(user)                                 // should this user show a badge at all?
 */
(function () {
  "use strict";
  if (window.EsBadges) return;

  var OFFICIAL = { admin: 1, es0: 1 };
  var CHANNEL_URL = "https://whatsapp.com/channel/0029VatAyCwFy72JdZXFPm29";
  var SITE_URL = "https://esteamstv.devs.surf/";
  var LEARN_MORE_URL = "/account?premium=1"; // existing Get Premium overlay on the Account page

  var BLUE_SVG_PATHS =
    '<path fill="#00E0FF" d="M12 2l2.2 1.8 2.9-.6.9 2.8 2.8.9-.6 2.9L22 12l-1.8 2.2.6 2.9-2.8.9-.9 2.8-2.9-.6L12 22l-2.2-1.8-2.9.6-.9-2.8-2.8-.9.6-2.9L2 12l1.8-2.2-.6-2.9 2.8-.9.9-2.8 2.9.6z"/>' +
    '<path fill="none" stroke="#04141a" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" d="M8.3 12.2l2.4 2.3 4.7-5.1"/>';

  function uname(u) {
    return String((u && u.username) || "").replace(/^@/, "").trim().toLowerCase();
  }
  function isGuest(u) {
    return !!(u && u.guest === true);
  }
  /* Same gate every page already used: verified or admin. Guests never get a badge. */
  function has(u) {
    return !!(u && !isGuest(u) && (u.verified || u.isAdmin));
  }
  function isOfficial(u) {
    return has(u) && OFFICIAL[uname(u)] === 1;
  }

  /* Business Verified accounts reuse the official platinum/silver badge. The list is one small cached request. */
  var BIZ = {};
  function bizEntry(u) {
    var e = BIZ[uname(u)];
    return e && Number(e.e) > Date.now() ? e : null;
  }
  function isBusiness(u) {
    return has(u) && !isOfficial(u) && !!bizEntry(u);
  }
  function upgradeBusinessBadges() {
    var list = document.querySelectorAll('svg[data-es-vb="blue"][data-es-un]');
    for (var i = 0; i < list.length; i += 1) {
      var el = list[i];
      var entry = BIZ[el.getAttribute("data-es-un")];
      if (!entry || Number(entry.e) <= Date.now()) continue;
      el.setAttribute("data-es-vb", "business");
      el.setAttribute("aria-label", "Business verified account");
      var cls = (el.getAttribute("class") || "").replace("es-vb-blue", "es-vb-official");
      el.setAttribute("class", cls);
    }
  }
  function loadBusinessBadges() {
    try {
      var raw = sessionStorage.getItem("esvb_biz");
      if (raw) {
        var saved = JSON.parse(raw);
        if (saved && saved.map) {
          BIZ = saved.map;
          if (Date.now() - Number(saved.t) < 10 * 60 * 1000) return;
        }
      }
    } catch (e) {}
    if (typeof fetch !== "function") return;
    fetch("/api/business/badges", { credentials: "same-origin" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (!d || !d.badges) return;
        BIZ = d.badges;
        try { sessionStorage.setItem("esvb_biz", JSON.stringify({ t: Date.now(), map: BIZ })); } catch (e) {}
        upgradeBusinessBadges();
      })
      .catch(function () {});
  }
  loadBusinessBadges();
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  /* ---------- markup helpers ---------- */

  /* Takes the page's own badge <svg ...> string and tags it (class, data, role) so it is
     tappable. Size, margins and position stay exactly what the page already defined. */
  function mark(svg, u) {
    if (!svg || !has(u)) return svg || "";
    var official = isOfficial(u);
    var business = !official && isBusiness(u);
    var kind = official ? "official" : "blue";
    var cls = "es-vb " + (official ? "es-vb-official" : "es-vb-blue");
    var label = official ? "Official ES TEAMS TV account" : "Verified account";
    if (business) { kind = "business"; cls = "es-vb es-vb-official"; label = "Business verified account"; }
    var attrs = ' data-es-vb="' + kind + '" data-es-un="' + esc(uname(u)) + '" role="button" aria-label="' + label + '"';
    var out = String(svg);
    if (/<svg[^>]*\sclass="/.test(out)) out = out.replace(/(<svg[^>]*\s)class="/, '$1class="' + cls + " ");
    else out = out.replace("<svg", '<svg class="' + cls + '"');
    out = out.replace(/\saria-label="[^"]*"/, ""); // replaced by the more specific label above
    return out.replace("<svg", "<svg" + attrs);
  }

  function html(u, size) {
    if (!has(u)) return "";
    var px = size || 16;
    var base = '<svg class="es-vb-base" viewBox="0 0 24 24" width="' + px + '" height="' + px + '">' + BLUE_SVG_PATHS + "</svg>";
    return mark(base, u);
  }

  /* ---------- styles + shared gradient (injected once) ---------- */

  function injectStyle() {
    if (document.getElementById("esvb-style")) return;
    var st = document.createElement("style");
    st.id = "esvb-style";
    st.textContent = [
      "svg.es-vb{cursor:pointer;-webkit-tap-highlight-color:transparent;outline:0!important;box-shadow:none!important;background:none!important;border:0!important}",
      "svg.es-vb:focus,svg.es-vb:focus-visible,svg.es-vb:active{outline:0!important}",
      "svg.es-vb-base{display:inline-flex;vertical-align:middle;margin-left:4px;flex-shrink:0}",
      "svg.es-vb-official{filter:drop-shadow(0 1px 2px rgba(15,23,42,.28)) drop-shadow(0 0 2px rgba(226,232,240,.28))}",
      "svg.es-vb-official>path:first-child{fill:url(#esvbPlatinumGrad)}",
      ".esvb-back{position:absolute;left:10px;top:10px;width:34px;height:34px;border:0;border-radius:50%;background:rgba(255,255,255,.1);color:inherit;display:flex;align-items:center;justify-content:center;cursor:pointer}",
      ".esvb-back svg{width:20px;height:20px}",
      "button.esvb-more{font:inherit;border:0;cursor:pointer}",
      "svg.es-vb-official>path:nth-child(2){stroke:#000000;filter:drop-shadow(0 1px 1px rgba(255,255,255,.32))}",
      "#esvbDefs{position:absolute;width:0;height:0;overflow:hidden;pointer-events:none}",

      ".esvb-ov{position:fixed;inset:0;z-index:2147483646;display:none;align-items:flex-end;justify-content:center;padding:0;",
      "background:rgba(10,10,15,.55);-webkit-backdrop-filter:blur(10px) saturate(130%);backdrop-filter:blur(10px) saturate(130%);opacity:0;transition:opacity .28s ease}",
      ".esvb-ov.esvb-on{display:flex}",
      ".esvb-ov.esvb-in{opacity:1}",
      ".esvb-sheet{position:relative;width:100%;max-width:460px;border-radius:22px 22px 0 0;overflow:hidden;isolation:isolate;touch-action:none;",
      "padding:12px 24px calc(26px + env(safe-area-inset-bottom,0px));text-align:center;color:var(--text,#F3F3FA);",
      "font-family:var(--font-body,'Inter',-apple-system,sans-serif);",
      "background:linear-gradient(155deg,rgba(255,255,255,.1),rgba(255,255,255,.02) 40%,rgba(255,255,255,.04) 100%),rgba(255,255,255,.045);",
      "-webkit-backdrop-filter:blur(28px) saturate(170%);backdrop-filter:blur(28px) saturate(170%);",
      "border:1px solid rgba(255,255,255,.16);border-bottom:0;box-shadow:0 -16px 50px rgba(0,0,0,.4),inset 0 1px 0 rgba(255,255,255,.14);",
      "transform:translateY(105%);transition:transform .5s cubic-bezier(.34,1.3,.64,1)}",
      ".esvb-ov.esvb-in .esvb-sheet{transform:translateY(0)}",
      ".esvb-ov.esvb-drag .esvb-sheet{transition:none}",
      ".esvb-ov.esvb-out .esvb-sheet{transform:translateY(105%);transition:transform .26s cubic-bezier(.4,0,1,1)}",
      ".esvb-ov.esvb-out{opacity:0}",
      ".esvb-sheet::before{content:'';position:absolute;inset:0;z-index:-1;pointer-events:none;opacity:.55;",
      "background:radial-gradient(120% 70% at 50% -10%,var(--esvb-glow,rgba(0,224,255,.28)),transparent 62%)}",
      ".esvb-sheet.esvb-off{--esvb-glow:rgba(203,213,225,.34)}",
      ".esvb-grab{display:block;width:38px;height:5px;border-radius:3px;margin:0 auto 16px;background:rgba(255,255,255,.28)}",
      ".esvb-x{position:absolute;top:12px;right:14px;width:30px;height:30px;border-radius:50%;border:1px solid rgba(255,255,255,.14);",
      "background:rgba(255,255,255,.07);color:inherit;font-size:1.15rem;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center}",
      ".esvb-x:active{transform:scale(.9)}",
      ".esvb-icon{width:64px;height:64px;margin:4px auto 14px;display:flex;align-items:center;justify-content:center;border-radius:50%;",
      "background:radial-gradient(circle at 30% 25%,rgba(255,255,255,.18),rgba(255,255,255,.03) 70%);border:1px solid rgba(255,255,255,.16);",
      "box-shadow:0 8px 26px var(--esvb-glow,rgba(0,224,255,.28)),inset 0 1px 0 rgba(255,255,255,.2)}",
      ".esvb-icon svg{width:36px;height:36px;cursor:default;pointer-events:none}",
      ".esvb-msg{font-size:1.02rem;line-height:1.55;font-weight:500;margin:0 auto;max-width:330px;white-space:normal;overflow-wrap:anywhere}",
      ".esvb-line2{display:block;margin-top:2px;white-space:nowrap}",
      ".esvb-link{color:var(--accent,#00E0FF);font-weight:700;text-decoration:none;border-bottom:1.5px solid currentColor;padding-bottom:1px;cursor:pointer}",
      ".esvb-sheet.esvb-off .esvb-link{color:#E2E8F0}",
      ".esvb-link:active{opacity:.7}",
      ".esvb-more{display:inline-block;margin-top:16px;font-size:.95rem;font-weight:700;color:var(--accent,#00E0FF);text-decoration:none;cursor:pointer}",
      ".esvb-more:active{opacity:.7}",
      ":root[data-theme='light'] .esvb-ov{background:rgba(245,246,250,.5)}",
      ":root[data-theme='light'] .esvb-sheet{background:linear-gradient(155deg,rgba(255,255,255,.5),rgba(255,255,255,.16) 40%,rgba(255,255,255,.24) 100%);",
      "border-color:rgba(255,255,255,.55);color:#14141C;box-shadow:0 -16px 50px rgba(20,20,28,.14),inset 0 1px 0 rgba(255,255,255,.6)}",
      ":root[data-theme='light'] .esvb-grab{background:rgba(20,20,28,.25)}",
      ":root[data-theme='light'] .esvb-x{background:rgba(20,20,28,.06);border-color:rgba(20,20,28,.12)}",
      ":root[data-theme='light'] .esvb-sheet.esvb-off .esvb-link{color:#475569}",
      "@media(min-width:720px){.esvb-ov{align-items:center;padding:20px}.esvb-sheet{border-radius:22px;border-bottom:1px solid rgba(255,255,255,.16);padding-bottom:28px}",
      ".esvb-ov .esvb-sheet{transform:translateY(40px) scale(.96);opacity:0;transition:transform .45s cubic-bezier(.34,1.3,.64,1),opacity .25s ease}",
      ".esvb-ov.esvb-in .esvb-sheet{transform:none;opacity:1}.esvb-ov.esvb-out .esvb-sheet{transform:translateY(24px) scale(.97);opacity:0}}",
      "@media(prefers-reduced-motion:reduce){.esvb-ov,.esvb-sheet,svg.es-vb{transition:none!important}}"
    ].join("");
    (document.head || document.documentElement).appendChild(st);
  }

  function injectDefs() {
    if (document.getElementById("esvbDefs") || !document.body) return;
    var holder = document.createElement("div");
    holder.id = "esvbDefs";
    holder.setAttribute("aria-hidden", "true");
    holder.innerHTML =
      '<svg width="0" height="0" focusable="false"><defs><linearGradient id="esvbPlatinumGrad" x1="3" y1="2" x2="21" y2="22" gradientUnits="userSpaceOnUse">' +
      '<stop offset="0" stop-color="#1F2937"/><stop offset=".18" stop-color="#CBD5E1"/><stop offset=".42" stop-color="#6B7280"/><stop offset=".58" stop-color="#E5E7EB"/><stop offset=".82" stop-color="#64748B"/><stop offset="1" stop-color="#111827"/></linearGradient></defs></svg>';
    document.body.appendChild(holder);
  }

  /* ---------- bottom sheet ---------- */

  var sheetEl = null, lastFocus = null, closing = false, prevOverflow = "";

  function externalLink(href, text) {
    var a = document.createElement("a");
    a.className = "esvb-link";
    a.href = href;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.textContent = text;
    return a;
  }

  function line2(link) {
    var s = document.createElement("span");
    s.className = "esvb-line2";
    s.appendChild(link);
    s.appendChild(document.createTextNode("."));
    return s;
  }

  function safeSite(raw) {
    try {
      var url = new URL(String(raw || ""));
      return url.protocol === "https:" || url.protocol === "http:" ? url : null;
    } catch (e) { return null; }
  }

  function businessSheet(ov, website, second) {
    var sheet = document.createElement("div");
    sheet.className = "esvb-sheet esvb-off";
    var grab = document.createElement("span");
    grab.className = "esvb-grab";
    var x = document.createElement("button");
    x.type = "button";
    x.className = "esvb-x";
    x.setAttribute("aria-label", "Close");
    x.textContent = "\u00d7";
    x.addEventListener("click", close);
    var icon = document.createElement("div");
    icon.className = "esvb-icon";
    icon.innerHTML = '<svg viewBox="0 0 24 24" class="es-vb-official" aria-hidden="true">' + BLUE_SVG_PATHS + "</svg>";
    var msg = document.createElement("p");
    msg.className = "esvb-msg";
    sheet.appendChild(grab);
    sheet.appendChild(x);
    sheet.appendChild(icon);
    if (second) {
      var backBtn = document.createElement("button");
      backBtn.type = "button";
      backBtn.className = "esvb-back";
      backBtn.setAttribute("aria-label", "Back");
      backBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>';
      backBtn.addEventListener("click", function () { swapSheet(ov, businessSheet(ov, website, false)); });
      sheet.appendChild(backBtn);
      msg.appendChild(document.createTextNode("This account is officially verified by"));
      msg.appendChild(line2(externalLink(SITE_URL, "ES TEAMS TV")));
      sheet.appendChild(msg);
    } else {
      var site = safeSite(website);
      msg.appendChild(document.createTextNode("This account is an official account of"));
      msg.appendChild(line2(site ? externalLink(site.toString(), site.hostname.replace(/^www\./, "")) : document.createTextNode("its verified website")));
      sheet.appendChild(msg);
      var more = document.createElement("button");
      more.type = "button";
      more.className = "esvb-more";
      more.textContent = "Learn More";
      more.addEventListener("click", function () { swapSheet(ov, businessSheet(ov, website, true)); });
      sheet.appendChild(more);
    }
    wireDrag(ov, sheet);
    return sheet;
  }

  function swapSheet(ov, next) {
    var old = ov.querySelector(".esvb-sheet");
    if (old) ov.replaceChild(next, old); else ov.appendChild(next);
    next.classList.add("esvb-on", "esvb-in");
    var btn = next.querySelector(".esvb-x");
    if (btn) try { btn.focus({ preventScroll: true }); } catch (e) {}
  }

  function build(kind, ctx) {
    var official = kind === "official" || kind === true;
    var ov = document.createElement("div");
    ov.className = "esvb-ov";
    ov.setAttribute("role", "dialog");
    ov.setAttribute("aria-modal", "true");
    ov.setAttribute("aria-label", official ? "Official ES TEAMS TV account" : kind === "business" ? "Business verified account" : "Verified account");
    if (kind === "business") {
      ov.appendChild(businessSheet(ov, ctx && ctx.website, false));
      ov.addEventListener("click", function (e) { if (e.target === ov) close(); });
      return ov;
    }

    var sheet = document.createElement("div");
    sheet.className = "esvb-sheet" + (official ? " esvb-off" : "");

    var grab = document.createElement("span");
    grab.className = "esvb-grab";
    var x = document.createElement("button");
    x.type = "button";
    x.className = "esvb-x";
    x.setAttribute("aria-label", "Close");
    x.textContent = "\u00d7";
    x.addEventListener("click", close);

    var icon = document.createElement("div");
    icon.className = "esvb-icon";
    icon.innerHTML =
      '<svg viewBox="0 0 24 24" class="' + (official ? "es-vb-official" : "") + '" aria-hidden="true">' + BLUE_SVG_PATHS + "</svg>";

    var msg = document.createElement("p");
    msg.className = "esvb-msg";
    if (official) {
      msg.appendChild(document.createTextNode("This is an official account of"));
      msg.appendChild(line2(externalLink(CHANNEL_URL, "ES TEAMS TV")));
    } else {
      msg.appendChild(document.createTextNode("This account is officially verified by"));
      msg.appendChild(line2(externalLink(SITE_URL, "ES TEAMS TV")));
    }

    sheet.appendChild(grab);
    sheet.appendChild(x);
    sheet.appendChild(icon);
    sheet.appendChild(msg);

    if (!official) {
      var more = document.createElement("a");
      more.className = "esvb-more";
      more.href = LEARN_MORE_URL;
      more.textContent = "Learn More";
      sheet.appendChild(more);
    }
    ov.appendChild(sheet);

    ov.addEventListener("click", function (e) { if (e.target === ov) close(); });
    wireDrag(ov, sheet);
    return ov;
  }

  function wireDrag(ov, sheet) {
    var startY = 0, dy = 0, t0 = 0, active = false;
    sheet.addEventListener("pointerdown", function (e) {
      if (e.target.closest("a,button")) return;
      active = true; startY = e.clientY; dy = 0; t0 = Date.now();
      ov.classList.add("esvb-drag");
      try { sheet.setPointerCapture(e.pointerId); } catch (err) {}
    });
    sheet.addEventListener("pointermove", function (e) {
      if (!active) return;
      dy = Math.max(0, e.clientY - startY);
      sheet.style.transform = "translateY(" + dy + "px)";
    });
    function end() {
      if (!active) return;
      active = false;
      ov.classList.remove("esvb-drag");
      var fast = dy / Math.max(1, Date.now() - t0) > 0.6;
      sheet.style.transform = "";
      if (dy > 90 || (fast && dy > 30)) close();
    }
    sheet.addEventListener("pointerup", end);
    sheet.addEventListener("pointercancel", end);
  }

  function open(u) {
    if (!has(u)) return;
    if (isOfficial(u)) return openKind("official");
    if (isBusiness(u)) return openKind("business", { website: bizEntry(u).w });
    openKind("blue");
  }

  function openKind(official, ctx) {
    injectStyle();
    injectDefs();
    if (sheetEl) finish();
    closing = false;
    lastFocus = document.activeElement;
    sheetEl = build(official, ctx);
    document.body.appendChild(sheetEl);
    prevOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    sheetEl.classList.add("esvb-on");
    void sheetEl.offsetWidth; // start the transition from the closed position
    sheetEl.classList.add("esvb-in");
    var btn = sheetEl.querySelector(".esvb-x");
    if (btn) try { btn.focus({ preventScroll: true }); } catch (e) {}
  }

  function finish() {
    if (!sheetEl) return;
    if (sheetEl.parentNode) sheetEl.parentNode.removeChild(sheetEl);
    sheetEl = null;
    closing = false;
    document.documentElement.style.overflow = prevOverflow;
    if (lastFocus && lastFocus.focus) try { lastFocus.focus({ preventScroll: true }); } catch (e) {}
    lastFocus = null;
  }

  function close() {
    if (!sheetEl || closing) return;
    closing = true;
    var el = sheetEl;
    el.classList.add("esvb-out");
    var done = false;
    function go() { if (done) return; done = true; if (sheetEl === el) finish(); }
    el.addEventListener("transitionend", function (e) { if (e.target === el.firstChild || e.target === el) go(); });
    setTimeout(go, 340);
  }

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && sheetEl) { e.preventDefault(); close(); }
  });

  /* ---------- tap handling (one delegated listener for the whole site) ---------- */

  /* Only the badge itself should open verification details; nearby controls must remain independent. */
  function badgeNear(e) {
    var node = e.target && e.target.closest ? e.target : null;
    if (!node) return null;
    var direct = node.closest("[data-es-vb]");
    if (direct) return direct;
    var plain = node.closest('svg[aria-label="Verified"]');
    if (plain) { plain.setAttribute("data-es-vb", "blue"); return plain; }
    return null;
  }

  function openFromBadge(el) {
    var kind = el.getAttribute("data-es-vb");
    if (kind === "business") {
      var entry = BIZ[el.getAttribute("data-es-un")];
      return openKind("business", { website: entry && entry.w });
    }
    openKind(kind === "official" ? "official" : "blue");
  }

  document.addEventListener("click", function (e) {
    if (e.target && e.target.closest && e.target.closest(".esvb-ov")) return;
    var el = badgeNear(e);
    if (!el) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.stopImmediatePropagation) e.stopImmediatePropagation();
    openFromBadge(el);
  }, true);

  document.addEventListener("keydown", function (e) {
    if ((e.key === "Enter" || e.key === " ") && e.target && e.target.getAttribute && e.target.getAttribute("data-es-vb")) {
      e.preventDefault();
      e.stopPropagation();
      openFromBadge(e.target);
    }
  }, true);

  function boot() { injectStyle(); injectDefs(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();

  window.EsBadges = { has: has, isOfficial: isOfficial, isBusiness: isBusiness, mark: mark, html: html, open: open, close: close, OFFICIAL_USERNAMES: ["admin", "es0"] };
})();
