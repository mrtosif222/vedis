import React, { useEffect, useState } from 'react';
import { motion, animate } from 'motion/react';

interface SafetyScoreGaugeProps {
  score: number; // 0-100
  size?: number;
  strokeWidth?: number;
  label?: string;
}

export const SafetyScoreGauge: React.FC<SafetyScoreGaugeProps> = ({
  score,
  size = 88,
  strokeWidth = 7,
  label = 'Safe',
}) => {
  const [displayScore, setDisplayScore] = useState(0);
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  const getColor = (s: number) => {
    if (s >= 85) return { ring: '#10b981', glow: 'rgba(16,185,129,0.35)', text: 'text-emerald-600 dark:text-emerald-400' };
    if (s >= 60) return { ring: '#f59e0b', glow: 'rgba(245,158,11,0.35)', text: 'text-amber-600 dark:text-amber-400' };
    return { ring: '#f59e0b', glow: 'rgba(245,158,11,0.3)', text: 'text-amber-600 dark:text-amber-400' };
  };
  const colors = getColor(score);

  useEffect(() => {
    const controls = animate(0, score, {
      duration: 1.1,
      ease: 'easeOut',
      onUpdate: (v) => setDisplayScore(Math.round(v)),
    });
    return () => controls.stop();
  }, [score]);

  const offset = circumference - (displayScore / 100) * circumference;

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2} cy={size / 2} r={radius}
          fill="none" stroke="currentColor" strokeWidth={strokeWidth}
          className="text-slate-200 dark:text-slate-700"
        />
        <motion.circle
          cx={size / 2} cy={size / 2} r={radius}
          fill="none" stroke={colors.ring} strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 1.1, ease: 'easeOut' }}
          style={{ filter: `drop-shadow(0 0 6px ${colors.glow})` }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className={`font-display font-extrabold text-sm sm:text-lg ${colors.text}`}>{displayScore}%</span>
        <span className="text-[9px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">{label}</span>
      </div>
    </div>
  );
};
