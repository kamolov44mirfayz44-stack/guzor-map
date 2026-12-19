import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { MapPin } from 'lucide-react';
import { EASE_OUT_EXPO } from './MotionPrimitives';

export function LoadingScreen() {
  const [visible, setVisible] = useState(() => {
    try {
      return sessionStorage.getItem('guzor_splash_done') !== '1';
    } catch {
      return true;
    }
  });
  const [progress, setProgress] = useState(14);

  useEffect(() => {
    if (!visible) return;

    const timer1 = window.setTimeout(() => setProgress(54), 160);
    const timer2 = window.setTimeout(() => setProgress(88), 460);
    const timer3 = window.setTimeout(() => setProgress(100), 820);
    const timer4 = window.setTimeout(() => {
      setVisible(false);
      try {
        sessionStorage.setItem('guzor_splash_done', '1');
      } catch {
        // ignore
      }
    }, 1150);

    return () => {
      window.clearTimeout(timer1);
      window.clearTimeout(timer2);
      window.clearTimeout(timer3);
      window.clearTimeout(timer4);
    };
  }, [visible]);

  const dismissNow = () => {
    setVisible(false);
    try {
      sessionStorage.setItem('guzor_splash_done', '1');
    } catch {
      // ignore
    }
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="guzor-splash"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.04 }}
          transition={{ duration: 0.42, ease: EASE_OUT_EXPO }}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#060C1A] text-white overflow-hidden"
          role="status"
          aria-label="GUZOR MAP yuklanmoqda"
        >
          {/* Ambient radial glow orbs */}
          <div className="absolute -top-24 -left-24 w-96 h-96 rounded-full bg-emerald-500/20 blur-3xl animate-slow-drift pointer-events-none" />
          <div className="absolute -bottom-28 -right-24 w-96 h-96 rounded-full bg-blue-600/20 blur-3xl animate-slow-drift pointer-events-none" />

          {/* Animated cartographic SVG grid & route lines */}
          <svg
            className="absolute inset-0 w-full h-full opacity-25 pointer-events-none"
            viewBox="0 0 1200 800"
            preserveAspectRatio="xMidYMid slice"
            xmlns="http://www.w3.org/2000/svg"
          >
            <defs>
              <pattern id="guzor-splash-grid" width="56" height="56" patternUnits="userSpaceOnUse">
                <path
                  d="M 56 0 L 0 0 0 56"
                  fill="none"
                  stroke="rgba(148, 163, 184, 0.28)"
                  strokeWidth="1"
                />
              </pattern>
            </defs>
            <rect width="1200" height="800" fill="url(#guzor-splash-grid)" />
            <path
              d="M -40 520 C 200 410, 420 560, 620 390 S 1020 260, 1260 320"
              fill="none"
              stroke="#10B981"
              strokeWidth="2.5"
              strokeLinecap="round"
              className="animate-route-draw"
            />
            <path
              d="M 280 -20 C 340 220, 520 320, 620 390 S 760 640, 860 840"
              fill="none"
              stroke="rgba(96, 165, 250, 0.65)"
              strokeWidth="2"
              strokeDasharray="8 8"
              className="animate-route-drift"
            />
            <circle cx="620" cy="390" r="6" fill="#34D399" />
            <circle cx="380" cy="495" r="4" fill="#60A5FA" opacity="0.8" />
            <circle cx="885" cy="305" r="4" fill="#34D399" opacity="0.8" />
          </svg>

          <div className="relative z-10 flex flex-col items-center px-6 max-w-sm w-full text-center">
            {/* Radar ripple + bouncing pin */}
            <motion.div
              initial={{ scale: 0.72, opacity: 0, y: -18 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              transition={{ duration: 0.55, ease: EASE_OUT_EXPO }}
              className="relative mb-7 flex items-center justify-center w-24 h-24"
            >
              <span className="absolute inset-0 rounded-full border border-emerald-400/50 animate-ripple" />
              <span className="absolute inset-0 rounded-full border border-teal-300/40 animate-ripple-delayed" />
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center shadow-xl shadow-emerald-950/60 animate-pin-bounce">
                <MapPin className="w-8 h-8 text-white" strokeWidth={2.25} />
              </div>
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.12, ease: EASE_OUT_EXPO }}
              className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white"
            >
              GUZOR MAP
            </motion.h1>
            <motion.p
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.22, ease: EASE_OUT_EXPO }}
              className="mt-2 text-sm text-slate-300"
            >
              G‘uzor — hammasi bir xaritada!
            </motion.p>

            {/* Smooth loading progress */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.4, delay: 0.28 }}
              className="mt-8 w-full"
            >
              <div className="h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
                <motion.div
                  className="h-full bg-gradient-to-r from-emerald-400 via-teal-400 to-blue-400 rounded-full"
                  initial={{ width: '0%' }}
                  animate={{ width: `${progress}%` }}
                  transition={{ duration: 0.38, ease: EASE_OUT_EXPO }}
                />
              </div>
              <div className="mt-2.5 flex items-center justify-between text-xs text-slate-400 font-mono-tabular">
                <span>Xarita va do‘konlar tayyorlanmoqda</span>
                <span>{progress}%</span>
              </div>
            </motion.div>

            <button
              type="button"
              onClick={dismissNow}
              className="mt-6 text-xs text-slate-400 hover:text-white underline underline-offset-4 transition-colors cursor-pointer"
            >
              O‘tkazib yuborish
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
