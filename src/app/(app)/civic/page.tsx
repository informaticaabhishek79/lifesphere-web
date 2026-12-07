'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarDays, CheckCircle2, ChevronDown, Eye, Info, Landmark, LayoutGrid, Loader2, MapPin, MoreVertical, Plus, RefreshCcw, Trash2 } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { api } from '@/lib/api';
import { useLocalities } from '@/lib/data';
import { useSession } from '@/lib/session';
import type { CivicIssue, GroupSummary, OfficialChannel, Page } from '@/lib/types';
import { useI18n } from '@/i18n';
import { cx, ErrorNotice } from '@/components/ui';
import { useConfirm } from '@/components/dialog';
import { Accent, IssueDialog, issuePhoto, RecordIssueDialog, SavedDialog } from '@/components/civic-dialog';

type Filter = 'all' | 'open' | 'progress' | 'resolved';
type Period = 'all' | 'month' | 'quarter' | 'year';
const bucket = (s: CivicIssue['status']): Exclude<Filter, 'all'> => (s === 'in_progress' ? 'progress' : s === 'resolved' || s === 'closed' ? 'resolved' : 'open');

const PILL: Record<CivicIssue['status'], string> = {
  draft: 'bg-[#3a1520] text-[#ff8f8f] ring-[#ff5a5a]/40',
  reported_by_user: 'bg-[#4a1219] text-[#ff9a9a] ring-[#ff5a5a]/50',
  in_progress: 'bg-[#3d2a08] text-[#ffc43d] ring-[#f6a623]/50',
  resolved: 'bg-[#0f3a26] text-[#6fe3a4] ring-[#34c27a]/50',
  closed: 'bg-[#1d2a40] text-[#aab6cc] ring-[#5a6b8a]/50',
};

function Spinner() {
  return <Loader2 aria-hidden className="size-4 animate-spin" />;
}

function RowMenu({ onOpen, onDelete }: { onOpen: () => void; onDelete: () => void }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (ev: MouseEvent) => {
      if (!ref.current?.contains(ev.target as Node)) setOpen(false);
    };
    const esc = (ev: KeyboardEvent) => ev.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);
  return (
    <div ref={ref} className="relative">
      <button type="button" aria-label={t('civic.actions')} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="flex size-10 items-center justify-center rounded-full text-[#dfe4ef] hover:bg-white/10">
        <MoreVertical className="size-5" />
      </button>
      {open && (
        <div role="menu" className="absolute end-0 top-11 z-20 w-44 overflow-hidden rounded-xl border border-[#2a4470] bg-[#0c1a33] py-1 shadow-[0_18px_40px_-12px_rgb(0_0_0/0.8)]">
          <button role="menuitem" type="button" onClick={() => (setOpen(false), onOpen())} className="flex w-full items-center gap-2.5 px-4 py-2.5 text-start text-[0.92rem] text-white hover:bg-white/10">
            <Eye className="size-4" /> {t('civic.openDetails')}
          </button>
          <button role="menuitem" type="button" onClick={() => (setOpen(false), onDelete())} className="flex w-full items-center gap-2.5 px-4 py-2.5 text-start text-[0.92rem] text-[#ff8a80] hover:bg-white/10">
            <Trash2 className="size-4" /> {t('common.delete')}
          </button>
        </div>
      )}
    </div>
  );
}

export default function CivicPage() {
  const { t, e } = useI18n();
  const { me, fmt } = useSession();
  const qc = useQueryClient();
  const confirm = useConfirm();
  const q = useQuery({ queryKey: ['civic'], queryFn: () => api.get<CivicIssue[]>('/v1/civic-issues') });
  const channels = useQuery({ queryKey: ['channels', 'civic'], queryFn: () => api.get<OfficialChannel[]>('/v1/consumer/official-channels', { kind: 'civic' }) });
  const localities = useLocalities();
  const myGroups = useQuery({ queryKey: ['community', 'groups', 'mine-all'], queryFn: () => api.get<Page<GroupSummary>>('/v1/community/groups', { mine: 'true', limit: 50 }) });
  const [recording, setRecording] = useState(false);
  const [created, setCreated] = useState<CivicIssue | null>(null);
  const [selected, setSelected] = useState<CivicIssue | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  const [period, setPeriod] = useState<Period>('all');
  const [deleting, setDeleting] = useState('');
  const refresh = () => qc.invalidateQueries({ queryKey: ['civic'] });

  const inPeriod = useMemo(() => {
    if (period === 'all') return q.data ?? [];
    const now = new Date();
    const from = period === 'month' ? new Date(now.getFullYear(), now.getMonth(), 1) : period === 'quarter' ? new Date(now.getFullYear(), now.getMonth() - 2, 1) : new Date(now.getFullYear(), 0, 1);
    return (q.data ?? []).filter((c) => new Date(c.createdAt) >= from);
  }, [q.data, period]);
  const counts = { all: inPeriod.length, open: 0, progress: 0, resolved: 0 };
  for (const c of inPeriod) counts[bucket(c.status)]++;
  const shown = filter === 'all' ? inPeriod : inPeriod.filter((c) => bucket(c.status) === filter);

  const remove = async (c: CivicIssue) => {
    if (!(await confirm({ title: t('civic.delete'), danger: true }))) return;
    setDeleting(c.id);
    try {
      await api.del(`/v1/civic-issues/${c.id}`);
      if (selected?.id === c.id) setSelected(null);
      refresh();
    } finally {
      setDeleting('');
    }
  };

  const chips: [Filter, LucideIcon, string][] = [
    ['all', LayoutGrid, t('civic.filter.all')],
    ['open', RefreshCcw, t('civic.filter.open')],
    ['progress', Loader2, t('civic.filter.progress')],
    ['resolved', CheckCircle2, t('civic.filter.resolved')],
  ];

  return (
    <div className="relative overflow-hidden rounded-[1.8rem] border border-[#24406e] bg-gradient-to-b from-[#0b1832] via-[#091529] to-[#071226] shadow-[0_0_0_1px_rgb(47_140_255/0.08),0_24px_60px_-28px_rgb(0_0_0/0.9),0_0_44px_-20px_rgb(47_140_255/0.55)]">
      {/* Photo of a damaged street fading into the navy card, with the amber swoosh */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[17.5rem] overflow-hidden">
        <img src="/images/civic-hero.jpg" alt="" className="absolute top-0 right-0 h-full w-full object-cover object-[60%_55%] sm:w-[62%]" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0b1832] from-[30%] via-[#0b1832]/80 via-[46%] to-transparent to-[72%] max-sm:from-[#0b1832]/90 max-sm:via-[#0b1832]/80" />
        <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#0a1630] to-transparent" />
        <svg viewBox="0 0 800 160" preserveAspectRatio="none" className="absolute right-0 bottom-0 h-32 w-[70%]">
          <path d="M0 150C260 150 520 120 800 20" stroke="#f6a623" strokeWidth="5" fill="none" />
          <path d="M60 158C320 156 560 128 800 44" stroke="#ffcf6e" strokeWidth="1.6" fill="none" opacity="0.55" />
        </svg>
      </div>

      <div className="relative z-10 p-4 sm:p-7">
        <section className="max-w-[40rem]">
          <div className="flex items-center gap-4">
            <span className="flex size-[3.6rem] shrink-0 items-center justify-center rounded-2xl border border-[#5a46b8] bg-gradient-to-br from-[#2d1f74] to-[#1d2a6e] text-[#cbbcff] shadow-[0_0_22px_-6px_rgb(124_92_255/0.9)]">
              <Landmark className="size-8" strokeWidth={1.7} />
            </span>
            <h1 className="text-[2.4rem] leading-none font-extrabold tracking-tight text-white sm:text-[2.8rem]">
              <Accent text={t('civic.heroTitle')} />
            </h1>
          </div>
          <p className="mt-3 max-w-[34rem] text-[1rem] leading-relaxed text-[#d6dbe8]">{t('civic.intro')}</p>
          <button type="button" onClick={() => setRecording(true)} className="mt-5 inline-flex h-12 items-center gap-2 rounded-xl bg-gradient-to-b from-[#ffc04d] to-[#f59e0b] px-6 text-[1.05rem] font-bold text-[#1a1203] shadow-[0_10px_26px_-10px_rgb(246_166_35/0.9)] transition hover:brightness-105">
            <Plus className="size-5" strokeWidth={2.6} /> {t('civic.new')}
          </button>
        </section>

        <div className="mt-6 flex items-start gap-3 rounded-xl border border-[#2f5a96] bg-[#0c1a33]/85 px-4 py-3 text-[0.95rem] text-[#e2e8f4] backdrop-blur-sm">
          <Info className="mt-0.5 size-5 shrink-0 text-[#4aa0ff]" />
          {t('civic.notice')}
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-2.5">
          <div role="tablist" aria-label={t('common.status')} className="-mx-1 flex min-w-0 basis-full gap-2.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none] sm:basis-auto sm:flex-1">
            {chips.map(([v, I, text]) => (
              <button
                key={v}
                role="tab"
                type="button"
                aria-selected={filter === v}
                onClick={() => setFilter(v)}
                className={cx(
                  'inline-flex h-11 shrink-0 items-center gap-2 rounded-xl border px-4 text-[0.92rem] font-semibold transition',
                  filter === v ? 'border-[#4aa0ff] bg-gradient-to-b from-[#2f8cff] to-[#1668e3] text-white shadow-[0_8px_20px_-8px_rgb(47_140_255/0.9)]' : 'border-[#2a4470] bg-[#0c1a33]/80 text-[#dfe4ef] hover:bg-[#11223f]',
                )}
              >
                <I className="size-[1.1rem]" strokeWidth={1.9} />
                {text} ({counts[v]})
              </button>
            ))}
          </div>
          <div className="relative">
            <CalendarDays aria-hidden className="pointer-events-none absolute start-3.5 top-1/2 size-[1.1rem] -translate-y-1/2 text-[#dfe4ef]" />
            <select aria-label={t('civic.period.label')} value={period} onChange={(ev) => setPeriod(ev.target.value as Period)} className="h-11 appearance-none rounded-xl border border-[#2a4470] bg-[#0c1a33]/80 ps-10 pe-10 text-[0.92rem] font-semibold text-white [color-scheme:dark] focus:border-[#4aa0ff] focus:outline-none">
              {(['all', 'month', 'quarter', 'year'] as const).map((p) => (
                <option key={p} value={p}>
                  {t(`civic.period.${p}`)}
                </option>
              ))}
            </select>
            <ChevronDown aria-hidden className="pointer-events-none absolute end-3 top-1/2 size-5 -translate-y-1/2 text-[#dfe4ef]" />
          </div>
        </div>

        <div className="mt-4">
          {q.isLoading && (
            <div className="flex items-center justify-center gap-2 py-10 text-[#9aa3b8]">
              <Spinner /> {t('common.loading')}
            </div>
          )}
          <ErrorNotice error={q.error} onRetry={q.refetch} />
          {q.data && q.data.length === 0 && (
            <div className="flex flex-col items-center rounded-2xl border border-dashed border-[#2f5a96] bg-[#0c1a33]/50 px-6 py-10 text-center">
              <img src="/images/civic-streetlight.jpg" alt="" className="h-28 w-44 rounded-xl object-cover ring-1 ring-[#2a4470]" />
              <h2 className="mt-4 text-[1.25rem] font-bold text-white">{t('civic.empty')}</h2>
              <p className="mt-1 max-w-md text-[0.95rem] text-[#b9c2d6]">{t('civic.emptyBody')}</p>
              <button type="button" onClick={() => setRecording(true)} className="mt-5 inline-flex h-11 items-center gap-2 rounded-xl bg-gradient-to-b from-[#ffc04d] to-[#f59e0b] px-5 font-bold text-[#1a1203]">
                <Plus className="size-5" strokeWidth={2.6} /> {t('civic.new')}
              </button>
            </div>
          )}
          {q.data && q.data.length > 0 && shown.length === 0 && <p className="rounded-xl border border-[#2a4470] bg-[#0c1a33]/60 px-4 py-6 text-center text-[#b9c2d6]">{t('civic.noMatches')}</p>}
          <ul className="space-y-3">
            {shown.map((c) => {
              const done = c.status === 'resolved' || c.status === 'closed';
              return (
                <li key={c.id} className={cx('flex items-center gap-3 rounded-2xl border border-[#24406e] bg-[#0c1a33]/80 p-2.5 pe-1 sm:gap-4 sm:p-3 sm:pe-2 transition hover:border-[#2f6ad0] hover:bg-[#0f2140]', deleting === c.id && 'opacity-50')}>
                  <button type="button" onClick={() => setSelected(c)} className="flex min-w-0 flex-1 items-center gap-3 text-start sm:gap-4">
                    <img src={issuePhoto(c)} alt="" className="h-16 w-20 shrink-0 rounded-xl object-cover ring-1 ring-white/10 sm:h-[4.6rem] sm:w-[7.2rem]" />
                    <div className="min-w-0 flex-1">
                      <div className="line-clamp-1 text-[1.08rem] font-bold text-white">{c.description.split('\n')[0]}</div>
                      <div className="mt-1 flex items-center gap-1.5 text-[0.9rem] text-[#c9d1e2]">
                        <MapPin className="size-4 shrink-0" strokeWidth={1.9} />
                        <span className="truncate">{c.locationText || e('civicCategory', c.category)}</span>
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-2 md:hidden">
                        <span className={cx('inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[0.8rem] font-bold ring-1', PILL[c.status])}>{e('civicStatus', c.status)}</span>
                        <span className="text-[0.8rem] text-[#9aa3b8]">{fmt.date(c.createdAt)}</span>
                      </div>
                    </div>
                    <span className={cx('hidden w-40 shrink-0 md:block')}>
                      <span className={cx('inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[0.88rem] font-bold ring-1', PILL[c.status])}>
                        {done ? <CheckCircle2 className="size-4" /> : <span className="size-2 rounded-full bg-current" />}
                        {e('civicStatus', c.status)}
                      </span>
                    </span>
                    <span className="hidden w-48 shrink-0 text-[0.92rem] lg:block">
                      <span className="block truncate font-semibold text-white">{c.externalReference ? `#${c.externalReference}` : e('civicCategory', c.category)}</span>
                      <span className="block text-[#b9c2d6]">{done ? t('civic.updatedOn', { date: fmt.date(c.updatedAt) }) : t('civic.createdOn', { date: fmt.date(c.createdAt) })}</span>
                    </span>
                  </button>
                  <RowMenu onOpen={() => setSelected(c)} onDelete={() => remove(c)} />
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      <RecordIssueDialog
        open={recording}
        onClose={() => setRecording(false)}
        localities={localities.data ?? []}
        defaultLocality={me.profile.locality?.id}
        onCreated={(r) => {
          setRecording(false);
          setCreated(r);
          refresh();
        }}
      />
      <SavedDialog issue={created} onClose={() => setCreated(null)} />
      <IssueDialog issue={selected} onClose={() => setSelected(null)} onSaved={refresh} onDelete={remove} channels={channels.data ?? []} groups={(myGroups.data?.items ?? []).map((g) => ({ id: g.id, name: g.name }))} />
    </div>
  );
}
