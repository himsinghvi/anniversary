import React, { useEffect, useRef, useState } from "react";

function youTubeId(url) {
  if (!url) return "";
  const m = url.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/
  );
  if (m) return m[1];
  if (/^[A-Za-z0-9_-]{11}$/.test(url.trim())) return url.trim();
  return "";
}

let ytApiPromise = null;
function loadYT() {
  if (window.YT && window.YT.Player) return Promise.resolve(window.YT);
  if (ytApiPromise) return ytApiPromise;
  ytApiPromise = new Promise((resolve) => {
    const tag = document.createElement("script");
    tag.src = "https://www.youtube.com/iframe_api";
    document.head.appendChild(tag);
    window.onYouTubeIframeAPIReady = () => resolve(window.YT);
  });
  return ytApiPromise;
}

// Plays the chosen background track once the viewer has tapped to open (which
// satisfies mobile autoplay rules). Supports a locally uploaded file or a
// YouTube link. Shows a tiny floating mute toggle.
export default function MusicPlayer({ music, started }) {
  const audioRef = useRef(null);
  const ytRef = useRef(null);
  const ytHostId = useRef(`yt-${Math.random().toString(36).slice(2)}`);
  const [muted, setMuted] = useState(false);

  const source = music?.source || "none";
  const ytId = source === "youtube" ? youTubeId(music?.youtube_url) : "";
  // Absolute URL (Blob) when deployed; otherwise the local /uploads path.
  const localUrl =
    source === "local"
      ? music?.url || (music?.local_filename ? `/uploads/music/${music.local_filename}` : "")
      : "";

  useEffect(() => {
    if (!started) return;
    if (source === "local" && audioRef.current) {
      audioRef.current.volume = 0.6;
      audioRef.current.play().catch(() => {});
    }
    if (source === "youtube" && ytId) {
      let player;
      loadYT().then((YT) => {
        player = new YT.Player(ytHostId.current, {
          videoId: ytId,
          playerVars: { autoplay: 1, controls: 0, loop: 1, playlist: ytId, playsinline: 1 },
          events: {
            onReady: (e) => {
              e.target.setVolume(55);
              e.target.playVideo();
              ytRef.current = e.target;
            },
          },
        });
      });
      return () => {
        try {
          player?.destroy();
        } catch {
          /* noop */
        }
      };
    }
  }, [started, source, ytId]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.muted = muted;
    if (ytRef.current) muted ? ytRef.current.mute() : ytRef.current.unMute();
  }, [muted]);

  if (source === "none") return null;

  return (
    <>
      {source === "local" && localUrl && (
        <audio ref={audioRef} src={localUrl} loop playsInline preload="auto" />
      )}
      {source === "youtube" && ytId && (
        <div className="yt-hidden" aria-hidden="true">
          <div id={ytHostId.current} />
        </div>
      )}
      {started && (
        <button
          className="music-toggle no-spray"
          onClick={() => setMuted((m) => !m)}
          aria-label={muted ? "Unmute music" : "Mute music"}
          title={music?.title || "Music"}
        >
          {muted ? "🔇" : "🎵"}
        </button>
      )}
    </>
  );
}
