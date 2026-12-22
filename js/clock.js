import font from './glyphs.js';

const NS = 'http://www.w3.org/2000/svg';
const pad = (n) => String(n).padStart(2, '0');

/* Цифры рисуются контурами, поэтому выглядят одинаково на всех устройствах */
export function createClock(svg) {
  const root = svg.appendChild(document.createElementNS(NS, 'g'));
  const big = root.appendChild(document.createElementNS(NS, 'g'));
  const small = root.appendChild(document.createElementNS(NS, 'g'));

  // text вписывается в прямоугольник [x0, x1] с высотой цифр height и базовой линией 398
  function draw(group, text, x0, x1, height) {
    const s = height / font.capHeight;
    const total = [...text].reduce((sum, c) => sum + font.glyphs[c].w, 0) * s;
    const gap = (x1 - x0 - total) / (text.length - 1);
    let x = x0;
    group.replaceChildren(...[...text].map((c) => {
      const path = document.createElementNS(NS, 'path');
      path.setAttribute('d', font.glyphs[c].d);
      path.setAttribute('transform', `translate(${x} 398) scale(${s} ${-s})`);
      x += font.glyphs[c].w * s + gap;
      return path;
    }));
  }

  return {
    place(w, h, ox, oy, k) {
      svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
      root.setAttribute('transform', `translate(${ox} ${oy}) scale(${k})`);
    },
    show(date) {
      const hm = `${pad(date.getHours())}:${pad(date.getMinutes())}`;
      draw(big, hm, 351, 853, 120);
      draw(small, pad(date.getSeconds()), 866, 965, 56);
      svg.setAttribute('aria-label', `${hm}:${pad(date.getSeconds())}`);
    },
  };
}
