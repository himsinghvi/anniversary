import React, { useMemo, useState } from "react";
import { buildJourney } from "../lib/choreography.js";
import { randomSeed } from "../lib/rng.js";
import { yearsTogether, nextAnniversaryInDays } from "../lib/years.js";
import ParticleField from "../components/ParticleField.jsx";
import TapSurprise from "../components/TapSurprise.jsx";
import MusicPlayer from "../components/MusicPlayer.jsx";
import OpeningGate from "../components/OpeningGate.jsx";
import Scene from "../components/Scene.jsx";
import Finale from "../components/Finale.jsx";

export default function Experience({ config: rawConfig, navigate }) {
  // Prefer the IST-anchored, client-side year so the experience matches the
  // setup screen and the live ticker (the server computes in UTC, which can be
  // a day behind near the anniversary). Fall back to the API value only if we
  // can't compute it (e.g. no date).
  const config = useMemo(() => {
    const years = yearsTogether(rawConfig.anniversary_date) ?? rawConfig.years;
    const nextIn = nextAnniversaryInDays(rawConfig.anniversary_date) ?? rawConfig.next_in_days;
    return { ...rawConfig, years, next_in_days: nextIn };
  }, [rawConfig]);

  // A fresh seed per mount → a different journey. ?seed=123 pins a specific one.
  const initialSeed = useMemo(() => {
    const q = new URLSearchParams(window.location.search).get("seed");
    return q && /^\d+$/.test(q) ? Number(q) >>> 0 : randomSeed();
  }, []);
  const [seed, setSeed] = useState(initialSeed);
  const journey = useMemo(() => buildJourney(config, seed), [config, seed]);

  const [opened, setOpened] = useState(false);
  const [mood, setMood] = useState({
    particle: journey.scenes[0]?.particle || "stars",
    palette: journey.scenes[0]?.palette,
  });

  const palette = mood.palette || journey.scenes[0]?.palette;
  const bg = palette
    ? `radial-gradient(130% 120% at 50% 0%, ${palette.bg[2]} 0%, ${palette.bg[1]} 45%, ${palette.bg[0]} 100%)`
    : "#140a24";

  const onActive = (scene) => setMood({ particle: scene.particle, palette: scene.palette });

  const replay = () => {
    const next = randomSeed();
    setSeed(next);
    setMood({
      particle: "hearts",
      palette: journey.scenes[0]?.palette,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="experience" style={{ background: bg }}>
      <div className="bg-wash" />
      <ParticleField mode={mood.particle} accent={palette?.accent || "#ff6ec7"} />
      <MusicPlayer music={config.music} started={opened} />
      {opened && <TapSurprise accent={palette?.accent || "#ff6ec7"} />}

      {!opened && (
        <OpeningGate type={journey.gate} config={config} onOpen={() => setOpened(true)} />
      )}

      {opened && (
        <main className="scroll" key={seed}>
          {journey.scenes.map((scene, i) =>
            scene.kind === "finale" ? (
              <Finale
                key={`finale-${i}`}
                config={config}
                accent={scene.palette.accent}
                onReplay={replay}
              />
            ) : (
              <Scene key={i} scene={scene} config={config} index={i} onActive={onActive} />
            )
          )}
          <button className="edit-link no-spray" onClick={() => navigate("/setup")}>
            edit this surprise
          </button>
        </main>
      )}
    </div>
  );
}
