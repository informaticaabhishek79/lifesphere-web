'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Bell, BookOpen, Bot, BarChart3, CalendarDays, CheckSquare, ChevronDown, ClipboardList, Compass, FolderOpen, Globe, Hammer, Handshake, HeartHandshake, HeartPulse, Home, Inbox, Landmark, LifeBuoy, LogOut, Mail, Menu, MessagesSquare, Mic, PartyPopper, Package, Plane, Receipt, Search, Settings, Share2, Shield, ShieldCheck, ShoppingCart, Sparkles, Store, UsersRound, Users, X } from 'lucide-react';
import { api } from '@/lib/api';
import { useSession } from '@/lib/session';
import type { Feature } from '@/lib/types';
import { LOCALES, useI18n, type Locale } from '@/i18n';
import { Logo } from './brand';
import { InboxWatcher } from './inbox-watcher';
import { InstallBanner } from './install-app';
import { cx } from './ui';

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  feature?: Feature;
}

function useNav() {
  const { t } = useI18n();
  const { featureOn, isStaff, me } = useSession();
  const sections: { title?: string; items: NavItem[] }[] = [
    { items: [{ href: '/home', label: t('nav.home'), icon: Home }] },
    {
      // No visible title: Home + this group read as one list in the sidebar (per the design).
      items: [
        { href: '/tasks', label: t('nav.tasks'), icon: CheckSquare, feature: 'lifeos' },
        { href: '/reminders', label: t('nav.reminders'), icon: Bell, feature: 'lifeos' },
        { href: '/calendar', label: t('nav.calendar'), icon: CalendarDays, feature: 'lifeos' },
      ],
    },
    {
      title: t('nav.sectionHome'),
      items: [
        { href: '/households', label: t('nav.households'), icon: Users, feature: 'household' },
        { href: '/lists', label: t('nav.lists'), icon: ShoppingCart, feature: 'household' },
        { href: '/inventory', label: t('nav.inventory'), icon: Package, feature: 'household' },
        { href: '/budgets', label: t('nav.budgets'), icon: BarChart3, feature: 'household' },
      ],
    },
    {
      title: t('nav.sectionFamily'),
      items: [
        { href: '/care', label: t('nav.family'), icon: HeartHandshake, feature: 'familycare' },
        { href: '/contacts', label: t('nav.contacts'), icon: UsersRound, feature: 'familycare' },
        { href: '/sharing', label: t('nav.sharing'), icon: Share2, feature: 'familycare' },
        { href: '/check-ins', label: t('nav.checkins'), icon: HeartPulse, feature: 'familycare' },
        { href: '/help', label: t('nav.help'), icon: LifeBuoy, feature: 'familycare' },
      ],
    },
    {
      title: t('nav.sectionCommunity'),
      items: [
        { href: '/community', label: t('nav.community'), icon: MessagesSquare, feature: 'community' },
        { href: '/civic', label: t('nav.civic'), icon: Landmark, feature: 'community' },
      ],
    },
    // Discover is a deliberate opt-in (Settings → Social), not part of the disabledFeatures
    // opt-out list above: it's the entry point to clubs and later friendship/event discovery,
    // kept structurally separate from FamilyCare's care-circle data and permissions.
    {
      title: t('nav.sectionDiscover'),
      items: me.preferences.socialEnabled
        ? [
            { href: '/discover', label: t('nav.discover'), icon: Compass },
            { href: '/experiences', label: t('nav.experiences'), icon: Plane },
            { href: '/events', label: t('nav.events'), icon: PartyPopper },
            { href: '/stories', label: t('nav.stories'), icon: BookOpen },
          ]
        : [],
    },
    // LifeCompanions (friendship/activity matching) is a separate, deliberate opt-in from
    // Discover above — a materially higher-risk, stranger-messaging surface, so it gets its own
    // Settings toggle and its own nav entry rather than living inside Discover's tabs.
    {
      title: t('nav.sectionCompanions'),
      items: me.preferences.companionEnabled ? [{ href: '/companions', label: t('nav.companions'), icon: Handshake }] : [],
    },
    {
      title: t('nav.sectionHelp'),
      items: [
        { href: '/services', label: t('nav.services'), icon: Hammer, feature: 'services' },
        { href: '/service-requests', label: t('nav.serviceRequests'), icon: ClipboardList, feature: 'services' },
        { href: '/consumer', label: t('nav.consumer'), icon: Receipt, feature: 'consumer' },
        { href: '/assistant', label: t('nav.assistant'), icon: Bot, feature: 'assistant' },
        { href: '/knowledge', label: t('nav.knowledge'), icon: BookOpen },
        { href: '/provider-portal', label: t('nav.providerPortal'), icon: Store, feature: 'services' },
      ],
    },
    {
      title: t('nav.sectionAgents'),
      items: [
        { href: '/voice', label: t('nav.voice'), icon: Mic, feature: 'assistant' },
        { href: '/agents', label: t('nav.agents'), icon: Bot, feature: 'agents' },
        { href: '/email', label: t('nav.email'), icon: Mail, feature: 'agents' },
        { href: '/documents', label: t('nav.documents'), icon: FolderOpen, feature: 'documents' },
        { href: '/inbox', label: t('nav.inbox'), icon: Inbox, feature: 'documents' },
      ],
    },
    {
      title: t('nav.sectionYou'),
      items: [
        { href: '/notifications', label: t('nav.notifications'), icon: Bell },
        { href: '/settings', label: t('nav.settings'), icon: Settings },
        { href: '/privacy', label: t('nav.privacy'), icon: ShieldCheck },
        ...(isStaff ? [{ href: '/admin', label: t('nav.admin'), icon: Shield }] : []),
      ],
    },
  ];
  return sections
    .map((s) => ({ ...s, items: s.items.filter((i) => !i.feature || featureOn(i.feature)) }))
    .filter((s) => s.items.length > 0);
}

/** Round white icon button used in the top bar. */
const topIcon = 'flex size-11 shrink-0 items-center justify-center rounded-full bg-surface/95 text-ink shadow-[0_4px_16px_-6px_rgb(16_40_35/0.22)] hover:bg-surface';

function isActive(pathname: string, href: string) {
  return href === '/home' ? pathname === '/home' : pathname === href || pathname.startsWith(`${href}/`);
}

function NavList({ onNavigate, dark, violet, warm, night }: { onNavigate?: () => void; dark?: boolean; violet?: boolean; warm?: boolean; night?: 'navy' | 'plum' | 'sky' | null }) {
  const sections = useNav();
  const pathname = usePathname();
  const navRef = useRef<HTMLElement>(null);
  // Keep the current page's item in view when the sidebar list is taller than the screen:
  // its section starts near the top, with the one item before the section showing above it.
  useEffect(() => {
    const el = navRef.current?.querySelector<HTMLElement>('[aria-current="page"]');
    let box = el?.parentElement ?? null;
    while (box && !(box.scrollHeight > box.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(box).overflowY))) box = box.parentElement;
    if (!el || !box) return;
    const boxTop = box.getBoundingClientRect().top;
    const elTop = el.getBoundingClientRect().top - boxTop;
    if (elTop >= 0 && elTop <= box.clientHeight - 60) return;
    const section = el.closest('ul')?.parentElement;
    const before = section?.previousElementSibling?.querySelector<HTMLElement>('li:last-child');
    const anchor = before ?? section ?? el;
    box.scrollTop += anchor.getBoundingClientRect().top - boxTop - 6;
  }, [pathname]);
  return (
    <nav ref={navRef} aria-label="Main">
      {sections.map((s, i) => (
        // Titled sections start with a thin divider; untitled ones continue the list above them.
        <div key={i} className={cx(i > 0 && (s.title ? cx('mt-3 border-t pt-3', dark ? 'border-white/12' : 'border-line') : 'mt-1'))}>
          {s.title && <div className={cx('mb-1.5 px-3.5 text-[0.68rem] font-semibold uppercase tracking-[0.14em]', dark ? 'text-white/80' : 'text-muted')}>{s.title}</div>}
          <ul className="space-y-1">
            {s.items.map((item) => {
              const active = isActive(pathname, item.href);
              const Icon = item.icon;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={active ? 'page' : undefined}
                    className={cx(
                      'flex items-center gap-3 rounded-full px-3.5 text-[0.92rem] font-medium transition-colors',
                      s.title ? 'py-1.5' : 'py-2',
                      dark
                        ? active
                          ? night === 'sky'
                            ? 'bg-gradient-to-r from-[#f97316] to-[#fb923c] text-white shadow-[0_8px_18px_-8px_rgb(249_115_22/0.85)]'
                            : night === 'navy'
                            ? 'border border-[#ffc35c]/60 bg-gradient-to-r from-[#f59e0b] to-[#f6b443] text-white shadow-[0_8px_18px_-8px_rgb(246_166_35/0.8)]'
                            : night === 'plum'
                              ? 'bg-gradient-to-r from-[#f37b67] to-[#ef8a74] text-white shadow-[0_8px_18px_-8px_rgb(243_123_103/0.8)]'
                              : violet
                            ? warm
                              ? 'bg-gradient-to-r from-[#7a2ff5] via-[#d43dae] to-[#f8a23c] text-white shadow-[0_8px_18px_-8px_rgb(122_47_245/0.7)]'
                              : 'bg-gradient-to-r from-[#e2369b] via-[#ee5e7f] to-[#f8a23f] text-white shadow-[0_8px_18px_-8px_rgb(226_54_155/0.7)]'
                            : 'bg-gradient-to-r from-[#1b9a7f] via-[#62ad88] to-[#d8c37f] text-white shadow-[0_6px_16px_-8px_rgb(0_0_0/0.5)]'
                          : cx('text-white/90 hover:bg-white/10 hover:text-white', item.href === '/help' && '!text-[#ffb4a8]')
                        : cx(active ? 'bg-brand text-brand-ink' : 'text-ink-2 hover:bg-bg-2 hover:text-ink', item.href === '/help' && !active && 'text-danger'),
                    )}
                  >
                    <Icon className="size-[1.2rem] shrink-0" strokeWidth={1.8} />
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function useUnread() {
  return useQuery({
    queryKey: ['notifications', 'unread'],
    queryFn: () => api.get<{ unreadCount: number }>('/v1/notifications', { limit: 1 }),
    refetchInterval: 60_000,
    select: (d) => d.unreadCount,
  });
}

function useIntegrations() {
  return useQuery({
    queryKey: ['health'],
    queryFn: () => api.get<{ integrations: Record<string, string> }>('/v1/health/ready'),
    staleTime: 10 * 60_000,
    retry: false,
  });
}

function LanguageSwitch() {
  const { t, locale, setLocale } = useI18n();
  const qc = useQueryClient();
  const current = LOCALES.find((l) => l.code === locale);
  return (
    <label className="relative flex h-11 shrink-0 cursor-pointer items-center gap-2 rounded-full bg-surface/95 px-3 text-sm font-semibold text-ink shadow-[0_4px_16px_-6px_rgb(16_40_35/0.22)] focus-within:ring-2 focus-within:ring-brand/40 hover:bg-surface sm:px-4">
      <Globe className="size-[1.15rem] shrink-0" strokeWidth={1.8} aria-hidden />
      <span aria-hidden className="sm:hidden">{locale.toUpperCase()}</span>
      <span aria-hidden className="hidden max-w-[8rem] truncate sm:inline">{current?.label}</span>
      <ChevronDown className="size-3.5 shrink-0 opacity-70" aria-hidden />
      {/* The native select sits invisibly on top, so the platform's own picker opens on every device. */}
      <select
        aria-label={t('common.language')}
        value={locale}
        onChange={(e) => {
          const next = e.target.value as Locale;
          void setLocale(next);
          // Remember on the account too, so notifications use the same language.
          api.patch('/v1/me/profile', { locale: next }).then(() => qc.invalidateQueries({ queryKey: ['me'] })).catch(() => {});
        }}
        className="absolute inset-0 cursor-pointer opacity-0"
      >
        {LOCALES.map((l) => (
          <option key={l.code} value={l.code}>
            {l.label}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Account card. Only a gear is visible (per the design); it opens a small menu holding Settings
 *  and Sign out, so signing out is still one click away rather than removed. */
function UserMenu({ dark, violet }: { dark?: boolean; violet?: boolean }) {
  const { me } = useSession();
  const { t } = useI18n();
  const router = useRouter();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);
  const signOut = async () => {
    try {
      await api.post('/v1/auth/logout');
    } catch {
      /* cookie is cleared either way */
    }
    qc.clear();
    router.replace('/sign-in');
    router.refresh();
  };
  const initial = [...(me.profile.displayName ?? '?').trim()][0]?.toUpperCase() ?? '?';
  return (
    <div ref={boxRef} className="relative">
      <div className={cx('flex items-center gap-3 rounded-2xl border px-3 py-3', dark ? 'border-white/25 bg-white/10 backdrop-blur-sm' : 'border-line bg-surface')}>
        <span aria-hidden className={cx('flex size-10 shrink-0 items-center justify-center rounded-full text-base font-bold', violet ? 'bg-[#fde8d8] text-[#5b2a86]' : 'bg-[#fbe3a8] text-[#4a3b12]')}>
          {initial}
        </span>
        <div className="min-w-0 flex-1">
          <div className={cx('truncate text-[0.92rem] font-semibold', dark ? 'text-white' : 'text-ink')}>{me.profile.displayName}</div>
          <div className={cx('truncate text-xs', dark ? 'text-white/75' : 'text-muted')}>
            <bdi dir="ltr">{me.phoneMasked ?? me.emailMasked}</bdi>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-label={t('nav.settings')}
          title={t('nav.settings')}
          className={cx('rounded-full p-1.5', dark ? 'text-white hover:bg-white/15' : 'text-ink-2 hover:bg-bg-2')}
        >
          <Settings className="size-5" strokeWidth={1.8} />
        </button>
      </div>
      {open && (
        <div role="menu" className="absolute end-0 bottom-[calc(100%+0.5rem)] z-50 w-48 overflow-hidden rounded-xl border border-line bg-surface py-1.5 shadow-lg">
          <Link role="menuitem" href="/settings" onClick={() => setOpen(false)} className="flex items-center gap-2.5 px-3.5 py-2 text-sm font-medium text-ink hover:bg-bg-2">
            <Settings className="size-4 text-muted" />
            {t('nav.settings')}
          </Link>
          <button role="menuitem" type="button" onClick={signOut} className="flex w-full items-center gap-2.5 px-3.5 py-2 text-start text-sm font-medium text-ink hover:bg-bg-2">
            <LogOut className="size-4 text-muted" />
            {t('common.signOut')}
          </button>
        </div>
      )}
    </div>
  );
}

/** Decorative leaf shapes anchored to the bottom of the sidebar. Purely cosmetic (aria-hidden,
 *  pointer-events-none) — never covers nav items because the sidebar's own content scrolls in
 *  front of it and this sits behind, clipped to the aside's rounded corner. */
function SidebarLeaves({ violet, warm }: { violet?: boolean; warm?: boolean }) {
  // [glow, leaf A, leaf B, leaf C]
  const c = warm ? ['#f472b6', '#fb923c', '#f59e0b', '#f9a8d4'] : violet ? ['#c084fc', '#a78bfa', '#8b5cf6', '#c4b5fd'] : ['#3fbf8f', '#6cc46e', '#4fae5e', '#9fd77b'];
  return (
    <svg
      aria-hidden
      viewBox="0 0 280 220"
      preserveAspectRatio="xMinYMax slice"
      className="pointer-events-none absolute inset-x-0 bottom-0 h-36 w-full opacity-90"
    >
      {/* soft light glow behind the account card */}
      <ellipse cx="140" cy="200" rx="170" ry="70" fill={c[0]} fillOpacity="0.18" />
      {/* left leaf cluster */}
      <path d="M-6 150C12 118 44 104 74 110 60 138 30 156-6 150Z" fill={c[1]} fillOpacity="0.85" />
      <path d="M-10 182C8 150 40 140 66 148 50 172 20 188-10 182Z" fill={c[2]} fillOpacity="0.9" />
      <path d="M10 128C24 100 50 86 76 88 66 112 42 128 10 128Z" fill={c[3]} fillOpacity="0.7" />
      {/* right leaf cluster */}
      <path d="M286 150C268 118 236 104 206 110 220 138 250 156 286 150Z" fill={c[1]} fillOpacity="0.85" />
      <path d="M290 182C272 150 240 140 214 148 230 172 260 188 290 182Z" fill={c[2]} fillOpacity="0.9" />
      <path d="M270 126C256 100 232 88 208 90 218 112 240 126 270 126Z" fill={c[3]} fillOpacity="0.65" />
    </svg>
  );
}

/** A lightweight, fully client-side search over the app's own nav items — no backend search
 *  endpoint exists, so this filters the same section/label data NavList already renders rather
 *  than being a decorative box that silently does nothing when someone types into it. */
function NavSearch() {
  const { t } = useI18n();
  const sections = useNav();
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);

  const flatItems = useMemo(() => sections.flatMap((s) => s.items), [sections]);
  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return flatItems.filter((i) => i.label.toLowerCase().includes(q)).slice(0, 8);
  }, [flatItems, query]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
      }
      if (e.key === 'Escape') setOpen(false);
    }
    function onClick(e: MouseEvent) {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClick);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onClick);
    };
  }, []);

  function go(href: string) {
    router.push(href);
    setQuery('');
    setOpen(false);
    inputRef.current?.blur();
  }

  return (
    <div ref={boxRef} className="relative hidden w-full max-w-md sm:block">
      <Search className="pointer-events-none absolute top-1/2 start-4 size-[1.15rem] -translate-y-1/2 text-ink-2" strokeWidth={1.8} aria-hidden />
      <input
        ref={inputRef}
        type="search"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && results[0]) go(results[0].href);
        }}
        placeholder={t('shell.searchPlaceholder')}
        aria-label={t('shell.searchPlaceholder')}
        className="h-11 w-full rounded-full border border-white/70 bg-surface/95 ps-11 pe-20 text-sm shadow-[0_4px_16px_-6px_rgb(16_40_35/0.22)] placeholder:text-ink-2 focus:border-brand focus:outline-none focus:ring-3 focus:ring-brand/15"
      />
      <kbd className="pointer-events-none absolute top-1/2 end-2.5 -translate-y-1/2 rounded-lg bg-bg-2 px-2 py-1 font-sans text-xs font-semibold text-ink">Ctrl K</kbd>
      {open && results.length > 0 && (
        <ul className="absolute inset-x-0 top-[calc(100%+0.4rem)] z-40 overflow-hidden rounded-xl border border-line bg-surface py-1.5 shadow-lg">
          {results.map((r) => {
            const Icon = r.icon;
            return (
              <li key={r.href}>
                <button type="button" onClick={() => go(r.href)} className="flex w-full items-center gap-3 px-3.5 py-2 text-start text-sm font-medium text-ink hover:bg-bg-2">
                  <Icon className="size-4 shrink-0 text-muted" aria-hidden />
                  {r.label}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { t } = useI18n();
  const { me, fmt, featureOn } = useSession();
  const pathname = usePathname();
  const [drawer, setDrawer] = useState(false);
  const { data: unread = 0 } = useUnread();
  const { data: health } = useIntegrations();
  // Channels people would notice. Phone-app push is left out until there is a phone app to receive it.
  // SMS is left out of this banner too: it's deliberately left in mock mode until Twilio is upgraded,
  // so a persistent "test mode" warning about it on every page isn't useful signal.
  const simulatedList = health ? (['email', 'webPush', 'ai'] as const).filter((k) => health.integrations[k] === 'simulated' || (k === 'ai' && health.integrations.ai === 'mock')) : [];
  const simulated = simulatedList.length > 0;

  useEffect(() => {
    setDrawer(false);
  }, [pathname]);

  // The top bar is transparent at the top of the page (so a page's hero photo can show through
  // behind it) and only gets a solid background once content scrolls underneath it.
  // Pages can carry their own sidebar colour (per their design): Reminders is purple, the rest teal.
  const violet = pathname.startsWith('/reminders') || pathname.startsWith('/calendar') || pathname.startsWith('/households') || pathname.startsWith('/lists') || pathname.startsWith('/inventory') || pathname.startsWith('/budgets') || pathname === '/care';
  // Households keeps the purple sidebar but its Get help button runs pink-to-orange like Calendar's.
  const helpWarm = pathname.startsWith('/calendar') || pathname.startsWith('/households') || pathname.startsWith('/lists') || pathname.startsWith('/inventory') || pathname.startsWith('/budgets') || pathname === '/care';
  // Calendar's design uses warmer accents (purple-to-orange pill, orange/pink leaves).
  const warm = pathname.startsWith('/calendar');
  // Trusted contacts is navy with orange accents; its Invite page is plum with coral (dark designs).
  // Community keeps a light page but a deep-navy sidebar with a blue active item and a sunset glow.
  const navySide = pathname.startsWith('/community');
  const night: 'navy' | 'plum' | null = pathname === '/contacts' || pathname === '/sharing' || pathname === '/check-ins' || pathname === '/help' || pathname === '/civic' || pathname === '/discover' || pathname === '/experiences' ? 'navy' : pathname.startsWith('/contacts/invite') ? 'plum' : null;
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const bottom = [
    { href: '/home', label: t('nav.home'), icon: Home },
    ...(featureOn('lifeos') ? [{ href: '/tasks', label: t('nav.tasks'), icon: CheckSquare }] : []),
    ...(featureOn('familycare') ? [{ href: me.preferences.homeMode === 'caregiver' ? '/care' : '/check-ins', label: t('nav.family'), icon: HeartPulse }] : []),
    { href: '/notifications', label: t('nav.notifications'), icon: Bell, badge: unread },
  ];

  // Guided setup: no menus, just the steps.
  if (pathname.startsWith('/get-started')) {
    return (
      <div className="min-h-dvh">
        <header className="flex h-15 items-center justify-between gap-2 px-4 sm:px-6">
          <Link href="/home" aria-label="LifeSphere home">
            <Logo />
          </Link>
          <LanguageSwitch />
        </header>
        <main id="main" className="px-4 pt-8 pb-16 sm:px-6">
          {children}
        </main>
      </div>
    );
  }

  return (
    <div className={cx('min-h-dvh lg:grid lg:grid-cols-[14rem_1fr]', night && cx('ls-night', night === 'navy' ? 'ls-navy' : 'ls-plum'))}>
      {featureOn('documents') && <InboxWatcher userId={me.id} />}
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:start-2 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-4 focus:py-2">
        {t('common.skipToContent')}
      </a>

      {/* Sidebar */}
      <aside className={cx('sticky top-0 relative hidden h-dvh flex-col overflow-hidden bg-gradient-to-b lg:flex', night === 'navy' ? 'border-e border-[#1d3152] from-[#0b1730] via-[#081327] to-[#060f20]' : night === 'plum' ? 'border-e border-[#45293f] from-[#3a1d34] via-[#2b1527] to-[#22101e]' : navySide ? 'from-[#0b1a3a] via-[#0b1838] to-[#0a1532]' : violet ? 'from-[#3c1a6d] via-[#47217e] to-[#3a1a6b]' : 'from-[#0f5b53] via-[#0d4f47] to-[#0b4a3c]')}>
        {navySide && <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-56 bg-[linear-gradient(to_top,rgb(255_140_60/0.55),rgb(120_70_160/0.25)_40%,transparent_75%)]" />}
        {night === 'navy' && <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_10%_95%,rgb(37_99_235/0.35),transparent_55%)]" />}
        {(pathname === '/civic' || pathname === '/discover' || pathname === '/experiences') && (
          <svg aria-hidden viewBox="0 0 224 160" preserveAspectRatio="none" className="pointer-events-none absolute inset-x-0 bottom-24 h-40 w-full">
            <path d="M0 150C70 140 150 100 224 20L224 60C160 120 80 152 0 160Z" fill="url(#civicSwoosh)" opacity="0.9" />
            <defs>
              <linearGradient id="civicSwoosh" x1="0" y1="1" x2="1" y2="0">
                <stop offset="0" stopColor="#f59e0b" stopOpacity="0" />
                <stop offset="0.6" stopColor="#f6a623" stopOpacity="0.55" />
                <stop offset="1" stopColor="#ffcf6e" stopOpacity="0.9" />
              </linearGradient>
            </defs>
          </svg>
        )}
        {violet && <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_90%_28%,rgb(217_70_239/0.32),transparent_55%)]" />}
        <div className="relative z-10 px-6 pt-6 pb-5">
          <Link href="/home" aria-label="LifeSphere home">
            <Logo tone="light" variant={violet ? 'violet' : 'default'} />
          </Link>
        </div>
        <div className="relative z-10 flex-1 overflow-y-auto px-3.5 pb-4 scrollbar-thin">
          <NavList dark violet={violet} warm={warm} night={navySide ? 'sky' : night} />
        </div>
        <div className="relative z-10 px-3.5 pt-2 pb-3.5">
          <UserMenu dark violet={violet} />
        </div>
        {!night && !navySide && <SidebarLeaves violet={violet} warm={warm} />}
      </aside>

      {/* `relative isolate` so a page can place a full-bleed backdrop (e.g. the Tasks hero photo)
       *  behind both the top bar and its own content. */}
      <div className="relative isolate flex min-w-0 flex-col">
        {/* Top bar */}
        <header className={cx('sticky top-0 z-30 transition-colors', scrolled ? 'border-b border-line bg-bg/85 backdrop-blur' : 'border-b border-transparent bg-transparent')}>
          <div className="flex h-[4.5rem] items-center gap-1.5 px-3 sm:gap-2.5 sm:px-6 lg:px-8">
            <button type="button" className="flex size-11 items-center justify-center rounded-full bg-surface/95 text-ink shadow-[0_4px_16px_-6px_rgb(16_40_35/0.22)] lg:hidden" onClick={() => setDrawer(true)} aria-label={t('common.menu')}>
              <Menu className="size-5" />
            </button>
            <Link href="/home" className="hidden sm:block lg:hidden" aria-label="LifeSphere home">
              <Logo withWord={false} />
            </Link>
            <div className="flex flex-1 justify-center px-1 sm:justify-start">
              <NavSearch />
            </div>
            <LanguageSwitch />
            {me.preferences.socialEnabled && (
              <Link href="/discover" className={cx(topIcon, 'max-sm:hidden')} aria-label={t('nav.discover')} title={t('nav.discover')}>
                <Sparkles className="size-5" strokeWidth={1.8} />
              </Link>
            )}
            {featureOn('assistant') && (
              <Link href="/voice?listen=1" className={cx(topIcon, 'max-sm:hidden')} aria-label={t('nav.voice')} title={t('nav.voice')}>
                <Mic className="size-5" strokeWidth={1.8} />
              </Link>
            )}
            <Link href="/notifications" className={cx(topIcon, 'relative')} aria-label={`${t('nav.notifications')}${unread ? ` (${t('shell.unread', { count: unread })})` : ''}`}>
              <Bell className="size-5" strokeWidth={1.8} />
              {unread > 0 && <span aria-hidden className="absolute top-2.5 end-2.5 size-2.5 rounded-full bg-[#e5484d] ring-2 ring-surface" />}
            </Link>
            {featureOn('familycare') && (
              <Link href="/help" className={cx('ms-1 inline-flex h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-4 text-sm font-semibold text-white sm:px-5', navySide ? 'bg-gradient-to-r from-[#f04a2a] to-[#f7703a] shadow-[0_6px_16px_-8px_rgb(240_74_42/0.8)] hover:brightness-105' : night === 'navy' ? 'bg-gradient-to-r from-[#f59e0b] to-[#f8b13f] !text-[#1a1203] shadow-[0_6px_16px_-8px_rgb(246_166_35/0.8)] hover:brightness-105' : night === 'plum' ? 'bg-gradient-to-r from-[#f37b67] to-[#f59a6c] shadow-[0_6px_16px_-8px_rgb(243_123_103/0.8)] hover:brightness-105' : violet ? helpWarm ? 'bg-gradient-to-r from-[#e2329a] to-[#f8a23c] shadow-[0_6px_16px_-8px_rgb(226_50_154/0.8)] hover:brightness-95' : 'bg-gradient-to-r from-[#d42f8f] to-[#f2578b] shadow-[0_6px_16px_-8px_rgb(212_47_143/0.8)] hover:brightness-95' : 'bg-[#c8453f] shadow-[0_6px_16px_-8px_rgb(200_69_63/0.8)] hover:bg-[#b03a35]')}>
                <LifeBuoy className="size-[1.15rem]" strokeWidth={1.8} />
                {t('shell.getHelp')}
              </Link>
            )}
          </div>
          {simulated && (
            <div className="border-t border-warn/20 bg-warn-soft px-4 py-1.5 text-center text-xs font-medium text-warn sm:px-6">{t('shell.simulatedBanner', { list: simulatedList.map((k) => t(`shell.channel.${k}`)).join(', ') })}</div>
          )}
          {me.status === 'pending_deletion' && me.deletionRequestedAt && (
            <div className="border-t border-danger/20 bg-danger-soft px-4 py-2 text-center text-sm font-medium text-danger">
              {t('shell.pendingDeletion', { date: fmt.date(new Date(new Date(me.deletionRequestedAt).getTime() + 7 * 86400000)) })}
            </div>
          )}
        </header>

        <main id="main" className={cx('mx-auto w-full flex-1 px-4 pt-4 pb-28 sm:px-6 lg:px-8 lg:pt-5 lg:pb-12', night || navySide ? 'max-w-[90rem]' : 'max-w-6xl')}>
          {pathname === '/home' && <InstallBanner />}
          {children}
        </main>
      </div>

      {/* Mobile drawer */}
      {drawer && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setDrawer(false)} />
          <div className="rise absolute inset-y-0 start-0 flex w-[85%] max-w-xs flex-col bg-surface-2 shadow-xl">
            <div className="flex items-center justify-between px-5 pt-5 pb-3">
              <Logo />
              <button type="button" onClick={() => setDrawer(false)} className="rounded-lg p-2 hover:bg-bg-2" aria-label={t('common.close')}>
                <X className="size-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-3 pb-4">
              <NavList onNavigate={() => setDrawer(false)} />
            </div>
            <div className="border-t border-line p-3">
              <UserMenu />
            </div>
          </div>
        </div>
      )}

      {/* Mobile bottom navigation */}
      <nav aria-label="Quick" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        <ul className="grid grid-cols-5">
          {bottom.map((b) => {
            const Icon = b.icon;
            const active = isActive(pathname, b.href);
            return (
              <li key={b.href}>
                <Link href={b.href} aria-current={active ? 'page' : undefined} className={cx('relative flex flex-col items-center gap-0.5 py-2 text-[0.7rem] font-semibold', active ? 'text-brand' : 'text-muted')}>
                  <Icon className="size-5" />
                  {b.label}
                  {'badge' in b && (b.badge ?? 0) > 0 && <span className="absolute top-1 end-[30%] size-2 rounded-full bg-accent" />}
                </Link>
              </li>
            );
          })}
          <li>
            <button type="button" onClick={() => setDrawer(true)} className="flex w-full flex-col items-center gap-0.5 py-2 text-[0.7rem] font-semibold text-muted">
              <Menu className="size-5" />
              {t('common.more')}
            </button>
          </li>
        </ul>
      </nav>
    </div>
  );
}

export function ShellFallback() {
  return (
    <div className="flex min-h-dvh items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        <Logo />
        <div className="h-1 w-32 overflow-hidden rounded-full bg-bg-2">
          <div className="skeleton h-full w-full" />
        </div>
      </div>
    </div>
  );
}
