import React, { useRef, useState, useCallback, useEffect } from "react";

interface PullToRefreshProps {
  onRefresh: () => Promise<void> | void;
  children: React.ReactNode;
  enabled?: boolean;
}

const THRESHOLD = 80;
const MAX_PULL = 120;

const PullToRefresh: React.FC<PullToRefreshProps> = ({
  onRefresh,
  children,
  enabled = true,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [pullDistance, setPullDistance] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [showIndicator, setShowIndicator] = useState(false);
  const touchStartY = useRef(0);
  const touchCurrentY = useRef(0);
  const isPulling = useRef(false);
  const animFrame = useRef<number>(0);
  const pullDistanceRef = useRef(0);
  const refreshingRef = useRef(false);
  const onRefreshRef = useRef(onRefresh);
  onRefreshRef.current = onRefresh;

  const updatePull = useCallback(() => {
    const distance = Math.min(
      Math.max(0, touchCurrentY.current - touchStartY.current),
      MAX_PULL
    );
    pullDistanceRef.current = distance;
    setPullDistance(distance);
    setShowIndicator(distance > 5);
  }, []);

  const handleTouchStart = useCallback(
    (e: TouchEvent) => {
      if (!enabled || refreshingRef.current) return;
      if (containerRef.current && containerRef.current.scrollTop > 0) return;

      touchStartY.current = e.touches[0].clientY;
      touchCurrentY.current = e.touches[0].clientY;
      isPulling.current = true;
    },
    [enabled]
  );

  const handleTouchMove = useCallback(
    (e: TouchEvent) => {
      if (!isPulling.current || refreshingRef.current) return;
      touchCurrentY.current = e.touches[0].clientY;

      if (touchCurrentY.current - touchStartY.current > 0) {
        cancelAnimationFrame(animFrame.current);
        animFrame.current = requestAnimationFrame(updatePull);
      }
    },
    [updatePull]
  );

  const handleTouchEnd = useCallback(async () => {
    if (!isPulling.current || refreshingRef.current) return;
    isPulling.current = false;
    cancelAnimationFrame(animFrame.current);

    if (pullDistanceRef.current >= THRESHOLD) {
      refreshingRef.current = true;
      setRefreshing(true);
      setPullDistance(THRESHOLD / 3);
      try {
        await onRefreshRef.current();
      } finally {
        pullDistanceRef.current = 0;
        setPullDistance(0);
        setShowIndicator(false);
        refreshingRef.current = false;
        setRefreshing(false);
      }
    } else {
      pullDistanceRef.current = 0;
      setPullDistance(0);
      setShowIndicator(false);
    }
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    container.addEventListener("touchstart", handleTouchStart, {
      passive: true,
    });
    container.addEventListener("touchmove", handleTouchMove, {
      passive: false,
    });
    container.addEventListener("touchend", handleTouchEnd, { passive: true });

    return () => {
      container.removeEventListener("touchstart", handleTouchStart);
      container.removeEventListener("touchmove", handleTouchMove);
      container.removeEventListener("touchend", handleTouchEnd);
      cancelAnimationFrame(animFrame.current);
    };
  }, [handleTouchStart, handleTouchMove, handleTouchEnd]);

  const progress = Math.min(pullDistance / THRESHOLD, 1);
  const arrowRotation = progress * 180;

  return (
    <div
      ref={containerRef}
      className="relative"
      style={{ overscrollBehavior: "contain" }}
    >
      {showIndicator && (
        <div
          className="flex justify-center items-center transition-all duration-200 overflow-hidden"
          style={{
            height: `${pullDistance}px`,
            opacity: Math.min(progress + 0.3, 1),
          }}
        >
          {refreshing ? (
            <div className="w-7 h-7 border-2 border-teal-500 border-t-transparent rounded-full animate-spin" />
          ) : (
            <svg
              className="w-7 h-7 text-teal-500 transition-transform duration-200"
              style={{ transform: `rotate(${arrowRotation}deg)` }}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2.5}
                d="M19 14l-7 7m0 0l-7-7m7 7V3"
              />
            </svg>
          )}
        </div>
      )}
      {children}
    </div>
  );
};

export default PullToRefresh;
