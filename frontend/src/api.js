// Tiny API client. All calls are same-origin (single port) in production and
// proxied to :8010 during dev.

async function j(res) {
  if (!res.ok) {
    let detail = res.statusText;
    try {
      const body = await res.json();
      detail = body.detail || detail;
    } catch {
      /* ignore */
    }
    throw new Error(detail);
  }
  return res.json();
}

export const api = {
  getConfig: () => fetch("/api/config").then(j),

  saveConfig: (payload) =>
    fetch("/api/config", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }).then(j),

  aiStatus: () => fetch("/api/ai/status").then(j),

  writeMessage: (payload) =>
    fetch("/api/ai/write-message", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }).then(j),

  uploadPhotos: (files, captions = []) => {
    const fd = new FormData();
    Array.from(files).forEach((f) => fd.append("files", f));
    captions.forEach((c) => fd.append("captions", c || ""));
    return fetch("/api/photos", { method: "POST", body: fd }).then(j);
  },

  deletePhoto: (id) => fetch(`/api/photos/${id}`, { method: "DELETE" }).then(j),

  updateCaption: (id, caption) => {
    const fd = new FormData();
    fd.append("caption", caption || "");
    return fetch(`/api/photos/${id}/caption`, { method: "PATCH", body: fd }).then(j);
  },

  uploadMusic: (file) => {
    const fd = new FormData();
    fd.append("file", file);
    return fetch("/api/music", { method: "POST", body: fd }).then(j);
  },

  reset: () => fetch("/api/reset", { method: "POST" }).then(j),
};
