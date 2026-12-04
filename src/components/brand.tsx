import clsx from 'clsx';

// Logo has no client-only behavior (no hooks, no handlers) and is rendered from plain server
// components too (e.g. the public landing page), so it imports clsx directly rather than the
// ('use client') ui module's cx re-export — calling a client module's export directly from
// server code throws, even for a trivial helper like this one.
const cx = clsx;

/**
 * LifeSphere mark: a sphere held by two arcs — personal life inside, people around it.
 *
 * Colors here are intentionally hard-coded rather than drawn from the shared --brand/--accent
 * tokens: the mark is meant to read as a richer, multi-tone badge than the rest of the UI, and
 * tying it to those tokens would change button/badge colors everywhere else too. No <defs>/ids
 * are used (gradients would need a unique id per instance) because this component is hook-free
 * and server-renderable, and the sidebar + top bar can both render it on the same page.
 */
export function Logo({ className, withWord = true, tone = 'dark' }: { className?: string; withWord?: boolean; tone?: 'dark' | 'light' }) {
  return (
    <span className={cx('inline-flex items-center gap-2.5', className)}>
      <svg viewBox="0 0 40 40" className="size-9 shrink-0" aria-hidden>
        <circle cx="20" cy="20" r="18" fill="#e4714a" />
        <circle cx="20" cy="20" r="8.5" fill="#fff6ee" />
        <path d="M7 24c3 7 10 10 16 9" stroke="#1f8f85" strokeWidth="3.2" fill="none" strokeLinecap="round" />
        <path d="M33 16c-3-7-10-10-16-9" stroke="#f2b134" strokeWidth="3.2" fill="none" strokeLinecap="round" />
        <circle cx="20" cy="20" r="3.4" fill="#e0507a" />
      </svg>
      {withWord && <span className={cx('font-display text-[1.35rem] font-semibold tracking-tight', tone === 'light' ? 'text-white' : 'text-ink')}>LifeSphere</span>}
    </span>
  );
}
