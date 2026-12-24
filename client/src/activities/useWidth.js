import { useEffect, useRef, useState } from 'react';

/**
 * The width of an element in pixels, kept up to date when the window or the text size changes. The charts draw in
 * real pixels instead of stretching a fixed drawing, so lines stay 2px and text keeps its size.
 * @returns {[import('react').RefObject<HTMLElement>, number]}
 */
export default function useWidth(fallback = 640) {
  const ref = useRef(null);
  const [width, setWidth] = useState(fallback);

  useEffect(() => {
    const element = ref.current;
    if (!element) return undefined;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return [ref, width];
}
