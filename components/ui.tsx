'use client';
import { useEffect, type ReactNode } from 'react';

const PATHS: Record<string, string> = {
  today: 'M3 11 12 4l9 7M5 10v10h14V10', health: 'M12 20s-8-5-8-11a4.500 4.500 0 0 1 8-2.500A4.500 4.500 0 0 1 20 9c0 6-8 11-8 11Z', plan: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4', money: 'M3 7h18v11H3zM3 11h18M7 15h3',
  more: 'M5 12h.01M12 12h.01M19 12h.01', food: 'M6 3v8a2 2 0 0 0 4 0V3M8 3v18M18 3c-3 2-3 9 0 10v8', body: 'M20 14A8 8 0 0 1 10 4a8 8 0 1 0 10 10Z', mind: 'M12 3a9 9 0 1 0 9 9M8 14s1.500 2 4 2 4-2 4-2M9 9h.01M15 9h.01',
  faith: 'M12 3v18M6 8h12', business: 'M4 8h16v11H4zM9 8V5h6v3', people: 'M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7ZM3 20c0-4 3-6 6-6s6 2 6 6M16 5a3 3 0 0 1 0 6M18 14c2 1 3 3 3 6',
  learn: 'M3 8l9-4 9 4-9 4zM7 10v5c3 3 7 3 10 0v-5', adventure: 'M3 20 10 7l4 7 2-3 5 9z', ask: 'M4 5h16v11H9l-5 4zM9 10h.01M12 10h.01M15 10h.01', settings: 'M4 7h10M18 7h2M4 17h4M12 17h8M16 5v4M10 15v4', plus: 'M12 5v14M5 12h14', check: 'M5 13l4 4L19 7', x: 'M6 6l12 12M18 6 6 18', review: 'M4 20V10M10 20V4M16 20v-7M22 20H2', chevron: 'M9 6l6 6-6 6', pill: 'M10.500 20.500a5 5 0 0 1-7-7l10-10a5 5 0 0 1 7 7ZM8.500 8.500l7 7', drop: 'M12 3s7 7 7 12a7 7 0 0 1-14 0c0-5 7-12 7-12Z', pulse: 'M3 12h4l3-8 4 16 3-8h4', doc: 'M6 3h8l5 5v13H6zM14 3v5h5M9 13h7M9 17h7',
};
export const Icon = ({ name, size = 22 }: { name: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={PATHS[name]} /></svg>
);

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', key);
    return () => { window.removeEventListener('keydown', key); document.body.style.overflow = overflow; };
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-sm md:items-center" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} className="sheet-in max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-t-[2rem] border border-line bg-card p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] md:rounded-3xl" onClick={e => e.stopPropagation()}>
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-line md:hidden" />
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button className="-mr-2 grid size-11 place-items-center text-mute" onClick={onClose} aria-label="Close"><Icon name="x" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export const Card = ({ title, action, children, className = '' }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) => (
  <section className={`card ${className}`}>
    {(title || action) && <div className="mb-3 flex items-center justify-between gap-2"><h2 className="text-[15px] font-semibold tracking-tight">{title}</h2>{action}</div>}
    {children}
  </section>
);
export const Stat = ({ label, value, note }: { label: string; value: ReactNode; note?: ReactNode }) => (
  <div className="rounded-2xl bg-soft p-3.5"><div className="text-xs leading-tight text-mute">{label}</div><div className="mt-1 text-2xl font-semibold tracking-tight">{value}</div>{note && <div className="text-xs text-mute">{note}</div>}</div>
);
export const Stats = ({ children }: { children: ReactNode }) => <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{children}</div>;
export const Notice = ({ children }: { children: ReactNode }) => <div className="rounded-2xl border border-line bg-soft p-4 text-sm leading-relaxed text-mute">{children}</div>;

export const Empty = ({ icon, title, children }: { icon: string; title: string; children?: ReactNode }) => (
  <div className="flex flex-col items-center gap-2 rounded-3xl border border-dashed border-line px-6 py-8 text-center">
    <span className="grid size-12 place-items-center rounded-2xl bg-soft text-mute"><Icon name={icon} /></span>
    <p className="font-semibold">{title}</p>
    {children && <div className="mute max-w-xs">{children}</div>}
  </div>
);

/** Progress ring: how much of something that was planned is recorded. Never red. */
export function Ring({ value, total, size = 72, label }: { value: number; total: number; size?: number; label: string }) {
  const r = 30, c = 2 * Math.PI * r, part = total ? Math.min(1, value / total) : 0;
  return (
    <svg width={size} height={size} viewBox="0 0 72 72" role="img" aria-label={`${label}: ${value}/${total}`}>
      <circle cx="36" cy="36" r={r} fill="none" stroke="currentColor" strokeOpacity=".2" strokeWidth="7" />
      {part > 0 && <circle cx="36" cy="36" r={r} fill="none" stroke="currentColor" strokeWidth="7" strokeLinecap="round" strokeDasharray={`${part * c} ${c}`} transform="rotate(-90 36 36)" />}
      <text x="36" y="41" textAnchor="middle" fontSize="15" fontWeight="700" fill="currentColor">{value}/{total}</text>
    </svg>
  );
}

export function download(name: string, text: string, type: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
