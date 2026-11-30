import React, { useState } from "react";

// The tap-to-begin gate. One of four reveals is chosen by the choreography
// (so even the way it opens differs between visits). The tap is what unlocks
// audio autoplay on mobile, so music starts exactly here.
export default function OpeningGate({ type = "envelope", config, onOpen }) {
  const [opening, setOpening] = useState(false);
  const to = config?.partner2 || "my love";

  const start = () => {
    if (opening) return;
    setOpening(true);
    setTimeout(onOpen, 1100);
  };

  return (
    <div className={`gate gate-${type} ${opening ? "is-opening" : ""}`} onClick={start}>
      <div className="gate-visual">
        {type === "envelope" && (
          <div className="env">
            <div className="env-flap" />
            <div className="env-body" />
            <div className="env-heart">♥</div>
          </div>
        )}
        {type === "gift" && (
          <div className="giftbox">
            <div className="gift-lid" />
            <div className="gift-base" />
            <div className="gift-ribbon-v" />
            <div className="gift-bow">🎀</div>
          </div>
        )}
        {type === "curtain" && (
          <>
            <div className="curtain curtain-l" />
            <div className="curtain curtain-r" />
          </>
        )}
        {type === "starfield" && <div className="gate-orb">✨</div>}
      </div>

      <div className="gate-copy">
        <p className="gate-kicker">a little something for</p>
        <h1 className="gate-name">{to}</h1>
        <button className="gate-btn no-spray" onClick={(e) => { e.stopPropagation(); start(); }}>
          {type === "envelope" && "open the letter"}
          {type === "gift" && "unwrap it"}
          {type === "curtain" && "draw the curtains"}
          {type === "starfield" && "make a wish"}
        </button>
        <p className="gate-hint">tap anywhere · best with sound on 🎧</p>
      </div>
    </div>
  );
}
