"use client";

import { useEffect, useRef, useState } from "react";

type UseRotateOptions = {
  duration?: number;
  paused?: boolean;
  loop?: boolean;
  scale?: number;
};

export function useRotate({
  duration = 3,
  paused = false,
  loop = true,
  scale = 1,
}: UseRotateOptions = {}): string {
  const [transform, setTransform] = useState("rotate(0deg) scale(1)");
  const startRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const pausedRef = useRef(paused);

  pausedRef.current = paused;

  useEffect(() => {
    const totalDuration = duration * 1000;

    function animate(time: number) {
      if (pausedRef.current) {
        rafRef.current = requestAnimationFrame(animate);
        return;
      }

      if (!startRef.current) startRef.current = time;
      const elapsed = time - startRef.current;
      let progress = elapsed / totalDuration;

      if (!loop && progress >= 1) {
        setTransform(`rotate(360deg) scale(${scale})`);
        return;
      }

      progress = loop ? progress % 1 : Math.min(progress, 1);
      const degree = progress * 360;
      setTransform(`rotate(${degree.toFixed(2)}deg) scale(${scale})`);
      rafRef.current = requestAnimationFrame(animate);
    }

    rafRef.current = requestAnimationFrame(animate);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [duration, loop, scale]);

  return transform;
}
