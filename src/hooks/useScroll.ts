import { useCallback, useEffect, useRef, useState } from "react";
import { useIsomorphicLayoutEffect } from "./useIsomorphicLayoutEffect";

type ScrollPosition = {
  x: number;
  y: number;
};

export function useScroll(offset: number = 0) {
  const [position, setPosition] = useState<ScrollPosition>({
    x: 0,
    y: 0,
  });
  const [isScrolling, setIsScrolling] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);

  const lastPosition = useRef<ScrollPosition>({ x: 0, y: 0 });
  const rafRef = useRef<number | null>(null);
  const scrollEndTimeout = useRef<number | null>(null);

  const scrollTo = useCallback(
    (
      options: ScrollToOptions | { x: number; y: number } | number,
      y?: number
    ) => {
      if (typeof options === "number" && typeof y === "number") {
        window.scrollTo(options, y);
      } else if (typeof options === "object") {
        window.scrollTo(
          "x" in options ? { left: options.x, top: options.y } : options
        );
      } else {
        throw new Error("Invalid arguments passed to scrollTo()");
      }
    },
    []
  );

  useIsomorphicLayoutEffect(() => {
    if (typeof window === "undefined") return;

    const handleScroll = () => {
      if (rafRef.current !== null) return;

      rafRef.current = requestAnimationFrame(() => {
        const x = window.scrollX;
        const y = window.scrollY;

        lastPosition.current = position;

        setPosition({ x, y });
        setIsScrolled(y > offset);
        setIsScrolling(true);

        if (scrollEndTimeout.current) {
          window.clearTimeout(scrollEndTimeout.current);
        }

        scrollEndTimeout.current = window.setTimeout(() => {
          setIsScrolling(false);
        }, 120);

        rafRef.current = null;
      });
    };

    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });

    return () => {
      window.removeEventListener("scroll", handleScroll);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (scrollEndTimeout.current) {
        window.clearTimeout(scrollEndTimeout.current);
      }
    };
  }, [offset, position]);

  return {
    scrollX: position.x,
    scrollY: position.y,
    lastScrollX: lastPosition.current.x,
    lastScrollY: lastPosition.current.y,
    isScrolling,
    isScrolled,
    scrollTo,
  };
}
