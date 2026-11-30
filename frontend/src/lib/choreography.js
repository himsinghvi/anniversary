// The choreography engine.
//
// Given the saved config and a numeric seed, it deterministically composes a
// full scroll "journey": which gate to open with, the order of photos, and for
// every scene a (re)shuffled combination of reveal animation, layout, particle
// mood, colour palette and little surprises. A new random seed each visit means
// the surprise is never the same twice — but the same seed always replays
// identically (handy for "share this exact one").

import { makeRng, pick, intRange, range, shuffle } from "./rng.js";
import { yearsTogether } from "./years.js";

export const PALETTES = [
  { name: "aurora",   bg: ["#1a0b2e", "#3b0d60", "#7b2d8e"], accent: "#ff6ec7", ink: "#fce7ff" },
  { name: "rose",     bg: ["#2a0a16", "#6e0f2e", "#b3244f"], accent: "#ff7a98", ink: "#ffe3ea" },
  { name: "midnight", bg: ["#060b1f", "#111a40", "#283b75"], accent: "#9bb8ff", ink: "#e6edff" },
  { name: "sunset",   bg: ["#2a1205", "#742a10", "#c2581f"], accent: "#ffb15c", ink: "#fff0dd" },
  { name: "emerald",  bg: ["#04231c", "#0a4a37", "#128a63"], accent: "#6ee7b7", ink: "#dcfff2" },
  { name: "orchid",   bg: ["#1b0a2b", "#4a1066", "#8a2bb0"], accent: "#e59bff", ink: "#f6e4ff" },
];

export const REVEALS = [
  "rise", "tilt", "polaroid", "iris", "swing", "zoom", "blurIn", "slideL", "slideR", "flip", "unfold",
];

export const PARTICLES = ["petals", "stars", "fireflies", "hearts", "bokeh", "snow"];

export const LAYOUTS = ["full", "card", "polaroid", "splitL", "splitR", "circle"];

// Short, non-corny romantic micro-quotes used for interlude cards. These are
// generic (no names) so they always fit; the personal words live in the letter.
const INTERLUDES = [
  "and still, you are my favourite hello.",
  "every ordinary day with you turns into a story.",
  "i would choose you. in a hundred lifetimes, in any version of reality.",
  "you are the calm and the adventure, both.",
  "home was never a place. it was always you.",
  "of all the walks i've taken, the best ones were beside you.",
  "you make the small moments feel like the big ones.",
  "i keep falling for the same person, over and over.",
];

// Interlude lines that reference the real years-together count, so the number
// also shows up woven through the journey (not just on the counter).
function yearLines(years) {
  if (years == null) return [];
  const w = years === 1 ? "year" : "years";
  return [
    `${years} ${w} in, and you still feel like the best decision i ever made.`,
    `${years} trips around the sun together — and i'd take every one again.`,
    `${years} ${w} of us, and my favourite story is still being written.`,
    `somehow ${years} ${w} with you went by like one long, perfect day.`,
  ];
}

function themeOrder(rng, preferred) {
  const idx = PALETTES.findIndex((p) => p.name === preferred);
  const rest = shuffle(rng, PALETTES.map((_, i) => i).filter((i) => i !== idx));
  return idx >= 0 ? [idx, ...rest] : shuffle(rng, PALETTES.map((_, i) => i));
}

export function buildJourney(config, seed) {
  const rng = makeRng(seed);
  const photos = (config.photos || []).slice();
  const order = shuffle(rng, photos);
  const paletteOrder = themeOrder(rng, config.theme || "aurora");
  const years = config.years ?? yearsTogether(config.anniversary_date);

  const gate = pick(rng, ["envelope", "gift", "curtain", "starfield"]);

  const scenes = [];
  let pIndex = 0;

  // 1) Hero — names + living years/days counter.
  scenes.push({
    kind: "hero",
    palette: PALETTES[paletteOrder[pIndex++ % paletteOrder.length]],
    particle: pick(rng, ["stars", "fireflies", "bokeh"]),
  });

  // 2) Photo scenes, with interludes / surprises woven in unpredictably.
  // Guarantee a year-aware line shows first (when the year is known), then mix
  // the rest so the number appears both on the counter and in the prose.
  const yl = shuffle(rng, yearLines(years));
  const interludes = yl.length
    ? [yl[0], ...shuffle(rng, [...yl.slice(1), ...INTERLUDES])]
    : shuffle(rng, INTERLUDES);
  let interludeAt = 0;
  let reasonsPlaced = false;
  let scratchPlaced = false;

  order.forEach((photo, i) => {
    const palette = PALETTES[paletteOrder[pIndex++ % paletteOrder.length]];
    scenes.push({
      kind: "photo",
      photo,
      palette,
      reveal: pick(rng, REVEALS),
      layout: pick(rng, LAYOUTS),
      particle: pick(rng, PARTICLES),
      // small random surprises that trigger when the scene comes into view
      burst: rng() < 0.45,
      tiltRange: range(rng, 4, 11),
      floatDelay: range(rng, 0, 2),
    });

    // occasionally drop an interlude quote card
    if (rng() < 0.5 && interludeAt < interludes.length) {
      scenes.push({
        kind: "interlude",
        text: interludes[interludeAt++],
        palette: PALETTES[paletteOrder[pIndex++ % paletteOrder.length]],
        particle: pick(rng, ["petals", "hearts", "snow"]),
      });
    }

    // place the "reasons" scene around the middle, once
    if (!reasonsPlaced && (config.reasons || []).length && i >= Math.floor(order.length / 2)) {
      reasonsPlaced = true;
      scenes.push({
        kind: "reasons",
        reasons: shuffle(rng, config.reasons),
        palette: PALETTES[paletteOrder[pIndex++ % paletteOrder.length]],
        particle: "hearts",
      });
    }

    // a scratch-to-reveal surprise somewhere after the first third, once
    if (!scratchPlaced && order.length > 2 && i === intRange(rng, 1, Math.max(1, order.length - 2))) {
      scratchPlaced = true;
      scenes.push({
        kind: "scratch",
        photo: order[(i + 1) % order.length] || photo,
        palette: PALETTES[paletteOrder[pIndex++ % paletteOrder.length]],
        particle: pick(rng, ["stars", "bokeh"]),
      });
    }
  });

  // If there were no photos at all, still give a couple of interludes.
  if (order.length === 0) {
    interludes.slice(0, 3).forEach((text) => {
      scenes.push({
        kind: "interlude",
        text,
        palette: PALETTES[paletteOrder[pIndex++ % paletteOrder.length]],
        particle: pick(rng, ["petals", "hearts", "stars"]),
      });
    });
  }

  // 3) Finale — the letter + fireworks.
  scenes.push({
    kind: "finale",
    palette: PALETTES[paletteOrder[pIndex++ % paletteOrder.length]],
    particle: "hearts",
  });

  return { seed, gate, scenes };
}
