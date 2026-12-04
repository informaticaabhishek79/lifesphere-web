'use client';

import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { Archive, ChevronDown, ChevronRight, Plus, ShieldCheck } from 'lucide-react';
import { api } from '@/lib/api';
import { useHouseholds } from '@/lib/data';
import { useSession } from '@/lib/session';
import type { InventoryItem } from '@/lib/types';
import { useI18n } from '@/i18n';
import { cx, ErrorNotice, LoadingBlock } from '@/components/ui';
import { INVENTORY_CATEGORIES } from '@/components/inventory-form';
import { AppliancesArt, CubeGradientIcon, InventoryDialog } from '@/components/inventory-dialog';

/** Categories with their own card; everything else is grouped under "Others" (filtered here, not by the API). */
const MAIN = ['appliance', 'electronics', 'furniture'];
const OTHERS = 'others';

const pill = 'inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-full px-7 text-[1rem] font-bold whitespace-nowrap transition';
const pillCta = 'bg-gradient-to-r from-[#e81ca8] via-[#f2456a] to-[#fb8a24] text-white shadow-[0_10px_22px_-10px_rgb(232_28_168/0.85)] hover:brightness-95';

function Inner() {
  const { t } = useI18n();
  const { fmt } = useSession();
  const params = useSearchParams();
  const qc = useQueryClient();
  const households = useHouseholds();
  const [householdId, setHouseholdId] = useState(params.get('household') ?? '');
  const [category, setCategory] = useState('');
  const [archived, setArchived] = useState(false);
  const apiCategory = category && category !== OTHERS ? category : undefined;
  const q = useQuery({
    queryKey: ['inventory', householdId, apiCategory ?? '', archived],
    queryFn: () => api.get<InventoryItem[]>('/v1/inventory', { householdId: householdId || undefined, category: apiCategory, includeArchived: archived ? 'true' : undefined }),
  });
  const items = category === OTHERS ? q.data?.filter((i) => !MAIN.includes(i.category)) : q.data;
  const [open, setOpen] = useState(false);
  const today = new Date().toISOString().slice(0, 10);
  const kinds = [
    { key: 'appliance', Icon: WasherIcon, card: 'from-[#fbf8ff] to-[#efe6fd]', ring: 'ring-[#a77bea]' },
    { key: 'electronics', Icon: TvIcon, card: 'from-[#fffcf6] to-[#fdefdc]', ring: 'ring-[#f6b26b]' },
    { key: 'furniture', Icon: SofaIcon, card: 'from-[#fff9fc] to-[#fce4ef]', ring: 'ring-[#ee9ab8]' },
    { key: OTHERS, Icon: GridIcon, card: 'from-[#f6fbff] to-[#e2f0fd]', ring: 'ring-[#86b6ee]' },
  ] as const;

  return (
    <div>
      <InventoryBackdrop />
      <div className="relative z-10">
        {/* Hero */}
        <div className="relative mb-5 px-1 sm:px-2">
          <AppliancesArt className="pointer-events-none absolute -top-[3.4rem] right-[9rem] hidden h-[11.6rem] w-auto xl:block" />
          <div className="relative flex items-center gap-4 xl:pe-[26rem]">
            <span className="flex size-[4.6rem] shrink-0 items-center justify-center rounded-[1.3rem] bg-gradient-to-br from-[#fff0f5] to-[#fbe1ec] shadow-[0_10px_24px_-12px_rgb(220_50_120/0.45)]">
              <CubeGradientIcon className="size-11" />
            </span>
            <div className="min-w-0">
              <h1 className="text-[2.3rem] leading-none font-extrabold tracking-tight text-[#2a1454] sm:text-[2.6rem]">{t('inventory.heroTitle')}</h1>
              <p className="mt-2 max-w-[24rem] text-[1.02rem] leading-snug text-[#3a2f57]">{t('inventory.intro')}</p>
            </div>
          </div>
          <svg aria-hidden viewBox="0 0 180 12" className="ms-[5.6rem] mt-2 h-3 w-48 text-[#f4c21a]">
            <path d="M3 8C50 2 120 2 177 7" stroke="currentColor" strokeWidth="4" fill="none" strokeLinecap="round" />
          </svg>
        </div>

        {/* Category cards (they filter the list) */}
        <ul className="mb-6 grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
          {kinds.map(({ key, Icon, card, ring }) => (
            <li key={key}>
              <button
                type="button"
                aria-pressed={category === key}
                onClick={() => setCategory((c) => (c === key ? '' : key))}
                className={cx('flex w-full items-center gap-3 rounded-[1.2rem] border-2 border-white/90 bg-gradient-to-br px-3.5 py-3.5 text-start shadow-[0_12px_28px_-16px_rgb(70_35_120/0.4)] transition hover:brightness-[0.98]', card, category === key && cx('ring-2', ring))}
              >
                <Icon className="size-[2.9rem] shrink-0" />
                <span className="min-w-0 flex-1">
                  <span className="block text-[1rem] font-extrabold tracking-tight text-[#2a1454]">{t(`inventory.kind.${key}`)}</span>
                  <span className="mt-0.5 block truncate text-[0.8rem] text-[#4e4566]">{t(`inventory.kind.${key}Body`)}</span>
                </span>
                <ChevronRight className="size-5 shrink-0 text-[#2a1454] rtl:rotate-180" strokeWidth={2.2} />
              </button>
            </li>
          ))}
        </ul>

        {/* Filters + Add */}
        <div className="mb-5 flex flex-wrap items-center gap-3">
          {(households.data?.length ?? 0) > 0 && (
            <div className="relative">
              <select aria-label={t('nav.households')} value={householdId} onChange={(e) => setHouseholdId(e.target.value)} className="h-12 appearance-none rounded-full border border-white bg-white ps-5 pe-11 text-[0.95rem] font-bold text-[#2a1454] shadow-[0_4px_14px_-6px_rgb(60_30_100/0.25)] focus:border-[#a77bea] focus:outline-none">
                <option value="">{t('lists.allMine')}</option>
                {(households.data ?? []).map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute end-4 top-1/2 size-5 -translate-y-1/2 text-[#2a1454]" />
            </div>
          )}
          <div className="relative">
            <select aria-label={t('common.category')} value={category} onChange={(e) => setCategory(e.target.value)} className="h-12 w-60 appearance-none rounded-full border border-white bg-white ps-6 pe-11 text-[0.98rem] font-bold text-[#2a1454] shadow-[0_4px_14px_-6px_rgb(60_30_100/0.25)] focus:border-[#a77bea] focus:outline-none">
              <option value="">{t('tasks.allCategories')}</option>
              {INVENTORY_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {t(`inventory.cat.${c}`)}
                </option>
              ))}
              <option value={OTHERS}>{t('inventory.allOthers')}</option>
            </select>
            <ChevronDown className="pointer-events-none absolute end-4 top-1/2 size-5 -translate-y-1/2 text-[#2a1454]" />
          </div>
          <button
            type="button"
            aria-pressed={archived}
            onClick={() => setArchived((a) => !a)}
            className={cx('inline-flex h-12 items-center gap-2.5 rounded-full px-5 text-[0.98rem] font-bold transition', archived ? 'bg-[#7c3aed] text-white shadow-[0_8px_18px_-8px_rgb(124_58_237/0.7)]' : 'bg-[#ece2fa] text-[#2a1454] hover:bg-[#e4d6f8]')}
          >
            <Archive className="size-5" strokeWidth={1.9} />
            {t('inventory.showArchived')}
          </button>
          <button type="button" onClick={() => setOpen(true)} className={cx(pill, pillCta, 'ms-auto')}>
            <Plus className="size-5" strokeWidth={2.2} />
            {t('inventory.new')}
          </button>
        </div>

        {q.isLoading && <LoadingBlock />}
        <ErrorNotice error={q.error} onRetry={q.refetch} />
        {items?.length === 0 && (
          <div className="flex flex-col items-center gap-6 rounded-[1.75rem] border border-white bg-surface/85 px-6 py-8 text-center shadow-[0_16px_40px_-22px_rgb(70_35_120/0.35)] backdrop-blur-sm md:flex-row md:gap-0 md:px-10 md:py-5 md:text-start">
            <EmptyArt className="h-52 w-auto max-w-full shrink-0 md:h-[15rem] md:flex-1" />
            <div aria-hidden className="hidden h-44 w-px shrink-0 bg-[#e5dcef] md:mx-9 md:block" />
            <div className="flex flex-col items-center md:flex-1 md:items-start">
              <h2 className="text-[1.85rem] leading-tight font-extrabold tracking-tight text-[#2a1454]">{t('inventory.emptyTitle')}</h2>
              <p className="mt-2 max-w-[25rem] text-[1.02rem] leading-relaxed text-[#3a2f57]">{t('inventory.emptyBody2')}</p>
              <button type="button" onClick={() => setOpen(true)} className={cx(pill, pillCta, 'mt-6 h-[3.3rem] px-9 text-[1.05rem]')}>
                <Plus className="size-5" strokeWidth={2.2} />
                {t('inventory.new')}
              </button>
            </div>
          </div>
        )}
        {(items?.length ?? 0) > 0 && (
          <ul className="grid gap-3.5 sm:grid-cols-2">
            {items!.map((i) => {
              const warranty = i.warrantyExpiresOn && i.warrantyExpiresOn >= today;
              return (
                <li key={i.id}>
                  <Link href={`/inventory/${i.id}`} className="flex items-center gap-3.5 rounded-[1.3rem] border border-white bg-surface/90 px-4 py-4 shadow-[0_10px_26px_-16px_rgb(70_35_120/0.4)] transition hover:bg-surface">
                    <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#f6eefe] to-[#fde4ef]">
                      <CubeGradientIcon className="size-7" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[1.05rem] font-bold text-[#2a1454]">{i.name}</div>
                      <div className="truncate text-sm text-[#4e4566]">{[t(`inventory.cat.${i.category}`), i.brand, i.roomOrLocation].filter(Boolean).join(' · ')}</div>
                      {(warranty || i.archivedAt) && (
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {warranty && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#e3f6ea] px-2.5 py-0.5 text-xs font-semibold text-[#15803d]">
                              <ShieldCheck className="size-3" /> {t('inventory.warrantyTill', { date: fmt.day(i.warrantyExpiresOn) })}
                            </span>
                          )}
                          {i.archivedAt && <span className="rounded-full bg-[#f3eff8] px-2.5 py-0.5 text-xs font-semibold text-[#4e4566]">{t('inventory.archivedTag')}</span>}
                        </div>
                      )}
                    </div>
                    <ChevronRight className="size-5 shrink-0 text-[#a99cc0] rtl:rotate-180" />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      <InventoryDialog open={open} onClose={() => setOpen(false)} defaultHousehold={householdId} onCreated={() => qc.invalidateQueries({ queryKey: ['inventory'] })} />
    </div>
  );
}

export default function InventoryPage() {
  return (
    <Suspense>
      <Inner />
    </Suspense>
  );
}

/** Lavender wash with a pink hill behind the hero art. */
function InventoryBackdrop() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-br from-[#f2e9fc] via-[#f6effc] to-[#f4eafb]" />
      <div className="absolute -top-28 right-[12%] h-[20rem] w-[34rem] rounded-full bg-[radial-gradient(ellipse,rgb(252_206_228/0.9),rgb(248_214_236/0.35)_55%,transparent_72%)]" />
      <div className="absolute top-10 -right-20 h-60 w-[30rem] rounded-full bg-[#e8dcfb]/70 blur-3xl" />
      <div className="absolute bottom-0 left-[30%] size-80 rounded-full bg-[#efdff8]/60 blur-3xl" />
    </div>
  );
}

/* ---- Category-card icons ---- */
function WasherIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden>
      <circle cx="24" cy="24" r="22" fill="#e8dbfc" />
      <rect x="13" y="11" width="22" height="27" rx="3.5" fill="#fff" stroke="#7c3aed" strokeWidth="2.6" />
      <path d="M13 17h22" stroke="#7c3aed" strokeWidth="2.4" />
      <circle cx="24" cy="27" r="6.5" stroke="#7c3aed" strokeWidth="2.6" fill="none" />
      <circle cx="17.5" cy="14" r="1.2" fill="#7c3aed" />
    </svg>
  );
}
function TvIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden>
      <circle cx="24" cy="24" r="22" fill="#fde3c4" />
      <rect x="11" y="13" width="26" height="18" rx="3" fill="#fff" stroke="#f08a1c" strokeWidth="2.6" />
      <path d="M24 31v5M18 36h12" stroke="#f08a1c" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}
function SofaIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden>
      <circle cx="24" cy="24" r="22" fill="#fbd5e4" />
      <path d="M15 22v-4a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4v4" stroke="#db2777" strokeWidth="2.6" fill="#fff" />
      <path d="M11 26a3 3 0 0 1 6 0v2h14v-2a3 3 0 0 1 6 0v6a2 2 0 0 1-2 2H13a2 2 0 0 1-2-2z" fill="#fff" stroke="#db2777" strokeWidth="2.6" strokeLinejoin="round" />
      <path d="M15 34v3M33 34v3" stroke="#db2777" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}
function GridIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden>
      <circle cx="24" cy="24" r="22" fill="#d4e7fc" />
      {[
        [13, 13],
        [26, 13],
        [13, 26],
        [26, 26],
      ].map(([x, y]) => (
        <rect key={`${x}${y}`} x={x} y={y} width="9" height="9" rx="2.5" fill="#fff" stroke="#2f7de1" strokeWidth="2.4" />
      ))}
    </svg>
  );
}

/** Empty-state art: pink roof outline over a washing machine, fridge and microwave, with plants and a box. */
function EmptyArt({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 360 260" className={className} aria-hidden>
      <defs>
        <linearGradient id="ie-roof" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#f472b6" />
          <stop offset="1" stopColor="#fb7185" />
        </linearGradient>
        <linearGradient id="ie-steel" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#d2d5e6" />
          <stop offset="0.5" stopColor="#f3f4fa" />
          <stop offset="1" stopColor="#c0c4da" />
        </linearGradient>
        <radialGradient id="ie-drum" cx="0.4" cy="0.35" r="0.7">
          <stop offset="0" stopColor="#9fd0ff" />
          <stop offset="1" stopColor="#2563eb" />
        </radialGradient>
      </defs>
      <ellipse cx="180" cy="232" rx="150" ry="20" fill="#ecdcf8" />
      <path d="M36 58l16 12M28 86l20 2M56 34l8 18" stroke="#f5b82e" strokeWidth="6" strokeLinecap="round" />
      {/* roof */}
      <path d="M80 104 182 22l104 82" stroke="url(#ie-roof)" strokeWidth="16" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M96 100v120M268 100v120" stroke="#f3e8fd" strokeWidth="10" />
      {/* plants */}
      <path d="M78 200c-12-18-16-42-4-52 8 16 8 34 4 52zM82 198c2-24 12-42 28-44-2 20-12 36-28 44zM76 202c-14-10-28-14-34-6 8 8 20 10 34 6z" fill="#4caf50" />
      <path d="M62 196h32l-5 34H67z" fill="#f08a3c" />
      <path d="M288 196c-6-20 0-40 14-46 4 18 0 34-14 46zM286 200c-14-12-18-30-10-40 10 12 12 28 10 40z" fill="#57b84a" />
      {/* fridge */}
      <rect x="190" y="70" width="70" height="158" rx="7" fill="url(#ie-steel)" stroke="#a9aec8" strokeWidth="1.5" />
      <path d="M190 122h70" stroke="#a9aec8" strokeWidth="1.5" />
      <rect x="198" y="84" width="3" height="24" rx="1.5" fill="#8e94b5" />
      <rect x="198" y="132" width="3" height="40" rx="1.5" fill="#8e94b5" />
      {/* washer */}
      <rect x="112" y="140" width="76" height="88" rx="7" fill="#fbfbff" stroke="#c7c9dd" strokeWidth="1.5" />
      <rect x="112" y="140" width="76" height="15" rx="6" fill="#eceef8" />
      <rect x="118" y="144" width="18" height="6" rx="2" fill="#93c5fd" />
      <circle cx="150" cy="190" r="25" fill="#d7dbea" />
      <circle cx="150" cy="190" r="19" fill="url(#ie-drum)" />
      <path d="M138 183a14 14 0 0 1 12-9" stroke="#e0f2ff" strokeWidth="4" fill="none" strokeLinecap="round" />
      {/* microwave */}
      <rect x="116" y="106" width="68" height="34" rx="5" fill="#4a4f63" />
      <rect x="121" y="111" width="42" height="24" rx="3" fill="#f6a23c" />
      <rect x="124" y="114" width="36" height="18" rx="2" fill="#fbbf5c" />
      <rect x="167" y="112" width="12" height="22" rx="2" fill="#6b7088" />
      {/* box */}
      <path d="M236 186h50v42h-50z" fill="#f6b25a" />
      <path d="M236 186l8-12h50l-8 12z" fill="#fbc97a" />
      <path d="M286 186l8-12v42l-8 12z" fill="#e39a3e" />
      <path d="M261 198l9 5v10l-9 5-9-5v-10z" stroke="#fff" strokeWidth="2.4" fill="none" strokeLinejoin="round" />
    </svg>
  );
}
