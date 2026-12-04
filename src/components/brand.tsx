import clsx from 'clsx';

// Logo has no client-only behavior (no hooks, no handlers) and is rendered from plain server
// components too (e.g. the public landing page), so it imports clsx directly rather than the
// ('use client') ui module's cx re-export — calling a client module's export directly from
// server code throws, even for a trivial helper like this one.
const cx = clsx;

/**
 * LifeSphere mark: a ring (the "sphere") with a green and a gold segment along its lower edge.
 *
 * Segment colors are hard-coded rather than drawn from the shared --brand/--accent tokens, so
 * restyling the mark never changes button/badge colors elsewhere. No <defs>/ids are used
 * (gradients would need a unique id per instance) because this component is hook-free and
 * server-renderable, and the sidebar + top bar can both render it on the same page.
 */
export function Logo({ className, withWord = true, tone = 'dark', variant = 'default' }: { className?: string; withWord?: boolean; tone?: 'dark' | 'light'; variant?: 'default' | 'violet' }) {
  const ring = tone === 'light' ? '#ffffff' : 'var(--brand)';
  return (
    <span className={cx('inline-flex items-center gap-2.5', className)}>
      {variant === 'violet' ? (
        // Purple-theme mark (Reminders): the same ring, split into violet/pink/orange/gold bands.
        <svg viewBox="0 0 40 40" className="size-9 shrink-0" aria-hidden>
          <circle cx="20" cy="20" r="13" fill="none" stroke="#8b5cf6" strokeWidth="6.5" />
          <path d="M20 7A13 13 0 0 1 32.55 16.6" fill="none" stroke="#ec4899" strokeWidth="6.5" />
          <path d="M32.55 16.6A13 13 0 0 1 26.5 31.26" fill="none" stroke="#f97316" strokeWidth="6.5" />
          <path d="M26.5 31.26A13 13 0 0 1 13.5 31.26" fill="none" stroke="#fbbf24" strokeWidth="6.5" />
          <circle cx="20" cy="20" r="5.5" fill="#ffffff" />
          <circle cx="21.2" cy="19" r="2.6" fill="#7c3aed" />
        </svg>
      ) : (
        <svg viewBox="0 0 40 40" className="size-9 shrink-0" aria-hidden>
          <circle cx="20" cy="20" r="13" fill="none" stroke={ring} strokeWidth="6.5" />
          <path d="M8.74 26.5A13 13 0 0 0 18.87 32.95" fill="none" stroke="#3fbf8f" strokeWidth="6.5" />
          <path d="M22.26 32.8A13 13 0 0 0 31.26 26.5" fill="none" stroke="#f2c14e" strokeWidth="6.5" />
        </svg>
      )}
      {withWord && <span className={cx('font-display text-[1.45rem] font-semibold tracking-tight', tone === 'light' ? 'text-white' : 'text-ink')}>LifeSphere</span>}
    </span>
  );
}
