/** Pulling something up on a rope: hold to pull, and let go in the right place. */
export class Hoist {
  /** How high it hangs, in art pixels. */
  up = 0;
  misses = 0;
  private held = false;
  private speed = 0;
  private clicks = 0;

  /** `goal` is where it belongs, `pace` how fast it goes up, and `zone` how far off it may be. */
  constructor(readonly goal: number, private pace: number, private zone: number, private sound: (id: 'hoist' | 'dull') => void) {}

  get near(): boolean {
    return Math.abs(this.up - this.goal) <= this.zone;
  }

  pull(): void {
    this.held = true;
  }

  /** True once it hangs where it should. */
  release(): boolean {
    if (!this.held) return false;
    this.held = false;
    if (this.near) return true;
    this.slip();
    return false;
  }

  private slip(): void {
    this.held = false;
    this.speed = 0;
    if (this.up > 5) { this.misses++; this.sound('dull'); }
  }

  /** It gets faster the longer somebody pulls, slips when it is far too high, and comes down again on its own. */
  step(dt: number): void {
    if (this.held) {
      this.speed = Math.min(this.pace, this.speed + this.pace * 3 * dt);
      this.up += this.speed * dt;
      if (Math.floor(this.up / 5) !== this.clicks) { this.clicks = Math.floor(this.up / 5); this.sound('hoist'); }
      if (this.up > this.goal + this.zone + 12) this.slip();
    } else if (this.up > 0) {
      this.speed += 220 * dt;
      this.up = Math.max(0, this.up - this.speed * dt);
      if (!this.up) this.speed = 0;
    }
  }
}
