import { useState, useEffect } from 'react';

// isMobile  → phones            (< 640px)
// isStacked → phones + tablets  (< 1024px) — layouts collapse to a single column
const read = () => {
  const w = typeof window === 'undefined' ? 1280 : window.innerWidth;
  return { isMobile: w < 640, isStacked: w < 1024 };
};

export const useBreakpoint = () => {
  const [bp, setBp] = useState(read);

  useEffect(() => {
    const onResize = () =>
      setBp(prev => {
        const next = read();
        return prev.isMobile === next.isMobile && prev.isStacked === next.isStacked
          ? prev
          : next;
      });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  return bp;
};

export default useBreakpoint;