import React, { useEffect, useRef, useState } from "react";

const EMOJIS = ["♥", "💕", "✨", "🌸", "💫", "🌷"];

// Taps anywhere spray little hearts from the touch point; a phone shake throws
// a burst of confetti. Pure flourish — the unpredictable "surprise at every
// scroll / touch" the brief asked for.
export default function TapSurprise({ accent = "#ff6ec7" }) {
  const [items, setItems] = useState([]);
  const idRef = useRef(0);

  useEffect(() => {
    function spawnAt(x, y, n, spread) {
      const next = [];
      for (let i = 0; i < n; i++) {
        const id = idRef.current++;
        const ang = (Math.PI * 2 * i) / n + Math.random();
        const dist = spread * (0.4 + Math.random());
        next.push({
          id,
          x,
          y,
          dx: Math.cos(ang) * dist,
          dy: Math.sin(ang) * dist - spread,
          e: EMOJIS[Math.floor(Math.random() * EMOJIS.length)],
          s: 0.8 + Math.random() * 1.1,
          rot: (Math.random() - 0.5) * 60,
        });
      }
      setItems((cur) => [...cur, ...next]);
      const ids = next.map((n2) => n2.id);
      setTimeout(() => setItems((cur) => cur.filter((it) => !ids.includes(it.id))), 1500);
    }

    function onPointer(e) {
      const t = e.target;
      if (t && typeof t.closest === "function" &&
          t.closest("button, a, input, textarea, label, .no-spray")) {
        return;
      }
      spawnAt(e.clientX, e.clientY, 5, 90);
    }

    let lastShake = 0;
    function onMotion(e) {
      const a = e.accelerationIncludingGravity;
      if (!a) return;
      const mag = Math.abs(a.x || 0) + Math.abs(a.y || 0) + Math.abs(a.z || 0);
      const now = Date.now();
      if (mag > 32 && now - lastShake > 1200) {
        lastShake = now;
        spawnAt(window.innerWidth / 2, window.innerHeight * 0.4, 18, 220);
      }
    }

    window.addEventListener("pointerdown", onPointer);
    window.addEventListener("devicemotion", onMotion);
    return () => {
      window.removeEventListener("pointerdown", onPointer);
      window.removeEventListener("devicemotion", onMotion);
    };
  }, []);

  return (
    <div className="tap-layer" aria-hidden="true">
      {items.map((it) => (
        <span
          key={it.id}
          className="tap-heart"
          style={{
            left: it.x,
            top: it.y,
            color: accent,
            "--dx": `${it.dx}px`,
            "--dy": `${it.dy}px`,
            "--s": it.s,
            "--rot": `${it.rot}deg`,
          }}
        >
          {it.e}
        </span>
      ))}
    </div>
  );
}
