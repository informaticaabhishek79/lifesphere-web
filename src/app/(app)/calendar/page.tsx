'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AlignLeft, CalendarCheck, CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Clock, Footprints, LayoutGrid, MapPin, Plus, Repeat, ShoppingBag, Sparkles, Stethoscope, Users } from 'lucide-react';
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

/** Pill colours and icons per event kind (the app stores a kind, not a per-event icon). */
const KIND_STYLE: Record<EventKind, { pill: string; tile: string; Icon: typeof CalendarDays }> = {
  appointment: { pill: 'bg-[#e2f5e7] text-[#1d7a3e]', tile: 'from-[#ecf9f0] to-[#d6f0de] text-[#1d7a3e]', Icon: Stethoscope },
  visit: { pill: 'bg-[#fde3ee] text-[#b3175f]', tile: 'from-[#fff0f6] to-[#fcd9e8] text-[#b3175f]', Icon: Users },
  errand: { pill: 'bg-[#e1eeff] text-[#1f4fae]', tile: 'from-[#eef5ff] to-[#d9e8fd] text-[#1f4fae]', Icon: ShoppingBag },
  activity: { pill: 'bg-[#dcf0fb] text-[#16679f]', tile: 'from-[#ebf7fd] to-[#d3ebf8] text-[#16679f]', Icon: Footprints },
  other: { pill: 'bg-[#fdead3] text-[#b5500b]', tile: 'from-[#fff5e9] to-[#fde2c2] text-[#b5500b]', Icon: Sparkles },
};

type View = 'month' | 'week' | 'day' | 'agenda';
const VIEWS: { value: View; Icon: typeof CalendarDays }[] = [
  { value: 'month', Icon: CalendarDays },
  { value: 'week', Icon: LayoutGrid },
  { value: 'day', Icon: AlignLeft },
  { value: 'agenda', Icon: CalendarCheck },
];

const pill = 'inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-full px-5 text-[0.9rem] font-bold whitespace-nowrap transition';
const pillWhite = 'bg-surface text-[#1f1638] shadow-[0_4px_14px_-6px_rgb(60_30_100/0.25)] hover:bg-surface-2';
const pillCta = 'bg-gradient-to-r from-[#e2329a] via-[#ef5f78] to-[#f8a23c] text-white shadow-[0_10px_22px_-10px_rgb(226_50_154/0.85)] hover:brightness-95';
const roundBtn = 'flex size-10 shrink-0 items-center justify-center rounded-full bg-surface text-[#1f1638] shadow-[0_4px_14px_-6px_rgb(60_30_100/0.25)] hover:bg-surface-2 sm:size-11';

const addDays = (d: Date, n: number) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};
const startOfWeek = (d: Date) => {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); // Monday
  return x;
};

export default function CalendarPage() {
  const { t, e, tag } = useI18n();
  const { fmt, me } = useSession();
  const qc = useQueryClient();
  const [cursor, setCursor] = useState(() => new Date());
  const [view, setView] = useState<View>('month');
  const [picker, setPicker] = useState(false);
  // The month grid range always contains the cursor's week and day, so one query serves every view.
  const { gridStart, gridEnd, first } = monthRange(cursor);
  const q = useQuery({
    queryKey: ['calendar', gridStart.toISOString()],
    queryFn: () => api.get<{ items: CalendarEvent[] }>('/v1/calendar/events', { from: gridStart.toISOString(), to: gridEnd.toISOString() }),
  });
  const [form, setForm] = useState<EventForm | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [selected, setSelected] = useState<CalendarEvent | null>(null);

  const startOf = (ev: CalendarEvent) => new Date(ev.occurrenceStart ?? ev.startsAt);
  const byDay = useMemo(() => {
    const m = new Map<string, CalendarEvent[]>();
    for (const ev of q.data?.items ?? []) {
      const k = dayKey(new Date(ev.occurrenceStart ?? ev.startsAt));
      m.set(k, [...(m.get(k) ?? []), ev]);
    }
    for (const list of m.values()) list.sort((a, b) => Number(b.allDay) - Number(a.allDay) || +new Date(a.occurrenceStart ?? a.startsAt) - +new Date(b.occurrenceStart ?? b.startsAt));
    return m;
  }, [q.data]);

  // Only as many week rows as the month needs (5 for most months, 4 or 6 for some).
  const rows = Math.ceil((((first.getDay() + 6) % 7) + new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate()) / 7);
  const days = Array.from({ length: rows * 7 }, (_, i) => addDays(gridStart, i));
  const weekStart = startOfWeek(cursor);
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const weekdays = days.slice(0, 7).map((d) => new Intl.DateTimeFormat(tag, { weekday: 'short' }).format(d));
  const today = dayKey(new Date());
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['calendar'] });
    qc.invalidateQueries({ queryKey: ['dashboard'] });
  };
  const upcoming = (q.data?.items ?? []).filter((ev) => new Date(ev.occurrenceEnd ?? ev.occurrenceStart ?? ev.startsAt) >= new Date(new Date().setHours(0, 0, 0, 0)));
  const newEvent = (start?: Date) => {
    setEditingId(null);
    setForm(blank(start));
  };
  const newOnDay = (d: Date) => {
    const s = new Date(d);
    s.setHours(10, 0, 0, 0);
    newEvent(s);
  };
  const step = (dir: 1 | -1) => {
    if (view === 'week') setCursor(addDays(cursor, 7 * dir));
    else if (view === 'day') setCursor(addDays(cursor, dir));
    else setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + dir, 1));
  };
  const heading =
    view === 'week'
      ? new Intl.DateTimeFormat(tag, { day: 'numeric', month: 'short' }).formatRange(weekDays[0]!, weekDays[6]!)
      : view === 'day'
        ? new Intl.DateTimeFormat(tag, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).format(cursor)
        : new Intl.DateTimeFormat(tag, { month: 'long', year: 'numeric' }).format(first);
  const viewLabel = (v: View) => (v === 'month' ? t('calendar.month') : v === 'week' ? t('calendar.week') : v === 'day' ? t('calendar.day') : t('calendar.agenda'));
  const timeOf = (ev: CalendarEvent) => (ev.allDay ? t('calendar.allDay') : fmt.time(ev.occurrenceStart ?? ev.startsAt));

  const EventPill = ({ ev, withTime }: { ev: CalendarEvent; withTime?: boolean }) => {
    const k = KIND_STYLE[ev.kind];
    return (
      <span
        role="button"
        tabIndex={0}
        title={`${timeOf(ev)} · ${ev.title}`}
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
        className={cx(
          'flex max-w-full gap-1 rounded-lg px-1.5 py-1 text-[0.74rem] font-bold sm:gap-1.5 sm:px-2',
          withTime ? 'w-full items-start' : 'w-fit items-center',
          k.pill,
          ev.cancelledAt && 'line-through opacity-60',
        )}
      >
        <k.Icon className={cx('size-3.5 shrink-0', withTime && 'mt-0.5')} strokeWidth={2.3} />
        {withTime ? (
          <span className="min-w-0 break-words">
            <span className="block font-semibold opacity-75">{timeOf(ev)}</span>
            {ev.title}
          </span>
        ) : (
          <span className="hidden min-w-0 truncate sm:inline">{ev.title}</span>
        )}
      </span>
    );
  };

  return (
    <div>
      <CalendarBackdrop />
      <div className="relative z-10">
        {/* Hero */}
        <div className="relative -mt-2 mb-4 px-1 sm:px-2">
          <HeroArt className="pointer-events-none absolute -top-[1.25rem] right-[9%] hidden h-[8.4rem] w-auto lg:block" />
          <div className="relative flex items-center gap-4 pt-1">
            <span className="flex size-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-white to-[#ffe6ee] text-[#ee3b6c] shadow-[0_8px_20px_-10px_rgb(238_59_108/0.55)]">
              <CalendarDays className="size-8" strokeWidth={1.9} />
            </span>
            <div>
              <h1 className="font-display text-[2.3rem] leading-none font-bold tracking-tight text-[#24124a] sm:text-[2.6rem]">{t('nav.calendar')}</h1>
              <p className="mt-1.5 text-[1rem] text-[#2f2547]">{t('calendar.heroSubtitle')}</p>
            </div>
          </div>
          <svg aria-hidden viewBox="0 0 180 12" className="ms-[5.75rem] mt-1 h-3 w-44 text-[#f4b02a]">
            <path d="M3 8C50 2 120 2 177 7" stroke="currentColor" strokeWidth="4" fill="none" strokeLinecap="round" />
          </svg>
        </div>

        {/* Toolbar */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 sm:gap-2.5">
            <button type="button" className={roundBtn} onClick={() => step(-1)} aria-label={t('common.back')}>
              <ChevronLeft className="flip-rtl size-5" />
            </button>
            <div className="relative">
              <button type="button" onClick={() => setPicker((o) => !o)} aria-haspopup="dialog" aria-expanded={picker} aria-label={t('calendar.pickMonth')} className={cx(pill, pillWhite, 'gap-1.5 px-3 text-[0.92rem] sm:gap-2.5 sm:px-5 sm:text-[1rem]')}>
                <CalendarDays className="hidden size-5 text-[#7c3aed] sm:block" strokeWidth={2} />
                {heading}
                <ChevronDown className="size-4" strokeWidth={2.4} />
              </button>
              {picker && (
                <MonthPicker
                  value={cursor}
                  onPick={(d) => {
                    setCursor(d);
                    setPicker(false);
                  }}
                  onClose={() => setPicker(false)}
                />
              )}
            </div>
            <button type="button" className={roundBtn} onClick={() => step(1)} aria-label={t('common.next')}>
              <ChevronRight className="flip-rtl size-5" />
            </button>
            <button type="button" className={cx(pill, 'bg-[#ece4fb] px-3.5 text-[#5b21b6] hover:bg-[#e3d8fa] sm:ms-1 sm:px-5')} onClick={() => setCursor(new Date())}>
              {t('common.today')}
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <div role="tablist" className="flex gap-0.5 rounded-full bg-surface/80 p-1 shadow-[0_4px_14px_-6px_rgb(60_30_100/0.25)]">
              {VIEWS.map(({ value: v, Icon }) => (
                <button
                  key={v}
                  role="tab"
                  type="button"
                  aria-selected={view === v}
                  onClick={() => setView(v)}
                  className={cx('inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[0.86rem] font-semibold transition', view === v ? 'bg-gradient-to-r from-[#6d28d9] to-[#8b3dff] text-white shadow-[0_6px_14px_-6px_rgb(109_40_217/0.8)]' : 'text-[#1f1638] hover:bg-[#f3eefc]')}
                >
                  <Icon className="size-4" strokeWidth={2} />
                  {viewLabel(v)}
                </button>
              ))}
            </div>
            <button type="button" onClick={() => newEvent()} className={cx(pill, pillCta)}>
              <Plus className="size-[1.15rem]" strokeWidth={2.2} />
              {t('calendar.new')}
            </button>
          </div>
        </div>

        <ErrorNotice error={q.error} onRetry={q.refetch} />
        {q.isLoading && <LoadingBlock />}

        {view === 'month' && (
          <div className={card}>
            <div className="grid grid-cols-7 bg-[#f3eefc] text-center text-[0.78rem] font-semibold tracking-[0.04em] text-[#3b2a63] uppercase">
              {weekdays.map((w) => (
                <div key={w} className="py-3">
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
                    onClick={() => newOnDay(d)}
                    className={cx(
                      'flex min-h-[4.6rem] flex-col items-stretch justify-start border-t border-[#efeaf6] p-1.5 text-start transition-colors hover:bg-[#faf7fe] sm:min-h-[4.4rem] sm:p-2',
                      i % 7 !== 6 && 'border-e',
                      isToday && 'bg-[#f5f0fe]',
                    )}
                  >
                    <span className={cx('inline-flex size-7 items-center justify-center rounded-full text-[0.9rem] font-bold', isToday ? 'bg-[#7c3aed] text-white shadow-[0_4px_10px_-4px_rgb(124_58_237/0.8)]' : inMonth ? 'text-[#1a1230]' : 'font-semibold text-[#b8b1c7]')}>{d.getDate()}</span>
                    <div className="mt-1 space-y-1">
                      {evs.slice(0, 2).map((ev) => (
                        <EventPill key={`${ev.id}-${ev.occurrenceStart}`} ev={ev} />
                      ))}
                      {evs.length > 2 && <span className="block ps-1.5 text-[0.72rem] font-bold text-[#6d28d9]">+{evs.length - 2}</span>}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {view === 'week' && (
          <div className={card}>
            <div className="grid grid-cols-7">
              {weekDays.map((d, i) => {
                const k = dayKey(d);
                const evs = byDay.get(k) ?? [];
                const isToday = k === today;
                return (
                  <div key={k} className={cx('flex min-w-0 flex-col', i !== 6 && 'border-e border-[#efeaf6]')}>
                    <div className={cx('flex flex-col items-center gap-1 py-3', isToday ? 'bg-[#ece2fd]' : 'bg-[#f3eefc]')}>
                      <span className="text-[0.75rem] font-semibold tracking-[0.04em] text-[#3b2a63] uppercase">{weekdays[i]}</span>
                      <span className={cx('inline-flex size-8 items-center justify-center rounded-full text-[0.95rem] font-bold', isToday ? 'bg-[#7c3aed] text-white' : 'text-[#1a1230]')}>{d.getDate()}</span>
                    </div>
                    <button type="button" onClick={() => newOnDay(d)} aria-label={`${t('calendar.new')} – ${fmt.date(d.toISOString())}`} className={cx('flex min-h-[22rem] flex-1 flex-col gap-1.5 p-1.5 text-start hover:bg-[#faf7fe] sm:p-2', isToday && 'bg-[#f8f4ff]')}>
                      {evs.map((ev) => (
                        <EventPill key={`${ev.id}-${ev.occurrenceStart}`} ev={ev} withTime />
                      ))}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {view === 'day' && (
          <div className={cx(card, 'p-4 sm:p-6')}>
            {(byDay.get(dayKey(cursor)) ?? []).length === 0 ? (
              <div className="flex flex-col items-center gap-4 py-8 text-center">
                <HeroArt className="h-28 w-auto" />
                <p className="font-display text-[1.4rem] font-bold text-[#24124a]">{t('calendar.dayEmpty')}</p>
                <button type="button" onClick={() => newOnDay(cursor)} className={cx(pill, pillCta)}>
                  <Plus className="size-[1.15rem]" strokeWidth={2.2} />
                  {t('calendar.addEvent')}
                </button>
              </div>
            ) : (
              <ul className="space-y-3">
                {(byDay.get(dayKey(cursor)) ?? []).map((ev) => {
                  const k = KIND_STYLE[ev.kind];
                  return (
                    <li key={`${ev.id}-${ev.occurrenceStart}`} className="flex items-stretch gap-4">
                      <div className="w-20 shrink-0 pt-3 text-end text-[0.9rem] font-bold text-[#3b2a63] sm:w-24">{timeOf(ev)}</div>
                      <button type="button" onClick={() => setSelected(ev)} className={cx('flex min-w-0 flex-1 items-center gap-3 rounded-2xl bg-gradient-to-br px-4 py-3 text-start shadow-[0_6px_18px_-12px_rgb(60_30_100/0.4)]', k.tile)}>
                        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-white/70">
                          <k.Icon className="size-5" strokeWidth={2} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className={cx('block truncate font-bold', ev.cancelledAt && 'line-through opacity-60')}>{ev.title}</span>
                          <span className="mt-0.5 flex flex-wrap items-center gap-x-3 text-sm opacity-80">
                            <span>{e('eventKind', ev.kind)}</span>
                            {ev.locationText && (
                              <span className="inline-flex min-w-0 items-center gap-1">
                                <MapPin className="size-3.5 shrink-0" />
                                <span className="truncate">{ev.locationText}</span>
                              </span>
                            )}
                          </span>
                        </span>
                        {ev.recurrenceRule && <Repeat className="size-4 shrink-0 opacity-70" />}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}

        {view === 'agenda' &&
          (upcoming.length === 0 && !q.isLoading ? (
            <div className={cx(card, 'flex flex-col items-center gap-6 px-6 py-8 text-center sm:flex-row sm:gap-10 sm:px-12 sm:text-start')}>
              <HeroArt className="h-36 w-auto shrink-0 sm:h-40" />
              <div className="flex flex-col items-center sm:items-start">
                <h2 className="font-display text-[1.75rem] leading-tight font-bold text-[#24124a]">{t('calendar.emptyTitle')}</h2>
                <p className="mt-2 max-w-[22rem] text-[0.98rem] leading-relaxed text-[#4e4566]">{t('calendar.emptyBody')}</p>
                <button type="button" onClick={() => newEvent()} className={cx(pill, pillCta, 'mt-6 h-[3.25rem] px-8 text-[0.98rem]')}>
                  <Plus className="size-5" strokeWidth={2} />
                  {t('calendar.addEvent')}
                </button>
              </div>
            </div>
          ) : (
            <ul className="space-y-3">
              {upcoming.map((ev) => {
                const st = ev.occurrenceStart ?? ev.startsAt;
                const k = KIND_STYLE[ev.kind];
                return (
                  <li key={`${ev.id}-${ev.occurrenceStart}`}>
                    <button type="button" onClick={() => setSelected(ev)} className="flex w-full items-center gap-4 rounded-2xl border border-white bg-surface/90 px-4 py-3.5 text-start shadow-[0_8px_24px_-16px_rgb(60_30_100/0.4)] transition hover:shadow-[0_12px_28px_-16px_rgb(60_30_100/0.5)]">
                      <div className={cx('flex w-[4.25rem] shrink-0 flex-col items-center rounded-2xl bg-gradient-to-br py-2', k.tile)}>
                        <span className="text-[0.7rem] font-bold tracking-wide uppercase">{fmt.date(st, { weekday: 'short' })}</span>
                        <span className="font-display text-[1.6rem] leading-none font-bold">{fmt.date(st, { day: 'numeric' })}</span>
                        <span className="text-[0.68rem] font-semibold">{fmt.date(st, { month: 'short' })}</span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className={cx('truncate font-semibold text-ink', ev.cancelledAt && 'line-through opacity-60')}>{ev.title}</div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
                          <span className="inline-flex items-center gap-1.5">
                            <Clock className="size-3.5" />
                            {timeOf(ev)}
                          </span>
                          {ev.locationText && (
                            <span className="inline-flex min-w-0 items-center gap-1.5">
                              <MapPin className="size-3.5 shrink-0" />
                              <span className="truncate">{ev.locationText}</span>
                            </span>
                          )}
                        </div>
                      </div>
                      <span className={cx('hidden items-center gap-1.5 rounded-lg px-2.5 py-1 text-[0.75rem] font-semibold sm:inline-flex', k.pill)}>
                        <k.Icon className="size-3.5" strokeWidth={2.2} />
                        {e('eventKind', ev.kind)}
                      </span>
                      {ev.recurrenceRule && <Repeat className="size-4 shrink-0 text-muted" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          ))}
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

const card = 'overflow-hidden rounded-[1.5rem] border border-[#ece6f6] bg-surface/95 shadow-[0_14px_40px_-22px_rgb(60_30_100/0.35)]';

/** Month + year chooser behind the month pill. */
function MonthPicker({ value, onPick, onClose }: { value: Date; onPick: (d: Date) => void; onClose: () => void }) {
  const { tag } = useI18n();
  const [year, setYear] = useState(value.getFullYear());
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const down = (ev: MouseEvent) => {
      if (ref.current && !ref.current.contains(ev.target as Node)) onClose();
    };
    const key = (ev: KeyboardEvent) => ev.key === 'Escape' && onClose();
    document.addEventListener('mousedown', down);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('mousedown', down);
      document.removeEventListener('keydown', key);
    };
  }, [onClose]);
  const now = new Date();
  return (
    <div ref={ref} role="dialog" className="absolute start-0 top-[calc(100%+0.5rem)] z-40 w-72 rounded-2xl border border-[#ece6f6] bg-surface p-3 shadow-[0_20px_50px_-20px_rgb(60_30_100/0.45)]">
      <div className="mb-2 flex items-center justify-between">
        <button type="button" onClick={() => setYear((y) => y - 1)} className="rounded-full p-2 hover:bg-[#f3eefc]" aria-label="−1">
          <ChevronLeft className="flip-rtl size-4" />
        </button>
        <span className="font-display text-lg font-bold text-[#24124a]">{year}</span>
        <button type="button" onClick={() => setYear((y) => y + 1)} className="rounded-full p-2 hover:bg-[#f3eefc]" aria-label="+1">
          <ChevronRight className="flip-rtl size-4" />
        </button>
      </div>
      <div className="grid grid-cols-3 gap-1.5">
        {Array.from({ length: 12 }, (_, m) => {
          const on = value.getFullYear() === year && value.getMonth() === m;
          const isNow = now.getFullYear() === year && now.getMonth() === m;
          return (
            <button
              key={m}
              type="button"
              onClick={() => onPick(new Date(year, m, 1))}
              className={cx('rounded-xl py-2 text-sm font-semibold', on ? 'bg-gradient-to-r from-[#6d28d9] to-[#8b3dff] text-white' : isNow ? 'bg-[#f3eefc] text-[#5b21b6]' : 'text-[#1f1638] hover:bg-[#f6f2fd]')}
            >
              {new Intl.DateTimeFormat(tag, { month: 'short' }).format(new Date(year, m, 1))}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Lavender wash over the whole content column (behind the transparent top bar too), with a warm
 *  glow behind the hero art. Positioned against the shell's `relative isolate` column. */
function CalendarBackdrop() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-b from-[#f4ecfb] via-[#f8f2fb] to-[#fbf6f9]" />
      <div className="absolute -top-40 right-[10%] size-[34rem] rounded-full bg-[radial-gradient(circle,rgb(255_226_160/0.95),rgb(255_214_170/0.35)_40%,transparent_68%)]" />
      <div className="absolute top-8 right-[36%] size-40 rounded-full bg-[#f3c7f0]/50 blur-3xl" />
      <div className="absolute top-24 right-[2%] size-56 rounded-full bg-[#ffd9a8]/50 blur-3xl" />
    </div>
  );
}

/** Hero art: a tent calendar with a ticked day, a cup of coffee on a saucer and a pot of flowers. */
function HeroArt({ className }: { className?: string }) {
  const cells = Array.from({ length: 16 }, (_, i) => i);
  return (
    <svg viewBox="0 0 400 190" className={className} aria-hidden>
      <ellipse cx="200" cy="180" rx="190" ry="9" fill="#ead9ef" />
      {/* tent calendar */}
      <path d="M44 176L96 34 118 176Z" fill="#6d28d9" />
      <path d="M44 176L96 34 104 176Z" fill="#8b4fe0" />
      <g transform="rotate(4 160 104)">
        <rect x="90" y="32" width="140" height="146" rx="12" fill="#ffffff" stroke="#e8dcf4" strokeWidth="2" />
        <rect x="90" y="32" width="140" height="146" rx="12" fill="none" />
        {[0, 1, 2, 3, 4].map((i) => (
          <path key={i} d={`M${106 + i * 25} 40v-16a7 7 0 0 1 14 0v5`} stroke={i % 2 ? '#f97316' : '#ec4899'} strokeWidth="5" fill="none" strokeLinecap="round" />
        ))}
        {cells.map((i) => {
          const x = 102 + (i % 4) * 30;
          const y = 52 + Math.floor(i / 4) * 30;
          const hi = i === 6;
          return <rect key={i} x={x} y={y} width="24" height="24" rx="5" fill={hi ? '#f0457a' : i % 5 === 3 ? '#f5d0f0' : '#efe7f8'} />;
        })}
        <path d="M168 94l4.5 4.5 9-10" stroke="#ffffff" strokeWidth="3.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </g>
      {/* coffee */}
      <ellipse cx="282" cy="168" rx="50" ry="10" fill="#ffffff" stroke="#ece4f4" strokeWidth="2" />
      <path d="M322 130c18 0 18 26 0 26" stroke="#ffffff" strokeWidth="8" fill="none" strokeLinecap="round" />
      <path d="M322 130c18 0 18 26 0 26" stroke="#ece4f4" strokeWidth="2" fill="none" strokeLinecap="round" />
      <path d="M240 124h84v16c0 18-19 28-42 28s-42-10-42-28z" fill="#ffffff" stroke="#ece4f4" strokeWidth="2" />
      <ellipse cx="282" cy="124" rx="42" ry="9" fill="#9b5a30" />
      <ellipse cx="282" cy="124" rx="34" ry="6.5" fill="#b8763f" />
      <path d="M270 108c-6-8 6-12 0-21M290 106c-5-7 5-11 0-19" stroke="#ffffff" strokeWidth="3.5" fill="none" strokeLinecap="round" opacity="0.9" />
      {/* flower pot */}
      <path d="M340 118h52l-7 54h-38z" fill="#ffffff" stroke="#ece4f4" strokeWidth="2" />
      <path d="M362 118C350 96 352 74 364 62 374 84 372 104 362 118ZM366 118C378 100 394 92 410 94 404 110 388 120 366 118ZM358 118C344 108 326 106 316 108 324 120 342 124 358 118Z" fill="#7cb65e" />
      {[
        [352, 66, 14],
        [380, 54, 16],
        [398, 80, 12],
        [362, 92, 11],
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
