import React, { useEffect, useRef, useState } from "react";
import { useInView } from "./useInView.js";

function Fireworks({ accent, run }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!run) return;
    const canvas = ref.current;
    const ctx = canvas.getContext("2d");
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let w, h, raf, parts = [];
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    function resize() {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    const colors = [accent, "#ffd36e", "#8ab4ff", "#ff7a98", "#ffffff"];
    function burst() {
      const x = Math.random() * w;
      const y = Math.random() * h * 0.55 + h * 0.08;
      const c = colors[Math.floor(Math.random() * colors.length)];
      const n = 34;
      for (let i = 0; i < n; i++) {
        const a = (Math.PI * 2 * i) / n;
        const s = 1.5 + Math.random() * 3.5;
        parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 1, c });
      }
    }
    let t = 0;
    function frame() {
      t++;
      ctx.fillStyle = "rgba(0,0,0,0.12)";
      ctx.fillRect(0, 0, w, h);
      if (t % (reduce ? 70 : 32) === 0) burst();
      for (const p of parts) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.03;
        p.vx *= 0.99;
        p.life -= 0.012;
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.c;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      parts = parts.filter((p) => p.life > 0);
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);
    window.addEventListener("resize", resize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, [run, accent]);
  return <canvas ref={ref} className="fireworks" aria-hidden="true" />;
}

function Typed({ text, run }) {
  const [shown, setShown] = useState("");
  useEffect(() => {
    if (!run || !text) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      setShown(text);
      return;
    }
    let i = 0;
    const id = setInterval(() => {
      i += 1;
      setShown(text.slice(0, i));
      if (i >= text.length) clearInterval(id);
    }, 28);
    return () => clearInterval(id);
  }, [run, text]);
  return <p className="letter-body">{shown}<span className="type-caret">▍</span></p>;
}

// The closing chapter: fireworks, the handwritten-feeling love letter typed out,
// signed, with a "surprise me again" button that reseeds the whole journey.
export default function Finale({ config, accent, onReplay }) {
  const [ref, inView] = useInView({ threshold: 0.3 });
  const years = config.years;
  const yw = years === 1 ? "year" : "years";
  const yearsLead = years != null ? `${years} ${yw} in, and ` : "";
  const letter =
    config.message ||
    `Happy anniversary, ${config.partner2 || "my love"}. ${yearsLead}every day with you is still my favourite one. Here's to all the ones still coming. — ${config.partner1 || "yours, always"}`;

  return (
    <section ref={ref} className="scene finale-scene">
      <Fireworks accent={accent} run={inView} />
      <div className="finale-card glass">
        <div className="finale-seal">♥</div>
        <h2 className="finale-title">
          {years != null ? `${years} ${yw}, and counting` : "to us"}
        </h2>
        <Typed text={letter} run={inView} />
        {config.message && (
          <p className="letter-sign">— {config.partner1 || "with all my love"}</p>
        )}
        <button className="replay-btn no-spray" onClick={onReplay}>
          ✨ surprise me again
        </button>
        <p className="finale-foot">
          {years != null ? `${years} ${yw} of us · ` : ""}
          {config.partner1} &amp; {config.partner2}
        </p>
      </div>
    </section>
  );
}
