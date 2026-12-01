"use client";

import { animate, motion, useMotionValue, useTransform } from "framer-motion";
import { useEffect, useState } from "react";

export function ScoreGauge({
  score,
  size = 144,
  strokeWidth = 12,
  compact = false,
  label,
}) {
  const safeScore = Math.max(0, Math.min(100, Math.round(Number(score) || 0)));
  const progress = useMotionValue(0);
  const rounded = useTransform(progress, (value) => Math.round(value));
  const [displayScore, setDisplayScore] = useState(safeScore);
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  useEffect(() => {
    const controls = animate(progress, safeScore, { duration: 0.9, ease: "easeOut" });
    const unsubscribe = rounded.on("change", setDisplayScore);
    return () => {
      controls.stop();
      unsubscribe();
    };
  }, [progress, rounded, safeScore]);

  return (
    <div
      className={`score-gauge ${compact ? "score-gauge--compact" : ""}`}
      style={{ width: size, height: size }}
      role="img"
      aria-label={`Resume score ${safeScore} out of 100${label ? `, ${label}` : ""}`}
    >
      <svg viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle
          className="score-gauge__track"
          cx={size / 2}
          cy={size / 2}
          r={radius}
          strokeWidth={strokeWidth}
        />
        <motion.circle
          className="score-gauge__value"
          cx={size / 2}
          cy={size / 2}
          r={radius}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: circumference * (1 - safeScore / 100) }}
          transition={{ duration: 1.0, ease: "easeOut" }}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <div className="score-gauge__center">
        <span className="score-gauge__number">{displayScore}</span>
        {!compact && <span className="score-gauge__out-of">out of 100</span>}
      </div>
    </div>
  );
}
