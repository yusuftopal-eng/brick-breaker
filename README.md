# Tuğla Kıran — Brick Breaker

[![CI / Pages](https://github.com/yusuftopal-eng/brick-breaker/actions/workflows/ci.yml/badge.svg)](https://github.com/yusuftopal-eng/brick-breaker/actions/workflows/ci.yml)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6)
![Bundle](https://img.shields.io/badge/bundle-6_kB_gzip-brightgreen)
![License](https://img.shields.io/badge/license-MIT-green)

A browser arcade game written from scratch in TypeScript and the Canvas API — no game engine, no runtime
dependencies, 6 kB gzipped.

**Play:** https://yusuftopal-eng.github.io/brick-breaker/ (deployed by GitHub Actions on every push to `main`)

![Title screen and gameplay](docs/screenshots.png)

## Features

- 5 levels with multi-hit, indestructible and bonus bricks; levels are plain text, easy to design.
- Power-ups: wide paddle, multi-ball, slow ball, extra life.
- Aim by where the ball hits the paddle; speed rises gradually; combo multiplier for chains of bricks.
- Keyboard (← → / A D, Space, P, M), mouse and touch; pauses automatically when the tab is hidden.
- Synthesised sound effects with Web Audio (no audio files), particles and screen shake — both disabled when the
  system asks for reduced motion.
- Crisp on high-DPI screens; best score saved locally.

## Engineering

| Topic       | Approach                                                                                                                                                                                      |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Game loop   | Fixed 120 Hz simulation step with an accumulator, rendering once per frame — physics behave the same at 30, 60 or 144 FPS. Long pauses are capped so a background tab doesn't "fast-forward". |
| Collisions  | Circle vs. rectangle with the closest-point method; deep overlaps resolved along the axis of least penetration; reflection only when moving _into_ a surface (no double bounces).             |
| Tunnelling  | Each frame is split into sub-steps no longer than half the ball radius, so fast balls can't pass through 20 px bricks.                                                                        |
| Stuck loops | Trajectories are kept away from horizontal so the ball never bounces wall-to-wall forever.                                                                                                    |
| Testability | Rules live in `src/game/` with no DOM access and a seeded RNG (mulberry32). Tests run whole games headlessly with a bot player and check determinism.                                         |
| Separation  | `Game` emits events (`brick`, `paddle`, `power`…); rendering and audio subscribe to them, so cosmetic code never changes the outcome.                                                         |

```
src/
  game/     game.ts (state machine, rules), physics.ts, levels.ts, rng.ts   ← pure, unit-tested
  engine/   loop.ts (fixed timestep), input.ts (keyboard/pointer), audio.ts (Web Audio)
  render.ts canvas drawing, particles, HUD
  main.ts   wiring
```

### Level format

```
'....33....',   1–3  bricks with that many hit points
'...2222...',   #    steel (indestructible)
'.1*1111*1.',   *    bonus brick, always drops a power-up
'....##....',   .    empty
```

## Development

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # 15 tests: physics, level parsing, game rules, full bot-played levels
npm run lint
npm run build    # static files in dist/
```

---

## Türkçe özet

TypeScript ve Canvas ile sıfırdan yazılmış tarayıcı oyunu (oyun motoru veya kütüphane yok, 6 kB). 5 bölüm, güçlendirmeler,
kombo puanı, klavye/fare/dokunmatik kontrol, sentezlenmiş sesler. Sabit adımlı oyun döngüsü sayesinde fizik her ekran
yenileme hızında aynı çalışır; oyun kuralları arayüzden ayrı ve otomatik oynayan bir botla test ediliyor. GitHub Pages'e
otomatik yayınlanır. Çalıştırmak için: `npm install && npm run dev`.

## License

MIT
