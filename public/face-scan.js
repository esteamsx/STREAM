import { requestMedia } from '/permission-gate.js';

const OVERLAY_ID = 'faceScanOverlay';
const CLIP_ID = 'faceScanClipPath';
const CAPTURE_TIMEOUT_MS = 60000;
const ENROLLMENT_TIMEOUT_MS = 180000;
const TURN_THRESHOLD = 0.16;
const CENTER_THRESHOLD = 0.09;
const NOD_THRESHOLD = 0.12;
const RESULT_HOLD_MS = 700;
const SUCCESS_HOLD_MS = 1650;   // long enough to watch the Face ID check animation finish
const DETECT_INPUT_SIZE = 160;
const DETECT_SCORE_THRESHOLD = 0.2;
const WORK_CANVAS_MAX = 480;
const MIN_FACE_RATIO = 0.12;
const CAMERA_SETTLE_MS = 420;
const DESCRIPTOR_LENGTH = 128;
const SLOW_FRAME_MS = 3000;
const DEFAULT_SAMPLES = 3;
const SOFT_DEADLINE_MS = 5000;
const NO_FACE_TIMEOUT_MS = 25000;
const MIN_NO_FACE_ATTEMPTS = 12;
const WATCHDOG_GRACE_MS = 6000;
const STARTUP_TIMEOUT_MS = 45000;
const MODEL_LOAD_TIMEOUT_MS = 150000;   // models/shaders warm up on slow devices; counted separately from camera start
const ERROR_BACKOFF_MS = 250;
const DETECT_FAILED = {};

const FACE_CLIP_PATH_D =
  'M 0.5 0.03 C 0.75 0.03 0.95 0.22 0.95 0.42 C 0.95 0.60 0.85 0.72 0.80 0.80 ' +
  'C 0.72 0.92 0.62 0.98 0.5 0.98 C 0.38 0.98 0.28 0.92 0.20 0.80 ' +
  'C 0.15 0.72 0.05 0.60 0.05 0.42 C 0.05 0.22 0.25 0.03 0.5 0.03 Z';

const FACE_BRACKETS = [
  { a: 'M5 17L5 13A8 8 0 0 1 13 5L17 5', b: 'M5 24L5 24A19 19 0 0 1 24 5L24 5' },
  { a: 'M31 5L35 5A8 8 0 0 1 43 13L43 17', b: 'M24 5L24 5A19 19 0 0 1 43 24L43 24' },
  { a: 'M43 31L43 35A8 8 0 0 1 35 43L31 43', b: 'M43 24L43 24A19 19 0 0 1 24 43L24 43' },
  { a: 'M17 43L13 43A8 8 0 0 1 5 35L5 31', b: 'M24 43L24 43A19 19 0 0 1 5 24L5 24' },
];
const FACE_GLYPH_PATHS =
  FACE_BRACKETS.map(function (c) {
    return '<path class="fs-bracket" d="' + c.a + '"><animate class="fs-morph" attributeName="d" begin="indefinite" dur="0.42s" fill="freeze" calcMode="spline" keyTimes="0;1" keySplines="0.4 0 0.2 1" from="' + c.a + '" to="' + c.b + '"/></path>';
  }).join('') +
  '<g class="fs-feat"><path d="M17 18V22"/><path d="M31 18V22"/><path d="M24 18V26Q24 28.5 21.5 28.5"/><path d="M17 33Q24 38.5 31 33"/></g>';
function fsResetMorph(root) {
  if (!root) return;
  root.querySelectorAll('path.fs-bracket').forEach(function (p) {
    var an = p.querySelector('animate.fs-morph');
    if (!an) return;
    var from = an.getAttribute('from');
    var clone = an.cloneNode(false);
    an.remove();
    p.setAttribute('d', from);
    p.appendChild(clone);
  });
}
// Face ID finish, used only after the face was accepted: the camera gives way to the dark circle, the brackets
// close into a ring and the orbit scans around it, then the ring settles and a dot draws into the checkmark.
const FACE_RING_MS = 1250;
function fsPlayFaceIdSuccess(el) {
  if (!el) return Promise.resolve();
  el.classList.remove('fs-live');
  el.classList.add('scanning');
  fsPlayMorph(el);
  return new Promise(function (resolve) {
    setTimeout(function () { if (el.isConnected) el.classList.add('success'); resolve(); }, FACE_RING_MS);
  });
}
function fsPlayMorph(root) {
  if (!root) return;
  root.querySelectorAll('animate.fs-morph').forEach(function (a) { try { a.beginElement(); } catch (e) { /* the CSS fade still plays */ } });
}

let modelsLoaded = false;
let modelsLoadingPromise = null;
let faceapiModule = null;
let warmupPromise = null;

async function loadModels() {
  if (modelsLoadingPromise) return modelsLoadingPromise;
  modelsLoadingPromise = (async () => {
    if (!faceapiModule) faceapiModule = await import('/vendor/face-api.esm.js');
    try {
      await faceapiModule.tf.setBackend('webgl');
      await faceapiModule.tf.ready();
    } catch (e) {}
    if (!modelsLoaded) {
      await Promise.all([
        faceapiModule.nets.tinyFaceDetector.loadFromUri('/vendor/face-api-models'),
        faceapiModule.nets.faceLandmark68Net.loadFromUri('/vendor/face-api-models'),
        faceapiModule.nets.faceRecognitionNet.loadFromUri('/vendor/face-api-models'),
      ]);
      modelsLoaded = true;
    }
    return faceapiModule;
  })();
  return modelsLoadingPromise;
}

function warmUpModels() {
  if (warmupPromise) return warmupPromise;
  warmupPromise = (async () => {
    const faceapi = await loadModels();
    try {
      const canvas = document.createElement('canvas');
      canvas.width = WORK_CANVAS_MAX;
      canvas.height = WORK_CANVAS_MAX;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      const options = new faceapi.TinyFaceDetectorOptions({
        inputSize: DETECT_INPUT_SIZE,
        scoreThreshold: DETECT_SCORE_THRESHOLD,
      });
      await faceapi.detectSingleFace(canvas, options).withFaceLandmarks().withFaceDescriptor();
    } catch (e) {}
    try {
      const warm = document.createElement('canvas');
      warm.width = 150;
      warm.height = 150;
      const wctx = warm.getContext('2d');
      wctx.fillStyle = '#9a9a9a';
      wctx.fillRect(0, 0, warm.width, warm.height);
      await faceapi.nets.faceLandmark68Net.detectLandmarks(warm);
      await faceapi.nets.faceRecognitionNet.computeFaceDescriptor(warm);
    } catch (e) {}
    return faceapi;
  })();
  return warmupPromise;
}

export function preloadFaceModels() {
  warmUpModels().catch(() => {});
}

const DIAG_KEY = 'esFaceDiag';

function diagEnabled() {
  try {
    const q = new URLSearchParams(window.location.search).get('facediag');
    if (q === '1') {
      window.localStorage.setItem(DIAG_KEY, '1');
      return true;
    }
    if (q === '0') {
      window.localStorage.removeItem(DIAG_KEY);
      return false;
    }
    return window.localStorage.getItem(DIAG_KEY) === '1';
  } catch (e) {
    return false;
  }
}

let lastSpoken = '';
function speak(text) {
  if (!window.speechSynthesis || !text || text === lastSpoken) return;
  lastSpoken = text;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.rate = 1.02;
    utter.volume = 0.9;
    window.speechSynthesis.speak(utter);
  } catch (e) {}
}

let audioCtx = null;
function getAudioCtx() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) audioCtx = new Ctx();
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

function playSuccessSound() {
  const ctx = getAudioCtx();
  if (!ctx) return;
  try {
    const t = ctx.currentTime + 0.8;
    [[2350, 0.13, 0.3], [4700, 0.03, 0.14]].forEach(([f, vol, len]) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(vol, t + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + len);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + len + 0.02);
    });
  } catch (e) {}
}

function playErrorSound() {
  const ctx = getAudioCtx();
  if (!ctx) return;
  try {
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1430, t);
    osc.frequency.linearRampToValueAtTime(1130, t + 0.04);
    osc.frequency.linearRampToValueAtTime(710, t + 0.11);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.16, t + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.22);
  } catch (e) {}
}

function ensureOverlayStyles() {
  if (document.getElementById('faceScanStyles')) return;
  const style = document.createElement('style');
  style.id = 'faceScanStyles';
  style.textContent = `
#${OVERLAY_ID}{position:fixed;inset:0;z-index:2000;background:rgba(5,5,8,.92);
  display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;padding:24px}
#${OVERLAY_ID}.fs-account-mode{background:rgba(5,5,8,.92)}
#${OVERLAY_ID}.fs-account-mode .fs-frame{width:min(320px,82vw);height:min(420px,96vw)}
#${OVERLAY_ID}.fs-enrollment-mode .fs-frame{width:min(320px,82vw);height:min(420px,96vw)}
#${OVERLAY_ID} .fs-enrollment-steps{display:flex;align-items:center;justify-content:center;gap:12px;margin:2px 0 0}
#${OVERLAY_ID} .fs-step{position:relative;width:34px;height:34px;border:1.5px solid rgba(255,255,255,.3);border-radius:50%;display:flex;align-items:center;justify-content:center;color:rgba(255,255,255,.7);font-size:.78rem;font-weight:700;transition:background .2s ease,border-color .2s ease,color .2s ease,transform .2s ease}
#${OVERLAY_ID} .fs-step:not(:last-child)::before{content:"";position:absolute;left:34px;width:12px;height:2px;background:rgba(255,255,255,.2);transition:background .2s ease}
#${OVERLAY_ID} .fs-step.fs-active{border-color:#00E0FF;color:#fff;box-shadow:0 0 14px rgba(0,224,255,.3);transform:scale(1.06)}
#${OVERLAY_ID} .fs-step.fs-complete{border-color:#6CF08A;background:rgba(108,240,138,.16);color:#6CF08A;box-shadow:0 0 14px rgba(108,240,138,.22)}
#${OVERLAY_ID} .fs-step.fs-complete:not(:last-child)::before{background:#6CF08A}
#${OVERLAY_ID} .fs-step-check{display:none;width:18px;height:18px;overflow:visible}
#${OVERLAY_ID} .fs-step-check-circle{fill:none;stroke:#6CF08A;stroke-width:2;opacity:.45}
#${OVERLAY_ID} .fs-step-check-path{fill:none;stroke:#6CF08A;stroke-width:2.8;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:24;stroke-dashoffset:24;transition:stroke-dashoffset .24s cubic-bezier(.65,0,.35,1)}
#${OVERLAY_ID} .fs-step.fs-complete .fs-step-number{display:none}
#${OVERLAY_ID} .fs-step.fs-complete .fs-step-check{display:block}
#${OVERLAY_ID} .fs-step.fs-complete .fs-step-check-path{stroke-dashoffset:0}
#${OVERLAY_ID} .fs-enrollment-mode .fs-status{max-width:310px}
#${OVERLAY_ID}.fs-top-mode{background:transparent;justify-content:flex-start;pointer-events:none;
  padding-top:max(28px,env(safe-area-inset-top));gap:10px}
#${OVERLAY_ID}.fs-top-mode .fs-abstract,#${OVERLAY_ID}.fs-top-mode .fs-status,#${OVERLAY_ID}.fs-top-mode .fs-cancel{
  pointer-events:auto}
#${OVERLAY_ID}.fs-top-mode .fs-abstract{width:112px;height:112px}
#${OVERLAY_ID}.fs-top-mode .fs-abstract-face{width:54px;height:54px}
#${OVERLAY_ID}.fs-top-mode .fs-abstract-cross{width:42px;height:42px}
#${OVERLAY_ID}.fs-top-mode .fs-status{background:rgba(20,20,28,.75);backdrop-filter:blur(12px);
  padding:6px 14px;border-radius:14px;font-size:.76rem}
#${OVERLAY_ID}.fs-top-mode .fs-cancel{padding:5px 16px;font-size:.72rem}
#${OVERLAY_ID} .fs-frame{position:relative;width:min(260px,72vw);height:min(340px,94vw);flex-shrink:0}
#${OVERLAY_ID} .fs-clip{position:absolute;inset:0;clip-path:url(#${CLIP_ID});overflow:hidden;background:#000}
#${OVERLAY_ID} .fs-clip video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transform:scaleX(-1)}
#${OVERLAY_ID} .fs-scanline{position:absolute;left:0;right:0;top:0;height:3px;
  background:linear-gradient(90deg,transparent,rgba(0,224,255,.9),transparent);
  box-shadow:0 0 12px 2px rgba(0,224,255,.6);will-change:transform;
  animation:fsScan 2.1s ease-in-out infinite}
@keyframes fsScan{
  0%{transform:translateY(10px)}
  50%{transform:translateY(310px)}
  100%{transform:translateY(10px)}
}
#${OVERLAY_ID} .fs-check{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;
  opacity:0;transform:scale(.5);transition:opacity .25s ease,transform .25s cubic-bezier(.34,1.56,.64,1);
  background:rgba(0,20,26,.55)}
#${OVERLAY_ID}.fs-success .fs-check{opacity:1;transform:scale(1)}
#${OVERLAY_ID}.fs-success .fs-scanline{display:none}
#${OVERLAY_ID} .fs-check svg{width:64px;height:64px}
#${OVERLAY_ID} .fs-check-path{stroke-dasharray:36;stroke-dashoffset:36;transition:stroke-dashoffset .35s ease .1s}
#${OVERLAY_ID}.fs-success .fs-check-path{stroke-dashoffset:0}
#${OVERLAY_ID} .fs-frame-outline{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;
  filter:drop-shadow(0 0 18px rgba(0,224,255,.45))}
#${OVERLAY_ID} .fs-frame-outline path{fill:none;stroke-width:.008}
#${OVERLAY_ID} .fs-frame-outline-bg{stroke:rgba(0,224,255,.25)}
#${OVERLAY_ID} .fs-frame-outline-progress{stroke:#00E0FF;transition:stroke-dashoffset .4s ease}
#${OVERLAY_ID}.fs-enrollment-mode .fs-frame-outline-bg{stroke:rgba(0,224,255,.62)}
#${OVERLAY_ID}.fs-success .fs-frame-outline-bg{stroke:rgba(0,224,255,.25)}
#${OVERLAY_ID}.fs-success .fs-frame-outline-progress{stroke:#00E0FF}

#${OVERLAY_ID} .fs-abstract{position:relative;width:120px;height:120px;flex-shrink:0;
  display:flex;align-items:center;justify-content:center;color:#00E0FF;border-radius:32%;overflow:hidden}
#${OVERLAY_ID} .fs-scan-video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:1;
  transform:scaleX(-1)}
#${OVERLAY_ID} .fs-abstract-backdrop{position:absolute;inset:0;background:rgba(10,10,16,.94);
  transition:opacity .25s ease}
#${OVERLAY_ID} .fs-abstract.fs-live .fs-abstract-backdrop{opacity:0}
#${OVERLAY_ID} .fs-abstract.fs-live .fs-abstract-ring{border-width:3px;border-color:rgba(0,224,255,.8);
  box-shadow:0 0 0 1px rgba(0,0,0,.35),0 10px 30px rgba(0,0,0,.45)}
#${OVERLAY_ID} .fs-abstract.fs-live .fs-abstract-face{opacity:0;transform:scale(.7)}
#${OVERLAY_ID} .fs-abstract.fs-live.success .fs-abstract-backdrop,
#${OVERLAY_ID} .fs-abstract.fs-live.failed .fs-abstract-backdrop{opacity:1}
#${OVERLAY_ID} .fs-abstract-ring{position:absolute;inset:0;border-radius:32%;border:2px solid rgba(0,224,255,.35);
  animation:fsPulse 1.6s ease-in-out infinite}
@keyframes fsPulse{
  0%,100%{transform:scale(1);opacity:.6}
  50%{transform:scale(1.08);opacity:1}
}
#${OVERLAY_ID} .fs-abstract-face{position:relative;width:64px;height:64px;transition:opacity .2s ease,transform .2s ease}
#${OVERLAY_ID} .fs-abstract-face .fs-eye{transform-box:fill-box;transform-origin:center;animation:fsBlink 2.4s ease-in-out infinite}
@keyframes fsBlink{
  0%,88%,100%{transform:scaleY(1)}
  92%{transform:scaleY(.1)}
}
#${OVERLAY_ID} .fs-abstract-cross{position:absolute;width:56px;height:56px;
  opacity:0;transform:scale(.5);transition:opacity .25s ease,transform .25s cubic-bezier(.34,1.56,.64,1)}
#${OVERLAY_ID} .fs-abstract-cross-path{
  stroke-dasharray:36;stroke-dashoffset:36;transition:stroke-dashoffset .3s ease .1s}
/* ---- iOS Face ID sequence (green): gray glyph, brackets close into a ring, a 3D orbit scans, the ring settles, a dot draws into the check ---- */
#${OVERLAY_ID} .fs-abstract:not(.fs-live){color:#8e9099}
#${OVERLAY_ID} .fs-abstract:not(.fs-live) .fs-abstract-ring{animation:none;border:1.5px solid rgba(108,240,138,.2);box-shadow:inset 0 0 18px rgba(108,240,138,.04)}
#${OVERLAY_ID} .fs-abstract-face .fs-feat{transform-box:fill-box;transform-origin:center;transition:opacity .25s ease,transform .3s cubic-bezier(.4,0,.2,1)}
#${OVERLAY_ID} .fs-abstract-face .fs-bracket{transition:stroke .25s ease,stroke-width .25s ease}
#${OVERLAY_ID} .fs-abstract-face{animation:fsGlyphIn .5s ease both}
@keyframes fsGlyphIn{0%{opacity:0;filter:blur(5px);transform:scale(.9)}100%{opacity:1;filter:blur(0);transform:scale(1)}}
#${OVERLAY_ID} .fs-abstract.scanning:not(.fs-live) .fs-abstract-face{color:#6CF08A;filter:drop-shadow(0 0 4px rgba(108,240,138,.7))}
#${OVERLAY_ID} .fs-abstract.scanning .fs-abstract-face .fs-feat{opacity:0;transform:scale(.4)}
#${OVERLAY_ID} .fs-abstract.scanning .fs-abstract-face .fs-bracket{stroke-width:3.2}
#${OVERLAY_ID} .fs-abstract.scanning .fs-abstract-face{animation:fsGlyphOut .45s ease .38s both}
@keyframes fsGlyphOut{0%{opacity:1}100%{opacity:0}}
#${OVERLAY_ID} .fs-orbit{position:absolute;width:54px;height:54px;perspective:230px;transform-style:preserve-3d;opacity:0;transition:opacity .3s ease;pointer-events:none}
#${OVERLAY_ID} .fs-abstract.scanning:not(.fs-live):not(.success):not(.failed) .fs-orbit{opacity:1;transition-delay:.4s}
#${OVERLAY_ID} .fs-orb{position:absolute;inset:0;border-radius:50%;border:2.6px solid #6CF08A;filter:blur(.7px) drop-shadow(0 0 5px rgba(108,240,138,.85));transform-style:preserve-3d}
#${OVERLAY_ID} .fs-orb.o1{animation:fsOrb1 1.7s linear infinite}
#${OVERLAY_ID} .fs-orb.o2{animation:fsOrb2 2.1s linear infinite;border-width:2.2px;opacity:.85}
#${OVERLAY_ID} .fs-orb.o3{animation:fsOrb3 2.6s linear infinite;border-width:1.8px;opacity:.7}
@keyframes fsOrb1{from{transform:rotateY(0) rotateZ(18deg)}to{transform:rotateY(360deg) rotateZ(18deg)}}
@keyframes fsOrb2{from{transform:rotateX(0) rotateZ(-30deg)}to{transform:rotateX(360deg) rotateZ(-30deg)}}
@keyframes fsOrb3{from{transform:rotate3d(1,1,0,0deg)}to{transform:rotate3d(1,1,0,360deg)}}
#${OVERLAY_ID} .fs-okmark{position:absolute;width:54px;height:54px;opacity:0;pointer-events:none}
#${OVERLAY_ID} .fs-ok-circle{fill:none;stroke:#7CF59A;stroke-width:2.9;stroke-linecap:round;filter:drop-shadow(0 0 3px rgba(108,240,138,.55))}
#${OVERLAY_ID} .fs-ok-check{fill:none;stroke:#7CF59A;stroke-width:3;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:27;stroke-dashoffset:27;opacity:0}
#${OVERLAY_ID} .fs-ok-dot{fill:#7CF59A;opacity:0;transform-box:fill-box;transform-origin:center;transform:scale(.2)}
#${OVERLAY_ID} .fs-abstract.success .fs-abstract-face{animation:none;opacity:0;transition:opacity .15s ease}
#${OVERLAY_ID} .fs-abstract.success .fs-orbit{opacity:0;transition:opacity .22s ease}
#${OVERLAY_ID} .fs-abstract.success .fs-okmark{opacity:1;animation:fsOkIn .38s cubic-bezier(.3,1.3,.5,1) .12s both}
@keyframes fsOkIn{0%{opacity:0;transform:scale(.8);filter:blur(3px)}100%{opacity:1;transform:scale(1);filter:blur(0)}}
#${OVERLAY_ID} .fs-abstract.success .fs-ok-dot{animation:fsOkDot .5s ease .42s both}
@keyframes fsOkDot{0%{opacity:0;transform:scale(.2)}35%{opacity:1;transform:scale(1)}100%{opacity:1;transform:scale(1)}}
#${OVERLAY_ID} .fs-abstract.success .fs-ok-check{opacity:1;stroke-dashoffset:0;transition:stroke-dashoffset .42s cubic-bezier(.65,0,.35,1) .62s}
#${OVERLAY_ID} .fs-abstract.success .fs-abstract-ring{border-color:rgba(108,240,138,.28)}
#${OVERLAY_ID} .fs-abstract.fs-live.success .fs-okmark{z-index:2}
#${OVERLAY_ID} .fs-abstract.fs-live .fs-orbit{display:none}
#${OVERLAY_ID} .fs-abstract.success .fs-abstract-ring{animation:none;border-color:rgba(108,240,138,.3)}
#${OVERLAY_ID} .fs-abstract.failed .fs-abstract-face,#${OVERLAY_ID} .fs-abstract.fs-live.failed .fs-abstract-face{opacity:1;transform:none;color:#8e9099;filter:none;animation:fsShake .45s ease both}
#${OVERLAY_ID} .fs-abstract.failed .fs-abstract-face .fs-feat{opacity:1;transform:none}
#${OVERLAY_ID} .fs-abstract.failed .fs-orbit{opacity:0}
#${OVERLAY_ID} .fs-abstract.failed .fs-abstract-cross{display:none}
@keyframes fsShake{0%,100%{transform:translateX(0)}18%{transform:translateX(-6px)}36%{transform:translateX(5px)}54%{transform:translateX(-4px)}72%{transform:translateX(3px)}}

#${OVERLAY_ID} .fs-status{color:#F3F3FA;font-family:system-ui,-apple-system,sans-serif;font-size:.85rem;
  font-weight:600;text-align:center;max-width:280px;min-height:1.2em}
#${OVERLAY_ID} .fs-cancel{background:transparent;border:1px solid rgba(255,255,255,.2);
  color:rgba(255,255,255,.7);padding:8px 20px;border-radius:20px;font-size:.78rem;
  font-weight:600;cursor:pointer;font-family:inherit}
html.face-scan-active body > *:not(#${OVERLAY_ID}),
html.face-scan-active body > *:not(#${OVERLAY_ID}) *{animation-play-state:paused!important;transition:none!important}
`;
  document.head.appendChild(style);
}

function avgPoint(points) {
  const sum = points.reduce((a, p) => ({ x: a.x + p.x, y: a.y + p.y }), { x: 0, y: 0 });
  return { x: sum.x / points.length, y: sum.y / points.length };
}

function headTurnRatio(landmarks) {
  const leftEye = avgPoint(landmarks.getLeftEye());
  const rightEye = avgPoint(landmarks.getRightEye());
  const nose = avgPoint(landmarks.getNose());
  const eyeMidX = (leftEye.x + rightEye.x) / 2;
  const eyeDist = Math.hypot(rightEye.x - leftEye.x, rightEye.y - leftEye.y) || 1;
  return -((nose.x - eyeMidX) / eyeDist);
}

function averageDescriptors(list) {
  const out = new Array(DESCRIPTOR_LENGTH).fill(0);
  list.forEach((d) => {
    for (let i = 0; i < DESCRIPTOR_LENGTH; i++) out[i] += d[i];
  });
  for (let i = 0; i < DESCRIPTOR_LENGTH; i++) out[i] /= list.length;
  return out;
}

function headPitchRatio(landmarks) {
  const leftEye = avgPoint(landmarks.getLeftEye());
  const rightEye = avgPoint(landmarks.getRightEye());
  const jaw = landmarks.getJawOutline();
  const chin = jaw[8] || jaw[Math.floor(jaw.length / 2)];
  const eyeMidY = (leftEye.y + rightEye.y) / 2;
  const eyeDist = Math.hypot(rightEye.x - leftEye.x, rightEye.y - leftEye.y) || 1;
  return (chin.y - eyeMidY) / eyeDist;
}

export function captureFaceDescriptor({ requireLiveness = true, showCamera = true, verify = null, voice = true, samples = DEFAULT_SAMPLES, returnSamples = false, timeoutMs = CAPTURE_TIMEOUT_MS, sampleIntervalMs = 0 } = {}) {
  const sampleTarget = Math.max(1, samples);
  const enrollmentMode = showCamera && requireLiveness && window.location.pathname === '/account';
  const requestedTimeout = Number(timeoutMs);
  const captureTimeout = enrollmentMode ? ENROLLMENT_TIMEOUT_MS : (Number.isFinite(requestedTimeout) ? Math.max(1000, requestedTimeout) : CAPTURE_TIMEOUT_MS);
  ensureOverlayStyles();
  const overlay = document.createElement('div');
  overlay.id = OVERLAY_ID;
  if (window.location.pathname === '/account') overlay.classList.add('fs-account-mode');
  if (enrollmentMode) overlay.classList.add('fs-enrollment-mode');
  if (!showCamera) overlay.classList.add('fs-top-mode');

  const enrollmentSteps = enrollmentMode
    ? '<div class="fs-enrollment-steps" aria-label="Face scan progress">' +
      '<div class="fs-step fs-active" data-step="0"><span class="fs-step-number">1</span><svg class="fs-step-check" viewBox="0 0 24 24" aria-hidden="true"><circle class="fs-step-check-circle" cx="12" cy="12" r="9"/><path class="fs-step-check-path" d="M7 12.5l3.2 3.1L17.5 9"/></svg></div>' +
      '<div class="fs-step" data-step="1"><span class="fs-step-number">2</span><svg class="fs-step-check" viewBox="0 0 24 24" aria-hidden="true"><circle class="fs-step-check-circle" cx="12" cy="12" r="9"/><path class="fs-step-check-path" d="M7 12.5l3.2 3.1L17.5 9"/></svg></div>' +
      '<div class="fs-step" data-step="2"><span class="fs-step-number">3</span><svg class="fs-step-check" viewBox="0 0 24 24" aria-hidden="true"><circle class="fs-step-check-circle" cx="12" cy="12" r="9"/><path class="fs-step-check-path" d="M7 12.5l3.2 3.1L17.5 9"/></svg></div>' +
      '</div>'
    : '';

  if (showCamera) {
    overlay.innerHTML =
      '<svg width="0" height="0" style="position:absolute">' +
        '<clipPath id="' + CLIP_ID + '" clipPathUnits="objectBoundingBox"><path d="' + FACE_CLIP_PATH_D + '"/></clipPath>' +
      '</svg>' +
      '<div class="fs-frame">' +
        '<div class="fs-clip">' +
          '<video autoplay playsinline muted></video>' +
          '<div class="fs-scanline"></div>' +
          '<div class="fs-check"><svg viewBox="0 0 24 24" fill="none" stroke="#00E0FF" stroke-width="2.6"><path class="fs-check-path" stroke-linecap="round" stroke-linejoin="round" d="M20 6L9 17l-5-5"/></svg></div>' +
        '</div>' +
        '<svg class="fs-frame-outline" viewBox="0 0 1 1" preserveAspectRatio="none">' +
          '<path class="fs-frame-outline-bg" d="' + FACE_CLIP_PATH_D + '"/>' +
          '<path class="fs-frame-outline-progress" d="' + FACE_CLIP_PATH_D + '"/>' +
        '</svg>' +
      '</div>' +
      enrollmentSteps +
      '<div class="fs-status">Starting camera…</div>' +
      '<button type="button" class="fs-cancel">Cancel</button>';
  } else {
    overlay.innerHTML =
      '<div class="fs-abstract" id="fsAbstract">' +
        '<video class="fs-scan-video" autoplay playsinline muted></video>' +
        '<div class="fs-abstract-backdrop"></div>' +
        '<div class="fs-abstract-ring"></div>' +
        '<svg class="fs-abstract-face" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">' + FACE_GLYPH_PATHS + '</svg>' +
        '<div class="fs-orbit"><i class="fs-orb o1"></i><i class="fs-orb o2"></i><i class="fs-orb o3"></i></div>' +
        '<svg class="fs-okmark" viewBox="0 0 48 48"><circle class="fs-ok-circle" cx="24" cy="24" r="19"/><circle class="fs-ok-dot" cx="16.5" cy="25.5" r="1.7"/><path class="fs-ok-check" d="M16.5 25.5L22 31L32.5 18.5"/></svg>' +
        '<svg class="fs-abstract-cross" viewBox="0 0 24 24" fill="none" stroke="#FF3B5C" stroke-width="2.6"><path class="fs-abstract-cross-path" stroke-linecap="round" d="M6 6l12 12M18 6L6 18"/></svg>' +
      '</div>' +
      '<div class="fs-status">Starting camera…</div>' +
      '<button type="button" class="fs-cancel">Cancel</button>';
  }

  document.body.appendChild(overlay);
  document.documentElement.classList.add('face-scan-active');

  const video = overlay.querySelector('video');
  const statusEl = overlay.querySelector('.fs-status');
  const cancelBtn = overlay.querySelector('.fs-cancel');
  const abstractEl = overlay.querySelector('.fs-abstract');
  const outlineProgressPath = overlay.querySelector('.fs-frame-outline-progress');
  let outlineLen = 0;
  if (outlineProgressPath) {
    outlineLen = outlineProgressPath.getTotalLength();
    outlineProgressPath.style.strokeDasharray = String(outlineLen);
    outlineProgressPath.style.strokeDashoffset = requireLiveness ? String(outlineLen) : '0';
  }

  // The Face ID bracket/orbit/check sequence belongs to the result, so nothing animates while the camera opens;
  // the success class (set only after verification) plays it.
  let scanTimer = null;

  function setStatus(text) {
    statusEl.textContent = text;
    if (voice) speak(text);
  }

  function setStep(index) {
    if (outlineProgressPath) outlineProgressPath.style.strokeDashoffset = String(outlineLen * (1 - index / 3));
    if (!enrollmentMode) return;
    overlay.querySelectorAll('.fs-step').forEach((step, stepIndex) => {
      step.classList.toggle('fs-complete', stepIndex < index);
      step.classList.toggle('fs-active', stepIndex === index && index < 3);
    });
  }

  let stream = null;
  let cancelled = false;
  let loopTimer = null;
  let watchdogTimer = null;

  function stopCaptureWatchdog() {
    if (watchdogTimer) clearTimeout(watchdogTimer);
    watchdogTimer = null;
  }

  function cleanup() {
    if (scanTimer) clearTimeout(scanTimer);
    if (loopTimer) clearTimeout(loopTimer);
    stopCaptureWatchdog();
    if (stream) stream.getTracks().forEach((t) => t.stop());
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    lastSpoken = '';
    document.documentElement.classList.remove('face-scan-active');
    overlay.remove();
  }

  return new Promise((resolve, reject) => {
    watchdogTimer = setTimeout(() => {
      if (cancelled) return;
      cancelled = true;
      console.log('[face-scan] startup watchdog fired before scanning began');
      cleanup();
      reject(new Error('Face check could not start. Check your connection and try again.'));
    }, STARTUP_TIMEOUT_MS);

    cancelBtn.addEventListener('click', () => {
      cancelled = true;
      cleanup();
      reject(new Error('Face scan cancelled.'));
    });

    (async () => {
      try {
        const cameraPromise = requestMedia({
          video: { facingMode: 'user', width: { ideal: 480 }, height: { ideal: 480 } },
        }, { kind: 'camera', title: 'Face ID needs your camera', reason: 'ES TEAMS uses your camera only to scan your face for Face ID. The browser will ask for access next.' });

        stream = await cameraPromise;
        if (cancelled) { stream.getTracks().forEach((t) => t.stop()); return; }
        video.srcObject = stream;
        if (video.readyState < 2) {
          await new Promise((r) => {
            video.onloadeddata = r;
            video.onloadedmetadata = r;
          });
        }
        if (cancelled) return;
        video.play().catch(() => {});
        if (abstractEl) abstractEl.classList.add('fs-live'); // show the live camera as soon as it is running, not after the models finish loading
        const videoReadyAt = Date.now();

        // Start model warm-up only now that the camera is live. Starting it earlier let the heavy shader compile freeze the
        // page while the permission prompt / camera were still starting. (No-op if the models were already preloaded.)
        const modelsPromise = warmUpModels();

        // The camera is running, so the 45s "could not start" timer has done its job. Model warm-up gets its own, longer timer.
        if (watchdogTimer) clearTimeout(watchdogTimer);
        watchdogTimer = setTimeout(() => {
          if (cancelled) return;
          cancelled = true;
          console.log('[face-scan] model warm-up watchdog fired');
          cleanup();
          reject(new Error('Face check could not start. Check your connection and try again.'));
        }, MODEL_LOAD_TIMEOUT_MS);
        setStatus('Getting face check ready…');

        const faceapi = await modelsPromise;
        if (cancelled) return;

        if (abstractEl) abstractEl.classList.add('fs-live');
        setStatus(enrollmentMode ? 'Position your face inside the oval' : (showCamera ? 'Position your face in the frame' : 'Center your face in the circle'));

        const srcW = video.videoWidth || 480;
        const srcH = video.videoHeight || 480;
        const scale = Math.min(1, WORK_CANVAS_MAX / Math.max(srcW, srcH));
        const work = document.createElement('canvas');
        work.width = Math.round(srcW * scale);
        work.height = Math.round(srcH * scale);
        const workCtx = work.getContext('2d', { willReadFrequently: true });

        const detectOptions = new faceapi.TinyFaceDetectorOptions({
          inputSize: DETECT_INPUT_SIZE,
          scoreThreshold: DETECT_SCORE_THRESHOLD,
        });

        let turnStage = 0;
        let nodBaseline = null;
        let neutralPitch = null;
        const collected = [];
        const startTime = Date.now();
        let noFaceCount = 0;
        let tooSmallCount = 0;
        let slowFrames = 0;
        let detectErrors = 0;
        let lastError = '';
        let backend = '';
        try { backend = faceapi.tf.getBackend() || '?'; } catch (e) { backend = '?'; }

        const attemptCount = () => noFaceCount + tooSmallCount + detectErrors;

        function scanReport(){
          return 'no-face=' + noFaceCount + ' too-small=' + tooSmallCount +
            ' slow=' + slowFrames + ' errors=' + detectErrors +
            ' samples=' + collected.length + ' backend=' + backend +
            ' src=' + srcW + 'x' + srcH +
            ' elapsed=' + Math.round((Date.now() - startTime) / 1000) + 's' +
            (lastError ? ' last-error=' + lastError : '');
        }

        function scanCode(){
          if (!diagEnabled()) return '';
          return ' [f' + noFaceCount + ' s' + tooSmallCount + ' w' + slowFrames +
            ' e' + detectErrors + ' ' + backend + ' ' + srcW + 'x' + srcH + ' ' +
            Math.round((Date.now() - startTime) / 1000) + 's]';
        }

        if (watchdogTimer) clearTimeout(watchdogTimer);
        watchdogTimer = setTimeout(() => {
          if (cancelled) return;
          console.log('[face-scan] watchdog fired: ' + scanReport());
          cleanup();
          reject(new Error('Face check stalled, please try again.' + scanCode()));
        }, captureTimeout + WATCHDOG_GRACE_MS);

        const finishCapture = async (collected) => {
          console.log('[face-scan] captured: ' + scanReport());
          const descriptor = averageDescriptors(collected);
          let snapshot = null;
          if (returnSamples) {
            try {
              const sw = video.videoWidth || 0, sh = video.videoHeight || 0;
              if (sw && sh) {
                const k = Math.min(1, 320 / Math.max(sw, sh));
                const snap = document.createElement('canvas');
                snap.width = Math.round(sw * k);
                snap.height = Math.round(sh * k);
                snap.getContext('2d').drawImage(video, 0, 0, snap.width, snap.height);
                snapshot = snap.toDataURL('image/jpeg', 0.72);
              }
            } catch (e) { snapshot = null; }
          }
          const payload = returnSamples ? { descriptor, samples: collected, snapshot } : descriptor;

          if (!verify) {
            overlay.classList.add('fs-success');
            if (scanTimer) clearTimeout(scanTimer);
            setStatus('Face recognized');
            await fsPlayFaceIdSuccess(abstractEl);
            playSuccessSound();
            setTimeout(() => {
              cleanup();
              resolve(payload);
            }, SUCCESS_HOLD_MS);
            return;
          }

          // Face capture is complete. The server may need time to verify the
          // descriptor and persist the claim, so the capture watchdog must not
          // turn a successful claim into a misleading stalled-face error.
          stopCaptureWatchdog();
          setStatus('Verifying…');
          try {
            const outcome = await verify(descriptor, collected, snapshot);
            overlay.classList.add('fs-success');
            if (scanTimer) clearTimeout(scanTimer);
            setStatus('Verified');
            await fsPlayFaceIdSuccess(abstractEl);
            playSuccessSound();
            setTimeout(() => {
              cleanup();
              resolve(outcome);
            }, SUCCESS_HOLD_MS);
          } catch (err) {
            overlay.classList.add('fs-failed');
            if (abstractEl) { if (scanTimer) clearTimeout(scanTimer); abstractEl.classList.remove('scanning'); abstractEl.classList.add('failed'); fsResetMorph(abstractEl); }
            playErrorSound();
            setStatus(err.message || 'Not recognized');
            setTimeout(() => {
              cleanup();
              reject(err);
            }, RESULT_HOLD_MS);
          }
        };

        const again = (fn, delay) => { loopTimer = setTimeout(fn, delay || 0); };

        const runDetect = async (withLandmarks, withDescriptor) => {
          const started = Date.now();
          try {
            let task = faceapi.detectSingleFace(work, detectOptions);
            if (withLandmarks) {
              task = task.withFaceLandmarks();
              if (withDescriptor) task = task.withFaceDescriptor();
            }
            const out = await task;
            if (Date.now() - started > SLOW_FRAME_MS) slowFrames++;
            return out;
          } catch (err) {
            detectErrors++;
            lastError = String((err && err.message) || err).slice(0, 70);
            return DETECT_FAILED;
          }
        };

        const giveUp = (label) => {
          console.log('[face-scan] ' + label + ': ' + scanReport());
          cleanup();
          let message;
          if (detectErrors > noFaceCount) {
            message = 'The face engine failed on this device. Use your password to sign in.';
          } else if (slowFrames > 0 && attemptCount() < MIN_NO_FACE_ATTEMPTS) {
            message = 'This device is too slow to run the face check right now. Try again or use your password.';
          } else if (tooSmallCount > noFaceCount) {
            message = 'Hold the phone a bit closer to your face and try again.';
          } else {
            message = "Couldn't see your face. Make sure the camera isn't blocked, move somewhere brighter, and try again.";
          }
          reject(new Error(message + scanCode()));
        };

        const tick = async () => {
          if (cancelled) return;
          const elapsed = Date.now() - startTime;
          if (!requireLiveness && collected.length > 0 && elapsed > SOFT_DEADLINE_MS) {
            finishCapture(collected);
            return;
          }
          if (!requireLiveness && collected.length === 0 && elapsed > NO_FACE_TIMEOUT_MS &&
              attemptCount() >= MIN_NO_FACE_ATTEMPTS) {
            giveUp('giving up early');
            return;
          }
          if (elapsed > captureTimeout) {
            giveUp('timed out');
            return;
          }

          if (video.readyState < 2 || Date.now() - videoReadyAt < CAMERA_SETTLE_MS) {
            again(safeTick);
            return;
          }

          workCtx.drawImage(video, 0, 0, work.width, work.height);

          // Daily claims do not require head-turn liveness. Use one descriptor pass
          // instead of probing and then running the same detector again with landmarks;
          // this keeps the iOS-style claim animation responsive on slower devices.
          if (!requireLiveness) {
            // Cheap detector-only check first (~5x faster than the full descriptor pass) so the status reacts
            // the moment a face is seen instead of sitting on "Center your face" while the descriptor is computed.
            if (collected.length === 0) {
              const quick = await runDetect(false, false);
              if (cancelled) return;
              if (quick === DETECT_FAILED) {
                again(safeTick, ERROR_BACKOFF_MS);
                return;
              }
              if (!quick) {
                noFaceCount++;
                setStatus(showCamera ? 'Position your face in the frame' : 'Center your face in the circle');
                again(safeTick);
                return;
              }
              if (quick.box.width < work.width * MIN_FACE_RATIO) {
                tooSmallCount++;
                setStatus('Move a little closer');
                again(safeTick);
                return;
              }
              setStatus('Hold still');
            }
            const result = await runDetect(true, true);
            if (cancelled) return;
            if (result === DETECT_FAILED) {
              again(safeTick, ERROR_BACKOFF_MS);
              return;
            }
            const box = result && result.detection && result.detection.box;
            if (!result || !box) {
              noFaceCount++;
              setStatus(showCamera ? 'Position your face in the frame' : 'Center your face in the circle');
              again(safeTick);
              return;
            }
            if (box.width < work.width * MIN_FACE_RATIO) {
              tooSmallCount++;
              setStatus('Move a little closer');
              again(safeTick);
              return;
            }
            const descriptor = result.descriptor ? Array.from(result.descriptor) : null;
            if (!descriptor || descriptor.length !== DESCRIPTOR_LENGTH) {
              again(safeTick);
              return;
            }
            setStatus('Hold still');
            collected.push(descriptor);
            if (collected.length >= sampleTarget) {
              finishCapture(collected);
              return;
            }
            again(safeTick, Math.max(0, Number(sampleIntervalMs) || 0));
            return;
          }

          const probe = await runDetect(false, false);
          if (cancelled) return;
          if (probe === DETECT_FAILED) {
            again(safeTick, ERROR_BACKOFF_MS);
            return;
          }
          if (!probe) {
            noFaceCount++;
            setStatus(enrollmentMode ? 'Position your face inside the oval' : (showCamera ? 'Position your face in the frame' : 'Center your face in the circle'));
            again(safeTick);
            return;
          }
          if (probe.box.width < work.width * MIN_FACE_RATIO) {
            tooSmallCount++;
            setStatus('Move a little closer');
            again(safeTick);
            return;
          }
          const result = await runDetect(true, true);
          if (cancelled) return;
          if (result === DETECT_FAILED) {
            again(safeTick, ERROR_BACKOFF_MS);
            return;
          }
          if (!result) {
            noFaceCount++;
            again(safeTick);
            return;
          }

          const turnRatio = headTurnRatio(result.landmarks);

          if (turnStage === 0) {
            if (neutralPitch === null && Math.abs(turnRatio) < CENTER_THRESHOLD) {
              neutralPitch = headPitchRatio(result.landmarks);
            }
            setStatus('Turn your head to the left');
            if (turnRatio < -TURN_THRESHOLD) {
              turnStage = 1;
              setStep(1);
              setStatus('Now turn to the right');
            }
          } else if (turnStage === 1) {
            if (turnRatio > TURN_THRESHOLD) {
              turnStage = 2;
              nodBaseline = null;
              setStep(2);
              setStatus('Now nod your head');
            }
          } else if (turnStage === 2) {
            const pitchRatio = headPitchRatio(result.landmarks);
            if (nodBaseline === null) nodBaseline = pitchRatio;
            if (Math.abs(pitchRatio - nodBaseline) > NOD_THRESHOLD) {
              turnStage = 3;
              setStep(3);
              setStatus('Hold still');
            }
          } else if (turnStage === 3) {
            const levelEnough =
              neutralPitch === null ||
              Math.abs(headPitchRatio(result.landmarks) - neutralPitch) < NOD_THRESHOLD;
            if (Math.abs(turnRatio) < CENTER_THRESHOLD && levelEnough) {
              const descriptorResult = await runDetect(true, true);
              if (cancelled) return;
              if (descriptorResult === DETECT_FAILED) {
                again(safeTick, ERROR_BACKOFF_MS);
                return;
              }
              const descriptor = descriptorResult && descriptorResult.descriptor ? Array.from(descriptorResult.descriptor) : null;
              if (!descriptor || descriptor.length !== DESCRIPTOR_LENGTH) {
                again(safeTick);
                return;
              }
              collected.push(descriptor);
              if (enrollmentMode) setStatus('Hold still — capturing ' + collected.length + ' of ' + sampleTarget);
              if (collected.length >= sampleTarget) {
                finishCapture(collected);
                return;
              }
            } else {
              setStatus('Look straight at the camera and hold still');
            }
          }

          again(safeTick);
        };

        const safeTick = () => {
          tick().catch((err) => {
            if (cancelled) return;
            detectErrors++;
            lastError = String((err && err.message) || err).slice(0, 70);
            again(safeTick);
          });
        };

        again(safeTick);
      } catch (err) {
        cleanup();
        reject(err);
      }
    })();
  });
}
