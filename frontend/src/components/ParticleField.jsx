import React, { useEffect, useRef } from "react";

// A single full-screen canvas that renders the current "mood". The mode can
// change as the viewer scrolls between scenes; particles rebuild smoothly.
export default function ParticleField({ mode = "stars", accent = "#ff6ec7" }) {
  const canvasRef = useRef(null);
  const modeRef = useRef(mode);
  const accentRef = useRef(accent);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);
  useEffect(() => {
    accentRef.current = accent;
  }, [accent]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0;
    let h = 0;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let particles = [];
    let raf = 0;
    let builtFor = null;

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    const rand = (a, b) => a + Math.random() * (b - a);

    function count(m) {
      const base = Math.min(w, 520) / 520;
      const n = { petals: 26, stars: 90, fireflies: 34, hearts: 22, bokeh: 24, snow: 70 }[m] || 50;
      return Math.round(n * base * (reduce ? 0.35 : 1));
    }

    function build(m) {
      builtFor = m;
      const n = count(m);
      particles = Array.from({ length: n }, () => spawn(m));
    }

    function spawn(m) {
      const base = {
        x: rand(0, w),
        y: rand(0, h),
        r: rand(1, 4),
        vx: rand(-0.2, 0.2),
        vy: rand(0.2, 0.9),
        a: rand(0.2, 0.9),
        rot: rand(0, Math.PI * 2),
        vr: rand(-0.02, 0.02),
        phase: rand(0, Math.PI * 2),
      };
      if (m === "stars") return { ...base, vy: 0, vx: 0, r: rand(0.4, 1.8), tw: rand(0.005, 0.02) };
      if (m === "fireflies") return { ...base, vx: rand(-0.3, 0.3), vy: rand(-0.3, 0.3), r: rand(1, 2.4) };
      if (m === "bokeh") return { ...base, r: rand(8, 36), vy: rand(-0.15, -0.4), a: rand(0.04, 0.16) };
      if (m === "petals") return { ...base, r: rand(5, 11), vy: rand(0.4, 1.1), sway: rand(0.4, 1.3) };
      if (m === "hearts") return { ...base, r: rand(6, 14), vy: rand(-0.4, -1), a: rand(0.4, 0.9), sway: rand(0.4, 1.2) };
      if (m === "snow") return { ...base, r: rand(4, 9), vy: rand(0.5, 1.4), sway: rand(0.3, 1.1) };
      return base;
    }

    function heartPath(p, s) {
      ctx.beginPath();
      ctx.moveTo(0, s * 0.3);
      ctx.bezierCurveTo(0, -s * 0.2, -s, -s * 0.2, -s, s * 0.3);
      ctx.bezierCurveTo(-s, s * 0.8, 0, s, 0, s * 1.3);
      ctx.bezierCurveTo(0, s, s, s * 0.8, s, s * 0.3);
      ctx.bezierCurveTo(s, -s * 0.2, 0, -s * 0.2, 0, s * 0.3);
      ctx.closePath();
    }

    let t = 0;
    function frame() {
      t += 1;
      const m = modeRef.current;
      const col = accentRef.current;
      if (m !== builtFor) build(m);
      ctx.clearRect(0, 0, w, h);

      for (const p of particles) {
        if (m === "stars") {
          const tw = 0.5 + 0.5 * Math.sin(t * p.tw + p.phase);
          ctx.globalAlpha = p.a * tw;
          ctx.fillStyle = Math.random() < 0.004 ? col : "#ffffff";
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
          continue;
        }
        if (m === "fireflies") {
          p.x += p.vx + Math.sin(t * 0.01 + p.phase) * 0.3;
          p.y += p.vy + Math.cos(t * 0.013 + p.phase) * 0.3;
          const glow = 0.4 + 0.6 * Math.sin(t * 0.04 + p.phase);
          ctx.globalAlpha = Math.max(0, glow) * 0.9;
          ctx.fillStyle = col;
          ctx.shadowBlur = 12;
          ctx.shadowColor = col;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
          wrap(p);
          continue;
        }
        if (m === "bokeh") {
          p.y += p.vy;
          p.x += Math.sin(t * 0.005 + p.phase) * 0.2;
          ctx.globalAlpha = p.a;
          const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
          g.addColorStop(0, col);
          g.addColorStop(1, "transparent");
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
          wrap(p);
          continue;
        }
        // petals / hearts / snow — drifting shapes
        p.y += p.vy;
        p.x += Math.sin(t * 0.01 + p.phase) * (p.sway || 0.5);
        p.rot += p.vr;
        ctx.globalAlpha = p.a;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        if (m === "hearts") {
          ctx.fillStyle = col;
          heartPath(p, p.r);
          ctx.fill();
        } else if (m === "petals") {
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.ellipse(0, 0, p.r * 0.6, p.r, 0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = "rgba(255,255,255,0.85)";
          ctx.beginPath();
          ctx.arc(0, 0, p.r * 0.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
        wrap(p);
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(frame);
    }

    function wrap(p) {
      if (p.y > h + 30) {
        p.y = -20;
        p.x = rand(0, w);
      }
      if (p.y < -30) {
        p.y = h + 20;
        p.x = rand(0, w);
      }
      if (p.x > w + 30) p.x = -20;
      if (p.x < -30) p.x = w + 20;
    }

    resize();
    build(modeRef.current);
    raf = requestAnimationFrame(frame);
    window.addEventListener("resize", resize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return <canvas ref={canvasRef} className="particle-field" aria-hidden="true" />;
}
