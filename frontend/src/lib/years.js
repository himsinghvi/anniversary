// Year math for the anniversary — computed client-side and anchored to IST, so
// it always matches the setup screen and the IST live ticker.
//
// Why client-side: the backend computes years in the server's timezone (UTC on
// Vercel). Near the anniversary, UTC and IST can disagree by a day, which made
// the experience show one fewer year than the setup screen. Computing here in
// IST keeps every surface consistent.

// Today's date in IST as {y, m, d} (calendar numbers).
function istToday() {
  const s = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date()); // "YYYY-MM-DD"
  const [y, m, d] = s.split("-").map(Number);
  return { y, m, d };
}

function parts(dateStr) {
  if (!dateStr) return null;
  const [y, m, d] = String(dateStr).split("-").map(Number);
  if (!y || !m || !d) return null;
  return { y, m, d };
}

// Whole years together, IST-anchored.
export function yearsTogether(dateStr) {
  const s = parts(dateStr);
  if (!s) return null;
  const t = istToday();
  let y = t.y - s.y;
  if (t.m < s.m || (t.m === s.m && t.d < s.d)) y -= 1;
  return Math.max(y, 0);
}

// Days until the next anniversary (0 === today), IST-anchored.
export function nextAnniversaryInDays(dateStr) {
  const s = parts(dateStr);
  if (!s) return null;
  const t = istToday();
  const DAY = 86400000;
  const todayNum = Date.UTC(t.y, t.m - 1, t.d);
  let next = Date.UTC(t.y, s.m - 1, s.d);
  if (next < todayNum) next = Date.UTC(t.y + 1, s.m - 1, s.d);
  return Math.round((next - todayNum) / DAY);
}

export const yearWord = (n) => (n === 1 ? "year" : "years");
