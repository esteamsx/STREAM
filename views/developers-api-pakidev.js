import { PAKIDEV_EXTRA_ENDPOINTS } from "../services/pakidev-extra-endpoints.js";

const BASE = "https://esteamstv.devs.surf";
const ICON = {
  download: '<path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><path d="M7 10l5 5 5-5M12 15V3"/>',
  lookup: '<circle cx="11" cy="11" r="7"/><path d="m16 16 5 5M8 11h6"/>',
  tools: '<path d="M14 6 8 12l4 4 6-6M5 19l3-3M14 4l6 6M4 5l4 4"/>',
  sport: '<circle cx="12" cy="12" r="9"/><path d="m8 5 2 3-2 3-3 1M16 5l-2 3 2 3 3 1M8 19l2-4h4l2 4M10 8h4"/>',
  book: '<path d="M4 19.5A2.5 2.5 0 016.5 17H20M6.5 2H20v20H6.5A2.5 2.5 0 014 19.5v-15A2.5 2.5 0 016.5 2z"/>',
  music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-1a8 8 0 0116 0v1"/>',
};

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
}

function iconFor(spec) {
  if (/Sports/.test(spec.category)) return ICON.sport;
  if (/Books/.test(spec.category)) return ICON.book;
  if (/Music/.test(spec.category)) return ICON.music;
  if (/Downloader|Resolver/.test(spec.title)) return ICON.download;
  if (/Social Profiles/.test(spec.category)) return ICON.user;
  if (/Search|Lookup|Security|Developer|Gaming/.test(spec.category)) return ICON.lookup;
  return ICON.tools;
}

function querySuffix(spec) {
  if (spec.tryit?.param === "url") return "?url=";
  if (spec.knownParams?.length) return `?${spec.knownParams.map((field) => `${field}=`).join("&")}`;
  return spec.tryit?.param === "country" ? "?country=" : "?{provider query fields}";
}

export const PAKIDEV_FEATURES = PAKIDEV_EXTRA_ENDPOINTS.map((spec) => ({
  key: `pakidev-${spec.key}`,
  title: spec.title,
  desc: spec.description,
  icon: iconFor(spec),
  category: spec.category,
  endpoint: `GET /api/v1/dev/pakidev/${spec.key}${querySuffix(spec)}`,
  live: true,
  example: `GET /api/v1/dev/pakidev/${spec.key}${querySuffix(spec)}`,
}));

export const PAKIDEV_TRYIT = Object.fromEntries(PAKIDEV_EXTRA_ENDPOINTS.map((spec) => {
  const input = spec.tryit || { param: "params", label: "Provider query fields (JSON)", placeholder: '{"<field>":"<value>"}' };
  const jsonParams = input.param === "params";
  return [`pakidev-${spec.key}`, {
    title: `Try it - ${spec.title}`,
    method: "GET",
    path: `/api/v1/dev/pakidev/${spec.key}`,
    param: input.param,
    label: input.label || "Provider query fields (JSON)",
    placeholder: input.placeholder || "{}",
    optional: !!input.optional,
    jsonParams,
    isImage: !!input.isBinary,
  }];
}));

export const PAKIDEV_DOCS_HTML = `
    <h2 class="doc-h2">PakiDev API catalog</h2>
    <p class="doc-p">${PAKIDEV_EXTRA_ENDPOINTS.length} additional PakiDev endpoints are available under <code>/api/v1/dev/pakidev/{endpoint}</code>. They use your existing ES TEAMS TV Developer API key and site rate limits. The PakiDev credential remains server-side; results are not cached.</p>
    <p class="doc-p">The public catalog does not publish full input schemas for every endpoint. Where fields are not listed below by the PakiDev card, pass the exact query fields described by the current PakiDev documentation. Unknown parameter names are intentionally not guessed. JSON inputs in Try it are converted into ordinary query parameters.</p>
    <p class="doc-p"><strong>Scope:</strong> IPTV/live TV, WhatsApp channel-react, duplicate site capabilities, unrestricted HTTP proxying, and inbox-token retrieval are not included. Media URLs must be public HTTP(S) URLs and all returned binary media is size-limited.</p>
${PAKIDEV_EXTRA_ENDPOINTS.map((spec) => {
  const route = `/api/v1/dev/pakidev/${spec.key}`;
  const fields = spec.knownParams?.length ? ` Documented fields: <code>${spec.knownParams.map(escapeHtml).join(", ")}</code>.` : " Follow the current PakiDev endpoint card for its query field names; the card does not specify them all.";
  const exampleQuery = spec.tryit?.param === "url" ? "?url=https%3A%2F%2Fexample.com%2F" : spec.knownParams?.length ? `?${spec.knownParams.map((name) => `${encodeURIComponent(name)}=`).join("&")}` : "";
  return `    <h3 class="doc-h2">${escapeHtml(spec.title)}</h3>
    <p class="doc-p"><span class="badge badge-get">GET</span> <code>${route}</code></p>
    <p class="doc-p">${escapeHtml(spec.description)}${fields}</p>
    <pre>curl -H "x-api-key: estv_your_key_here" \\\n  "${BASE}${route}${exampleQuery}"</pre>
`;
}).join("")}`;
