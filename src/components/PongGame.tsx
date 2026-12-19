"use client";

import { useEffect, useRef, useState } from "react";

const VIEW_W = 800;
const VIEW_H = 600;
const PADDLE_W = 14;
const PADDLE_H = 88;
const PADDLE_INSET = 40;
const BALL_SIZE = 12;
const WIN_SCORE = 7;
const PLAYER_SPEED = 720;
const CPU_SPEED = 360;
const BALL_START_SPEED = 370;
const BALL_MAX_SPEED = 780;

type PongPhase = "serve" | "play" | "point" | "over";

type PongUi = {
  phase: PongPhase;
  player: number;
  cpu: number;
};

function clamp(v: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, v));
}

export function PongGame({ accent, muted }: { accent: string; muted: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mutedRef = useRef(muted);
  mutedRef.current = muted;
  const [ui, setUi] = useState<PongUi>({ phase: "serve", player: 0, cpu: 0 });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const game = {
      phase: "serve" as PongPhase,
      timer: 0.9,
      playerY: VIEW_H / 2,
      cpuY: VIEW_H / 2,
      pointerY: null as number | null,
      keys: new Set<string>(),
      scoreP: 0,
      scoreC: 0,
      serveDir: (Math.random() < 0.5 ? -1 : 1) as 1 | -1,
      ball: { x: VIEW_W / 2, y: VIEW_H / 2, vx: 0, vy: 0 },
      trail: [] as Array<{ x: number; y: number }>,
    };

    let audioCtx: AudioContext | null = null;
    const beep = (freq: number, dur: number, vol = 0.03) => {
      if (mutedRef.current) return;
      try {
        if (!audioCtx) audioCtx = new AudioContext();
        if (audioCtx.state === "suspended") void audioCtx.resume();
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = "square";
        osc.frequency.value = freq;
        const now = audioCtx.currentTime;
        gain.gain.setValueAtTime(vol, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now);
        osc.stop(now + dur + 0.02);
      } catch {
        // audio is a nicety; ignore blocked or unsupported contexts
      }
    };

    let rafId = 0;
    let lastTime = performance.now();
    let lastUi = "";

    const syncUi = () => {
      const key = `${game.phase}:${game.scoreP}:${game.scoreC}`;
      if (key === lastUi) return;
      lastUi = key;
      setUi({ phase: game.phase, player: game.scoreP, cpu: game.scoreC });
    };

    const resetBall = () => {
      game.ball.x = VIEW_W / 2;
      game.ball.y = VIEW_H / 2;
      game.ball.vx = 0;
      game.ball.vy = 0;
      game.trail = [];
    };

    const launch = () => {
      const angle = (Math.random() * 0.44 - 0.22) * Math.PI;
      game.ball.vx = Math.cos(angle) * BALL_START_SPEED * game.serveDir;
      game.ball.vy = Math.sin(angle) * BALL_START_SPEED;
      game.phase = "play";
      syncUi();
    };

    const startMatch = () => {
      game.scoreP = 0;
      game.scoreC = 0;
      game.playerY = VIEW_H / 2;
      game.cpuY = VIEW_H / 2;
      game.pointerY = null;
      game.serveDir = Math.random() < 0.5 ? -1 : 1;
      resetBall();
      game.phase = "serve";
      game.timer = 0.9;
      syncUi();
    };

    const scorePoint = (playerScored: boolean) => {
      if (playerScored) game.scoreP += 1;
      else game.scoreC += 1;
      beep(playerScored ? 540 : 170, 0.2, 0.04);
      resetBall();
      if (game.scoreP >= WIN_SCORE || game.scoreC >= WIN_SCORE) {
        game.phase = "over";
        beep(game.scoreP > game.scoreC ? 660 : 110, 0.35, 0.045);
      } else {
        game.phase = "point";
        game.timer = 0.95;
        game.serveDir = playerScored ? 1 : -1;
      }
      syncUi();
    };

    const bounce = (byPlayer: boolean) => {
      const center = byPlayer ? game.playerY : game.cpuY;
      const rel = clamp((game.ball.y - center) / (PADDLE_H / 2), -1, 1);
      const speed = Math.min(BALL_MAX_SPEED, Math.hypot(game.ball.vx, game.ball.vy) * 1.055 + 12);
      const angle = rel * (Math.PI / 3);
      const dir = byPlayer ? 1 : -1;
      game.ball.vx = Math.cos(angle) * speed * dir;
      game.ball.vy = Math.sin(angle) * speed;
      game.ball.x = byPlayer
        ? PADDLE_INSET + PADDLE_W + BALL_SIZE / 2
        : VIEW_W - PADDLE_INSET - PADDLE_W - BALL_SIZE / 2;
      beep(byPlayer ? 330 : 290, 0.045, 0.028);
    };

    const step = (dt: number) => {
      if (game.phase === "serve") {
        game.timer -= dt;
        if (game.timer <= 0) launch();
      } else if (game.phase === "point") {
        game.timer -= dt;
        if (game.timer <= 0) {
          resetBall();
          game.phase = "serve";
          game.timer = 0.6;
          syncUi();
        }
      } else if (game.phase === "play") {
        const up = game.keys.has("ArrowUp") || game.keys.has("w") || game.keys.has("W");
        const down = game.keys.has("ArrowDown") || game.keys.has("s") || game.keys.has("S");
        if (up || down) {
          game.playerY += ((down ? 1 : 0) - (up ? 1 : 0)) * PLAYER_SPEED * dt;
        } else if (game.pointerY !== null) {
          const diff = game.pointerY - game.playerY;
          const maxMove = PLAYER_SPEED * 1.25 * dt;
          game.playerY += clamp(diff, -maxMove, maxMove);
        }
        game.playerY = clamp(game.playerY, PADDLE_H / 2, VIEW_H - PADDLE_H / 2);

        const cpuTarget =
          game.ball.vx > 0 ? game.ball.y : VIEW_H / 2 + (game.ball.y - VIEW_H / 2) * 0.55;
        game.cpuY += clamp(cpuTarget - game.cpuY, -CPU_SPEED * dt, CPU_SPEED * dt);
        game.cpuY = clamp(game.cpuY, PADDLE_H / 2, VIEW_H - PADDLE_H / 2);

        game.ball.x += game.ball.vx * dt;
        game.ball.y += game.ball.vy * dt;
        game.trail.push({ x: game.ball.x, y: game.ball.y });
        if (game.trail.length > 9) game.trail.shift();

        if (game.ball.y - BALL_SIZE / 2 <= 0) {
          game.ball.y = BALL_SIZE / 2;
          game.ball.vy = Math.abs(game.ball.vy);
          beep(430, 0.03, 0.022);
        } else if (game.ball.y + BALL_SIZE / 2 >= VIEW_H) {
          game.ball.y = VIEW_H - BALL_SIZE / 2;
          game.ball.vy = -Math.abs(game.ball.vy);
          beep(430, 0.03, 0.022);
        }

        const pRight = PADDLE_INSET + PADDLE_W;
        if (
          game.ball.vx < 0 &&
          game.ball.x - BALL_SIZE / 2 <= pRight &&
          game.ball.x + BALL_SIZE / 2 >= PADDLE_INSET &&
          game.ball.y + BALL_SIZE / 2 >= game.playerY - PADDLE_H / 2 &&
          game.ball.y - BALL_SIZE / 2 <= game.playerY + PADDLE_H / 2
        ) {
          bounce(true);
        }
        const cLeft = VIEW_W - PADDLE_INSET - PADDLE_W;
        if (
          game.ball.vx > 0 &&
          game.ball.x + BALL_SIZE / 2 >= cLeft &&
          game.ball.x - BALL_SIZE / 2 <= VIEW_W - PADDLE_INSET &&
          game.ball.y + BALL_SIZE / 2 >= game.cpuY - PADDLE_H / 2 &&
          game.ball.y - BALL_SIZE / 2 <= game.cpuY + PADDLE_H / 2
        ) {
          bounce(false);
        }

        if (game.ball.x < -BALL_SIZE * 2) {
          scorePoint(false);
        } else if (game.ball.x > VIEW_W + BALL_SIZE * 2) {
          scorePoint(true);
        }
      }
    };

    const draw = () => {
      const w = canvas.width;
      const h = canvas.height;
      if (w <= 0 || h <= 0) return;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = "#04080c";
      ctx.fillRect(0, 0, w, h);
      ctx.setTransform(w / VIEW_W, 0, 0, h / VIEW_H, 0, 0);

      const glow = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, 40, VIEW_W / 2, VIEW_H / 2, 520);
      glow.addColorStop(0, "rgba(255,255,255,0.05)");
      glow.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);

      ctx.strokeStyle = "rgba(240,252,255,0.2)";
      ctx.lineWidth = 4;
      ctx.setLineDash([16, 20]);
      ctx.beginPath();
      ctx.moveTo(VIEW_W / 2, 26);
      ctx.lineTo(VIEW_W / 2, VIEW_H - 26);
      ctx.stroke();
      ctx.setLineDash([]);

      for (let i = 0; i < game.trail.length; i += 1) {
        const t = (i + 1) / game.trail.length;
        const p = game.trail[i];
        ctx.fillStyle = `rgba(234,252,255,${(t * 0.16).toFixed(3)})`;
        ctx.fillRect(p.x - BALL_SIZE / 2, p.y - BALL_SIZE / 2, BALL_SIZE, BALL_SIZE);
      }

      ctx.fillStyle = "#ecfdff";
      ctx.shadowColor = accent;
      ctx.shadowBlur = 18;
      ctx.fillRect(PADDLE_INSET, game.playerY - PADDLE_H / 2, PADDLE_W, PADDLE_H);
      ctx.fillRect(
        VIEW_W - PADDLE_INSET - PADDLE_W,
        game.cpuY - PADDLE_H / 2,
        PADDLE_W,
        PADDLE_H,
      );
      if (game.phase === "play" || game.phase === "serve") {
        ctx.fillRect(game.ball.x - BALL_SIZE / 2, game.ball.y - BALL_SIZE / 2, BALL_SIZE, BALL_SIZE);
      }
      ctx.shadowBlur = 0;
    };

    const frame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      step(dt);
      draw();
      rafId = requestAnimationFrame(frame);
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.max(1, Math.round(rect.width * dpr));
      const h = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
    };
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    resize();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key;
      if (k === "ArrowUp" || k === "ArrowDown" || k === "ArrowLeft" || k === "ArrowRight" || k === " ") {
        e.preventDefault();
      }
      if (k === " " || k === "Enter") {
        if (game.phase === "over") startMatch();
        else if (game.phase === "serve") game.timer = Math.min(game.timer, 0.04);
        return;
      }
      if (
        k === "ArrowUp" ||
        k === "ArrowDown" ||
        k === "ArrowLeft" ||
        k === "ArrowRight" ||
        k === "w" ||
        k === "W" ||
        k === "s" ||
        k === "S"
      ) {
        game.keys.add(k);
        game.pointerY = null;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      game.keys.delete(e.key);
    };
    const onBlur = () => game.keys.clear();
    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      if (rect.height <= 0) return;
      game.pointerY = clamp(((e.clientY - rect.top) / rect.height) * VIEW_H, 0, VIEW_H);
      game.keys.clear();
    };
    const onPointerDown = (e: PointerEvent) => {
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {}
      onPointerMove(e);
      if (game.phase === "over") startMatch();
      else if (game.phase === "serve") game.timer = Math.min(game.timer, 0.04);
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    window.addEventListener("resize", resize);
    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerdown", onPointerDown);

    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("resize", resize);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerdown", onPointerDown);
      if (audioCtx) {
        try {
          void audioCtx.close();
        } catch {}
      }
    };
  }, [accent]);

  return (
    <div
      data-crt-pong
      data-crt-pong-phase={ui.phase}
      data-crt-pong-score-p={ui.player}
      data-crt-pong-score-c={ui.cpu}
      className="relative h-full w-full overflow-hidden bg-[#04080c]"
    >
      <canvas
        ref={canvasRef}
        data-crt-pong-canvas
        className="absolute inset-0 z-0 block h-full w-full touch-none"
      />
      <div className="pointer-events-none absolute left-[5.5%] top-[5.5%] z-10 flex items-center gap-2 font-mono text-[0.6rem] font-bold uppercase tracking-[0.16em] text-white/85 sm:text-[0.72rem]">
        <span aria-hidden className="size-1.5 rounded-full bg-white" />
        pong
      </div>
      <div className="pointer-events-none absolute inset-x-0 top-[7%] z-10 flex items-start justify-center gap-[13cqw] font-mono leading-none text-white/90">
        <span
          className="text-[10cqw] font-bold tabular-nums"
          style={{ textShadow: `0 0 0.25em ${accent}` }}
        >
          {ui.player}
        </span>
        <span
          className="text-[10cqw] font-bold tabular-nums"
          style={{ textShadow: `0 0 0.25em ${accent}` }}
        >
          {ui.cpu}
        </span>
      </div>
      {ui.phase === "over" ? (
        <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center gap-[2cqw] bg-black/55 text-center">
          <div
            className="font-mono text-[8cqw] font-extrabold uppercase tracking-[0.08em] text-white"
            style={{ textShadow: `0 0 0.3em ${accent}` }}
          >
            {ui.player > ui.cpu ? "you win" : "cpu wins"}
          </div>
          <div className="font-mono text-[2.6cqw] font-bold uppercase tracking-[0.16em] text-white/80">
            click or press space to play again
          </div>
        </div>
      ) : null}
      <div className="pointer-events-none absolute inset-x-0 bottom-[4.5%] z-10 text-center font-mono text-[0.55rem] font-bold uppercase tracking-[0.14em] text-white/55 sm:text-[0.66rem]">
        <span className="sm:hidden">drag · tap serve · button exits</span>
        <span className="hidden sm:inline">mouse or ↑↓ to move · space to serve · esc to exit</span>
      </div>
    </div>
  );
}
