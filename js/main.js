import { startBackground } from './background.js';
import { createClock } from './clock.js';
import { createSound } from './sound.js';

const $ = (id) => document.getElementById(id);
const clock = createClock($('clock'));
const background = startBackground($('bg'));
const sound = createSound('assets/music.mp3');

/* Макет 1280×720, как в ролике. В альбомной ориентации кадр 16:9 вписывается
   в экран, в портретной цифры растягиваются почти на всю ширину. */
function layout() {
  const w = window.innerWidth, h = window.innerHeight;
  const portrait = h > w;
  const k = portrait ? w / 760 : Math.min(w / 1280, h / 720);
  // центр цифр в макете: (652, 338)
  const ox = w / 2 - 652 * k, oy = h / 2 - 338 * k;
  clock.place(w, h, ox, oy, k);
  const ring = portrait
    ? { x: w / 2, y: h / 2, r: w * 0.56 }
    : { x: ox + 650 * k, y: oy + 383 * k, r: 552 * k };
  background.resize(w, h, ring);

  const size = portrait ? w * 0.16 : 82 * k;
  Object.assign($('logo').style, {
    width: size + 'px', height: size + 'px',
    left: (portrait ? w - size - 16 : ox + 1150 * k) + 'px',
    top: (portrait ? 16 : oy + 42 * k) + 'px',
  });
}
window.addEventListener('resize', layout);
layout();

/* Свой логотип: положите файл assets/logo.png */
const logo = $('logo');
logo.onload = () => { logo.hidden = false; };
logo.src = 'assets/logo.png';

/* ?time=04:04:00 запускает часы с указанного времени */
const forced = new URLSearchParams(location.search).get('time');
let offset = 0;
if (forced) {
  const [hh = 0, mm = 0, ss = 0] = forced.split(':').map(Number);
  const t = new Date();
  offset = t.setHours(hh || 0, mm || 0, ss || 0, 0) - Date.now();
}
function tick() {
  const now = new Date(Date.now() + offset);
  clock.show(now);
  setTimeout(tick, 1000 - now.getMilliseconds() + 5);
}
tick();

$('sound').addEventListener('click', async () => {
  const button = $('sound');
  button.disabled = true;
  try {
    const on = await sound.toggle();
    button.textContent = on ? '🔊 Выключить звук' : '🔇 Включить звук';
    button.setAttribute('aria-pressed', on);
  } catch (e) {
    button.textContent = location.protocol === 'file:'
      ? '⚠ Звук работает только с сервера' : '⚠ Звук не загрузился';
  }
  button.disabled = false;
});

const root = document.documentElement;
const request = root.requestFullscreen || root.webkitRequestFullscreen;
if (!request) $('full').hidden = true; // iPhone: «Поделиться → На экран „Домой“»
$('full').addEventListener('click', () => {
  const current = document.fullscreenElement || document.webkitFullscreenElement;
  if (current) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
  else request.call(root);
});

/* Не гасим экран, пока часы открыты */
async function keepAwake() {
  try { await navigator.wakeLock?.request('screen'); } catch { /* не критично */ }
}
keepAwake();

let idleTimer;
function wake() {
  document.body.classList.remove('idle');
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => document.body.classList.add('idle'), 3500);
}
['pointermove', 'pointerdown', 'keydown'].forEach((e) => window.addEventListener(e, wake));
wake();
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) { keepAwake(); sound.resume(); }
});
