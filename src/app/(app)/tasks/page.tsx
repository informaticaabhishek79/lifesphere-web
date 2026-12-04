'use client';

import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { CheckCircle2, CheckSquare, ChevronDown, Handshake, Home, Plus, Repeat, Search, Tags, Trash2, Users } from 'lucide-react';
import { api } from '@/lib/api';
import { useAction, usePaged } from '@/lib/hooks';
import { useHouseholds, useTaskCategories } from '@/lib/data';
import { useSession } from '@/lib/session';
import type { IncomingAssignment, Task, TaskCategory } from '@/lib/types';
import { useI18n } from '@/i18n';
import { Badge, Button, cx, ErrorNotice, IconButton, LoadingBlock, LoadMore } from '@/components/ui';
import { Input, Select } from '@/components/form';
import { FormDialog, useConfirm, useToast } from '@/components/dialog';
import { PriorityBadge } from '@/components/status';
import { emptyTask, formToCreate, TaskFields } from '@/components/task-form';
import { TaskList } from '@/components/task-list';

type Tab = 'mine' | 'household' | 'shared' | 'offered' | 'done';

function Inner() {
  const { t } = useI18n();
  const params = useSearchParams();
  const router = useRouter();
  const qc = useQueryClient();
  const [tab, setTab] = useState<Tab>((params.get('tab') as Tab) ?? 'mine');
  const [q, setQ] = useState('');
  const [search, setSearch] = useState('');
  const [householdId, setHouseholdId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [creating, setCreating] = useState(params.get('new') === '1');
  const [form, setForm] = useState(emptyTask({ title: params.get('title') ?? '' }));
  const [catsOpen, setCatsOpen] = useState(false);
  const households = useHouseholds();
  const categories = useTaskCategories();
  const summary = useQuery({ queryKey: ['tasks', 'summary'], queryFn: () => api.get<{ pending: number; overdue: number; completedThisWeek: number }>('/v1/tasks/summary') });
  const incoming = useQuery({ queryKey: ['tasks', 'incoming'], queryFn: () => api.get<IncomingAssignment[]>('/v1/tasks/assignments/incoming') });

  useEffect(() => {
    const id = setTimeout(() => setSearch(q), 300);
    return () => clearTimeout(id);
  }, [q]);

  const query =
    tab === 'mine'
      ? { scope: 'all', status: 'open' }
      : tab === 'household'
        ? { scope: 'household', status: 'open', householdId: householdId || undefined }
        : tab === 'shared'
          ? { scope: 'shared', status: 'open' }
          : tab === 'done'
            ? { scope: 'all', status: 'completed', sort: 'updated' }
            : null;
  const list = usePaged<Task>(['tasks', 'list'], '/v1/tasks', { ...(query ?? {}), q: search || undefined, categoryId: categoryId || undefined }, { enabled: !!query });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['tasks'] });
    qc.invalidateQueries({ queryKey: ['dashboard'] });
  };

  const showFilters = tab !== 'offered' && (list.items.length > 0 || !!q || !!categoryId || !!householdId);

  return (
    <div>
      <TasksBackdrop />
      {/* Content sits above the full-bleed backdrop. */}
      <div className="relative z-10">
        <TasksHero />

        {summary.data && (
          <div className="mb-6 grid grid-cols-1 gap-3.5 sm:grid-cols-3">
            <StatCard tone="mint" icon={<ClipboardIcon />} label={t('tasks.toDo')} value={summary.data.pending} decoration={<CardLeaves />} />
            <StatCard tone="peach" icon={<ClockIcon />} label={t('common.overdue')} value={summary.data.overdue} alert={summary.data.overdue > 0} />
            <StatCard tone="lavender" icon={<BarsIcon />} label={t('tasks.doneThisWeek')} value={summary.data.completedThisWeek} />
          </div>
        )}

        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <PillTabs<Tab>
            value={tab}
            onChange={setTab}
            tabs={[
              { value: 'mine', label: t('tasks.tabOpen'), icon: CheckSquare },
              ...((households.data?.length ?? 0) > 0 ? [{ value: 'household' as Tab, label: t('tasks.tabHousehold'), icon: Home }] : []),
              { value: 'shared', label: t('tasks.tabShared'), icon: Users },
              { value: 'offered', label: t('tasks.tabOffered'), icon: Handshake, count: incoming.data?.length },
              { value: 'done', label: t('tasks.tabDone'), icon: CheckCircle2 },
            ]}
          />
          <div className="flex gap-2.5">
            <button type="button" onClick={() => setCatsOpen(true)} className={cx(pill, pillWhite)}>
              <Tags className="size-[1.1rem]" strokeWidth={1.8} />
              {t('tasks.categories')}
              <ChevronDown className="size-4 opacity-70" />
            </button>
            <button
              type="button"
              onClick={() => {
                setForm(emptyTask());
                setCreating(true);
              }}
              className={cx(pill, pillDark)}
            >
              <Plus className="size-[1.15rem]" strokeWidth={2} />
              {t('tasks.new')}
            </button>
          </div>
        </div>

        {/* Search/filters only appear once there is something to search, so the empty page stays clean. */}
        {showFilters && (
          <div className="mb-4 flex flex-wrap gap-3">
            <div className="relative min-w-[14rem] flex-1">
              <Search className="pointer-events-none absolute top-3.5 start-3 size-4 text-muted" />
              <Input aria-label={t('common.search')} placeholder={t('common.search')} value={q} onChange={(e) => setQ(e.target.value)} className="ps-9" />
            </div>
            {tab === 'household' && (households.data?.length ?? 0) > 1 && (
              <Select aria-label={t('nav.households')} value={householdId} onChange={(e) => setHouseholdId(e.target.value)} placeholder={t('common.all')} options={(households.data ?? []).map((h) => ({ value: h.id, label: h.name }))} fieldClassName="w-48" />
            )}
            {(categories.data?.length ?? 0) > 0 && (
              <Select aria-label={t('common.category')} value={categoryId} onChange={(e) => setCategoryId(e.target.value)} placeholder={t('tasks.allCategories')} options={(categories.data ?? []).map((c) => ({ value: c.id, label: c.name }))} fieldClassName="w-48" />
            )}
          </div>
        )}

      {tab === 'offered' ? (
        <Offered items={incoming.data} loading={incoming.isLoading} onDone={invalidate} />
      ) : (
        <>
          {list.isLoading && <LoadingBlock />}
          <ErrorNotice error={list.error} onRetry={list.refetch} />
          {!list.isLoading && list.items.length === 0 && (
            <TasksEmptyState
              title={tab === 'done' ? t('tasks.emptyDone') : t('tasks.empty')}
              body={tab === 'shared' ? t('tasks.emptyShared') : tab === 'mine' ? t('tasks.emptyBody') : undefined}
              action={
                tab === 'mine' ? (
                  <button type="button" onClick={() => setCreating(true)} className={cx(pill, pillDark, 'h-[3.25rem] px-8 text-[0.98rem]')}>
                    <Plus className="size-5" strokeWidth={2} />
                    {t('tasks.emptyCreate')}
                  </button>
                ) : undefined
              }
            />
          )}
          <TaskList tasks={list.items} categories={categories.data ?? []} onChanged={invalidate} />
          <LoadMore hasMore={list.hasMore} loading={list.loadingMore} onClick={list.loadMore} />
        </>
      )}
      </div>

      <FormDialog
        open={creating}
        onClose={() => {
          setCreating(false);
          if (params.get('new')) router.replace('/tasks');
        }}
        title={t('tasks.new')}
        submitLabel={t('common.create')}
        disabled={!form.title.trim() || (!!form.repeat && !form.dueAt)}
        onSubmit={async () => {
          await api.post('/v1/tasks', formToCreate(form));
          invalidate();
        }}
      >
        <TaskFields value={form} onChange={setForm} mode="create" />
      </FormDialog>

      <CategoriesDialog open={catsOpen} onClose={() => setCatsOpen(false)} categories={categories.data ?? []} />
    </div>
  );
}

export default function TasksPage() {
  return (
    <Suspense>
      <Inner />
    </Suspense>
  );
}

function Offered({ items, loading, onDone }: { items?: IncomingAssignment[]; loading: boolean; onDone: () => void }) {
  const { t } = useI18n();
  const { fmt } = useSession();
  const respond = useAction(({ id, accept }: { id: string; accept: boolean }) => api.post(`/v1/tasks/assignments/${id}/respond`, { accept }), { onSuccess: onDone });
  if (loading) return <LoadingBlock />;
  if (!items?.length) return <TasksEmptyState title={t('tasks.noOffers')} body={t('tasks.noOffersBody')} />;
  return (
    <ul className="space-y-3">
      {items.map((a) => (
        <li key={a.id} className="card flex flex-wrap items-center gap-3 px-4 py-3.5">
          <div className="min-w-0 flex-1">
            <div className="font-semibold">{a.title}</div>
            <div className="text-sm text-muted">
              {t('tasks.offeredBy', { name: a.assignedByName })}
              {a.dueAt && ` · ${t('common.due', { when: fmt.dateTime(a.dueAt) })}`}
            </div>
          </div>
          <div className="flex gap-2">
            <Button size="sm" variant="ghost" onClick={() => respond.mutate({ id: a.id, accept: false })}>
              {t('common.decline')}
            </Button>
            <Button size="sm" onClick={() => respond.mutate({ id: a.id, accept: true })}>
              {t('common.accept')}
            </Button>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Shared pill-button classes for this page's tabs and action buttons. */
const pill = 'inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-full px-5 text-[0.9rem] font-semibold whitespace-nowrap transition-colors';
const pillWhite = 'bg-surface text-ink shadow-[0_4px_14px_-6px_rgb(20_45_38/0.28)] hover:bg-surface-2';
const pillDark = 'bg-[#155e4f] text-white shadow-[0_8px_18px_-10px_rgb(21_94_79/0.9)] hover:bg-[#114e42]';

/**
 * Full-bleed photo behind the top of the page — including behind the (transparent) top bar —
 * fading to a light wash on the left where the headline sits and into the page at the bottom.
 * Positioned against the shell's content column (`relative isolate` there), not this page's own
 * box, so it spans edge to edge regardless of the content's max width. Photo: Pexels #6787904
 * (free to use), brightened/warmed and bundled in /public rather than hotlinked.
 */
function TasksBackdrop() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[21.5rem] overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-br from-[#fdf9ef] via-[#f6f8f1] to-[#eef5ee]" />
      {/* soft, blurred copy of the photo across the whole width = sunny bokeh behind the headline */}
      <img src="/images/tasks-hero.jpg" alt="" className="absolute inset-0 size-full scale-110 object-cover object-left opacity-55 blur-2xl" />
      {/* the photo itself, uncropped width-wise so the table and laptop stay in frame */}
      <img
        src="/images/tasks-hero.jpg"
        alt=""
        className="absolute inset-y-0 right-0 hidden aspect-[3/2] h-full max-w-none object-cover sm:block"
        style={{ maskImage: 'linear-gradient(to right, transparent, #000 22%)', WebkitMaskImage: 'linear-gradient(to right, transparent, #000 22%)' }}
      />
      <div className="absolute inset-0 bg-gradient-to-r from-[#fcf9f1] from-[18%] via-[#fcf9f1]/50 via-[36%] to-transparent to-[52%]" />
      <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-b from-transparent to-bg" />
    </div>
  );
}

function TasksHero() {
  const { t } = useI18n();
  return (
    <div className="mb-1.5 px-1 sm:px-6">
      <span className="inline-flex items-center gap-2 rounded-full bg-[#dcf3e5]/95 px-3 py-1 text-[0.92rem] font-semibold text-[#17603f]">
        <CheckSquare className="size-[1.05rem]" strokeWidth={2} /> {t('nav.tasks')}
      </span>
      <h1 className="mt-1.5 max-w-[17rem] font-display text-[2rem] leading-[1.08] font-bold tracking-tight text-[#14201d] sm:max-w-[20rem] sm:text-[2.35rem]">
        {t('tasks.heroTitle')} {t('tasks.heroHighlight')}
      </h1>
      <p className="mt-1.5 max-w-[22.5rem] text-[0.98rem] leading-snug text-[#33403c]">{t('tasks.heroSubtitle')}</p>
      <svg aria-hidden viewBox="0 0 180 12" className="mt-1 h-3 w-44 text-[#f2b134]">
        <path d="M3 9C50 2 120 1 177 5" stroke="currentColor" strokeWidth="4" fill="none" strokeLinecap="round" />
      </svg>
    </div>
  );
}

/** Pastel tints for the three summary cards. Hard-coded and page-local (the shared tokens have no
 *  purple, and these are decorative, not semantic). */
const statTones = {
  mint: { card: 'from-[#f3fbf6] to-[#dcf2e5]', tile: 'bg-[#d2eedd]', wave: '#c6e9d4' },
  peach: { card: 'from-[#fff7ee] to-[#fde4ca]', tile: 'bg-[#fde3c0]', wave: '#fbd4ad' },
  lavender: { card: 'from-[#f7f4ff] to-[#e7e0fb]', tile: 'bg-[#e3dafb]', wave: '#d6c9f7' },
} as const;

function StatCard({ tone, icon, label, value, alert, decoration }: { tone: keyof typeof statTones; icon: React.ReactNode; label: React.ReactNode; value: React.ReactNode; alert?: boolean; decoration?: React.ReactNode }) {
  const c = statTones[tone];
  return (
    <div className={cx('relative overflow-hidden rounded-[1.6rem] border-2 border-white/90 bg-gradient-to-br px-5 py-[1.1rem] shadow-[0_12px_30px_-14px_rgb(20_50_40/0.35)]', c.card)}>
      <svg aria-hidden viewBox="0 0 300 60" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-12 w-full">
        <path d="M0 42C60 20 110 52 170 36S260 6 300 22V60H0Z" fill={c.wave} fillOpacity="0.7" />
      </svg>
      {decoration}
      <div className="relative flex items-center gap-4">
        <div className={cx('flex size-[3.6rem] shrink-0 items-center justify-center rounded-2xl', c.tile)}>{icon}</div>
        <div className="min-w-0">
          <div className="truncate text-[0.95rem] font-semibold text-[#14201d]">{label}</div>
          <div className={cx('mt-0.5 text-[1.9rem] leading-none font-bold tabular-nums', alert ? 'text-danger' : 'text-[#14201d]')}>{value}</div>
        </div>
      </div>
    </div>
  );
}

function ClipboardIcon() {
  return (
    <svg viewBox="0 0 40 40" className="size-10" aria-hidden>
      <rect x="7" y="6" width="26" height="31" rx="4.5" fill="#2e9e6b" />
      <rect x="10.5" y="10" width="19" height="23.5" rx="2.5" fill="#e8f7ee" />
      <rect x="14" y="3" width="12" height="7.5" rx="2.5" fill="#1d7a51" />
      <path d="M13.5 16l2.2 2.2 4-4.2M13.5 24l2.2 2.2 4-4.2" stroke="#2e9e6b" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M22 16.5h5M22 24.5h5" stroke="#9fd3b6" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

function ClockIcon() {
  return (
    <svg viewBox="0 0 40 40" className="size-10" aria-hidden>
      <circle cx="10" cy="9" r="4.5" fill="#ef8c1c" />
      <circle cx="30" cy="9" r="4.5" fill="#ef8c1c" />
      <circle cx="20" cy="22" r="14" fill="#f7a623" />
      <circle cx="20" cy="22" r="10.5" fill="#ffc048" />
      <path d="M20 15v7.5l5 3" stroke="#fff6e0" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function BarsIcon() {
  return (
    <svg viewBox="0 0 40 40" className="size-10" aria-hidden>
      <rect x="7" y="20" width="7.5" height="14" rx="3.75" fill="#b9a2f7" />
      <rect x="16.25" y="13" width="7.5" height="21" rx="3.75" fill="#9d80f0" />
      <rect x="25.5" y="6" width="7.5" height="28" rx="3.75" fill="#8462e6" />
    </svg>
  );
}

/** Small leaf sprig in the corner of the first summary card. */
function CardLeaves() {
  return (
    <svg aria-hidden viewBox="0 0 80 60" className="absolute right-3 bottom-1 h-14 w-20">
      <path d="M40 58C38 40 44 22 60 10 64 30 56 48 40 58Z" fill="#5db35f" />
      <path d="M40 58C30 46 16 42 4 44 12 56 26 60 40 58Z" fill="#7cc66c" />
      <path d="M42 58C50 46 62 40 76 40 70 52 56 58 42 58Z" fill="#8fd17a" />
      <path d="M40 58C36 46 28 36 20 30 22 44 30 54 40 58Z" fill="#4c9d52" />
    </svg>
  );
}

/** Pill tabs with icons for the Tasks page only — kept local rather than added to the shared Tabs
 *  component so the rest of the app (which uses plain Tabs) is unaffected. */
function PillTabs<T extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: { value: T; label: React.ReactNode; icon: React.ComponentType<{ className?: string; strokeWidth?: number }>; count?: number }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div role="tablist" className="flex flex-wrap gap-2">
      {tabs.map((tab) => {
        const on = value === tab.value;
        return (
          <button key={tab.value} role="tab" type="button" aria-selected={on} onClick={() => onChange(tab.value)} className={cx(pill, on ? pillDark : pillWhite)}>
            <tab.icon className="size-[1.15rem]" strokeWidth={1.8} />
            {tab.label}
            {tab.count !== undefined && tab.count > 0 && <span className={cx('rounded-full px-1.5 text-[0.7rem]', on ? 'bg-white/25 text-white' : 'bg-[#155e4f] text-white')}>{tab.count}</span>}
          </button>
        );
      })}
    </div>
  );
}

/** Empty-state illustration: coffee on a stack of books, a spiral checklist pad, a pencil and a
 *  potted plant. Hand-drawn inline SVG so it needs no external asset. */
function TasksIllustration({ className }: { className?: string }) {
  const rows = [56, 90, 124];
  return (
    <svg viewBox="0 0 420 200" className={className} aria-hidden>
      <path d="M38 150C18 92 88 42 168 52 228 22 330 30 372 80 410 126 384 188 302 190L112 192C62 192 44 172 38 150Z" fill="#eef2e2" />
      <ellipse cx="214" cy="188" rx="172" ry="9" fill="#e2e8d3" />
      {/* books */}
      <rect x="52" y="158" width="122" height="24" rx="4" fill="#2f6b4c" />
      <rect x="60" y="163" width="108" height="4" rx="2" fill="#f2e9cf" />
      <rect x="64" y="137" width="100" height="21" rx="4" fill="#e8957a" />
      <rect x="70" y="142" width="88" height="3.5" rx="1.75" fill="#fbe8da" />
      {/* steam */}
      <path d="M102 80c-9-10 9-17 0-30" stroke="#7cc79a" strokeWidth="6" strokeLinecap="round" fill="none" />
      <path d="M117 78c-7-9 7-15 0-25" stroke="#aedfbf" strokeWidth="5" strokeLinecap="round" fill="none" />
      {/* cup */}
      <path d="M144 98c15 0 15 23 0 23" fill="none" stroke="#e2c18f" strokeWidth="5.5" strokeLinecap="round" />
      <path d="M78 90h68v22c0 15-14 25-34 25s-34-10-34-25z" fill="#f9ecd2" stroke="#e2c18f" strokeWidth="2" />
      <ellipse cx="112" cy="90" rx="34" ry="6.5" fill="#a5663a" />
      <path d="M112 125c-9-6-12-11-8-15 3-3 7-1 8 2 1-3 5-5 8-2 4 4 1 9-8 15z" fill="#ec8e72" />
      {/* checklist pad */}
      <g transform="rotate(-7 240 110)">
        <rect x="184" y="34" width="124" height="152" rx="10" fill="#6c9a56" />
        <rect x="177" y="27" width="122" height="152" rx="10" fill="#fffaf0" stroke="#dccaa2" strokeWidth="2" />
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <path key={i} d={`M${192 + i * 18} 34v-9a5 5 0 0 1 10 0`} stroke="#8b7650" strokeWidth="2.5" fill="none" strokeLinecap="round" />
        ))}
        {rows.map((y) => (
          <g key={y}>
            <rect x="193" y={y} width="19" height="19" rx="3.5" fill="#eaf6e4" stroke="#3c9a55" strokeWidth="2" />
            <path d={`M197 ${y + 10}l4 4 8-9`} stroke="#2f8f4a" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            <rect x="221" y={y + 3} width="62" height="5" rx="2.5" fill="#eadfc4" />
            <rect x="221" y={y + 12} width="42" height="4" rx="2" fill="#f2e9d5" />
          </g>
        ))}
      </g>
      {/* pencil */}
      <g transform="rotate(24 305 112)">
        <rect x="297" y="34" width="16" height="114" rx="3" fill="#2f7d50" />
        <rect x="297" y="34" width="16" height="13" rx="3" fill="#e9b949" />
        <path d="M297 148h16l-8 21z" fill="#f2d2a2" />
        <path d="M302 160h6l-3 9z" fill="#3a3a3a" />
      </g>
      {/* plant */}
      <path d="M346 132C326 108 324 84 336 66 350 88 352 110 346 132Z" fill="#5bb062" />
      <path d="M346 132C356 100 376 84 398 84 392 108 370 126 346 132Z" fill="#7dc66c" />
      <path d="M346 132C330 120 306 112 296 96 318 93 338 108 346 132Z" fill="#3f9550" />
      <path d="M347 132C354 106 358 80 372 58 380 84 368 112 347 132Z" fill="#4ea85a" />
      <path d="M324 140h46l-6 40h-34z" fill="#e8a43a" />
      <rect x="320" y="133" width="54" height="11" rx="4" fill="#f1b956" />
    </svg>
  );
}

/** Illustrated empty state for the Tasks page only (the generic EmptyState used by other pages is
 *  left untouched). */
function TasksEmptyState({ title, body, action }: { title: React.ReactNode; body?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-6 rounded-[1.75rem] border border-white bg-surface/90 px-6 py-8 text-center shadow-[0_14px_40px_-20px_rgb(20_50_40/0.3)] sm:flex-row sm:gap-10 sm:px-12 sm:text-start">
      <TasksIllustration className="h-40 w-auto shrink-0 sm:h-48" />
      <div className="flex flex-col items-center sm:items-start">
        <h2 className="font-display text-[1.75rem] leading-tight font-bold text-ink">{title}</h2>
        {body && <p className="mt-2 max-w-[23.5rem] text-[0.98rem] leading-relaxed text-ink-2">{body}</p>}
        {action && <div className="mt-6">{action}</div>}
      </div>
    </div>
  );
}

const COLORS = ['#0d5c58', '#b9572f', '#1f5a8a', '#17663a', '#8a5a00', '#7a3e9d', '#b42318', '#5b6770'];

function CategoriesDialog({ open, onClose, categories }: { open: boolean; onClose: () => void; categories: TaskCategory[] }) {
  const { t } = useI18n();
  const households = useHouseholds();
  const confirm = useConfirm();
  const [name, setName] = useState('');
  const [color, setColor] = useState(COLORS[0]!);
  const [householdId, setHouseholdId] = useState('');
  const inv = [['task-categories']];
  const create = useAction(() => api.post('/v1/task-categories', { name: name.trim(), color, householdId: householdId || undefined }), { invalidate: inv, onSuccess: () => setName('') });
  const remove = useAction((id: string) => api.del(`/v1/task-categories/${id}`), { invalidate: inv });
  return (
    <FormDialog open={open} onClose={onClose} title={t('tasks.categories')} submitLabel={t('common.done')} onSubmit={() => undefined}>
      <ul className="divide-y divide-line rounded-xl border border-line">
        {categories.map((c) => (
          <li key={c.id} className="flex items-center gap-3 px-3 py-2">
            <span className="size-3 rounded-full" style={{ background: c.color ?? 'var(--muted)' }} />
            <span className="flex-1 font-medium">{c.name}</span>
            {c.householdId && <Badge tone="info">{households.data?.find((h) => h.id === c.householdId)?.name ?? t('common.household')}</Badge>}
            <IconButton
              label={t('common.delete')}
              onClick={async () => {
                if (await confirm({ title: t('common.delete'), body: c.name, danger: true })) remove.mutate(c.id);
              }}
            >
              <Trash2 className="size-4" />
            </IconButton>
          </li>
        ))}
        {categories.length === 0 && <li className="px-3 py-4 text-center text-sm text-muted">{t('common.emptyList')}</li>}
      </ul>
      <div className="space-y-3 rounded-xl bg-surface-2 p-3">
        <Input label={t('common.name')} value={name} onChange={(e) => setName(e.target.value)} maxLength={40} />
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Colour">
          {COLORS.map((c) => (
            <button key={c} type="button" role="radio" aria-checked={color === c} aria-label={c} onClick={() => setColor(c)} className={cx('size-7 rounded-full border-2', color === c ? 'border-ink' : 'border-transparent')} style={{ background: c }} />
          ))}
        </div>
        {(households.data?.length ?? 0) > 0 && (
          <Select label={t('tasks.belongsTo')} value={householdId} onChange={(e) => setHouseholdId(e.target.value)} options={[{ value: '', label: t('common.personal') }, ...(households.data ?? []).map((h) => ({ value: h.id, label: h.name }))]} />
        )}
        <Button size="sm" onClick={() => create.mutate()} loading={create.isPending} disabled={!name.trim()}>
          {t('common.add')}
        </Button>
      </div>
    </FormDialog>
  );
}
