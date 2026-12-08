import React from "react";

type ScrollPosition = {
  x: number;
  y: number;
};

type ScrollToOption =
  | ScrollToOptions
  | {
      top?: number;
      left?: number;
      behavior?: ScrollBehavior;
      detect?: boolean;
    };

type ScrollResult = {
  scrolled: boolean;
  previous: ScrollPosition;
  current: ScrollPosition;
};

type ScrollToFn = {
  (options: ScrollToOptions & { detect: true }): ScrollResult;
  (options: ScrollToOptions): void;
  (x: number, y: number, detect?: boolean): ScrollResult | void;
};

type WindowScrollReturns = [
  {
    x: number | null;
    y: number | null;
  },
  ScrollToFn
];

export function useWindowScroll(): WindowScrollReturns {
  const [state, setState] = React.useState<{
    x: number | null;
    y: number | null;
  }>({
    x: null,
    y: null,
  });

  const scrollTo = React.useCallback<ScrollToFn>(
    (arg1: any, arg2?: any, arg3?: any): any => {
      const prev = {
        x: window.scrollX,
        y: window.scrollY,
      };

      let detect = false;

      if (typeof arg1 === "object") {
        detect = arg1.detect === true;
        const { detect: _, ...opts } = arg1;
        window.scrollTo(opts);
      } else if (typeof arg1 === "number" && typeof arg2 === "number") {
        detect = arg3 === true;
        window.scrollTo(arg1, arg2);
      } else {
        throw new Error(
          `Invalid arguments passed to scrollTo. See https://developer.mozilla.org/en-US/docs/Web/API/Window/scrollTo`
        );
      }

      if (!detect) return;

      const curr = {
        x: window.scrollX,
        y: window.scrollY,
      };

      return {
        scrolled: prev.x !== curr.x || prev.y !== curr.y,
        previous: prev,
        current: curr,
      };
    },
    []
  );

  React.useLayoutEffect(() => {
    const handleScroll = () => {
      setState({ x: window.screenX, y: window.screenY });
    };

    handleScroll();
    window.addEventListener("scroll", handleScroll);
    return () => {
      window.removeEventListener("scroll", handleScroll);
    };
  }, []);

  return [state, scrollTo];
}
