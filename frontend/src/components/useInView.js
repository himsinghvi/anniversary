import { useEffect, useRef, useState } from "react";

// Fires once when an element scrolls into view — drives the per-scene reveals.
export function useInView(options = {}) {
  const ref = useRef(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true);
          if (options.once !== false) io.unobserve(el);
        } else if (options.once === false) {
          setInView(false);
        }
      },
      { threshold: options.threshold ?? 0.25, rootMargin: options.rootMargin ?? "0px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [options.threshold, options.once, options.rootMargin]);
  return [ref, inView];
}
