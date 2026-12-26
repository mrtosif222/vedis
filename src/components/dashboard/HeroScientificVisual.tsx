import React from 'react';
import { motion } from 'motion/react';
import { Activity, ShieldCheck, Sparkles, Cpu, Dna } from 'lucide-react';

export const HeroScientificVisual: React.FC = () => {
  return (
    <div className="relative w-full h-[420px] sm:h-[480px] lg:h-[500px] flex items-center justify-center select-none overflow-visible">
      <div className="absolute w-72 h-72 sm:w-96 sm:h-96 rounded-full bg-gradient-to-tr from-cyan-500/25 via-indigo-500/30 to-purple-600/25 blur-3xl animate-pulse-glow" />

      <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 500 500" fill="none">
        <defs>
          <linearGradient id="cyanPurpleGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#06b6d4" stopOpacity="0.8" />
            <stop offset="50%" stopColor="#6366f1" stopOpacity="0.6" />
            <stop offset="100%" stopColor="#a855f7" stopOpacity="0.8" />
          </linearGradient>
          <linearGradient id="glowLine" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.2" />
            <stop offset="50%" stopColor="#38bdf8" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#c084fc" stopOpacity="0.2" />
          </linearGradient>
          <filter id="glowFilter" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
        </defs>
        <ellipse cx="250" cy="250" rx="180" ry="75" stroke="url(#cyanPurpleGrad)" strokeWidth="1.5" strokeDasharray="8 6" className="opacity-40" transform="rotate(-25 250 250)" />
        <ellipse cx="250" cy="250" rx="160" ry="65" stroke="url(#cyanPurpleGrad)" strokeWidth="1.5" strokeDasharray="6 8" className="opacity-40" transform="rotate(35 250 250)" />
        <g stroke="currentColor" className="text-cyan-500/20 dark:text-cyan-400/25" strokeWidth="1.5">
          <line x1="250" y1="120" x2="310" y2="155" />
          <line x1="310" y1="155" x2="310" y2="225" />
          <line x1="310" y1="225" x2="250" y2="260" />
          <line x1="250" y1="260" x2="190" y2="225" />
          <line x1="190" y1="225" x2="190" y2="155" />
          <line x1="190" y1="155" x2="250" y2="120" />
          <line x1="310" y1="155" x2="370" y2="120" strokeDasharray="4 4" />
          <line x1="190" y1="225" x2="130" y2="260" strokeDasharray="4 4" />
          <line x1="250" y1="260" x2="250" y2="330" strokeDasharray="4 4" />
        </g>
        <line x1="250" y1="250" x2="100" y2="130" stroke="url(#glowLine)" strokeWidth="2" filter="url(#glowFilter)" strokeDasharray="10 5" className="opacity-75" />
        <line x1="250" y1="250" x2="390" y2="340" stroke="url(#glowLine)" strokeWidth="2" filter="url(#glowFilter)" strokeDasharray="10 5" className="opacity-75" />
      </svg>

      <div className="relative z-10 flex items-center justify-center">
        <motion.div
          animate={{ scale: [1, 1.25, 1], opacity: [0.3, 0.7, 0.3] }}
          transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute w-44 h-44 rounded-full border border-cyan-400/40 dark:border-cyan-400/50 shadow-[0_0_25px_rgba(6,182,212,0.3)]"
        />
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 30, repeat: Infinity, ease: 'linear' }}
          className="absolute w-36 h-36 rounded-full border-2 border-dashed border-indigo-500/40 dark:border-indigo-400/50"
        />
        <motion.div
          whileHover={{ scale: 1.08 }}
          animate={{ boxShadow: ['0 0 20px rgba(6,182,212,0.4)', '0 0 40px rgba(129,140,248,0.7)', '0 0 20px rgba(6,182,212,0.4)'] }}
          transition={{ duration: 3.5, repeat: Infinity }}
          className="relative w-28 h-28 rounded-full bg-gradient-to-tr from-cyan-500 via-blue-600 to-purple-600 p-0.5 shadow-2xl flex items-center justify-center cursor-pointer"
        >
          <div className="w-full h-full rounded-full bg-white/95 dark:bg-slate-950/90 backdrop-blur-md flex flex-col items-center justify-center text-slate-900 dark:text-white p-2">
            <Cpu className="w-7 h-7 text-blue-600 dark:text-cyan-400 animate-pulse mb-1" />
            <span className="font-display text-[10px] font-extrabold tracking-widest text-blue-700 dark:text-cyan-300">VEDIS</span>
            <span className="text-[8px] font-mono text-indigo-600 dark:text-indigo-300">SAFETY</span>
          </div>
        </motion.div>
      </div>

      <motion.div
        animate={{ y: [0, -18, 0], x: [0, 8, 0], rotate: [-15, -8, -15] }}
        transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute top-12 left-4 sm:left-10 z-20"
      >
        <div className="p-1 rounded-full bg-gradient-to-br from-cyan-400 to-blue-600 shadow-[0_10px_25px_rgba(6,182,212,0.4)] cursor-pointer hover:scale-110 transition-transform">
          <div className="flex items-center w-28 h-10 rounded-full bg-slate-900/90 backdrop-blur-md border border-cyan-300/40 overflow-hidden shadow-inner">
            <div className="w-1/2 h-full bg-gradient-to-r from-cyan-400 to-cyan-500 flex items-center justify-center relative">
              <div className="absolute top-1 left-2 w-7 h-1.5 bg-white/50 rounded-full blur-[1px]" />
              <Sparkles className="w-3.5 h-3.5 text-white" />
            </div>
            <div className="w-1/2 h-full bg-gradient-to-r from-blue-700 to-slate-900 flex items-center justify-center">
              <span className="text-[9px] font-bold font-mono text-cyan-200">500mg</span>
            </div>
          </div>
        </div>
      </motion.div>

      <motion.div
        animate={{ y: [0, 16, 0], x: [0, -10, 0], rotate: [20, 28, 20] }}
        transition={{ duration: 7.5, repeat: Infinity, ease: 'easeInOut', delay: 1 }}
        className="absolute bottom-14 right-4 sm:right-8 z-20"
      >
        <div className="p-1 rounded-full bg-gradient-to-br from-purple-400 to-pink-600 shadow-[0_10px_25px_rgba(168,85,247,0.4)] cursor-pointer hover:scale-110 transition-transform">
          <div className="flex items-center w-28 h-10 rounded-full bg-slate-900/90 backdrop-blur-md border border-purple-300/40 overflow-hidden shadow-inner">
            <div className="w-1/2 h-full bg-gradient-to-r from-purple-500 to-pink-500 flex items-center justify-center relative">
              <div className="absolute top-1 left-2 w-7 h-1.5 bg-white/50 rounded-full blur-[1px]" />
              <Dna className="w-3.5 h-3.5 text-white" />
            </div>
            <div className="w-1/2 h-full bg-gradient-to-r from-indigo-900 to-slate-950 flex items-center justify-center">
              <span className="text-[9px] font-bold font-mono text-purple-200">20mg</span>
            </div>
          </div>
        </div>
      </motion.div>

      <motion.div
        animate={{ y: [0, -12, 0], rotate: [1, -1, 1] }}
        transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut', delay: 0.5 }}
        className="absolute top-8 right-2 sm:right-12 z-20"
      >
        <div className="p-3 rounded-2xl bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl border border-cyan-200/80 dark:border-cyan-500/30 shadow-[0_12px_30px_rgba(6,182,212,0.15)] flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center text-white shadow-sm shrink-0">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div>
            <div className="text-[10px] font-mono uppercase tracking-wider text-cyan-600 dark:text-cyan-400 font-bold">Surveillance</div>
            <div className="text-xs font-bold font-display text-slate-900 dark:text-white">Double-Medicine &amp; Overdose Detection</div>
          </div>
        </div>
      </motion.div>

      <motion.div
        animate={{ y: [0, 14, 0], rotate: [-1, 1, -1] }}
        transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut', delay: 1.2 }}
        className="absolute bottom-10 left-2 sm:left-8 z-20"
      >
        <div className="p-3 rounded-2xl bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl border border-indigo-200/80 dark:border-indigo-500/30 shadow-[0_12px_30px_rgba(99,102,241,0.15)] flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white shadow-sm shrink-0">
            <Activity className="w-4 h-4" />
          </div>
          <div>
            <div className="text-[10px] font-mono uppercase tracking-wider text-indigo-600 dark:text-indigo-400 font-bold">Compatibility</div>
            <div className="text-xs font-bold font-display text-slate-900 dark:text-white">Safe Drug Combinations</div>
          </div>
        </div>
      </motion.div>

      <motion.div
        animate={{ y: [0, -10, 0] }}
        transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut', delay: 2 }}
        className="absolute top-[66%] -left-2 sm:left-0 z-20 px-3 py-1.5 rounded-xl bg-emerald-500/15 dark:bg-emerald-500/20 border border-emerald-500/40 text-emerald-800 dark:text-emerald-300 font-sans text-xs font-bold backdrop-blur-md shadow-sm"
      >
        Meal &amp; Timing Guidance
      </motion.div>

      <motion.div
        animate={{ y: [0, 12, 0] }}
        transition={{ duration: 6.5, repeat: Infinity, ease: 'easeInOut', delay: 1.8 }}
        className="absolute top-[23%] -right-1 sm:right-0 z-20 px-3 py-1.5 rounded-xl bg-purple-500/15 dark:bg-purple-500/20 border border-purple-500/40 text-purple-800 dark:text-purple-300 font-sans text-xs font-bold backdrop-blur-md shadow-sm"
      >
        CDSCO &amp; Pharmacopoeia Verified
      </motion.div>
    </div>
  );
};
