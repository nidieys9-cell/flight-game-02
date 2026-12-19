// Keyboard + mouse steering. Held keys are polled each frame; taps are events.
export class Input {
  constructor(onTap) {
    this.keys = new Set();
    this.mouseSteer = false;
    this.mouseX = 0; this.mouseY = 0;
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (!e.repeat) onTap(e.code);
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
    window.addEventListener('mousemove', (e) => {
      this.mouseX = (e.clientX / window.innerWidth - 0.5) * 2;
      this.mouseY = (e.clientY / window.innerHeight - 0.5) * 2;
    });
  }
  has(...codes) { return codes.some((c) => this.keys.has(c)); }
  read() {
    let pitch = (this.has('ArrowUp') ? -1 : 0) + (this.has('ArrowDown') ? 1 : 0);
    let bank = (this.has('ArrowLeft') ? -1 : 0) + (this.has('ArrowRight') ? 1 : 0);
    // Note: ArrowUp pushes the nose down (stick-forward), ArrowDown climbs.
    if (this.mouseSteer) {
      if (Math.abs(this.mouseX) > 0.12) bank = this.mouseX;
      if (Math.abs(this.mouseY) > 0.12) pitch = -this.mouseY; // mouse up = climb
    }
    return {
      throttleDelta: (this.has('KeyW') ? 0.55 : 0) + (this.has('KeyS') ? -0.55 : 0),
      pitch, bank,
      rudder: (this.has('KeyA') ? -1 : 0) + (this.has('KeyD') ? 1 : 0),
      brake: this.has('Space', 'KeyB'),
    };
  }
}
