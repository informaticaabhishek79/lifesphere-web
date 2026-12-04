'use client';

import Link from 'next/link';
import { useQueries, useQueryClient } from '@tanstack/react-query';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { Bell, CalendarDays, CircleX, Pencil, Plus, Send, Trash2, TriangleAlert } from 'lucide-react';
import { api } from '@/lib/api';
import { useAction, usePaged } from '@/lib/hooks';
import { useSession } from '@/lib/session';
import type { Page, Reminder } from '@/lib/types';
import { useI18n } from '@/i18n';
import { Badge, cx, ErrorNotice, IconButton, LoadingBlock, LoadMore } from '@/components/ui';
import { useConfirm } from '@/components/dialog';
import { StatusBadge } from '@/components/status';
import { ReminderDialog } from '@/components/reminder-dialog';

type Tab = 'scheduled' | 'sent' | 'failed' | 'cancelled';
const TABS: Tab[] = ['scheduled', 'sent', 'failed', 'cancelled'];
/** The list endpoint caps a page at 100; counts beyond that show as "100+". */
const COUNT_LIMIT = 100;

const pill = 'inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-full px-6 text-[0.92rem] font-bold whitespace-nowrap transition';
const pillWhite = 'bg-surface text-[#1f1638] shadow-[0_4px_14px_-6px_rgb(60_30_100/0.25)] hover:bg-surface-2';
const pillActive = 'bg-gradient-to-r from-[#8a3cf6] via-[#b552cf] to-[#f08a55] text-white shadow-[0_8px_18px_-8px_rgb(138_60_246/0.8)]';
const pillCta = 'bg-gradient-to-r from-[#d6339a] via-[#ea5b78] to-[#f8a23e] text-white shadow-[0_10px_22px_-10px_rgb(214_51_154/0.85)] hover:brightness-95';

function Inner() {
  const { t, e } = useI18n();
  const { fmt } = useSession();
  const params = useSearchParams();
  const router = useRouter();
  const qc = useQueryClient();
  const confirm = useConfirm();
  const [tab, setTab] = useState<Tab>('scheduled');
  const [open, setOpen] = useState(params.get('new') === '1');
  const [editing, setEditing] = useState<Reminder | null>(null);
  const list = usePaged<Reminder>(['reminders'], '/v1/reminders', { status: tab });
  const counts = useQueries({
    queries: TABS.map((s) => ({
      queryKey: ['reminders', 'count', s],
      queryFn: () => api.get<Page<Reminder>>('/v1/reminders', { status: s, limit: COUNT_LIMIT }),
      select: (d: Page<Reminder>) => `${d.items.length}${d.nextCursor ? '+' : ''}`,
    })),
  });
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['reminders'] });
    qc.invalidateQueries({ queryKey: ['dashboard'] });
  };
  const remove = useAction((id: string) => api.del(`/v1/reminders/${id}`), { onSuccess: refresh });
  const create = () => {
    setEditing(null);
    setOpen(true);
  };
  const emptyTitle = { scheduled: t('reminders.emptyTitle'), sent: t('reminders.emptySent'), failed: t('reminders.emptyFailed'), cancelled: t('reminders.emptyCancelled') }[tab];

  return (
    <div>
      <RemindersBackdrop />
      <div className="relative z-10">
        {/* Hero */}
        <div className="relative mb-5 px-1 sm:px-2">
          <HeroArt className="pointer-events-none absolute -top-[3.6rem] right-2 hidden h-[12.1rem] w-auto lg:block" />
          <div className="relative flex items-center gap-4 pt-1">
            <span className="flex size-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#ffe9e2] to-[#fbd7e6] text-[#f0566a] shadow-[0_8px_20px_-10px_rgb(240_86_106/0.6)]">
              <Bell className="size-8" strokeWidth={1.8} />
            </span>
            <div>
              <h1 className="font-display text-[2.3rem] leading-none font-bold tracking-tight text-[#24124a] sm:text-[2.7rem]">{t('nav.reminders')}</h1>
              <p className="mt-2 text-[1.02rem] text-[#2f2547]">{t('reminders.heroSubtitle')}</p>
            </div>
          </div>
          <svg aria-hidden viewBox="0 0 180 12" className="ms-[5.75rem] mt-1.5 h-3 w-44 text-[#f4b02a]">
            <path d="M3 8C50 2 120 2 177 7" stroke="currentColor" strokeWidth="4" fill="none" strokeLinecap="round" />
          </svg>
        </div>

        {/* Counts */}
        <div className="relative mb-7 grid grid-cols-2 gap-3.5 lg:grid-cols-4">
          {TABS.map((s, i) => (
            <StatCard key={s} tone={s} label={e('reminderStatus', s)} value={counts[i]?.data ?? '–'} />
          ))}
        </div>

        {/* Tabs + New */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div role="tablist" className="flex flex-wrap gap-2.5">
            {TABS.map((s) => (
              <button key={s} role="tab" type="button" aria-selected={tab === s} onClick={() => setTab(s)} className={cx(pill, tab === s ? pillActive : pillWhite)}>
                {e('reminderStatus', s)}
              </button>
            ))}
          </div>
          <button type="button" onClick={create} className={cx(pill, pillCta, 'px-6')}>
            <Plus className="size-[1.15rem]" strokeWidth={2} />
            {t('reminders.new')}
          </button>
        </div>

        {list.isLoading && <LoadingBlock />}
        <ErrorNotice error={list.error} onRetry={list.refetch} />
        {!list.isLoading && list.items.length === 0 && (
          <div className="flex flex-col items-center gap-6 rounded-[1.75rem] border border-white bg-surface/80 px-6 py-8 text-center shadow-[0_16px_40px_-22px_rgb(70_35_120/0.35)] backdrop-blur-sm sm:flex-row sm:gap-0 sm:px-10 sm:text-start">
            <EmptyArt className="h-44 w-auto shrink-0 sm:h-52 sm:flex-1" />
            <div aria-hidden className="hidden h-40 w-px shrink-0 bg-[#e5dcef] sm:mx-8 sm:block" />
            <div className="flex flex-col items-center sm:flex-1 sm:items-start">
              <h2 className="font-display text-[1.75rem] leading-tight font-bold text-[#24124a]">{emptyTitle}</h2>
              {tab === 'scheduled' && (
                <>
                  <p className="mt-2 max-w-[18.5rem] text-[0.98rem] leading-relaxed text-[#4e4566]">{t('reminders.emptyBody')}</p>
                  <button type="button" onClick={create} className={cx(pill, pillCta, 'mt-6 h-[3.25rem] px-8 text-[0.98rem]')}>
                    <Plus className="size-5" strokeWidth={2} />
                    {t('reminders.createFirst')}
                  </button>
                </>
              )}
            </div>
          </div>
        )}

        <ul className="space-y-3">
          {list.items.map((r) => (
            <li key={r.id} className="flex items-center gap-3.5 rounded-2xl border border-white bg-surface/90 px-4 py-3.5 shadow-[0_8px_24px_-16px_rgb(70_35_120/0.4)]">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[#efe5fc] text-[#7c3aed]">
                <Bell className="size-5" strokeWidth={1.9} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="font-semibold text-ink">{r.title}</div>
                <div className="mt-1 flex flex-wrap items-center gap-1.5 text-sm text-muted">
                  {fmt.relativeDay(r.fireAt, { today: t('common.today'), tomorrow: t('common.tomorrow'), yesterday: t('common.yesterday') })} · {fmt.time(r.fireAt)}
                  {r.channels.map((c) => (
                    <Badge key={c}>{e('channel', c)}</Badge>
                  ))}
                  {r.taskId && (
                    <Link href={`/tasks/${r.taskId}`} className="font-semibold text-[#7c3aed]">
                      {t('reminders.openTask')}
                    </Link>
                  )}
                </div>
                {r.lastError && <div className="mt-1 text-xs text-danger">{r.lastError}</div>}
              </div>
              <StatusBadge group="reminderStatus" value={r.status} />
              {r.status === 'scheduled' && (
                <IconButton
                  label={t('common.edit')}
                  onClick={() => {
                    setEditing(r);
                    setOpen(true);
                  }}
                >
                  <Pencil className="size-4" />
                </IconButton>
              )}
              <IconButton
                label={t('common.delete')}
                onClick={async () => {
                  if (await confirm({ title: t('reminders.delete'), body: r.title, danger: true })) remove.mutate(r.id);
                }}
              >
                <Trash2 className="size-4" />
              </IconButton>
            </li>
          ))}
        </ul>
        <LoadMore hasMore={list.hasMore} loading={list.loadingMore} onClick={list.loadMore} />
      </div>
      <ReminderDialog
        open={open}
        reminder={editing}
        defaultTitle={params.get('title') ?? undefined}
        onClose={() => {
          setOpen(false);
          if (params.get('new')) router.replace('/reminders');
        }}
        onSaved={refresh}
      />
    </div>
  );
}

export default function RemindersPage() {
  return (
    <Suspense>
      <Inner />
    </Suspense>
  );
}

/**
 * Lavender wash over the whole content column (behind the transparent top bar too), with a warm
 * sunny glow and soft bokeh at the top right where the hero art sits. Positioned against the
 * shell's `relative isolate` content column, not this page's box.
 */
function RemindersBackdrop() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-b from-[#f3eafb] via-[#f8f1fb] to-[#fbf5f9]" />
      <div className="absolute -top-40 right-[12%] size-[34rem] rounded-full bg-[radial-gradient(circle,rgb(255_228_160/0.95),rgb(255_214_170/0.35)_40%,transparent_68%)]" />
      <div className="absolute top-6 right-[38%] size-40 rounded-full bg-[#f3c7f0]/50 blur-3xl" />
      <div className="absolute top-20 right-[4%] size-56 rounded-full bg-[#d9c2f7]/60 blur-3xl" />
      <div className="absolute top-2 right-[22%] size-24 rounded-full bg-white/70 blur-2xl" />
    </div>
  );
}

const statTones = {
  scheduled: { card: 'from-[#faf6ff] to-[#efe6fd]', chip: 'bg-[#e6d9fb] text-[#7c3aed]', label: 'text-[#7c3aed]', wave: '#e3d3fa', Icon: CalendarDays },
  sent: { card: 'from-[#f6fbff] to-[#e3effd]', chip: 'bg-[#d6e8fc] text-[#2f7de1]', label: 'text-[#2f7de1]', wave: '#d3e5fb', Icon: Send },
  failed: { card: 'from-[#fffaf1] to-[#fdeed6]', chip: 'bg-[#fde3bd] text-[#ef8a1a]', label: 'text-[#3b2f55]', wave: '#fbe0b8', Icon: TriangleAlert },
  cancelled: { card: 'from-[#fff8f9] to-[#fce6ec]', chip: 'bg-[#fbd9e1] text-[#e0455c]', label: 'text-[#3b2f55]', wave: '#f9d6df', Icon: CircleX },
} as const;

function StatCard({ tone, label, value }: { tone: Tab; label: string; value: string }) {
  const c = statTones[tone];
  return (
    <div className={cx('relative overflow-hidden rounded-[1.4rem] border-2 border-white/90 bg-gradient-to-br px-3 py-4 shadow-[0_12px_28px_-16px_rgb(70_35_120/0.4)] sm:px-4', c.card)}>
      <svg aria-hidden viewBox="0 0 300 60" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-12 w-full">
        <path d="M0 46C70 30 120 50 180 34S270 8 300 18V60H0Z" fill={c.wave} fillOpacity="0.75" />
      </svg>
      <div className="relative flex items-center gap-2.5 sm:gap-3.5">
        <span className={cx('flex size-11 shrink-0 items-center justify-center rounded-full sm:size-14', c.chip)}>
          <c.Icon className="size-6 sm:size-7" strokeWidth={1.9} />
        </span>
        <div className="min-w-0">
          <div className="font-display text-[1.7rem] leading-none font-bold tabular-nums text-[#24124a]">{value}</div>
          <div className={cx('mt-1 truncate text-[0.86rem] font-semibold sm:text-[0.95rem]', c.label)}>{label}</div>
        </div>
      </div>
    </div>
  );
}

/** Hero art: a desk calendar with ticked days, a purple alarm clock and a pot of purple flowers. */
function HeroArt({ className }: { className?: string }) {
  const cells = Array.from({ length: 20 }, (_, i) => i);
  const checked = new Set([0, 5, 6, 10, 12, 13, 16]);
  return (
    <svg viewBox="0 0 430 230" className={className} aria-hidden>
      <ellipse cx="215" cy="218" rx="205" ry="10" fill="#ead9ef" />
      {/* calendar */}
      <g transform="rotate(-6 150 130)">
        <rect x="64" y="64" width="190" height="150" rx="14" fill="#7d3fc6" />
        <rect x="56" y="56" width="190" height="150" rx="14" fill="#ffffff" />
        <path d="M56 70a14 14 0 0 1 14-14h162a14 14 0 0 1 14 14v18H56z" fill="#ffc76b" />
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <path key={i} d={`M${78 + i * 30} 66v-16a8 8 0 0 1 16 0v6`} stroke={i % 2 ? '#f97316' : '#ec4899'} strokeWidth="5" fill="none" strokeLinecap="round" />
        ))}
        {cells.map((i) => {
          const x = 70 + (i % 5) * 34;
          const y = 98 + Math.floor(i / 5) * 26;
          return (
            <g key={i}>
              <rect x={x} y={y} width="26" height="19" rx="4" fill="#f1e9f8" />
              {checked.has(i) && <path d={`M${x + 6} ${y + 10}l4.5 4.5 9-10`} stroke={i < 6 ? '#e4467d' : '#f08ab0'} strokeWidth="3.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />}
            </g>
          );
        })}
      </g>
      {/* alarm clock */}
      <g>
        <path d="M232 132l-14-14M296 132l14-14" stroke="#5b2aa8" strokeWidth="6" strokeLinecap="round" />
        <circle cx="222" cy="112" r="15" fill="#8b4fe0" />
        <circle cx="306" cy="112" r="15" fill="#8b4fe0" />
        <path d="M238 208l-10 12M290 208l10 12" stroke="#5b2aa8" strokeWidth="6" strokeLinecap="round" />
        <circle cx="264" cy="168" r="50" fill="#7d3fd6" />
        <circle cx="264" cy="168" r="40" fill="#fffaf4" />
        {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((a) => (
          <path key={a} d="M264 133v5" stroke="#c9b6e8" strokeWidth="2.5" strokeLinecap="round" transform={`rotate(${a} 264 168)`} />
        ))}
        <path d="M264 168v-24M264 168l15 9" stroke="#3a1d73" strokeWidth="4.5" strokeLinecap="round" />
        <circle cx="264" cy="168" r="4" fill="#3a1d73" />
      </g>
      {/* flower pot */}
      <path d="M330 156h70l-9 58h-52z" fill="#ffffff" />
      <path d="M330 156h70l-2 12h-66z" fill="#efe7f4" />
      <path d="M352 158C340 132 344 110 356 98 366 120 364 142 352 158ZM378 158C392 136 412 128 428 132 418 150 400 160 378 158ZM360 158C344 146 326 142 314 144 322 158 340 164 360 158Z" fill="#6fb35c" />
      {[
        [350, 92, 15],
        [384, 80, 17],
        [412, 104, 14],
        [366, 120, 13],
        [400, 130, 12],
        [334, 118, 11],
      ].map(([cx, cy, r], i) => (
        <g key={i}>
          {[0, 72, 144, 216, 288].map((a) => (
            <ellipse key={a} cx={cx} cy={cy - r * 0.55} rx={r * 0.42} ry={r * 0.62} fill={i % 2 ? '#c49af2' : '#a974e6'} transform={`rotate(${a} ${cx} ${cy})`} />
          ))}
          <circle cx={cx} cy={cy} r={r * 0.25} fill="#f6c94c" />
        </g>
      ))}
    </svg>
  );
}

/** Empty-state art: a tent calendar with a ticked day, leaves and a yellow alarm clock. */
function EmptyArt({ className }: { className?: string }) {
  const cells = Array.from({ length: 12 }, (_, i) => i);
  return (
    <svg viewBox="0 0 460 230" className={className} aria-hidden>
      <path d="M40 160C24 104 90 48 180 56 240 26 352 34 398 84 440 132 412 200 330 204L120 206C70 206 48 184 40 160Z" fill="#efe5fb" />
      <ellipse cx="236" cy="206" rx="170" ry="11" fill="#e3d3f6" />
      {/* leaves */}
      <path d="M118 198C92 168 84 132 96 102 120 130 128 166 118 198Z" fill="#5fae5a" />
      <path d="M122 200C104 176 76 166 52 172 66 194 94 206 122 200Z" fill="#7cc46c" />
      <path d="M120 198C122 166 140 138 166 126 164 160 146 186 120 198Z" fill="#4e9e4d" />
      {/* tent calendar */}
      <path d="M150 204L214 46 236 204Z" fill="#7d3fc6" />
      <path d="M150 204L214 46 222 204Z" fill="#9b5de5" />
      <g transform="rotate(4 286 126)">
        <rect x="204" y="44" width="154" height="160" rx="12" fill="#ffffff" />
        <rect x="204" y="44" width="154" height="160" rx="12" fill="none" stroke="#e8dcf4" strokeWidth="2" />
        {[0, 1, 2].map((i) => (
          <path key={i} d={`M${242 + i * 40} 56v-18a10 10 0 0 1 20 0v8`} stroke="#8b4fe0" strokeWidth="6" fill="none" strokeLinecap="round" />
        ))}
        {cells.map((i) => {
          const x = 220 + (i % 4) * 33;
          const y = 80 + Math.floor(i / 4) * 36;
          return <rect key={i} x={x} y={y} width="25" height="25" rx="5" fill="#ece3f6" />;
        })}
        <path d="M290 128l7 7 14-16" stroke="#e4467d" strokeWidth="5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </g>
      {/* alarm clock */}
      <path d="M352 104l-12-12M406 104l12-12" stroke="#5b2aa8" strokeWidth="5" strokeLinecap="round" />
      <circle cx="342" cy="92" r="13" fill="#8b4fe0" />
      <circle cx="416" cy="92" r="13" fill="#8b4fe0" />
      <path d="M356 196l-10 12M402 196l10 12" stroke="#d48a10" strokeWidth="5" strokeLinecap="round" />
      <circle cx="379" cy="150" r="48" fill="#f7b21f" />
      <circle cx="379" cy="150" r="38" fill="#fff8ea" />
      {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((a) => (
        <path key={a} d="M379 116v5" stroke="#e6c98c" strokeWidth="2.5" strokeLinecap="round" transform={`rotate(${a} 379 150)`} />
      ))}
      <path d="M379 150v-22M379 150l-14 9" stroke="#5b2aa8" strokeWidth="4.5" strokeLinecap="round" />
      <circle cx="379" cy="150" r="4" fill="#5b2aa8" />
      {/* sparks */}
      <path d="M424 56l6-16M440 72l14-8M444 92l14 2" stroke="#f5b82e" strokeWidth="5" strokeLinecap="round" />
    </svg>
  );
}
