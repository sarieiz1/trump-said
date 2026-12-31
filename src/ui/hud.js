import { KIDS_HINT, PLACE_NAMES } from '../announcements.js';
import { PLACES, RULES } from '../config.js';

const $ = (id) => document.getElementById(id);

/** Thin layer over the DOM: bubble, clock, score, sanity, place and the short toast. */
export class Hud {
  constructor() {
    this.el = { hud: $('hud'), bubble: $('bubble'), say: $('say'), hint: $('hint'), clock: $('clock'), score: $('score'), sanity: $('sanity'), place: $('place'), placeName: $('place-name'), steps: $('steps'), toast: $('toast') };
    this.el.steps.innerHTML = '<i></i>'.repeat(RULES.successesPerPlace);
  }

  layout(L) {
    const { hud, bubble, place, toast } = this.el;
    hud.classList.toggle('tail-side', L.tail === 'side');
    hud.classList.toggle('tail-down', L.tail === 'down');
    const px = (el, o) => Object.entries(o).forEach(([k, v]) => (el.style[k] = `${Math.round(v)}px`));
    px(bubble, { left: L.bubble.x, top: L.bubble.y, width: L.bubble.w, height: L.bubble.h });
    bubble.style.setProperty('--tail-x', L.tail === 'side' ? '0%' : '60%');
    bubble.style.setProperty('--tail-y', L.tail === 'side' ? '60%' : '110%');
    const bar = hud.querySelector('.topbar');
    bar.style.width = `${L.panel.w}px`;
    bar.style.left = '0';
    bar.style.right = 'auto';
    bar.style.paddingLeft = `${10 + L.safe.left}px`;
    const room = L.panel.w - L.safe.left;
    hud.classList.toggle('tight', room < 345);
    hud.classList.toggle('tiny', room < 290);
    this.box = L.bubble;
    place.style.left = `${Math.round(L.card.x + 10)}px`;
    place.style.top = `${Math.round(L.card.y + L.card.h - 40)}px`;
    toast.style.left = `${Math.round(L.card.x + L.card.w / 2)}px`;
    toast.style.top = `${Math.round(L.card.y + L.card.h * 0.44)}px`;
    this.#fit();
  }

  show(on) {
    this.el.hud.hidden = !on;
  }

  /** The whole sentence is in place before the bubble starts to open. */
  announce(text, category, kids) {
    const { say, hint, bubble } = this.el;
    say.textContent = text;
    hint.hidden = !kids;
    hint.className = kids ? category : '';
    hint.textContent = kids ? KIDS_HINT[category] : '';
    this.#fit();
    this.time(1);
    bubble.classList.add('show');
  }

  #fit() {
    const { say, hint, bubble } = this.el;
    if (!this.box || !say.textContent) return;
    const room = this.box.h - 32;
    let size = Math.min(40, Math.max(20, this.box.w * 0.155));
    do {
      bubble.style.setProperty('--say', `${size}px`);
      size -= 1;
    } while (size > 14 && (say.offsetHeight + (hint.hidden ? 0 : hint.offsetHeight + 3) > room || say.scrollWidth > this.box.w - 26));
  }

  clear() {
    this.el.bubble.classList.remove('show');
  }

  time(k) {
    this.el.clock.style.transform = `scaleX(${k})`;
    this.el.clock.parentElement.classList.toggle('late', k < 0.3);
  }

  score(n, pop) {
    this.el.score.textContent = n;
    if (pop) restart(this.el.score.parentElement, 'pop');
  }

  sanity(n, hit) {
    [...this.el.sanity.querySelectorAll('i')].forEach((e, i) => e.classList.toggle('gone', i >= n));
    this.el.sanity.setAttribute('aria-label', `מד שפיות: ${n} מתוך ${RULES.sanity}`);
    if (hit) restart(this.el.sanity, 'hit');
  }

  place(id, done) {
    this.el.placeName.textContent = PLACE_NAMES[id];
    [...this.el.steps.children].forEach((e, i) => e.classList.toggle('done', i < done));
  }

  toast(text, ms = 1000) {
    const { toast } = this.el;
    toast.textContent = text;
    toast.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => toast.classList.remove('show'), ms);
  }
}

function restart(el, name) {
  el.classList.remove(name);
  void el.offsetWidth;
  el.classList.add(name);
}

export function routeHtml(current, cycle) {
  return PLACES.map((p, i) => {
    const cls = i === current ? 'here' : i < current || cycle ? 'past' : '';
    return `<div class="${cls}"><i style="background-position:${i * 25}% 0"></i>${PLACE_NAMES[p]}</div>`;
  }).join('');
}
