'use client';
import type { ReactNode } from 'react';
import { Icon } from './ui';

/** A wide arc with a serif figure in a glass disc. Shows a recorded count, never a score. */
export function Gauge({ value, total, figure, label, icon }: { value: number; total: number; figure: string; label: string; icon?: string }) {
  const R = 118, part = total ? Math.min(1, value / total) : 0;
  const point = (deg: number) => [140 + R * Math.cos((deg * Math.PI) / 180), 134 + R * Math.sin((deg * Math.PI) / 180)];
  const [x1, y1] = point(160), [x2, y2] = point(380);
  const d = `M${x1.toFixed(1)} ${y1.toFixed(1)} A${R} ${R} 0 1 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`;
  return (
    <div className="relative mx-auto w-full max-w-[280px]" role="img" aria-label={`${label}: ${figure}`}>
      <svg viewBox="0 0 280 218" className="block w-full">
        <path d={d} fill="none" stroke="currentColor" strokeOpacity=".2" strokeWidth="13" strokeLinecap="round" />
        {part > 0 && <path d={d} fill="none" stroke="currentColor" strokeWidth="13" strokeLinecap="round" pathLength={100} strokeDasharray={`${part * 100} 100`} />}
      </svg>
      <div className="gauge-disc absolute top-[16%] left-1/2 grid aspect-square w-[62%] -translate-x-1/2 place-content-center justify-items-center rounded-full text-center">
        {icon && <span className="mb-1 grid size-10 place-items-center rounded-full border border-white/20"><Icon name={icon} size={18} /></span>}
        <b className="serif text-[3.25rem] leading-none font-medium">{figure}</b>
        <span className="mono mt-2 max-w-[9rem] text-[10px] leading-tight uppercase opacity-75">{label}</span>
      </div>
    </div>
  );
}

export const Orb = ({ href, icon, value, label }: { href: string; icon: string; value: ReactNode; label: string }) => (
  <a href={href} className="flex min-w-0 flex-col items-center gap-2">
    <span className="grid aspect-[4/5] w-full max-w-[72px] place-content-center justify-items-center gap-1 rounded-full border border-line bg-card">
      <Icon name={icon} size={18} /><b className="text-lg font-medium">{value}</b>
    </span>
    <span className="w-full truncate text-center text-[11px] text-mute">{label}</span>
  </a>
);

const SKIES: Record<string, [string, string, string, string]> = {
  dawn: ['#1d3550', '#8a7090', '#f0b08a', '#ffd9a8'],
  day: ['#1c4f78', '#4f8fae', '#a9d0d6', '#f4e3bd'],
  dusk: ['#16263f', '#5a4a70', '#d98560', '#ffcf8a'],
  night: ['#05090f', '#0d1d2e', '#1d3b4c', '#3a6470'],
};

/** An original mountain landscape whose sky follows the hour. */
export function Scene({ hour }: { hour: number }) {
  const [a, b, c, glow] = SKIES[hour >= 5 && hour < 10 ? 'dawn' : hour >= 10 && hour < 17 ? 'day' : hour >= 17 && hour < 21 ? 'dusk' : 'night'];
  const trees = Array.from({ length: 34 }, (_, i) => { const x = i * 12 - 6, h = 22 + ((i * 37) % 23); return `M${x} 420 L${x + 9} ${420 - h - 18} L${x + 18} 420Z`; }).join('');
  return (
    <svg className="absolute inset-0 size-full" viewBox="0 0 390 460" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={a} /><stop offset=".45" stopColor={b} /><stop offset=".72" stopColor={c} /></linearGradient>
        <radialGradient id="sun" cx=".72" cy=".42" r=".5"><stop offset="0" stopColor={glow} stopOpacity=".85" /><stop offset="1" stopColor={glow} stopOpacity="0" /></radialGradient>
        <linearGradient id="rock" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={c} stopOpacity=".9" /><stop offset=".25" stopColor="#6b4a48" /><stop offset="1" stopColor="#1b2326" /></linearGradient>
      </defs>
      <rect width="390" height="460" fill="url(#sky)" /><rect width="390" height="460" fill="url(#sun)" />
      <path d="M0 290 L48 238 74 256 120 196 142 222 176 150 196 184 212 168 250 232 286 190 312 222 340 204 390 262V460H0Z" fill="url(#rock)" />
      <path d="M176 150 186 168 178 172 190 182 196 184 212 168 222 186 210 184 200 198 188 188 172 196 164 178Z M120 196 130 209 118 214 108 214Z M286 190 298 206 286 204 276 208Z" fill={glow} opacity=".8" />
      <path d="M0 330 L60 286 108 318 164 268 220 326 290 278 346 312 390 296V460H0Z" fill="#14242a" opacity=".88" />
      <path d={trees} fill="#0b1517" /><rect y="418" width="390" height="42" fill="#0b1517" />
    </svg>
  );
}
