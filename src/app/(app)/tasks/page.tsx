'use client';

import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { BarChart3, CheckCircle2, CheckSquare, Clock, Handshake, Home, ListChecks, Plus, Repeat, Search, Tags, Trash2, Users } from 'lucide-react';
import { api } from '@/lib/api';
import { useAction, usePaged } from '@/lib/hooks';
import { useHouseholds, useTaskCategories } from '@/lib/data';
import { useSession } from '@/lib/session';
import type { IncomingAssignment, Task, TaskCategory } from '@/lib/types';
import { useI18n } from '@/i18n';
import { Badge, Button, cx, ErrorNotice, IconButton, LoadingBlock, LoadMore, PageHeader } from '@/components/ui';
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

  return (
    <div>
      <PageHeader title={t('nav.tasks')} />

      <TasksHero>
        {summary.data && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <StatCard icon={<ListChecks className="size-5" />} cardBg="bg-[#e8f8ef]" chipBg="bg-[#1f8f66]" label={t('tasks.toDo')} value={summary.data.pending} />
            <StatCard
              icon={<Clock className="size-5" />}
              cardBg={summary.data.overdue ? 'bg-danger-soft' : 'bg-[#fdf0e1]'}
              chipBg={summary.data.overdue ? 'bg-danger' : 'bg-[#e8893a]'}
              label={t('common.overdue')}
              value={summary.data.overdue}
            />
            <StatCard icon={<BarChart3 className="size-5" />} cardBg="bg-[#f1edfb]" chipBg="bg-[#7c5cc9]" label={t('tasks.doneThisWeek')} value={summary.data.completedThisWeek} />
          </div>
        )}
      </TasksHero>

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <PillTabs<Tab>
          value={tab}
          onChange={setTab}
          tabs={[
            { value: 'mine', label: t('tasks.tabOpen'), icon: ListChecks },
            ...((households.data?.length ?? 0) > 0 ? [{ value: 'household' as Tab, label: t('tasks.tabHousehold'), icon: Home }] : []),
            { value: 'shared', label: t('tasks.tabShared'), icon: Users },
            { value: 'offered', label: t('tasks.tabOffered'), icon: Handshake, count: incoming.data?.length },
            { value: 'done', label: t('tasks.tabDone'), icon: CheckCircle2 },
          ]}
        />
        <div className="flex gap-2">
          <Button variant="secondary" className="!rounded-full" icon={<Tags className="size-4" />} onClick={() => setCatsOpen(true)}>
            {t('tasks.categories')}
          </Button>
          <Button
            className="!rounded-full"
            icon={<Plus className="size-4" />}
            onClick={() => {
              setForm(emptyTask());
              setCreating(true);
            }}
          >
            {t('tasks.new')}
          </Button>
        </div>
      </div>

      {tab !== 'offered' && (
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
                  <Button className="!rounded-full" icon={<Plus className="size-4" />} onClick={() => setCreating(true)}>
                    {t('tasks.emptyCreate')}
                  </Button>
                ) : undefined
              }
            />
          )}
          <TaskList tasks={list.items} categories={categories.data ?? []} onChanged={invalidate} />
          <LoadMore hasMore={list.hasMore} loading={list.loadingMore} onClick={list.loadMore} />
        </>
      )}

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

/**
 * Hero banner for the Tasks page. Page-local (not a shared component) by design: it's a one-off
 * visual treatment for this page only, so it doesn't ripple into other pages that reuse the
 * shared Card/EmptyState/Tabs primitives. Photo is hotlinked from Pexels (free-to-use, no
 * attribution required by their license) rather than bundled, since it's sourced, not original.
 */
function TasksHero({ children }: { children?: React.ReactNode }) {
  const { t } = useI18n();
  return (
    <div className="relative mb-16 sm:mb-14">
      <div className="flex flex-col overflow-hidden rounded-3xl bg-surface shadow-sm sm:flex-row">
        <div className="flex flex-1 flex-col justify-center px-6 pt-8 pb-16 sm:px-10 sm:pt-10 sm:pb-20">
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-[#dcf5e8] px-3 py-1 text-xs font-semibold text-[#146c43]">
            <CheckSquare className="size-3.5" /> {t('nav.tasks')}
          </span>
          <h2 className="mt-4 font-display text-[1.7rem] leading-tight font-semibold text-ink sm:text-[2.2rem]">
            {t('tasks.heroTitle')}{' '}
            <span className="relative inline-block">
              {t('tasks.heroHighlight')}
              <svg aria-hidden viewBox="0 0 120 14" className="absolute -bottom-1.5 left-0 h-3 w-full text-[#f2b134]">
                <path d="M2 8c15-8 25 6 40 0s25-8 40 0 25 6 36 0" stroke="currentColor" strokeWidth="4" fill="none" strokeLinecap="round" />
              </svg>
            </span>
          </h2>
          <p className="mt-2.5 max-w-sm text-sm text-ink-2 sm:text-base">{t('tasks.heroSubtitle')}</p>
        </div>
        {/* Photo panel: shown at full clarity, no wash/overlay over it — a separate zone next to
         *  the text, not a background behind it, so it stays as vivid as the mockup's. */}
        <div className="relative h-48 shrink-0 sm:h-auto sm:w-[42%] sm:min-w-[260px]">
          <img
            src="https://images.pexels.com/photos/7658811/pexels-photo-7658811.jpeg?auto=compress&w=1260&h=750&dpr=1"
            alt=""
            aria-hidden
            className="absolute inset-0 size-full object-cover"
          />
        </div>
      </div>
      {children && <div className="absolute inset-x-4 -bottom-12 sm:inset-x-8 sm:-bottom-10">{children}</div>}
    </div>
  );
}

/**
 * Tint colors are hard-coded per card (not the shared --brand/--danger/--ok tokens) so the three
 * cards read as three distinct pastel hues (mint/peach/lavender), matching the mockup — the
 * shared tokens don't have a purple, and reusing brand+ok alone made two of the three cards look
 * almost the same shade of green. Page-local, same reasoning as the logo's own hard-coded colors.
 */
function StatCard({ icon, cardBg, chipBg, label, value }: { icon: React.ReactNode; cardBg: string; chipBg: string; label: React.ReactNode; value: React.ReactNode }) {
  return (
    <div className={cx('relative overflow-hidden rounded-2xl px-4 py-3.5 shadow-sm', cardBg)}>
      <div aria-hidden className="absolute -top-5 -right-5 size-20 rounded-full bg-white/35" />
      <div className="relative flex items-center gap-3">
        <div className={cx('flex size-11 shrink-0 items-center justify-center rounded-xl text-white', chipBg)}>{icon}</div>
        <div className="min-w-0">
          <div className="text-2xl font-bold tabular-nums text-ink">{value}</div>
          <div className="truncate text-sm text-ink-2">{label}</div>
        </div>
      </div>
    </div>
  );
}

/** Pill-shaped tabs with icons for the Tasks page only — kept local rather than added to the
 *  shared Tabs component so the rest of the app (which uses plain Tabs) is unaffected. */
function PillTabs<T extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: { value: T; label: React.ReactNode; icon: React.ComponentType<{ className?: string }>; count?: number }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div role="tablist" className="flex flex-wrap gap-2">
      {tabs.map((tab) => (
        <button
          key={tab.value}
          role="tab"
          type="button"
          aria-selected={value === tab.value}
          onClick={() => onChange(tab.value)}
          className={cx(
            'inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold transition-colors',
            value === tab.value ? 'bg-brand text-brand-ink shadow-sm' : 'bg-bg-2 text-ink-2 hover:bg-surface-2 hover:text-ink',
          )}
        >
          <tab.icon className="size-4" />
          {tab.label}
          {tab.count !== undefined && tab.count > 0 && (
            <span className={cx('rounded-full px-1.5 text-[0.7rem]', value === tab.value ? 'bg-white/25 text-white' : 'bg-brand text-brand-ink')}>{tab.count}</span>
          )}
        </button>
      ))}
    </div>
  );
}

/** Small flat illustration (notebook, pen, plant, coffee) for the empty state. Hand-drawn inline
 *  SVG rather than a stock illustration asset, so it uses the app's own color tokens and needs no
 *  external image. */
function TasksIllustration({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 160" className={className} aria-hidden>
      <ellipse cx="100" cy="146" rx="78" ry="10" fill="var(--bg-2)" />
      <rect x="40" y="46" width="90" height="74" rx="10" fill="var(--brand-soft)" />
      <rect x="52" y="62" width="54" height="6" rx="3" fill="var(--brand)" opacity="0.5" />
      <rect x="52" y="78" width="66" height="6" rx="3" fill="var(--brand)" opacity="0.5" />
      <rect x="52" y="94" width="40" height="6" rx="3" fill="var(--brand)" opacity="0.5" />
      <path d="M118 34 150 66 136 80 104 48z" fill="var(--accent-soft)" stroke="var(--accent)" strokeWidth="2" strokeLinejoin="round" />
      <path d="M150 66 136 80 131 66z" fill="var(--accent)" />
      <circle cx="152" cy="108" r="20" fill="var(--ok-soft)" />
      <path d="M152 100v16M144 108h16" stroke="var(--ok)" strokeWidth="3" strokeLinecap="round" />
      <path d="M38 118c-6-10-4-22 6-26 2-10 14-14 22-6 8-6 20 0 18 10 8 2 10 14 2 18z" fill="var(--brand-softer)" />
      <circle cx="60" cy="108" r="8" fill="var(--warn-soft)" stroke="var(--warn)" strokeWidth="2" />
    </svg>
  );
}

/** Illustrated empty state for the Tasks page only (the generic EmptyState component, used by
 *  other pages, is left untouched). */
function TasksEmptyState({ title, body, action }: { title: React.ReactNode; body?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-5 rounded-3xl border border-dashed border-line-strong bg-surface-2 px-6 py-10 text-center sm:flex-row sm:gap-8 sm:px-10 sm:text-start">
      <TasksIllustration className="h-28 w-28 shrink-0 sm:h-36 sm:w-36" />
      <div className="flex flex-col items-center sm:items-start">
        <div className="text-lg font-semibold text-ink">{title}</div>
        {body && <p className="mt-1.5 max-w-sm text-sm text-muted">{body}</p>}
        {action && <div className="mt-4">{action}</div>}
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
