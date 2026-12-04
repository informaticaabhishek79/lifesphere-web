'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { CalendarCheck, CalendarDays, CalendarRange, ChevronLeft, ChevronRight, Clock, MapPin, Plus, Repeat, Users } from 'lucide-react';
import { api } from '@/lib/api';
import { useAction } from '@/lib/hooks';
import { useHouseholds, usePeople } from '@/lib/data';
import { isoToLocalInput, localInputToIso } from '@/lib/format';
import { useSession } from '@/lib/session';
import type { CalendarEvent, EventKind, Visibility } from '@/lib/types';
import { useI18n } from '@/i18n';
import { Badge, Button, cx, ErrorNotice, KeyValue, LoadingBlock } from '@/components/ui';
import { Checkbox, CheckboxGroup, Input, Select, Textarea } from '@/components/form';
import { Dialog, FormDialog, useConfirm } from '@/components/dialog';
import { StatusBadge } from '@/components/status';

const KINDS: EventKind[] = ['appointment', 'visit', 'errand', 'activity', 'other'];
const KIND_COLOR: Record<EventKind, string> = {
  appointment: 'bg-info-soft text-info border-info/30',
  visit: 'bg-accent-soft text-accent border-accent/30',
  errand: 'bg-warn-soft text-warn border-warn/30',
  activity: 'bg-ok-soft text-ok border-ok/30',
  other: 'bg-bg-2 text-ink-2 border-line',
};

interface EventForm {
  title: string;
  kind: EventKind;
  startsAt: string;
  endsAt: string;
  allDay: boolean;
  locationText: string;
  description: string;
  repeat: string;
  householdId: string;
  visibility: Visibility;
  attendeeUserIds: string[];
  visitForUserId: string;
  reminderMinutesBefore: string;
}

const blank = (start?: Date): EventForm => {
  const s = start ?? new Date(Math.ceil(Date.now() / 3600_000) * 3600_000);
  return {
    title: '',
    kind: 'appointment',
    startsAt: isoToLocalInput(s.toISOString()),
    endsAt: isoToLocalInput(new Date(s.getTime() + 3600_000).toISOString()),
    allDay: false,
    locationText: '',
    description: '',
    repeat: '',
    householdId: '',
    visibility: 'private',
    attendeeUserIds: [],
    visitForUserId: '',
    reminderMinutesBefore: '',
  };
};

function monthRange(cursor: Date) {
  const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
  const gridStart = new Date(first);
  gridStart.setDate(first.getDate() - ((first.getDay() + 6) % 7)); // Monday start
  const gridEnd = new Date(gridStart);
  gridEnd.setDate(gridStart.getDate() + 42);
  return { first, gridStart, gridEnd };
}

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

/** Pastel pill colours per event kind (decorative, page-local). */
const KIND_PILL: Record<EventKind, { pill: string; dot: string; tile: string }> = {
  appointment: { pill: 'bg-[#e4f0fd] text-[#1f5fae]', dot: 'bg-[#3b82f6]', tile: 'from-[#e8f2fe] to-[#d3e6fc] text-[#1f5fae]' },
  visit: { pill: 'bg-[#fde7df] text-[#b4462a]', dot: 'bg-[#f07a55]', tile: 'from-[#fff0ea] to-[#fcdccf] text-[#b4462a]' },
  errand: { pill: 'bg-[#fdf0d6] text-[#94600a]', dot: 'bg-[#f2a630]', tile: 'from-[#fff7e6] to-[#fde7bf] text-[#94600a]' },
  activity: { pill: 'bg-[#dff3e6] text-[#1c7a46]', dot: 'bg-[#34a865]', tile: 'from-[#ecf9f1] to-[#d3efdf] text-[#1c7a46]' },
  other: { pill: 'bg-[#ece8f8] text-[#5b4a9e]', dot: 'bg-[#8b7bd8]', tile: 'from-[#f4f1fd] to-[#e3ddf8] text-[#5b4a9e]' },
};

const pill = 'inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-full px-5 text-[0.9rem] font-semibold whitespace-nowrap transition-colors';
const pillWhite = 'bg-surface text-ink shadow-[0_4px_14px_-6px_rgb(20_45_38/0.28)] hover:bg-surface-2';
const pillDark = 'bg-[#155e4f] text-white shadow-[0_8px_18px_-10px_rgb(21_94_79/0.9)] hover:bg-[#114e42]';
const roundBtn = 'flex size-10 sm:size-11 shrink-0 items-center justify-center rounded-full bg-surface text-ink shadow-[0_4px_14px_-6px_rgb(20_45_38/0.28)] hover:bg-surface-2';

function weekRange(now: Date) {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7)); // Monday
  const end = new Date(start);
  end.setDate(start.getDate() + 7);
  return { start, end };
}

export default function CalendarPage() {
  const { t, e, tag } = useI18n();
  const { fmt, me } = useSession();
  const qc = useQueryClient();
  const [cursor, setCursor] = useState(() => new Date());
  const [view, setView] = useState<'month' | 'agenda'>('month');
  const { gridStart, gridEnd, first } = monthRange(cursor);
  const q = useQuery({
    queryKey: ['calendar', gridStart.toISOString()],
    queryFn: () => api.get<{ items: CalendarEvent[] }>('/v1/calendar/events', { from: gridStart.toISOString(), to: gridEnd.toISOString() }),
  });
  // "Today" and "This week" always describe the real current week, whichever month is on screen.
  const week = weekRange(new Date());
  const weekQ = useQuery({
    queryKey: ['calendar', 'week', week.start.toISOString()],
    queryFn: () => api.get<{ items: CalendarEvent[] }>('/v1/calendar/events', { from: week.start.toISOString(), to: week.end.toISOString() }),
  });
  const [form, setForm] = useState<EventForm | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [selected, setSelected] = useState<CalendarEvent | null>(null);

  const byDay = useMemo(() => {
    const m = new Map<string, CalendarEvent[]>();
    for (const ev of q.data?.items ?? []) {
      const k = dayKey(new Date(ev.occurrenceStart ?? ev.startsAt));
      m.set(k, [...(m.get(k) ?? []), ev]);
    }
    return m;
  }, [q.data]);

  const days = Array.from({ length: 42 }, (_, i) => {
    const d = new Date(gridStart);
    d.setDate(gridStart.getDate() + i);
    return d;
  });
  const weekdays = days.slice(0, 7).map((d) => new Intl.DateTimeFormat(tag, { weekday: 'short' }).format(d));
  const today = dayKey(new Date());
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['calendar'] });
    qc.invalidateQueries({ queryKey: ['dashboard'] });
  };
  const upcoming = (q.data?.items ?? []).filter((ev) => new Date(ev.occurrenceEnd ?? ev.occurrenceStart ?? ev.startsAt) >= new Date(new Date().setHours(0, 0, 0, 0)));
  const startOf = (ev: CalendarEvent) => new Date(ev.occurrenceStart ?? ev.startsAt);
  const todayCount = weekQ.data ? weekQ.data.items.filter((ev) => dayKey(startOf(ev)) === today).length : undefined;
  const weekCount = weekQ.data?.items.length;
  const monthCount = q.data ? q.data.items.filter((ev) => startOf(ev).getMonth() === first.getMonth() && startOf(ev).getFullYear() === first.getFullYear()).length : undefined;
  const monthName = new Intl.DateTimeFormat(tag, { month: 'long' }).format(first);
  const newEvent = (start?: Date) => {
    setEditingId(null);
    setForm(blank(start));
  };

  return (
    <div>
      <CalendarBackdrop />
      <div className="relative z-10">
        {/* Hero */}
        <div className="relative mb-5 px-1 sm:px-2">
          <HeroArt className="pointer-events-none absolute -top-3 right-0 hidden h-[10rem] w-auto lg:block" />
          <div className="relative flex items-center gap-4 pt-1">
            <span className="flex size-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#dff5ea] to-[#d6ebf7] text-[#147a5c] shadow-[0_8px_20px_-10px_rgb(20_122_92/0.55)]">
              <CalendarDays className="size-8" strokeWidth={1.8} />
            </span>
            <div>
              <h1 className="font-display text-[2.3rem] leading-none font-bold tracking-tight text-[#14201d] sm:text-[2.7rem]">{t('nav.calendar')}</h1>
              <p className="mt-2 text-[1.02rem] text-[#33403c]">{t('calendar.heroSubtitle')}</p>
            </div>
          </div>
          <svg aria-hidden viewBox="0 0 180 12" className="ms-[5.75rem] mt-1.5 h-3 w-44 text-[#f2b134]">
            <path d="M3 8C50 2 120 2 177 7" stroke="currentColor" strokeWidth="4" fill="none" strokeLinecap="round" />
          </svg>
        </div>

        {/* Summary */}
        <div className="relative mb-6 grid grid-cols-3 gap-2 sm:gap-3.5">
          <StatCard tone="mint" Icon={CalendarCheck} label={t('common.today')} value={todayCount} />
          <StatCard tone="sky" Icon={CalendarRange} label={t('calendar.thisWeek')} value={weekCount} />
          <StatCard tone="peach" Icon={CalendarDays} label={t('calendar.inMonth', { month: monthName })} value={monthCount} />
        </div>

        {/* Toolbar */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 sm:gap-2.5">
            <button type="button" className={roundBtn} onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))} aria-label={t('common.back')}>
              <ChevronLeft className="flip-rtl size-5" />
            </button>
            <h2 className="text-center font-display text-[1.15rem] font-bold whitespace-nowrap text-[#14201d] sm:min-w-[11rem] sm:text-[1.45rem]">{new Intl.DateTimeFormat(tag, { month: 'long', year: 'numeric' }).format(first)}</h2>
            <button type="button" className={roundBtn} onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))} aria-label={t('common.next')}>
              <ChevronRight className="flip-rtl size-5" />
            </button>
            <button type="button" className={cx(pill, pillWhite, 'ms-1 px-4 sm:px-5')} onClick={() => setCursor(new Date())}>
              {t('common.today')}
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <div role="tablist" className="flex gap-1 rounded-full bg-surface p-1 shadow-[0_4px_14px_-6px_rgb(20_45_38/0.28)]">
              {(['month', 'agenda'] as const).map((v) => (
                <button key={v} role="tab" type="button" aria-selected={view === v} onClick={() => setView(v)} className={cx('h-9 rounded-full px-4 text-[0.88rem] font-semibold transition-colors', view === v ? 'bg-[#155e4f] text-white' : 'text-ink-2 hover:text-ink')}>
                  {v === 'month' ? t('calendar.month') : t('calendar.agenda')}
                </button>
              ))}
            </div>
            <button type="button" onClick={() => newEvent()} className={cx(pill, pillDark)}>
              <Plus className="size-[1.15rem]" strokeWidth={2} />
              {t('calendar.new')}
            </button>
          </div>
        </div>

        <ErrorNotice error={q.error} onRetry={q.refetch} />
        {q.isLoading && <LoadingBlock />}

        {view === 'month' ? (
          <>
            <div className="overflow-hidden rounded-[1.6rem] border border-white bg-surface/90 shadow-[0_14px_40px_-22px_rgb(20_50_40/0.35)]">
              <div className="grid grid-cols-7 bg-gradient-to-r from-[#eef8f2] to-[#eef5fa] text-center text-[0.72rem] font-bold tracking-[0.08em] text-[#2b6b58] uppercase">
                {weekdays.map((w, i) => (
                  <div key={w} className={cx('py-3', i >= 5 && 'text-[#c0562f]')}>
                    {w}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7">
                {days.map((d, i) => {
                  const k = dayKey(d);
                  const evs = byDay.get(k) ?? [];
                  const inMonth = d.getMonth() === first.getMonth();
                  const isToday = k === today;
                  return (
                    <button
                      type="button"
                      key={k}
                      onClick={() => {
                        const s = new Date(d);
                        s.setHours(10, 0, 0, 0);
                        newEvent(s);
                      }}
                      className={cx(
                        'group relative flex min-h-[5.5rem] flex-col items-stretch justify-start border-t border-[#edf1ee] p-1.5 text-start transition-colors sm:min-h-[7rem] sm:p-2',
                        i % 7 !== 6 && 'border-e',
                        !inMonth ? 'bg-[#f7f8f7] text-[#a3aca8]' : i % 7 >= 5 ? 'bg-[#fdfbf8]' : 'bg-transparent',
                        isToday && 'bg-gradient-to-br from-[#eaf8f0] to-[#e5f2f8]',
                        'hover:bg-[#f2faf6]',
                      )}
                    >
                      <span className="flex items-center justify-between">
                        <span
                          className={cx(
                            'inline-flex size-8 items-center justify-center rounded-full text-[0.9rem] font-semibold',
                            isToday ? 'bg-[#155e4f] text-white shadow-[0_6px_14px_-6px_rgb(21_94_79/0.8)] ring-4 ring-[#155e4f]/12' : inMonth ? 'text-[#1d2a26]' : '',
                          )}
                        >
                          {d.getDate()}
                        </span>
                        <Plus aria-hidden className="size-4 text-[#2b6b58] opacity-0 transition-opacity group-hover:opacity-70" />
                      </span>
                      <div className="mt-1 space-y-1">
                        {evs.slice(0, 3).map((ev) => (
                          <span
                            key={`${ev.id}-${ev.occurrenceStart}`}
                            role="button"
                            tabIndex={0}
                            onClick={(x) => {
                              x.stopPropagation();
                              setSelected(ev);
                            }}
                            onKeyDown={(x) => {
                              if (x.key === 'Enter') {
                                x.stopPropagation();
                                setSelected(ev);
                              }
                            }}
                            className={cx('flex items-center gap-1.5 truncate rounded-full px-2 py-0.5 text-[0.72rem] font-semibold', KIND_PILL[ev.kind].pill, ev.cancelledAt && 'line-through opacity-60')}
                          >
                            <span aria-hidden className={cx('size-1.5 shrink-0 rounded-full', KIND_PILL[ev.kind].dot)} />
                            <span className="truncate">
                              {!ev.allDay && <span className="hidden font-normal sm:inline">{fmt.time(ev.occurrenceStart ?? ev.startsAt)} </span>}
                              {ev.title}
                            </span>
                          </span>
                        ))}
                        {evs.length > 3 && <span className="block ps-2 text-[0.7rem] font-semibold text-[#2b6b58]">+{evs.length - 3}</span>}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
            {/* Legend */}
            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 px-2 text-[0.82rem] text-ink-2">
              {KINDS.map((k) => (
                <span key={k} className="inline-flex items-center gap-2">
                  <span aria-hidden className={cx('size-2.5 rounded-full', KIND_PILL[k].dot)} />
                  {e('eventKind', k)}
                </span>
              ))}
            </div>
          </>
        ) : upcoming.length === 0 && !q.isLoading ? (
          <div className="flex flex-col items-center gap-6 rounded-[1.75rem] border border-white bg-surface/90 px-6 py-8 text-center shadow-[0_14px_40px_-20px_rgb(20_50_40/0.3)] sm:flex-row sm:gap-10 sm:px-12 sm:text-start">
            <EmptyArt className="h-40 w-auto shrink-0 sm:h-48" />
            <div className="flex flex-col items-center sm:items-start">
              <h2 className="font-display text-[1.75rem] leading-tight font-bold text-ink">{t('calendar.emptyTitle')}</h2>
              <p className="mt-2 max-w-[22rem] text-[0.98rem] leading-relaxed text-ink-2">{t('calendar.emptyBody')}</p>
              <button type="button" onClick={() => newEvent()} className={cx(pill, pillDark, 'mt-6 h-[3.25rem] px-8 text-[0.98rem]')}>
                <Plus className="size-5" strokeWidth={2} />
                {t('calendar.addEvent')}
              </button>
            </div>
          </div>
        ) : (
          <ul className="space-y-3">
            {upcoming.map((ev) => {
              const st = ev.occurrenceStart ?? ev.startsAt;
              const tone = KIND_PILL[ev.kind];
              return (
                <li key={`${ev.id}-${ev.occurrenceStart}`}>
                  <button type="button" onClick={() => setSelected(ev)} className="flex w-full items-center gap-4 rounded-2xl border border-white bg-surface/90 px-4 py-3.5 text-start shadow-[0_8px_24px_-16px_rgb(20_50_40/0.4)] transition hover:shadow-[0_12px_28px_-16px_rgb(20_50_40/0.5)]">
                    <div className={cx('flex w-[4.25rem] shrink-0 flex-col items-center rounded-2xl bg-gradient-to-br py-2', tone.tile)}>
                      <span className="text-[0.7rem] font-bold tracking-wide uppercase">{fmt.date(st, { weekday: 'short' })}</span>
                      <span className="font-display text-[1.6rem] leading-none font-bold">{fmt.date(st, { day: 'numeric' })}</span>
                      <span className="text-[0.68rem] font-semibold">{fmt.date(st, { month: 'short' })}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className={cx('truncate font-semibold text-ink', ev.cancelledAt && 'line-through opacity-60')}>{ev.title}</div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
                        <span className="inline-flex items-center gap-1.5">
                          <Clock className="size-3.5" />
                          {ev.allDay ? t('calendar.allDay') : fmt.time(st)}
                        </span>
                        {ev.locationText && (
                          <span className="inline-flex min-w-0 items-center gap-1.5">
                            <MapPin className="size-3.5 shrink-0" />
                            <span className="truncate">{ev.locationText}</span>
                          </span>
                        )}
                      </div>
                    </div>
                    <span className={cx('hidden items-center gap-1.5 rounded-full px-2.5 py-1 text-[0.75rem] font-semibold sm:inline-flex', tone.pill)}>
                      <span aria-hidden className={cx('size-1.5 rounded-full', tone.dot)} />
                      {e('eventKind', ev.kind)}
                    </span>
                    {ev.recurrenceRule && <Repeat className="size-4 shrink-0 text-muted" />}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {selected && (
        <EventDetail
          event={selected}
          meId={me.id}
          onClose={() => setSelected(null)}
          onEdit={(ev) => {
            setSelected(null);
            setEditingId(ev.id);
            setForm({
              title: ev.title,
              kind: ev.kind,
              startsAt: isoToLocalInput(ev.startsAt),
              endsAt: isoToLocalInput(ev.endsAt),
              allDay: ev.allDay,
              locationText: ev.locationText ?? '',
              description: ev.description ?? '',
              repeat: ev.recurrenceRule ?? '',
              householdId: ev.householdId ?? '',
              visibility: ev.visibility,
              attendeeUserIds: (ev.attendees ?? []).map((a) => a.userId),
              visitForUserId: ev.visitForUserId ?? '',
              reminderMinutesBefore: '',
            });
          }}
          onChanged={refresh}
        />
      )}
      {form && <EventFormDialog form={form} setForm={setForm} editingId={editingId} onClose={() => setForm(null)} onSaved={refresh} />}
    </div>
  );
}

/** Soft mint-to-sky wash behind the top of the page (and the transparent top bar), with a warm
 *  glow where the hero art sits. Positioned against the shell's `relative isolate` column. */
function CalendarBackdrop() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[30rem] overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-br from-[#eef8f2] via-[#f2f7fa] to-[#f6f8f6]" />
      <div className="absolute -top-40 right-[14%] size-[32rem] rounded-full bg-[radial-gradient(circle,rgb(255_230_170/0.85),rgb(255_220_180/0.3)_42%,transparent_68%)]" />
      <div className="absolute top-10 right-[40%] size-40 rounded-full bg-[#cdeedd]/60 blur-3xl" />
      <div className="absolute top-16 right-[4%] size-56 rounded-full bg-[#cfe5f6]/70 blur-3xl" />
      <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-b from-transparent to-bg" />
    </div>
  );
}

const statTones = {
  mint: { card: 'from-[#f3fbf6] to-[#dcf2e5]', chip: 'bg-[#d2eedd] text-[#1f8a5c]', wave: '#c6e9d4' },
  sky: { card: 'from-[#f5faff] to-[#dfedfb]', chip: 'bg-[#d3e6fb] text-[#2f7de1]', wave: '#cfe2f8' },
  peach: { card: 'from-[#fff7ee] to-[#fde4ca]', chip: 'bg-[#fde3c0] text-[#e0801c]', wave: '#fbd4ad' },
} as const;

function StatCard({ tone, Icon, label, value }: { tone: keyof typeof statTones; Icon: typeof CalendarDays; label: string; value?: number }) {
  const c = statTones[tone];
  return (
    <div className={cx('relative overflow-hidden rounded-[1.25rem] border-2 border-white/90 bg-gradient-to-br px-3 py-3 shadow-[0_12px_30px_-14px_rgb(20_50_40/0.35)] sm:rounded-[1.5rem] sm:px-5 sm:py-4', c.card)}>
      <svg aria-hidden viewBox="0 0 300 60" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-12 w-full">
        <path d="M0 42C60 20 110 52 170 36S260 6 300 22V60H0Z" fill={c.wave} fillOpacity="0.7" />
      </svg>
      <div className="relative flex items-center gap-4">
        <span className={cx('hidden size-14 shrink-0 items-center justify-center rounded-2xl sm:flex', c.chip)}>
          <Icon className="size-7" strokeWidth={1.9} />
        </span>
        <div className="min-w-0">
          <div className="truncate text-[0.78rem] font-semibold text-[#14201d] sm:text-[0.95rem]">{label}</div>
          <div className="mt-0.5 font-display text-[1.5rem] leading-none font-bold tabular-nums text-[#14201d] sm:text-[1.9rem]">{value ?? '–'}</div>
        </div>
      </div>
    </div>
  );
}

/** Hero art: a wall planner page with coloured event bars, a pencil, a coffee cup and a plant. */
function HeroArt({ className }: { className?: string }) {
  const bars: [number, number, number, string][] = [
    [0, 0, 2, '#7cc4f0'],
    [2, 1, 1, '#f5a48a'],
    [1, 2, 2, '#8fd3a8'],
    [3, 2, 1, '#f6c45e'],
    [0, 3, 1, '#b7a6ee'],
    [2, 3, 2, '#7cc4f0'],
  ];
  return (
    <svg viewBox="0 0 420 200" className={className} aria-hidden>
      <ellipse cx="210" cy="190" rx="200" ry="9" fill="#dfece6" />
      {/* planner */}
      <g transform="rotate(-5 150 110)">
        <rect x="60" y="28" width="196" height="160" rx="14" fill="#2f7d63" />
        <rect x="54" y="22" width="196" height="160" rx="14" fill="#ffffff" />
        <path d="M54 36a14 14 0 0 1 14-14h168a14 14 0 0 1 14 14v18H54z" fill="#1f8a5c" />
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <path key={i} d={`M${76 + i * 30} 32v-16a7 7 0 0 1 14 0v6`} stroke="#f2b134" strokeWidth="5" fill="none" strokeLinecap="round" />
        ))}
        {Array.from({ length: 4 }).map((_, c) =>
          Array.from({ length: 4 }).map((__, r) => <rect key={`${c}-${r}`} x={68 + c * 44} y={66 + r * 28} width="38" height="22" rx="5" fill="#f1f6f3" />),
        )}
        {bars.map(([c, r, w, col], i) => (
          <rect key={i} x={70 + c * 44} y={74 + r * 28} width={w * 44 - 10} height="7" rx="3.5" fill={col} />
        ))}
        <circle cx="218" cy="125" r="13" fill="none" stroke="#e4467d" strokeWidth="3.5" />
      </g>
      {/* pencil */}
      <g transform="rotate(28 268 110)">
        <rect x="262" y="40" width="13" height="96" rx="3" fill="#f2b134" />
        <rect x="262" y="40" width="13" height="11" rx="3" fill="#e4467d" />
        <path d="M262 136h13l-6.5 18z" fill="#f6dcb4" />
        <path d="M266 146h5l-2.5 8z" fill="#3a3a3a" />
      </g>
      {/* coffee */}
      <path d="M300 158c14 0 14 21 0 21" fill="none" stroke="#e2c18f" strokeWidth="5" strokeLinecap="round" />
      <path d="M252 150h50v18c0 12-11 20-25 20s-25-8-25-20z" fill="#fff7ea" stroke="#e8d4b0" strokeWidth="2" />
      <ellipse cx="277" cy="150" rx="25" ry="5" fill="#a5663a" />
      <path d="M268 140c-5-7 5-11 0-19M282 138c-4-6 4-10 0-16" stroke="#9fd3b6" strokeWidth="3.5" fill="none" strokeLinecap="round" />
      {/* plant */}
      <path d="M362 120C346 98 346 74 358 58 370 80 370 104 362 120ZM364 120C374 92 394 80 414 82 408 104 388 118 364 120ZM360 120C344 108 322 102 312 88 334 86 352 100 360 120Z" fill="#5bb062" />
      <path d="M366 120C372 98 386 84 402 76 400 98 388 112 366 120Z" fill="#8fd17a" />
      <path d="M338 126h50l-7 58h-36z" fill="#e8a43a" />
      <rect x="334" y="119" width="58" height="11" rx="4" fill="#f1b956" />
    </svg>
  );
}

/** Empty-state art for the Upcoming view: a calendar page with a single highlighted day. */
function EmptyArt({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 320 200" className={className} aria-hidden>
      <path d="M30 140C14 90 70 40 150 48 206 22 286 36 300 90 312 140 278 186 210 188L90 190C50 190 36 168 30 140Z" fill="#eaf5ef" />
      <ellipse cx="164" cy="186" rx="130" ry="9" fill="#dcebe3" />
      <rect x="86" y="40" width="150" height="140" rx="14" fill="#2f7d63" />
      <rect x="80" y="34" width="150" height="140" rx="14" fill="#ffffff" />
      <path d="M80 48a14 14 0 0 1 14-14h122a14 14 0 0 1 14 14v16H80z" fill="#1f8a5c" />
      {[0, 1, 2, 3].map((i) => (
        <path key={i} d={`M${104 + i * 30} 44v-14a7 7 0 0 1 14 0v4`} stroke="#f2b134" strokeWidth="5" fill="none" strokeLinecap="round" />
      ))}
      {Array.from({ length: 12 }).map((_, i) => (
        <rect key={i} x={94 + (i % 4) * 32} y={76 + Math.floor(i / 4) * 30} width="24" height="22" rx="5" fill={i === 6 ? '#ffe3d4' : '#eef4f1'} />
      ))}
      <path d="M163 87h0" />
      <path d="M162 138l5 5 10-11" stroke="#e4467d" strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" transform="translate(0 -38)" />
      <path d="M250 92C236 72 238 50 250 36 262 56 262 78 250 92ZM252 92C262 68 280 58 298 60 292 80 274 92 252 92Z" fill="#5bb062" />
      <path d="M232 98h40l-6 44h-28z" fill="#e8a43a" />
      <rect x="228" y="92" width="48" height="10" rx="4" fill="#f1b956" />
    </svg>
  );
}

function EventFormDialog({ form, setForm, editingId, onClose, onSaved }: { form: EventForm; setForm: (f: EventForm) => void; editingId: string | null; onClose: () => void; onSaved: () => void }) {
  const { t, e } = useI18n();
  const households = useHouseholds();
  const { others, people } = usePeople();
  const set = <K extends keyof EventForm>(k: K, v: EventForm[K]) => setForm({ ...form, [k]: v });
  return (
    <FormDialog
      open
      onClose={onClose}
      title={editingId ? t('calendar.edit') : t('calendar.new')}
      disabled={!form.title.trim() || !form.startsAt}
      onSubmit={async () => {
        const body = {
          title: form.title.trim(),
          kind: form.kind,
          startsAt: localInputToIso(form.startsAt),
          endsAt: localInputToIso(form.endsAt),
          allDay: form.allDay,
          locationText: form.locationText.trim() || undefined,
          description: form.description.trim() || undefined,
          recurrenceRule: form.repeat || undefined,
          householdId: form.householdId || undefined,
          visibility: form.visibility,
          attendeeUserIds: form.attendeeUserIds,
          visitForUserId: form.kind === 'visit' && form.visitForUserId ? form.visitForUserId : undefined,
          reminderMinutesBefore: form.reminderMinutesBefore ? Number(form.reminderMinutesBefore) : undefined,
        };
        if (editingId) await api.patch(`/v1/calendar/events/${editingId}`, body);
        else await api.post('/v1/calendar/events', body);
        onSaved();
      }}
    >
      <Input label={t('common.title')} value={form.title} onChange={(ev) => set('title', ev.target.value)} autoFocus maxLength={200} />
      <Select label={t('common.type')} value={form.kind} onChange={(ev) => set('kind', ev.target.value as EventKind)} options={KINDS.map((k) => ({ value: k, label: e('eventKind', k) }))} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Input type="datetime-local" label={t('calendar.starts')} value={form.startsAt} onChange={(ev) => set('startsAt', ev.target.value)} />
        <Input type="datetime-local" label={t('calendar.ends')} optional value={form.endsAt} onChange={(ev) => set('endsAt', ev.target.value)} />
      </div>
      <Checkbox label={t('calendar.allDay')} checked={form.allDay} onChange={(v) => set('allDay', v)} />
      <Input label={t('common.where')} optional hint={t('calendar.whereHint')} value={form.locationText} onChange={(ev) => set('locationText', ev.target.value)} maxLength={200} />
      <Textarea label={t('common.notes')} optional value={form.description} onChange={(ev) => set('description', ev.target.value)} />
      <Select
        label={t('tasks.repeat')}
        value={form.repeat}
        onChange={(ev) => set('repeat', ev.target.value)}
        options={[
          { value: '', label: t('tasks.repeatNone') },
          { value: 'FREQ=DAILY', label: t('tasks.repeatDaily') },
          { value: 'FREQ=WEEKLY', label: t('tasks.repeatWeekly') },
          { value: 'FREQ=MONTHLY', label: t('tasks.repeatMonthly') },
          ...(form.repeat && !['FREQ=DAILY', 'FREQ=WEEKLY', 'FREQ=MONTHLY'].includes(form.repeat) ? [{ value: form.repeat, label: form.repeat }] : []),
        ]}
      />
      {(households.data?.length ?? 0) > 0 && (
        <Select
          label={t('tasks.belongsTo')}
          value={form.householdId}
          onChange={(ev) => setForm({ ...form, householdId: ev.target.value, visibility: ev.target.value ? 'household' : 'private' })}
          options={[{ value: '', label: t('common.personal') }, ...(households.data ?? []).map((h) => ({ value: h.id, label: h.name }))]}
        />
      )}
      <Select
        label={t('tasks.visibility')}
        value={form.visibility}
        onChange={(ev) => set('visibility', ev.target.value as Visibility)}
        options={(form.householdId ? (['household', 'shared'] as const) : (['private', 'shared'] as const)).map((v) => ({ value: v, label: e('taskVisibility', v) }))}
        hint={form.visibility === 'shared' ? t('calendar.sharedHint') : undefined}
      />
      {form.kind === 'visit' && (
        <Select label={t('calendar.visitFor')} value={form.visitForUserId} onChange={(ev) => set('visitForUserId', ev.target.value)} placeholder={t('common.none')} options={people.map((p) => ({ value: p.userId, label: p.displayName }))} />
      )}
      {others.length > 0 && (
        <CheckboxGroup label={t('calendar.invite')} options={others.map((p) => ({ value: p.userId, label: p.displayName }))} value={form.attendeeUserIds} onChange={(v) => set('attendeeUserIds', v)} />
      )}
      {!editingId && (
        <Select
          label={t('tasks.remindMe')}
          value={form.reminderMinutesBefore}
          onChange={(ev) => set('reminderMinutesBefore', ev.target.value)}
          options={[
            { value: '', label: t('tasks.noReminder') },
            { value: '15', label: t('tasks.minutesBefore', { n: 15 }) },
            { value: '60', label: t('tasks.hoursBefore', { n: 1 }) },
            { value: '1440', label: t('tasks.daysBefore', { n: 1 }) },
          ]}
        />
      )}
    </FormDialog>
  );
}

function EventDetail({ event, meId, onClose, onEdit, onChanged }: { event: CalendarEvent; meId: string; onClose: () => void; onEdit: (e: CalendarEvent) => void; onChanged: () => void }) {
  const { t, e } = useI18n();
  const { fmt } = useSession();
  const confirm = useConfirm();
  const { nameOf } = usePeople();
  const q = useQuery({ queryKey: ['calendar-event', event.id], queryFn: () => api.get<CalendarEvent>(`/v1/calendar/events/${event.id}`) });
  const ev = q.data ?? event;
  const mine = ev.attendees?.find((a) => a.userId === meId);
  const after = () => {
    q.refetch();
    onChanged();
  };
  const rsvp = useAction((status: 'accepted' | 'declined' | 'tentative') => api.post(`/v1/calendar/events/${event.id}/rsvp`, { status }), { onSuccess: after });
  const cancel = useAction(() => api.post(`/v1/calendar/events/${event.id}/cancel`), { onSuccess: after });
  const start = ev.occurrenceStart ?? event.occurrenceStart ?? ev.startsAt;
  return (
    <Dialog
      open
      onClose={onClose}
      title={ev.title}
      description={e('eventKind', ev.kind)}
      footer={
        ev.canEdit ? (
          <>
            <Button
              variant="ghost"
              className="text-danger"
              onClick={async () => {
                if (!(await confirm({ title: t('calendar.delete'), body: ev.title, danger: true }))) return;
                await api.del(`/v1/calendar/events/${ev.id}`);
                onChanged();
                onClose();
              }}
            >
              {t('common.delete')}
            </Button>
            {!ev.cancelledAt && (
              <Button variant="secondary" onClick={() => cancel.mutate()} loading={cancel.isPending}>
                {t('calendar.cancelEvent')}
              </Button>
            )}
            <Button onClick={() => onEdit(ev)}>{t('common.edit')}</Button>
          </>
        ) : undefined
      }
    >
      <div className="space-y-4">
        {ev.cancelledAt && <Badge tone="danger">{t('calendar.cancelled')}</Badge>}
        <KeyValue
          items={[
            { label: t('common.when'), value: ev.allDay ? fmt.date(start) : `${fmt.dateTime(start)}${ev.occurrenceEnd ?? ev.endsAt ? ` – ${fmt.time(ev.occurrenceEnd ?? ev.endsAt)}` : ''}` },
            { label: t('common.where'), value: ev.locationText && <span className="inline-flex items-center gap-1"><MapPin className="size-4" /> {ev.locationText}</span> },
            { label: t('tasks.repeat'), value: ev.recurrenceRule },
            { label: t('tasks.visibility'), value: e('taskVisibility', ev.visibility) },
            { label: t('calendar.visitFor'), value: nameOf(ev.visitForUserId) },
          ]}
        />
        {ev.description && <p className="whitespace-pre-wrap text-ink-2">{ev.description}</p>}
        {(ev.attendees?.length ?? 0) > 0 && (
          <div>
            <div className="mb-2 flex items-center gap-2 text-sm font-semibold">
              <Users className="size-4" /> {t('calendar.attendees')}
            </div>
            <ul className="space-y-1.5">
              {ev.attendees!.map((a) => (
                <li key={a.userId} className="flex items-center justify-between rounded-lg bg-surface-2 px-3 py-2">
                  <span>{a.userId === meId ? t('common.you') : a.displayName}</span>
                  <StatusBadge group="attendeeStatus" value={a.status} />
                </li>
              ))}
            </ul>
          </div>
        )}
        {mine && !ev.cancelledAt && (
          <div className="flex flex-wrap gap-2 border-t border-line pt-4">
            {(['accepted', 'tentative', 'declined'] as const).map((s) => (
              <Button key={s} size="sm" variant={mine.status === s ? 'primary' : 'secondary'} onClick={() => rsvp.mutate(s)}>
                {e('attendeeStatus', s)}
              </Button>
            ))}
          </div>
        )}
      </div>
    </Dialog>
  );
}
