import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';

export interface ChartPoint {
  label: string;
  value: number;
  sublabel?: string;
}

interface AdminAnalyticsChartProps {
  title: string;
  subtitle?: string;
  modes: {
    id: string;
    label: string;
    points: ChartPoint[];
    unit: string;
  }[];
}

function buildSmoothPath(coords: { x: number; y: number }[]): string {
  if (coords.length === 0) return '';
  if (coords.length === 1) return `M ${coords[0].x} ${coords[0].y}`;
  let d = `M ${coords[0].x} ${coords[0].y}`;
  for (let i = 0; i < coords.length - 1; i++) {
    const p0 = coords[Math.max(i - 1, 0)];
    const p1 = coords[i];
    const p2 = coords[i + 1];
    const p3 = coords[Math.min(i + 2, coords.length - 1)];

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;

    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

export function AdminAnalyticsChart({ title, subtitle, modes }: AdminAnalyticsChartProps) {
  const [activeModeId, setActiveModeId] = useState(modes[0]?.id || '');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const activeMode = modes.find((m) => m.id === activeModeId) || modes[0];
  const points = activeMode?.points || [];

  const W = 720;
  const H = 250;
  const PAD_LEFT = 40;
  const PAD_RIGHT = 24;
  const PAD_TOP = 28;
  const PAD_BOTTOM = 36;
  const plotW = W - PAD_LEFT - PAD_RIGHT;
  const plotH = H - PAD_TOP - PAD_BOTTOM;

  const { coords, maxVal, linePath, areaPath, ticks } = useMemo(() => {
    const rawMax = Math.max(4, ...points.map((p) => p.value));
    const roundedMax = Math.ceil(rawMax / 4) * 4;
    const stepX = points.length > 1 ? plotW / (points.length - 1) : 0;

    const cs = points.map((p, idx) => ({
      x: PAD_LEFT + (points.length > 1 ? idx * stepX : plotW / 2),
      y: PAD_TOP + plotH - (p.value / roundedMax) * plotH,
      ...p,
    }));

    const lp = buildSmoothPath(cs);
    const ap =
      cs.length > 1
        ? `${lp} L ${cs[cs.length - 1].x.toFixed(1)} ${(PAD_TOP + plotH).toFixed(1)} L ${cs[0].x.toFixed(1)} ${(PAD_TOP + plotH).toFixed(1)} Z`
        : '';

    const tk = [0, 0.33, 0.66, 1].map((ratio) => ({
      val: Math.round(roundedMax * ratio),
      y: PAD_TOP + plotH - ratio * plotH,
    }));

    return { coords: cs, maxVal: roundedMax, linePath: lp, areaPath: ap, ticks: tk };
  }, [points, plotW, plotH]);

  const peakIdx = useMemo(() => {
    if (coords.length === 0) return -1;
    let best = 0;
    for (let i = 1; i < coords.length; i++) {
      if (coords[i].value > coords[best].value) best = i;
    }
    return best;
  }, [coords]);

  const focusedIdx = hoverIdx !== null && coords[hoverIdx] ? hoverIdx : peakIdx;
  const focusedPoint = focusedIdx >= 0 ? coords[focusedIdx] : null;

  return (
    <div className="rounded-3xl bg-[#111530] border border-white/[0.08] p-5 sm:p-6 shadow-xl shadow-black/25 flex flex-col gap-5 h-full">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-base sm:text-lg font-bold text-white flex items-center gap-2.5">
            <span className="flex items-end gap-0.5 h-4" aria-hidden="true">
              <span className="w-1 h-2 bg-violet-400 rounded-sm" />
              <span className="w-1 h-3.5 bg-indigo-400 rounded-sm" />
              <span className="w-1 h-4 bg-fuchsia-400 rounded-sm" />
            </span>
            {title}
          </h3>
          {subtitle && (
            <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>
          )}
        </div>

        {/* Mode toggle pills */}
        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0B0E21] border border-white/[0.06] w-fit">
          {modes.map((m) => {
            const active = m.id === activeMode.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setActiveModeId(m.id);
                  setHoverIdx(null);
                }}
                className={`relative px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  active ? 'text-white' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="admin-chart-mode"
                    transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                    className="absolute inset-0 rounded-lg bg-gradient-to-r from-violet-600 to-indigo-500 shadow-md shadow-violet-600/30"
                  />
                )}
                <span className="relative z-10">{m.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* SVG Smooth Glowing Area Chart */}
      <div className="relative w-full overflow-hidden">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full h-auto max-h-[270px] select-none"
          role="img"
          aria-label={title}
          onMouseLeave={() => setHoverIdx(null)}
        >
          <defs>
            <linearGradient id="guzorAdminAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#8B5CF6" stopOpacity="0.48" />
              <stop offset="65%" stopColor="#6366F1" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#4F46E5" stopOpacity="0.01" />
            </linearGradient>
            <linearGradient id="guzorAdminLineGrad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#60A5FA" />
              <stop offset="50%" stopColor="#A855F7" />
              <stop offset="100%" stopColor="#EC4899" />
            </linearGradient>
            <filter id="guzorGlow" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="3.5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Gridlines & Y labels */}
          {ticks.map((t, idx) => (
            <g key={idx}>
              <line
                x1={PAD_LEFT}
                y1={t.y}
                x2={W - PAD_RIGHT}
                y2={t.y}
                stroke="rgba(148, 163, 184, 0.12)"
                strokeWidth="1"
              />
              <text
                x={PAD_LEFT - 10}
                y={t.y + 4}
                textAnchor="end"
                className="fill-slate-400 text-[11px] font-mono-tabular"
              >
                {t.val}
              </text>
            </g>
          ))}

          {/* Area fill */}
          {areaPath && (
            <motion.path
              key={`area-${activeMode.id}-${maxVal}`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.5 }}
              d={areaPath}
              fill="url(#guzorAdminAreaGrad)"
            />
          )}

          {/* Glowing curve stroke */}
          {linePath && (
            <motion.path
              key={`line-${activeMode.id}-${maxVal}`}
              initial={{ pathLength: 0, opacity: 0.4 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
              d={linePath}
              fill="none"
              stroke="url(#guzorAdminLineGrad)"
              strokeWidth="3.5"
              strokeLinecap="round"
              filter="url(#guzorGlow)"
            />
          )}

          {/* Focused vertical guide */}
          {focusedPoint && (
            <line
              x1={focusedPoint.x}
              y1={PAD_TOP}
              x2={focusedPoint.x}
              y2={PAD_TOP + plotH}
              stroke="rgba(167, 139, 250, 0.35)"
              strokeWidth="1"
              strokeDasharray="4 4"
            />
          )}

          {/* Interactive data nodes & X labels */}
          {coords.map((pt, idx) => {
            const isFocused = idx === focusedIdx;
            return (
              <g key={pt.label}>
                {/* Wide invisible hover zone */}
                <rect
                  x={pt.x - 32}
                  y={PAD_TOP}
                  width="64"
                  height={plotH + 26}
                  fill="transparent"
                  onMouseEnter={() => setHoverIdx(idx)}
                  onClick={() => setHoverIdx(idx)}
                  className="cursor-pointer"
                />
                {isFocused && (
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r="11"
                    fill="#A855F7"
                    opacity="0.24"
                  />
                )}
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isFocused ? 5.5 : 4}
                  fill={isFocused ? '#FFFFFF' : '#C4B5FD'}
                  stroke="#7C3AED"
                  strokeWidth={isFocused ? 3 : 2}
                />
                <text
                  x={pt.x}
                  y={H - 10}
                  textAnchor="middle"
                  className={`text-[11px] transition-colors ${
                    isFocused ? 'fill-white font-semibold' : 'fill-slate-400'
                  }`}
                >
                  {pt.label}
                </text>
              </g>
            );
          })}

          {/* Crisp floating tooltip inside SVG */}
          {focusedPoint && (
            <g
              transform={`translate(${Math.min(
                Math.max(focusedPoint.x - 68, PAD_LEFT),
                W - PAD_RIGHT - 136,
              )}, ${Math.max(focusedPoint.y - 44, 6)})`}
              className="pointer-events-none"
            >
              <rect
                width="136"
                height="32"
                rx="10"
                fill="#070A1A"
                stroke="rgba(167, 139, 250, 0.45)"
                strokeWidth="1"
              />
              <text
                x="68"
                y="20"
                textAnchor="middle"
                className="fill-white text-[12px] font-bold font-mono-tabular"
              >
                {focusedPoint.value} {activeMode.unit}
              </text>
            </g>
          )}
        </svg>
      </div>
    </div>
  );
}
