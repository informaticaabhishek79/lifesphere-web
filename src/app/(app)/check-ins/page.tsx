'use client';

import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { BellRing, CalendarDays, CalendarCheck, Check, Clock, Heart, HeartPulse, History, Pencil, Plus, Trash2, UsersRound } from 'lucide-react';
import { api } from '@/lib/api';
import { useAction } from '@/lib/hooks';
import { isoToLocalInput, localInputToIso } from '@/lib/format';
import { useSession } from '@/lib/session';
import type { CheckInEvent, CheckInPerson, CheckInSchedule, Grant } from '@/lib/types';
import { useI18n } from '@/i18n';
import { Avatar, Badge, ButtonLink, Card, CardBody, cx, EmptyState, ErrorNotice, IconButton, LoadingBlock } from '@/components/ui';
import { Switch } from '@/components/form';
import { useConfirm, useToast } from '@/components/dialog';
import { CheckInDialog, NeonHeart, type ScheduleForm } from '@/components/checkin-dialog';
import { StatusBadge } from '@/components/status';

type Tab = 'mine' | 'people';

const blank = (): ScheduleForm => ({ label: '', kind: 'daily', timeLocal: '09:00', daysOfWeek: ['1', '3', '5'], oneOffAt: '', reminderAfterMinutes: '15', graceMinutes: '30', escalate: false, escalationContactIds: [], consent: false, active: true });

export default function CheckInsPage() {
  const { t, e, tag } = useI18n();
  const { fmt, me } = useSession();
  const qc = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const [tab, setTab] = useState<Tab>('mine');
  const schedules = useQuery({ queryKey: ['checkins', 'schedules'], queryFn: () => api.get<CheckInSchedule[]>('/v1/check-ins/schedules') });
  const events = useQuery({ queryKey: ['checkins', 'events'], queryFn: () => api.get<CheckInEvent[]>('/v1/check-ins/events') });
  const people = useQuery({ queryKey: ['checkins', 'people'], queryFn: () => api.get<CheckInPerson[]>('/v1/check-ins/people') });
  const alertGrants = useQuery({ queryKey: ['grants', 'live'], queryFn: () => api.get<Grant[]>('/v1/grants', { direction: 'all' }) });
  const alertContacts = (alertGrants.data ?? []).filter((g) => g.direction === 'given' && g.scope === 'checkins.alerts');
  const [form, setForm] = useState<ScheduleForm | null>(null);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['checkins'] });
    qc.invalidateQueries({ queryKey: ['dashboard'] });
  };
  const now = useAction(() => api.post<{ status: string; message?: string }>('/v1/check-ins/now', {}), {
    onSuccess: (r) => {
      toast(r.status === 'no_open_check_in' ? t('checkins.nothingOpen') : t('dashboard.checkedIn'));
      refresh();
    },
  });
  const remove = useAction((id: string) => api.del(`/v1/check-ins/schedules/${id}`), { onSuccess: refresh });
  const toggle = useAction((s: CheckInSchedule) => api.patch(`/v1/check-ins/schedules/${s.id}`, { active: !s.active }), { onSuccess: refresh });
  const weekday = (d: number) => new Intl.DateTimeFormat(tag, { weekday: 'short' }).format(new Date(2026, 0, 4 + d));
  const describe = (s: CheckInSchedule) =>
    s.kind === 'daily'
      ? `${e('checkInKind', 'daily')} · ${s.timeLocal}`
      : s.kind === 'weekly'
        ? `${(s.daysOfWeek ?? []).map(weekday).join(', ')} · ${s.timeLocal}`
        : `${e('checkInKind', s.kind)} · ${fmt.dateTime(s.oneOffAt)}`;
  const openToday = (events.data ?? []).filter((ev) => ['pending', 'reminded', 'missed', 'escalated'].includes(ev.state) && new Date(ev.dueAt).getTime() < Date.now() + 2 * 3600_000);

  return (
    <div>
      {/* Full-bleed banner: photo on the right fading into the navy page, with a neon heart */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[22rem] overflow-hidden">
        <img src="/images/checkins-hero.jpg" alt="" className="absolute top-0 right-0 h-full w-[46%] object-cover object-[50%_25%]" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#071226] from-[46%] via-[#071226]/75 via-[58%] to-transparent to-[82%]" />
        <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#071226] to-transparent" />
        <div className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-[#071226]/85 to-transparent" />
        <NeonHeart className="absolute top-20 right-[38%] hidden h-24 w-auto lg:block" />
      </div>

      <div className="relative z-10">
        <section className="mb-6 max-w-[40rem] pt-1">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#f6a623]/35 bg-[#3a2a10]/80 px-3.5 py-1.5 text-sm font-semibold text-[#ffc45a]">
            <Heart className="size-4" strokeWidth={2.2} /> {t('nav.sectionFamily')}
          </span>
          <h1 className="mt-3 font-display text-[2.8rem] leading-[1.05] font-semibold text-white sm:text-[3.2rem]">
            <Accent text={t('checkins.heroTitle')} />
          </h1>
          <p className="mt-2 text-[1.05rem] leading-relaxed text-[#d6dbe8]">{t('checkins.intro')}</p>
          <div role="tablist" className="mt-5 inline-flex flex-wrap gap-1 rounded-2xl border border-[#1d3152] bg-[#0c1a33]/90 p-1.5">
            {(
              [
                ['mine', CalendarCheck, t('checkins.mine'), 0],
                ['people', UsersRound, t('dashboard.peopleICheckOn'), people.data?.filter((p) => p.latest && ['missed', 'escalated'].includes(p.latest.state)).length ?? 0],
              ] as const
            ).map(([v, I, label, n]) => (
              <button
                key={v}
                role="tab"
                type="button"
                aria-selected={tab === v}
                onClick={() => setTab(v)}
                className={cx(
                  'inline-flex h-12 items-center gap-2.5 rounded-xl px-5 text-[0.98rem] font-semibold transition',
                  tab === v ? 'bg-gradient-to-b from-[#2f8cff] to-[#1668e3] text-white shadow-[0_8px_20px_-8px_rgb(47_140_255/0.8)]' : 'text-[#dfe4ef] hover:bg-white/5',
                )}
              >
                <I className="size-5" strokeWidth={1.9} />
                {label}
                {n > 0 && <span className="rounded-full bg-[#ef4444] px-2 text-xs text-white">{n}</span>}
              </button>
            ))}
          </div>
        </section>

      {tab === 'mine' && (
        <div className="space-y-5">
          <div className="relative overflow-hidden rounded-[1.4rem] border border-[#2a4470] bg-gradient-to-r from-[#0b1830] to-[#0c1d3c] p-3 shadow-[0_0_30px_-14px_rgb(47_140_255/0.6)]">
            <svg aria-hidden viewBox="0 0 400 160" preserveAspectRatio="none" className="pointer-events-none absolute right-0 bottom-0 h-full w-[30%]">
              <path d="M0 160C120 150 260 120 400 20" stroke="#2f8cff" strokeWidth="2" fill="none" opacity="0.8" />
              <path d="M60 160C170 150 290 128 400 60" stroke="#f6a623" strokeWidth="1.6" fill="none" opacity="0.8" />
            </svg>
            <div className="relative grid items-center gap-5 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
              <img src="/images/checkins-phone.jpg" alt="" className="h-44 w-full rounded-2xl object-cover md:h-[11.5rem]" />
              <div className="px-3 pb-3 md:border-s md:border-[#1d3152] md:px-8 md:pb-0">
                <p className="text-[1.25rem] font-bold text-white">{openToday.length ? t('checkins.openPrompt') : t('checkins.anytime')}</p>
                <button
                  type="button"
                  disabled={now.isPending}
                  onClick={() => now.mutate()}
                  className="mt-4 inline-flex h-14 min-w-[17rem] items-center justify-center gap-3 rounded-xl bg-gradient-to-b from-[#ffc04d] to-[#f59e0b] px-7 text-[1.15rem] font-bold text-[#1a1203] shadow-[0_10px_26px_-10px_rgb(246_166_35/0.85)] transition hover:brightness-105 disabled:opacity-70"
                >
                  <Check className="size-6" strokeWidth={2.6} />
                  {t('dashboard.checkInNow')}
                </button>
              </div>
            </div>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <section className="rounded-[1.3rem] border border-[#1d3152] bg-[#0b1830]/90 p-5">
              <div className="mb-4 flex flex-wrap items-start gap-3.5">
                <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-[#2a1f52] text-[#c4a3ff]">
                  <CalendarDays className="size-6" strokeWidth={1.8} />
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="text-[1.15rem] font-bold text-white">{t('checkins.schedules')}</h2>
                  <p className="text-[0.88rem] text-[#c9cfdd]">{t('checkins.schedulesBody')}</p>
                </div>
                <button type="button" onClick={() => setForm(blank())} className="inline-flex h-11 items-center gap-2 rounded-xl border border-[#2f8cff] bg-[#0f2547] px-4 text-[0.92rem] font-semibold text-white shadow-[0_0_16px_-6px_rgb(47_140_255/0.8)] hover:bg-[#13305c]">
                  <Plus className="size-4" strokeWidth={2.4} /> {t('checkins.newSchedule')}
                </button>
              </div>
              {schedules.isLoading && <LoadingBlock rows={2} />}
              <ErrorNotice error={schedules.error} />
              {schedules.data?.length === 0 && (
                <div className="flex flex-col items-center gap-2 rounded-xl border-2 border-dashed border-[#24406c] px-4 py-7 text-center text-[#dfe4ef]">
                  <CalendarDays className="size-7 text-[#c9d6f2]" strokeWidth={1.6} />
                  {t('checkins.noSchedules')}
                </div>
              )}
              <ul className="divide-y divide-[#1d3152]">
                {schedules.data?.map((s) => (
                  <li key={s.id} className="flex flex-wrap items-center gap-3 py-3">
                    <div className="min-w-0 flex-1">
                      <div className={cx('font-semibold text-white', !s.active && 'text-[#8f9ab3]')}>{s.label}</div>
                      <div className="text-sm text-[#c9cfdd]">{describe(s)}</div>
                      {s.escalate && s.escalationContacts.length > 0 && (
                        <div className="mt-1 flex flex-wrap items-center gap-1 text-xs text-[#ffd28a]">
                          <BellRing className="size-3.5" />
                          {t('checkins.alerts', { names: s.escalationContacts.map((c) => c.displayName).join(', '), mins: s.reminderAfterMinutes + s.graceMinutes })}
                        </div>
                      )}
                      {s.active && s.nextDueAt && <div className="mt-0.5 text-xs text-[#9aa3b8]">{t('checkins.next', { when: fmt.dateTime(s.nextDueAt) })}</div>}
                    </div>
                    <Switch label={<span className="sr-only">{t('inventory.active')}</span>} checked={s.active} onChange={() => toggle.mutate(s)} />
                    <IconButton
                      label={t('common.edit')}
                      onClick={() =>
                        setForm({
                          id: s.id,
                          label: s.label,
                          kind: s.kind,
                          timeLocal: s.timeLocal ?? '09:00',
                          daysOfWeek: (s.daysOfWeek ?? []).map(String),
                          oneOffAt: isoToLocalInput(s.oneOffAt),
                          reminderAfterMinutes: String(s.reminderAfterMinutes),
                          graceMinutes: String(s.graceMinutes),
                          escalate: s.escalate,
                          escalationContactIds: s.escalationContacts.map((c) => c.userId),
                          consent: s.escalate,
                          active: s.active,
                        })
                      }
                    >
                      <Pencil className="size-4" />
                    </IconButton>
                    <IconButton label={t('common.delete')} onClick={async () => { if (await confirm({ title: t('checkins.deleteSchedule'), body: s.label, danger: true })) remove.mutate(s.id); }}>
                      <Trash2 className="size-4" />
                    </IconButton>
                  </li>
                ))}
              </ul>
            </section>

            <section className="rounded-[1.3rem] border border-[#1d3152] bg-[#0b1830]/90 p-5">
              <div className="mb-4 flex items-start gap-3.5">
                <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-[#2a1f52] text-[#c4a3ff]">
                  <History className="size-6" strokeWidth={1.8} />
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="text-[1.15rem] font-bold text-white">{t('checkins.recent')}</h2>
                  <p className="text-[0.88rem] text-[#c9cfdd]">{t('checkins.recentBody')}</p>
                </div>
              </div>
              {events.data?.length === 0 && (
                <div className="flex flex-col items-center gap-2 rounded-xl border-2 border-dashed border-[#24406c] px-4 py-7 text-center text-[#dfe4ef]">
                  <Clock className="size-7 text-[#c9d6f2]" strokeWidth={1.6} />
                  {t('common.emptyList')}
                </div>
              )}
              <ul className="divide-y divide-[#1d3152]">
                {events.data?.slice(0, 20).map((ev) => (
                  <li key={ev.id}>
                    <Link href={`/check-ins/events/${ev.id}`} className="flex items-center gap-3 py-2.5 text-white hover:text-[#ffb53c]">
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium">{ev.label}</span>
                        <span className="text-sm text-[#c9cfdd]">{fmt.dateTime(ev.dueAt)}</span>
                      </span>
                      <StatusBadge group="checkInState" value={ev.state} />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </div>
      )}

      {tab === 'people' && (
        <div className="space-y-3">
          {people.isLoading && <LoadingBlock />}
          {people.data?.length === 0 && <EmptyState icon={<HeartPulse className="size-6" />} title={t('checkins.noPeople')} body={t('checkins.noPeopleBody')} />}
          {people.data?.map((p) => {
            const st = p.latest?.state;
            const alarm = st === 'missed' || st === 'escalated';
            return (
              <Card key={p.userId} className={alarm ? 'border-danger/50' : undefined}>
                <CardBody className="flex flex-wrap items-center gap-3 pt-4">
                  <Avatar name={p.displayName} />
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold">{p.displayName}</div>
                    <div className="text-sm text-muted">
                      {p.latest ? t('checkins.lastDue', { when: fmt.dateTime(p.latest.dueAt) }) : t('checkins.noneYet')}
                      {p.receivesAlerts && <Badge className="ms-2" tone="accent">{t('checkins.youGetAlerts')}</Badge>}
                    </div>
                  </div>
                  {st && <StatusBadge group="checkInState" value={st} />}
                  {p.latest && (
                    <ButtonLink href={`/check-ins/events/${p.latest.id}`} size="sm" variant={alarm ? 'danger' : 'secondary'}>
                      {alarm ? t('checkins.followUp') : t('common.view')}
                    </ButtonLink>
                  )}
                </CardBody>
              </Card>
            );
          })}
        </div>
      )}

      <CheckInDialog
        value={form}
        alertContacts={alertContacts}
        onClose={() => setForm(null)}
        onSave={async (f) => {
          const recurring = f.kind === 'daily' || f.kind === 'weekly';
          const body = {
            label: f.label.trim(),
            kind: f.kind,
            timeLocal: recurring ? f.timeLocal : undefined,
            daysOfWeek: f.kind === 'weekly' ? f.daysOfWeek.map(Number) : undefined,
            oneOffAt: recurring ? undefined : localInputToIso(f.oneOffAt),
            timezone: me.profile.timezone,
            reminderAfterMinutes: Number(f.reminderAfterMinutes),
            graceMinutes: Number(f.graceMinutes),
            escalate: f.escalate,
            escalationContactIds: f.escalate ? f.escalationContactIds : [],
            consentToAlertContacts: f.escalate ? f.consent : undefined,
            active: f.active,
          };
          if (f.id) await api.patch(`/v1/check-ins/schedules/${f.id}`, body);
          else await api.post('/v1/check-ins/schedules', body);
          refresh();
        }}
      />
      </div>
    </div>
  );
}

/** Renders the "**word**" part of a translated title in orange. */
function Accent({ text }: { text: string }) {
  return <>{text.split(/\*\*(.+?)\*\*/g).map((part, i) => (i % 2 ? <span key={i} className="text-[#ffb22e]">{part}</span> : part))}</>;
}
