import React from "react";

export default function Landing({ config, navigate, notReady }) {
  const ready = config?.ready;
  return (
    <div className="landing">
      <div className="landing-glow" />
      <div className="landing-inner">
        <p className="landing-kicker">Humsafar</p>
        <h1 className="landing-title">
          a surprise that's never
          <br /> the same twice
        </h1>
        <p className="landing-copy">
          A private, scroll-through love letter — your photos, your song, your words —
          wrapped in animations that reshuffle every single time it opens.
        </p>

        {notReady && (
          <div className="landing-note">
            Almost there — add names, a date and a few photos first.
          </div>
        )}

        <div className="landing-actions">
          {ready && (
            <button className="btn-primary" onClick={() => navigate("/experience")}>
              ♥ open the surprise
            </button>
          )}
          <button
            className={ready ? "btn-ghost" : "btn-primary"}
            onClick={() => navigate("/setup")}
          >
            {ready ? "edit it" : "create it"}
          </button>
        </div>

        {ready && (
          <p className="landing-share">
            Share this exact link with her on her phone — tap to begin.
          </p>
        )}
      </div>
    </div>
  );
}
