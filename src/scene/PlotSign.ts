import type { Game } from '../core/game';
import { h, num } from '../ui/dom';
import type { Ui } from '../ui/ui';

/** The price sign on the next piece of land. A real button, placed over the canvas. */
export class PlotSign {
  private el: HTMLButtonElement;

  constructor(private farm: Game, ui: Ui, private overlay: HTMLElement) {
    this.el = h('button', { className: 'sign', onclick: () => ui.buyLand() });
  }

  /** `at` is the middle of the plot on the screen. Without it the sign is gone. */
  update(at: { x: number; y: number } | undefined): void {
    if (!at) return this.clear();
    const { el } = this;
    if (!el.isConnected) this.overlay.append(el);
    const price = this.farm.nextPlotPrice;
    const text = num(price);
    if (el.textContent !== text) {
      el.textContent = text;
      el.setAttribute('aria-label', `Buy this land for ${text} coins`);
    }
    el.classList.toggle('afford', this.farm.state.coins >= price);
    el.style.transform = `translate(${Math.round(at.x)}px, ${Math.round(at.y)}px) translate(-50%, -50%)`;
  }

  clear(): void {
    this.el.remove();
  }
}
