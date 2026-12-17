// Translucent joystick that rotates the camera and snaps back when released.
export class Joystick {
  constructor(el, cam) {
    this.el = el; this.knob = el.querySelector('.knob'); this.cam = cam;
    this.id = null;
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); this.id = e.pointerId; el.setPointerCapture(e.pointerId); el.classList.add('active'); this._move(e); });
    el.addEventListener('pointermove', (e) => { if (e.pointerId === this.id) this._move(e); });
    const up = (e) => { if (e.pointerId !== this.id) return; this.id = null; el.classList.remove('active'); this.knob.style.transform = ''; this.cam.joy.x = 0; this.cam.joy.y = 0; };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  }
  _move(e) {
    const r = this.el.getBoundingClientRect();
    const R = r.width / 2;
    let dx = e.clientX - (r.left + R), dy = e.clientY - (r.top + R);
    const len = Math.hypot(dx, dy), max = R * 0.75;
    if (len > max) { dx *= max / len; dy *= max / len; }
    this.knob.style.transform = `translate(${dx}px, ${dy}px)`;
    this.cam.joy.x = dx / max; this.cam.joy.y = -dy / max;
  }
}
