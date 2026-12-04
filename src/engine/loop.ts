/**
 * Fixed-timestep loop: the simulation always advances in equal steps (deterministic, frame-rate independent),
 * while rendering happens once per animation frame. Long pauses (background tab) are capped so the game
 * does not try to catch up on seconds of missed time.
 */
export function startLoop(update: (dt: number) => void, render: () => void, step = 1 / 120): () => void {
  let last = performance.now();
  let acc = 0;
  let raf = 0;
  const frame = (now: number) => {
    acc += Math.min(0.25, (now - last) / 1000);
    last = now;
    while (acc >= step) {
      update(step);
      acc -= step;
    }
    render();
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
  return () => cancelAnimationFrame(raf);
}
