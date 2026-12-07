'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQueryClient } from '@tanstack/react-query';
import { CalendarDays, Compass, Loader2, MapPin, Plane, Plus, Users } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { api } from '@/lib/api';
import { useAction, usePaged } from '@/lib/hooks';
import { useSession } from '@/lib/session';
import type { TripSummary } from '@/lib/types';
import { useI18n } from '@/i18n';
import { Avatar, Button, Card, CardBody, cx, ErrorNotice, LoadingBlock, LoadMore, PageHeader } from '@/components/ui';
import { TripDialog } from '@/components/trip-dialog';
import { StatusBadge } from '@/components/status';

// LifeExperiences (Phase 4) — travel-companion discovery and trip coordination. Gated on the same
// socialEnabled opt-in as Discover (no new toggle: no stranger-messaging surface of its own here).
// No booking or payments — just discovery, join/leave, and a participant list.
export default function ExperiencesPage() {
  const { t } = useI18n();
  const { me } = useSession();
  const qc = useQueryClient();

  if (!me.preferences.socialEnabled) {
    return (
      <div className="max-w-xl">
        <PageHeader title={t('nav.experiences')} />
        <Card>
          <CardBody className="space-y-4 py-8 text-center">
            <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-brand-soft text-brand">
              <Plane className="size-6" />
            </span>
            <h2 className="font-display text-lg font-semibold text-ink">{t('nav.experiences')}</h2>
            <p className="mx-auto max-w-sm text-sm text-muted">{t('experiences.intro')}</p>
            <Button
              onClick={async () => {
                await api.patch('/v1/me/preferences', { socialEnabled: true });
                qc.invalidateQueries({ queryKey: ['me'] });
              }}
            >
              {t('settings.socialEnabled')}
            </Button>
          </CardBody>
        </Card>
      </div>
    );
  }

  return <ExperiencesTabs />;
}

type Tab = 'browse' | 'mine';

/** One of six real trek photos, picked from the trip id so a trip keeps the same photo. */
const tripPhoto = (id: string) => `/images/trip-${(Array.from(id).reduce((a, c) => a + c.charCodeAt(0), 0) % 6) + 1}.jpg`;
const amber = 'inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-[#ffc94d] to-[#f5a70b] font-bold text-[#1a1203] shadow-[0_10px_24px_-10px_rgb(246_166_35/0.9)] transition hover:brightness-105 disabled:opacity-70';

function ExperiencesTabs() {
  const { t } = useI18n();
  const [tab, setTab] = useState<Tab>('browse');
  const [open, setOpen] = useState(false);
  const tabs: [Tab, LucideIcon, string][] = [
    ['browse', Compass, t('experiences.tabBrowse')],
    ['mine', CalendarDays, t('experiences.tabMine')],
  ];
  return (
    <div>
      {/* Full-bleed banner: trekkers on a Himalayan ridge fading into the navy page, with an amber swoosh */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[17.5rem] overflow-hidden">
        <img src="/images/experiences-hero.jpg" alt="" className="absolute top-0 right-0 hidden h-full w-[50%] object-cover object-[60%_30%] sm:block" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#071226] from-[50%] via-[#071226]/70 via-[58%] to-transparent to-[74%]" />
        <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#071226] to-transparent" />
        <div className="absolute inset-x-0 top-0 h-14 bg-gradient-to-b from-[#071226]/60 to-transparent" />
        <svg viewBox="0 0 600 200" preserveAspectRatio="none" className="absolute top-28 right-[38%] hidden h-32 w-[18%] lg:block">
          <path d="M0 190C220 180 420 120 600 0" stroke="#f6a623" strokeWidth="6" fill="none" />
          <path d="M40 198C260 186 440 132 600 24" stroke="#ffcf6e" strokeWidth="2" fill="none" opacity="0.5" />
        </svg>
      </div>

      <div className="relative z-10">
        <section className="flex items-start gap-4 pt-2">
          <span className="flex size-[4rem] shrink-0 items-center justify-center rounded-2xl border border-[#7a52ff]/60 bg-gradient-to-br from-[#6d3cf0] to-[#4626b8] text-white shadow-[0_0_22px_-6px_rgb(124_92_255/0.9)]">
            <Plane className="size-9" strokeWidth={1.6} />
          </span>
          <div className="min-w-0">
            <h1 className="text-[2.5rem] leading-none font-extrabold tracking-tight text-white sm:text-[2.8rem]">{t('nav.experiences')}</h1>
            <p className="mt-3 max-w-[34rem] text-[1.02rem] leading-relaxed text-[#d6dbe8]">{t('experiences.intro')}</p>
            <span aria-hidden className="mt-3 block h-1 w-28 rounded-full bg-gradient-to-r from-[#f59e0b] to-[#ffcf6e]" />
          </div>
        </section>

        <div className="mt-6 flex flex-wrap items-center gap-4">
          <button type="button" onClick={() => setOpen(true)} className={cx(amber, 'h-14 px-7 text-[1.08rem]')}>
            <Plus className="size-5" strokeWidth={2.6} /> {t('experiences.newTrip')}
          </button>
          <div role="tablist" aria-label={t('nav.experiences')} className="inline-flex max-w-full gap-1.5 overflow-x-auto rounded-2xl border border-[#2a4470] bg-[#0c1a33]/85 p-1.5 shadow-[0_0_24px_-12px_rgb(47_140_255/0.7)] backdrop-blur-sm [scrollbar-width:none]">
            {tabs.map(([v, I, text]) => (
              <button
                key={v}
                role="tab"
                type="button"
                aria-selected={tab === v}
                onClick={() => setTab(v)}
                className={cx('inline-flex h-11 shrink-0 items-center gap-2.5 rounded-xl px-5 text-[1.02rem] font-semibold transition sm:px-8', tab === v ? 'bg-gradient-to-b from-[#2f8cff] to-[#1668e3] text-white shadow-[0_8px_20px_-8px_rgb(47_140_255/0.9)]' : 'text-[#dfe4ef] hover:bg-white/5')}
              >
                <I className="size-5" strokeWidth={1.9} />
                {text}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-7">
          {tab === 'browse' && <Trips mine={false} onPlan={() => setOpen(true)} onBrowse={() => setTab('browse')} />}
          {tab === 'mine' && <Trips mine onPlan={() => setOpen(true)} onBrowse={() => setTab('browse')} />}
        </div>
      </div>
      <TripDialog open={open} onClose={() => setOpen(false)} />
    </div>
  );
}

function EmptyTrips({ title, onPlan, onBrowse }: { title: string; onPlan: () => void; onBrowse: () => void }) {
  const { t } = useI18n();
  return (
    <div className="flex flex-col items-center rounded-[1.4rem] border border-dashed border-[#2f6ad0]/70 bg-[#0a1630]/70 px-6 py-10 text-center">
      <img src="/images/trips-empty.jpg" alt="" className="h-36 w-52 rounded-2xl object-cover ring-1 ring-[#2a4470] shadow-[0_18px_40px_-20px_rgb(0_0_0/0.9)]" />
      <h2 className="mt-5 text-[1.7rem] font-bold text-white">{title}</h2>
      <p className="mt-1.5 max-w-lg text-[1.02rem] text-[#c9d1e2]">{t('experiences.emptyBody')}</p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <button type="button" onClick={onPlan} className={cx(amber, 'h-12 px-7 text-[1.02rem]')}>
          <Plus className="size-5" strokeWidth={2.6} /> {t('experiences.newTrip')}
        </button>
        <button type="button" onClick={onBrowse} className="inline-flex h-12 items-center gap-2 rounded-xl border border-[#f6a623]/70 px-7 text-[1.02rem] font-semibold text-white hover:bg-[#f6a623]/10">
          <Compass className="size-5" /> {t('experiences.browseTrips')}
        </button>
      </div>
    </div>
  );
}

function TripCard({ trip, mine, onChanged }: { trip: TripSummary; mine: boolean; onChanged: () => void }) {
  const { t } = useI18n();
  const { fmt } = useSession();
  const full = trip.capacity != null && trip.participantCount >= trip.capacity;
  const join = useAction(() => api.post(`/v1/experiences/trips/${trip.id}/join`), { onSuccess: onChanged });
  return (
    <div className="group flex flex-col overflow-hidden rounded-2xl border border-[#24406e] bg-gradient-to-br from-[#0d1d3a] to-[#0a1630] shadow-[0_0_26px_-14px_rgb(47_140_255/0.7)] transition hover:border-[#2f6ad0] sm:flex-row">
      <Link href={`/experiences/${trip.id}`} className="relative h-40 shrink-0 overflow-hidden sm:h-auto sm:w-52">
        <img src={tripPhoto(trip.id)} alt="" className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]" />
        <span className="absolute top-2.5 left-2.5">
          <StatusBadge group="tripStatus" value={trip.status} />
        </span>
      </Link>
      <div className="flex min-w-0 flex-1 flex-col p-4">
        <Link href={`/experiences/${trip.id}`} className="line-clamp-1 text-[1.15rem] font-bold text-white hover:underline">
          {trip.title}
        </Link>
        <p className="mt-1 flex items-center gap-1.5 text-[0.92rem] text-[#dfe4ef]">
          <MapPin className="size-4 shrink-0 text-[#ffc23c]" /> <span className="truncate">{trip.destination}</span>
        </p>
        <p className="mt-1 flex items-center gap-1.5 text-[0.9rem] text-[#c9d1e2]">
          <CalendarDays className="size-4 shrink-0" />
          {fmt.date(trip.startDate)}
          {trip.endDate ? ` – ${fmt.date(trip.endDate)}` : ''}
        </p>
        {trip.description && <p className="mt-2 line-clamp-2 text-[0.9rem] leading-snug text-[#b9c2d6]">{trip.description}</p>}
        <div className="mt-auto flex flex-wrap items-center gap-3 pt-3">
          {!mine && (
            <span className="inline-flex min-w-0 items-center gap-2 text-[0.88rem] text-[#dfe4ef]">
              <Avatar name={trip.organiserName} size="sm" />
              <span className="truncate">{trip.organiserName}</span>
            </span>
          )}
          <span className="inline-flex items-center gap-1.5 text-[0.88rem] text-[#dfe4ef]">
            <Users className="size-4" /> {trip.participantCount}
            {trip.capacity != null ? `/${trip.capacity}` : ''}
          </span>
          {!mine && (
            <span className="ms-auto">
              {full ? (
                <span className="inline-flex h-9 items-center rounded-xl border border-[#3a5480] px-4 text-[0.9rem] font-semibold text-[#c9d1e2]">{t('experiences.full')}</span>
              ) : (
                <button type="button" onClick={() => join.mutate()} disabled={join.isPending} className={cx(amber, 'h-10 px-5 text-[0.95rem]')}>
                  {join.isPending && <Loader2 className="size-4 animate-spin" />}
                  {t('experiences.join')}
                </button>
              )}
            </span>
          )}
        </div>
        <ErrorNotice error={join.error} className="mt-2" />
      </div>
    </div>
  );
}

function Trips({ mine, onPlan, onBrowse }: { mine: boolean; onPlan: () => void; onBrowse: () => void }) {
  const { t } = useI18n();
  const list = usePaged<TripSummary>(['experiences', 'trips', mine ? 'mine' : 'browse'], mine ? '/v1/experiences/trips/mine' : '/v1/experiences/trips');
  return (
    <div>
      {list.isLoading && <LoadingBlock />}
      <ErrorNotice error={list.error} />
      {!list.isLoading && !list.error && list.items.length === 0 && <EmptyTrips title={mine ? t('experiences.noMyTrips') : t('experiences.noTrips')} onPlan={onPlan} onBrowse={onBrowse} />}
      <div className="grid gap-4 xl:grid-cols-2">
        {list.items.map((trip) => (
          <TripCard key={trip.id} trip={trip} mine={mine} onChanged={() => list.refetch()} />
        ))}
      </div>
      <LoadMore hasMore={list.hasMore} loading={list.loadingMore} onClick={list.loadMore} />
    </div>
  );
}
