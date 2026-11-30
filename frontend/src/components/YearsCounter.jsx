import React, { useEffect, useRef, useState } from "react";
import { useInView } from "./useInView.js";

function useCountUp(target, run, ms = 1400) {
  const [val, setVal] = useState(0);
  const raf = useRef(0);
  useEffect(() => {
    if (!run || target == null) return;
    const start = performance.now();
    const tick = (now) => {
      const p = Math.min((now - start) / ms, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      setVal(Math.round(eased * target));
      if (p < 1) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [run, target, ms]);
  return val;
}

// Anchor = midnight IST (UTC+5:30) on the anniversary date. Returned as an
// absolute instant, so the live elapsed time is correct no matter which
// timezone the viewer's phone is in.
function istStartMs(anniversaryDate) {
  if (!anniversaryDate) return null;
  const t = Date.parse(`${anniversaryDate}T00:00:00+05:30`);
  return Number.isNaN(t) ? null : t;
}

// Live, every-second elapsed time since the anniversary began.
function useLiveElapsed(anniversaryDate) {
  const startMs = istStartMs(anniversaryDate);
  const compute = () => {
    if (startMs == null) return null;
    let total = Math.floor((Date.now() - startMs) / 1000);
    if (total < 0) total = 0;
    return {
      days: Math.floor(total / 86400),
      hours: Math.floor(total / 3600) % 24,
      minutes: Math.floor(total / 60) % 60,
      seconds: total % 60,
    };
  };
  const [t, setT] = useState(compute);
  useEffect(() => {
    if (startMs == null) return;
    setT(compute());
    const id = setInterval(() => setT(compute()), 1000);
    return () => clearInterval(id);
  }, [startMs]);
  return t;
}

const pad = (n) => String(n).padStart(2, "0");

// The living counter: whole years together (auto-computed from the date), a
// live days : hours : minutes : seconds ticker (IST-anchored), and a countdown
// to the next anniversary.
export default function YearsCounter({ years, days, nextInDays, anniversaryDate }) {
  const [ref, inView] = useInView({ threshold: 0.4 });
  const y = useCountUp(years ?? 0, inView, 1200);
  const live = useLiveElapsed(anniversaryDate);

  return (
    <div ref={ref} className="counter">
      <div className="counter-main">
        <span className="counter-num">{y}</span>
        <span className="counter-label">{years === 1 ? "year" : "years"} of us</span>
      </div>

      {live && (
        <div className="ticker" aria-label="time together">
          <div className="tick-unit">
            <strong>{live.days.toLocaleString()}</strong>
            <span>days</span>
          </div>
          <i className="tick-sep">:</i>
          <div className="tick-unit">
            <strong>{pad(live.hours)}</strong>
            <span>hrs</span>
          </div>
          <i className="tick-sep">:</i>
          <div className="tick-unit">
            <strong>{pad(live.minutes)}</strong>
            <span>min</span>
          </div>
          <i className="tick-sep">:</i>
          <div className="tick-unit">
            <strong>{pad(live.seconds)}</strong>
            <span>sec</span>
          </div>
        </div>
      )}

      <div className="counter-sub">
        {!live && days != null && (
          <div>
            <strong>{Number(days).toLocaleString()}</strong>
            <span>days together</span>
          </div>
        )}
        {nextInDays != null && (
          <div>
            <strong>{nextInDays === 0 ? "today 🎉" : nextInDays}</strong>
            <span>{nextInDays === 0 ? "it's today!" : "days to the next"}</span>
          </div>
        )}
      </div>
    </div>
  );
}
