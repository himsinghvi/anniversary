// Downscale an image file in the browser before upload.
//
// Phone photos are often 3-12 MB, which exceeds Vercel's 4.5 MB serverless
// request limit and makes the experience slow to load. We draw the image onto
// a canvas capped at `maxDim` and re-encode as JPEG, which typically yields a
// 200-700 KB file with no visible quality loss on a phone screen.
export async function downscaleImage(file, maxDim = 1600, quality = 0.82) {
  // Leave tiny files and non-images (e.g. gif animations) untouched.
  if (!file.type.startsWith("image/") || file.type === "image/gif") return file;

  const dataUrl = await new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = reject;
    r.readAsDataURL(file);
  });

  const img = await new Promise((resolve, reject) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = reject;
    i.src = dataUrl;
  });

  let { width, height } = img;
  if (Math.max(width, height) <= maxDim && file.size <= 1_500_000) {
    return file; // already small enough
  }
  const scale = Math.min(1, maxDim / Math.max(width, height));
  width = Math.round(width * scale);
  height = Math.round(height * scale);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(img, 0, 0, width, height);

  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
  if (!blob) return file; // fallback if toBlob unsupported

  const name = file.name.replace(/\.[^.]+$/, "") + ".jpg";
  return new File([blob], name, { type: "image/jpeg" });
}
