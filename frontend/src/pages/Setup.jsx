import React, { useEffect, useMemo, useState } from "react";
import { api } from "../api.js";
import { PALETTES } from "../lib/choreography.js";
import { downscaleImage } from "../lib/downscale.js";

const STYLES = ["romantic", "shayari", "poem", "cute", "letter", "improve"];
const LANGS = ["english", "hindi", "hinglish", "urdu"];

export default function Setup({ config, onSaved, navigate }) {
  const [form, setForm] = useState({
    partner1: "",
    partner2: "",
    anniversary_date: "",
    title: "",
    message: "",
    reasons: [],
    theme: "aurora",
    music: { source: "none", youtube_url: "", title: "" },
  });
  const [photos, setPhotos] = useState([]);
  const [ai, setAi] = useState({ configured: false });
  const [aiStyle, setAiStyle] = useState("romantic");
  const [aiLang, setAiLang] = useState("english");
  const [aiNotes, setAiNotes] = useState("");
  const [busy, setBusy] = useState("");
  const [toast, setToast] = useState("");

  useEffect(() => {
    if (config) {
      setForm((f) => ({
        ...f,
        partner1: config.partner1 || "",
        partner2: config.partner2 || "",
        anniversary_date: config.anniversary_date || "",
        title: config.title || "",
        message: config.message || "",
        reasons: config.reasons || [],
        theme: config.theme || "aurora",
        music: {
          source: config.music?.source || "none",
          youtube_url: config.music?.youtube_url || "",
          title: config.music?.title || "",
        },
      }));
      setPhotos(config.photos || []);
    }
    api.aiStatus().then(setAi).catch(() => setAi({ configured: false }));
  }, [config]);

  const years = useMemo(() => {
    if (!form.anniversary_date) return null;
    const d = new Date(form.anniversary_date);
    if (isNaN(d)) return null;
    const now = new Date();
    let y = now.getFullYear() - d.getFullYear();
    if (now.getMonth() < d.getMonth() || (now.getMonth() === d.getMonth() && now.getDate() < d.getDate())) y--;
    return Math.max(y, 0);
  }, [form.anniversary_date]);

  const flash = (m) => {
    setToast(m);
    setTimeout(() => setToast(""), 2600);
  };
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const setMusic = (k, v) => setForm((f) => ({ ...f, music: { ...f.music, [k]: v } }));

  async function save(thenPreview) {
    if (!form.partner1 || !form.partner2 || !form.anniversary_date) {
      flash("Please add both names and the date.");
      return;
    }
    setBusy("save");
    try {
      const saved = await api.saveConfig(form);
      onSaved(saved);
      flash("Saved 💾");
      if (thenPreview) navigate("/experience");
    } catch (e) {
      flash("Save failed: " + e.message);
    } finally {
      setBusy("");
    }
  }

  async function uploadPhotos(e) {
    const files = e.target.files;
    if (!files?.length) return;
    setBusy("photos");
    try {
      // Shrink each image in the browser first (keeps phone photos under the
      // serverless upload limit and makes the surprise load faster).
      const prepared = await Promise.all(Array.from(files).map((f) => downscaleImage(f)));
      const res = await api.uploadPhotos(prepared);
      setPhotos(res.config.photos || []);
      onSaved(res.config);
      flash(`Added ${res.photos.length} photo(s) 📸`);
    } catch (err) {
      flash("Upload failed: " + err.message);
    } finally {
      setBusy("");
      e.target.value = "";
    }
  }

  async function removePhoto(id) {
    const c = await api.deletePhoto(id);
    setPhotos(c.photos || []);
    onSaved(c);
  }

  async function saveCaption(id, caption) {
    const c = await api.updateCaption(id, caption);
    setPhotos(c.photos || []);
  }

  async function uploadMusic(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy("music");
    try {
      const res = await api.uploadMusic(file);
      onSaved(res.config);
      setMusic("source", "local");
      setMusic("title", res.music.title);
      flash("Song uploaded 🎵");
    } catch (err) {
      flash("Upload failed: " + err.message);
    } finally {
      setBusy("");
      e.target.value = "";
    }
  }

  async function genMessage() {
    setBusy("ai-msg");
    try {
      const res = await api.writeMessage({
        style: aiStyle,
        language: aiLang,
        partner1: form.partner1,
        partner2: form.partner2,
        anniversary_date: form.anniversary_date,
        notes: aiNotes,
        draft: form.message,
      });
      set("message", res.text);
      flash("Drafted with AI ✨");
    } catch (e) {
      flash("AI failed: " + e.message);
    } finally {
      setBusy("");
    }
  }

  async function genReasons() {
    setBusy("ai-reasons");
    try {
      const res = await api.writeMessage({
        style: "reasons",
        language: aiLang,
        partner1: form.partner1,
        partner2: form.partner2,
        anniversary_date: form.anniversary_date,
        notes: aiNotes,
      });
      const lines = res.text
        .split("\n")
        .map((l) => l.replace(/^[-*\d.)\s]+/, "").trim())
        .filter(Boolean)
        .slice(0, 8);
      set("reasons", lines);
      flash("Added reasons 💗");
    } catch (e) {
      flash("AI failed: " + e.message);
    } finally {
      setBusy("");
    }
  }

  function updateReason(i, v) {
    const r = form.reasons.slice();
    r[i] = v;
    set("reasons", r);
  }
  const addReason = () => set("reasons", [...form.reasons, ""]);
  const removeReason = (i) => set("reasons", form.reasons.filter((_, j) => j !== i));

  return (
    <div className="setup">
      <header className="setup-head">
        <button className="link-back" onClick={() => navigate("/")}>← back</button>
        <h1>Build the surprise</h1>
        <p>Fill this in, hit <strong>Save &amp; preview</strong>, then share the link.</p>
      </header>

      {/* 1. The two of you */}
      <section className="block">
        <h2>1 · The two of you</h2>
        <div className="grid2">
          <label>
            Your name
            <input value={form.partner1} onChange={(e) => set("partner1", e.target.value)} placeholder="e.g. Arjun" />
          </label>
          <label>
            Her name
            <input value={form.partner2} onChange={(e) => set("partner2", e.target.value)} placeholder="e.g. Meera" />
          </label>
        </div>
        <div className="grid2">
          <label>
            The day it began
            <input type="date" value={form.anniversary_date} onChange={(e) => set("anniversary_date", e.target.value)} />
            {years != null && <span className="hint">→ {years} {years === 1 ? "year" : "years"} together</span>}
          </label>
          <label>
            A little subtitle (optional)
            <input value={form.title} onChange={(e) => set("title", e.target.value)} placeholder="still my favourite chapter" />
          </label>
        </div>
      </section>

      {/* 2. Words */}
      <section className="block">
        <h2>2 · Your words</h2>
        <textarea
          rows={5}
          value={form.message}
          onChange={(e) => set("message", e.target.value)}
          placeholder="Write the letter she'll read at the end…"
        />
        <div className="ai-row">
          {ai.configured ? (
            <>
              <select value={aiStyle} onChange={(e) => setAiStyle(e.target.value)}>
                {STYLES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
              <select value={aiLang} onChange={(e) => setAiLang(e.target.value)}>
                {LANGS.map((l) => <option key={l} value={l}>{l}</option>)}
              </select>
              <input className="ai-notes" value={aiNotes} onChange={(e) => setAiNotes(e.target.value)} placeholder="memories to weave in (optional)" />
              <button className="btn-ai" disabled={busy === "ai-msg"} onClick={genMessage}>
                {busy === "ai-msg" ? "writing…" : "✨ help me write"}
              </button>
            </>
          ) : (
            <span className="hint muted">AI assist off — add AZURE_OPENAI_* to .env to enable.</span>
          )}
        </div>

        <div className="reasons-edit">
          <div className="reasons-top">
            <h3>Reasons I love you</h3>
            {ai.configured && (
              <button className="btn-ai sm" disabled={busy === "ai-reasons"} onClick={genReasons}>
                {busy === "ai-reasons" ? "…" : "✨ suggest"}
              </button>
            )}
          </div>
          {form.reasons.map((r, i) => (
            <div className="reason-item" key={i}>
              <input value={r} onChange={(e) => updateReason(i, e.target.value)} placeholder={`reason #${i + 1}`} />
              <button className="x" onClick={() => removeReason(i)}>✕</button>
            </div>
          ))}
          <button className="btn-ghost sm" onClick={addReason}>+ add a reason</button>
        </div>
      </section>

      {/* 3. Photos */}
      <section className="block">
        <h2>3 · Photos</h2>
        <p className="hint">They get scattered through the journey — order &amp; layout reshuffle each visit.</p>
        <label className="upload-box">
          <input type="file" accept="image/*" multiple onChange={uploadPhotos} hidden />
          {busy === "photos" ? "uploading…" : "＋ add photos"}
        </label>
        <div className="photo-grid">
          {photos.map((p) => (
            <div className="photo-cell" key={p.id}>
              <img src={p.url} alt={p.caption || "memory"} />
              <input
                defaultValue={p.caption}
                placeholder="caption…"
                onBlur={(e) => saveCaption(p.id, e.target.value)}
              />
              <button className="photo-del" onClick={() => removePhoto(p.id)}>✕</button>
            </div>
          ))}
        </div>
      </section>

      {/* 4. Music */}
      <section className="block">
        <h2>4 · Her song</h2>
        <div className="seg">
          {["none", "youtube", "local"].map((s) => (
            <button
              key={s}
              className={form.music.source === s ? "on" : ""}
              onClick={() => setMusic("source", s)}
            >
              {s === "none" ? "no music" : s}
            </button>
          ))}
        </div>
        {form.music.source === "youtube" && (
          <label>
            YouTube link
            <input
              value={form.music.youtube_url}
              onChange={(e) => setMusic("youtube_url", e.target.value)}
              placeholder="https://youtu.be/…"
            />
          </label>
        )}
        {form.music.source === "local" && (
          <label className="upload-box sm">
            <input type="file" accept="audio/*" onChange={uploadMusic} hidden />
            {busy === "music" ? "uploading…" : form.music.title ? `🎵 ${form.music.title} — replace` : "＋ upload an audio file"}
          </label>
        )}
      </section>

      {/* 5. Mood */}
      <section className="block">
        <h2>5 · Starting mood</h2>
        <p className="hint">Sets the first palette — the journey drifts through the rest on its own.</p>
        <div className="theme-row">
          {PALETTES.map((p) => (
            <button
              key={p.name}
              className={`swatch ${form.theme === p.name ? "on" : ""}`}
              style={{ background: `linear-gradient(135deg, ${p.bg[1]}, ${p.accent})` }}
              onClick={() => set("theme", p.name)}
              title={p.name}
            >
              {form.theme === p.name ? "✓" : ""}
            </button>
          ))}
        </div>
      </section>

      <div className="save-bar">
        <button className="btn-ghost" disabled={busy === "save"} onClick={() => save(false)}>
          {busy === "save" ? "saving…" : "save"}
        </button>
        <button className="btn-primary" disabled={busy === "save"} onClick={() => save(true)}>
          save &amp; preview ♥
        </button>
      </div>

      {toast && <div className="flash">{toast}</div>}
    </div>
  );
}
