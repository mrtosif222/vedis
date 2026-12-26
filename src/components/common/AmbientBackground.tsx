import React from 'react';
import { motion } from 'motion/react';

export const AmbientBackground: React.FC = () => {
  return (
    <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
      <div className="absolute inset-0 bg-gradient-to-br from-slate-100 via-sky-50/50 to-indigo-50/40 dark:hidden" />
      <div className="absolute inset-0 hidden dark:block bg-[#070b16]" />
      <div className="absolute inset-0 bg-grid-pattern opacity-60 dark:opacity-40" />
      <motion.div
        animate={{ x: [0, 40, -30, 0], y: [0, -50, 30, 0], scale: [1, 1.15, 0.95, 1] }}
        transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute -top-32 -left-20 w-[550px] h-[550px] rounded-full bg-gradient-to-br from-cyan-400/40 via-blue-500/35 to-transparent dark:from-cyan-500/35 dark:via-blue-600/30 blur-3xl"
      />
      <motion.div
        animate={{ x: [0, -45, 35, 0], y: [0, 60, -40, 0], scale: [1, 1.2, 0.9, 1] }}
        transition={{ duration: 22, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute top-10 -right-28 w-[600px] h-[600px] rounded-full bg-gradient-to-br from-purple-400/40 via-indigo-500/35 to-transparent dark:from-purple-600/35 dark:via-indigo-600/30 blur-3xl"
      />
      <motion.div
        animate={{ x: [0, 30, -25, 0], y: [0, -30, 45, 0], scale: [1, 1.1, 0.95, 1] }}
        transition={{ duration: 25, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute top-[45%] -left-32 w-[500px] h-[500px] rounded-full bg-gradient-to-br from-teal-400/35 via-emerald-400/30 to-transparent dark:from-teal-500/30 dark:via-emerald-600/25 blur-3xl"
      />
      <motion.div
        animate={{ x: [0, -40, 30, 0], y: [0, -40, 30, 0], scale: [1, 1.15, 0.9, 1] }}
        transition={{ duration: 20, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute bottom-10 right-0 w-[550px] h-[550px] rounded-full bg-gradient-to-br from-pink-400/35 via-rose-500/30 to-transparent dark:from-pink-600/30 dark:via-rose-600/25 blur-3xl"
      />
    </div>
  );
};
