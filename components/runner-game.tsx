"use client";

import * as React from "react";
import { cn } from "@/lib/cn";

type OverlayProps = {
  open: boolean;
  waiting: boolean;
  onClose: () => void;
};

type ObstacleKind = "short" | "tall" | "wide" | "double" | "float";

type Obstacle = {
  x: number;
  w: number;
  h: number;
  /** Top of the obstacle in canvas Y (ground kinds sit on GROUND_Y - h). */
  top: number;
  kind: ObstacleKind;
};

const W = 480;
const H = 160;
const GROUND_Y = 128;
const PLAYER_W = 18;
const PLAYER_H = 22;
const GRAVITY = 0.55;
const JUMP_V = -9.2;
const BASE_SPEED = 4.2;
const FLOAT_GAP = 34; // clearance under floating hazard for grounded player (~PLAYER_H + margin)
const DOUBLE_GAP = 32;

function readCssColor(el: HTMLElement, name: string, fallback: string): string {
  const v = getComputedStyle(el).getPropertyValue(name).trim();
  return v || fallback;
}

function pickKind(speed: number): ObstacleKind {
  // As speed rises, shift weight toward harder kinds.
  const hard = Math.min(0.55, (speed - BASE_SPEED) / 8);
  const roll = Math.random();
  if (roll < 0.22 - hard * 0.08) return "short";
  if (roll < 0.4 - hard * 0.05) return "wide";
  if (roll < 0.58 + hard * 0.05) return "tall";
  if (roll < 0.78 + hard * 0.08) return "double";
  return "float";
}

function makeGroundObstacle(
  x: number,
  w: number,
  h: number,
  kind: ObstacleKind
): Obstacle {
  return { x, w, h, top: GROUND_Y - h, kind };
}

function makeFloatObstacle(x: number): Obstacle {
  const w = 22 + Math.floor(Math.random() * 10);
  const h = 14 + Math.floor(Math.random() * 8);
  // Bottom of float sits FLOAT_GAP above ground so a grounded player fits under.
  const bottom = GROUND_Y - FLOAT_GAP;
  const top = bottom - h;
  return { x, w, h, top, kind: "float" };
}

function spawnWave(speed: number): Obstacle[] {
  const kind = pickKind(speed);
  const startX = W + 10;
  if (kind === "short") {
    return [makeGroundObstacle(startX, 12 + Math.floor(Math.random() * 8), 16 + Math.floor(Math.random() * 8), "short")];
  }
  if (kind === "tall") {
    return [makeGroundObstacle(startX, 14 + Math.floor(Math.random() * 6), 34 + Math.floor(Math.random() * 10), "tall")];
  }
  if (kind === "wide") {
    return [makeGroundObstacle(startX, 28 + Math.floor(Math.random() * 14), 16 + Math.floor(Math.random() * 6), "wide")];
  }
  if (kind === "double") {
    const h = 16 + Math.floor(Math.random() * 6);
    const w = 12 + Math.floor(Math.random() * 6);
    return [
      makeGroundObstacle(startX, w, h, "double"),
      makeGroundObstacle(startX + w + DOUBLE_GAP, w, h, "double"),
    ];
  }
  return [makeFloatObstacle(startX)];
}

function drawRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
  ctx.fill();
}

function GameCanvas({ paused }: { paused: boolean }) {
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const rafRef = React.useRef(0);
  const scoreRef = React.useRef(0);
  const [score, setScore] = React.useState(0);
  const [over, setOver] = React.useState(false);

  const stateRef = React.useRef({
    running: true,
    y: GROUND_Y - PLAYER_H,
    vy: 0,
    onGround: true,
    speed: BASE_SPEED,
    distance: 0,
    obstacles: [] as Obstacle[],
    spawnIn: 80,
    frame: 0,
  });

  const reset = React.useCallback(() => {
    stateRef.current = {
      running: true,
      y: GROUND_Y - PLAYER_H,
      vy: 0,
      onGround: true,
      speed: BASE_SPEED,
      distance: 0,
      obstacles: [],
      spawnIn: 70,
      frame: 0,
    };
    scoreRef.current = 0;
    setScore(0);
    setOver(false);
  }, []);

  const jump = React.useCallback(() => {
    const s = stateRef.current;
    if (!s.running) {
      reset();
      return;
    }
    if (s.onGround) {
      s.vy = JUMP_V;
      s.onGround = false;
    }
  }, [reset]);

  React.useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const root = canvas.parentElement ?? canvas;
    const accent = readCssColor(root, "--accent", "#e879a8");
    const muted = readCssColor(root, "--muted-2", "#71717a");
    const border = readCssColor(root, "--border", "#2a2a2e");
    const surface2 = readCssColor(root, "--surface-2", "#1e1e22");

    let lastScorePaint = 0;

    const tick = () => {
      rafRef.current = requestAnimationFrame(tick);
      if (paused) return;

      const s = stateRef.current;
      ctx.clearRect(0, 0, W, H);

      ctx.strokeStyle = border;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, GROUND_Y + 0.5);
      ctx.lineTo(W, GROUND_Y + 0.5);
      ctx.stroke();

      ctx.strokeStyle = muted;
      ctx.lineWidth = 1;
      const tickOff = Math.floor(s.distance) % 28;
      for (let x = -tickOff; x < W; x += 28) {
        ctx.beginPath();
        ctx.moveTo(x, GROUND_Y + 1);
        ctx.lineTo(x + 8, GROUND_Y + 1);
        ctx.stroke();
      }

      if (s.running) {
        s.frame += 1;
        s.speed = BASE_SPEED + Math.min(5.5, s.distance / 900);
        s.distance += s.speed;
        s.spawnIn -= 1;

        if (s.spawnIn <= 0) {
          s.obstacles.push(...spawnWave(s.speed));
          s.spawnIn =
            55 + Math.floor(Math.random() * 55) - Math.min(25, s.speed * 3);
        }

        s.vy += GRAVITY;
        s.y += s.vy;
        if (s.y >= GROUND_Y - PLAYER_H) {
          s.y = GROUND_Y - PLAYER_H;
          s.vy = 0;
          s.onGround = true;
        }

        for (const o of s.obstacles) {
          o.x -= s.speed;
        }
        s.obstacles = s.obstacles.filter((o) => o.x + o.w > -20);

        const px = 48;
        const py = s.y;
        for (const o of s.obstacles) {
          const ox = o.x;
          const oy = o.top;
          if (
            px < ox + o.w - 2 &&
            px + PLAYER_W > ox + 2 &&
            py < oy + o.h - 2 &&
            py + PLAYER_H > oy + 2
          ) {
            s.running = false;
            setOver(true);
            break;
          }
        }

        const nextScore = Math.floor(s.distance / 12);
        if (nextScore !== scoreRef.current) {
          scoreRef.current = nextScore;
          if (nextScore - lastScorePaint >= 1) {
            lastScorePaint = nextScore;
            setScore(nextScore);
          }
        }
      }

      for (const o of s.obstacles) {
        ctx.fillStyle = o.kind === "float" ? muted : accent;
        if (o.kind === "float") {
          ctx.globalAlpha = 0.85;
        }
        drawRoundRect(ctx, o.x, o.top, o.w, o.h, 4);
        ctx.globalAlpha = 1;
      }

      const px = 48;
      const py = s.y;
      const bob = s.onGround && s.running ? Math.sin(s.frame / 4) * 1.2 : 0;
      ctx.fillStyle = accent;
      drawRoundRect(ctx, px, py + bob, PLAYER_W, PLAYER_H, 5);
      ctx.fillStyle = surface2;
      ctx.fillRect(px + PLAYER_W - 7, py + bob + 6, 3, 3);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafRef.current);
    };
  }, [paused]);

  React.useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.code === "Space" || e.key === " ") {
        e.preventDefault();
        jump();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [jump]);

  return (
    <div className="relative w-full overflow-hidden rounded-2xl border border-border bg-surface-2">
      <div className="absolute right-3 top-2 z-10 tnum text-sm text-muted">
        {score}
      </div>
      <canvas
        ref={canvasRef}
        width={W}
        height={H}
        className="block w-full h-auto cursor-pointer touch-manipulation"
        onClick={jump}
        onTouchStart={(e) => {
          e.preventDefault();
          jump();
        }}
        role="img"
        aria-label="Runner game. Space or tap to jump."
      />
      {over && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-surface/70 pointer-events-none">
          <p className="text-sm font-medium text-foreground">Game over</p>
          <p className="text-xs text-muted">Space or tap to restart</p>
        </div>
      )}
    </div>
  );
}

/** Dismissible canvas runner. Opens only via parent click; auto-closes when waiting ends. */
export function RunnerGame({ open, waiting, onClose }: OverlayProps) {
  const [doneNote, setDoneNote] = React.useState(false);
  const wasWaiting = React.useRef(false);

  React.useEffect(() => {
    if (waiting) {
      wasWaiting.current = true;
      setDoneNote(false);
      return;
    }
    if (open && wasWaiting.current) {
      setDoneNote(true);
      const t = window.setTimeout(() => {
        onClose();
        setDoneNote(false);
        wasWaiting.current = false;
      }, 1400);
      return () => window.clearTimeout(t);
    }
    wasWaiting.current = false;
  }, [waiting, open, onClose]);

  React.useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 pointer-events-auto"
      role="presentation"
    >
      <div
        className="absolute inset-0 bg-black/55"
        onClick={onClose}
        aria-hidden
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Wait game"
        className={cn(
          "relative z-10 w-full max-w-lg",
          "rounded-3xl border border-border bg-surface shadow-2xl shadow-black/40 p-5 sm:p-6 space-y-4",
          "animate-fade-up"
        )}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <h2 className="text-lg font-semibold tracking-tight text-foreground">
              Territory dash
            </h2>
            <p className="text-sm text-muted">
              Space or tap to jump. Research keeps running behind this.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-8 w-8 rounded-full flex items-center justify-center text-muted hover:text-foreground hover:bg-surface-2 cursor-pointer active:scale-[0.97] transition-transform shrink-0"
            aria-label="Close"
          >
            ✕
          </button>
        </header>

        <GameCanvas paused={doneNote} />

        {doneNote ? (
          <p className="text-sm text-accent font-medium text-center">
            Research done
          </p>
        ) : (
          <p className="text-xs text-muted-2 text-center">
            Endless runner. Collide to restart.
          </p>
        )}
      </div>
    </div>
  );
}
