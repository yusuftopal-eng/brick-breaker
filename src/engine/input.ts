import type { Input } from '../game/game.ts';

/** Collects keyboard, mouse and touch input; edge-triggered actions are consumed once per update. */
export class InputState {
  private keys = new Set<string>();
  private launchQueued = false;
  private pauseQueued = false;
  private pointerX: number | null = null;
  onFirstInteraction: (() => void) | null = null;
  onToggleMute: (() => void) | null = null;

  constructor(
    private canvas: HTMLCanvasElement,
    private worldWidth: number,
  ) {
    addEventListener('keydown', this.keyDown);
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());
    canvas.addEventListener('pointermove', this.pointer);
    canvas.addEventListener('pointerdown', (e) => {
      this.interacted();
      this.pointer(e);
      this.launchQueued = true;
    });
    canvas.addEventListener('pointerleave', () => (this.pointerX = null));
  }

  private interacted() {
    this.onFirstInteraction?.();
    this.onFirstInteraction = null;
  }

  private keyDown = (e: KeyboardEvent) => {
    this.interacted();
    if (['ArrowLeft', 'ArrowRight', 'Space', 'ArrowUp'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    this.keys.add(e.code);
    if (e.code === 'Space' || e.code === 'Enter' || e.code === 'ArrowUp') this.launchQueued = true;
    if (e.code === 'KeyP' || e.code === 'Escape') this.pauseQueued = true;
    if (e.code === 'KeyM') this.onToggleMute?.();
    // Switching to the keyboard hands paddle control back from the mouse.
    if (e.code.startsWith('Arrow') || e.code === 'KeyA' || e.code === 'KeyD') this.pointerX = null;
  };

  private pointer = (e: PointerEvent) => {
    const rect = this.canvas.getBoundingClientRect();
    this.pointerX = ((e.clientX - rect.left) / rect.width) * this.worldWidth;
  };

  take(): Input {
    const input: Input = {
      left: this.keys.has('ArrowLeft') || this.keys.has('KeyA'),
      right: this.keys.has('ArrowRight') || this.keys.has('KeyD'),
      pointerX: this.pointerX,
      launch: this.launchQueued,
      pause: this.pauseQueued,
    };
    this.launchQueued = this.pauseQueued = false;
    return input;
  }
}
