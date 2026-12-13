(function () {
  "use strict";
  if (window.EsAccessGuard) return;

  // The server already shows the "VPN Detected" page on a full page load. This covers the cases it cannot:
  // a VPN switched on while the site is open, a page restored from the back/forward cache, and
  // in-page (SPA style) requests. It shows the same restriction once, never reloads on its own,
  // and never redirects, so it cannot loop.
  var CHECK_URL = "/api/security/access-check";
  var overlay = null;
  var lastCheck = 0;
  var checking = false;

  function css() {
    if (document.getElementById("esAccessCss")) return;
    var st = document.createElement("style");
    st.id = "esAccessCss";
    st.textContent = [
      ".es-ag-ov{position:fixed;inset:0;z-index:2147483100;display:flex;align-items:center;justify-content:center;padding:24px;text-align:center;overflow:auto;background:rgba(10,10,15,.94);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);font-family:var(--font-body,Inter,-apple-system,system-ui,sans-serif);color:#F3F3FA}",
      ".es-ag-box{max-width:380px;display:flex;flex-direction:column;align-items:center}",
      ".es-ag-icon{position:relative;width:84px;height:84px;border-radius:50%;margin:10px 0 30px;display:flex;align-items:center;justify-content:center;color:#FFB020;background:rgba(255,176,32,.1);border:1px solid rgba(255,176,32,.35);box-shadow:0 0 28px rgba(255,176,32,.28);animation:esAgPulse 2s ease-in-out infinite}",
      ".es-ag-icon::before,.es-ag-icon::after{content:\"\";position:absolute;inset:-1px;border-radius:50%;border:2px solid rgba(255,176,32,.55);animation:esAgRipple 2.4s ease-out infinite}",
      ".es-ag-icon::after{animation-delay:1.2s}",
      ".es-ag-icon svg{width:42px;height:42px}",
      "@keyframes esAgPulse{0%,100%{transform:scale(1)}50%{transform:scale(1.06)}}",
      "@keyframes esAgRipple{0%{transform:scale(1);opacity:.8}100%{transform:scale(1.9);opacity:0}}",
      ".es-ag-title{font-family:var(--font-display,'Space Grotesk',Inter,sans-serif);font-size:1.25rem;font-weight:700;margin-bottom:10px}",
      ".es-ag-text{font-size:.88rem;line-height:1.6;color:rgba(255,255,255,.58)}",
      ".es-ag-steps{margin:20px 0 0;padding:0;list-style:none;text-align:left;width:100%;counter-reset:ag}",
      ".es-ag-steps li{counter-increment:ag;position:relative;padding:0 0 0 30px;margin:0 0 10px;font-size:.82rem;line-height:1.5;color:rgba(255,255,255,.58)}",
      ".es-ag-steps li::before{content:counter(ag);position:absolute;left:0;top:1px;width:20px;height:20px;border-radius:50%;background:rgba(255,176,32,.12);border:1px solid rgba(255,176,32,.35);color:#FFB020;font-size:.68rem;font-weight:700;display:flex;align-items:center;justify-content:center}",
      ".es-ag-btn{margin-top:24px;padding:11px 26px;border:0;border-radius:12px;font-weight:700;font-size:.85rem;font-family:inherit;cursor:pointer;color:#04141a;background:linear-gradient(135deg,#00E0FF,#7c5cff)}",
      ".es-ag-btn[disabled]{opacity:.6;cursor:default}",
      ".es-ag-btn.es-ag-contact{margin-top:6px;color:#F3F3FA;background:transparent;border:1px solid rgba(255,255,255,.22)}"
    ].join("\n");
    document.head.appendChild(st);
  }

  function openSupport() {
    if (window.EsVisitorSupport) return window.EsVisitorSupport.open("vpn");
    var sc = document.createElement("script");
    sc.src = "/visitor-support.js";
    sc.onload = function () { if (window.EsVisitorSupport) window.EsVisitorSupport.open("vpn"); };
    document.head.appendChild(sc);
  }

  function retry(btn) {
    btn.disabled = true;
    fetch(CHECK_URL, { credentials: "same-origin", cache: "no-store", headers: { Accept: "application/json" } })
      .then(function (r) {
        if (r.ok) { location.reload(); return; }
        btn.disabled = false;
      })
      .catch(function () { btn.disabled = false; });
  }

  function show() {
    if (overlay && overlay.isConnected) return;
    css();
    if (!overlay) {
      overlay = document.createElement("div");
      overlay.className = "es-ag-ov";
      overlay.setAttribute("role", "alertdialog");
      overlay.innerHTML =
        '<div class="es-ag-box">' +
          '<div class="es-ag-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M10.3 3.9L2.4 17.5A2 2 0 004.1 20.5h15.8a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z"/><path d="M12 9.5v4.2M12 17h.01"/></svg></div>' +
          '<div class="es-ag-title">VPN Detected</div>' +
          '<div class="es-ag-text">To use this site turn off your VPN</div>' +
          '<button type="button" class="es-ag-btn es-ag-retry">Try again</button>' +
          '<ol class="es-ag-steps">' +
            '<li>Turn off any VPN, proxy or private DNS, then tap <b>Try again</b>.</li>' +
            '<li>Clear your browser cache and cookies, close the tab and open the site again.</li>' +
            '<li>Still seeing this? We may have flagged your network by mistake, so contact support and we will sort it out.</li>' +
          '</ol>' +
          '<button type="button" class="es-ag-btn es-ag-contact">Contact Support</button>' +
        '</div>';
      var retryBtn = overlay.querySelector(".es-ag-retry");
      retryBtn.addEventListener("click", function () { retry(retryBtn); });
      overlay.querySelector(".es-ag-contact").addEventListener("click", openSupport);
    }
    document.documentElement.appendChild(overlay);
  }

  function isVpnResponse(response) {
    return !!response && response.status === 403 && response.headers && /json/i.test(response.headers.get("content-type") || "");
  }

  // Look at every same-site request the page makes. A 403 with the VPN code means the network changed
  // after the page loaded, so show the restriction instead of leaving the page half working.
  var nativeFetch = window.fetch;
  if (typeof nativeFetch === "function") {
    window.fetch = function () {
      var promise = nativeFetch.apply(this, arguments);
      promise.then(function (response) {
        if (!isVpnResponse(response)) return;
        response.clone().json().then(function (data) {
          if (data && data.code === "vpn/detected") show();
        }).catch(function () {});
      }, function () {});
      return promise;
    };
  }

  function recheck(force) {
    var t = Date.now();
    if (checking || (!force && t - lastCheck < 30000)) return;
    checking = true;
    lastCheck = t;
    nativeFetch.call(window, CHECK_URL, { credentials: "same-origin", cache: "no-store", headers: { Accept: "application/json" } })
      .then(function (r) {
        if (r.status !== 403) return;
        return r.json().then(function (data) { if (data && data.code === "vpn/detected") show(); });
      })
      .catch(function () {})
      .then(function () { checking = false; });
  }

  // Back/forward cache restore, returning to the tab, coming back online and in-page navigation.
  window.addEventListener("pageshow", function (e) { if (e.persisted) recheck(true); });
  document.addEventListener("visibilitychange", function () { if (document.visibilityState === "visible") recheck(false); });
  window.addEventListener("online", function () { recheck(true); });
  window.addEventListener("popstate", function () { recheck(false); });
  window.addEventListener("hashchange", function () { recheck(false); });
  ["pushState", "replaceState"].forEach(function (name) {
    var original = history[name];
    if (typeof original !== "function") return;
    history[name] = function () {
      var result = original.apply(this, arguments);
      recheck(false);
      return result;
    };
  });

  window.EsAccessGuard = { check: recheck, show: show };
})();
