'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { Compass, MapPin, Plane, Plus, Users } from 'lucide-react';
import { api } from '@/lib/api';
import { useAction, usePaged } from '@/lib/hooks';
import { useLocalities } from '@/lib/data';
import { useSession } from '@/lib/session';
import type { TripDetail, TripSummary } from '@/lib/types';
import { useI18n } from '@/i18n';
import { Avatar, Badge, Button, Card, CardBody, EmptyState, ErrorNotice, LoadingBlock, LoadMore, PageHeader, Tabs } from '@/components/ui';
import { Input, Select, Textarea } from '@/components/form';
import { FormDialog } from '@/components/dialog';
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

function ExperiencesTabs() {
  const { t } = useI18n();
  const router = useRouter();
  const qc = useQueryClient();
  const [tab, setTab] = useState<Tab>('browse');
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ title: '', description: '', destination: '', startDate: '', endDate: '', capacity: '', localityId: '' });
  const localities = useLocalities();

  return (
    <div className="max-w-3xl">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-3">
        <PageHeader title={t('nav.experiences')} description={t('experiences.intro')} />
        <Button icon={<Plus className="size-4" />} onClick={() => setOpen(true)}>
          {t('experiences.newTrip')}
        </Button>
      </div>
      <Tabs<Tab>
        value={tab}
        onChange={setTab}
        className="mb-4"
        tabs={[
          { value: 'browse', label: t('experiences.tabBrowse') },
          { value: 'mine', label: t('experiences.tabMine') },
        ]}
      />
      {tab === 'browse' && <Browse />}
      {tab === 'mine' && <MyTrips />}

      <FormDialog
        open={open}
        onClose={() => setOpen(false)}
        title={t('experiences.newTrip')}
        submitLabel={t('common.create')}
        size="lg"
        disabled={!f.title.trim() || !f.destination.trim() || !f.startDate}
        onSubmit={async () => {
          const trip = await api.post<TripDetail>('/v1/experiences/trips', {
            title: f.title.trim(),
            description: f.description.trim() || undefined,
            destination: f.destination.trim(),
            startDate: f.startDate,
            endDate: f.endDate || undefined,
            capacity: f.capacity ? Number(f.capacity) : undefined,
            localityId: f.localityId || undefined,
          });
          qc.invalidateQueries({ queryKey: ['experiences'] });
          router.push(`/experiences/${trip.id}`);
        }}
      >
        <Input label={t('common.title')} value={f.title} onChange={(ev) => setF({ ...f, title: ev.target.value })} maxLength={140} autoFocus />
        <Input label={t('experiences.destination')} value={f.destination} onChange={(ev) => setF({ ...f, destination: ev.target.value })} maxLength={160} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input type="date" label={t('experiences.startDate')} value={f.startDate} onChange={(ev) => setF({ ...f, startDate: ev.target.value })} />
          <Input type="date" label={t('experiences.endDate')} optional value={f.endDate} onChange={(ev) => setF({ ...f, endDate: ev.target.value })} />
          <Input type="number" min={1} label={t('experiences.capacity')} optional value={f.capacity} onChange={(ev) => setF({ ...f, capacity: ev.target.value })} />
          <Select label={t('settings.locality')} value={f.localityId} onChange={(ev) => setF({ ...f, localityId: ev.target.value })} placeholder={t('common.none')} options={(localities.data ?? []).map((l) => ({ value: l.id, label: `${l.name}, ${l.city}` }))} />
        </div>
        <Textarea label={t('common.description')} optional value={f.description} onChange={(ev) => setF({ ...f, description: ev.target.value })} rows={3} />
      </FormDialog>
    </div>
  );
}

function TripCard({ trip, onChanged }: { trip: TripSummary; onChanged: () => void }) {
  const { t, e } = useI18n();
  const { fmt } = useSession();
  const full = trip.capacity != null && trip.participantCount >= trip.capacity;
  const join = useAction(() => api.post(`/v1/experiences/trips/${trip.id}/join`), { onSuccess: onChanged });
  return (
    <Card>
      <CardBody className="flex items-start gap-3">
        <Avatar name={trip.organiserName} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Link href={`/experiences/${trip.id}`} className="font-semibold hover:underline">
              {trip.title}
            </Link>
            <StatusBadge group="tripStatus" value={trip.status} />
          </div>
          <p className="mt-1 flex items-center gap-1 text-sm text-muted">
            <MapPin className="size-3.5" /> {trip.destination}
          </p>
          <p className="mt-1 text-xs text-muted">
            {fmt.date(trip.startDate)}
            {trip.endDate ? ` – ${fmt.date(trip.endDate)}` : ''} · {t('experiences.participants')}: {trip.participantCount}
            {trip.capacity != null ? `/${trip.capacity}` : ''}
          </p>
          {trip.description && <p className="mt-1 text-sm text-muted">{trip.description}</p>}
        </div>
        {full ? (
          <Badge tone="neutral">{t('experiences.full')}</Badge>
        ) : (
          <Button size="sm" loading={join.isPending} onClick={() => join.mutate()}>
            {t('experiences.join')}
          </Button>
        )}
      </CardBody>
    </Card>
  );
}

function Browse() {
  const { t } = useI18n();
  const list = usePaged<TripSummary>(['experiences', 'trips', 'browse'], '/v1/experiences/trips');
  return (
    <div>
      {list.isLoading && <LoadingBlock />}
      <ErrorNotice error={list.error} />
      {!list.isLoading && list.items.length === 0 && <EmptyState icon={<Compass className="size-6" />} title={t('experiences.noTrips')} />}
      <div className="space-y-3">
        {list.items.map((trip) => (
          <TripCard key={trip.id} trip={trip} onChanged={() => list.refetch()} />
        ))}
      </div>
      <LoadMore hasMore={list.hasMore} loading={list.loadingMore} onClick={list.loadMore} />
    </div>
  );
}

function MyTrips() {
  const { t } = useI18n();
  const { fmt } = useSession();
  const list = usePaged<TripSummary>(['experiences', 'trips', 'mine'], '/v1/experiences/trips/mine');
  return (
    <div>
      {list.isLoading && <LoadingBlock />}
      <ErrorNotice error={list.error} />
      {!list.isLoading && list.items.length === 0 && <EmptyState icon={<Users className="size-6" />} title={t('experiences.noMyTrips')} />}
      <div className="space-y-3">
        {list.items.map((trip) => (
          <Card key={trip.id}>
            <CardBody className="flex items-start gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Link href={`/experiences/${trip.id}`} className="font-semibold hover:underline">
                    {trip.title}
                  </Link>
                  <StatusBadge group="tripStatus" value={trip.status} />
                </div>
                <p className="mt-1 flex items-center gap-1 text-sm text-muted">
                  <MapPin className="size-3.5" /> {trip.destination}
                </p>
                <p className="mt-1 text-xs text-muted">
                  {fmt.date(trip.startDate)}
                  {trip.endDate ? ` – ${fmt.date(trip.endDate)}` : ''}
                </p>
              </div>
            </CardBody>
          </Card>
        ))}
      </div>
      <LoadMore hasMore={list.hasMore} loading={list.loadingMore} onClick={list.loadMore} />
    </div>
  );
}
