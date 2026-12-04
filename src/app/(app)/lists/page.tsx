'use client';

import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { Check, ChevronDown, ChevronRight, Plus } from 'lucide-react';
import { api } from '@/lib/api';
import { useHouseholds } from '@/lib/data';
import { useSession } from '@/lib/session';
import type { ShoppingList } from '@/lib/types';
import { useI18n } from '@/i18n';
import { cx, ErrorNotice, LoadingBlock } from '@/components/ui';
import { CartGradientIcon, ListDialog } from '@/components/list-dialog';

const pill = 'inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-full px-7 text-[1rem] font-bold whitespace-nowrap transition';
const pillCta = 'bg-gradient-to-r from-[#e8189a] via-[#f0436a] to-[#fb9a24] text-white shadow-[0_10px_22px_-10px_rgb(232_24_154/0.85)] hover:brightness-95';

function Inner() {
  const { t } = useI18n();
  const { fmt } = useSession();
  const params = useSearchParams();
  const qc = useQueryClient();
  const households = useHouseholds();
  const [householdId, setHouseholdId] = useState(params.get('household') ?? '');
  const [archived, setArchived] = useState(false);
  const q = useQuery({ queryKey: ['lists', householdId, archived], queryFn: () => api.get<ShoppingList[]>('/v1/lists', { householdId: householdId || undefined, includeArchived: archived ? 'true' : undefined }) });
  const [open, setOpen] = useState(false);
  const hhName = (id: string | null) => households.data?.find((h) => h.id === id)?.name;
  const kinds = [
    { key: 'groceries', Icon: BasketIcon, card: 'from-[#fbf8ff] to-[#f1e9fd]' },
    { key: 'essentials', Icon: HouseIcon, card: 'from-[#fffcf6] to-[#fdf1e1]' },
    { key: 'health', Icon: HeartIcon, card: 'from-[#f8fbff] to-[#e6f1fc]' },
    { key: 'custom', Icon: StarIcon, card: 'from-[#fffafc] to-[#fce9f1]' },
  ] as const;

  return (
    <div>
      <ListsBackdrop />
      <div className="relative z-10">
        {/* Hero */}
        <div className="relative mb-4 flex flex-wrap items-start gap-4 px-1 sm:px-2">
          <GroceryArt className="pointer-events-none absolute -top-[2.6rem] right-[15rem] hidden h-[10.2rem] w-auto xl:block" />
          <div className="relative min-w-0 flex-1 basis-[19rem]">
            <div className="flex items-center gap-4">
              <span className="flex size-[4.4rem] shrink-0 items-center justify-center rounded-[1.3rem] bg-gradient-to-br from-white to-[#f6effd] shadow-[0_10px_24px_-12px_rgb(70_35_120/0.45)]">
                <CartGradientIcon className="size-10" />
              </span>
              <div className="min-w-0">
                <h1 className="text-[2.3rem] leading-none font-extrabold tracking-tight text-[#2a1454] sm:text-[2.6rem]">{t('lists.heroTitle')}</h1>
                <p className="mt-2 text-[1.05rem] leading-snug text-[#3a2f57]">{t('lists.heroSubtitle')}</p>
              </div>
            </div>
            <svg aria-hidden viewBox="0 0 180 12" className="ms-[5.4rem] mt-2 h-3 w-44 text-[#f4b02a]">
              <path d="M3 8C50 2 120 2 177 7" stroke="currentColor" strokeWidth="4" fill="none" strokeLinecap="round" />
            </svg>
          </div>
          <button type="button" onClick={() => setOpen(true)} className={cx(pill, pillCta, 'relative mt-3')}>
            <Plus className="size-5" strokeWidth={2.2} />
            {t('lists.new')}
          </button>
        </div>

        {/* Filters */}
        <div className="relative mb-4 flex flex-wrap items-center gap-4 px-1 sm:px-2">
          {(households.data?.length ?? 0) > 0 && (
            <div className="relative">
              <select
                aria-label={t('nav.households')}
                value={householdId}
                onChange={(e) => setHouseholdId(e.target.value)}
                className="h-10 appearance-none rounded-full border border-[#dccbf3] bg-white ps-4 pe-10 text-sm font-semibold text-[#2a1454] shadow-[0_2px_8px_-4px_rgb(110_60_180/0.25)] focus:border-[#a77bea] focus:outline-none"
              >
                <option value="">{t('lists.allMine')}</option>
                {(households.data ?? []).map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute end-3.5 top-1/2 size-4 -translate-y-1/2 text-[#7c3aed]" />
            </div>
          )}
          <label className="inline-flex cursor-pointer items-center gap-3 text-[0.98rem] font-medium text-[#2a1454]">
            <span className="relative flex size-6 items-center justify-center">
              <input type="checkbox" checked={archived} onChange={(e) => setArchived(e.target.checked)} className="peer absolute inset-0 cursor-pointer appearance-none rounded-md border-2 border-[#b9a3e0] bg-white checked:border-[#7c3aed] checked:bg-[#7c3aed] focus-visible:ring-3 focus-visible:ring-[#a77bea]/30 focus-visible:outline-none" />
              <Check className="pointer-events-none relative size-4 text-white opacity-0 peer-checked:opacity-100" strokeWidth={3} />
            </span>
            {t('lists.showArchivedLists')}
          </label>
        </div>

        {/* Kinds of list */}
        <ul className="mb-7 grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4 xl:pe-[5rem]">
          {kinds.map(({ key, Icon, card }) => (
            <li key={key} className={cx('flex items-center gap-2.5 rounded-[1.2rem] border-2 border-white/90 bg-gradient-to-br px-2.5 py-3 shadow-[0_12px_28px_-16px_rgb(70_35_120/0.4)]', card)}>
              <Icon className="size-[2.7rem] shrink-0" />
              <div className="min-w-0">
                <div className="text-[0.95rem] font-extrabold tracking-tight text-[#2a1454]">{t(`lists.kind.${key}`)}</div>
                <div className="mt-0.5 text-[0.75rem] leading-snug whitespace-nowrap text-[#4e4566]">{t(`lists.kind.${key}Body`)}</div>
              </div>
            </li>
          ))}
        </ul>

        {q.isLoading && <LoadingBlock />}
        <ErrorNotice error={q.error} onRetry={q.refetch} />
        {q.data?.length === 0 && (
          <div className="flex flex-col items-center gap-6 rounded-[1.75rem] border border-white bg-surface/85 px-6 py-8 text-center shadow-[0_16px_40px_-22px_rgb(70_35_120/0.35)] backdrop-blur-sm md:flex-row md:gap-0 md:px-10 md:py-6 md:text-start">
            <CartArt className="h-52 w-auto max-w-full shrink-0 md:h-[15rem]" />
            <div aria-hidden className="hidden h-52 w-px shrink-0 bg-[#e5dcef] md:mx-8 md:block" />
            <div className="flex flex-col items-center md:flex-1 md:items-start">
              <h2 className="text-[1.65rem] leading-tight font-extrabold tracking-tight text-[#2a1454]">{t('lists.emptyTitle')}</h2>
              <p className="mt-2 max-w-[22rem] text-[0.98rem] leading-relaxed text-[#3a2f57]">{t('lists.emptyBody')}</p>
              <button type="button" onClick={() => setOpen(true)} className={cx(pill, pillCta, 'mt-6 h-[3.2rem] px-8')}>
                <Plus className="size-5" strokeWidth={2.2} />
                {t('lists.new')}
              </button>
            </div>
          </div>
        )}
        {(q.data?.length ?? 0) > 0 && (
          <ul className="grid gap-3.5 sm:grid-cols-2">
            {q.data!.map((l) => (
              <li key={l.id}>
                <Link
                  href={`/lists/${l.id}`}
                  className="flex items-center gap-3.5 rounded-[1.3rem] border border-white bg-surface/90 px-4 py-4 shadow-[0_10px_26px_-16px_rgb(70_35_120/0.4)] transition hover:bg-surface"
                >
                  <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#fff1e6] to-[#fde3ef]">
                    <CartGradientIcon className="size-7" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[1.05rem] font-bold text-[#2a1454]">{l.name}</div>
                    <div className="text-sm text-[#4e4566]">
                      {t('lists.openItems', { count: l.openItems ?? 0 })} · {t('common.updated', { when: fmt.ago(l.updatedAt) })}
                    </div>
                    {(l.householdId || l.archivedAt) && (
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {l.householdId && <span className="rounded-full bg-[#e6f0fd] px-2.5 py-0.5 text-xs font-semibold text-[#2f7de1]">{hhName(l.householdId) ?? t('common.household')}</span>}
                        {l.archivedAt && <span className="rounded-full bg-[#f3eff8] px-2.5 py-0.5 text-xs font-semibold text-[#4e4566]">{t('lists.archived')}</span>}
                      </div>
                    )}
                  </div>
                  <ChevronRight className="size-5 shrink-0 text-[#a99cc0] rtl:rotate-180" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
      <ListDialog open={open} onClose={() => setOpen(false)} defaultHousehold={householdId} onCreated={() => qc.invalidateQueries({ queryKey: ['lists'] })} />
    </div>
  );
}

export default function ListsPage() {
  return (
    <Suspense>
      <Inner />
    </Suspense>
  );
}

/** Lavender-to-blush wash behind the content column, with a pink glow where the grocery art sits. */
function ListsBackdrop() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-br from-[#f1e8fc] via-[#f7effb] to-[#f8eef9]" />
      <div className="absolute -top-24 right-[16%] h-[22rem] w-[40rem] rounded-full bg-[radial-gradient(ellipse,rgb(255_210_230/0.9),rgb(250_220_240/0.3)_50%,transparent_72%)]" />
      <div className="absolute top-24 left-[28%] size-56 rounded-full bg-[#e5d6fb]/60 blur-3xl" />
      <div className="absolute bottom-0 right-[8%] size-80 rounded-full bg-[#f1dcf3]/50 blur-3xl" />
    </div>
  );
}

/* ---- Kind-card icons: soft round chip + coloured line icon ---- */

function BasketIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden>
      <circle cx="24" cy="24" r="22" fill="#e9dcfc" />
      <path d="M17 20l5-8M31 20l-5-8" stroke="#7c3aed" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M11 20h26l-3 15a3 3 0 0 1-3 2H17a3 3 0 0 1-3-2z" fill="#fff" stroke="#7c3aed" strokeWidth="2.6" strokeLinejoin="round" />
      <path d="M12 26h24M19 26v10M24 26v10M29 26v10" stroke="#a855f7" strokeWidth="2.2" />
    </svg>
  );
}

function HouseIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden>
      <circle cx="24" cy="24" r="22" fill="#fde4c6" />
      <path d="M12 23 24 13l12 10" stroke="#f08a1c" strokeWidth="2.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M15 21v13h18V21" stroke="#f08a1c" strokeWidth="2.8" fill="#fff" strokeLinejoin="round" />
      <path d="M21 34v-7h6v7" stroke="#f08a1c" strokeWidth="2.6" fill="none" strokeLinejoin="round" />
    </svg>
  );
}

function HeartIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden>
      <circle cx="24" cy="24" r="22" fill="#d3e8fb" />
      <path d="M24 36s-11-6.6-11-14a6 6 0 0 1 11-3.4A6 6 0 0 1 35 22c0 7.4-11 14-11 14z" fill="#fff" stroke="#1e9bd7" strokeWidth="2.6" strokeLinejoin="round" />
      <path d="M17 24h4l2-3 3 6 2-3h3" stroke="#22b5c9" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function StarIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden>
      <circle cx="24" cy="24" r="22" fill="#fcd6e6" />
      <path d="m24 12 3.6 7.4 8.1 1.2-5.9 5.7 1.4 8.1L24 30.6l-7.2 3.8 1.4-8.1-5.9-5.7 8.1-1.2z" fill="#fff" stroke="#ec4899" strokeWidth="2.6" strokeLinejoin="round" />
    </svg>
  );
}

/** Hero art: a paper grocery bag full of vegetables, milk and bananas beside a checklist clipboard. */
function GroceryArt({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 420 220" className={className} aria-hidden>
      <defs>
        <linearGradient id="ga-bag" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#e8b987" />
          <stop offset="1" stopColor="#c98a52" />
        </linearGradient>
        <linearGradient id="ga-board" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#9b6ef3" />
          <stop offset="1" stopColor="#6d3fd6" />
        </linearGradient>
      </defs>
      <ellipse cx="200" cy="208" rx="190" ry="9" fill="#efcfe6" />
      {/* clipboard */}
      <g transform="translate(40 26) scale(0.82) rotate(8 300 120)">
        <rect x="236" y="38" width="118" height="160" rx="12" fill="url(#ga-board)" />
        <rect x="246" y="50" width="98" height="140" rx="6" fill="#fff" />
        <rect x="272" y="30" width="46" height="18" rx="6" fill="#5b2fb8" />
        {[0, 1, 2].map((i) => (
          <g key={i}>
            <rect x="256" y={70 + i * 34} width="18" height="18" rx="4" fill="#fdeef0" stroke="#f0447e" strokeWidth="2" />
            <path d={`M259 ${79 + i * 34}l4 4 8-9`} stroke="#e11d48" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            <rect x="282" y={73 + i * 34} width="52" height="5" rx="2.5" fill="#c4b5fd" />
            <rect x="282" y={82 + i * 34} width="36" height="4" rx="2" fill="#e5dcfb" />
          </g>
        ))}
      </g>
      {/* greens + carrot + milk peeking out of the bag */}
      <path d="M112 80c-14-30 4-56 26-52-2-22 26-30 38-12 16-12 40 2 32 24 20 6 18 34-2 40z" fill="#4caf50" />
      <path d="M124 74c-4-20 8-34 22-30M158 40c4 12 2 24-6 34M190 46c-4 12-12 22-22 28" stroke="#2e7d32" strokeWidth="3" fill="none" strokeLinecap="round" />
      <rect x="188" y="28" width="30" height="64" rx="8" fill="#f8fbff" stroke="#cfe0f5" strokeWidth="2" />
      <rect x="192" y="18" width="22" height="14" rx="4" fill="#4a90e2" />
      <rect x="190" y="48" width="26" height="14" fill="#d7e8fb" />
      <path d="M222 92l26-56" stroke="#f97316" strokeWidth="13" strokeLinecap="round" />
      <path d="M248 36l8-10M248 36l12-2M248 36l2-12" stroke="#4caf50" strokeWidth="4" strokeLinecap="round" />
      <circle cx="138" cy="86" r="16" fill="#e53935" />
      <circle cx="166" cy="82" r="14" fill="#ef5350" />
      {/* bag */}
      <path d="M110 86h132l-8 118H118z" fill="url(#ga-bag)" />
      <path d="M110 86h132l-2 14H112z" fill="#b97a44" />
      {/* apple + bananas in front */}
      <circle cx="104" cy="182" r="22" fill="#e53935" />
      <circle cx="96" cy="174" r="6" fill="#ff8a80" opacity="0.7" />
      <path d="M104 160c0-6 4-10 8-12" stroke="#5d4037" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M112 158c8-6 16-4 18 0-6 4-12 4-18 0z" fill="#4caf50" />
      <path d="M226 168c18 26 58 30 78 8-22 8-52 4-70-16z" fill="#fdd835" stroke="#f9a825" strokeWidth="2" />
      <path d="M220 182c22 22 62 20 76-4-22 12-54 10-72-10z" fill="#ffeb3b" stroke="#f9a825" strokeWidth="2" />
      <path d="M222 160l-6-6" stroke="#6d4c41" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

/** Empty-state art: an orange shopping trolley with a purple handle, piled with groceries. */
function CartArt({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 300 270" className={className} aria-hidden>
      <circle cx="150" cy="160" r="105" fill="#f1e7fc" />
      <ellipse cx="150" cy="250" rx="125" ry="12" fill="#e9dcf8" />
      {/* sparkle */}
      <path d="M58 64l10 14M44 88l16 4M80 52l2 16" stroke="#f5b82e" strokeWidth="5" strokeLinecap="round" />
      {/* groceries */}
      <path d="M200 140l26-92a10 10 0 0 1 18 6l-20 90z" fill="#e7a352" />
      <path d="M210 104l14 4M216 82l14 4M222 60l12 4" stroke="#c97f2d" strokeWidth="3" strokeLinecap="round" />
      <path d="M96 140c-10-28 6-50 26-44 2-20 28-26 38-8 14-10 36 4 28 24 14 6 12 24 0 28z" fill="#4caf50" />
      <rect x="160" y="86" width="30" height="56" rx="8" fill="#f8fbff" stroke="#cfe0f5" strokeWidth="2" />
      <rect x="165" y="76" width="20" height="13" rx="4" fill="#4a90e2" />
      <rect x="162" y="104" width="26" height="14" fill="#d7e8fb" />
      <circle cx="128" cy="128" r="15" fill="#e53935" />
      <circle cx="150" cy="134" r="13" fill="#ef5350" />
      <circle cx="104" cy="134" r="12" fill="#fbc02d" />
      {/* basket */}
      <path d="M70 140h170l-16 62a10 10 0 0 1-10 8H96a10 10 0 0 1-10-8z" fill="#fb9a2c" />
      <path d="M70 140h170l-3 12H73z" fill="#f57c00" />
      {[96, 122, 148, 174, 200].map((x) => (
        <path key={x} d={`M${x} 158v40`} stroke="#ffd08a" strokeWidth="6" strokeLinecap="round" />
      ))}
      <path d="M84 176h140" stroke="#ffd08a" strokeWidth="5" strokeLinecap="round" />
      {/* frame + handle + wheels */}
      <path d="M30 92h22l18 48M96 210l-10 18h132" stroke="#8b5cf6" strokeWidth="8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M22 92h16" stroke="#ec4899" strokeWidth="11" strokeLinecap="round" />
      <circle cx="104" cy="240" r="11" fill="#5b21b6" />
      <circle cx="104" cy="240" r="4" fill="#c4b5fd" />
      <circle cx="208" cy="240" r="11" fill="#5b21b6" />
      <circle cx="208" cy="240" r="4" fill="#c4b5fd" />
    </svg>
  );
}
