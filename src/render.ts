import { HEIGHT, WIDTH, type Game, type GameEvent, type PowerKind } from './game/game.ts';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
}

const HP_COLORS = ['#38bdf8', '#a78bfa', '#f472b6'];
const POWER_STYLE: Record<PowerKind, { color: string; label: string }> = {
  wide: { color: '#22c55e', label: 'G' },
  multi: { color: '#f59e0b', label: '×3' },
  slow: { color: '#38bdf8', label: 'Y' },
  life: { color: '#ef4444', label: '♥' },
};
const POWER_NAMES: Record<PowerKind, string> = {
  wide: 'Geniş raket',
  multi: 'Çoklu top',
  slow: 'Yavaş top',
  life: '+1 can',
};

/** Draws the game and its cosmetic effects (particles, shake, toasts). Holds no game rules. */
export class Renderer {
  private ctx: CanvasRenderingContext2D;
  private particles: Particle[] = [];
  private shake = 0;
  private toast: { text: string; until: number } | null = null;
  private t = 0;

  constructor(
    private canvas: HTMLCanvasElement,
    private reducedMotion: boolean,
  ) {
    this.ctx = canvas.getContext('2d')!;
    this.resize();
    addEventListener('resize', () => this.resize());
  }

  private resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const scale = Math.min(innerWidth / WIDTH, (innerHeight - 8) / HEIGHT, 1.6);
    this.canvas.style.width = `${WIDTH * scale}px`;
    this.canvas.style.height = `${HEIGHT * scale}px`;
    this.canvas.width = Math.round(WIDTH * scale * dpr);
    this.canvas.height = Math.round(HEIGHT * scale * dpr);
    this.ctx.setTransform(this.canvas.width / WIDTH, 0, 0, this.canvas.height / HEIGHT, 0, 0);
  }

  handle(events: GameEvent[]) {
    for (const e of events) {
      if (e.type === 'brick' && e.destroyed) this.burst(e.x, e.y, e.kind === 'bonus' ? '#fde047' : '#93c5fd', 14);
      if (e.type === 'brick' && e.destroyed) this.shake = Math.max(this.shake, 3);
      if (e.type === 'lose') this.shake = 8;
      if (e.type === 'power') {
        this.burst(e.x, e.y, POWER_STYLE[e.kind].color, 20);
        this.toast = { text: POWER_NAMES[e.kind], until: this.t + 1.4 };
      }
    }
  }

  private burst(x: number, y: number, color: string, n: number) {
    if (this.reducedMotion) return;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 60 + Math.random() * 180;
      this.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.5 + Math.random() * 0.4, color });
    }
  }

  draw(game: Game, best: number, muted: boolean, dt: number) {
    const ctx = this.ctx;
    this.t += dt;
    ctx.save();
    if (this.shake > 0 && !this.reducedMotion) {
      ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
      this.shake = Math.max(0, this.shake - dt * 30);
    }

    const bg = ctx.createLinearGradient(0, 0, 0, HEIGHT);
    bg.addColorStop(0, '#0b1023');
    bg.addColorStop(1, '#1b1240');
    ctx.fillStyle = bg;
    ctx.fillRect(-10, -10, WIDTH + 20, HEIGHT + 20);

    this.hud(game, best, muted);

    for (const b of game.bricks) {
      const color = b.kind === 'steel' ? '#64748b' : b.kind === 'bonus' ? '#facc15' : HP_COLORS[Math.min(b.hp, 3) - 1]!;
      ctx.fillStyle = color;
      roundRect(ctx, b.x, b.y, b.w, b.h, 4);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(b.x + 3, b.y + 3, b.w - 6, 3);
      if (b.kind === 'steel') {
        ctx.strokeStyle = 'rgba(255,255,255,0.35)';
        ctx.strokeRect(b.x + 2.5, b.y + 2.5, b.w - 5, b.h - 5);
      }
    }

    for (const pu of game.powerUps) {
      const style = POWER_STYLE[pu.kind];
      ctx.fillStyle = style.color;
      roundRect(ctx, pu.x, pu.y, pu.w, pu.h, 7);
      ctx.fill();
      ctx.fillStyle = '#0b1023';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(style.label, pu.x + pu.w / 2, pu.y + pu.h / 2 + 1);
    }

    const p = game.paddle;
    const pg = ctx.createLinearGradient(p.x, 0, p.x + p.w, 0);
    pg.addColorStop(0, '#818cf8');
    pg.addColorStop(1, '#22d3ee');
    ctx.fillStyle = pg;
    ctx.shadowColor = '#22d3ee';
    ctx.shadowBlur = 14;
    roundRect(ctx, p.x, p.y, p.w, p.h, 6);
    ctx.fill();

    ctx.fillStyle = game.time < game.slowUntil ? '#7dd3fc' : '#f8fafc';
    ctx.shadowColor = '#ffffff';
    for (const ball of game.balls) {
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowBlur = 0;

    for (const part of this.particles) {
      part.x += part.vx * dt;
      part.y += part.vy * dt;
      part.vy += 300 * dt;
      part.life -= dt;
      ctx.globalAlpha = Math.max(0, part.life * 1.6);
      ctx.fillStyle = part.color;
      ctx.fillRect(part.x - 2, part.y - 2, 4, 4);
    }
    ctx.globalAlpha = 1;
    this.particles = this.particles.filter((q) => q.life > 0);

    if (this.toast && this.t < this.toast.until) {
      this.text(this.toast.text, WIDTH / 2, HEIGHT - 90, 16, '#fde68a');
    }
    this.overlay(game, best);
    ctx.restore();
  }

  private hud(game: Game, best: number, muted: boolean) {
    const ctx = this.ctx;
    ctx.textBaseline = 'middle';
    ctx.font = '600 15px system-ui, sans-serif';
    ctx.fillStyle = '#e2e8f0';
    ctx.textAlign = 'left';
    ctx.fillText(`Skor ${game.score.toLocaleString('tr-TR')}`, 16, 28);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(`En iyi ${Math.max(best, game.score).toLocaleString('tr-TR')}`, 16, 50);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 15px system-ui, sans-serif';
    ctx.fillText(`Bölüm ${game.level + 1}`, WIDTH / 2, 28);
    if (game.combo > 1) {
      ctx.fillStyle = '#fbbf24';
      ctx.font = '600 13px system-ui, sans-serif';
      ctx.fillText(`Kombo ×${Math.min(game.combo, 8)}`, WIDTH / 2, 50);
    }
    ctx.textAlign = 'right';
    ctx.fillStyle = '#f87171';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('♥'.repeat(Math.max(0, game.lives)), WIDTH - 16, 28);
    ctx.fillStyle = '#64748b';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText(muted ? 'Ses kapalı (M)' : 'Ses: M', WIDTH - 16, 50);
  }

  private overlay(game: Game, best: number) {
    const lines: Record<string, [string, string, string?]> = {
      title: [
        'TUĞLA KIRAN',
        'Başlamak için boşluk tuşuna bas ya da dokun',
        '← → / A D veya fare ile oyna · P duraklat',
      ],
      paused: ['DURAKLATILDI', 'Devam etmek için P'],
      levelClear: [`BÖLÜM ${game.level + 1} TAMAM`, 'Sonraki bölüm için boşluk / dokun'],
      gameOver: [
        'OYUN BİTTİ',
        `Skor ${game.score.toLocaleString('tr-TR')}${game.score >= best && game.score > 0 ? ' · Yeni rekor!' : ''}`,
        'Tekrar oynamak için boşluk / dokun',
      ],
      won: [
        'TEBRİKLER!',
        `Tüm bölümler bitti · Skor ${game.score.toLocaleString('tr-TR')}`,
        'Tekrar oynamak için boşluk / dokun',
      ],
      serve: ['', 'Topu atmak için boşluk / dokun'],
    };
    const l = lines[game.phase];
    if (!l) return;
    if (game.phase !== 'serve') {
      this.ctx.fillStyle = 'rgba(5, 8, 20, 0.72)';
      this.ctx.fillRect(0, 0, WIDTH, HEIGHT);
    }
    const y = game.phase === 'serve' ? HEIGHT - 110 : HEIGHT / 2 - 30;
    if (l[0]) this.text(l[0], WIDTH / 2, y, 34, '#f8fafc', '800');
    this.text(l[1], WIDTH / 2, y + 42, 15, '#cbd5e1');
    if (l[2]) this.text(l[2], WIDTH / 2, y + 68, 13, '#94a3b8');
  }

  private text(s: string, x: number, y: number, size: number, color: string, weight = '500') {
    const ctx = this.ctx;
    ctx.fillStyle = color;
    ctx.font = `${weight} ${size}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(s, x, y);
  }
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
