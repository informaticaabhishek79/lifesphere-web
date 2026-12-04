'use client';

import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlarmClock,
  CalendarDays,
  Check,
  CheckSquare,
  ClipboardList,
  HeartPulse,
  LifeBuoy,
  MessagesSquare,
  Plus,
  Receipt,
  Search,
  ShoppingCart,
  Users,
} from 'lucide-react';
import { api } from '@/lib/api';
import { useSession } from '@/lib/session';
import type { Dashboard } from '@/lib/types';
import { useI18n } from '@/i18n';
import { Badge, Button, Card, CardBody, CardHeader, cx, EmptyState, ErrorNotice, LoadingBlock, Notice } from '@/components/ui';
import { PriorityBadge, StatusBadge } from '@/components/status';
import { useToast } from '@/components/dialog';
import { CaregiverHome, ChooseHomeBanner, ParentHome } from '@/components/care-home';

/** Small flat-style illustrations for the dashboard's empty/prompt states — hand-drawn inline
 *  SVG (not a fetched asset), matching the reference mockup's illustrated look without needing
 *  external image files or an icon-pack dependency. */
function ClipboardIllustration() {
  return (
    <svg viewBox="0 0 64 64" className="size-14 shrink-0" aria-hidden>
      <rect x="14" y="8" width="36" height="50" rx="7" fill="#ffffff" />
      <rect x="14" y="8" width="36" height="50" rx="7" fill="#1fbf96" fillOpacity="0.12" />
      <rect x="24" y="4" width="16" height="10" rx="4" fill="#0e8f74" />
      <path d="M22 26h20M22 34h20M22 42h13" stroke="#0e8f74" strokeWidth="3" strokeLinecap="round" />
      <circle cx="46" cy="42" r="9" fill="#1fbf96" />
      <path d="M42 42l3 3 6-6" stroke="#fff" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M10 50c2-6 6-9 9-9" stroke="#8fe3c9" strokeWidth="3" fill="none" strokeLinecap="round" />
    </svg>
  );
}

function FamilyIllustration() {
  return (
    <svg viewBox="0 0 64 64" className="size-14 shrink-0" aria-hidden>
      <circle cx="20" cy="26" r="10" fill="#f3c34e" />
      <path d="M8 54c0-9 5-16 12-16s12 7 12 16" fill="#f3c34e" />
      <circle cx="44" cy="22" r="11" fill="#b9572f" />
      <path d="M30 54c0-10 6-18 14-18s14 8 14 18" fill="#b9572f" />
      <circle cx="33" cy="34" r="8" fill="#1fbf96" />
      <path d="M22 56c0-7 5-13 11-13s11 6 11 13" fill="#1fbf96" />
    </svg>
  );
}

/** A small branch of flat flower-blossom shapes for the hero corner — six petal ellipses
 *  arranged radially around a center dot, repeated at a couple of sizes, rather than one
 *  abstract blob shape (which didn't read as a flower at any size). */
function Blossom({ cx, cy, scale = 1, hue = '#f4a6c9', center = '#f3c34e' }: { cx: number; cy: number; scale?: number; hue?: string; center?: string }) {
  const petals = [0, 60, 120, 180, 240, 300];
  return (
    <g transform={`translate(${cx} ${cy}) scale(${scale})`}>
      {petals.map((deg) => (
        <ellipse key={deg} cx={0} cy={-6.5} rx={4.6} ry={7} fill={hue} transform={`rotate(${deg})`} />
      ))}
      <circle r={3.2} fill={center} />
    </g>
  );
}

function HeroBlossoms() {
  return (
    <svg aria-hidden viewBox="0 0 160 160" className="pointer-events-none absolute end-2 top-2 size-28">
      <path d="M150 10c-14 4-24 16-26 34" stroke="#6b8f63" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      <path d="M140 18c-10 2-18 10-21 22" stroke="#6b8f63" strokeWidth="2" fill="none" strokeLinecap="round" />
      <ellipse cx="128" cy="30" rx="7" ry="3.5" fill="#8fbf7f" transform="rotate(-30 128 30)" />
      <ellipse cx="112" cy="46" rx="6" ry="3" fill="#8fbf7f" transform="rotate(-20 112 46)" />
      <Blossom cx={134} cy={20} scale={1.15} hue="#f4a6c9" center="#f3c34e" />
      <Blossom cx={115} cy={38} scale={0.9} hue="#f6c6d8" center="#f3c34e" />
      <Blossom cx={100} cy={55} scale={0.7} hue="#f4a6c9" center="#fbe0ea" />
    </svg>
  );
}

function CalendarIllustration() {
  return (
    <svg viewBox="0 0 64 64" className="size-14 shrink-0" aria-hidden>
      <rect x="8" y="12" width="48" height="42" rx="7" fill="#ffffff" />
      <rect x="8" y="12" width="48" height="42" rx="7" fill="#7c4fc9" fillOpacity="0.12" />
      <rect x="8" y="12" width="48" height="13" rx="7" fill="#7c4fc9" />
      <rect x="18" y="6" width="5" height="12" rx="2.5" fill="#5a3a96" />
      <rect x="41" y="6" width="5" height="12" rx="2.5" fill="#5a3a96" />
      <circle cx="22" cy="38" r="3.4" fill="#7c4fc9" />
      <circle cx="32" cy="38" r="3.4" fill="#c9b3ed" />
      <circle cx="42" cy="38" r="3.4" fill="#c9b3ed" />
      <circle cx="22" cy="47" r="3.4" fill="#c9b3ed" />
      <circle cx="32" cy="47" r="3.4" fill="#7c4fc9" />
    </svg>
  );
}

const QUICK: Record<string, { href: string; icon: React.ComponentType<{ className?: string }>; tint: string; ink: string }> = {
  add_task: { href: '/tasks?new=1', icon: Plus, tint: '#e3f7ec', ink: '#15803d' },
  add_reminder: { href: '/reminders?new=1', icon: AlarmClock, tint: '#e6f1fb', ink: '#1d64b5' },
  add_grocery: { href: '/lists', icon: ShoppingCart, tint: '#fdf0e1', ink: '#b9572f' },
  check_in: { href: '/check-ins', icon: HeartPulse, tint: '#e3f7ec', ink: '#15803d' },
  get_help: { href: '/help', icon: LifeBuoy, tint: '#fbe7e6', ink: '#c0392b' },
  find_service: { href: '/services', icon: Search, tint: '#efe8fb', ink: '#7c4fc9' },
  new_case: { href: '/consumer?new=1', icon: Receipt, tint: '#e6f1fb', ink: '#1d64b5' },
};

export default function HomePage() {
  const { me } = useSession();
  const mode = me.preferences.homeMode;
  if (mode === 'caregiver') return <CaregiverHome />;
  if (mode === 'cared_for') return <ParentHome />;
  return <DashboardPage chooser={!mode} />;
}

function DashboardPage({ chooser }: { chooser: boolean }) {
  const { t } = useI18n();
  const { me, fmt } = useSession();
  const qc = useQueryClient();
  const toast = useToast();
  const q = useQuery({ queryKey: ['dashboard'], queryFn: () => api.get<Dashboard>('/v1/me/dashboard'), refetchInterval: 120_000 });

  const checkIn = useMutation({
    mutationFn: () => api.post<{ status: string }>('/v1/check-ins/now', {}),
    onSuccess: (r) => {
      toast(r.status === 'no_open_check_in' ? t('checkins.nothingOpen') : t('dashboard.checkedIn'));
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      qc.invalidateQueries({ queryKey: ['checkins'] });
    },
    onError: (e) => toast((e as Error).message, 'danger'),
  });

  const hour = Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone: fmt.timeZone }).format(new Date()));
  const greetingKey = hour < 12 ? 'dashboard.greetingMorning' : hour < 17 ? 'dashboard.greetingAfternoon' : 'dashboard.greetingEvening';
  const d = q.data;
  const senior = me.profile.seniorMode;

  return (
    <div className="relative -m-4 overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#fdf2f8] via-[#fbf6ee] to-[#eef6f2] p-4 sm:-m-6 sm:p-6 lg:-m-10 lg:p-10">
      <svg aria-hidden viewBox="0 0 220 220" className="pointer-events-none absolute end-0 bottom-0 size-56 opacity-70">
        <path d="M220 220c-70 4-120-40-124-96-1-11 11-14 16-5 18 38 46 60 84 66Z" fill="#8fe3c9" fillOpacity="0.35" />
        <path d="M220 220c-50-2-86-34-90-74-1-8 8-11 12-4 14 28 34 46 62 52Z" fill="#f3c34e" fillOpacity="0.3" />
      </svg>

      <header className="rise relative mb-7 overflow-hidden rounded-3xl">
        <img src="/images/home-hero-photo.jpg" alt="" aria-hidden className="absolute inset-0 size-full object-cover object-[65%_38%]" />
        <div className="absolute inset-0 bg-gradient-to-r from-black/55 via-black/10 to-transparent" />
        <HeroBlossoms />
        <div className="relative px-6 py-7 sm:px-9 sm:py-9">
          <p className="text-sm font-semibold text-[#ffd79a]">{fmt.date(new Date(), { weekday: 'long', day: 'numeric', month: 'long' })}</p>
          <h1 className="font-display mt-1 text-[2.1rem] leading-tight font-semibold text-white sm:text-[2.6rem]">
            {t(greetingKey, { name: me.profile.displayName })} <span aria-hidden>👋</span>
          </h1>
          {d?.todayTasks && (
            <p className="mt-1.5 text-white/85">{t('dashboard.todaySummary', { tasks: d.todayTasks.length, overdue: d.overdueTaskCount ?? 0 })}</p>
          )}
        </div>
      </header>

      {chooser && <ChooseHomeBanner />}
      {q.isLoading && <LoadingBlock rows={4} />}
      {q.error && <ErrorNotice error={q.error} onRetry={() => q.refetch()} />}

      {d && (
        <div className="space-y-6">
          {/* Quick actions */}
          {d.quickActions && d.quickActions.length > 0 && (
            <section aria-label={t('dashboard.quickActions')}>
              <div className={cx('grid gap-3', senior ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-3 sm:grid-cols-4 xl:grid-cols-7')}>
                {d.quickActions.map((a) => {
                  const cfg = QUICK[a.key];
                  if (!cfg) return null;
                  const Icon = cfg.icon;
                  const tileClass =
                    'group flex flex-col items-center gap-2.5 rounded-2xl border border-line/70 bg-surface px-3 py-4 text-center shadow-[0_6px_18px_-12px_rgb(16_40_34/0.25)] transition-all hover:-translate-y-0.5 hover:border-line-strong hover:shadow-[0_10px_22px_-10px_rgb(16_40_34/0.3)] disabled:opacity-60 disabled:hover:translate-y-0';
                  const iconClass = 'flex size-11 shrink-0 items-center justify-center rounded-2xl transition-transform group-hover:scale-105';
                  const label = <span className="text-[0.82rem] leading-tight font-semibold text-ink">{t(`dashboard.quick.${a.key}`)}</span>;
                  if (a.key === 'check_in') {
                    return (
                      <button key={a.key} type="button" onClick={() => checkIn.mutate()} disabled={checkIn.isPending} className={tileClass}>
                        <span className={iconClass} style={{ backgroundColor: cfg.tint, color: cfg.ink }}>
                          <Check className="size-5" />
                        </span>
                        {label}
                      </button>
                    );
                  }
                  return (
                    <Link key={a.key} href={cfg.href} className={tileClass}>
                      <span className={iconClass} style={{ backgroundColor: cfg.tint, color: cfg.ink }}>
                        <Icon className="size-5" />
                      </span>
                      {label}
                    </Link>
                  );
                })}
              </div>
            </section>
          )}

          {(d.pendingGrantsToReview ?? 0) > 0 && (
            <Notice tone="warn" action={<Link href="/sharing" className="font-semibold underline">{t('common.view')}</Link>}>
              {t('dashboard.pendingGrants', { count: d.pendingGrantsToReview! })}
            </Notice>
          )}

          <div className={cx('grid gap-5', senior ? 'grid-cols-1' : 'lg:grid-cols-2 [&>*:last-child:nth-child(odd)]:lg:col-span-2')}>
            {d.todayTasks && (
              <Card>
                <CardHeader
                  icon={<CheckSquare className="size-5" />}
                  title={t('dashboard.todayTasks')}
                  description={(d.overdueTaskCount ?? 0) > 0 ? <span className="font-semibold text-danger">{t('dashboard.overdueCount', { count: d.overdueTaskCount! })}</span> : undefined}
                  action={<Link href="/tasks" className="text-sm font-semibold text-brand">{t('common.view')}</Link>}
                />
                <CardBody>
                  {d.todayTasks.length === 0 ? (
                    <div className="flex items-center gap-4 rounded-2xl bg-gradient-to-br from-[#e3f7ec] to-[#f3faf6] px-4 py-4">
                      <ClipboardIllustration />
                      <p className="text-sm text-ink-2">{t('dashboard.noTasksToday')}</p>
                    </div>
                  ) : (
                    <ul className="divide-y divide-line">
                      {d.todayTasks.map((task) => (
                        <li key={task.id}>
                          <Link href={`/tasks/${task.id}`} className="flex items-center gap-3 py-2.5 hover:text-brand">
                            <span className="size-4 shrink-0 rounded-md border-2 border-line-strong" aria-hidden />
                            <span className="min-w-0 flex-1 truncate font-medium">{task.title}</span>
                            <PriorityBadge value={task.priority} />
                            {task.dueAt && <span className="text-sm text-muted tabular-nums">{fmt.time(task.dueAt)}</span>}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </CardBody>
              </Card>
            )}

            {d.myCheckIns && (
              <Card>
                <CardHeader icon={<HeartPulse className="size-5" />} title={t('dashboard.myCheckIns')} action={<Link href="/check-ins" className="text-sm font-semibold text-brand">{t('common.view')}</Link>} />
                <CardBody className="space-y-4">
                  {d.myCheckIns.length > 0 && (
                    <ul className="space-y-2">
                      {d.myCheckIns.map((c) => (
                        <li key={c.id} className="flex items-center justify-between gap-3 rounded-xl bg-surface-2 px-3 py-2.5">
                          <span className="font-medium tabular-nums">{fmt.time(c.dueAt)}</span>
                          <StatusBadge group="checkInState" value={c.state} />
                        </li>
                      ))}
                    </ul>
                  )}
                  {d.myCheckIns.length > 0 ? (
                    <Button size={senior ? 'xl' : 'lg'} variant="primary" className="w-full bg-ok hover:bg-ok/90" icon={<Check className="size-5" />} loading={checkIn.isPending} onClick={() => checkIn.mutate()}>
                      {t('dashboard.checkInNow')}
                    </Button>
                  ) : (
                    (d.peopleICheckOn?.length ?? 0) === 0 && (
                      <Link href="/check-ins" className="flex items-center gap-4 rounded-2xl bg-gradient-to-br from-[#fdf0e1] to-[#fdf6ec] px-4 py-4 hover:brightness-[0.98]">
                        <FamilyIllustration />
                        <span className="text-sm text-ink-2">
                          {t('dashboard.setUpCheckIns')} <span aria-hidden className="flip-rtl inline-block">→</span>
                        </span>
                      </Link>
                    )
                  )}
                  {d.peopleICheckOn && d.peopleICheckOn.length > 0 && (
                    <div>
                      <div className="mb-2 text-sm font-semibold text-muted">{t('dashboard.peopleICheckOn')}</div>
                      <ul className="space-y-2">
                        {d.peopleICheckOn.map((p) => (
                          <li key={p.eventId}>
                            <Link href={`/check-ins/events/${p.eventId}`} className="flex items-center justify-between gap-3 rounded-xl border border-line px-3 py-2.5 hover:bg-surface-2">
                              <span className="font-medium">{p.displayName}</span>
                              <span className="flex items-center gap-2 text-sm text-muted">
                                {fmt.time(p.dueAt)} <StatusBadge group="checkInState" value={p.state} />
                              </span>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </CardBody>
              </Card>
            )}

            {d.upcomingReminders && (
              <Card>
                <CardHeader icon={<AlarmClock className="size-5" />} title={t('dashboard.upcomingReminders')} action={<Link href="/reminders" className="text-sm font-semibold text-brand">{t('common.view')}</Link>} />
                <CardBody>
                  {d.upcomingReminders.length === 0 ? (
                    <div className="flex items-center gap-4 rounded-2xl bg-gradient-to-br from-[#efe8fb] to-[#f8f5fd] px-4 py-4">
                      <CalendarIllustration />
                      <p className="text-sm text-ink-2">{t('dashboard.noReminders')}</p>
                    </div>
                  ) : (
                    <ul className="divide-y divide-line">
                      {d.upcomingReminders.map((r) => (
                        <li key={r.id} className="flex items-center justify-between gap-3 py-2.5">
                          <span className="min-w-0 truncate font-medium">{r.title}</span>
                          <span className="shrink-0 text-sm text-muted">
                            {fmt.relativeDay(r.fireAt, { today: t('common.today'), tomorrow: t('common.tomorrow'), yesterday: t('common.yesterday') })} · {fmt.time(r.fireAt)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </CardBody>
              </Card>
            )}

            {d.familyActivity && d.familyActivity.length > 0 && (
              <Card>
                <CardHeader icon={<CalendarDays className="size-5" />} title={t('dashboard.familyActivity')} action={<Link href="/calendar" className="text-sm font-semibold text-brand">{t('common.view')}</Link>} />
                <CardBody>
                  <ul className="divide-y divide-line">
                    {d.familyActivity.map((ev) => (
                      <li key={ev.id} className="flex items-center justify-between gap-3 py-2.5">
                        <span className="min-w-0">
                          <span className="block truncate font-medium">{ev.title}</span>
                          <span className="text-xs text-muted">{t(`enums.eventKind.${ev.kind}`)}</span>
                        </span>
                        <span className="shrink-0 text-sm text-muted">
                          {fmt.relativeDay(ev.startsAt, { today: t('common.today'), tomorrow: t('common.tomorrow'), yesterday: t('common.yesterday') })} · {fmt.time(ev.startsAt)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </CardBody>
              </Card>
            )}

            {d.pendingTaskAssignments && d.pendingTaskAssignments.length > 0 && (
              <Card>
                <CardHeader icon={<Users className="size-5" />} title={t('dashboard.pendingAssignments')} action={<Link href="/tasks?tab=offered" className="text-sm font-semibold text-brand">{t('common.view')}</Link>} />
                <CardBody>
                  <ul className="divide-y divide-line">
                    {d.pendingTaskAssignments.map((a) => (
                      <li key={a.id} className="py-2.5 font-medium">
                        <Link href="/tasks?tab=offered" className="hover:text-brand">
                          {a.title}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </CardBody>
              </Card>
            )}

            {d.pendingServiceRequests && d.pendingServiceRequests.length > 0 && (
              <Card>
                <CardHeader icon={<ClipboardList className="size-5" />} title={t('dashboard.pendingServiceRequests')} action={<Link href="/service-requests" className="text-sm font-semibold text-brand">{t('common.view')}</Link>} />
                <CardBody>
                  <ul className="divide-y divide-line">
                    {d.pendingServiceRequests.map((r) => (
                      <li key={r.id}>
                        <Link href={`/service-requests/${r.id}`} className="flex items-center justify-between gap-3 py-2.5 hover:text-brand">
                          <span className="min-w-0 truncate font-medium">{r.title}</span>
                          <StatusBadge group="serviceRequestStatus" value={r.status} />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </CardBody>
              </Card>
            )}

            {d.communityUpdates && d.communityUpdates.length > 0 && (
              <Card>
                <CardHeader icon={<MessagesSquare className="size-5" />} title={t('dashboard.communityUpdates')} action={<Link href="/community" className="text-sm font-semibold text-brand">{t('common.view')}</Link>} />
                <CardBody>
                  <ul className="divide-y divide-line">
                    {d.communityUpdates.map((p) => (
                      <li key={p.id}>
                        <Link href={`/community/posts/${p.id}`} className="block py-2.5 hover:text-brand">
                          <span className="block truncate font-medium">{p.title ?? t(`enums.postKind.${p.kind}`)}</span>
                          <span className="text-xs text-muted">
                            {p.groupName} · {fmt.ago(p.createdAt)}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </CardBody>
              </Card>
            )}

            {d.recentConsumerCases && d.recentConsumerCases.length > 0 && (
              <Card>
                <CardHeader icon={<Receipt className="size-5" />} title={t('dashboard.consumerCases')} action={<Link href="/consumer" className="text-sm font-semibold text-brand">{t('common.view')}</Link>} />
                <CardBody>
                  <ul className="divide-y divide-line">
                    {d.recentConsumerCases.map((c) => (
                      <li key={c.id}>
                        <Link href={`/consumer/cases/${c.id}`} className="flex items-center justify-between gap-3 py-2.5 hover:text-brand">
                          <span className="min-w-0 truncate font-medium">{c.title}</span>
                          <StatusBadge group="caseStatus" value={c.status} />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </CardBody>
              </Card>
            )}
          </div>

          {d.todayTasks && d.todayTasks.length === 0 && !d.myCheckIns && !d.upcomingReminders && (
            <EmptyState title={t('dashboard.allClear')} body={t('dashboard.noTasksToday')} />
          )}

          <div className="flex justify-end">
            <Link href="/settings#widgets" className="text-sm font-semibold text-muted hover:text-ink">
              {t('dashboard.customise')} <span aria-hidden className="flip-rtl inline-block">→</span>
            </Link>
          </div>
        </div>
      )}
      {d && d.unreadNotifications > 0 && (
        <div className="sr-only" aria-live="polite">
          <Badge>{t('shell.unread', { count: d.unreadNotifications })}</Badge>
        </div>
      )}
    </div>
  );
}
