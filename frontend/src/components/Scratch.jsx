import React, { useEffect, useRef, useState } from "react";

// A scratch-to-reveal surprise: a foil layer over a hidden photo that the
// viewer rubs away with a finger. Reveals automatically once enough is cleared.
export default function Scratch({ photo, accent = "#ff6ec7", label = "scratch to reveal 💛" }) {
  const canvasRef = useRef(null);
  const [revealed, setRevealed] = useState(false);
  const drawing = useRef(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);

    // foil
    const g = ctx.createLinearGradient(0, 0, rect.width, rect.height);
    g.addColorStop(0, accent);
    g.addColorStop(0.5, "#2a1240");
    g.addColorStop(1, accent);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, rect.width, rect.height);
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.font = "600 18px Outfit, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(label, rect.width / 2, rect.height / 2);
    ctx.globalCompositeOperation = "destination-out";

    const pos = (e) => {
      const r = canvas.getBoundingClientRect();
      const p = e.touches ? e.touches[0] : e;
      return { x: p.clientX - r.left, y: p.clientY - r.top };
    };
    const scratch = (e) => {
      if (!drawing.current) return;
      const { x, y } = pos(e);
      ctx.beginPath();
      ctx.arc(x, y, 26, 0, Math.PI * 2);
      ctx.fill();
      checkCleared();
    };
    let checked = false;
    function checkCleared() {
      if (checked) return;
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      let clear = 0;
      for (let i = 3; i < data.length; i += 40) if (data[i] === 0) clear++;
      if (clear / (data.length / 40) > 0.5) {
        checked = true;
        setRevealed(true);
      }
    }

    const down = (e) => {
      drawing.current = true;
      scratch(e);
    };
    const up = () => (drawing.current = false);

    canvas.addEventListener("mousedown", down);
    canvas.addEventListener("mousemove", scratch);
    window.addEventListener("mouseup", up);
    canvas.addEventListener("touchstart", down, { passive: true });
    canvas.addEventListener("touchmove", scratch, { passive: true });
    window.addEventListener("touchend", up);
    return () => {
      canvas.removeEventListener("mousedown", down);
      canvas.removeEventListener("mousemove", scratch);
      window.removeEventListener("mouseup", up);
      canvas.removeEventListener("touchstart", down);
      canvas.removeEventListener("touchmove", scratch);
      window.removeEventListener("touchend", up);
    };
  }, [accent, label]);

  return (
    <div className={`scratch ${revealed ? "revealed" : ""}`}>
      {photo?.url ? (
        <img src={photo.url} alt={photo.caption || "a memory"} />
      ) : (
        <div className="scratch-fallback">💞</div>
      )}
      <canvas ref={canvasRef} className="scratch-foil no-spray" />
      {photo?.caption && revealed && <p className="scratch-cap">{photo.caption}</p>}
    </div>
  );
}
