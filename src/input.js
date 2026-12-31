import { DRAG } from './config.js';

/** One finger or the mouse. The first pointer that catches the man keeps him until it lifts. */
export class Input {
  constructor(canvas, { stage, getActor, canDrag }) {
    this.id = null;
    const pos = (e) => stage.toPicture(e.clientX, e.clientY);
    const pad = (e) => stage.pad(e.pointerType !== 'mouse', DRAG, stage.map.hero);

    canvas.addEventListener('pointerdown', (e) => {
      const actor = getActor();
      if (this.id !== null || !actor || !canDrag() || (e.pointerType === 'mouse' && e.button !== 0)) return;
      const [x, y] = pos(e);
      if (!actor.hit(x, y, pad(e))) return;
      e.preventDefault();
      this.id = e.pointerId;
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch { /* pointer already gone */ }
      actor.grab(x, y);
      canvas.style.cursor = 'grabbing';
    });
    canvas.addEventListener('pointermove', (e) => {
      const actor = getActor();
      if (e.pointerId === this.id) {
        const list = e.getCoalescedEvents?.() ?? [];
        const last = list.at(-1) ?? e;
        return actor?.drag(...pos(last));
      }
      if (e.pointerType === 'mouse' && this.id === null) {
        canvas.style.cursor = actor && canDrag() && actor.hit(...pos(e), pad(e)) ? 'grab' : 'default';
      }
    });
    const end = (e) => {
      if (e.pointerId === this.id) this.release();
    };
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(type, end);
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    // iOS: stop page scrolling and the magnifier while playing
    canvas.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
    this.release = () => {
      this.id = null;
      canvas.style.cursor = 'default';
      getActor()?.drop();
    };
  }
}
