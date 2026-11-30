import React, { useEffect } from "react";
import { useInView } from "./useInView.js";
import YearsCounter from "./YearsCounter.jsx";
import Scratch from "./Scratch.jsx";

function Photo({ scene }) {
  const { photo, layout, reveal } = scene;
  const style = { "--tilt": `${scene.tiltRange || 6}deg` };
  return (
    <figure className={`photo-frame layout-${layout} reveal-${reveal}`} style={style}>
      <div className="photo-inner">
        {photo?.url ? (
          <img src={photo.url} alt={photo.caption || "a memory"} loading="lazy" />
        ) : (
          <div className="photo-fallback">💞</div>
        )}
      </div>
      {photo?.caption && <figcaption>{photo.caption}</figcaption>}
    </figure>
  );
}

export default function Scene({ scene, config, index, onActive }) {
  const [ref, inView] = useInView({ threshold: 0.35, once: false });

  useEffect(() => {
    if (inView) onActive(scene);
  }, [inView]);

  const p = scene.palette;
  const styleVars = {
    "--accent": p.accent,
    "--ink": p.ink,
  };

  return (
    <section
      ref={ref}
      className={`scene scene-${scene.kind} ${inView ? "active" : ""}`}
      style={styleVars}
    >
      {scene.kind === "hero" && (
        <div className="hero">
          <p className="hero-kicker">the story of</p>
          <h1 className="hero-names">
            <span>{config.partner1 || "us"}</span>
            <em>&amp;</em>
            <span>{config.partner2 || ""}</span>
          </h1>
          {config.title && <p className="hero-sub">{config.title}</p>}
          <YearsCounter
            years={config.years}
            days={config.days}
            nextInDays={config.next_in_days}
            anniversaryDate={config.anniversary_date}
          />
          <div className="scroll-cue">
            <span>scroll</span>
            <i>⌄</i>
          </div>
        </div>
      )}

      {scene.kind === "photo" && (
        <div className={`scene-wrap ${inView ? "in" : ""}`}>
          <Photo scene={scene} />
        </div>
      )}

      {scene.kind === "interlude" && (
        <div className={`interlude ${inView ? "in" : ""}`}>
          <span className="quote-mark">“</span>
          <p>{scene.text}</p>
        </div>
      )}

      {scene.kind === "reasons" && (
        <div className={`reasons ${inView ? "in" : ""}`}>
          <h3>reasons i love you</h3>
          <ul>
            {scene.reasons.map((r, i) => (
              <li key={i} style={{ "--d": `${i * 0.12}s` }}>
                <span>♥</span> {r}
              </li>
            ))}
          </ul>
        </div>
      )}

      {scene.kind === "scratch" && (
        <div className={`scratch-scene ${inView ? "in" : ""}`}>
          <h3>a hidden one for you</h3>
          <Scratch photo={scene.photo} accent={p.accent} />
        </div>
      )}
    </section>
  );
}
