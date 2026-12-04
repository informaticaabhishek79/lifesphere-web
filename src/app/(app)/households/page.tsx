'use client';

import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ChevronRight, Plus } from 'lucide-react';
import { api } from '@/lib/api';
import { useAction } from '@/lib/hooks';
import { useHouseholds } from '@/lib/data';
import { useSession } from '@/lib/session';
import type { IncomingHouseholdInvitation } from '@/lib/types';
import { useI18n } from '@/i18n';
import { cx, ErrorNotice, LoadingBlock } from '@/components/ui';
import { Input } from '@/components/form';
import { FormDialog } from '@/components/dialog';

const pill = 'inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-full px-7 text-[1rem] font-bold whitespace-nowrap transition';
const pillCta = 'bg-gradient-to-r from-[#e8318f] via-[#f0577a] to-[#f9a23c] text-white shadow-[0_10px_22px_-10px_rgb(232_49_143/0.85)] hover:brightness-95';
const pillGhost = 'bg-surface text-[#2a1454] shadow-[0_4px_14px_-6px_rgb(60_30_100/0.25)] hover:bg-surface-2';

export default function HouseholdsPage() {
  const { t, e } = useI18n();
  const { fmt } = useSession();
  const qc = useQueryClient();
  const households = useHouseholds();
  const incoming = useQuery({ queryKey: ['households', 'incoming'], queryFn: () => api.get<IncomingHouseholdInvitation[]>('/v1/households/invitations/incoming') });
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const respond = useAction(({ id, accept }: { id: string; accept: boolean }) => api.post(`/v1/households/invitations/${id}/respond`, { accept }), {
    invalidate: [['households']],
  });
  const features = [
    { key: 'chores', Icon: ChoresIcon, card: 'from-[#fbf8ff] to-[#f1e9fd]' },
    { key: 'lists', Icon: CartIcon, card: 'from-[#fffcf6] to-[#fdf1e1]' },
    { key: 'announce', Icon: MegaphoneIcon, card: 'from-[#f8fbff] to-[#e8f1fc]' },
    { key: 'together', Icon: PeopleIcon, card: 'from-[#fffafc] to-[#fce9f1]' },
  ] as const;

  return (
    <div>
      <HouseholdsBackdrop />
      <div className="relative z-10">
        {/* Hero */}
        <div className="relative mb-6 flex flex-wrap items-start gap-4 px-1 sm:px-2">
          <HouseArt className="pointer-events-none absolute -top-[4.1rem] right-[11.2rem] hidden h-[11.4rem] w-auto xl:block" />
          <div className="relative min-w-0 flex-1 basis-[19rem]">
            <div className="flex items-center gap-4">
              <span className="flex size-[4.4rem] shrink-0 items-center justify-center rounded-[1.3rem] bg-surface shadow-[0_10px_24px_-12px_rgb(70_35_120/0.45)]">
                <HomeGradientIcon className="size-10" />
              </span>
              <div className="min-w-0">
                <h1 className="text-[2.3rem] leading-none font-extrabold tracking-tight text-[#2a1454] sm:text-[2.6rem]">{t('nav.households')}</h1>
                <p className="mt-2 max-w-[21rem] text-[1rem] leading-snug text-[#3a2f57]">{t('households.intro')}</p>
              </div>
            </div>
            <svg aria-hidden viewBox="0 0 180 12" className="ms-[5.4rem] mt-2 h-3 w-44 text-[#f4b02a]">
              <path d="M3 8C50 2 120 2 177 7" stroke="currentColor" strokeWidth="4" fill="none" strokeLinecap="round" />
            </svg>
          </div>
          <button type="button" onClick={() => setOpen(true)} className={cx(pill, pillCta, 'relative mt-2')}>
            <Plus className="size-5" strokeWidth={2.2} />
            {t('households.new')}
          </button>
        </div>

        {/* What a household gives you */}
        <ul className="mb-7 grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
          {features.map(({ key, Icon, card }) => (
            <li key={key} className={cx('flex items-center gap-2.5 rounded-[1.2rem] border-2 border-white/90 bg-gradient-to-br px-2.5 py-3.5 shadow-[0_12px_28px_-16px_rgb(70_35_120/0.4)]', card)}>
              <Icon className="size-[2.9rem] shrink-0" />
              <div className="min-w-0">
                <div className="text-[0.93rem] font-extrabold tracking-tight text-[#2a1454]">{t(`households.feature.${key}`)}</div>
                <div className="mt-0.5 text-[0.76rem] leading-snug text-[#4e4566]">{t(`households.feature.${key}Body`)}</div>
              </div>
            </li>
          ))}
        </ul>

        {(incoming.data?.length ?? 0) > 0 && (
          <section className="mb-7">
            <h2 className="mb-3 px-1 text-xl font-extrabold text-[#2a1454]">{t('households.invitations')}</h2>
            <ul className="space-y-3">
              {incoming.data!.map((inv) => (
                <li key={inv.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-white bg-surface/90 px-4 py-3.5 shadow-[0_8px_24px_-16px_rgb(70_35_120/0.4)]">
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[#fde7ef]">
                    <HomeGradientIcon className="size-6" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-ink">{inv.householdName}</div>
                    <div className="text-sm text-muted">
                      {t('households.invitedBy', { name: inv.inviterName, role: e('householdRole', inv.role) })} · {t('invite.expires', { date: fmt.date(inv.expiresAt) })}
                    </div>
                  </div>
                  <button type="button" className={cx(pill, pillGhost, 'h-10 px-5 text-sm')} onClick={() => respond.mutate({ id: inv.id, accept: false })}>
                    {t('common.decline')}
                  </button>
                  <button type="button" className={cx(pill, pillCta, 'h-10 px-5 text-sm')} onClick={() => respond.mutate({ id: inv.id, accept: true })}>
                    {t('common.accept')}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        {households.isLoading && <LoadingBlock />}
        <ErrorNotice error={households.error} />
        {households.data?.length === 0 && (
          <div className="flex flex-col items-center gap-6 rounded-[1.75rem] border border-white bg-surface/85 px-6 py-8 text-center shadow-[0_16px_40px_-22px_rgb(70_35_120/0.35)] backdrop-blur-sm md:flex-row md:gap-0 md:px-10 md:py-5 md:text-start">
            <FamilyArt className="h-56 w-auto max-w-full shrink-0 md:h-[15.5rem] md:flex-1" />
            <div aria-hidden className="hidden h-60 w-px shrink-0 bg-[#e5dcef] md:mx-9 md:block" />
            <div className="flex flex-col items-center md:flex-1 md:items-start">
              <h2 className="text-[1.85rem] leading-tight font-extrabold tracking-tight text-[#2a1454]">{t('households.empty')}</h2>
              <p className="mt-2 max-w-[23rem] text-[1rem] leading-relaxed text-[#3a2f57]">{t('households.emptyBody')}</p>
              <button type="button" onClick={() => setOpen(true)} className={cx(pill, pillCta, 'mt-7 h-[3.4rem] px-9 text-[1.05rem]')}>
                <Plus className="size-5" strokeWidth={2.2} />
                {t('households.new')}
              </button>
            </div>
          </div>
        )}
        {(households.data?.length ?? 0) > 0 && (
          <ul className="grid gap-3.5 sm:grid-cols-2">
            {households.data!.map((h) => (
              <li key={h.id}>
                <Link
                  href={`/households/${h.id}`}
                  className="flex items-center gap-3.5 rounded-[1.3rem] border border-white bg-surface/90 px-4 py-4 shadow-[0_10px_26px_-16px_rgb(70_35_120/0.4)] transition hover:bg-surface"
                >
                  <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#fff1e6] to-[#fde3ef]">
                    <HomeGradientIcon className="size-7" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[1.05rem] font-bold text-[#2a1454]">{h.name}</div>
                    <div className="text-sm text-[#4e4566]">{t('households.memberCount', { count: h.memberCount ?? 1 })}</div>
                  </div>
                  <span className={cx('rounded-full px-3 py-1 text-xs font-semibold', h.role === 'admin' ? 'bg-[#efe5fc] text-[#7c3aed]' : 'bg-[#f3eff8] text-[#4e4566]')}>{e('householdRole', h.role)}</span>
                  <ChevronRight className="size-5 shrink-0 text-[#a99cc0] rtl:rotate-180" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
      <FormDialog
        open={open}
        onClose={() => setOpen(false)}
        title={t('households.new')}
        submitLabel={t('common.create')}
        disabled={!name.trim()}
        onSubmit={async () => {
          await api.post('/v1/households', { name: name.trim() });
          setName('');
          qc.invalidateQueries({ queryKey: ['households'] });
        }}
      >
        <Input label={t('common.name')} placeholder={t('households.namePlaceholder')} value={name} onChange={(ev) => setName(ev.target.value)} maxLength={80} autoFocus />
      </FormDialog>
    </div>
  );
}

/** Lavender-to-blush wash behind the whole content column, with a pink glow where the house sits. */
function HouseholdsBackdrop() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-br from-[#f3ebfc] via-[#f8f0fb] to-[#fcf1f6]" />
      <div className="absolute -top-32 right-[18%] size-[30rem] rounded-full bg-[radial-gradient(circle,rgb(255_214_226/0.9),rgb(250_220_240/0.35)_45%,transparent_70%)]" />
      <div className="absolute top-10 right-[2%] size-60 rounded-full bg-[#f6cfe6]/55 blur-3xl" />
      <div className="absolute top-24 left-[30%] size-56 rounded-full bg-[#e5d6fb]/60 blur-3xl" />
      <div className="absolute bottom-0 right-[10%] size-80 rounded-full bg-[#f6dcef]/50 blur-3xl" />
    </div>
  );
}

function HomeGradientIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden>
      <defs>
        <linearGradient id="hh-home" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f9a23c" />
          <stop offset="1" stopColor="#e8318f" />
        </linearGradient>
      </defs>
      <path d="M6 19 20 7l14 12" stroke="url(#hh-home)" strokeWidth="3.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M10 16.5V32a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V16.5" stroke="url(#hh-home)" strokeWidth="3.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M16.5 34v-8.5a1.5 1.5 0 0 1 1.5-1.5h4a1.5 1.5 0 0 1 1.5 1.5V34" stroke="url(#hh-home)" strokeWidth="3.4" fill="none" strokeLinejoin="round" />
    </svg>
  );
}

/* ---- Feature-card icons (soft blob + coloured line icon) ---- */

function ChoresIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 56 56" className={className} aria-hidden>
      <circle cx="26" cy="30" r="22" fill="#ede2fd" />
      <rect x="14" y="10" width="28" height="36" rx="5" fill="#fff" stroke="#7c3aed" strokeWidth="2.8" />
      <rect x="21" y="6.5" width="14" height="8" rx="3" fill="#fff" stroke="#7c3aed" strokeWidth="2.8" />
      <path d="m19 23 2.6 2.6L26 21M19 33l2.6 2.6L26 31" stroke="#a855f7" strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M30 23.5h7M30 33.5h7" stroke="#7c3aed" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}

function CartIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 56 56" className={className} aria-hidden>
      <circle cx="28" cy="30" r="22" fill="#fde8cf" />
      <path d="M6 12h6l5 22h24l4-15H14" stroke="#f97316" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M17.5 24h25M19 29h21" stroke="#fb923c" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="20" cy="41" r="3.2" fill="#f97316" />
      <circle cx="38" cy="41" r="3.2" fill="#f97316" />
    </svg>
  );
}

function MegaphoneIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 56 56" className={className} aria-hidden>
      <circle cx="28" cy="30" r="22" fill="#d9e9fc" />
      <path d="M10 24v9a3 3 0 0 0 3 3h5l18 9V12L18 21h-5a3 3 0 0 0-3 3Z" fill="#fff" stroke="#2f7de1" strokeWidth="2.8" strokeLinejoin="round" />
      <path d="m18 36 3 9h5l-2.5-8" stroke="#2f7de1" strokeWidth="2.8" fill="#bfdbfe" strokeLinejoin="round" />
      <path d="M42 22c2.4 1.6 3.6 4 3.6 6.6S44.4 33.6 42 35.2M46 16c4.4 3 6.4 7.6 6.4 12.6S50.4 38 46 41" stroke="#60a5fa" strokeWidth="2.6" fill="none" strokeLinecap="round" />
    </svg>
  );
}

function PeopleIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 56 56" className={className} aria-hidden>
      <circle cx="28" cy="30" r="22" fill="#fcdbe8" />
      <circle cx="21" cy="21" r="7" fill="#fff" stroke="#ec4899" strokeWidth="2.8" />
      <circle cx="37" cy="23" r="5.6" fill="#fff" stroke="#f472b6" strokeWidth="2.6" />
      <path d="M8 43c0-7.5 5.8-12.5 13-12.5S34 35.5 34 43" fill="#fff" stroke="#ec4899" strokeWidth="2.8" strokeLinecap="round" />
      <path d="M33 33c1.3-.6 2.7-.9 4-.9 6 0 10 4.2 10 10.4" stroke="#f472b6" strokeWidth="2.6" fill="none" strokeLinecap="round" />
    </svg>
  );
}

/** Hero art: a cosy cottage with a purple roof and glowing windows, a round tree and bushes. */
function HouseArt({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 420 210" className={className} aria-hidden>
      <defs>
        <radialGradient id="hh-cloud" cx="0.5" cy="0.6" r="0.6">
          <stop offset="0" stopColor="#ffd6e4" stopOpacity="0.95" />
          <stop offset="1" stopColor="#ffd6e4" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="hh-glow" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffe8a3" />
          <stop offset="1" stopColor="#f9a03f" />
        </linearGradient>
        <linearGradient id="hh-roof" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#5b34a3" />
          <stop offset="1" stopColor="#3d2378" />
        </linearGradient>
      </defs>
      <ellipse cx="230" cy="120" rx="200" ry="95" fill="url(#hh-cloud)" />
      <ellipse cx="225" cy="200" rx="190" ry="9" fill="#f3d9ea" />
      {/* tree */}
      <path d="M78 198V120" stroke="#9a6a43" strokeWidth="7" strokeLinecap="round" />
      <path d="M78 150l-14-12M78 140l13-10" stroke="#9a6a43" strokeWidth="4" strokeLinecap="round" />
      <circle cx="62" cy="105" r="28" fill="#8cc63f" />
      <circle cx="94" cy="95" r="30" fill="#a3d14a" />
      <circle cx="78" cy="70" r="28" fill="#b8dc55" />
      <circle cx="96" cy="128" r="20" fill="#7cb83a" />
      <circle cx="58" cy="132" r="18" fill="#86c040" />
      <circle cx="70" cy="62" r="6" fill="#d4ec7a" opacity="0.8" />
      {/* chimney */}
      <rect x="292" y="38" width="16" height="34" fill="#a7663d" />
      <rect x="288" y="34" width="24" height="7" rx="2" fill="#7c4a2b" />
      {/* house body */}
      <rect x="140" y="98" width="200" height="100" fill="#fdf2e4" />
      <rect x="140" y="98" width="200" height="12" fill="#f4dcc4" />
      {/* roof */}
      <path d="M118 108 228 28l124 80z" fill="url(#hh-roof)" />
      <path d="M118 108 228 28l124 80" stroke="#f08a3c" strokeWidth="5" fill="none" strokeLinejoin="round" strokeLinecap="round" />
      {/* gable window */}
      <circle cx="230" cy="74" r="12" fill="url(#hh-glow)" stroke="#fdf2e4" strokeWidth="3" />
      {/* big window */}
      <rect x="244" y="122" width="72" height="56" rx="3" fill="url(#hh-glow)" stroke="#6b4a8f" strokeWidth="4" />
      <path d="M280 122v56M244 150h72" stroke="#6b4a8f" strokeWidth="3" />
      {/* small window */}
      <rect x="156" y="124" width="34" height="34" rx="3" fill="url(#hh-glow)" stroke="#6b4a8f" strokeWidth="4" />
      <path d="M173 124v34" stroke="#6b4a8f" strokeWidth="3" />
      {/* door */}
      <path d="M200 198v-60a14 14 0 0 1 28 0v60z" fill="#b5683a" />
      <circle cx="222" cy="170" r="2.2" fill="#ffd56b" />
      <rect x="196" y="196" width="36" height="5" rx="2" fill="#d9b99a" />
      {/* bushes + flowers */}
      <path d="M134 200c-4-18 10-28 22-22 6-12 24-10 26 4 8 2 10 12 6 18z" fill="#6fb33d" />
      <path d="M296 200c-4-16 8-26 20-20 6-12 24-10 26 4 10 0 14 10 10 16z" fill="#79bb41" />
      <path d="M346 200c-2-12 8-18 16-14 6-8 18-4 18 6 6 2 6 6 4 8z" fill="#8cc63f" />
      {[
        [150, 184, '#f472b6'],
        [168, 180, '#fbbf24'],
        [312, 182, '#f472b6'],
        [330, 186, '#fde68a'],
        [362, 190, '#f9a8d4'],
      ].map(([x, y, c], i) => (
        <circle key={i} cx={x as number} cy={y as number} r="4" fill={c as string} />
      ))}
    </svg>
  );
}

/** A cartoon face: open dot eyes with highlights, brows, rosy cheeks and a toothy smile. */
function Face({ x, y, s = 1, hair }: { x: number; y: number; s?: number; hair: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M-17-13q6-5 12-1M5-14q6-4 12 1" stroke={hair} strokeWidth="3.4" fill="none" strokeLinecap="round" />
      <circle cx="-11" cy="-3" r="4" fill="#2b1a14" />
      <circle cx="11" cy="-3" r="4" fill="#2b1a14" />
      <circle cx="-9.6" cy="-4.4" r="1.3" fill="#fff" />
      <circle cx="12.4" cy="-4.4" r="1.3" fill="#fff" />
      <circle cx="-19" cy="8" r="5" fill="#f59b9b" opacity="0.55" />
      <circle cx="19" cy="8" r="5" fill="#f59b9b" opacity="0.55" />
      <path d="M-11 9h22c0 9-5 14-11 14S-11 18-11 9z" fill="#8a2c2c" />
      <path d="M-10 9h20c0 3-1 4-2 4h-16c-1 0-2-1-2-4z" fill="#fff" />
    </g>
  );
}

/** Empty-state art: a smiling family under a purple house outline, with a heart and leaves. */
function FamilyArt({ className }: { className?: string }) {
  const skin = '#f2b78f';
  const hair = '#33201a';
  return (
    <svg viewBox="0 0 440 300" className={className} aria-hidden>
      <defs>
        <clipPath id="hh-fam-clip">
          <path d="M0 0h440v262c-60 28-150 38-220 38S60 290 0 262z" />
        </clipPath>
      </defs>
      <g clipPath="url(#hh-fam-clip)">
        {/* soft clouds */}
        <circle cx="110" cy="160" r="92" fill="#f0e6fc" />
        <circle cx="330" cy="150" r="96" fill="#fbe5ef" />
        <circle cx="220" cy="215" r="125" fill="#f5ecfb" />
        {/* house outline */}
        <path d="M58 150 220 20l162 130" stroke="#8b5cf6" strokeWidth="11" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M92 123v180M348 123v180" stroke="#8b5cf6" strokeWidth="9" strokeLinecap="round" />
        {/* window */}
        <rect x="201" y="62" width="17" height="17" rx="3" fill="#fbbf24" />
        <rect x="222" y="62" width="17" height="17" rx="3" fill="#fbbf24" />
        <rect x="201" y="83" width="17" height="17" rx="3" fill="#fbbf24" />
        <rect x="222" y="83" width="17" height="17" rx="3" fill="#fbbf24" />
        {/* leaves */}
        <g fill="#5fb547">
          <path d="M28 300c2-46 22-80 54-98-6 36-24 70-54 98z" />
          <path d="M58 300c-6-34 4-60 26-74 2 26-8 54-26 74z" fill="#86c95a" />
          <path d="M14 238c22-8 42 0 54 18-22 8-42 2-54-18z" fill="#86c95a" />
          <path d="M412 300c-2-46-22-80-54-98 6 36 24 70 54 98z" />
          <path d="M382 300c6-34-4-60-26-74-2 26 8 54 26 74z" fill="#86c95a" />
          <path d="M426 238c-22-8-42 0-54 18 22 8 42 2 54-18z" fill="#86c95a" />
        </g>
        {/* father */}
        <path d="M66 310c0-66 30-100 82-100s82 34 82 100z" fill="#7c3aed" />
        <path d="M128 212l20 20 20-20z" fill="#6526c9" />
        <rect x="136" y="188" width="24" height="28" rx="9" fill={skin} />
        <circle cx="106" cy="152" r="8" fill={skin} />
        <circle cx="190" cy="152" r="8" fill={skin} />
        <ellipse cx="148" cy="152" rx="40" ry="43" fill={skin} />
        <path d="M108 146c-6-40 18-58 42-58 26 0 44 18 38 56-4-14-10-22-20-26-16 6-36 6-52 0-4 6-6 16-8 28z" fill={hair} />
        <path d="M109 160c2 32 18 52 39 52s37-20 39-52c-4 10-8 15-14 17-10-6-40-6-50 0-6-2-10-7-14-17z" fill={hair} />
        <Face x={148} y={160} s={1.05} hair={hair} />
        {/* mother */}
        <path d="M292 108c-30 0-46 26-44 62 2 36-8 66-8 88h104c0-22-10-52-8-88 2-36-14-62-44-62z" fill={hair} />
        <path d="M216 310c0-62 30-94 76-94s76 32 76 94z" fill="#f472b6" />
        <path d="M268 220c7 9 15 13 24 13s17-4 24-13" stroke="#fbcfe8" strokeWidth="7" fill="none" strokeLinecap="round" />
        <rect x="280" y="190" width="24" height="30" rx="9" fill={skin} />
        <ellipse cx="292" cy="158" rx="36" ry="39" fill={skin} />
        <path d="M255 158c-4-34 14-54 38-54 26 0 42 20 36 50-12-10-20-24-22-36-12 14-30 26-52 40z" fill={hair} />
        <Face x={292} y={164} s={0.98} hair={hair} />
        {/* child */}
        <path d="M200 262l-62-26" stroke="#facc15" strokeWidth="18" strokeLinecap="round" />
        <path d="M244 262l62-26" stroke="#facc15" strokeWidth="18" strokeLinecap="round" />
        <circle cx="132" cy="233" r="11" fill={skin} />
        <circle cx="312" cy="233" r="11" fill={skin} />
        <path d="M176 310c0-44 18-68 46-68s46 24 46 68z" fill="#facc15" />
        <rect x="212" y="228" width="20" height="22" rx="8" fill={skin} />
        <circle cx="190" cy="196" r="12" fill={hair} />
        <circle cx="254" cy="196" r="12" fill={hair} />
        <ellipse cx="222" cy="210" rx="31" ry="32" fill={skin} />
        <path d="M191 208c-3-26 12-38 31-38s34 12 31 38c-10-12-20-18-31-20-12 4-22 12-31 20z" fill={hair} />
        <Face x={222} y={216} s={0.8} hair={hair} />
      </g>
      {/* heart */}
      <path d="M346 58c-6-14 6-26 18-20 6-12 24-10 24 6 0 16-22 32-30 38-6-8-10-14-12-24z" fill="none" stroke="#f0447e" strokeWidth="5" strokeLinejoin="round" transform="rotate(12 366 58)" />
    </svg>
  );
}
